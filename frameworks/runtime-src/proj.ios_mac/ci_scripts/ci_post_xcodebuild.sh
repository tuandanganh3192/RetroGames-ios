#!/bin/bash
# Xcode Cloud - chay sau xcodebuild (ca khi loi). Voi archive thanh cong: soat goi app truoc khi len
# TestFlight. Loi o day lam hong action -> TestFlight khong nhan ban hong (khoa thieu = man den).
# Khong in khoa: chi dem so lan chuoi khoa xuat hien trong binary.
set -euo pipefail
. "$(cd "$(dirname "$0")" && pwd)/rg_ci_common.sh"

if [ "${CI_XCODEBUILD_ACTION:-}" != "archive" ]; then rg_log "post_xcodebuild: action '${CI_XCODEBUILD_ACTION:-}' -> bo qua"; exit 0; fi
if [ "${CI_XCODEBUILD_EXIT_CODE:-1}" != "0" ]; then
    rg_log "xcodebuild loi (exit ${CI_XCODEBUILD_EXIT_CODE:-?}) - xem log 'Archive' (tim ' error:')"
    exit 0
fi
[ -n "${CI_ARCHIVE_PATH:-}" ] && [ -d "$CI_ARCHIVE_PATH" ] || rg_die "khong thay CI_ARCHIVE_PATH"

APP=""
for a in "$CI_ARCHIVE_PATH"/Products/Applications/*.app; do if [ -d "$a" ]; then APP="$a"; fi; done
[ -n "$APP" ] || rg_die "archive khong co Products/Applications/*.app (Generic Xcode Archive? kiem SKIP_INSTALL cac thu vien)"
BIN="$APP/$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP/Info.plist")"
PB() { /usr/libexec/PlistBuddy -c "Print :$1" "$APP/Info.plist" 2>/dev/null || echo "?"; }
rg_log "app: $(basename "$APP") $(PB CFBundleIdentifier) $(PB CFBundleShortVersionString) ($(PB CFBundleVersion)), $(du -sh "$APP" | cut -f1)"
rg_log "lat: $(lipo -archs "$BIN")"

fail=0
# Khoa trong binary (RgFileUtils + ScriptingCore): 0 lan = .jsc khong giai ma duoc -> man den.
if [ -n "${RG_JSC_XXTEA_KEY:-}" ]; then
    n=$(LC_ALL=C grep -a -c -F -e "$RG_JSC_XXTEA_KEY" "$BIN" || true)
    if [ "${n:-0}" -ge 1 ]; then rg_log "khoa XXTEA co trong binary ($n dong)"; else echo "[rg-ci] LOI: binary KHONG co khoa XXTEA" >&2; fail=1; fi
fi
# JS da dong goi .jsc (RG_PROTECT_JS=1), khong con .js tho.
# Ban dong goi (rgpack.PACKED_APPS, vd Retro Console 11/12/2026): main.jsc nam o a/<sha256(khoa + "\n" + "main.jsc")[:20]>.bin
# (tools/jsc-protect/rgpack.py hashed_name) va khong con goc src/ res/ script/ ten that.
MAINJSC="$APP/main.jsc"
if [ ! -f "$MAINJSC" ] && [ -d "$APP/a" ]; then
    if [ -n "${RG_JSC_XXTEA_KEY:-}" ]; then
        h=$(printf '%s\n%s' "$RG_JSC_XXTEA_KEY" "main.jsc" | shasum -a 256 | cut -c1-20)
        MAINJSC="$APP/a/$h.bin"
    fi
    for d in src res script; do [ ! -e "$APP/$d" ] || { echo "[rg-ci] LOI: goi dong goi (a/) ma con goc $d/ ten that" >&2; fail=1; }; done
    rg_log "goi dong goi rgpack: a/ $(ls "$APP/a" | wc -l | tr -d ' ') file"
fi
if [ -f "$MAINJSC" ] && head -c 4 "$MAINJSC" | grep -q 'RGJS'; then rg_log "main.jsc: co dau RGJS ($(basename "$MAINJSC"))"; else echo "[rg-ci] LOI: thieu main.jsc ma hoa" >&2; fail=1; fi
# Tim tren CA goi (goi dong goi khong con src/ script/: find tren thu muc khong co tra exit 1 -> pipefail +
# set -e giet script im lang, build 13 dinh 11/12/2026).
# Bo qua *.bundle cua SDK: UnityAdsResources.bundle co san omsdk-v1.js + omid-session-client-v1.js (build 14).
njs=$(find "$APP" -name '*.js' -not -path '*/Frameworks/*' -not -path '*.bundle/*' 2>/dev/null | wc -l | tr -d ' ' || true)
[ "$njs" = "0" ] || { echo "[rg-ci] LOI: con $njs file .js tho trong goi" >&2; fail=1; }
# Quang cao da bien dich vao (LevelPlay).
if LC_ALL=C grep -a -q 'LPMInterstitialAd' "$BIN"; then rg_log "LevelPlay: co"; else echo "[rg-ci] LOI: binary khong co LevelPlay (quang cao chua bat)" >&2; fail=1; fi
# App Store tu choi app moi con goi UIWebView (ITMS-90809, build 4) -> WebView cocos phai la WKWebView.
if nm -u "$BIN" 2>/dev/null | grep -q '_OBJC_CLASS_\$_UIWebView$'; then echo "[rg-ci] LOI: binary con goi UIWebView (ITMS-90809)" >&2; fail=1; else rg_log "UIWebView: khong con"; fi
# Core libretro nhung trong goi.
cores=""
for f in "$APP"/Frameworks/*.framework; do if [ -d "$f" ]; then cores="$cores $(basename "$f" .framework)"; fi; done
rg_log "Frameworks:${cores:- (khong co)}"
# Privacy manifest + icon 1024 (thieu thi App Store Connect tu choi).
[ -f "$APP/PrivacyInfo.xcprivacy" ] || { echo "[rg-ci] LOI: thieu PrivacyInfo.xcprivacy" >&2; fail=1; }
[ -f "$APP/Assets.car" ] || { echo "[rg-ci] LOI: thieu Assets.car (icon)" >&2; fail=1; }

[ "$fail" = "0" ] || rg_die "goi app khong dat - khong dua len TestFlight"
rg_log "goi app DAT"
