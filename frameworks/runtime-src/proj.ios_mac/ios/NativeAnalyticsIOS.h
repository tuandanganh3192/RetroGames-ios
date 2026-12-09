/**
 * NativeAnalyticsIOS — bản iOS của org/cocos2dx/javascript/Analytics/NativeAnalytics.java.
 *
 * Bắn lên PostHog những sự kiện SINH RA Ở TẦNG NATIVE (thông báo giữ chân; P3: màn giả lập,
 * tải ROM, lỗi core). Sự kiện JS vẫn đi đường JS (src/Analytics/Analytics.js) — hai bên gửi
 * độc lập, không bên nào gọi bên nào, nên không đếm trùng.
 *
 * Khoá: JS đẩy xuống qua configure:host:distinctId:baseProps: (NativeUtils.syncAnalytics,
 * Analytics._syncNative) rồi ghi NSUserDefaults — y như SharedPreferences bên Java, để
 * sự kiện bắn trước lúc JS chạy (vd cú bấm thông báo lúc app đang tắt) vẫn có khoá của lần
 * trước. Chưa có khoá: giữ tối đa 30 sự kiện chờ (bỏ cái cũ nhất).
 *
 * Nhánh ios, P2 08/12/2026. CHƯA build (chưa có Mac). Cần -fobjc-arc.
 */

#import <Foundation/Foundation.h>

@interface NativeAnalyticsIOS : NSObject

/** JS gọi. distinctId PHẢI là id JS đang dùng (một máy một người). */
+ (void)configure:(NSString *)apiKey host:(NSString *)host
       distinctId:(NSString *)distinctId baseProps:(NSString *)basePropsJson;

/** = NativeAnalytics.logEvent(event, item). Không bao giờ ném. */
+ (void)logEvent:(NSString *)event item:(NSString *)item;

/** = NativeAnalytics.logEvent(event, Bundle). Giá trị: chuỗi / số / bool. */
+ (void)logEvent:(NSString *)event params:(NSDictionary *)params;

@end
