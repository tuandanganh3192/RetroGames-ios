#include "CdnNative.h"
#include "BootCdn.h"

#include "cocos2d.h"
#include "json/document.h"
#include "scripting/js-bindings/manual/ScriptingCore.h"
#include "scripting/js-bindings/manual/cocos2d_specifics.hpp"
#include "scripting/js-bindings/manual/js_manual_conversions.h"

#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>

#include <condition_variable>
#include <deque>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

USING_NS_CC;

// Xem CdnNative.h cho hợp đồng với JS. Ở đây chỉ ghi những gì không đọc ra được
// từ hợp đồng.
//
// MỘT luồng nền cho mọi việc, chạy hết đời app (không join: app bị giết là xong).
// Một luồng là đủ: việc là đọc/ghi đĩa + băm C++ (vài chục MB/s), nhanh hơn mạng
// nhiều lần; nhiều luồng chỉ tranh đĩa. Việc xếp hàng, làm lần lượt.
//
// Không đối tượng JS nào đi qua luồng nền. Callback JS nằm trong g_cbs (chỉ luồng
// cocos đụng tới), việc nền chỉ mang số hiệu; kết quả quay về qua
// Scheduler::performFunctionInCocosThread rồi mới tra bảng và gọi JS.

namespace {

const int kVersion = 1;

// ── luồng nền ──────────────────────────────────────────────────────────

std::mutex                         g_mu;
std::condition_variable            g_cv;
std::deque<std::function<void()>>  g_queue;
bool                               g_started = false;

void workerLoop()
{
    for (;;)
    {
        std::function<void()> job;
        {
            std::unique_lock<std::mutex> lk(g_mu);
            g_cv.wait(lk, [] { return !g_queue.empty(); });
            job = std::move(g_queue.front());
            g_queue.pop_front();
        }
        // Mỗi việc tự bắt ngoại lệ của mình và trả mã 3 (xem post ở hai binding);
        // đây chỉ là lưới cuối để luồng không chết (luồng chết = mọi việc sau treo
        // tới hạn NATIVE_TIMEOUT_MS của JS).
        try { job(); } catch (...) {}
    }
}

/** false nếu không dựng được luồng (máy cạn tài nguyên): bên gọi báo code 3. */
bool post(std::function<void()> job)
{
    std::lock_guard<std::mutex> lk(g_mu);
    if (!g_started)
    {
        try
        {
            std::thread(workerLoop).detach();
        }
        catch (...)
        {
            return false;
        }
        g_started = true;
    }
    g_queue.push_back(std::move(job));
    g_cv.notify_one();
    return true;
}

// ── callback JS (chỉ luồng cocos) ──────────────────────────────────────

int g_nextId = 1;
std::map<int, std::shared_ptr<JSFunctionWrapper>> g_cbs;

int keepCallback(JSContext* cx, JS::HandleValue fn)
{
    JS::RootedObject thisObj(cx, JS::CurrentGlobalOrNull(cx));
    std::shared_ptr<JSFunctionWrapper> w(new JSFunctionWrapper(cx, thisObj, fn));
    const int id = g_nextId++;
    g_cbs[id] = w;
    return id;
}

/** Gọi trên luồng NỀN: đẩy kết quả về luồng cocos rồi gọi callback JS số `id`. */
void reply(int id, int code, const std::string& msg, int doneCount, bool withCount)
{
    Director::getInstance()->getScheduler()->performFunctionInCocosThread([=]() {
        auto it = g_cbs.find(id);
        if (it == g_cbs.end())
            return;
        std::shared_ptr<JSFunctionWrapper> fn = it->second;
        g_cbs.erase(it);

        ScriptingCore* sc = ScriptingCore::getInstance();
        JSContext* cx = sc->getGlobalContext();
        if (!cx)
            return;
        JS::RootedValue vCode(cx, INT_TO_JSVAL(code));
        JS::RootedValue vMsg(cx, std_string_to_jsval(cx, msg));
        JS::RootedValue vDone(cx, INT_TO_JSVAL(doneCount));
        JS::RootedValue rval(cx);
        jsval argv[3];
        argv[0] = vCode;
        argv[1] = vMsg;
        argv[2] = vDone;
        bool ok = fn->invoke(withCount ? 3 : 2, argv, &rval);
        if (!ok && JS_IsExceptionPending(cx))
            JS_ReportPendingException(cx);
    });
}

// ── đĩa ────────────────────────────────────────────────────────────────

/** mkdir -p cho thư mục cha của `path`. */
void ensureParent(const std::string& path)
{
    std::string cur;
    size_t pos = 0;
    for (;;)
    {
        const size_t slash = path.find('/', pos);
        if (slash == std::string::npos)
            break;
        cur = path.substr(0, slash);
        pos = slash + 1;
        if (cur.empty())
            continue;
        ::mkdir(cur.c_str(), 0755);   // có rồi thì EEXIST, bỏ qua
    }
}

bool readAll(const std::string& path, std::vector<unsigned char>& out)
{
    FILE* f = ::fopen(path.c_str(), "rb");
    if (!f)
        return false;
    out.clear();
    unsigned char buf[65536];
    size_t n;
    while ((n = ::fread(buf, 1, sizeof(buf), f)) > 0)
        out.insert(out.end(), buf, buf + n);
    const bool ok = !::ferror(f);
    ::fclose(f);
    return ok;
}

/** Ghi `len` byte ra `path` (ghi đè). false nếu mở / ghi / đóng hỏng. */
bool writeAll(const std::string& path, const unsigned char* data, size_t len)
{
    ensureParent(path);
    FILE* f = ::fopen(path.c_str(), "wb");
    if (!f)
        return false;
    const size_t n = len ? ::fwrite(data, 1, len, f) : 0;
    const bool ok = (n == len) && (::fflush(f) == 0);
    return (::fclose(f) == 0) && ok;
}

/**
 * Ghi qua file tạm rồi đổi tên: không bao giờ để lại file đích dở dang. Đuôi
 * ".ntmp" chứ không ".tmp": đường JS (_unpackJs) ghi path + ".tmp" vào cùng
 * staging/, và một việc native quá hạn (JS đã rơi về JS) vẫn có thể đang chạy.
 */
bool writeAtomic(const std::string& path, const unsigned char* data, size_t len)
{
    const std::string tmp = path + ".ntmp";
    if (!writeAll(tmp, data, len))
    {
        ::remove(tmp.c_str());
        return false;
    }
    if (::rename(tmp.c_str(), path.c_str()) != 0)
    {
        ::remove(tmp.c_str());
        return false;
    }
    return true;
}

// ── việc ───────────────────────────────────────────────────────────────

struct Piece
{
    std::string path;
    std::string sha256;
    double      offset;
    double      size;
};

void doUnpack(int id, const std::string& chunkPath, double chunkSize, const std::string& staging,
              const std::vector<Piece>& list)
{
    std::vector<unsigned char> data;
    if (!readAll(chunkPath, data))
    {
        reply(id, 1, "khong doc duoc file manh", 0, true);
        return;
    }
    if ((double)data.size() != chunkSize)
    {
        reply(id, 1, "dai " + std::to_string(data.size()) + " byte, manifest noi " +
                     std::to_string((long long)chunkSize), 0, true);
        return;
    }
    int done = 0;
    for (const Piece& p : list)
    {
        if (p.offset < 0 || p.size < 0 || p.offset + p.size > (double)data.size())
        {
            reply(id, 1, "muc " + p.path + " vuot manh", done, true);
            return;
        }
        const unsigned char* at = data.empty() ? nullptr : &data[0] + (size_t)p.offset;
        const std::string got = BootCdn::sha256HexBuf(at, (size_t)p.size);
        if (got != p.sha256)
        {
            reply(id, 1, "file " + p.path + " sha256 " + got + ", manifest noi " + p.sha256, done, true);
            return;
        }
        if (!writeAtomic(staging + p.path, at, (size_t)p.size))
        {
            reply(id, 2, "khong ghi duoc " + staging + p.path + " (errno " + std::to_string(errno) + ")",
                  done, true);
            return;
        }
        done++;
    }
    reply(id, 0, "", done, true);
}

void doWriteVerified(int id, const std::shared_ptr<std::vector<unsigned char>>& data,
                     const std::string& sha256, const std::string& path)
{
    const unsigned char* p = data->empty() ? nullptr : &(*data)[0];
    const std::string got = BootCdn::sha256HexBuf(p, data->size());
    if (got != sha256)
    {
        reply(id, 1, "sha256 " + got + ", manifest noi " + sha256, 0, false);
        return;
    }
    if (!writeAll(path, p, data->size()))
    {
        ::remove(path.c_str());
        reply(id, 2, "khong ghi duoc " + path + " (errno " + std::to_string(errno) + ")", 0, false);
        return;
    }
    reply(id, 0, "", 0, false);
}

bool isSha(const std::string& s)
{
    if (s.size() != 64)
        return false;
    for (char c : s)
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')))
            return false;
    return true;
}

/** Gọi callback NGAY (vẫn qua hàng của scheduler, không lồng trong lời gọi JS). */
void replySoon(int id, int code, const std::string& msg, bool withCount)
{
    reply(id, code, msg, 0, withCount);
}

// ── binding ────────────────────────────────────────────────────────────

// unpack(chunkPath, chunkSize, stagingDir, filesJson, cb)
bool js_cdn_unpack(JSContext* cx, uint32_t argc, jsval* vp)
{
    JS::CallArgs args = JS::CallArgsFromVp(argc, vp);
    if (argc != 5 || JS_TypeOfValue(cx, args.get(4)) != JSTYPE_FUNCTION)
    {
        JS_ReportError(cx, "cdnNative.unpack: can 5 tham so, tham so cuoi la ham");
        return false;
    }
    std::string chunkPath, staging, json;
    double chunkSize = -1;
    bool ok = jsval_to_std_string(cx, args.get(0), &chunkPath);
    ok = ok && JS::ToNumber(cx, args.get(1), &chunkSize);
    ok = ok && jsval_to_std_string(cx, args.get(2), &staging);
    ok = ok && jsval_to_std_string(cx, args.get(3), &json);
    const int id = keepCallback(cx, args.get(4));
    args.rval().setUndefined();

    std::vector<Piece> list;
    std::string bad;
    if (!ok || chunkPath.empty() || staging.empty() || !(chunkSize >= 0))
        bad = "tham so sai";
    if (bad.empty())
    {
        rapidjson::Document doc;
        doc.Parse<0>(json.c_str());
        if (doc.HasParseError() || !doc.IsArray())
            bad = "filesJson hong";
        else
        {
            for (rapidjson::SizeType i = 0; i < doc.Size() && bad.empty(); i++)
            {
                const rapidjson::Value& f = doc[i];
                if (!f.IsObject() || !f.HasMember("path") || !f["path"].IsString()
                    || !f.HasMember("sha256") || !f["sha256"].IsString()
                    || !f.HasMember("offset") || !f["offset"].IsNumber()
                    || !f.HasMember("size") || !f["size"].IsNumber())
                {
                    bad = "muc " + std::to_string(i) + " thieu path/sha256/offset/size";
                    break;
                }
                Piece p;
                p.path = f["path"].GetString();
                p.sha256 = f["sha256"].GetString();
                p.offset = f["offset"].GetDouble();
                p.size = f["size"].GetDouble();
                // Đường dẫn tương đối, không leo ra ngoài staging.
                if (p.path.empty() || p.path[0] == '/' || p.path.find("..") != std::string::npos || !isSha(p.sha256))
                {
                    bad = "muc " + std::to_string(i) + " path/sha256 khong hop le";
                    break;
                }
                list.push_back(p);
            }
        }
    }
    if (!bad.empty())
    {
        replySoon(id, 3, bad, true);
        return true;
    }
    // Ngoại lệ C++ (vd bad_alloc khi đọc mảnh) -> trả mã 3 để JS làm lại bằng JS ngay,
    // không bỏ callback nằm trong g_cbs và JS ngồi chờ hết hạn.
    if (!post([=]() {
            try { doUnpack(id, chunkPath, chunkSize, staging, list); }
            catch (...) { reply(id, 3, "ngoai le C++ khi cat manh", 0, true); }
        }))
        replySoon(id, 3, "khong dung duoc luong nen", true);
    return true;
}

// writeVerified(uint8array, sha256, path, cb)
bool js_cdn_writeVerified(JSContext* cx, uint32_t argc, jsval* vp)
{
    JS::CallArgs args = JS::CallArgsFromVp(argc, vp);
    if (argc != 4 || JS_TypeOfValue(cx, args.get(3)) != JSTYPE_FUNCTION)
    {
        JS_ReportError(cx, "cdnNative.writeVerified: can 4 tham so, tham so cuoi la ham");
        return false;
    }
    const int id = keepCallback(cx, args.get(3));
    args.rval().setUndefined();

    std::shared_ptr<std::vector<unsigned char>> data(new std::vector<unsigned char>());
    std::string sha, path;
    bool ok = args.get(0).isObject();
    if (ok)
    {
        // Chép NGAY trên luồng cocos (giống writeDataToFile của JSB): mảng JS có
        // thể bị GC dời / vứt sau khi hàm này trả về.
        JSObject& obj = args.get(0).toObject();
        if (JS_IsUint8Array(&obj))
        {
            const uint32_t len = JS_GetArrayBufferViewByteLength(&obj);
            const uint8_t* buf = (const uint8_t*)JS_GetArrayBufferViewData(&obj);
            if (len && buf)
                data->assign(buf, buf + len);
        }
        else
            ok = false;
    }
    ok = ok && jsval_to_std_string(cx, args.get(1), &sha);
    ok = ok && jsval_to_std_string(cx, args.get(2), &path);
    if (!ok || !isSha(sha) || path.empty())
    {
        replySoon(id, 3, "tham so sai", false);
        return true;
    }
    if (!post([=]() {
            try { doWriteVerified(id, data, sha, path); }
            catch (...) { reply(id, 3, "ngoai le C++ khi ghi file", 0, false); }
        }))
        replySoon(id, 3, "khong dung duoc luong nen", false);
    return true;
}

}   // namespace

void register_cdn_native(JSContext* cx, JS::HandleObject global)
{
    JS::RootedObject jsbObj(cx);
    get_or_create_js_obj(cx, global, "jsb", &jsbObj);
    if (!jsbObj)
        return;
    JS::RootedObject nat(cx, JS_NewObject(cx, nullptr, JS::NullPtr(), JS::NullPtr()));
    if (!nat)
        return;
    JS::RootedValue ver(cx, INT_TO_JSVAL(kVersion));
    JS_SetProperty(cx, nat, "version", ver);
    JS_DefineFunction(cx, nat, "unpack", js_cdn_unpack, 5, JSPROP_READONLY | JSPROP_PERMANENT);
    JS_DefineFunction(cx, nat, "writeVerified", js_cdn_writeVerified, 4, JSPROP_READONLY | JSPROP_PERMANENT);
    JS::RootedValue natVal(cx, OBJECT_TO_JSVAL(nat));
    JS_SetProperty(cx, jsbObj, "cdnNative", natVal);
}
