/* rg_audio.c — xem rg_audio.h. */
#include "rg_audio.h"

#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>

/* Nắn tỉ lệ tối đa ±0,5 %: tai người không nghe ra lệch cao độ cỡ này. */
#define RG_DRC_MAX 0.005

struct RgAudio {
    int16_t      *ring;          /* capacity * 2 mẫu */
    size_t        capacity;      /* khung */
    atomic_size_t wpos;          /* tổng khung đã ghi (tăng mãi, lấy mod capacity) */
    atomic_size_t rpos;          /* tổng khung đã đọc */

    /* chỉ luồng ghi đụng */
    double   in_rate;
    double   out_rate;
    double   pos;                /* vị trí giữa prev (0) và mẫu kế (1) */
    int16_t  prev_l, prev_r;

    /* thống kê: ghi ở luồng mình, đọc lỏng ở luồng kia (chỉ để log) */
    atomic_ullong in_frames, out_frames, dropped, underruns, nonzero_in;
};

RgAudio *rg_audio_create(double in_rate, unsigned out_rate, size_t capacity_frames)
{
    if (in_rate <= 0 || out_rate == 0 || capacity_frames < 64) return NULL;
    RgAudio *a = (RgAudio *)calloc(1, sizeof(*a));
    if (!a) return NULL;
    a->ring = (int16_t *)calloc(capacity_frames * 2, sizeof(int16_t));
    if (!a->ring) { free(a); return NULL; }
    a->capacity = capacity_frames;
    atomic_init(&a->wpos, 0);
    atomic_init(&a->rpos, 0);
    a->in_rate = in_rate;
    a->out_rate = (double)out_rate;
    a->pos = 0.0;
    atomic_init(&a->in_frames, 0);
    atomic_init(&a->out_frames, 0);
    atomic_init(&a->dropped, 0);
    atomic_init(&a->underruns, 0);
    atomic_init(&a->nonzero_in, 0);
    return a;
}

void rg_audio_destroy(RgAudio *a)
{
    if (!a) return;
    free(a->ring);
    free(a);
}

void rg_audio_set_in_rate(RgAudio *a, double in_rate)
{
    if (a && in_rate > 0) a->in_rate = in_rate;
}

size_t rg_audio_buffered(const RgAudio *a)
{
    size_t w = atomic_load_explicit(&((RgAudio *)a)->wpos, memory_order_acquire);
    size_t r = atomic_load_explicit(&((RgAudio *)a)->rpos, memory_order_acquire);
    return w - r;
}

static inline int16_t lerp16(int16_t a, int16_t b, double t)
{
    double v = (double)a + ((double)b - (double)a) * t;
    if (v > 32767.0) v = 32767.0;
    if (v < -32768.0) v = -32768.0;
    return (int16_t)v;
}

size_t rg_audio_push(RgAudio *a, const int16_t *data, size_t frames)
{
    if (!a || !data || frames == 0) return 0;

    /* Độ đầy hiện tại quyết định nắn tỉ lệ cho cả mẻ này (đổi theo mẻ là đủ mịn:
     * một mẻ = một khung hình, ~16 ms). Đích 50 %. */
    size_t w = atomic_load_explicit(&a->wpos, memory_order_relaxed);
    size_t r = atomic_load_explicit(&a->rpos, memory_order_acquire);
    double fill = (double)(w - r) / (double)a->capacity;
    double adj = 1.0 + RG_DRC_MAX * (fill - 0.5) * 2.0;
    if (adj < 1.0 - RG_DRC_MAX) adj = 1.0 - RG_DRC_MAX;
    if (adj > 1.0 + RG_DRC_MAX) adj = 1.0 + RG_DRC_MAX;
    /* step = bao nhiêu mẫu VÀO ứng với một mẫu RA. Vòng đầy -> step lớn -> ra ít mẫu hơn. */
    const double step = (a->in_rate / a->out_rate) * adj;

    unsigned long long nz = 0, out = 0, drop = 0;
    for (size_t i = 0; i < frames; i++) {
        int16_t cl = data[i * 2], cr = data[i * 2 + 1];
        if (cl || cr) nz++;
        while (a->pos < 1.0) {
            if (w - r >= a->capacity) {
                /* Vòng đầy: đọc lại rpos một lần (luồng đọc có thể vừa kéo), vẫn đầy thì bỏ. */
                r = atomic_load_explicit(&a->rpos, memory_order_acquire);
            }
            if (w - r >= a->capacity) {
                drop++;
            } else {
                size_t idx = (w % a->capacity) * 2;
                a->ring[idx]     = lerp16(a->prev_l, cl, a->pos);
                a->ring[idx + 1] = lerp16(a->prev_r, cr, a->pos);
                w++;
                out++;
            }
            a->pos += step;
        }
        a->pos -= 1.0;
        a->prev_l = cl;
        a->prev_r = cr;
    }
    atomic_store_explicit(&a->wpos, w, memory_order_release);

    atomic_fetch_add_explicit(&a->in_frames, frames, memory_order_relaxed);
    atomic_fetch_add_explicit(&a->out_frames, out, memory_order_relaxed);
    atomic_fetch_add_explicit(&a->dropped, drop, memory_order_relaxed);
    atomic_fetch_add_explicit(&a->nonzero_in, nz, memory_order_relaxed);
    return frames;
}

size_t rg_audio_pull(RgAudio *a, int16_t *out, size_t frames)
{
    if (!a || !out) return 0;
    size_t r = atomic_load_explicit(&a->rpos, memory_order_relaxed);
    size_t w = atomic_load_explicit(&a->wpos, memory_order_acquire);
    size_t avail = w - r;
    size_t n = avail < frames ? avail : frames;
    for (size_t i = 0; i < n; i++) {
        size_t idx = ((r + i) % a->capacity) * 2;
        out[i * 2]     = a->ring[idx];
        out[i * 2 + 1] = a->ring[idx + 1];
    }
    if (n < frames) {
        memset(out + n * 2, 0, (frames - n) * 2 * sizeof(int16_t));
        atomic_fetch_add_explicit(&a->underruns, frames - n, memory_order_relaxed);
    }
    atomic_store_explicit(&a->rpos, r + n, memory_order_release);
    return n;
}

void rg_audio_clear(RgAudio *a)
{
    if (!a) return;
    size_t w = atomic_load_explicit(&a->wpos, memory_order_acquire);
    atomic_store_explicit(&a->rpos, w, memory_order_release);
}

void rg_audio_stats(const RgAudio *a, RgAudioStats *s)
{
    RgAudio *m = (RgAudio *)a;
    s->in_frames  = atomic_load(&m->in_frames);
    s->out_frames = atomic_load(&m->out_frames);
    s->dropped    = atomic_load(&m->dropped);
    s->underruns  = atomic_load(&m->underruns);
    s->nonzero_in = atomic_load(&m->nonzero_in);
}
