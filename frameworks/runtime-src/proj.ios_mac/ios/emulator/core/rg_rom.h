/*
 * rg_rom.h — bản C của RomStore.java + RomExtractor.java + phần thuần (không mạng) của
 * RomDownloader.java / RomDownloadManager.java. Phần mạng (NSURLSession) ở
 * ios/emulator/RGRomDownloadManager.mm, gọi xuống đây.
 *
 * Bố cục y Android: <gốc>/roms/<systemId>/<romName><đuôi>, dấu kích thước
 * <file>.len cho ROM tải trần (PS1 .chd), file tạm luôn mang đuôi .part.
 */
#ifndef RG_ROM_H
#define RG_ROM_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* RomDownloadManager.isUnsafe: rỗng, "..", "/", "\\", NUL. 1 = từ chối. */
int     rg_rom_is_unsafe(const char *value);

/* RomDownloader.urlFor: base bỏ "/" cuối + "/roms/" + enc(system) + "/" + enc(rom) + đuôi
 * server. enc = URLEncoder UTF-8 rồi "+" -> "%20". 0 = ok. */
int     rg_rom_url(char *out, size_t out_len, const char *base_url,
                   const char *system_id, const char *rom_name);
/* Mã hoá kiểu URLEncoder (giữ a-zA-Z0-9 . - * _, cách -> %20, còn lại %XX hoa). */
int     rg_rom_url_encode(char *out, size_t out_len, const char *in);

/* RomDownloader.requiredBytes: zip đòi gấp đôi (zip + ROM bung ra cùng tồn tại) + 16 MB. */
int64_t rg_rom_required_bytes(const char *system_id, int64_t remote_bytes);

/* RomExtractor.findExisting: file thường, >0 byte, không .part, tên == rom hoặc
 * "rom.<đuôi không có dấu chấm>". 0 = thấy (ghi out), -1 = không. */
int     rg_rom_find_existing(const char *dir, const char *rom_name, char *out, size_t out_len);

/* RomStore.isReady: có file + (không có dấu .len hoặc dấu khớp kích thước). */
int     rg_rom_is_ready(const char *dir, const char *rom_name);

/* RomStore.resolve: 0 = out là ROM chơi được. -1 = chưa tải. -2 = hỏng (đã XOÁ để tải lại). */
int     rg_rom_resolve(const char *dir, const char *rom_name, char *out, size_t out_len);

/* RomStore.recordVerifiedSize / discard. */
void    rg_rom_record_verified_size(const char *rom_path, int64_t bytes);
void    rg_rom_discard(const char *rom_path);

/* RomExtractor.unzipInto: lượt 1 lấy entry có đuôi hợp lệ của hệ (đặt tên rom + đuôi
 * chữ thường), không có thì lượt 2 lấy entry đầu (giữ đuôi gốc). Bỏ thư mục, __MACOSX.
 * Ghi .part rồi đổi tên. 0 = ok (out = file ROM). <0 lỗi, `err` ghi lý do. */
int     rg_rom_unzip_into(const char *zip_path, const char *target_dir, const char *rom_name,
                          const char *system_id, char *out, size_t out_len,
                          char *err, size_t err_len);

/* RomExtractor.finalizeRaw: đổi file .part đã tải thành "<target_dir>/<file_name>". */
int     rg_rom_finalize_raw(const char *part_path, const char *target_dir, const char *file_name,
                            char *out, size_t out_len);

/* RomDownloadManager.sweepOrphanPartsOnce: xoá mọi *.part trong <roms_root>/<hệ>/.
 * Trả số file đã xoá. */
int     rg_rom_sweep_parts(const char *roms_root);

/* RomExtractor.extensionOf: đuôi sau dấu chấm cuối của TÊN (bỏ đường dẫn), rỗng nếu
 * không có / chứa ".." / dài > 8. */
void    rg_rom_extension_of(const char *name, char *out, size_t out_len);

#ifdef __cplusplus
}
#endif

#endif /* RG_ROM_H */
