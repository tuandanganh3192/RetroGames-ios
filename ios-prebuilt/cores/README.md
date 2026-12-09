# Core libretro iOS dựng sẵn (lát máy thật arm64)

Dùng cho Xcode Cloud (`ci_scripts/ci_post_clone.sh`, `RG_CORES=auto|prebuilt`): chép vào `build/ios-cores/fw/<core>/device/`,
pha "Embed libretro cores" nhúng + ký. Không dùng cho Simulator.

Dựng 08/12/2026 trên Mac (Xcode 15.1, SDK iOS 17.2, `-target arm64-apple-ios13.0`):
`WORK=~/rg-ios/ci-work/ios-cores FETCH=0 JOBS=2 bash scripts/ios/build_cores.sh` — cùng mã nguồn bản Simulator.

| Core | Commit nguồn | Giấy phép |
|---|---|---|
| fceumm | libretro/libretro-fceumm `fb919fb` | GPLv2 |
| snes9x | libretro/snes9x `f79edac` | Snes9x (phi thương mại) |
| mgba | libretro/mgba `1cf9aba` (CMake BUILD_LIBRETRO) | MPL-2.0 |
| genesis_plus_gx | libretro/Genesis-Plus-GX `51348f6` | riêng (phi thương mại) |
| pcsx_rearmed | libretro/pcsx_rearmed `7392607` (DYNAREC=0) | GPLv2 |

Toàn văn giấy phép: `LICENSES/`. Dựng lại: chạy lệnh trên rồi chép `fw/<core>/device/<core>.framework` + `out/LICENSES/` vào đây.
