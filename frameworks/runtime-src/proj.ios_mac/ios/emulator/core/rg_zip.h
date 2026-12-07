/*
 * rg_zip.h — đọc zip tối giản (đủ cho ROM: stored + deflate, kiểm CRC32), dùng zlib
 * inflate. iOS: link libz (có sẵn trong SDK, "libz.tbd"). Không hỗ trợ zip64 /
 * mã hoá / đa đĩa — ROM trong kho đều < 4 GB (PS1 đi .chd trần, không qua zip).
 *
 * Duyệt theo central directory (thứ tự = thứ tự entry trong file, trùng thứ tự
 * ZipInputStream đọc bên Java cho mọi zip tạo bằng công cụ thường).
 */
#ifndef RG_ZIP_H
#define RG_ZIP_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct RgZip RgZip;

typedef struct RgZipEntry {
    char     name[512];
    uint16_t method;        /* 0 stored, 8 deflate */
    uint16_t flags;
    uint32_t crc32;
    uint32_t comp_size;
    uint32_t size;
    uint32_t local_offset;
    int      is_dir;
} RgZipEntry;

RgZip *rg_zip_open(const char *path);
void   rg_zip_close(RgZip *z);
int    rg_zip_count(const RgZip *z);
const RgZipEntry *rg_zip_entry(const RgZip *z, int i);

/* Giải nén entry i ra file `out_path` (ghi thẳng; bên gọi lo .part). Trả số byte
 * đã ghi (>=0) hoặc <0 khi lỗi (CRC sai, dữ liệu hỏng, ghi đĩa lỗi). */
int64_t rg_zip_extract_to_file(RgZip *z, int i, const char *out_path);

#ifdef __cplusplus
}
#endif

#endif /* RG_ZIP_H */
