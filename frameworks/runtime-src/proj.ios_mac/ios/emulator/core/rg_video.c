/* rg_video.c — xem rg_video.h. */
#include "rg_video.h"

#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>

unsigned rg_pixfmt_bytes(int fmt)
{
    switch (fmt) {
    case RG_PIXFMT_0RGB1555:
    case RG_PIXFMT_RGB565:   return 2;
    case RG_PIXFMT_XRGB8888: return 4;
    default:                 return 0;
    }
}

/* Mở rộng 5 bit -> 8 bit bằng cách lặp bit cao xuống bit thấp: 0x1F -> 0xFF, 0 -> 0
 * (nhân 255/31 làm tròn cho ra cùng kết quả với mọi giá trị 0..31). */
static inline uint8_t x5(unsigned v) { return (uint8_t)((v << 3) | (v >> 2)); }
static inline uint8_t x6(unsigned v) { return (uint8_t)((v << 2) | (v >> 4)); }

void rg_convert_to_rgba(int fmt, const void *src, unsigned width, unsigned height,
                        size_t src_pitch, uint8_t *dst)
{
    const uint8_t *row = (const uint8_t *)src;
    for (unsigned y = 0; y < height; y++, row += src_pitch) {
        uint8_t *o = dst + (size_t)y * width * 4;
        switch (fmt) {
        case RG_PIXFMT_RGB565: {
            const uint16_t *p = (const uint16_t *)row;
            for (unsigned x = 0; x < width; x++) {
                unsigned c = p[x];
                o[0] = x5((c >> 11) & 0x1F);
                o[1] = x6((c >> 5) & 0x3F);
                o[2] = x5(c & 0x1F);
                o[3] = 255;
                o += 4;
            }
            break;
        }
        case RG_PIXFMT_0RGB1555: {
            const uint16_t *p = (const uint16_t *)row;
            for (unsigned x = 0; x < width; x++) {
                unsigned c = p[x];
                o[0] = x5((c >> 10) & 0x1F);
                o[1] = x5((c >> 5) & 0x1F);
                o[2] = x5(c & 0x1F);
                o[3] = 255;
                o += 4;
            }
            break;
        }
        case RG_PIXFMT_XRGB8888: {
            const uint32_t *p = (const uint32_t *)row;
            for (unsigned x = 0; x < width; x++) {
                uint32_t c = p[x];
                o[0] = (uint8_t)(c >> 16);
                o[1] = (uint8_t)(c >> 8);
                o[2] = (uint8_t)c;
                o[3] = 255;
                o += 4;
            }
            break;
        }
        default:
            memset(o, 0, (size_t)width * 4);
            break;
        }
    }
}

/* ── Bộ đệm ba tầng ───────────────────────────────────────────────────────────
 * Ba ô: `write` (luồng giả lập giữ), `read` (luồng vẽ giữ), và `middle` trao tay.
 * middle lưu chỉ số ô + bit 0x4 "có khung mới chưa ai lấy".
 *   publish: đổi write <-> middle (đặt bit mới).
 *   acquire: nếu middle có bit mới thì đổi read <-> middle (xoá bit).
 * Mỗi phép đổi là một atomic_exchange nên hai luồng không bao giờ cùng cầm một ô. */
struct RgFrameQueue {
    RgFrame     frames[3];
    int         write_idx;      /* chỉ luồng ghi đụng */
    int         read_idx;       /* chỉ luồng đọc đụng */
    atomic_int  middle;         /* chỉ số | RG_FRESH */
    uint64_t    next_seq;       /* chỉ luồng ghi đụng */
};

#define RG_FRESH 0x4

RgFrameQueue *rg_frame_queue_create(unsigned max_w, unsigned max_h)
{
    if (max_w == 0 || max_h == 0) return NULL;
    RgFrameQueue *q = (RgFrameQueue *)calloc(1, sizeof(*q));
    if (!q) return NULL;
    size_t bytes = (size_t)max_w * max_h * 4;
    for (int i = 0; i < 3; i++) {
        q->frames[i].rgba = (uint8_t *)calloc(1, bytes);
        if (!q->frames[i].rgba) { rg_frame_queue_destroy(q); return NULL; }
    }
    q->write_idx = 0;
    q->read_idx = 1;
    atomic_init(&q->middle, 2);
    q->next_seq = 1;
    return q;
}

void rg_frame_queue_destroy(RgFrameQueue *q)
{
    if (!q) return;
    for (int i = 0; i < 3; i++) free(q->frames[i].rgba);
    free(q);
}

RgFrame *rg_frame_queue_writer(RgFrameQueue *q)
{
    return &q->frames[q->write_idx];
}

void rg_frame_queue_publish(RgFrameQueue *q)
{
    q->frames[q->write_idx].seq = q->next_seq++;
    int old = atomic_exchange_explicit(&q->middle, q->write_idx | RG_FRESH, memory_order_acq_rel);
    q->write_idx = old & 3;
}

const RgFrame *rg_frame_queue_acquire(RgFrameQueue *q)
{
    int mid = atomic_load_explicit(&q->middle, memory_order_acquire);
    if (mid & RG_FRESH) {
        int old = atomic_exchange_explicit(&q->middle, q->read_idx, memory_order_acq_rel);
        q->read_idx = old & 3;
    }
    const RgFrame *f = &q->frames[q->read_idx];
    return f->seq ? f : NULL;
}
