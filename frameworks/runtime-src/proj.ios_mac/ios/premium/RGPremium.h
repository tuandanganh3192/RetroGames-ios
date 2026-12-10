/**
 * RGPremium — mặt ObjC của gói Premium (StoreKit 2, phần lõi nằm trong RGPremiumStore.swift).
 * Nhánh ios, 07/12/2026. Xem đầu RGPremiumStore.swift (gói, mã sản phẩm, cách tính quyền).
 *
 * Premium bỏ MỌI quảng cáo không do người chơi chủ động: interstitial (và "game ad" kiểu rewarded ép xem)
 * + banner. Rewarded mà người chơi tự bấm xem để lấy thưởng giữ nguyên.
 *
 * Ai dùng:
 *   - AppController: [RGPremium start] lúc mở app (nghe Transaction.updates, tính lại khi về tiền cảnh).
 *   - AdsIOS / RGEmulatorAds: [RGPremium isPremium] trước mọi chỗ chiếu interstitial / banner;
 *     nghe RGPremiumChangedNotification để ẩn / hiện lại banner.
 *   - NativeUtilsIOS: cầu JS (isPremium, getPremiumProducts, purchasePremium:, restorePremium,
 *     openManageSubscriptions). Kết quả async + mỗi lần trạng thái đổi được đẩy về JS:
 *       IOSPremium._onNative({"event": "state"|"products"|"purchase"|"restore"|"manage", ...})
 *     (src/Ads/MyGameAds.js, đối tượng IOSPremium).
 * Mọi hàm gọi trên luồng chính; block kết quả chạy trên luồng chính, đối số là chuỗi JSON.
 */
#import <Foundation/Foundation.h>

/** Bắn (luồng chính) khi quyền Premium / chi tiết gói đổi. userInfo: premium (BOOL), changed (BOOL). */
extern NSString *const RGPremiumChangedNotification;

@interface RGPremium : NSObject

+ (void)start;
/** NO trên iOS < 15 (không có StoreKit 2): không bán Premium, quảng cáo chạy như cũ. */
+ (BOOL)isSupported;
/** Đọc nhanh (bộ nhớ, có cache UserDefaults từ lần trước): YES = không chiếu interstitial / banner. */
+ (BOOL)isPremium;
/** Chế độ thử "giả user thường" (chỉ Simulator / TestFlight + JS cho phép mỗi lần mở app; tắt trước khi nộp review). */
+ (BOOL)isTestEnvironment;
+ (void)setDebugAllowed:(BOOL)on;
+ (void)setDebugFree:(BOOL)on;
/** {"premium", "plan", "productId", "expiresMs", "inGrace", "isTrial", "willRenew", "checked", "supported"} */
+ (NSString *)stateJSON;
/** Tiền tố mã sản phẩm (mặc định Info.plist RGPremiumProductPrefix, không có thì "<bundle id>.premium."). */
+ (void)setProductPrefix:(NSString *)prefix;
+ (NSString *)productIdForPlan:(NSString *)plan;
+ (void)refresh:(NSString *)reason;

+ (void)loadProducts:(void (^)(NSString *json))done;
/** plan: "weekly" | "monthly" | "yearly". */
+ (void)purchase:(NSString *)plan completion:(void (^)(NSString *json))done;
+ (void)restore:(void (^)(NSString *json))done;
+ (void)openManageSubscriptions:(void (^)(NSString *json))done;

/** Đếm interstitial ĐÃ CHIẾU (thật hoặc mô phỏng chế độ test) kể từ lần mời Premium trước — lời mời tự hiện
 *  đọc số này (ngưỡng trong remote config). AdsIOS gọi note mỗi lần chiếu; JS reset sau mỗi lần mời. */
+ (void)noteInterstitialShown;
+ (int)interstitialCount;
+ (void)resetInterstitialCount;

/** CHỈ test: quên trạng thái cất máy (giả lập cài lại app). */
+ (void)debugForgetLocalState;

@end
