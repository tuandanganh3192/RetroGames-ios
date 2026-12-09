/* rg_fileio.c — xem rg_fileio.h. */
#include "rg_fileio.h"

#include <dirent.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

#ifdef _WIN32
#  define WIN32_LEAN_AND_MEAN
#  include <windows.h>
#  include <direct.h>
#  include <io.h>
#  define rg_mkdir(p) _mkdir(p)
#else
#  include <fcntl.h>
#  include <unistd.h>
#  define rg_mkdir(p) mkdir((p), 0755)
#endif

int rg_path_join(char *out, size_t out_len, const char *dir, const char *name)
{
    size_t dl = strlen(dir);
    int need_sep = dl > 0 && dir[dl - 1] != '/' && dir[dl - 1] != '\\';
    int n = snprintf(out, out_len, need_sep ? "%s/%s" : "%s%s", dir, name);
    return (n < 0 || (size_t)n >= out_len) ? -1 : 0;
}

int rg_is_dir(const char *path)
{
    struct stat st;
    return stat(path, &st) == 0 && S_ISDIR(st.st_mode);
}

int rg_mkdirs(const char *path)
{
    if (rg_is_dir(path)) return 0;
    char buf[RG_PATH_MAX];
    size_t n = strlen(path);
    if (n == 0 || n >= sizeof(buf)) return -1;
    memcpy(buf, path, n + 1);
    for (size_t i = 1; i < n; i++) {
        if (buf[i] == '/' || buf[i] == '\\') {
            char c = buf[i];
            buf[i] = 0;
            /* "C:" trên Windows không phải thư mục để tạo. */
            if (!(i == 2 && buf[1] == ':') && !rg_is_dir(buf)) {
                if (rg_mkdir(buf) != 0 && errno != EEXIST) { buf[i] = c; return -1; }
            }
            buf[i] = c;
        }
    }
    if (rg_mkdir(buf) != 0 && errno != EEXIST) return -1;
    return rg_is_dir(path) ? 0 : -1;
}

int64_t rg_file_size(const char *path)
{
    struct stat st;
    if (stat(path, &st) != 0 || !S_ISREG(st.st_mode)) return -1;
    return (int64_t)st.st_size;
}

int rg_read_file(const char *path, uint8_t **data, size_t *size)
{
    *data = NULL;
    *size = 0;
    FILE *f = fopen(path, "rb");
    if (!f) return -1;
    if (fseek(f, 0, SEEK_END) != 0) { fclose(f); return -1; }
    long len = ftell(f);
    if (len < 0) { fclose(f); return -1; }
    rewind(f);
    if (len == 0) { fclose(f); return 1; }
    uint8_t *buf = (uint8_t *)malloc((size_t)len);
    if (!buf) { fclose(f); return -1; }
    /* fread có thể trả thiếu: lặp tới đủ, thiếu thật thì báo lỗi (như SaveStateStore.read). */
    size_t got = 0;
    while (got < (size_t)len) {
        size_t r = fread(buf + got, 1, (size_t)len - got, f);
        if (r == 0) break;
        got += r;
    }
    fclose(f);
    if (got != (size_t)len) { free(buf); return -1; }
    *data = buf;
    *size = got;
    return 0;
}

int rg_write_file(const char *path, const void *data, size_t size)
{
    FILE *f = fopen(path, "wb");
    if (!f) return -1;
    size_t w = size ? fwrite(data, 1, size, f) : 0;
    int ok = (w == size) && fflush(f) == 0;
    fclose(f);
    return ok ? 0 : -1;
}

int rg_rename_replace(const char *from, const char *to)
{
#ifdef _WIN32
    return MoveFileExA(from, to, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) ? 0 : -1;
#else
    return rename(from, to) == 0 ? 0 : -1;
#endif
}

int rg_write_atomic(const char *path, const void *data, size_t size)
{
    if (!data || size == 0) return -2;   /* thà không lưu còn hơn lưu đè bằng rác */
    char part[RG_PATH_MAX];
    if (snprintf(part, sizeof(part), "%s.part", path) >= (int)sizeof(part)) return -1;
    FILE *f = fopen(part, "wb");
    if (!f) return -1;
    size_t w = fwrite(data, 1, size, f);
    int ok = (w == size) && fflush(f) == 0;
    /* fsync: dữ liệu xuống đĩa thật TRƯỚC khi đổi tên — mất điện ngay sau rename
     * không để lại file đúng tên mà ruột rỗng. */
#ifdef _WIN32
    if (ok) ok = _commit(_fileno(f)) == 0;
#else
    if (ok) ok = fsync(fileno(f)) == 0;
#endif
    fclose(f);
    if (!ok) { remove(part); return -1; }
    if (rg_rename_replace(part, path) != 0) { remove(part); return -1; }
    return 0;
}

int rg_delete(const char *path)
{
    return remove(path) == 0 ? 0 : -1;
}

int rg_touch(const char *path)
{
    if (rg_file_size(path) >= 0) return 0;
    FILE *f = fopen(path, "ab");
    if (!f) return -1;
    fclose(f);
    return 0;
}

int rg_list_dir(const char *dir, rg_dir_cb cb, void *user)
{
    DIR *d = opendir(dir);
    if (!d) return -1;
    struct dirent *e;
    while ((e = readdir(d)) != NULL) {
        if (strcmp(e->d_name, ".") == 0 || strcmp(e->d_name, "..") == 0) continue;
        if (cb(e->d_name, user)) break;
    }
    closedir(d);
    return 0;
}
