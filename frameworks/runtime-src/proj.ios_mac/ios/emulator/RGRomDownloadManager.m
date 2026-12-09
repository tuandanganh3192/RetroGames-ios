/** RGRomDownloadManager — xem .h. Chú thích "vì sao" ở RomDownloadManager.java / RomDownloader.java. */
#if !__has_feature(objc_arc)
#error "RGRomDownloadManager.m phai bien dich voi -fobjc-arc"
#endif

#import "RGRomDownloadManager.h"
#import "RGEmulatorBridge.h"
#import "RGEmulatorPaths.h"

#include "core/rg_fileio.h"
#include "core/rg_rom.h"
#include "core/rg_systems.h"

// Ban LITE (09/12/2026, anh: "tat ca cdn, ko check tai dong gi ca" + "tam bo ... thanh khong tai, link de trong"):
// link de trong -> begin: bao that bai ngay, KHONG mo ket noi. Cu: @"https://games.staticbucket.workers.dev".
NSString *const RGRomDefaultBaseUrl = @"";
const int RGRomMaxQueue = 3;

enum { RG_FAIL_GENERIC = 0, RG_FAIL_QUEUE_FULL = 1, RG_FAIL_NO_SPACE = 2, RG_FAIL_CANCELLED = 3 };

@interface RGRomEntry : NSObject
@property (nonatomic, copy) NSString *systemId;
@property (nonatomic, copy) NSString *romName;
@property (atomic) BOOL cancelled;
@property (atomic) BOOL running;
@property (atomic) BOOL succeeded;
@property (atomic) int failReason;          // -1 = chưa có lý do riêng
@property (atomic) int lastPercent;
@property (atomic) BOOL spaceChecked;
@property (nonatomic, strong) NSURLSessionDownloadTask *task;
@end
@implementation RGRomEntry
@end

@interface RGRomDownloadManager () <NSURLSessionDownloadDelegate>
@end

@implementation RGRomDownloadManager {
    NSMutableArray<RGRomEntry *> *_queue;            // thứ tự nhận = vị trí xếp hàng
    NSMutableDictionary<NSNumber *, RGRomEntry *> *_byTask;
    NSURLSession *_session;
    NSOperationQueue *_cbQueue;                      // nối tiếp: callback + giải nén
    NSString *_configuredUrl;
    BOOL _swept;
}

+ (instancetype)shared
{
    static RGRomDownloadManager *s;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ s = [[RGRomDownloadManager alloc] init]; });
    return s;
}

- (instancetype)init
{
    if (!(self = [super init])) return nil;
    _queue = [NSMutableArray array];
    _byTask = [NSMutableDictionary dictionary];
    _cbQueue = [[NSOperationQueue alloc] init];
    _cbQueue.maxConcurrentOperationCount = 1;
    _cbQueue.name = @"rg.romdownload";
    NSURLSessionConfiguration *c = [NSURLSessionConfiguration defaultSessionConfiguration];
    c.timeoutIntervalForRequest = 30;   // như READ_TIMEOUT_MS bên Java (im lặng 30 s = lỗi)
    c.requestCachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
    c.URLCache = nil;                   // ROM vài trăm MB: đừng nhét vào cache HTTP
    _session = [NSURLSession sessionWithConfiguration:c delegate:self delegateQueue:_cbQueue];
    return self;
}

// ── RomUrlProvider ────────────────────────────────────────────────────────────

- (void)setConfiguredBaseUrl:(NSString *)url
{
    NSString *t = [url stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
    if (t.length == 0) { NSLog(@"RGRomDownload: bo qua URL rong, giu gia tri cu"); return; }
    @synchronized (self) { _configuredUrl = [t copy]; }
}

- (NSString *)baseUrl
{
    @synchronized (self) { return _configuredUrl.length ? _configuredUrl : RGRomDefaultBaseUrl; }
}

// ── gọi JS ────────────────────────────────────────────────────────────────────

static NSString *rgJsEscape(NSString *s)
{
    return [[s stringByReplacingOccurrencesOfString:@"\\" withString:@"\\\\"]
               stringByReplacingOccurrencesOfString:@"'" withString:@"\\'"];
}

- (void)callJs:(NSString *)fn entry:(RGRomEntry *)e number:(int)n
{
    [self callJs:fn system:e.systemId rom:e.romName number:n];
}

- (void)callJs:(NSString *)fn system:(NSString *)sys rom:(NSString *)rom number:(int)n
{
    NSString *args = [NSString stringWithFormat:@"'%@','%@'%@", rgJsEscape(sys ?: @""), rgJsEscape(rom ?: @""),
                      n >= 0 ? [NSString stringWithFormat:@",%d", n] : @""];
    [RGEmulatorBridge evalJS:[NSString stringWithFormat:@"NativeUtils.%@(%@)", fn, args]];
}

// ── hàng đợi ─────────────────────────────────────────────────────────────────

- (RGRomEntry *)findSystem:(NSString *)sys rom:(NSString *)rom
{
    for (RGRomEntry *e in _queue)
        if ([e.systemId isEqualToString:sys] && [e.romName isEqualToString:rom]) return e;
    return nil;
}

- (BOOL)isDownloadingSystem:(NSString *)systemId rom:(NSString *)romName
{
    @synchronized (self) { return [self findSystem:systemId rom:romName] != nil; }
}

static BOOL rgUnsafe(NSString *v)
{
    return v.length == 0 || [v rangeOfString:@"\0"].location != NSNotFound || rg_rom_is_unsafe(v.UTF8String);
}

- (void)startSystem:(NSString *)systemId rom:(NSString *)romName
{
    if (rgUnsafe(systemId) || rgUnsafe(romName)) {
        NSLog(@"RGRomDownload: tu choi dau vao nguy hiem %@/%@", systemId, romName);
        [self callJs:@"onRomDownloadFailed" system:systemId rom:romName number:RG_FAIL_GENERIC];
        return;
    }
    int ahead;
    RGRomEntry *e;
    @synchronized (self) {
        if ([self findSystem:systemId rom:romName]) return;
        if ((int)_queue.count >= RGRomMaxQueue) {
            [self callJs:@"onRomDownloadFailed" system:systemId rom:romName number:RG_FAIL_QUEUE_FULL];
            return;
        }
        e = [RGRomEntry new];
        e.systemId = systemId;
        e.romName = romName;
        e.failReason = -1;
        e.lastPercent = -1;
        [_queue addObject:e];
        ahead = (int)_queue.count - 1;
        if (!_swept) {
            _swept = YES;
            // Dọn .part mồ côi đúng một lần, xếp TRƯỚC mọi lượt tải trên cùng hàng nối tiếp.
            NSString *root = [RGEmulatorPaths romsRoot];
            [_cbQueue addOperationWithBlock:^{
                int n = rg_rom_sweep_parts(root.fileSystemRepresentation);
                if (n) NSLog(@"RGRomDownload: don %d file .part mo coi", n);
            }];
        }
    }
    if (ahead > 0) [self callJs:@"onRomDownloadWaiting" entry:e number:ahead];
    [self pump];
}

- (BOOL)cancelSystem:(NSString *)systemId rom:(NSString *)romName
{
    if (!systemId || !romName) return NO;
    BOOL queuedOnly;
    RGRomEntry *e;
    @synchronized (self) {
        e = [self findSystem:systemId rom:romName];
        if (!e) return NO;
        e.cancelled = YES;
        queuedOnly = !e.running;
        if (queuedOnly) [_queue removeObject:e];
    }
    if (queuedOnly) [self broadcastPositions];
    else [e.task cancel];   // didCompleteWithError sẽ báo FAIL_CANCELLED và dọn
    return YES;
}

/** Chạy lượt kế nếu chưa có lượt nào đang chạy. */
- (void)pump
{
    RGRomEntry *next = nil;
    @synchronized (self) {
        for (RGRomEntry *e in _queue) if (e.running) return;
        next = _queue.firstObject;
        next.running = YES;
    }
    if (!next) return;
    [_cbQueue addOperationWithBlock:^{ [self begin:next]; }];
}

- (void)finish:(RGRomEntry *)e
{
    @synchronized (self) {
        [_queue removeObject:e];
        if (e.task) [_byTask removeObjectForKey:@(e.task.taskIdentifier)];
    }
    [self broadcastPositions];
    [self pump];
}

- (void)broadcastPositions
{
    NSMutableArray *waiting = [NSMutableArray array];
    @synchronized (self) {
        for (NSUInteger i = 1; i < _queue.count; i++)
            if (!_queue[i].running && !_queue[i].cancelled) [waiting addObject:_queue[i]];
    }
    int ahead = 1;
    for (RGRomEntry *e in waiting) [self callJs:@"onRomDownloadWaiting" entry:e number:ahead++];
}

// ── một lượt tải ──────────────────────────────────────────────────────────────

- (void)begin:(RGRomEntry *)e
{
    if (e.cancelled) { [self finish:e]; return; }
    [self callJs:@"onRomDownloadProgress" entry:e number:0];   // WAITING -> 0% ngay
    if (self.baseUrl.length == 0) {   // ban LITE: link trong -> khong tai
        NSLog(@"RGRomDownload: link tai ROM de trong (ban lite) -> khong tai %@/%@", e.systemId, e.romName);
        [self callJs:@"onRomDownloadFailed" entry:e number:RG_FAIL_GENERIC];
        [self finish:e];
        return;
    }
    char url[4096];
    NSURL *nsurl = nil;
    if (rg_rom_url(url, sizeof(url), self.baseUrl.UTF8String, e.systemId.UTF8String, e.romName.UTF8String) == 0)
        nsurl = [NSURL URLWithString:[NSString stringWithUTF8String:url]];
    if (!nsurl) {
        NSLog(@"RGRomDownload: URL hong cho %@/%@ (base %@)", e.systemId, e.romName, self.baseUrl);
        [self callJs:@"onRomDownloadFailed" entry:e number:RG_FAIL_GENERIC];
        [self finish:e];
        return;
    }
    NSURLSessionDownloadTask *t = [_session downloadTaskWithURL:nsurl];
    e.task = t;
    @synchronized (self) { _byTask[@(t.taskIdentifier)] = e; }
    [t resume];
}

- (RGRomEntry *)entryFor:(NSURLSessionTask *)t
{
    @synchronized (self) { return _byTask[@(t.taskIdentifier)]; }
}

static int64_t rgFreeBytes(NSString *dir)
{
    NSURL *u = [NSURL fileURLWithPath:dir isDirectory:YES];
    if (@available(iOS 11.0, *)) {
        NSNumber *n = nil;
        if ([u getResourceValue:&n forKey:NSURLVolumeAvailableCapacityForImportantUsageKey error:nil] && n)
            return n.longLongValue;
    }
    NSDictionary *a = [[NSFileManager defaultManager] attributesOfFileSystemForPath:dir error:nil];
    return [a[NSFileSystemFreeSize] longLongValue];
}

- (void)URLSession:(NSURLSession *)session downloadTask:(NSURLSessionDownloadTask *)task
      didWriteData:(int64_t)bytesWritten totalBytesWritten:(int64_t)total
 totalBytesExpectedToWrite:(int64_t)expected
{
    RGRomEntry *e = [self entryFor:task];
    if (!e) return;
    if (e.cancelled) { [task cancel]; return; }
    if (expected > 0 && !e.spaceChecked) {
        // Kiểm chỗ trống khi đã biết cỡ: zip đòi gấp đôi + 16 MB (RomDownloader.requiredBytes).
        e.spaceChecked = YES;
        int64_t need = rg_rom_required_bytes(e.systemId.UTF8String, expected);
        int64_t free_ = rgFreeBytes([RGEmulatorPaths romDirForSystem:e.systemId]);
        if (free_ > 0 && free_ < need) {
            NSLog(@"RGRomDownload: thieu cho cho %@: can %lld, con %lld", e.romName, need, free_);
            e.failReason = RG_FAIL_NO_SPACE;
            [task cancel];
            return;
        }
    }
    if (expected > 0) {
        int pct = (int)(total * 100 / expected);
        if (pct != e.lastPercent) {   // chỉ báo khi % đổi: đừng làm ngập luồng cocos
            e.lastPercent = pct;
            [self callJs:@"onRomDownloadProgress" entry:e number:pct];
        }
    }
}

- (void)URLSession:(NSURLSession *)session downloadTask:(NSURLSessionDownloadTask *)task
didFinishDownloadingToURL:(NSURL *)location
{
    RGRomEntry *e = [self entryFor:task];
    if (!e) return;
    NSInteger status = [task.response isKindOfClass:[NSHTTPURLResponse class]]
        ? ((NSHTTPURLResponse *)task.response).statusCode : 200;
    if (status != 200) {
        // 404 = tên ROM trong GameList.js không khớp khoá trên R2 (RomDownloader.HttpErrorException).
        NSLog(@"RGRomDownload: HTTP %ld cho %@/%@", (long)status, e.systemId, e.romName);
        e.failReason = RG_FAIL_GENERIC;
        return;
    }
    const RgSystem *sys = rg_system_find(e.systemId.UTF8String);
    NSString *ext = sys ? @(sys->remote_ext) : @".zip";
    NSString *dir = [RGEmulatorPaths romDirForSystem:e.systemId];
    NSString *part = [dir stringByAppendingPathComponent:
                      [NSString stringWithFormat:@"%@%@.part", e.romName, ext]];
    NSFileManager *fm = [NSFileManager defaultManager];
    [fm removeItemAtPath:part error:nil];
    NSError *err = nil;
    // Phải chuyển file NGAY trong callback: trả về là hệ thống xoá file tạm.
    if (![fm moveItemAtURL:location toURL:[NSURL fileURLWithPath:part] error:&err]) {
        NSLog(@"RGRomDownload: khong chuyen duoc file tai: %@", err);
        e.failReason = RG_FAIL_GENERIC;
        return;
    }
    int64_t expected = task.response.expectedContentLength;
    int64_t got = rg_file_size(part.fileSystemRepresentation);
    @try {
        if (expected > 0 && got != expected) {
            NSLog(@"RGRomDownload: tai cut %lld/%lld cho %@", got, expected, e.romName);
            e.failReason = RG_FAIL_GENERIC;
            return;
        }
        if (expected <= 0) [self callJs:@"onRomDownloadProgress" entry:e number:100];
        char out[2048], msg[512];
        if (sys && rg_system_is_zipped(sys)) {
            int rc = rg_rom_unzip_into(part.fileSystemRepresentation, dir.fileSystemRepresentation,
                                       e.romName.UTF8String, e.systemId.UTF8String, out, sizeof(out), msg, sizeof(msg));
            if (rc != 0) { NSLog(@"RGRomDownload: giai nen loi %d: %s", rc, msg); e.failReason = RG_FAIL_GENERIC; return; }
        } else {
            NSString *name = [e.romName stringByAppendingString:ext];
            if (rg_rom_finalize_raw(part.fileSystemRepresentation, dir.fileSystemRepresentation,
                                    name.UTF8String, out, sizeof(out)) != 0) {
                e.failReason = RG_FAIL_GENERIC;
                return;
            }
            // Lần kiểm Content-Length duy nhất trong đời file trần: ghi lại để lần mở sau còn soát.
            rg_rom_record_verified_size(out, expected);
        }
        e.succeeded = YES;
    } @finally {
        [fm removeItemAtPath:part error:nil];   // xong thì bỏ zip; hỏng càng không giữ file cụt
    }
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error
{
    RGRomEntry *e = [self entryFor:task];
    if (!e) return;
    if (e.succeeded && !error) {
        [self callJs:@"onRomDownloadDone" entry:e number:-1];
    } else if (e.failReason == RG_FAIL_NO_SPACE) {
        [self callJs:@"onRomDownloadFailed" entry:e number:RG_FAIL_NO_SPACE];
    } else if (e.cancelled) {
        [self callJs:@"onRomDownloadFailed" entry:e number:RG_FAIL_CANCELLED];
    } else {
        if (error) NSLog(@"RGRomDownload: loi tai %@/%@: %@", e.systemId, e.romName, error);
        [self callJs:@"onRomDownloadFailed" entry:e number:RG_FAIL_GENERIC];
    }
    [self finish:e];
}

@end
