#!/bin/bash
# Xcode Cloud - chay ngay truoc xcodebuild. Chi kiem nhanh nhung thu ci_post_clone.sh da dung con nguyen
# (header khoa, jsbcc, Pods) de khong ton ~30 phut build roi moi hong. Header mat thi sinh lai tu secret.
set -euo pipefail
. "$(cd "$(dirname "$0")" && pwd)/rg_ci_common.sh"
rg_check_layout

[ -s "$RG_KEY_HEADER" ] || { rg_log "header khoa mat sau post_clone -> sinh lai"; rg_write_key_header; }
[ -x "$RG_JSBCC" ] || bash "$RG_ROOT/scripts/ios/jsbcc/build_jsbcc.sh"
[ -d "$RG_PROJ_DIR/Pods/Pods.xcodeproj" ] || rg_die "thieu Pods/ (pod install o post_clone khong chay?)"
grep -q 'rg_jsc_key.h' "$RG_PROJ_DIR/ClientJS.xcodeproj/project.pbxproj" || rg_die "project chua duoc ci_patch_project.rb sua"

cores=""
for core in $RG_ALL_CORES; do
    if [ -d "$RG_CORES_FW/$core/device/$core.framework" ]; then cores="$cores $core"; fi
done
rg_log "san sang ${CI_XCODEBUILD_ACTION:-?}: scheme ${CI_XCODE_SCHEME:-?}, core:${cores:- (khong co)}"
