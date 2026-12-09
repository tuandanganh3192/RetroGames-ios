# P3 — Frontend giả lập iOS (nhánh `ios-p3`)

Bắt đầu 08/12/2026. Thay vai **LibretroDroid + module touchinput + phần Java tự viết** bên Android
(`LibretroGameActivity`, `CoreRegistry`, `RomDownloader/Extractor/Store`, `RomDownloadManager`,
`RomUrlProvider`, `SaveStateStore`, `SaveCrashGuard`) bằng **một** frontend libretro dùng chung cho
5 core: NES `fceumm`, SNES `snes9x`, GBA `mgba`, Genesis `genesis_plus_gx`, PS1 `pcsx_rearmed`
(anh chốt giữ đủ 5 hệ, ROM tải qua `romBaseUrl`, JS qua CDN — KE-HOACH-IOS.md mục 6.4).

**Trạng thái:** lõi C **đã biên dịch và chạy thật** trên Windows với bản Windows của cả 5 core
(mục 4). Lớp ObjC **chưa biên dịch** (máy không có Mac/Xcode) — viết theo API iOS 13+, đã soát tay.

---

## 1. Kiến trúc

```
JS (NativeUtils.js, GUIs.js)                       — không đổi hành vi Android
  │ jsb.reflection "NativeUtilsIOS" openGame:romName: / isSystemAvailable: / isRomReady:romName:
  │                                 cancelRomDownload:romName: / setRomBaseUrl:
  ▼
NativeUtilsIOS.mm ──► emulator/RGEmulatorBridge.mm   (vai AppActivity.openGame/backToGameMenu)
                         ├─ ROM chưa có ─► RGRomDownloadManager.m (NSURLSession, hàng đợi 1+2)
                         │                   └─ gọi ngược NativeUtils.onRomDownload{Progress,Waiting,Done,Failed}
                         └─ ROM có ──────► RGEmulatorViewController.m (màn ngang, toàn màn hình)
                                              ├─ luồng giả lập (NSThread): rg_session_run_frame theo fps core
                                              ├─ RGFrameView.m   Metal (MTKView) dán texture RGBA, giữ tỉ lệ
                                              ├─ RGAudioOutput.m AudioUnit RemoteIO kéo từ vòng đệm
                                              ├─ RGGamePadView.m pad cảm ứng (bố cục touchinput Android)
                                              └─ RGGameControllerInput.m tay cầm GameController.framework
                                                     │
emulator/core/  (C thuần, KHÔNG phụ thuộc nền tảng, test được trên Windows)
  rg_core      nạp core qua bảng hàm: dlopen (<core>.framework trong gói app) / LoadLibrary (test)
               + macro RG_CORE_BIND_STATIC(api, prefix_) nếu sau này link tĩnh có tiền tố
  rg_session   environment (pixel format, system/save dir, option, bitmask, log, perf...),
               video/audio/input callback, nạp SRAM+state sau khung đầu, lưu lúc thoát, SaveCrashGuard
  rg_video     0RGB1555 / RGB565 / XRGB8888 -> RGBA8888 + bộ đệm ba tầng không khoá
  rg_audio     vòng đệm SPSC không khoá + resample tuyến tính + nắn tỉ lệ ±0,5 % theo độ đầy
  rg_input     mặt nạ retropad nguyên tử theo (cổng, nguồn: cảm ứng nút / cảm ứng hướng / tay cầm)
  rg_options   option core: mặc định của core (như Android) + ghi đè theo hệ (PS1 tắt dynarec)
  rg_save      SaveStateStore + SaveCrashGuard (cùng tên file, cùng bậc bỏ state -> bỏ SRAM)
  rg_rom       RomStore + RomExtractor + URL (URLEncoder) + requiredBytes + dọn .part
  rg_zip       đọc zip (stored/deflate, kiểm CRC) bằng zlib — iOS: libz.tbd
  rg_systems   bảng hệ máy (CoreRegistry + bảng đuôi ROM + đuôi server)
  rg_fileio    ghi nguyên tử .part + fsync + rename
```

**Cách nạp core:** `scripts/ios/build_cores.sh` ra `<core>.xcframework` (mỗi core một
`<core>.framework`, Embed & Sign) — nên frontend dùng `dlopen` file
`Frameworks/<core>.framework/<core>` (iOS cho phép dlopen framework nằm sẵn trong gói, ký cùng app).
Nếu sau này đổi sang link tĩnh với tiền tố ký hiệu, chỉ đổi 1 dòng ở `RGEmulatorViewController.emuMain`
thành `RG_CORE_BIND_STATIC(&_api, fceumm_)` — phần còn lại không biết core nạp kiểu nào.

**Luồng:** chính (UI + vẽ Metal + chạm) · giả lập (mọi lời gọi core, nhịp `mach_absolute_time` theo
fps core) · âm thanh (AudioUnit render callback, chỉ `rg_audio_pull`, không khoá/không cấp phát).
Mọi hàm `rg_session_*` chỉ chạy ở luồng giả lập (VC đẩy việc qua hàng `runOnEmu:`).

## 2. Tương ứng Android → iOS

| Android | iOS | Ghi chú |
|---|---|---|
| `CoreRegistry` (5 hệ, x86 ẩn PS1) | `rg_systems.c`, `RGEmulatorPaths.coreBinaryForSystem` | `isSystemAvailable` = framework có thật trong gói. Không có ca x86/BlueStacks |
| `RomStore` (`.len`, xoá ROM cụt) | `rg_rom_is_ready / rg_rom_resolve` | cùng luật `findExisting` ("Mario Bros" ≠ "Mario Bros. 3.nes") |
| `RomExtractor` (2 lượt, bỏ `__MACOSX`) | `rg_rom_unzip_into` | đuôi chữ thường ở lượt 1, giữ đuôi gốc ở lượt 2, `.part` rồi đổi tên |
| `RomDownloader` (Content-Length, ×2 chỗ trống + 16 MB, `.chd` trần) | `RGRomDownloadManager.m` + `rg_rom_url / rg_rom_required_bytes` | URL mã hoá y `URLEncoder`+`%20` (đã test) |
| `RomDownloadManager` (MAX_QUEUE 3, mã lỗi 0–3, WAITING) | `RGRomDownloadManager.m` | cùng tên hàm JS, cùng mã lý do |
| `RomUrlProvider` | `setRomBaseUrl:` + `RGRomDefaultBaseUrl` | JS: `RemoteConfig._pushRomBaseUrlToNative` thêm nhánh iOS |
| `SaveStateStore` / `SaveCrashGuard` | `rg_save.c` | file `<rom>.state/.srm/.loading/.fails` trong `states/<hệ>/` |
| `LibretroGameActivity` | `RGEmulatorViewController.m` + `rg_session.c` | mốc 1/6…6/6, nạp save sau khung đầu (state thử 10 lần cách ~200 ms), 10 s không ra khung -> đóng, lưu khi thoát chỉ khi đã nạp xong |
| menu bánh răng (Resume / Restart+hỏi lại / Save and exit) | `UIAlertController` | cùng câu chữ strings.xml |
| touchinput `GameBoyPad/SNESPad/GBA/Genesis/PSX` | `RGGamePadView.m` | cùng bố cục %, cùng vector drawable + màu; NES dùng pad GB như Android |
| LibretroDroid ánh xạ phím (theo tên), dpad `round()` | `rg_input.c` | Genesis A/B/C = retro Y/B/A như Android |
| `AppActivity.returningFromGame -> backToGameMenu` | `RGEmulatorBridge.emulatorDidClose` | kèm chạy lại cocos (`applicationWillEnterForeground`) |
| quảng cáo bấm Start / sau Restart | `RGEmulatorAdsHook.h` (P2 viết lớp `RGEmulatorAds`) | chưa có lớp -> không quảng cáo |
| `RetentionScheduler.recordGamePlayed` | thông báo `RGEmulatorGameRequested` | P2 nghe |

**Khác Android có chủ ý:** iOS lưu cả lúc **xuống nền** (iOS giết app ở nền không báo) — an toàn vì
`rg_session_persist` tự bỏ qua khi save cũ chưa nạp xong (đúng cái bẫy "quảng cáo ghi đè save" bên
Android). Tay cầm thật ánh xạ theo tên (A→A) như Android, không theo vị trí.

## 3. File (nhánh `ios-p3`)

Lõi C — `frameworks/runtime-src/proj.ios_mac/ios/emulator/core/`:

| File | Dòng |
|---|---|
| `libretro.h` (bản gốc libretro-common, **giấy phép MIT**, giữ nguyên đầu file) | 10164 |
| `rg_core.h/.c` | 93 + 110 |
| `rg_session.h/.c` | 109 + 685 |
| `rg_video.h/.c` | 63 + 134 |
| `rg_audio.h/.c` | 60 + 158 |
| `rg_input.h/.c` | 46 + 55 |
| `rg_options.h/.c` | 44 + 160 |
| `rg_fileio.h/.c` | 44 + 159 |
| `rg_save.h/.c` | 50 + 105 |
| `rg_rom.h/.c` | 69 + 320 |
| `rg_zip.h/.c` | 45 + 178 |
| `rg_systems.h/.c` | 46 + 48 |
| `test/rg_harness.c` (KHÔNG đưa vào Xcode) | 539 |
| `test/build_win.sh`, `test/run_all_win.sh`, `test/make_test_assets.py` | 26 + 32 + 96 |

Lớp iOS — `frameworks/runtime-src/proj.ios_mac/ios/emulator/` (tất cả `-fobjc-arc`):

| File | Dòng | Vai |
|---|---|---|
| `RGEmulatorBridge.h/.mm` (ObjC++, gọi cocos) | 36 + 144 | openGame / isSystemAvailable / isRomReady / cancel / setRomBaseUrl, dừng-chạy cocos, evalJS |
| `RGEmulatorViewController.h/.m` | 24 + 594 | màn chơi, luồng giả lập, vòng đời, menu, quảng cáo |
| `RGFrameView.h/.m` | 33 + 150 | Metal (shader biên dịch lúc chạy, 3 texture xoay vòng) |
| `RGAudioOutput.h/.m` | 30 + 121 | AudioUnit RemoteIO + AVAudioSession Ambient |
| `RGGamePadView.h/.m` | 38 + 635 | pad cảm ứng 5 bố cục |
| `RGGameControllerInput.h/.m` | 17 + 84 | GCController |
| `RGRomDownloadManager.h/.m` | 35 + 350 | tải ROM |
| `RGEmulatorPaths.h/.m` | 29 + 70 | thư mục (Application Support/emulator, roms loại khỏi iCloud) |
| `RGEmulatorAdsHook.h` | 24 | protocol cho P2 |

Sửa file cũ (chỉ nhánh iOS, Android không đổi):

| File | Sửa |
|---|---|
| `ios/NativeUtilsIOS.h/.mm` | 4 stub P3 chuyển tiếp sang `RGEmulatorBridge`; thêm `setRomBaseUrl:` |
| `src/Extensions/RemoteConfig.js` | trong `if (OS_IOS)` có sẵn: đẩy `romBaseUrl` qua `NativeUtils._ios(null,"setRomBaseUrl:",…)` rồi `return` (Android không vào nhánh này) |
| `src/Utils/NativeUtils.js` | chỉ sửa chú thích 2 nhánh iOS |

`node --check` cả 2 file JS: đạt.

## 4. Kiểm trên Windows (số đo thật, 08/12/2026)

Máy không có clang/gcc/MSVC sẵn → tải **w64devkit 2.12.0 (gcc 16.2.0)** + **zlib 1.3.1** (mã nguồn)
vào `E:/workspace/scratch-mh/ios-p3-test/` (không commit). Core: bản nightly Windows x86_64 từ
buildbot.libretro.com. ROM: chỉ ROM test tự do — blargg `instr_test-v5/official_only.nes`,
`apu_test.nes` (repo nes-test-roms), PeterLemon `CPUADC.sfc` / `CPUADD.exe` (PS-X EXE),
jsmolka `gba-tests` `sram.gba` / `arm.gba` (MIT), ROM Mega Drive **tự viết** (vài lệnh 68000: bật hình,
tô nền đỏ, ghi 2 byte SRAM) — `make_test_assets.py`. ROM NES được bật cờ pin trong header để fceumm
mở SRAM (ROM test ghi kết quả vào $6000).

Chạy: `T=E:/workspace/scratch-mh/ios-p3-test bash test/build_win.sh && T=… bash test/run_all_win.sh`.
Lõi C biên dịch sạch với `-Wall -Wextra` (cả `-std=gnu99` và `c11`); header include được từ C++.

**Unit (không cần core): 64/64 đạt** — đổi màu 3 định dạng + pitch, bộ đệm ba tầng, resample
32040→48000 (tỉ lệ đo 1,5055, đích 1,4981, chênh do nắn đầy vòng), tràn/cạn vòng đệm, 8 hướng dpad,
nhả tay cầm không nhả nút cảm ứng, option mặc định/ghi đè, ghi nguyên tử + từ chối rỗng, SaveCrashGuard
đủ 4 bậc (OK → bỏ state → bỏ hết → im; abort giữ bộ đếm), URL (`Super%20Mario%20World%20%28USA%29%20%5B%21%5D.zip`,
`'`→`%27`, `#`→`%23`, UTF-8), findExisting, dấu `.len` khớp/lệch/xoá, 5 ca zip (ảnh bìa trước + `__MACOSX`
+ đuôi hoa, không khớp đuôi → entry đầu, stored, **CRC sai bị từ chối không để file**, zip rỗng).

**Core (mỗi dòng: chạy N khung không màn hình qua đúng `rg_session`, rồi save state, persist, mở phiên 2
trên CÙNG ảnh core — không FreeLibrary, giống iOS dlclose không gỡ):**

| Hệ / ROM | Khung | Tốc độ (PC) | Khung cuối | Tiếng | State | Nạp lại state → +120 khung | SRAM → file | Phiên 2 tự nạp save |
|---|---|---|---|---|---|---|---|---|
| NES fceumm / instr_test (pin) | 6000 | 4408 khung/s (73× thực) | 256×224, chữ "All 16 tests passed" | 47997 mẫu/s | 22004 B, nạp 0,02 ms | hash KHỚP | 8192 B (`.srm` chứa "All 16 tests passed") | KHỚP |
| NES fceumm / apu_test | 3000 | 4001/s | 256×224 có chữ | **17425 mẫu khác 0** | 22004 B | KHỚP | (không pin) | KHỚP |
| SNES snes9x / CPUADC | 1800 | 2373/s (39×) | 256×224, bảng PASS nền xanh | 32055/s (core 32040 Hz) | 823407 B, 0,57 ms | KHỚP | không có SRAM | KHỚP |
| GBA mgba / sram.gba | 1800 | 4614/s (77×) | 240×160 "All tests passed" | 65505/s | 430144 B | KHỚP | 32768 B (12 B dữ liệu) | KHỚP |
| GBA mgba / arm.gba | 1800 | 4640/s | 240×160 | 65505/s | 528448 B | KHỚP | 131072 B | KHỚP |
| Genesis GPGX / ROM tự viết | 1800 | 2630/s (44×) | 256×224 đỏ kín | 44100/s, 3700 mẫu khác 0 | 1036288 B | KHỚP | 4 B = `?? 5A ?? A5` đúng byte ROM ghi | KHỚP |
| PS1 pcsx_rearmed / CPUADD.exe (HLE, không BIOS, dynarec ép tắt) | 1200 | 267/s (4,5×) | 320×240 bảng kết quả PASS | 44097/s | 4456448 B, 0,99 ms | KHỚP | thẻ nhớ 131072 B | KHỚP |

Tất cả: **0 lỗi**. Ảnh khung cuối đã xuất PPM và xem bằng mắt (`shots/all.png` trong thư mục test):
đúng màu (SNES nền lam, Genesis đỏ, PS1 nhãn đỏ/lục) — tức chuyển 0RGB1555/RGB565/XRGB8888 đúng.
Kết quả *bên trong* ROM test (vd arm.gba "Failed test 522", apu_test "Failed #2") là độ chính xác của
core, không phải frontend.

## 5. Chưa kiểm được (không có Mac / máy iOS)

- **Toàn bộ ObjC**: chưa biên dịch lần nào. Đã soát tay chữ ký API (MetalKit, AudioUnit, NSURLSession
  delegate, GameController, UIAlertController, iOS 16 `requestGeometryUpdate`).
- Nạp core bằng `dlopen` trên iOS thật + ký framework; core build bằng `build_cores.sh` (chưa chạy).
- Hiệu năng trên iPhone: số ở mục 4 là PC x86-64; PS1 interpreter trên A12/A13 phải đo lại.
- Chạm thật (đa chạm, trượt ngón giữa B/A), vẽ pad trên màn tai thỏ / Dynamic Island, xoay dọc → ngang → dọc.
- Âm thanh thật (độ trễ, rè khi CPU nặng), tương tác `AVAudioSession` với AudioEngine của cocos.
- Tải ROM thật qua `romBaseUrl` (URL/giải nén/`.len` đã test bằng C; phần NSURLSession chưa).
- Input vào core: đường `input_state` / `JOYPAD_MASK` chưa có ROM test nào đọc phím trong harness.
- `pcsx_rearmed` trên iOS: log Windows có `psxMap: tried to map @80000000 … Memory map is sub-par` —
  trên iOS mmap địa chỉ cố định càng khó; phải xem core build `DYNAREC=0` có chạy ổn không.

## 6. Việc cần làm trên Mac

1. Chạy `scripts/ios/build_cores.sh`, kéo 5 `build/ios-cores/out/<core>.xcframework` vào target
   `ClientJS-mobile` → **Embed & Sign**. Kiểm `Frameworks/<core>.framework/<core>` có trong .app.
2. Thêm vào target (Compile Sources):
   - `ios/emulator/core/*.c` (**không** thêm `core/test/`); C Language Dialect = **gnu11** (cần `<stdatomic.h>`).
   - `ios/emulator/*.m` và `RGEmulatorBridge.mm` — đặt Compiler Flags **`-fobjc-arc`** cho từng file
     (project cũ không bật ARC; file có `#error` nếu quên).
   - Header: `NativeUtilsIOS.h` được import bằng tên trần từ `ios/emulator/` — nếu Xcode không tìm thấy,
     thêm `$(SRCROOT)/ios` vào Header Search Paths.
3. Link: `Metal`, `MetalKit`, `AudioToolbox`, `AVFoundation`, `GameController`, **`libz.tbd`** (rg_zip).
4. `Info.plist`: đã có chiều ngang (đợt 1). `romBaseUrl` mặc định là https nên không cần ngoại lệ ATS;
   nếu config đổi sang http phải thêm `NSAppTransportSecurity`. Không cần background mode.
5. `PrivacyInfo.xcprivacy` (P2 đang làm): thêm lý do **E174.1** (đọc dung lượng trống —
   `NSURLVolumeAvailableCapacityForImportantUsageKey` trước khi tải ROM) và **C617.1** (stat file).
6. Chạy thử theo thứ tự: tab NES hiện (isSystemAvailable) → bấm game chưa tải (thấy 0%…100%, WAITING khi
   bấm 2–3 game) → mở game → pad, tiếng, menu bánh răng → Save and exit → mở lại phải về đúng chỗ →
   xuống nền giữa ván, giết app, mở lại → đúng chỗ → huỷ tải giữa chừng → máy đầy (lỗi 2).
7. Đo FPS từng hệ (log `RGEmu:`), nhất là PS1 trên máy A12/A13.
8. Nếu `dlclose` + `dlopen` lại cùng core (mở game thứ hai cùng hệ) làm core hỏng: core không chịu nổi
   `retro_deinit` → `retro_init` trên cùng ảnh. Harness Windows đã thử đúng ca này cho cả 5 core: đạt.

## 7. Điểm chưa chắc / cần anh biết

- Tên lớp quảng cáo P2 phải là `RGEmulatorAds` theo `RGEmulatorAdsHook.h` (P3 không đụng file Ads).
  Analytics native (emulator_pause_menu, rom_download_ok/fail, save_crash_recovered_*) chưa có trên iOS.
- Menu tạm dừng dùng `UIAlertController` chuẩn iOS (Android là bảng tự vẽ). Nếu anh muốn giống hệt bảng
  Android thì cần mockup/asset — chưa làm.
- Khi màn chơi mở, cocos được dừng bằng `applicationDidEnterBackground` (như Android AppActivity bị che);
  về foreground giữa ván, AppController chạy lại cocos rồi màn chơi dừng lại ngay → JS nhận `game_on_show`
  rồi `game_on_hide` sát nhau (Android không có cặp này).
- Tải ROM dùng phiên NSURLSession thường: app xuống nền lâu thì lượt tải hỏng (JS nhận lỗi 0, bấm lại).
- Giấy phép: `libretro.h` MIT (giữ nguyên). Không chép code Delta/DeltaCore (AGPL), RetroArch (GPLv3) hay
  LibretroDroid (GPLv3) — chỉ đối chiếu *hành vi* bản Android đang dùng (ánh xạ phím, thư mục).
  Pad vẽ lại từ chính vector drawable trong repo (`proj.android/touchinput`, Apache-2.0 gốc Lemuroid →
  bản repo đã sửa), không có ảnh pad PNG nào để dùng lại.
