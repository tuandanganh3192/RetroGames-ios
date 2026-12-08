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
        [self suspendCocos];
        [top presentViewController:vc animated:NO completion:nil];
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
        [self suspendCocos];
        [top presentViewController:vc animated:NO completion:nil];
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
