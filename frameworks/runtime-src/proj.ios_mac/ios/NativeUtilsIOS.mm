/**
 * NativeUtilsIOS — xem NativeUtilsIOS.h.
 *
 * Nhánh ios 07/12/2026. CHƯA build / CHƯA chạy (máy Windows, chưa có Mac / Xcode).
 * Viết để chạy được cả bật lẫn tắt ARC (ClientJS.xcodeproj cũ chưa bật
 * CLANG_ENABLE_OBJC_ARC): đối tượng alloc giữ lâu dài thì release ở nhánh !ARC.
 *
 * Cần framework khi thêm vào Xcode: Network (NWPathMonitor), StoreKit
 * (SKStoreReviewController), UIKit, Foundation.
 */

#import "NativeUtilsIOS.h"
#import "AdsIOS.h"
#import "RetentionIOS.h"
#import "emulator/RGEmulatorBridge.h"

#import <Network/Network.h>
#import <StoreKit/StoreKit.h>

#include <string>

#include "cocos2d.h"
#include "scripting/js-bindings/manual/ScriptingCore.h"

#if __has_feature(objc_arc)
#define RG_RELEASE(x) do { (void)(x); } while (0)
#else
#define RG_RELEASE(x) [(x) release]
#endif

// ═════════════════════════════════════════════════════════════════════════════
// Trạng thái tĩnh
// ═════════════════════════════════════════════════════════════════════════════

// Mặt nạ chiều màn RootViewController trả cho UIKit. Portal dọc nên mặc định dọc.
static UIInterfaceOrientationMask s_orientationMask = UIInterfaceOrientationMaskPortrait;
// Lượt xoay đang chờ báo JS: -1 không có, 1 chờ dọc, 0 chờ ngang.
static int s_pendingSettle = -1;

// NWPathMonitor: -1 chưa có kết quả, 0 không mạng, 1 có mạng. Ghi từ hàng đợi
// riêng, đọc từ luồng chính: một int căn hàng, đọc lệch một nhịp không sao.
static volatile int s_netState = -1;
static nw_path_monitor_t s_netMonitor = nil;

static BOOL s_bootComplete = NO;

// ═════════════════════════════════════════════════════════════════════════════
// Tiện ích nội bộ
// ═════════════════════════════════════════════════════════════════════════════

/** Chạy một đoạn JS trên luồng cocos (khung hình kế), như runOnGLThread + evalString bên Java. */
static void rgEvalJsOnCocosThread(const std::string& js)
{
    cocos2d::Director* director = cocos2d::Director::getInstance();
    if (!director) return;
    std::string copy = js;
    director->getScheduler()->performFunctionInCocosThread([copy]() {
        ScriptingCore::getInstance()->evalString(copy.c_str());
    });
}

static UIWindow* rgKeyWindow()
{
    id<UIApplicationDelegate> d = [UIApplication sharedApplication].delegate;
    if ([d respondsToSelector:@selector(window)] && d.window)
        return d.window;
    return nil;
}

static UIViewController* rgRootViewController()
{
    return rgKeyWindow().rootViewController;
}

static BOOL rgViewIsPortrait()
{
    UIView* v = rgRootViewController().view;
    if (!v) return YES;
    CGSize s = v.bounds.size;
    return s.height > s.width;
}

/** Đọc một khoá chuỗi trong Info.plist; không có -> nil. */
static NSString* rgInfoString(NSString* key)
{
    id v = [[NSBundle mainBundle] objectForInfoDictionaryKey:key];
    if ([v isKindOfClass:[NSString class]] && [(NSString*)v length] > 0)
        return (NSString*)v;
    if ([v isKindOfClass:[NSNumber class]])
        return [(NSNumber*)v stringValue];
    return nil;
}

// ═════════════════════════════════════════════════════════════════════════════
// C++ gọi (BootCdn.cpp packageName())
// ═════════════════════════════════════════════════════════════════════════════

void rgIosEvalJs(const std::string& js)
{
    rgEvalJsOnCocosThread(js);
}

bool rgIosIsJsBootDone()
{
    return s_bootComplete ? true : false;
}

std::string rgIosBundleId()
{
    NSString* b = [[NSBundle mainBundle] bundleIdentifier];
    return b ? std::string([b UTF8String]) : std::string();
}

// ═════════════════════════════════════════════════════════════════════════════

@implementation NativeUtilsIOS

+ (void)initialize
{
    if (self != [NativeUtilsIOS class]) return;
    // Bật theo dõi mạng ngay lần đầu lớp được chạm tới (thường là lúc JS hỏi
    // getVersionName ở splash), để tới lúc hỏi hasInternetConnection đã có số.
    if (@available(iOS 12.0, *)) {
        s_netMonitor = nw_path_monitor_create();
        nw_path_monitor_set_update_handler(s_netMonitor, ^(nw_path_t path) {
            s_netState = (nw_path_get_status(path) == nw_path_status_satisfied) ? 1 : 0;
        });
        nw_path_monitor_set_queue(s_netMonitor,
            dispatch_get_global_queue(QOS_CLASS_UTILITY, 0));
        nw_path_monitor_start(s_netMonitor);
    }
}

// ── Thông tin app ─────────────────────────────────────────────────────────────

+ (NSString *)getBundleId
{
    NSString* b = [[NSBundle mainBundle] bundleIdentifier];
    return b ? b : @"";
}

+ (int)getVersionCode
{
    NSString* v = rgInfoString(@"CFBundleVersion");
    int n = v ? [v intValue] : 0;
    return n > 0 ? n : 1;
}

+ (NSString *)getVersionName
{
    NSString* v = rgInfoString(@"CFBundleShortVersionString");
    return v ? v : @"1.0";
}

// ── Tiện ích ──────────────────────────────────────────────────────────────────

+ (BOOL)hasInternetConnection
{
    return s_netState != 0;
}

+ (void)showToast:(NSString *)message
{
    if (message.length == 0) return;
    UIWindow* w = rgKeyWindow();
    if (!w) return;

    UILabel* label = [[UILabel alloc] init];
    label.text = message;
    label.numberOfLines = 0;
    label.textAlignment = NSTextAlignmentCenter;
    label.textColor = [UIColor whiteColor];
    label.font = [UIFont systemFontOfSize:15];
    label.backgroundColor = [UIColor colorWithWhite:0 alpha:0.75];
    label.layer.cornerRadius = 10;
    label.layer.masksToBounds = YES;
    label.userInteractionEnabled = NO;   // không nuốt chạm của game

    const CGFloat maxW = w.bounds.size.width * 0.8;
    CGRect fit = [message boundingRectWithSize:CGSizeMake(maxW - 32, CGFLOAT_MAX)
                                       options:NSStringDrawingUsesLineFragmentOrigin
                                    attributes:@{ NSFontAttributeName: label.font }
                                       context:nil];
    CGFloat lw = MIN(maxW, ceil(fit.size.width) + 32), lh = ceil(fit.size.height) + 20;
    CGFloat bottom = 0;
    if (@available(iOS 11.0, *)) bottom = w.safeAreaInsets.bottom;
    label.frame = CGRectMake((w.bounds.size.width - lw) / 2,
                             w.bounds.size.height - bottom - lh - 48, lw, lh);
    label.alpha = 0;
    [w addSubview:label];

    [UIView animateWithDuration:0.2 animations:^{
        label.alpha = 1;
    } completion:^(BOOL finished) {
        [UIView animateWithDuration:0.3 delay:2.0 options:0 animations:^{
            label.alpha = 0;
        } completion:^(BOOL done) {
            [label removeFromSuperview];
        }];
    }];
    RG_RELEASE(label);
}

+ (void)rateApp
{
    [self rateAppWithStoreId:nil];
}

+ (void)rateAppWithStoreId:(NSString *)appStoreId
{
    // Nút "rate" do người chơi chủ động bấm: có App Store id thì mở thẳng trang
    // viết đánh giá (Apple cho phép, không bị giới hạn 3 lần/năm như hộp hệ thống).
    // P2: id từ config (appStoreIdIOS) trước, khoá Info.plist RGAppStoreId sau.
    NSString* appId = (appStoreId.length > 0) ? appStoreId : rgInfoString(@"RGAppStoreId");
    if (appId) {
        // Link https chính thức (apps.apple.com) — iOS mở thẳng app App Store.
        NSString* s = [NSString stringWithFormat:
            @"https://apps.apple.com/app/id%@?action=write-review", appId];
        NSURL* url = [NSURL URLWithString:s];
        if (url) {
            [[UIApplication sharedApplication] openURL:url options:@{} completionHandler:nil];
            return;
        }
    }
    if (@available(iOS 14.0, *)) {
        UIWindowScene* scene = rgKeyWindow().windowScene;
        if (scene) {
            [SKStoreReviewController requestReviewInScene:scene];
            return;
        }
    }
    // iOS 10.3 - 13 (hàm cũ, khai tử từ iOS 14).
    [SKStoreReviewController requestReview];
}

// ── Xoay màn ──────────────────────────────────────────────────────────────────

+ (UIInterfaceOrientationMask)supportedOrientationMask
{
    return s_orientationMask;
}

+ (void)notifySettled
{
    s_pendingSettle = -1;
    rgEvalJsOnCocosThread("NativeUtils.onOrientationSettled();");
    // P2: như NativeUtils.notifyOrientationSettled bên Java gọi MyGameAds.relayoutBanner —
    // bề ngang + vùng an toàn đổi theo chiều màn, chiều cao báo JS phải đo lại.
    [AdsIOS relayoutBanner];
}

+ (void)changeOrientation:(BOOL)isPortrait
{
    const UIInterfaceOrientationMask mask = isPortrait
        ? UIInterfaceOrientationMaskPortrait
        : UIInterfaceOrientationMaskLandscape;
    s_orientationMask = mask;
    s_pendingSettle = isPortrait ? 1 : 0;

    UIViewController* vc = rgRootViewController();
    if (!vc) { [self notifySettled]; return; }

    // Đã đúng chiều sẵn thì báo luôn (Java cũng làm vậy).
    if (rgViewIsPortrait() == (isPortrait ? YES : NO)) {
        [self notifySettled];
        return;
    }

    if (@available(iOS 16.0, *)) {
        [vc setNeedsUpdateOfSupportedInterfaceOrientations];
        UIWindowScene* scene = vc.view.window.windowScene;
        if (scene) {
            UIWindowSceneGeometryPreferencesIOS* prefs =
                [[UIWindowSceneGeometryPreferencesIOS alloc] initWithInterfaceOrientations:mask];
            [scene requestGeometryUpdateWithPreferences:prefs errorHandler:^(NSError* error) {
                // iPad chia đôi màn / Stage Manager có thể từ chối. JS còn lưới an toàn
                // poll 12 giây (GameUtils.setOrientation) nên không treo.
                NSLog(@"NativeUtilsIOS: requestGeometryUpdate loi: %@", error);
            }];
            RG_RELEASE(prefs);
        }
    } else {
        // iOS 12-15: cách quen dùng (KVC "orientation" + attemptRotation).
        UIInterfaceOrientation o = isPortrait
            ? UIInterfaceOrientationPortrait
            : UIInterfaceOrientationLandscapeRight;
        [[UIDevice currentDevice] setValue:@(o) forKey:@"orientation"];
        [UIViewController attemptRotationToDeviceOrientation];
    }
    // Báo JS ở onViewTransitionFinished (RootViewController gọi khi xoay xong).
}

+ (void)onViewTransitionFinished
{
    if (s_pendingSettle < 0) return;
    if (rgViewIsPortrait() == (s_pendingSettle == 1 ? YES : NO))
        [self notifySettled];
}

// ── Vòng đời ─────────────────────────────────────────────────────────────────

+ (void)onBootComplete
{
    s_bootComplete = YES;
}

+ (void)openPendingGameIfAny
{
    // P2: lượt mở game từ thông báo giữ chân bấm lúc JS chưa boot xong (RetentionIOS
    // giữ lại, như extras trong Intent bên AppActivity). P3 thêm lượt hoãn của màn giả lập.
    [RetentionIOS openPendingGameIfAny];
}

// ── Máy giả lập (P3) ─────────────────────────────────────────────────────────

+ (BOOL)openGame:(NSString *)systemId romName:(NSString *)romName
{
    return [RGEmulatorBridge openGame:systemId romName:romName];
}

+ (BOOL)isSystemAvailable:(NSString *)systemId
{
    return [RGEmulatorBridge isSystemAvailable:systemId];
}

+ (BOOL)isRomReady:(NSString *)systemId romName:(NSString *)romName
{
    return [RGEmulatorBridge isRomReady:systemId romName:romName];
}

+ (BOOL)cancelRomDownload:(NSString *)systemId romName:(NSString *)romName
{
    return [RGEmulatorBridge cancelRomDownload:systemId romName:romName];
}

+ (void)setRomBaseUrl:(NSString *)url
{
    [RGEmulatorBridge setRomBaseUrl:url];
}

@end
