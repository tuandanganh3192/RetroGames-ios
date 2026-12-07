/*
 * rg_session.h — một phiên chơi libretro: vai của LibretroDroid (libretrodroid.so) +
 * phần lưu/nạp của LibretroGameActivity.java, viết lại bằng C thuần.
 *
 * libretro không có con trỏ "user data" trong callback nên mỗi tiến trình chỉ chạy MỘT
 * phiên một lúc (như Android: một LibretroGameActivity). Mọi hàm rg_session_* (trừ chỗ
 * ghi rõ) phải gọi từ CÙNG một luồng — luồng giả lập. Luồng vẽ chỉ đụng
 * rg_session_frames() (bộ đệm ba tầng), luồng âm thanh chỉ đụng rg_session_audio().
 *
 * Vòng đời (khớp LibretroGameActivity):
 *   rg_session_open()      SaveCrashGuard.beginSession -> retro_init -> retro_load_game
 *   rg_session_run_frame() mỗi khung; sau khung đầu tiên tự nạp SRAM rồi state
 *                          (state thử lại tối đa 10 lần, cách ~200 ms) -> guard_end
 *   rg_session_persist()   lúc thoát / xuống nền: ghi .srm + .state (CHỈ khi đã nạp xong,
 *                          tránh ghi đè tiến trình thật bằng máy vừa khởi động)
 *   rg_session_close()     retro_unload_game + retro_deinit; chưa nạp xong thì guard_abort
 */
#ifndef RG_SESSION_H
#define RG_SESSION_H

#include <stddef.h>
#include <stdint.h>

#include "rg_audio.h"
#include "rg_core.h"
#include "rg_options.h"
#include "rg_video.h"

#ifdef __cplusplus
extern "C" {
#endif

enum {
    RG_LOG_DEBUG = 0, RG_LOG_INFO = 1, RG_LOG_WARN = 2, RG_LOG_ERROR = 3
};
typedef void (*rg_log_fn)(int level, const char *msg);

/* Mã lỗi — cùng ý nghĩa GLRetroView.ERROR_* để log hai nền tảng so được với nhau. */
enum {
    RG_OK                  = 0,
    RG_ERR_LOAD_LIBRARY    = 1,   /* không nạp được core / thiếu hàm */
    RG_ERR_LOAD_GAME       = 2,   /* retro_load_game trả false / đọc ROM lỗi */
    RG_ERR_GL_NOT_COMPAT   = 3,   /* core đòi HW render (không hỗ trợ) */
    RG_ERR_SERIALIZATION   = 4,
    RG_ERR_GENERIC         = 5
};

typedef struct RgSessionConfig {
    const char *system_id;          /* "nes" ... (để lấy ghi đè option) */
    const char *rom_path;           /* đường dẫn ROM thật */
    const char *rom_name;           /* tên gốc (đặt tên .state/.srm, như Android) */
    const char *system_dir;         /* nơi core tìm BIOS */
    const char *save_dir;           /* states/<systemId> */
    unsigned    audio_out_rate;     /* tần số loa, vd 48000 */
    size_t      audio_buffer_frames;/* dung lượng vòng đệm (khung) ở tần số loa; 0 = mặc định */
    int         auto_restore;       /* 1 = tự nạp SRAM+state sau khung đầu (bản app); 0 = harness tự gọi */
    int         restore_attempts;   /* 0 = mặc định 10 */
    int         restore_retry_frames;/* 0 = mặc định 12 khung (~200 ms ở 60 Hz) */
    int         use_crash_guard;    /* 1 = bật SaveCrashGuard */
    rg_log_fn   log;                /* NULL = im */
} RgSessionConfig;

typedef struct RgSessionInfo {
    char     library_name[64];
    char     library_version[64];
    int      need_fullpath;
    double   fps;
    double   sample_rate;
    unsigned base_width, base_height, max_width, max_height;
    float    aspect_ratio;          /* đã tính sẵn: <=0 từ core thì = base_w/base_h */
    int      pixel_format;          /* RG_PIXFMT_* */
    int      guard_result;          /* RG_GUARD_* của lần mở này */
} RgSessionInfo;

int  rg_session_open(const RgCoreApi *api, const RgSessionConfig *cfg, char *err, size_t err_len);
void rg_session_close(void);
int  rg_session_is_open(void);

/* Chạy 1 khung (retro_run). Trả số khung video core đẩy ra trong khung này (0/1). */
int  rg_session_run_frame(void);
void rg_session_reset(void);

const RgSessionInfo *rg_session_info(void);
RgFrameQueue        *rg_session_frames(void);   /* luồng vẽ đọc */
RgAudio             *rg_session_audio(void);    /* luồng âm thanh kéo */

/* Trạng thái (đọc ở luồng nào cũng được, giá trị gần đúng). */
uint64_t rg_session_frame_count(void);       /* số lần retro_run */
uint64_t rg_session_video_frames(void);      /* số khung có dữ liệu ảnh mới */
int      rg_session_first_frame_seen(void);  /* bằng chứng core sống (frameSeen bên Java) */
int      rg_session_restore_done(void);      /* restoreAttempted bên Java */
int      rg_session_shutdown_requested(void);/* core gọi RETRO_ENVIRONMENT_SHUTDOWN */

/* Lưu / nạp thủ công (harness, hoặc app muốn lưu lúc xuống nền). */
int  rg_session_serialize(uint8_t **data, size_t *size);       /* malloc, bên gọi free */
int  rg_session_unserialize(const uint8_t *data, size_t size); /* 0 = ok */
int  rg_session_sram(uint8_t **ptr, size_t *size);             /* trỏ thẳng bộ nhớ core */

/* Nạp SRAM rồi state từ đĩa ngay (bỏ qua cơ chế chờ khung đầu). 0 = đã chạy xong. */
int  rg_session_restore_now(void);
/* Ghi .srm + .state. Trả bitmask: 1 = SRAM đã ghi, 2 = state đã ghi; <0 = bỏ qua
 * (chưa nạp xong) / lỗi. */
int  rg_session_persist(void);

#ifdef __cplusplus
}
#endif

#endif /* RG_SESSION_H */
