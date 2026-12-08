/**
 * RGEmulatorBridge — cửa duy nhất giữa NativeUtilsIOS (cầu JS) và frontend giả lập iOS.
 * Vai của AppActivity.openGame / openLibretroGame / backToGameMenu + các hàm tĩnh
 * NativeUtils.isRomReady / cancelRomDownload / isSystemAvailable bên Android.
 *
 * Mọi hàm gọi trên luồng chính (= luồng cocos trên iOS), trừ evalJS gọi được từ mọi luồng.
 * Nhánh ios-p3. CHƯA build. Là ObjC++ (.mm) vì gọi cocos2d-x. -fobjc-arc.
 */
#import <Foundation/Foundation.h>

/** Bắn mỗi lần JS mở một game máy giả lập (userInfo: system, rom) — cho P2 (thông báo
 *  giữ chân) ghi "game gần nhất", như RetentionScheduler.recordGamePlayed bên Android. */
FOUNDATION_EXPORT NSString *const RGEmulatorGameRequestedNotification;

@interface RGEmulatorBridge : NSObject

/** ROM chưa có -> xếp hàng tải (JS nhận onRomDownload*), trả YES.
 *  ROM có rồi -> mở màn chơi (hoãn sang vòng chạy kế), trả YES.
 *  NO = hệ máy không có core trong app / đầu vào hỏng -> JS tự quay về menu. */
+ (BOOL)openGame:(NSString *)systemId romName:(NSString *)romName;
/** Thư viện iOS (08/12): mở ROM theo đường dẫn tuyệt đối (Documents/ROMs/<hệ>/<tệp>). saveName = khoá save
 *  (states/<hệ>/<saveName>.*). Không tải, không đụng kho roms/ của portal. NO = hệ không có core / tệp không có /
 *  màn chơi trước chưa đóng. Đóng màn chơi -> NativeUtils.backToGameMenu() như portal. */
+ (BOOL)openGameAtPath:(NSString *)romPath system:(NSString *)systemId saveName:(NSString *)saveName;
+ (BOOL)isSystemAvailable:(NSString *)systemId;
+ (BOOL)isRomReady:(NSString *)systemId romName:(NSString *)romName;
+ (BOOL)cancelRomDownload:(NSString *)systemId romName:(NSString *)romName;
/** RemoteConfig.romBaseUrl (JS đẩy xuống lúc init + khi config mới về). */
+ (void)setRomBaseUrl:(NSString *)url;

/** Chạy đoạn JS trên luồng cocos ở khung kế (= runOnGLThread + evalString bên Java). */
+ (void)evalJS:(NSString *)js;

/** Màn chơi gọi: dừng / chạy lại cocos (như AppActivity bị che rồi resume bên Android). */
+ (void)suspendCocos;
+ (void)resuspendCocosIfNeeded;   // app về foreground khi màn chơi còn đang mở
/** Màn chơi đã đóng: chạy lại cocos + NativeUtils.backToGameMenu() (cờ returningFromGame). */
+ (void)emulatorDidClose;

@end
