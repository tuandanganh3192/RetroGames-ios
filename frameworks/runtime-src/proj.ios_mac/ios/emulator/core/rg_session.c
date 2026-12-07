/* rg_session.c — xem rg_session.h.
 *
 * Viết mới từ đặc tả libretro.h (MIT). Không chép code RetroArch (GPLv3), Delta/DeltaCore
 * (AGPL) hay LibretroDroid (GPLv3): chỉ đối chiếu HÀNH VI mà bản Android đang dựa vào
 * (ánh xạ nút, thư mục system/save, không truyền biến option nào).
 */
#include "rg_session.h"

#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "rg_fileio.h"
#include "rg_input.h"
#include "rg_save.h"
#include "rg_systems.h"

#ifdef _WIN32
#  define WIN32_LEAN_AND_MEAN
#  include <windows.h>
#else
#  include <time.h>
#endif

#define DEFAULT_RESTORE_ATTEMPTS      10
#define DEFAULT_RESTORE_RETRY_FRAMES  12
#define DEFAULT_AUDIO_BUFFER_FRAMES   4096   /* ~85 ms ở 48 kHz; đích đầy 50 % ~ 43 ms */
#define MIN_FB_W 640
#define MIN_FB_H 480

typedef struct {
    int             open;
    RgCoreApi       api;
    RgSessionConfig cfg;
    RgSessionInfo   info;

    /* chuỗi tự giữ (cfg trỏ vào đây, environment trả con trỏ vào đây) */
    char system_id[32];
    char rom_path[RG_PATH_MAX];
    char rom_name[RG_PATH_MAX];
    char system_dir[RG_PATH_MAX];
    char save_dir[RG_PATH_MAX];

    uint8_t *rom_data;               /* need_fullpath = false: giữ tới lúc unload */
    size_t   rom_size;

    RgFrameQueue *frames;
    unsigned      fb_w, fb_h;        /* sức chứa mỗi ô của bộ đệm ba tầng */
    RgAudio      *audio;

    int16_t  single_buf[2048 * 2];   /* gom audio_sample (từng mẫu) thành mẻ */
    size_t   single_count;

    uint32_t input_snapshot[RG_INPUT_PORTS];

    struct retro_frame_time_callback frame_time_cb;
    int      has_frame_time_cb;
    int64_t  last_run_usec;

    uint64_t frame_count, video_frames;
    int      first_frame_seen;
    int      shutdown_requested;
    int      hw_render_requested;
    int      warned_crop;
    uint64_t serialization_quirks;

    /* nạp lại save sau khung đầu */
    int      restore_phase;          /* 0 chưa, 1 đang thử state, 2 xong */
    int      restore_done;
    int      restore_attempt;
    uint64_t restore_next_frame;
    uint8_t *restore_state;
    size_t   restore_state_size;
} RgSessionState;

static RgSessionState S;

/* ── tiện ích ───────────────────────────────────────────────────────────────── */

static int64_t now_usec(void)
{
#ifdef _WIN32
    static LARGE_INTEGER freq;
    LARGE_INTEGER c;
    if (!freq.QuadPart) QueryPerformanceFrequency(&freq);
    QueryPerformanceCounter(&c);
    return (int64_t)(c.QuadPart * 1000000LL / freq.QuadPart);
#else
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (int64_t)ts.tv_sec * 1000000LL + ts.tv_nsec / 1000;
#endif
}

static void logf_(int level, const char *fmt, ...)
{
    if (!S.cfg.log) return;
    char buf[1024];
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(buf, sizeof(buf), fmt, ap);
    va_end(ap);
    S.cfg.log(level, buf);
}

static void copy_str(char *dst, size_t n, const char *src)
{
    snprintf(dst, n, "%s", src ? src : "");
}

/* ── callback cho core ──────────────────────────────────────────────────────── */

static void RETRO_CALLCONV core_log(enum retro_log_level level, const char *fmt, ...)
{
    if (!S.cfg.log) return;
    char buf[1024];
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(buf, sizeof(buf), fmt, ap);
    va_end(ap);
    size_t n = strlen(buf);
    while (n && (buf[n - 1] == '\n' || buf[n - 1] == '\r')) buf[--n] = 0;
    int lv = level == RETRO_LOG_ERROR ? RG_LOG_ERROR : level == RETRO_LOG_WARN ? RG_LOG_WARN
           : level == RETRO_LOG_INFO ? RG_LOG_INFO : RG_LOG_DEBUG;
    char line[1100];
    snprintf(line, sizeof(line), "[core] %s", buf);
    S.cfg.log(lv, line);
}

static retro_time_t RETRO_CALLCONV perf_time_usec(void) { return (retro_time_t)now_usec(); }
static uint64_t RETRO_CALLCONV perf_cpu_features(void) { return 0; }
static retro_perf_tick_t RETRO_CALLCONV perf_counter(void) { return (retro_perf_tick_t)now_usec(); }
static void RETRO_CALLCONV perf_register(struct retro_perf_counter *c) { if (c) c->registered = true; }
static void RETRO_CALLCONV perf_start(struct retro_perf_counter *c) { (void)c; }
static void RETRO_CALLCONV perf_stop(struct retro_perf_counter *c) { (void)c; }
static void RETRO_CALLCONV perf_log(void) { }

static bool RETRO_CALLCONV rumble_set(unsigned port, enum retro_rumble_effect e, uint16_t s)
{
    (void)port; (void)e; (void)s;
    return false;   /* TODO iOS: rung bằng Core Haptics nếu muốn — Android cũng không rung */
}

static void apply_geometry(const struct retro_game_geometry *g)
{
    S.info.base_width = g->base_width;
    S.info.base_height = g->base_height;
    S.info.aspect_ratio = g->aspect_ratio > 0.0f ? g->aspect_ratio
        : (g->base_height ? (float)g->base_width / (float)g->base_height : 4.0f / 3.0f);
}

static bool RETRO_CALLCONV core_environment(unsigned cmd, void *data)
{
    switch (cmd) {
    case RETRO_ENVIRONMENT_GET_CAN_DUPE:
        if (data) *(bool *)data = true;
        return true;
    case RETRO_ENVIRONMENT_GET_OVERSCAN:
        if (data) *(bool *)data = false;
        return true;
    case RETRO_ENVIRONMENT_SET_PIXEL_FORMAT: {
        enum retro_pixel_format f = *(const enum retro_pixel_format *)data;
        if (f != RETRO_PIXEL_FORMAT_0RGB1555 && f != RETRO_PIXEL_FORMAT_RGB565
            && f != RETRO_PIXEL_FORMAT_XRGB8888) return false;
        S.info.pixel_format = (int)f;
        return true;
    }
    case RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY:
        *(const char **)data = S.system_dir;
        return true;
    case RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY:
        *(const char **)data = S.save_dir;
        return true;
    case RETRO_ENVIRONMENT_GET_LOG_INTERFACE:
        ((struct retro_log_callback *)data)->log = core_log;
        return true;
    case RETRO_ENVIRONMENT_GET_PERF_INTERFACE: {
        struct retro_perf_callback *p = (struct retro_perf_callback *)data;
        p->get_time_usec = perf_time_usec;
        p->get_cpu_features = perf_cpu_features;
        p->get_perf_counter = perf_counter;
        p->perf_register = perf_register;
        p->perf_start = perf_start;
        p->perf_stop = perf_stop;
        p->perf_log = perf_log;
        return true;
    }
    case RETRO_ENVIRONMENT_GET_RUMBLE_INTERFACE:
        ((struct retro_rumble_interface *)data)->set_rumble_state = rumble_set;
        return true;

    /* option */
    case RETRO_ENVIRONMENT_GET_CORE_OPTIONS_VERSION:
        *(unsigned *)data = 2;
        return true;
    case RETRO_ENVIRONMENT_SET_VARIABLES:
        return rg_options_env_set_variables(data);
    case RETRO_ENVIRONMENT_SET_CORE_OPTIONS:
        return rg_options_env_set_core_options(data);
    case RETRO_ENVIRONMENT_SET_CORE_OPTIONS_INTL:
        return rg_options_env_set_core_options_intl(data);
    case RETRO_ENVIRONMENT_SET_CORE_OPTIONS_V2:
        return rg_options_env_set_core_options_v2(data);
    case RETRO_ENVIRONMENT_SET_CORE_OPTIONS_V2_INTL:
        return rg_options_env_set_core_options_v2_intl(data);
    case RETRO_ENVIRONMENT_GET_VARIABLE: {
        struct retro_variable *v = (struct retro_variable *)data;
        if (!v || !v->key) return false;
        v->value = rg_options_get(v->key);
        return v->value != NULL;
    }
    case RETRO_ENVIRONMENT_SET_VARIABLE: {
        /* Core tự đặt giá trị (hiếm). Không có kho "đặt" riêng: coi như một khai báo
         * mặc định mới. data NULL = câu hỏi "có hỗ trợ không". */
        const struct retro_variable *v = (const struct retro_variable *)data;
        if (!v) return true;
        if (!v->key || !v->value) return false;
        struct retro_variable tmp[2] = { { v->key, NULL }, { NULL, NULL } };
        char desc[512];
        snprintf(desc, sizeof(desc), "x; %s", v->value);
        tmp[0].value = desc;
        return rg_options_env_set_variables(tmp);
    }
    case RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE:
        *(bool *)data = rg_options_take_updated();
        return true;
    case RETRO_ENVIRONMENT_SET_CORE_OPTIONS_DISPLAY:
    case RETRO_ENVIRONMENT_SET_CORE_OPTIONS_UPDATE_DISPLAY_CALLBACK:
        return true;

    /* input */
    case RETRO_ENVIRONMENT_GET_INPUT_BITMASKS:
        return true;
    case RETRO_ENVIRONMENT_GET_INPUT_DEVICE_CAPABILITIES:
        *(uint64_t *)data = (1u << RETRO_DEVICE_JOYPAD) | (1u << RETRO_DEVICE_ANALOG);
        return true;
    case RETRO_ENVIRONMENT_GET_INPUT_MAX_USERS:
        *(unsigned *)data = 1;
        return true;
    case RETRO_ENVIRONMENT_SET_INPUT_DESCRIPTORS:
    case RETRO_ENVIRONMENT_SET_CONTROLLER_INFO:
        return true;

    /* hình / tiếng / nhịp */
    case RETRO_ENVIRONMENT_SET_GEOMETRY:
        apply_geometry((const struct retro_game_geometry *)data);
        return true;
    case RETRO_ENVIRONMENT_SET_SYSTEM_AV_INFO: {
        const struct retro_system_av_info *av = (const struct retro_system_av_info *)data;
        apply_geometry(&av->geometry);
        S.info.fps = av->timing.fps;
        S.info.sample_rate = av->timing.sample_rate;
        if (av->geometry.max_width > S.fb_w || av->geometry.max_height > S.fb_h)
            logf_(RG_LOG_WARN, "SET_SYSTEM_AV_INFO: max %ux%u vuot bo dem %ux%u, se cat",
                  av->geometry.max_width, av->geometry.max_height, S.fb_w, S.fb_h);
        if (S.audio) rg_audio_set_in_rate(S.audio, av->timing.sample_rate);
        return true;
    }
    case RETRO_ENVIRONMENT_SET_FRAME_TIME_CALLBACK:
        S.frame_time_cb = *(const struct retro_frame_time_callback *)data;
        S.has_frame_time_cb = S.frame_time_cb.callback != NULL;
        return true;
    case RETRO_ENVIRONMENT_GET_AUDIO_VIDEO_ENABLE:
        if (data) *(int *)data = 3;   /* bit0 video, bit1 audio */
        return true;
    case RETRO_ENVIRONMENT_GET_FASTFORWARDING:
        if (data) *(bool *)data = false;
        return true;
    case RETRO_ENVIRONMENT_SET_HW_RENDER:
        /* Frontend chỉ vẽ phần mềm (Metal chỉ dán texture). 5 core đều có đường phần mềm. */
        S.hw_render_requested = 1;
        return false;
    case RETRO_ENVIRONMENT_GET_PREFERRED_HW_RENDER:
        return false;
    case RETRO_ENVIRONMENT_GET_JIT_CAPABLE:
        /* iOS App Store: không JIT. Trả false ở mọi nền để harness Windows chạy y cấu hình iOS. */
        if (data) *(bool *)data = false;
        return true;

    /* thông tin linh tinh */
    case RETRO_ENVIRONMENT_GET_LANGUAGE:
        *(unsigned *)data = RETRO_LANGUAGE_ENGLISH;
        return true;
    case RETRO_ENVIRONMENT_GET_MESSAGE_INTERFACE_VERSION:
        *(unsigned *)data = 1;
        return true;
    case RETRO_ENVIRONMENT_SET_MESSAGE: {
        const struct retro_message *m = (const struct retro_message *)data;
        if (m && m->msg) logf_(RG_LOG_INFO, "[core msg] %s", m->msg);
        return true;
    }
    case RETRO_ENVIRONMENT_SET_MESSAGE_EXT: {
        const struct retro_message_ext *m = (const struct retro_message_ext *)data;
        if (m && m->msg) logf_(RG_LOG_INFO, "[core msg] %s", m->msg);
        return true;
    }
    case RETRO_ENVIRONMENT_SHUTDOWN:
        S.shutdown_requested = 1;
        return true;
    case RETRO_ENVIRONMENT_GET_DISK_CONTROL_INTERFACE_VERSION:
        *(unsigned *)data = 1;
        return true;
    case RETRO_ENVIRONMENT_SET_DISK_CONTROL_INTERFACE:
    case RETRO_ENVIRONMENT_SET_DISK_CONTROL_EXT_INTERFACE:
        return true;   /* ROM PS1 là .chd một đĩa: không đổi đĩa */
    case RETRO_ENVIRONMENT_SET_SERIALIZATION_QUIRKS:
        if (data) S.serialization_quirks = *(const uint64_t *)data;
        return true;
    case RETRO_ENVIRONMENT_GET_SAVESTATE_CONTEXT:
        if (data) *(int *)data = RETRO_SAVESTATE_CONTEXT_NORMAL;
        return true;
    case RETRO_ENVIRONMENT_SET_PERFORMANCE_LEVEL:
    case RETRO_ENVIRONMENT_SET_SUPPORT_NO_GAME:
    case RETRO_ENVIRONMENT_SET_SUBSYSTEM_INFO:
    case RETRO_ENVIRONMENT_SET_MEMORY_MAPS:
    case RETRO_ENVIRONMENT_SET_PROC_ADDRESS_CALLBACK:
    case RETRO_ENVIRONMENT_SET_SUPPORT_ACHIEVEMENTS:
    case RETRO_ENVIRONMENT_SET_CONTENT_INFO_OVERRIDE:
    case RETRO_ENVIRONMENT_SET_MINIMUM_AUDIO_LATENCY:
        return true;

    default:
        logf_(RG_LOG_DEBUG, "environment %u (0x%x) khong ho tro", cmd & 0xFFFF, cmd);
        return false;
    }
}

static void RETRO_CALLCONV core_video_refresh(const void *data, unsigned width, unsigned height, size_t pitch)
{
    S.first_frame_seen = 1;   /* khung lặp (data NULL) cũng là bằng chứng core sống */
    if (!data || data == RETRO_HW_FRAME_BUFFER_VALID || !S.frames || width == 0 || height == 0)
        return;
    unsigned w = width, h = height;
    if (w > S.fb_w || h > S.fb_h) {
        if (!S.warned_crop) {
            logf_(RG_LOG_WARN, "khung %ux%u lon hon bo dem %ux%u, cat bot", width, height, S.fb_w, S.fb_h);
            S.warned_crop = 1;
        }
        if (w > S.fb_w) w = S.fb_w;
        if (h > S.fb_h) h = S.fb_h;
    }
    RgFrame *f = rg_frame_queue_writer(S.frames);
    rg_convert_to_rgba(S.info.pixel_format, data, w, h, pitch, f->rgba);
    f->width = w;
    f->height = h;
    rg_frame_queue_publish(S.frames);
    S.video_frames++;
}

static void flush_single(void)
{
    if (S.single_count && S.audio) rg_audio_push(S.audio, S.single_buf, S.single_count);
    S.single_count = 0;
}

static void RETRO_CALLCONV core_audio_sample(int16_t l, int16_t r)
{
    if (S.single_count >= sizeof(S.single_buf) / (2 * sizeof(int16_t))) flush_single();
    S.single_buf[S.single_count * 2] = l;
    S.single_buf[S.single_count * 2 + 1] = r;
    S.single_count++;
}

static size_t RETRO_CALLCONV core_audio_batch(const int16_t *data, size_t frames)
{
    flush_single();
    if (S.audio) rg_audio_push(S.audio, data, frames);
    return frames;
}

static void RETRO_CALLCONV core_input_poll(void)
{
    for (unsigned p = 0; p < RG_INPUT_PORTS; p++) S.input_snapshot[p] = rg_input_mask(p);
}

static int16_t RETRO_CALLCONV core_input_state(unsigned port, unsigned device, unsigned index, unsigned id)
{
    (void)index;
    if (port >= RG_INPUT_PORTS) return 0;
    if ((device & RETRO_DEVICE_MASK) != RETRO_DEVICE_JOYPAD) return 0;
    uint32_t m = S.input_snapshot[port];
    if (id == RETRO_DEVICE_ID_JOYPAD_MASK) return (int16_t)(m & 0xFFFF);
    return (id < 16 && (m >> id) & 1u) ? 1 : 0;
}

/* ── nạp lại save ───────────────────────────────────────────────────────────── */

static void restore_finish(void)
{
    free(S.restore_state);
    S.restore_state = NULL;
    S.restore_state_size = 0;
    S.restore_phase = 2;
    S.restore_done = 1;
    /* Qua được unserializeState mà chưa chết: hai file save lành, xoá dấu. */
    if (S.cfg.use_crash_guard) rg_guard_end(S.save_dir, S.rom_name);
}

static void restore_sram(void)
{
    char p[RG_PATH_MAX];
    uint8_t *d = NULL;
    size_t n = 0;
    if (rg_save_sram_path(p, sizeof(p), S.save_dir, S.rom_name) != 0) return;
    int r = rg_save_read(p, &d, &n);
    if (r != 0) {
        if (r < 0) logf_(RG_LOG_ERROR, "doc SRAM loi, giu file: %s", p);
        return;
    }
    void *mem = S.api.get_memory_data(RETRO_MEMORY_SAVE_RAM);
    size_t msz = S.api.get_memory_size(RETRO_MEMORY_SAVE_RAM);
    if (mem && msz > 0) {
        /* Khác cỡ (core đổi bản): chép phần chung, không xoá file. */
        memcpy(mem, d, n < msz ? n : msz);
        logf_(RG_LOG_INFO, "nap SRAM %zu byte (core %zu)", n, msz);
    } else {
        logf_(RG_LOG_WARN, "co file SRAM nhung core khong co SAVE_RAM — giu file");
    }
    free(d);
}

static void restore_step(void)
{
    if (S.restore_phase == 0) {
        logf_(RG_LOG_INFO, "save 1/3 first frame ok, restoring saves");
        restore_sram();
        logf_(RG_LOG_INFO, "save 2/3 SRAM done, unserializeState next");
        char p[RG_PATH_MAX];
        S.restore_phase = 1;
        S.restore_attempt = 0;
        S.restore_next_frame = S.frame_count;
        if (rg_save_state_path(p, sizeof(p), S.save_dir, S.rom_name) != 0
            || rg_save_read(p, &S.restore_state, &S.restore_state_size) != 0) {
            restore_finish();
            return;
        }
    }
    if (S.restore_phase == 1 && S.frame_count >= S.restore_next_frame) {
        S.restore_attempt++;
        if (S.api.unserialize(S.restore_state, S.restore_state_size)) {
            logf_(RG_LOG_INFO, "save 3/3 state restored on attempt %d", S.restore_attempt);
            restore_finish();
        } else if (S.restore_attempt >= S.cfg.restore_attempts) {
            /* Không xoá: false không có nghĩa là hỏng (LibretroGameActivity.restoreOne). */
            logf_(RG_LOG_WARN, "unserialize false sau %d lan — giu file", S.restore_attempt);
            restore_finish();
        } else {
            S.restore_next_frame = S.frame_count + (uint64_t)S.cfg.restore_retry_frames;
        }
    }
}

int rg_session_restore_now(void)
{
    if (!S.open) return -1;
    while (!S.restore_done) {
        restore_step();
        if (!S.restore_done) S.restore_next_frame = S.frame_count;   /* thử ngay, không chờ khung */
    }
    return 0;
}

/* ── vòng đời ───────────────────────────────────────────────────────────────── */

static void free_all(void)
{
    rg_frame_queue_destroy(S.frames);
    rg_audio_destroy(S.audio);
    free(S.rom_data);
    free(S.restore_state);
    rg_options_clear();
    memset(&S, 0, sizeof(S));
}

int rg_session_open(const RgCoreApi *api, const RgSessionConfig *cfg, char *err, size_t err_len)
{
    if (err && err_len) err[0] = 0;
    if (S.open) { snprintf(err, err_len, "da co phien dang mo"); return RG_ERR_GENERIC; }
    memset(&S, 0, sizeof(S));
    S.api = *api;
    S.cfg = *cfg;
    copy_str(S.system_id, sizeof(S.system_id), cfg->system_id);
    copy_str(S.rom_path, sizeof(S.rom_path), cfg->rom_path);
    copy_str(S.rom_name, sizeof(S.rom_name), cfg->rom_name);
    copy_str(S.system_dir, sizeof(S.system_dir), cfg->system_dir);
    copy_str(S.save_dir, sizeof(S.save_dir), cfg->save_dir);
    S.cfg.system_id = S.system_id;
    S.cfg.rom_path = S.rom_path;
    S.cfg.rom_name = S.rom_name;
    S.cfg.system_dir = S.system_dir;
    S.cfg.save_dir = S.save_dir;
    if (S.cfg.restore_attempts <= 0) S.cfg.restore_attempts = DEFAULT_RESTORE_ATTEMPTS;
    if (S.cfg.restore_retry_frames <= 0) S.cfg.restore_retry_frames = DEFAULT_RESTORE_RETRY_FRAMES;
    if (S.cfg.audio_out_rate == 0) S.cfg.audio_out_rate = 48000;
    if (S.cfg.audio_buffer_frames == 0) S.cfg.audio_buffer_frames = DEFAULT_AUDIO_BUFFER_FRAMES;
    S.info.pixel_format = RG_PIXFMT_0RGB1555;   /* mặc định libretro khi core không khai */

    rg_mkdirs(S.system_dir);
    rg_mkdirs(S.save_dir);

    /* Đặt dấu TRƯỚC khi dựng core: từ đây tới lúc nạp xong save là vùng một save hỏng
     * có thể giết cả tiến trình (SaveCrashGuard). */
    S.info.guard_result = S.cfg.use_crash_guard ? rg_guard_begin(S.save_dir, S.rom_name) : 0;

    rg_options_clear();
    const RgSystem *sys = rg_system_find(S.system_id);
    if (sys && sys->overrides) rg_options_set_overrides(sys->overrides);
    rg_input_reset_all();

    S.api.set_environment(core_environment);
    S.api.set_video_refresh(core_video_refresh);
    S.api.set_audio_sample(core_audio_sample);
    S.api.set_audio_sample_batch(core_audio_batch);
    S.api.set_input_poll(core_input_poll);
    S.api.set_input_state(core_input_state);
    S.api.init();

    struct retro_system_info si;
    memset(&si, 0, sizeof(si));
    S.api.get_system_info(&si);
    copy_str(S.info.library_name, sizeof(S.info.library_name), si.library_name);
    copy_str(S.info.library_version, sizeof(S.info.library_version), si.library_version);
    S.info.need_fullpath = si.need_fullpath ? 1 : 0;

    struct retro_game_info gi;
    memset(&gi, 0, sizeof(gi));
    gi.path = S.rom_path;
    if (!si.need_fullpath) {
        if (rg_read_file(S.rom_path, &S.rom_data, &S.rom_size) != 0) {
            snprintf(err, err_len, "khong doc duoc ROM %s", S.rom_path);
            S.api.deinit();
            if (S.cfg.use_crash_guard) rg_guard_abort(S.save_dir, S.rom_name);
            free_all();
            return RG_ERR_LOAD_GAME;
        }
        gi.data = S.rom_data;
        gi.size = S.rom_size;
    }

    logf_(RG_LOG_INFO, "4/6 load_game %s (%s %s, fullpath=%d)", S.rom_name,
          S.info.library_name, S.info.library_version, S.info.need_fullpath);
    if (!S.api.load_game(&gi)) {
        int code = S.hw_render_requested ? RG_ERR_GL_NOT_COMPAT : RG_ERR_LOAD_GAME;
        snprintf(err, err_len, "retro_load_game false (%s)", code == RG_ERR_GL_NOT_COMPAT
                 ? "core doi HW render" : "ROM/core");
        S.api.deinit();
        if (S.cfg.use_crash_guard) rg_guard_abort(S.save_dir, S.rom_name);
        free_all();
        return code;
    }

    struct retro_system_av_info av;
    memset(&av, 0, sizeof(av));
    S.api.get_system_av_info(&av);
    apply_geometry(&av.geometry);
    S.info.max_width = av.geometry.max_width;
    S.info.max_height = av.geometry.max_height;
    S.info.fps = av.timing.fps > 0 ? av.timing.fps : 60.0;
    S.info.sample_rate = av.timing.sample_rate > 0 ? av.timing.sample_rate : 44100.0;

    S.fb_w = av.geometry.max_width > MIN_FB_W ? av.geometry.max_width : MIN_FB_W;
    S.fb_h = av.geometry.max_height > MIN_FB_H ? av.geometry.max_height : MIN_FB_H;
    S.frames = rg_frame_queue_create(S.fb_w, S.fb_h);
    S.audio = rg_audio_create(S.info.sample_rate, S.cfg.audio_out_rate, S.cfg.audio_buffer_frames);
    if (!S.frames || !S.audio) {
        snprintf(err, err_len, "het bo nho cho bo dem hinh/tieng");
        S.api.unload_game();
        S.api.deinit();
        if (S.cfg.use_crash_guard) rg_guard_abort(S.save_dir, S.rom_name);
        free_all();
        return RG_ERR_GENERIC;
    }
    S.open = 1;
    logf_(RG_LOG_INFO, "5/6 core alive: %ux%u (max %ux%u) %.4f fps, %.1f Hz, aspect %.3f, pixfmt %d",
          S.info.base_width, S.info.base_height, S.info.max_width, S.info.max_height,
          S.info.fps, S.info.sample_rate, S.info.aspect_ratio, S.info.pixel_format);
    return RG_OK;
}

void rg_session_close(void)
{
    if (!S.open) return;
    /* Thoát sạch trước khi nạp xong: xoá dấu, giữ bộ đếm (LibretroGameActivity.onDestroy). */
    if (S.cfg.use_crash_guard && !S.restore_done) rg_guard_abort(S.save_dir, S.rom_name);
    S.api.unload_game();
    S.api.deinit();
    free_all();
}

int rg_session_is_open(void) { return S.open; }

int rg_session_run_frame(void)
{
    if (!S.open) return 0;
    if (S.has_frame_time_cb) {
        int64_t t = now_usec();
        retro_usec_t dt = S.last_run_usec ? (retro_usec_t)(t - S.last_run_usec)
                                          : S.frame_time_cb.reference;
        S.last_run_usec = t;
        S.frame_time_cb.callback(dt);
    }
    uint64_t before = S.video_frames;
    S.api.run();
    flush_single();
    S.frame_count++;
    if (S.cfg.auto_restore && S.first_frame_seen && !S.restore_done) restore_step();
    return (int)(S.video_frames - before);
}

void rg_session_reset(void)
{
    if (S.open) S.api.reset();
}

const RgSessionInfo *rg_session_info(void) { return &S.info; }
RgFrameQueue *rg_session_frames(void) { return S.frames; }
RgAudio *rg_session_audio(void) { return S.audio; }
uint64_t rg_session_frame_count(void) { return S.frame_count; }
uint64_t rg_session_video_frames(void) { return S.video_frames; }
int rg_session_first_frame_seen(void) { return S.first_frame_seen; }
int rg_session_restore_done(void) { return S.restore_done; }
int rg_session_shutdown_requested(void) { return S.shutdown_requested; }

int rg_session_serialize(uint8_t **data, size_t *size)
{
    *data = NULL;
    *size = 0;
    if (!S.open) return -1;
    size_t n = S.api.serialize_size();
    if (n == 0) return -2;
    uint8_t *buf = (uint8_t *)malloc(n);
    if (!buf) return -3;
    if (!S.api.serialize(buf, n)) { free(buf); return -4; }
    *data = buf;
    *size = n;
    return 0;
}

int rg_session_unserialize(const uint8_t *data, size_t size)
{
    if (!S.open || !data || !size) return -1;
    return S.api.unserialize(data, size) ? 0 : -2;
}

int rg_session_sram(uint8_t **ptr, size_t *size)
{
    *ptr = NULL;
    *size = 0;
    if (!S.open) return -1;
    *ptr = (uint8_t *)S.api.get_memory_data(RETRO_MEMORY_SAVE_RAM);
    *size = S.api.get_memory_size(RETRO_MEMORY_SAVE_RAM);
    if (!*ptr) *size = 0;
    return 0;
}

int rg_session_persist(void)
{
    if (!S.open) return -1;
    if (!S.restore_done) {
        /* Chưa nạp bản cũ mà ghi đè là xoá tiến trình người chơi bằng máy vừa khởi động. */
        logf_(RG_LOG_WARN, "bo qua luu %s: chua nap xong save cu", S.rom_name);
        return -2;
    }
    int result = 0;
    char p[RG_PATH_MAX];
    uint8_t *mem;
    size_t n;
    rg_session_sram(&mem, &n);
    if (mem && n > 0 && rg_save_sram_path(p, sizeof(p), S.save_dir, S.rom_name) == 0) {
        if (rg_save_write(p, mem, n) == 0) result |= 1;
        else logf_(RG_LOG_ERROR, "ghi SRAM loi: %s", p);
    }
    uint8_t *st = NULL;
    size_t sn = 0;
    if (rg_session_serialize(&st, &sn) != 0 || sn == 0) {
        logf_(RG_LOG_WARN, "core tra state rong cho %s, khong ghi", S.rom_name);
    } else if (rg_save_state_path(p, sizeof(p), S.save_dir, S.rom_name) == 0) {
        if (rg_save_write(p, st, sn) == 0) result |= 2;
        else logf_(RG_LOG_ERROR, "ghi state loi: %s", p);
    }
    free(st);
    logf_(RG_LOG_INFO, "persist %s: sram=%zu state=%zu flags=%d", S.rom_name, n, sn, result);
    return result;
}
