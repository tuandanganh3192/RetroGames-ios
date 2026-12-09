// jsbcc (macOS) — bien .js thanh bytecode SpiderMonkey 33 (.jsc) cho ban iOS Release.
//
// Ban Android dung tools/jsc-protect/jsbcc/jsbcc.exe (Windows, cocos2d-console). Mac khong chay
// duoc .exe nen dung lai bang ma nay, link libjs_static.a ban mac cua chinh repo
// (frameworks/cocos2d-x/external/spidermonkey/prebuilt/mac) — cung SpiderMonkey 33 voi ban iOS/Android.
// Cach bien dich giong jsbcc goc: setUTF8 + setSourceIsLazy (khong nhung ma nguon vao .jsc,
// Function.toString = "[sourceless code]") + ten file = duong dan truyen vao.
// Da so: cung ten file vao -> .jsc trung tung byte voi jsbcc.exe (docs/ios/MAC.md).
//
// Build: scripts/ios/jsbcc/build_jsbcc.sh  ->  build/ios-tools/jsbcc
// Dung:  jsbcc <in.js> <out.jsc>     (ma thoat khac 0 neu loi)
#include "jsapi.h"
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

static const JSClass global_class = {
    "global", JSCLASS_GLOBAL_FLAGS,
    JS_PropertyStub, JS_DeletePropertyStub, JS_PropertyStub, JS_StrictPropertyStub,
    JS_EnumerateStub, JS_ResolveStub, JS_ConvertStub, nullptr,
    nullptr, nullptr, nullptr,
    JS_GlobalObjectTraceHook
};

static bool g_error = false;

static void reportError(JSContext *cx, const char *message, JSErrorReport *report) {
    fprintf(stderr, "%s:%u: %s\n",
            report && report->filename ? report->filename : "<no filename>",
            report ? (unsigned)report->lineno : 0u, message);
    g_error = true;
}

static bool readFile(const char *path, std::vector<char> &out) {
    FILE *f = fopen(path, "rb");
    if (!f) return false;
    char buf[65536];
    size_t n;
    while ((n = fread(buf, 1, sizeof buf, f)) > 0) out.insert(out.end(), buf, buf + n);
    fclose(f);
    return true;
}

int main(int argc, char **argv) {
    if (argc != 3) {
        fprintf(stderr, "dung: %s <in.js> <out.jsc>\n", argv[0]);
        return 2;
    }
    const char *in = argv[1], *out = argv[2];
    std::vector<char> src;
    if (!readFile(in, src)) { fprintf(stderr, "khong doc duoc %s\n", in); return 1; }

    if (!JS_Init()) { fprintf(stderr, "JS_Init loi\n"); return 1; }
    JSRuntime *rt = JS_NewRuntime(32L * 1024L * 1024L);
    JSContext *cx = rt ? JS_NewContext(rt, 32 * 1024) : nullptr;
    if (!cx) { fprintf(stderr, "khong tao duoc runtime\n"); return 1; }
    JS_SetErrorReporter(cx, reportError);

    int rc = 1;
    {
        JSAutoRequest ar(cx);
        JS::CompartmentOptions opts;
        opts.setVersion(JSVERSION_LATEST);
        JS::RootedObject global(cx, JS_NewGlobalObject(cx, &global_class, nullptr,
                                                       JS::DontFireOnNewGlobalHook, opts));
        if (global) {
            JSAutoCompartment ac(cx, global);
            if (JS_InitStandardClasses(cx, global)) {
                JS::CompileOptions op(cx);
                op.setUTF8(true);
                op.setSourceIsLazy(true);
                op.setFileAndLine(in, 1);
                JS::RootedScript script(cx);
                JS::RootedObject obj(cx, global);
                bool ok = JS::Compile(cx, obj, op, src.data(), src.size(), &script);
                if (ok && script && !g_error) {
                    uint32_t len = 0;
                    void *data = JS_EncodeScript(cx, script, &len);
                    if (data && len > 0) {
                        FILE *f = fopen(out, "wb");
                        if (f && fwrite(data, 1, len, f) == len && fclose(f) == 0) rc = 0;
                        else fprintf(stderr, "khong ghi duoc %s\n", out);
                    } else {
                        fprintf(stderr, "JS_EncodeScript loi: %s\n", in);
                    }
                    js_free(data);
                } else {
                    fprintf(stderr, "bien dich loi: %s\n", in);
                }
            }
        }
    }
    JS_DestroyContext(cx);
    JS_DestroyRuntime(rt);
    JS_ShutDown();
    return rc;
}
