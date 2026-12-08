# Xcode Cloud → TestFlight (bản thử `com.app.test.portrait`)

Viết 08/12/2026. Repo Xcode Cloud đọc: GitHub `tuandanganh3192/RetroGames-ios` (bản chụp nhánh `ios`, đẩy qua
`scratch-mh/ios-export` bằng `scripts/ios/export_snapshot.sh`). App trên App Store Connect: **Retro Games Test Portrait**
(id 6844341833, Team `A485RX38HE`), nhóm TestFlight nội bộ **Noi bo**.

**Quỹ free 25 giờ máy / tháng → mỗi lần bấm build phải được anh đồng ý.** Workflow chỉ chạy tay.

## 1. Bản build Cloud làm gì (file trong `frameworks/runtime-src/proj.ios_mac/ci_scripts/`)

| Bước | Ở đâu | Việc |
|---|---|---|
| post_clone | `ci_post_clone.sh` | (1) sinh `build/ci-secrets/rg_jsc_key.h` từ secret `RG_JSC_XXTEA_KEY` (không in khoá); (2) build `jsbcc`, **kiểm khoá**: giải mã `main.jsc` portal trên CDN, khoá sai thì dừng ngay (`rg_key_check.py`); (3) core libretro arm64 (mục 5); (4) `RG_CI_PATCH=1 pod install` → hook `post_integrate` trong Podfile chạy `setup_xcodeproj.rb` với `RG_WITH_ADS=1` (bật quảng cáo) rồi `ci_patch_project.rb`; (5) Info.plist: `CFBundleVersion = CI_BUILD_NUMBER`, tên "Portrait Portal", chuỗi xin quyền ảnh |
| `ci_patch_project.rb` | chạy trong Ruby của CocoaPods | ký tự động Team `A485RX38HE`; `$(inherited)` cho `OTHER_LDFLAGS` / `LIBRARY_SEARCH_PATHS` (thiếu thì link LevelPlay hỏng); `-imacros <header khoá>` cho app + `libjscocos2d iOS`; Release: `RG_PROTECT_JS=1`, `RG_IOS_BUNDLED_JS=1`; `ENABLE_USER_SCRIPT_SANDBOXING=NO` |
| pre_xcodebuild | `ci_pre_xcodebuild.sh` | kiểm nhanh header khoá / jsbcc / Pods còn nguyên |
| xcodebuild | Xcode Cloud | `archive` scheme `ClientJS-mobile` (Release) trong `ClientJS.xcworkspace` |
| post_xcodebuild | `ci_post_xcodebuild.sh` | soát gói: khoá có trong binary (chỉ đếm), `main.jsc` có dấu RGJS + không còn `.js` thô, có LevelPlay, PrivacyInfo, Assets.car; liệt kê core. Không đạt → action hỏng → TestFlight không nhận |

Project trong repo đã có sẵn: `DEVELOPMENT_TEAM = A485RX38HE`, `CODE_SIGN_STYLE = Automatic` (target app),
`ClientJS.xcworkspace` (Cloud cần workspace có sẵn trong repo), icon `AppIcon` đủ cỡ + **1024** (icon anh chốt 10/11,
`scratch-mh/app-icon-doc/xem/icon_chot_1024.png`, RGB không alpha). Simulator trên Mac không đổi: `build_sim.sh` vẫn dùng
`-project`, không chạy pod, không đặt `RG_CI_PATCH`.

## 2. Anh làm trên Mac (Xcode 15.1) — một lần

1. Xcode → **Settings → Accounts** → `+` → **Apple ID** → đăng nhập Apple ID (Tuan Dang). Bấm vào tài khoản, kiểm team
   `A485RX38HE` hiện trong danh sách (vai trò Account Holder hoặc Admin — Xcode Cloud đòi một trong hai).
2. Cùng chỗ: `+` → **GitHub** → dán Personal Access Token (quyền `repo`) — để Xcode clone được repo private.
3. **Source Control → Clone…** → chọn `tuandanganh3192/RetroGames-ios` → lưu vào `~/rg-ios/xcc` (thư mục mới).
   Không dùng `~/rg-ios/RetroGames-ios` (bản các agent đồng bộ, không có remote GitHub).
4. Mở `~/rg-ios/xcc/frameworks/runtime-src/proj.ios_mac/ClientJS.xcworkspace`. Mục `Pods` hiện đỏ là **bình thường**
   (Pods chỉ sinh trên Cloud). Chọn scheme **ClientJS-mobile** ở thanh trên.
5. **Product → Xcode Cloud → Create Workflow…** → chọn product **ClientJS-mobile** → Next.
6. Lần đầu: Xcode xin quyền GitHub → **Grant Access** → trình duyệt mở → cài app "Xcode Cloud" cho repo
   `RetroGames-ios` (chỉ repo này) → quay lại Xcode.
7. Hỏi app App Store Connect → chọn app **có sẵn** "Retro Games Test Portrait" (`com.app.test.portrait`), không tạo mới.
8. Màn **Edit Workflow**:
   1. **General**: Name `TestFlight noi bo`.
   2. **Environment**: Xcode Version = **Latest Release** (Xcode 26.x), macOS Version = **Latest Release**.
      Bật **Clean** (lần đầu).
   3. **Environment Variables**: để trống ở đây — anh thêm khoá từ máy Windows ở mục 3 (khỏi phải chép khoá sang Mac).
   4. **Start Conditions**: xoá điều kiện mặc định "Branch Changes" (nút `-`). Không thêm gì → workflow chỉ chạy khi bấm tay.
      Nếu Xcode không cho lưu khi trống: để Branch Changes → **Custom Branches** → gõ `khong-build` (nhánh không tồn tại).
   5. **Actions**: chỉ giữ **một** action **Archive – iOS**: Scheme `ClientJS-mobile`, Platform iOS,
      **Deployment Preparation = TestFlight (Internal Testing Only)**. Xoá action Build / Test / Analyze nếu có.
   6. **Post-Actions**: `+` → **TestFlight Internal Testing** → chọn nhóm **Noi bo**.
   7. **Save**. **CHƯA bấm Start Build** (mục 4).
9. (Không bắt buộc) App Store Connect → app → **Xcode Cloud → Settings → Build Number**: để mặc định (bắt đầu từ 1).

## 3. Anh nhập khoá XXTEA (từ Windows, không qua chat)

1. Mở **Git Bash** trên máy Windows, chạy (khoá đi thẳng vào clipboard, không hiện ra màn hình):
   ```sh
   sed -n 's/^PROP_JSC_XXTEA_KEY=//p' E:/workspace/projects/Retrogames/frameworks/runtime-src/proj.android/gradle.properties | tr -d '\r\n' | clip
   ```
2. Trình duyệt: appstoreconnect.apple.com → **Apps → Retro Games Test Portrait → Xcode Cloud → Manage Workflows** →
   `TestFlight noi bo` → **Environment** → **Environment Variables** → `+`:
   Name `RG_JSC_XXTEA_KEY`, Value **Ctrl+V**, tick **Secret** → **Save**.
3. Xoá clipboard: `echo -n | clip`.

Sai khoá thì build dừng ở post_clone sau ~2 phút với dòng `rg_key_check: LOI: KHOA SAI` (không tốn giờ build đầy đủ).

## 4. Bấm build (khi đã được đồng ý)

Xcode → Report navigator (⌘9) → tab **Cloud** → workflow `TestFlight noi bo` → **Start Build** → branch `main`.
(Hoặc App Store Connect → Xcode Cloud → workflow → **Start Build**.) Lần đầu ước **45–75 phút** (Cloud hiện chạy máy
Intel; post_clone ~5–8 phút gồm pod install). Xong: TestFlight → nhóm Noi bo nhận bản sau ~10–30 phút xử lý.

Đọc log: build → action Archive → **Logs** → `ci_post_clone.sh` / `ci_post_xcodebuild.sh` (dòng `[rg-ci]`), lỗi biên dịch
trong log Archive (tìm ` error:`).

## 5. Core libretro arm64 (NES / SNES / GBA / Genesis / PS1)

Biến `RG_CORES` (mặc định `auto`):

| Giá trị | Làm gì | Tốn |
|---|---|---|
| `auto` | có `ios-prebuilt/cores/*.framework` trong repo thì dùng, không thì như `none` | — |
| `prebuilt` | bắt buộc dùng bản dựng sẵn, thiếu là lỗi | ~0 |
| `build` | `brew install cmake` + `build_cores.sh` trên Cloud (lát máy thật) | ~10–20 phút / lần build |
| `none` | không core → app chạy, tab hệ máy ẩn | — |

**Khuyên dùng bản dựng sẵn** (dựng 1 lần trên Mac, ~25–40 phút, Mac 2 nhân): trong `~/rg-ios/RetroGames-ios`
chạy `FETCH=0 JOBS=2 caffeinate -i bash scripts/ios/build_cores.sh` (không `SIM_ONLY` → lát máy thật arm64; `FETCH=0`
dùng đúng mã nguồn đã dựng bản Simulator). Kết quả `build/ios-cores/fw/<core>/device/<core>.framework` + `out/LICENSES/`
→ chép về Windows vào `ios-prebuilt/cores/<core>.framework` và `ios-prebuilt/cores/LICENSES/`, commit (nhánh ios),
`export_snapshot.sh` tự mang theo.

**Đã dựng 08/12** (~12 phút trên Mac): `ios-prebuilt/cores/` 5 framework, 19,7 MB, commit nguồn trong `ios-prebuilt/cores/README.md`
→ `auto` dùng bản này, Cloud không phải dựng core.

## 6. Biến tuỳ chọn khác (workflow → Environment Variables)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `RG_IOS_BUNDLED_JS` | `1` | JS trong gói. `0` = đi CDN như Android — chỉ khi portal CDN đã có nhánh iOS (MAC.md mục 4) |
| `RG_DISPLAY_NAME` | `Portrait Portal` | tên dưới icon (tên app test Android) |
| `RG_MARKETING_VERSION` | theo Info.plist (`1.0`) | `CFBundleShortVersionString` |
| `RG_DEVICE_FAMILY` | giữ `1,2` | `1` = chỉ iPhone (dùng nếu App Store Connect bắt lỗi hướng xoay iPad) |

## 7. Lỗi lần đầu có thể gặp

| Triệu chứng | Nguyên nhân | Sửa |
|---|---|---|
| `thieu bien moi truong bi mat RG_JSC_XXTEA_KEY` | chưa làm mục 3 | mục 3 |
| `khong chay duoc jsbcc ... Bad CPU type` | Cloud đổi sang máy Apple Silicon không Rosetta; jsbcc chỉ x86_64 (libjs_static.a mac 2017) | dựng `libjs_static.a` arm64 hoặc đóng gói `.jsc` sẵn — báo em |
| pod install lỗi phiên bản | cặp IronSourceSDK 9.8.0.0 / UnityAdsAdapter 5.14.0.0 lệch | sửa Podfile theo bảng tương thích LevelPlay |
| link: `Undefined symbols ... LPM*` / `_OBJC_CLASS_$_IronSource` | Pods không vào link | kiểm log `ci_patch_project` có chạy; `OTHER_LDFLAGS` phải có `$(inherited)` |
| lỗi biên dịch với Xcode 26 (vd "Traditional headermap" thành lỗi) | Xcode 15.1 build arm64 đạt (mục 8), Xcode 26 chưa thử | `ALWAYS_SEARCH_USER_PATHS = NO` cho target báo lỗi, build lại |
| `Generic Xcode Archive` / không có app trong archive | thư viện tĩnh bị "install" | project cấp trên đã `SKIP_INSTALL = YES` cho cocos/jsb; kiểm Pods |
| App Store Connect: thiếu icon / alpha | — | đã thêm `Icon-1024.png` RGB |
| ITMS-90683 thiếu chuỗi quyền | SDK quảng cáo / RGLibrary gọi API nhạy cảm | thêm khoá `NS…UsageDescription` (`NSPhotoLibraryUsageDescription` đã có trong `ios/Info.plist`) |
| ITMS-90474 hướng xoay iPad | iPad thiếu Upside Down, `UIRequiresFullScreen` bị bỏ qua ở SDK mới | `RG_DEVICE_FAMILY=1` hoặc thêm hướng |

## 8. Đã thử trên Mac (08/12) / chưa làm

Đã làm (bản sao `~/rg-ios/ci-work/repo`, không đụng bản Simulator):
- **Build lát máy thật arm64** Release, không ký, không quảng cáo (`ci-work/build_dev.sh`): **BUILD SUCCEEDED** lần đầu,
  0 lỗi, 18,5 phút; app 87 MB, nhúng đủ 5 core, 101 file `.jsc`. Cảnh báo đáng để ý: "Traditional headermap style"
  (`ALWAYS_SEARCH_USER_PATHS = YES`) ở `libcocos2d iOS` / `libjscocos2d iOS` — Xcode 15.1 chỉ cảnh báo.
- **Chạy y như Cloud** `ci_post_clone.sh` + `ci_pre_xcodebuild.sh` (`ci-work/ci_test.sh`, CocoaPods 1.15.2): 58 s, kiểm khoá
  đạt, 5 core dựng sẵn, hook Podfile chạy `setup_xcodeproj.rb` (ads=true, `AdsIOS.mm` vào target, hết `RG_ADS_DISABLED`)
  + `ci_patch_project.rb`. `Podfile.lock` đã commit (IronSourceSDK 9.8.0.0, UnityAdsAdapter 5.14.0.0, UnityAds 4.22.0,
  IronSourceAdQualitySDK 9.12.1, UnityCoherenceLib 0.3.1). Cảnh báo "target overrides OTHER_LDFLAGS" của pod in ra
  TRƯỚC hook — sau hook đã là `$(inherited)` (đã soát pbxproj).

Chưa làm:
- **Chưa build bản CÓ quảng cáo** (link LevelPlay + UnityAds với cocos) — Mac Xcode 15.1 có thể không đọc được
  swiftinterface Swift 6.2 của UnityAds; lần đầu sẽ biết trên Cloud (Xcode 26).
- Chưa archive + ký thật (chỉ Cloud làm được với chứng chỉ cloud).
- Khoá LevelPlay iOS (app key, 3 ad unit) chưa có → quảng cáo biên dịch vào nhưng không init (KE-HOACH-IOS.md 8.3/8.4).
