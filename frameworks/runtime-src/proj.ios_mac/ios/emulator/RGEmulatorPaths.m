/** RGEmulatorPaths — xem .h. */
#if !__has_feature(objc_arc)
#error "RGEmulatorPaths.m phai bien dich voi -fobjc-arc (Build Phases > Compile Sources > Compiler Flags)"
#endif

#import "RGEmulatorPaths.h"

#include "core/rg_systems.h"

static NSString *rgEnsureDir(NSString *path, BOOL excludeFromBackup)
{
    NSFileManager *fm = [NSFileManager defaultManager];
    BOOL isDir = NO;
    if (![fm fileExistsAtPath:path isDirectory:&isDir] || !isDir) {
        NSError *err = nil;
        if (![fm createDirectoryAtPath:path withIntermediateDirectories:YES attributes:nil error:&err])
            NSLog(@"RGEmulatorPaths: khong tao duoc %@: %@", path, err);
    }
    if (excludeFromBackup) {
        // ROM tải lại được từ CDN: không đẩy vài trăm MB lên iCloud của người dùng.
        NSURL *url = [NSURL fileURLWithPath:path isDirectory:YES];
        [url setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nil];
    }
    return path;
}

@implementation RGEmulatorPaths

+ (NSString *)rootDir
{
    NSArray *dirs = NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES);
    NSString *base = dirs.count ? dirs[0] : NSTemporaryDirectory();
    return rgEnsureDir([base stringByAppendingPathComponent:@"emulator"], NO);
}

+ (NSString *)romsRoot
{
    return rgEnsureDir([[self rootDir] stringByAppendingPathComponent:@"roms"], YES);
}

+ (NSString *)romDirForSystem:(NSString *)systemId
{
    return rgEnsureDir([[self romsRoot] stringByAppendingPathComponent:systemId], YES);
}

+ (NSString *)saveDirForSystem:(NSString *)systemId
{
    NSString *states = rgEnsureDir([[self rootDir] stringByAppendingPathComponent:@"states"], NO);
    return rgEnsureDir([states stringByAppendingPathComponent:systemId], NO);
}

+ (NSString *)systemDir
{
    return rgEnsureDir([[self rootDir] stringByAppendingPathComponent:@"system"], NO);
}

+ (NSString *)coreBinaryForSystem:(NSString *)systemId
{
    const RgSystem *s = rg_system_find(systemId.UTF8String);
    if (!s) return nil;
    NSString *core = [NSString stringWithUTF8String:s->core];
    NSString *fw = [[[NSBundle mainBundle] privateFrameworksPath]
                    stringByAppendingPathComponent:[core stringByAppendingString:@".framework"]];
    NSString *bin = [fw stringByAppendingPathComponent:core];
    NSDictionary *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:bin error:nil];
    // Như CoreRegistry.isSystemAvailable: có file VÀ khác rỗng.
    return (attrs && [attrs fileSize] > 0) ? bin : nil;
}

@end
