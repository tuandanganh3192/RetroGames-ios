#pragma once

#include "cocos2d.h"
#include "platform/android/CCFileUtils-android.h"
// Nhánh ios (07/12/2026) - CHỈ THÊM, dòng Android không đổi: header Android ở trên tự
// rỗng ngoài Android (#if CC_PLATFORM_ANDROID bên trong). Trên iOS/Mac gán tên
// FileUtilsAndroid cho FileUtilsApple để lớp dưới biên dịch nguyên văn. CHƯA build (chưa có Mac).
#if (CC_TARGET_PLATFORM == CC_PLATFORM_IOS || CC_TARGET_PLATFORM == CC_PLATFORM_MAC)
#if !defined(__OBJC__)
// RgFileUtils.cpp là C++ thuần: header Apple khai `setBundle(NSBundle*)` (hàm KHÔNG ảo, không đổi
// bố cục lớp) khi bật cờ này -> tắt riêng trong đơn vị C++ để khỏi lỗi "unknown type name NSBundle".
#undef CC_FILEUTILS_APPLE_ENABLE_OBJC
#define CC_FILEUTILS_APPLE_ENABLE_OBJC 0
#endif
#include "platform/apple/CCFileUtils-apple.h"
NS_CC_BEGIN
typedef FileUtilsApple FileUtilsAndroid;
NS_CC_END
#endif
#include <string>
#include <unordered_map>

/**
 * FileUtils của app: đọc được tài nguyên ĐÃ ĐÓNG GÓI (tools/jsc-protect/rgpack.py).
 *
 * 30/09/2026 (anh): giải nén APK ra xem được hết ảnh, và tên file .jsc nói rõ
 * app có tính năng gì. Nay lúc build, mọi file dưới src/ res/ script/ (+ main.jsc,
 * project.json, cdn-parts.json) đổi thành `a/<sha256(khoá + "\n" + tên)[:20]>.bin`,
 * và ảnh / plist / json được bọc "RGRS" + XXTEA. Lớp này là phía đọc:
 *
 *   - getPathForFilename: khi engine tìm "res/start/star.png" trong một search
 *     path, thử TÊN BĂM trước, rồi mới thử tên thật. Nhờ thử cả hai nên file
 *     chưa đóng gói (phần game trên CDN, bản Play còn tải tên thật) vẫn đọc được
 *     — đây là câu anh hỏi: APK có bộ đọc mới, CDN chưa mã hoá, vẫn chạy.
 *   - getContents: đọc xong thấy 4 byte đầu "RGRS" thì giải mã tại chỗ; không
 *     có dấu thì trả nguyên. Ảnh, plist, json, jsc (đã "RGJS" riêng), file tải
 *     về live/ — tất cả đi qua một cửa này.
 *   - fullPathFromRelativeFile: plist/fnt tìm ảnh cạnh nó theo THƯ MỤC của file
 *     gốc; file gốc giờ nằm ở a/ nên phải tra ngược ra tên thật rồi mới ghép.
 *
 * Mọi con số / quy tắc ở đây PHẢI KHỚP rgpack.py (hashedName, PACK_ROOTS,
 * PACK_FILES, SIGN_RES). Khoá lấy từ -DJSC_XXTEA_KEY, cùng khoá với .jsc.
 *
 * Cài bằng install() ở ĐẦU AppDelegate::applicationDidFinishLaunching, trước
 * BootSplash (đọc font + sao) và BootCdn (đọc seed). FileUtils::setDelegate
 * không gọi init(), nên install() tự gọi.
 */
class RgFileUtils : public cocos2d::FileUtilsAndroid
{
public:
    static void install();

    virtual cocos2d::FileUtils::Status getContents(const std::string& filename,
                                                   cocos2d::ResizableBuffer* buffer) override;
    virtual std::string fullPathFromRelativeFile(const std::string& filename,
                                                 const std::string& relativeFile) override;
    virtual void purgeCachedEntries() override;

protected:
    virtual std::string getPathForFilename(const std::string& filename,
                                           const std::string& resolutionDirectory,
                                           const std::string& searchPath) const override;

private:
    // đường dẫn thật (assets/a/xxx.bin, .../live/a/xxx.bin) -> tên logic.
    mutable std::unordered_map<std::string, std::string> _rgReverse;
};
