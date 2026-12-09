/****************************************************************************
 Copyright (c) 2013      cocos2d-x.org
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

#import "RootViewController.h"
#import "cocos2d.h"
#import "platform/ios/CCEAGLView-ios.h"
#import "NativeUtilsIOS.h"


@implementation RootViewController

/*
 // The designated initializer.  Override if you create the controller programmatically and want to perform customization that is not appropriate for viewDidLoad.
- (id)initWithNibName:(NSString *)nibNameOrNil bundle:(NSBundle *)nibBundleOrNil {
    if ((self = [super initWithNibName:nibNameOrNil bundle:nibBundleOrNil])) {
        // Custom initialization
    }
    return self;
}
*/

// Implement loadView to create a view hierarchy programmatically, without using a nib.
- (void)loadView {
    // Initialize the CCEAGLView
    CCEAGLView *eaglView = [CCEAGLView viewWithFrame: [UIScreen mainScreen].bounds
                                         pixelFormat: (__bridge NSString *)cocos2d::GLViewImpl::_pixelFormat
                                         depthFormat: cocos2d::GLViewImpl::_depthFormat
                                  preserveBackbuffer: NO
                                          sharegroup: nil
                                       multiSampling: NO
                                     numberOfSamples: 0 ];
    
    // Da cham BAT (09/12/2026, anh: "btn pause o goc khong hoat dong" o Pipo): mac dinh cocos tat da cham tren iOS ->
    // dang giu can dieu khien thi cham thu hai (pause / A / B / da 2 nut) bi bo; Android van nhan nhieu ngon.
    [eaglView setMultipleTouchEnabled:YES];
    
    // Set EAGLView as view of RootViewController
    self.view = eaglView;
}

// Implement viewDidLoad to do additional setup after loading the view, typically from a nib.
- (void)viewDidLoad {
    [super viewDidLoad];
}

- (void)viewWillAppear:(BOOL)animated {
    [super viewWillAppear:animated];
}

// Anh 08/12 (TestFlight ban 7): vach home AN dung nhung vuot tu day 1 lan van thoat app (menu + ban choi) -> iOS doc
// prefersHomeIndicatorAutoHidden nhung KHONG ap preferredScreenEdgesDeferringSystemGestures. Godot / Unity goi
// setNeedsUpdateOfScreenEdgesDeferringSystemGestures sau khi man hien; ban 7 (UIScene) lan doc dau co the roi vao luc
// scene chua active -> nhac iOS doc lai o viewDidAppear + sceneDidBecomeActive (AppController.mm).
- (void)viewDidAppear:(BOOL)animated {
    [super viewDidAppear:animated];
    [self setNeedsUpdateOfHomeIndicatorAutoHidden];
    [self setNeedsUpdateOfScreenEdgesDeferringSystemGestures];
}

- (void)viewDidDisappear:(BOOL)animated {
    [super viewDidDisappear:animated];
}


// Nhánh ios (07/12/2026): chiều màn do JS quyết (NativeUtils.changeOrientation ->
// NativeUtilsIOS). Mặc định dọc (portal dọc). Info.plist phải khai CẢ dọc lẫn ngang
// thì iOS mới cho xoay sang chiều mà mặt nạ này cho phép. CHƯA build (chưa có Mac).
- (UIInterfaceOrientationMask) supportedInterfaceOrientations{
    return [NativeUtilsIOS supportedOrientationMask];
}

- (BOOL) shouldAutorotate {
    return YES;
}

// Thay didRotateFromInterfaceOrientation (khai tử từ iOS 8, iOS mới không chắc còn gọi).
// Xoay xong (completion) thì CCEAGLView đã layoutSubviews theo khung mới: báo số đo
// pixel cho cocos (CCApplication-ios.mm applicationScreenSizeChanged — đã vá như
// Android) RỒI mới báo JS (NativeUtils.onOrientationSettled), để JS đọc
// cc.view.getFrameSize() là đã ra chiều mới.
- (void)viewWillTransitionToSize:(CGSize)size
       withTransitionCoordinator:(id<UIViewControllerTransitionCoordinator>)coordinator {
    [super viewWillTransitionToSize:size withTransitionCoordinator:coordinator];
    [coordinator animateAlongsideTransition:nil
                                 completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
        [self reportScreenSize];
        [NativeUtilsIOS onViewTransitionFinished];
    }];
}

- (void)reportScreenSize {
    auto glview = cocos2d::Director::getInstance()->getOpenGLView();

    if (glview)
    {
        CCEAGLView *eaglview = (__bridge CCEAGLView *)glview->getEAGLView();

        if (eaglview)
        {
            [eaglview layoutIfNeeded];
            CGSize s = CGSizeMake([eaglview getWidth], [eaglview getHeight]);
            cocos2d::Application::getInstance()->applicationScreenSizeChanged((int) s.width, (int) s.height);
        }
    }
}

//fix not hide status on ios7
- (BOOL)prefersStatusBarHidden {
    return YES;
}

// Anh 09/12 (doi chieu Shuffle / SDL): an vach Home thi iOS BO QUA preferredScreenEdgesDeferringSystemGestures ->
// vuot day 1 lan la thoat (loi TestFlight ban 7). De vach Home hien (mo khi choi) + hoan moi mep: lan 1 vach sang,
// lan 2 moi ve Home. Hai co nay loai tru nhau (SDL_HINT_IOS_HIDE_HOME_INDICATOR = 2).
- (BOOL)prefersHomeIndicatorAutoHidden {
    return NO;
}

// Anh 08/12 (TestFlight ban 6): "keo nham tu day lam bay app ra ngoai" -> hoan cu chi he thong o mep duoi: lan vuot
// dau chi hien vach home, vuot lan nua moi ve man hinh chinh (man choi gia lap RGEmulatorViewController da lam vay).
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures {
    // Moi canh nhu Godot (Shuffle Now: vach home KHONG an, vuot lan 1 vach sang, lan 2 moi thoat).
    return UIRectEdgeAll;
}

- (void)didReceiveMemoryWarning {
    // Releases the view if it doesn't have a superview.
    [super didReceiveMemoryWarning];

    // Release any cached data, images, etc that aren't in use.
}


@end
