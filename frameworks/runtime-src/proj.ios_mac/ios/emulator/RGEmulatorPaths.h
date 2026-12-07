/**
 * RGEmulatorPaths — thư mục của frontend giả lập iOS. Bố cục y Android (getFilesDir()):
 *
 *   Library/Application Support/emulator/
 *     roms/<systemId>/      ROM đã tải (RomStore.downloadDirFor) — loại khỏi iCloud backup
 *     states/<systemId>/    .state / .srm / dấu SaveCrashGuard (SaveStateStore.directoryFor)
 *     system/               BIOS core đi tìm (LibretroGameActivity.systemDirectory)
 *
 * Application Support chứ không phải Caches: iOS được phép xoá Caches bất cứ lúc nào
 * khi máy đầy — cùng lý do Android để ROM ở filesDir chứ không cacheDir.
 *
 * Nhánh ios-p3. CHƯA build (máy Windows). Biên dịch với -fobjc-arc.
 */
#import <Foundation/Foundation.h>

@interface RGEmulatorPaths : NSObject

+ (NSString *)rootDir;
+ (NSString *)romsRoot;
/** Tạo nếu chưa có. */
+ (NSString *)romDirForSystem:(NSString *)systemId;
+ (NSString *)saveDirForSystem:(NSString *)systemId;
+ (NSString *)systemDir;

/** Đường dẫn file nhị phân core trong gói app: Frameworks/<core>.framework/<core>.
 *  nil nếu hệ máy lạ hoặc core không được nhúng vào app (Embed & Sign). */
+ (NSString *)coreBinaryForSystem:(NSString *)systemId;

@end
