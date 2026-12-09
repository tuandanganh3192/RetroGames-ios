/****************************************************************************
 Copyright (c) 2010-2013 cocos2d-x.org
 Copyright (c) 2013-2016 Chukong Technologies Inc.
 Copyright (c) 2017-2018 Xiamen Yaji Software Co., Ltd.
 
 http://www.cocos2d-x.org
 
 Permission is hereby granted, free of charge, to any person obtaining a copy
 of this software and associated documentation files (the "Software"), to deal
 in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the Software is
 furnished to do so, subject to the following conditions:
 
 The above copyright notice and this permission notice shall be included in
 all copies or substantial portions of the Software.
 
 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 THE SOFTWARE.
 ****************************************************************************/

#import "AppController.h"
#import "cocos2d.h"
#import "AppDelegate.h"
#import "RootViewController.h"
#import "RetentionIOS.h"
#import "premium/RGPremium.h"
#import "library/RGLibrary.h"

@implementation AppController

@synthesize window;

#pragma mark -
#pragma mark Application lifecycle

// cocos2d application instance
static AppDelegate s_sharedApplication;

// UIScene (08/12/2026): build SDK iOS 27 ma khong dung scene -> iOS 27 dung app ngay luc mo
// (_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption, crash TestFlight build 5). Info.plist khai
// UIApplicationSceneManifest -> RGSceneDelegate; cua so + cocos dung trong rgConnectScene: (goi tu scene delegate),
// van gan vao AppController.window nen code cu doc delegate.window (AdsIOS, RGLibrary, NativeUtilsIOS...) giu nguyen.
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
    
    cocos2d::Application *app = cocos2d::Application::getInstance();
    
    // Initialize the GLView attributes
    app->initGLContextAttrs();
    cocos2d::GLViewImpl::convertAttrs();

    // Nhanh ios P2 (08/12/2026): gan delegate thong bao giu chan TRUOC khi ham nay return
    // (Apple: bam thong bao luc app dang tat chi toi duoc delegate gan trong luc launch).
    // RetentionIOS tu nghe "app active" de hen lai lich D1/D3/D7/D14/D30.
    [RetentionIOS install];

    // Premium (StoreKit 2): nghe Transaction.updates NGAY tu luc mo app (Apple: giao dich gia han / hoan tien /
    // Ask to Buy duyet xong toi luc app dang tat se duoc giao lai qua day), tinh lai quyen moi lan ve tien canh.
    [RGPremium start];

    return YES;
}

- (UISceneConfiguration *)application:(UIApplication *)application configurationForConnectingSceneSession:(UISceneSession *)connectingSceneSession options:(UISceneConnectionOptions *)options {
    UISceneConfiguration *c = [[[UISceneConfiguration alloc] initWithName:@"Default" sessionRole:connectingSceneSession.role] autorelease];
    c.delegateClass = NSClassFromString(@"RGSceneDelegate");
    return c;
}

- (void)rgConnectScene:(UIWindowScene *)scene {
    if (window) return; // 1 cua so duy nhat (UIApplicationSupportsMultipleScenes = NO)
    cocos2d::Application *app = cocos2d::Application::getInstance();

    // Add the view controller's view to the window and display.
    window = [[UIWindow alloc] initWithWindowScene:scene];

    // Use RootViewController to manage CCEAGLView
    _viewController = [[RootViewController alloc]init];
    _viewController.wantsFullScreenLayout = YES;
    

    // Set RootViewController to window
    if ( [[UIDevice currentDevice].systemVersion floatValue] < 6.0)
    {
        // warning: addSubView doesn't work on iOS6
        [window addSubview: _viewController.view];
    }
    else
    {
        // use this method on ios6
        [window setRootViewController:_viewController];
    }

    [window makeKeyAndVisible];

    [[UIApplication sharedApplication] setStatusBarHidden:true];
    
    // IMPORTANT: Setting the GLView should be done after creating the RootViewController
    cocos2d::GLView *glview = cocos2d::GLViewImpl::createWithEAGLView((__bridge void *)_viewController.view);
    cocos2d::Director::getInstance()->setOpenGLView(glview);
    
    //run the cocos2d-x game scene
    app->run();
}


// Thư viện iOS (08/12): "Open In" / AirDrop / "Mở bằng" tệp ROM (.nes, .zip, ...) -> nhập vào Documents/ROMs.
// Khai đuôi trong Info.plist (CFBundleDocumentTypes + UTImportedTypeDeclarations). Mở lúc app đang tắt: iOS gọi hàm này
// sau didFinishLaunching; sự kiện "import" giữ lại tới khi JS boot xong.
- (BOOL)application:(UIApplication *)app openURL:(NSURL *)url options:(NSDictionary<UIApplicationOpenURLOptionsKey, id> *)options {
    return [[RGLibrary shared] handleOpenURL:url options:options];
}

- (void)applicationWillResignActive:(UIApplication *)application {
    /*
     Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
     Use this method to pause ongoing tasks, disable timers, and throttle down OpenGL ES frame rates. Games should use this method to pause the game.
     */
    // We don't need to call this method any more. It will interrupt user defined game pause&resume logic
    /* cocos2d::Director::getInstance()->pause(); */
}

- (void)applicationDidBecomeActive:(UIApplication *)application {
    /*
     Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
     */
    // We don't need to call this method any more. It will interrupt user defined game pause&resume logic
    /* cocos2d::Director::getInstance()->resume(); */
}

- (void)applicationDidEnterBackground:(UIApplication *)application {
    /*
     Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later. 
     If your application supports background execution, called instead of applicationWillTerminate: when the user quits.
     */
    cocos2d::Application::getInstance()->applicationDidEnterBackground();
}

- (void)applicationWillEnterForeground:(UIApplication *)application {
    /*
     Called as part of  transition from the background to the inactive state: here you can undo many of the changes made on entering the background.
     */
    cocos2d::Application::getInstance()->applicationWillEnterForeground();
}

- (void)applicationWillTerminate:(UIApplication *)application {
    /*
     Called when the application is about to terminate.
     See also applicationDidEnterBackground:.
     */
}


#pragma mark -
#pragma mark Memory management

- (void)applicationDidReceiveMemoryWarning:(UIApplication *)application {
    /*
     Free up as much memory as possible by purging cached data objects that can be recreated (or reloaded from disk) later.
     */
}


#if __has_feature(objc_arc)
#else
- (void)dealloc {
    [window release];
    [_viewController release];
    [super dealloc];
}
#endif


@end


// Scene delegate: chuyen vong doi scene ve dung cac ham AppController cu (scene co thi iOS KHONG goi
// applicationDidEnterBackground / WillEnterForeground / openURL cua app delegate nua).
@interface RGSceneDelegate : UIResponder <UIWindowSceneDelegate>
@property (nonatomic, retain) UIWindow *window;
@end

@implementation RGSceneDelegate {
    BOOL _wasBackground;
}

static AppController *rgApp() {
    return (AppController *)[UIApplication sharedApplication].delegate;
}

static void rgOpenContexts(NSSet<UIOpenURLContext *> *contexts) {
    for (UIOpenURLContext *ctx in contexts) {
        NSDictionary *opts = @{UIApplicationOpenURLOptionsOpenInPlaceKey: @(ctx.options.openInPlace)};
        [rgApp() application:[UIApplication sharedApplication] openURL:ctx.URL options:opts];
    }
}

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)connectionOptions {
    if (![scene isKindOfClass:[UIWindowScene class]]) return;
    [rgApp() rgConnectScene:(UIWindowScene *)scene];
    self.window = rgApp().window;
    // Mo app bang "Open In" luc app dang tat: URL di kem connectionOptions (giu nhu openURL cu: RGLibrary
    // giu su kien "import" toi khi JS boot xong).
    if (connectionOptions.URLContexts.count) rgOpenContexts(connectionOptions.URLContexts);
}

- (void)scene:(UIScene *)scene openURLContexts:(NSSet<UIOpenURLContext *> *)URLContexts {
    rgOpenContexts(URLContexts);
}

- (void)sceneDidEnterBackground:(UIScene *)scene {
    _wasBackground = YES;
    [rgApp() applicationDidEnterBackground:[UIApplication sharedApplication]];
}

// Anh 08/12 (ban 7): vuot tu day 1 lan van thoat app -> scene vua active thi nhac VC tren cung (man trinh bay sau cung,
// vd man choi gia lap) va VC goc doc lai preferredScreenEdgesDeferringSystemGestures / prefersHomeIndicatorAutoHidden.
- (void)sceneDidBecomeActive:(UIScene *)scene {
    UIViewController *vc = self.window.rootViewController;
    while (vc) {
        [vc setNeedsUpdateOfHomeIndicatorAutoHidden];
        [vc setNeedsUpdateOfScreenEdgesDeferringSystemGestures];
        vc = vc.presentedViewController;
    }
}

- (void)sceneWillEnterForeground:(UIScene *)scene {
    // Lan dau (luc mo app) scene cung qua day - app delegate cu khong goi WillEnterForeground luc mo.
    if (!_wasBackground) return;
    [rgApp() applicationWillEnterForeground:[UIApplication sharedApplication]];
}

- (void)dealloc {
    self.window = nil;
    [super dealloc];
}

@end
