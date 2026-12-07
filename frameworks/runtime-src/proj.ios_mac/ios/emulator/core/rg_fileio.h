/*
 * rg_fileio.h — vài thao tác file dùng chung cho save / ROM. POSIX trên iOS,
 * Win32/mingw cho harness test (đường dẫn Windows trong harness chỉ dùng ASCII).
 */
#ifndef RG_FILEIO_H
#define RG_FILEIO_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define RG_PATH_MAX 1024

/* Nối "dir/name" vào out; trả 0 nếu vừa, -1 nếu tràn. */
int     rg_path_join(char *out, size_t out_len, const char *dir, const char *name);
/* Tạo thư mục và mọi thư mục cha còn thiếu. 0 = có sẵn hoặc tạo được. */
int     rg_mkdirs(const char *path);
/* Kích thước file thường; -1 nếu không tồn tại / không phải file. */
int64_t rg_file_size(const char *path);
int     rg_is_dir(const char *path);
/* Đọc cả file (malloc, bên gọi free). 0 = đọc đủ. File rỗng -> *data NULL, *size 0, trả 1. */
int     rg_read_file(const char *path, uint8_t **data, size_t *size);
/* Ghi file thẳng (không nguyên tử) — chỉ dùng cho file phụ (dấu .len). */
int     rg_write_file(const char *path, const void *data, size_t size);
/* Ghi qua "<path>.part" + fsync + đổi tên đè (nguyên tử trên cùng ổ). Từ chối mảng rỗng. */
int     rg_write_atomic(const char *path, const void *data, size_t size);
/* Đổi tên đè đích (POSIX rename; Windows MoveFileEx REPLACE_EXISTING). */
int     rg_rename_replace(const char *from, const char *to);
int     rg_delete(const char *path);
/* Tạo file rỗng nếu chưa có. */
int     rg_touch(const char *path);

/* Duyệt tên trong thư mục (không đệ quy, bỏ "." ".."). cb trả khác 0 để dừng. */
typedef int (*rg_dir_cb)(const char *name, void *user);
int     rg_list_dir(const char *dir, rg_dir_cb cb, void *user);

#ifdef __cplusplus
}
#endif

#endif /* RG_FILEIO_H */
