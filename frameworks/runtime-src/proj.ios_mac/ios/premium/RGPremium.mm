// RGPremium — xem RGPremium.h. ObjC++ (gọi rgIosEvalJs của NativeUtilsIOS.mm). Biên dịch -fobjc-arc.
#if !__has_feature(objc_arc)
#error "RGPremium.mm can -fobjc-arc"
#endif

#import "RGPremium.h"
#import "RGSwift.h"   // header Swift sinh tự động (SWIFT_OBJC_INTERFACE_HEADER_NAME, setup_xcodeproj.rb)

#include <string>

NSString *const RGPremiumChangedNotification = @"RGPremiumChanged";

// NativeUtilsIOS.mm
extern void rgIosEvalJs(const std::string &js);
extern bool rgIosIsJsBootDone();

/** Đẩy một sự kiện JSON về JS (khung hình kế, luồng cocos). JS chưa boot xong thì bỏ: lúc boot JS tự hỏi. */
static void rgPremiumToJs(NSString *event, NSString *json)
{
    if (!rgIosIsJsBootDone()) return;
    // JSON hợp lệ cũng là biểu thức JS, trừ U+2028/U+2029 (kết thúc dòng trong chuỗi JS cũ).
    NSString *body = [[json stringByReplacingOccurrencesOfString:@" " withString:@"\u2028"]
        stringByReplacingOccurrencesOfString:@" " withString:@"\u2029"];
    NSString *js = [NSString stringWithFormat:
        @"if (typeof IOSPremium !== 'undefined' && IOSPremium._onNative) IOSPremium._onNative('%@', %@);",
        event, body.length ? body : @"{}"];
    rgIosEvalJs(std::string(js.UTF8String));
}

@implementation RGPremium

+ (void)start
{
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        [[NSNotificationCenter defaultCenter] addObserverForName:RGPremiumChangedNotification object:nil
                                                           queue:[NSOperationQueue mainQueue]
                                                      usingBlock:^(NSNotification *n) {
            rgPremiumToJs(@"state", [RGPremiumStore stateJSON]);
        }];
        [RGPremiumStore start];
    });
}

+ (BOOL)isSupported { return [RGPremiumStore isSupported]; }
+ (BOOL)isPremium { return [RGPremiumStore isPremium]; }
+ (BOOL)isTestEnvironment { return [RGPremiumStore isTestEnvironment]; }
+ (void)setDebugAllowed:(BOOL)on { [RGPremiumStore setDebugAllowed:on]; }
+ (void)setDebugFree:(BOOL)on { [RGPremiumStore setDebugFree:on]; }
+ (NSString *)stateJSON { return [RGPremiumStore stateJSON]; }
+ (void)setProductPrefix:(NSString *)prefix { [RGPremiumStore setProductPrefix:prefix]; }
+ (NSString *)productIdForPlan:(NSString *)plan { return [RGPremiumStore productIdForPlan:plan ?: @""]; }
+ (void)refresh:(NSString *)reason { [RGPremiumStore refresh:reason ?: @""]; }

+ (void)loadProducts:(void (^)(NSString *))done
{
    [RGPremiumStore loadProducts:^(NSString *json) {
        if (done) done(json);
        rgPremiumToJs(@"products", json);
    }];
}

+ (void)purchase:(NSString *)plan completion:(void (^)(NSString *))done
{
    [RGPremiumStore purchase:plan ?: @"" completion:^(NSString *json) {
        if (done) done(json);
        rgPremiumToJs(@"purchase", json);
    }];
}

+ (void)restore:(void (^)(NSString *))done
{
    [RGPremiumStore restore:^(NSString *json) {
        if (done) done(json);
        rgPremiumToJs(@"restore", json);
    }];
}

+ (void)openManageSubscriptions:(void (^)(NSString *))done
{
    [RGPremiumStore openManageSubscriptions:^(NSString *json) {
        if (done) done(json);
        rgPremiumToJs(@"manage", json);
    }];
}

static NSString *const kIntCountKey = @"rg.premium.interstitialsSinceInvite";

+ (void)noteInterstitialShown
{
    NSUserDefaults *ud = [NSUserDefaults standardUserDefaults];
    NSInteger n = [ud integerForKey:kIntCountKey] + 1;
    [ud setInteger:n forKey:kIntCountKey];
    NSLog(@"RGPremium: interstitial da chieu, %ld lan tu lan moi truoc", (long)n);
}

+ (int)interstitialCount { return (int)[[NSUserDefaults standardUserDefaults] integerForKey:kIntCountKey]; }
+ (void)resetInterstitialCount { [[NSUserDefaults standardUserDefaults] setInteger:0 forKey:kIntCountKey]; }

+ (void)debugForgetLocalState { [RGPremiumStore debugForgetLocalState]; }

@end
