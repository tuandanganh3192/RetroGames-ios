/**
 * AdsIOS — xem AdsIOS.h. Chép hành vi của IronSourceAds.java + MyGameAds.java + BaseAds.java
 * (nhánh com.app.test.portrait @ 6544d8f8), chú thích gốc giải thích VÌ SAO nằm bên Java —
 * ở đây chỉ ghi chỗ iOS khác.
 *
 * Nhánh ios, P2 08/12/2026. CHƯA build / CHƯA chạy (chưa có Mac). Chỗ chưa chắc ghi "CHƯA CHẮC".
 *
 * API LevelPlay iOS dùng ở đây (đối chiếu tài liệu docs.unity.com/grow/levelplay/sdk/ios,
 * đọc 07/12/2026; SDK 9.8.0):
 *   LPMInitRequestBuilder initWithAppKey: / withUserId: / build
 *   LevelPlay initWithRequest:completion:(LPMConfiguration*, NSError*)
 *   LevelPlay setMetaDataWithKey:value:  ("is_test_suite" = "enable", TRƯỚC init)
 *   LevelPlay launchTestSuite:(UIViewController*)
 *   LPMInterstitialAd / LPMRewardedAd initWithAdUnitId:, .delegate, loadAd, isAdReady,
 *     showAdWithViewController:placementName:
 *   LPMBannerAdViewConfigBuilder setWithAdSize: / build; LPMAdSize bannerSize
 *   LPMBannerAdView initWithAdUnitId:config:, setDelegate:, loadAdWithViewController:,
 *     pauseAutoRefresh, resumeAutoRefresh, destroy
 *   Delegate (luôn trên luồng chính): didLoadAdWithAdInfo:, didFailToLoadAdWithAdUnitId:error:,
 *     didDisplayAdWithAdInfo:, didFailToDisplayAdWithAdInfo:error:, didClickAdWithAdInfo:,
 *     didCloseAdWithAdInfo:, didChangeAdInfo:, didRewardAdWithAdInfo:reward: (rewarded),
 *     didLeaveAppWithAdInfo: / didExpandAdWithAdInfo: / didCollapseAdWithAdInfo: (banner, optional)
 *
 * Delegate của interstitial và rewarded KHÔNG mang theo đối tượng quảng cáo, và tên hàm
 * trùng nhau giữa ba loại — nên mỗi loại một lớp delegate riêng (RGIntDelegate,
 * RGRewDelegate, RGBanDelegate), cả ba trỏ về RGAdsManager.
 *
 * Luồng: mọi thứ chạy trên luồng chính. Trên iOS luồng chính CŨNG là luồng cocos (cầu
 * jsb.reflection gọi vào đây từ luồng chính), nên không cần đẩy qua lại như Java
 * (mMainHandler / runOnUiThread). Chỉ NWPathMonitor báo từ hàng đợi riêng -> dispatch về main.
 * "Runnable có tên + removeCallbacks" của Java = performSelector:afterDelay: +
 * cancelPreviousPerformRequestsWithTarget:selector:object: (mỗi loại luôn giữ đúng một hẹn).
 */

#if !__has_feature(objc_arc)
#error "AdsIOS.mm can ARC: Compile Sources > AdsIOS.mm > Compiler Flags = -fobjc-arc"
#endif

#import "AdsIOS.h"
#import "NativeUtilsIOS.h"
#import "premium/RGPremium.h"

#import <UIKit/UIKit.h>
#import <Network/Network.h>
#import <AppTrackingTransparency/AppTrackingTransparency.h>
#import <IronSource/IronSource.h>

#include <time.h>
#include <string>

// ═════════════════════════════════════════════════════════════════════════════
// Hằng số — giữ đúng trị số bên Java
// ═════════════════════════════════════════════════════════════════════════════

static NSString* const kFallbackUserId = @"userId";          // IronSourceAds.FALLBACK_USER_ID

static const int kAdsNetworkIronSource = 0;                  // AdsNetwork.IronSourceAds
static const int kAdsTypeInterstitial = 0;                   // AdsType.Interstitial
static const int kAdsTypeRewarded = 1;                       // AdsType.RewardedVideo

static const int kGameAdNone = 0;                            // MyGameAds.GAME_AD_*
static const int kGameAdInterstitial = 1;
static const int kGameAdRewarded = 2;

static const int kAnchorBottom = 0;                          // BaseAds.BANNER_ANCHOR_*
static const int kAnchorTop = 1;

static const double kLoadTimeoutS = 45.0;                    // LOAD_TIMEOUT_MS
static const double kRetryBaseS = 2.0;                       // RETRY_BASE_MS
static const int kRetryMaxShift = 5;                         // 2s << 5 = 64s
static const double kNetBackDebounceS = 1.0;                 // NET_BACK_DEBOUNCE_MS
static const double kBannerSilenceMs = 90000.0;              // BANNER_SILENCE_MS
static const double kBannerWatchdogS = 20.0;                 // BANNER_WATCHDOG_MS
static const double kBannerLoadTimeoutS = 20.0;              // BANNER_LOAD_TIMEOUT_MS
static const int kBannerRetryMaxShift = 3;                   // 2s << 3 = 16s
static const double kTestAdDelayS = 0.35;                    // TEST_AD_DELAY_MS

static NSString* const kGatePlayCountKey = @"ads_gate.play_count";   // ads_gate/play_count

/**
 * Đồng hồ đơn điệu TÍNH CẢ lúc máy ngủ, mili giây — bản iOS của SystemClock.elapsedRealtime.
 * Trên Darwin CLOCK_MONOTONIC chạy tiếp khi máy ngủ (khác CLOCK_UPTIME_RAW / mach_absolute_time).
 */
static double rgNowMs()
{
    return (double)clock_gettime_nsec_np(CLOCK_MONOTONIC) / 1.0e6;
}

static NSString* rgPlistString(NSString* key)
{
    id v = [[NSBundle mainBundle] objectForInfoDictionaryKey:key];
    if ([v isKindOfClass:[NSString class]]) {
        NSString* s = [(NSString*)v stringByTrimmingCharactersInSet:
                       [NSCharacterSet whitespaceAndNewlineCharacterSet]];
        if (s.length > 0 && ![s hasPrefix:@"$("]) return s;
    }
    return nil;
}

static NSString* rgPick(NSString* fromConfig, NSString* plistKey)
{
    NSString* c = [fromConfig stringByTrimmingCharactersInSet:
                   [NSCharacterSet whitespaceAndNewlineCharacterSet]];
    if (c.length > 0) return c;
    NSString* p = rgPlistString(plistKey);
    return p ? p : @"";
}

static UIWindow* rgAdsWindow()
{
    id<UIApplicationDelegate> d = [UIApplication sharedApplication].delegate;
    if ([d respondsToSelector:@selector(window)] && d.window) return d.window;
    return nil;
}

/** View cocos (CCEAGLView) — banner gắn vào đây, như mBannerParentLayout bên AppActivity. */
static UIView* rgAdsRootView()
{
    return rgAdsWindow().rootViewController.view;
}

/** Màn đang ở trên cùng: quảng cáo toàn màn phải trình từ đây (rate / ATT có thể đang mở). */
static UIViewController* rgAdsTopVC()
{
    UIViewController* vc = rgAdsWindow().rootViewController;
    while (vc.presentedViewController) vc = vc.presentedViewController;
    return vc;
}

/** IronSourceAds.adLine: mạng nào thắng, qua bidding hay waterfall, giá bao nhiêu. */
static NSString* rgAdLine(LPMAdInfo* info)
{
    if (!info) return @"adInfo = nil";
    @try {
        NSString* precision = info.precision ?: @"";
        BOOL bidding = [precision caseInsensitiveCompare:@"BID"] == NSOrderedSame;
        return [NSString stringWithFormat:
                @"mang = %@ | instance = %@ | duong = %@ (precision %@) | doanh thu = %@ | format = %@ | auction = %@",
                info.adNetwork, info.instanceName, bidding ? @"BIDDING" : @"waterfall",
                precision, info.revenue, info.adFormat, info.auctionId];
    } @catch (NSException* e) {
        // Đổi bản SDK là mất getter. Log là thứ phụ, không được làm đổ app.
        return [NSString stringWithFormat:@"adInfo (khong doc duoc chi tiet): %@", info];
    }
}

static void rgAdsLog(NSString* fmt, ...) NS_FORMAT_FUNCTION(1, 2);
static void rgAdsLog(NSString* fmt, ...)
{
    va_list ap;
    va_start(ap, fmt);
    NSString* s = [[NSString alloc] initWithFormat:fmt arguments:ap];
    va_end(ap);
    NSLog(@"AdsIOS: %@", s);
}

// ═════════════════════════════════════════════════════════════════════════════
// RGAdsManager — trạng thái của IronSourceAds + MyGameAds (Java) gộp làm một
// ═════════════════════════════════════════════════════════════════════════════

@class RGIntDelegate, RGRewDelegate, RGBanDelegate;

@interface RGAdsManager : NSObject
+ (instancetype)shared;
@end

@interface RGIntDelegate : NSObject <LPMInterstitialAdDelegate>
@property (nonatomic, weak) RGAdsManager* mgr;
@end
@interface RGRewDelegate : NSObject <LPMRewardedAdDelegate>
@property (nonatomic, weak) RGAdsManager* mgr;
@end
@interface RGBanDelegate : NSObject <LPMBannerAdViewDelegate>
@property (nonatomic, weak) RGAdsManager* mgr;
@end

@interface RGAdsManager () {
    // ── khoá (từ config / Info.plist) ──
    NSString* _appKey;
    NSString* _interstitialId;
    NSString* _rewardedId;
    NSString* _bannerId;
    BOOL _testSuite;

    // ── MyGameAds.java ──
    int _adsNetwork;
    int _adsType;
    int _numberPressToShowAds;
    int _firstFreePlays;
    int _minAdIntervalSeconds;
    BOOL _remoteShowBanner;
    BOOL _remoteLoaded;
    BOOL _removedAds;
    BOOL _testMode;
    double _lastShownMs;

    // ── ATT + init ──
    BOOL _startRequested;      // JS đã gọi loadRemoteData ít nhất một lần
    BOOL _attInFlight;
    BOOL _attWaitActive;       // chờ app active mới hỏi ATT được
    BOOL _initDone;
    BOOL _initInFlight;
    int _initRetries;

    // ── interstitial / rewarded ──
    LPMInterstitialAd* _interstitial;
    LPMRewardedAd* _rewarded;
    RGIntDelegate* _intDelegate;
    RGRewDelegate* _rewDelegate;
    BOOL _interstitialLoading;
    BOOL _rewardedLoading;
    int _interstitialRetries;
    int _rewardedRetries;
    // Listener bên ObjC (đường P3); nil = gọi ngược JS — y như BaseAds.java.
    void (^_interstitialClosed)(void);
    void (^_rewardedClosed)(void);
    void (^_rewardedRewarded)(void);

    // ── banner ──
    LPMBannerAdView* _banner;
    RGBanDelegate* _banDelegate;
    UIView* _bannerParent;
    NSArray<NSLayoutConstraint*>* _bannerConstraints;
    int _bannerAnchor;
    BOOL _bannerRequested;
    // Premium (07/12): màn đang mở có XIN banner không (JS showBanner / hideBanner). Khác _bannerRequested
    // (banner đang được dựng): Premium ẩn banner nhưng nhớ lời xin, hết hạn thì dựng lại cho đúng màn.
    BOOL _bannerWanted;
    int _bannerWantedAnchor;
    NSString* _bannerWantedPlacement;
    BOOL _bannerEverLoaded;
    BOOL _bannerLoading;
    BOOL _bannerRetryPending;
    int _bannerRetries;
    double _bannerLastSignalMs;
    int _bannerHeightPx;

    // ── mạng ──
    nw_path_monitor_t _netMonitor;
    int _netState;             // -1 chưa biết, 0 mất, 1 có
}
@end

@implementation RGAdsManager

- (int)numberPressToShowAds { return _numberPressToShowAds; }

+ (instancetype)shared
{
    static RGAdsManager* s = nil;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ s = [[RGAdsManager alloc] init]; });
    return s;
}

- (instancetype)init
{
    if ((self = [super init])) {
        _appKey = _interstitialId = _rewardedId = _bannerId = @"";
        _bannerAnchor = kAnchorBottom;
        _netState = -1;
        _intDelegate = [RGIntDelegate new]; _intDelegate.mgr = self;
        _rewDelegate = [RGRewDelegate new]; _rewDelegate.mgr = self;
        _banDelegate = [RGBanDelegate new]; _banDelegate.mgr = self;

        // Cửa hồi phục thứ nhất: app quay lại tiền cảnh (= AppActivity.onResume -> onNetworkBack).
        [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(appDidBecomeActive:)
                                                     name:UIApplicationDidBecomeActiveNotification object:nil];
        [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(premiumChanged:)
                                                     name:RGPremiumChangedNotification object:nil];
        [self watchNetwork];
    }
    return self;
}

// ═════════════════════════════════════════════════════════════════════════════
// Gọi ngược JS
// ═════════════════════════════════════════════════════════════════════════════

- (void)evalJs:(const char*)js
{
    rgIosEvalJs(std::string(js));
}

- (void)invokeInterstitialClosed
{
    void (^b)(void) = _interstitialClosed;
    _interstitialClosed = nil;
    if (b) { b(); return; }
    [self evalJs:"MyGameAds.getInstance().onInterstitialAdClosed()"];
}

- (void)invokeRewardedClosed
{
    void (^b)(void) = _rewardedClosed;
    _rewardedClosed = nil;
    if (b) { b(); return; }
    [self evalJs:"MyGameAds.getInstance().onRewardedVideoClosed()"];
}

- (void)invokeRewardedRewarded
{
    void (^b)(void) = _rewardedRewarded;
    _rewardedRewarded = nil;
    if (b) { b(); return; }
    [self evalJs:"MyGameAds.getInstance().onRewardedVideoRewarded()"];
}

- (void)notifyBannerHeightChanged:(int)px
{
    if (!rgIosIsJsBootDone()) return;   // = AppActivity.isJsBootDone() bên Java
    std::string js = "MyGameAds.getInstance().onBannerHeightChanged(" + std::to_string(px) + ")";
    rgIosEvalJs(js);
}

- (void)notifyNetworkBackToJs
{
    if (!rgIosIsJsBootDone()) return;
    [self evalJs:"(function(){ try {"
                 " if (typeof JsonRemoteConfig !== 'undefined'"
                 "  && JsonRemoteConfig.getInstance"
                 "  && JsonRemoteConfig.getInstance().onNetworkBack)"
                 "   JsonRemoteConfig.getInstance().onNetworkBack();"
                 "} catch (e) {} })();"];
}

// ═════════════════════════════════════════════════════════════════════════════
// Cấu hình từ JS
// ═════════════════════════════════════════════════════════════════════════════

- (void)configureAppKey:(NSString*)appKey interstitial:(NSString*)i rewarded:(NSString*)r banner:(NSString*)b
{
    NSString* k = rgPick(appKey, @"RGLevelPlayAppKey");
    NSString* ii = rgPick(i, @"RGLevelPlayInterstitialId");
    NSString* rr = rgPick(r, @"RGLevelPlayRewardedId");
    NSString* bb = rgPick(b, @"RGLevelPlayBannerId");
    if (_initDone || _initInFlight) {
        // LevelPlay không init lại được trong một phiên; khoá mới (config vừa về) đã
        // nằm trong cache JS và sẽ ăn ở lần mở app sau.
        if (![k isEqualToString:_appKey] || ![ii isEqualToString:_interstitialId]
            || ![rr isEqualToString:_rewardedId] || ![bb isEqualToString:_bannerId])
            rgAdsLog(@"khoa LevelPlay doi giua phien, an o lan mo app sau");
        return;
    }
    _appKey = k; _interstitialId = ii; _rewardedId = rr; _bannerId = bb;
}

- (void)setTestSuite:(BOOL)on
{
    if (_initDone || _initInFlight) return;
    _testSuite = on;
}

- (void)loadRemoteData:(int)adsNetwork adsType:(int)adsType numberPress:(int)np
        firstFreePlays:(int)ffp minInterval:(int)mi showBanner:(BOOL)sb
{
    rgAdsLog(@"adsNetwork: %d, adsType: %d, numberPressToShowAds: %d, firstFreePlays: %d, "
             "minAdIntervalSeconds: %d, remoteShowBanner: %d", adsNetwork, adsType, np, ffp, mi, sb);
    _adsNetwork = adsNetwork;
    _adsType = adsType;
    _numberPressToShowAds = np;
    _firstFreePlays = ffp;
    _minAdIntervalSeconds = mi;
    _remoteShowBanner = sb;
    _remoteLoaded = YES;

    // Không tự hiện banner — JS gọi showBanner ở đúng màn. Cấu hình nói "tắt" thì hạ xuống.
    if (![self canShowBanner]) [self hideBanner];

    // Lượt đầu: ATT rồi init (Android init ở AppActivity.onCreate, xem AdsIOS.h).
    if (!_startRequested) {
        _startRequested = YES;
        [self requestTrackingThenInit];
    } else if (!_initDone) {
        // Máy mới cài: lượt đầu chạy bằng cache RỖNG (chưa có app key) nên startInit bỏ về;
        // config về sau mang khoá -> thử init lại ngay (startInit tự gác ATT / lượt đang bay).
        [self startInit];
    }
}

- (void)setTestMode:(BOOL)on   { rgAdsLog(@"setTestMode: %d", on); _testMode = on; }
- (void)setRemovedAds:(BOOL)on { rgAdsLog(@"setRemovedAds: %d", on); _removedAds = on; }

// ═════════════════════════════════════════════════════════════════════════════
// ATT — hỏi trước khi init SDK
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Hộp ATT chỉ hiện khi app đang ACTIVE. Gọi lúc chưa active (splash vừa dựng, đang có
 * hộp hệ thống khác) thì iOS trả notDetermined ngay mà không hỏi — nên chờ
 * UIApplicationDidBecomeActiveNotification rồi hỏi.
 *
 * Người dùng chọn gì cũng init SDK: từ chối thì SDK chạy không IDFA (vẫn có quảng cáo,
 * giá thấp hơn). Hộp không hiện được (vẫn notDetermined) cũng init luôn, lần mở app
 * sau hỏi lại — không bao giờ để quảng cáo chờ ATT vô hạn.
 */
- (void)requestTrackingThenInit
{
    _attWaitActive = NO;
    if (_attInFlight || _initDone) return;
    if (@available(iOS 14, *)) {
        if ([ATTrackingManager trackingAuthorizationStatus] == ATTrackingManagerAuthorizationStatusNotDetermined
            && rgPlistString(@"NSUserTrackingUsageDescription")) {
            if ([UIApplication sharedApplication].applicationState != UIApplicationStateActive) {
                rgAdsLog(@"ATT: app chua active, cho");
                _attWaitActive = YES;
                return;
            }
            _attInFlight = YES;
            __weak RGAdsManager* weakSelf = self;
            [ATTrackingManager requestTrackingAuthorizationWithCompletionHandler:
             ^(ATTrackingManagerAuthorizationStatus status) {
                dispatch_async(dispatch_get_main_queue(), ^{
                    RGAdsManager* me = weakSelf;
                    if (!me) return;
                    me->_attInFlight = NO;
                    rgAdsLog(@"ATT xong, status = %lu", (unsigned long)status);
                    [me startInit];
                });
            }];
            return;
        }
    }
    [self startInit];
}

- (void)appDidBecomeActive:(NSNotification*)note
{
    if (_attWaitActive) {
        // Giữ cờ chờ tới lúc requestTrackingThenInit chạy, để không đường nào (onNetworkBack,
        // config về) lách vào init trước hộp ATT. Một nhịp ngắn cho cửa sổ ổn định (CHƯA CHẮC
        // cần; vài bản iOS 17 bỏ qua request gọi ngay trong lượt becomeActive).
        [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(requestTrackingThenInit) object:nil];
        [self performSelector:@selector(requestTrackingThenInit) withObject:nil afterDelay:0.5];
        return;
    }
    if (_attInFlight) return;   // hộp ATT vừa đóng cũng bắn becomeActive
    if (!_startRequested) return;
    // = IronSourceAds.onResume -> onNetworkBack.
    [self onNetworkBack];
}

// ═════════════════════════════════════════════════════════════════════════════
// Init (IronSourceAds.startInit)
// ═════════════════════════════════════════════════════════════════════════════

- (void)scheduleInitRetry
{
    double delay = kRetryBaseS * (double)(1 << MIN(_initRetries, kRetryMaxShift));
    _initRetries++;
    rgAdsLog(@"init thu lai sau %.0fs (lan %d)", delay, _initRetries);
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(startInit) object:nil];
    [self performSelector:@selector(startInit) withObject:nil afterDelay:delay];
}

- (void)initTimeout
{
    if (_initDone || !_initInFlight) return;
    rgAdsLog(@"init: khong hoi am sau %.0fs, mo khoa va thu lai", kLoadTimeoutS);
    _initInFlight = NO;
    [self scheduleInitRetry];
}

- (void)startInit
{
    if (_initDone || _initInFlight || _attInFlight || _attWaitActive || !_startRequested) return;
    if (_appKey.length == 0) {
        // Chưa có app key iOS (config chưa đặt levelPlayAppKeyIOS, Info.plist cũng trống):
        // không init, mọi cổng quảng cáo đóng — game vẫn chạy, nút WATCH xám.
        rgAdsLog(@"CHUA CO APP KEY LevelPlay iOS -> khong init quang cao");
        return;
    }
    _initInFlight = YES;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(initTimeout) object:nil];
    [self performSelector:@selector(initTimeout) withObject:nil afterDelay:kLoadTimeoutS];

    if (_testSuite) {
        // Tài liệu: setMetaData TRƯỚC init, launchTestSuite SAU khi init xong.
        [LevelPlay setMetaDataWithKey:@"is_test_suite" value:@"enable"];
    }

    LPMInitRequestBuilder* builder = [[LPMInitRequestBuilder alloc] initWithAppKey:_appKey];
    [builder withUserId:kFallbackUserId];
    LPMInitRequest* req = [builder build];

    rgAdsLog(@"LevelPlay init (appKey %@)", _appKey);
    __weak RGAdsManager* weakSelf = self;
    [LevelPlay initWithRequest:req completion:^(LPMConfiguration* _Nullable config, NSError* _Nullable error) {
        // Tài liệu không hứa luồng cho completion của init -> ép về luồng chính.
        dispatch_async(dispatch_get_main_queue(), ^{
            RGAdsManager* me = weakSelf;
            if (!me) return;
            [NSObject cancelPreviousPerformRequestsWithTarget:me selector:@selector(initTimeout) object:nil];
            me->_initInFlight = NO;
            if (error) {
                rgAdsLog(@"onInitFailed %@", error.localizedDescription);
                [me scheduleInitRetry];
                return;
            }
            rgAdsLog(@"onInitSuccess");
            me->_initDone = YES;
            me->_initRetries = 0;
            [me initRewardedAd];
            [me initInterstitialAd];
            [me buildBannerAfterInit];
            if (me->_testSuite) {
                UIViewController* vc = rgAdsTopVC();
                if (vc) [LevelPlay launchTestSuite:vc];
            }
        });
    }];
}

// ═════════════════════════════════════════════════════════════════════════════
// Mạng (IronSourceAds.watchNetwork / onNetworkBack)
// ═════════════════════════════════════════════════════════════════════════════

- (void)watchNetwork
{
    if (_netMonitor) return;
    _netMonitor = nw_path_monitor_create();
    __weak RGAdsManager* weakSelf = self;
    nw_path_monitor_set_update_handler(_netMonitor, ^(nw_path_t path) {
        int st = (nw_path_get_status(path) == nw_path_status_satisfied) ? 1 : 0;
        dispatch_async(dispatch_get_main_queue(), ^{
            RGAdsManager* me = weakSelf;
            if (!me) return;
            int prev = me->_netState;
            me->_netState = st;
            // Chỉ khi mạng VỪA thông (mất -> có). "Satisfied" = hệ thống đã thấy đường ra
            // internet, tương đương NET_CAPABILITY_VALIDATED bên Android (CHƯA CHẮC khớp
            // hẳn ca DNS chết rồi sống — iOS không báo riêng ca đó).
            if (st == 1 && prev == 0) [me postNetworkBack];
        });
    });
    nw_path_monitor_set_queue(_netMonitor, dispatch_get_global_queue(QOS_CLASS_UTILITY, 0));
    nw_path_monitor_start(_netMonitor);
}

/** Gộp tin dồn dập làm một (NET_BACK_DEBOUNCE_MS). */
- (void)postNetworkBack
{
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(onNetworkBack) object:nil];
    [self performSelector:@selector(onNetworkBack) withObject:nil afterDelay:kNetBackDebounceS];
}

- (void)onNetworkBack
{
    rgAdsLog(@"onNetworkBack: co mang lai / quay lai app, thu lai ngay");
    [self notifyNetworkBackToJs];

    if (!_initDone) {
        _initRetries = 0;
        [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(startInit) object:nil];
        [self startInit];
        return;
    }
    _interstitialRetries = 0;
    _rewardedRetries = 0;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(loadInterstitial) object:nil];
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(loadRewarded) object:nil];
    if (_interstitial && ![_interstitial isAdReady]) [self loadInterstitial];
    if (_rewarded && ![_rewarded isAdReady]) [self loadRewarded];

    _bannerRetries = 0;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    [self kickBanner:@"onNetworkBack"];
}

// ═════════════════════════════════════════════════════════════════════════════
// Rewarded
// ═════════════════════════════════════════════════════════════════════════════

- (void)initRewardedAd
{
    if (_rewardedId.length == 0) { rgAdsLog(@"chua co ad unit rewarded iOS"); return; }
    _rewarded = [[LPMRewardedAd alloc] initWithAdUnitId:_rewardedId];
    _rewarded.delegate = _rewDelegate;
    [self loadRewarded];
}

- (void)rewardedTimeout
{
    if (!_rewardedLoading) return;
    rgAdsLog(@"RewardedAd: khong hoi am sau %.0fs, mo khoa va thu lai", kLoadTimeoutS);
    _rewardedLoading = NO;
    [self scheduleRewardedRetry];
}

- (void)loadRewarded
{
    if (!_rewarded || _rewardedLoading) return;
    _rewardedLoading = YES;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(rewardedTimeout) object:nil];
    [self performSelector:@selector(rewardedTimeout) withObject:nil afterDelay:kLoadTimeoutS];
    [_rewarded loadAd];
}

- (void)scheduleRewardedRetry
{
    double delay = kRetryBaseS * (double)(1 << MIN(_rewardedRetries, kRetryMaxShift));
    _rewardedRetries++;
    rgAdsLog(@"RewardedAd thu lai sau %.0fs (lan %d)", delay, _rewardedRetries);
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(loadRewarded) object:nil];
    [self performSelector:@selector(loadRewarded) withObject:nil afterDelay:delay];
}

- (BOOL)isRewardedVideoReadyRaw
{
    BOOL r = (_rewarded != nil && [_rewarded isAdReady]);
    if (!r) [self loadRewarded];
    return r;
}

- (void)showRewardedRaw
{
    if (_rewarded && [_rewarded isAdReady]) {
        [_rewarded showAdWithViewController:rgAdsTopVC() placementName:nil];
    }
}

- (void)rewOnLoaded:(LPMAdInfo*)info
{
    rgAdsLog(@"RewardedAd da nap << %@", rgAdLine(info));
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(rewardedTimeout) object:nil];
    _rewardedLoading = NO;
    _rewardedRetries = 0;
}

- (void)rewOnLoadFailed:(NSError*)error
{
    rgAdsLog(@"RewardedAd onAdLoadFailed %@", error.localizedDescription);
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(rewardedTimeout) object:nil];
    _rewardedLoading = NO;
    [self scheduleRewardedRetry];
}

- (void)rewOnDisplayFailed:(NSError*)error
{
    rgAdsLog(@"RewardedAd onAdDisplayFailed %@", error.localizedDescription);
    // PHẢI gọi listener đóng dù không hiện được (game chờ nó). Không gọi thưởng.
    [self invokeRewardedClosed];
    [self loadRewarded];
}

- (void)rewOnClosed
{
    rgAdsLog(@"RewardedAd onAdClosed");
    [self loadRewarded];
    [self invokeRewardedClosed];
}

- (void)rewOnRewarded
{
    rgAdsLog(@"RewardedAd onAdRewarded");
    [self invokeRewardedRewarded];
}

// ═════════════════════════════════════════════════════════════════════════════
// Interstitial
// ═════════════════════════════════════════════════════════════════════════════

- (void)initInterstitialAd
{
    if (_interstitialId.length == 0) { rgAdsLog(@"chua co ad unit interstitial iOS"); return; }
    _interstitial = [[LPMInterstitialAd alloc] initWithAdUnitId:_interstitialId];
    _interstitial.delegate = _intDelegate;
    [self loadInterstitial];
}

- (void)interstitialTimeout
{
    if (!_interstitialLoading) return;
    rgAdsLog(@"InterstitialAd: khong hoi am sau %.0fs, mo khoa va thu lai", kLoadTimeoutS);
    _interstitialLoading = NO;
    [self scheduleInterstitialRetry];
}

- (void)loadInterstitial
{
    if (!_interstitial || _interstitialLoading) return;
    _interstitialLoading = YES;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(interstitialTimeout) object:nil];
    [self performSelector:@selector(interstitialTimeout) withObject:nil afterDelay:kLoadTimeoutS];
    [_interstitial loadAd];
}

- (void)scheduleInterstitialRetry
{
    double delay = kRetryBaseS * (double)(1 << MIN(_interstitialRetries, kRetryMaxShift));
    _interstitialRetries++;
    rgAdsLog(@"InterstitialAd thu lai sau %.0fs (lan %d)", delay, _interstitialRetries);
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(loadInterstitial) object:nil];
    [self performSelector:@selector(loadInterstitial) withObject:nil afterDelay:delay];
}

- (BOOL)isInterstitialReadyRaw
{
    BOOL r = (_interstitial != nil && [_interstitial isAdReady]);
    if (!r) [self loadInterstitial];
    return r;
}

- (void)showInterstitialRaw
{
    if (_interstitial && [_interstitial isAdReady]) {
        [_interstitial showAdWithViewController:rgAdsTopVC() placementName:nil];
        [RGPremium noteInterstitialShown];   // đếm cho lời mời Premium (mọi game, cả JS lẫn màn giả lập)
    }
}

- (void)intOnLoaded:(LPMAdInfo*)info
{
    rgAdsLog(@"InterstitialAd da nap << %@", rgAdLine(info));
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(interstitialTimeout) object:nil];
    _interstitialLoading = NO;
    _interstitialRetries = 0;
}

- (void)intOnLoadFailed:(NSError*)error
{
    rgAdsLog(@"InterstitialAd onAdLoadFailed %@", error.localizedDescription);
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(interstitialTimeout) object:nil];
    _interstitialLoading = NO;
    [self scheduleInterstitialRetry];
}

- (void)intOnDisplayFailed:(NSError*)error
{
    rgAdsLog(@"InterstitialAd onAdDisplayFailed %@", error.localizedDescription);
    [self invokeInterstitialClosed];
    [self loadInterstitial];
}

- (void)intOnClosed
{
    rgAdsLog(@"InterstitialAd onAdClosed");
    [self loadInterstitial];
    [self invokeInterstitialClosed];
}

// ═════════════════════════════════════════════════════════════════════════════
// Van tần suất (MyGameAds.java)
// ═════════════════════════════════════════════════════════════════════════════

- (BOOL)networkReady
{
    // getAdsNetworkInstance(): chỉ có nhánh IronSource.
    return _adsNetwork == kAdsNetworkIronSource;
}

- (int)playCount
{
    return (int)[[NSUserDefaults standardUserDefaults] integerForKey:kGatePlayCountKey];
}

- (void)notePlayStarted
{
    int played = [self playCount];
    if (played <= _firstFreePlays)
        [[NSUserDefaults standardUserDefaults] setInteger:played + 1 forKey:kGatePlayCountKey];
}

- (BOOL)isInterstitialReady
{
    if (_removedAds) return NO;
    return [self networkReady] ? [self isInterstitialReadyRaw] : NO;
}

- (BOOL)isRewardedVideoReady
{
    if (_removedAds) return NO;
    return [self networkReady] ? [self isRewardedVideoReadyRaw] : NO;
}

- (int)pickGameAd
{
    // Hỏi CẢ HAI (mỗi hàm tự nạp lại khi trống) — xem MyGameAds.pickGameAd.
    BOOL intReady = [self isInterstitialReady];
    BOOL rewReady = [self isRewardedVideoReady];
    int pick = kGameAdNone;
    if (_adsType == kAdsTypeInterstitial) {
        if (intReady) pick = kGameAdInterstitial;
    } else if (_adsType == kAdsTypeRewarded) {
        if (rewReady) pick = kGameAdRewarded;
        else if (intReady) pick = kGameAdInterstitial;
    }
    rgAdsLog(@"pickGameAd: adsType %d, interstitial %d, rewarded %d -> %d", _adsType, intReady, rewReady, pick);
    return pick;
}

/** Premium chặn MỌI quảng cáo không do người chơi chủ động xin: interstitial + "game ad" (kể cả khi adsType
 *  = rewarded, tức rewarded ÉP xem lúc mở game / giữa ván) + banner. Rewarded người chơi tự bấm để lấy
 *  thưởng (showRewardedForReward) KHÔNG đi qua đây. Đứng TRƯỚC chế độ test: test cũng phải thấy Premium chặn. */
- (BOOL)premiumBlocks:(NSString*)what
{
    if (![RGPremium isPremium]) return NO;
    rgAdsLog(@"%@: PREMIUM -> khong chieu", what);
    return YES;
}

- (BOOL)isGameAdsReady
{
    if ([self premiumBlocks:@"isGameAdsReady"]) return NO;
    if (_testMode) return YES;
    return [self pickGameAd] != kGameAdNone;
}

- (BOOL)passesGates:(NSString*)reason
{
    if (_testMode) { rgAdsLog(@"canShowAd(%@): TEST MODE -> cho phep", reason); return YES; }
    if (!_remoteLoaded) { rgAdsLog(@"canShowAd(%@): chua nap remote config -> chan", reason); return NO; }
    int played = [self playCount];
    if (played <= _firstFreePlays) {
        rgAdsLog(@"canShowAd(%@): luot choi mien phi %d/%d", reason, played, _firstFreePlays);
        return NO;
    }
    double now = rgNowMs();
    if (_lastShownMs != 0 && (now - _lastShownMs) < _minAdIntervalSeconds * 1000.0) {
        rgAdsLog(@"canShowAd(%@): chan, chi moi %.0fms", reason, now - _lastShownMs);
        return NO;
    }
    return [self isGameAdsReady];
}

- (BOOL)grant:(NSString*)reason
{
    _lastShownMs = rgNowMs();
    rgAdsLog(@"canShowAd(%@): cho phep", reason);
    return YES;
}

- (BOOL)canShowAdOnGameOpen
{
    [self notePlayStarted];
    if ([self premiumBlocks:@"canShowAd(open_game)"]) return NO;
    return [self passesGates:@"open_game"] && [self grant:@"open_game"];
}

- (BOOL)canShowAdInGame:(NSString*)reason
{
    NSString* r = reason.length ? reason : @"in_game";
    if ([self premiumBlocks:[NSString stringWithFormat:@"canShowAd(%@)", r]]) return NO;
    return [self passesGates:r] && [self grant:r];
}

- (BOOL)canShowRewardedForReward
{
    return !_removedAds && [self isRewardedVideoReady];
}

- (void)testNote:(NSString*)what
{
    NSString* msg = [@"[ADS TEST] " stringByAppendingString:what];
    rgAdsLog(@"%@", msg);
    [NativeUtilsIOS showToast:msg];
}

- (BOOL)showRewardedForRewardClosed:(void (^)(void))closed rewarded:(void (^)(void))rewarded fromJs:(BOOL)fromJs
{
    if (!fromJs && _testMode) {
        // Đường ObjC (P3) không có MyGameAds.js mô phỏng hộ -> giả lập tại đây (như Java).
        [self testNote:@"REWARDED SHOWED"];
        void (^c)(void) = [closed copy], (^w)(void) = [rewarded copy];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(kTestAdDelayS * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{
            [self testNote:@"REWARDED EARNED + CLOSED"];
            if (w) w();
            if (c) c();
        });
        return YES;
    }
    if (![self networkReady]) return NO;
    if (![self canShowRewardedForReward]) {
        rgAdsLog(@"showRewardedForReward: khong co hang, khong chieu");
        return NO;
    }
    _lastShownMs = rgNowMs();
    rgAdsLog(@"showRewardedForReward: chieu");
    // Cất listener TRƯỚC khi chiếu (BaseAds "CAT LISTENER TRUOC, CHIEU SAU").
    _rewardedClosed = [closed copy];
    _rewardedRewarded = [rewarded copy];
    [self showRewardedRaw];
    return YES;
}

- (int)showGameAdsClosed:(void (^)(void))closed fromJs:(BOOL)fromJs
{
    if ([self premiumBlocks:@"showGameAds"]) return kGameAdNone;   // bên gọi tự đi tiếp (hợp đồng None)
    if (_testMode && !fromJs) {
        [self testNote:@"ADS SHOWED"];
        [RGPremium noteInterstitialShown];
        void (^c)(void) = [closed copy];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(kTestAdDelayS * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{
            [self testNote:@"ADS CLOSED"];
            if (c) c();
        });
        return kGameAdInterstitial;
    }
    if (_testMode && fromJs) {
        // MyGameAds.js tự mô phỏng khi test, không bao giờ gọi xuống đây; phòng xa thì
        // giữ đúng hợp đồng Java: mô phỏng + gọi ngược JS onInterstitialAdClosed.
        [self testNote:@"ADS SHOWED"];
        [RGPremium noteInterstitialShown];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(kTestAdDelayS * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{
            [self testNote:@"ADS CLOSED"];
            [self invokeInterstitialClosed];
        });
        return kGameAdInterstitial;
    }
    if (![self networkReady]) return kGameAdNone;

    int pick = [self pickGameAd];
    if (pick == kGameAdInterstitial) {
        _interstitialClosed = [closed copy];
        [self showInterstitialRaw];
    } else if (pick == kGameAdRewarded) {
        _rewardedClosed = [closed copy];
        _rewardedRewarded = nil;
        [self showRewardedRaw];
    }
    return pick;
}

// ═════════════════════════════════════════════════════════════════════════════
// Banner (IronSourceAds.java phần BANNER)
// ═════════════════════════════════════════════════════════════════════════════

- (BOOL)canShowBanner
{
    return _remoteLoaded && !_removedAds && _remoteShowBanner && ![RGPremium isPremium];
}

- (BOOL)bannerWentSilent
{
    if (!_bannerEverLoaded) return NO;
    if (_bannerLoading) return NO;
    if (_bannerLastSignalMs <= 0) return NO;
    return (rgNowMs() - _bannerLastSignalMs) > kBannerSilenceMs;
}

- (void)armBannerWatchdog
{
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(bannerWatchdogTick) object:nil];
    if (!_bannerRequested) return;
    [self performSelector:@selector(bannerWatchdogTick) withObject:nil afterDelay:kBannerWatchdogS];
}

- (void)bannerWatchdogTick
{
    [self kickBanner:@"watchdog"];
    [self armBannerWatchdog];
}

- (void)kickBanner:(NSString*)why
{
    if (!_bannerRequested || !rgAdsRootView()) return;

    if (_bannerEverLoaded) {
        if (![self bannerWentSilent]) return;
        rgAdsLog(@"kickBanner(%@): banner cam tieng %.0fs, dung view moi", why,
                 (rgNowMs() - _bannerLastSignalMs) / 1000.0);
        [self destroyBannerView];
        _bannerEverLoaded = NO;
        _bannerRetries = 0;
        _bannerRetryPending = NO;
        [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    }

    if (!_initDone) {
        rgAdsLog(@"kickBanner(%@): SDK chua init xong, thuc init", why);
        [self startInit];
        return;
    }
    if ([why isEqualToString:@"onNetworkBack"] && _banner) {
        rgAdsLog(@"kickBanner(onNetworkBack): bo view dung hoi mat mang, lam lai tu dau");
        [self destroyBannerView];
        _bannerRetries = 0;
        _bannerRetryPending = NO;
        [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    }
    if (!_banner) {
        rgAdsLog(@"kickBanner(%@): chua co view, dung banner", why);
        [self showBannerAnchor:_bannerAnchor placement:why];
        return;
    }
    if (_bannerLoading || _bannerRetryPending) return;
    rgAdsLog(@"kickBanner(%@): view co san nhung khong ai nap, phat lai", why);
    [self loadBannerNow];
}

- (void)retryBannerTick
{
    _bannerRetryPending = NO;
    if (_bannerRetries >= 2 && _bannerRetries % 2 == 0) {
        rgAdsLog(@"Banner: truot %d luot lien, dung lai view moi", _bannerRetries);
        [self destroyBannerView];
    }
    [self kickBanner:@"retry"];
}

- (void)bannerTimeout
{
    if (!_bannerLoading) return;
    rgAdsLog(@"Banner: khong hoi am sau %.0fs, view da chet, dung cai moi", kBannerLoadTimeoutS);
    [self destroyBannerView];
    [self scheduleBannerRetry];
}

- (void)loadBannerNow
{
    if (!_banner || _bannerLoading) return;
    if (_bannerEverLoaded) return;
    UIViewController* vc = rgAdsWindow().rootViewController;
    if (!vc) return;
    _bannerLoading = YES;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(bannerTimeout) object:nil];
    [self performSelector:@selector(bannerTimeout) withObject:nil afterDelay:kBannerLoadTimeoutS];
    rgAdsLog(@"Banner: phat mot luot nap (lan thu %d)", _bannerRetries + 1);
    [_banner loadAdWithViewController:vc];
}

- (void)buildBannerAfterInit
{
    if (!_bannerRequested) return;
    if (_bannerEverLoaded) return;
    [self destroyBannerView];
    _bannerRetries = 0;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    rgAdsLog(@"buildBannerAfterInit: dung lai banner cho man dang mo");
    [self showBannerAnchor:_bannerAnchor placement:@"AfterInit"];
}

- (void)destroyBannerView
{
    if (!_banner) return;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(bannerTimeout) object:nil];
    _bannerLoading = NO;
    @try {
        if (_bannerConstraints) [NSLayoutConstraint deactivateConstraints:_bannerConstraints];
        [_banner removeFromSuperview];
        [_banner destroy];
    } @catch (NSException* e) {
        rgAdsLog(@"destroyBannerView: %@", e);
    }
    _banner = nil;
    _bannerParent = nil;
    _bannerConstraints = nil;
    _bannerHeightPx = 0;
}

- (void)scheduleBannerRetry
{
    double delay = kRetryBaseS * (double)(1 << MIN(_bannerRetries, kBannerRetryMaxShift));
    _bannerRetries++;
    rgAdsLog(@"Banner thu lai sau %.0fs (lan %d)", delay, _bannerRetries);
    _bannerRetryPending = YES;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    [self performSelector:@selector(retryBannerTick) withObject:nil afterDelay:delay];
}

/** Neo giữa ngang, mép trên / dưới VÙNG AN TOÀN (khác Android: Android neo mép layout). */
- (void)applyBannerConstraints
{
    if (!_banner || !_bannerParent) return;
    if (_bannerConstraints) [NSLayoutConstraint deactivateConstraints:_bannerConstraints];
    LPMAdSize* size = [LPMAdSize bannerSize];
    UILayoutGuide* g = _bannerParent.safeAreaLayoutGuide;
    NSLayoutConstraint* edge = (_bannerAnchor == kAnchorTop)
        ? [_banner.topAnchor constraintEqualToAnchor:g.topAnchor]
        : [_banner.bottomAnchor constraintEqualToAnchor:g.bottomAnchor];
    _bannerConstraints = @[
        edge,
        [_banner.centerXAnchor constraintEqualToAnchor:_bannerParent.centerXAnchor],
        [_banner.widthAnchor constraintEqualToConstant:(CGFloat)size.width],
        [_banner.heightAnchor constraintEqualToConstant:(CGFloat)size.height],
    ];
    [NSLayoutConstraint activateConstraints:_bannerConstraints];
}

/**
 * Chiều cao PIXEL mà banner "ăn" vào màn tính từ mép màn hình: phần vùng an toàn ở
 * mép đó + chính banner, nhân contentScaleFactor của CCEAGLView (cocos đo khung bằng
 * pixel khi bật retina — main.js enableRetina) -> cùng đơn vị cc.view.getScaleY().
 * CHƯA CHẮC: kiểm trên máy thật bằng log "onBannerHeightChanged" so với ảnh chụp.
 */
- (int)measureBannerPx
{
    if (!_banner || !_bannerParent) return 0;
    [_bannerParent layoutIfNeeded];
    CGFloat h = _banner.bounds.size.height;
    if (h <= 0) return 0;
    UIEdgeInsets in = _bannerParent.safeAreaInsets;
    CGFloat inset = (_bannerAnchor == kAnchorTop) ? in.top : in.bottom;
    CGFloat scale = _bannerParent.contentScaleFactor > 0 ? _bannerParent.contentScaleFactor
                                                          : [UIScreen mainScreen].scale;
    return (int)ceil((h + inset) * scale);
}

- (void)ensureBanner:(UIView*)parent
{
    if (_banner && _bannerParent == parent) return;
    if (_banner) {
        [_banner removeFromSuperview];
        _bannerParent = parent;
        [parent addSubview:_banner];
        _bannerConstraints = nil;
        [self applyBannerConstraints];
        return;
    }
    if (_bannerId.length == 0) { rgAdsLog(@"chua co ad unit banner iOS"); return; }

    // Cỡ 320x50 cố định, KHÔNG adaptive — cùng lý do bên Java (adaptive ăn quá nhiều chiều cao).
    LPMBannerAdViewConfigBuilder* cb = [LPMBannerAdViewConfigBuilder new];
    [cb setWithAdSize:[LPMAdSize bannerSize]];
    LPMBannerAdViewConfig* cfg = [cb build];
    _banner = [[LPMBannerAdView alloc] initWithAdUnitId:_bannerId config:cfg];
    [_banner setDelegate:_banDelegate];
    _banner.translatesAutoresizingMaskIntoConstraints = NO;

    _bannerParent = parent;
    [parent addSubview:_banner];
    [self applyBannerConstraints];
    [self loadBannerNow];
}

- (void)showBannerAnchor:(int)anchor placement:(NSString*)placement
{
    UIView* parent = rgAdsRootView();
    if (!parent) return;

    _bannerRequested = YES;
    BOOL anchorChanged = (anchor != _bannerAnchor);
    _bannerAnchor = anchor;
    [self armBannerWatchdog];

    if (!_initDone) {
        rgAdsLog(@"showBanner: SDK chua init xong, hen dung banner sau khi init");
        return;
    }

    [self ensureBanner:parent];
    if (!_banner) return;
    if (anchorChanged) [self applyBannerConstraints];

    _banner.hidden = NO;
    [_banner resumeAutoRefresh];
    [_bannerParent bringSubviewToFront:_banner];
    if (_bannerEverLoaded) _bannerLastSignalMs = rgNowMs();

    if (_bannerEverLoaded) {
        // Đổi neo -> phần vùng an toàn đổi -> đo lại thay vì báo số cũ.
        int px = [self measureBannerPx];
        if (px > 0) _bannerHeightPx = px;
    }
    if (_bannerHeightPx > 0) [self notifyBannerHeightChanged:_bannerHeightPx];

    [self loadBannerNow];
}

- (void)showBanner:(int)anchor placement:(NSString*)placement
{
    _bannerWanted = YES;
    _bannerWantedAnchor = (anchor == kAnchorTop ? kAnchorTop : kAnchorBottom);
    _bannerWantedPlacement = [placement copy];
    if (![self canShowBanner]) {
        if ([RGPremium isPremium]) rgAdsLog(@"showBanner(%@): PREMIUM -> an banner", placement);
        [self hideBannerView];
        return;
    }
    if (![self networkReady]) return;
    rgAdsLog(@"showBanner anchor=%d placement=%@", anchor, placement);
    [self showBannerAnchor:(anchor == kAnchorTop ? kAnchorTop : kAnchorBottom) placement:placement];
}

- (void)hideBanner
{
    _bannerWanted = NO;
    [self hideBannerView];
}

/** Ẩn view banner, báo JS cao 0 (nội dung giãn lại, không chừa khoảng trống), giữ nguyên lời xin của màn. */
- (void)hideBannerView
{
    BOOL was = _bannerRequested;
    _bannerRequested = NO;
    if (was && !_banner) [self notifyBannerHeightChanged:0];
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(bannerWatchdogTick) object:nil];
    if (!_banner) return;
    _banner.hidden = YES;
    [_banner pauseAutoRefresh];
    [self notifyBannerHeightChanged:0];
}

/** Mua / restore xong -> ẩn banner ngay; hết hạn / hoàn tiền -> dựng lại banner nếu màn đang mở có xin. */
- (void)premiumChanged:(NSNotification*)n
{
    if (![n.userInfo[@"changed"] boolValue]) return;
    if ([RGPremium isPremium]) {
        rgAdsLog(@"Premium BAT: an banner, thoi interstitial");
        [self hideBannerView];
        [self notifyBannerHeightChanged:0];
    } else if (_bannerWanted) {
        rgAdsLog(@"Premium TAT: dung lai banner cho man dang mo (%@)", _bannerWantedPlacement);
        [self showBanner:_bannerWantedAnchor placement:_bannerWantedPlacement ?: @""];
    } else {
        rgAdsLog(@"Premium TAT: man dang mo khong xin banner");
    }
}

- (BOOL)isBannerVisible
{
    return _banner != nil && _bannerRequested && !_banner.hidden;
}

- (int)getBannerHeightPx
{
    return [self isBannerVisible] ? _bannerHeightPx : 0;
}

- (void)relayoutBanner
{
    if (!_banner) return;
    [self applyBannerConstraints];
    int px = [self measureBannerPx];
    if (px > 0) {
        _bannerHeightPx = px;
        [self notifyBannerHeightChanged:(_bannerRequested ? px : 0)];
    }
}

- (void)banOnLoaded:(LPMAdInfo*)info
{
    _bannerEverLoaded = YES;
    _bannerLastSignalMs = rgNowMs();
    _bannerLoading = NO;
    _bannerRetries = 0;
    _bannerRetryPending = NO;
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(retryBannerTick) object:nil];
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(bannerTimeout) object:nil];
    [self armBannerWatchdog];
    // Đo SAU một vòng layout (như mBanner.post bên Java). KHÔNG gác "h != số cũ".
    dispatch_async(dispatch_get_main_queue(), ^{
        int px = [self measureBannerPx];
        if (px > 0) {
            self->_bannerHeightPx = px;
            [self notifyBannerHeightChanged:(self->_bannerRequested && !self->_banner.hidden) ? px : 0];
        }
    });
    rgAdsLog(@"Banner da nap << %@", rgAdLine(info));
}

- (void)banOnLoadFailed:(NSError*)error
{
    _bannerLoading = NO;
    _bannerLastSignalMs = rgNowMs();
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(bannerTimeout) object:nil];
    if (_bannerEverLoaded) {
        rgAdsLog(@"Banner lam moi hut, giu nguyen banner cu: %@", error.localizedDescription);
        return;
    }
    _bannerHeightPx = 0;
    [self notifyBannerHeightChanged:0];
    rgAdsLog(@"Banner nap that bai (ma %ld): %@", (long)error.code, error.localizedDescription);
    [self scheduleBannerRetry];
}

@end

// ═════════════════════════════════════════════════════════════════════════════
// Delegate — mỗi loại một lớp (tên hàm trùng nhau giữa ba loại)
// ═════════════════════════════════════════════════════════════════════════════

@implementation RGIntDelegate
- (void)didLoadAdWithAdInfo:(LPMAdInfo*)adInfo { [self.mgr intOnLoaded:adInfo]; }
- (void)didFailToLoadAdWithAdUnitId:(NSString*)adUnitId error:(NSError*)error { [self.mgr intOnLoadFailed:error]; }
- (void)didChangeAdInfo:(LPMAdInfo*)adInfo { rgAdsLog(@"InterstitialAd onAdInfoChanged"); }
- (void)didDisplayAdWithAdInfo:(LPMAdInfo*)adInfo { rgAdsLog(@"InterstitialAd onAdDisplayed"); }
- (void)didFailToDisplayAdWithAdInfo:(LPMAdInfo*)adInfo error:(NSError*)error { [self.mgr intOnDisplayFailed:error]; }
- (void)didClickAdWithAdInfo:(LPMAdInfo*)adInfo { rgAdsLog(@"InterstitialAd onAdClicked"); }
- (void)didCloseAdWithAdInfo:(LPMAdInfo*)adInfo { [self.mgr intOnClosed]; }
@end

@implementation RGRewDelegate
- (void)didLoadAdWithAdInfo:(LPMAdInfo*)adInfo { [self.mgr rewOnLoaded:adInfo]; }
- (void)didFailToLoadAdWithAdUnitId:(NSString*)adUnitId error:(NSError*)error { [self.mgr rewOnLoadFailed:error]; }
- (void)didChangeAdInfo:(LPMAdInfo*)adInfo { rgAdsLog(@"RewardedAd onAdInfoChanged"); }
- (void)didDisplayAdWithAdInfo:(LPMAdInfo*)adInfo { rgAdsLog(@"RewardedAd onAdDisplayed"); }
- (void)didFailToDisplayAdWithAdInfo:(LPMAdInfo*)adInfo error:(NSError*)error { [self.mgr rewOnDisplayFailed:error]; }
- (void)didClickAdWithAdInfo:(LPMAdInfo*)adInfo { rgAdsLog(@"RewardedAd onAdClicked"); }
- (void)didCloseAdWithAdInfo:(LPMAdInfo*)adInfo { [self.mgr rewOnClosed]; }
- (void)didRewardAdWithAdInfo:(LPMAdInfo*)adInfo reward:(LPMReward*)reward { [self.mgr rewOnRewarded]; }
@end

@implementation RGBanDelegate
- (void)didLoadAdWithAdInfo:(LPMAdInfo*)adInfo { [self.mgr banOnLoaded:adInfo]; }
- (void)didFailToLoadAdWithAdUnitId:(NSString*)adUnitId error:(NSError*)error { [self.mgr banOnLoadFailed:error]; }
- (void)didClickAdWithAdInfo:(LPMAdInfo*)adInfo {}
- (void)didDisplayAdWithAdInfo:(LPMAdInfo*)adInfo {}
- (void)didFailToDisplayAdWithAdInfo:(LPMAdInfo*)adInfo error:(NSError*)error {}
- (void)didLeaveAppWithAdInfo:(LPMAdInfo*)adInfo {}
- (void)didExpandAdWithAdInfo:(LPMAdInfo*)adInfo {}
- (void)didCollapseAdWithAdInfo:(LPMAdInfo*)adInfo {}
@end

// ═════════════════════════════════════════════════════════════════════════════
// AdsIOS — mặt tiền cho cầu JS (hàm lớp), chuyển hết vào RGAdsManager
// ═════════════════════════════════════════════════════════════════════════════

#define RGM [RGAdsManager shared]

@implementation AdsIOS

+ (void)configureAppKey:(NSString *)appKey interstitial:(NSString *)interstitialId
               rewarded:(NSString *)rewardedId banner:(NSString *)bannerId
{
    [RGM configureAppKey:appKey interstitial:interstitialId rewarded:rewardedId banner:bannerId];
}

+ (void)setTestSuite:(BOOL)enabled { [RGM setTestSuite:enabled]; }

+ (void)loadRemoteData:(NSNumber *)adsNetwork adsType:(NSNumber *)adsType
           numberPress:(NSNumber *)numberPressToShowAds firstFreePlays:(NSNumber *)firstFreePlays
           minInterval:(NSNumber *)minAdIntervalSeconds showBanner:(BOOL)remoteShowBanner
{
    [RGM loadRemoteData:[adsNetwork intValue] adsType:[adsType intValue]
            numberPress:[numberPressToShowAds intValue] firstFreePlays:[firstFreePlays intValue]
            minInterval:[minAdIntervalSeconds intValue] showBanner:remoteShowBanner];
}

+ (void)setTestMode:(BOOL)testMode     { [RGM setTestMode:testMode]; }
+ (void)setRemovedAds:(BOOL)removedAds { [RGM setRemovedAds:removedAds]; }

+ (BOOL)canShowAdOnGameOpen                  { return [RGM canShowAdOnGameOpen]; }
+ (BOOL)canShowAdInGame:(NSString *)reason   { return [RGM canShowAdInGame:reason]; }
+ (BOOL)canShowRewardedForReward             { return [RGM canShowRewardedForReward]; }
+ (BOOL)isGameAdsReady                       { return [RGM isGameAdsReady]; }

+ (BOOL)showRewardedForReward
{
    // nil cả hai -> kết quả về JS (onRewardedVideoRewarded / onRewardedVideoClosed).
    return [RGM showRewardedForRewardClosed:nil rewarded:nil fromJs:YES];
}

+ (int)showGameAds
{
    return [RGM showGameAdsClosed:nil fromJs:YES];
}

+ (BOOL)canShowBanner { return [RGM canShowBanner]; }

+ (void)showBanner:(NSNumber *)anchor placement:(NSString *)placement
{
    [RGM showBanner:[anchor intValue] placement:placement ?: @""];
}

+ (void)hideBanner          { [RGM hideBanner]; }
+ (int)getBannerHeightPx    { return [RGM getBannerHeightPx]; }
+ (void)relayoutBanner      { [RGM relayoutBanner]; }

+ (int)numberPressToShowAds { return [RGM numberPressToShowAds]; }

+ (int)showGameAdsWithClosed:(void (^)(void))closed
{
    return [RGM showGameAdsClosed:closed fromJs:NO];
}

+ (BOOL)showRewardedForRewardWithClosed:(void (^)(void))closed rewarded:(void (^)(void))rewarded
{
    return [RGM showRewardedForRewardClosed:closed rewarded:rewarded fromJs:NO];
}

@end
