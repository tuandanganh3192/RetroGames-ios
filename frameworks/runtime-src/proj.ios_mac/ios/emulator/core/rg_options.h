/*
 * rg_options.h — kho core option (biến của core).
 *
 * Bản Android (LibretroGameActivity) KHÔNG truyền biến nào cho LibretroDroid, nên mọi
 * core chạy bằng giá trị mặc định của chính nó. Frontend iOS làm y vậy: GET_VARIABLE trả
 * giá trị mặc định core tự khai (SET_VARIABLES / SET_CORE_OPTIONS v1 / v2), trừ vài
 * khoá bị ÉP vì lý do nền tảng (xem rg_systems.c: PS1 tắt dynarec vì iOS cấm JIT).
 */
#ifndef RG_OPTIONS_H
#define RG_OPTIONS_H

#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct RgOptionOverride {
    const char *key;
    const char *value;
} RgOptionOverride;

void        rg_options_clear(void);
/* Ghi đè, mảng kết thúc bằng {NULL, NULL}. Gọi TRƯỚC retro_init. Chép chuỗi. */
void        rg_options_set_overrides(const RgOptionOverride *list);

/* Các lệnh environment khai báo option. `data` đúng kiểu của lệnh tương ứng. */
bool        rg_options_env_set_variables(const void *data);        /* retro_variable[] */
bool        rg_options_env_set_core_options(const void *data);     /* v1 definition[] */
bool        rg_options_env_set_core_options_intl(const void *data);
bool        rg_options_env_set_core_options_v2(const void *data);
bool        rg_options_env_set_core_options_v2_intl(const void *data);

/* GET_VARIABLE: NULL nếu không biết khoá. */
const char *rg_options_get(const char *key);
/* Bật cờ "có đổi" (GET_VARIABLE_UPDATE) — trả rồi tự hạ. */
bool        rg_options_take_updated(void);
int         rg_options_count(void);

#ifdef __cplusplus
}
#endif

#endif /* RG_OPTIONS_H */
