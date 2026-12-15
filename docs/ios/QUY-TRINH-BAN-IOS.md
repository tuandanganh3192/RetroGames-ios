# Quy trình làm một bản app iOS (tương tự quy trình clone Android)

> Viết 09/12/2026 theo yêu cầu anh: "viết cho tôi quy trình làm bản ios (tương tự bản android), lần lượt các bước
> suggest bundleID, sku,...". Bản Android: `docs/KE-HOACH-CLONE.md` + `docs/HUONG-DAN-VAN-HANH.md` mục 5.
>
> Cách chạy: làm TỪNG BƯỚC, hết mỗi bước in checklist ☑/☐ + việc đã làm, chờ anh duyệt rồi sang bước sau.
> Ký hiệu: 🟢 Claude tự làm · 🟡 Claude điền sau khi anh đưa giá trị từ dashboard · 🔴 anh làm / thao tác ra ngoài
> (luôn hỏi trước: đẩy GitHub, chạy Xcode Cloud, gọi API App Store Connect có ghi).

---

## 1. Nguyên tắc

1. **Mỗi bản iOS một danh tính riêng:** bundle ID, SKU, tên store, app LevelPlay, gói IAP, website — không dùng chung
   với app khác. Bundle ID **khác** package Android (thêm đuôi `.ios`), để cờ review / config hai bên không đè nhau.
2. **Nền code:** bản đầu tiên của mỗi app tách từ nhánh `ios-lite-no-games` (chỉ Thư viện tự nhập game + game Free,
   có ads + Premium + analytics + thông báo, KHÔNG remote config, link CDN để trống). Sau khi được duyệt mới cân nhắc
   lên bản đủ (nhánh `ios`). Vì vậy **tên, icon, bundle, SKU KHÔNG mang chữ "lite"**.
   **KHÔNG sửa trên nhánh `ios-lite-no-games`** (anh 09/12): luôn tạo nhánh app mới từ nó, mọi thay đổi của app (kể cả
   tài liệu này) nằm trên nhánh app.
3. **Nhánh git:** `ios-<bundle id>` (gạch nối, KHÔNG `ios/…` vì đã có nhánh `ios`) trong repo Retrogames (worktree `E:/workspace/scratch-mh/ios-<tên ngắn>`), đẩy lên
   GitHub RetroGames-ios dưới **cùng tên nhánh** bằng `scripts/ios/export_snapshot.sh` (bản chụp, không lịch sử).
   Xong mỗi lần chụp: `git -C E:/workspace/scratch-mh/ios-export checkout -f main`.
4. **Khoá XXTEA giữ nguyên** (như Android §1.1) — là secret `RG_JSC_XXTEA_KEY` của Xcode Cloud, không vào git.
5. **Xcode Cloud miễn phí 25 giờ / tháng:** chỉ build khi anh bảo, báo trước số phút ước tính (~25–30 phút / lần).
   Build xong tự gắn vào nhóm TestFlight nội bộ của app (API) rồi mới báo anh.
6. **Lần review đầu là quan trọng nhất** (bị trả về thì các lần sau lâu): làm đủ checklist §4 trước khi bấm Submit.

---

## 2. Bảng các bước

| Bước | Việc | Ai | Claude làm gì / anh cần đưa gì |
|---|---|---|---|
| 1 | **Bundle ID** | 🟢 gợi ý → anh chọn | Gợi ý 5 bundle (§3.1). Chốt rồi: tạo nhánh `ios-<bundle>`, đăng ký bundle qua API (`POST /v1/bundleIds`, platform IOS) + bật capability **In-App Purchase**. KHÔNG đổi được sau khi có app trên store. |
| 1b | **Rà bundle cũ** | 🟢 | Sửa mọi chỗ chạy thật: `scripts/ios/setup_xcodeproj.rb` (`PRODUCT_BUNDLE_IDENTIFIER`), `ci_scripts/rg_ci_common.sh` (`RG_BUNDLE_ID`), `src/Utils/NativeUtils.js` (`getPackageNameJS` nhánh iOS), `project.pbxproj` (sinh lại trên Mac). Chạy `git grep -n "<bundle cũ>"` in danh sách đã sửa / cố ý bỏ qua. |
| 2 | **Tên app trên App Store** (≤ 30 ký tự) + **phụ đề** (≤ 30) | 🟢 gợi ý → anh chọn | Gợi ý tên KHÔNG trùng app đang có (kiểm bằng iTunes Search API), không chứa tên hãng (Nintendo / Sega / Sony / NES / GBA / PSP…), không chữ "lite". |
| 2b | **Tên dưới icon** (`CFBundleDisplayName`, nên ≤ 12 ký tự để không bị cắt) | 🟢 hỏi | Ghi vào `ci_post_clone.sh` (`RG_DISPLAY_NAME` mặc định) — biến môi trường workflow Xcode Cloud ghi đè được. |
| 3 | **SKU** | 🟢 gợi ý | Mã nội bộ, chỉ anh thấy, không đổi được, duy nhất trong tài khoản. Quy ước: `RG-IOS-<TÊN NGẮN>-<YYYYMMDD>` (vd `RG-IOS-RETRONEST-20261209`). |
| 4 | **Phiên bản** | 🟢 | Marketing version `1.0` (`RG_MARKETING_VERSION` trong workflow, mặc định Info.plist), build number = `CI_BUILD_NUMBER` của Xcode Cloud (tự tăng). |
| 5 | **Ngôn ngữ chính / danh mục / giá** | 🟢 hỏi | Mặc định English (U.S.), Games › Arcade (phụ Entertainment), Free, mọi vùng (175). |
| 6 | **Tạo app trên App Store Connect** | 🔴 anh | API không tạo được app. Anh vào App Store Connect › Apps › (+) New App: Platform iOS, Name (bước 2), Primary Language, Bundle ID (bước 1), SKU (bước 3), User Access: Full. Xong báo em **App Store ID** (số `68…` ở App Information › Apple ID; Claude đọc lại qua API để kiểm). Có ID thì em ghi ngay, cả hai chỗ (ID không bao giờ đổi): (1) khoá `RGAppStoreId` trong `proj.ios_mac/ios/Info.plist` của nhánh app — bản lite không có config chỉ đọc được chỗ này; (2) config KV `<bundle>` nếu app có config: `appStoreIdIOS` + `forceUpdateUrlIOS` = `https://apps.apple.com/app/id<ID>`. Nút RATE ưu tiên KV, trống mới đọc Info.plist; cả hai trống thì rơi xuống hộp hệ thống SKStoreReviewController (Apple tự quyết hiện hay không, TestFlight không bao giờ hiện). Link cập nhật chỉ đọc KV. |
| 7 | **Icon** | 🟢 Codex → anh duyệt | Codex vẽ 3–5 mẫu (xin phép trước) → anh chọn → 1024×1024 PNG **không alpha** + cắt đủ cỡ `AppIcon.appiconset` (iPhone; iPad nếu bật). Không hình máy / logo của hãng, không lá bài nếu app không có game bài. Màn loading / LaunchScreen đổi theo. |
| 8 | **Website + Privacy + Terms + Support** | 🟢 + 🔴 deploy | Website theo TÀI KHOẢN (như Android, memory to-store-package-website-terms). Privacy nêu: quảng cáo + IDFA (có ATT), analytics ẩn danh, thông báo cục bộ, IAP do Apple xử lý, xoá dữ liệu, email. Terms dùng EULA chuẩn Apple (link) hoặc trang `/terms`. `app-ads.txt` ở gốc domain. Deploy Cloudflare Pages (hỏi trước). Ghi `PRIVACY_POLICY_URL` (GameUtils.js) + `premiumPrivacyUrlIOS` (LiteConfig.js). |
| 9 | **Unity Ads + LevelPlay (iOS)** | 🔴 anh → 🟡 | Tạo **Unity Ads trước** (project iOS → Game ID), rồi LevelPlay: thêm app iOS (cùng bundle; app chưa lên store thì chọn "not live"), nối Unity, tạo 3 ad unit (Interstitial / Rewarded / Banner). Anh đưa App Key + 3 ad unit ID → em ghi `src/Boot/LiteConfig.js` (`levelPlay*IOS`). Soát ad unit đúng thuộc App Key (memory appkey-levelplay). |
| 10 | **Gói Premium (IAP)** | 🔴 anh (Claude dẫn) / 🟢 API được phần nào làm qua API | Subscription Group "Premium"; 3 gói auto-renew `<bundle>.premium.weekly` $3.99 / `.monthly` $9.99 / `.yearly` $34.99 + Introductory Offer Free 3 ngày (chỉ năm), 175 vùng; tên hiển thị + mô tả "Remove all banner and video ads."; **ảnh review màn mua** (chụp Simulator) — thiếu là MISSING_METADATA. Paid Apps Agreement phải ACTIVE (đã có). |
| 11 | **Xcode Cloud workflow** | 🔴 anh (Claude dẫn) | ASC › app › Xcode Cloud › Create Workflow: repo RetroGames-ios, nhánh `ios-<bundle>`, Start Condition **Manual**, Action Archive iOS + TestFlight Internal, môi trường Xcode mới nhất; Env: `RG_JSC_XXTEA_KEY` (secret), `RG_DISPLAY_NAME`, `RG_MARKETING_VERSION`. Tạo nhóm TestFlight nội bộ, thêm anh. |
| 12 | **Build TestFlight** | 🟢 (hỏi trước) | `start_build.py` → `watch_build.py` → gắn build vào nhóm nội bộ → kiểm GET builds → báo anh. Lần CI đầu của nhánh: soát log `ci_post_clone` (pod install, khoá, core). |
| 13 | **Thử máy thật** | 🔴 anh + 🟢 | Checklist §4.2 trên iPhone thật qua TestFlight (có mục nút RATE). Lỗi → sửa trên nhánh → build lại (hỏi). |
| 14 | **Ảnh store** | 🟢 | 6 ảnh 1290×2796 (6.9") theo memory anh-store-phai-wow: nền / chữ / hình nổi Codex + màn chụp THẬT của đúng bản build (có nút GO PREMIUM…), chỉ game homebrew. iPad bật thì thêm 2064×2752. |
| 15 | **Hồ sơ store HTML** | 🟢 | `ho-so-store-ios-<bundle>.html`: bundle + nút chép đầu tờ; tên / phụ đề / promo / mô tả (có đoạn điều khoản gia hạn + EULA + Privacy + câu miễn trừ thương hiệu) / keywords ≤100 không tên hãng / URL / App Privacy (bảng) / Age rating / Review Notes / các bước IAP. Bản mẫu: `scratch-mh/ios-store/listing_lite.html`. |
| 16 | **Nộp duyệt** | 🔴 anh | Điền theo hồ sơ, chọn build, tick 3 gói IAP vào phiên bản, Version Release = **Manual**, Submit. Theo dõi trạng thái qua API, có tin Apple thì soạn trả lời. |
| 17 | **release_note** | 🟢 | Ghi mọi lựa chọn đã chốt vào memory + `docs/ios/APPS.md` (bảng các app iOS: bundle, SKU, app id, nhánh, LevelPlay key, website). |

---

## 3. Gợi ý mặc định

### 3.1 Bundle ID (bước 1)
Dạng `<package Android>.ios` nếu app là bản iOS của một app Android có sẵn; app mới thì `com.<studio>.<tên>.ios` —
chữ thường, chỉ `a-z 0-9 .`. Bundle KHÔNG hiện cho người dùng (chứa "nes.snes" vẫn được) nhưng tên / phụ đề / từ khoá thì không.

### 3.2 SKU (bước 3)
`RG-IOS-<TÊN NGẮN IN HOA>-<YYYYMMDD>`. Chỉ để anh tra trong báo cáo doanh thu; không ảnh hưởng gì khác.

### 3.3 Giá trị cố định đã chốt (không hỏi lại)
- Team ID `A485RX38HE`; thiết bị: **chỉ iPhone** cho lần nộp đầu (`TARGETED_DEVICE_FAMILY = 1`).
- Giá Premium $3.99 / $9.99 / $34.99 (trial 3 ngày gói năm); DSA EU: "not a trader".
- Release thủ công; giá Free; mọi vùng.

---

## 4. Checklist trước khi nộp (lần review đầu)

### 4.1 Luật Apple hay bị trả về với app giả lập + ads + thuê bao
- [ ] **2.5.2 / 4.7:** không tải code / game: JS + core nằm trong gói, link CDN trống, không tải ROM; core PS1 `DYNAREC=0` (không JIT).
- [ ] **5.2.1 / 2.3.7:** tên, phụ đề, keywords, icon, ảnh KHÔNG có tên / hình máy của hãng; mô tả có câu "not affiliated with Nintendo, Sega or Sony"; ảnh chỉ dùng game homebrew kèm sẵn (giấy phép ở Credits).
- [ ] **2.3.1:** không ghi "No Ads" khi có quảng cáo; không hứa "download games".
- [ ] **3.1.2:** màn mua có tên gói, kỳ hạn, giá đầy đủ (giá trả tiền là giá to nhất), dòng dùng thử "then $X/year", Restore, Terms (EULA) + Privacy bấm được; mô tả store có link EULA + Privacy; 3 gói IAP nộp CÙNG bản build.
- [ ] **2.5.18:** có lối **báo cáo quảng cáo** (Settings › Report an Ad).
- [ ] **5.1.1 / 5.1.2:** Privacy Policy nêu đủ; ATT có chuỗi giải thích rõ; App Privacy khai đủ phần SDK quảng cáo + analytics; `PrivacyInfo.xcprivacy` khai data + API lý do.
- [ ] **2.1:** không màn trống / giá "…" (gói IAP phải ACTIVE + Paid Apps Agreement), mọi link chạy, không crash offline / IPv6.
- [ ] **4.2 / 4.3:** app có giá trị riêng (Thư viện, Wi-Fi Transfer, game Free) — Review Notes nói rõ.
- [ ] Info.plist: `NSLocalNetworkUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSUserTrackingUsageDescription`, `ITSAppUsesNonExemptEncryption = false`.
- [ ] Review Notes: cách nhập game (3 cách) + link một tệp homebrew mẫu + vị trí Premium / Restore / Manage + ghi rõ không có code / game tải về.

### 4.2 Thử trên máy thật (TestFlight)
- [ ] Mở app lần đầu: loading → hỏi ATT → Thư viện; không hỏi thông báo ở loading.
- [ ] Nhập game: Files, Open In / AirDrop, Wi-Fi Transfer (máy tính cùng mạng) — .zip, file trùng, file lạ.
- [ ] Chơi game Free + game tự nhập; menu tạm dừng (Remove Ads / Resume / Restart / Save & exit); ô lưu; xoay máy.
- [ ] Quảng cáo: interstitial / banner / rewarded hiện, đóng được; bật Premium sandbox → hết quảng cáo; Restore; Manage.
- [ ] Thoát game lần đầu → hỏi quyền thông báo; bấm thông báo mở đúng game.
- [ ] Settings: Privacy, Credits, Report an Ad, Go Premium / Restore chạy.
- [ ] Nút RATE (popup đánh giá sau 2 lượt chơi): bấm OK mở trang viết đánh giá của ĐÚNG app (`apps.apple.com/app/id<ID>?action=write-review`); không mở gì = thiếu App Store ID (bước 6).
- [ ] Chế độ máy bay: Thư viện + game vẫn chạy.

---

## 5. Theo dõi các app iOS
Bảng các app iOS (bundle, SKU, app id, nhánh, LevelPlay, website, trạng thái) ở `docs/ios/APPS.md`.
