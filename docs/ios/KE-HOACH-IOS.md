# Kế hoạch bản iOS (nhánh `ios`)

Bắt đầu 07/12/2026 theo lời anh: "tạo 1 nhánh mới và bắt đầu làm bản ios". Anh dặn thêm:
"Nhớ là ko được ảnh hưởng bên android, build hết các retro chứ ko chỉ nes và snes".

- Nhánh `ios`, tách từ `com.app.test.portrait` @ `6544d8f8`. Worktree: `E:/workspace/scratch-mh/ios-wt`.
- **Chưa build / chưa chạy được gì trên iOS**: máy hiện tại là Windows, chưa có Mac / Xcode.
  Mọi file ObjC, C++ nhánh iOS và script trong đợt 1 đều là bản viết sẵn, phải build thử trên Mac.
- **Android không đổi**: phần JS chỉ THÊM nhánh `cc.sys.os === OS_IOS`. Không đụng `proj.android/`,
  Java, jniLibs, gradle. Trong `Classes/` chỉ thêm khối `#if/#elif CC_PLATFORM_IOS` (dòng Android
  giữ nguyên văn). Xem mục 7.

---

## 1. Kiến trúc

```
iPhone
├─ AppController.mm / RootViewController.mm (UIKit, CCEAGLView = OpenGL ES của cocos2d-x 3.x)
├─ cocos2d-x JSB + SpiderMonkey (prebuilt iOS: external/spidermonkey/prebuilt/ios/libjs_static.a)
│   ├─ Classes/ dùng chung với Android: AppDelegate, BootCdn (cập nhật qua CDN), BootSplash,
│   │   CdnNative (jsb.cdnNative), RgFileUtils (đọc tài nguyên đã mã hoá rgpack)
│   └─ JS: portal dọc (GUIsPortrait), game casual / game bài (chạy như Android)
├─ Cầu JS -> ObjC: jsb.reflection.callStaticMethod("NativeUtilsIOS", "selector:", ...)
│   └─ proj.ios_mac/ios/NativeUtilsIOS.{h,mm}  (bản iOS của NativeUtils.java)
├─ P2: AdsIOS (LevelPlay iOS), thông báo (UNUserNotificationCenter), rate, ATT
└─ P3: RGLibretroHost — frontend libretro DÙNG CHUNG cho 5 core (như LibretroDroid)
    ├─ dlopen <core>.framework nằm sẵn trong gói app (fceumm, snes9x, mgba, genesis_plus_gx, pcsx_rearmed)
    ├─ hình: Metal (MTKView) · tiếng: AVAudioEngine/AudioUnit + bộ đệm vòng · tay cầm: cảm ứng + GCController
    └─ ROM tải về / giải nén / lưu tự động / save state (chép lối Java: RomDownloader, SaveStateStore, SaveCrashGuard)
```

Cầu ObjC của cocos (`JavaScriptObjCBridge.mm`, đã đọc mã) — luật phải giữ:

| Điểm | Android (JNI) | iOS (ObjC) |
|---|---|---|
| Cú pháp | `(lớp, hàm, "(chữ ký)V", ...)` | `(lớp, "selector:có:hai:chấm:", ...)`, hàm lớp `+` |
| Tham số | theo chữ ký | chuỗi→`NSString*`, số→`NSNumber*` (float, mất chính xác từ 2^24), bool→`BOOL`; không object |
| Trả về | theo chữ ký | `id`, `BOOL`, `int`, `float`; **không** `NSInteger` (arm64 "q" → lỗi) |
| Thiếu hàm | lỗi KHÔNG bắt được → đen màn | `JS_ReportError` → **bắt được** bằng try/catch (trừ khi gọi < 2 tham số) |

`NativeUtils._ios(fallback, selector, a, b)` bọc try/catch và luôn truyền đủ lớp + selector.

---

## 2. Kiểm kê chỗ phụ thuộc Android

Số dòng theo commit gốc `6544d8f8`. Phân loại: **(a)** chạy được trên iOS không cần sửa
(đã có nhánh iOS / gác Android sẵn và lối dự phòng hợp lý) · **(b)** cần bản ObjC/C++ iOS ·
**(c)** bỏ được trên iOS.

### 2.1 JS gọi xuống native (32 chỗ `jsb.reflection.callStaticMethod`)

| File:dòng | Hàm Java | Loại | Ghi chú iOS |
|---|---|---|---|
| NativeUtils.js:6 | openGame | b · P3 | stub `openGame:romName:` trả NO → JS quay về menu |
| :29 / :39 | hasWebGame / openWebGame | c | iOS trả false → ô game web ẩn (WebGameActivity chỉ Android) |
| :59 / :66 | onBootComplete / openPendingGameIfAny | b | đã viết stub; P2 dùng cho thông báo |
| :80 | Analytics/NativeAnalytics.configure | b · P2 | **P2 đã viết**: `NativeAnalyticsIOS configure:host:distinctId:baseProps:` (Analytics._syncNative có nhánh iOS) |
| :94 | rateApp | b | **đã viết**: trang viết đánh giá (`appStoreIdIOS` config → `rateAppWithStoreId:`, rồi khoá `RGAppStoreId`) / `SKStoreReviewController` |
| :108 | getPackageName | c | iOS dùng `getPackageNameJS()` (giữ `checkClone` của RemoteConfig) |
| :137 / :146 | getVersionCode / getVersionName | b | **đã viết**: `CFBundleVersion` / `CFBundleShortVersionString` |
| :155 | hasInternetConnection | b | **đã viết**: `NWPathMonitor` |
| :165 | showToast | b | **đã viết**: nhãn nổi 2 s, không nuốt chạm |
| :181 / :183 | changeOrientationPortrait / Landscape | b | **đã viết**: mặt nạ xoay + `requestGeometryUpdate` (iOS 16+), báo `onOrientationSettled` |
| :205 / :220 / :233 | isRomReady / cancelRomDownload / isSystemAvailable | b · P3 | stub NO → portal ẩn tab NES/SNES/GBA/Genesis/PS1 |
| MyGameAds.js:46,110,135,153,166,228,248,269,316 | loadRemoteData, setTestMode, canShowAdOnGameOpen, canShowAdInGame, canShowRewardedForReward, showRewardedForReward, setRemovedAds, isGameAdsReady, showGameAds | b · P2 | **P2 đã viết**: nhánh `MyGameAds._isIOS()` → lớp ObjC `AdsIOS` (mục 8) |
| MyGameAds.js:437,463,465 (+481,498,518,526,538,573 qua `_callBannerJava`) | getBannerHeightPx, canShowBanner, showBanner, hideBanner | b · P2 | **P2 đã viết**: `_callBannerIOS` → `AdsIOS showBanner:placement:` / `hideBanner` / `canShowBanner` / `getBannerHeightPx` |
| InAppPurchase.js:24,35 | payForSubscriptions / payForInAppProduct | c (b nếu cần) | game đã bỏ IAP sang quảng cáo; StoreKit chỉ làm nếu anh muốn gói gỡ QC |
| RemoteConfig.js:190 | emulator/RomUrlProvider.setConfiguredUrl | c → b·P3 | **lỗi thật trên iOS**: chỉ gác `isNative` → gọi lớp Java qua cầu ObjC → ném lỗi giữa init config. **Đã thêm gác `OS_IOS`** |

Tổng 32 = (b) đã viết ở đợt 1: 13 (trong đó 4 stub chờ P3: openGame, isRomReady, cancelRomDownload,
isSystemAvailable) · (b) P2: 13 (12 quảng cáo + analytics) · (c): 5 (hasWebGame, openWebGame, getPackageName,
2 IAP) · RemoteConfig: 1 (đã gác iOS, P3 viết bản iOS). Không chỗ nào thuộc (a) — trước đợt 1 chưa có nhánh iOS nào,
nhưng 31/32 chỗ đã gác `OS_ANDROID` nên iOS không gãy; chỗ thứ 32 (RemoteConfig) là lỗi thật.

### 2.2 Java gọi ngược lên JS (`evalString`) — iOS phải bắn y tên

| Hàm JS | Nguồn Java | iOS |
|---|---|---|
| `NativeUtils.onOrientationSettled()` | NativeUtils.java | **đã viết** (NativeUtilsIOS → `performFunctionInCocosThread`) |
| `NativeUtils.backToGameMenu()` | AppActivity | P3 (thoát màn giả lập) |
| `NativeUtils.onRomDownloadProgress/Done/Waiting/Failed` | RomDownloadManager | P3 |
| `NativeUtils.openGameFromNotification` | thông báo giữ chân | **P2 đã viết** (RetentionIOS) |
| `MyGameAds.getInstance().onInterstitialAdClosed / onRewardedVideoClosed / onRewardedVideoRewarded` | BaseAds / IronSourceAds | **P2 đã viết** (AdsIOS) |
| `MyGameAds.getInstance().onBannerHeightChanged(px)`, `JsonRemoteConfig.getInstance().onNetworkBack()` | IronSourceAds | **P2 đã viết** (AdsIOS) |
| `InAppPurchase.getInstance().onHandlePurchaseSuccess()` | InAppPurchase.java | c |

### 2.3 Chỗ dùng trung lập — (a)

GuiSplash.js:310/440/443, GameUtils.js:92/241, GUIs.js (634, 2847, 3037, 3141, 3316, 3359, 3388, 3446, 3501),
GUIsPortrait.js:4910, Popups.js:85, GameList.js:901/906/912, Analytics.js:294-298 — đều đi qua `NativeUtils.*`.
GameUtils.js:222-223 `canRotate` đã tính cả `OS_IOS`. CdnUpdater.js:3264 dò `jsb.cdnNative` bằng `typeof`
(đăng ký C++ không phụ thuộc nền tảng). main.js:88 `enableRetina` cho iOS.

**Game casual**: không game nào gọi `jsb.reflection` (BrewPop/HopBox/SandHaul chỉ có chú thích). Nhưng
`safeTop` (tai thỏ) của BrewPop/HopBox/SandHaul/ManorMysteries chỉ tính cho Android ≥ 15 → trên iPhone
có Dynamic Island HUD sẽ nằm dưới tai thỏ. Portal cũng chưa tính vùng an toàn. Casual đang **ĐÓNG BĂNG**
→ cần anh quyết (gợi ý: một hàm chung đọc `cc.view.getSafeAreaRect()`, binding đã có trong engine).

### 2.4 C++ (`Classes/` + engine)

| Chỗ | Loại | Việc |
|---|---|---|
| AppDelegate.cpp:67-71, 207-211 (đăng ký cầu Java/ObjC) | a | có sẵn nhánh iOS |
| AppDelegate.cpp:56-61, 196-201 (video/webview, đã comment) | a | — |
| CdnNative.cpp, BootSplash.cpp | a | không phụ thuộc nền tảng |
| RgFileUtils.h:4,33 (kế thừa `FileUtilsAndroid`) | b | **đã thêm** khối iOS: `typedef FileUtilsApple FileUtilsAndroid` (dòng Android nguyên văn) |
| BootCdn.cpp:22-23, 1394-1408 `packageName()` (JNI) | b | **đã thêm** `#elif IOS` → `rgIosBundleId()` (NativeUtilsIOS.mm) |
| BootCdn.cpp:335-353 `hasActiveNetwork()` (JNI) | c | iOS rơi về `return true` (đường cũ) |
| BootCdn.cpp:1500 cờ `/sdcard/Android/data/.../boot_fault` | c | chỉ móc test Android, iOS không thấy file |
| engine `platform/ios/CCApplication-ios.mm` `applicationScreenSizeChanged` rỗng | b | **đã vá** y bản vá Android (setFrameSize + áp lại design) — thiếu thì xoay dọc↔ngang "mất nửa màn" |
| engine `CCApplication-ios.mm` `openURL:` đồng bộ | b | **đã đổi** sang `openURL:options:completionHandler:` (iOS 18 ép bản cũ trả NO, không mở) |

---

## 3. Giai đoạn

| GĐ | Nội dung | Xong khi | Ước lượng (có Mac) |
|---|---|---|---|
| **P0** | Hồi sinh project Xcode (mục 5), build SpiderMonkey/prebuilt trên Xcode mới, chạy màn splash trên iPhone | splash + log JS trên máy thật | 3–7 ngày (rủi ro lớn nhất: prebuilt 2017 lỗi với linker mới → phải build lại vài thư viện) |
| **P1** | Portal dọc + casual + game bài chạy được, xoay màn, toast, version, mạng; BootCdn (bản đóng gói sẵn hoặc CDN, chờ anh quyết mục 6.3); vùng an toàn portal | chơi hết các game casual trên iPhone 2 cỡ màn + iPad | 1,5–2,5 tuần |
| **P2** | LevelPlay iOS (interstitial / rewarded / banner) + ATT + SKAdNetwork; PostHog; rate; thông báo giữ chân; force update (App Store URL); PrivacyInfo.xcprivacy; TestFlight | bản TestFlight có quảng cáo thật | 1,5–2 tuần |
| **P3** | Frontend libretro chung 5 core + tay cầm cảm ứng + tải ROM + lưu tự động/save state | 5 hệ máy chơi được, đo FPS từng hệ | 5–8 tuần (PS1 lâu nhất) |

---

## 4. Giả lập iOS — 5 core (P3)

Frontend `RGLibretroHost` (ObjC++) dùng chung cho cả 5, chép cách LibretroDroid chia lớp:
nạp core (dlopen framework trong gói, lấy `retro_*`), `retro_environment` (định dạng điểm ảnh
RGB565/XRGB8888, thư mục system/save, core options theo hệ), vòng chạy trên luồng riêng nhịp
`CADisplayLink`, hình qua Metal, tiếng qua bộ đệm vòng + resample, tay cầm: layout cảm ứng từng hệ
(port lại từ module touchinput — Kotlin, không dùng lại được) + GCController. Lưu: SRAM tự động
+ save state (theo logic SaveStateStore / SaveCrashGuard bên Java). Gọi ngược JS đúng tên mục 2.2.

Vì sao framework + dlopen chứ không link tĩnh: Makefile libretro của cả 5 core với
`platform=ios-arm64` đều ra `<core>_libretro_ios.dylib` (không có đường tĩnh cho iOS); link tĩnh 5 core
thì `retro_run`… đụng tên nhau. iOS cho phép dlopen framework **nằm sẵn trong gói và ký cùng app**
(RetroArch bản App Store làm vậy); cấm là tải code về lúc chạy. Script: `scripts/ios/build_cores.sh`.

| Hệ | Core | Giấy phép (đọc từ repo libretro, 07/12/2026) | Lưu ý iOS |
|---|---|---|---|
| NES | fceumm | **GPLv2** (file `Copying`) | nhẹ, không vấn đề hiệu năng |
| SNES | snes9x | **Giấy phép riêng Snes9x: chỉ phi thương mại**. Nguyên văn: "freeware for PERSONAL USE only", thương mại gồm cả "using Snes9x as a promotion for your commercial product"; với bản libretro: "Under no circumstances will commercial rights be given." | app có quảng cáo = thương mại → **không được dùng** nếu không xin phép |
| GBA | mgba | **MPL-2.0** | thương mại được; sửa file MPL thì phải công bố file đó. Nhánh master libretro/mgba **không còn `Makefile.libretro`** (404) dù libretro-super vẫn ghi → script thử CMake `BUILD_LIBRETRO` (kiểm trên Mac) |
| Genesis | genesis_plus_gx | **Giấy phép riêng (kiểu BSD, phi thương mại)**: "Redistributions may not be sold, nor may they be used in a commercial product or activity." (phần phụ: Nuked OPN2/Blip Buffer/NTSC LGPL-2.1+, libchdr/zstd BSD…) | như snes9x: app có quảng cáo → **không được dùng** nếu không xin phép |
| PS1 | pcsx_rearmed | **GPLv2** (file `COPYING`) | **iOS cấm JIT** ở app Store → dynarec (ari64/lightrec) TẮT, chạy interpreter (Makefile đã đặt `DYNAREC=0` cho ios-arm64; libretro-super còn để core này **NO** cho ios-arm64 với `DYNAREC=ari64`). Phải đo FPS trên máy cũ (A12/A13). BIOS: như Android, không kèm BIOS Sony (bản quyền) → HLE tự lui khi không thấy BIOS; vài game cần BIOS thật sẽ lỗi. GPU `neon` |

GPL và App Store: điều khoản App Store bị FSF coi là xung đột GPL (VLC bị gỡ năm 2011 vì người góp code
khiếu nại). Thực tế RetroArch, PPSSPP… đang có trên App Store; rủi ro là **chủ bản quyền khiếu nại**, không
phải Apple tự từ chối. Bản Android hiện cũng đang dùng snes9x + genesis_plus_gx trong app có quảng cáo —
cùng một vấn đề giấy phép, anh nên quyết chung cho cả hai.

---

## 5. Checklist trên Mac (việc chưa làm được trên Windows)

1. Mở `frameworks/runtime-src/proj.ios_mac/ClientJS.xcodeproj` bằng Xcode mới (chấp nhận "update to recommended settings").
2. Target `ClientJS-mobile`:
   - `IPHONEOS_DEPLOYMENT_TARGET` 6.0 → **13.0**; bỏ `VALID_ARCHS = "arm64 armv7"` (chỉ arm64); C++ `c++0x` → `gnu++14`.
   - Thêm vào Compile Sources: `Classes/BootCdn.cpp`, `BootSplash.cpp`, `CdnNative.cpp`, `RgFileUtils.cpp`
     (project cũ chỉ có AppDelegate.cpp) và `ios/NativeUtilsIOS.mm`.
   - Frameworks: `Network`, `StoreKit` (+ sẵn có UIKit, OpenGLES, AVFoundation…).
   - `GCC_PREPROCESSOR_DEFINITIONS` thêm `JSC_XXTEA_KEY=\"...\"` (cùng khoá Android, lấy từ registry/env như build Android, **không** ghi khoá vào git).
   - Bundle id, Team, ký: theo mục 6.
3. Build lại / kiểm prebuilt iOS trong `cocos2d-x/external/*/prebuilt/ios` (spidermonkey, curl, openssl, png, jpeg, webp, freetype, websockets…) — bản 2017 có thể thiếu slice `arm64` simulator và lỗi với linker Xcode 15+ (`-ld_classic` tạm được).
4. Đóng gói tài nguyên: Resources hiện tham chiếu `src/`, `res/`, `script/`, `main.js`, `project.json` thô.
   Bản phát hành phải đi qua cùng bước Android: biên dịch `.jsc` + `tools/jsc-protect/rgpack.py` (tên băm `a/*.bin`).
   Viết Run Script Phase gọi đúng lệnh mà `build.gradle` đang gọi (dòng ~290-420).
5. `Info.plist` (đợt 1 đã sửa: dọc + 2 ngang, `UIRequiresFullScreen`, `CFBundleShortVersionString`, `arm64`,
   `ITSAppUsesNonExemptEncryption = false`). Còn: `CFBundleIdentifier` thật, `RGAppStoreId`, icon AppIcon, tên hiển thị;
   P2 thêm `NSUserTrackingUsageDescription`, `SKAdNetworkItems`.
6. `RootViewController`: kiểm `setMultipleTouchEnabled:NO` (Android cho đa chạm) — game nào cần 2 ngón thì bật.
7. Chạy: splash → portal; thử `NativeUtils` từng hàm (xoay vào game ngang/dọc rồi về, toast, rate, mất mạng).
8. Core: `scripts/ios/build_cores.sh` (thêm `SIM=1` nếu muốn chạy simulator), kéo `build/ios-cores/out/*.xcframework` vào target, Embed & Sign (P3).
9. **P2 — CocoaPods**: `cd frameworks/runtime-src/proj.ios_mac && pod install` (Podfile: IronSourceSDK 9.8.0.0 +
   IronSourceUnityAdsAdapter 5.14.0.0, `platform :ios, '13.0'`). Từ đó mở **`ClientJS.xcworkspace`**. Lỗi Swift lúc link:
   thêm `/usr/lib/swift` đầu Runpath Search Paths (tài liệu LevelPlay) hoặc bỏ dòng `use_frameworks!` thử lại.
10. **P2 — thêm file vào target `ClientJS-mobile`**: `ios/AdsIOS.mm`, `ios/RetentionIOS.mm`, `ios/NativeAnalyticsIOS.mm`
    (Compile Sources, **Compiler Flags = `-fobjc-arc`** cho cả ba — project cũ chưa bật ARC, file có `#error` nếu quên);
    `ios/PrivacyInfo.xcprivacy` (Copy Bundle Resources). Frameworks: `AppTrackingTransparency`, `UserNotifications`,
    `AdSupport` (CocoaPods tự thêm phần SDK).
11. **P2 — Info.plist đã có sẵn**: `NSUserTrackingUsageDescription`, `SKAdNetworkItems` (77 id), `NSAppTransportSecurity`
    (`NSAllowsArbitraryLoads`), `NSAdvertisingAttributionReportEndpoint`, các khoá rỗng `RGAppStoreId`, `RGLevelPlay*`.
    Điền khoá vào Info.plist hoặc để trống và đặt trong config KV (mục 8.3).
12. **P2 — thử trên máy thật** (simulator không có IDFA / quảng cáo thật đủ loại):
    - mở app lần đầu: hộp ATT hiện SAU splash (log `AdsIOS: ATT xong`), rồi `LevelPlay init` / `onInitSuccess`;
    - config `"adsTestMode": true` → toast `[ADS TEST]` như Android; `"levelPlayTestSuiteIOS": true` → Test Suite tự bật sau init;
    - banner: vào game casual (neo trên) trên máy có Dynamic Island + menu (neo dưới) — so log `onBannerHeightChanged(px)` với ảnh
      chụp: HUD phải nằm sát banner, không bị che, không hở (chỗ **CHƯA CHẮC** nhất: px = (banner + vùng an toàn) × contentScaleFactor);
    - quảng cáo chèn cuối ván, nút WATCH hồi sinh (thưởng tới TRƯỚC đóng), tắt mạng → bật lại trong app (banner / quảng cáo tự về);
    - thông báo: chơi xong một game về menu → hộp xin quyền; đặt `kTestNotifMinutes = 2` trong RetentionIOS.mm để xem nổ
      (nhớ trả về 0), bấm thông báo lúc app tắt và lúc app chạy nền;
    - Archive → Generate Privacy Report: soát gộp manifest app + SDK.

---

## 6. Anh cần chuẩn bị / quyết

### 6.1 Chuẩn bị

| Việc | Ghi chú |
|---|---|
| Mac có Xcode bản mới (Apple Silicon) | hoặc thuê Mac đám mây (MacinCloud, AWS EC2 Mac…) — em điều khiển qua SSH được. CI macOS (GitHub Actions) cần push git → **không dùng** (luật không push) |
| Apple Developer Program 99 USD/năm | tài khoản cá nhân hay tổ chức (tổ chức cần D-U-N-S) |
| Bundle id | ví dụ `com.<tên>.retro` — quyết rồi em đổi `getPackageNameJS()` nhánh ios, config KV + thư mục portal CDN cùng tên |
| Chứng chỉ + provisioning | Xcode "Automatically manage signing" là đủ cho dev/TestFlight |
| iPhone test | ít nhất 1 máy có Dynamic Island + 1 máy cũ (A12/A13, đo PS1) + iPad nếu bán cho iPad |
| Tài khoản quảng cáo iOS | thêm app iOS trong LevelPlay (app key iOS riêng), Unity Ads iOS game id; PostHog: dùng chung project hay tách |
| App Store Connect | app record, chính sách riêng tư URL, nhãn dinh dưỡng riêng tư (privacy labels), App Store id cho `RGAppStoreId` |

### 6.2 SDK (P2) — bản Android đang dùng, iOS lấy bản tương ứng lúc làm

| Android (build.gradle) | iOS tương ứng |
|---|---|
| `com.unity3d.ads-mediation:mediation-sdk:9.6.0` (LevelPlay) | **`IronSourceSDK` 9.8.0.0** (tài liệu LevelPlay iOS cập nhật 12/11/2026) — `proj.ios_mac/Podfile` |
| `unityads-adapter:5.12.0`, `unity-ads:4.20.0` | **`IronSourceUnityAdsAdapter` 5.14.0.0** (adapter tự kéo UnityAds; tài liệu cập nhật 17/11/2026) |
| `play:review:2.0.1` | StoreKit `SKStoreReviewController` (đã dùng ở đợt 1) |
| `androidx.work` (thông báo giữ chân) | `UserNotifications` (local notification) — **P2 đã viết** RetentionIOS |
| LibretroDroid 0.14.0 + touchinput | tự viết (mục 4) |
| PostHog (JS HTTP + NativeAnalytics) | giữ đường JS + **P2 đã viết** NativeAnalyticsIOS (notif_scheduled / notif_opened; P3 dùng cho màn giả lập) |

Kèm theo P2: **ATT** (hộp xin theo dõi trước khi init quảng cáo, chuỗi `NSUserTrackingUsageDescription`),
**SKAdNetworkItems** (danh sách id mạng quảng cáo LevelPlay/Unity cung cấp), **PrivacyInfo.xcprivacy**
của app (API "required reason": UserDefaults `CA92.1`, file timestamp `C617.1`, dung lượng đĩa nếu dùng `E174.1`;
khai loại dữ liệu thu thập: định danh thiết bị, dữ liệu dùng app, chẩn đoán). SDK quảng cáo tự kèm manifest riêng.

### 6.3 Rủi ro + phương án (anh quyết, em chưa quyết thay)

| Rủi ro | Mức | Phương án |
|---|---|---|
| Giấy phép snes9x, genesis_plus_gx cấm thương mại (mục 4) | cao | (1) iOS bỏ SNES + Genesis; (2) xin phép chủ bản quyền; (3) tìm core khác có giấy phép cho thương mại — phải đọc giấy phép từng core trước khi chọn |
| GPLv2 (fceumm, pcsx_rearmed) trên App Store | trung bình | công bố mã nguồn phần core + sửa đổi; chấp nhận rủi ro khiếu nại như RetroArch/PPSSPP |
| ROM thương mại (Nintendo, Sega, Sony) | **rất cao** | Guideline 4.7 cho app giả lập "offer to download games" nhưng 5.2.1 cấm dùng nội dung có bản quyền không được phép → bị từ chối / gỡ / khiếu nại DMCA. Phương án: iOS chỉ ROM homebrew / tự do; hoặc người dùng tự nạp ROM (Files) |
| Tải JS qua CDN (BootCdn / CdnUpdater) | trung bình | 2.5.2 cấm tải code đổi chức năng; 4.7 cho "HTML5 and JavaScript mini games" nhưng 4.7.2 cấm mở API native cho phần tải về (jsb.reflection là đúng thứ đó). Phương án: (A) iOS chạy bản đóng gói sẵn, tắt BootCdn khi nộp; (B) CDN chỉ sửa lỗi / nội dung, không thêm tính năng; (C) giữ nguyên như Android — rủi ro nhất |
| Hộp đánh giá tự làm (Popups.js rate) | thấp | Apple đòi dùng API chuẩn để xin đánh giá; nút rate đi thẳng `SKStoreReviewController` / trang viết đánh giá, không hỏi "có thích app không" trước |
| Prebuilt cocos2d-x 3.x (2017) với Xcode mới | trung bình | build lại thư viện hỏng; tệ nhất phải nâng phần nền |
| OpenGL ES đã "deprecated" trên iOS | thấp | vẫn chạy trên iOS 18; theo dõi |
| PS1 không JIT | trung bình | đo FPS; nếu chậm, giới hạn PS1 cho máy A14+ hoặc bỏ PS1 trên iOS |
| Tai thỏ / Dynamic Island cho game casual đóng băng | trung bình | xin anh mở băng để thêm `safeTop` iOS, hoặc chấp nhận HUD bị che |

Gợi ý của em: P1 + P2 trước (portal + casual + game bài, không giả lập) để lên TestFlight sớm;
P3 làm sau khi anh chốt danh sách core + nguồn ROM cho iOS.

### 6.4 Anh đã chốt (08/12/2026)

| # | Câu hỏi | Anh chốt | Làm theo |
|---|---|---|---|
| 1 | SNES + Genesis trên iOS | **giữ như Android** | `build_cores.sh` giữ đủ 5 core; rủi ro giấy phép (6.3) anh đã biết, không hỏi lại |
| 2 | Nguồn ROM | **giữ như Android** | iOS tải ROM qua `romBaseUrl` (RemoteConfig) như Android — P3 viết `RomDownloader` bản ObjC |
| 3 | Tải JS qua CDN | **có, như Android** | BootCdn + CdnUpdater chạy trên iOS như Android, không làm bản đóng gói riêng để nộp |
| 4 | Bundle id | **thử dùng chung, phát hành tách riêng** | xem dưới |
| 5 | Mở băng casual cho tai thỏ iOS | **tạm chưa mở** | game casual giữ nguyên; HUD có thể bị Dynamic Island che — ghi lại, làm khi anh mở băng |

**Bundle id (anh chốt 08/12):**
- **Bản thử: dùng chung `com.app.test.portrait`** — chung KV config + thư mục portal CDN với app test Android.
- **Bản phát hành: bundle id KHÁC package Android.** Lý do (anh): dùng chung thì bật review cho bản Android
  (cờ review trong KV) bản iOS cũng bị theo. Tách id = tách khoá KV, tách `cdn/portals/<id>/`, tách cờ review,
  bật/tắt từng nền tảng độc lập. Em gợi ý `<package Android>.ios` (ví dụ `nes.snes.gba.fcemulator.classic.ios`)
  — nhìn là biết cặp nào với app nào; chốt khi tạo app record App Store Connect.
- Hệ quả: đẩy portal phải chạy publish riêng cho id iOS (`publish-cdn.py portal --app <id iOS>`), config KV iOS là file
  riêng trong `cloudflare/configs/` (link cập nhật App Store, app key LevelPlay iOS, App Store id cho rate).
  `packageName()` (BootCdn) / `getPackageNameJS()` trên iOS trả bundle id nên tự trỏ đúng khoá, không phải sửa code.

---

## 7. Đợt 1 đã làm (07/12/2026) — và vì sao Android không đổi

| File | Thay đổi | Android |
|---|---|---|
| `src/Utils/NativeUtils.js` | thêm `_isIOS`, `_ios`; thêm nhánh iOS cho 13 hàm | mọi nhánh iOS đứng sau nhánh `OS_ANDROID` (`else if`) hoặc là `if (_isIOS())` đứng trước gác cũ → trên Android `_isIOS()` = false, đi đúng dòng cũ. Đã chạy giả lập node: danh sách lời gọi Java của bản cũ và bản mới **giống hệt** |
| `src/Extensions/RemoteConfig.js` | thêm 1 dòng `if (cc.sys.os === cc.sys.OS_IOS) return;` trước gác cũ | Android không vào dòng đó |
| `Classes/RgFileUtils.h` | thêm khối `#if IOS/MAC` gán tên | header Android tự rỗng ngoài Android; trên Android khối mới không biên dịch |
| `Classes/BootCdn.cpp` | thêm 2 khối `#elif IOS` | không đổi dòng Android nào |
| `cocos2d-x/cocos/platform/ios/CCApplication-ios.mm` | vá `applicationScreenSizeChanged`, `openURL` | file chỉ biên dịch cho iOS |
| `proj.ios_mac/ios/NativeUtilsIOS.{h,mm}` (mới), `RootViewController.mm`, `Info.plist` | cầu ObjC, xoay màn | chỉ iOS |
| `scripts/ios/build_cores.sh` (mới) | build 5 core → xcframework | — |

Kiểm: `node --check` NativeUtils.js + RemoteConfig.js; `bash -n` build_cores.sh. **Chưa** biên dịch ObjC/C++.

---

## 8. P2 đã làm (08/12/2026) — quảng cáo, ATT, thông báo, analytics, config iOS

**CHƯA build / chưa chạy** (không có Mac). API đối chiếu tài liệu LevelPlay iOS hiện hành (docs.unity.com/grow/levelplay/sdk/ios:
sdk-integration cập nhật 12/11/2026, interstitial 18/03/2026, rewarded 14/09/2026, banner 12/11/2026, Unity Ads guide 17/11/2026).

### 8.1 File

| File | Vai trò |
|---|---|
| `proj.ios_mac/ios/AdsIOS.{h,mm}` (mới) | bản iOS của `MyGameAds.java` + `IronSourceAds.java` + `BaseAds.java`: van tần suất (`firstFreePlays`, `minAdIntervalSeconds`, đếm lượt lưu `NSUserDefaults`), `pickGameAd`, chế độ test, interstitial / rewarded (`LPMInterstitialAd` / `LPMRewardedAd`), banner MỘT view suốt phiên (`LPMBannerAdView` 320x50, ẩn = `hidden` + `pauseAutoRefresh`), chặn bão `loadAd`, đồng hồ canh 45 s / 20 s, nhịp lùi 2→64 s (banner 2→16 s, 2 lượt trượt thì dựng view mới), người gác 20 s + phát hiện im lặng 90 s, nghe mạng (`NWPathMonitor`) + quay lại app → `onNetworkBack`. Gọi ngược JS đúng tên Java. Có hàm nhận block cho P3 (màn giả lập không có JS) |
| `proj.ios_mac/ios/RetentionIOS.{h,mm}` (mới) | bản iOS của `notification/*`: 5 mốc D1/D3/D7/D14/D30, khung 19:00–21:30 ngẫu nhiên, câu chữ chép nguyên văn; xin quyền lần đầu thoát game; bấm → `NativeUtils.openGameFromNotification` (JS chưa boot thì giữ lại). P3 gọi `recordGamePlayed:romName:` khi mở game giả lập |
| `proj.ios_mac/ios/NativeAnalyticsIOS.{h,mm}` (mới) | bản iOS của `NativeAnalytics.java` (PostHog `/batch/`, hàng chờ 30, khoá trong `NSUserDefaults`) |
| `proj.ios_mac/ios/PrivacyInfo.xcprivacy` (mới) | manifest của app (UserDefaults CA92.1, FileTimestamp C617.1, SystemBootTime 35F9.1; dữ liệu: tương tác, chẩn đoán, id do app sinh, vị trí thô — không theo dõi). SDK quảng cáo tự kèm manifest |
| `proj.ios_mac/Podfile` (mới) | IronSourceSDK 9.8.0.0 + IronSourceUnityAdsAdapter 5.14.0.0 |
| `proj.ios_mac/ios/Info.plist` | + ATT, SKAdNetworkItems (77: `su67r6k2v3` LevelPlay + 76 id danh sách chính thức Unity `skan.mz.unity3d.com/v3/partner/skadnetworks.plist.json` tải 07/12/2026), ATS, khoá `RGLevelPlay*` / `RGAppStoreId` rỗng |
| `proj.ios_mac/ios/AppController.mm` | + `[RetentionIOS install]` trước `return YES` |
| `proj.ios_mac/ios/NativeUtilsIOS.{h,mm}` | + `rgIosEvalJs` / `rgIosIsJsBootDone` (C++ dùng chung), `rateAppWithStoreId:` (link `https://apps.apple.com/app/id…?action=write-review`), xoay xong → `[AdsIOS relayoutBanner]`, `openPendingGameIfAny` → RetentionIOS |
| `src/Ads/MyGameAds.js` | + nhánh iOS cho cả 13 cửa native (9 hàm + 4 hàm banner), `MyGameAds._ios` (0–6 tham số) |
| `src/Extensions/RemoteConfig.js`, `src/Utils/CacheUtils.js` | + `buildFieldsIOS()` CHỈ nối khi `OS_IOS`; + `getForceUpdateUrlForIOS`, `getAppStoreIdIOS`; + 6 khoá cache `*_IOS_KEY` |
| `src/Utils/UIUtils.js` | `showForceUpdate`: trên iOS đổi link sang App Store |
| `src/Utils/NativeUtils.js` | `syncAnalytics` / `rateApp` nhánh iOS, `_iosCall`, `onGameExitIOS` (KHÔNG đụng nhánh giả lập) |
| `src/Analytics/Analytics.js` | `_syncNative` có nhánh iOS |
| `src/UI/GUIs.js` | `GuiRetroGames.backToGameMenu`: iOS gọi `NativeUtils.onGameExitIOS()` (xin quyền thông báo) |
| `scripts/ios/p2_sim_android_khong_doi.js` (mới) | giả lập node chứng minh Android không đổi (8.2) |

**Thứ tự init trên iOS**: splash → `MyGameAds.init()` → `loadRemoteData` (giá trị cache) → JS đẩy `configureAppKey:…` (config
`*IOS`, rỗng → Info.plist) + `setTestSuite:` + `loadRemoteData:…` → lượt đầu: **hộp ATT** (chờ app active) → `LevelPlay init`
(Test Suite: `setMetaData is_test_suite` TRƯỚC init, `launchTestSuite` SAU) → tạo rewarded + interstitial + dựng banner nếu màn
đang xin. Android init ở `AppActivity.onCreate` với khoá nướng trong Java; iOS cần config nên init muộn hơn một chút.

**Khác Android có chủ ý**: (1) banner neo theo vùng an toàn, chiều cao báo JS gồm cả phần vùng an toàn; (2) không có
`notif_shown` (iOS tự hiện thông báo cục bộ, không có code chạy lúc đó); (3) nội dung thông báo chốt lúc hẹn → ghi game
vừa chơi thì hẹn lại; (4) `adsTestMode` bơm xuống iOS cả true lẫn false (cầu ObjC thiếu hàm ném lỗi bắt được, không cần
trò `setTimeout` của bản Java); (5) chưa có app key iOS → không init, mọi cổng quảng cáo đóng, nút WATCH xám (trước P2
iOS "trao thưởng ngay" kiểu dựng thử).

**Chỗ CHƯA CHẮC** (kiểm trên Mac / máy thật): đơn vị px chiều cao banner; `use_frameworks! :linkage => :static` với
thư viện tĩnh cocos cũ; completion của `LevelPlay initWithRequest` chạy luồng nào (đã ép về main); cặp 5.14.0.0 ↔ 9.8.0.0
(xem changelog adapter); ATT gọi ngay sau becomeActive (đã trễ 0,5 s); `NWPathMonitor` không bắt được ca "DNS chết rồi sống"
như `NET_CAPABILITY_VALIDATED`; `SKStoreReviewController requestReviewInScene:` đã khai tử từ iOS 18 (vẫn chạy, thay bằng
API mới khi Apple gỡ).

### 8.2 Bằng chứng Android không đổi

Giả lập node (`scripts/ios/p2_sim_android_khong_doi.js`): nạp 7 file JS bản CŨ (git `ebdbedb6`) và bản MỚI với cùng một
`jsb.reflection` giả, chạy cùng kịch bản (init quảng cáo, config về kèm cả trường `*IOS`, 13 cửa quảng cáo, banner, chế độ
test bật/tắt, mua gỡ quảng cáo, popup bắt cập nhật, rate, analytics, boot, thoát game về menu). Android: **59 lời gọi,
popup, khoá localStorage, kết quả trả về — giống hệt** (bảng field vẫn 26, không ghi khoá `*_IOS_KEY` nào). iOS: mọi lời gọi
đi vào `AdsIOS` / `NativeUtilsIOS` / `NativeAnalyticsIOS` / `RetentionIOS`; cầu ObjC ném lỗi (thiếu lớp) thì mọi cửa trả
"không có quảng cáo" chứ không vỡ. `node --check` 7 file JS. Không đụng `proj.android/`, Java, gradle.

Chạy lại: `git show ebdbedb6:<file>` 7 file vào một thư mục `old/`, chép bản hiện tại vào `new/` (CacheUtils, NativeUtils,
UIUtils, MyGameAds, RemoteConfig, Analytics, GUIs), rồi `node scripts/ios/p2_sim_android_khong_doi.js old new`.

### 8.3 Mẫu config iOS (CHƯA đẩy KV — chỉ là mẫu)

Bản thử dùng chung `cloudflare/configs/com.app.test.portrait.json` với Android: chỉ cần THÊM các trường dưới (Android không
đọc trường `*IOS`). Bản phát hành (bundle id riêng, mục 6.4) là file riêng `cloudflare/configs/<bundle id iOS>.json`:
chép config Android rồi thêm / sửa:

```json
{
  "packageName": "<bundle id iOS>",
  "levelPlayAppKeyIOS": "<app key app iOS trên LevelPlay>",
  "levelPlayInterstitialIdIOS": "<ad unit interstitial iOS>",
  "levelPlayRewardedIdIOS": "<ad unit rewarded iOS>",
  "levelPlayBannerIdIOS": "<ad unit banner iOS>",
  "levelPlayTestSuiteIOS": false,
  "appStoreIdIOS": "<số App Store id, vd 6741234567>",
  "forceUpdate": false,
  "forceUpdateContent": "A new version is available. Please update to continue.",
  "forceUpdateUrlIOS": "https://apps.apple.com/app/id<App Store id>",
  "adsTestMode": false,
  "showBanner": true,
  "adsNetwork": 0,
  "adsType": 0,
  "firstFreePlays": 2,
  "minAdIntervalSeconds": 60
}
```

- `forceUpdateUrlIOS` trống → dựng từ `appStoreIdIOS`; cả hai trống → dùng `forceUpdateUrl` (link Play, chỉ để không mở chuỗi rỗng).
- Khoá LevelPlay đổi trong config chỉ ăn ở **lần mở app sau** (đã cache; SDK không init lại trong phiên). Có thể điền sẵn vào
  Info.plist (`RGLevelPlay*`) để bản build có quảng cáo ngay cả lần đầu mở app không mạng.
- Bản thử dùng chung: bật `forceUpdate` cho Android thì iOS cũng hiện popup — tách hẳn khi có bundle id riêng.

### 8.4 Anh cần chuẩn bị cho P2

| Việc | Ghi chú |
|---|---|
| Thêm app **iOS** trên LevelPlay | lấy **app key iOS** + tạo 3 ad unit (interstitial, rewarded, banner) → điền config (8.3) hoặc Info.plist |
| Unity Ads iOS | dashboard Unity: project có **Game ID iOS**; LevelPlay > SDK Networks > Unity Ads: bật bidder cho app iOS (auto-setup). Game ID nhập ở LevelPlay, **không** nằm trong code |
| App Store Connect | app record → **App Store id** (cho rate + link cập nhật); khai **App Privacy** khớp PrivacyInfo + SDK quảng cáo (Identifiers / Usage Data / Diagnostics; quảng cáo = tracking) |
| Câu chữ hộp ATT | đang để: "Your data will be used to show you more relevant ads and keep this app free." — sửa trong Info.plist nếu anh muốn |
| Lưu ý review | ATS `NSAllowsArbitraryLoads` = true theo khuyến nghị LevelPlay (Apple có thể hỏi lý do) |
