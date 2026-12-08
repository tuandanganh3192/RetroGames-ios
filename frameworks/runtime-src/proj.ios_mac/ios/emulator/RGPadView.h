/**
 * RGPadView — tay cầm cảm ứng MỚI cho cả 5 hệ (NES, SNES, GBA, Genesis, PS1), theo khuôn chung Android/iOS
 * anh duyệt 08/12/2026: scratch-mh/pad-redesign/demo_layout.py — phone() = NGANG, phone_portrait() = DỌC;
 * ảnh khuôn demo/demo_<Hệ>.png, demo/demo_doc_<Hệ>.png.
 *
 * NGANG (u = H màn): game cao hết màn, giữa (gx = (W − H·ar)/2). D-pad 0,34u tâm (lx, 0,58H),
 *   lx = max(gx/2, lề an toàn trái + 0,02H + 0,17u, 0,21u); cụm nút mặt (đĩa 0,13u) đối xứng bên phải, né Dynamic
 *   Island / tai thỏ theo safeAreaInsets; nút nào chạm game thì cả bộ mờ 0,7. Vai y 0,20H (PS1 L2/R2 0,20H, L1/R1
 *   +0,105H). SELECT/START (Genesis MODE) 0,20u × 0,068u tại W/2 ∓ 0,125u, ngay trên thanh home, mờ 0,35 / chữ 0,55,
 *   nhấn sáng 100 %. ‖ 0,115u tại (W − 0,09u, 0,09H) mờ 0,9.
 * DỌC (u = W): game rộng hết màn ngay dưới vùng an toàn trên; tay cầm dưới (cụm nút 1,15u), SELECT/START trên
 *   thanh home. Xoay ngang ↔ dọc chỉ dựng lại bố cục, game chạy tiếp.
 * Chữ trên nút = ảnh glyph_*.png (Codex), không dùng font. Chạm: D-pad 8 hướng 45°, tâm chia 4 theo 2 đường chéo,
 * góc chéo = 2 hướng, trượt liền tay, ra ngoài hình vẫn giữ hướng (bắt đầu trong 1,4 bán kính), đa chạm, nhánh đang
 * bấm sáng lên. Khe giữa 2 nút mặt kề = bấm cả 2.
 *
 * Đổi giao diện không sửa code: thư mục rgpad/ trong gói (nguồn ios/emulator/pad/rgpad/): kit_*.png, glyph_*.png
 * + pad.json (độ mờ, độ sáng khi nhấn). Ảnh được thu (nội suy chất lượng cao, không phóng to) đúng cỡ pixel màn.
 * Biên dịch với -fobjc-arc.
 */
#import <UIKit/UIKit.h>
#import "RGGamePadView.h"

@interface RGPadView : UIView <RGTouchPad>

/** NO nếu gói thiếu ảnh kit (khi đó dùng RGGamePadView cũ). */
+ (BOOL)isAvailableInDirectory:(NSString *)dir;

/** Tỉ lệ khung game gốc theo khuôn (NES 256/240, SNES 256/224, GBA 240/160, Genesis 320/224, PS1 320/240). */
+ (double)aspectForSystem:(NSString *)sys;

/** systemId: "nes" | "snes" | "gba" | "genesis" | "ps1" (+ Thư viện iOS: "gb" | "gbc" như NES; "sms" | "gg" 2 nút + START). */
- (instancetype)initWithSystem:(NSString *)systemId skinDirectory:(NSString *)dir;

@property (nonatomic, copy) void (^onButton)(unsigned retroId, BOOL pressed);
/** Không dùng: D-pad báo qua onButton UP/DOWN/LEFT/RIGHT. */
@property (nonatomic, copy) void (^onDirection)(float x, float y);
@property (nonatomic, copy) void (^onMenu)(void);

- (void)releaseAll;

@end
