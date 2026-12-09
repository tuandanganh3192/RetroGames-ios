#!/bin/bash
# Thử Premium (IAP StoreKit 2) trên Simulator bằng Premium.storekit + SKTestSession, không cần App Store Connect.
# Chạy trên Mac:  bash scripts/ios/test_premium.sh [-only-testing:ClientJSPremiumTests/RGPremiumTests/test02_BuyWeekly]
# Cùng DerivedData / khoá / cấu hình Release với build_sim.sh (đọc đầu file đó). Test chạy TRONG app (TEST_HOST),
# mỗi bước in "RGPTEST: ..."; mốc "RGPTEST: SHOT <tên>" chờ 6 s để chụp: SHOTS=1 thì script tự chụp vào
# ~/rg-ios/premium-shots/<tên>.png. Kết quả: ~/rg-ios/test-premium.log (+ .xcresult).
set -euo pipefail
cd "$(dirname "$0")/../.."
SIM=${SIM:-iPhone 15}
DD=${DD:-$HOME/rg-ios/DerivedData}
SECRETS=${SECRETS:-$HOME/rg-ios/secrets.xcconfig}
LOG=${LOG:-$HOME/rg-ios/test-premium.log}
RES=${RES:-$HOME/rg-ios/test-premium.xcresult}
[ -f "$SECRETS" ] || { echo "Thieu $SECRETS - xem build_sim.sh"; exit 1; }
case "$RES" in /*.xcresult) rm -rf "$RES";; *) echo "RES sai: '$RES'"; exit 1;; esac
if [ "${SHOTS:-0}" = "1" ]; then
  mkdir -p ~/rg-ios/premium-shots
  ( done_shots=""
    while sleep 1; do
      [ -f "$LOG" ] || continue
      for n in $(grep -ao "RGPTEST: SHOT [A-Za-z0-9_]*" "$LOG" 2>/dev/null | awk '{print $3}'); do
        case " $done_shots " in *" $n "*) continue;; esac
        sleep 2; xcrun simctl io booted screenshot ~/rg-ios/premium-shots/$n.png >/dev/null 2>&1 || true
        done_shots="$done_shots $n"
      done
      pgrep -f "xcodebuild.*ClientJS-premium-tests" >/dev/null || break
    done ) &
fi
# Timeout: 1 ca > 5 phút thì XCTest tự huỷ (trước không có -> treo 23 phút). Test tự dừng vòng vẽ cocos (xem
# RGPremiumTests.swift setUp) vì Simulator vẽ phần mềm chiếm hết luồng chính.
T0=$(date +%s)
set +e
caffeinate -i xcodebuild   -project frameworks/runtime-src/proj.ios_mac/ClientJS.xcodeproj   -scheme ClientJS-premium-tests -configuration Release   -destination "platform=iOS Simulator,name=$SIM"   -derivedDataPath "$DD" -jobs "${JOBS:-2}" -resultBundlePath "$RES"   -xcconfig "$SECRETS"   -test-timeouts-enabled YES -default-test-execution-time-allowance 300 -maximum-test-execution-time-allowance 600   CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO ONLY_ACTIVE_ARCH=YES RG_IOS_BUNDLED_JS=1 "$@"   test > "$LOG" 2>&1
RC=$?
set -e
echo "xcodebuild test rc=$RC, $(( $(date +%s) - T0 )) s, log $LOG"
grep -aE "error:|Test Case .*(passed|failed)|Executed [0-9]+ test|\*\* TEST" "$LOG" | head -60
exit $RC
