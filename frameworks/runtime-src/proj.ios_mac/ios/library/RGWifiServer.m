/** RGWifiServer — xem .h. */
#if !__has_feature(objc_arc)
#error "RGWifiServer.m phai bien dich voi -fobjc-arc"
#endif

#import "RGWifiServer.h"

#import <Network/Network.h>
#import <UIKit/UIKit.h>

#include <arpa/inet.h>
#include <errno.h>
#include <ifaddrs.h>
#include <net/if.h>
#include <stdio.h>
#include <string.h>

static const uint64_t kMaxBody = 2ULL * 1024 * 1024 * 1024;   // 2 GB / yêu cầu
static const uint64_t kDiskMargin = 64ULL * 1024 * 1024;     // chừa lại khi kiểm chỗ trống
static const NSUInteger kMaxHead = 64 * 1024;
static const int kPortFirst = 8080, kPortLast = 8090;

static NSString *rgPage(void);   // trang upload, cuối file

@class RGWifiConn;

@interface RGWifiServer ()
@property (nonatomic, readonly) dispatch_queue_t queue;
- (void)connClosed:(RGWifiConn *)c;
- (void)noteReceived:(NSArray<NSString *> *)names;
@end

// ═════════════════════════════════════════════════════════════════════════════
// Một kết nối = một yêu cầu HTTP (luồng: hàng đợi rg.wifi của máy chủ)
// ═════════════════════════════════════════════════════════════════════════════

typedef NS_ENUM(int, RGMpState) { RGMpPre, RGMpAfterBoundary, RGMpHeaders, RGMpData, RGMpEnd };

@interface RGWifiConn : NSObject
- (instancetype)initWithConnection:(nw_connection_t)c server:(RGWifiServer *)s;
- (void)start;
- (void)cancel;
@end

static NSString *rgSanitizeName(NSString *n)
{
    n = [n stringByReplacingOccurrencesOfString:@"\\" withString:@"/"];
    n = n.lastPathComponent ?: @"";
    NSMutableString *m = [NSMutableString string];
    [n enumerateSubstringsInRange:NSMakeRange(0, n.length) options:NSStringEnumerationByComposedCharacterSequences
                       usingBlock:^(NSString *ch, NSRange r, NSRange er, BOOL *stop) {
        unichar c0 = [ch characterAtIndex:0];
        if (c0 < 32 || c0 == 127 || [ch isEqualToString:@":"] || [ch isEqualToString:@"/"]) [m appendString:@"_"];
        else [m appendString:ch];
    }];
    NSString *s = [m stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
    while ([s hasPrefix:@"."]) s = [s substringFromIndex:1];
    if (s.length > 200) s = [s substringFromIndex:s.length - 200];
    return s;
}

@implementation RGWifiConn {
    nw_connection_t _c;
    __weak RGWifiServer *_s;
    dispatch_queue_t _q;
    NSMutableData *_head;
    BOOL _headDone, _uploading, _finished, _closed;
    uint64_t _contentLength, _got;
    NSString *_tmpDir;
    int _fileIdx;
    // tệp đang ghi
    FILE *_out;
    NSString *_outPath, *_outName;
    NSMutableArray<NSDictionary *> *_files;
    // multipart
    BOOL _multipart;
    NSData *_firstDelim, *_delim;
    RGMpState _mp;
    NSMutableData *_pend;
}

- (instancetype)initWithConnection:(nw_connection_t)c server:(RGWifiServer *)s
{
    if ((self = [super init])) {
        _c = c;
        _s = s;
        _q = s.queue;
        _head = [NSMutableData data];
        _files = [NSMutableArray array];
        _pend = [NSMutableData data];
    }
    return self;
}

- (void)start
{
    __weak RGWifiConn *ws = self;
    nw_connection_set_queue(_c, _q);
    nw_connection_set_state_changed_handler(_c, ^(nw_connection_state_t st, nw_error_t err) {
        if (st == nw_connection_state_failed || st == nw_connection_state_cancelled) [ws closed];
    });
    nw_connection_start(_c);
    [self readMore];
}

- (void)cancel
{
    dispatch_async(_q, ^{ nw_connection_cancel(self->_c); });
}

- (void)closed
{
    if (_closed) return;
    _closed = YES;
    if (_out) { fclose(_out); _out = NULL; }
    // Kết nối đứt giữa chừng (chưa giao cho thư viện): dọn tệp tạm. Đã giao thì bên nhập đã chuyển tệp đi,
    // thư mục tạm dọn ở -sendResult.
    if (!_finished && _tmpDir) [[NSFileManager defaultManager] removeItemAtPath:_tmpDir error:nil];
    nw_connection_set_state_changed_handler(_c, nil);
    [_s connClosed:self];
}

- (void)readMore
{
    __weak RGWifiConn *ws = self;
    nw_connection_receive(_c, 1, 1 << 20, ^(dispatch_data_t content, nw_content_context_t ctx, bool complete,
                                            nw_error_t error) {
        RGWifiConn *s = ws;
        if (!s || s->_closed) return;
        if (content) [s consume:(NSData *)content];
        if (s->_finished || s->_closed) return;
        if (error || complete) {
            if (s->_uploading) NSLog(@"RGLib: wifi ket noi dut giua chung (%llu/%llu byte)", s->_got, s->_contentLength);
            nw_connection_cancel(s->_c);
            return;
        }
        [s readMore];
    });
}

// ── trả lời ───────────────────────────────────────────────────────────────────

- (void)respond:(int)code type:(NSString *)type body:(NSData *)body
{
    _finished = YES;
    if (_out) { fclose(_out); _out = NULL; }
    NSString *reason = @{ @200: @"OK", @204: @"No Content", @400: @"Bad Request", @404: @"Not Found",
                          @411: @"Length Required", @413: @"Payload Too Large", @431: @"Request Header Fields Too Large",
                          @500: @"Internal Server Error", @507: @"Insufficient Storage" }[@(code)] ?: @"Error";
    NSString *h = [NSString stringWithFormat:@"HTTP/1.1 %d %@\r\nContent-Type: %@\r\nContent-Length: %lu\r\n"
                   "Connection: close\r\nCache-Control: no-store\r\nAccess-Control-Allow-Origin: *\r\n"
                   "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: *\r\n\r\n",
                   code, reason, type ?: @"text/plain; charset=utf-8", (unsigned long)body.length];
    NSMutableData *all = [[h dataUsingEncoding:NSUTF8StringEncoding] mutableCopy];
    if (body) [all appendData:body];
    dispatch_data_t d = dispatch_data_create(all.bytes, all.length, _q, DISPATCH_DATA_DESTRUCTOR_DEFAULT);
    nw_connection_t c = _c;
    nw_connection_send(c, d, NW_CONNECTION_DEFAULT_MESSAGE_CONTEXT, true, ^(nw_error_t e) {
        // Để trình duyệt kịp đọc rồi mới đóng hẳn.
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 200 * NSEC_PER_MSEC), dispatch_get_global_queue(0, 0),
                       ^{ nw_connection_cancel(c); });
    });
}

- (void)respondText:(int)code text:(NSString *)t
{
    NSLog(@"RGLib: wifi tra %d: %@", code, t);
    NSDictionary *j = @{ @"ok": @NO, @"error": t ?: @"" };
    [self respond:code type:@"application/json" body:[NSJSONSerialization dataWithJSONObject:j options:0 error:nil]];
}

- (void)respondJSON:(NSDictionary *)j
{
    [self respond:200 type:@"application/json" body:[NSJSONSerialization dataWithJSONObject:j options:0 error:nil]];
}

// ── đọc yêu cầu ──────────────────────────────────────────────────────────────

- (void)consume:(NSData *)d
{
    if (_finished) return;
    if (!_headDone) {
        [_head appendData:d];
        NSRange r = [_head rangeOfData:[NSData dataWithBytes:"\r\n\r\n" length:4] options:0
                                 range:NSMakeRange(0, _head.length)];
        if (r.location == NSNotFound) {
            if (_head.length > kMaxHead) [self respondText:431 text:@"Header too large"];
            return;
        }
        _headDone = YES;
        NSData *rest = [_head subdataWithRange:NSMakeRange(NSMaxRange(r), _head.length - NSMaxRange(r))];
        NSString *hs = [[NSString alloc] initWithData:[_head subdataWithRange:NSMakeRange(0, r.location)]
                                             encoding:NSUTF8StringEncoding]
                    ?: [[NSString alloc] initWithData:[_head subdataWithRange:NSMakeRange(0, r.location)]
                                             encoding:NSISOLatin1StringEncoding];
        _head = nil;
        [self beginRequest:hs];
        if (!_finished && rest.length) [self body:rest];
        return;
    }
    [self body:d];
}

- (void)beginRequest:(NSString *)hs
{
    NSArray<NSString *> *lines = [hs componentsSeparatedByString:@"\r\n"];
    NSArray<NSString *> *rl = [lines.firstObject componentsSeparatedByString:@" "];
    if (rl.count < 2) { [self respondText:400 text:@"Bad request line"]; return; }
    NSString *method = rl[0].uppercaseString, *target = rl[1];
    NSMutableDictionary<NSString *, NSString *> *h = [NSMutableDictionary dictionary];
    for (NSUInteger i = 1; i < lines.count; i++) {
        NSRange c = [lines[i] rangeOfString:@":"];
        if (c.location == NSNotFound) continue;
        NSString *k = [[lines[i] substringToIndex:c.location] lowercaseString];
        NSString *v = [[lines[i] substringFromIndex:c.location + 1]
                       stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceCharacterSet]];
        h[k] = v;
    }
    NSURLComponents *uc = [NSURLComponents componentsWithString:[@"http://x" stringByAppendingString:target]];
    NSString *path = uc.path.length ? uc.path : @"/";
    NSMutableDictionary *q = [NSMutableDictionary dictionary];
    for (NSURLQueryItem *it in uc.queryItems) if (it.value) q[it.name] = it.value;
    NSLog(@"RGLib: wifi %@ %@ (%@ byte)", method, path, h[@"content-length"] ?: @"0");

    if ([method isEqualToString:@"OPTIONS"]) { [self respond:204 type:nil body:nil]; return; }
    if ([method isEqualToString:@"GET"] && ([path isEqualToString:@"/"] || [path isEqualToString:@"/index.html"])) {
        [self respond:200 type:@"text/html; charset=utf-8" body:[rgPage() dataUsingEncoding:NSUTF8StringEncoding]];
        return;
    }
    if ([method isEqualToString:@"GET"] && [path isEqualToString:@"/api/state"]) {
        RGWifiServer *s = _s;
        dispatch_async(dispatch_get_main_queue(), ^{
            NSDictionary *j = @{ @"received": s.received ?: @[], @"games": @(s.gameCount ? s.gameCount() : 0) };
            dispatch_async(self->_q, ^{ [self respondJSON:j]; });
        });
        return;
    }
    if (![method isEqualToString:@"POST"] || ![path isEqualToString:@"/upload"]) {
        [self respondText:404 text:@"Not found"];
        return;
    }

    NSString *cl = h[@"content-length"];
    if (!cl) { [self respondText:411 text:@"Content-Length required (chunked upload not supported)"]; return; }
    _contentLength = strtoull(cl.UTF8String, NULL, 10);
    if (_contentLength > kMaxBody) { [self respondText:413 text:@"File too large (limit 2 GB per upload)"]; return; }
    NSDictionary *fsa = [[NSFileManager defaultManager] attributesOfFileSystemForPath:NSTemporaryDirectory() error:nil];
    uint64_t freeB = [fsa[NSFileSystemFreeSize] unsignedLongLongValue];
    if (fsa && _contentLength + kDiskMargin > freeB) {
        [self respondText:507 text:@"Not enough free space on this device"];
        return;
    }
    _tmpDir = [NSTemporaryDirectory() stringByAppendingPathComponent:
               [@"rgwifi-" stringByAppendingString:[NSUUID UUID].UUIDString]];
    [[NSFileManager defaultManager] createDirectoryAtPath:_tmpDir withIntermediateDirectories:YES attributes:nil error:nil];

    NSString *ct = h[@"content-type"] ?: @"";
    if ([ct.lowercaseString hasPrefix:@"multipart/form-data"]) {
        NSString *b = nil;
        for (NSString *part in [ct componentsSeparatedByString:@";"]) {
            NSString *t = [part stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceCharacterSet]];
            if ([t.lowercaseString hasPrefix:@"boundary="]) {
                b = [t substringFromIndex:9];
                if (b.length >= 2 && [b hasPrefix:@"\""] && [b hasSuffix:@"\""]) b = [b substringWithRange:NSMakeRange(1, b.length - 2)];
            }
        }
        if (!b.length) { [self respondText:400 text:@"multipart boundary missing"]; return; }
        _multipart = YES;
        _firstDelim = [[@"--" stringByAppendingString:b] dataUsingEncoding:NSUTF8StringEncoding];
        _delim = [[@"\r\n--" stringByAppendingString:b] dataUsingEncoding:NSUTF8StringEncoding];
        _mp = RGMpPre;
    } else {
        NSString *name = q[@"name"] ?: h[@"x-file-name"].stringByRemovingPercentEncoding ?: h[@"x-file-name"];
        name = rgSanitizeName(name ?: @"");
        if (!name.length) { [self respondText:400 text:@"Missing file name: use /upload?name=<file name>"]; return; }
        if (![self openOut:name]) { [self respondText:500 text:@"Cannot create temp file"]; return; }
    }
    _uploading = YES;
    if ([[h[@"expect"] lowercaseString] isEqualToString:@"100-continue"]) {
        const char *cont = "HTTP/1.1 100 Continue\r\n\r\n";
        nw_connection_send(_c, dispatch_data_create(cont, strlen(cont), _q, DISPATCH_DATA_DESTRUCTOR_DEFAULT),
                           NW_CONNECTION_DEFAULT_MESSAGE_CONTEXT, false, ^(nw_error_t e) {});
    }
    if (_contentLength == 0) [self finishBody];
}

- (BOOL)openOut:(NSString *)name
{
    NSString *dir = [_tmpDir stringByAppendingPathComponent:[NSString stringWithFormat:@"%d", _fileIdx++]];
    [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
    _outPath = [dir stringByAppendingPathComponent:name];
    _outName = name;
    _out = fopen(_outPath.fileSystemRepresentation, "wb");
    return _out != NULL;
}

- (BOOL)closeOut
{
    if (!_out) return YES;
    BOOL ok = fflush(_out) == 0;
    ok = (fclose(_out) == 0) && ok;
    _out = NULL;
    if (ok) [_files addObject:@{ @"path": _outPath, @"name": _outName, @"owned": @YES }];
    return ok;
}

- (BOOL)write:(const void *)p len:(size_t)n
{
    if (!n || !_out) return YES;
    return fwrite(p, 1, n, _out) == n;
}

- (void)body:(NSData *)d
{
    if (!_uploading || _finished) return;
    uint64_t left = _contentLength - _got;
    NSUInteger n = (NSUInteger)MIN((uint64_t)d.length, left);
    if (n < d.length) d = [d subdataWithRange:NSMakeRange(0, n)];
    _got += n;
    BOOL ok = _multipart ? [self feedMultipart:d] : [self write:d.bytes len:d.length];
    if (!ok) { [self respondText:500 text:@"Write failed (device storage full?)"]; return; }
    if (_got >= _contentLength) [self finishBody];
}

static NSUInteger rgFind(NSData *hay, NSData *needle)
{
    if (hay.length < needle.length) return NSNotFound;
    const void *p = memmem(hay.bytes, hay.length, needle.bytes, needle.length);
    return p ? (NSUInteger)((const char *)p - (const char *)hay.bytes) : NSNotFound;
}

- (void)dropFront:(NSUInteger)n { [_pend replaceBytesInRange:NSMakeRange(0, MIN(n, _pend.length)) withBytes:NULL length:0]; }

- (NSString *)partFileName:(NSString *)headers
{
    for (NSString *line in [headers componentsSeparatedByString:@"\r\n"]) {
        if (![line.lowercaseString hasPrefix:@"content-disposition:"]) continue;
        NSRange r = [line rangeOfString:@"filename*=" options:NSCaseInsensitiveSearch];
        if (r.location != NSNotFound) {   // RFC 5987: filename*=UTF-8''t%C3%AAn.nes
            NSString *v = [line substringFromIndex:NSMaxRange(r)];
            NSRange sc = [v rangeOfString:@";"];
            if (sc.location != NSNotFound) v = [v substringToIndex:sc.location];
            NSRange q2 = [v rangeOfString:@"''"];
            if (q2.location != NSNotFound) v = [v substringFromIndex:NSMaxRange(q2)];
            NSString *dec = v.stringByRemovingPercentEncoding;
            if (dec.length) return dec;
        }
        r = [line rangeOfString:@"filename=\"" options:NSCaseInsensitiveSearch];
        if (r.location != NSNotFound) {
            NSString *v = [line substringFromIndex:NSMaxRange(r)];
            NSRange e = [v rangeOfString:@"\"" options:NSBackwardsSearch];
            return e.location != NSNotFound ? [v substringToIndex:e.location] : v;
        }
        r = [line rangeOfString:@"filename=" options:NSCaseInsensitiveSearch];
        if (r.location != NSNotFound) {
            NSString *v = [line substringFromIndex:NSMaxRange(r)];
            NSRange sc = [v rangeOfString:@";"];
            return sc.location != NSNotFound ? [v substringToIndex:sc.location] : v;
        }
    }
    return nil;   // trường thường, không phải tệp
}

/** Bộ tách multipart chạy theo dòng: chỉ giữ lại đuôi ngắn hơn dấu phân cách, phần còn lại ghi thẳng ra tệp. */
- (BOOL)feedMultipart:(NSData *)d
{
    [_pend appendData:d];
    for (;;) {
        switch (_mp) {
            case RGMpPre: {
                NSUInteger r = rgFind(_pend, _firstDelim);
                if (r == NSNotFound) {
                    if (_pend.length > _firstDelim.length) [self dropFront:_pend.length - _firstDelim.length];
                    return YES;
                }
                [self dropFront:r + _firstDelim.length];
                _mp = RGMpAfterBoundary;
                break;
            }
            case RGMpAfterBoundary: {
                if (_pend.length < 2) return YES;
                const char *b = _pend.bytes;
                if (b[0] == '-' && b[1] == '-') { _mp = RGMpEnd; _pend.length = 0; return YES; }
                if (b[0] == '\r' && b[1] == '\n') { [self dropFront:2]; _mp = RGMpHeaders; break; }
                _mp = RGMpEnd;
                return YES;
            }
            case RGMpHeaders: {
                NSUInteger r = rgFind(_pend, [NSData dataWithBytes:"\r\n\r\n" length:4]);
                if (r == NSNotFound) return _pend.length < 16384;
                NSString *hs = [[NSString alloc] initWithData:[_pend subdataWithRange:NSMakeRange(0, r)]
                                                     encoding:NSUTF8StringEncoding] ?: @"";
                [self dropFront:r + 4];
                NSString *fn = [self partFileName:hs];
                if (fn) {
                    NSString *name = rgSanitizeName(fn);
                    if (!name.length) name = [NSString stringWithFormat:@"upload%d", _fileIdx];
                    if (![self openOut:name]) return NO;
                }
                _mp = RGMpData;
                break;
            }
            case RGMpData: {
                NSUInteger r = rgFind(_pend, _delim);
                if (r != NSNotFound) {
                    if (![self write:_pend.bytes len:r]) return NO;
                    if (![self closeOut]) return NO;
                    [self dropFront:r + _delim.length];
                    _mp = RGMpAfterBoundary;
                    break;
                }
                NSUInteger keep = _delim.length - 1;
                if (_pend.length > keep) {
                    NSUInteger n = _pend.length - keep;
                    if (![self write:_pend.bytes len:n]) return NO;
                    [self dropFront:n];
                }
                return YES;
            }
            case RGMpEnd:
                _pend.length = 0;
                return YES;
        }
    }
}

- (void)finishBody
{
    if (_finished) return;
    _uploading = NO;
    if (!_multipart) {
        if (![self closeOut]) { [self respondText:500 text:@"Write failed"]; return; }
    } else if (_out) {
        // Thân hết mà phần cuối chưa thấy dấu phân cách: bỏ phần dở.
        fclose(_out);
        _out = NULL;
        [[NSFileManager defaultManager] removeItemAtPath:_outPath error:nil];
    }
    if (!_files.count) { [self respondText:400 text:@"No file in request"]; return; }
    _finished = YES;   // từ đây tệp thuộc về thư viện
    NSArray *files = [_files copy];
    NSLog(@"RGLib: wifi nhan xong %lu tep (%llu byte)", (unsigned long)files.count, _got);
    RGWifiServer *s = _s;
    NSString *tmp = _tmpDir;
    dispatch_async(dispatch_get_main_queue(), ^{
        NSMutableArray *names = [NSMutableArray array];
        for (NSDictionary *f in files) [names addObject:f[@"name"]];
        if (!s.filesHandler) {
            dispatch_async(self->_q, ^{
                self->_finished = NO;
                [self respondText:500 text:@"Library not ready"];
                [[NSFileManager defaultManager] removeItemAtPath:tmp error:nil];
            });
            return;
        }
        s.filesHandler(files, ^(NSDictionary *result) {
            [s noteReceived:names];
            NSMutableDictionary *j = [result mutableCopy] ?: [NSMutableDictionary dictionary];
            j[@"ok"] = @YES;
            j[@"files"] = names;
            dispatch_async(self->_q, ^{
                [self respondJSON:j];
                [[NSFileManager defaultManager] removeItemAtPath:tmp error:nil];
            });
        });
    });
}

@end

// ═════════════════════════════════════════════════════════════════════════════
// Máy chủ
// ═════════════════════════════════════════════════════════════════════════════

@implementation RGWifiServer {
    nw_listener_t _listener;
    int _port;
    NSMutableSet<RGWifiConn *> *_conns;
    NSMutableArray<NSString *> *_received;
    BOOL _on;
    NSString *_url, *_error;
    dispatch_source_t _addrTimer;   // dò lại địa chỉ 2 s/lần khi đang bật: đổi Wi-Fi / bật hotspot / máy tính vừa bắt vào
}

- (instancetype)init
{
    if ((self = [super init])) {
        _queue = dispatch_queue_create("rg.wifi", DISPATCH_QUEUE_SERIAL);
        _conns = [NSMutableSet set];
        _received = [NSMutableArray array];
        _url = @"";
        _error = @"";
    }
    return self;
}

- (BOOL)on { return _on; }
- (NSString *)url { return _url ?: @""; }
- (NSString *)error { return _error ?: @""; }
- (NSArray<NSString *> *)received { return [_received copy]; }

+ (NSString *)wifiAddress
{
    struct ifaddrs *list = NULL;
    if (getifaddrs(&list) != 0) return nil;
    // en0 = Wi-Fi; bridge* = Điểm truy cập cá nhân (máy chạy 4G/5G phát Wi-Fi, máy tính bắt vào -> 172.20.10.1).
    // Trước chỉ nhận en*: phát hotspot thì báo "Not connected to Wi-Fi" + localhost dù máy chủ vẫn nghe (anh 09/12).
    NSString *en0 = nil, *other = nil, *bridge = nil;
    for (struct ifaddrs *a = list; a; a = a->ifa_next) {
        if (!a->ifa_addr || a->ifa_addr->sa_family != AF_INET) continue;
        if (!(a->ifa_flags & IFF_UP) || (a->ifa_flags & IFF_LOOPBACK)) continue;
        char buf[INET_ADDRSTRLEN];
        if (!inet_ntop(AF_INET, &((struct sockaddr_in *)a->ifa_addr)->sin_addr, buf, sizeof(buf))) continue;
        NSString *ip = @(buf);
        if ([ip hasPrefix:@"169.254."]) continue;
        if (strcmp(a->ifa_name, "en0") == 0) { en0 = ip; break; }
        if (!other && strncmp(a->ifa_name, "en", 2) == 0) other = ip;
        if (!bridge && strncmp(a->ifa_name, "bridge", 6) == 0) bridge = ip;
    }
    freeifaddrs(list);
    return en0 ?: (bridge ?: other);
}

- (void)start
{
    if (_listener) return;
    [_received removeAllObjects];
    _error = @"";
    [self listenOn:kPortFirst];
}

- (void)listenOn:(int)port
{
    _port = port;
    nw_parameters_t p = nw_parameters_create_secure_tcp(NW_PARAMETERS_DISABLE_PROTOCOL,
                                                        NW_PARAMETERS_DEFAULT_CONFIGURATION);
    char ps[8];
    snprintf(ps, sizeof(ps), "%d", port);
    nw_listener_t l = nw_listener_create_with_port(ps, p);
    if (!l) { [self failWith:[NSString stringWithFormat:@"Cannot open port %d", port]]; return; }
    _listener = l;
    __weak RGWifiServer *ws = self;
    nw_listener_set_queue(l, _queue);
    nw_listener_set_state_changed_handler(l, ^(nw_listener_state_t st, nw_error_t err) {
        int code = err ? nw_error_get_error_code(err) : 0;
        dispatch_async(dispatch_get_main_queue(), ^{ [ws listener:l state:st code:code]; });
    });
    nw_listener_set_new_connection_handler(l, ^(nw_connection_t c) {
        RGWifiServer *s = ws;
        if (!s) { nw_connection_cancel(c); return; }
        RGWifiConn *conn = [[RGWifiConn alloc] initWithConnection:c server:s];
        @synchronized (s->_conns) { [s->_conns addObject:conn]; }
        [conn start];
    });
    nw_listener_start(l);
    NSLog(@"RGLib: wifi mo cong %d...", port);
}

- (void)listener:(nw_listener_t)l state:(nw_listener_state_t)st code:(int)code
{
    if (l != _listener) return;   // listener cũ (đã đổi cổng / đã tắt)
    switch (st) {
        case nw_listener_state_ready: {
            _on = YES;
            _url = nil;
            _error = nil;
            [UIApplication sharedApplication].idleTimerDisabled = YES;   // màn khoá giữa lúc chép = mất kết nối
            [self refreshAddress];
            [self startAddrTimer];
            break;
        }
        case nw_listener_state_failed:
            NSLog(@"RGLib: wifi cong %d loi %d", _port, code);
            nw_listener_cancel(l);
            _listener = nil;
            if (code == EADDRINUSE && _port < kPortLast) { [self listenOn:_port + 1]; return; }
            [self failWith:[NSString stringWithFormat:@"Could not start Wi-Fi transfer (error %d)", code]];
            break;
        case nw_listener_state_waiting:
            NSLog(@"RGLib: wifi cho mang (loi %d)", code);
            break;
        default:
            break;
    }
}

/**
 * Địa chỉ hiện cho người dùng, dò lại liên tục (anh 09/12: tắt Wi-Fi, chạy 5G + phát hotspot thì ô báo không có Wi-Fi —
 * địa chỉ chỉ lấy 1 lần lúc mở cổng, khi đó máy tính chưa bắt hotspot nên chưa có bridge100). Không có mạng nội bộ nào:
 * error "nowifi" (JS hiện hướng dẫn), máy chủ vẫn nghe — máy tính bắt vào là địa chỉ tự hiện.
 */
- (void)refreshAddress
{
    if (!_on) return;
    NSString *ip = [RGWifiServer wifiAddress];
    NSString *url = ip ? [NSString stringWithFormat:@"http://%@:%d", ip, _port] : @"";
    NSString *err = ip ? @"" : @"nowifi";
    if (_url && _error && [url isEqualToString:_url] && [err isEqualToString:_error]) return;
    _url = url;
    _error = err;
    NSLog(@"RGLib: wifi BAT %@", ip ? _url : @"(chua co mang noi bo)");
    if (self.onChange) self.onChange();
}

- (void)startAddrTimer
{
    [self stopAddrTimer];
    dispatch_source_t t = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue());
    dispatch_source_set_timer(t, dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), 2 * NSEC_PER_SEC, NSEC_PER_SEC / 4);
    __weak RGWifiServer *ws = self;
    dispatch_source_set_event_handler(t, ^{ [ws refreshAddress]; });
    dispatch_resume(t);
    _addrTimer = t;
}

- (void)stopAddrTimer
{
    if (_addrTimer) dispatch_source_cancel(_addrTimer);
    _addrTimer = nil;
}

- (void)failWith:(NSString *)msg
{
    [self stopAddrTimer];
    _listener = nil;
    _on = NO;
    _url = @"";
    _error = msg ?: @"";
    [UIApplication sharedApplication].idleTimerDisabled = NO;
    NSLog(@"RGLib: wifi TAT (loi): %@", msg);
    if (self.onChange) self.onChange();
}

- (void)stop
{
    if (!_listener && !_on) return;
    [self stopAddrTimer];
    if (_listener) nw_listener_cancel(_listener);
    _listener = nil;
    NSArray *cs;
    @synchronized (_conns) { cs = [_conns allObjects]; }
    for (RGWifiConn *c in cs) [c cancel];
    _on = NO;
    _url = @"";
    [UIApplication sharedApplication].idleTimerDisabled = NO;
    NSLog(@"RGLib: wifi TAT");
    if (self.onChange) self.onChange();
}

- (void)connClosed:(RGWifiConn *)c
{
    @synchronized (_conns) { [_conns removeObject:c]; }
}

- (void)noteReceived:(NSArray<NSString *> *)names
{
    [_received addObjectsFromArray:names];
    if (self.onChange) self.onChange();
}

@end

// ═════════════════════════════════════════════════════════════════════════════
// Trang upload (tiếng Anh, nền tối, kéo-thả nhiều tệp, tiến độ từng tệp)
// ═════════════════════════════════════════════════════════════════════════════

static NSString *rgPage(void)
{
    return @"<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
"<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Retro Console - Wi-Fi Transfer</title>"
"<style>"
":root{--bg:#0d0b1a;--card:#17142b;--line:#2c2750;--txt:#ece9ff;--dim:#9d97c7;--acc:#ff4fa3;--acc2:#38e1ff;--ok:#3ddc84;--bad:#ff6b6b;--dup:#ffc24b}"
"*{box-sizing:border-box}body{margin:0;background:radial-gradient(1200px 600px at 50% -10%,#2a1850 0,var(--bg) 60%);"
"color:var(--txt);font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;min-height:100vh}"
".wrap{max-width:760px;margin:0 auto;padding:32px 16px 48px}"
"h1{margin:0 0 4px;font-size:28px;letter-spacing:.5px}h1 span{background:linear-gradient(90deg,var(--acc),var(--acc2));"
"-webkit-background-clip:text;background-clip:text;color:transparent}.sub{color:var(--dim);margin:0 0 24px}"
"#drop{border:2px dashed var(--line);border-radius:18px;background:var(--card);padding:40px 20px;text-align:center;"
"cursor:pointer;transition:.15s}#drop.over{border-color:var(--acc2);background:#1d1938;transform:scale(1.01)}"
"#drop b{display:block;font-size:19px;margin-bottom:6px}#drop small{color:var(--dim)}"
".btn{display:inline-block;margin-top:16px;padding:10px 22px;border-radius:999px;border:0;font-weight:600;"
"background:linear-gradient(90deg,var(--acc),#b34cff);color:#fff;cursor:pointer;font-size:15px}"
".types{color:var(--dim);font-size:13px;margin-top:14px}h2{font-size:16px;margin:28px 0 10px;color:var(--dim);"
"text-transform:uppercase;letter-spacing:1px}ul{list-style:none;margin:0;padding:0}"
"li{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:8px}"
"li .row{display:flex;justify-content:space-between;gap:12px}li .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
"li .s{flex:none;font-size:13px;color:var(--dim)}li .s.ok{color:var(--ok)}li .s.bad{color:var(--bad)}li .s.dup{color:var(--dup)}"
".bar{height:6px;border-radius:3px;background:#0b0918;margin-top:8px;overflow:hidden}"
".bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--acc2),var(--acc));transition:width .1s}"
".empty{color:var(--dim);font-size:14px}"
"</style></head><body><div class=\"wrap\">"
"<h1><span>Retro Console</span> Wi-Fi Transfer</h1>"
"<p class=\"sub\">Send game files from this computer to your iPhone. Keep the app open while files upload.</p>"
"<div id=\"drop\"><b>Drop game files here</b><small>or</small><br><button class=\"btn\" id=\"pick\">Choose files</button>"
"<input type=\"file\" id=\"f\" multiple hidden>"
"<div class=\"types\">NES, SNES, Game Boy, GBC, GBA, Genesis, Master System, Game Gear, PS1 (.cue + .bin, .chd, .pbp) and .zip</div></div>"
"<h2>Uploads</h2><ul id=\"up\"><li class=\"empty\">Nothing uploaded yet.</li></ul>"
"<h2>Received by the app</h2><ul id=\"rx\"><li class=\"empty\">-</li></ul>"
"</div><script>"
"var q=[],busy=false,up=document.getElementById('up'),rx=document.getElementById('rx'),drop=document.getElementById('drop'),f=document.getElementById('f');"
"function esc(s){return String(s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}"
"function sz(n){return n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB'}"
"function add(files){var e=up.querySelector('.empty');if(e)e.remove();"
"for(var i=0;i<files.length;i++){var li=document.createElement('li');"
"li.innerHTML='<div class=row><span class=n>'+esc(files[i].name)+'</span><span class=s>Waiting - '+sz(files[i].size)+'</span></div><div class=bar><i></i></div>';"
"up.appendChild(li);q.push({file:files[i],li:li})}next()}"
"function next(){if(busy||!q.length)return;busy=true;var it=q.shift(),s=it.li.querySelector('.s'),bar=it.li.querySelector('i');"
"var x=new XMLHttpRequest();x.open('POST','/upload?name='+encodeURIComponent(it.file.name));"
"x.upload.onprogress=function(e){if(e.lengthComputable){var p=Math.round(e.loaded*100/e.total);bar.style.width=p+'%';s.textContent=p+'%'}};"
"x.onload=function(){var r={};try{r=JSON.parse(x.responseText)}catch(e){}bar.style.width='100%';"
"if(x.status!=200){s.className='s bad';s.textContent=r.error||('Error '+x.status)}"
"else if(r.added&&r.added.length){s.className='s ok';s.textContent='Added'+(r.added.length>1?' ('+r.added.length+' games)':'')}"
"else if(r.duplicates){s.className='s dup';s.textContent='Already in library'}"
"else{s.className='s bad';s.textContent=(r.failed&&r.failed[0]&&r.failed[0].reason)||'Not a supported game file'}"
"busy=false;state();next()};"
"x.onerror=function(){s.className='s bad';s.textContent='Connection lost - is the app still open?';busy=false;next()};"
"x.send(it.file)}"
"function state(){var x=new XMLHttpRequest();x.open('GET','/api/state');x.onload=function(){try{var r=JSON.parse(x.responseText);"
"rx.innerHTML=r.received&&r.received.length?r.received.slice().reverse().map(function(n){return '<li><div class=row><span class=n>'+esc(n)+'</span><span class=\"s ok\">Received</span></div></li>'}).join(''):'<li class=empty>No files yet. '+r.games+' games in library.</li>'}catch(e){}};x.send()}"
"document.getElementById('pick').onclick=function(e){e.stopPropagation();f.click()};drop.onclick=function(){f.click()};"
"f.onchange=function(){add(f.files);f.value=''};"
"['dragenter','dragover'].forEach(function(t){drop.addEventListener(t,function(e){e.preventDefault();drop.classList.add('over')})});"
"['dragleave','drop'].forEach(function(t){drop.addEventListener(t,function(e){e.preventDefault();drop.classList.remove('over')})});"
"drop.addEventListener('drop',function(e){add(e.dataTransfer.files)});"
"document.addEventListener('dragover',function(e){e.preventDefault()});document.addEventListener('drop',function(e){e.preventDefault()});"
"state();"
"</script></body></html>";
}
