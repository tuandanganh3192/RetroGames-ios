/*
 * rg_core.h — nạp một core libretro qua BẢNG HÀM, không phụ thuộc nền tảng.
 *
 * Phần lõi frontend giả lập iOS (P3, nhánh ios-p3). C thuần, biên dịch được bằng clang
 * (iOS) lẫn gcc/mingw (harness test trên Windows: tools/ios-emu-test/).
 *
 * Hai cách lấy địa chỉ retro_*:
 *   1. Động (mặc định, khớp scripts/ios/build_cores.sh): core là <core>.framework nằm
 *      sẵn trong gói app, ký cùng app -> dlopen()/dlsym(). Windows test: LoadLibrary.
 *   2. Tĩnh: nếu sau này core được link tĩnh với tiền tố ký hiệu (vd fceumm_retro_run),
 *      dùng RG_CORE_BIND_STATIC(api, fceumm_) — không cần đổi dòng nào khác.
 *
 * Mọi phần còn lại của frontend chỉ gọi core qua RgCoreApi, nên đổi cách nạp không
 * đụng tới rg_session.c.
 */
#ifndef RG_CORE_H
#define RG_CORE_H

#include <stddef.h>
#include "libretro.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct RgCoreApi {
    void     (*set_environment)(retro_environment_t);
    void     (*set_video_refresh)(retro_video_refresh_t);
    void     (*set_audio_sample)(retro_audio_sample_t);
    void     (*set_audio_sample_batch)(retro_audio_sample_batch_t);
    void     (*set_input_poll)(retro_input_poll_t);
    void     (*set_input_state)(retro_input_state_t);
    void     (*init)(void);
    void     (*deinit)(void);
    unsigned (*api_version)(void);
    void     (*get_system_info)(struct retro_system_info *);
    void     (*get_system_av_info)(struct retro_system_av_info *);
    void     (*set_controller_port_device)(unsigned, unsigned);
    void     (*reset)(void);
    void     (*run)(void);
    size_t   (*serialize_size)(void);
    bool     (*serialize)(void *, size_t);
    bool     (*unserialize)(const void *, size_t);
    bool     (*load_game)(const struct retro_game_info *);
    void     (*unload_game)(void);
    void    *(*get_memory_data)(unsigned);
    size_t   (*get_memory_size)(unsigned);

    /* Thẻ của thư viện đã nạp (HMODULE / dlopen handle); NULL khi bind tĩnh. */
    void *handle;
} RgCoreApi;

/*
 * Nạp core từ đường dẫn file (.dylib trong .framework / .dll / .so).
 * Trả 0 khi đủ mọi hàm bắt buộc; khác 0 thì `err` ghi lý do và api được dọn sạch.
 */
int  rg_core_load_dynamic(RgCoreApi *api, const char *path, char *err, size_t err_len);

/* Đóng thư viện. iOS: dlclose một framework thường KHÔNG gỡ ảnh khỏi tiến trình —
 * core phải chịu được retro_deinit rồi retro_init lại (xem docs/ios/P3-GIA-LAP.md). */
void rg_core_unload(RgCoreApi *api);

/* Bind tĩnh khi core được link sẵn với tiền tố ký hiệu. */
#define RG_CORE_BIND_STATIC(api, prefix) do {                                  \
    (api)->set_environment            = prefix##retro_set_environment;         \
    (api)->set_video_refresh          = prefix##retro_set_video_refresh;       \
    (api)->set_audio_sample           = prefix##retro_set_audio_sample;        \
    (api)->set_audio_sample_batch     = prefix##retro_set_audio_sample_batch;  \
    (api)->set_input_poll             = prefix##retro_set_input_poll;          \
    (api)->set_input_state            = prefix##retro_set_input_state;         \
    (api)->init                       = prefix##retro_init;                    \
    (api)->deinit                     = prefix##retro_deinit;                  \
    (api)->api_version                = prefix##retro_api_version;             \
    (api)->get_system_info            = prefix##retro_get_system_info;         \
    (api)->get_system_av_info         = prefix##retro_get_system_av_info;      \
    (api)->set_controller_port_device = prefix##retro_set_controller_port_device; \
    (api)->reset                      = prefix##retro_reset;                   \
    (api)->run                        = prefix##retro_run;                     \
    (api)->serialize_size             = prefix##retro_serialize_size;          \
    (api)->serialize                  = prefix##retro_serialize;               \
    (api)->unserialize                = prefix##retro_unserialize;             \
    (api)->load_game                  = prefix##retro_load_game;               \
    (api)->unload_game                = prefix##retro_unload_game;             \
    (api)->get_memory_data            = prefix##retro_get_memory_data;         \
    (api)->get_memory_size            = prefix##retro_get_memory_size;         \
    (api)->handle                     = NULL;                                  \
} while (0)

#ifdef __cplusplus
}
#endif

#endif /* RG_CORE_H */
