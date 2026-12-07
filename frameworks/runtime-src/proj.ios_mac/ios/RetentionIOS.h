/**
 * RetentionIOS — bản iOS của org/cocos2dx/javascript/notification/* (RetentionScheduler,
 * RetentionWorker, RetentionNotificationHelper, RetentionNotificationMessages).
 *
 * Android: WorkManager (androidx.work) hẹn 5 mốc D1/D3/D7/D14/D30, worker dựng thông báo
 * lúc tới giờ. iOS không chạy code lúc app đóng, nên dùng THÔNG BÁO CỤC BỘ
 * (UNUserNotificationCenter + UNCalendarNotificationTrigger): nội dung chốt lúc HẸN.
 * Vì vậy recordGamePlayed hẹn lại ngay để câu chữ mang tên game vừa chơi.
 *
 * Cùng luật với Android:
 *   - mỗi lần app lên tiền cảnh: huỷ lịch cũ, hẹn lại 5 mốc từ hôm nay;
 *   - giờ nổ ngẫu nhiên trong khung 19:00 – 21:30 giờ máy, cách hiện tại ≥ 30 phút;
 *   - câu chữ tiếng Anh cố định (bảng y hệt RetentionNotificationMessages.java);
 *   - xin quyền thông báo MỘT lần, lúc người chơi vừa thoát game lần đầu (JS gọi
 *     onFirstGameExit từ GuiRetroGames.backToGameMenu);
 *   - bấm thông báo có tên game -> NativeUtils.openGameFromNotification(sys, rom) trên JS;
 *     JS chưa boot xong thì giữ lại, NativeUtilsIOS.openPendingGameIfAny xả sau.
 *
 * Sự kiện analytics: notif_scheduled, notif_opened (NativeAnalyticsIOS). KHÔNG có
 * notif_shown như Android: iOS tự hiện thông báo cục bộ, không có code nào chạy lúc đó.
 *
 * Nhánh ios, P2 08/12/2026. CHƯA build (chưa có Mac). Cần -fobjc-arc + framework UserNotifications.
 */

#import <Foundation/Foundation.h>

@interface RetentionIOS : NSObject

/** Gọi trong AppController didFinishLaunching (TRƯỚC khi hàm đó return): gắn delegate
 *  UNUserNotificationCenter — Apple bắt gắn trước khi app launch xong thì cú bấm thông
 *  báo lúc app đang tắt mới tới được. Cũng tự nghe "app active" để hẹn lại lịch. */
+ (void)install;

/** = RetentionScheduler.onAppOpen: huỷ lịch cũ, hẹn lại 5 mốc. (Tự gọi khi app active.) */
+ (void)onAppOpen;

/** JS gọi (NativeUtils.onGameExitIOS): lần đầu thì xin quyền thông báo. */
+ (void)onFirstGameExit;

/** P3 gọi khi mở một game giả lập (= RetentionScheduler.recordGamePlayed). */
+ (void)recordGamePlayed:(NSString *)systemId romName:(NSString *)romName;

/** NativeUtilsIOS.openPendingGameIfAny gọi: mở game của thông báo bấm lúc JS chưa boot xong. */
+ (void)openPendingGameIfAny;

@end
