# cdn-seed/

Bản chụp của những gì đã đẩy lên CDN, được nướng vào APK.

Thư mục này **do máy sinh ra** — `cloudflare/publish-cdn.py` ghi vào đây sau mỗi
lần đẩy thành công. Đừng sửa tay.

```
cdn-seed/
  portal/
    manifest.json     bản manifest portal đang nằm trên CDN (version + list sha)
    manifest.etag     ETag R2 trả về cho chính file manifest.json đó
    state.json        {đường dẫn: sha256} — không dùng cho portal (xem dưới)
```

**`portal/`** — phần vỏ (main.js, project.json, mọi file trong jsList) do
`Classes/BootCdn.cpp` tải trước khi engine JS khởi động. C++ đọc
`portal/manifest.json` làm **baseline**: coi bản APK như một version portal, biết
nó "đã có" những file nào ở sha nào. Lần đầu mở app, file nào sha khớp seed nghĩa
là APK có sẵn — bỏ qua, search path rơi xuống `assets/`; chỉ file sha KHÁC seed
mới tải về `cdn/live/`. Không có seed thì `live/` rỗng bị hiểu là "máy trắng tay"
nên tải lại **trọn** gói vỏ dù APK đã chứa y hệt (x2 dung lượng). BootCdn chỉ đọc
`manifest.json` (đủ cả version lẫn list sha); `state.json` chỉ dùng cho guard `--check-seed`
lúc build (so sha nguồn với seed), portal lúc chạy không đọc.

**`games/`** — chỉ có ở bản app có game chủ (`GameUtils.MAIN_GAME_SCENE`), đúng một
thư mục cho game đó. Game chủ là game cloud nhưng gradle vẫn nướng mã + ảnh vào APK, seed
khai "APK đang giữ bản CDN version N": lần đầu mở chỉ một lượt 304, bản mới chỉ tải file
có sha khác. Ghi bằng `publish-cdn.py game <Tên> --seed-from-cdn` (lấy manifest + ETag
đang live qua worker, nguồn phải khớp từng sha); gradle chặn build khi thiếu seed hoặc
seed lệch nguồn (`--check-seed`). Các game khác vẫn như cũ: 9 game pixel nướng trong APK
**không đi qua CDN** (`launchJSGame` đi đường tắt, `publish-cdn.py` từ chối game không
khai `cloud`), game cloud không có mã trong APK nên không có gì để seed.

Vì thế seed chỉ có tác dụng nếu **build lại APK sau khi đẩy**. Đẩy lên CDN rồi
build APK từ commit cũ hơn thì máy mới cài sẽ tải lại phần chênh — vẫn chạy đúng,
chỉ tốn băng thông.
