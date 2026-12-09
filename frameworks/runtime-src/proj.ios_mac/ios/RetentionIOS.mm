/**
 * RetentionIOS — xem RetentionIOS.h. Nhánh ios, P2 08/12/2026. CHƯA build (chưa có Mac).
 */

#if !__has_feature(objc_arc)
#error "RetentionIOS.mm can ARC: Compile Sources > RetentionIOS.mm > Compiler Flags = -fobjc-arc"
#endif

#import "RetentionIOS.h"
#import "NativeUtilsIOS.h"
#import "NativeAnalyticsIOS.h"

#import <UIKit/UIKit.h>
#import <UserNotifications/UserNotifications.h>

#include <string>

// ── Hằng số — y RetentionScheduler.java ──────────────────────────────────────
static NSString* const kIdPrefix = @"retention_notif_";         // WORK_PREFIX
static NSString* const kIdTest = @"retention_notif_test";       // WORK_TEST
static const int kDelayDays[] = {1, 3, 7, 14, 30};              // DELAY_DAYS
static const int kDelayCount = 5;
static const int kWindowStartMin = 19 * 60;                     // SEND_WINDOW_START_MIN
static const int kWindowEndMin = 21 * 60 + 30;                  // SEND_WINDOW_END_MIN
static const int kMinLeadMinutes = 30;                          // MIN_LEAD_MINUTES
/** Lịch test ngắn (phút). 0 = tắt — bản phát hành PHẢI để 0 (như TEST_NOTIF_MINUTES). */
static const int kTestNotifMinutes = 0;

static NSString* const kPrefAsked = @"retention.post_notif_asked";  // KEY_PERMISSION_ASKED
static NSString* const kPrefLastSystem = @"retention.last_played_system";
static NSString* const kPrefLastRom = @"retention.last_played_rom";

static NSString* const kInfoSystem = @"notif_system_id";        // AppActivity.EXTRA_NOTIF_*
static NSString* const kInfoRom = @"notif_rom_name";

// ── Câu chữ — chép NGUYÊN VĂN RetentionNotificationMessages.java ─────────────
static NSArray<NSString*>* rgTitles()
{
    return @[ @"🎮 Your game is still running",
              @"👾 Miss the classics?",
              @"🏆 A whole week already?",
              @"🔥 Still got the skills?",
              @"✨ One last high score?" ];
}
static NSArray<NSString*>* rgBodiesWithRom()
{
    return @[ @"%s is right where you left it. Jump back in? 🚀",
              @"%s has been waiting 3 days. One more round? ⏳",
              @"%s misses you. Your save is still there. 💾",
              @"Think you can still beat %s? Only one way to find out. 💪",
              @"%s is saved and ready whenever you are. 🎯" ];
}
static NSArray<NSString*>* rgBodiesGeneric()
{
    return @[ @"Pick up right where you left off. 🚀",
              @"Your arcade is gathering dust. One more round? 👾",
              @"Your game library is still waiting for you. 🎮",   // ban LITE: khong co kho game
              @"Two weeks off. Think you've still got it? 💪",
              @"Your games are still here whenever you want them. 🎯" ];
}
static NSString* const kFallbackTitle = @"🎮 Ready to play?";
static NSString* const kFallbackBody = @"Your retro games are waiting. ✨";

static NSString* rgTitle(int i)
{
    NSArray* t = rgTitles();
    return (i >= 0 && i < (int)t.count) ? t[i] : kFallbackTitle;
}

/** replace chứ không stringWithFormat: tên game có '%' không được làm hỏng câu (như Java). */
static NSString* rgBody(int i, NSString* romName)
{
    BOOL hasRom = romName.length > 0;
    NSArray* t = hasRom ? rgBodiesWithRom() : rgBodiesGeneric();
    if (i < 0 || i >= (int)t.count) return kFallbackBody;
    NSString* s = t[i];
    // Ban LITE: ten luu cua Thu vien = ten tep (Super_Tilt_Bro_E) -> doi '_' thanh cach cho de doc.
    NSString *shown = [romName stringByReplacingOccurrencesOfString:@"_" withString:@" "];
    return hasRom ? [s stringByReplacingOccurrencesOfString:@"%s" withString:shown] : s;
}

static NSString* rgJsEscape(NSString* v)
{
    NSString* s = [v stringByReplacingOccurrencesOfString:@"\\" withString:@"\\\\"];
    s = [s stringByReplacingOccurrencesOfString:@"'" withString:@"\\'"];
    s = [s stringByReplacingOccurrencesOfString:@"\n" withString:@"\\n"];
    return s;
}

// ═════════════════════════════════════════════════════════════════════════════

@interface RGRetention : NSObject <UNUserNotificationCenterDelegate>
@property (nonatomic, copy) NSString* pendingSystem;
@property (nonatomic, copy) NSString* pendingRom;
+ (instancetype)shared;
@end

@implementation RGRetention

+ (instancetype)shared
{
    static RGRetention* s = nil;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ s = [[RGRetention alloc] init]; });
    return s;
}

/**
 * Đổi "sau N ngày" thành ngày giờ nổ trong khung tối (RetentionScheduler.computeDelayMinutes):
 * cộng N ngày rồi ÉP giờ trong ngày về một điểm ngẫu nhiên trong khung; mốc < 30 phút
 * nữa thì đẩy sang ngày kế. Lịch là lịch người dùng (NSCalendar currentCalendar).
 */
- (NSDateComponents*)fireComponentsAfterDays:(int)days from:(NSDate*)now
{
    NSCalendar* cal = [NSCalendar currentCalendar];
    NSDate* day = [cal dateByAddingUnit:NSCalendarUnitDay value:days toDate:now options:0];
    int minuteOfDay = kWindowStartMin + (int)arc4random_uniform((uint32_t)(kWindowEndMin - kWindowStartMin));
    NSDate* target = [cal dateBySettingHour:minuteOfDay / 60 minute:minuteOfDay % 60 second:0
                                     ofDate:day options:0];
    while (target && [target timeIntervalSinceDate:now] < kMinLeadMinutes * 60.0) {
        target = [cal dateByAddingUnit:NSCalendarUnitDay value:1 toDate:target options:0];
    }
    if (!target) target = [now dateByAddingTimeInterval:days * 86400.0];
    return [cal components:(NSCalendarUnitYear | NSCalendarUnitMonth | NSCalendarUnitDay |
                            NSCalendarUnitHour | NSCalendarUnitMinute) fromDate:target];
}

- (void)schedule
{
    UNUserNotificationCenter* center = [UNUserNotificationCenter currentNotificationCenter];
    NSUserDefaults* d = [NSUserDefaults standardUserDefaults];
    NSString* system = [d stringForKey:kPrefLastSystem] ?: @"";
    NSString* rom = [d stringForKey:kPrefLastRom] ?: @"";
    if (system.length == 0 || rom.length == 0) { system = @""; rom = @""; }

    NSMutableArray* ids = [NSMutableArray array];
    for (int i = 0; i < kDelayCount; i++) [ids addObject:[NSString stringWithFormat:@"%@%d", kIdPrefix, i]];
    [ids addObject:kIdTest];
    // Thay hẳn lịch cũ (= ExistingWorkPolicy.REPLACE). Cùng identifier thì add cũng tự
    // thay, nhưng xoá trước để lịch test cũ (kIdTest) không sống sót khi tắt test.
    [center removePendingNotificationRequestsWithIdentifiers:ids];

    NSDate* now = [NSDate date];
    for (int i = 0; i < kDelayCount; i++) {
        UNMutableNotificationContent* c = [UNMutableNotificationContent new];
        c.title = rgTitle(i);
        c.body = rgBody(i, rom);
        c.sound = [UNNotificationSound defaultSound];
        c.userInfo = @{ kInfoSystem: system, kInfoRom: rom, @"notif_index": @(i) };

        NSDateComponents* when = [self fireComponentsAfterDays:kDelayDays[i] from:now];
        UNCalendarNotificationTrigger* trig =
            [UNCalendarNotificationTrigger triggerWithDateMatchingComponents:when repeats:NO];
        UNNotificationRequest* req =
            [UNNotificationRequest requestWithIdentifier:ids[i] content:c trigger:trig];
        int dd = kDelayDays[i];
        [center addNotificationRequest:req withCompletionHandler:^(NSError* _Nullable error) {
            if (error) NSLog(@"RetentionIOS: hen D%d loi: %@", dd, error);
            else NSLog(@"RetentionIOS: da hen D%d luc %02ld:%02ld %02ld/%02ld", dd,
                       (long)when.hour, (long)when.minute, (long)when.day, (long)when.month);
        }];
    }

    if (kTestNotifMinutes > 0) {
        UNMutableNotificationContent* c = [UNMutableNotificationContent new];
        c.title = rgTitle(0);
        c.body = rgBody(0, rom);
        c.sound = [UNNotificationSound defaultSound];
        c.userInfo = @{ kInfoSystem: system, kInfoRom: rom, @"notif_index": @0 };
        UNTimeIntervalNotificationTrigger* trig =
            [UNTimeIntervalNotificationTrigger triggerWithTimeInterval:kTestNotifMinutes * 60.0 repeats:NO];
        [center addNotificationRequest:[UNNotificationRequest requestWithIdentifier:kIdTest content:c trigger:trig]
                 withCompletionHandler:nil];
        NSLog(@"RetentionIOS: LICH TEST dang bat (%d phut). Nho tra kTestNotifMinutes ve 0.", kTestNotifMinutes);
    }

    [NativeAnalyticsIOS logEvent:@"notif_scheduled" item:@"retention"];
}

- (void)appDidBecomeActive:(NSNotification*)note
{
    [self schedule];
}

- (void)askPermissionOnce
{
    NSUserDefaults* d = [NSUserDefaults standardUserDefaults];
    if ([d boolForKey:kPrefAsked]) return;
    // Đánh dấu TRƯỚC khi hỏi (như Java): thoát app giữa chừng cũng không hỏi lại.
    [d setBool:YES forKey:kPrefAsked];

    UNUserNotificationCenter* center = [UNUserNotificationCenter currentNotificationCenter];
    [center getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings* s) {
        if (s.authorizationStatus != UNAuthorizationStatusNotDetermined) return;
        dispatch_async(dispatch_get_main_queue(), ^{
            NSLog(@"RetentionIOS: xin quyen thong bao sau lan choi dau");
            [center requestAuthorizationWithOptions:(UNAuthorizationOptionAlert | UNAuthorizationOptionSound)
                                  completionHandler:^(BOOL granted, NSError* _Nullable error) {
                NSLog(@"RetentionIOS: quyen thong bao = %d", granted);
            }];
        });
    }];
}

- (void)flushPendingIfBooted
{
    if (!rgIosIsJsBootDone()) return;
    NSString* sys = self.pendingSystem, *rom = self.pendingRom;
    if (sys.length == 0 || rom.length == 0) return;
    // Xoá ngay sau khi đọc (như removeExtra bên Java) — không mở lại lần nữa.
    self.pendingSystem = nil;
    self.pendingRom = nil;
    NSString* js = [NSString stringWithFormat:@"NativeUtils.openGameFromNotification('%@','%@')",
                    rgJsEscape(sys), rgJsEscape(rom)];
    NSLog(@"RetentionIOS: mo game tu thong bao: %@/%@", sys, rom);
    rgIosEvalJs(std::string([js UTF8String]));
}

// ── UNUserNotificationCenterDelegate ─────────────────────────────────────────

/** App đang mở mà tới giờ: vẫn hiện (Android cũng hiện thông báo khi app đang chạy). */
- (void)userNotificationCenter:(UNUserNotificationCenter*)center
       willPresentNotification:(UNNotification*)notification
         withCompletionHandler:(void (^)(UNNotificationPresentationOptions))completionHandler
{
    if (@available(iOS 14.0, *)) {
        completionHandler(UNNotificationPresentationOptionBanner | UNNotificationPresentationOptionList |
                          UNNotificationPresentationOptionSound);
    } else {
        completionHandler(UNNotificationPresentationOptionAlert | UNNotificationPresentationOptionSound);
    }
}

- (void)userNotificationCenter:(UNUserNotificationCenter*)center
didReceiveNotificationResponse:(UNNotificationResponse*)response
         withCompletionHandler:(void (^)(void))completionHandler
{
    NSString* ident = response.notification.request.identifier;
    if ([ident hasPrefix:kIdPrefix]
        && [response.actionIdentifier isEqualToString:UNNotificationDefaultActionIdentifier]) {
        // Cặp với notif_scheduled (Android cặp notif_opened với notif_shown).
        [NativeAnalyticsIOS logEvent:@"notif_opened" item:@"retention"];
        NSDictionary* info = response.notification.request.content.userInfo;
        NSString* sys = [info[kInfoSystem] isKindOfClass:[NSString class]] ? info[kInfoSystem] : @"";
        NSString* rom = [info[kInfoRom] isKindOfClass:[NSString class]] ? info[kInfoRom] : @"";
        if (sys.length > 0 && rom.length > 0) {
            self.pendingSystem = sys;
            self.pendingRom = rom;
            dispatch_async(dispatch_get_main_queue(), ^{ [self flushPendingIfBooted]; });
        }
    }
    completionHandler();
}

@end

// ═════════════════════════════════════════════════════════════════════════════

@implementation RetentionIOS

+ (void)install
{
    RGRetention* r = [RGRetention shared];
    [UNUserNotificationCenter currentNotificationCenter].delegate = r;
    [[NSNotificationCenter defaultCenter] addObserver:r selector:@selector(appDidBecomeActive:)
                                                 name:UIApplicationDidBecomeActiveNotification object:nil];
}

+ (void)onAppOpen        { [[RGRetention shared] schedule]; }
+ (void)onFirstGameExit  { [[RGRetention shared] askPermissionOnce]; }

+ (void)recordGamePlayed:(NSString *)systemId romName:(NSString *)romName
{
    if (systemId.length == 0 || romName.length == 0) return;
    NSUserDefaults* d = [NSUserDefaults standardUserDefaults];
    [d setObject:systemId forKey:kPrefLastSystem];
    [d setObject:romName forKey:kPrefLastRom];
    NSLog(@"RetentionIOS: ghi game gan nhat %@/%@", systemId, romName);
    // iOS chốt câu chữ lúc hẹn -> hẹn lại để thông báo mang đúng tên game này.
    [[RGRetention shared] schedule];
}

+ (void)openPendingGameIfAny
{
    [[RGRetention shared] flushPendingIfBooted];
}

@end
