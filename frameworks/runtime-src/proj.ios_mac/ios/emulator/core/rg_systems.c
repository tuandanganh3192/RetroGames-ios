/* rg_systems.c — xem rg_systems.h. */
#include "rg_systems.h"

#include <string.h>

/*
 * PS1: iOS cấm cấp phát bộ nhớ thực thi (JIT) cho app App Store. build_cores.sh đã
 * build pcsx_rearmed với DYNAREC=0 nên khoá này thường không tồn tại — ép thêm ở đây
 * để một bản core build nhầm có dynarec vẫn chạy thông dịch thay vì chết vì
 * mmap(PROT_EXEC) bị từ chối. Ngoài khoá này mọi hệ chạy mặc định của core, đúng như
 * Android (LibretroGameActivity không truyền biến nào).
 */
static const RgOptionOverride k_ps1_overrides[] = {
    { "pcsx_rearmed_drc", "disabled" },
    { NULL, NULL }
};

static const RgSystem k_systems[] = {
    /* Thứ tự = CoreRegistry.buildCores(). Đuôi = RomExtractor.buildExtensionTable(). */
    { "nes",     "fceumm",          { ".nes", NULL },                       ".zip", RG_PAD_GB,      0, NULL },
    { "snes",    "snes9x",          { ".smc", ".sfc", ".fig", NULL },       ".zip", RG_PAD_SNES,    0, NULL },
    { "gba",     "mgba",            { ".gba", NULL },                       ".zip", RG_PAD_GBA,     0, NULL },
    /* Thư viện iOS (08/12): Game Boy / Color chạy bằng mgba (cùng binary GBA), Master System / Game Gear bằng
     * genesis_plus_gx. Pad: bố cục như NES (B, A, Select, Start; SMS/GG không có Select). Chưa có trên Android. */
    { "gb",      "mgba",            { ".gb", NULL },                        ".zip", RG_PAD_GB,      0, NULL },
    { "gbc",     "mgba",            { ".gbc", NULL },                       ".zip", RG_PAD_GB,      0, NULL },
    { "sms",     "genesis_plus_gx", { ".sms", NULL },                       ".zip", RG_PAD_GB,      0, NULL },
    { "gg",      "genesis_plus_gx", { ".gg", NULL },                        ".zip", RG_PAD_GB,      0, NULL },
    { "genesis", "genesis_plus_gx", { ".bin", ".md", ".gen", ".smd", NULL }, ".zip", RG_PAD_GENESIS, 0, NULL },
    /* Tải từ server: CHỈ .chd, tải trần (không zip): xem RomExtractor/RomDownloader bên Java. Thư viện iOS nhập
     * thêm .cue (+ .bin nó trỏ tới) và .pbp — pcsx_rearmed đọc cả ba (need_fullpath). */
    { "ps1",     "pcsx_rearmed",    { ".chd", ".cue", ".pbp", NULL },       ".chd", RG_PAD_PSX,     1, k_ps1_overrides },
};

#define K_COUNT ((int)(sizeof(k_systems) / sizeof(k_systems[0])))

const RgSystem *rg_system_find(const char *id)
{
    if (!id) return NULL;
    for (int i = 0; i < K_COUNT; i++)
        if (strcmp(k_systems[i].id, id) == 0) return &k_systems[i];
    return NULL;
}

int rg_system_count(void) { return K_COUNT; }

const RgSystem *rg_system_at(int i)
{
    return (i >= 0 && i < K_COUNT) ? &k_systems[i] : NULL;
}

int rg_system_is_zipped(const RgSystem *s)
{
    return s && strcmp(s->remote_ext, ".zip") == 0;
}
