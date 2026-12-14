#include "BootCdn.h"
#include "BootSplash.h"

#include "cocos2d.h"
#include "network/CCDownloader.h"
#include "json/document.h"

#include <chrono>
#include <set>
#include <dirent.h>
#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include <map>
#include <vector>
#include <time.h>

#include "xxtea/xxtea.h"

// Khoá giải mã manifest — CÙNG khoá với .jsc và ảnh (RgFileUtils.cpp). Build không truyền
// khoá thì rỗng: chỉ đọc được manifest dạng thường, manifest đã mã hoá coi như hỏng.
#ifndef JSC_XXTEA_KEY
#define JSC_XXTEA_KEY ""
#endif

#if (CC_TARGET_PLATFORM == CC_PLATFORM_ANDROID)
#include "platform/android/jni/JniHelper.h"
#elif (CC_TARGET_PLATFORM == CC_PLATFORM_IOS)
// Bundle id của app iOS - định nghĩa trong proj.ios_mac/ios/NativeUtilsIOS.mm (nhánh ios,
// CHƯA build được: chưa có Mac). Dùng làm tên thư mục portal trên CDN như packageName Android.
std::string rgIosBundleId();
#endif

USING_NS_CC;

namespace {

// ════════════════════════════════════════════════════════════════════
// HẰNG SỐ
// ════════════════════════════════════════════════════════════════════

const char* kBaseUrl = "https://games.staticbucket.workers.dev/cdn";

// Manifest chỉ vài KB. 4 giây là quá rộng cho nó ở mạng bình thường, và là mức
// người dùng chấp nhận được ở mạng rác trước khi app tự bỏ cuộc.
const int kManifestTimeoutSec = 4;

// Một blob là một file .jsc vài chục KB hoặc một ảnh vài trăm KB.
const int kBlobTimeoutSec = 10;

// Số blob bay cùng lúc. Tải tuần tự thì mỗi file tốn ~0,4–0,75 s chỉ để chờ
// Worker trả lời (đo 09/11/2026: gần như toàn là thời gian chờ byte đầu, file
// 2 KB hay 190 KB như nhau), nên trần cũ 20 s chỉ đủ ~25–30 file — bản cập nhật
// 84 file phải mở app ba lần mới về đủ (anh gặp 09/11). Sáu lượt cùng lúc như
// bộ tải game JS (CdnUpdater.BLOB_PARALLEL).
const int kBlobParallel = 6;

// Đồng hồ chết đo theo IM LẶNG chứ không theo tổng thời gian: còn byte về là
// còn tải, chỉ bỏ cuộc khi kStallSec giây liền không nhận thêm byte nào (mạng
// rớt thật). Bỏ cuộc thì vào app bằng bản đang có; phần đã tải nằm lại trong
// staging/ và lần mở sau tải tiếp chứ không làm lại.
const float kStallSec = 10.0f;

// Trần cứng cho CẢ quá trình — lưới cuối cho mạng nhỏ giọt (byte vẫn về nhưng
// quá chậm), để không kẹt mãi ở splash.
const float kHardDeadlineSec = 90.0f;
// Manifest portal chưa về một byte nào sau bấy nhiêu giây (máy bay / DNS treo: socket
// timeout của loopj không tính DNS, mà loopj còn tự thử lại ~7,5 s) -> vào app ngay bằng
// bản đang có, không ngồi đủ kStallSec. Có byte về (mạng chậm thật) thì đợi như cũ.
// Anh 02/12: mất mạng thì app phải mở nhanh (trước: ~13 s chậm hơn lúc có mạng).
// Mạng 2G/3G rất kém có thể không kịp về byte đầu (DNS + connect + TLS) trong hạn
// ngắn: lần mở NGAY SAU một lần hết hạn (đếm lẻ trong <cdn>/MFMISS) được hạn dài, có
// byte về là xoá đếm — máy mất mạng hẳn thì xen kẽ ngắn / dài (máy bay thật: loopj báo
// lỗi ~7,5 s nên lần "dài" cũng chỉ ~7,5 s), máy mạng kém vẫn cập nhật được vỏ sau
// 1-2 lần mở (review 02/12).
const float kManifestDeadlineSec     = 6.0f;
const float kManifestDeadlineLongSec = 15.0f;
// Lần "hạn dài": hạn im lặng socket của manifest cũng nới (connect + TLS chậm), không
// thì cửa sổ 15 s chỉ giúp được DNS chậm (review 02/12, Q4).
const int   kManifestTimeoutLongSec  = 12;

// Nhịp kiểm đồng hồ chết.
const float kWatchTickSec = 0.25f;

// Một blob hỏng (lỗi mạng, cắt giữa chừng, sha lệch) được thử lại bấy nhiêu lần,
// cách nhau kBlobRetryWaitSec, rồi mới bỏ cuộc cả lượt. Trước 12/2026 một blob
// rụng là vào app ngay bằng bản cũ — mạng chập chờn thì phải mở app vài lần mới
// về đủ một bản cập nhật (anh than 02/12). Quỹ CHUNG kBlobRetryTotal cho cả lần mở
// app: mạng chết hẳn thì sáu blob đang bay cùng rụng, không được thành sáu lần chờ.
// Thử lại KHÔNG lùi đồng hồ im lặng (kStallSec): chỉ byte thật mới lùi, mạng treo
// thì splash vẫn bỏ sau ~10 s như cũ.
const int   kBlobRetry        = 2;
const int   kBlobRetryTotal   = 4;
const float kBlobRetryWaitSec = 1.5f;

const char* kDeadlineKey = "BootCdn::deadline";

/**
 * Bao nhiêu lần mở app không tới được menu thì vứt bản đã tải.
 *
 * Đây là lưới an toàn cuối cùng của cả cơ chế. Bản trên CDN che được cả
 * `main.js` lẫn chính đoạn code đi tải bản vá, nên một lần đẩy sai làm app chết
 * là chết vĩnh viễn — thứ dùng để sửa cũng nằm trong bản hỏng. C++ phải tự gác,
 * không nhờ JS được.
 *
 * Là 2 chứ không phải 1 vì người dùng tắt app giữa splash để lại dấu vết y hệt
 * lúc sập thật. Một lần là quá nhạy, sẽ vứt cả những bản hoàn toàn lành.
 */
const int kMaxBootFail = 2;

// ════════════════════════════════════════════════════════════════════
// TRẠNG THÁI
// ════════════════════════════════════════════════════════════════════

struct Entry
{
    std::string path;
    std::string sha256;
    long        size;
};

std::string g_root;      // "<writable>/cdn/"
std::string g_live;      // "<writable>/cdn/live"      (không có gạch cuối)
std::string g_staging;   // "<writable>/cdn/staging"   (không có gạch cuối)
std::string g_remote;    // "portals/<packageName>"

BootCdn::ReadyCallback g_onReady;
bool g_finished = false;

// Hai downloader chứ không một, vì `DownloaderHints::timeoutInSeconds` gắn với
// downloader chứ không gắn với từng task. Manifest phải bỏ cuộc sau 4 giây (nó
// nằm chắn đường vào app), còn blob thì được 10 giây (nó to hơn nhiều lần).
// Dựng cả hai ngay từ đầu: đổi downloader giữa chừng nghĩa là huỷ một đối tượng
// trong lúc đang chạy callback của chính nó.
std::shared_ptr<network::Downloader> g_dlManifest;
std::shared_ptr<network::Downloader> g_dlBlob;

std::vector<Entry> g_manifest;   // toàn bộ file của bản mới
std::vector<size_t> g_need;      // chỉ số trong g_manifest còn phải tải
size_t g_next = 0;               // vị trí trong g_need của blob kế tiếp sẽ phát
size_t g_done = 0;               // số blob đã về, kiểm băm và ghi xong
int g_active = 0;                // số blob đang bay
std::vector<float> g_frac;       // theo vị trí trong g_need: phần đã tải (0..1) của blob đang bay
std::vector<char> g_got;         // theo vị trí trong g_need: 1 = đã ghi xong (chặn callback lặp)
std::vector<char> g_tries;       // theo vị trí trong g_need: số lần đã thử lại
int g_retryLeft = kBlobRetryTotal; // quỹ thử lại chung của lần mở app này
std::vector<double> g_sentAt;    // theo vị trí trong g_need: lúc phát task gần nhất (giây, đồng hồ đơn điệu)

double nowSec()
{
    return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}
int g_faultLeft = 0;             // móc test (chỉ gói test): giả sha lệch cho bấy nhiêu blob đầu

float g_idleSec = 0;             // số giây liền không nhận thêm byte nào
float g_elapsedSec = 0;          // tổng số giây từ lúc bắt đầu hỏi manifest
bool g_manifestAny = false;      // manifest đã về byte nào chưa (progress hoặc xong)
int g_mfMiss = 0;                // số lần mở liên tiếp hết hạn manifest (file <cdn>/MFMISS)
float g_mfDeadline = kManifestDeadlineSec;

std::string mfMissPath()
{
    return g_root + "MFMISS";
}

bool writeText(const std::string& path, const std::string& text);   // định nghĩa ở dưới

// Ghi đếm "lần hết hạn manifest" kế tiếp. Kẹp để không bao giờ tràn số; giữ chẵn / lẻ
// xen kẽ (1000 -> 1).
void mfMissBump()
{
    const int next = g_mfMiss >= 1000 ? 1 : g_mfMiss + 1;
    char buf[16];
    ::snprintf(buf, sizeof(buf), "%d", next);
    writeText(mfMissPath(), buf);
}

// Manifest đã có byte về: lần mở sau lại dùng hạn ngắn.
void manifestAlive()
{
    g_manifestAny = true;
    if (g_mfMiss > 0)
    {
        g_mfMiss = 0;
        writeText(mfMissPath(), "0");
    }
}

std::string g_manifestText;
int g_newVersion  = 0;
int g_liveVersion = 0;

// Seed nướng trong APK: chính là manifest của bản portal mà gói APK này build ra.
// Coi bản APK NHƯ MỘT VERSION PORTAL — version nền + list sha lấy luôn từ manifest
// đó (mảng files). Nhờ nó, lần đầu mở app không tải lại trọn gói: file nào sha
// khớp seed nghĩa là APK đã có sẵn, bỏ qua, search path rơi xuống assets/. Chỉ
// file sha KHÁC seed mới tải về live/.
//
// Vì sao so bằng seed chứ không băm file .jsc trong assets/: .jsc trong APK
// biên dịch bằng đường dẫn tuyệt đối nên khác byte (khác sha) với blob cùng
// nguồn trên CDN; băm ra sẽ luôn "lệch" và tải lại tất. Seed ghi đúng sha-blob
// CDN mà bản APK tương đương, nên so khớp được.
std::map<std::string, std::string> g_seedState;   // đường dẫn -> sha256 (blob CDN)
int g_seedVersion = 0;
bool g_useLive = false;
bool g_livePaths = false;        // live/ đang nằm trong search path (installSearchPaths / removeSearchPaths)

// Cây live/ THƯA: chỉ chứa file khác seed của APK ĐÃ DỰNG nó, phần còn lại rơi xuống
// assets/ của APK ĐANG chạy. Đổi APK (lên bản store mới, cài đè bản khác giữ dữ liệu)
// mà live/ ở lại thì những file "dựa vào seed" lấy từ seed MỚI — khác nội dung là cây
// lẫn (02/12: cài đè old_1111 lên cây do APK v7 dựng -> 103 file chạy bản cũ, lưới mất
// 6 ô). Nên cây ghi lại seed nó dựng theo (live/.cdnmeta/seed = sha256 của manifest seed)
// và mỗi lần mở app so với seed APK đang chạy (checkLiveSeed).
std::string g_seedId;            // sha256 của cdn-seed/portal/manifest.json trong APK, "noseed" nếu không có
bool g_resync = false;           // live/ lệch seed APK này: không dùng, onManifest dựng lại cây
const char* g_seedNote = "";     // kết quả đối chiếu, báo JS qua __boot.seedChk (chỉ để đo / soi)
int g_seedMiss = 0;              // số file live/ dựa vào seed mà seed APK này khác (-1: không đọc được manifest live)
int g_seedUs = 0;                // thời gian băm seed + đối chiếu, micro giây

// ════════════════════════════════════════════════════════════════════
// TIỆN ÍCH HỆ THỐNG TỆP
// ════════════════════════════════════════════════════════════════════

std::string noSlash(const std::string& p)
{
    if (p.size() > 1 && p[p.size() - 1] == '/')
        return p.substr(0, p.size() - 1);
    return p;
}

bool pathExists(const std::string& p)
{
    struct stat st;
    return ::stat(noSlash(p).c_str(), &st) == 0;
}

bool isDir(const std::string& p)
{
    struct stat st;
    if (::stat(noSlash(p).c_str(), &st) != 0)
        return false;
    return S_ISDIR(st.st_mode);
}

/**
 * `rm -rf` tự viết. KHÔNG dùng `FileUtils::removeDirectory` được.
 *
 * Bản Android của nó (CCFileUtils.cpp:1353) gọi `system("rm -r ...")` rồi coi
 * `system(...) >= 0` là thành công. Phép kiểm đó chỉ hỏi shell có chạy được
 * không chứ không hỏi `rm` có xoá được gì không — shell không tìm thấy `rm` vẫn
 * trả 127, vẫn >= 0, vẫn báo "xong". Thêm nữa nhiều ROM chặn app fork/exec.
 * Ở đây xoá hụt nghĩa là bản cũ ở lại vĩnh viễn và bản mới không bao giờ vào
 * được, nên không đánh cược vào nó.
 */
bool removeTree(const std::string& path)
{
    const std::string p = noSlash(path);

    struct stat st;
    if (::lstat(p.c_str(), &st) != 0)
        return true;   // không có sẵn thì coi như đã xoá xong

    if (!S_ISDIR(st.st_mode))
        return ::unlink(p.c_str()) == 0;

    DIR* d = ::opendir(p.c_str());
    if (!d)
        return false;

    bool ok = true;
    struct dirent* e;
    while ((e = ::readdir(d)) != NULL)
    {
        if (::strcmp(e->d_name, ".") == 0 || ::strcmp(e->d_name, "..") == 0)
            continue;
        if (!removeTree(p + "/" + e->d_name))
            ok = false;
    }
    ::closedir(d);

    if (!ok)
        return false;
    return ::rmdir(p.c_str()) == 0;
}

/**
 * Bỏ cây live/: ĐỔI TÊN sang live.old rồi mới xoá. Bị giết giữa chừng thì live/ hoặc còn
 * nguyên (chưa đổi tên) hoặc không còn — không bao giờ là một cây xoá dở vẫn mang tên
 * live/ (review vòng 15, THẤP 2: removeTree có thể xoá .cdnmeta/version trước, lần mở
 * sau thấy version 0 rồi vẫn dùng phần còn lại). Đổi tên hỏng thì xoá tại chỗ như cũ.
 */
void dropLive(const std::string& root, const std::string& live)
{
    const std::string old = noSlash(root + "live.old");
    removeTree(old);
    if (::rename(live.c_str(), old.c_str()) == 0)
        removeTree(old);
    else
        removeTree(live);
}

/**
 * Xoá mọi file dưới `dir` mà đường dẫn tương đối (so với gốc staging/) KHÔNG nằm
 * trong `keep`, trừ TARGET / TARGETSEED ở gốc. Thư mục rỗng thì xoá luôn (rmdir hỏng = còn file,
 * bỏ qua). Dùng khi staging/ đang lắp cho một version KHÁC (review THẤP-10).
 */
void pruneTree(const std::string& dir, const std::string& rel, const std::set<std::string>& keep)
{
    DIR* d = ::opendir(dir.c_str());
    if (!d)
        return;
    std::vector<std::string> names;
    struct dirent* e;
    while ((e = ::readdir(d)) != NULL)
    {
        if (::strcmp(e->d_name, ".") == 0 || ::strcmp(e->d_name, "..") == 0)
            continue;
        names.push_back(e->d_name);
    }
    ::closedir(d);
    for (size_t i = 0; i < names.size(); i++)
    {
        const std::string full = dir + "/" + names[i];
        const std::string r = rel.empty() ? names[i] : rel + "/" + names[i];
        if (isDir(full))
        {
            pruneTree(full, r, keep);
            ::rmdir(full.c_str());
        }
        else if (!(rel.empty() && (names[i] == "TARGET" || names[i] == "TARGETSEED")) && keep.find(r) == keep.end())
        {
            ::unlink(full.c_str());
        }
    }
}

/**
 * Máy có mạng nào đang kết nối / đang nối không (ConnectivityManager, qua
 * NativeUtils.hasInternetConnection của CHÍNH APK này — C++ và Java đi chung gói nên
 * hàm luôn có). KHÔNG đòi NET_CAPABILITY_VALIDATED: mạng chặn trang kiểm của Google
 * vẫn phải cập nhật được. Hỏi không được / lỗi -> coi như có mạng (đường cũ).
 * BlueStacks luôn báo có mạng (VirtualBox NAT) — ca "không mạng" chỉ thấy trên máy thật.
 */
bool hasActiveNetwork()
{
#if (CC_TARGET_PLATFORM == CC_PLATFORM_ANDROID)
    JniMethodInfo t;
    if (!JniHelper::getStaticMethodInfo(t, "org/cocos2dx/javascript/NativeUtils",
                                        "hasInternetConnection", "()Z"))
        return true;
    jboolean ok = t.env->CallStaticBooleanMethod(t.classID, t.methodID);
    if (t.env->ExceptionCheck())
    {
        t.env->ExceptionClear();
        ok = JNI_TRUE;
    }
    t.env->DeleteLocalRef(t.classID);
    return ok == JNI_TRUE;
#else
    return true;
#endif
}

/** Tạo cả cây thư mục cha của một đường dẫn file. */
void ensureParent(const std::string& filePath)
{
    const size_t cut = filePath.rfind('/');
    if (cut == std::string::npos || cut == 0)
        return;
    FileUtils::getInstance()->createDirectory(filePath.substr(0, cut) + "/");
}

bool readWholeFile(const std::string& path, std::string& out)
{
    FILE* f = ::fopen(path.c_str(), "rb");
    if (!f)
        return false;
    out.clear();
    char buf[8192];
    size_t n;
    while ((n = ::fread(buf, 1, sizeof(buf), f)) > 0)
        out.append(buf, n);
    ::fclose(f);
    return true;
}

bool writeWholeFile(const std::string& path, const void* data, size_t len)
{
    ensureParent(path);
    FILE* f = ::fopen(path.c_str(), "wb");
    if (!f)
        return false;
    bool ok = (len == 0) || (::fwrite(data, 1, len, f) == len);
    // Đĩa đầy thường chỉ lộ ở lúc đẩy bộ đệm (fclose), fwrite vài byte vẫn "xong".
    if (::fclose(f) != 0)
        ok = false;
    if (!ok)
        ::unlink(path.c_str());
    return ok;
}

bool writeText(const std::string& path, const std::string& text)
{
    return writeWholeFile(path, text.c_str(), text.size());
}

bool copyFile(const std::string& from, const std::string& to)
{
    FILE* in = ::fopen(from.c_str(), "rb");
    if (!in)
        return false;
    ensureParent(to);
    FILE* out = ::fopen(to.c_str(), "wb");
    if (!out)
    {
        ::fclose(in);
        return false;
    }

    char buf[16384];
    size_t n;
    bool ok = true;
    while ((n = ::fread(buf, 1, sizeof(buf), in)) > 0)
    {
        if (::fwrite(buf, 1, n, out) != n)
        {
            ok = false;
            break;
        }
    }
    ::fclose(in);
    ::fclose(out);
    if (!ok)
        ::unlink(to.c_str());
    return ok;
}

int readInt(const std::string& path)
{
    std::string s;
    if (!readWholeFile(path, s) || s.empty())
        return 0;
    const int v = ::atoi(s.c_str());
    return v < 0 ? 0 : v;
}

/** Ghi qua <path>.tmp rồi rename: bị giết giữa chừng không để lại bản ghi cụt. */
bool writeAtomic(const std::string& path, const std::string& text)
{
    const std::string tmp = path + ".tmp";
    if (!writeText(tmp, text))
        return false;
    if (::rename(tmp.c_str(), path.c_str()) != 0)
    {
        ::unlink(tmp.c_str());
        return false;
    }
    return true;
}

// ════════════════════════════════════════════════════════════════════
// SHA256
//
// Viết tay chứ không dùng openssl, dù cocos có link sẵn `cocos_ssl_static`.
// Bản dựng sẵn của nó ở arm64 KHÔNG phải PIC; hễ chạm vào là link đổ:
//
//   ld.lld: error: relocation R_AARCH64_PREL64 cannot be used against
//           symbol 'OPENSSL_armcap_P'; recompile with -fPIC
//
// Trước giờ không lộ ra vì không đoạn code nào của app gọi tới openssl, nên
// linker chẳng kéo object đó vào. Gọi `SHA256()` một phát là kéo vào ngay.
// Sửa được bằng cách dựng lại openssl, nhưng đây là thư viện bên thứ ba nằm
// trong cây cocos — chữa nó là nhận nuôi nó. 60 dòng dưới đây không phụ thuộc
// gì, chạy ở mọi ABI, và không có phiên bản nào để mà lệch.
//
// FIPS 180-4. Không tối ưu: chỗ tốn nhất là đọc đĩa chứ không phải băm.
// ════════════════════════════════════════════════════════════════════

struct Sha256
{
    uint32_t h[8];
    uint64_t bits;
    unsigned char buf[64];
    size_t used;
};

const uint32_t kSha256K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u };

inline uint32_t rotr32(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

void sha256Block(Sha256& s, const unsigned char* p)
{
    uint32_t w[64];
    for (int i = 0; i < 16; i++)
        w[i] = ((uint32_t)p[i*4] << 24) | ((uint32_t)p[i*4+1] << 16)
             | ((uint32_t)p[i*4+2] << 8) | (uint32_t)p[i*4+3];
    for (int i = 16; i < 64; i++)
    {
        const uint32_t s0 = rotr32(w[i-15], 7) ^ rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
        const uint32_t s1 = rotr32(w[i-2], 17) ^ rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }

    uint32_t a = s.h[0], b = s.h[1], c = s.h[2], d = s.h[3];
    uint32_t e = s.h[4], f = s.h[5], g = s.h[6], hh = s.h[7];

    for (int i = 0; i < 64; i++)
    {
        const uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        const uint32_t ch = (e & f) ^ (~e & g);
        const uint32_t t1 = hh + S1 + ch + kSha256K[i] + w[i];
        const uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        const uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        const uint32_t t2 = S0 + maj;
        hh = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }

    s.h[0] += a; s.h[1] += b; s.h[2] += c; s.h[3] += d;
    s.h[4] += e; s.h[5] += f; s.h[6] += g; s.h[7] += hh;
}

void sha256Init(Sha256& s)
{
    s.h[0] = 0x6a09e667u; s.h[1] = 0xbb67ae85u; s.h[2] = 0x3c6ef372u; s.h[3] = 0xa54ff53au;
    s.h[4] = 0x510e527fu; s.h[5] = 0x9b05688cu; s.h[6] = 0x1f83d9abu; s.h[7] = 0x5be0cd19u;
    s.bits = 0;
    s.used = 0;
}

void sha256Update(Sha256& s, const unsigned char* data, size_t len)
{
    s.bits += (uint64_t)len * 8;
    while (len > 0)
    {
        const size_t take = (64 - s.used) < len ? (64 - s.used) : len;
        ::memcpy(s.buf + s.used, data, take);
        s.used += take;
        data += take;
        len -= take;
        if (s.used == 64)
        {
            sha256Block(s, s.buf);
            s.used = 0;
        }
    }
}

void sha256Final(Sha256& s, unsigned char out[32])
{
    const uint64_t bits = s.bits;
    unsigned char pad = 0x80;
    sha256Update(s, &pad, 1);
    // `sha256Update` vừa cộng thêm 8 bit vào s.bits; không sao, `bits` đã chụp
    // lại giá trị đúng từ trước.
    pad = 0x00;
    while (s.used != 56)
        sha256Update(s, &pad, 1);

    unsigned char len[8];
    for (int i = 0; i < 8; i++)
        len[i] = (unsigned char)((bits >> (56 - i * 8)) & 0xff);
    sha256Update(s, len, 8);

    for (int i = 0; i < 8; i++)
    {
        out[i*4]   = (unsigned char)((s.h[i] >> 24) & 0xff);
        out[i*4+1] = (unsigned char)((s.h[i] >> 16) & 0xff);
        out[i*4+2] = (unsigned char)((s.h[i] >> 8) & 0xff);
        out[i*4+3] = (unsigned char)(s.h[i] & 0xff);
    }
}

/** Đúng 64 chữ số hex thường. Dùng để lọc manifest trước khi tin vào nó. */
bool isSha256Hex(const std::string& s)
{
    if (s.size() != 64)
        return false;
    for (size_t i = 0; i < 64; i++)
    {
        const char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')))
            return false;
    }
    return true;
}

std::string toHex(const unsigned char* d, size_t n)
{
    static const char* hex = "0123456789abcdef";
    std::string out;
    out.reserve(n * 2);
    for (size_t i = 0; i < n; i++)
    {
        out.push_back(hex[d[i] >> 4]);
        out.push_back(hex[d[i] & 0x0f]);
    }
    return out;
}

std::string sha256Buffer(const unsigned char* data, size_t len)
{
    Sha256 s;
    sha256Init(s);
    sha256Update(s, data, len);
    unsigned char md[32];
    sha256Final(s, md);
    return toHex(md, sizeof(md));
}

/** Chuỗi rỗng nếu không mở được file. */
std::string sha256File(const std::string& path)
{
    FILE* f = ::fopen(path.c_str(), "rb");
    if (!f)
        return "";

    Sha256 s;
    sha256Init(s);
    unsigned char buf[16384];
    size_t n;
    while ((n = ::fread(buf, 1, sizeof(buf), f)) > 0)
        sha256Update(s, buf, n);
    ::fclose(f);

    unsigned char md[32];
    sha256Final(s, md);
    return toHex(md, sizeof(md));
}

// ════════════════════════════════════════════════════════════════════
// KẾT CHUYỂN VÀ GÁC
// ════════════════════════════════════════════════════════════════════

/**
 * staging/ (đã đủ file, có cờ READY) -> live/.
 *
 * Ba bước chứ không phải một, vì hệ thống tệp không gộp được nhiều lần `rename`
 * thành một thao tác nguyên tử. Chết giữa chừng thì lần chạy sau nhận ra và làm
 * nốt: còn `live.new/` nghĩa là đang dở giai đoạn 2-3, cứ xoá `live/` rồi đổi
 * tên tiếp. Trạng thái nào cũng có đúng một đường đi tiếp.
 *
 * Gọi được nhiều lần, và được gọi hai lần thật: một lần đầu `begin()` để dọn dở
 * dang của phiên trước, một lần sau khi tải xong.
 */
void promote()
{
    const std::string pending = noSlash(g_root + "live.new");

    // Giai đoạn 1. Cờ READY chỉ được ghi sau khi MỌI file đã về và MỌI sha256 đã
    // khớp, nên thiếu nó là staging/ đang dở — bỏ qua, để lần tải sau đi tiếp.
    if (!pathExists(pending) && pathExists(g_staging + "/READY"))
    {
        if (::rename(g_staging.c_str(), pending.c_str()) != 0)
        {
            CCLOG("BootCdn: khong doi ten duoc staging -> live.new, errno %d", errno);
            return;
        }
    }

    if (!pathExists(pending))
        return;

    // Giai đoạn 2. Xoá hụt thì DỪNG, giữ nguyên bản đang chạy: trộn file mới với
    // file cũ nguy hiểm hơn hẳn việc chậm một bản vá.
    if (pathExists(g_live) && !removeTree(g_live))
    {
        CCLOG("BootCdn: khong xoa duoc live/, giu nguyen ban dang chay");
        return;
    }

    // Giai đoạn 3.
    if (::rename(pending.c_str(), g_live.c_str()) != 0)
    {
        CCLOG("BootCdn: khong doi ten duoc live.new -> live, errno %d", errno);
        return;
    }

    ::unlink((g_live + "/READY").c_str());
    ::unlink((g_live + "/TARGET").c_str());
    ::unlink((g_live + "/TARGETSEED").c_str());
    // Bản mới thì đếm lại từ đầu: số lần hỏng của bản cũ không nói gì về nó.
    ::unlink((g_live + "/BOOTFAIL").c_str());
    CCLOG("BootCdn: da ket chuyen ban moi vao live/");
}

/**
 * @return true nếu được phép dùng cây live/.
 *
 * Tăng bộ đếm hỏng TRƯỚC khi giao quyền cho JS; JS xoá nó khi menu đã dựng xong
 * (`CdnUpdater.cdnBooted`). Bộ đếm sống sót qua kMaxBootFail lần mở nghĩa là bản
 * tải về chưa lần nào chạy tới được menu.
 */
bool guard()
{
    if (!isDir(g_live))
        return false;

    const std::string flag = g_live + "/BOOTFAIL";
    const int n = readInt(flag);

    if (n >= kMaxBootFail)
    {
        CCLOG("BootCdn: %d lan boot hong lien tiep -> bo ban tai ve, chay ban trong APK", n);
        // Giữ lại chứ không xoá thẳng: hỏng ở máy người dùng mà không còn file
        // thì chỉ có đoán. Lần kết chuyển sau sẽ ghi đè.
        const std::string bad = noSlash(g_root + "live.bad");
        removeTree(bad);
        if (::rename(g_live.c_str(), bad.c_str()) != 0)
            removeTree(g_live);
        return false;
    }

    char buf[16];
    ::snprintf(buf, sizeof(buf), "%d", n + 1);
    writeText(flag, buf);
    return true;
}

/**
 * Chèn cây live/ lên đầu search path.
 *
 * Hai đường chứ không phải một: `main.js:112` gọi `addSearchPath("res")` —
 * đường dẫn tương đối, cocos nối nó vào `_defaultResRootPath` thành
 * `assets/res/`, nên `live/res/` không được ngó tới nếu chỉ khai `live/`. Cả hai
 * ở đây dựng từ `getWritablePath()` nên là đường tuyệt đối, không dính luật nối
 * tiền tố đó.
 *
 * `front = true` chèn vào đầu, nên cái thêm SAU nằm trước. Thứ tự cuối cùng:
 * live/ -> live/res/ -> assets/ -> assets/res/.
 */
void installSearchPaths()
{
    FileUtils* fu = FileUtils::getInstance();
    // Gọi hai lần trong một lượt (trước splash ở begin() rồi ở finish()): chỉ thêm đường dẫn lần đầu,
    // lần sau chỉ dọn cache — chèn trùng thì vô hại nhưng làm dài danh sách mỗi lần tra file.
    if (!g_livePaths)
    {
        fu->addSearchPath(g_root + "live/res/", true);
        fu->addSearchPath(g_root + "live/", true);
        g_livePaths = true;
    }
    // Bản vừa kết chuyển nằm ở đúng đường dẫn mà bản cũ vừa chiếm. Cache đường
    // dẫn đầy đủ của FileUtils không biết chuyện đó nên phải dọn tay.
    fu->purgeCachedEntries();
    CCLOG("BootCdn: dung cay %slive/ (version %d)", g_root.c_str(), g_liveVersion);
}

/**
 * Gỡ live/ khỏi search path: đã gắn sớm cho splash (begin) mà tới finish() lại không dùng cây nữa (guard()
 * lần hai thấy BOOTFAIL quá ngưỡng, cây bị dời sang live.bad). Không gỡ thì JS vẫn tra vào đó.
 */
void removeSearchPaths()
{
    if (!g_livePaths)
        return;
    FileUtils* fu = FileUtils::getInstance();
    const std::string a = g_root + "live/", b = g_root + "live/res/";
    std::vector<std::string> keep;
    for (const std::string& p : fu->getSearchPaths())
        if (p != a && p != b)
            keep.push_back(p);
    fu->setSearchPaths(keep);
    g_livePaths = false;
    fu->purgeCachedEntries();
    CCLOG("BootCdn: bo cay %slive/ khoi search path", g_root.c_str());
}

// ════════════════════════════════════════════════════════════════════
// KẾT THÚC
// ════════════════════════════════════════════════════════════════════

void finish()
{
    if (g_finished)
        return;
    g_finished = true;

    Scheduler* sched = Director::getInstance()->getScheduler();
    sched->unschedule(kDeadlineKey, &g_root);

    // Bỏ mọi request còn treo: chúng chạy tiếp trong lúc app đã vào menu, tranh
    // băng thông với ảnh bìa và ROM mà kết quả thì phiên này không ai dùng nữa.
    //
    // Huỷ ở KHUNG HÌNH SAU chứ không phải ngay đây. finish() hay được gọi từ
    // trong callback của chính downloader; xoá nó tại chỗ là phá đối tượng đang
    // nằm dưới chân ngăn xếp lời gọi.
    sched->performFunctionInCocosThread([]() {
        g_dlManifest.reset();
        g_dlBlob.reset();
    });

    if (g_useLive)
        installSearchPaths();
    else
        removeSearchPaths();

    BootSplash::setProgress(-1.0f);
    BootSplash::setNote("");

    // 30/09: kèm bộ mẫu splash (hue / hoạ tiết / seed sao) để GuiSplash.js vẽ
    // lại ĐÚNG cái nền BootSplash đang hiện — mối nối C++ -> JS không nháy.
    const std::string theme = BootSplash::themeJs();
    // seedChk / seedMiss / seedUs: kết quả + thời gian đối chiếu seed (checkLiveSeed), chỉ để
    // CdnUpdater.js in ra cho máy test (bản release tắt CCLOG).
    char js[640];
    ::snprintf(js, sizeof(js),
               "var __boot={cdnVersion:%d,cdnActive:%s,seedChk:\"%s\",seedMiss:%d,seedUs:%d%s%s};",
               g_liveVersion, g_useLive ? "true" : "false", g_seedNote, g_seedMiss, g_seedUs,
               theme.empty() ? "" : ",splash:", theme.c_str());

    BootCdn::ReadyCallback cb = g_onReady;
    g_onReady = nullptr;
    if (cb)
        cb(std::string(js));
}

// ════════════════════════════════════════════════════════════════════
// TẢI
// ════════════════════════════════════════════════════════════════════

std::string blobUrl(const Entry& e)
{
    // Blob mang đuôi của file đích. Worker suy content-type từ đuôi, nên một
    // ảnh phải tới trình duyệt dưới dạng image/png chứ không phải octet-stream.
    const size_t dot = e.path.rfind('.');
    const std::string ext = (dot == std::string::npos) ? "" : e.path.substr(dot);
    return std::string(kBaseUrl) + "/" + g_remote + "/blobs/" + e.sha256 + ext;
}

void pump();
bool retryBlob(size_t k);

/**
 * Vẽ thanh tiến độ theo BYTE, không theo FILE.
 *
 * Vị trí thanh là "số file xong + phần dở dang của MỌI file đang bay" chia cho
 * tổng số file (g_frac giữ phần dở của từng lượt).
 *
 * Bản đầu chỉ vẽ số file xong / tổng, hỏng hai đường:
 *   - Thanh nhảy từng nấc: blob 30 MB và blob 2 KB đẩy thanh đi bằng nhau, nên
 *     gói nào có một file nặng là thanh đứng im rất lâu rồi nhảy phắt một quãng
 *     — trên màn hình không phân biệt được với treo máy.
 *   - Thanh không bao giờ đầy: setProgress gọi TRƯỚC khi tải file đó, nên tới
 *     file cuối thanh mới ở (N-1)/N trong khi chữ đã ghi "N / N". Với 5 file
 *     thì nó chạy tới 80% rồi biến mất, trông như bị cắt ngang.
 * Gọi thêm một nhịp sau khi mỗi blob ghi xong (xem onBlob) là chốt nốt đường
 * thứ hai: file cuối về thì g_done == tổng, tỉ lệ đúng 1.0.
 */
void setBlobProgress()
{
    if (g_need.empty())
        return;
    float part = 0;
    for (size_t k = 0; k < g_frac.size(); k++)
        part += g_frac[k];
    float p = ((float)g_done + part) / (float)g_need.size();
    if (p > 1.0f)
        p = 1.0f;
    BootSplash::setProgress(p);

    // "Downloading 3/5 files..." chứ không phải "3 / 5" trơ trọi. Hai con số không
    // có chủ ngữ thì người dùng không đoán ra đang tải cái gì, mà đây lại là màn
    // hình đầu tiên họ thấy sau khi chạm vào biểu tượng app.
    // 30/09: chữ HOA, cùng kiểu với dòng "LOADING" của màn JS. Con số đầu là số
    // file ĐÃ về (tải song song nên không còn "file đang tải thứ mấy").
    char note[64];
    ::snprintf(note, sizeof(note), "DOWNLOADING %d/%d", (int)g_done, (int)g_need.size());
    BootSplash::setNote(note);
}

/**
 * Blob về tới nơi: kiểm băm rồi ghi vào staging/.
 *
 * Kiểm băm TRƯỚC khi ghi chứ không phải sau: ghi rồi mới kiểm là đã tốn một
 * vòng I/O cho dữ liệu chắc chắn vứt đi, và tệ hơn, có một khoảnh khắc file rác
 * nằm trong staging/ mang đúng tên file thật.
 */
void onBlob(size_t k, const Entry& e, const std::vector<unsigned char>& data)
{
    if (e.size > 0 && (long)data.size() != e.size)
    {
        CCLOG("BootCdn: blob %s dai %d byte, manifest noi %ld",
              e.path.c_str(), (int)data.size(), e.size);
        if (!retryBlob(k))
            finish();
        return;
    }

    std::string got = sha256Buffer(data.empty() ? (const unsigned char*)"" : &data[0],
                                   data.size());
    if (g_faultLeft > 0)
    {
        g_faultLeft--;
        got = "gia-lech";
    }
    if (got != e.sha256)
    {
        CCLOG("BootCdn: blob %s sha256 lech", e.path.c_str());
        if (!retryBlob(k))
            finish();
        return;
    }

    const std::string dest = g_staging + "/" + e.path;
    if (!writeWholeFile(dest, data.empty() ? NULL : &data[0], data.size()))
    {
        CCLOG("BootCdn: khong ghi duoc %s — bo cuoc", dest.c_str());
        finish();
        return;
    }

    g_got[k] = 1;
    g_frac[k] = 0;
    g_done++;
    g_active--;

    // Đẩy thanh lên mốc vừa đạt được. Không có dòng này thì mốc đó chỉ được vẽ
    // ở nhịp progress đầu tiên của file KẾ TIẾP — mà file cuối thì không có
    // file kế tiếp nào, nên 100% không bao giờ hiện ra.
    setBlobProgress();

    pump();
}

/**
 * Mọi file đã về. Đóng gói staging/ rồi kết chuyển.
 *
 * Cờ READY là thứ DUY NHẤT phân biệt "tải xong" với "đang tải dở". Ghi nó ở
 * đây, sau khi mọi file đã về và mọi sha256 đã khớp — không sớm hơn một dòng nào.
 */
void onAllFilesReady()
{
    writeText(g_staging + "/.cdnmeta/manifest.json", g_manifestText);
    // Seed APK mà cây này dựng theo (checkLiveSeed). Ghi TRƯỚC cờ READY: đi cùng cây qua
    // kết chuyển (đổi tên cả thư mục), không bao giờ lệch với nội dung cây.
    writeText(g_staging + "/.cdnmeta/seed", g_seedId);

    char ver[16];
    ::snprintf(ver, sizeof(ver), "%d", g_newVersion);
    writeText(g_staging + "/.cdnmeta/version", ver);
    writeText(g_staging + "/READY", ver);

    promote();

    // Đọc lại từ đĩa chứ không gán g_liveVersion = g_newVersion: kết chuyển có
    // thể hỏng (xoá hụt live/, rename hỏng) và promote() nuốt lỗi để app vẫn
    // chạy. Gán thẳng là báo cho JS một con số không đúng với thứ đang nằm
    // trong search path.
    g_liveVersion = readInt(g_live + "/.cdnmeta/version");
    // Kết chuyển xong <=> staging/ đã đổi tên đi và không còn live.new/.
    const bool promoted = !pathExists(g_staging + "/READY") && !pathExists(g_root + "live.new");
    if (g_resync && !promoted)
    {
        // Cây đang nằm ở live/ vẫn là cây lệch seed: không dùng. Lần mở sau promote() làm nốt.
        CCLOG("BootCdn: ket chuyen cay dung lai chua xong, chay ban trong APK");
        g_useLive = false;
    }
    else
    {
        if (g_resync && promoted)
            g_seedNote = "resynced";
        g_useLive = guard();
    }

    CCLOG("BootCdn: cap nhat xong, dang chay version %d", g_liveVersion);
    finish();
}

/**
 * Blob ở vị trí k vừa hỏng: còn lượt thì hẹn tải lại sau kBlobRetryWaitSec (giữ
 * nguyên chỗ của nó trong g_active) và trả true; hết lượt thì trả false để bên
 * gọi bỏ cuộc như cũ. Chạy trên GL thread như mọi callback khác.
 */
bool retryBlob(size_t k)
{
    if (g_finished || k >= g_tries.size() || k >= g_got.size() || g_got[k])
        return false;
    if (g_tries[k] >= kBlobRetry || g_retryLeft <= 0)
        return false;
    g_tries[k]++;
    g_retryLeft--;
    g_frac[k] = 0;
    CCLOG("BootCdn: thu lai blob %d lan %d (quy con %d)", (int)k, (int)g_tries[k], g_retryLeft);
    char key[40];
    ::snprintf(key, sizeof(key), "BootCdn::retry%d", (int)k);
    Director::getInstance()->getScheduler()->schedule(
        [k](float) {
            if (g_finished || !g_dlBlob || k >= g_got.size() || g_got[k] || k >= g_need.size())
                return;
            char id[24];
            ::snprintf(id, sizeof(id), "%d", (int)k);
            if (k < g_sentAt.size())
                g_sentAt[k] = nowSec();
            g_dlBlob->createDownloadDataTask(blobUrl(g_manifest[g_need[k]]), id);
        },
        &g_root, 0, 0, kBlobRetryWaitSec, false, key);
    return true;
}

/**
 * Giữ đủ kBlobParallel lượt bay cùng lúc; lượt nào xong thì kéo blob kế tiếp vào
 * chỗ trống (cùng cách CdnUpdater.js tải game). identifier của task là vị trí
 * trong g_need để callback biết blob nào vừa về. Mọi callback chạy trên GL
 * thread nên các biến đếm không cần khoá.
 */
void pump()
{
    if (g_finished)
        return;

    while (g_active < kBlobParallel && g_next < g_need.size())
    {
        const size_t k = g_next++;
        g_active++;
        char id[24];
        ::snprintf(id, sizeof(id), "%d", (int)k);
        if (k < g_sentAt.size())
            g_sentAt[k] = nowSec();
        g_dlBlob->createDownloadDataTask(blobUrl(g_manifest[g_need[k]]), id);
    }

    // Hết blob để phát VÀ không còn lượt nào đang bay -> xong.
    if (g_active == 0 && g_done >= g_need.size())
    {
        onAllFilesReady();
        return;
    }
    setBlobProgress();
}

/** Vị trí trong g_need của task (identifier do pump() đặt); -1 nếu không hợp lệ. */
int needPos(const network::DownloadTask& task)
{
    const std::string& id = task.identifier;
    if (id.empty() || id.size() > 9)
        return -1;
    int k = 0;
    for (size_t i = 0; i < id.size(); i++)
    {
        if (id[i] < '0' || id[i] > '9')
            return -1;
        k = k * 10 + (id[i] - '0');
    }
    if ((size_t)k >= g_need.size() || g_need[k] >= g_manifest.size())
        return -1;
    return k;
}

/**
 * MANIFEST MÃ HOÁ (anh 10/12/2026: "file manifest mã hoá, cả file trong app sẵn và file trên cdn khi kéo về").
 *
 * Khuôn y hệt .jsc và ảnh: 4 byte dấu nhận dạng rồi tới thân XXTEA. Dấu riêng "RGMF" chứ không mượn "RGRS" của
 * RgFileUtils — mượn thì trên Android lớp đọc file tự giải mã sẵn, tới đây giải lần nữa là trượt.
 *
 * KHÔNG có dấu thì trả nguyên văn: manifest dạng thường vẫn đọc được. Giữ đường này vì (a) portal của các bản app
 * đang sống chưa mã hoá, (b) seed cũ nướng trong APK cũ, (c) đổi bên nào trước cũng không gãy bên kia.
 */
std::string decodeManifest(const std::string& raw)
{
    static const char kMfSign[4] = { 'R', 'G', 'M', 'F' };
    if (raw.size() <= sizeof(kMfSign) || ::memcmp(raw.data(), kMfSign, sizeof(kMfSign)) != 0)
        return raw;

    static const char key[] = JSC_XXTEA_KEY;
    const xxtea_long keyLen = static_cast<xxtea_long>(sizeof(key) - 1);
    if (keyLen == 0)
    {
        CCLOG("BootCdn: manifest da ma hoa nhung build khong co JSC_XXTEA_KEY");
        return std::string();
    }

    xxtea_long outLen = 0;
    unsigned char* out = xxtea_decrypt(
        reinterpret_cast<unsigned char*>(const_cast<char*>(raw.data())) + sizeof(kMfSign),
        static_cast<xxtea_long>(raw.size() - sizeof(kMfSign)),
        reinterpret_cast<unsigned char*>(const_cast<char*>(key)), keyLen, &outLen);
    if (!out)
    {
        CCLOG("BootCdn: giai ma manifest truot (khoa lech?)");
        return std::string();
    }
    std::string plain(reinterpret_cast<const char*>(out), outLen);
    ::free(out);
    return plain;
}

/**
 * CỬA SỔ IM LẶNG (anh 10/12/2026: "1 tuần đầu từ lúc review, không request cả manifest, tự pass và vào JS luôn").
 *
 * Mục đích anh nói rõ: RÚT NGẮN THỜI GIAN VÀO GAME. Bản gửi duyệt đã mang sẵn đủ JS và ảnh trong gói, nên lượt hỏi
 * manifest trong quãng này chỉ tốn một round-trip mà chắc chắn không có gì mới để kéo. Bỏ lượt đó đi là vào thẳng JS.
 *
 * `RG_CDN_QUIET_FROM` = ngày duyệt, đặt LÚC BUILD, dạng "YYYY-MM-DD"; `RG_CDN_QUIET_DAYS` = số ngày (mặc định 7).
 * Trong cửa sổ: không hỏi manifest, vào app bằng đúng bản đang có (cây live/ đã tải từ trước vẫn dùng — nó nằm sẵn
 * trên máy, không tốn lượt mạng nào). Hết cửa sổ: cập nhật bình thường.
 *
 * Áp cho MỌI máy cài trong quãng đó, không phân biệt ai — đây là lịch hỏi cập nhật, không phải cái công tắc nhận
 * biết người dùng. Không đặt `RG_CDN_QUIET_FROM` thì không có cửa sổ nào (hành vi cũ).
 */
#ifndef RG_CDN_QUIET_FROM
#define RG_CDN_QUIET_FROM ""
#endif
#ifndef RG_CDN_QUIET_DAYS
#define RG_CDN_QUIET_DAYS 7
#endif

/** Số ngày từ mốc 1970-01-01 của một ngày dương lịch (thuật toán days_from_civil). */
int daysFromCivil(int y, int m, int d)
{
    y -= (m <= 2);
    const int era = (y >= 0 ? y : y - 399) / 400;
    const int yoe = y - era * 400;
    const int doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
    const int doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    return era * 146097 + doe - 719468;
}

bool inQuietWindow()
{
    static const char kFrom[] = RG_CDN_QUIET_FROM;
    int y = 0, m = 0, d = 0;
    if (::sscanf(kFrom, "%d-%d-%d", &y, &m, &d) != 3 || y < 2000 || m < 1 || m > 12 || d < 1 || d > 31)
        return false;

    const int today = (int)(::time(nullptr) / 86400);
    const int until = daysFromCivil(y, m, d) + (int)RG_CDN_QUIET_DAYS;
    if (today >= until)
        return false;

    CCLOG("BootCdn: cua so im lang toi %s + %d ngay -> khong hoi manifest, vao JS ngay",
          kFrom, (int)RG_CDN_QUIET_DAYS);
    return true;
}

/**
 * Nạp seed nướng trong APK: chính là manifest của bản portal mà APK này build ra.
 * Lấy cả VERSION nền lẫn LIST SHA (từ mảng files) — không cần state.json riêng, vì
 * BootCdn chỉ ĐỌC seed để đối chiếu chứ không ghi lại (trạng thái mới ghi vào
 * live/.cdnmeta/).
 *
 * Đọc bằng getStringFromFile để ăn thẳng từ assets/ trong APK (lúc này search
 * path live/ chưa chèn, mà seed vốn nằm trong gói). Thiếu seed thì im lặng:
 * version 0, map rỗng — quay về hành vi cũ (lần đầu tải trọn gói).
 */
void loadSeed()
{
    g_seedState.clear();
    g_seedVersion = 0;
    g_seedId = "noseed";
    g_seedUs = 0;

    std::string text = decodeManifest(
        FileUtils::getInstance()->getStringFromFile("cdn-seed/portal/manifest.json"));
    if (text.empty())
    {
        CCLOG("BootCdn: khong co seed portal, se tai theo cay live/");
        return;
    }
    // Nhận dạng APK bằng NỘI DUNG seed chứ không bằng versionCode: hai bản build cùng
    // versionCode (bản test) vẫn khác seed, và đó mới là thứ cây live/ dựa vào.
    {
        const double t0 = nowSec();
        g_seedId = sha256Buffer((const unsigned char*)text.data(), text.size());
        g_seedUs = (int)((nowSec() - t0) * 1e6);
    }

    rapidjson::Document md;
    md.Parse<0>(text.c_str());
    if (md.HasParseError() || !md.IsObject())
        return;

    if (md.HasMember("version") && md["version"].IsInt())
        g_seedVersion = md["version"].GetInt();

    if (md.HasMember("files") && md["files"].IsArray())
    {
        const rapidjson::Value& files = md["files"];
        for (rapidjson::SizeType i = 0; i < files.Size(); i++)
        {
            const rapidjson::Value& f = files[i];
            if (f.IsObject()
                && f.HasMember("path")   && f["path"].IsString()
                && f.HasMember("sha256") && f["sha256"].IsString())
                g_seedState[f["path"].GetString()] = f["sha256"].GetString();
        }
    }
    CCLOG("BootCdn: seed portal version %d, %d file", g_seedVersion, (int)g_seedState.size());
}

std::string seedRecPath()
{
    return g_live + "/.cdnmeta/seed";
}

/**
 * Cây live/ có khớp seed của APK ĐANG chạy không (g_seedId). true = dùng được.
 *
 * Bản ghi live/.cdnmeta/seed trùng -> true ngay. Đường thường ngày chỉ tốn một lần đọc
 * file 64 byte (băm seed đã làm ở loadSeed).
 *
 * Khác / chưa có bản ghi (vừa đổi APK, hoặc cây do APK cũ chưa biết ghi) -> đối chiếu
 * từng file của manifest live (live/.cdnmeta/manifest.json). File KHÔNG nằm trong live/
 * là đang dựa vào seed; sha seed MỚI khác sha manifest (hoặc seed mới không có file đó)
 * là lệch. Chỉ so sha của hai manifest + stat, không băm file nào.
 *   - Không lệch: cây vẫn đúng với APK này -> ghi bản ghi mới (nguyên tử), dùng tiếp.
 *   - Lệch: KHÔNG dùng live/ — chạy thuần APK (bộ file APK tự nhất quán: build cùng
 *     một lượt, đã test cùng nhau). Bật g_resync để onManifest dựng lại cây: chỉ tải file
 *     lệch, file còn lại chép từ live/ (kiểm sha) hoặc để seed lo. Bản ghi mới chỉ có
 *     trong cây dựng xong (staging/.cdnmeta/seed, kết chuyển nguyên tử cùng cây). Chưa
 *     xong (mất mạng, lỗi, bị giết) -> lần mở sau đối chiếu lại, vẫn thuần APK, staging/
 *     giữ phần đã tải.
 *   Vì sao chạy thuần APK mà không giữ cây cũ + cờ: giữ cây cũ là chạy đúng cái cây lẫn
 *   cần tránh; thuần APK chỉ lùi vỏ về bản nướng trong gói, không bao giờ lẫn.
 * Không đọc được manifest live -> không biết file nào dựa vào seed -> coi như lệch.
 */
bool checkLiveSeed()
{
    if (!isDir(g_live))
    {
        g_seedNote = "nolive";
        return true;
    }
    if (g_liveVersion == 0)
    {
        // live/ có mà không đọc được version: cây xoá dở (bị giết giữa removeTree của bản
        // trước bản vá này) hoặc ghi meta hỏng — không biết là bản nào, không dùng. Bỏ đi:
        // lần cập nhật sau dựng lại từ seed (review vòng 15, THẤP 2).
        CCLOG("BootCdn: live/ khong co version -> bo, chay ban trong APK");
        dropLive(g_root, g_live);
        g_seedNote = "nover";
        return false;
    }
    const double t0 = nowSec();
    std::string rec;
    readWholeFile(seedRecPath(), rec);
    if (rec == g_seedId)
    {
        g_seedNote = "same";
        g_seedUs += (int)((nowSec() - t0) * 1e6);
        return true;
    }

    int miss = 0;
    int relied = 0;
    std::string text;
    rapidjson::Document md;
    bool ok = readWholeFile(g_live + "/.cdnmeta/manifest.json", text);
    if (ok)
    {
        // Trên đĩa giữ NGUYÊN VĂN bản tải về (còn mã hoá) — giải lúc đọc, không để bản rõ nằm lại.
        text = decodeManifest(text);
        md.Parse<0>(text.c_str());
        ok = !md.HasParseError() && md.IsObject() && md.HasMember("files") && md["files"].IsArray()
             && md["files"].Size() > 0;
    }
    if (ok)
    {
        const rapidjson::Value& files = md["files"];
        for (rapidjson::SizeType i = 0; i < files.Size() && ok; i++)
        {
            const rapidjson::Value& f = files[i];
            if (!f.IsObject() || !f.HasMember("path") || !f["path"].IsString()
                || !f.HasMember("sha256") || !f["sha256"].IsString())
            {
                ok = false;
                break;
            }
            const std::string p = f["path"].GetString();
            if (p.empty() || p[0] == '/' || p.find("..") != std::string::npos)
            {
                ok = false;
                break;
            }
            if (pathExists(g_live + "/" + p))
                continue;
            relied++;
            std::map<std::string, std::string>::const_iterator sd = g_seedState.find(p);
            if (sd == g_seedState.end() || sd->second != f["sha256"].GetString())
                miss++;
        }
    }
    g_seedMiss = ok ? miss : -1;
    if (ok && miss == 0)
    {
        if (!writeAtomic(seedRecPath(), g_seedId))
            CCLOG("BootCdn: khong ghi duoc ban ghi seed (van dung live/, lan sau doi chieu lai)");
        g_seedNote = "adopt";
        CCLOG("BootCdn: seed APK doi, %d file live/ dua vao seed van khop -> giu cay", relied);
    }
    else
    {
        g_resync = true;
        g_seedNote = "resync";
        CCLOG("BootCdn: seed APK doi, %d/%d file dua vao seed bi lech -> khong dung live/, dung lai cay",
              g_seedMiss, relied);
    }
    g_seedUs += (int)((nowSec() - t0) * 1e6);
    return ok && miss == 0;
}

/**
 * Manifest về tới nơi.
 *
 * Đường chạy thường ngày dừng ngay ở phép so version: máy đang chạy đúng bản
 * CDN có, không tải gì thêm, splash tắt sau một round-trip. Chỉ khi số hiệu
 * lệch mới đụng tới đĩa.
 */
/**
 * CÔNG TẮC TẢI ĐỘNG (anh 10/12/2026: "làm cho tôi cơ chế tắt mở tải động"). Manifest trên CDN có thể mang
 * `"hold": ["1.3.0", ...]` - danh sách version app (iOS CFBundleShortVersionString, Android versionName) đang TẠM
 * DỪNG tải động; `"*"` = mọi version. Version đang dừng: không kéo gì về, không dùng cây live/ -> chạy đúng bản nằm
 * trong gói app. Các version khác vẫn cập nhật bình thường. Bật / tắt: `publish-cdn.py hold` (không cần build lại;
 * ăn từ lần mở app kế tiếp vì manifest hỏi mỗi lần mở).
 */
bool heldForThisApp(const rapidjson::Document& doc)
{
    if (!doc.HasMember("hold") || !doc["hold"].IsArray())
        return false;
    const std::string ver = Application::getInstance()->getVersion();
    const rapidjson::Value& hold = doc["hold"];
    for (rapidjson::SizeType i = 0; i < hold.Size(); i++)
    {
        if (!hold[i].IsString())
            continue;
        const std::string h = hold[i].GetString();
        if (h == "*" || (!ver.empty() && h == ver))
            return true;
    }
    return false;
}

void onManifest(const std::vector<unsigned char>& data)
{
    // g_manifestText = NGUYÊN VĂN byte tải về (có thể đang mã hoá): nó là thứ ghi xuống
    // live/.cdnmeta/manifest.json, nên bản nằm trên máy cũng mã hoá y như trên CDN.
    g_manifestText.assign((const char*)(data.empty() ? (const unsigned char*)"" : &data[0]),
                          data.size());
    const std::string plain = decodeManifest(g_manifestText);

    rapidjson::Document doc;
    doc.Parse<0>(plain.c_str());
    if (doc.HasParseError() || !doc.IsObject())
    {
        CCLOG("BootCdn: manifest hong, dung ban dang co");
        finish();
        return;
    }

    g_newVersion = doc.HasMember("version") && doc["version"].IsInt()
                 ? doc["version"].GetInt() : 0;

    if (heldForThisApp(doc))
    {
        CCLOG("BootCdn: version app %s dang tam dung tai dong (hold) -> chay ban trong goi",
              Application::getInstance()->getVersion().c_str());
        g_useLive = false;
        finish();
        return;
    }

    // Chỉ kéo về khi CDN MỚI HƠN nền đang chạy. Nền = max(live, seed):
    //   - live/ nếu đã từng cập nhật (số version của cây đang nằm trên search path),
    //   - seed nếu chưa (bản NƯỚNG trong APK, file sẵn trong assets/).
    // "Bằng hoặc cũ hơn nền" gộp hai ý, cùng cách xử lý (tắt splash sau một
    // round-trip, không đụng đĩa):
    //   - KHÔNG CÓ GÌ MỚI: cloud đúng bằng bản đang chạy.
    //   - CHỐNG TỤT: APK build mới hơn CDN (seed > cloud, hay gặp khi test bản
    //     --seed-only) thì KHÔNG được kéo bản cloud cũ đè lên code mới trong gói.
    // Cây lệch seed (g_resync) mà cloud CŨ hơn cây (thư mục CDN dựng lại từ đầu...):
    // không lấy lại được đúng bản đó -> bỏ cây, coi như máy chưa từng cập nhật vỏ.
    if (g_resync && g_newVersion < g_liveVersion)
    {
        CCLOG("BootCdn: cay lech seed version %d, cloud %d cu hon -> bo cay", g_liveVersion, g_newVersion);
        dropLive(g_root, g_live);
        g_liveVersion = 0;
        g_resync = false;
    }
    const int baseline = g_liveVersion > g_seedVersion ? g_liveVersion : g_seedVersion;
    // g_resync: CÙNG version cũng dựng lại (cây hiện có lệch seed APK này, xem checkLiveSeed).
    if (g_newVersion < baseline || (g_newVersion == baseline && !g_resync))
    {
        CCLOG("BootCdn: version cloud %d <= nen %d (live %d / seed %d), khong keo ve",
              g_newVersion, baseline, g_liveVersion, g_seedVersion);
        finish();
        return;
    }

    if (!doc.HasMember("files") || !doc["files"].IsArray())
    {
        CCLOG("BootCdn: manifest khong co truong files");
        finish();
        return;
    }

    const rapidjson::Value& files = doc["files"];

    // Manifest hợp lệ về cú pháp nhưng không có file nào: đi tiếp là ghi cờ READY
    // cho một cây rỗng rồi kết chuyển nó đè lên bản đang chạy — xoá sạch bản vá cũ
    // và thay bằng không có gì. Một lỗi lúc xuất bản không được phép làm nổi việc đó.
    if (files.Size() == 0)
    {
        CCLOG("BootCdn: manifest khong liet ke file nao, dung ban dang co");
        finish();
        return;
    }

    g_manifest.clear();
    for (rapidjson::SizeType i = 0; i < files.Size(); i++)
    {
        const rapidjson::Value& f = files[i];
        // Phải hỏi IsString() chứ không chỉ HasMember(): rapidjson `GetString()`
        // gọi trên một số hay một object là assert đứt tiến trình. Manifest tới từ
        // mạng nên "kiểu sai" là chuyện phải xử lý, không phải chuyện bất khả.
        if (!f.IsObject()
            || !f.HasMember("path")   || !f["path"].IsString()
            || !f.HasMember("sha256") || !f["sha256"].IsString())
        {
            CCLOG("BootCdn: manifest co muc thieu hoac sai kieu path/sha256");
            finish();
            return;
        }
        Entry e;
        e.path   = f["path"].GetString();
        e.sha256 = f["sha256"].GetString();
        e.size   = (f.HasMember("size") && f["size"].IsInt()) ? f["size"].GetInt() : 0;

        // Đường dẫn từ CDN đi thẳng vào ::fopen. Một mục "../../lib/x.so" là ghi
        // đè được ra ngoài sandbox của app, nên chặn ở đây chứ không tin server.
        if (e.path.empty() || e.path[0] == '/' || e.path.find("..") != std::string::npos)
        {
            CCLOG("BootCdn: duong dan khong hop le trong manifest: %s", e.path.c_str());
            finish();
            return;
        }

        // Băm phải đúng 64 chữ số hex. Không kiểm thì một mục sha256 rỗng đi lọt
        // theo đường tệ nhất: `sha256File()` trả chuỗi rỗng cho file không tồn tại,
        // nên "" == "" thành true và file đó bị tính là ĐÃ CÓ SẴN — kết chuyển ra
        // một cây thiếu file mà vẫn mang cờ READY.
        if (!isSha256Hex(e.sha256))
        {
            CCLOG("BootCdn: sha256 khong hop le cho %s", e.path.c_str());
            finish();
            return;
        }

        g_manifest.push_back(e);
    }

    // staging/ đang lắp dở cho một version KHÁC: KHÔNG vứt cả cây (portal đẩy dày +
    // mạng chậm thì không bao giờ lắp xong — review THẤP-10). File nào nằm đúng đường
    // dẫn với đúng sha của bản đích MỚI thì vòng dưới tự nhận lại; mọi file khác (bản
    // cũ, lệch sha, file APK đã có) bị xoá sau vòng — không trộn hai bản.
    //
    // TARGET bản mới chỉ ghi SAU khi dọn xong (review M2): app bị giết giữa vòng băm /
    // chép bên dưới thì lần sau TARGET vẫn lệch (hoặc không có) -> dọn lại từ đầu, không
    // để file của bản đích cũ lọt vào lần kết chuyển.
    //
    // Đích = version + seed APK (TARGETSEED, review vòng 15): staging/ lắp dưới APK khác thì
    // tập file "APK đã có" khác hẳn -> cũng là lắp cho đích khác, dọn như đổi version.
    std::string stagedSeed;
    readWholeFile(g_staging + "/TARGETSEED", stagedSeed);
    const bool retarget = readInt(g_staging + "/TARGET") != g_newVersion || stagedSeed != g_seedId;
    if (retarget)
    {
        ::unlink((g_staging + "/TARGET").c_str());
        ::unlink((g_staging + "/TARGETSEED").c_str());
        ::unlink((g_staging + "/READY").c_str());
        removeTree(g_staging + "/.cdnmeta");
    }
    std::set<std::string> keep;

    FileUtils::getInstance()->createDirectory(g_staging + "/");
    char ver[16];
    ::snprintf(ver, sizeof(ver), "%d", g_newVersion);

    // Lấp staging/ bằng những gì đã có sẵn. Ba nguồn, theo thứ tự rẻ dần:
    //   - seed    (bản NƯỚNG trong APK) -> KHÔNG chép: để trống staging/live cho
    //             file này, search path sẽ rơi xuống assets/. Đây là cái làm cây
    //             live/ THƯA — không nhân đôi bản đã có trong gói.
    //   - staging/ (lần tải trước bỏ dở) -> không làm gì
    //   - live/    (bản đang chạy)       -> chép sang
    // Hai nguồn đĩa nhận diện bằng SHA256 của nội dung (bảng có thể lệch, nội dung
    // thì không); seed nhận diện bằng bảng sha vì .jsc trong APK khác byte với blob.
    g_need.clear();
    g_next = 0;
    g_done = 0;
    g_active = 0;
    int reused = 0;
    int fromApk = 0;
    for (size_t i = 0; i < g_manifest.size(); i++)
    {
        const Entry& e = g_manifest[i];
        const std::string inStaging = g_staging + "/" + e.path;

        std::map<std::string, std::string>::const_iterator s = g_seedState.find(e.path);
        if (s != g_seedState.end() && s->second == e.sha256)
        {
            // APK đã có đúng file này — không tải, không nhét vào cây live/. Bản nằm sẵn
            // trong staging/ (lắp dưới APK khác, có thể ghi dở khi app bị giết) thì xoá:
            // không băm lại nó, mà để nó đi vào live/ là che bản đúng trong APK (vòng 15).
            if (pathExists(inStaging))
                ::unlink(inStaging.c_str());
            fromApk++;
            continue;
        }

        if (sha256File(inStaging) == e.sha256)
        {
            reused++;
            keep.insert(e.path);
            continue;
        }
        const std::string inLive = g_live + "/" + e.path;
        if (sha256File(inLive) == e.sha256 && copyFile(inLive, inStaging))
        {
            reused++;
            keep.insert(e.path);
            continue;
        }
        g_need.push_back(i);
    }
    if (retarget)
        pruneTree(g_staging, "", keep);
    writeText(g_staging + "/TARGET", ver);
    writeText(g_staging + "/TARGETSEED", g_seedId);
    CCLOG("BootCdn: %d file da co trong APK (seed), khong tai", fromApk);

    CCLOG("BootCdn: version %d -> %d, %d file co san, %d file phai tai",
          g_liveVersion, g_newVersion, reused, (int)g_need.size());

    g_frac.assign(g_need.size(), 0.0f);
    g_got.assign(g_need.size(), 0);
    g_tries.assign(g_need.size(), 0);
    g_sentAt.assign(g_need.size(), 0.0);
    pump();
}

// ════════════════════════════════════════════════════════════════════
// TÊN GÓI
// ════════════════════════════════════════════════════════════════════

/**
 * Thư mục trên CDN gắn với packageName, vì gói này mang cả `main.js`,
 * `project.json` và phần vỏ — mỗi bản app một bộ riêng.
 */
std::string packageName()
{
#if (CC_TARGET_PLATFORM == CC_PLATFORM_ANDROID)
    JniMethodInfo t;
    if (JniHelper::getStaticMethodInfo(t, "org/cocos2dx/lib/Cocos2dxHelper",
                                       "getCocos2dxPackageName", "()Ljava/lang/String;"))
    {
        jstring js = (jstring)t.env->CallStaticObjectMethod(t.classID, t.methodID);
        std::string out = JniHelper::jstring2string(js);
        t.env->DeleteLocalRef(js);
        t.env->DeleteLocalRef(t.classID);
        return out;
    }
#elif (CC_TARGET_PLATFORM == CC_PLATFORM_IOS)
    // iOS: bundle id (NSBundle mainBundle). Thư mục portals/<bundle id> chưa có trên
    // CDN thì manifest hỏng -> vào app bằng bản đóng gói sẵn, y như Android mất mạng.
    return rgIosBundleId();
#endif
    return "";
}

}   // namespace

// ════════════════════════════════════════════════════════════════════
// CỬA VÀO
// ════════════════════════════════════════════════════════════════════

std::string BootCdn::sha256Hex(const std::string& s)
{
    return sha256Buffer(reinterpret_cast<const unsigned char*>(s.data()), s.size());
}

std::string BootCdn::sha256HexBuf(const unsigned char* data, size_t len)
{
    return sha256Buffer(data ? data : reinterpret_cast<const unsigned char*>(""), len);
}

void BootCdn::begin(const BootCdn::ReadyCallback& onReady)
{
    g_onReady  = onReady;
    g_finished = false;

    std::string writable = FileUtils::getInstance()->getWritablePath();
    if (writable.empty())
    {
        // Không có chỗ ghi thì không có cách nào cập nhật. Vào app bằng bản
        // trong APK, im lặng.
        finish();
        return;
    }
    if (writable[writable.size() - 1] != '/')
        writable += "/";

    g_root    = writable + "cdn/";
    g_live    = noSlash(g_root + "live");
    g_staging = noSlash(g_root + "staging");

#if (CC_TARGET_PLATFORM == CC_PLATFORM_IOS) && defined(RG_IOS_BUNDLED_JS) && RG_IOS_BUNDLED_JS
    // Nhánh ios, bản DEV (build setting RG_IOS_BUNDLED_JS=1, mặc định ở Debug): portal trên CDN
    // (cdn/portals/<id>/) hiện là JS bản Android, chưa có các nhánh OS_IOS của nhánh ios -> chạy
    // thẳng src/ res/ trong gói app, không tải/không dùng cây live/. Release (=0) đi CDN như Android.
    CCLOG("BootCdn: RG_IOS_BUNDLED_JS=1 -> bo qua CDN, chay JS/tai nguyen trong goi app");
    g_useLive = false;
    g_liveVersion = 0;
    finish();
    return;
#endif

    FileUtils::getInstance()->createDirectory(g_root);

    // Dọn dở dang của phiên trước TRƯỚC khi hỏi gì: có thể lần mở trước đã tải
    // xong hết rồi chết ngay lúc kết chuyển.
    promote();
    // Cây cũ bị giết giữa lúc xoá (dropLive) — đã không còn tên live/, xoá nốt.
    removeTree(g_root + "live.old");

    // Nạp seed (manifest nướng trong APK) làm baseline: biết bản APK "coi như đã
    // có" những file nào ở sha nào. Nạp SỚM — trước cả quyết định dùng live/ — vì
    // còn phải so seedVersion với liveVersion ngay dưới đây. Không phụ thuộc
    // packageName nên gọi được ở đây.
    loadSeed();

    g_liveVersion = readInt(g_live + "/.cdnmeta/version");

    // LÁ CHẮN CHỐNG OVERLAY MỐC. live/ là bản tải từ một version CDN nào đó ở lần
    // mở trước. Nếu nó CŨ HƠN gói APK đang chạy (thường gặp khi vừa cài APK mới
    // build từ commit mới hơn CDN), để nguyên thì live/ nằm trên đầu search path
    // sẽ CHE mất code mới trong APK — app chạy code cũ dù vừa cập nhật. Xoá thẳng,
    // quay về đọc assets/ trong gói (bản mới). So VERSION chứ không so sha vì sha
    // chỉ biết hai bản KHÁC nhau, không biết bản nào mới hơn.
    if (g_liveVersion != 0 && g_liveVersion < g_seedVersion)
    {
        CCLOG("BootCdn: live/ version %d < seed %d — overlay moc, xoa de dung ban APK moi",
              g_liveVersion, g_seedVersion);
        dropLive(g_root, g_live);
        g_liveVersion = 0;
    }

    // Cây do APK KHÁC dựng mà lệch seed APK này: không dùng (chạy thuần APK), dựng lại ở
    // onManifest. Không tăng BOOTFAIL cho cây không dùng tới.
    g_resync = false;
    g_seedNote = "";
    g_seedMiss = 0;
    g_useLive = checkLiveSeed() ? guard() : false;

    const std::string pkg = packageName();
    if (pkg.empty())
    {
        // Không biết mình là bản app nào thì không biết hỏi thư mục nào trên
        // CDN. Vẫn dùng được cây live/ đã có sẵn, chỉ là không cập nhật thêm.
        CCLOG("BootCdn: khong lay duoc packageName, bo qua vong kiem tra CDN");
        finish();
        return;
    }
#if (CC_TARGET_PLATFORM == CC_PLATFORM_IOS)
    // Bundle id iOS trung packageName Android ma JS hai nhanh khac nhau -> portal iOS thu muc rieng
    // (cloudflare/publish-cdn.py portal --platform ios, day tu cay nhanh ios).
    g_remote = "portals/ios/" + pkg;
#else
    g_remote = "portals/" + pkg;
#endif

    // Móc test CHỈ cho hai bản app test (cùng DEV_PKGS của CdnUpdater.js): file
    // boot_fault chứa số N -> N blob đầu tiên bị coi là sha lệch, để thử đường
    // thử lại blob (retryBlob) trên máy. Ăn một lần rồi xoá.
    if (pkg == "com.app.test" || pkg == "com.app.test.portrait")
    {
        const std::string flag = "/sdcard/Android/data/" + pkg + "/files/boot_fault";
        FileUtils* fu = FileUtils::getInstance();
        if (fu->isFileExist(flag))
        {
            g_faultLeft = ::atoi(fu->getStringFromFile(flag).c_str());
            fu->removeFile(flag);
            CCLOG("BootCdn: moc test gia sha lech %d blob", g_faultLeft);
        }
    }

    // Cửa sổ im lặng sau ngày duyệt: cùng cách xử lý như không có mạng — vào thẳng app bằng
    // bản đang có, không tốn round-trip hỏi manifest. Đặt TRƯỚC hasActiveNetwork() vì khỏi
    // cần hỏi hệ thống tình trạng mạng khi đã biết chắc không hỏi gì.
    if (inQuietWindow())
    {
        finish();
        return;
    }

    // Máy không có mạng nào (máy bay, tắt cả wifi lẫn dữ liệu): khỏi hỏi manifest, vào
    // app ngay bằng bản đang có — không ngồi hạn kManifestDeadlineSec (review TB-3).
    // Không đụng số MFMISS: lần mở có mạng sau vẫn xen kẽ như cũ.
    if (!hasActiveNetwork())
    {
        CCLOG("BootCdn: may khong co mang nao, vao app bang ban dang co");
        finish();
        return;
    }

    // Cây live/ lên đầu search path TRƯỚC khi dựng splash (anh 13/12): splash C++ đọc tranh nền, ray / thân /
    // đầu thanh nạp, font... bằng đường dẫn tương đối — gắn ở finish() như cũ thì splash luôn đọc bản trong
    // APK, đổi ảnh splash trên CDN không bao giờ tới (thấy ảnh cũ rồi mới nhảy sang ảnh mới ở màn JS).
    // g_useLive đã qua checkLiveSeed + guard() ở trên: cây hỏng / lệch seed thì không gắn. Mã hoá APK / CDN
    // lệch nhau vẫn đọc đúng: RgFileUtils thử tên băm rồi tên thật trong TỪNG search path, tự giải "RGRS".
    if (g_useLive)
        installSearchPaths();

    BootSplash::show();
    BootSplash::setProgress(-1.0f);
    // Lúc này chưa biết có gì để tải nên chưa vẽ thanh, mà màn splash cũng không
    // còn logo (xem BootSplash.h) — không viết gì thì cả khúc hỏi manifest là màn
    // hình đen trơn, dài tới kManifestTimeoutSec giây trên mạng rác.
    // 30/09: chuỗi rỗng = màn splash tự xoay các câu "CHECKING UPDATES..." (xem
    // BootSplash.h), không còn "Loading..." đứng trơ.
    BootSplash::setNote("");

    // Đồng hồ chết: kStallSec giây liền không có byte nào về, hoặc chạm trần
    // kHardDeadlineSec, là vào app bằng bản đang có; phần đã tải nằm lại trong
    // staging/ và lần mở sau đi tiếp chứ không làm lại từ đầu. Byte về (nhịp
    // progress, blob xong, manifest xong) thì lùi g_idleSec về 0.
    g_idleSec = 0;
    g_elapsedSec = 0;
    g_manifestAny = false;
    g_mfMiss = readInt(mfMissPath());   // không có / hỏng / âm -> 0
    if (g_mfMiss > 1000)
        g_mfMiss = 0;
    {
        // Ghi lại chính số đếm mỗi lần mở = thử đĩa còn ghi được không. Không ghi nổi
        // (đĩa đầy...) thì lần hết hạn này cũng không ghi được -> không bao giờ có lần
        // "sau một lần hết hạn": luôn hạn dài, mạng kém vẫn còn cửa cập nhật (Q3).
        char buf[16];
        ::snprintf(buf, sizeof(buf), "%d", g_mfMiss);
        if (!writeText(mfMissPath(), buf))
            g_mfDeadline = kManifestDeadlineLongSec;
        else
            g_mfDeadline = (g_mfMiss % 2 == 1) ? kManifestDeadlineLongSec : kManifestDeadlineSec;
    }
    Director::getInstance()->getScheduler()->schedule(
        [](float dt) {
            if (g_finished)
                return;
            // Một khung nặng (băm cây staging/, nạp ảnh splash) không được tính
            // thành cả quãng "mạng im".
            if (dt > 1.0f)
                dt = 1.0f;
            g_idleSec += dt;
            g_elapsedSec += dt;
            if (!g_manifestAny && g_elapsedSec >= g_mfDeadline)
            {
                CCLOG("BootCdn: manifest khong ve byte nao sau %d giay (lan het han %d), vao app bang ban dang co",
                      (int)g_mfDeadline, g_mfMiss + 1);
                mfMissBump();
                finish();
            }
            // Pha manifest (chưa byte nào) đã có hạn riêng ở trên — hạn dài 15 s không
            // được kStallSec 10 s cắt ngang.
            else if (g_manifestAny && g_idleSec >= kStallSec)
            {
                CCLOG("BootCdn: %d giay khong nhan them byte nao (%d/%d file), vao app bang ban dang co",
                      (int)kStallSec, (int)g_done, (int)g_need.size());
                finish();
            }
            else if (g_elapsedSec >= kHardDeadlineSec)
            {
                CCLOG("BootCdn: het %d giay (%d/%d file), vao app bang ban dang co",
                      (int)kHardDeadlineSec, (int)g_done, (int)g_need.size());
                finish();
            }
        },
        &g_root, kWatchTickSec, CC_REPEAT_FOREVER, 0, false, kDeadlineKey);

    // Mọi lỗi rơi về cùng một chỗ: vào app bằng bản đang có. Không mạng, 404,
    // hết giờ, đứt giữa chừng — không phân biệt, vì cách xử lý giống hệt nhau và
    // phân biệt chỉ đẻ thêm nhánh không ai đi.
    auto onError = [](const network::DownloadTask& task, int errorCode,
                      int errorCodeInternal, const std::string& errorStr) {
        if (g_finished)
            return;
        CCLOG("BootCdn: %s that bai (%d/%d) %s - dung ban dang co",
              task.identifier.c_str(), errorCode, errorCodeInternal, errorStr.c_str());
        // Manifest hỏng mà chưa về byte nào cũng là một lần "hết hạn" (xem
        // kManifestDeadlineLongSec): máy mất mạng hẳn thì xen kẽ hạn ngắn / dài.
        if (!g_manifestAny)
            mfMissBump();
        finish();
    };

    network::DownloaderHints hints;
    hints.countOfMaxProcessingTasks = 1;
    hints.tempFileNameSuffix        = ".tmp";

    hints.timeoutInSeconds = g_mfDeadline > kManifestDeadlineSec ? kManifestTimeoutLongSec : kManifestTimeoutSec;
    g_dlManifest.reset(new network::Downloader(hints));

    // Blob bay song song (xem kBlobParallel); hàng đợi của Cocos2dxDownloader.java
    // giữ đúng số lượt này, thừa thì xếp hàng.
    hints.countOfMaxProcessingTasks = kBlobParallel;
    hints.timeoutInSeconds = kBlobTimeoutSec;
    g_dlBlob.reset(new network::Downloader(hints));

    // Callback của Downloader chạy trên GL thread (Cocos2dxDownloader.java:268
    // và :287 đều bọc trong runOnGLThread), nên từ đây tới finish() không có
    // biến nào cần khoá.
    g_dlManifest->onDataTaskSuccess = [](const network::DownloadTask&,
                                         std::vector<unsigned char>& data) {
        if (g_finished)
            return;
        g_idleSec = 0;
        manifestAlive();
        onManifest(data);
    };
    // Chỉ để biết manifest đã có byte về (kManifestDeadlineSec), không vẽ gì.
    g_dlManifest->onTaskProgress = [](const network::DownloadTask&, int64_t, int64_t, int64_t) {
        if (g_finished)
            return;
        g_idleSec = 0;
        manifestAlive();
    };
    g_dlBlob->onDataTaskSuccess = [](const network::DownloadTask& task,
                                     std::vector<unsigned char>& data) {
        if (g_finished)
            return;
        // identifier là vị trí trong g_need mà pump() đặt. Vẫn kiểm: một callback
        // tới muộn, tới lặp hay mang identifier lạ sẽ đọc ra ngoài vector, và một
        // cú sập ở đây là app không mở được — đúng thứ cả cơ chế này sinh ra để tránh.
        const int k = needPos(task);
        if (k < 0 || g_got[k])
        {
            CCLOG("BootCdn: callback blob lac chi so (%s), bo qua", task.identifier.c_str());
            return;
        }
        g_idleSec = 0;
        onBlob((size_t)k, g_manifest[g_need[k]], data);
    };

    // Nhịp tải của blob đang chạy. Cùng luồng với hai callback trên:
    // Cocos2dxDownloader.java:268 bọc nativeOnProgress trong runOnGLThread y hệt.
    // Chỉ gắn cho g_dlBlob — manifest là một file bé xíu, vẽ tiến độ cho nó vô nghĩa.
    g_dlBlob->onTaskProgress = [](const network::DownloadTask& task,
                                  int64_t /*bytesReceived*/,
                                  int64_t totalBytesReceived,
                                  int64_t totalBytesExpected) {
        if (g_finished)
            return;
        // Có byte về là mạng còn sống: lùi đồng hồ im lặng, kể cả khi không biết tỉ lệ.
        g_idleSec = 0;
        // Không có Content-Length thì không suy ra tỉ lệ được. Bỏ qua chứ đừng
        // đoán bừa: thanh vẫn nằm ở mốc theo file như cũ, tệ hơn nhưng không sai.
        if (totalBytesExpected <= 0)
            return;
        const int k = needPos(task);
        if (k < 0 || g_got[k])
            return;
        float f = (float)((double)totalBytesReceived / (double)totalBytesExpected);
        g_frac[k] = f < 0 ? 0 : (f > 1.0f ? 1.0f : f);
        setBlobProgress();
    };

    g_dlManifest->onTaskError = onError;
    // Blob hỏng thì thử lại vài lần (retryBlob) trước khi rơi về onError như cũ.
    g_dlBlob->onTaskError = [onError](const network::DownloadTask& task, int errorCode,
                                      int errorCodeInternal, const std::string& errorStr) {
        if (g_finished)
            return;
        const int k = needPos(task);
        if (k >= 0 && !g_got[k])
        {
            CCLOG("BootCdn: blob %s loi (%d/%d) %s", task.identifier.c_str(), errorCode,
                  errorCodeInternal, errorStr.c_str());
            // Lỗi mạng TỨC THÌ (không phản hồi HTTP, chưa byte nào, hỏng ngay sau khi
            // phát: máy bay, DNS, bị từ chối) thì thử lại vô ích — vào app ngay.
            const bool instant = errorCodeInternal == 0 && (size_t)k < g_frac.size() && g_frac[k] <= 0.0f &&
                                 (size_t)k < g_sentAt.size() && nowSec() - g_sentAt[k] < 2.0;
            if (!instant && retryBlob((size_t)k))
                return;
        }
        onError(task, errorCode, errorCodeInternal, errorStr);
    };

    g_dlManifest->createDownloadDataTask(
        std::string(kBaseUrl) + "/" + g_remote + "/manifest.json", "manifest");
}
