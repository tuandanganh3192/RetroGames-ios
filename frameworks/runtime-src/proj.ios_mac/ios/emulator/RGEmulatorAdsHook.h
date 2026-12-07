/**
 * RGEmulatorAdsHook — chỗ cắm quảng cáo cho màn giả lập iOS, để P2 (quảng cáo) nối vào
 * mà P3 không phải đụng file Ads nào.
 *
 * Bên Android, LibretroGameActivity gọi thẳng MyGameAds.canShowAdInGame / showGameAds ở
 * hai chỗ: đủ NUMBER_PRESS_TO_SHOW_ADS lần bấm Start ("press_start") và sau khi chơi lại
 * từ menu tạm dừng ("emulator_restart"). Màn iOS tìm lớp tên `RGEmulatorAds` lúc chạy
 * (NSClassFromString); P2 viết lớp đó theo protocol dưới đây. Chưa có lớp -> không quảng cáo.
 *
 * Khác Android: quảng cáo chiếu ĐÈ lên màn giả lập mà không làm app xuống nền, nên màn
 * giả lập tự dừng core trước khi gọi và chạy lại trong `done`. P2 PHẢI gọi `done` đúng
 * một lần (kể cả khi không chiếu được gì).
 */
#import <UIKit/UIKit.h>

@protocol RGEmulatorAdsHook <NSObject>
/** Ngưỡng số lần bấm Start (MyGameAds.NUMBER_PRESS_TO_SHOW_ADS, remote config). <= 0 = tắt. */
+ (int)numberPressToShowAds;
/** Van chung của app (lượt miễn phí, giãn cách, đã nạp quảng cáo chưa). */
+ (BOOL)canShowAdInGame:(NSString *)placement;
/** Chiếu interstitial trên `vc`; xong (hoặc không chiếu được) gọi done(shown). */
+ (void)showGameAdsFrom:(UIViewController *)vc placement:(NSString *)placement
                   done:(void (^)(BOOL shown))done;
@end
