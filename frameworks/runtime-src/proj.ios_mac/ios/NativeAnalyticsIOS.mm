/**
 * NativeAnalyticsIOS — xem NativeAnalyticsIOS.h. Nhánh ios, P2 08/12/2026. CHƯA build.
 */

#if !__has_feature(objc_arc)
#error "NativeAnalyticsIOS.mm can ARC: Compile Sources > NativeAnalyticsIOS.mm > Compiler Flags = -fobjc-arc"
#endif

#import "NativeAnalyticsIOS.h"

static NSString* const kApi = @"analytics_native.api_key";
static NSString* const kHost = @"analytics_native.host";
static NSString* const kDid = @"analytics_native.distinct_id";
static NSString* const kBase = @"analytics_native.base_props";
static const NSUInteger kMaxPending = 30;          // MAX_PENDING
static const NSTimeInterval kTimeoutS = 10.0;      // CONNECT/READ_TIMEOUT_MS

/** Một hàng đợi nối tiếp: giữ đúng thứ tự thời gian, không bắn song song (như Java). */
static dispatch_queue_t rgQueue()
{
    static dispatch_queue_t q;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ q = dispatch_queue_create("rg.native_analytics", DISPATCH_QUEUE_SERIAL); });
    return q;
}

static NSMutableArray<NSMutableDictionary*>* rgPending()
{
    static NSMutableArray* a;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ a = [NSMutableArray array]; });
    return a;
}

static NSString* rgIsoNow()
{
    NSDateFormatter* f = [NSDateFormatter new];
    f.locale = [NSLocale localeWithLocaleIdentifier:@"en_US_POSIX"];
    f.timeZone = [NSTimeZone timeZoneWithAbbreviation:@"UTC"];
    f.dateFormat = @"yyyy-MM-dd'T'HH:mm:ss'Z'";
    return [f stringFromDate:[NSDate date]];
}

/** Gửi một sự kiện, hỏng thì bỏ (Java cũng không thử lại). Chạy trên rgQueue. */
static void rgSend(NSMutableDictionary* ev)
{
    @try {
        NSUserDefaults* d = [NSUserDefaults standardUserDefaults];
        NSString* key = [d stringForKey:kApi] ?: @"";
        NSString* host = [d stringForKey:kHost] ?: @"";
        if (key.length == 0 || host.length == 0) return;
        while ([host hasSuffix:@"/"]) host = [host substringToIndex:host.length - 1];

        // Thuộc tính nền chỉ điền chỗ trống; distinct_id luôn ghi đè (mergeBaseProps).
        NSMutableDictionary* props = [ev[@"properties"] mutableCopy] ?: [NSMutableDictionary dictionary];
        NSString* baseJson = [d stringForKey:kBase] ?: @"{}";
        id base = [NSJSONSerialization JSONObjectWithData:[baseJson dataUsingEncoding:NSUTF8StringEncoding]
                                                  options:0 error:nil];
        if ([base isKindOfClass:[NSDictionary class]]) {
            for (NSString* k in (NSDictionary*)base) if (!props[k]) props[k] = base[k];
        }
        props[@"distinct_id"] = [d stringForKey:kDid] ?: @"";
        ev[@"properties"] = props;

        NSDictionary* body = @{ @"api_key": key, @"batch": @[ ev ] };
        NSData* data = [NSJSONSerialization dataWithJSONObject:body options:0 error:nil];
        if (!data) return;

        NSURL* url = [NSURL URLWithString:[host stringByAppendingString:@"/batch/"]];
        if (!url) return;
        NSMutableURLRequest* req = [NSMutableURLRequest requestWithURL:url
                                                           cachePolicy:NSURLRequestReloadIgnoringLocalCacheData
                                                       timeoutInterval:kTimeoutS];
        req.HTTPMethod = @"POST";
        [req setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
        req.HTTPBody = data;

        // Chờ xong mới gửi cái kế (giữ thứ tự); trần 2x timeout để hàng đợi không kẹt.
        dispatch_semaphore_t sem = dispatch_semaphore_create(0);
        [[[NSURLSession sharedSession] dataTaskWithRequest:req
                                         completionHandler:^(NSData* d2, NSURLResponse* resp, NSError* err) {
            NSInteger code = [resp isKindOfClass:[NSHTTPURLResponse class]] ? ((NSHTTPURLResponse*)resp).statusCode : 0;
            if (err || code < 200 || code > 207)
                NSLog(@"NativeAnalyticsIOS: send loi HTTP %ld %@", (long)code, err.localizedDescription ?: @"");
            dispatch_semaphore_signal(sem);
        }] resume];
        dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(2 * kTimeoutS * NSEC_PER_SEC)));
    } @catch (NSException* e) {
        NSLog(@"NativeAnalyticsIOS: send: %@", e);
    }
}

@implementation NativeAnalyticsIOS

+ (void)configure:(NSString *)apiKey host:(NSString *)host
       distinctId:(NSString *)distinctId baseProps:(NSString *)basePropsJson
{
    NSUserDefaults* d = [NSUserDefaults standardUserDefaults];
    [d setObject:(apiKey ?: @"") forKey:kApi];
    [d setObject:(host ?: @"") forKey:kHost];
    [d setObject:(distinctId ?: @"") forKey:kDid];
    [d setObject:(basePropsJson.length ? basePropsJson : @"{}") forKey:kBase];

    // flushPending: gửi hàng chờ ngay khi có khoá.
    dispatch_async(rgQueue(), ^{
        NSArray* batch = [rgPending() copy];
        [rgPending() removeAllObjects];
        for (NSMutableDictionary* ev in batch) rgSend(ev);
    });
}

+ (void)logEvent:(NSString *)event item:(NSString *)item
{
    [self logEvent:event params:(item ? @{ @"item": item } : nil)];
}

+ (void)logEvent:(NSString *)event params:(NSDictionary *)params
{
    @try {
        if (event.length == 0) return;
        NSMutableDictionary* props = params ? [params mutableCopy] : [NSMutableDictionary dictionary];
        props[@"source"] = @"native";
        NSMutableDictionary* ev = [@{ @"event": event, @"properties": props,
                                      @"timestamp": rgIsoNow() } mutableCopy];
        dispatch_async(rgQueue(), ^{
            NSString* key = [[NSUserDefaults standardUserDefaults] stringForKey:kApi] ?: @"";
            if (key.length == 0) {
                NSMutableArray* p = rgPending();
                [p addObject:ev];
                while (p.count > kMaxPending) [p removeObjectAtIndex:0];
                return;
            }
            rgSend(ev);
        });
    } @catch (NSException* e) {
        NSLog(@"NativeAnalyticsIOS: logEvent: %@", e);
    }
}

@end
