# Build iOS trên Mac (Simulator) — lệnh chuẩn + tiến độ

Bắt đầu 07/12/2026. Mac của anh: MacBook Pro 2017 Intel x86_64, 2 nhân, RAM 8 GB, macOS 13.7.8,
**Xcode 15.1**, Simulator iOS 17.2. Vào bằng `ssh mac` (Tailscale, user `admin`, không sudo).

## 1. Bố cục trên Mac

| Đường dẫn | Là gì |
|---|---|
| `~/rg-ios/RetroGames-ios` | git bản chụp nhánh `ios` (chỉ `main.js project.json config.json src res cdn-seed cdn-parts.json frameworks/cocos2d-x frameworks/runtime-src/{Classes,proj.ios_mac} scripts/ios docs/ios tools/jsc-protect`; thiếu `tools/jsc-protect` thì pha "Copy game assets" lỗi `No module named 'build_jsc'`). **Không sửa tay ở đây**. Dựng mới: mục 8 "Dựng lại" |
| `~/rg-ios/RetroGames-ios/build/` | `ios-cores/` (nguồn + framework 5 core), `ios-tools/jsbcc`, cache pack — ngoài git (`.git/info/exclude`) |
| `~/rg-ios/SYNCED` | hash commit Windows (ios-wt) đã áp sang Mac |
| `~/rg-ios/secrets.xcconfig`, `~/rg-ios/secrets/rg_jsc_key.h` | khoá XXTEA, chmod 600, ngoài repo (mục 2) |
| `~/rg-ios/DerivedData` | DerivedData của xcodebuild |
| `~/rg-ios/build-sim.log` | log build gần nhất |
| `~/rg-ios/tools/cmake-3.31.6-macos-universal` | cmake tarball (mgba), `build_cores.sh` tự tìm |
| `~/rg-ios/t/` | bộ thử Thư viện trên Simulator (`run.sh`, `js/*.js`, ROM tự do; ảnh + log ở `t/out/`) — bản gốc `scratch-mh/ios-mac-run/libui-sim/` |
| `~/.gem/ruby/2.6.0` | gem `xcodeproj` 1.25.1 + CocoaPods 1.15.2 (`bash scripts/ios/install_gems.sh`, `--user-install`) |

## 2. Khoá XXTEA (không commit, không in)

Cùng khoá với Android (`PROP_JSC_XXTEA_KEY` trong `proj.android/gradle.properties`, publish-cdn.py đọc cùng chỗ).
Không truyền bằng `-DJSC_XXTEA_KEY=...` vì log xcodebuild in nguyên lệnh clang. Thay vào đó:

```sh
# chạy từ Windows (Git Bash), khoá đi qua stdin, không hiện ra màn hình:
sed -n 's/^PROP_JSC_XXTEA_KEY=//p' <repo>/frameworks/runtime-src/proj.android/gradle.properties | tr -d '\r\n' | \
 ssh mac 'umask 077; mkdir -p ~/rg-ios/secrets; K=$(cat); \
  printf "#ifndef JSC_XXTEA_KEY\n#define JSC_XXTEA_KEY \"%s\"\n#endif\n" "$K" > ~/rg-ios/secrets/rg_jsc_key.h; \
  printf "OTHER_CFLAGS = \$(inherited) -imacros \$(HOME)/rg-ios/secrets/rg_jsc_key.h\n" > ~/rg-ios/secrets.xcconfig'
```

**Phải là `-imacros`, không phải `-include`**: clang chỉ dùng PCH (`cocos2d-prefix.pch`, `ios/Prefix.pch`) khi nó là
`-include` ĐẦU TIÊN; thêm `-include` khoá vào OTHER_CFLAGS đứng trước PCH → mọi file báo
`fatal error: '.../SharedPrecompiledHeaders/.../cocos2d-prefix.pch' file not found` (đã dính 07/12).

`xcodebuild -xcconfig ~/rg-ios/secrets.xcconfig` áp cho mọi target (libjscocos2d iOS cần cho `ScriptingCore.cpp`,
app cần cho `RgFileUtils.cpp`); `$(inherited)` giữ cờ của target (đã kiểm `-showBuildSettings`).

## 3. Đồng bộ Windows → Mac

Windows là bản gốc (`E:/workspace/scratch-mh/ios-wt`, nhánh `ios`). Sửa + commit ở đó rồi:

```sh
BASE=$(ssh mac 'cat ~/rg-ios/SYNCED' </dev/null); H=$(git -C ios-wt rev-parse --short HEAD)   # </dev/null: thiếu thì ssh nuốt stdin -> "No valid patches"
git -C ios-wt diff --binary $BASE HEAD -- main.js project.json src res cdn-seed cdn-parts.json \
  frameworks/cocos2d-x frameworks/runtime-src/Classes frameworks/runtime-src/proj.ios_mac scripts/ios docs/ios tools/jsc-protect config.json | \
  ssh mac "cd ~/rg-ios/RetroGames-ios && git checkout -q . && git apply --whitespace=nowarn && git add -A && \
           git commit -qm 'sync $H' && echo $H > ~/rg-ios/SYNCED"
```

Sửa `ClientJS.xcodeproj`: chạy `ruby scripts/ios/setup_xcodeproj.rb` trên Mac (chạy lại bao nhiêu lần cũng được),
`git diff` kéo về Windows, `git apply`, commit, rồi đồng bộ như trên (bước `git checkout .` bỏ bản sửa tạm trên Mac).


## 4. Build Simulator

```sh
ssh mac 'cd ~/rg-ios/RetroGames-ios && nohup bash scripts/ios/build_sim.sh > ~/rg-ios/build-sim.out 2>&1 &'
# đọc: ssh mac 'cat ~/rg-ios/build-sim.out; grep -E " error:|BUILD" ~/rg-ios/build-sim.log'
```

`build_sim.sh` (mặc định **Release**, `RG_IOS_BUNDLED_JS=1`) = `caffeinate -i xcodebuild -project
frameworks/runtime-src/proj.ios_mac/ClientJS.xcodeproj -scheme ClientJS-mobile -configuration Release
-destination 'platform=iOS Simulator,name=iPhone 15' -derivedDataPath ~/rg-ios/DerivedData -jobs 2
-xcconfig ~/rg-ios/secrets.xcconfig CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO ONLY_ACTIVE_ARCH=YES
RG_IOS_BUNDLED_JS=1 build`. Scheme tự sinh (repo không có xcshareddata). Biến: `CONF=Debug`, `SIM="iPhone SE (3rd generation)"`,
`BUNDLED_JS=0`, thêm build setting ở cuối dòng lệnh.

- App ra: `~/rg-ios/DerivedData/Build/Products/Release-iphonesimulator/ClientJS-mobile.app` (~427 MB: `res/` thô 354 MB).
- Thời gian (Mac 2017, 2 nhân): build sạch **Debug ~9 phút, Release ~17 phút**; sửa 1 file ~40–100 s.
- **Vì sao Release**: Debug bật `COCOS2D_DEBUG=1` → `CCASSERT` thành abort (đã sập ở menu portal:
  `CCNode#scale. ScaleX != ScaleY`); Android chạy bản release không assert. Debug còn chậm (menu 88 s vs 33 s).
- **`RG_IOS_BUNDLED_JS`** (build setting, Debug=1 / Release=0 trong project, `build_sim.sh` ép 1): `BootCdn` bỏ qua CDN,
  chạy `src/ res/` trong gói. Lý do: portal trên CDN (`cdn/portals/com.app.test.portrait/`) là JS bản Android, chưa có
  các nhánh `OS_IOS` của nhánh ios → `RemoteConfig.js:190` gọi lớp Java qua cầu ObjC, lỗi giữa init. Khi portal CDN có
  nhánh iOS thì build `BUNDLED_JS=0` để đi CDN như Android.
- Quảng cáo TẮT: `AdsIOS.mm` + `RGEmulatorAds.mm` nằm ngoài target (chưa CocoaPods/LevelPlay), `RG_ADS_DISABLED=1`.
  JS tự về "không có quảng cáo" (log `MyGameAds._ios(...) loi: ... call result code: -5` là đúng ý). Bật lại:
  `pod install` rồi `RG_WITH_ADS=1 ruby scripts/ios/setup_xcodeproj.rb`.
- Core libretro: `CORES=fceumm SIM_ONLY=1 JOBS=2 bash scripts/ios/build_cores.sh` (lát simulator theo `uname -m`,
  Mac Intel = x86_64; fceumm ~1 phút). Pha Run Script "Embed libretro cores" tự chép `build/ios-cores/fw/<core>/sim/*.framework`
  vào `Frameworks/` của app (chưa build core thì bỏ qua → tab hệ máy ẩn).

## 5. Chạy trên Simulator

```sh
xcrun simctl boot "iPhone 15"     # lần đầu máy ảo boot rất lâu (~10 phút, máy 8 GB đang swap)
A=~/rg-ios/DerivedData/Build/Products/Release-iphonesimulator/ClientJS-mobile.app
xcrun simctl install booted $A    # 45 s – 11 phút (lần đầu, lúc máy ảo còn đang "data migration")
xcrun simctl launch --console-pty booted com.app.test.portrait > ~/rg-ios/app-run.log 2>&1 &
xcrun simctl io booted screenshot ~/rg-ios/shot.png
```

- **Cài lại nhanh khi chỉ sửa code** (dev, Simulator không kiểm chữ ký): chép đè vào gói đã cài, ~16 s. Đích tính động
  nên **KHÔNG `--delete`**, và phải kiểm khác rỗng + nằm dưới thư mục CoreSimulator (luật ở mục 8):
  **Từ 08/12 KHÔNG dùng cách này nữa** (anh chốt: cài app lên Simulator CHỈ bằng `xcrun simctl install booted <App.app>`).
  Đoạn dưới để lại cho biết vì sao nó nguy hiểm, đừng chạy:
  ```sh
  set -euo pipefail
  C=$(xcrun simctl get_app_container booted com.app.test.portrait app)
  [ -n "$C" ] || { echo "DUNG: khong lay duoc container"; exit 1; }
  case "$C" in /Users/admin/Library/Developer/CoreSimulator/Devices/*/ClientJS-mobile.app) ;; *) echo "DUNG: '$C'"; exit 1;; esac
  rsync -a --checksum "$A/" "$C/"
  ```
  rồi launch lại (`--terminate-running-process`). Cần gói sạch (xoá tệp cũ thừa) thì dùng `xcrun simctl install booted "$A"`.
- **Chạy một đoạn JS sau boot** (thay cho chạm màn hình qua SSH; chỉ Simulator + `RG_IOS_BUNDLED_JS`):
  `SIMCTL_CHILD_RG_DEBUG_EVAL_JS='NativeUtils.openGame("nes","official_only");' xcrun simctl launch ...`.
  Mở game casual: `m.launchJSGameEntry(g)` với `m = gv.guiMgr.getGuiById(GuiId.CASUAL_GAMES)` (hoặc `START.guiRetroGames`),
  `g` lấy trong `CasualGameList` theo `scene`. KHÔNG dùng `simctl spawn ... defaults write` (ghi miền dùng chung của máy ảo,
  gỡ app vẫn còn).
- Bỏ bước SEARCH trên máy ảo (không bấm được): app tắt, `sqlite3 "$(xcrun simctl get_app_container booted com.app.test.portrait
  data)/Library/Application Support/cocos/jsb.sqlite" "insert or replace into data(key,value) values('SEARCHED_RETRO_GAMES_KEY','1');"`
  (từ 08/12 thư mục ghi của cocos là `Library/Application Support/cocos/`; trước đó là `Documents/` — lần chạy đầu tự dời sang).
- ROM thử: chép vào `<data>/Library/Application Support/emulator/roms/nes/<tên>.nes` (không cần `.len`).
- Log console là `cc.log` + `NSLog`; file log có byte NUL → đọc bằng `tr -d '\000' < log | grep -a ...`.
- Khoá màn hình Mac không cản `simctl boot / install / launch / screenshot` (đã chạy cả buổi khi anh khoá máy).

## 6. Tiến độ

### 07/12/2026 — đợt 1: build + chạy được trên Simulator

| Bước | Kết quả |
|---|---|
| Build ClientJS-mobile (x86_64 simulator, không quảng cáo) | **ĐẠT** — Debug + Release |
| Prebuilt cocos 2017 (`external/*/prebuilt/ios`) | đủ lát x86_64 (spidermonkey, curl, openssl, png, jpeg, webp, freetype, websockets, chipmunk, box2d, bullet, tiff) — không phải build lại |
| Khoá XXTEA | header ngoài repo + `-imacros`; kiểm: chuỗi khoá có trong binary (3 chỗ), KHÔNG có trong log build |
| Splash → portal dọc | **ĐẠT** — cài mới: màn SEARCH; sau SEARCH: lưới CASUAL (Jam Plane, Witchy Feast, Attic Stash, …) |
| Mở 1 game casual | **ĐẠT** — 2048 tải phần game từ CDN (`cdn/games/`, .jsc mã hoá) và vào màn chọn bàn |
| Core libretro | fceumm x86_64 simulator build bằng `build_cores.sh`, nhúng vào gói |
| ROM NES tự do | **ĐẠT** — blargg `official_only.nes`: mốc RGEmu 1/6…6/6, 60,1 fps lõi, màn ngang + pad cảm ứng, chữ "All 16 tests passed" |

Sửa để build được (đều chỉ ảnh hưởng iOS):
1. `frameworks/cocos2d-x/build/cocos2d_libs.xcodeproj` trước bị `.gitignore` (`build/`) nuốt → thêm bằng `git add -f`.
2. `cocos/platform/ios/cocos2d-prefix.pch` và `proj.ios_mac/ios/Prefix.pch` thiếu trong repo → thêm bản template.
3. Engine xcodeproj: deployment 6.0/9.1 → 13.0, bỏ `VALID_ARCHS = "arm64 armv7"`.
4. bullet `bt_splat_ps(x, 0x80)` → `0` (clang mới: hằng `_mm_shuffle_ps` ngoài [0,255]; chỉ nhánh SSE x86).
5. `CCFontAtlas.cpp` ép `(iconv_t)` (SDK mới).
6. `RgFileUtils.h` tắt `CC_FILEUTILS_APPLE_ENABLE_OBJC` trong đơn vị C++ (lỗi `NSBundle`).
7. `xxtea.cpp` vào target app (thiếu `xxtea_decrypt` khi link).
8. `NativeUtilsIOS.mm`: `AdsIOS relayoutBanner` gọi qua `NSClassFromString` (AdsIOS ngoài target).
9. JS `script/jsb_prepare.js` `cc.Class.extend`: bọc cả hàm "[sourceless code]" — gói iOS có `script/*.js` thô còn game
   CDN là `.jsc` → `fnTest` không thấy `_super` → "this._super is not a function" (GuiSplash). Android (script/ cũng .jsc) không đổi.

### Còn lại / hướng sửa (cập nhật 07/12 tối, sau đợt 2)

- ~~Splash "Version" đè đảo~~, ~~đóng gói .jsc~~, ~~4 core còn lại~~, ~~âm thanh .ogg~~: xong ở đợt 2 (mục dưới).
- Portal CDN chưa có nhánh iOS → bản `BUNDLED_JS=0` sẽ lỗi cầu ObjC cho tới khi đẩy portal từ nhánh ios.
- Lát core **thiết bị arm64** chưa build thử (`build_cores.sh` không `SIM_ONLY`) — cần Xcode Cloud / Mac Apple Silicon để chạy thử.
- `setup_xcodeproj.rb` mỗi lần chạy sinh lại id các dòng framework (diff ồn, không đổi nội dung).
- Màn hình Simulator dùng "Apple Software Renderer" (OpenGL ES trên Mac Intel) → chậm hơn máy thật nhiều; đừng đo hiệu năng ở đây.

### 07/12/2026 — vùng an toàn portal dọc (iOS)

Trước: tiêu đề "RETRO/CASUAL GAMES" viền chữ từ ~129 px (43 pt), đáy Dynamic Island 143 px (47,7 pt), vùng an toàn
trên 59 pt (177 px) → chữ chạm đảo; nút ≡ từ 25 px; ô "CASUAL GAMES" thanh đáy xuống tới 2520 px (thanh home: từ 2454 px).
GUIsPortrait không có khái niệm safe area (tiêu đề cách mép trên cố định `RP_LOGO_Y`).

Sửa (`src/UI/GUIsPortrait.js`, CHỈ thêm dòng, Android không đổi dòng nào): `rpApplyIosSafeArea()` gọi trong ctor khi
`cc.sys.os === OS_IOS`, đọc `cc.view.getSafeAreaRect()` (đơn vị thiết kế) → cộng safeTop vào `RP_HEADER_H`, `RP_LOGO_Y`,
`RP_PRIVACY_Y`, nút ≡ (`rpBuildMenuButton`, khối `if (this.rpSafeTop)`); cộng safeBottom vào `RP_CAT_Y`, `RP_MENU_PAD`.

Đo bằng script trên ảnh full (3 px/pt):

| Máy | safe area (đv thiết kế) | Tiêu đề (ruột trắng) | Nút ≡ | Ô chọn thanh đáy |
|---|---|---|---|---|
| iPhone 15 trước | — | 138 px (viền ~129) < đáy đảo 143 | từ 25 px | tới 2520 px (lấn thanh home) |
| iPhone 15 sau | top 162, bottom 94 | 315 px (viền ~306) > 177 | từ 201 px > 177 | tới 2418 px < 2454 |
| iPhone SE 3 | top 0, bottom 0 (app ẩn dải trạng thái, không thanh home) | không đổi so với Android | — | — |

Ảnh: `E:/workspace/scratch-mh/ios-mac-run/` — trước `fresh4.png` (SEARCH), `shot10.png` (CASUAL); sau `i15_search.png`,
`i15_casual2.png`, so sánh `cmp_i15.png`; SE `se_search.png`, `se_casual2.png`.

### 07/12/2026 — đợt 2: 4 core, đóng gói như APK, âm thanh, splash, tay cầm mới, Premium

**Core libretro (Simulator x86_64)** — `FETCH=0 CORES="snes9x genesis_plus_gx mgba pcsx_rearmed" SIM_ONLY=1 JOBS=2 caffeinate -i bash scripts/ios/build_cores.sh`
(cmake: tarball `cmake-*-macos-universal.tar.gz` giải nén trong `~/rg-ios/tools`, script tự tìm; Mac không sudo).
genesis_plus_gx sim dùng `platform=ios` (ios-arm64 thêm `-march=armv8-a`); pcsx_rearmed sim `ARCH=x86_64 HAVE_NEON_ASM=0
BUILTIN_GPU=peops DYNAREC=0` (thiết bị giữ cờ arm64, `DYNAREC=0`); mgba qua cmake (nhận .dylib/.so). ROM thử tự do (không ROM
thương mại, không commit): NES blargg `official_only.nes`, SNES `CPUADC.sfc`, GBA `arm.gba`/`sram.gba`, Genesis `md_sram_test.bin`,
PS1 `CPUADD.exe` (rg_rom_find_existing nhận mọi đuôi trùng tên) — đặt ở `<data>/Library/Application Support/emulator/roms/<hệ>/`.

| Hệ | Build | fps (log `RGEmu: fps`, iPhone 15 sim) | Ảnh |
|---|---|---|---|
| NES (fceumm) | ĐẠT | 60,1 | `ios-mac-run/emu_nes_land.png` |
| SNES (snes9x) | ĐẠT | 60,1 | `emu_snes_land.png` |
| GBA (mgba) | ĐẠT | 59,7 | `emu_gba_land.png` |
| Genesis (genesis_plus_gx) | ĐẠT | 59,9 | `emu_genesis_land.png` |
| PS1 (pcsx_rearmed, interpreter) | ĐẠT | 60,0 | `emu_ps1_land.png` (tổng hợp `cores_5.png`) |

**Đóng gói như APK** (`scripts/ios/pack_assets.py`, pha Run Script "Copy game assets" sau Copy Bundle Resources): loại 71 game cloud
theo `cdn-parts.json` như build.gradle; Release (`RG_PROTECT_JS=1`) biên dịch `.jsc` bằng `build/ios-tools/jsbcc` (bản macOS dựng
từ `libjs_static.a`, `scripts/ios/jsbcc/build_jsbcc.sh`; ra trùng từng byte jsbcc.exe) + XXTEA (khoá đọc trong tiến trình từ
`~/rg-ios/secrets/rg_jsc_key.h`, không qua dòng lệnh), rgpack khi bundle id trong `PACKED_APPS` (com.app.test.portrait không có →
chỉ jsc, giống APK). Cache theo sha256: lần đầu ~27 s, lần sau ~1,7 s. **Gói app 401 MB → 70 MB**, app vẫn boot + mở game.

**Âm thanh 2048** (`cache was destroyed or not ready`): ExtAudioFile của Apple không giải mã Ogg Vorbis → AudioCache FAILED.
`cocos/audio/apple/AudioDecoder.mm` nhận dạng "OggS" và giải mã bằng `external/stb_vorbis/stb_vorbis.c` (public domain/MIT).
Chỉ engine iOS; Android không đổi.

**Splash "Version"** (`GUIsPortrait.js`, nhánh `OS_IOS`): hạ xuống dưới safe top → iPhone 15 chữ ở y 206–236 px, dưới đáy đảo
143 px / safe top 177 px (`splash_version_i15.png`).

**Tay cầm mới (RGPadView, khuôn chung Android/iOS `pad-redesign/demo_layout.py`)**: ngang `phone()`, dọc `phone_portrait()`,
chữ = ảnh glyph Codex (`ios/emulator/pad/rgpad/glyph_*.png`, thu LANCZOS 0,6), kit_*.png làm sạch alpha < 10, `pad.json` đổi màu /
độ mờ không sửa code. Né Dynamic Island theo `safeAreaInsets` + 0,02H; nút chạm game → cả bộ 0,7. D-pad 8 hướng, khe 2 nút = bấm
cả 2, đa chạm. Game giữ tỉ lệ gốc của hệ. Xoay ngang ↔ dọc: VC cho `AllButUpsideDown`, mở ngang; xoay chỉ dựng lại bố cục, core
chạy tiếp (log: `6/6` một lần, fps liên tục qua 2 lần xoay, cả 5 hệ). Thử xoay trên Simulator qua SSH: `SIMCTL_CHILD_RG_DEBUG_ROTATE=1`
(sau 20 s xoay dọc, 20 s nữa xoay ngang). Ảnh: `pad_<hệ>_land.png`, so khuôn `cmp_pad_ngang.png`, `cmp_pad_doc.png`,
`rot_<hệ>_{1,2,3}.png`. Khuôn sắp đổi (nút to hơn, D-pad ±30°, dọc sát mép, xoay theo cảm biến sau 2,5 s) — làm khi khuôn mới ra.

**CocoaPods (không sudo)**: Ruby 2.6 hệ thống → cài `--user-install` các bản cuối còn hỗ trợ Ruby 2.6, cài `--ignore-dependencies`
theo thứ tự (activesupport 6.1.7.10, zeitwerk 2.6.18, ffi 1.16.3 build bằng `DEVELOPER_DIR=/Library/Developer/CommandLineTools`
vì SDK Xcode 14.2 thiếu `ruby/config.h`, nap 1.1.0, cocoapods 1.15.2...): script `scripts/ios/install_gems.sh` (từ 08/12, thay
`~/rg-ios/pods2.sh` đã mất trong sự cố mục 8), chạy
`LANG=en_US.UTF-8 GEM_HOME=~/.gem/ruby/2.6.0 ~/.gem/ruby/2.6.0/bin/pod install`. Thử trong bản sao `~/rg-ios/podtest`: **pod install
ĐẠT** — IronSourceSDK 9.8.0.0, IronSourceUnityAdsAdapter 5.14.0.0, UnityAds 4.22.0, IronSourceAdQualitySDK 9.12.1, UnityCoherenceLib
0.3.1 (xcframework có lát `ios-arm64_x86_64-simulator`). Lưu ý: swiftinterface của UnityAds dựng bằng **Swift 6.2** (Xcode 26) trong
khi Mac có Swift 5.9.2 (Xcode 15.1) → app ObjC chỉ dùng header ObjC nên có thể vẫn link được, nhưng chưa build thử bản có quảng cáo
(`RG_WITH_ADS=1`); nếu lỗi link Swift runtime thì để Xcode Cloud (Xcode mới) build. Cảnh báo pod: target ghi đè
`LIBRARY_SEARCH_PATHS` / `OTHER_LDFLAGS` → khi bật quảng cáo phải thêm `$(inherited)` vào 2 setting đó trong setup_xcodeproj.rb.

**Bẫy Simulator thêm**:
- `simctl launch` treo nếu tiến trình app cũ còn → `xcrun simctl terminate booted <bundle>` rồi mới `pkill -9` (pkill -9 thẳng có lúc để
  lại tiến trình kẹt trạng thái `TX`, launch sau treo; gỡ: `simctl shutdown all` rồi boot lại).
- Không dùng `sample <pid>` (để tiến trình kẹt `TX`).
- Log console-pty có lúc ngừng ghi → đọc bằng `xcrun simctl spawn booted log show --predicate 'processID == P AND eventMessage CONTAINS "RGEmu"'`.
- Sau sập nguồn (Mac sập 17:55 do rút sạc, pin cạn) `bootstatus` báo "Data Migration Failed" nhưng máy ảo vẫn dùng được.
- **Luồng chính bị vẽ phần mềm chiếm**: Simulator trên Mac Intel vẽ OpenGL ES bằng phần mềm (GLRendererFloat) — menu
  SEARCH ~163 ms/khung (~6 fps), `sample` luồng chính: 92 % drawScene, JS/file/giải mã ≈ 0, hàng đợi main ~0. Boot thật chỉ
  4,4 s (cài mới → onBootComplete), nhưng sau đó CADisplayLink bắn liên tục nên `dispatch main` / MainActor (StoreKit mua)
  / móc `RG_DEBUG_EVAL_JS` có lúc trễ cả chục phút. Không phải lỗi app (máy thật vẽ GPU). Test Premium tự dừng vòng vẽ
  (`CCDirectorCaller stopMainLoop`).
- `simctl install` từng lỗi "Failed to set icon promise" sau 676 s → cài bằng rsync vào container (mục 5).

**Premium (IAP StoreKit 2)** — xem `ios/premium/RGPremiumStore.swift` (đầu file), `RGPremium.h`, `src/UI/IOSPremiumUI.js`.
Thử trên Simulator không cần App Store Connect: `bash scripts/ios/test_premium.sh` (XCTest + SKTestSession đọc `ios/premium/Premium.storekit`,
chạy trong app; `SHOTS=1` tự chụp mốc vào `~/rg-ios/premium-shots/`). Chạy bằng Xcode GUI: Edit Scheme > Run > Options > StoreKit
Configuration = Premium.storekit.

Kết quả 07/12 tối (iPhone 15 sim, `test_premium.sh`): **13/13 ĐẠT** — sản phẩm $3.99 / $9.99 / $34.99, trial 3 ngày chỉ gói năm và
hết đủ điều kiện sau khi dùng; mua weekly / monthly / yearly (isTrial); huỷ gia hạn (vẫn hưởng tới hết kỳ, willRenew = false) rồi
hết hạn; tăng tốc thời gian (`oneRenewalEveryTenSeconds`) tự hết hạn; hoàn tiền (Transaction.updates → mất quyền); grace period
(billing retry + grace → vẫn Premium, inGrace = true); restore trên "máy mới" (xoá cache) → restored; restore khi chưa mua → nothing;
Ask to Buy → pending rồi duyệt → Premium; bộ đếm interstitial; giao diện sau khi mua: nút NO ADS ẩn. Bản Simulator chưa có
quảng cáo (RG_ADS_DISABLED) nên kiểm AdsIOS bỏ qua — logic chặn interstitial/banner nằm ở AdsIOS.mm (`premiumBlocks:`,
`canShowBanner`, `premiumChanged:`). Trích log: `ios-mac-run/premium-test-excerpt.txt`; ảnh: `ios-mac-run/premium/`
(`ui_flow.png`: menu có nút NO ADS → popup mua có giá thật + trial → đóng; `nut_truoc_sau_mua.png`).
Móc thử UI không cần XCTest: `SIMCTL_CHILD_RG_DEBUG_EVAL_JS='IOSPremiumUI.debug("open")'` (lệnh khác: đầu `src/UI/IOSPremiumUI.js`).

**Âm thanh 2048 sau sửa**: mở 2048 qua `RG_DEBUG_EVAL_JS` (bỏ SEARCH bằng khoá sqlite, gắn GuiCasualGamesPortrait rồi
`launchJSGameEntry`): log `G2048Sound: nap truoc xong 22 tieng`, nhạc nền nối vòng, **0 dòng "cache was destroyed"** trong 120 s.
**Tab retro**: `NativeUtils.isSystemAvailable` = true cho nes, snes, gba, genesis, ps1 (cả 5 core nhúng) → thanh tab hiện đủ.

**Tay cầm bản 4** (khuôn 08/12, commit Android 9ac52e06): số đo lấy đúng `landscape_items()` / `portrait_items()`. So với công thức
Python cho iPhone 15 (852×393 pt, safe L/R 59, dưới 21; dọc trên 59, dưới 34): tâm D-pad ngang x 149,4 = 149,4; tâm cụm nút
ngang NES/GBA 719,1, SNES/PS1 704,4, Genesis 699,7 = công thức; tâm cụm dọc lệch ≤ 0,2 pt (≤ 0,6 px). Xoay: vào game ngang, sau
2,5 s theo `UIDeviceOrientationDidChangeNotification` (mặt nạ chỉ gồm hướng đang cầm → khoá xoay thì giữ ngang); 5 hệ xoay
ngang → dọc → ngang, `6/6` một lần, fps liên tục. Ảnh: `ios-mac-run/padv4/cmp_ngang.png`, `cmp_doc.png`, `<hệ>_{1,2,3}.png`.

## 7. Thư viện iOS — native (08/12/2026)

Hợp đồng API chung với JS UI: `scratch-mh/ios-import-ui/contract_lib.txt`. Mã: `ios/library/RGLibrary.{h,mm}` (chỉ mục + nhập),
`ios/library/RGWifiServer.{h,m}` (Wi-Fi Transfer), cầu `NativeUtilsIOS lib*`, `AppController application:openURL:options:`.
Log mọi bước có tiền tố `RGLib:` (NSLog → `log show --predicate 'eventMessage CONTAINS "RGLib"'`).

**Hệ máy mới** (chỉ iOS): `gb`, `gbc` → core `mgba`; `sms`, `gg` → `genesis_plus_gx` (`core/rg_systems.c`; `RGEmulatorPaths`
tự theo bảng). Tay cầm (`RGPadView`): tỉ lệ gb/gbc/gg 160:144, sms 256:192; gb/gbc bố cục NES (B, A, SELECT, START);
sms/gg 2 nút (retro B = Button 1, retro A = Button 2 của genesis_plus_gx) + một nút START ở giữa (Pause trên SMS / Start trên GG),
không có SELECT. **Chưa có glyph "1"/"2"** trong `pad/rgpad/` nên đang vẽ chữ B/A; thêm `glyph_1.png` / `glyph_2.png` là tự dùng.
PS1 nhận thêm `.cue` (+ các `.bin` nó trỏ tới) và `.pbp`.

**Đường dẫn**

| Gì | Ở đâu |
|---|---|
| ROM người dùng | `Documents/ROMs/<hệ>/<tệp>` (hiện trong app Tệp: `UIFileSharingEnabled` + `LSSupportsOpeningDocumentsInPlace`) |
| Chỉ mục + metadata | `Library/Application Support/rglibrary/library.json` — `{"version":1,"games":{"<hệ>/<tệp>":{name,favorite,addedMs,playedMs,sha1,sizeBytes,mtimeMs,free,freeId,cover}}}` |
| Bìa riêng | `Library/Application Support/rglibrary/covers/<sha1>.png` (cạnh dài ≤ 512 px) |
| Save | như portal: `Library/Application Support/emulator/states/<hệ>/<tên tệp không đuôi>.{state,srm}` + ảnh khung cuối `.thumb.png` (ghi lúc "Save and exit") |
| Dữ liệu cocos | `Library/Application Support/cocos/` (`RgFileUtils::install` nhánh iOS gọi `rgIosCocosWritablePath()`; lần chạy đầu dời `jsb.sqlite`, `games/`… ra khỏi Documents để app Tệp chỉ thấy `ROMs/`) |
| Free Games | `<app>/freegames/` (folder reference từ `ios/emulator/freegames/`) |

**Nhập** — mọi nguồn đi qua `importItems:source:done:` (hàng đợi nền nối tiếp):
- Giải `.zip` bằng `core/rg_zip` (lồng 1 tầng; bỏ `__MACOSX`, tệp ẩn, tệp không phải game).
- Nhận hệ theo đuôi: `.bin` = genesis, trừ khi một `.cue` cùng lô trỏ tới nó.
- `.cue` mang theo các track. Track không có trong lô thì tìm trong `ROMs/ps1/`; vẫn thiếu thì báo `failed "Missing track file: …"`.
- Chống trùng bằng SHA-1 nội dung (với cue: băm các track).
- Trùng tên nhưng khác nội dung thì đổi thành `Tên (2).ext` (cue và track cùng hậu tố, cue được viết lại cho khớp).
- Tệp rỗng bị bỏ.
- Kết quả bắn sự kiện `"import"` `{source, added, duplicates, failed[{file,reason}]}` (kèm `"changed"` nếu có game mới).

Các nguồn:
- `libImportFromFiles`: UIDocumentPicker chế độ Import (nhận bản sao), chọn được nhiều tệp. Huỷ thì bắn `import` có `cancelled:true`.
- Open In / AirDrop: khai `CFBundleDocumentTypes` + `UTImportedTypeDeclarations com.app.retrolibrary.*` cho mọi đuôi, cộng `public.zip-archive`.
  Tệp nằm trong `Documents/Inbox` thì chuyển; tệp mở tại chỗ thì chép (có xử lý security-scoped).
- `libImportFromClipboard`: URL tệp, đường dẫn nằm trong chữ, hoặc `itemProviders` có `suggestedName`.
- Wi-Fi Transfer (mục dưới).
- Tệp người dùng thả vào app Tệp sai chỗ (gốc Documents, gốc ROMs, sai thư mục hệ, `.zip`): `libGetGames` tự nhập với nguồn `files`;
  nhập lỗi thì để nguyên tệp.

**Wi-Fi Transfer**
- `nw_listener` cổng 8080 (bận thì thử 8081…8090); URL lấy theo IPv4 của `en0`.
- `GET /`: trang upload (nền tối, kéo-thả, thanh tiến độ). `GET /api/state`: trạng thái.
- `POST /upload` nhận thân thô `?name=` (hoặc header `X-File-Name`) lẫn `multipart/form-data`. Ghi thẳng ra đĩa, trần 2 GB, kiểm chỗ trống,
  hỗ trợ `Expect: 100-continue`, trả JSON kết quả nhập.
- Tắt khi gọi `libWifiStop`, hoặc khi app ở nền quá 3 phút / hết thời gian nền iOS cho. Lúc bật thì `idleTimerDisabled`.
- Sự kiện `"wifi"` `{on,url,received,error}`.
- Thử: `curl -F file=@x.nes http://<ip>:8080/upload` và `curl --data-binary @x.nes "http://<ip>:8080/upload?name=x.nes"`.

**Lệch / bổ sung so với hợp đồng** (agent JS theo):
- `libGetGames`: mỗi game có thêm `path` (đường dẫn tuyệt đối) và `freeId`; `file` = tên tệp.
- `libSaveSlots`: frontend chỉ có **một ô lưu tự động** mỗi game, nên trả `{"slots":[{"slot":0,"auto":true,"timeMs","thumb"}],"supported":true,"autoOnly":true}`
  (mảng rỗng nếu chưa có save). `libPlaySlot(id, 0)` = mở game (state tự nạp sau khung đầu, như `libPlay`); slot khác trả `false`.
- Sự kiện `"cover"` có thêm `cover` (đường dẫn mới, `""` khi reset); `libResetCover` cũng bắn `"cover"`. Đổi bìa lần nữa vẫn giữ cùng tên tệp,
  nên JS cần `cc.textureCache.removeTextureForKey(path)` trước khi nạp lại.
- `libFreeGames` thêm `coverCredit`, `desc`, `year`.
- Sự kiện phát sinh trước khi JS boot được giữ lại (tối đa 32) và xả trong `NativeUtilsIOS.onBootComplete`.
- Đóng màn chơi của game thư viện vẫn gọi `NativeUtils.backToGameMenu()` như portal.

**Giới hạn**
- Không đọc zip64 / zip mã hoá.
- Tải lên không nhận `Transfer-Encoding: chunked` (trả 411).
- PHPicker cần iOS 14 (PhotosUI link yếu); iOS 13 dùng UIImagePickerController.
- Hai tệp cùng tên khác đuôi trong một hệ (vd `a.sfc` + `a.smc`) dùng chung save, vì khoá save = tên không đuôi.

**Tình trạng test (08/12 01:30, cũ — kết quả mới ở cuối mục 8)**: build Simulator ĐẠT (commit 4b7b7a4d). **Chưa test trên Simulator** — Mac mất SSH vì sự cố
rsync ở mục 8. Kịch bản test đã soạn: `scratch-mh/ios-mac-run/lib/libt.sh` + `t_*.js`. ROM thử tự do trong `scratch-mh/ios-mac-run/lib/roms/`:
dmg-acid2.gb, cgb-acid2.gbc (MIT), SMSTestSuite.sms (+ bản đổi đuôi .gg), two_roms.zip; thêm Free Games cho gb/gbc/sms/genesis/gba.
Lệnh cài phải theo dạng an toàn ở mục 5.

## 8. Sự cố 08/12/2026: `rsync --delete` vào `/` trên Mac

**Chuyện gì xảy ra**: lúc 00:59, agent native Thư viện chạy qua ssh lệnh cài
`xcrun simctl terminate booted com.app.test.portrait; C=$(xcrun simctl get_app_container booted com.app.test.portrait app); rsync -a --checksum --delete $A/ "$C/"`.
`simctl terminate` treo vì app cũ kẹt trạng thái `TX`. Lúc 01:07 agent kill tiến trình terminate rồi chạy `xcrun simctl shutdown all`
ở một phiên ssh khác. Máy ảo tắt nên `get_app_container` trả rỗng, `C=""`, đích thành `"/"`. rsync xoá mọi tệp user `admin` có quyền
xoá cho tới 01:30, lúc phiên ssh bị kill. Hệ quả: mất `~/.ssh/authorized_keys` (SSH bị từ chối từ khoảng 01:17), mất `~/rg-ios`, và
nhiều khả năng mất mọi thứ admin sở hữu trong `/Applications` và `/Library`. Theo log lỗi, các thư mục TCC chặn (Desktop, Documents,
Downloads, Pictures, một phần `~/Library`) còn.

**Luật** (áp cho lệnh tay, script, Run Script trong Xcode):
1. Biến đường dẫn đưa vào lệnh xoá / đồng bộ (`rm -rf`, `rsync --delete`, `shutil.rmtree`) phải được kiểm khác rỗng VÀ nằm dưới
   thư mục cho phép, ví dụ `[ -n "$C" ] && case "$C" in /Users/admin/Library/Developer/CoreSimulator/*) ;; *) exit 1;; esac`.
2. Không dùng `--delete` khi đích được tính động (`$(...)`, biến môi trường của Xcode…). Cần gói sạch thì dùng `simctl install`.
3. Chuỗi lệnh dùng `&&` hoặc `set -euo pipefail`, không dùng `;` khi bước sau phụ thuộc bước trước.
4. Không `simctl shutdown` / `terminate` / `pkill` máy ảo khi một lệnh cài / đồng bộ khác còn chạy (kể cả lệnh nền).
5. Đã áp vào script (08/12): pha "Embed libretro cores" (`setup_xcodeproj.rb` + pbxproj) kiểm `DEST` = `/*/*.app/Frameworks`;
   `pack_assets.py` từ chối `--out` không phải `.app`; `build_cores.sh` kiểm `dest`/`OUT` trước `rm -rf`; `test_premium.sh`
   chỉ xoá `RES` dạng `/*.xcresult`.

**Cần dựng lại khi Mac đã khôi phục** (đối chiếu mục 1–4):
- Khoá SSH (`id_mac_ios.pub` vào `~/.ssh/authorized_keys`), kiểm Time Machine / snapshot APFS (`tmutil listlocalsnapshots /`).
- Xcode 15.1 (nếu `/Applications/Xcode.app` mất) + `xcode-select`, runtime / máy ảo iPhone 15 iOS 17.2.
- `~/.gem/ruby/2.6.0` (gem `xcodeproj`, bộ CocoaPods tự cài: `~/rg-ios/pods2.sh` cũng mất — xem mục 6 đợt 2), cmake trong `~/rg-ios/tools`.
- `~/rg-ios/RetroGames-ios` (clone bản chụp nhánh ios), `~/rg-ios/SYNCED`, khoá XXTEA `~/rg-ios/secrets/` + `secrets.xcconfig` (mục 2).
- `build/ios-cores` (5 core sim: `build_cores.sh`), `build/ios-tools/jsbcc` (`scripts/ios/jsbcc/build_jsbcc.sh`), DerivedData (build sạch).
- ROM thử tự do trong `~/rg-ios/roms` (bản Windows: `scratch-mh/ios-mac-run/lib/roms/`; ROM của đợt trước nằm ở `ios-mac-run/`).

**Đã dựng lại (08/12, sáng)** — SSH khoá `id_mac_ios` vào lại được (BatchMode), Xcode 15.1 còn:
- `~/rg-ios/RetroGames-ios`: bản chụp `git archive` (danh sách đường dẫn mục 1, nay gồm cả `tools/jsc-protect` + `config.json`)
  + `git init`, đồng bộ tiếp bằng `scratch-mh/ios-mac-run/lib/sync.sh` (bản vá theo `~/rg-ios/SYNCED`).
- Khoá XXTEA đúng mục 2 (`secrets/rg_jsc_key.h` + `secrets.xcconfig`, chmod 600; build log 0 lần lộ khoá).
- Gem: `bash scripts/ios/install_gems.sh` (xcodeproj 1.25.1 + CocoaPods 1.15.2, `--user-install`, Ruby 2.6 hệ thống; ffi 1.16.3
  dựng với `DEVELOPER_DIR=/Library/Developer/CommandLineTools`). cmake 3.31.6 tarball trong `~/rg-ios/tools`.
- 5 core Simulator x86_64: `SIM_ONLY=1 FETCH=1 bash scripts/ios/build_cores.sh` (fceumm, snes9x, mgba, genesis_plus_gx, pcsx_rearmed).
- Máy ảo: iPhone 15 cũ `95269DF4…` hỏng (thư mục device bị rsync xoá, `listapps` → Mach error -308) → `simctl delete` đúng UDID,
  tạo mới **iPhone 15 iOS 17.2 `A0D01C76-8CA6-4733-973B-9FEE3F0766A4`**.
- Lần boot đầu CoreSimulatorService / installd kẹt trạng thái `U`, actool / ibtool treo khi máy ảo đang bận → diệt đúng pid
  actool/ibtool/AssetCatalogSimulatorAgent/IBAgent của mình rồi build lại. `simctl install` lần đầu 31 phút (máy ảo mới + Microsoft
  Defender `wdavdaemon` quét), các lần sau 4–9 s. Build tăng dần Release ~30–40 s.
- Script tiện: `~/rg-ios/t/bi.sh` (build_sim.sh + `simctl install` có `perl alarm`), `~/rg-ios/t/run.sh <tên> <js> <giây>`
  (chạy app với `SIMCTL_CHILD_RG_DEBUG_EVAL_JS`, chụp `simctl io screenshot` theo dòng `LIBT shot`), ROM ở `~/rg-ios/t/roms`.
  Mọi lệnh simctl bọc `perl -e "alarm N; exec @ARGV"` (macOS không có `timeout`).
- Móc test mới (chỉ Simulator): `SIMCTL_CHILD_RG_DEBUG_EXIT_AFTER=N` → màn chơi tự lưu + thoát sau N s.

**Kết quả test Simulator (08/12)** — chi tiết + tờ so ở `scratch-mh/ios-mac-run/libui-sim/`:
- 9 Free Games mở + về Thư viện (gb/gbc 59,7 fps, NES 60,1 / Super Tilt Bro 50 PAL, genesis + 3 sms 59,9, gba 59,7), lưu khi thoát.
- ROM người dùng nes/gb/gbc/gba/sms/gg/genesis(+snes) nhập qua gốc Documents (app Tệp) + Wi-Fi Transfer (multipart, `?name=`,
  `X-File-Name`; trùng SHA-1 bị loại, cùng tên khác nội dung → `(2)`, tệp rỗng → "Empty file", chunked → 411), zip 2 game.
  SMSTestSuite / GGTest màn đen là hành vi ROM test (không phải lỗi); md_sram_test đỏ như đợt trước.
- Thư viện: yêu thích / lọc FAVORITES / đổi tên (é ñ) / xoá / ô lưu tự động có ảnh — đạt sau các bản vá 049e65d1, d5917a41.
- Premium (`.storekit` qua `test_premium.sh`): giá $3.99 / $9.99 / $34.99; test14 chụp 2 trạng thái trial (đủ điều kiện → START
  FREE TRIAL + dòng "3-day free trial, then $34.99/year (only $0.67/week)"; hết điều kiện → CONTINUE); ma trận
  `premiumCloseDelaySec` 0/3/5 × invite/nút × review/thường đúng 15/15. Chạy không `.storekit` thì không có trial: ASC đã có
  intro offer 3 ngày nhưng gói yearly còn MISSING_METADATA (thiếu ảnh review) — không phải lỗi code.
- Dữ liệu cocos: Documents chỉ còn `ROMs/`; `jsb.sqlite` + `games/` ở `Library/Application Support/cocos/`. Thử chuyển dữ liệu cũ
  (gài `Documents/jsb.sqlite` + `games/` + 1 tệp .nes ở gốc trước lần mở đầu): 2 mục cocos chuyển, tệp .nes ở lại và được nhập
  (bản vá 68e17826 — trước đó tệp game ở gốc Documents bị dời theo).
