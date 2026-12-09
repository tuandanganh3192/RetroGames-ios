/* rg_core.c — xem rg_core.h. */
#include "rg_core.h"

#include <stdio.h>
#include <string.h>

#ifdef _WIN32
#  define WIN32_LEAN_AND_MEAN
#  include <windows.h>
#else
#  include <dlfcn.h>
#endif

static void *rg_open_lib(const char *path, char *err, size_t err_len)
{
#ifdef _WIN32
    HMODULE h = LoadLibraryA(path);
    if (!h && err) snprintf(err, err_len, "LoadLibrary(%s) loi %lu", path, (unsigned long)GetLastError());
    return (void *)h;
#else
    /* RTLD_LOCAL: ký hiệu retro_* của core này không lộ ra cho thư viện nạp sau. */
    void *h = dlopen(path, RTLD_NOW | RTLD_LOCAL);
    if (!h && err) {
        const char *e = dlerror();
        snprintf(err, err_len, "dlopen(%s): %s", path, e ? e : "?");
    }
    return h;
#endif
}

static void *rg_sym(void *h, const char *name)
{
#ifdef _WIN32
    return (void *)GetProcAddress((HMODULE)h, name);
#else
    return dlsym(h, name);
#endif
}

static void rg_close_lib(void *h)
{
    if (!h) return;
#ifdef _WIN32
    FreeLibrary((HMODULE)h);
#else
    dlclose(h);
#endif
}

int rg_core_load_dynamic(RgCoreApi *api, const char *path, char *err, size_t err_len)
{
    memset(api, 0, sizeof(*api));
    if (err && err_len) err[0] = 0;

    void *h = rg_open_lib(path, err, err_len);
    if (!h) return -1;

    /* Ép kiểu qua void* rồi gán: dlsym trả void*, C chuẩn không cho gán thẳng sang
     * con trỏ hàm nhưng POSIX bảo đảm được (memcpy để khỏi cảnh báo -Wpedantic). */
#define RG_LOAD(field, sym) do {                                            \
        void *p_ = rg_sym(h, sym);                                          \
        if (!p_) {                                                          \
            if (err) snprintf(err, err_len, "core thieu ham %s", sym);      \
            rg_close_lib(h);                                                \
            memset(api, 0, sizeof(*api));                                   \
            return -2;                                                      \
        }                                                                   \
        memcpy(&api->field, &p_, sizeof(p_));                               \
    } while (0)

    RG_LOAD(set_environment,            "retro_set_environment");
    RG_LOAD(set_video_refresh,          "retro_set_video_refresh");
    RG_LOAD(set_audio_sample,           "retro_set_audio_sample");
    RG_LOAD(set_audio_sample_batch,     "retro_set_audio_sample_batch");
    RG_LOAD(set_input_poll,             "retro_set_input_poll");
    RG_LOAD(set_input_state,            "retro_set_input_state");
    RG_LOAD(init,                       "retro_init");
    RG_LOAD(deinit,                     "retro_deinit");
    RG_LOAD(api_version,                "retro_api_version");
    RG_LOAD(get_system_info,            "retro_get_system_info");
    RG_LOAD(get_system_av_info,         "retro_get_system_av_info");
    RG_LOAD(set_controller_port_device, "retro_set_controller_port_device");
    RG_LOAD(reset,                      "retro_reset");
    RG_LOAD(run,                        "retro_run");
    RG_LOAD(serialize_size,             "retro_serialize_size");
    RG_LOAD(serialize,                  "retro_serialize");
    RG_LOAD(unserialize,                "retro_unserialize");
    RG_LOAD(load_game,                  "retro_load_game");
    RG_LOAD(unload_game,                "retro_unload_game");
    RG_LOAD(get_memory_data,            "retro_get_memory_data");
    RG_LOAD(get_memory_size,            "retro_get_memory_size");
#undef RG_LOAD

    if (api->api_version() != RETRO_API_VERSION) {
        if (err) snprintf(err, err_len, "core API %u, frontend can %u",
                          api->api_version(), (unsigned)RETRO_API_VERSION);
        rg_close_lib(h);
        memset(api, 0, sizeof(*api));
        return -3;
    }
    api->handle = h;
    return 0;
}

void rg_core_unload(RgCoreApi *api)
{
    if (!api) return;
    rg_close_lib(api->handle);
    memset(api, 0, sizeof(*api));
}
