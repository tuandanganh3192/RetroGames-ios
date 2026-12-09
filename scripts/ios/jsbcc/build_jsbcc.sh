#!/bin/bash
# Build jsbcc ban macOS (x86_64; Apple Silicon chay qua Rosetta) tu libjs_static.a ban mac trong repo.
# Chay TREN MAC:  bash scripts/ios/jsbcc/build_jsbcc.sh   ->  build/ios-tools/jsbcc
# pack_assets.sh tu goi script nay neu chua co jsbcc.
set -euo pipefail
cd "$(dirname "$0")/../../.."
ROOT=$PWD
SM="$ROOT/frameworks/cocos2d-x/external/spidermonkey"
OUT="$ROOT/build/ios-tools"
mkdir -p "$OUT"
# Mac SDK (khong phai iphoneos): tool chay tren may build.
xcrun --sdk macosx clang++ -arch x86_64 -std=c++11 -O2 -w \
  -mmacosx-version-min=10.13 \
  -I "$SM/include/mac" \
  "$ROOT/scripts/ios/jsbcc/jsbcc.cpp" \
  "$SM/prebuilt/mac/libjs_static.a" -lz \
  -o "$OUT/jsbcc.tmp"
mv "$OUT/jsbcc.tmp" "$OUT/jsbcc"
echo "jsbcc -> $OUT/jsbcc"
