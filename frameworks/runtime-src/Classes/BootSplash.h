#pragma once

#include <string>

/**
 * Màn splash vẽ tay bằng C++, chạy TRƯỚC khi engine JS nạp `main.js`.
 *
 * Vì sao phải có: từ khi BootCdn tải bản cập nhật trước `runScript("main.js")`,
 * có một quãng vài trăm mili giây tới vài giây mà JS chưa hề chạy. Không vẽ gì
 * vào đó thì người dùng nhìn màn hình đen — và trên máy yếu, mạng rác, quãng đen
 * đó dài đủ để tưởng app treo.
 *
 * 30/09 (anh duyệt demo): màn này là "SÂN KHẤU TRỐNG CÓ ĐÈN" của màn splash JS.
 * Nó CHỌN bộ mẫu cho cả lần mở (hue, hoạ tiết, seed đặt sao) rồi vẽ đúng cái
 * nền mà `GuiSplash.js` sẽ vẽ lại: gradient tối, hoạ tiết mờ, vòng sáng tại chỗ
 * icon sẽ hạ, 16 ngôi sao nhấp nháy, dòng trạng thái + thanh mảnh ở đáy. Bộ mẫu
 * đi sang JS qua `themeJs()` (nối vào `var __boot=...` ở BootCdn.finish). Cùng
 * hue, cùng seed -> nền và sao trùng từng pixel, lúc JS đè scene lên không có cú
 * nháy nào; icon bay vào ở màn JS (7 kiểu), chữ đáy đổi CHECKING UPDATES ->
 * LOADING là mốc duy nhất báo sang giai đoạn hai.
 *
 * MỌI CON SỐ Ở ĐÂY PHẢI KHỚP `GuiSplash.js` (pickTheme / buildScene): đổi một
 * bên là phải đổi bên kia, không thì lộ mối nối.
 *
 * Đây KHÔNG phải bản thay thế cho `GuiSplash.js`. Màn JS vẫn chạy sau và vẫn giữ
 * 3.5 giây của nó (thời gian đó là để remote config kịp về, xem GuiSplash).
 * Màn này chỉ lấp quãng trước đó, nên nó KHÔNG có thời gian sống tối thiểu —
 * xong việc là biến, và `main.js` gọi `runScene` đè lên.
 *
 * KHÔNG VẼ LOGO Ở ĐÂY. Bản đầu có dựng `start/splash_icon.png` và kết quả là
 * người dùng thấy logo đứng yên một lúc rồi `GuiSplash.js` thả đúng cái logo đó
 * rơi từ trên xuống. Thương hiệu là việc của màn JS.
 */
namespace BootSplash {

/** Dựng và cho chạy ngay. Gọi nhiều lần cũng chỉ dựng một lần. */
void show();

/** ratio trong [0,1]. Số âm thì ẩn thanh — dùng lúc còn đang hỏi manifest. */
void setProgress(float ratio);

/**
 * Dòng chữ ở đáy. Chuỗi rỗng = trạng thái chờ: tự xoay các câu "CHECKING
 * UPDATES..." mỗi 1,4 s. Có chữ thì hiện đúng chữ đó (đang tải: "DOWNLOADING x/y").
 */
void setNote(const std::string& text);

/**
 * Bộ mẫu đã chọn, dạng JS object literal `{hue:123.4,pattern:'dots',seed:98765}`
 * để nối vào `var __boot=...`. Khung đứng (portal dọc) thì là `{rp:3,bg:'r,g,b;r,g,b;r,g,b;r,g,b'}`:
 * chỉ số bộ màu trong RP.THEMES + bốn màu nền gradient đã vẽ (23/10, splash kẹo — RP.splashBg trong
 * GUIsPortrait.js). Chưa show() thì trả chuỗi rỗng.
 */
std::string themeJs();

}   // namespace BootSplash
