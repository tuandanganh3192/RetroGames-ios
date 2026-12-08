/**
 * NativeUtilsIOS — bản iOS của org/cocos2dx/javascript/NativeUtils.java.
 *
 * JS gọi qua cầu ObjC của cocos (JavaScriptObjCBridge.mm), xem đầu src/Utils/NativeUtils.js:
 *   jsb.reflection.callStaticMethod("NativeUtilsIOS", "showToast:", "xin chao");
 *
 * Luật của cầu (đọc từ JavaScriptObjCBridge.mm, ĐỪNG phá):
 *   - Mọi hàm gọi từ JS là hàm LỚP (+).
 *   - Tham số: NSString* (chuỗi), NSNumber* (số), BOOL (bool). Không nhận object/mảng.
 *   - Kiểu trả: id (NSString* / NSNumber*), BOOL, int, float, void.
 *     KHÔNG trả NSInteger / long (arm64 mã "q" -> cầu báo lỗi).
 *   - Hàm gọi từ JS chạy trên luồng chính (luồng chính = luồng cocos trên iOS).
 *
 * Nhánh ios 07/12/2026. CHƯA build được: chưa có Mac / Xcode. Phải thêm file này + .mm
 * vào target ClientJS-mobile trong ClientJS.xcodeproj (xem docs/ios/KE-HOACH-IOS.md,
 * mục Checklist Mac).
 */

#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

@interface NativeUtilsIOS : NSObject

// ── Thông tin app ─────────────────────────────────────────────────────────────
/** CFBundleIdentifier. BootCdn.cpp dùng (qua rgIosBundleId) làm thư mục portal trên CDN. */
+ (NSString *)getBundleId;
/** CFBundleVersion (số build) — tương đương versionCode Android. */
+ (int)getVersionCode;
/** CFBundleShortVersionString — tương đương versionName Android. */
+ (NSString *)getVersionName;

// ── Tiện ích ──────────────────────────────────────────────────────────────────
/** NWPathMonitor. Chưa có kết quả đầu tiên -> YES (như Android lỗi -> true). */
+ (BOOL)hasInternetConnection;
/** Nhãn nổi ~2 giây giữa đáy màn, không chặn chạm (thay Toast Android). */
+ (void)showToast:(NSString *)message;

// ── Xoay màn ──────────────────────────────────────────────────────────────────
/** JS xin chiều màn; xoay xong gọi ngược NativeUtils.onOrientationSettled() trên luồng cocos. */
+ (void)changeOrientation:(BOOL)isPortrait;
/** RootViewController hỏi: mặt nạ chiều đang cho phép. Mặc định dọc. */
+ (UIInterfaceOrientationMask)supportedOrientationMask;
/** RootViewController báo: một lượt xoay vừa xong và cocos đã nhận khung mới. */
+ (void)onViewTransitionFinished;

// ── Vòng đời (tương đương Java; iOS chưa có thông báo / màn giả lập) ───────────
+ (void)onBootComplete;
+ (void)openPendingGameIfAny;

// ── Máy giả lập (P3, nhánh ios-p3): chuyển tiếp sang emulator/RGEmulatorBridge ──
/** YES = đã nhận lượt (ROM có -> mở màn chơi; ROM chưa có -> xếp hàng tải, JS nhận
 *  onRomDownload*). NO = không có core cho hệ này trong app -> JS tự quay về menu. */
+ (BOOL)openGame:(NSString *)systemId romName:(NSString *)romName;
/** YES khi <core>.framework nằm trong gói app (CoreRegistry.isSystemAvailable). */
+ (BOOL)isSystemAvailable:(NSString *)systemId;
+ (BOOL)isRomReady:(NSString *)systemId romName:(NSString *)romName;
+ (BOOL)cancelRomDownload:(NSString *)systemId romName:(NSString *)romName;
/** RemoteConfig.romBaseUrl (bản iOS của RomUrlProvider.setConfiguredUrl). */
+ (void)setRomBaseUrl:(NSString *)url;

// ── Thư viện iOS (library/RGLibrary.h, 08/12) — JS: IOSLibrary (hợp đồng scratch-mh/ios-import-ui/contract_lib.txt) ──
// Sự kiện async: IOSLibrary._onNative(event, data): "import" | "changed" | "cover" | "wifi".
/** {"games":[{id,system,name,file,path,sizeBytes,addedMs,playedMs,favorite,cover,free,freeId}],"systems":{nes:true,...}} */
+ (NSString *)libGetGames;
+ (BOOL)libPlay:(NSString *)gameId;
+ (void)libSetFavorite:(NSString *)gameId on:(BOOL)on;
+ (void)libRename:(NSString *)gameId name:(NSString *)name;
+ (BOOL)libDelete:(NSString *)gameId;
+ (void)libPickCover:(NSString *)gameId;
+ (void)libResetCover:(NSString *)gameId;
/** {"slots":[{slot:0,auto:true,timeMs,thumb}],"supported":true,"autoOnly":true} — chỉ có ô lưu tự động (slot 0). */
+ (NSString *)libSaveSlots:(NSString *)gameId;
+ (BOOL)libPlaySlot:(NSString *)gameId slot:(NSNumber *)slot;
+ (void)libImportFromFiles;
+ (void)libImportFromClipboard;
+ (void)libWifiStart;
+ (void)libWifiStop;
+ (NSString *)libWifiState;
+ (NSString *)libFreeGames;
+ (BOOL)libPlayFree:(NSString *)freeId;

@end

#ifdef __cplusplus
#include <string>
/** Chạy một đoạn JS trên luồng cocos ở khung hình kế (bản iOS của runOnGLThread + evalString). */
void rgIosEvalJs(const std::string& js);
/** JS đã chạy xong splash chưa (NativeUtils.onBootComplete) — bản iOS của AppActivity.isJsBootDone. */
bool rgIosIsJsBootDone();
#endif
