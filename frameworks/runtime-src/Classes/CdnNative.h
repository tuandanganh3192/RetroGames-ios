#pragma once

#include "jsapi.h"

/**
 * Bộ tải native cho phần game (src/Boot/CdnUpdater.js), khai ra JS dưới tên
 * `jsb.cdnNative`. Có từ APK 12/2026.
 *
 * Vì sao: đường JS băm SHA-256 thuần JS trên luồng chính (~0,8 KB/ms trên
 * BlueStacks), nên tải một game 10 MB hoặc giật đều cả lượt, hoặc phải chia nhỏ
 * tới mức chậm gấp mấy lần. Ở đây đọc mảnh, băm, cắt, ghi file đều chạy trên MỘT
 * luồng nền; luồng chính chỉ nhận một callback mỗi việc.
 *
 * Hợp đồng với JS (giữ ổn định — CdnUpdater.js dò bằng typeof + version):
 *
 *   jsb.cdnNative.version                    số nguyên, hiện là 1
 *
 *   jsb.cdnNative.unpack(chunkPath, chunkSize, stagingDir, filesJson, cb)
 *       filesJson = '[{"path","offset","size","sha256"}, ...]' (đúng thứ tự cần cắt)
 *       Đọc cả file mảnh, kiểm độ dài = chunkSize, rồi lần lượt từng mục: băm
 *       vùng [offset, offset+size), lệch sha thì DỪNG; khớp thì ghi
 *       stagingDir + path + ".tmp" rồi đổi tên thành stagingDir + path.
 *       cb(code, msg, doneCount) trên luồng cocos:
 *         0 xong hết; 1 dữ liệu hỏng (độ dài / sha lệch); 2 ghi đĩa hỏng;
 *         3 không làm được (tham số sai, JSON hỏng...) — JS rơi về đường JS.
 *       doneCount = số mục ĐẦU danh sách đã nằm đúng chỗ, kể cả khi code != 0.
 *
 *   jsb.cdnNative.writeVerified(uint8array, sha256, path, cb)
 *       Chép byte NGAY lúc gọi (JS được phép vứt mảng sau đó), băm trên luồng nền,
 *       khớp thì ghi path (ghi thẳng, bên gọi tự lo .tmp / đổi tên).
 *       cb(code, msg): 0 ok, 1 sha lệch, 2 ghi hỏng, 3 tham số sai.
 *
 * Không có gì ở đây gọi sang Java. Luồng nền không bao giờ chạm vào đối tượng JS:
 * callback được giữ trong một bảng trên luồng cocos, luồng nền chỉ mang số hiệu.
 */
void register_cdn_native(JSContext* cx, JS::HandleObject global);
