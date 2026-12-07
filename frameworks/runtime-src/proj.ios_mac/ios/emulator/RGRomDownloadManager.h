/**
 * RGRomDownloadManager — bản iOS của RomDownloadManager.java + RomDownloader.java +
 * RomUrlProvider.java: hàng đợi tải ROM (1 chạy + tối đa 2 chờ), NSURLSession, báo tiến
 * độ ngược lên JS bằng đúng tên hàm Android dùng:
 *
 *   NativeUtils.onRomDownloadProgress('sys','rom',percent)
 *   NativeUtils.onRomDownloadWaiting('sys','rom',ahead)
 *   NativeUtils.onRomDownloadDone('sys','rom')
 *   NativeUtils.onRomDownloadFailed('sys','rom',reason)   reason: 0 chung, 1 hàng đầy, 2 hết chỗ, 3 huỷ
 *
 * URL = <romBaseUrl>/roms/<sys>/<rom>.zip (PS1: .chd trần) — dựng bằng rg_rom_url (C, đã
 * test trên Windows). Tải xong: so Content-Length, zip thì giải nén (rg_rom_unzip_into),
 * .chd thì đổi tên + ghi dấu .len. Thiếu analytics rom_download_ok/fail (P2: NativeAnalytics iOS).
 *
 * Nhánh ios-p3. CHƯA build. -fobjc-arc.
 */
#import <Foundation/Foundation.h>

FOUNDATION_EXPORT NSString *const RGRomDefaultBaseUrl;  // RomUrlProvider.DEFAULT_BASE_URL
FOUNDATION_EXPORT const int RGRomMaxQueue;              // RomDownloadManager.MAX_QUEUE = 3

@interface RGRomDownloadManager : NSObject

+ (instancetype)shared;

/** RomUrlProvider.setConfiguredUrl: rỗng/nil thì bỏ qua, giữ giá trị cũ. */
- (void)setConfiguredBaseUrl:(NSString *)url;
- (NSString *)baseUrl;

- (void)startSystem:(NSString *)systemId rom:(NSString *)romName;
/** YES nếu có lượt để huỷ (đang tải hoặc đang chờ). */
- (BOOL)cancelSystem:(NSString *)systemId rom:(NSString *)romName;
- (BOOL)isDownloadingSystem:(NSString *)systemId rom:(NSString *)romName;

@end
