#!/usr/bin/env bash
# run_all_win.sh — chạy toàn bộ kiểm lõi C trên Windows (sau build_win.sh).
#
#   T=E:/workspace/scratch-mh/ios-p3-test bash run_all_win.sh
#
# Cần trong $T (KHÔNG commit):
#   cores/{fceumm,snes9x,mgba,genesis_plus_gx,pcsx_rearmed}_libretro.dll
#       <- https://buildbot.libretro.com/nightly/windows/x86_64/latest/<core>_libretro.dll.zip
#   roms/official_only.nes, roms/apu_test.nes   (blargg, repo christopherpow/nes-test-roms)
#   roms/CPUADC.sfc                              (PeterLemon/SNES CPUTest/CPU/ADC)
#   roms/sram.gba, roms/arm.gba                  (jsmolka/gba-tests, MIT)
#   roms/CPUADD.exe                              (PeterLemon/PSX CPUTest/CPU/ADD, PS-X EXE)
#   assets/ do make_test_assets.py tạo (zip mẫu, NES bật cờ pin, ROM Mega Drive tự viết)
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T="${T:?dat T=thu muc test}"
cd "$T"
H=./build/rg_harness.exe
mkdir -p shots
python "$HERE/make_test_assets.py" assets roms/official_only.nes >/dev/null
rc=0
"$H" unit tmp_unit assets/zips || rc=1
run() { "$H" core "cores/$1_libretro.dll" "$2" "$3" tmp_core "$4" "shots/$2_$(basename "$3").ppm" | grep -v "^    \[1\]" || rc=1; }
run fceumm          nes     assets/nes_battery.nes 6000
run fceumm          nes     roms/apu_test.nes      3000
run snes9x          snes    roms/CPUADC.sfc        1800
run mgba            gba     roms/sram.gba          1800
run mgba            gba     roms/arm.gba           1800
run genesis_plus_gx genesis assets/md_sram_test.bin 1800
run pcsx_rearmed    ps1     roms/CPUADD.exe        1200
echo "== ket qua chung: $([ $rc = 0 ] && echo DAT || echo CO LOI)"
exit $rc
