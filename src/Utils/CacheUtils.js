
// Lưu ý chung: CHUỖI giá trị dưới đây là khoá thật trong localStorage của những máy
// đã cài. Đổi chuỗi = mọi máy cũ đọc trượt và rơi về mặc định. Ba chuỗi từng còn chữ
// "NES" (thời app chỉ có mỗi hệ NES) và "REAL_GAMES" (đời tên trước) đã đổi sang
// "RETRO"; đổi được là nhờ `CacheUtils.migrateLegacyKeys()` chép dữ liệu cũ sang tên
// mới ngay lúc khởi động. Nếu sau này còn muốn đổi chuỗi nào nữa thì phải thêm cặp
// tương ứng vào LEGACY_KEY_MAP, đừng đổi trần.
var CacheKey = {
    SHOW_RETRO_GAMES_TIME_DELAY_KEY: "SHOW_RETRO_GAMES_TIME_DELAY_KEY",
    ADS_NETWORK_KEY: "ADS_NETWORK_KEY",
    ADS_TYPE_KEY: "ADS_TYPE_KEY",
    NUMBER_PRESS_TO_SHOW_ADS_KEY: "NUMBER_PRESS_TO_SHOW_ADS_KEY",
    REQUIRE_INTERNET_TO_PLAY_KEY: "REQUIRE_INTERNET_TO_PLAY_KEY",
    FORCE_UPDATE_KEY: "FORCE_UPDATE_KEY",
    FORCE_UPDATE_CONTENT_KEY: "FORCE_UPDATE_CONTENT_KEY",
    FORCE_UPDATE_URL_KEY: "FORCE_UPDATE_URL_KEY",

    NUMBER_FIRST_PLAY_KEY: "NUMBER_FIRST_PLAY_KEY",
    SEARCHED_GAMES_KEY: "SEARCHED_RETRO_GAMES_KEY",
    NUMBER_RECENT_GAMES: "NUMBER_RECENT_GAMES",
    RECENT_GAME_ID_KEY: "RECENT_GAME_ID_KEY",

    FIRST_SHOW_RETRO_GAMES_TIME: "FIRST_SHOW_RETRO_GAMES_TIME",
    // Luong review 14/09: danh sach tab review (chuoi "casual,cards") va so lan
    // mo game TU MENU GuiRetroGames (khong tinh mo tu man review).
    REVIEW_TABS_KEY: "REVIEW_TABS_KEY",
    RETRO_MENU_PLAYS_KEY: "RETRO_MENU_PLAYS_KEY",
    // Scene game chu (GameUtils.MAIN_GAME_SCENE) da tu mo mot lan luc mo app.
    MAIN_GAME_OPENED_KEY: "MAIN_GAME_OPENED_KEY",
    // 01/10: khoa tab theo quoc gia. COUNTRY_KEY = ma nuoc worker suy tu IP ("VN"),
    // LOCK_TABS_COUNTRIES_KEY = danh sach nuoc chi duoc thay reviewTabs (chuoi "vn,...").
    COUNTRY_KEY: "COUNTRY_KEY",
    LOCK_TABS_COUNTRIES_KEY: "LOCK_TABS_COUNTRIES_KEY",
    // 03/12: so ngay (tinh tu DATE_INSTALLED_KEY) phai cho moi hien tab CARDS - remote `cardsTabDelayDays`.
    CARDS_TAB_DELAY_DAYS_KEY: "CARDS_TAB_DELAY_DAYS_KEY",
    // 11/12: nhu tren cho tab CASUAL (`casualTabDelayDays`) va cac tab he may retro NES/SNES/... (`retroTabDelayDays`).
    CASUAL_TAB_DELAY_DAYS_KEY: "CASUAL_TAB_DELAY_DAYS_KEY",
    RETRO_TAB_DELAY_DAYS_KEY: "RETRO_TAB_DELAY_DAYS_KEY",
    // 07/12: remote `showSearchGames` - false = bo buoc nut SEARCH, het delay la hien thang danh sach.
    SHOW_SEARCH_GAMES_KEY: "SHOW_SEARCH_GAMES_KEY",
    // 08/12 (nhanh ios, P2): truong config RIENG iOS - chi RemoteConfig.buildFieldsIOS dung,
    // chi nap tren iPhone. Android khong doc / ghi khoa nao duoi day.
    LEVELPLAY_APP_KEY_IOS_KEY: "LEVELPLAY_APP_KEY_IOS_KEY",
    LEVELPLAY_INTERSTITIAL_IOS_KEY: "LEVELPLAY_INTERSTITIAL_IOS_KEY",
    LEVELPLAY_REWARDED_IOS_KEY: "LEVELPLAY_REWARDED_IOS_KEY",
    LEVELPLAY_BANNER_IOS_KEY: "LEVELPLAY_BANNER_IOS_KEY",
    APP_STORE_ID_IOS_KEY: "APP_STORE_ID_IOS_KEY",
    FORCE_UPDATE_URL_IOS_KEY: "FORCE_UPDATE_URL_IOS_KEY",
    // 07/12 (nhanh ios, Premium): truong config loi moi Premium (RemoteConfig.buildFieldsIOS) - chi iPhone.
    // Trang thai loi moi (lich su, so phien, streak X) o khoa rieng PREMIUM_INVITE_STATE_IOS (src/UI/IOSPremiumUI.js).
    PREMIUM_AUTO_INVITE_IOS_KEY: "PREMIUM_AUTO_INVITE_IOS_KEY",
    PREMIUM_INTERSTITIALS_PER_INVITE_IOS_KEY: "PREMIUM_INTERSTITIALS_PER_INVITE_IOS_KEY",
    PREMIUM_INVITES_PER_DAY_IOS_KEY: "PREMIUM_INVITES_PER_DAY_IOS_KEY",
    PREMIUM_INVITES_PER_WEEK_IOS_KEY: "PREMIUM_INVITES_PER_WEEK_IOS_KEY",
    PREMIUM_INVITE_DAYS_IOS_KEY: "PREMIUM_INVITE_DAYS_IOS_KEY",
    PREMIUM_DISMISS_STREAK_IOS_KEY: "PREMIUM_DISMISS_STREAK_IOS_KEY",
    PREMIUM_DISMISS_COOLDOWN_IOS_KEY: "PREMIUM_DISMISS_COOLDOWN_IOS_KEY",
    PREMIUM_PRODUCT_PREFIX_IOS_KEY: "PREMIUM_PRODUCT_PREFIX_IOS_KEY",
    PREMIUM_TERMS_URL_IOS_KEY: "PREMIUM_TERMS_URL_IOS_KEY",
    REPORT_AD_URL_IOS_KEY: "REPORT_AD_URL_IOS_KEY",
    PREMIUM_PRIVACY_URL_IOS_KEY: "PREMIUM_PRIVACY_URL_IOS_KEY",
    PREMIUM_CLOSE_DELAY_SEC_KEY: "PREMIUM_CLOSE_DELAY_SEC_KEY",   // 08/12: premiumCloseDelaySec (nút X màn mua trễ)
    // 11/12: remote `alwaysOpenMainGame` - true = ban app co game chu luon vao thang game chu, Back trong game la thoat app.
    ALWAYS_OPEN_MAIN_GAME_KEY: "ALWAYS_OPEN_MAIN_GAME_KEY",
    // 08/12: đã từng lấy được config KV trên máy này chưa (lần cài đầu menu chờ config, xem GuiRetroGames.onEnter).
    REMOTE_CONFIG_EVER_LOADED_KEY: "REMOTE_CONFIG_EVER_LOADED_KEY",

    DATE_INSTALLED_KEY: "DATE_INSTALLED_KEY",
    LAST_TIME_SHOW_NEW_GAME_KEY: "LAST_TIME_SHOW_NEW_GAME_KEY",

    REMOVED_ADS_KEY: "REMOVED_ADS_KEY",

    SHOW_BANNER: "SHOW_BANNER",

    RATE_APP: "RATE_APP",

    GEOLOCATION_CACHED_DATA_KEY: "GEOLOCATION_CACHED_DATA_KEY",

    ROM_BASE_URL_KEY: "ROM_BASE_URL_KEY",

    FIRST_FREE_PLAYS_KEY: "FIRST_FREE_PLAYS_KEY",
    MIN_AD_INTERVAL_KEY: "MIN_AD_INTERVAL_KEY",

    REVIEW_VERSION_KEY: "REVIEW_VERSION_KEY",

    // Định danh máy do chính app sinh ra cho analytics — không phải ID quảng cáo,
    // không phải ID thiết bị của hệ điều hành. Gỡ app là mất, đúng như mong đợi.
    ANALYTICS_ID_KEY: "ANALYTICS_ID_KEY",
    ANALYTICS_KEY_KEY: "ANALYTICS_KEY_KEY",
    ANALYTICS_HOST_KEY: "ANALYTICS_HOST_KEY",
};

// Tên khoá cũ -> tên khoá mới. Máy đã cài bản trước vẫn đang giữ dữ liệu dưới tên cũ,
// không chép sang là mất: mất FIRST_SHOW_REAL_GAMES_TIME thì mốc đếm ngày mở kho game
// bị tính lại từ đầu, mất SEARCHED_NES_GAMES_KEY thì rào tìm kiếm bật lại từ đầu.
var LEGACY_CACHE_KEYS = {
    "SHOW_NES_GAMES_TIME_DELAY_KEYS": CacheKey.SHOW_RETRO_GAMES_TIME_DELAY_KEY,
    "SEARCHED_NES_GAMES_KEY": CacheKey.SEARCHED_GAMES_KEY,
    "FIRST_SHOW_REAL_GAMES_TIME": CacheKey.FIRST_SHOW_RETRO_GAMES_TIME
};

/**
 * Khoá này có gì dùng được không?
 *
 * Trước đây mỗi chỗ đọc cache viết `_.isUndefined(v) || _.isNull(v) ||
 * _.isEmpty(v)`, tức là CacheUtils — file thuộc tầng bootstrap, phải nằm trong
 * APK — kéo theo cả Underscore 1548 dòng vào bootstrap chỉ vì ba phép kiểm này.
 * Mà `localStorage.getItem` chỉ trả về chuỗi hoặc null, nên ba phép ấy rút gọn
 * đúng bằng một dòng dưới đây, không mất mát gì.
 *
 * Bản cũ ở hàm đọc số/bool còn kèm `_.isNaN(val)`. Phép đó VÔ TÁC DỤNG:
 * lodash isNaN chỉ đúng với kiểu số thật, còn ở đây val luôn là chuỗi — chuỗi
 * "NaN" mà bản đời cũ từng ghi vào vẫn lọt qua. Bỏ đi để khỏi ai đọc code rồi
 * tưởng đã có lưới lọc; chỗ thật sự lọc là JsonRemoteConfig.COERCE.
 */
function cacheBlank(val) {
    return val === undefined || val === null || val === "";
}

var CacheUtils = {
    /**
     * Chép dữ liệu từ những tên khoá đời cũ sang tên mới, gọi một lần lúc khởi động
     * trước khi có ai kịp đọc cache.
     *
     * Không cần cờ "đã chạy rồi": chép xong là xoá khoá cũ, nên lần sau vòng lặp không
     * còn gì để làm. Khoá mới đã có sẵn thì bỏ qua, chỉ xoá khoá cũ đi — trường hợp này
     * xảy ra khi user hạ cấp về bản cũ rồi cài lại bản mới.
     */
    migrateLegacyKeys: function () {
        for (var oldKey in LEGACY_CACHE_KEYS) {
            if (!LEGACY_CACHE_KEYS.hasOwnProperty(oldKey)) continue;

            var oldValue = cc.sys.localStorage.getItem(oldKey);
            if (cacheBlank(oldValue)) continue;

            var newKey = LEGACY_CACHE_KEYS[oldKey];
            var newValue = cc.sys.localStorage.getItem(newKey);
            if (cacheBlank(newValue)) {
                cc.sys.localStorage.setItem(newKey, oldValue);
            }
            this.removeItem(oldKey);
        }
    },

    getStringFromKey: function (key, defaultValue) {
        if (!key) return "a";
        var val = cc.sys.localStorage.getItem(key);
        if (cacheBlank(val))
            return defaultValue;
        else
            return val;
    },
    setStringFromKey: function (key, value) {
        cc.sys.localStorage.setItem(key, value);
    },
    getNumberFromKey: function (key, defaultValue) {
        var val = cc.sys.localStorage.getItem(key);
        if (cacheBlank(val))
            return defaultValue;
        else
            return Number(val);
    },
    setNumberFromKey: function (key, value) {
        cc.sys.localStorage.setItem(key, value);
    },
    getBoolFromKey: function (key, defaultValue) {
        var val = cc.sys.localStorage.getItem(key);
        if (cacheBlank(val))
            return defaultValue;
        else
            return (val == 1);
    },
    setBoolFromKey: function (key, value) {
        cc.sys.localStorage.setItem(key, value ? 1 : 0);
    },

    removeItem: function (key) {
        var val = cc.sys.localStorage.getItem(key);
        if (cacheBlank(val)) {
            return false;
        }
        try {
            cc.sys.localStorage.removeItem(key);
        } catch (e) {
            cc.error("error removeItem: Can not removeItem", key, e);
            try {
                cc.sys.localStorage.setItem(key, "");
            } catch (e) {
                throw cc.error("Error removeItem setItem", key, e);
            }
        }
    },

    clearAllItems: function () {
        cc.sys.localStorage.clear();
    }
};