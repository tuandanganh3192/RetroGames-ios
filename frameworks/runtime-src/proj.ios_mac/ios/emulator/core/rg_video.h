/*
 * rg_video.h — chuyển khung hình của core sang RGBA8888 + bộ đệm ba tầng giữa luồng
 * giả lập (ghi) và luồng vẽ (đọc).
 *
 * Định dạng điểm ảnh libretro: 0RGB1555 (mặc định khi core không khai), RGB565,
 * XRGB8888. Đầu ra luôn là 4 byte R,G,B,A theo thứ tự byte trong bộ nhớ
 * (Metal: MTLPixelFormatRGBA8Unorm), A = 255.
 *
 * Bộ đệm ba tầng KHÔNG khoá: luồng giả lập không bao giờ chờ luồng vẽ, luồng vẽ luôn
 * lấy được khung mới nhất hoàn chỉnh. Header không lộ <stdatomic.h> để ObjC++ include được.
 */
#ifndef RG_VIDEO_H
#define RG_VIDEO_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Trùng giá trị enum retro_pixel_format. */
enum {
    RG_PIXFMT_0RGB1555 = 0,
    RG_PIXFMT_XRGB8888 = 1,
    RG_PIXFMT_RGB565   = 2
};

/* Số byte mỗi điểm ảnh nguồn; 0 nếu định dạng lạ. */
unsigned rg_pixfmt_bytes(int fmt);

/* Chuyển một khung. `src_pitch` tính bằng byte (như video_refresh của libretro);
 * `dst` phải đủ width*height*4 byte, các dòng liền nhau (pitch = width*4). */
void rg_convert_to_rgba(int fmt, const void *src, unsigned width, unsigned height,
                        size_t src_pitch, uint8_t *dst);

/* ── Bộ đệm ba tầng ─────────────────────────────────────────────────────────── */

typedef struct RgFrameQueue RgFrameQueue;

typedef struct RgFrame {
    uint8_t *rgba;          /* width*height*4 */
    unsigned width, height;
    uint64_t seq;           /* tăng 1 mỗi khung core đẩy ra; 0 = chưa có khung nào */
} RgFrame;

/* `max_w/max_h`: base geometry lớn nhất của core (av_info.geometry.max_*). */
RgFrameQueue *rg_frame_queue_create(unsigned max_w, unsigned max_h);
void          rg_frame_queue_destroy(RgFrameQueue *q);

/* Luồng giả lập: lấy tầng đang ghi, chép khung vào, rồi publish. */
RgFrame *rg_frame_queue_writer(RgFrameQueue *q);
void     rg_frame_queue_publish(RgFrameQueue *q);

/* Luồng vẽ: trả khung mới nhất (có thể là khung đã thấy — so `seq`). Con trỏ hợp lệ
 * tới lần gọi acquire kế tiếp. NULL nếu chưa có khung nào. */
const RgFrame *rg_frame_queue_acquire(RgFrameQueue *q);

#ifdef __cplusplus
}
#endif

#endif /* RG_VIDEO_H */
