/* rg_rom.c — xem rg_rom.h. Giữ đúng hành vi các lớp Java tương ứng (chú thích "vì sao"
 * ở bên Java, không chép lại hết ở đây). */
#include "rg_rom.h"

#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "rg_fileio.h"
#include "rg_systems.h"
#include "rg_zip.h"

#define FREE_SPACE_MARGIN_BYTES (16LL * 1024 * 1024)

static int ends_with(const char *s, const char *suf)
{
    size_t a = strlen(s), b = strlen(suf);
    return a >= b && strcmp(s + a - b, suf) == 0;
}

int rg_rom_is_unsafe(const char *v)
{
    if (!v || !*v) return 1;
    if (strstr(v, "..")) return 1;
    if (strchr(v, '/') || strchr(v, '\\')) return 1;
    /* NUL giữa chuỗi không tồn tại trong chuỗi C — bên ObjC kiểm trước khi chuyển. */
    return 0;
}

int rg_rom_url_encode(char *out, size_t out_len, const char *in)
{
    static const char hex[] = "0123456789ABCDEF";
    size_t o = 0;
    for (const unsigned char *p = (const unsigned char *)in; *p; p++) {
        unsigned char c = *p;
        int keep = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
                   || c == '.' || c == '-' || c == '*' || c == '_';
        if (keep) {
            if (o + 1 >= out_len) return -1;
            out[o++] = (char)c;
        } else {
            if (o + 3 >= out_len) return -1;
            /* URLEncoder: cách -> "+", rồi Java thay "+" -> "%20". Byte UTF-8 khác -> %XX. */
            out[o++] = '%';
            out[o++] = hex[c >> 4];
            out[o++] = hex[c & 15];
        }
    }
    if (o >= out_len) return -1;
    out[o] = 0;
    return 0;
}

int rg_rom_url(char *out, size_t out_len, const char *base_url,
               const char *system_id, const char *rom_name)
{
    char base[RG_PATH_MAX], sys[256], rom[RG_PATH_MAX * 3];
    size_t bl = strlen(base_url);
    if (bl >= sizeof(base)) return -1;
    memcpy(base, base_url, bl + 1);
    if (bl > 0 && base[bl - 1] == '/') base[bl - 1] = 0;
    if (rg_rom_url_encode(sys, sizeof(sys), system_id) != 0) return -1;
    if (rg_rom_url_encode(rom, sizeof(rom), rom_name) != 0) return -1;
    const RgSystem *s = rg_system_find(system_id);
    const char *ext = s ? s->remote_ext : ".zip";
    int n = snprintf(out, out_len, "%s/roms/%s/%s%s", base, sys, rom, ext);
    return (n < 0 || (size_t)n >= out_len) ? -1 : 0;
}

int64_t rg_rom_required_bytes(const char *system_id, int64_t remote_bytes)
{
    const RgSystem *s = rg_system_find(system_id);
    int zipped = s ? rg_system_is_zipped(s) : 1;
    int64_t payload = zipped ? remote_bytes * 2 : remote_bytes;
    return payload + FREE_SPACE_MARGIN_BYTES;
}

/* ── findExisting ───────────────────────────────────────────────────────────── */

typedef struct {
    const char *dir;
    const char *rom;
    size_t      rom_len;
    char       *out;
    size_t      out_len;
    int         found;
} FindCtx;

static int find_cb(const char *name, void *user)
{
    FindCtx *c = (FindCtx *)user;
    if (ends_with(name, ".part")) return 0;
    int match = strcmp(name, c->rom) == 0
        || (strncmp(name, c->rom, c->rom_len) == 0 && name[c->rom_len] == '.'
            && strchr(name + c->rom_len + 1, '.') == NULL);
    if (!match) return 0;
    char full[RG_PATH_MAX];
    if (rg_path_join(full, sizeof(full), c->dir, name) != 0) return 0;
    if (rg_file_size(full) <= 0) return 0;     /* thư mục / file rỗng */
    snprintf(c->out, c->out_len, "%s", full);
    c->found = 1;
    return 1;
}

int rg_rom_find_existing(const char *dir, const char *rom_name, char *out, size_t out_len)
{
    FindCtx c = { dir, rom_name, strlen(rom_name), out, out_len, 0 };
    if (rg_list_dir(dir, find_cb, &c) != 0) return -1;
    return c.found ? 0 : -1;
}

/* ── dấu kích thước ─────────────────────────────────────────────────────────── */

static int64_t read_marker(const char *rom_path)
{
    char m[RG_PATH_MAX];
    if (snprintf(m, sizeof(m), "%s.len", rom_path) >= (int)sizeof(m)) return 0;
    uint8_t *d = NULL;
    size_t n = 0;
    if (rg_read_file(m, &d, &n) != 0 || !d) return 0;
    char buf[32];
    size_t k = n < sizeof(buf) - 1 ? n : sizeof(buf) - 1;
    memcpy(buf, d, k);
    buf[k] = 0;
    free(d);
    char *end = NULL;
    long long v = strtoll(buf, &end, 10);
    while (end && *end && isspace((unsigned char)*end)) end++;
    if (!end || end == buf || *end) return 0;   /* dấu hỏng -> coi như không có */
    return v > 0 ? (int64_t)v : 0;
}

static int is_intact(const char *rom_path)
{
    int64_t promised = read_marker(rom_path);
    return promised <= 0 || promised == rg_file_size(rom_path);
}

void rg_rom_record_verified_size(const char *rom_path, int64_t bytes)
{
    if (!rom_path || bytes <= 0) return;
    char m[RG_PATH_MAX], v[32];
    if (snprintf(m, sizeof(m), "%s.len", rom_path) >= (int)sizeof(m)) return;
    int n = snprintf(v, sizeof(v), "%lld", (long long)bytes);
    rg_write_file(m, v, (size_t)n);
}

void rg_rom_discard(const char *rom_path)
{
    char m[RG_PATH_MAX];
    if (!rom_path) return;
    if (snprintf(m, sizeof(m), "%s.len", rom_path) < (int)sizeof(m)) rg_delete(m);
    rg_delete(rom_path);
}

int rg_rom_is_ready(const char *dir, const char *rom_name)
{
    char p[RG_PATH_MAX];
    if (!dir || !rom_name) return 0;
    if (rg_rom_find_existing(dir, rom_name, p, sizeof(p)) != 0) return 0;
    return is_intact(p);
}

int rg_rom_resolve(const char *dir, const char *rom_name, char *out, size_t out_len)
{
    if (!dir || !rom_name) return -1;
    if (rg_rom_find_existing(dir, rom_name, out, out_len) != 0) return -1;
    if (!is_intact(out)) {
        rg_rom_discard(out);
        return -2;
    }
    return 0;
}

/* ── giải nén ───────────────────────────────────────────────────────────────── */

void rg_rom_extension_of(const char *name, char *out, size_t out_len)
{
    out[0] = 0;
    const char *base = name;
    for (const char *p = name; *p; p++)
        if (*p == '/' || *p == '\\') base = p + 1;
    const char *dot = strrchr(base, '.');
    if (!dot || dot == base) return;
    size_t n = strlen(dot);
    if (strstr(dot, "..") || n > 8 || n >= out_len) return;
    memcpy(out, dot, n + 1);
}

static void lower(char *s) { for (; *s; s++) *s = (char)tolower((unsigned char)*s); }

static int promote(const char *partial, const char *target)
{
    /* Như RomExtractor.promote: xoá ROM cũ rồi đổi tên; không được thì dọn .part. */
    if (rg_file_size(target) >= 0 && rg_delete(target) != 0) { rg_delete(partial); return -1; }
    if (rg_rename_replace(partial, target) != 0) { rg_delete(partial); return -1; }
    return 0;
}

static int write_entry(RgZip *z, int idx, const char *target_dir, const char *file_name,
                       char *out, size_t out_len, char *err, size_t err_len)
{
    char target[RG_PATH_MAX], partial[RG_PATH_MAX];
    if (rg_path_join(target, sizeof(target), target_dir, file_name) != 0
        || snprintf(partial, sizeof(partial), "%s.part", target) >= (int)sizeof(partial)) {
        snprintf(err, err_len, "duong dan qua dai: %s", file_name);
        return -1;
    }
    int64_t written = rg_zip_extract_to_file(z, idx, partial);
    if (written < 0) {
        snprintf(err, err_len, "giai nen loi %lld: %s", (long long)written, file_name);
        rg_delete(partial);
        return -2;
    }
    if (written == 0) {
        rg_delete(partial);
        snprintf(err, err_len, "ROM entry is empty: %s", file_name);
        return -3;
    }
    if (promote(partial, target) != 0) {
        snprintf(err, err_len, "Cannot finalize ROM %s", file_name);
        return -4;
    }
    snprintf(out, out_len, "%s", target);
    return 0;
}

static int is_rom_entry(const RgZipEntry *e)
{
    return e && !e->is_dir && strncmp(e->name, "__MACOSX", 8) != 0;
}

int rg_rom_unzip_into(const char *zip_path, const char *target_dir, const char *rom_name,
                      const char *system_id, char *out, size_t out_len,
                      char *err, size_t err_len)
{
    err[0] = 0;
    RgZip *z = rg_zip_open(zip_path);
    if (!z) { snprintf(err, err_len, "khong doc duoc zip: %s", rom_name); return -10; }
    const RgSystem *s = rg_system_find(system_id);
    char ext[16], name[RG_PATH_MAX];
    int rc = 1;

    /* Lượt 1: entry đầu tiên có đuôi hợp lệ với hệ máy. */
    if (s) {
        for (int i = 0; i < rg_zip_count(z) && rc == 1; i++) {
            const RgZipEntry *e = rg_zip_entry(z, i);
            if (!is_rom_entry(e)) continue;
            rg_rom_extension_of(e->name, ext, sizeof(ext));
            lower(ext);
            for (int k = 0; k < RG_MAX_ROM_EXTS && s->rom_exts[k]; k++) {
                if (ext[0] && strcmp(ext, s->rom_exts[k]) == 0) {
                    snprintf(name, sizeof(name), "%s%s", rom_name, ext);
                    rc = write_entry(z, i, target_dir, name, out, out_len, err, err_len);
                    break;
                }
            }
        }
    }
    /* Lượt 2: entry thường đầu tiên, giữ đuôi gốc. */
    if (rc == 1) {
        for (int i = 0; i < rg_zip_count(z); i++) {
            const RgZipEntry *e = rg_zip_entry(z, i);
            if (!is_rom_entry(e)) continue;
            rg_rom_extension_of(e->name, ext, sizeof(ext));
            snprintf(name, sizeof(name), "%s%s", rom_name, ext);
            rc = write_entry(z, i, target_dir, name, out, out_len, err, err_len);
            break;
        }
    }
    rg_zip_close(z);
    if (rc == 1) { snprintf(err, err_len, "ROM archive is empty: %s", rom_name); return -11; }
    return rc;
}

int rg_rom_finalize_raw(const char *part_path, const char *target_dir, const char *file_name,
                        char *out, size_t out_len)
{
    if (rg_file_size(part_path) <= 0) { rg_delete(part_path); return -1; }
    char target[RG_PATH_MAX];
    if (rg_path_join(target, sizeof(target), target_dir, file_name) != 0) return -1;
    if (promote(part_path, target) != 0) return -2;
    snprintf(out, out_len, "%s", target);
    return 0;
}

/* ── dọn .part mồ côi ───────────────────────────────────────────────────────── */

typedef struct { const char *dir; int removed; } SweepCtx;

static int sweep_file_cb(const char *name, void *user)
{
    SweepCtx *c = (SweepCtx *)user;
    if (!ends_with(name, ".part")) return 0;
    char p[RG_PATH_MAX];
    if (rg_path_join(p, sizeof(p), c->dir, name) == 0 && rg_file_size(p) >= 0 && rg_delete(p) == 0)
        c->removed++;
    return 0;
}

typedef struct { const char *root; int removed; } SweepRootCtx;

static int sweep_sys_cb(const char *name, void *user)
{
    SweepRootCtx *r = (SweepRootCtx *)user;
    char d[RG_PATH_MAX];
    if (rg_path_join(d, sizeof(d), r->root, name) != 0 || !rg_is_dir(d)) return 0;
    SweepCtx c = { d, 0 };
    rg_list_dir(d, sweep_file_cb, &c);
    r->removed += c.removed;
    return 0;
}

int rg_rom_sweep_parts(const char *roms_root)
{
    SweepRootCtx r = { roms_root, 0 };
    rg_list_dir(roms_root, sweep_sys_cb, &r);
    return r.removed;
}
