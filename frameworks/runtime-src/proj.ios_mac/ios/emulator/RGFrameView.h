/**
 * RGFrameView — vẽ khung hình của core bằng Metal (MTKView, nhịp màn hình).
 *
 * Mỗi lần vẽ lấy khung mới nhất từ bộ đệm ba tầng (rg_video.h) — không bao giờ chờ luồng
 * giả lập. Khung mới thì chép vào texture RGBA8, rồi dán lên một hình chữ nhật giữ đúng
 * tỉ lệ khung của core (aspect_ratio), căn giữa, nền đen — như GLRetroView
 * (WRAP_CONTENT + gravity CENTER) bên Android. Lọc tuyến tính.
 *
 * CHỈ dùng trên luồng chính. Phải gọi -detach TRƯỚC khi đóng phiên (bộ đệm bị giải phóng).
 * Nhánh ios-p3. CHƯA build. Biên dịch với -fobjc-arc. Cần Metal.framework + MetalKit.framework.
 */
#import <MetalKit/MetalKit.h>

#include "core/rg_video.h"

@interface RGFrameView : MTKView

/** nil nếu máy không có Metal (mọi iPhone iOS 13+ đều có). */
- (instancetype)initWithFrame:(CGRect)frame;

/** Gắn bộ đệm + tỉ lệ khung. */
- (void)attachFrames:(RgFrameQueue *)frames aspect:(float)aspect;
- (void)setAspect:(float)aspect;
/** Ngừng đọc bộ đệm (gọi trước rg_session_close). */
- (void)detach;

/** Hỏi lại tỉ lệ khung mỗi lần vẽ (core đổi qua SET_GEOMETRY giữa chừng). nil = giữ số cũ. */
@property (nonatomic, copy) float (^aspectProvider)(void);
/** YES: hình sát mép TRÊN (màn dọc: game ngay dưới vùng an toàn trên); NO: căn giữa. */
@property (nonatomic) BOOL alignTop;

/** Số khung đã thực sự đưa lên texture (đo FPS hiển thị). */
@property (nonatomic, readonly) uint64_t uploadedFrames;

@end
