/** RGLibrary — xem RGLibrary.h. Log mọi bước với tiền tố "RGLib:". */
#if !__has_feature(objc_arc)
#error "RGLibrary.mm phai bien dich voi -fobjc-arc"
#endif

#import "RGLibrary.h"

#import <PhotosUI/PhotosUI.h>   // PHPicker (iOS 14+, PhotosUI link yếu — setup_xcodeproj.rb); iOS 13: UIImagePickerController

#import "NativeUtilsIOS.h"
#import "RGWifiServer.h"
#import "emulator/RGEmulatorBridge.h"
#import "emulator/RGEmulatorPaths.h"
#import "emulator/RGEmulatorViewController.h"

#include <CommonCrypto/CommonDigest.h>
#include <stdio.h>
#include <string>

#include "emulator/core/rg_zip.h"

// ═════════════════════════════════════════════════════════════════════════════
// Bảng hệ máy / đuôi tệp (hợp đồng)
// ═════════════════════════════════════════════════════════════════════════════

static NSArray<NSString *> *rgSystems(void)
{
    return @[ @"nes", @"snes", @"gb", @"gbc", @"gba", @"genesis", @"sms", @"gg", @"ps1" ];
}

/** Đuôi (chữ thường, không chấm) -> hệ. .bin = genesis (trừ khi .cue cùng lô trỏ tới -> ps1, xử lý riêng). */
static NSString *rgSystemForExt(NSString *ext)
{
    static NSDictionary *m;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        m = @{ @"nes": @"nes", @"sfc": @"snes", @"smc": @"snes", @"gb": @"gb", @"gbc": @"gbc", @"gba": @"gba",
               @"md": @"genesis", @"gen": @"genesis", @"smd": @"genesis", @"bin": @"genesis", @"sms": @"sms",
               @"gg": @"gg", @"cue": @"ps1", @"chd": @"ps1", @"pbp": @"ps1" };
    });
    return ext ? m[ext.lowercaseString] : nil;
}

/** Đuôi được liệt kê là game trong Documents/ROMs/<hệ>/. */
static BOOL rgListable(NSString *sys, NSString *ext)
{
    ext = ext.lowercaseString;
    if ([sys isEqualToString:@"ps1"]) return [@[ @"cue", @"chd", @"pbp", @"bin" ] containsObject:ext];
    return [rgSystemForExt(ext) isEqualToString:sys];
}

static long long rgNowMs(void) { return (long long)([[NSDate date] timeIntervalSince1970] * 1000.0); }

static NSString *rgJSON(id obj)
{
    NSData *d = [NSJSONSerialization dataWithJSONObject:obj options:0 error:nil];
    NSString *s = d ? [[NSString alloc] initWithData:d encoding:NSUTF8StringEncoding] : @"{}";
    // JSON nằm trong mã JS: U+2028/2029 hợp lệ trong JSON nhưng là xuống dòng với SpiderMonkey ES5.
    s = [s stringByReplacingOccurrencesOfString:@" " withString:@"\\u2028"];
    return [s stringByReplacingOccurrencesOfString:@" " withString:@"\\u2029"];
}

static NSString *rgSha1File(NSString *path)
{
    FILE *f = fopen(path.fileSystemRepresentation, "rb");
    if (!f) return nil;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    CC_SHA1_CTX c;
    CC_SHA1_Init(&c);
    static const size_t N = 1 << 20;
    uint8_t *buf = (uint8_t *)malloc(N);
    size_t n;
    while (buf && (n = fread(buf, 1, N, f)) > 0) CC_SHA1_Update(&c, buf, (CC_LONG)n);
    BOOL err = ferror(f) != 0 || !buf;
    free(buf);
    fclose(f);
    if (err) return nil;
    unsigned char md[CC_SHA1_DIGEST_LENGTH];
    CC_SHA1_Final(md, &c);
#pragma clang diagnostic pop
    NSMutableString *s = [NSMutableString string];
    for (int i = 0; i < CC_SHA1_DIGEST_LENGTH; i++) [s appendFormat:@"%02x", md[i]];
    return s;
}

/** SHA-1 nội dung một game: ROM thường = chính tệp; .cue = nối SHA-1 các .bin nó trỏ tới (cue có thể bị viết lại
 *  tên track khi nhập, nên không băm cue). */
static NSString *rgSha1Game(NSString *path, NSArray<NSString *> *binPaths)
{
    if (!binPaths.count) return rgSha1File(path);
    NSMutableString *all = [NSMutableString string];
    for (NSString *b in binPaths) {
        NSString *h = rgSha1File(b);
        if (!h) return nil;
        [all appendString:h];
    }
    if (binPaths.count == 1) return [all copy];
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    NSData *d = [all dataUsingEncoding:NSUTF8StringEncoding];
    unsigned char md[CC_SHA1_DIGEST_LENGTH];
    CC_SHA1(d.bytes, (CC_LONG)d.length, md);
#pragma clang diagnostic pop
    NSMutableString *s = [NSMutableString string];
    for (int i = 0; i < CC_SHA1_DIGEST_LENGTH; i++) [s appendFormat:@"%02x", md[i]];
    return s;
}

/** Tên tệp track trong .cue (thứ tự xuất hiện), chỉ phần tên (bỏ thư mục). */
static NSString *rgReadText(NSString *path)
{
    NSData *d = [NSData dataWithContentsOfFile:path];
    if (!d || d.length > 1024 * 1024) return nil;
    return [[NSString alloc] initWithData:d encoding:NSUTF8StringEncoding]
        ?: [[NSString alloc] initWithData:d encoding:NSISOLatin1StringEncoding];
}

static NSRegularExpression *rgCueRegex(void)
{
    static NSRegularExpression *re;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        re = [NSRegularExpression regularExpressionWithPattern:@"^(\\s*FILE\\s+)(\"([^\"]+)\"|(\\S+))(.*)$"
                                                       options:NSRegularExpressionCaseInsensitive |
                                                               NSRegularExpressionAnchorsMatchLines
                                                         error:nil];
    });
    return re;
}

static NSArray<NSString *> *rgCueTracks(NSString *cuePath)
{
    NSString *t = rgReadText(cuePath);
    if (!t) return @[];
    NSMutableArray *out = [NSMutableArray array];
    for (NSTextCheckingResult *m in [rgCueRegex() matchesInString:t options:0 range:NSMakeRange(0, t.length)]) {
        NSRange r = [m rangeAtIndex:3].location != NSNotFound ? [m rangeAtIndex:3] : [m rangeAtIndex:4];
        NSString *n = [[t substringWithRange:r] stringByReplacingOccurrencesOfString:@"\\" withString:@"/"];
        n = n.lastPathComponent;
        if (n.length && ![out containsObject:n]) [out addObject:n];
    }
    return out;
}

/** Viết lại các dòng FILE của cue theo bảng tên cũ -> tên mới (chỉ tên, cùng thư mục). */
static BOOL rgRewriteCue(NSString *srcCue, NSString *dstCue, NSDictionary<NSString *, NSString *> *rename)
{
    NSString *t = rgReadText(srcCue);
    if (!t) return NO;
    NSMutableString *o = [NSMutableString string];
    __block NSUInteger last = 0;
    for (NSTextCheckingResult *m in [rgCueRegex() matchesInString:t options:0 range:NSMakeRange(0, t.length)]) {
        NSRange r = [m rangeAtIndex:3].location != NSNotFound ? [m rangeAtIndex:3] : [m rangeAtIndex:4];
        NSString *old = [[[t substringWithRange:r] stringByReplacingOccurrencesOfString:@"\\" withString:@"/"]
                         lastPathComponent];
        NSString *nw = rename[old.lowercaseString] ?: old;
        [o appendString:[t substringWithRange:NSMakeRange(last, m.range.location - last)]];
        [o appendFormat:@"%@\"%@\"%@", [t substringWithRange:[m rangeAtIndex:1]], nw,
                        [t substringWithRange:[m rangeAtIndex:5]]];
        last = NSMaxRange(m.range);
    }
    [o appendString:[t substringFromIndex:last]];
    NSData *d = [o dataUsingEncoding:NSUTF8StringEncoding];
    return [d writeToFile:dstCue atomically:YES];
}

static UIViewController *rgTopVC(void)
{
    id<UIApplicationDelegate> d = [UIApplication sharedApplication].delegate;
    UIWindow *w = [d respondsToSelector:@selector(window)] ? d.window : nil;
    UIViewController *vc = w.rootViewController;
    while (vc.presentedViewController) vc = vc.presentedViewController;
    return vc;
}

// ═════════════════════════════════════════════════════════════════════════════
// Thư mục ghi của cocos (Documents -> Library/Application Support/cocos)
// ═════════════════════════════════════════════════════════════════════════════

std::string rgIosCocosWritablePath()
{
    NSFileManager *fm = [NSFileManager defaultManager];
    NSString *as = NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject;
    NSString *docs = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES).firstObject;
    if (!as || !docs) return std::string();
    NSString *dst = [as stringByAppendingPathComponent:@"cocos"];
    if (![fm createDirectoryAtPath:dst withIntermediateDirectories:YES attributes:nil error:nil]) return std::string();
    NSString *marker = [dst stringByAppendingPathComponent:@".from-documents"];
    if (![fm fileExistsAtPath:marker]) {
        // Một lần: dữ liệu cocos cũ (jsb.sqlite, games/ CDN, ảnh tạm...) ra khỏi Documents — Documents nay chỉ còn
        // ROMs/ (hiện trong app Tệp).
        int moved = 0;
        for (NSString *n in [fm contentsOfDirectoryAtPath:docs error:nil]) {
            if ([n isEqualToString:@"ROMs"] || [n isEqualToString:@"Inbox"] || [n hasPrefix:@".Trash"]) continue;
            // Tệp game / .zip người dùng thả ở gốc Documents (app Tệp) KHÔNG dời đi (dời là mất khỏi app Tệp + Thư viện);
            // libGetGames sẽ tự nhập chúng vào ROMs/<hệ>/.
            NSString *ext = n.pathExtension.lowercaseString;
            if (rgSystemForExt(ext) || [ext isEqualToString:@"zip"]) continue;
            NSString *t = [dst stringByAppendingPathComponent:n];
            if ([fm fileExistsAtPath:t]) continue;
            if ([fm moveItemAtPath:[docs stringByAppendingPathComponent:n] toPath:t error:nil]) moved++;
        }
        [[NSData data] writeToFile:marker atomically:YES];
        NSLog(@"RGLib: cocos writable path -> Application Support/cocos (chuyen %d muc tu Documents)", moved);
    }
    return std::string(dst.fileSystemRepresentation) + "/";
}

// ═════════════════════════════════════════════════════════════════════════════

@interface RGLibrary () <UIDocumentPickerDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate>
@end

API_AVAILABLE(ios(14.0))
@interface RGLibraryPHDelegate : NSObject <PHPickerViewControllerDelegate>
@property (nonatomic, copy) void (^done)(UIImage *img);
@end

@implementation RGLibraryPHDelegate
- (void)picker:(PHPickerViewController *)picker didFinishPicking:(NSArray<PHPickerResult *> *)results
{
    void (^done)(UIImage *) = self.done;
    self.done = nil;
    [picker dismissViewControllerAnimated:YES completion:nil];
    NSItemProvider *p = results.firstObject.itemProvider;
    if (!p || ![p canLoadObjectOfClass:[UIImage class]]) { if (done) done(nil); return; }
    [p loadObjectOfClass:[UIImage class] completionHandler:^(id<NSItemProviderReading> obj, NSError *err) {
        UIImage *img = [(NSObject *)obj isKindOfClass:[UIImage class]] ? (UIImage *)obj : nil;
        if (!img) NSLog(@"RGLib: PHPicker khong doc duoc anh: %@", err);
        dispatch_async(dispatch_get_main_queue(), ^{ if (done) done(img); });
    }];
}
@end

@implementation RGLibrary {
    dispatch_queue_t _q;                 // nhập / băm: nối tiếp
    NSObject *_lock;                     // giữ _meta
    NSMutableDictionary<NSString *, NSMutableDictionary *> *_meta;
    NSMutableArray<NSString *> *_pendingJs;
    NSMutableSet<NSString *> *_inflight; // tệp "rời" đang chờ nhập (main)
    BOOL _hashQueued;
    RGWifiServer *_wifi;
    int _bgGen;
    UIBackgroundTaskIdentifier _bgTask;
    NSString *_coverGameId;
    id _phDelegate;
}

+ (instancetype)shared
{
    static RGLibrary *s;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ s = [RGLibrary new]; });
    return s;
}

- (instancetype)init
{
    if ((self = [super init])) {
        _q = dispatch_queue_create("rg.library", DISPATCH_QUEUE_SERIAL);
        _lock = [NSObject new];
        _pendingJs = [NSMutableArray array];
        _inflight = [NSMutableSet set];
        _bgTask = UIBackgroundTaskInvalid;
        [self loadMeta];
        NSNotificationCenter *nc = [NSNotificationCenter defaultCenter];
        [nc addObserver:self selector:@selector(appDidEnterBackground) name:UIApplicationDidEnterBackgroundNotification object:nil];
        [nc addObserver:self selector:@selector(appWillEnterForeground) name:UIApplicationWillEnterForegroundNotification object:nil];
        NSLog(@"RGLib: khoi tao, %lu game trong library.json, ROMs %@", (unsigned long)_meta.count, [self romsRoot]);
    }
    return self;
}

// ── đường dẫn ────────────────────────────────────────────────────────────────

- (NSString *)docs { return NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES).firstObject; }

- (NSString *)romsRoot
{
    NSString *p = [[self docs] stringByAppendingPathComponent:@"ROMs"];
    [[NSFileManager defaultManager] createDirectoryAtPath:p withIntermediateDirectories:YES attributes:nil error:nil];
    return p;
}

- (NSString *)romDir:(NSString *)sys
{
    NSString *p = [[self romsRoot] stringByAppendingPathComponent:sys];
    [[NSFileManager defaultManager] createDirectoryAtPath:p withIntermediateDirectories:YES attributes:nil error:nil];
    return p;
}

- (NSString *)libDir
{
    NSString *as = NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject;
    NSString *p = [as stringByAppendingPathComponent:@"rglibrary"];
    [[NSFileManager defaultManager] createDirectoryAtPath:[p stringByAppendingPathComponent:@"covers"]
                              withIntermediateDirectories:YES attributes:nil error:nil];
    return p;
}

- (NSString *)coverPathForSha:(NSString *)sha
{
    return sha.length ? [[[self libDir] stringByAppendingPathComponent:@"covers"]
                         stringByAppendingPathComponent:[sha stringByAppendingString:@".png"]] : nil;
}

- (NSString *)freeDir { return [[NSBundle mainBundle].resourcePath stringByAppendingPathComponent:@"freegames"]; }

/** "<hệ>/<tệp>" -> đường dẫn; nil nếu id hỏng. */
- (NSString *)pathForId:(NSString *)gid system:(NSString **)sysOut
{
    NSArray *p = [gid componentsSeparatedByString:@"/"];
    if (p.count != 2 || ![rgSystems() containsObject:p[0]]) return nil;
    NSString *f = p[1];
    if (!f.length || [f hasPrefix:@"."] || [f containsString:@"\\"]) return nil;
    if (sysOut) *sysOut = p[0];
    return [[self romDir:p[0]] stringByAppendingPathComponent:f];
}

/** Khoá save như portal: tên tệp không đuôi (states/<hệ>/<khoá>.state). */
- (NSString *)saveNameForFile:(NSString *)file { return file.stringByDeletingPathExtension; }

// ── metadata ─────────────────────────────────────────────────────────────────

- (void)loadMeta
{
    _meta = [NSMutableDictionary dictionary];
    NSData *d = [NSData dataWithContentsOfFile:[[self libDir] stringByAppendingPathComponent:@"library.json"]];
    NSDictionary *j = d ? [NSJSONSerialization JSONObjectWithData:d options:0 error:nil] : nil;
    NSDictionary *g = [j isKindOfClass:[NSDictionary class]] ? j[@"games"] : nil;
    if ([g isKindOfClass:[NSDictionary class]])
        for (NSString *k in g)
            if ([g[k] isKindOfClass:[NSDictionary class]]) _meta[k] = [g[k] mutableCopy];
}

/** Gọi khi đang giữ _lock. */
- (void)saveMetaLocked
{
    NSDictionary *j = @{ @"version": @1, @"games": _meta };
    NSData *d = [NSJSONSerialization dataWithJSONObject:j options:NSJSONWritingPrettyPrinted error:nil];
    if (![d writeToFile:[[self libDir] stringByAppendingPathComponent:@"library.json"] atomically:YES])
        NSLog(@"RGLib: ghi library.json LOI");
}

// ── sự kiện về JS ────────────────────────────────────────────────────────────

- (void)emit:(NSString *)event data:(id)data
{
    NSString *js = [NSString stringWithFormat:
        @"if (typeof IOSLibrary!=='undefined' && IOSLibrary._onNative) IOSLibrary._onNative('%@', %@);", event, rgJSON(data)];
    dispatch_block_t run = ^{
        if (!rgIosIsJsBootDone()) {
            if (self->_pendingJs.count >= 32) [self->_pendingJs removeObjectAtIndex:0];
            [self->_pendingJs addObject:js];
            NSLog(@"RGLib: su kien %@ giu lai (JS chua boot)", event);
            return;
        }
        NSLog(@"RGLib: su kien %@ %@", event, js.length > 300 ? [rgJSON(data) substringToIndex:200] : rgJSON(data));
        rgIosEvalJs(std::string(js.UTF8String));
    };
    if ([NSThread isMainThread]) run();
    else dispatch_async(dispatch_get_main_queue(), run);
}

- (void)onJsBoot
{
    NSArray *p = [_pendingJs copy];
    [_pendingJs removeAllObjects];
    if (p.count) NSLog(@"RGLib: JS boot xong, xa %lu su kien giu lai", (unsigned long)p.count);
    for (NSString *js in p) rgIosEvalJs(std::string(js.UTF8String));
    // Tệp mở bằng "Open In" lúc app còn tắt / tệp kéo vào app Tệp: quét luôn để nhập.
    [self scanQueueLoose:YES];
}

// ═════════════════════════════════════════════════════════════════════════════
// Quét Documents/ROMs
// ═════════════════════════════════════════════════════════════════════════════

/** Trả mảng mục game (dict metadata + id/system/file/path). queueLoose: tệp nằm sai chỗ (gốc Documents, gốc ROMs,
 *  Inbox, .zip, đuôi của hệ khác) -> đưa vào hàng nhập (nguồn "files"). Gọi được ở mọi luồng. */
- (NSArray<NSDictionary *> *)scanQueueLoose:(BOOL)queueLoose
{
    NSFileManager *fm = [NSFileManager defaultManager];
    NSMutableArray<NSDictionary *> *found = [NSMutableArray array];   // {id, system, file, path, size, mtime, ctime}
    NSMutableArray<NSString *> *loose = [NSMutableArray array];
    for (NSString *sys in rgSystems()) {
        NSString *dir = [self romDir:sys];
        NSArray *names = [[fm contentsOfDirectoryAtPath:dir error:nil] sortedArrayUsingSelector:@selector(compare:)];
        NSMutableSet *cueRefs = [NSMutableSet set];
        if ([sys isEqualToString:@"ps1"])
            for (NSString *n in names)
                if ([n.pathExtension.lowercaseString isEqualToString:@"cue"])
                    for (NSString *t in rgCueTracks([dir stringByAppendingPathComponent:n])) [cueRefs addObject:t.lowercaseString];
        for (NSString *n in names) {
            if ([n hasPrefix:@"."] || [n hasSuffix:@".part"]) continue;
            NSString *path = [dir stringByAppendingPathComponent:n];
            NSDictionary *at = [fm attributesOfItemAtPath:path error:nil];
            if (![at[NSFileType] isEqual:NSFileTypeRegular]) continue;
            NSString *ext = n.pathExtension.lowercaseString;
            NSString *other = rgSystemForExt(ext);
            if ([ext isEqualToString:@"zip"] || (other && ![ext isEqualToString:@"bin"] && !rgListable(sys, ext))) {
                [loose addObject:path];
                continue;
            }
            if (!rgListable(sys, ext)) continue;
            if ([sys isEqualToString:@"ps1"] && [ext isEqualToString:@"bin"] && [cueRefs containsObject:n.lowercaseString])
                continue;   // track của một .cue
            [found addObject:@{ @"id": [NSString stringWithFormat:@"%@/%@", sys, n], @"system": sys, @"file": n,
                                @"path": path, @"size": at[NSFileSize] ?: @0,
                                @"mtime": @((long long)([at[NSFileModificationDate] timeIntervalSince1970] * 1000)),
                                @"ctime": @((long long)([(at[NSFileCreationDate] ?: [NSDate date]) timeIntervalSince1970] * 1000)) }];
        }
    }
    // Tệp rời: gốc Documents (chỉ đuôi game / .zip — cocos đã dời đi nhưng cứ lọc cho chắc), gốc ROMs, Inbox.
    NSString *docs = [self docs];
    for (NSString *n in [fm contentsOfDirectoryAtPath:docs error:nil]) {
        NSString *ext = n.pathExtension.lowercaseString;
        if ([n hasPrefix:@"."] || !(rgSystemForExt(ext) || [ext isEqualToString:@"zip"])) continue;
        NSString *p = [docs stringByAppendingPathComponent:n];
        BOOL isDir = NO;
        if ([fm fileExistsAtPath:p isDirectory:&isDir] && !isDir) [loose addObject:p];
    }
    for (NSString *sub in @[ [self romsRoot], [docs stringByAppendingPathComponent:@"Inbox"] ]) {
        BOOL inbox = [sub.lastPathComponent isEqualToString:@"Inbox"];
        for (NSString *n in [fm contentsOfDirectoryAtPath:sub error:nil]) {
            if ([n hasPrefix:@"."] || [n hasSuffix:@".part"]) continue;
            NSString *ext = n.pathExtension.lowercaseString;
            if (!inbox && !(rgSystemForExt(ext) || [ext isEqualToString:@"zip"])) continue;
            NSString *p = [sub stringByAppendingPathComponent:n];
            BOOL isDir = NO;
            if ([fm fileExistsAtPath:p isDirectory:&isDir] && !isDir) [loose addObject:p];
        }
    }

    NSMutableArray<NSDictionary *> *games = [NSMutableArray array];
    BOOL changed = NO, needHash = NO;
    @synchronized (_lock) {
        NSMutableSet *seen = [NSMutableSet set];
        for (NSDictionary *f in found) {
            NSString *gid = f[@"id"];
            [seen addObject:gid];
            NSMutableDictionary *m = _meta[gid];
            if (!m) {
                m = [@{ @"name": [f[@"file"] stringByDeletingPathExtension], @"addedMs": f[@"ctime"], @"playedMs": @0,
                        @"favorite": @NO, @"free": @NO } mutableCopy];
                _meta[gid] = m;
                changed = YES;
                NSLog(@"RGLib: quet thay game moi %@", gid);
            }
            if (![m[@"sizeBytes"] isEqual:f[@"size"]] || ![m[@"mtimeMs"] isEqual:f[@"mtime"]]) {
                if (m[@"sizeBytes"]) [m removeObjectForKey:@"sha1"];   // nội dung đổi -> băm lại
                m[@"sizeBytes"] = f[@"size"];
                m[@"mtimeMs"] = f[@"mtime"];
                changed = YES;
            }
            if (![m[@"sha1"] length]) needHash = YES;
            NSMutableDictionary *g = [m mutableCopy];
            [g addEntriesFromDictionary:@{ @"id": gid, @"system": f[@"system"], @"file": f[@"file"], @"path": f[@"path"] }];
            [games addObject:g];
        }
        for (NSString *gid in [_meta allKeys]) {
            if ([seen containsObject:gid]) continue;
            NSDictionary *m = _meta[gid];
            NSLog(@"RGLib: tep cua %@ khong con, bo metadata", gid);
            [_meta removeObjectForKey:gid];
            [self dropCoverIfUnusedLocked:m[@"sha1"]];
            changed = YES;
        }
        if (changed) [self saveMetaLocked];
    }
    if (needHash) [self queueHashing];
    if (queueLoose && loose.count) {
        dispatch_block_t q = ^{
            NSMutableArray *items = [NSMutableArray array];
            for (NSString *p in loose) {
                if ([self->_inflight containsObject:p]) continue;
                [self->_inflight addObject:p];
                // loose: tệp của người dùng -> chỉ xoá khi đã vào thư viện / trùng; lỗi thì để nguyên (không thử lại
                // trong lượt chạy này: còn nằm trong _inflight).
                BOOL inbox = [p.stringByDeletingLastPathComponent.lastPathComponent isEqualToString:@"Inbox"];
                [items addObject:@{ @"path": p, @"name": p.lastPathComponent, @"owned": @YES, @"loose": @(!inbox) }];
            }
            if (!items.count) return;
            NSLog(@"RGLib: %lu tep roi (goc Documents / ROMs / Inbox / zip / sai thu muc) -> nhap", (unsigned long)items.count);
            NSString *src = [[items.firstObject[@"path"] stringByDeletingLastPathComponent].lastPathComponent
                             isEqualToString:@"Inbox"] ? @"openin" : @"files";
            [self importItems:items source:src done:^(NSDictionary *r) {
                for (NSDictionary *it in items)
                    if (![[NSFileManager defaultManager] fileExistsAtPath:it[@"path"]]) [self->_inflight removeObject:it[@"path"]];
            }];
        };
        if ([NSThread isMainThread]) q();
        else dispatch_async(dispatch_get_main_queue(), q);
    }
    return games;
}

- (void)dropCoverIfUnusedLocked:(NSString *)sha
{
    if (!sha.length) return;
    for (NSDictionary *m in _meta.allValues) if ([m[@"sha1"] isEqual:sha]) return;
    [[NSFileManager defaultManager] removeItemAtPath:[self coverPathForSha:sha] error:nil];
}

/** Băm nền các game chưa có SHA-1 (tệp kéo thẳng vào app Tệp). */
- (void)queueHashing
{
    @synchronized (_lock) {
        if (_hashQueued) return;
        _hashQueued = YES;
    }
    dispatch_async(_q, ^{
        @synchronized (self->_lock) { self->_hashQueued = NO; }
        [self hashMissingOnQueue];
    });
}

/** Chỉ chạy trên _q. */
- (void)hashMissingOnQueue
{
    NSMutableArray *todo = [NSMutableArray array];
    @synchronized (_lock) {
        for (NSString *gid in _meta)
            if (![_meta[gid][@"sha1"] length])
                [todo addObject:@[ gid, _meta[gid][@"sizeBytes"] ?: @0, _meta[gid][@"mtimeMs"] ?: @0 ]];
    }
    int n = 0;
    for (NSArray *t in todo) {
        NSString *sys = nil;
        NSString *path = [self pathForId:t[0] system:&sys];
        if (!path) continue;
        NSString *h = rgSha1Game(path, [self binPathsForCue:path]);
        if (!h) continue;
        @synchronized (_lock) {
            NSMutableDictionary *m = _meta[t[0]];
            if (m && [m[@"sizeBytes"] isEqual:t[1]] && [m[@"mtimeMs"] isEqual:t[2]]) { m[@"sha1"] = h; n++; }
        }
    }
    if (n) {
        @synchronized (_lock) { [self saveMetaLocked]; }
        NSLog(@"RGLib: bam xong %d game", n);
    }
}

/** .cue -> đường dẫn các track cùng thư mục (chỉ track có thật); tệp khác -> mảng rỗng. */
- (NSArray<NSString *> *)binPathsForCue:(NSString *)path
{
    if (![path.pathExtension.lowercaseString isEqualToString:@"cue"]) return @[];
    NSString *dir = path.stringByDeletingLastPathComponent;
    NSArray *names = [[NSFileManager defaultManager] contentsOfDirectoryAtPath:dir error:nil];
    NSMutableArray *out = [NSMutableArray array];
    for (NSString *t in rgCueTracks(path)) {
        for (NSString *n in names)
            if ([n caseInsensitiveCompare:t] == NSOrderedSame) { [out addObject:[dir stringByAppendingPathComponent:n]]; break; }
    }
    return out;
}

// ═════════════════════════════════════════════════════════════════════════════
// Cầu JS
// ═════════════════════════════════════════════════════════════════════════════

- (NSDictionary *)publicGame:(NSDictionary *)g
{
    NSString *sha = g[@"sha1"];
    NSString *cover = @"";
    if ([g[@"cover"] boolValue] && sha.length) {
        NSString *cp = [self coverPathForSha:sha];
        if ([[NSFileManager defaultManager] fileExistsAtPath:cp]) cover = cp;
    }
    // Free Game chưa đổi bìa: dùng bìa gói kèm như màn Free Games (Simulator 08/12: thẻ Thư viện ra hình máy mặc định).
    // customCover = bìa người dùng tự đặt -> menu mới có "Reset Cover" (bìa gói kèm không tính).
    BOOL custom = cover.length > 0;
    if (!cover.length && [g[@"free"] boolValue]) cover = [self freeCoverForId:g[@"freeId"]];
    return @{ @"id": g[@"id"], @"system": g[@"system"], @"name": g[@"name"] ?: g[@"file"], @"file": g[@"file"],
              @"path": g[@"path"] ?: @"", @"sizeBytes": g[@"sizeBytes"] ?: @0, @"addedMs": g[@"addedMs"] ?: @0,
              @"playedMs": g[@"playedMs"] ?: @0, @"favorite": @([g[@"favorite"] boolValue]), @"cover": cover,
              @"customCover": @(custom), @"free": @([g[@"free"] boolValue]), @"freeId": g[@"freeId"] ?: @"" };
}

- (NSString *)gamesJSON
{
    NSArray *games = [self scanQueueLoose:YES];
    NSMutableArray *out = [NSMutableArray array];
    for (NSDictionary *g in games) [out addObject:[self publicGame:g]];
    [out sortUsingComparator:^NSComparisonResult(NSDictionary *a, NSDictionary *b) {
        return [a[@"name"] localizedCaseInsensitiveCompare:b[@"name"]];
    }];
    NSMutableDictionary *systems = [NSMutableDictionary dictionary];
    for (NSString *s in rgSystems()) systems[s] = @([RGEmulatorBridge isSystemAvailable:s]);
    NSLog(@"RGLib: libGetGames -> %lu game", (unsigned long)out.count);
    return rgJSON(@{ @"games": out, @"systems": systems });
}

- (BOOL)play:(NSString *)gameId
{
    NSString *sys = nil;
    NSString *path = [self pathForId:gameId system:&sys];
    if (!path || ![[NSFileManager defaultManager] fileExistsAtPath:path]) {
        NSLog(@"RGLib: libPlay %@: khong co tep", gameId);
        return NO;
    }
    BOOL ok = [RGEmulatorBridge openGameAtPath:path system:sys saveName:[self saveNameForFile:path.lastPathComponent]];
    NSLog(@"RGLib: libPlay %@ -> %d", gameId, ok);
    if (ok) {
        @synchronized (_lock) {
            NSMutableDictionary *m = _meta[gameId];
            if (m) { m[@"playedMs"] = @(rgNowMs()); [self saveMetaLocked]; }
        }
    }
    return ok;
}

- (void)setFavorite:(NSString *)gameId on:(BOOL)on
{
    @synchronized (_lock) {
        NSMutableDictionary *m = _meta[gameId];
        if (!m) { NSLog(@"RGLib: libSetFavorite %@: khong co", gameId); return; }
        m[@"favorite"] = @(on);
        [self saveMetaLocked];
    }
    NSLog(@"RGLib: libSetFavorite %@ = %d", gameId, on);
}

- (void)rename:(NSString *)gameId name:(NSString *)name
{
    NSString *n = [name stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
    @synchronized (_lock) {
        NSMutableDictionary *m = _meta[gameId];
        if (!m) { NSLog(@"RGLib: libRename %@: khong co", gameId); return; }
        // Rỗng = về tên tệp.
        m[@"name"] = n.length ? (n.length > 120 ? [n substringToIndex:120] : n)
                              : [[gameId componentsSeparatedByString:@"/"].lastObject stringByDeletingPathExtension];
        [self saveMetaLocked];
        NSLog(@"RGLib: libRename %@ -> \"%@\"", gameId, m[@"name"]);
    }
}

- (BOOL)deleteGame:(NSString *)gameId
{
    NSString *sys = nil;
    NSString *path = [self pathForId:gameId system:&sys];
    if (!path) return NO;
    NSFileManager *fm = [NSFileManager defaultManager];
    // .cue: xoá track không còn .cue nào khác dùng.
    NSArray *bins = [self binPathsForCue:path];
    if (bins.count) {
        NSMutableSet *usedElsewhere = [NSMutableSet set];
        NSString *dir = path.stringByDeletingLastPathComponent;
        for (NSString *n in [fm contentsOfDirectoryAtPath:dir error:nil]) {
            if (![n.pathExtension.lowercaseString isEqualToString:@"cue"] || [n isEqualToString:path.lastPathComponent]) continue;
            for (NSString *t in rgCueTracks([dir stringByAppendingPathComponent:n])) [usedElsewhere addObject:t.lowercaseString];
        }
        for (NSString *b in bins)
            if (![usedElsewhere containsObject:b.lastPathComponent.lowercaseString]) [fm removeItemAtPath:b error:nil];
    }
    NSError *err = nil;
    BOOL ok = [fm removeItemAtPath:path error:&err];
    @synchronized (_lock) {
        NSDictionary *m = _meta[gameId];
        [_meta removeObjectForKey:gameId];
        [self dropCoverIfUnusedLocked:m[@"sha1"]];
        [self saveMetaLocked];
    }
    NSLog(@"RGLib: libDelete %@ -> %d %@ (save giu nguyen)", gameId, ok, err ?: @"");
    return ok;
}

// ── bìa ──────────────────────────────────────────────────────────────────────

- (void)pickCover:(NSString *)gameId
{
    @synchronized (_lock) {
        if (!_meta[gameId]) { NSLog(@"RGLib: libPickCover %@: khong co", gameId); [self emit:@"cover" data:@{ @"gameId": gameId ?: @"", @"ok": @NO }]; return; }
    }
    _coverGameId = [gameId copy];
    UIViewController *top = rgTopVC();
    __weak RGLibrary *ws = self;
    if (@available(iOS 14.0, *)) {
        PHPickerConfiguration *cfg = [[PHPickerConfiguration alloc] init];
        cfg.filter = [PHPickerFilter imagesFilter];
        cfg.selectionLimit = 1;
        PHPickerViewController *p = [[PHPickerViewController alloc] initWithConfiguration:cfg];
        RGLibraryPHDelegate *d = [RGLibraryPHDelegate new];
        d.done = ^(UIImage *img) { [ws coverPicked:img]; };
        _phDelegate = d;   // delegate của PHPicker là weak
        p.delegate = d;
        [top presentViewController:p animated:YES completion:nil];
        NSLog(@"RGLib: libPickCover %@ -> PHPicker", gameId);
    } else {
        UIImagePickerController *p = [UIImagePickerController new];
        p.sourceType = UIImagePickerControllerSourceTypePhotoLibrary;
        p.delegate = self;
        [top presentViewController:p animated:YES completion:nil];
        NSLog(@"RGLib: libPickCover %@ -> UIImagePickerController (iOS 13)", gameId);
    }
}

- (void)imagePickerController:(UIImagePickerController *)picker didFinishPickingMediaWithInfo:(NSDictionary *)info
{
    [picker dismissViewControllerAnimated:YES completion:nil];
    [self coverPicked:info[UIImagePickerControllerOriginalImage]];
}

- (void)imagePickerControllerDidCancel:(UIImagePickerController *)picker
{
    [picker dismissViewControllerAnimated:YES completion:nil];
    [self coverPicked:nil];
}

- (void)coverPicked:(UIImage *)img
{
    NSString *gid = _coverGameId;
    _coverGameId = nil;
    _phDelegate = nil;
    if (!gid) return;
    if (!img) {
        NSLog(@"RGLib: bia %@: huy / khong co anh", gid);
        [self emit:@"cover" data:@{ @"gameId": gid, @"ok": @NO }];
        return;
    }
    dispatch_async(_q, ^{
        [self hashMissingOnQueue];   // bìa đặt theo SHA-1
        NSString *sha;
        @synchronized (self->_lock) { sha = self->_meta[gid][@"sha1"]; }
        BOOL ok = NO;
        if (sha.length) {
            // Thu về cạnh dài 512 px (đủ cho ô lưới, PNG nhỏ), vẽ lại để xoay đúng EXIF.
            CGSize s = img.size;
            CGFloat k = MIN(1.0, 512.0 / MAX(s.width * img.scale, s.height * img.scale));
            CGSize t = CGSizeMake(MAX(1, round(s.width * img.scale * k)), MAX(1, round(s.height * img.scale * k)));
            UIGraphicsImageRendererFormat *fmt = [UIGraphicsImageRendererFormat defaultFormat];
            fmt.scale = 1;
            fmt.opaque = YES;
            UIImage *out = [[[UIGraphicsImageRenderer alloc] initWithSize:t format:fmt]
                            imageWithActions:^(UIGraphicsImageRendererContext *c) { [img drawInRect:CGRectMake(0, 0, t.width, t.height)]; }];
            NSData *png = UIImagePNGRepresentation(out);
            ok = [png writeToFile:[self coverPathForSha:sha] atomically:YES];
            if (ok) {
                @synchronized (self->_lock) {
                    NSMutableDictionary *m = self->_meta[gid];
                    if (m) { m[@"cover"] = @YES; [self saveMetaLocked]; }
                }
            }
            NSLog(@"RGLib: bia %@ -> %@ %.0fx%.0f ok=%d", gid, [self coverPathForSha:sha].lastPathComponent, t.width, t.height, ok);
        }
        [self emit:@"cover" data:@{ @"gameId": gid, @"ok": @(ok), @"cover": ok ? [self coverPathForSha:sha] : @"" }];
    });
}

- (void)resetCover:(NSString *)gameId
{
    @synchronized (_lock) {
        NSMutableDictionary *m = _meta[gameId];
        if (!m) return;
        m[@"cover"] = @NO;
        NSString *sha = m[@"sha1"];
        BOOL shared = NO;
        for (NSString *k in _meta) if (![k isEqualToString:gameId] && [_meta[k][@"sha1"] isEqual:sha] && [_meta[k][@"cover"] boolValue]) shared = YES;
        if (!shared && sha.length) [[NSFileManager defaultManager] removeItemAtPath:[self coverPathForSha:sha] error:nil];
        [self saveMetaLocked];
    }
    NSLog(@"RGLib: libResetCover %@", gameId);
    [self emit:@"cover" data:@{ @"gameId": gameId, @"ok": @YES, @"cover": @"" }];
}

// ── save ─────────────────────────────────────────────────────────────────────

/** Frontend chỉ có MỘT ô lưu tự động mỗi game (rg_save: <khoá>.state ghi lúc "lưu và thoát" / xuống nền, tự nạp khi
 *  mở). Liệt kê nó là slot 0 (+ ảnh khung cuối .thumb.png). Chưa có ô lưu tay nhiều slot. */
- (NSString *)saveSlotsJSON:(NSString *)gameId
{
    NSString *sys = nil;
    NSString *path = [self pathForId:gameId system:&sys];
    NSMutableArray *slots = [NSMutableArray array];
    if (path) {
        NSString *dir = [RGEmulatorPaths saveDirForSystem:sys], *key = [self saveNameForFile:path.lastPathComponent];
        NSString *st = [dir stringByAppendingPathComponent:[key stringByAppendingString:@".state"]];
        NSDictionary *at = [[NSFileManager defaultManager] attributesOfItemAtPath:st error:nil];
        if (at && [at fileSize] > 0) {
            NSString *th = [RGEmulatorViewController thumbPathForSaveDir:dir saveName:key];
            [slots addObject:@{ @"slot": @0, @"auto": @YES,
                                @"timeMs": @((long long)([at[NSFileModificationDate] timeIntervalSince1970] * 1000)),
                                @"thumb": [[NSFileManager defaultManager] fileExistsAtPath:th] ? th : @"" }];
        }
    }
    NSString *j = rgJSON(@{ @"slots": slots, @"supported": @YES, @"autoOnly": @YES });
    NSLog(@"RGLib: libSaveSlots %@ -> %@", gameId, j);
    return j;
}

- (BOOL)playSlot:(NSString *)gameId slot:(int)slot
{
    // Ô 0 = save tự động, rg_session tự nạp sau khung đầu -> mở game là xong.
    if (slot != 0) { NSLog(@"RGLib: libPlaySlot %@ slot %d: chi co slot 0", gameId, slot); return NO; }
    return [self play:gameId];
}

// ═════════════════════════════════════════════════════════════════════════════
// Nhập ROM — hàm chung
// ═════════════════════════════════════════════════════════════════════════════

- (void)importItems:(NSArray<NSDictionary *> *)items source:(NSString *)source done:(void (^)(NSDictionary *))done
{
    NSLog(@"RGLib: nhap %lu muc tu %@", (unsigned long)items.count, source);
    dispatch_async(_q, ^{
        NSDictionary *r = [self runImport:items source:source];
        dispatch_async(dispatch_get_main_queue(), ^{
            [self emit:@"import" data:r];
            if ([r[@"added"] count]) [self emit:@"changed" data:@{}];
            if (done) done(r);
        });
    });
}

- (NSString *)uniqueName:(NSString *)name inDir:(NSString *)dir
{
    NSFileManager *fm = [NSFileManager defaultManager];
    if (![fm fileExistsAtPath:[dir stringByAppendingPathComponent:name]]) return name;
    NSString *stem = name.stringByDeletingPathExtension, *ext = name.pathExtension;
    for (int i = 2; i < 10000; i++) {
        NSString *c = [NSString stringWithFormat:@"%@ (%d)%@%@", stem, i, ext.length ? @"." : @"", ext];
        if (![fm fileExistsAtPath:[dir stringByAppendingPathComponent:c]]) return c;
    }
    return nil;
}

- (NSString *)suffixed:(NSString *)name n:(int)n
{
    if (n < 2) return name;
    NSString *ext = name.pathExtension;
    return [NSString stringWithFormat:@"%@ (%d)%@%@", name.stringByDeletingPathExtension, n, ext.length ? @"." : @"", ext];
}

/** Chép (hoặc chuyển nếu owned) về dst qua .part rồi đổi tên. */
- (BOOL)place:(NSString *)src to:(NSString *)dst owned:(BOOL)owned
{
    NSFileManager *fm = [NSFileManager defaultManager];
    NSError *err = nil;
    if (owned && [fm moveItemAtPath:src toPath:dst error:&err]) return YES;
    NSString *part = [dst stringByAppendingString:@".part"];
    [fm removeItemAtPath:part error:nil];
    if (![fm copyItemAtPath:src toPath:part error:&err] || ![fm moveItemAtPath:part toPath:dst error:&err]) {
        NSLog(@"RGLib: chep %@ -> %@ LOI %@", src.lastPathComponent, dst, err);
        [fm removeItemAtPath:part error:nil];
        return NO;
    }
    if (owned) [fm removeItemAtPath:src error:nil];
    return YES;
}

/** Giải .zip vào thư mục tạm; trả các mục {path,name,owned=YES,zip}. depth: zip lồng tối đa 1 tầng. */
- (NSArray<NSDictionary *> *)expandZip:(NSString *)zipPath name:(NSString *)zipName into:(NSString *)tmp
                                 depth:(int)depth failed:(NSMutableArray *)failed
{
    RgZip *z = rg_zip_open(zipPath.fileSystemRepresentation);
    if (!z) {
        [failed addObject:@{ @"file": zipName, @"reason": @"Damaged or unsupported zip file" }];
        return @[];
    }
    NSString *dir = [tmp stringByAppendingPathComponent:[NSUUID UUID].UUIDString];
    [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
    NSMutableArray *out = [NSMutableArray array];
    int n = rg_zip_count(z), considered = 0;
    for (int i = 0; i < n; i++) {
        const RgZipEntry *e = rg_zip_entry(z, i);
        if (!e || e->is_dir) continue;
        NSString *full = [[NSString alloc] initWithUTF8String:e->name]
            ?: [[NSString alloc] initWithCString:e->name encoding:NSISOLatin1StringEncoding];
        full = [full stringByReplacingOccurrencesOfString:@"\\" withString:@"/"];
        NSString *base = full.lastPathComponent;
        if ([full hasPrefix:@"__MACOSX/"] || [base hasPrefix:@"."] || !base.length) continue;
        NSString *ext = base.pathExtension.lowercaseString;
        BOOL isZip = [ext isEqualToString:@"zip"];
        if (!rgSystemForExt(ext) && !(isZip && depth < 1)) continue;   // readme, ảnh... bỏ im lặng
        considered++;
        NSString *sub = [dir stringByAppendingPathComponent:[NSString stringWithFormat:@"%d", i]];
        [[NSFileManager defaultManager] createDirectoryAtPath:sub withIntermediateDirectories:YES attributes:nil error:nil];
        NSString *outPath = [sub stringByAppendingPathComponent:base];
        int64_t w = rg_zip_extract_to_file(z, i, outPath.fileSystemRepresentation);
        NSString *label = [NSString stringWithFormat:@"%@/%@", zipName, base];
        if (w < 0) {
            [failed addObject:@{ @"file": label, @"reason": @"Damaged file inside zip" }];
            continue;
        }
        if (isZip) [out addObjectsFromArray:[self expandZip:outPath name:label into:tmp depth:depth + 1 failed:failed]];
        else [out addObject:@{ @"path": outPath, @"name": base, @"owned": @YES, @"zip": zipName }];
    }
    rg_zip_close(z);
    NSLog(@"RGLib: zip %@: %d muc, %lu tep game", zipName, n, (unsigned long)out.count);
    if (!considered) [failed addObject:@{ @"file": zipName, @"reason": @"No game files in zip" }];
    return out;
}

/** Chỉ chạy trên _q. */
- (NSDictionary *)runImport:(NSArray<NSDictionary *> *)items source:(NSString *)source
{
    NSFileManager *fm = [NSFileManager defaultManager];
    NSMutableArray *added = [NSMutableArray array], *failed = [NSMutableArray array];
    int dups = 0;
    NSString *tmp = [NSTemporaryDirectory() stringByAppendingPathComponent:
                     [@"rglib-import-" stringByAppendingString:[NSUUID UUID].UUIDString]];
    [fm createDirectoryAtPath:tmp withIntermediateDirectories:YES attributes:nil error:nil];

    // Chỉ mục hiện tại + SHA-1 đủ để chống trùng.
    [self scanQueueLoose:NO];
    [self hashMissingOnQueue];
    NSMutableSet *known = [NSMutableSet set];
    @synchronized (_lock) { for (NSDictionary *m in _meta.allValues) if ([m[@"sha1"] length]) [known addObject:m[@"sha1"]]; }

    // 1. Bung zip.
    NSMutableArray<NSDictionary *> *files = [NSMutableArray array];
    NSMutableArray<NSString *> *ownedZips = [NSMutableArray array];
    for (NSDictionary *it in items) {
        NSString *p = it[@"path"], *name = it[@"name"] ?: [it[@"path"] lastPathComponent];
        BOOL isDir = NO;
        if (![fm fileExistsAtPath:p isDirectory:&isDir] || isDir) {
            [failed addObject:@{ @"file": name ?: @"?", @"reason": @"File not found" }];
            continue;
        }
        BOOL loose = [it[@"loose"] boolValue];
        if ([name.pathExtension.lowercaseString isEqualToString:@"zip"]) {
            NSArray *ex = [self expandZip:p name:name into:tmp depth:0 failed:failed];
            [files addObjectsFromArray:ex];
            if ([it[@"owned"] boolValue] && (!loose || ex.count)) [ownedZips addObject:p];
        } else {
            [files addObject:@{ @"path": p, @"name": name, @"owned": it[@"owned"] ?: @NO, @"loose": @(loose) }];
        }
    }

    // 2. .cue trong lô: track nào nó trỏ tới (tên chữ thường -> mục).
    NSMutableDictionary<NSString *, NSDictionary *> *byName = [NSMutableDictionary dictionary];
    for (NSDictionary *f in files) byName[[f[@"name"] lowercaseString]] = f;
    NSMutableSet *cueTracks = [NSMutableSet set];
    for (NSDictionary *f in files)
        if ([[f[@"name"] pathExtension].lowercaseString isEqualToString:@"cue"])
            for (NSString *t in rgCueTracks(f[@"path"])) [cueTracks addObject:t.lowercaseString];

    // 3. Từng game.
    NSMutableSet *consumed = [NSMutableSet set];   // path đã dùng (track) -> không xoá nhầm trước khi chép
    for (NSDictionary *f in files) {
        NSString *name = f[@"name"], *ext = name.pathExtension.lowercaseString;
        BOOL owned = [f[@"owned"] boolValue], loose = [f[@"loose"] boolValue];
        NSString *label = f[@"zip"] ? [NSString stringWithFormat:@"%@/%@", f[@"zip"], name] : name;
        if ([ext isEqualToString:@"bin"] && [cueTracks containsObject:name.lowercaseString]) continue;   // đi cùng .cue
        NSString *sys = rgSystemForExt(ext);
        if (!sys) {
            [failed addObject:@{ @"file": label, @"reason": @"Unsupported file type" }];
            if (owned && !loose) [fm removeItemAtPath:f[@"path"] error:nil];
            continue;
        }
        if ([[fm attributesOfItemAtPath:f[@"path"] error:nil] fileSize] == 0) {
            [failed addObject:@{ @"file": label, @"reason": @"Empty file" }];
            if (owned && !loose) [fm removeItemAtPath:f[@"path"] error:nil];
            continue;
        }
        NSString *dir = [self romDir:sys];
        NSString *clean = [[name stringByReplacingOccurrencesOfString:@"/" withString:@"_"]
                           stringByReplacingOccurrencesOfString:@":" withString:@"_"];
        while ([clean hasPrefix:@"."]) clean = [clean substringFromIndex:1];
        if (!clean.length) clean = [@"game." stringByAppendingString:ext];

        if ([ext isEqualToString:@"cue"]) {
            // Track: trong lô trước, rồi tới tệp đã có trong ROMs/ps1 (cue nhập sau bin).
            NSMutableArray *trackSrc = [NSMutableArray array], *trackNames = [NSMutableArray array];
            NSMutableArray *existing = [NSMutableArray array];
            NSString *missing = nil;
            for (NSString *t in rgCueTracks(f[@"path"])) {
                NSDictionary *bf = byName[t.lowercaseString];
                if (bf) { [trackSrc addObject:bf]; [trackNames addObject:bf[@"name"]]; continue; }
                NSString *ex = [dir stringByAppendingPathComponent:t];
                if ([fm fileExistsAtPath:ex]) { [existing addObject:ex]; continue; }
                missing = t;
                break;
            }
            if (missing) {
                [failed addObject:@{ @"file": label, @"reason": [@"Missing track file: " stringByAppendingString:missing] }];
                continue;
            }
            NSMutableArray *hashPaths = [NSMutableArray array];
            for (NSDictionary *bf in trackSrc) [hashPaths addObject:bf[@"path"]];
            [hashPaths addObjectsFromArray:existing];
            NSString *sha = rgSha1Game(f[@"path"], hashPaths.count ? hashPaths : nil);
            if (!sha) { [failed addObject:@{ @"file": label, @"reason": @"Cannot read file" }]; continue; }
            if ([known containsObject:sha]) {
                dups++;
                NSLog(@"RGLib: trung (sha1 %@): %@", [sha substringToIndex:8], label);
                for (NSDictionary *bf in trackSrc) {
                    [consumed addObject:bf[@"path"]];
                    if ([bf[@"owned"] boolValue]) [fm removeItemAtPath:bf[@"path"] error:nil];
                }
                if (owned) [fm removeItemAtPath:f[@"path"] error:nil];
                continue;
            }
            // Hậu tố chung (n) sao cho cue + mọi track đều trống tên.
            int n = 1;
            for (;; n++) {
                if (n > 9999) break;
                BOOL free = ![fm fileExistsAtPath:[dir stringByAppendingPathComponent:[self suffixed:clean n:n]]];
                for (NSString *tn in trackNames)
                    if ([fm fileExistsAtPath:[dir stringByAppendingPathComponent:[self suffixed:tn n:n]]]) free = NO;
                if (free) break;
            }
            NSMutableDictionary *rename = [NSMutableDictionary dictionary];
            BOOL ok = YES;
            for (NSDictionary *bf in trackSrc) {
                NSString *nn = [self suffixed:bf[@"name"] n:n];
                rename[[bf[@"name"] lowercaseString]] = nn;
                ok = ok && [self place:bf[@"path"] to:[dir stringByAppendingPathComponent:nn] owned:[bf[@"owned"] boolValue]];
                [consumed addObject:bf[@"path"]];
            }
            NSString *cueName = [self suffixed:clean n:n];
            NSString *dstCue = [dir stringByAppendingPathComponent:cueName];
            ok = ok && rgRewriteCue(f[@"path"], dstCue, rename);
            if (owned) [fm removeItemAtPath:f[@"path"] error:nil];
            if (!ok) { [failed addObject:@{ @"file": label, @"reason": @"Copy failed" }]; continue; }
            [self recordAdded:[NSString stringWithFormat:@"ps1/%@", cueName] path:dstCue sha:sha name:name extra:nil];
            [known addObject:sha];
            [added addObject:[NSString stringWithFormat:@"ps1/%@", cueName]];
            NSLog(@"RGLib: them ps1/%@ (+%lu track)", cueName, (unsigned long)trackSrc.count);
            continue;
        }

        NSString *sha = rgSha1File(f[@"path"]);
        if (!sha) { [failed addObject:@{ @"file": label, @"reason": @"Cannot read file" }]; continue; }
        if ([known containsObject:sha]) {
            dups++;
            NSLog(@"RGLib: trung (sha1 %@): %@", [sha substringToIndex:8], label);
            if (owned) [fm removeItemAtPath:f[@"path"] error:nil];
            continue;
        }
        NSString *dstName = [self uniqueName:clean inDir:dir];
        if (!dstName || ![self place:f[@"path"] to:[dir stringByAppendingPathComponent:dstName] owned:owned]) {
            [failed addObject:@{ @"file": label, @"reason": @"Copy failed" }];
            continue;
        }
        NSString *gid = [NSString stringWithFormat:@"%@/%@", sys, dstName];
        [self recordAdded:gid path:[dir stringByAppendingPathComponent:dstName] sha:sha name:name extra:nil];
        [known addObject:sha];
        [added addObject:gid];
        NSLog(@"RGLib: them %@ (sha1 %@)", gid, [sha substringToIndex:8]);
    }
    // Dọn: tệp nguồn thuộc app (Inbox, tạm) không dùng tới, zip gốc thuộc app, thư mục tạm.
    for (NSDictionary *f in files)
        if ([f[@"owned"] boolValue] && ![f[@"loose"] boolValue] && ![consumed containsObject:f[@"path"]]
            && [fm fileExistsAtPath:f[@"path"]] && !f[@"zip"])
            [fm removeItemAtPath:f[@"path"] error:nil];
    for (NSString *z in ownedZips) [fm removeItemAtPath:z error:nil];
    [fm removeItemAtPath:tmp error:nil];

    NSDictionary *r = @{ @"source": source ?: @"files", @"added": added, @"duplicates": @(dups), @"failed": failed };
    NSLog(@"RGLib: nhap xong (%@): them %lu, trung %d, loi %lu", source, (unsigned long)added.count, dups,
          (unsigned long)failed.count);
    return r;
}

- (void)recordAdded:(NSString *)gid path:(NSString *)path sha:(NSString *)sha name:(NSString *)origName
              extra:(NSDictionary *)extra
{
    NSDictionary *at = [[NSFileManager defaultManager] attributesOfItemAtPath:path error:nil];
    NSMutableDictionary *m = [@{ @"name": origName.stringByDeletingPathExtension, @"addedMs": @(rgNowMs()),
                                 @"playedMs": @0, @"favorite": @NO, @"free": @NO, @"sha1": sha,
                                 @"sizeBytes": at[NSFileSize] ?: @0,
                                 @"mtimeMs": @((long long)([at[NSFileModificationDate] timeIntervalSince1970] * 1000)) }
                              mutableCopy];
    if (extra) [m addEntriesFromDictionary:extra];
    @synchronized (_lock) {
        _meta[gid] = m;
        [self saveMetaLocked];
    }
}

// ── nguồn: UIDocumentPicker ──────────────────────────────────────────────────

- (void)importFromFiles
{
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    // Import mode = bản sao trong tmp của app (asCopy), mọi loại tệp, nhiều tệp. Không dùng UTType (iOS 14) để giữ iOS 13.
    UIDocumentPickerViewController *p = [[UIDocumentPickerViewController alloc]
                                         initWithDocumentTypes:@[ @"public.item", @"public.data", @"public.zip-archive" ]
                                                        inMode:UIDocumentPickerModeImport];
#pragma clang diagnostic pop
    p.allowsMultipleSelection = YES;
    p.delegate = self;
    p.modalPresentationStyle = UIModalPresentationFormSheet;
    [rgTopVC() presentViewController:p animated:YES completion:nil];
    NSLog(@"RGLib: libImportFromFiles -> UIDocumentPicker");
}

- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls
{
    NSMutableArray *items = [NSMutableArray array];
    for (NSURL *u in urls) [items addObject:@{ @"path": u.path, @"name": u.lastPathComponent, @"owned": @YES }];
    NSLog(@"RGLib: UIDocumentPicker chon %lu tep", (unsigned long)items.count);
    [self importItems:items source:@"files" done:nil];
}

- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller
{
    NSLog(@"RGLib: UIDocumentPicker huy");
    [self emit:@"import" data:@{ @"source": @"files", @"added": @[], @"duplicates": @0, @"failed": @[], @"cancelled": @YES }];
}

// ── nguồn: Open In / AirDrop / "Mở bằng" ─────────────────────────────────────

- (BOOL)handleOpenURL:(NSURL *)url options:(NSDictionary *)options
{
    if (!url.isFileURL) return NO;
    BOOL inPlace = [options[UIApplicationOpenURLOptionsOpenInPlaceKey] boolValue];
    BOOL scoped = [url startAccessingSecurityScopedResource];
    NSString *path = url.path;
    NSString *inbox = [[self docs] stringByAppendingPathComponent:@"Inbox"];
    BOOL owned = !inPlace && ([path hasPrefix:inbox] || [path hasPrefix:NSTemporaryDirectory()] ||
                              [path hasPrefix:[NSTemporaryDirectory() stringByResolvingSymlinksInPath]]);
    NSLog(@"RGLib: Open In %@ (inPlace=%d, scoped=%d, owned=%d)", url.lastPathComponent, inPlace, scoped, owned);
    // Tệp đã nằm trong Documents/ROMs (mở từ app Tệp ngay trong thư viện của mình): không nhập lại.
    if ([path hasPrefix:[self romsRoot]]) {
        if (scoped) [url stopAccessingSecurityScopedResource];
        [self emit:@"changed" data:@{}];
        return YES;
    }
    [self importItems:@[ @{ @"path": path, @"name": url.lastPathComponent, @"owned": @(owned) } ] source:@"openin"
                 done:^(NSDictionary *r) { if (scoped) [url stopAccessingSecurityScopedResource]; }];
    return YES;
}

// ── nguồn: clipboard ─────────────────────────────────────────────────────────

- (void)importFromClipboard
{
    UIPasteboard *pb = [UIPasteboard generalPasteboard];
    NSMutableArray *items = [NSMutableArray array];
    NSMutableArray<NSURL *> *scoped = [NSMutableArray array];
    void (^addURL)(NSURL *) = ^(NSURL *u) {
        if (!u.isFileURL) return;
        if ([u startAccessingSecurityScopedResource]) [scoped addObject:u];
        if ([[NSFileManager defaultManager] fileExistsAtPath:u.path])
            [items addObject:@{ @"path": u.path, @"name": u.lastPathComponent, @"owned": @NO }];
    };
    if (pb.hasURLs) for (NSURL *u in pb.URLs) addURL(u);
    if (!items.count && pb.hasStrings) {
        for (NSString *s0 in pb.strings) {
            for (NSString *line in [s0 componentsSeparatedByCharactersInSet:[NSCharacterSet newlineCharacterSet]]) {
                NSString *s = [line stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceCharacterSet]];
                if ([s hasPrefix:@"file://"]) addURL([NSURL URLWithString:s]);
                else if ([s hasPrefix:@"/"]) addURL([NSURL fileURLWithPath:s]);
            }
        }
    }
    void (^finish)(NSArray *) = ^(NSArray *its) {
        if (!its.count) {
            NSLog(@"RGLib: clipboard khong co tep game");
            [self emit:@"import" data:@{ @"source": @"clipboard", @"added": @[], @"duplicates": @0,
                                         @"failed": @[ @{ @"file": @"Clipboard", @"reason": @"No game file in clipboard" } ] }];
            for (NSURL *u in scoped) [u stopAccessingSecurityScopedResource];
            return;
        }
        [self importItems:its source:@"clipboard" done:^(NSDictionary *r) {
            for (NSURL *u in scoped) [u stopAccessingSecurityScopedResource];
        }];
    };
    if (items.count) { NSLog(@"RGLib: clipboard: %lu tep (URL/duong dan)", (unsigned long)items.count); finish(items); return; }

    // Dữ liệu tệp kèm tên (chép từ app Tệp / Mail...): itemProviders có suggestedName (iOS 14+ có tên; 13 thì đoán).
    NSArray<NSItemProvider *> *provs = pb.itemProviders;
    NSString *tmp = [NSTemporaryDirectory() stringByAppendingPathComponent:
                     [@"rglib-clip-" stringByAppendingString:[NSUUID UUID].UUIDString]];
    [[NSFileManager defaultManager] createDirectoryAtPath:tmp withIntermediateDirectories:YES attributes:nil error:nil];
    dispatch_group_t g = dispatch_group_create();
    NSMutableArray *got = [NSMutableArray array];
    int idx = 0;
    for (NSItemProvider *p in provs) {
        NSString *type = nil;
        for (NSString *t in p.registeredTypeIdentifiers)
            if (![t hasPrefix:@"public.utf8-plain-text"] && ![t hasPrefix:@"public.plain-text"] && ![t hasPrefix:@"public.text"]
                && ![t hasPrefix:@"public.html"] && ![t hasPrefix:@"public.rtf"] && ![t isEqualToString:@"public.url"]) { type = t; break; }
        if (!type) continue;
        NSString *suggested = nil;
        if (@available(iOS 11.0, *)) suggested = p.suggestedName;
        int my = idx++;
        dispatch_group_enter(g);
        [p loadDataRepresentationForTypeIdentifier:type completionHandler:^(NSData *data, NSError *err) {
            if (data.length) {
                NSString *name = suggested.length ? suggested : nil;
                const uint8_t *b = (const uint8_t *)data.bytes;
                NSString *guess = (data.length > 4 && !memcmp(b, "NES\x1a", 4)) ? @"nes"
                                : (data.length > 4 && !memcmp(b, "PK\x03\x04", 4)) ? @"zip" : nil;
                if (!name.length) name = [NSString stringWithFormat:@"Pasted game %d.%@", my + 1, guess ?: @"bin"];
                else if (!name.pathExtension.length && guess) name = [name stringByAppendingPathExtension:guess];
                NSString *sub = [tmp stringByAppendingPathComponent:[NSString stringWithFormat:@"%d", my]];
                [[NSFileManager defaultManager] createDirectoryAtPath:sub withIntermediateDirectories:YES attributes:nil error:nil];
                NSString *path = [sub stringByAppendingPathComponent:name.lastPathComponent];
                if ([data writeToFile:path atomically:YES])
                    @synchronized (got) { [got addObject:@{ @"path": path, @"name": name.lastPathComponent, @"owned": @YES }]; }
            }
            dispatch_group_leave(g);
        }];
    }
    NSLog(@"RGLib: clipboard: %lu itemProvider (%d co du lieu tep)", (unsigned long)provs.count, idx);
    dispatch_group_notify(g, dispatch_get_main_queue(), ^{ finish(got); });
}

// ── nguồn: Wi-Fi ─────────────────────────────────────────────────────────────

- (RGWifiServer *)wifi
{
    if (!_wifi) {
        _wifi = [RGWifiServer new];
        __weak RGLibrary *ws = self;
        _wifi.filesHandler = ^(NSArray<NSDictionary *> *items, void (^done)(NSDictionary *)) {
            [ws importItems:items source:@"wifi" done:done];
        };
        _wifi.gameCount = ^NSInteger {
            RGLibrary *s = ws;
            if (!s) return 0;
            @synchronized (s->_lock) { return (NSInteger)s->_meta.count; }
        };
        _wifi.onChange = ^{
            RGLibrary *s = ws;
            RGWifiServer *w = s ? s->_wifi : nil;
            [s emit:@"wifi" data:@{ @"on": @(w.on), @"url": w.url ?: @"", @"received": w.received ?: @[],
                                     @"error": w.error ?: @"" }];
        };
    }
    return _wifi;
}

- (void)wifiStart { NSLog(@"RGLib: libWifiStart"); [[self wifi] start]; }
- (void)wifiStop { NSLog(@"RGLib: libWifiStop"); [_wifi stop]; }

- (NSString *)wifiStateJSON
{
    RGWifiServer *w = _wifi;
    return rgJSON(@{ @"on": @(w.on), @"url": w.url ?: @"", @"error": w.error ?: @"", @"received": w.received ?: @[] });
}

/** Xuống nền: cho chép nốt trong thời gian nền iOS cho (task nền), hết thời gian hoặc 3 phút thì tắt máy chủ. */
- (void)appDidEnterBackground
{
    if (!_wifi.on) return;
    int gen = ++_bgGen;
    UIApplication *app = [UIApplication sharedApplication];
    __weak RGLibrary *ws = self;
    _bgTask = [app beginBackgroundTaskWithName:@"rg.wifi" expirationHandler:^{
        NSLog(@"RGLib: wifi het thoi gian nen -> tat");
        [ws stopWifiFromBackground:gen];
    }];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 180 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        [ws stopWifiFromBackground:gen];
    });
}

- (void)stopWifiFromBackground:(int)gen
{
    if (gen != _bgGen) return;
    if (_wifi.on) { NSLog(@"RGLib: wifi o nen qua lau -> tat"); [_wifi stop]; }
    if (_bgTask != UIBackgroundTaskInvalid) { [[UIApplication sharedApplication] endBackgroundTask:_bgTask]; _bgTask = UIBackgroundTaskInvalid; }
}

- (void)appWillEnterForeground
{
    _bgGen++;
    if (_bgTask != UIBackgroundTaskInvalid) { [[UIApplication sharedApplication] endBackgroundTask:_bgTask]; _bgTask = UIBackgroundTaskInvalid; }
}

// ═════════════════════════════════════════════════════════════════════════════
// Free Games (gói kèm app)
// ═════════════════════════════════════════════════════════════════════════════

- (NSArray<NSDictionary *> *)freeCatalog
{
    // Tệp nằm trong gói app (không đổi khi app chạy): đọc một lần.
    static NSArray *cached;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        NSData *d = [NSData dataWithContentsOfFile:[[self freeDir] stringByAppendingPathComponent:@"freegames.json"]];
        NSDictionary *j = d ? [NSJSONSerialization JSONObjectWithData:d options:0 error:nil] : nil;
        NSArray *g = [j isKindOfClass:[NSDictionary class]] ? j[@"games"] : nil;
        cached = [g isKindOfClass:[NSArray class]] ? g : @[];
    });
    return cached;
}

/** Bìa gói kèm của một Free Game (<app>/freegames/<id>/cover.png); "" nếu không có. */
- (NSString *)freeCoverForId:(NSString *)fid
{
    if (![fid isKindOfClass:[NSString class]] || !fid.length) return @"";
    for (NSDictionary *fg in [self freeCatalog]) {
        if (![fg isKindOfClass:[NSDictionary class]] || ![fg[@"id"] isEqual:fid]) continue;
        if (![fg[@"cover"] isKindOfClass:[NSString class]] || ![fg[@"cover"] length]) return @"";
        NSString *p = [[self freeDir] stringByAppendingPathComponent:fg[@"cover"]];
        return [[NSFileManager defaultManager] fileExistsAtPath:p] ? p : @"";
    }
    return @"";
}

/** gameId thư viện của một game free đã cài (theo freeId, rồi theo SHA-1). nil = chưa. */
- (NSString *)installedIdForFree:(NSDictionary *)fg
{
    NSString *fid = fg[@"id"], *sha = [fg[@"sha1"] isKindOfClass:[NSString class]] ? [fg[@"sha1"] lowercaseString] : nil;
    @synchronized (_lock) {
        for (NSString *k in _meta) if ([_meta[k][@"freeId"] isEqual:fid]) return k;
        if (sha.length) for (NSString *k in _meta) if ([_meta[k][@"sha1"] isEqual:sha]) return k;
    }
    return nil;
}

- (NSString *)freeGamesJSON
{
    [self scanQueueLoose:NO];
    NSString *dir = [self freeDir];
    NSMutableArray *out = [NSMutableArray array];
    for (NSDictionary *fg in [self freeCatalog]) {
        if (![fg isKindOfClass:[NSDictionary class]] || ![fg[@"id"] isKindOfClass:[NSString class]]) continue;
        NSString *gid = [self installedIdForFree:fg];
        NSString *lic = @"";
        if ([fg[@"licenseFile"] length]) lic = rgReadText([dir stringByAppendingPathComponent:fg[@"licenseFile"]]) ?: @"";
        NSString *cover = [fg[@"cover"] length] ? [dir stringByAppendingPathComponent:fg[@"cover"]] : @"";
        if (cover.length && ![[NSFileManager defaultManager] fileExistsAtPath:cover]) cover = @"";
        [out addObject:@{ @"id": fg[@"id"], @"name": fg[@"name"] ?: fg[@"id"], @"system": fg[@"system"] ?: @"",
                          @"cover": cover, @"author": fg[@"author"] ?: @"", @"license": fg[@"license"] ?: @"",
                          @"sourceUrl": fg[@"sourceUrl"] ?: @"", @"licenseText": lic,
                          @"coverCredit": fg[@"coverCredit"] ?: @"", @"desc": fg[@"desc"] ?: @"",
                          @"year": fg[@"year"] ?: @"",
                          @"installed": @(gid != nil), @"gameId": gid ?: @"" }];
    }
    NSLog(@"RGLib: libFreeGames -> %lu game (%@)", (unsigned long)out.count, dir);
    return rgJSON(@{ @"games": out });
}

- (BOOL)playFree:(NSString *)freeId
{
    NSDictionary *fg = nil;
    for (NSDictionary *g in [self freeCatalog]) if ([g isKindOfClass:[NSDictionary class]] && [g[@"id"] isEqual:freeId]) fg = g;
    if (!fg) { NSLog(@"RGLib: libPlayFree %@: khong co trong freegames.json", freeId); return NO; }
    [self scanQueueLoose:NO];
    NSString *gid = [self installedIdForFree:fg];
    if (gid && [[NSFileManager defaultManager] fileExistsAtPath:[self pathForId:gid system:NULL]]) {
        @synchronized (_lock) {
            NSMutableDictionary *m = _meta[gid];
            if (m && ![m[@"free"] boolValue]) { m[@"free"] = @YES; m[@"freeId"] = freeId; [self saveMetaLocked]; }
        }
        NSLog(@"RGLib: libPlayFree %@ da co (%@)", freeId, gid);
        return [self play:gid];
    }
    NSString *sys = fg[@"system"];
    NSString *src = [[self freeDir] stringByAppendingPathComponent:fg[@"file"] ?: @""];
    if (![rgSystems() containsObject:sys] || ![[NSFileManager defaultManager] fileExistsAtPath:src]) {
        NSLog(@"RGLib: libPlayFree %@: thieu ROM %@ / he %@", freeId, src, sys);
        return NO;
    }
    NSString *dir = [self romDir:sys];
    NSString *name = [self uniqueName:src.lastPathComponent inDir:dir];
    NSString *dst = [dir stringByAppendingPathComponent:name];
    if (!name || ![self place:src to:dst owned:NO]) return NO;
    NSString *sha = rgSha1File(dst) ?: @"";
    gid = [NSString stringWithFormat:@"%@/%@", sys, name];
    NSMutableDictionary *extra = [@{ @"free": @YES, @"freeId": freeId } mutableCopy];
    [self recordAdded:gid path:dst sha:sha name:src.lastPathComponent extra:extra];
    @synchronized (_lock) {
        if (fg[@"name"]) { _meta[gid][@"name"] = fg[@"name"]; [self saveMetaLocked]; }
    }
    NSLog(@"RGLib: libPlayFree %@ -> chep vao %@", freeId, gid);
    [self emit:@"changed" data:@{}];
    return [self play:gid];
}

@end
