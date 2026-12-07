/** RGEmulatorViewController — xem .h. Mốc "x/6", "save x/3" trong log trùng tên mốc
 *  CrashTrail bên Android để đối chiếu log hai nền tảng. */
#if !__has_feature(objc_arc)
#error "RGEmulatorViewController.m phai bien dich voi -fobjc-arc"
#endif

#import "RGEmulatorViewController.h"

#import "NativeUtilsIOS.h"
#import "RGAudioOutput.h"
#import "RGEmulatorAdsHook.h"
#import "RGEmulatorBridge.h"
#import "RGEmulatorPaths.h"
#import "RGFrameView.h"
#import "RGGameControllerInput.h"
#import "RGGamePadView.h"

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

@implementation RGEmulatorViewController {
    NSString *_systemId, *_romName;
    const RgSystem *_sys;

    RGFrameView *_frameView;
    RGGamePadView *_pad;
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

    _pad = [[RGGamePadView alloc] initWithPadLayout:_sys ? _sys->pad : RG_PAD_GB];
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
    _frameView.frame = b;
    _pad.frame = b;
    _spinner.center = CGPointMake(CGRectGetMidX(b), CGRectGetMidY(b));
}

- (void)viewDidAppear:(BOOL)animated
{
    [super viewDidAppear:animated];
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
}

- (UIInterfaceOrientationMask)supportedInterfaceOrientations { return UIInterfaceOrientationMaskLandscape; }
- (UIInterfaceOrientation)preferredInterfaceOrientationForPresentation { return UIInterfaceOrientationLandscapeRight; }
- (BOOL)shouldAutorotate { return YES; }
- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return YES; }
/** Vuốt mép là chuyện thường khi chơi (ngón cái quẹt mép): bắt vuốt hai lần mới ra
 *  thanh hệ thống — cùng ý IMMERSIVE_STICKY bên Android. */
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures { return UIRectEdgeAll; }

// ── dựng phiên ───────────────────────────────────────────────────────────────

/** 1/6–3/6: tìm ROM + core + thư mục save ở luồng nền (RomStore.resolve có thể xoá ROM hỏng). */
- (void)resolveAsync
{
    NSString *sys = _systemId, *rom = _romName;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        NSLog(@"RGEmu: 1/6 resolving rom %@/%@", sys, rom);
        NSString *dir = [RGEmulatorPaths romDirForSystem:sys];
        char out[2048];
        int rc = rg_rom_resolve(dir.fileSystemRepresentation, rom.UTF8String, out, sizeof(out));
        NSString *romPath = rc == 0 ? [NSString stringWithUTF8String:out] : nil;
        NSString *core = [RGEmulatorPaths coreBinaryForSystem:sys];
        NSString *save = [RGEmulatorPaths saveDirForSystem:sys];
        dispatch_async(dispatch_get_main_queue(), ^{
            if (self->_closing) return;
            if (!romPath || !core || !self->_frameView) {
                NSLog(@"RGEmu: khong mo duoc %@/%@ (rom rc=%d, core=%@, metal=%d)", sys, rom, rc, core,
                      self->_frameView != nil);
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

        @autoreleasepool { rg_session_run_frame(); }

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
    _frameView.aspectProvider = ^float { return rg_session_info()->aspect_ratio; };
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
        // Ghi đồng bộ (như Java): vài trăm KB vài ms; đẩy nền thì đúng lúc bị giết lại chưa kịp ghi.
        [self runOnEmu:^{
            if (doPersist && rg_session_is_open()) rg_session_persist();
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
    [[NSNotificationCenter defaultCenter] removeObserver:self];
}

// ── menu tạm dừng ────────────────────────────────────────────────────────────

- (void)showPauseMenu
{
    if (_closing || _menuShowing || self.presentedViewController) return;
    _menuShowing = YES;
    [self updatePause];
    __weak RGEmulatorViewController *ws = self;
    UIAlertController *a = [UIAlertController alertControllerWithTitle:kMenuTitle message:nil
                                                        preferredStyle:UIAlertControllerStyleAlert];
    [a addAction:[UIAlertAction actionWithTitle:kMenuResume style:UIAlertActionStyleCancel
                                        handler:^(UIAlertAction *x) { [ws menuResume]; }]];
    [a addAction:[UIAlertAction actionWithTitle:kMenuRestart style:UIAlertActionStyleDefault
                                        handler:^(UIAlertAction *x) { [ws confirmRestart]; }]];
    [a addAction:[UIAlertAction actionWithTitle:kMenuQuit style:UIAlertActionStyleDefault
                                        handler:^(UIAlertAction *x) { [ws quitToGameList]; }]];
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
