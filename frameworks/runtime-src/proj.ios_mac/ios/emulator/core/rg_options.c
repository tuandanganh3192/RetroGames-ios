/* rg_options.c — xem rg_options.h. Chỉ luồng giả lập đụng (environment chạy ở đó). */
#include "rg_options.h"

#include <stdlib.h>
#include <string.h>

#include "libretro.h"

#define RG_MAX_OPTIONS   512
#define RG_MAX_OVERRIDES 32

typedef struct {
    char *key;
    char *value;    /* giá trị đang dùng (= mặc định hoặc ghi đè) */
} RgOpt;

static RgOpt s_opts[RG_MAX_OPTIONS];
static int   s_count;
static RgOpt s_over[RG_MAX_OVERRIDES];
static int   s_over_count;
static bool  s_updated;

static char *dupstr(const char *s)
{
    if (!s) return NULL;
    size_t n = strlen(s) + 1;
    char *d = (char *)malloc(n);
    if (d) memcpy(d, s, n);
    return d;
}

static char *dupn(const char *s, size_t n)
{
    char *d = (char *)malloc(n + 1);
    if (!d) return NULL;
    memcpy(d, s, n);
    d[n] = 0;
    return d;
}

void rg_options_clear(void)
{
    for (int i = 0; i < s_count; i++) { free(s_opts[i].key); free(s_opts[i].value); }
    s_count = 0;
    for (int i = 0; i < s_over_count; i++) { free(s_over[i].key); free(s_over[i].value); }
    s_over_count = 0;
    s_updated = false;
}

void rg_options_set_overrides(const RgOptionOverride *list)
{
    for (int i = 0; i < s_over_count; i++) { free(s_over[i].key); free(s_over[i].value); }
    s_over_count = 0;
    for (; list && list->key && s_over_count < RG_MAX_OVERRIDES; list++) {
        s_over[s_over_count].key = dupstr(list->key);
        s_over[s_over_count].value = dupstr(list->value);
        s_over_count++;
    }
}

static const char *override_for(const char *key)
{
    for (int i = 0; i < s_over_count; i++)
        if (strcmp(s_over[i].key, key) == 0) return s_over[i].value;
    return NULL;
}

/* Thêm/đặt lại một option. Core gọi SET_* nhiều lần (vd đổi bộ option theo hệ máy con)
 * thì khoá cũ được thay giá trị mặc định mới. */
static void put(const char *key, const char *def)
{
    if (!key) return;
    const char *ov = override_for(key);
    const char *val = ov ? ov : (def ? def : "");
    for (int i = 0; i < s_count; i++) {
        if (strcmp(s_opts[i].key, key) == 0) {
            free(s_opts[i].value);
            s_opts[i].value = dupstr(val);
            return;
        }
    }
    if (s_count >= RG_MAX_OPTIONS) return;
    s_opts[s_count].key = dupstr(key);
    s_opts[s_count].value = dupstr(val);
    s_count++;
}

bool rg_options_env_set_variables(const void *data)
{
    const struct retro_variable *v = (const struct retro_variable *)data;
    if (!v) return false;
    for (; v->key; v++) {
        /* "Mô tả; a|b|c" -> mặc định = a. */
        const char *val = v->value ? strchr(v->value, ';') : NULL;
        if (!val) { put(v->key, ""); continue; }
        val++;
        while (*val == ' ') val++;
        const char *bar = strchr(val, '|');
        size_t n = bar ? (size_t)(bar - val) : strlen(val);
        char *def = dupn(val, n);
        put(v->key, def);
        free(def);
    }
    s_updated = true;
    return true;
}

bool rg_options_env_set_core_options(const void *data)
{
    const struct retro_core_option_definition *d = (const struct retro_core_option_definition *)data;
    if (!d) return false;
    for (; d->key; d++) {
        const char *def = d->default_value ? d->default_value : d->values[0].value;
        put(d->key, def);
    }
    s_updated = true;
    return true;
}

bool rg_options_env_set_core_options_intl(const void *data)
{
    const struct retro_core_options_intl *in = (const struct retro_core_options_intl *)data;
    return in ? rg_options_env_set_core_options(in->us) : false;
}

bool rg_options_env_set_core_options_v2(const void *data)
{
    const struct retro_core_options_v2 *o = (const struct retro_core_options_v2 *)data;
    if (!o || !o->definitions) return false;
    for (const struct retro_core_option_v2_definition *d = o->definitions; d->key; d++) {
        const char *def = d->default_value ? d->default_value : d->values[0].value;
        put(d->key, def);
    }
    s_updated = true;
    return true;
}

bool rg_options_env_set_core_options_v2_intl(const void *data)
{
    const struct retro_core_options_v2_intl *in = (const struct retro_core_options_v2_intl *)data;
    return in ? rg_options_env_set_core_options_v2(in->us) : false;
}

const char *rg_options_get(const char *key)
{
    if (!key) return NULL;
    for (int i = 0; i < s_count; i++)
        if (strcmp(s_opts[i].key, key) == 0) return s_opts[i].value;
    /* Core hỏi khoá nó chưa khai (hiếm): vẫn trả ghi đè nếu có. */
    return override_for(key);
}

bool rg_options_take_updated(void)
{
    bool u = s_updated;
    s_updated = false;
    return u;
}

int rg_options_count(void) { return s_count; }
