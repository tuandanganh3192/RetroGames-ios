#pragma once

#include <functional>
#include <string>

/**
 * Cổng cập nhật động, chạy TRƯỚC `runScript("main.js")`.
 *
 * Thiết kế đầy đủ:
 * docs/superpowers/specs/2026-08-24-boot-cpp-cdn-toan-phan-design.md
 *
 * Vì sao phải là C++ chứ không phải JS: mục tiêu là sửa được BẤT KỲ file nào,
 * kể cả `main.js`, `project.json` và mọi file trong `jsList`. Những file đó
 * engine đọc xong trước khi dòng JS đầu tiên chạy, nên không có đoạn JS nào
 * đứng đủ sớm để thay chúng. Chỗ duy nhất còn sớm hơn là đây.
 *
 * Vì sao chèn được vào giữa `runScript("script/jsb_boot.js")` và
 * `runScript("main.js")` mà không phải trước cả hai: `jsb_boot.js` KHÔNG đọc
 * `project.json` lúc nạp — `_loadConfig()` (jsb_boot.js:1795) chỉ chạy khi
 * `cc.game.run()` được gọi, mà lệnh đó nằm trong `main.js`. Nên chỉ mỗi
 * `main.js` phải đợi.
 *
 * `begin()` KHÔNG chặn. Nó dựng splash C++, bắn request, rồi trả quyền về cho
 * vòng lặp game. Callback chạy trên GL thread khi mọi việc xong, hoặc khi hết
 * giờ — và luôn được gọi ĐÚNG MỘT LẦN. Mất mạng, CDN chết, manifest hỏng,
 * sha256 lệch: tất cả đều dẫn tới "vào app bằng bản đang có". Không có đường
 * nào từ đây làm app không mở được.
 */
namespace BootCdn {

/**
 * @param onReady  nhận một đoạn JS khai biến `__boot` — bên gọi `evalString`
 *                 nó rồi mới `runScript("main.js")`. Truyền qua chuỗi thay vì
 *                 gọi thẳng ScriptingCore để file này không phải kéo theo cả
 *                 tầng js-bindings.
 */
typedef std::function<void(const std::string& bootJs)> ReadyCallback;

void begin(const ReadyCallback& onReady);

/**
 * sha256 dạng hex của một chuỗi. Dùng lại bộ SHA-256 viết tay trong BootCdn.cpp
 * (không đụng openssl — xem ghi chú Android.mk) cho RgFileUtils tính tên băm.
 */
std::string sha256Hex(const std::string& s);

/**
 * Như trên nhưng cho một vùng byte, không chép. An toàn gọi từ luồng bất kỳ
 * (không đụng trạng thái chung) — CdnNative.cpp băm trên luồng nền bằng hàm này.
 */
std::string sha256HexBuf(const unsigned char* data, size_t len);

}   // namespace BootCdn
