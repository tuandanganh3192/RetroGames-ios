/**
 * Bản iOS LITE: cấu hình CỐ ĐỊNH trong gói app thay cho remote config (anh 09/12/2026: "loading cũng ko request
 * remote config gì" + "vẫn cần có ads và các gói mua").
 *
 * MyGameAds / IOSPremiumUI / GameUtils đọc JsonRemoteConfig.getInstance(): ở đây là một đối tượng tĩnh, không hỏi
 * mạng. Trường IOSPremiumUI không có ở đây thì nó tự lấy DEF của nó. Khoá LevelPlay TẠM là của app thử
 * com.app.test.portrait (cùng tài khoản LevelPlay) - PHẢI thay bằng app LevelPlay của nes.snes.gba.fcemulator.classic.ios
 * trước khi nộp (để trống = AdsIOS lấy khoá Info.plist RGLevelPlay*).
 * Analytics (anh 09/12 "thông báo giữ chân, analytics: thêm vào nhé"): PostHog cùng project các app (tách theo
 * package_name), khoá ghi-chỉ nằm sẵn ở đây vì không có remote config.
 */
var LITE_CONFIG = {
    // quảng cáo (cùng số đang chạy trên app thử 09/12)
    adsNetwork: 0,
    adsType: 0,
    numberPressToShowAds: 3,
    firstFreePlays: 1,
    minAdIntervalSeconds: 60,
    showBanner: true,
    adsTestMode: false,
    levelPlayAppKeyIOS: "2a549078d",
    levelPlayInterstitialIdIOS: "6efhyu8h5xlq7x1z",
    levelPlayRewardedIdIOS: "r9aurx5we5c0n7tt",
    levelPlayBannerIdIOS: "nmq6rrkthmumu3ox",
    levelPlayTestSuiteIOS: false,
    // Settings Thư viện "Report an Ad" (App Review 2.5.18, rỗng = ẩn dòng). Bản base trỏ trang Contact web chung;
    // app mới đổi sang trang của mình (vd Retro Console: joybit-studio.pages.dev/contact#report-ad) + premiumPrivacyUrlIOS.
    reportAdUrlIOS: "https://classic-retro-arcade.pages.dev/contact",
    // analytics (PostHog, khoá loại chỉ ghi)
    analyticsKey: "phc_C3cNABvYNdPkZT3PkeAHN2X9of8L8bNi6LNcU8utHKsR",
    analyticsHost: "https://us.i.posthog.com",
    loaded: true
};

var JsonRemoteConfig = (function () {
    var inst = null;
    function make() {
        var o = {}, k;
        for (k in LITE_CONFIG) o[k] = LITE_CONFIG[k];
        o.init = function () {};
        o.onNetworkBack = function () {};
        o.getReviewVersion = function () { return -1; };    // bản lite không có chế độ review riêng
        o.getReviewTabs = function () { return []; };
        o.getAppStoreIdIOS = function () { return ""; };
        o.getAdsNetwork = function () { return o.adsNetwork; };
        o.getAdsType = function () { return o.adsType; };
        o.getNumberPressToShowAds = function () { return o.numberPressToShowAds; };
        o.getFirstFreePlays = function () { return o.firstFreePlays; };
        o.getMinAdIntervalSeconds = function () { return o.minAdIntervalSeconds; };
        o.getShowBanner = function () { return o.showBanner; };
        o.getAdsTestMode = function () { return o.adsTestMode; };
        return o;
    }
    return { getInstance: function () { return inst || (inst = make()); } };
})();

/** Analytics.js đọc CdnUpdater.cdnVersion(): bản lite không có CDN -> 0. */
var CdnUpdater = CdnUpdater || { cdnVersion: function () { return 0; }, cdnBooted: function () {} };
