/** RGEmulatorBridge — xem .h. */
#if !__has_feature(objc_arc)
#error "RGEmulatorBridge.mm phai bien dich voi -fobjc-arc"
#endif

#import "RGEmulatorBridge.h"

#import <UIKit/UIKit.h>

#import "RGEmulatorPaths.h"
#import "RGEmulatorViewController.h"
#import "RGRomDownloadManager.h"

#include <string>

#include "cocos2d.h"
#include "scripting/js-bindings/manual/ScriptingCore.h"
#include "core/rg_rom.h"
#include "core/rg_systems.h"

/** Thông báo cho P2 (thông báo giữ chân): người chơi vừa chọn game này. Bên Android
 *  AppActivity.openGame gọi RetentionScheduler.recordGamePlayed ở đúng chỗ này. */
NSString *const RGEmulatorGameRequestedNotification = @"RGEmulatorGameRequested";

static BOOL s_cocosSuspended = NO;

static BOOL rgUnsafe(NSString *v)
{
    return v.length == 0 || [v rangeOfString:@"\0"].location != NSNotFound || rg_rom_is_unsafe(v.UTF8String);
}

static UIViewController *rgTopViewController(void)
{
    UIWindow *w = nil;
    id<UIApplicationDelegate> d = [UIApplication sharedApplication].delegate;
    if ([d respondsToSelector:@selector(window)]) w = d.window;
    UIViewController *vc = w.rootViewController;
    while (vc.presentedViewController) vc = vc.presentedViewController;
    return vc;
}

@implementation RGEmulatorBridge

+ (BOOL)isSystemAvailable:(NSString *)systemId
{
    // CoreRegistry.isSystemAvailable: hệ biết + file core có thật trong gói. Không có ca
    // "x86 dịch nhị phân" như BlueStacks: iPhone luôn arm64 gốc.
    return [RGEmulatorPaths coreBinaryForSystem:systemId] != nil;
}

+ (BOOL)isRomReady:(NSString *)systemId romName:(NSString *)romName
{
    if (rgUnsafe(systemId) || rgUnsafe(romName) || !rg_system_find(systemId.UTF8String)) return NO;
    NSString *dir = [RGEmulatorPaths romDirForSystem:systemId];
    return rg_rom_is_ready(dir.fileSystemRepresentation, romName.UTF8String) ? YES : NO;
}

+ (BOOL)cancelRomDownload:(NSString *)systemId romName:(NSString *)romName
{
    return [[RGRomDownloadManager shared] cancelSystem:systemId rom:romName];
}

+ (void)setRomBaseUrl:(NSString *)url
{
    [[RGRomDownloadManager shared] setConfiguredBaseUrl:url];
}

+ (BOOL)openGame:(NSString *)systemId romName:(NSString *)romName
{
    NSLog(@"RGEmulatorBridge.openGame %@/%@", systemId, romName);
    if (rgUnsafe(systemId) || rgUnsafe(romName)) return NO;
    if (![self isSystemAvailable:systemId]) {
        NSLog(@"RGEmulatorBridge: khong co core cho %@ trong app", systemId);
        return NO;
    }
    [[NSNotificationCenter defaultCenter] postNotificationName:RGEmulatorGameRequestedNotification
                                                        object:nil
                                                      userInfo:@{ @"system": systemId, @"rom": romName }];
    // ROM chưa có: tải trước, KHÔNG mở màn chơi. Tải xong JS nhận onRomDownloadDone và
    // gọi lại openGame — lúc đó isRomReady mới true (y AppActivity.openLibretroGame).
    if (![self isRomReady:systemId romName:romName]) {
        [[RGRomDownloadManager shared] startSystem:systemId rom:romName];
        return YES;
    }
    if ([RGEmulatorViewController isBusy]) {
        NSLog(@"RGEmulatorBridge: man choi truoc chua dong xong, bo luot mo");
        return NO;
    }
    // Hoãn một nhịp: đang đứng trong lời gọi JS của cocos (như runOnUiThread bên Java).
    NSString *sys = [systemId copy], *rom = [romName copy];
    dispatch_async(dispatch_get_main_queue(), ^{
        UIViewController *top = rgTopViewController();
        if (!top || [top isKindOfClass:[RGEmulatorViewController class]]) return;
        RGEmulatorViewController *vc = [[RGEmulatorViewController alloc] initWithSystem:sys romName:rom];
        vc.modalPresentationStyle = UIModalPresentationFullScreen;
        [self presentEmulator:vc tries:50];
    });
    return YES;
}

+ (BOOL)openGameAtPath:(NSString *)romPath system:(NSString *)systemId saveName:(NSString *)saveName
{
    NSLog(@"RGEmulatorBridge.openGameAtPath %@ (%@, save %@)", romPath.lastPathComponent, systemId, saveName);
    if (rgUnsafe(systemId) || rgUnsafe(saveName) || romPath.length == 0) return NO;
    if (![self isSystemAvailable:systemId]) {
        NSLog(@"RGEmulatorBridge: khong co core cho %@ trong app", systemId);
        return NO;
    }
    if (![[NSFileManager defaultManager] fileExistsAtPath:romPath]) {
        NSLog(@"RGEmulatorBridge: khong co tep %@", romPath);
        return NO;
    }
    if ([RGEmulatorViewController isBusy]) {
        NSLog(@"RGEmulatorBridge: man choi truoc chua dong xong, bo luot mo");
        return NO;
    }
    [[NSNotificationCenter defaultCenter] postNotificationName:RGEmulatorGameRequestedNotification
                                                        object:nil
                                                      userInfo:@{ @"system": systemId, @"rom": saveName,
                                                                  @"path": romPath }];
    NSString *sys = [systemId copy], *path = [romPath copy], *save = [saveName copy];
    dispatch_async(dispatch_get_main_queue(), ^{
        UIViewController *top = rgTopViewController();
        if (!top || [top isKindOfClass:[RGEmulatorViewController class]]) return;
        RGEmulatorViewController *vc = [[RGEmulatorViewController alloc] initWithSystem:sys romPath:path saveName:save];
        vc.modalPresentationStyle = UIModalPresentationFullScreen;
        [self presentEmulator:vc tries:50];
    });
    return YES;
}

+ (void)evalJS:(NSString *)js
{
    std::string code = js.UTF8String ? js.UTF8String : "";
    dispatch_block_t run = ^{
        cocos2d::Director *director = cocos2d::Director::getInstance();
        if (!director) return;
        director->getScheduler()->performFunctionInCocosThread([code]() {
            ScriptingCore::getInstance()->evalString(code.c_str());
        });
    };
    // Scheduler của cocos không an toàn đa luồng ở bản 3.x cũ cho mọi đường gọi: đẩy về
    // luồng chính trước (luồng chính = luồng cocos trên iOS).
    if ([NSThread isMainThread]) run();
    else dispatch_async(dispatch_get_main_queue(), run);
}

/**
 * Mở màn chơi khi cây màn hình đã YÊN (anh 09/12, TestFlight 2: bấm game -> quảng cáo -> tắt -> quảng cáo thu về góc rồi
 * biến mất -> app treo). LevelPlay báo đóng lúc màn quảng cáo CÒN đang thu lại: present đè lên chính màn sắp bị gỡ thì màn
 * chơi bị gỡ theo, còn cocos đã dừng (suspendCocos) -> đứng hình. Màn trên cùng đang hiện / đang gỡ -> chờ 0,12 s rồi thử
 * lại (tối đa tries lần ~3 s); hiện xong mà màn chơi không nằm trên cửa sổ -> trả cocos chạy lại.
 */
#if TARGET_OS_SIMULATOR
// Thử trên Simulator (không có quảng cáo thật): màn giả "quảng cáo" trình bày trên màn gốc, tự gỡ (có hoạt cảnh) sau secs giây.
// debugNoWait: bỏ chờ màn gốc (tái hiện lỗi cũ: mở đè lên màn quảng cáo) để thử đường dọn finishIfOrphaned.
static BOOL s_debugNoWait = NO;
+ (void)debugSetNoWait:(NSNumber *)on { s_debugNoWait = on.boolValue; NSLog(@"RGEmulatorBridge: debugNoWait=%d", s_debugNoWait); }
+ (void)debugFakeAd:(NSNumber *)secs
{
    UIViewController *top = rgTopViewController();
    UIViewController *ad = [UIViewController new];
    ad.view.backgroundColor = [UIColor colorWithRed:0.1 green:0.6 blue:0.3 alpha:1];
    ad.modalPresentationStyle = UIModalPresentationFullScreen;
    [top presentViewController:ad animated:YES completion:nil];
    NSLog(@"RGEmulatorBridge: debug quang cao gia HIEN");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(secs.doubleValue * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        NSLog(@"RGEmulatorBridge: debug quang cao gia GO");
        [ad.presentingViewController dismissViewControllerAnimated:YES completion:nil];
    });
}
#endif

+ (void)presentEmulator:(RGEmulatorViewController *)vc tries:(int)tries
{
    UIViewController *top = rgTopViewController();
    if (!top || [top isKindOfClass:[RGEmulatorViewController class]]) return;
    // Vòng 2 (anh 09/12, build 3: quảng cáo xong không vào game, mép phải loé "Cannot open this game", lúc bị lúc không):
    // LevelPlay có lúc báo đóng TRƯỚC khi màn quảng cáo bắt đầu gỡ -> màn trên cùng vẫn là màn quảng cáo, chưa "đang chuyển
    // cảnh" -> present đè lên nó, rồi nó tự gỡ kéo theo màn chơi đang dựng. Chỉ mở khi màn GỐC của app đã nằm trên cùng
    // (không còn màn nào khác đè) và không chuyển cảnh; chờ tối đa tries x 0,12 s rồi mới đành mở đè.
    UIViewController *root = top;
    while (root.presentingViewController) root = root.presentingViewController;
    BOOL moving = top.isBeingDismissed || top.isBeingPresented || top.transitionCoordinator != nil;
    BOOL covered = top != root;
#if TARGET_OS_SIMULATOR
    if (s_debugNoWait) moving = covered = NO;
#endif
    if ((moving || covered) && tries > 0) {
        NSLog(@"RGEmulatorBridge: %@ %@, cho mo man choi", NSStringFromClass([top class]),
              moving ? @"dang chuyen canh" : @"con de tren man goc");
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.12 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
            [self presentEmulator:vc tries:tries - 1];
        });
        return;
    }
    [self suspendCocos];
    [top presentViewController:vc animated:NO completion:nil];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.8 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        if (vc.presentingViewController) return;
        NSLog(@"RGEmulatorBridge: man choi khong len duoc (bi go cung man duoi) -> chay lai cocos");
        [vc finishIfOrphaned];   // cùng đường dọn với viewDidDisappear, rào _closing nên không dọn 2 lần
    });
}

+ (void)suspendCocos
{
    if (s_cocosSuspended) return;
    s_cocosSuspended = YES;
    // Bên Android mở LibretroGameActivity làm AppActivity onPause -> cocos
    // applicationDidEnterBackground (dừng vẽ, dừng nhạc menu, bắn "game_on_hide").
    cocos2d::Application::getInstance()->applicationDidEnterBackground();
}

+ (void)resuspendCocosIfNeeded
{
    // AppController.applicationWillEnterForeground đã chạy lại cocos dù màn chơi còn che
    // ở trên (Android không: AppActivity vẫn bị che nên không resume). Dừng lại lần nữa.
    if (s_cocosSuspended) cocos2d::Application::getInstance()->applicationDidEnterBackground();
}

+ (void)emulatorDidClose
{
    if (s_cocosSuspended) {
        s_cocosSuspended = NO;
        cocos2d::Application::getInstance()->applicationWillEnterForeground();
    }
    // AppActivity.onResume: returningFromGame -> backToGameMenu() (popup RATE, NEW GAME...).
    [self evalJS:@"NativeUtils.backToGameMenu();"];
}

@end
