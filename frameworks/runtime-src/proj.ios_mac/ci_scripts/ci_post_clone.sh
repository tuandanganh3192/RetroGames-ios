#!/bin/bash
# Xcode Cloud - chay sau khi clone (truoc xcodebuild archive). Huong dan: docs/ios/XCODE-CLOUD.md.
#
# Bien moi truong cua workflow (App Store Connect > Xcode Cloud > workflow > Environment):
#   RG_JSC_XXTEA_KEY   BAT BUOC, danh dau Secret. Khoa XXTEA cung khoa Android (PROP_JSC_XXTEA_KEY).
#   RG_CORES           auto (mac dinh) | prebuilt | build | none  - core libretro arm64 (muc 3 duoi)
#   RG_IOS_BUNDLED_JS  0 (mac dinh tu 08/12) = di CDN portals/ios/<bundle id> nhu Android; 1 = chi JS trong goi
#   RG_DISPLAY_NAME    ten duoi icon (mac dinh "Portrait Portal" = app_name ban Android test)
#   RG_MARKETING_VERSION  CFBundleShortVersionString (mac dinh giu Info.plist)
#   RG_DEVICE_FAMILY   vd "1" = chi iPhone (mac dinh giu "1,2")
#   RG_CDN_QUIET_FROM  "YYYY-MM-DD" ngay duyet. Trong RG_CDN_QUIET_DAYS ngay (mac dinh 7) ke tu
#                      ngay do, app KHONG hoi manifest ma vao thang JS trong goi - bot mot round-trip
#                      luc mo app. Bo trong = cap nhat dong binh thuong ngay tu dau.
#   RG_CDN_QUIET_DAYS  so ngay cua cua so tren (mac dinh 7)
#
# Viec lam: (1) header khoa tu secret, (2) build jsbcc + kiem khoa voi CDN, (3) core arm64,
# (4) pod install + bat quang cao + ky tu dong (Podfile post_integrate -> setup_xcodeproj.rb RG_WITH_ADS=1
# + ci_scripts/ci_patch_project.rb), (5) Info.plist (so build, ten, chuoi xin quyen).
set -euo pipefail
. "$(cd "$(dirname "$0")" && pwd)/rg_ci_common.sh"
rg_check_layout
T0=$(date +%s)

rg_log "may build: macOS $(sw_vers -productVersion) $(uname -m), $(xcodebuild -version | head -1), $(sysctl -n hw.ncpu) CPU"
rg_log "workflow '${CI_WORKFLOW:-?}' build ${CI_BUILD_NUMBER:-?} action ${CI_XCODEBUILD_ACTION:-?} commit ${CI_COMMIT:-?}"
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8   # CocoaPods doi locale UTF-8

# ---- 1. Khoa XXTEA -----------------------------------------------------------------------------
rg_write_key_header

# ---- 2. jsbcc (bien dich .jsc) + kiem khoa -----------------------------------------------------
# jsbcc la x86_64 (libjs_static.a mac 2017 chi co i386/x86_64). Xcode Cloud hien chay Intel; neu doi sang
# Apple Silicon khong Rosetta thi rg_key_check.py bao loi ro rang o day.
bash "$RG_ROOT/scripts/ios/jsbcc/build_jsbcc.sh"
python3 "$RG_HERE/rg_key_check.py" --root "$RG_ROOT" --header "$RG_KEY_HEADER" --jsbcc "$RG_JSBCC" --bundle "$RG_BUNDLE_ID"

# ---- 3. Core libretro arm64 (pha "Embed libretro cores" doc build/ios-cores/fw/<core>/device/) --------
# prebuilt: ios-prebuilt/cores/<core>.framework (dung san tren Mac bang build_cores.sh, commit vao repo
# RetroGames-ios) -> khong ton gio Cloud. build: dung tren Cloud (~10-20 phut). none: bo, tab he may an.
CORES_MODE="${RG_CORES:-auto}"
PRE="$RG_ROOT/ios-prebuilt/cores"
if [ "$CORES_MODE" = "auto" ]; then
    if ls -d "$PRE"/*.framework >/dev/null 2>&1; then CORES_MODE=prebuilt; else CORES_MODE=none; fi
fi
case "$CORES_MODE" in
    prebuilt)
        n=0
        for core in $RG_ALL_CORES; do
            src="$PRE/$core.framework"
            [ -d "$src" ] || { rg_log "CANH BAO: thieu $core.framework trong ios-prebuilt/cores -> he may do se an"; continue; }
            dst="$RG_CORES_FW/$core/device"
            rg_safe_build_path "$dst"
            rm -rf "$dst"
            mkdir -p "$dst"
            cp -R "$src" "$dst/"
            archs="$(lipo -archs "$dst/$core.framework/$core" 2>/dev/null || true)"
            case " $archs " in *" arm64 "*) ;; *) rg_die "$core.framework khong co lat arm64 (archs: '$archs')" ;; esac
            n=$((n + 1))
        done
        [ "$n" -gt 0 ] || rg_die "RG_CORES=prebuilt nhung ios-prebuilt/cores khong co framework nao"
        rg_log "core: $n framework dung san (ios-prebuilt/cores)"
        ;;
    build)
        command -v cmake >/dev/null 2>&1 || brew install cmake   # mgba can cmake
        WORK="$RG_ROOT/build/ios-cores" JOBS="$(sysctl -n hw.ncpu)" SIM=0 SIM_ONLY=0 \
            bash "$RG_ROOT/scripts/ios/build_cores.sh"
        ;;
    none)
        rg_log "CANH BAO: khong co core libretro (RG_CORES=none / chua co ios-prebuilt/cores) -> tab NES/SNES/GBA/Genesis/PS1 an"
        ;;
    *) rg_die "RG_CORES la: '$CORES_MODE' (auto|prebuilt|build|none)" ;;
esac

# ---- 3b. SpiderMonkey arm64 (SAU buoc 2: jsbcc can lat x86_64 cua ban fat) ----------------------------
# libjs_static.a goc la fat (i386/x86_64/armv7/armv7s/arm64); linker Xcode 27 bo cac member arm64 vi
# "64-bit mach-o not 8-byte aligned" (build Cloud #2: thieu ~100 JS_*, #3: ld bao loi). Ban thay the =
# lat arm64 tach bang lipo + libtool lai tren Mac (Xcode 15), member deu canh 8 byte, nm du 4344 ham.
JS_LIB="$RG_ROOT/frameworks/cocos2d-x/external/spidermonkey/prebuilt/ios/libjs_static.a"
JS_FIX="$RG_ROOT/ios-prebuilt/spidermonkey/libjs_static_arm64.a"
[ -f "$JS_FIX" ] || rg_die "thieu $JS_FIX"
[ -f "$JS_LIB" ] || rg_die "thieu $JS_LIB"
cp -f "$JS_FIX" "$JS_LIB"
[ "$(lipo -archs "$JS_LIB")" = "arm64" ] || rg_die "libjs_static.a thay the khong phai arm64 thuan"
rg_log "SpiderMonkey: thay libjs_static.a bang lat arm64 canh 8 byte (ios-prebuilt/spidermonkey)"

# ---- 4. CocoaPods + quang cao + ky tu dong --------------------------------------------------------
command -v pod >/dev/null 2>&1 || brew install cocoapods
rg_log "CocoaPods $(pod --version)"
cd "$RG_PROJ_DIR"
if ! RG_CI_PATCH=1 RG_WITH_ADS=1 pod install; then
    rg_log "pod install loi, thu lai voi --repo-update"
    RG_CI_PATCH=1 RG_WITH_ADS=1 pod install --repo-update
fi
[ -f "$RG_PROJ_DIR/ClientJS.xcworkspace/contents.xcworkspacedata" ] || rg_die "pod install khong sinh ClientJS.xcworkspace"
PBX="$RG_PROJ_DIR/ClientJS.xcodeproj/project.pbxproj"
! grep -q 'RG_ADS_DISABLED' "$PBX" || rg_die "project con RG_ADS_DISABLED -> quang cao chua bat"
grep -q 'AdsIOS.mm in Sources' "$PBX" || rg_die "AdsIOS.mm chua vao target"
grep -q 'DEVELOPMENT_TEAM' "$PBX" || rg_die "chua dat DEVELOPMENT_TEAM"
grep -q 'rg_jsc_key.h' "$PBX" || rg_die "chua gan header khoa vao project"
grep -q 'Pods_ClientJS_mobile\|Pods-ClientJS-mobile' "$PBX" || rg_die "CocoaPods chua tich hop vao target"
rg_log "Podfile.lock (chep vao repo de ghim ban pod):"
sed 's/^/[rg-ci]   /' "$RG_PROJ_DIR/Podfile.lock"

# ---- 5. Info.plist ---------------------------------------------------------------------------------
PL="$RG_PROJ_DIR/ios/Info.plist"
PB=/usr/libexec/PlistBuddy
plist_set() {  # plist_set <khoa> <kieu> <gia tri>: Set neu co, Add neu chua
    "$PB" -c "Set :$1 $3" "$PL" 2>/dev/null || "$PB" -c "Add :$1 $2 $3" "$PL"
}
if [ -n "${CI_BUILD_NUMBER:-}" ]; then plist_set CFBundleVersion string "$CI_BUILD_NUMBER"; fi
if [ -n "${RG_MARKETING_VERSION:-}" ]; then plist_set CFBundleShortVersionString string "$RG_MARKETING_VERSION"; fi
plist_set CFBundleDisplayName string "${RG_DISPLAY_NAME:-Retro Console}"   # app "Retro Console" ban full (Update 1)
# RGLibrary.mm dung UIImagePickerController (iOS 13) -> App Store doi chuoi xin quyen anh (ITMS-90683).
# Info.plist trong repo da co (08/12); dong duoi chi la luoi an toan neu ai xoa mat.
"$PB" -c "Print :NSPhotoLibraryUsageDescription" "$PL" >/dev/null 2>&1 || \
    "$PB" -c "Add :NSPhotoLibraryUsageDescription string Choose a photo from your library to use as a game cover." "$PL"
plutil -lint "$PL" >/dev/null || rg_die "Info.plist hong sau khi sua"
rg_log "Info.plist: version $("$PB" -c 'Print :CFBundleShortVersionString' "$PL") ($("$PB" -c 'Print :CFBundleVersion' "$PL")), ten '$("$PB" -c 'Print :CFBundleDisplayName' "$PL")'"

rg_log "post_clone xong sau $(( $(date +%s) - T0 )) s"
