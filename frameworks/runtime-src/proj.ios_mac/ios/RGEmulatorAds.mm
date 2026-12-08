/**
 * RGEmulatorAds — nối màn giả lập (P3, RGEmulatorAdsHook) với AdsIOS (P2).
 *
 * Màn giả lập tìm lớp này bằng NSClassFromString(@"RGEmulatorAds"). Ánh xạ:
 *   numberPressToShowAds  -> AdsIOS.numberPressToShowAds (remote config, như MyGameAds.NUMBER_PRESS_TO_SHOW_ADS)
 *   canShowAdInGame:      -> AdsIOS canShowAdInGame:
 *   showGameAdsFrom:...   -> AdsIOS showGameAdsWithClosed: (đường ObjC, kết quả về block)
 *
 * Hợp đồng của hook: `done` gọi ĐÚNG MỘT LẦN. AdsIOS không gọi `closed` khi không chiếu
 * được gì (trả kGameAdNone = 0), nên trường hợp đó gọi done(NO) ngay; còn lại chờ `closed`.
 * Cờ `fired` chặn gọi hai lần nếu SDK báo đóng lặp.
 *
 * CHƯA biên dịch (08/12, chưa có Mac). Cần -fobjc-arc như AdsIOS.mm.
 */
#if !__has_feature(objc_arc)
#error "RGEmulatorAds.mm can ARC: Compile Sources > RGEmulatorAds.mm > Compiler Flags = -fobjc-arc"
#endif

#import "AdsIOS.h"
#import "premium/RGPremium.h"
#import "RetentionIOS.h"
#import "emulator/RGEmulatorAdsHook.h"
#import "emulator/RGEmulatorBridge.h"

@interface RGEmulatorAds : NSObject <RGEmulatorAdsHook>
@end

@implementation RGEmulatorAds

+ (int)numberPressToShowAds
{
    return [AdsIOS numberPressToShowAds];
}

+ (BOOL)canShowAdInGame:(NSString *)placement
{
    // Premium: không quảng cáo chèn trong màn giả lập (press_start, emulator_restart). AdsIOS cũng chặn,
    // chặn sớm ở đây để màn giả lập khỏi dừng core / đếm lượt bấm Start vô ích.
    if ([RGPremium isPremium]) return NO;
    return [AdsIOS canShowAdInGame:placement];
}

+ (void)showGameAdsFrom:(UIViewController *)vc placement:(NSString *)placement
                   done:(void (^)(BOOL shown))done
{
    __block BOOL fired = NO;
    void (^finish)(BOOL) = ^(BOOL shown) {
        if (fired) return;
        fired = YES;
        if (done) done(shown);
    };
    if ([RGPremium isPremium]) { finish(NO); return; }
    int shown = [AdsIOS showGameAdsWithClosed:^{
        dispatch_async(dispatch_get_main_queue(), ^{ finish(YES); });
    }];
    if (shown == 0) finish(NO);
}

// Thông báo giữ chân: bên Android AppActivity.openGame gọi RetentionScheduler.recordGamePlayed;
// bên iOS RGEmulatorBridge đăng RGEmulatorGameRequestedNotification ở đúng chỗ đó, ta nghe ở đây.
+ (void)load
{
    [[NSNotificationCenter defaultCenter]
        addObserverForName:RGEmulatorGameRequestedNotification object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(NSNotification *n) {
        NSString *sys = n.userInfo[@"system"];
        NSString *rom = n.userInfo[@"rom"];
        if (sys.length && rom.length) [RetentionIOS recordGamePlayed:sys romName:rom];
    }];
}

@end
