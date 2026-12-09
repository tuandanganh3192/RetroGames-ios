/*
 * rg_systems.h — bảng hệ máy, bản C của CoreRegistry.java + bảng đuôi ROM của
 * RomExtractor.java + remoteExtensionFor của RomDownloader.java.
 *
 * id hệ máy trùng chuỗi JS (GameList.js / EmulatorSystems): nes, snes, gba, genesis, ps1
 * (+ gb, gbc, sms, gg chỉ cho Thư viện iOS, 08/12).
 */
#ifndef RG_SYSTEMS_H
#define RG_SYSTEMS_H

#include "rg_options.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Bố cục pad cảm ứng — đúng 5 lớp pad của module touchinput Android. */
enum {
    RG_PAD_GB      = 0,   /* GameBoyPad: NES dùng pad này (B, A, Select, Start) */
    RG_PAD_SNES    = 1,   /* SNESPad: Y X B A, L R, Select Start */
    RG_PAD_GBA     = 2,   /* GameBoyAdvancePad: B A, L R, Select Start */
    RG_PAD_GENESIS = 3,   /* GenesisPad: A B C (= RETRO Y B A), Start */
    RG_PAD_PSX     = 4    /* PSXPad: vuông tam giác X tròn (= Y X B A), L1 L2 R1 R2 */
};

#define RG_MAX_ROM_EXTS 5

typedef struct RgSystem {
    const char *id;                         /* "nes" */
    const char *core;                       /* tên core / framework: "fceumm" */
    const char *rom_exts[RG_MAX_ROM_EXTS];  /* đuôi hợp lệ trong zip, chữ thường, NULL kết thúc */
    const char *remote_ext;                 /* đuôi trên server: ".zip" hoặc ".chd" (PS1) */
    int         pad;                        /* RG_PAD_* */
    int         dynarec;                    /* 1 = core có dynarec (PS1) — iOS ép tắt */
    const RgOptionOverride *overrides;      /* NULL hoặc mảng kết thúc {NULL,NULL} */
} RgSystem;

const RgSystem *rg_system_find(const char *id);
int             rg_system_count(void);
const RgSystem *rg_system_at(int i);
int             rg_system_is_zipped(const RgSystem *s);

#ifdef __cplusplus
}
#endif

#endif /* RG_SYSTEMS_H */
