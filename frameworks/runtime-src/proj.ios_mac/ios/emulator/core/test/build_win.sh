#!/usr/bin/env bash
# build_win.sh — biên dịch + chạy rg_harness trên Windows (gcc của w64devkit / mingw).
# Chỉ để KIỂM lõi C khi chưa có Mac. Không thuộc build iOS.
#
#   T=E:/workspace/scratch-mh/ios-p3-test bash build_win.sh
#
# $T phải có: w64devkit/ (gcc), zlib-1.3.1/ (mã nguồn zlib), cores/*_libretro.dll,
# roms/ (ROM thử tự do). KHÔNG commit dll / ROM / zlib.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
CORE="$HERE/.."
T="${T:?dat T=thu muc test}"
CC="${CC:-$T/w64devkit/bin/gcc}"
Z="$T/zlib-1.3.1"
OUT="$T/build"
mkdir -p "$OUT"

ZSRC="$Z/adler32.c $Z/crc32.c $Z/inflate.c $Z/inffast.c $Z/inftrees.c $Z/zutil.c"
SRC="$CORE/rg_core.c $CORE/rg_video.c $CORE/rg_audio.c $CORE/rg_input.c $CORE/rg_options.c \
     $CORE/rg_fileio.c $CORE/rg_save.c $CORE/rg_systems.c $CORE/rg_zip.c $CORE/rg_rom.c \
     $CORE/rg_session.c $HERE/rg_harness.c"

# -std=c11 cho <stdatomic.h>; cảnh báo bật đủ để bắt lỗi mà clang iOS cũng sẽ bắt.
"$CC" -std=c11 -O2 -g -Wall -Wextra -Wno-unused-parameter -I"$Z" -I"$CORE" \
    $SRC $ZSRC -o "$OUT/rg_harness.exe" -lm
echo "built $OUT/rg_harness.exe"
