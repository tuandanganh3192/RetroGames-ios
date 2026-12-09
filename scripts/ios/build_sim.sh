#!/bin/bash
# Build ClientJS-mobile cho iOS Simulator (Mac Intel x86_64 / Apple Silicon arm64) — chạy TRÊN MAC.
#
#   scripts/ios/build_sim.sh            # Release, iPhone 15, JS trong goi (BUNDLED_JS=1)
#   CONF=Debug SIM="iPhone SE (3rd generation)" scripts/ios/build_sim.sh
#   BUNDLED_JS=0 scripts/ios/build_sim.sh   # di CDN nhu Android (portal CDN phai co nhanh iOS)
#   scripts/ios/build_sim.sh FOO=bar     # them build setting cho xcodebuild
#
# Mac dinh Release: Debug bat COCOS2D_DEBUG=1 -> CCASSERT thanh abort (vd "CCNode#scale. ScaleX != ScaleY"
# khi dung menu portal), con Android chay release khong assert.
#
# Khoá XXTEA (.jsc CDN + tài nguyên RGRS) KHÔNG nằm trong repo và KHÔNG đi qua dòng lệnh clang
# (log xcodebuild in nguyên lệnh biên dịch -> -D sẽ lộ khoá). Cách làm: header ngoài repo
#   ~/rg-ios/secrets/rg_jsc_key.h   (chmod 600):  #define JSC_XXTEA_KEY "<khoá>"
# và xcconfig ngoài repo $SECRETS (mặc định ~/rg-ios/secrets.xcconfig):
#   OTHER_CFLAGS = $(inherited) -imacros $(HOME)/rg-ios/secrets/rg_jsc_key.h
# -xcconfig áp cho MỌI target (libjscocos2d iOS cần khoá cho ScriptingCore.cpp, app cần cho
# RgFileUtils.cpp); log chỉ thấy đường dẫn header. Tạo 2 file: xem docs/ios/MAC.md mục 2.
#
# Kết quả: $DD/Build/Products/$CONF-iphonesimulator/ClientJS-mobile.app ; log: $LOG
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$PWD
CONF=${CONF:-Release}
BUNDLED_JS=${BUNDLED_JS:-1}
SIM=${SIM:-iPhone 15}
DD=${DD:-$HOME/rg-ios/DerivedData}
SECRETS=${SECRETS:-$HOME/rg-ios/secrets.xcconfig}
JOBS=${JOBS:-2}
LOG=${LOG:-$HOME/rg-ios/build-sim.log}

[ -f "$SECRETS" ] || { echo "Thieu $SECRETS (khoa XXTEA) - xem dau file nay"; exit 1; }
grep -q 'rg_jsc_key.h' "$SECRETS" || { echo "$SECRETS khong -imacros rg_jsc_key.h"; exit 1; }
[ -f "$HOME/rg-ios/secrets/rg_jsc_key.h" ] || { echo "Thieu ~/rg-ios/secrets/rg_jsc_key.h"; exit 1; }

T0=$(date +%s)
set +e
caffeinate -i xcodebuild \
  -project frameworks/runtime-src/proj.ios_mac/ClientJS.xcodeproj \
  -scheme ClientJS-mobile -configuration "$CONF" \
  -destination "platform=iOS Simulator,name=$SIM" \
  -derivedDataPath "$DD" -jobs "$JOBS" \
  -xcconfig "$SECRETS" \
  CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO ONLY_ACTIVE_ARCH=YES RG_IOS_BUNDLED_JS="$BUNDLED_JS" "$@" \
  build > "$LOG" 2>&1
RC=$?
set -e
echo "xcodebuild rc=$RC, $(( $(date +%s) - T0 )) s, log $LOG"
grep -E "error:|BUILD (SUCCEEDED|FAILED)" "$LOG" | sort | uniq | head -60
exit $RC
