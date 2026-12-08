/**
 * RGLibrary — Thư viện game iOS ("Retro Library", 08/12/2026): ROM người dùng tự nhập, chơi bằng 5 core libretro
 * (9 hệ). Hợp đồng API chung với JS UI: scratch-mh/ios-import-ui/contract_lib.txt (tóm tắt ở docs/ios/MAC.md mục
 * "Thư viện iOS — native"). Cầu JS: NativeUtilsIOS lib* chuyển tiếp sang đây.
 *
 *   Documents/ROMs/<hệ>/<tệp>                      ROM (hiện trong app Tệp: UIFileSharingEnabled)
 *   Library/Application Support/rglibrary/library.json   chỉ mục + metadata (tên hiện, yêu thích, lần chơi, SHA-1...)
 *   Library/Application Support/rglibrary/covers/<sha1>.png   bìa riêng
 *   Library/Application Support/emulator/states/<hệ>/<tên tệp không đuôi>.{state,srm,thumb.png}   save (như portal)
 *
 * Mọi nguồn nhập (Tệp, Open In / AirDrop, clipboard, Wi-Fi, tệp kéo thẳng vào app Tệp) đi qua MỘT hàm chung
 * (importItems:source:), chạy trên hàng đợi nền nối tiếp; kết quả bắn về JS bằng sự kiện "import".
 * Sự kiện về JS: IOSLibrary._onNative(event, data) — chỉ khi JS đã boot; trước đó giữ lại, xả khi boot xong.
 *
 * Hàm public gọi trên luồng chính. Biên dịch -fobjc-arc (ObjC++).
 */
#import <UIKit/UIKit.h>

@interface RGLibrary : NSObject

+ (instancetype)shared;

// ── Cầu JS (đúng hợp đồng) ──
- (NSString *)gamesJSON;
- (BOOL)play:(NSString *)gameId;
- (void)setFavorite:(NSString *)gameId on:(BOOL)on;
- (void)rename:(NSString *)gameId name:(NSString *)name;
- (BOOL)deleteGame:(NSString *)gameId;
- (void)pickCover:(NSString *)gameId;
- (void)resetCover:(NSString *)gameId;
- (NSString *)saveSlotsJSON:(NSString *)gameId;
- (BOOL)playSlot:(NSString *)gameId slot:(int)slot;
- (void)importFromFiles;
- (void)importFromClipboard;
- (void)wifiStart;
- (void)wifiStop;
- (NSString *)wifiStateJSON;
- (NSString *)freeGamesJSON;
- (BOOL)playFree:(NSString *)freeId;

// ── Native ──
/** AppController application:openURL:options: (Open In / AirDrop / "Mở bằng"). YES = đã nhận. */
- (BOOL)handleOpenURL:(NSURL *)url options:(NSDictionary *)options;
/** NativeUtilsIOS.onBootComplete: xả sự kiện giữ lại lúc JS chưa boot. */
- (void)onJsBoot;

/**
 * Hàm nhập chung. items: mảng @{ @"path": đường dẫn tệp, @"name": tên gốc (tuỳ chọn, mặc định lastPathComponent),
 * @"owned": @YES nếu được xoá/chuyển tệp nguồn (tệp tạm của app) }. source: files | wifi | openin | clipboard.
 * done (luồng chính, có thể nil): {"source","added":[gameId],"duplicates":n,"failed":[{"file","reason"}]}.
 * Luôn bắn sự kiện "import" (+ "changed" nếu có game mới).
 */
- (void)importItems:(NSArray<NSDictionary *> *)items source:(NSString *)source
               done:(void (^)(NSDictionary *result))done;

@end

#ifdef __cplusplus
#include <string>
/** Thư mục ghi của cocos trên iOS (= FileUtils::getWritablePath): Library/Application Support/cocos/ thay cho
 *  Documents/ (Documents hiện trong app Tệp từ khi bật UIFileSharingEnabled). Lần đầu chuyển dữ liệu cũ từ
 *  Documents sang. RgFileUtils::install gọi (nhánh iOS). */
std::string rgIosCocosWritablePath();
#endif
