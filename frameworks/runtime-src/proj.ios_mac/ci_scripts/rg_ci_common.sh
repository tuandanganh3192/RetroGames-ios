#!/bin/bash
# Ham dung chung cho ci_post_clone.sh / ci_pre_xcodebuild.sh / ci_post_xcodebuild.sh (Xcode Cloud).
# File nay duoc `source`, khong chay rieng. Bash 3.2 cua macOS: khong mang ket hop, khong ${x,,}.
#
# Luat an toan (sau su co rsync --delete 08/12, docs/ios/MAC.md muc 8): moi duong dan bien dong dua vao
# rm / ghi de phai nam duoi "$RG_ROOT/build/" (rg_safe_build_path). KHONG bao gio `set -x` (lo khoa).

RG_HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"          # .../proj.ios_mac/ci_scripts
RG_PROJ_DIR="$(cd "$RG_HERE/.." && pwd)"                          # .../proj.ios_mac
RG_ROOT="$(cd "$RG_PROJ_DIR/../../.." && pwd)"                    # goc repo (main.js, src/, res/)
RG_SECRETS_DIR="$RG_ROOT/build/ci-secrets"
RG_KEY_HEADER="$RG_SECRETS_DIR/rg_jsc_key.h"
RG_JSBCC="$RG_ROOT/build/ios-tools/jsbcc"
RG_CORES_FW="$RG_ROOT/build/ios-cores/fw"
RG_ALL_CORES="fceumm snes9x mgba genesis_plus_gx pcsx_rearmed"
# Bundle id ban thu (anh chot 08/12): dung chung com.app.test.portrait voi app test Android.
RG_BUNDLE_ID="${CI_BUNDLE_ID:-nes.snes.gba.fcemulator.classic.ios}"   # LITE: ban phat hanh (anh 09/12)

rg_log() { echo "[rg-ci] $*"; }
rg_die() { echo "[rg-ci] LOI: $*" >&2; exit 1; }

rg_check_layout() {
    [ -n "$RG_ROOT" ] && [ "$RG_ROOT" != "/" ] || rg_die "RG_ROOT rong / la '/'"
    [ -f "$RG_ROOT/main.js" ] && [ -f "$RG_ROOT/project.json" ] || rg_die "khong thay main.js/project.json o '$RG_ROOT'"
    [ -f "$RG_PROJ_DIR/Podfile" ] && [ -d "$RG_PROJ_DIR/ClientJS.xcodeproj" ] || rg_die "khong thay Podfile/ClientJS.xcodeproj o '$RG_PROJ_DIR'"
}

# rg_safe_build_path <duong dan>: dung neu khong nam duoi $RG_ROOT/build/.
rg_safe_build_path() {
    case "$1" in
        "$RG_ROOT"/build/?*) ;;
        *) rg_die "duong dan ngoai build/: '$1'" ;;
    esac
    case "$1" in *..*) rg_die "duong dan co '..': '$1'" ;; esac
}

# Sinh header khoa XXTEA tu bien bi mat RG_JSC_XXTEA_KEY (workflow > Environment > Secret).
# Gia tri KHONG duoc in ra; header nam trong build/ (gitignore), chmod 600.
rg_write_key_header() {
    local key="${RG_JSC_XXTEA_KEY:-}"
    [ -n "$key" ] || rg_die "thieu bien moi truong bi mat RG_JSC_XXTEA_KEY (App Store Connect > Xcode Cloud > workflow > Environment, danh dau Secret). Xem docs/ios/XCODE-CLOUD.md"
    case "$key" in
        *'"'*|*'\'*|*$'\n'*|*$'\r'*) rg_die "RG_JSC_XXTEA_KEY co ky tu khong hop le (ngoac kep / gach cheo / xuong dong) - dan lai gia tri" ;;
    esac
    rg_safe_build_path "$RG_KEY_HEADER"
    mkdir -p "$RG_SECRETS_DIR"
    chmod 700 "$RG_SECRETS_DIR"
    ( umask 077; printf '#ifndef JSC_XXTEA_KEY\n#define JSC_XXTEA_KEY "%s"\n#endif\n' "$key" > "$RG_KEY_HEADER.tmp" )
    mv "$RG_KEY_HEADER.tmp" "$RG_KEY_HEADER"
    rg_log "header khoa XXTEA: $RG_KEY_HEADER (gia tri khong in)"
}
