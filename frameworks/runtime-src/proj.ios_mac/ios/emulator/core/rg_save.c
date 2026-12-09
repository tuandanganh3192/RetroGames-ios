/* rg_save.c — xem rg_save.h. */
#include "rg_save.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "rg_fileio.h"

#define SRAM_DISCARD_THRESHOLD 2

static int with_suffix(char *out, size_t n, const char *dir, const char *rom, const char *suffix)
{
    char name[RG_PATH_MAX];
    if (snprintf(name, sizeof(name), "%s%s", rom, suffix) >= (int)sizeof(name)) return -1;
    return rg_path_join(out, n, dir, name);
}

int rg_save_state_path(char *out, size_t n, const char *dir, const char *rom)
{
    return with_suffix(out, n, dir, rom, ".state");
}

int rg_save_sram_path(char *out, size_t n, const char *dir, const char *rom)
{
    return with_suffix(out, n, dir, rom, ".srm");
}

int rg_save_write(const char *path, const void *data, size_t size)
{
    return rg_write_atomic(path, data, size);
}

int rg_save_read(const char *path, uint8_t **data, size_t *size)
{
    *data = NULL;
    *size = 0;
    if (rg_file_size(path) <= 0) return 1;
    int r = rg_read_file(path, data, size);
    if (r == 1) return 1;
    return r == 0 ? 0 : -1;
}

void rg_save_discard(const char *path)
{
    char part[RG_PATH_MAX];
    rg_delete(path);
    if (snprintf(part, sizeof(part), "%s.part", path) < (int)sizeof(part)) rg_delete(part);
}

int rg_guard_fail_count(const char *dir, const char *rom)
{
    char p[RG_PATH_MAX];
    if (with_suffix(p, sizeof(p), dir, rom, ".fails") != 0) return 0;
    int64_t s = rg_file_size(p);
    return s > 0 ? (int)s : 0;
}

static void write_fails(const char *dir, const char *rom, int fails)
{
    char p[RG_PATH_MAX];
    if (with_suffix(p, sizeof(p), dir, rom, ".fails") != 0) return;
    size_t n = fails > 1 ? (size_t)fails : 1;
    uint8_t *buf = (uint8_t *)calloc(1, n);
    if (!buf) return;
    rg_save_write(p, buf, n);
    free(buf);
}

int rg_guard_begin(const char *dir, const char *rom)
{
    char marker[RG_PATH_MAX], state[RG_PATH_MAX], sram[RG_PATH_MAX];
    if (with_suffix(marker, sizeof(marker), dir, rom, ".loading") != 0) return RG_GUARD_OK;
    int result = RG_GUARD_OK;
    if (rg_file_size(marker) >= 0) {
        int fails = rg_guard_fail_count(dir, rom) + 1;
        write_fails(dir, rom, fails);
        rg_save_state_path(state, sizeof(state), dir, rom);
        rg_save_sram_path(sram, sizeof(sram), dir, rom);
        if (fails < SRAM_DISCARD_THRESHOLD) {
            rg_save_discard(state);
            result = RG_GUARD_DISCARDED_STATE;
        } else if (fails == SRAM_DISCARD_THRESHOLD) {
            rg_save_discard(state);
            rg_save_discard(sram);
            result = RG_GUARD_DISCARDED_ALL;
        }
        /* fails > ngưỡng: không còn gì để bỏ — im lặng (như Java). */
    }
    rg_touch(marker);
    return result;
}

void rg_guard_end(const char *dir, const char *rom)
{
    char p[RG_PATH_MAX];
    if (with_suffix(p, sizeof(p), dir, rom, ".loading") == 0) rg_delete(p);
    if (with_suffix(p, sizeof(p), dir, rom, ".fails") == 0) rg_delete(p);
}

void rg_guard_abort(const char *dir, const char *rom)
{
    char p[RG_PATH_MAX];
    if (with_suffix(p, sizeof(p), dir, rom, ".loading") == 0) rg_delete(p);
}
