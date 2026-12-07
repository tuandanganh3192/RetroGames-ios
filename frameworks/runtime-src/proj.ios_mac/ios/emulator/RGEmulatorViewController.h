/**
 * RGEmulatorViewController — màn chơi giả lập iOS, bản iOS của LibretroGameActivity.java.
 *
 *   - Luồng giả lập riêng (NSThread) chạy retro_run theo nhịp fps của core (đồng hồ
 *     mach_absolute_time), luồng chính chỉ vẽ (RGFrameView/Metal, nhịp màn hình) và nhận
 *     chạm; luồng âm thanh kéo từ vòng đệm (RGAudioOutput).
 *   - Mốc vòng đời giữ y Android: SaveCrashGuard trước khi dựng core; nạp SRAM + state sau
 *     khung đầu; 10 s không ra khung nào -> báo "không chạy trên máy này" và đóng; thoát
 *     qua menu tạm dừng -> lưu .srm + .state rồi đóng; xuống nền -> dừng + lưu.
 *   - Menu tạm dừng mở bằng nút bánh răng: Resume / Restart (hỏi lại) / Save and exit.
 *   - Quảng cáo: xem RGEmulatorAdsHook.h (P2 cắm vào).
 *
 * Màn ngang (Android: sensorLandscape). Nhánh ios-p3. CHƯA build. -fobjc-arc.
 */
#import <UIKit/UIKit.h>

@interface RGEmulatorViewController : UIViewController

- (instancetype)initWithSystem:(NSString *)systemId romName:(NSString *)romName;

/** YES khi một màn chơi (kể cả luồng giả lập đang dọn) còn sống — phiên libretro là duy nhất. */
+ (BOOL)isBusy;

@end
