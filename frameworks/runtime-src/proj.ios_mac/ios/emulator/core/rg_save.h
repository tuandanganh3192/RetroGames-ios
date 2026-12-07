/*
 * rg_save.h — bản C của SaveStateStore.java + SaveCrashGuard.java (Android).
 *
 * Bố cục file y hệt Android, trong thư mục save của hệ máy (states/<systemId>/):
 *   <rom>.state     save state tự động lúc thoát
 *   <rom>.srm       SRAM (pin của băng / thẻ nhớ PS1)
 *   <rom>.loading   dấu "đang trong vùng nguy hiểm" (dựng core -> nạp save xong)
 *   <rom>.fails     bộ đếm số lần chết, đếm bằng ĐỘ DÀI file
 * Ghi luôn qua .part + fsync + đổi tên.
 *
 * Chống kẹt "mở game là sập": lần sập 1 bỏ .state, lần 2 bỏ thêm .srm, từ lần 3 thôi
 * (lỗi nằm chỗ khác). Xem chú thích dài ở SaveCrashGuard.java — logic giữ nguyên.
 */
#ifndef RG_SAVE_H
#define RG_SAVE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

enum {
    RG_GUARD_OK              = 0,   /* không thấy lần sập nào */
    RG_GUARD_DISCARDED_STATE = 1,   /* đã bỏ state, SRAM còn */
    RG_GUARD_DISCARDED_ALL   = 2    /* đã bỏ cả state lẫn SRAM */
};

int  rg_save_state_path(char *out, size_t n, const char *dir, const char *rom);
int  rg_save_sram_path(char *out, size_t n, const char *dir, const char *rom);

/* SaveStateStore.write: từ chối rỗng, ghi nguyên tử. 0 = ok. */
int  rg_save_write(const char *path, const void *data, size_t size);
/* SaveStateStore.read: 1 = chưa có gì để nạp (không có file / rỗng), 0 = đọc được, <0 lỗi. */
int  rg_save_read(const char *path, uint8_t **data, size_t *size);
/* SaveStateStore.discard: xoá file + file .part của nó. */
void rg_save_discard(const char *path);

/* SaveCrashGuard */
int  rg_guard_begin(const char *dir, const char *rom);   /* trả RG_GUARD_* */
void rg_guard_end(const char *dir, const char *rom);     /* qua vùng nguy hiểm: xoá dấu + bộ đếm */
void rg_guard_abort(const char *dir, const char *rom);   /* thoát sạch sớm: xoá dấu, GIỮ bộ đếm */
int  rg_guard_fail_count(const char *dir, const char *rom);

#ifdef __cplusplus
}
#endif

#endif /* RG_SAVE_H */
