/**
 * RGGamePadView — tay cầm cảm ứng, bản iOS của module :touchinput bên Android
 * (frameworks/runtime-src/proj.android/touchinput: BaseGamePad + GameBoyPad / SNESPad /
 * GameBoyAdvancePad / GenesisPad / PSXPad, view DirectionPad / ActionButtons /
 * SingleButton / IconButton).
 *
 * Giữ nguyên:
 *   - bố cục: hai nửa trái/phải tỉ lệ cols:rows, ô lưới = max(rộng, cao màn)/12, mỗi nửa
 *     rộng tối đa cols*ô; vị trí từng nút theo % như các file layout_*.xml;
 *   - hình: đúng các vector drawable (tròn bán kính 14/30, mũi tên phải, bánh răng
 *     Material, tam giác Start, vuông Select, nút chữ nhật bo 3) và đúng màu
 *     #8888 / #8fff / #1333 / chữ #4fff. Repo không có ảnh PNG pad nào — Android cũng vẽ
 *     bằng vector, nên đây là chép hình học của chính asset đó, không tự chế hình mới;
 *   - hành vi chạm: thanh hướng 8 hướng (xoay 22,5°, vùng chết 30 %), cụm nút xoay
 *     (30° / 45° / 15°) nhận trượt ngón sang nút bên (multipleInputs), nút bánh răng bắn
 *     lúc NHẢ tay.
 *
 * Nút trả về id RETRO_DEVICE_ID_JOYPAD_* (ánh xạ y LibretroDroid: theo tên).
 * Nhánh ios-p3. CHƯA build (máy Windows). Biên dịch với -fobjc-arc.
 */
#import <UIKit/UIKit.h>

/** Giao diện chung của mọi tay cầm cảm ứng (RGGamePadView kiểu Lemuroid, RGNesPadView kiểu Nostalgia). */
@protocol RGTouchPad <NSObject>
@property (nonatomic, copy) void (^onButton)(unsigned retroId, BOOL pressed);
@property (nonatomic, copy) void (^onDirection)(float x, float y);
@property (nonatomic, copy) void (^onMenu)(void);
- (void)releaseAll;
@end

@interface RGGamePadView : UIView <RGTouchPad>

/** `padLayout` = RG_PAD_* (rg_systems.h). */
- (instancetype)initWithPadLayout:(int)padLayout;

/** Nút retropad đổi trạng thái (luồng chính). */
@property (nonatomic, copy) void (^onButton)(unsigned retroId, BOOL pressed);
/** Thanh hướng: trục (cos, sin) của 8 hướng, (0,0) khi nhả; y xuống dương. */
@property (nonatomic, copy) void (^onDirection)(float x, float y);
/** Nút bánh răng (mở menu tạm dừng). */
@property (nonatomic, copy) void (^onMenu)(void);

/** Nhả mọi nút đang giữ (mở menu, xuống nền). */
- (void)releaseAll;

@end
