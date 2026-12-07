/**
 * AdsIOS — bản iOS của org/cocos2dx/javascript/Ads/{MyGameAds,IronSourceAds,BaseAds}.java.
 *
 * Nhánh ios, P2 08/12/2026. CHƯA build / CHƯA chạy (máy Windows, chưa có Mac / Xcode).
 * SDK: LevelPlay iOS (pod 'IronSourceSDK' 9.8.0.0 — bản ghi trong tài liệu LevelPlay
 * "iOS SDK integration" cập nhật 12/11/2026) + adapter Unity Ads 5.14.0.0. Xem Podfile.
 *
 * JS gọi qua cầu ObjC của cocos (src/Ads/MyGameAds.js, nhánh MyGameAds._isIOS()):
 *   jsb.reflection.callStaticMethod("AdsIOS", "showGameAds")
 * Luật cầu: hàm LỚP (+); số xuống là NSNumber*, bool là BOOL, chuỗi là NSString*;
 * trả về BOOL / int / id. KHÔNG khai tham số kiểu int (cầu luôn đưa NSNumber*).
 *
 * Gọi ngược JS (đúng tên Java đang gọi, qua performFunctionInCocosThread = khung sau):
 *   MyGameAds.getInstance().onInterstitialAdClosed()
 *   MyGameAds.getInstance().onRewardedVideoClosed()
 *   MyGameAds.getInstance().onRewardedVideoRewarded()
 *   MyGameAds.getInstance().onBannerHeightChanged(<px>)
 *   JsonRemoteConfig.getInstance().onNetworkBack()   (bọc try + typeof như Java)
 *
 * Khác Android:
 *   - App key / ad unit KHÔNG nướng trong code: JS đẩy từ config (trường *IOS) qua
 *     configureAppKey:..., rỗng thì lấy khoá Info.plist RGLevelPlayAppKey /
 *     RGLevelPlayInterstitialId / RGLevelPlayRewardedId / RGLevelPlayBannerId.
 *   - Init SDK lúc JS gọi loadRemoteData lần đầu (Android: AppActivity.onCreate), SAU
 *     hộp xin ATT (AppTrackingTransparency) — Apple bắt hỏi trước khi SDK đọc IDFA.
 *   - Banner neo theo vùng an toàn (tai thỏ / Dynamic Island / thanh Home). Chiều cao báo
 *     JS = (banner + phần vùng an toàn bên dưới nó) * contentScaleFactor = PIXEL như Android.
 *
 * File .mm BẮT BUỘC ARC: project cũ chưa bật ARC -> Build Phases > Compile Sources >
 * AdsIOS.mm > Compiler Flags: -fobjc-arc (xem docs/ios/KE-HOACH-IOS.md mục 5).
 */

#import <Foundation/Foundation.h>

@interface AdsIOS : NSObject

// ── Cấu hình (JS gọi) ────────────────────────────────────────────────────────
/** Khoá LevelPlay từ config; chuỗi rỗng = dùng khoá Info.plist. Gọi TRƯỚC loadRemoteData. */
+ (void)configureAppKey:(NSString *)appKey interstitial:(NSString *)interstitialId
               rewarded:(NSString *)rewardedId banner:(NSString *)bannerId;
/** Bật LevelPlay Integration Test Suite (config levelPlayTestSuiteIOS). Gọi TRƯỚC loadRemoteData. */
+ (void)setTestSuite:(BOOL)enabled;
/** = MyGameAds.loadRemoteData (Java). Lần đầu: xin ATT rồi init LevelPlay. */
+ (void)loadRemoteData:(NSNumber *)adsNetwork adsType:(NSNumber *)adsType
           numberPress:(NSNumber *)numberPressToShowAds firstFreePlays:(NSNumber *)firstFreePlays
           minInterval:(NSNumber *)minAdIntervalSeconds showBanner:(BOOL)remoteShowBanner;
+ (void)setTestMode:(BOOL)testMode;
+ (void)setRemovedAds:(BOOL)removedAds;

// ── Quảng cáo chèn / có thưởng (JS gọi) ──────────────────────────────────────
+ (BOOL)canShowAdOnGameOpen;
+ (BOOL)canShowAdInGame:(NSString *)reason;
+ (BOOL)canShowRewardedForReward;
/** YES = đã chiếu; kết quả về JS (onRewardedVideoRewarded / onRewardedVideoClosed). */
+ (BOOL)showRewardedForReward;
+ (BOOL)isGameAdsReady;
/** Mã GameAd: 0 không chiếu, 1 interstitial, 2 rewarded (khớp MyGameAds.GameAd bên JS). */
+ (int)showGameAds;

// ── Banner (JS gọi) ──────────────────────────────────────────────────────────
+ (BOOL)canShowBanner;
/** anchor: 0 = đáy, 1 = đỉnh (khớp MyGameAds.BannerAnchor). placement chỉ để log. */
+ (void)showBanner:(NSNumber *)anchor placement:(NSString *)placement;
+ (void)hideBanner;
/** PIXEL (như Android), 0 nếu không hiện. */
+ (int)getBannerHeightPx;

// ── Gọi từ ObjC ──────────────────────────────────────────────────────────────
/** NativeUtilsIOS gọi khi xoay màn xong (như NativeUtils.notifyOrientationSettled -> relayoutBanner). */
+ (void)relayoutBanner;

/**
 * Cho P3 (màn giả lập ObjC, không có engine JS — như LibretroGameActivity bên Java):
 * kết quả về block chứ không về JS. Cùng van tần suất / chế độ test với đường JS.
 */
/** Ngưỡng số lần bấm Start trước khi chiếu quảng cáo trong màn giả lập (remote numberPress). */
+ (int)numberPressToShowAds;
+ (int)showGameAdsWithClosed:(void (^)(void))closed;
+ (BOOL)showRewardedForRewardWithClosed:(void (^)(void))closed rewarded:(void (^)(void))rewarded;

@end
