/*
 * rg_harness.c — kiểm lõi C của frontend giả lập iOS trên máy KHÔNG có Mac.
 *
 * KHÔNG đưa file này vào target Xcode. Biên dịch bằng gcc/clang bất kỳ (xem build_win.sh):
 *   rg_harness unit   <thu_muc_tam> <thu_muc_zip_mau>
 *   rg_harness core   <core.dll|.so> <system_id> <rom> <thu_muc_tam> <so_khung> [ppm_out]
 *
 * "core" chạy đúng đường mà app iOS chạy (rg_core -> rg_session), không màn hình, rồi in
 * số đo: core nạp được, khung ra đúng cỡ / không đen hết, tiếng có mẫu, save state
 * lưu -> nạp lại -> chạy tiếp ra khung y hệt, SRAM ghi ra file, phiên thứ hai (core
 * KHÔNG dỡ khỏi tiến trình — như dlclose trên iOS) tự nạp lại save sau khung đầu.
 */
#include <inttypes.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../rg_audio.h"
#include "../rg_core.h"
#include "../rg_fileio.h"
#include "../rg_input.h"
#include "../rg_options.h"
#include "../rg_rom.h"
#include "../rg_save.h"
#include "../rg_session.h"
#include "../rg_systems.h"
#include "../rg_video.h"

#ifdef _WIN32
#  define WIN32_LEAN_AND_MEAN
#  include <windows.h>
static double now_ms(void)
{
    static LARGE_INTEGER f;
    LARGE_INTEGER c;
    if (!f.QuadPart) QueryPerformanceFrequency(&f);
    QueryPerformanceCounter(&c);
    return (double)c.QuadPart * 1000.0 / (double)f.QuadPart;
}
#else
#  include <time.h>
static double now_ms(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1000.0 + t.tv_nsec / 1e6;
}
#endif

static int g_fail = 0, g_pass = 0;
#define CHECK(cond, ...) do {                                         \
        if (cond) { g_pass++; }                                       \
        else { g_fail++; printf("  FAIL %s:%d: ", __FILE__, __LINE__); \
               printf(__VA_ARGS__); printf("\n"); }                    \
    } while (0)

static int g_verbose = 0;
static void log_cb(int level, const char *msg)
{
    if (level >= RG_LOG_WARN || g_verbose) printf("    [%d] %s\n", level, msg);
}

/* ═══════════════════════════════ UNIT ══════════════════════════════════════ */

static void unit_video(void)
{
    uint8_t out[4 * 4];
    uint16_t px565[2] = { 0xF800, 0x07E0 };          /* đỏ, lục */
    rg_convert_to_rgba(RG_PIXFMT_RGB565, px565, 2, 1, 4, out);
    CHECK(out[0] == 255 && out[1] == 0 && out[2] == 0 && out[3] == 255, "565 do");
    CHECK(out[4] == 0 && out[5] == 255 && out[6] == 0, "565 luc");
    uint16_t px1555[2] = { 0x001F, 0x7FFF };          /* lam, trắng */
    rg_convert_to_rgba(RG_PIXFMT_0RGB1555, px1555, 2, 1, 4, out);
    CHECK(out[0] == 0 && out[1] == 0 && out[2] == 255, "1555 lam");
    CHECK(out[4] == 255 && out[5] == 255 && out[6] == 255, "1555 trang");
    uint32_t px8888[2] = { 0x00123456, 0xFF000000 };
    rg_convert_to_rgba(RG_PIXFMT_XRGB8888, px8888, 2, 1, 8, out);
    CHECK(out[0] == 0x12 && out[1] == 0x34 && out[2] == 0x56 && out[3] == 255, "8888");
    CHECK(out[4] == 0 && out[5] == 0 && out[6] == 0 && out[7] == 255, "8888 bo byte X");
    /* pitch lớn hơn bề ngang (core hay đệm dòng) */
    uint16_t two_rows[8] = { 0xF800, 0, 0, 0, 0x001F, 0, 0, 0 };
    rg_convert_to_rgba(RG_PIXFMT_RGB565, two_rows, 1, 2, 8, out);
    CHECK(out[0] == 255 && out[4 + 2] == 255, "pitch");

    /* bộ đệm ba tầng */
    RgFrameQueue *q = rg_frame_queue_create(4, 4);
    CHECK(rg_frame_queue_acquire(q) == NULL, "chua co khung");
    for (int i = 1; i <= 3; i++) {
        RgFrame *w = rg_frame_queue_writer(q);
        w->width = (unsigned)i; w->height = 1; w->rgba[0] = (uint8_t)i;
        rg_frame_queue_publish(q);
    }
    const RgFrame *r = rg_frame_queue_acquire(q);
    CHECK(r && r->seq == 3 && r->rgba[0] == 3, "lay khung moi nhat (seq=%" PRIu64 ")", r ? r->seq : 0);
    const RgFrame *r2 = rg_frame_queue_acquire(q);
    CHECK(r2 && r2->seq == 3, "khong co khung moi thi giu khung cu");
    rg_frame_queue_destroy(q);
}

static void unit_audio(void)
{
    /* 1 giây 32040 Hz (SNES) -> 48000 Hz, rút đều đặn như AudioUnit */
    RgAudio *a = rg_audio_create(32040.0, 48000, 8192);
    int16_t in[534 * 2], out[800 * 2];
    for (int i = 0; i < 534; i++) { in[i * 2] = (int16_t)(1000 * sin(i * 0.1)); in[i * 2 + 1] = in[i * 2]; }
    size_t pulled = 0;
    for (int f = 0; f < 60; f++) {
        rg_audio_push(a, in, 534);
        pulled += rg_audio_pull(a, out, 800);
    }
    RgAudioStats st;
    rg_audio_stats(a, &st);
    double ratio = (double)st.out_frames / (double)st.in_frames;
    CHECK(fabs(ratio - 48000.0 / 32040.0) < 0.02, "ti le resample %.4f", ratio);
    CHECK(st.nonzero_in > 0, "dem mau khac 0");
    printf("  audio 32040->48000: vao %" PRIu64 " ra %" PRIu64 " (ti le %.4f), keo %zu, thieu %" PRIu64 "\n",
           st.in_frames, st.out_frames, ratio, pulled, st.underruns);
    /* tràn: không ai kéo -> bỏ mẫu, không ghi đè */
    for (int f = 0; f < 100; f++) rg_audio_push(a, in, 534);
    rg_audio_stats(a, &st);
    CHECK(rg_audio_buffered(a) <= 8192 && st.dropped > 0, "tran thi bo mau");
    /* cạn: rót 0 */
    rg_audio_clear(a);
    size_t got = rg_audio_pull(a, out, 100);
    CHECK(got == 0 && out[0] == 0 && out[199] == 0, "can thi rot 0");
    rg_audio_destroy(a);
}

static void unit_input(void)
{
    /* 8 hướng của pad cảm ứng: (cos, sin) của index*45° — y XUỐNG dương */
    const char *names[8] = { "R", "DR", "D", "DL", "L", "UL", "U", "UR" };
    uint32_t expect[8] = {
        1u << RETRO_DEVICE_ID_JOYPAD_RIGHT,
        (1u << RETRO_DEVICE_ID_JOYPAD_RIGHT) | (1u << RETRO_DEVICE_ID_JOYPAD_DOWN),
        1u << RETRO_DEVICE_ID_JOYPAD_DOWN,
        (1u << RETRO_DEVICE_ID_JOYPAD_LEFT) | (1u << RETRO_DEVICE_ID_JOYPAD_DOWN),
        1u << RETRO_DEVICE_ID_JOYPAD_LEFT,
        (1u << RETRO_DEVICE_ID_JOYPAD_LEFT) | (1u << RETRO_DEVICE_ID_JOYPAD_UP),
        1u << RETRO_DEVICE_ID_JOYPAD_UP,
        (1u << RETRO_DEVICE_ID_JOYPAD_RIGHT) | (1u << RETRO_DEVICE_ID_JOYPAD_UP),
    };
    for (int i = 0; i < 8; i++) {
        double ang = i * 45.0 * 3.14159265358979 / 180.0;
        uint32_t m = rg_input_dpad_mask_from_axis((float)cos(ang), (float)sin(ang));
        CHECK(m == expect[i], "huong %s: 0x%x != 0x%x", names[i], m, expect[i]);
    }
    CHECK(rg_input_dpad_mask_from_axis(0, 0) == 0, "tha");
    rg_input_reset_all();
    rg_input_set_button(0, RG_SRC_TOUCH_BUTTONS, RETRO_DEVICE_ID_JOYPAD_A, 1);
    rg_input_set_button(0, RG_SRC_CONTROLLER, RETRO_DEVICE_ID_JOYPAD_A, 1);
    rg_input_set_button(0, RG_SRC_CONTROLLER, RETRO_DEVICE_ID_JOYPAD_A, 0);
    CHECK(rg_input_mask(0) == (1u << RETRO_DEVICE_ID_JOYPAD_A), "nha tay cam khong nha nut cam ung");
    rg_input_reset_all();
}

static void unit_options(void)
{
    rg_options_clear();
    RgOptionOverride ov[] = { { "b_key", "forced" }, { NULL, NULL } };
    rg_options_set_overrides(ov);
    struct retro_variable vars[] = {
        { "a_key", "Mo ta A; one|two|three" },
        { "b_key", "Mo ta B; x|y" },
        { NULL, NULL }
    };
    rg_options_env_set_variables(vars);
    CHECK(strcmp(rg_options_get("a_key"), "one") == 0, "mac dinh = gia tri dau");
    CHECK(strcmp(rg_options_get("b_key"), "forced") == 0, "ghi de");
    CHECK(rg_options_get("zzz") == NULL, "khoa la");
    CHECK(rg_options_take_updated() && !rg_options_take_updated(), "co updated tu ha");
    rg_options_clear();
}

static void unit_save(const char *tmp)
{
    char dir[RG_PATH_MAX], st[RG_PATH_MAX], sr[RG_PATH_MAX], p[RG_PATH_MAX + 8];
    rg_path_join(dir, sizeof(dir), tmp, "unit_save");
    rg_mkdirs(dir);
    const char *rom = "Game (USA)";
    rg_save_state_path(st, sizeof(st), dir, rom);
    rg_save_sram_path(sr, sizeof(sr), dir, rom);
    rg_save_discard(st);
    rg_save_discard(sr);
    rg_guard_end(dir, rom);

    CHECK(rg_save_write(st, "", 0) != 0, "tu choi ghi rong");
    CHECK(rg_save_write(st, "STATE", 5) == 0 && rg_file_size(st) == 5, "ghi state");
    snprintf(p, sizeof(p), "%s.part", st);
    CHECK(rg_file_size(p) < 0, "khong sot .part");
    CHECK(rg_save_write(st, "STATE2", 6) == 0 && rg_file_size(st) == 6, "ghi de nguyen tu");
    uint8_t *d; size_t n;
    CHECK(rg_save_read(st, &d, &n) == 0 && n == 6 && memcmp(d, "STATE2", 6) == 0, "doc lai");
    free(d);
    CHECK(rg_save_read(sr, &d, &n) == 1, "chua co SRAM = 1");
    rg_save_write(sr, "SRAM", 4);

    /* SaveCrashGuard: phiên sạch */
    CHECK(rg_guard_begin(dir, rom) == RG_GUARD_OK, "lan dau OK");
    rg_guard_end(dir, rom);
    /* sập lần 1 (dấu còn) -> bỏ state */
    rg_guard_begin(dir, rom);
    CHECK(rg_guard_begin(dir, rom) == RG_GUARD_DISCARDED_STATE, "sap 1 bo state");
    CHECK(rg_file_size(st) < 0 && rg_file_size(sr) == 4, "state mat, SRAM con");
    /* sập lần 2 -> bỏ cả SRAM */
    rg_save_write(st, "S", 1);
    CHECK(rg_guard_begin(dir, rom) == RG_GUARD_DISCARDED_ALL, "sap 2 bo het");
    CHECK(rg_file_size(st) < 0 && rg_file_size(sr) < 0, "het sach");
    /* lần 3 -> im */
    CHECK(rg_guard_begin(dir, rom) == RG_GUARD_OK && rg_guard_fail_count(dir, rom) == 3, "sap 3 im, dem=3");
    /* abort giữ bộ đếm, end xoá */
    rg_guard_abort(dir, rom);
    CHECK(rg_guard_fail_count(dir, rom) == 3, "abort giu bo dem");
    CHECK(rg_guard_begin(dir, rom) == RG_GUARD_OK, "sau abort khong tinh la sap");
    rg_guard_end(dir, rom);
    CHECK(rg_guard_fail_count(dir, rom) == 0, "end xoa bo dem");
}

static void unit_rom_names(const char *tmp)
{
    char u[2048];
    rg_rom_url(u, sizeof(u), "https://games.staticbucket.workers.dev/", "snes", "Super Mario World (USA) [!]");
    CHECK(strcmp(u, "https://games.staticbucket.workers.dev/roms/snes/Super%20Mario%20World%20%28USA%29%20%5B%21%5D.zip") == 0, "url snes: %s", u);
    rg_rom_url(u, sizeof(u), "https://x.dev", "ps1", "Crash Bandicoot's #1 & co");
    CHECK(strcmp(u, "https://x.dev/roms/ps1/Crash%20Bandicoot%27s%20%231%20%26%20co.chd") == 0, "url ps1: %s", u);
    rg_rom_url(u, sizeof(u), "https://x.dev", "nes", "Pok\xC3\xA9mon*.-_");
    CHECK(strcmp(u, "https://x.dev/roms/nes/Pok%C3%A9mon*.-_.zip") == 0, "url utf8: %s", u);
    CHECK(rg_rom_required_bytes("nes", 1000) == 2000 + 16LL * 1024 * 1024, "zip x2");
    CHECK(rg_rom_required_bytes("ps1", 1000) == 1000 + 16LL * 1024 * 1024, "chd x1");
    CHECK(rg_rom_is_unsafe("../x") && rg_rom_is_unsafe("a/b") && rg_rom_is_unsafe("") && !rg_rom_is_unsafe("Zelda's (U) [!]"), "isUnsafe");

    char dir[RG_PATH_MAX], p[RG_PATH_MAX], out[RG_PATH_MAX];
    rg_path_join(dir, sizeof(dir), tmp, "unit_roms/nes");
    rg_mkdirs(dir);
    const char *files[] = { "Mario Bros. 3.nes", "Mario Bros.nes.part", "Empty.nes", "Mario Bros.nes.len" };
    for (int i = 0; i < 4; i++) {
        rg_path_join(p, sizeof(p), dir, files[i]);
        rg_write_file(p, "NES", i == 2 ? 0 : 3);
    }
    CHECK(rg_rom_find_existing(dir, "Mario Bros", out, sizeof(out)) != 0, "'Mario Bros' khong khop 'Mario Bros. 3.nes', bo .part/.len");
    CHECK(rg_rom_find_existing(dir, "Mario Bros. 3", out, sizeof(out)) == 0, "khop dung ten");
    CHECK(!rg_rom_is_ready(dir, "Empty"), "file rong khong san sang");
    /* dấu kích thước */
    rg_path_join(p, sizeof(p), dir, "Mario Bros. 3.nes");
    rg_rom_record_verified_size(p, 3);
    CHECK(rg_rom_is_ready(dir, "Mario Bros. 3"), "dau khop -> san sang");
    rg_rom_record_verified_size(p, 99);
    CHECK(!rg_rom_is_ready(dir, "Mario Bros. 3"), "dau lech -> chua san sang");
    CHECK(rg_rom_resolve(dir, "Mario Bros. 3", out, sizeof(out)) == -2 && rg_file_size(p) < 0, "hong -> xoa de tai lai");
    CHECK(rg_rom_sweep_parts(tmp) >= 0, "sweep chay");
    char ext[16];
    rg_rom_extension_of("v1.2/rom", ext, sizeof(ext));
    CHECK(ext[0] == 0, "extensionOf bo duong dan");
    rg_rom_extension_of("dir/Game.SFC", ext, sizeof(ext));
    CHECK(strcmp(ext, ".SFC") == 0, "extensionOf giu hoa/thuong");
}

static void unit_zip(const char *tmp, const char *zipdir)
{
    char dir[RG_PATH_MAX], z[RG_PATH_MAX], out[RG_PATH_MAX], err[256];
    rg_path_join(dir, sizeof(dir), tmp, "unit_zip/snes");
    rg_mkdirs(dir);
    /* 1: ảnh bìa đứng trước + __MACOSX + ROM đuôi hoa .SFC -> lấy ROM, đuôi thường */
    rg_path_join(z, sizeof(z), zipdir, "cover_first.zip");
    int r = rg_rom_unzip_into(z, dir, "Game A", "snes", out, sizeof(out), err, sizeof(err));
    CHECK(r == 0 && strstr(out, "Game A.sfc") && rg_file_size(out) == 4096, "zip cover_first: r=%d %s %s", r, out, err);
    uint8_t *d; size_t n;
    if (r == 0 && rg_read_file(out, &d, &n) == 0) {
        int ok = 1;
        for (size_t i = 0; i < n; i++) if (d[i] != (uint8_t)(i * 7)) { ok = 0; break; }
        CHECK(ok, "noi dung deflate dung");
        free(d);
    }
    /* 2: không entry nào đúng đuôi -> lấy entry đầu, giữ đuôi gốc */
    rg_path_join(z, sizeof(z), zipdir, "no_match.zip");
    r = rg_rom_unzip_into(z, dir, "Game B", "snes", out, sizeof(out), err, sizeof(err));
    CHECK(r == 0 && strstr(out, "Game B.BIN"), "zip no_match fallback: %s %s", out, err);
    /* 3: stored (không nén) */
    rg_path_join(z, sizeof(z), zipdir, "stored.zip");
    r = rg_rom_unzip_into(z, dir, "Game C", "snes", out, sizeof(out), err, sizeof(err));
    CHECK(r == 0 && rg_file_size(out) == 1000, "zip stored: %s", err);
    /* 4: CRC sai -> lỗi, không để lại file */
    rg_path_join(z, sizeof(z), zipdir, "bad_crc.zip");
    r = rg_rom_unzip_into(z, dir, "Game D", "snes", out, sizeof(out), err, sizeof(err));
    char p[RG_PATH_MAX];
    rg_path_join(p, sizeof(p), dir, "Game D.sfc");
    CHECK(r != 0 && rg_file_size(p) < 0, "zip CRC sai bi tu choi (r=%d: %s)", r, err);
    /* 5: zip rỗng / chỉ thư mục */
    rg_path_join(z, sizeof(z), zipdir, "only_dir.zip");
    r = rg_rom_unzip_into(z, dir, "Game E", "snes", out, sizeof(out), err, sizeof(err));
    CHECK(r != 0, "zip rong bi tu choi: %s", err);
}

static int cmd_unit(const char *tmp, const char *zipdir)
{
    rg_mkdirs(tmp);
    printf("== unit\n");
    unit_video();
    unit_audio();
    unit_input();
    unit_options();
    unit_save(tmp);
    unit_rom_names(tmp);
    unit_zip(tmp, zipdir);
    printf("unit: %d dat, %d hong\n", g_pass, g_fail);
    return g_fail ? 1 : 0;
}

/* ═══════════════════════════════ CORE ══════════════════════════════════════ */

static uint64_t fnv(const uint8_t *p, size_t n)
{
    uint64_t h = 1469598103934665603ULL;
    for (size_t i = 0; i < n; i++) { h ^= p[i]; h *= 1099511628211ULL; }
    return h;
}

typedef struct {
    unsigned w, h;
    uint64_t hash;
    double   nonblack;     /* tỉ lệ điểm ảnh khác đen */
    int      colors;       /* số màu khác nhau (tối đa 4096 đếm) */
} FrameInfo;

static int frame_info(FrameInfo *fi)
{
    memset(fi, 0, sizeof(*fi));
    const RgFrame *f = rg_frame_queue_acquire(rg_session_frames());
    if (!f) return -1;
    fi->w = f->width; fi->h = f->height;
    size_t n = (size_t)f->width * f->height;
    fi->hash = fnv(f->rgba, n * 4);
    size_t nb = 0;
    static uint32_t seen[4096];
    int ns = 0;
    for (size_t i = 0; i < n; i++) {
        const uint8_t *p = f->rgba + i * 4;
        if (p[0] > 8 || p[1] > 8 || p[2] > 8) nb++;
        uint32_t c = (uint32_t)p[0] << 16 | (uint32_t)p[1] << 8 | p[2];
        int k;
        for (k = 0; k < ns; k++) if (seen[k] == c) break;
        if (k == ns && ns < 4096) seen[ns++] = c;
    }
    fi->nonblack = n ? (double)nb / (double)n : 0;
    fi->colors = ns;
    return 0;
}

static void write_ppm(const char *path)
{
    const RgFrame *f = rg_frame_queue_acquire(rg_session_frames());
    if (!f) return;
    FILE *o = fopen(path, "wb");
    if (!o) return;
    fprintf(o, "P6\n%u %u\n255\n", f->width, f->height);
    for (size_t i = 0; i < (size_t)f->width * f->height; i++) fwrite(f->rgba + i * 4, 1, 3, o);
    fclose(o);
}

/* Chạy n khung, rút tiếng đều như AudioUnit 48 kHz. */
static double run_frames(int n)
{
    static int16_t buf[4096 * 2];
    const RgSessionInfo *si = rg_session_info();
    double per = 48000.0 / (si->fps > 0 ? si->fps : 60.0), acc = 0;
    double t0 = now_ms();
    for (int i = 0; i < n; i++) {
        rg_session_run_frame();
        acc += per;
        size_t want = (size_t)acc;
        acc -= (double)want;
        if (want > 4096) want = 4096;
        rg_audio_pull(rg_session_audio(), buf, want);
    }
    return now_ms() - t0;
}

static int cmd_core(const char *core_path, const char *sys, const char *rom, const char *tmp,
                    int frames, const char *ppm)
{
    char err[512], save_dir[RG_PATH_MAX], sys_dir[RG_PATH_MAX], name[256];
    const char *base = rom;
    for (const char *p = rom; *p; p++) if (*p == '/' || *p == '\\') base = p + 1;
    snprintf(name, sizeof(name), "%s", base);
    char *dot = strrchr(name, '.');
    if (dot) *dot = 0;
    char states_root[RG_PATH_MAX];
    rg_path_join(states_root, sizeof(states_root), tmp, "states");
    rg_path_join(save_dir, sizeof(save_dir), states_root, sys);
    rg_path_join(sys_dir, sizeof(sys_dir), tmp, "system");
    rg_mkdirs(save_dir);
    /* bắt đầu sạch */
    char st[RG_PATH_MAX], sr[RG_PATH_MAX];
    rg_save_state_path(st, sizeof(st), save_dir, name);
    rg_save_sram_path(sr, sizeof(sr), save_dir, name);
    rg_save_discard(st);
    rg_save_discard(sr);
    rg_guard_end(save_dir, name);

    printf("== core %s | %s | %s | %d khung\n", core_path, sys, base, frames);
    RgCoreApi api;
    double t0 = now_ms();
    if (rg_core_load_dynamic(&api, core_path, err, sizeof(err)) != 0) {
        printf("  FAIL nap core: %s\n", err);
        return 2;
    }
    printf("  nap core: %.1f ms\n", now_ms() - t0);

    RgSessionConfig cfg;
    memset(&cfg, 0, sizeof(cfg));
    cfg.system_id = sys;
    cfg.rom_path = rom;
    cfg.rom_name = name;
    cfg.system_dir = sys_dir;
    cfg.save_dir = save_dir;
    cfg.audio_out_rate = 48000;
    cfg.auto_restore = 1;
    cfg.use_crash_guard = 1;
    cfg.log = log_cb;

    /* ── phiên 1 ── */
    t0 = now_ms();
    int rc = rg_session_open(&api, &cfg, err, sizeof(err));
    if (rc != RG_OK) { printf("  FAIL mo phien (%d): %s\n", rc, err); return 3; }
    const RgSessionInfo *si = rg_session_info();
    printf("  core: %s %s, need_fullpath=%d, mo phien %.1f ms\n", si->library_name,
           si->library_version, si->need_fullpath, now_ms() - t0);
    printf("  av: base %ux%u max %ux%u, %.4f fps, %.1f Hz, aspect %.3f, pixfmt %d\n",
           si->base_width, si->base_height, si->max_width, si->max_height, si->fps,
           si->sample_rate, si->aspect_ratio, si->pixel_format);

    double ms = run_frames(frames);
    FrameInfo fi;
    frame_info(&fi);
    RgAudioStats as;
    rg_audio_stats(rg_session_audio(), &as);
    double emu_sec = frames / si->fps;
    printf("  chay %d khung: %.0f ms = %.0f khung/s (%.1fx thoi gian thuc), khung video %" PRIu64 "\n",
           frames, ms, frames * 1000.0 / ms, emu_sec * 1000.0 / ms, rg_session_video_frames());
    printf("  khung cuoi: %ux%u, khac den %.1f%%, %d mau, hash %016" PRIx64 "\n",
           fi.w, fi.h, fi.nonblack * 100, fi.colors, fi.hash);
    printf("  tieng: core day %" PRIu64 " khung (%.0f/s), mau khac 0 %" PRIu64 ", ra 48k %" PRIu64
           ", bo %" PRIu64 ", thieu %" PRIu64 "\n", as.in_frames, as.in_frames / emu_sec,
           as.nonzero_in, as.out_frames, as.dropped, as.underruns);
    CHECK(rg_session_video_frames() > 0, "co khung video");
    CHECK(fi.w > 0 && fi.h > 0 && fi.w <= si->max_width && fi.h <= si->max_height, "co khung hop le");
    CHECK(fi.nonblack > 0.001 || fi.colors > 1, "khung khong den het");
    CHECK(as.in_frames > emu_sec * si->sample_rate * 0.8, "tieng du mau (%" PRIu64 ")", as.in_frames);
    CHECK(rg_session_restore_done(), "da qua buoc nap save (restoreAttempted)");
    char marker[RG_PATH_MAX + 300];
    snprintf(marker, sizeof(marker), "%s/%s.loading", save_dir, name);
    CHECK(rg_file_size(marker) < 0, "dau .loading da xoa sau khi nap xong");
    if (ppm) write_ppm(ppm);

    /* save state: chụp -> chạy K -> hash1; nạp lại -> chạy K -> hash2 phải bằng */
    const int K = 120;
    uint8_t *s1 = NULL; size_t n1 = 0;
    rc = rg_session_serialize(&s1, &n1);
    CHECK(rc == 0 && n1 > 0, "serialize (%d, %zu byte)", rc, n1);
    run_frames(K);
    FrameInfo a1; frame_info(&a1);
    double tl = now_ms();
    rc = rg_session_unserialize(s1, n1);
    double load_ms = now_ms() - tl;
    CHECK(rc == 0, "unserialize");
    uint8_t *s2 = NULL; size_t n2 = 0;
    rg_session_serialize(&s2, &n2);
    size_t same = 0;
    for (size_t i = 0; i < n1 && i < n2; i++) if (s1[i] == s2[i]) same++;
    run_frames(K);
    FrameInfo a2; frame_info(&a2);
    printf("  save state: %zu byte, nap %.2f ms; serialize lai ngay sau nap trung %.2f%% byte; "
           "%d khung sau: hash %016" PRIx64 " vs %016" PRIx64 " -> %s\n",
           n1, load_ms, n1 ? same * 100.0 / n1 : 0, K, a1.hash, a2.hash,
           a1.hash == a2.hash ? "KHOP" : "LECH");
    CHECK(a1.hash == a2.hash, "nap lai state chay tiep ra khung y het");
    free(s1); free(s2);

    /* lưu ra đĩa như lúc thoát */
    uint8_t *sram; size_t sram_n;
    rg_session_sram(&sram, &sram_n);
    size_t sram_nz = 0;
    for (size_t i = 0; i < sram_n; i++) if (sram[i] != 0 && sram[i] != 0xFF) sram_nz++;
    uint8_t *sram_copy = sram_n ? (uint8_t *)malloc(sram_n) : NULL;
    if (sram_n) memcpy(sram_copy, sram, sram_n);
    int pf = rg_session_persist();
    printf("  persist: co=%d, SRAM %zu byte (%zu byte co du lieu) -> .srm %" PRId64 " byte, .state %" PRId64 " byte\n",
           pf, sram_n, sram_nz, rg_file_size(sr), rg_file_size(st));
    CHECK(pf >= 0 && (pf & 2), "ghi .state");
    CHECK(rg_file_size(st) > 0, ".state tren dia");
    if (sram_n) CHECK((pf & 1) && rg_file_size(sr) == (int64_t)sram_n, ".srm tren dia dung co");
    /* chạy tiếp K khung từ đúng chỗ vừa lưu -> hash tham chiếu cho phiên 2 */
    uint8_t *snap = NULL; size_t snap_n = 0;
    rg_session_serialize(&snap, &snap_n);
    run_frames(K);
    FrameInfo ref; frame_info(&ref);
    free(snap);
    rg_session_close();

    /* ── phiên 2: KHÔNG dỡ core (iOS dlclose thường không gỡ ảnh) ── */
    rc = rg_session_open(&api, &cfg, err, sizeof(err));
    CHECK(rc == RG_OK, "mo lai phien tren cung anh core (deinit->init): %s", err);
    if (rc == RG_OK) {
        CHECK(rg_session_info()->guard_result == RG_GUARD_OK, "guard OK (phien 1 thoat sach)");
        /* khung đầu -> tự nạp SRAM + state */
        run_frames(1);
        CHECK(rg_session_restore_done(), "phien 2 tu nap save sau khung dau");
        uint8_t *sram2; size_t sram2_n;
        rg_session_sram(&sram2, &sram2_n);
        if (sram_n) CHECK(sram2_n == sram_n && memcmp(sram2, sram_copy, sram_n) == 0, "SRAM nap lai khop file");
        run_frames(K - 1);
        FrameInfo b; frame_info(&b);
        /* Phiên 2 chạy khung đầu từ máy mới bật rồi mới nạp state, nên tới đây là K-1
         * khung sau state; phiên 1 là K. So hash khung kế cho công bằng: */
        run_frames(1);
        frame_info(&b);
        printf("  phien 2 (core khong do): nap lai .state + .srm, %d khung sau: %016" PRIx64 " vs phien 1 %016" PRIx64 " -> %s\n",
               K, b.hash, ref.hash, b.hash == ref.hash ? "KHOP" : "LECH");
        CHECK(b.hash == ref.hash, "phien 2 tiep tuc dung cho phien 1 da luu");
        rg_session_close();
    }
    free(sram_copy);
    rg_core_unload(&api);
    printf("core %s: %d dat, %d hong\n", sys, g_pass, g_fail);
    return g_fail ? 1 : 0;
}

int main(int argc, char **argv)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    if (getenv("RG_VERBOSE")) g_verbose = 1;
    if (argc >= 4 && strcmp(argv[1], "unit") == 0) return cmd_unit(argv[2], argv[3]);
    if (argc >= 7 && strcmp(argv[1], "core") == 0)
        return cmd_core(argv[2], argv[3], argv[4], argv[5], atoi(argv[6]), argc >= 8 ? argv[7] : NULL);
    fprintf(stderr, "dung:\n  %s unit <tmp> <zipdir>\n  %s core <core> <system> <rom> <tmp> <frames> [ppm]\n",
            argv[0], argv[0]);
    return 64;
}
