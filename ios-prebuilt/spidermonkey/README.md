# SpiderMonkey arm64 cho build may that (Xcode Cloud)

libjs_static_arm64.a = lat arm64 cua frameworks/cocos2d-x/external/spidermonkey/prebuilt/ios/libjs_static.a,
tach bang `lipo -thin arm64` + `libtool -static` tren Mac (Xcode 15.1) ngay 08/12/2026. Ban fat goc bi linker
Xcode 27 bo member ("64-bit mach-o not 8-byte aligned"). ci_post_clone.sh chep de len ban goc sau buoc jsbcc.
