#include "RgFileUtils.h"
#include "BootCdn.h"
#include "xxtea/xxtea.h"

#include <cstdlib>
#include <cstring>

#ifndef JSC_XXTEA_KEY
#define JSC_XXTEA_KEY ""
#endif

USING_NS_CC;

namespace {

const char kSign[4] = { 'R', 'G', 'R', 'S' };

// PHẢI KHỚP rgpack.py: PACK_ROOTS / PACK_FILES.
const char* kPackRoots[] = { "src/", "res/", "script/" };
const char* kPackFiles[] = { "main.js", "main.jsc", "project.json", "cdn-parts.json" };
// Gốc đã biết trong assets — tên KHÔNG bắt đầu bằng một trong số này (ví dụ
// "start/star.png", dựa vào search path "res") thì thử thêm "res/" + tên.
const char* kKnownTops[] = { "src/", "res/", "script/", "a/", "cdn-seed/", "iads/",
                             "ad-viewer/", "dexopt/", "config.json" };

bool startsWith(const std::string& s, const char* p)
{
    const size_t n = ::strlen(p);
    return s.size() >= n && s.compare(0, n, p) == 0;
}

bool shouldPack(const std::string& rel)
{
    for (const char* r : kPackRoots) if (startsWith(rel, r)) return true;
    for (const char* f : kPackFiles) if (rel == f) return true;
    return false;
}

bool hasKnownTop(const std::string& rel)
{
    for (const char* t : kKnownTops) if (startsWith(rel, t)) return true;
    for (const char* f : kPackFiles) if (rel == f) return true;
    return false;
}

/** PHẢI KHỚP rgpack.hashed_name: "a/" + sha256(khoá + "\n" + tên)[:20] + ".bin". */
std::string hashedName(const std::string& rel)
{
    static const std::string key(JSC_XXTEA_KEY);
    return "a/" + BootCdn::sha256Hex(key + "\n" + rel).substr(0, 20) + ".bin";
}

}   // namespace

void RgFileUtils::install()
{
    RgFileUtils* fu = new RgFileUtils();
    fu->init();
#if (CC_TARGET_PLATFORM == CC_PLATFORM_IOS)
    // Nhánh ios 08/12 (Android không biên dịch khối này): Documents/ hiện trong app Tệp (Thư viện game:
    // UIFileSharingEnabled) -> dữ liệu cocos (jsb.sqlite, games/ CDN...) dời sang Library/Application Support/cocos/.
    extern std::string rgIosCocosWritablePath();
    const std::string rgW = rgIosCocosWritablePath();
    if (!rgW.empty()) fu->setWritablePath(rgW);
#endif
    FileUtils::setDelegate(fu);
}

std::string RgFileUtils::getPathForFilename(const std::string& filename,
                                            const std::string& resolutionDirectory,
                                            const std::string& searchPath) const
{
    // Tên băm trước, tên thật sau. Miss tên băm là chuyện thường (bản debug
    // không đóng gói, phần game trên CDN chưa băm) nên không log gì.
    std::string cand;
    if (shouldPack(filename))
        cand = hashedName(filename);
    else if (!hasKnownTop(filename))
        cand = hashedName("res/" + filename);

    if (!cand.empty())
    {
        const std::string p = FileUtils::getPathForFilename(cand, resolutionDirectory, searchPath);
        if (!p.empty())
        {
            _rgReverse[p] = filename;
            return p;
        }
    }
    return FileUtils::getPathForFilename(filename, resolutionDirectory, searchPath);
}

FileUtils::Status RgFileUtils::getContents(const std::string& filename, ResizableBuffer* buffer)
{
    // ResizableBuffer không có size(): đọc vào chuỗi tạm rồi mới chép sang.
    // Tốn một lần chép, không đáng kể so với giải mã PNG phía sau.
    std::string raw;
    ResizableBufferAdapter<std::string> tmp(&raw);
    const Status st = FileUtilsAndroid::getContents(filename, &tmp);
    if (st != Status::OK)
        return st;

    const unsigned char* p = reinterpret_cast<const unsigned char*>(raw.data());
    const size_t n = raw.size();
    if (n >= sizeof(kSign) && ::memcmp(p, kSign, sizeof(kSign)) == 0)
    {
        static const char key[] = JSC_XXTEA_KEY;
        const xxtea_long keyLen = static_cast<xxtea_long>(sizeof(key) - 1);
        if (keyLen == 0)
        {
            CCLOG("RgFileUtils: %s da ma hoa nhung .so build khong co JSC_XXTEA_KEY", filename.c_str());
            return Status::ReadFailed;
        }
        xxtea_long outLen = 0;
        unsigned char* out = xxtea_decrypt(const_cast<unsigned char*>(p) + sizeof(kSign),
                                           static_cast<xxtea_long>(n - sizeof(kSign)),
                                           reinterpret_cast<unsigned char*>(const_cast<char*>(key)),
                                           keyLen, &outLen);
        if (!out)
        {
            CCLOG("RgFileUtils: giai ma truot %s (khoa lech?)", filename.c_str());
            return Status::ReadFailed;
        }
        buffer->resize(outLen);
        if (outLen) ::memcpy(buffer->buffer(), out, outLen);
        ::free(out);
        return Status::OK;
    }

    buffer->resize(n);
    if (n) ::memcpy(buffer->buffer(), p, n);
    return Status::OK;
}

std::string RgFileUtils::fullPathFromRelativeFile(const std::string& filename,
                                                  const std::string& relativeFile)
{
    auto it = _rgReverse.find(relativeFile);
    return FileUtils::fullPathFromRelativeFile(filename,
                                               it != _rgReverse.end() ? it->second : relativeFile);
}

void RgFileUtils::purgeCachedEntries()
{
    FileUtilsAndroid::purgeCachedEntries();
    _rgReverse.clear();
}
