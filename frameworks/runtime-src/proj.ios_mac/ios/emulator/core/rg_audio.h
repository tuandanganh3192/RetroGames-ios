/*
 * rg_audio.h — vòng đệm âm thanh (1 luồng ghi / 1 luồng đọc, không khoá) + đổi tần số
 * mẫu từ tần số của core sang tần số loa.
 *
 * Luồng giả lập gọi rg_audio_push() trong audio_sample_batch của core; luồng âm thanh
 * (AudioUnit render callback trên iOS) gọi rg_audio_pull(). Thiếu mẫu thì rót số 0
 * (im lặng), thừa thì bỏ mẫu mới — không bao giờ chặn luồng nào.
 *
 * Tần số core lệch tần số loa (32040.5 Hz SNES, 44100 PS1, 48000 loa iPhone...) nên
 * cần resample; thêm nữa đồng hồ luồng giả lập và đồng hồ phần cứng âm thanh không bao
 * giờ trùng nhau tuyệt đối, nên tỉ lệ được nắn nhẹ (tối đa ±0,5 %) theo độ đầy vòng
 * đệm để vòng đệm không cạn dần (rè) hay đầy dần (trễ tăng).
 */
#ifndef RG_AUDIO_H
#define RG_AUDIO_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct RgAudio RgAudio;

/* `capacity_frames`: dung lượng vòng đệm (khung stereo) ở tần số loa. */
RgAudio *rg_audio_create(double in_rate, unsigned out_rate, size_t capacity_frames);
void     rg_audio_destroy(RgAudio *a);

/* Core đổi tần số (SET_SYSTEM_AV_INFO) — chỉ gọi từ luồng ghi. */
void     rg_audio_set_in_rate(RgAudio *a, double in_rate);

/* Luồng ghi: `frames` khung stereo int16 xen kẽ L,R ở tần số core. Trả số khung đã nhận. */
size_t   rg_audio_push(RgAudio *a, const int16_t *data, size_t frames);

/* Luồng đọc: điền đúng `frames` khung stereo; trả số khung THẬT (phần còn lại là 0). */
size_t   rg_audio_pull(RgAudio *a, int16_t *out, size_t frames);

/* Số khung đang chờ trong vòng đệm (đọc được từ cả hai luồng, giá trị gần đúng). */
size_t   rg_audio_buffered(const RgAudio *a);

/* Bỏ hết mẫu đang chờ (tạm dừng / chơi lại). Chỉ gọi khi luồng đọc đã ngừng kéo,
 * hoặc chấp nhận một nhịp lệch. */
void     rg_audio_clear(RgAudio *a);

/* Thống kê cho log / harness. */
typedef struct RgAudioStats {
    uint64_t in_frames;      /* khung core đã đẩy */
    uint64_t out_frames;     /* khung đã ghi vào vòng (sau resample) */
    uint64_t dropped;        /* khung bỏ vì vòng đầy */
    uint64_t underruns;      /* khung 0 rót vì vòng cạn */
    uint64_t nonzero_in;     /* mẫu core khác 0 (để biết core có phát tiếng hay chỉ im) */
} RgAudioStats;
void     rg_audio_stats(const RgAudio *a, RgAudioStats *out);

#ifdef __cplusplus
}
#endif

#endif /* RG_AUDIO_H */
