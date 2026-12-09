#!/usr/bin/env bash
# =============================================================================
# build_cores.sh — build 5 core libretro cho iOS (arm64 máy thật, + simulator nếu bật)
#
#   NES      fceumm           (GPLv2)
#   SNES     snes9x           (giấy phép riêng Snes9x: CHỈ phi thương mại)
#   GBA      mgba             (MPL-2.0)
#   Genesis  genesis_plus_gx  (giấy phép riêng: CẤM thương mại, phần phụ LGPL/BSD)
#   PS1      pcsx_rearmed     (GPLv2) — BẮT BUỘC DYNAREC=0 (iOS cấm JIT ở app Store)
#
# Đúng bộ core bản Android đang dùng (CoreRegistry.java). Xem docs/ios/KE-HOACH-IOS.md
# mục giấy phép TRƯỚC khi đưa core nào lên App Store.
#
# !!! CHƯA CHẠY ĐƯỢC: viết trên Windows (07/12/2026, nhánh ios). Phải chạy trên macOS
# có Xcode (xcrun, xcodebuild, install_name_tool). Lần đầu chạy trên Mac chắc chắn phải
# chỉnh vài chỗ (đánh dấu "KIỂM TRÊN MAC").
#
# Vì sao ra .framework / .xcframework mà không ra .a tĩnh:
#   - Makefile libretro của cả 5 core, với platform=ios-arm64, đều ra
#     <core>_libretro_ios.dylib (không có đường STATIC_LINKING cho iOS).
#   - Link tĩnh 5 core vào một app thì 5 bộ retro_run / retro_init ... đụng tên nhau,
#     phải đổi tên ký hiệu từng core — rất dễ vỡ.
#   - iOS cho phép dlopen() framework NẰM SẴN trong gói app và được ký cùng app
#     (RetroArch bản App Store làm đúng như vậy). Cái bị cấm là TẢI code về lúc chạy.
#   Nên: mỗi core -> <core>.framework (install name @rpath/...), gộp thành xcframework,
#   Xcode "Embed & Sign". Frontend iOS (P3) dlopen theo hệ máy, y như LibretroDroid nạp .so.
#
# Cách dùng (trên Mac):
#   scripts/ios/build_cores.sh                 # cả 5 core, máy thật arm64
#   SIM=1 scripts/ios/build_cores.sh           # thêm lát simulator arm64 (thử nghiệm)
#   CORES="fceumm mgba" scripts/ios/build_cores.sh
#   FCEUMM_REF=<commit> ... scripts/ios/build_cores.sh   # ghim commit từng core
#
# Kết quả: build/ios-cores/out/<core>.xcframework + build/ios-cores/out/LICENSES/<core>.txt
# (thư mục build/ nằm ngoài git; KHÔNG commit dylib).
# =============================================================================
set -euo pipefail

if [[ "$(uname -s)" != "Darwin" ]]; then
    echo "build_cores.sh: can macOS + Xcode (dang chay tren $(uname -s)). Dung." >&2
    exit 1
fi
command -v xcrun >/dev/null || { echo "Thieu Xcode command line tools (xcrun)" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${WORK:-$ROOT/build/ios-cores}"
SRC="$WORK/src"
OUT="$WORK/out"
MIN_IOS="${MIN_IOS:-13.0}"
SIM="${SIM:-0}"
# Lat simulator theo kien truc Mac: Intel -> x86_64 (Mac anh 2017), Apple Silicon -> arm64.
SIM_ARCH="${SIM_ARCH:-$(uname -m)}"
# SIM_ONLY=1: chi build lat simulator (thu tren Mac), bo lat may that.
SIM_ONLY="${SIM_ONLY:-0}"
[[ "$SIM_ONLY" == "1" ]] && SIM=1
JOBS="${JOBS:-$(sysctl -n hw.ncpu)}"
CORES="${CORES:-fceumm snes9x mgba genesis_plus_gx pcsx_rearmed}"
# cmake (chi mgba can): PATH truoc, khong co thi ban tarball khong cai dat trong ~/rg-ios/tools
# (Mac khong sudo: tai cmake-*-macos-universal.tar.gz, giai nen la chay). Dat CMAKE=... de chi dinh.
CMAKE="${CMAKE:-$(command -v cmake || ls -d "$HOME"/rg-ios/tools/cmake-*/CMake.app/Contents/bin/cmake 2>/dev/null | tail -1 || true)}"

IOS_SDK="$(xcrun --sdk iphoneos --show-sdk-path)"
SIM_SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
CLANG="$(xcrun --sdk iphoneos -f clang)"
CLANGXX="$(xcrun --sdk iphoneos -f clang++)"

mkdir -p "$SRC" "$OUT/LICENSES"

# ── Bảng core: repo | nhánh/commit mặc định | makefile | thư mục con | tham số make | file giấy phép
core_repo() {
    case "$1" in
        fceumm)          echo "https://github.com/libretro/libretro-fceumm.git" ;;
        snes9x)          echo "https://github.com/libretro/snes9x.git" ;;
        mgba)            echo "https://github.com/libretro/mgba.git" ;;
        genesis_plus_gx) echo "https://github.com/libretro/Genesis-Plus-GX.git" ;;
        pcsx_rearmed)    echo "https://github.com/libretro/pcsx_rearmed.git" ;;
        *) echo "core la: $1" >&2; exit 1 ;;
    esac
}
core_ref() {   # ghim commit qua biến <CORE>_REF, mặc định master
    local v; v="$(echo "$1" | tr '[:lower:]' '[:upper:]')_REF"
    echo "${!v:-master}"
}
core_makefile() {
    case "$1" in
        snes9x) echo "Makefile" ;;
        *)      echo "Makefile.libretro" ;;
    esac
}
core_subdir() {
    case "$1" in
        snes9x) echo "libretro" ;;
        *)      echo "." ;;
    esac
}
# core_make_args <core> <device|sim>
core_make_args() {
    case "$1:$2" in
        # iOS cấm cấp phát bộ nhớ thực thi (JIT) cho app Store: dynarec ari64/lightrec
        # KHÔNG được bật. Makefile.libretro tự đặt DYNAREC=0 cho ios-arm64; ép lại cho chắc.
        # Máy thật giữ cờ gốc của ios-arm64: ARCH=arm64, BUILTIN_GPU=neon (psx_gpu_arm64_neon, intrinsics).
        pcsx_rearmed:device) echo "DYNAREC=0 HAVE_PHYSICAL_CDROM=0" ;;
        # Simulator x86_64 (Mac Intel): nhánh ios-arm64 ép ARCH := arm64 -> gte_arm64.o, LzmaDecOpt arm64 asm,
        # gpu neon arm64 — không biên dịch được cho x86. Biến dòng lệnh đè mọi phép gán trong Makefile:
        # ARCH=x86_64 bỏ hết .o arm, HAVE_NEON_ASM=0, GPU peops (C thuần) — CHỈ để thử trên Simulator.
        pcsx_rearmed:sim)
            if [[ "$SIM_ARCH" == "x86_64" ]]; then
                echo "DYNAREC=0 HAVE_PHYSICAL_CDROM=0 ARCH=x86_64 HAVE_NEON_ASM=0 HAVE_NEON=0 BUILTIN_GPU=peops"
            else
                echo "DYNAREC=0 HAVE_PHYSICAL_CDROM=0"
            fi ;;
        *) echo "" ;;
    esac
}
# core_platform <core> <device|sim>: giá trị platform= cho Makefile.
core_platform() {
    case "$1:$2" in
        # Genesis Plus GX: nhánh ios-arm64 thêm -march=armv8-a (clang x86_64 báo lỗi CPU lạ). platform=ios
        # dùng cùng khối iOS (dylib _ios, -DLSB_FIRST, zlib) mà không có -march; CC/CXX đã ép -target ở dưới.
        genesis_plus_gx:sim) if [[ "$SIM_ARCH" == "x86_64" ]]; then echo "ios"; else echo "ios-arm64"; fi ;;
        *) echo "ios-arm64" ;;
    esac
}
core_license_file() {
    case "$1" in
        fceumm)          echo "Copying" ;;
        snes9x)          echo "LICENSE" ;;
        mgba)            echo "LICENSE" ;;
        genesis_plus_gx) echo "LICENSE.txt" ;;
        pcsx_rearmed)    echo "COPYING" ;;
    esac
}

fetch_core() {
    local core="$1" dir="$SRC/$1" ref
    ref="$(core_ref "$core")"
    # Clone nông (--depth 1): Mac 8 GB / mạng chập chờn, lịch sử core không cần. FETCH=0: dùng nguồn
    # sẵn có, không lên mạng (build lại khi mạng rớt).
    if [[ ! -d "$dir/.git" ]]; then
        git clone --quiet --depth 1 --recursive --shallow-submodules "$(core_repo "$core")" "$dir"
    fi
    if [[ "${FETCH:-1}" == "1" ]]; then
        git -C "$dir" fetch --quiet --depth 1 origin "$ref"
        git -C "$dir" checkout --quiet FETCH_HEAD
        git -C "$dir" submodule update --init --recursive --depth 1 --quiet
    fi
    echo "  $core @ $(git -C "$dir" rev-parse --short HEAD) ($ref)"
}

# Gói một dylib thành <name>.framework (bản ký để Xcode làm lúc Embed & Sign).
make_framework() {
    local dylib="$1" name="$2" dest="$3" platform="$4"
    local fw="$dest/$name.framework"
    [[ -n "$dest" && -n "$name" && "$dest" == "$WORK"/* ]] || { echo "LOI: make_framework dich sai '$dest' '$name'" >&2; exit 1; }
    rm -rf "$fw"; mkdir -p "$fw"
    cp "$dylib" "$fw/$name"
    install_name_tool -id "@rpath/$name.framework/$name" "$fw/$name"
    cat > "$fw/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key><string>en</string>
	<key>CFBundleExecutable</key><string>$name</string>
	<key>CFBundleIdentifier</key><string>com.retrogames.core.${name//_/-}</string>
	<key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
	<key>CFBundleName</key><string>$name</string>
	<key>CFBundlePackageType</key><string>FMWK</string>
	<key>CFBundleShortVersionString</key><string>1.0</string>
	<key>CFBundleVersion</key><string>1</string>
	<key>CFBundleSupportedPlatforms</key><array><string>$platform</string></array>
	<key>MinimumOSVersion</key><string>$MIN_IOS</string>
</dict>
</plist>
PLIST
}

# build_slice <core> <device|sim>  -> in ra đường dylib
build_slice() {
    local core="$1" kind="$2"
    local dir="$SRC/$core/$(core_subdir "$core")"
    local mk; mk="$(core_makefile "$core")"
    local sdk target
    if [[ "$kind" == "device" ]]; then
        sdk="$IOS_SDK";  target="arm64-apple-ios$MIN_IOS"
    else
        sdk="$SIM_SDK";  target="$SIM_ARCH-apple-ios$MIN_IOS-simulator"
    fi

    # mgba: nhánh master của libretro/mgba hiện KHÔNG còn Makefile.libretro ở gốc
    # (đã soát 07/12/2026: 404), libretro-super vẫn ghi Makefile.libretro.
    # -> có Makefile.libretro thì dùng, không thì đi CMake (BUILD_LIBRETRO). KIỂM TRÊN MAC.
    if [[ "$core" == "mgba" && ! -f "$dir/$mk" ]]; then
        local b="$WORK/cmake-mgba-$kind"
        local sysroot="iphoneos" arch="arm64"
        [[ "$kind" == "sim" ]] && { sysroot="iphonesimulator"; arch="$SIM_ARCH"; }
        "$CMAKE" -S "$dir" -B "$b" \
            -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_SYSROOT="$sysroot" \
            -DCMAKE_OSX_ARCHITECTURES="$arch" -DCMAKE_OSX_DEPLOYMENT_TARGET="$MIN_IOS" \
            -DCMAKE_BUILD_TYPE=Release \
            -DBUILD_LIBRETRO=ON -DBUILD_QT=OFF -DBUILD_SDL=OFF -DBUILD_SHARED=OFF \
            -DBUILD_STATIC=OFF -DSKIP_LIBRARY=ON -DUSE_EPOXY=OFF -DUSE_FFMPEG=OFF \
            -DUSE_LUA=OFF -DUSE_SQLITE3=OFF -DUSE_ELF=OFF -DUSE_DISCORD_RPC=OFF \
            -DBUILD_GL=OFF -DBUILD_GLES2=OFF -DBUILD_GLES3=OFF >&2
        "$CMAKE" --build "$b" --config Release -j "$JOBS" >&2
        # CMake MODULE trên Apple ra đuôi .so, SHARED ra .dylib — nhận cả hai.
        find "$b" \( -name "mgba_libretro*.dylib" -o -name "mgba_libretro*.so" \) -print -quit
        return
    fi

    make -C "$dir" -f "$mk" clean >/dev/null 2>&1 || true
    # CC/CXX trên dòng lệnh đè lên "CC = cc -arch arm64 -isysroot $(IOSSDK)" trong
    # Makefile, để ép đúng -target (máy thật / simulator) + bản iOS tối thiểu.
    # MINVERSION= rỗng: vài Makefile tự thêm -miphoneos-version-min=8.0, trùng/xung với -target.
    # shellcheck disable=SC2046
    make -C "$dir" -f "$mk" -j "$JOBS" \
        platform="$(core_platform "$core" "$kind")" IOSSDK="$sdk" \
        CC="$CLANG -target $target -isysroot $sdk" \
        CXX="$CLANGXX -target $target -isysroot $sdk" \
        MINVERSION="" \
        $(core_make_args "$core" "$kind") >&2
    find "$dir" -maxdepth 1 -name "${core}_libretro_ios.dylib" -print -quit
}

for core in $CORES; do
    echo "== $core"
    fetch_core "$core"

    slices=()
    if [[ "$SIM_ONLY" != "1" ]]; then
    dylib="$(build_slice "$core" device)"
    [[ -n "$dylib" && -f "$dylib" ]] || { echo "  LOI: khong thay dylib may that cua $core" >&2; exit 1; }
    mkdir -p "$WORK/fw/$core/device"
    make_framework "$dylib" "$core" "$WORK/fw/$core/device" "iPhoneOS"
    slices+=(-framework "$WORK/fw/$core/device/$core.framework")
    echo "  may that: $(lipo -info "$dylib" 2>/dev/null || echo "$dylib")"
    fi

    if [[ "$SIM" == "1" ]]; then
        # Đổi sang build simulator: Makefile dùng chung thư mục object, đã clean ở build_slice.
        if sdylib="$(build_slice "$core" sim)" && [[ -n "$sdylib" && -f "$sdylib" ]]; then
            mkdir -p "$WORK/fw/$core/sim"
            make_framework "$sdylib" "$core" "$WORK/fw/$core/sim" "iPhoneSimulator"
            slices+=(-framework "$WORK/fw/$core/sim/$core.framework")
            echo "  simulator: OK"
        else
            echo "  simulator: LOI, bo qua lat simulator cua $core" >&2
        fi
        # build_slice sim ghi đè dylib máy thật trong thư mục nguồn — framework máy
        # thật đã chép ra $WORK/fw từ trước nên không sao.
    fi

    [[ ${#slices[@]} -gt 0 ]] || { echo "  LOI: $core khong co lat nao" >&2; continue; }
    [[ -n "$OUT" && -n "$core" ]] || { echo "LOI: OUT/core rong" >&2; exit 1; }
    rm -rf "$OUT/$core.xcframework"
    xcodebuild -create-xcframework "${slices[@]}" -output "$OUT/$core.xcframework" >/dev/null
    cp "$SRC/$core/$(core_license_file "$core")" "$OUT/LICENSES/$core.txt"
    echo "  -> $OUT/$core.xcframework"
done

echo
echo "Xong. Keo cac .xcframework trong $OUT vao target ClientJS-mobile (Embed & Sign)."
echo "NHO: doc giay phep trong $OUT/LICENSES truoc khi nop App Store (snes9x, genesis_plus_gx cam thuong mai)."
