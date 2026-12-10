/** RGEmulatorViewController — xem .h. Mốc "x/6", "save x/3" trong log trùng tên mốc
 *  CrashTrail bên Android để đối chiếu log hai nền tảng. */
#if !__has_feature(objc_arc)
#error "RGEmulatorViewController.m phai bien dich voi -fobjc-arc"
#endif

#import "RGEmulatorViewController.h"

#import "NativeUtilsIOS.h"
#import "NativeAnalyticsIOS.h"
#import "RGAudioOutput.h"
#import "RGEmulatorAdsHook.h"
#import "RGEmulatorBridge.h"
#import "RGEmulatorPaths.h"
#import "RGFrameView.h"
#import "RGGameControllerInput.h"
#import "RGGamePadView.h"
#import "RGPadView.h"
#import "premium/RGPremium.h"

#import <ImageIO/ImageIO.h>

#include <mach/mach_time.h>
#include <stdatomic.h>

#include "core/rg_core.h"
#include "core/rg_input.h"
#include "core/rg_rom.h"
#include "core/rg_save.h"
#include "core/rg_session.h"
#include "core/rg_systems.h"

// strings.xml bên Android (giữ nguyên câu tiếng Anh).
static NSString *const kMsgCannotLoad   = @"Cannot open this game";
static NSString *const kMsgNoVideo      = @"This game does not run on this device. Please try another one.";
static NSString *const kMsgResetState   = @"Saved progress was damaged. Starting this game from the beginning.";
static NSString *const kMsgResetAll     = @"Save data was damaged and had to be cleared. Sorry!";
static NSString *const kMenuTitle       = @"Game Paused";
static NSString *const kMenuResume      = @"Resume game";
static NSString *const kMenuRestart     = @"Restart game";
static NSString *const kMenuRestartAsk  = @"Start this game over from the beginning? Your saved progress will be lost.";
static NSString *const kMenuRestartYes  = @"Restart";
static NSString *const kMenuQuit        = @"Save and exit to game list";

/** LibretroGameActivity.FIRST_FRAME_TIMEOUT_MS */
static const NSTimeInterval kFirstFrameTimeout = 10.0;

static atomic_int s_busy;

static void rgLog(int level, const char *msg)
{
    if (level >= RG_LOG_INFO) NSLog(@"RGEmu: %s", msg);
}

// ── bảng menu ‖ (anh 08/12, TestFlight bản 6): thứ tự Remove Ads (nổi, đầu) > Resume > Restart > Save & exit, mỗi
// dòng có icon như menu ‖ Android (bảng teal viền xanh nhạt, icon trắng). UIAlertController không gắn icon được -> bảng
// riêng, trình bày overFullScreen để presentedViewController / _menuShowing chạy y như alert cũ.
@interface RGPauseMenuItem : NSObject
@property (nonatomic, copy) NSString *title;
@property (nonatomic, copy) NSString *symbol;
@property (nonatomic) BOOL hero;
@property (nonatomic, copy) void (^action)(void);
@end
@implementation RGPauseMenuItem
@end

@interface RGPauseMenuController : UIViewController
@property (nonatomic, copy) NSArray<RGPauseMenuItem *> *items;
@property (nonatomic, copy) void (^onDismissResume)(void);
@property (nonatomic) UIInterfaceOrientationMask orientations;
@end

@implementation RGPauseMenuController {
    UIView *_panel;
    BOOL _done;
}

- (instancetype)init
{
    if ((self = [super init])) {
        self.modalPresentationStyle = UIModalPresentationOverFullScreen;
        self.modalTransitionStyle = UIModalTransitionStyleCrossDissolve;
        _orientations = UIInterfaceOrientationMaskAll;
    }
    return self;
}

- (UIInterfaceOrientationMask)supportedInterfaceOrientations { return _orientations; }
- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return NO; }   // KHONG an: an thi bo qua deferral (RootViewController.mm)
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures { return UIRectEdgeAll; }

static UIColor *rgPmHex(uint32_t c, CGFloat a)
{
    return [UIColor colorWithRed:((c >> 16) & 255) / 255.0 green:((c >> 8) & 255) / 255.0 blue:(c & 255) / 255.0 alpha:a];
}

- (void)viewDidLoad
{
    [super viewDidLoad];
    self.view.backgroundColor = [UIColor colorWithWhite:0 alpha:0.5];
    UITapGestureRecognizer *tap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(tapOutside:)];
    tap.cancelsTouchesInView = NO;
    [self.view addGestureRecognizer:tap];

    _panel = [[UIView alloc] init];
    _panel.translatesAutoresizingMaskIntoConstraints = NO;
    _panel.backgroundColor = rgPmHex(0x0E2A33, 0.95);
    _panel.layer.cornerRadius = 16;
    _panel.layer.borderWidth = 1.5;
    _panel.layer.borderColor = rgPmHex(0x8FE3EC, 0.85).CGColor;
    _panel.layer.shadowColor = rgPmHex(0x5FD3E0, 1).CGColor;
    _panel.layer.shadowOpacity = 0.35;
    _panel.layer.shadowRadius = 14;
    _panel.layer.shadowOffset = CGSizeZero;
    [self.view addSubview:_panel];

    UILabel *title = [[UILabel alloc] init];
    title.text = kMenuTitle.uppercaseString;
    title.textColor = rgPmHex(0xBFEFF4, 1);
    title.font = [UIFont systemFontOfSize:15 weight:UIFontWeightHeavy];
    title.textAlignment = NSTextAlignmentCenter;

    UIStackView *stack = [[UIStackView alloc] init];
    stack.axis = UILayoutConstraintAxisVertical;
    stack.spacing = 0;
    stack.translatesAutoresizingMaskIntoConstraints = NO;
    [stack addArrangedSubview:title];
    [title.heightAnchor constraintEqualToConstant:40].active = YES;
    for (NSUInteger i = 0; i < self.items.count; i++) {
        RGPauseMenuItem *it = self.items[i];
        if (it.hero) {
            UIView *wrap = [[UIView alloc] init];
            UIButton *b = [self heroButton:it index:i];
            [wrap addSubview:b];
            [NSLayoutConstraint activateConstraints:@[
                [b.leadingAnchor constraintEqualToAnchor:wrap.leadingAnchor constant:14],
                [b.trailingAnchor constraintEqualToAnchor:wrap.trailingAnchor constant:-14],
                [b.topAnchor constraintEqualToAnchor:wrap.topAnchor constant:2],
                [b.bottomAnchor constraintEqualToAnchor:wrap.bottomAnchor constant:-10],
                [b.heightAnchor constraintEqualToConstant:54]]];
            [stack addArrangedSubview:wrap];
        } else {
            UIView *sep = [[UIView alloc] init];
            sep.backgroundColor = rgPmHex(0x8FE3EC, 0.25);
            [sep.heightAnchor constraintEqualToConstant:1].active = YES;
            [stack addArrangedSubview:sep];
            UIButton *b = [self rowButton:it index:i];
            [b.heightAnchor constraintEqualToConstant:50].active = YES;
            [stack addArrangedSubview:b];
        }
    }
    [_panel addSubview:stack];
    CGFloat w = MIN(340, MIN(self.view.bounds.size.width, self.view.bounds.size.height) * 0.88);
    [NSLayoutConstraint activateConstraints:@[
        [_panel.centerXAnchor constraintEqualToAnchor:self.view.centerXAnchor],
        [_panel.centerYAnchor constraintEqualToAnchor:self.view.centerYAnchor],
        [_panel.widthAnchor constraintEqualToConstant:w],
        [stack.leadingAnchor constraintEqualToAnchor:_panel.leadingAnchor],
        [stack.trailingAnchor constraintEqualToAnchor:_panel.trailingAnchor],
        [stack.topAnchor constraintEqualToAnchor:_panel.topAnchor constant:4],
        [stack.bottomAnchor constraintEqualToAnchor:_panel.bottomAnchor constant:-6]]];
}

- (void)viewWillAppear:(BOOL)animated
{
    [super viewWillAppear:animated];
    _panel.transform = CGAffineTransformMakeScale(0.86, 0.86);
    _panel.alpha = 0;
    [UIView animateWithDuration:0.32 delay:0 usingSpringWithDamping:0.72 initialSpringVelocity:0.4 options:0 animations:^{
        self->_panel.transform = CGAffineTransformIdentity;
        self->_panel.alpha = 1;
    } completion:nil];
}

- (void)viewDidAppear:(BOOL)animated
{
    [super viewDidAppear:animated];
    [self setNeedsUpdateOfScreenEdgesDeferringSystemGestures];
}

- (UIImage *)symbol:(NSString *)name size:(CGFloat)pt
{
    UIImageSymbolConfiguration *cfg = [UIImageSymbolConfiguration configurationWithPointSize:pt weight:UIImageSymbolWeightBold];
    return [[UIImage systemImageNamed:name withConfiguration:cfg] imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
}

- (UIButton *)rowButton:(RGPauseMenuItem *)it index:(NSUInteger)i
{
    UIButton *b = [UIButton buttonWithType:UIButtonTypeCustom];
    b.tag = (NSInteger)i;
    UIImageView *icon = [[UIImageView alloc] initWithImage:[self symbol:it.symbol size:(it.hero ? 20 : 18)]];
    icon.tintColor = it.hero ? rgPmHex(0x3A1E00, 1) : UIColor.whiteColor;
    icon.contentMode = UIViewContentModeCenter;
    icon.translatesAutoresizingMaskIntoConstraints = NO;
    icon.userInteractionEnabled = NO;
    UILabel *l = [[UILabel alloc] init];
    l.text = it.title.uppercaseString;
    l.textColor = it.hero ? rgPmHex(0x3A1E00, 1) : UIColor.whiteColor;
    l.font = it.hero ? [UIFont systemFontOfSize:18 weight:UIFontWeightHeavy]
                     : [UIFont systemFontOfSize:16 weight:UIFontWeightSemibold];
    l.adjustsFontSizeToFitWidth = YES;
    l.minimumScaleFactor = 0.75;
    l.translatesAutoresizingMaskIntoConstraints = NO;
    l.userInteractionEnabled = NO;
    [b addSubview:icon];
    [b addSubview:l];
    [NSLayoutConstraint activateConstraints:@[
        [icon.leadingAnchor constraintEqualToAnchor:b.leadingAnchor constant:(it.hero ? 18 : 22)],
        [icon.centerYAnchor constraintEqualToAnchor:b.centerYAnchor],
        [icon.widthAnchor constraintEqualToConstant:28],
        [l.leadingAnchor constraintEqualToAnchor:icon.trailingAnchor constant:16],
        [l.centerYAnchor constraintEqualToAnchor:b.centerYAnchor],
        [l.trailingAnchor constraintLessThanOrEqualToAnchor:b.trailingAnchor constant:-16]]];
    [b addTarget:self action:@selector(pick:) forControlEvents:UIControlEventTouchUpInside];
    [b addTarget:self action:@selector(down:) forControlEvents:UIControlEventTouchDown | UIControlEventTouchDragEnter];
    [b addTarget:self action:@selector(up:) forControlEvents:UIControlEventTouchUpOutside | UIControlEventTouchDragExit |
                                                             UIControlEventTouchCancel | UIControlEventTouchUpInside];
    return b;
}

- (UIButton *)heroButton:(RGPauseMenuItem *)it index:(NSUInteger)i
{
    UIButton *b = [self rowButton:it index:i];
    b.translatesAutoresizingMaskIntoConstraints = NO;
    // Nền vàng = ẢNH vẽ sẵn (gradient dọc + viền kem), giãn ngang theo nút (backgroundImage co giãn mép 20 pt).
    // Bản lớp CAGradientLayer không hiện trên Simulator (khung lớp không theo nút) -> bỏ.
    [b setBackgroundImage:[self heroBackground] forState:UIControlStateNormal];
    b.layer.cornerRadius = 14;
    b.layer.shadowColor = rgPmHex(0xFFB020, 1).CGColor;
    b.layer.shadowOpacity = 0.6;
    b.layer.shadowRadius = 10;
    b.layer.shadowOffset = CGSizeZero;
    // nhịp sáng: thu phóng nhẹ 1 -> 1,035 lặp, đủ "nổi" mà không loè
    CABasicAnimation *pulse = [CABasicAnimation animationWithKeyPath:@"transform.scale"];
    pulse.fromValue = @1.0;
    pulse.toValue = @1.035;
    pulse.duration = 0.9;
    pulse.autoreverses = YES;
    pulse.repeatCount = HUGE_VALF;
    pulse.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseInEaseOut];
    [b.layer addAnimation:pulse forKey:@"rgPulse"];
    return b;
}

- (UIImage *)heroBackground
{
    const CGFloat w = 60, h = 54, r = 14;
    UIGraphicsImageRendererFormat *fmt = [UIGraphicsImageRendererFormat preferredFormat];
    fmt.opaque = NO;
    UIGraphicsImageRenderer *rr = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(w, h) format:fmt];
    UIImage *img = [rr imageWithActions:^(UIGraphicsImageRendererContext *ctx) {
        CGContextRef c = ctx.CGContext;
        UIBezierPath *path = [UIBezierPath bezierPathWithRoundedRect:CGRectMake(0.75, 0.75, w - 1.5, h - 1.5) cornerRadius:r];
        CGContextSaveGState(c);
        [path addClip];
        CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
        CGFloat comps[] = { 1.0, 0.886, 0.478, 1.0,   1.0, 0.690, 0.125, 1.0,   1.0, 0.541, 0.0, 1.0 };
        CGFloat locs[] = { 0.0, 0.55, 1.0 };
        CGGradientRef gr = CGGradientCreateWithColorComponents(cs, comps, locs, 3);
        CGContextDrawLinearGradient(c, gr, CGPointMake(0, 0), CGPointMake(0, h), 0);
        CGGradientRelease(gr);
        CGColorSpaceRelease(cs);
        // vệt bóng trên (kính)
        [[UIColor colorWithWhite:1 alpha:0.28] setFill];
        [[UIBezierPath bezierPathWithRoundedRect:CGRectMake(4, 3, w - 8, h * 0.36) cornerRadius:r - 4] fill];
        CGContextRestoreGState(c);
        [rgPmHex(0xFFF3C4, 1) setStroke];
        path.lineWidth = 1.5;
        [path stroke];
    }];
    return [img resizableImageWithCapInsets:UIEdgeInsetsMake(0, 20, 0, 20) resizingMode:UIImageResizingModeStretch];
}

- (void)down:(UIButton *)b { b.alpha = 0.6; }
- (void)up:(UIButton *)b { b.alpha = 1; }

- (void)finishWith:(void (^)(void))act
{
    if (_done) return;
    _done = YES;
    UIViewController *p = self.presentingViewController;
    if (!p) { if (act) act(); return; }
    [p dismissViewControllerAnimated:YES completion:^{ if (act) act(); }];
}

- (void)pick:(UIButton *)b
{
    NSUInteger i = (NSUInteger)b.tag;
    [self finishWith:(i < self.items.count ? self.items[i].action : nil)];
}

- (void)tapOutside:(UITapGestureRecognizer *)t
{
    if (CGRectContainsPoint(_panel.frame, [t locationInView:self.view])) return;
    [self finishWith:self.onDismissResume];
}

@end

@implementation RGEmulatorViewController {
    NSString *_systemId, *_romName;
    NSString *_givenRomPath;   // Thư viện iOS: mở theo đường dẫn (nil = portal, tìm trong roms/<hệ>/)
    const RgSystem *_sys;

    RGFrameView *_frameView;
    UIView<RGTouchPad> *_pad;
    UIActivityIndicatorView *_spinner;
    RGAudioOutput *_audio;
    RGGameControllerInput *_gc;

    // luồng giả lập — _stop/_paused/_jobs/_threadExited chỉ đụng khi giữ _cond
    NSThread *_thread;
    NSCondition *_cond;
    NSMutableArray<dispatch_block_t> *_jobs;
    BOOL _stop, _paused, _threadExited;
    RgCoreApi _api;          // chỉ luồng giả lập
    BOOL _apiLoaded;         // chỉ luồng giả lập
    BOOL _busyHeld;          // @synchronized(self)

    // luồng chính
    NSString *_romPath, *_corePath, *_saveDir;
    BOOL _appeared, _resolved, _started, _sessionReady, _closing, _saveWritten;
    UIInterfaceOrientationMask _orientMask;   // 0 = ngang (mở game); sau 2,5 s đổi theo cảm biến (followSensor)
    BOOL _followSensor;
    BOOL _menuShowing, _adShowing, _inactive;
    int _startPressCount;
    NSTimer *_firstFrameTimer;
}

+ (BOOL)isBusy { return atomic_load(&s_busy) > 0; }

- (instancetype)initWithSystem:(NSString *)systemId romName:(NSString *)romName
{
    if (!(self = [super initWithNibName:nil bundle:nil])) return nil;
    _systemId = [systemId copy];
    _romName = [romName copy];
    _sys = rg_system_find(systemId.UTF8String);
    _cond = [NSCondition new];
    _jobs = [NSMutableArray array];
    atomic_fetch_add(&s_busy, 1);
    _busyHeld = YES;
    return self;
}

- (instancetype)initWithSystem:(NSString *)systemId romPath:(NSString *)romPath saveName:(NSString *)saveName
{
    if (!(self = [self initWithSystem:systemId romName:saveName])) return nil;
    _givenRomPath = [romPath copy];
    return self;
}

+ (NSString *)thumbPathForSaveDir:(NSString *)saveDir saveName:(NSString *)saveName
{
    return [saveDir stringByAppendingPathComponent:[saveName stringByAppendingString:@".thumb.png"]];
}

/** Luồng giả lập, SAU khi frame view đã detach (không còn ai đọc bộ đệm): ghi khung cuối ra PNG cạnh .state
 *  (ảnh ô lưu của Thư viện). Lỗi thì thôi, không ảnh hưởng save. */
static void rgWriteThumb(NSString *path)
{
    RgFrameQueue *q = rg_session_frames();
    const RgFrame *f = q ? rg_frame_queue_acquire(q) : NULL;
    if (!f || !f->seq || !f->rgba || f->width == 0 || f->height == 0) return;
    CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
    CGContextRef ctx = CGBitmapContextCreate(f->rgba, f->width, f->height, 8, f->width * 4, cs,
                                             kCGImageAlphaNoneSkipLast | kCGBitmapByteOrderDefault);
    CGImageRef img = ctx ? CGBitmapContextCreateImage(ctx) : NULL;
    if (img) {
        NSURL *url = [NSURL fileURLWithPath:path];
        CGImageDestinationRef d = CGImageDestinationCreateWithURL((__bridge CFURLRef)url, CFSTR("public.png"), 1, NULL);
        if (d) {
            CGImageDestinationAddImage(d, img, NULL);
            if (!CGImageDestinationFinalize(d)) NSLog(@"RGEmu: ghi anh luu loi %@", path);
            CFRelease(d);
        }
        CGImageRelease(img);
    }
    if (ctx) CGContextRelease(ctx);
    CGColorSpaceRelease(cs);
}

- (void)releaseBusy
{
    @synchronized (self) {
        if (!_busyHeld) return;
        _busyHeld = NO;
    }
    atomic_fetch_sub(&s_busy, 1);
}

// ── giao diện ─────────────────────────────────────────────────────────────────

- (void)viewDidLoad
{
    [super viewDidLoad];
    self.view.backgroundColor = [UIColor blackColor];
    self.view.multipleTouchEnabled = YES;

    _frameView = [[RGFrameView alloc] initWithFrame:self.view.bounds];
    if (_frameView) {
        _frameView.paused = YES;
        [self.view addSubview:_frameView];
    }

    // Tay cầm mới (khuôn chung Android/iOS 08/12/2026) cho cả 5 hệ; gói thiếu ảnh kit thì về pad cũ kiểu Lemuroid.
    if (_sys && [RGPadView isAvailableInDirectory:@"rgpad"])
        _pad = [[RGPadView alloc] initWithSystem:@(_sys->id) skinDirectory:@"rgpad"];
    else _pad = [[RGGamePadView alloc] initWithPadLayout:_sys ? _sys->pad : RG_PAD_GB];
    _pad.hidden = YES;   // hiện khi core đã sống (Android: setupVirtualPad sau khi dựng view)
    __weak RGEmulatorViewController *ws = self;
    _pad.onButton = ^(unsigned rid, BOOL pressed) {
        rg_input_set_button(0, RG_SRC_TOUCH_BUTTONS, rid, pressed);
        if (rid == RETRO_DEVICE_ID_JOYPAD_START && pressed) [ws countStartPress];
    };
    _pad.onDirection = ^(float x, float y) { rg_input_set_dpad_axis(0, RG_SRC_TOUCH_DPAD, x, y); };
    _pad.onMenu = ^{ [ws showPauseMenu]; };
    [self.view addSubview:_pad];

    if (@available(iOS 13.0, *)) {
        _spinner = [[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleLarge];
        _spinner.color = [UIColor whiteColor];
    } else {
        _spinner = [[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleWhiteLarge];
    }
    [self.view addSubview:_spinner];
    [_spinner startAnimating];

    NSNotificationCenter *nc = [NSNotificationCenter defaultCenter];
    [nc addObserver:self selector:@selector(appWillResignActive) name:UIApplicationWillResignActiveNotification object:nil];
    [nc addObserver:self selector:@selector(appDidEnterBackground) name:UIApplicationDidEnterBackgroundNotification object:nil];
    [nc addObserver:self selector:@selector(appDidBecomeActive) name:UIApplicationDidBecomeActiveNotification object:nil];
    [nc addObserver:self selector:@selector(appWillTerminate) name:UIApplicationWillTerminateNotification object:nil];

    [self resolveAsync];
}

- (void)viewDidLayoutSubviews
{
    [super viewDidLayoutSubviews];
    CGRect b = self.view.bounds;
    // Khuôn tay cầm 08/12: ngang = game cao hết màn, giữa; dọc = game rộng hết màn, ngay dưới vùng an toàn trên
    // (tay cầm phía dưới). Xoay chỉ đổi khung vẽ + bố cục pad, luồng giả lập chạy tiếp (không reset game).
    if (b.size.width < b.size.height) {
        CGFloat top = self.view.safeAreaInsets.top;
        _frameView.frame = CGRectMake(0, top, b.size.width, b.size.height - top);
        _frameView.alignTop = YES;
    } else {
        _frameView.frame = b;
        _frameView.alignTop = NO;
    }
    _pad.frame = b;
    _spinner.center = CGPointMake(CGRectGetMidX(b), CGRectGetMidY(b));
}

- (void)viewDidAppear:(BOOL)animated
{
    [super viewDidAppear:animated];
    // Anh 08/12 (ban 7): vuot tu day 1 lan van thoat -> nhac iOS doc lai deferral (xem RootViewController.mm viewDidAppear).
    [self setNeedsUpdateOfHomeIndicatorAutoHidden];
    [self setNeedsUpdateOfScreenEdgesDeferringSystemGestures];
#if TARGET_OS_SIMULATOR
    // Thu menu ‖ tren Simulator khong cham duoc: SIMCTL_CHILD_RG_DEBUG_PAUSE_MENU=1 -> mo menu sau 5 s.
    if (getenv("RG_DEBUG_PAUSE_MENU")) {
        __weak RGEmulatorViewController *wd = self;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(5 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
            [wd showPauseMenu];
        });
    }
#endif
    if (@available(iOS 16.0, *)) {
        // Portal dọc: xin xoay ngang rõ ràng (màn trình bày toàn màn hình tự xoay theo
        // supportedInterfaceOrientations, nhưng iOS 16+ cần nhắc lại cho chắc).
        [self setNeedsUpdateOfSupportedInterfaceOrientations];
        UIWindowScene *scene = self.view.window.windowScene;
        if (scene) {
            UIWindowSceneGeometryPreferencesIOS *p = [[UIWindowSceneGeometryPreferencesIOS alloc]
                initWithInterfaceOrientations:UIInterfaceOrientationMaskLandscape];
            [scene requestGeometryUpdateWithPreferences:p errorHandler:nil];
        }
    }
    _appeared = YES;
    [self maybeStart];
    // Khuôn bản 4: vào game luôn NGANG; sau 2,5 s theo cảm biến (dọc ↔ ngang, cả 2 chiều ngang) nếu máy không khoá xoay.
    __weak RGEmulatorViewController *wself = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(2.5 * NSEC_PER_SEC)), dispatch_get_main_queue(),
                   ^{ [wself startFollowingSensor]; });
#if TARGET_OS_SIMULATOR
    // Chỉ Simulator (thử qua SSH, không xoay tay được): RG_DEBUG_ROTATE=1 -> sau 20 s xoay dọc, 20 s nữa xoay ngang lại
    // (kiểm xoay không reset game + bố cục dọc). Đặt bằng SIMCTL_CHILD_RG_DEBUG_ROTATE.
    if (getenv("RG_DEBUG_ROTATE")) {
        if (@available(iOS 16.0, *)) {
            __weak RGEmulatorViewController *ws = self;
            void (^rot)(UIInterfaceOrientationMask) = ^(UIInterfaceOrientationMask m) {
                UIWindowScene *sc = ws.view.window.windowScene;
                if (!sc) return;
                NSLog(@"RGEmu: debug xoay -> %@", m == UIInterfaceOrientationMaskPortrait ? @"doc" : @"ngang");
                [ws applyOrientationMask:m];
            };
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 20 * NSEC_PER_SEC), dispatch_get_main_queue(),
                           ^{ rot(UIInterfaceOrientationMaskPortrait); });
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 40 * NSEC_PER_SEC), dispatch_get_main_queue(),
                           ^{ rot(UIInterfaceOrientationMaskLandscapeRight); });
        }
    }
    // RG_DEBUG_EXIT_AFTER=N (chỉ Simulator, SIMCTL_CHILD_RG_DEBUG_EXIT_AFTER): sau N giây "lưu rồi thoát" như nút thoát
    // -> thử quay lại Thư viện / menu, ô lưu + ảnh khung cuối, mở game kế tiếp trong cùng lượt chạy (không chạm được qua SSH).
    const char *exitAfter = getenv("RG_DEBUG_EXIT_AFTER");
    double exitSec = exitAfter ? atof(exitAfter) : 0;
    if (exitSec > 0) {
        __weak RGEmulatorViewController *we = self;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(exitSec * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
            NSLog(@"RGEmu: debug thoat sau %.0f s", exitSec);
            [we finishWithPersist:YES];
        });
    }
#endif
}

// Mở game ở màn ngang; sau 2,5 s mặt nạ chỉ gồm ĐÚNG hướng máy đang cầm (đổi theo thông báo xoay của UIDevice).
// Không dùng AllButUpsideDown: khi máy khoá xoay dọc, iOS sẽ tự kéo app về dọc — trái với "khoá xoay thì giữ ngang".
// Khoá xoay: UIDevice không báo đổi hướng -> mặt nạ đứng yên ở ngang. Giới hạn: lúc 2,5 s máy báo DỌC thì không phân
// biệt được "đang cầm dọc" với "khoá xoay dọc" (iOS không có API đọc khoá xoay) -> giữ ngang, chờ lần xoay kế.
- (UIInterfaceOrientationMask)supportedInterfaceOrientations
{
    return _orientMask ? _orientMask : UIInterfaceOrientationMaskLandscape;
}

- (void)startFollowingSensor
{
    if (_followSensor || _closing) return;
    _followSensor = YES;
    UIDevice *d = [UIDevice currentDevice];
    [d beginGeneratingDeviceOrientationNotifications];
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(deviceOrientationChanged:)
                                                 name:UIDeviceOrientationDidChangeNotification object:nil];
    UIDeviceOrientation o = d.orientation;
    NSLog(@"RGEmu: theo cam bien xoay (huong may luc 2,5 s = %ld)", (long)o);
    if (UIDeviceOrientationIsLandscape(o)) [self deviceOrientationChanged:nil];   // ngang phía bên kia -> lật theo
}

- (void)deviceOrientationChanged:(NSNotification *)n
{
    if (!_followSensor || _closing) return;
    UIInterfaceOrientationMask m;
    switch ([UIDevice currentDevice].orientation) {
        case UIDeviceOrientationPortrait: m = UIInterfaceOrientationMaskPortrait; break;
        case UIDeviceOrientationLandscapeLeft: m = UIInterfaceOrientationMaskLandscapeRight; break;   // máy trái = UI phải
        case UIDeviceOrientationLandscapeRight: m = UIInterfaceOrientationMaskLandscapeLeft; break;
        default: return;   // úp, ngửa, lộn ngược, không rõ: giữ nguyên
    }
    if (m == _orientMask) return;
    NSLog(@"RGEmu: cam bien -> %@", m == UIInterfaceOrientationMaskPortrait ? @"doc" : @"ngang");
    [self applyOrientationMask:m];
}

- (void)applyOrientationMask:(UIInterfaceOrientationMask)m
{
    _orientMask = m;
    if (@available(iOS 16.0, *)) {
        [self setNeedsUpdateOfSupportedInterfaceOrientations];
        UIWindowScene *sc = self.view.window.windowScene;
        if (sc)
            [sc requestGeometryUpdateWithPreferences:[[UIWindowSceneGeometryPreferencesIOS alloc]
                                                         initWithInterfaceOrientations:m] errorHandler:nil];
    } else {
        [UIViewController attemptRotationToDeviceOrientation];
    }
}
/**
 * Màn chơi bị GỠ bởi màn khác mà không qua finishWithPersist (anh 09/12, build 3: màn quảng cáo đóng kéo theo màn chơi được
 * mở đè lên nó). Không dọn thì phiên + luồng core vẫn chạy ngầm, cờ bận giữ nguyên, cocos đứng -> lần mở sau "Cannot open
 * this game" / app treo. Bị gỡ thật = không còn màn trình bày (menu tạm dừng / quảng cáo trong game trình bày TRÊN màn chơi
 * thì presentingViewController vẫn còn).
 */
- (void)viewDidDisappear:(BOOL)animated
{
    [super viewDidDisappear:animated];
    [self finishIfOrphaned];
}

- (void)finishIfOrphaned
{
    if (_closing || self.presentingViewController) return;
    NSLog(@"RGEmu: man choi bi go tu ben ngoai (started=%d) -> dong phien", _started);
    [NativeAnalyticsIOS logEvent:@"emu_removed_externally" item:_systemId ?: @""];
    [self finishWithPersist:_sessionReady];
}

- (UIInterfaceOrientation)preferredInterfaceOrientationForPresentation { return UIInterfaceOrientationLandscapeRight; }
- (BOOL)shouldAutorotate { return YES; }
- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return NO; }   // KHONG an: an thi bo qua deferral (RootViewController.mm)
/** Vuốt mép là chuyện thường khi chơi (ngón cái quẹt mép): bắt vuốt hai lần mới ra
 *  thanh hệ thống — cùng ý IMMERSIVE_STICKY bên Android. */
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures { return UIRectEdgeAll; }

// ── dựng phiên ───────────────────────────────────────────────────────────────

/** 1/6–3/6: tìm ROM + core + thư mục save ở luồng nền (RomStore.resolve có thể xoá ROM hỏng). */
- (void)resolveAsync
{
    NSString *sys = _systemId, *rom = _romName, *given = _givenRomPath;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        NSLog(@"RGEmu: 1/6 resolving rom %@/%@%@", sys, rom, given ? @" (thu vien, theo duong dan)" : @"");
        int rc = -1;
        NSString *romPath = nil;
        if (given) {
            // Thư viện: tệp người dùng nhập — không xoá khi hỏng (không phải kho tải lại được).
            NSDictionary *at = [[NSFileManager defaultManager] attributesOfItemAtPath:given error:nil];
            rc = (at && [at fileSize] > 0 && [at[NSFileType] isEqual:NSFileTypeRegular]) ? 0 : -1;
            romPath = rc == 0 ? given : nil;
        } else {
            NSString *dir = [RGEmulatorPaths romDirForSystem:sys];
            char out[2048];
            rc = rg_rom_resolve(dir.fileSystemRepresentation, rom.UTF8String, out, sizeof(out));
            romPath = rc == 0 ? [NSString stringWithUTF8String:out] : nil;
        }
        NSString *core = [RGEmulatorPaths coreBinaryForSystem:sys];
        NSString *save = [RGEmulatorPaths saveDirForSystem:sys];
        dispatch_async(dispatch_get_main_queue(), ^{
            if (self->_closing) return;
            if (!romPath || !core || !self->_frameView) {
                NSLog(@"RGEmu: khong mo duoc %@/%@ (rom rc=%d, core=%@, metal=%d)", sys, rom, rc, core,
                      self->_frameView != nil);
                [NativeAnalyticsIOS logEvent:@"emu_open_fail" params:@{ @"system": sys ?: @"",
                    @"reason": !romPath ? @"rom" : (!core ? @"core_missing" : @"metal") }];
                [self failAndFinish:kMsgCannotLoad];
                return;
            }
            NSLog(@"RGEmu: 2/6 rom resolved: %@, core=%@", romPath.lastPathComponent, core.lastPathComponent);
            self->_romPath = romPath;
            self->_corePath = core;
            self->_saveDir = save;
            self->_resolved = YES;
            [self maybeStart];
        });
    });
}

/** Chỉ dựng core khi màn đã thật sự hiện (bài học Android: dựng lúc cửa sổ chưa lên thì
 *  không ra khung nào — LibretroGameActivity hoãn tới onResume). */
- (void)maybeStart
{
    if (!_appeared || !_resolved || _started || _closing) return;
    _started = YES;
    double rate = [RGAudioOutput prepareSessionAndGetSampleRate];
    _audio = [[RGAudioOutput alloc] initWithSampleRate:rate];
    NSDictionary *args = @{ @"rate": @(rate) };
    _thread = [[NSThread alloc] initWithTarget:self selector:@selector(emuMain:) object:args];
    _thread.name = @"rg.emulator";
    _thread.qualityOfService = NSQualityOfServiceUserInteractive;
    _thread.stackSize = 8 * 1024 * 1024;   // core C hay dùng stack lớn (PS1 HLE, mGBA)
    [_thread start];
}

// ── luồng giả lập ────────────────────────────────────────────────────────────

- (void)emuMain:(NSDictionary *)args
{
    @autoreleasepool {
        char err[512] = {0};
        int code = RG_OK;
        NSLog(@"RGEmu: 3/6 loading core %@", _corePath.lastPathComponent);
        if (rg_core_load_dynamic(&_api, _corePath.fileSystemRepresentation, err, sizeof(err)) != 0) {
            code = RG_ERR_LOAD_LIBRARY;
        } else {
            _apiLoaded = YES;
            RgSessionConfig cfg;
            memset(&cfg, 0, sizeof(cfg));
            cfg.system_id = _systemId.UTF8String;
            cfg.rom_path = _romPath.fileSystemRepresentation;
            cfg.rom_name = _romName.UTF8String;
            cfg.system_dir = [RGEmulatorPaths systemDir].fileSystemRepresentation;
            cfg.save_dir = _saveDir.fileSystemRepresentation;
            cfg.audio_out_rate = (unsigned)[args[@"rate"] doubleValue];
            cfg.auto_restore = 1;
            cfg.use_crash_guard = 1;
            cfg.log = rgLog;
            code = rg_session_open(&_api, &cfg, err, sizeof(err));
        }
        if (code != RG_OK) {
            NSLog(@"RGEmu: core error %d: %s", code, err);
            [NativeAnalyticsIOS logEvent:@"emu_open_fail" params:@{ @"system": _systemId ?: @"", @"reason": @"core",
                @"code": @(code), @"detail": [NSString stringWithUTF8String:err] ?: @"" }];
            if (_apiLoaded) { rg_core_unload(&_api); _apiLoaded = NO; }
            dispatch_async(dispatch_get_main_queue(), ^{ [self failAndFinish:kMsgCannotLoad]; });
            [self threadExit];
            return;
        }
        RgSessionInfo info = *rg_session_info();
        dispatch_async(dispatch_get_main_queue(), ^{ [self sessionReady:info]; });
    }

    [self emuLoop];

    if (rg_session_is_open()) rg_session_close();
    if (_apiLoaded) { rg_core_unload(&_api); _apiLoaded = NO; }
    [self threadExit];
}

- (void)emuLoop
{
    mach_timebase_info_data_t tb;
    mach_timebase_info(&tb);
    uint64_t next = mach_absolute_time();
    BOOL firstFrameSent = NO, shutdownSent = NO;
    // Do fps thuc (log moi ~5 s): so khung core chay xong / thoi gian, + ms trung binh mot rg_session_run_frame
    // (gan 1000/fps nghia la CPU khong kip). Chi log, khong doi nhip.
    uint64_t statT0 = next, statBusy = 0;
    unsigned statFrames = 0;
    for (;;) {
        NSArray<dispatch_block_t> *jobs;
        BOOL stop, paused;
        [_cond lock];
        while (_paused && !_stop && _jobs.count == 0) [_cond wait];   // dừng hẳn, không quay CPU
        stop = _stop;
        paused = _paused;
        jobs = [_jobs copy];
        [_jobs removeAllObjects];
        [_cond unlock];
        for (dispatch_block_t j in jobs) j();
        if (stop) break;
        if (paused) { next = mach_absolute_time(); continue; }

        uint64_t f0 = mach_absolute_time();
        @autoreleasepool { rg_session_run_frame(); }
        uint64_t f1 = mach_absolute_time();
        statBusy += f1 - f0;
        statFrames++;
        double statSec = (double)(f1 - statT0) * tb.numer / tb.denom / 1e9;
        if (statSec >= 5.0) {
            NSLog(@"RGEmu: fps %.1f (core %.2f), run_frame tb %.2f ms", statFrames / statSec, rg_session_info()->fps,
                  (double)statBusy * tb.numer / tb.denom / 1e6 / statFrames);
            statT0 = f1; statBusy = 0; statFrames = 0;
        }

        if (!firstFrameSent && rg_session_first_frame_seen()) {
            firstFrameSent = YES;
            dispatch_async(dispatch_get_main_queue(), ^{ [self onFirstFrame]; });
        }
        if (!shutdownSent && rg_session_shutdown_requested()) {
            shutdownSent = YES;
            dispatch_async(dispatch_get_main_queue(), ^{ [self finishWithPersist:YES]; });
        }

        // Nhịp: fps của core (60.0988 NES, 59.7275 GBA, 50 PAL...). Âm thanh tự nắn tỉ lệ
        // ±0,5 % theo độ đầy vòng đệm (rg_audio) nên không cần đồng bộ cứng theo tiếng.
        double fps = rg_session_info()->fps;
        if (fps < 1) fps = 60;
        uint64_t period = (uint64_t)(1e9 / fps * tb.denom / tb.numer);
        next += period;
        uint64_t now = mach_absolute_time();
        if (next > now) mach_wait_until(next);
        else if (now - next > 4 * period) next = now;   // tụt xa (máy chậm, vừa tạm dừng): đừng chạy bù dồn
    }
}

- (void)threadExit
{
    NSArray<dispatch_block_t> *left;
    [_cond lock];
    _threadExited = YES;
    left = [_jobs copy];
    [_jobs removeAllObjects];
    [_cond unlock];
    // Việc còn treo (vd lưu lúc thoát): phiên đã đóng nên chúng thành vô hại, nhưng phải
    // chạy để bên đang chờ semaphore được thả.
    for (dispatch_block_t j in left) j();
    [self releaseBusy];
}

/** Đẩy việc sang luồng giả lập (mọi hàm rg_session_* phải chạy ở đó). */
- (void)runOnEmu:(dispatch_block_t)block wait:(BOOL)wait timeout:(double)seconds
{
    dispatch_semaphore_t sem = wait ? dispatch_semaphore_create(0) : nil;
    dispatch_block_t job = ^{
        block();
        if (sem) dispatch_semaphore_signal(sem);
    };
    [_cond lock];
    BOOL dead = _threadExited || !_thread;
    if (!dead) { [_jobs addObject:job]; [_cond signal]; }
    [_cond unlock];
    if (dead) return;
    if (sem && dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(seconds * NSEC_PER_SEC))) != 0)
        NSLog(@"RGEmu: viec tren luong gia lap qua %.0f s chua xong", seconds);
}

- (void)setCorePaused:(BOOL)p
{
    [_cond lock];
    _paused = p;
    [_cond signal];
    [_cond unlock];
    [_audio setMuted:p];
    if (p) [_pad releaseAll];
}

/** Dừng khi có bất kỳ thứ gì che: menu, quảng cáo, app không active. */
- (void)updatePause
{
    [self setCorePaused:(_menuShowing || _adShowing || _inactive)];
}

// ── sự kiện phiên (luồng chính) ──────────────────────────────────────────────

- (void)sessionReady:(RgSessionInfo)info
{
    if (_closing) return;
    _sessionReady = YES;
    NSLog(@"RGEmu: 5/6 core alive (%s %s) %ux%u %.3f fps", info.library_name, info.library_version,
          info.base_width, info.base_height, info.fps);
    [_spinner stopAnimating];
    [_frameView attachFrames:rg_session_frames() aspect:info.aspect_ratio];
    if ([_pad isKindOfClass:[RGPadView class]]) {
        // Khuôn tay cầm mới: game giữ tỉ lệ gốc của hệ (NES 256×240, SNES 256×224...), bố cục pad tính theo đúng tỉ lệ này.
        float ar = (float)[RGPadView aspectForSystem:@(_sys->id)];
        _frameView.aspectProvider = ^float { return ar; };
    } else {
        _frameView.aspectProvider = ^float { return rg_session_info()->aspect_ratio; };
    }
    _frameView.paused = NO;
    _pad.hidden = NO;
    [_audio attach:rg_session_audio()];
    [_audio start];
    _gc = [RGGameControllerInput new];
    [_gc start];
    [self announceRecovery:info.guard_result];
    _firstFrameTimer = [NSTimer scheduledTimerWithTimeInterval:kFirstFrameTimeout target:self
                                                      selector:@selector(failIfNoVideo) userInfo:nil repeats:NO];
    [self updatePause];
    NSLog(@"RGEmu: 6/6 session running");
}

- (void)onFirstFrame
{
    [_firstFrameTimer invalidate];
    _firstFrameTimer = nil;
}

/** LibretroGameActivity.failIfNoVideo: core dựng xong, không báo lỗi, mà không ra khung nào. */
- (void)failIfNoVideo
{
    _firstFrameTimer = nil;
    if (_closing || rg_session_first_frame_seen()) return;
    NSLog(@"RGEmu: core khong ra khung nao trong %.0f s", kFirstFrameTimeout);
    // Không lưu: chưa nạp save thì lưu là ghi đè bằng máy vừa bật. rg_session_close tự
    // gỡ dấu SaveCrashGuard (đây không phải ca save hỏng).
    [NativeUtilsIOS showToast:kMsgNoVideo];
    [self finishWithPersist:NO];
}

- (void)failAndFinish:(NSString *)msg
{
    if (_closing) return;
    [NativeUtilsIOS showToast:msg];
    [self finishWithPersist:NO];
}

- (void)announceRecovery:(int)guard
{
    if (guard == RG_GUARD_OK) return;
    [NativeUtilsIOS showToast:guard == RG_GUARD_DISCARDED_ALL ? kMsgResetAll : kMsgResetState];
}

/** Đường thoát duy nhất (finish() bên Java): lưu một lần rồi đóng. */
- (void)finishWithPersist:(BOOL)persist
{
    if (_closing) return;
    _closing = YES;
    [_firstFrameTimer invalidate];
    _firstFrameTimer = nil;
    if (self.presentedViewController) [self dismissViewControllerAnimated:NO completion:nil];
    [_pad releaseAll];
    // Gỡ người đọc bộ đệm TRƯỚC khi phiên giải phóng chúng.
    [_frameView detach];
    _frameView.aspectProvider = nil;
    [_audio stop];
    [_audio attach:NULL];
    [_gc stop];
    rg_input_reset_all();

    if (_started) {
        BOOL doPersist = persist && !_saveWritten;
        _saveWritten = YES;
        NSString *thumb = _saveDir ? [RGEmulatorViewController thumbPathForSaveDir:_saveDir saveName:_romName] : nil;
        // Ghi đồng bộ (như Java): vài trăm KB vài ms; đẩy nền thì đúng lúc bị giết lại chưa kịp ghi.
        [self runOnEmu:^{
            if (doPersist && rg_session_is_open()) {
                int r = rg_session_persist();
                if (r >= 0 && (r & 2) && thumb) rgWriteThumb(thumb);   // ảnh ô lưu (frame view đã detach ở trên)
            }
            rg_session_close();
        } wait:YES timeout:5];
        [_cond lock];
        _stop = YES;
        [_cond signal];
        [_cond unlock];
    } else {
        [self releaseBusy];
    }

    UIViewController *presenter = self.presentingViewController;
    if (presenter) {
        [presenter dismissViewControllerAnimated:NO completion:^{ [RGEmulatorBridge emulatorDidClose]; }];
    } else {
        [RGEmulatorBridge emulatorDidClose];
    }
}

// ── vòng đời app ─────────────────────────────────────────────────────────────

- (void)appWillResignActive
{
    _inactive = YES;
    [self updatePause];
}

- (void)appDidEnterBackground
{
    _inactive = YES;
    [self updatePause];
    if (!_sessionReady || _closing) return;
    // iOS có thể giết app ở nền mà không báo gì: lưu ngay lúc xuống nền. An toàn vì
    // rg_session_persist tự bỏ qua khi save cũ chưa nạp xong (không ghi đè bằng máy mới bật).
    UIApplication *app = [UIApplication sharedApplication];
    __block UIBackgroundTaskIdentifier bg = [app beginBackgroundTaskWithExpirationHandler:^{
        [app endBackgroundTask:bg];
        bg = UIBackgroundTaskInvalid;
    }];
    [self runOnEmu:^{ rg_session_persist(); } wait:YES timeout:3];
    if (bg != UIBackgroundTaskInvalid) [app endBackgroundTask:bg];
}

- (void)appDidBecomeActive
{
    _inactive = NO;
    [RGEmulatorBridge resuspendCocosIfNeeded];
    if (!_closing) [self updatePause];
}

- (void)appWillTerminate
{
    if (_sessionReady && !_closing) [self runOnEmu:^{ rg_session_persist(); } wait:YES timeout:2];
}

- (void)dealloc
{
    if (_followSensor) [[UIDevice currentDevice] endGeneratingDeviceOrientationNotifications];
    [[NSNotificationCenter defaultCenter] removeObserver:self];
}

// ── menu tạm dừng ────────────────────────────────────────────────────────────

- (void)showPauseMenu
{
    if (_closing || _menuShowing || self.presentedViewController) return;
    _menuShowing = YES;
    [self updatePause];
    __weak RGEmulatorViewController *ws = self;
    NSMutableArray<RGPauseMenuItem *> *items = [NSMutableArray array];
    RGPauseMenuItem *(^add)(NSString *, NSString *, void (^)(void)) = ^(NSString *t, NSString *sym, void (^act)(void)) {
        RGPauseMenuItem *it = [[RGPauseMenuItem alloc] init];
        it.title = t; it.symbol = sym; it.action = act;
        [items addObject:it];
        return it;
    };
    // Premium (07/12): CHỈ game retro có lối mua trong lúc chơi — dòng "Remove Ads" ở menu ‖ (casual / card
    // không có). Đã Premium / máy < iOS 15 thì không hiện. Anh 08/12: lên đầu + nổi (nút vàng nhịp sáng).
    if ([RGPremium isSupported] && ![RGPremium isPremium])
        add(@"Remove Ads", @"crown.fill", ^{ [ws showPremiumPlans]; }).hero = YES;
    add(kMenuResume, @"play.fill", ^{ [ws menuResume]; });
    add(kMenuRestart, @"arrow.counterclockwise", ^{ [ws confirmRestart]; });
    add(kMenuQuit, @"rectangle.portrait.and.arrow.right", ^{ [ws quitToGameList]; });
    RGPauseMenuController *m = [[RGPauseMenuController alloc] init];
    m.items = items;
    m.orientations = [self supportedInterfaceOrientations];
    m.onDismissResume = ^{ [ws menuResume]; };
    [self presentViewController:m animated:YES completion:nil];
}

// ── Premium: khung chức năng (bảng gói hệ thống; màn mua thật chờ mockup anh duyệt) ──────────────

- (void)showPremiumPlans
{
    if (_closing) return;
    __weak RGEmulatorViewController *ws = self;
    UIAlertController *wait = [UIAlertController alertControllerWithTitle:@"Remove Ads" message:@"Loading plans…"
                                                           preferredStyle:UIAlertControllerStyleAlert];
    [self presentViewController:wait animated:YES completion:nil];
    [RGPremium loadProducts:^(NSString *json) {
        NSDictionary *r = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding]
                                                          options:0 error:nil];
        [wait dismissViewControllerAnimated:NO completion:^{ [ws presentPlans:r]; }];
    }];
}

- (void)presentPlans:(NSDictionary *)r
{
    if (_closing) return;
    __weak RGEmulatorViewController *ws = self;
    NSArray *ps = [r[@"products"] isKindOfClass:[NSArray class]] ? r[@"products"] : @[];
    if (!ps.count) {
        [self premiumNotice:[r[@"message"] length] ? r[@"message"] : @"Premium plans are not available right now."];
        return;
    }
    NSMutableString *msg = [NSMutableString stringWithString:@"Premium removes all ads (interstitial and banner)."];
    for (NSDictionary *p in ps)
        if ([p[@"hasTrial"] boolValue])
            [msg appendFormat:@"\nYearly: %@-day free trial, then %@/year.", p[@"trialDays"], p[@"price"]];
    [msg appendString:@"\nAuto-renews until cancelled."];
    UIAlertController *a = [UIAlertController alertControllerWithTitle:@"Remove Ads" message:msg
                                                        preferredStyle:UIAlertControllerStyleAlert];
    NSDictionary *unit = @{ @"weekly": @"week", @"monthly": @"month", @"yearly": @"year" };
    for (NSDictionary *p in ps) {
        NSString *plan = p[@"plan"];
        NSString *t = [NSString stringWithFormat:@"%@ / %@", p[@"price"], unit[plan] ?: plan];
        [a addAction:[UIAlertAction actionWithTitle:t style:UIAlertActionStyleDefault
                                            handler:^(UIAlertAction *x) { [ws buyPremium:plan]; }]];
    }
    [a addAction:[UIAlertAction actionWithTitle:@"Restore Purchases" style:UIAlertActionStyleDefault
                                        handler:^(UIAlertAction *x) { [ws restorePremium]; }]];
    [a addAction:[UIAlertAction actionWithTitle:@"Not now" style:UIAlertActionStyleCancel
                                        handler:^(UIAlertAction *x) { [ws menuResume]; }]];
    [self presentViewController:a animated:YES completion:nil];
}

- (void)buyPremium:(NSString *)plan
{
    __weak RGEmulatorViewController *ws = self;
    [RGPremium purchase:plan completion:^(NSString *json) { [ws premiumResult:json]; }];
}

- (void)restorePremium
{
    __weak RGEmulatorViewController *ws = self;
    [RGPremium restore:^(NSString *json) { [ws premiumResult:json]; }];
}

- (void)premiumResult:(NSString *)json
{
    NSDictionary *r = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding]
                                                      options:0 error:nil];
    NSString *m = [r[@"message"] isKindOfClass:[NSString class]] ? r[@"message"] : @"";
    if (m.length) [self premiumNotice:m];
    else [self menuResume];   // người dùng tự huỷ -> về game
}

- (void)premiumNotice:(NSString *)m
{
    if (_closing) return;
    __weak RGEmulatorViewController *ws = self;
    UIAlertController *a = [UIAlertController alertControllerWithTitle:@"Remove Ads" message:m
                                                        preferredStyle:UIAlertControllerStyleAlert];
    [a addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleCancel
                                        handler:^(UIAlertAction *x) { [ws menuResume]; }]];
    if (self.presentedViewController) [self dismissViewControllerAnimated:NO completion:nil];
    [self presentViewController:a animated:YES completion:nil];
}

- (void)menuResume
{
    _menuShowing = NO;
    [self updatePause];
}

/** reset() không đụng file save, nhưng thoát sau đó sẽ lưu đè — nên hỏi lại một câu. */
- (void)confirmRestart
{
    if (_closing) return;
    __weak RGEmulatorViewController *ws = self;
    UIAlertController *a = [UIAlertController alertControllerWithTitle:kMenuRestart message:kMenuRestartAsk
                                                        preferredStyle:UIAlertControllerStyleAlert];
    [a addAction:[UIAlertAction actionWithTitle:@"Cancel" style:UIAlertActionStyleCancel
                                        handler:^(UIAlertAction *x) { [ws menuResume]; }]];
    [a addAction:[UIAlertAction actionWithTitle:kMenuRestartYes style:UIAlertActionStyleDestructive
                                        handler:^(UIAlertAction *x) { [ws doRestart]; }]];
    [self presentViewController:a animated:YES completion:nil];
}

- (void)doRestart
{
    [self runOnEmu:^{ rg_session_reset(); } wait:NO timeout:0];
    [self menuResume];
    [self maybeShowAd:@"emulator_restart"];
}

- (void)quitToGameList
{
    _menuShowing = NO;
    [self finishWithPersist:YES];
}

// ── quảng cáo (P2 cắm qua RGEmulatorAdsHook) ─────────────────────────────────

- (Class)adsHook
{
    Class c = NSClassFromString(@"RGEmulatorAds");
    return [c conformsToProtocol:@protocol(RGEmulatorAdsHook)] ? c : nil;
}

/** Cùng ngưỡng NUMBER_PRESS_TO_SHOW_ADS với Android; bị van chặn thì GIỮ bộ đếm. */
- (void)countStartPress
{
    Class<RGEmulatorAdsHook> hook = [self adsHook];
    if (!hook || _closing) return;
    _startPressCount++;
    int n = [hook numberPressToShowAds];
    if (n <= 0 || _startPressCount < n) return;
    if (![hook canShowAdInGame:@"press_start"]) return;
    _startPressCount = 0;
    [self showAd:@"press_start"];
}

- (void)maybeShowAd:(NSString *)placement
{
    Class<RGEmulatorAdsHook> hook = [self adsHook];
    if (hook && !_closing && [hook canShowAdInGame:placement]) [self showAd:placement];
}

- (void)showAd:(NSString *)placement
{
    Class<RGEmulatorAdsHook> hook = [self adsHook];
    if (!hook || _adShowing) return;
    _adShowing = YES;
    [self updatePause];
    __weak RGEmulatorViewController *ws = self;
    [hook showGameAdsFrom:self placement:placement done:^(BOOL shown) {
        dispatch_async(dispatch_get_main_queue(), ^{
            RGEmulatorViewController *s = ws;
            if (!s) return;
            s->_adShowing = NO;
            if (!s->_closing) [s updatePause];
        });
    }];
}

@end
