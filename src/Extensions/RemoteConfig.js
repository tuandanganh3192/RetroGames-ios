// Json RemoteConfig
//
// Luồng chạy: lúc dựng object thì nạp lại giá trị của lần chạy trước từ cache (chưa có lần
// trước thì lấy mặc định), sau đó init() gọi mạng để làm mới. Nhờ vậy game luôn có config
// dùng ngay cả khi mất mạng, và không phải chờ request xong mới vào được menu.
//
// Nguyên tắc quan trọng: giá trị nào trả về không hợp lệ thì GIỮ NGUYÊN giá trị đang dùng và
// KHÔNG ghi cache. Bản cũ ép kiểu thẳng nên một field thiếu trong JSON thành undefined/NaN rồi
// được ghi đè vĩnh viễn vào cache — sai một lần là sai mãi kể cả sau khi đã sửa file config.
var JsonRemoteConfig = cc.Class.extend({
    ctor: function () {
        this.REMOTE_CONFIG_URL = JsonRemoteConfig.URL_TEMPLATE.replace("{package}", NativeUtils.getPackageNameJS());

        this.newGameListener = null;
        this.requested = false;

        // Đã có LẦN NÀO lấy được config từ mạng trong phiên này chưa. Khác `requested`:
        // cái kia chỉ nói "đã bắt đầu hỏi". onNetworkBack() đọc cờ này để biết còn phải
        // hỏi lại nữa hay thôi.
        this.loaded = false;

        // Đang có một lượt hỏi bay chưa. Mạng về đúng lúc một lượt đang bay thì đừng
        // phát thêm lượt nữa — hai lượt chồng nhau là hai lần _applyRemote.
        this.fetching = false;

        // Để riêng ngoài bảng field vì chỉ được nhận khi showNewGames bật (xem _applyNewGames).
        this.newGames = [];

        this.fields = JsonRemoteConfig.buildFields();
        // iOS (P2 08/12): thêm các trường riêng iOS — CHỈ trên iPhone. Android giữ
        // nguyên bảng cũ (không thêm khoá cache nào, không đọc trường nào mới).
        if (cc.sys.os === cc.sys.OS_IOS) this.fields = this.fields.concat(JsonRemoteConfig.buildFieldsIOS());
        this._loadCached();

        // Máy đã từng lấy được config chưa (lần cài đầu = chưa): menu dựa vào đây để chờ config lần đầu.
        this.everLoaded = CacheUtils.getBoolFromKey(CacheKey.REMOTE_CONFIG_EVER_LOADED_KEY, false);
        this.loadedListeners = [];
    },

    /** Gọi `cb` khi config về lần đầu trong phiên (đã về rồi thì gọi ngay). */
    addLoadedListener: function (cb) {
        if (this.loaded) { cb(); return; }
        this.loadedListeners.push(cb);
    },

    init: function () {
        // main.js chỉ gọi một lần, nhưng gọi lại cũng không được đẻ thêm request.
        if (this.requested) return;
        this.requested = true;
        this._fetch(0);
    },

    /**
     * Một lượt hỏi config; hỏng thì tự hẹn hỏi lại (xem JsonRemoteConfig.RETRY_STEPS).
     *
     * Vì sao phải hỏi lại: mở app lúc mất mạng thì mọi field không cache rơi về mặc
     * định và ở đó SUỐT PHIÊN. Với adsTestMode/checkClone thì đó là chủ ý (fail-closed),
     * nhưng người chơi bật mạng lại sau 10 giây thì cả phiên vẫn chạy bằng giá trị của
     * lúc không mạng: không banner, không danh sách game mới, không chính sách cập nhật.
     * Không có ai gọi init() lần hai — main.js gọi đúng một lần lúc khởi động.
     *
     * @param attempt 0 = lượt đầu.
     */
    _fetch: function (attempt) {
        if (this.loaded || this.fetching) return;
        this.fetching = true;
        this._attempt = attempt;
        HttpUtils.get(this.REMOTE_CONFIG_URL, (result, data) => {
            this.fetching = false;
            var ok = (result === true) && JsonRemoteConfig.isPlainObject(data);
            cc.log(">>> REMOTE_CONFIG: lan " + (attempt + 1) +
                   ", result = " + result + ", usable = " + ok);

            if (ok) {
                this.loaded = true;
                this._applyRemote(data);
                // Analytics đang giữ hàng đợi chờ khoá — trong đó có app_open của
                // phiên này. Khoá vừa xuống xong nên đẩy ngay, đừng để nó nằm chờ
                // hết nhịp 30 giây: người chơi bấm vào game trước đó là Activity
                // khác lên, scheduler của director đứng, hàng đợi kẹt lại.
                try { Analytics.onConfigReady(); } catch (e) {
                    cc.log(">>> REMOTE_CONFIG: bao Analytics loi: " + e);
                }
                // Chỉ báo cho tầng ads khi thật sự có dữ liệu mới; lúc thất bại tầng ads đã
                // tự đọc giá trị cache trong MyGameAds.init() rồi.
                MyGameAds.getInstance().loadRemoteData();
                // iOS (Premium 07/12): tiền tố mã sản phẩm có thể vừa đổi -> đẩy xuống native. Android không vào.
                if (cc.sys.os === cc.sys.OS_IOS && typeof IOSPremiumUI !== "undefined") {
                    try { IOSPremiumUI.onConfig(); } catch (e2) { cc.log(">>> REMOTE_CONFIG: IOSPremiumUI loi: " + e2); }
                }
                this._applyNewGames(data);
                // Config về MUỘN: màn đang mở đã xin banner từ lâu và bị cổng
                // canShowBanner() chặn vì lúc đó cờ còn là mặc định. Cờ vừa mới
                // xuống Java xong nên gõ cửa lại — không ai gọi hộ.
                // Gọi cả ở lượt đầu: kể cả online, config vẫn về SAU khi màn đầu tiên
                // dựng xong, nên màn nào xin banner sớm cũng đã bị cổng chặn một lần.
                // Thừa thì vô hại — retryBanner() im lặng khi màn hiện tại không xin.
                MyGameAds.getInstance().retryBanner();
                this._applyForceUpdatePolicy();
                this.everLoaded = true;
                CacheUtils.setBoolFromKey(CacheKey.REMOTE_CONFIG_EVER_LOADED_KEY, true);
                var ls = this.loadedListeners;
                this.loadedListeners = [];
                for (var li = 0; li < ls.length; li++) {
                    try { ls[li](); } catch (e) { cc.log(">>> REMOTE_CONFIG: listener loi: " + e); }
                }
                return;
            }

            // Chỉ chạy ở lượt đầu: dựa trên giá trị cache của lần chạy trước. Mấy lượt
            // hỏi lại sau đó mà lại hỏng thì không có gì mới để xét, chạy lại chỉ tổ
            // bung popup bắt cập nhật thêm lần nữa.
            if (attempt === 0) this._applyForceUpdatePolicy();

            if (attempt + 1 >= JsonRemoteConfig.RETRY_MAX) {
                cc.log(">>> REMOTE_CONFIG: het luot hoi lai, chay bang gia tri hien co");
                return;
            }
            var steps = JsonRemoteConfig.RETRY_STEPS;
            var wait = steps[Math.min(attempt, steps.length - 1)];
            setTimeout(() => this._fetch(attempt + 1), wait);
        });
    },

    /**
     * Java gọi xuống khi hệ thống báo mạng đã thông (IronSourceAds.onNetworkBack).
     *
     * Vì sao cần, dù đã có nhịp hỏi lại ở trên: nhịp đó mù. Nó đếm giờ chứ không biết
     * lúc nào có mạng, nên người chơi bật wifi ngay sau lượt hỏi thứ tư vẫn phải ngồi
     * chờ hết 30-60 giây của nhịp kế. Còn hết 12 lượt (~9 phút) mà mạng về muộn hơn
     * thì cả phiên chạy bằng config mặc định: KHÔNG BANNER — đúng cái anh gặp.
     *
     * Ở đây thì ngược lại: hệ thống vừa nói có mạng là hỏi ngay, và không bao giờ hết
     * cửa vì mỗi lần mạng lên lại là một cửa mới.
     */
    onNetworkBack: function () {
        if (this.loaded) return;
        cc.log(">>> REMOTE_CONFIG: co mang lai, hoi lai ngay");
        // Không huỷ được setTimeout đang chờ (không giữ id), nhưng cờ `fetching` và
        // `loaded` đã chặn lượt chồng, nên nó nổ muộn cũng chỉ là một no-op.
        this._fetch((this._attempt || 0) + 1);
    },

    // -----------------------------------------------------------------------
    // Nạp / ghi giá trị
    // -----------------------------------------------------------------------

    /** Nạp giá trị lần chạy trước từ cache; field không cache được thì lấy mặc định. */
    _loadCached: function () {
        for (var i = 0; i < this.fields.length; i++) {
            var field = this.fields[i];
            if (field.cacheKey === null) {
                this[field.prop] = field.def;
                continue;
            }

            // Lọc lại giá trị đọc từ cache chứ không tin ngay: máy đã cài bản cũ có thể đang
            // giữ rác do bản cũ ghi vào (CacheUtils lưu undefined thành chuỗi "NaN", mà
            // getNumberFromKey không lọc được vì lodash isNaN chỉ đúng với kiểu số).
            var value = JsonRemoteConfig.COERCE[field.type](this._readCache(field));
            this[field.prop] = (value === null) ? field.def : value;
        }
        // Đẩy ngay lần đầu từ cache để RomUrlProvider có giá trị trước khi request config về.
        this._pushRomBaseUrlToNative();
    },

    /** Áp dữ liệu vừa tải về, bỏ qua từng field không hợp lệ thay vì bỏ cả gói. */
    _applyRemote: function (data) {
        for (var i = 0; i < this.fields.length; i++) {
            var field = this.fields[i];
            // Tên field trong JSON trùng luôn tên thuộc tính nên không cần cột ánh xạ riêng.
            var value = JsonRemoteConfig.COERCE[field.type](data[field.prop]);

            if (value === null) {
                cc.log("REMOTE_CONFIG: bo qua field thieu hoac sai kieu: " + field.prop);
                continue;
            }

            this[field.prop] = value;
            if (field.cacheKey !== null) {
                this._writeCache(field, value);
            }
        }
        // Đẩy lần hai sau khi config mới về: người chơi bấm tải ROM trước khi config kịp về
        // là bình thường, nên lần này cập nhật để lần tải tiếp theo dùng URL chính xác nhất.
        this._pushRomBaseUrlToNative();
    },

    /**
     * Danh sách game mới nằm ngoài bảng field vì chỉ được nhận khi showNewGames bật:
     * GUIs.loadNewGames() đọc thẳng danh sách này để bung popup, nhận nhầm là hiện popup lúc
     * không được phép. Sai kiểu thì giữ mảng cũ — bản cũ gán thẳng data.newGames nên khi
     * config thiếu field là GUIs.js đọc .length của undefined và crash.
     */
    _applyNewGames: function (data) {
        if (!this.showNewGames) return;

        var newGames = JsonRemoteConfig.COERCE.array(data.newGames);
        if (newGames !== null) {
            this.newGames = newGames;
        }
        if (this.newGameListener !== null) {
            this.newGameListener();
        }
    },

    /**
     * Đẩy romBaseUrl xuống Java qua cầu nối JSB. Gọi hai lần: ngay lúc khởi tạo (từ cache)
     * và sau khi config mới về — vì người chơi có thể bấm tải ROM trước khi request config về.
     * Chỉ đẩy khi đang chạy trên thiết bị Android thật (cc.sys.isNative).
     *
     * iOS (07/12): trước chỉ gác `isNative` nên trên iPhone sẽ gọi lớp Java qua cầu
     * ObjC -> JS_ReportError "class not found" ném ra giữa init config. Thêm một dòng
     * gác OS_IOS phía trước (chỉ thêm, dòng gác cũ giữ nguyên); Android không đổi.
     * P3 (nhánh ios-p3): iOS đẩy cùng giá trị sang NativeUtilsIOS.setRomBaseUrl: (bản ObjC
     * của RomUrlProvider) rồi return — không bao giờ chạm dòng gọi lớp Java bên dưới.
     */
    _pushRomBaseUrlToNative: function () {
        if (cc.sys.os === cc.sys.OS_IOS) {
            if (cc.sys.isNative && typeof NativeUtils !== "undefined" && NativeUtils._ios)
                NativeUtils._ios(null, "setRomBaseUrl:", "" + (this.romBaseUrl || ""));
            return;
        }
        if (!cc.sys.isNative) return;
        jsb.reflection.callStaticMethod(
            "org/cocos2dx/javascript/emulator/RomUrlProvider",
            "setConfiguredUrl",
            "(Ljava/lang/String;)V",
            this.romBaseUrl
        );
    },

    _readCache: function (field) {
        switch (field.type) {
            case "number":
                return CacheUtils.getNumberFromKey(field.cacheKey, field.def);
            case "bool":
                return CacheUtils.getBoolFromKey(field.cacheKey, field.def);
            default:
                return CacheUtils.getStringFromKey(field.cacheKey, field.def);
        }
    },

    _writeCache: function (field, value) {
        switch (field.type) {
            case "number":
                CacheUtils.setNumberFromKey(field.cacheKey, value);
                break;
            case "bool":
                CacheUtils.setBoolFromKey(field.cacheKey, value);
                break;
            default:
                CacheUtils.setStringFromKey(field.cacheKey, value);
                break;
        }
    },

    /**
     * Chính sách hiện popup bắt cập nhật, dùng chung cho cả nhánh thành công lẫn thất bại —
     * bản cũ chép đoạn này ra hai chỗ nên sửa một chỗ là lệch.
     * UIUtils.showForceUpdate tự chặn mở trùng popup nên gọi nhiều lần vẫn an toàn.
     */
    _applyForceUpdatePolicy: function () {
        if (this.forceUpdate) {
            UIUtils.showForceUpdate(this.forceUpdateContent, this.forceUpdateUrl);
            return;
        }

        // checkClone không được cache nên nhánh thất bại luôn là false: chỉ chặn clone khi
        // thật sự đọc được config mới. packageName rỗng nghĩa là config thiếu field đó —
        // lúc đó không có gì để so, chặn ở đây để một lỗi đánh máy trong file config không
        // bắt toàn bộ người chơi thật phải cập nhật.
        if (this.checkClone && this.packageName.length > 0) {
            if (NativeUtils.getPackageName() !== this.packageName) {
                UIUtils.showForceUpdate(this.forceUpdateContent, this.forceUpdateUrl);
            }
        }
    },

    // -----------------------------------------------------------------------
    // Getter cho phần còn lại của game
    // -----------------------------------------------------------------------

    setNewGamesListener: function (listener) {
        this.newGameListener = listener;
    },

    /**
     * iOS (anh 08/12: popup NEW GAME trên iPhone mở Play Store là sai): chỉ giữ game có `downloadUrlIOS` (link App
     * Store) và thay downloadUrl bằng link đó; chưa game nào có bản iOS -> mảng rỗng, không hiện popup. Android nguyên.
     */
    getNewGames: function () {
        if (cc.sys.os !== cc.sys.OS_IOS) return this.newGames;
        var out = [];
        for (var i = 0; i < this.newGames.length; i++) {
            var g = this.newGames[i], u = g && g.downloadUrlIOS;
            if (typeof u !== "string" || u.indexOf("http") !== 0) continue;
            var c = {};
            for (var k in g) if (g.hasOwnProperty(k)) c[k] = g[k];
            c.downloadUrl = u;
            out.push(c);
        }
        return out;
    },

    /** Mảng id tab review đã chuẩn hoá (chữ thường, bỏ rỗng). Rỗng = luồng cũ. */
    getReviewTabs: function () {
        var raw = (typeof this.reviewTabs === "string") ? this.reviewTabs : "";
        var out = [];
        var parts = raw.split(",");
        for (var i = 0; i < parts.length; i++) {
            var id = parts[i].trim().toLowerCase();
            if (id.length > 0 && out.indexOf(id) < 0) out.push(id);
        }
        return out;
    },

    /** Ma nuoc 2 chu, IN HOA ("VN"); "" khi chua biet. Uu tien IP tu worker, roi ip-api. */
    getCountry: function () {
        var c = (typeof this.country === "string") ? this.country.trim() : "";
        if (c.length === 0 && typeof Geolocation !== "undefined") {
            c = Geolocation.getInstance().getCountryCode() || "";
        }
        return c.toUpperCase();
    },

    getLockTabsCountries: function () {
        var raw = (typeof this.lockTabsCountries === "string") ? this.lockTabsCountries : "";
        var out = [];
        var parts = raw.split(",");
        for (var i = 0; i < parts.length; i++) {
            var id = parts[i].trim().toUpperCase();
            if (id.length > 0 && out.indexOf(id) < 0) out.push(id);
        }
        return out;
    },

    /** true = nuoc nay chi duoc thay reviewTabs, khong bao gio mo du tab. */
    isTabsLockedByCountry: function () {
        var c = this.getCountry();
        return c.length > 0 && this.getLockTabsCountries().indexOf(c) >= 0;
    },

    getReviewVersion: function () {
        return this.reviewVersion;
    },

    getShowRetroGamesTimeDelay: function () {
        return this.showRetroGamesTimeDelay;
    },

    /** Có hiện bước nút SEARCH không (remote `showSearchGames`, cache, mặc định true). */
    getShowSearchGames: function () {
        return this.showSearchGames !== false;
    },

    /** Remote `alwaysOpenMainGame` (cache, mặc định iOS true / Android false) - xem GameUtils.shouldOpenMainGameOnly. */
    getAlwaysOpenMainGame: function () {
        return this.alwaysOpenMainGame === true;
    },

    /** Số ngày sau khi cài mới hiện tab CARDS (remote `cardsTabDelayDays`, cache, mặc định 2). */
    getCardsTabDelayDays: function () {
        var d = this.cardsTabDelayDays;
        if (typeof d !== "number" || isNaN(d)) {
            d = (typeof GameUtils.DEFAULT_CARDS_TAB_DELAY_DAYS === "number") ? GameUtils.DEFAULT_CARDS_TAB_DELAY_DAYS : 2;
        }
        return Math.max(0, d);
    },

    /** Số ngày sau khi cài mới hiện tab CASUAL (remote `casualTabDelayDays`, cache, mặc định 0). */
    getCasualTabDelayDays: function () {
        var d = this.casualTabDelayDays;
        return (typeof d === "number" && !isNaN(d)) ? Math.max(0, d) : (GameUtils.DEFAULT_CASUAL_TAB_DELAY_DAYS || 0);
    },

    /** Số ngày sau khi cài mới hiện các tab hệ máy retro (remote `retroTabDelayDays`, cache, mặc định 0). */
    getRetroTabDelayDays: function () {
        var d = this.retroTabDelayDays;
        return (typeof d === "number" && !isNaN(d)) ? Math.max(0, d) : (GameUtils.DEFAULT_RETRO_TAB_DELAY_DAYS || 0);
    },

    getAdsNetwork: function () {
        return this.adsNetwork;
    },

    getAdsType: function () {
        return this.adsType;
    },

    getFirstFreePlays: function () {
        return this.firstFreePlays;
    },

    getMinAdIntervalSeconds: function () {
        return this.minAdIntervalSeconds;
    },

    /** Cờ test: bỏ qua mọi quảng cáo thật, chỉ bắn toast mô phỏng. Xem MyGameAds.js. */
    getAdsTestMode: function () {
        return this.adsTestMode;
    },

    getNumberPressToShowAds: function () {
        return this.numberPressToShowAds;
    },

    // MỘT cờ cho cả app. Trước là hai (showBannerMenu / showBannerPlay) nhưng
    // LevelPlay chỉ có đúng một ad unit banner, hai cờ vẫn rót vào cùng một kho —
    // xem chú thích dài ở đầu BaseAds.java.
    getShowBanner: function () {
        return this.showBanner;
    },

    getRequireInternetToPlay: function () {
        return this.requireInternetToPlay;
    },

    getRomBaseUrl: function () {
        return this.romBaseUrl;
    },

    /**
     * iOS: link mở khi bấm nút của popup bắt cập nhật. Thứ tự: `forceUpdateUrlIOS`
     * (link App Store do anh đặt) -> dựng từ `appStoreIdIOS` -> `fallbackUrl` (trường
     * forceUpdateUrl chung, thường là link Google Play, chỉ để không mở chuỗi rỗng).
     * Chỉ UIUtils.showForceUpdate gọi, và chỉ khi cc.sys.os === OS_IOS.
     */
    getForceUpdateUrlForIOS: function (fallbackUrl) {
        var u = (typeof this.forceUpdateUrlIOS === "string") ? this.forceUpdateUrlIOS.trim() : "";
        if (u.length > 0) return u;
        var id = this.getAppStoreIdIOS();
        if (id.length > 0) return "https://apps.apple.com/app/id" + id;
        return fallbackUrl;
    },

    /** iOS: App Store id (số, không có chữ "id"), "" nếu chưa đặt. Dùng cho rate + cập nhật. */
    getAppStoreIdIOS: function () {
        var id = (typeof this.appStoreIdIOS === "string") ? this.appStoreIdIOS.trim() : "";
        if (id.indexOf("id") === 0) id = id.substring(2);
        return id;
    }
});

/**
 * Chỗ duy nhất quyết định config lấy từ đâu, {package} được thay bằng package name.
 *
 * Trỏ vào Cloudflare Worker, cùng tên miền với kho ROM (romBaseUrl) — một worker
 * phục vụ cả /config/ lẫn /roms/, xem cloudflare/README.md. Trước đây là repo
 * GitHub công khai "classicgame8bits/{package}", ai cũng đọc được toàn bộ tham
 * số vận hành và biết chính xác package nào đang chạy.
 *
 * Worker trả 404 khi KV chưa có key của package: RemoteConfig coi đó là tải
 * thất bại, giữ nguyên giá trị cache/mặc định chứ không xoá gì. Nghĩa là chưa
 * đẩy config lên KV thì app vẫn chạy, chỉ mất khả năng điều khiển từ xa.
 */
JsonRemoteConfig.URL_TEMPLATE = "https://games.staticbucket.workers.dev/config/{package}";

/**
 * Ép kiểu chặt: trả về null nghĩa là "không dùng được", caller sẽ giữ giá trị cũ.
 * Không được dùng Number()/Boolean() trực tiếp — Number(undefined) ra NaN và
 * Boolean("false") ra true, cả hai đều lọt qua mà không báo lỗi gì.
 */
JsonRemoteConfig.COERCE = {
    number: function (value) {
        if (typeof value === "number") {
            return isFinite(value) ? value : null;
        }
        // Config viết tay nên số có thể lỡ để dạng chuỗi ("20"); chuỗi rỗng phải loại trước
        // vì Number("") = 0, im lặng biến field thiếu thành số 0 hợp lệ.
        if (typeof value === "string" && value.trim().length > 0) {
            var num = Number(value);
            return isFinite(num) ? num : null;
        }
        return null;
    },

    bool: function (value) {
        if (typeof value === "boolean") {
            return value;
        }
        if (value === 1 || value === "1" || value === "true") return true;
        if (value === 0 || value === "0" || value === "false") return false;
        return null;
    },

    string: function (value) {
        return (typeof value === "string") ? value : null;
    },

    array: function (value) {
        // GUIs.loadNewGames() đọc thẳng .length nên phải chắc chắn là mảng.
        return Array.isArray(value) ? value : null;
    },

    /**
     * Danh sách id (tab review): mảng chuỗi ["casual","cards"] hoặc chuỗi "casual,cards".
     * Trả về CHUỖI đã chuẩn hoá để cache bằng đường string; mảng rỗng -> "" (hợp lệ,
     * nghĩa là "tắt"), sai kiểu -> null (giữ giá trị cũ).
     */
    idlist: function (value) {
        var arr;
        if (Array.isArray(value)) arr = value;
        else if (typeof value === "string") arr = value.split(",");
        else return null;
        var out = [];
        for (var i = 0; i < arr.length; i++) {
            if (typeof arr[i] !== "string") continue;
            var id = arr[i].trim().toLowerCase();
            if (id.length > 0 && out.indexOf(id) < 0) out.push(id);
        }
        return out.join(",");
    },

    /**
     * Danh sách số nguyên dương (iOS: premiumInviteDaysIOS): mảng [2, 7] hoặc chuỗi "2,7". Trả CHUỖI chuẩn hoá "2,7"
     * để cache bằng đường string; mảng rỗng -> "" (tắt), sai kiểu -> null (giữ giá trị cũ).
     */
    numlist: function (value) {
        var arr;
        if (Array.isArray(value)) arr = value;
        else if (typeof value === "string") arr = value.split(",");
        else return null;
        var out = [];
        for (var i = 0; i < arr.length; i++) {
            var n = (typeof arr[i] === "number") ? arr[i] : (typeof arr[i] === "string" && arr[i].trim() ? Number(arr[i]) : NaN);
            if (isFinite(n) && n > 0 && Math.floor(n) === n && out.indexOf(n) < 0) out.push(n);
        }
        return out.join(",");
    }
};

/**
 * Nhịp hỏi lại config khi request hỏng (mili giây). Lượt sau bước cuối thì lặp lại
 * chính bước cuối: 5s, 10s, 20s, 30s rồi mỗi phút.
 *
 * RETRY_MAX tính CẢ lượt đầu, nên 12 lượt ≈ 9 phút. Đủ dài cho người chơi mở app
 * lúc máy bay rồi bật wifi, và đủ ngắn để không có một đồng hồ chạy vặt suốt phiên.
 * Request này nhẹ (một file JSON nhỏ) và dừng ngay lượt đầu tiên thành công.
 */
JsonRemoteConfig.RETRY_STEPS = [5000, 10000, 20000, 30000, 60000];
JsonRemoteConfig.RETRY_MAX = 12;

/** JSON.parse("null") hay JSON.parse("5") vẫn thành công — phải chặn trước khi đọc field. */
JsonRemoteConfig.isPlainObject = function (data) {
    return (data !== null) && (typeof data === "object") && !Array.isArray(data);
};

/**
 * Bảng field: prop (trùng tên key trong JSON), kiểu, khoá cache, giá trị mặc định.
 * cacheKey = null nghĩa là chỉ sống trong phiên này, không lưu lại — cố ý giữ đúng như bản cũ:
 * packageName/checkClone/showNewGames chỉ đáng tin khi vừa tải được config mới. Với checkClone
 * việc không cache là fail-open có chủ ý: mất mạng thì tha, chứ không chặn oan người chơi thật.
 *
 * Dựng bằng hàm chứ không phải hằng số toàn cục vì mặc định phải được tính lúc dựng object
 * (getDefaultRetroGamesTimeDelay phụ thuộc thời điểm chạy, và GameUtils có thể chưa load xong
 * khi file này được đọc).
 */
JsonRemoteConfig.buildFields = function () {
    return [
        { prop: "packageName", type: "string", cacheKey: null, def: "" },
        { prop: "checkClone", type: "bool", cacheKey: null, def: false },
        // PHẢI cache, khác với ba field cùng nhóm ở trên. GuiSplash chốt isReview() sau đúng
        // 3.5 giây (fadeIn 1.5 + delay 2), nếu request config chưa về kịp thì reviewVersion còn
        // là null -> rơi về isReviewOffline() -> false -> người review Google thấy game thật.
        // (isReviewOffline chỉ đúng trong 7 ngày kể từ DATE_PUBLISH, mốc đó đã qua từ 2022.)
        // Cache ở đây là fail-safe: giá trị cũ chỉ kích hoạt lại được khi vẫn đúng versionCode
        // đó, nên bản build khác không bao giờ bị bật nhầm chế độ review.
        // Tắt từ xa: đặt reviewVersion = 0 trong config (không versionCode nào bằng 0).
        // Đừng đặt null — COERCE.number(null) trả null nên _applyRemote sẽ BỎ QUA field và
        // giữ nguyên giá trị đang cache, tức là tắt không ăn.
        { prop: "reviewVersion", type: "number", cacheKey: CacheKey.REVIEW_VERSION_KEY, def: null },
        // Danh sách tab được hiện ở chế độ review (và ở màn thường khi chưa mở khoá),
        // vd ["casual","cards"]. Rỗng = luồng cũ (chỉ game pixel + nút SEARCH).
        // Cache như reviewVersion và cùng lý do: màn review dựng ngay sau splash.
        // Kiểu "idlist": nhận mảng chuỗi hoặc chuỗi "a,b", lưu cache thành chuỗi.
        { prop: "reviewTabs", type: "idlist", cacheKey: CacheKey.REVIEW_TABS_KEY, def: "" },
        // 01/10 (anh chot): nguoi dung o mot so nuoc KHONG BAO GIO duoc mo them tab
        // (retro/casual), chi thay reviewTabs. "country" khong nam trong file KV ma do
        // worker gan vao tu IP (request.cf.country); "lockTabsCountries" la danh sach
        // ma nuoc trong file KV, vd ["VN"]. Mac dinh rong = khong khoa ai, nen ban app
        // nao khong khai trong config thi giu nguyen luong cu. Ca hai deu cache:
        // unlockedAll() duoc hoi ngay luc dung menu, truoc khi config ve.
        { prop: "country", type: "string", cacheKey: CacheKey.COUNTRY_KEY, def: "" },
        { prop: "lockTabsCountries", type: "idlist", cacheKey: CacheKey.LOCK_TABS_COUNTRIES_KEY, def: "" },
        { prop: "showNewGames", type: "bool", cacheKey: null, def: false },

        { prop: "showRetroGamesTimeDelay", type: "number", cacheKey: CacheKey.SHOW_RETRO_GAMES_TIME_DELAY_KEY, def: GameUtils.getDefaultRetroGamesTimeDelay() },
        // 03/12 (anh): số NGÀY sau khi cài mới hiện tab CARDS (bản app game chủ casual / không có list mở sẵn).
        // Cache như showRetroGamesTimeDelay: dải tab dựng ngay lúc vào menu, trước khi config về; mất mạng thì
        // dùng giá trị remote lấy được gần nhất, chưa từng lấy được thì mặc định trong code.
        { prop: "cardsTabDelayDays", type: "number", cacheKey: CacheKey.CARDS_TAB_DELAY_DAYS_KEY,
          def: (typeof GameUtils.DEFAULT_CARDS_TAB_DELAY_DAYS === "number") ? GameUtils.DEFAULT_CARDS_TAB_DELAY_DAYS : 2 },
        // 11/12 (anh): như cardsTabDelayDays cho tab CASUAL và các tab hệ máy retro (NES/SNES/...). Số NGÀY, mặc định 0.
        { prop: "casualTabDelayDays", type: "number", cacheKey: CacheKey.CASUAL_TAB_DELAY_DAYS_KEY,
          def: GameUtils.DEFAULT_CASUAL_TAB_DELAY_DAYS || 0 },
        { prop: "retroTabDelayDays", type: "number", cacheKey: CacheKey.RETRO_TAB_DELAY_DAYS_KEY,
          def: GameUtils.DEFAULT_RETRO_TAB_DELAY_DAYS || 0 },
        // 07/12 (anh): có hiện bước nút SEARCH GAME FILES không (bản app không có list mở sẵn, như app retro).
        // Mặc định true = như cũ. false = bỏ nút, hết delay là hiện thẳng danh sách đủ tab. Cache vì menu dựng
        // ngay lúc mở app, trước khi config về; mất mạng thì dùng giá trị remote gần nhất.
        { prop: "showSearchGames", type: "bool", cacheKey: CacheKey.SHOW_SEARCH_GAMES_KEY, def: true },
        // 11/12 (anh): bản app có game chủ (GameUtils.MAIN_GAME_SCENE) ĐANG REVIEW (nhánh review của GuiSplash) vào thẳng
        // game chủ sau splash, không qua màn review; Back trong game chủ là thoát app. Hết review: cờ không có tác dụng. Mặc định false = như cũ. Cache vì GuiSplash chốt ngay lúc hết splash,
        // có khi trước khi config về; mất mạng thì dùng giá trị remote gần nhất. Bản app không có game chủ: bỏ qua.
        // Anh 11/12/2026: mặc định iOS true (app iOS có game chủ thì KV cũng đặt true), Android false.
        { prop: "alwaysOpenMainGame", type: "bool", cacheKey: CacheKey.ALWAYS_OPEN_MAIN_GAME_KEY,
          def: cc.sys.os === cc.sys.OS_IOS },

        // Hai mặc định này trước ở GameUtils.DEFAULT_ADS_NETWORK/_TYPE. Dời về đây khi
        // MyGameAds xuống tầng CDN: GameUtils nằm trong APK nên không được đọc MyGameAds
        // lúc nạp file nữa, còn ở đây thì cả hai cùng tầng CDN và buildFields() chỉ chạy
        // lúc init, tức là sau khi cả tầng CDN đã nạp xong.
        { prop: "adsNetwork", type: "number", cacheKey: CacheKey.ADS_NETWORK_KEY, def: MyGameAds.AdsNetwork.IronSourceAds },
        { prop: "adsType", type: "number", cacheKey: CacheKey.ADS_TYPE_KEY, def: MyGameAds.AdsType.Interstitial },
        { prop: "numberPressToShowAds", type: "number", cacheKey: CacheKey.NUMBER_PRESS_TO_SHOW_ADS_KEY, def: GameUtils.DEFAULT_NUMBER_PRESS_TO_SHOW_ADS },
        // Cache: layer menu gọi showBanner ngay trong onEnter, thường trước khi
        // request config kịp về. Không cache thì lần mở app nào cũng mất banner ở
        // màn đầu — mà màn đầu là màn được xem nhiều nhất.
        // Mặc định đổi false -> true ngày 06/09/2026: máy vừa cài, chưa có cache mà
        // config về muộn thì phiên đầu tiên mất sạch banner. Muốn tắt banner thì tắt
        // từ xa bằng showBanner:false trên KV.
        { prop: "showBanner", type: "bool", cacheKey: CacheKey.SHOW_BANNER, def: true },
        { prop: "requireInternetToPlay", type: "bool", cacheKey: CacheKey.REQUIRE_INTERNET_TO_PLAY_KEY, def: GameUtils.DEFAULT_REQUIRE_INTERNET_TO_PLAY },

        // Hai van điều tiết quảng cáo lúc mở game. Cache vì màn danh sách game đọc chúng
        // ngay ở cú chạm đầu tiên, thường trước khi request config kịp về.
        { prop: "firstFreePlays", type: "number", cacheKey: CacheKey.FIRST_FREE_PLAYS_KEY, def: GameUtils.DEFAULT_FIRST_FREE_PLAYS },
        { prop: "minAdIntervalSeconds", type: "number", cacheKey: CacheKey.MIN_AD_INTERVAL_KEY, def: GameUtils.DEFAULT_MIN_AD_INTERVAL_SECONDS },

        // Chế độ test quảng cáo (xem MyGameAds.isTestMode). CỐ TÌNH không cache, cùng lý
        // do với checkClone nhưng ngược chiều: ở đây fail-CLOSED. Mất mạng, hay đã gỡ cờ
        // trên KV rồi, thì máy phải quay về quảng cáo thật ngay lần mở app kế tiếp — chứ
        // một lần lỡ tay bật mà nằm lại trong cache là máy đó im quảng cáo vĩnh viễn.
        { prop: "adsTestMode", type: "bool", cacheKey: null, def: false },

        { prop: "forceUpdate", type: "bool", cacheKey: CacheKey.FORCE_UPDATE_KEY, def: false },
        { prop: "forceUpdateContent", type: "string", cacheKey: CacheKey.FORCE_UPDATE_CONTENT_KEY, def: "" },
        { prop: "forceUpdateUrl", type: "string", cacheKey: CacheKey.FORCE_UPDATE_URL_KEY, def: "" },

        // Được cache vì RomUrlProvider cần giá trị ngay khi mở app, trước khi request config về.
        { prop: "romBaseUrl", type: "string", cacheKey: CacheKey.ROM_BASE_URL_KEY, def: "https://games.staticbucket.workers.dev" },

        // Gốc URL cho BLOB của phần game (file lẻ và mảnh), xem CdnUpdater._blobUrl.
        // Rỗng = dùng worker như manifest. Có mặt để về sau trỏ blob sang hosting
        // tĩnh (Pages / Workers Static Assets) bằng một dòng config KV, không cần
        // APK mới. Không cache: chạm ô game luôn xảy ra sau khi config đã về, và
        // một gốc sai lỡ nằm lại trong cache là mọi lượt tải hỏng tới lần mở sau.
        { prop: "blobBaseUrl", type: "string", cacheKey: null, def: "" },
        // Công tắc bộ tải native của phần game (CdnUpdater._native, jsb.cdnNative trong
        // APK từ 12/2026). false = mọi máy đi đường JS như APK cũ. Không cache: chỉ là
        // lối thoát khi native ngoài thực tế có lỗi mà chưa kịp ra APK sửa.
        { prop: "cdnNative", type: "bool", cacheKey: null, def: true },

        // Analytics. Cache vì Analytics.init() chạy ngay lúc mở app, trước khi
        // request config kịp về — không cache thì phiên đầu tiên sau mỗi lần mở
        // app luôn mất sự kiện app_open.
        //
        // analyticsKey là project API key của PostHog: loại CHỈ GHI, các trang web
        // nhúng thẳng vào HTML nên nằm trong app là bình thường. Để đây để có công
        // tắc từ xa — đặt chuỗi rỗng là tắt hẳn analytics, khỏi build lại. Mặc định
        // rỗng: chưa cấu hình thì không bắn gì cả.
        { prop: "analyticsKey", type: "string", cacheKey: CacheKey.ANALYTICS_KEY_KEY, def: "" },
        { prop: "analyticsHost", type: "string", cacheKey: CacheKey.ANALYTICS_HOST_KEY, def: "https://us.i.posthog.com" }
    ];
};

/**
 * Trường RIÊNG iOS (nhánh ios, P2 08/12/2026). Chỉ nối vào bảng khi cc.sys.os === OS_IOS
 * (xem ctor), nên Android không đọc / không cache gì thêm. Tên trường đuôi `IOS` để một
 * file config dùng chung cho cả hai nền tảng (bản thử com.app.test.portrait) không đụng
 * nhau. Mẫu config: docs/ios/KE-HOACH-IOS.md mục 8.
 *
 * - levelPlay*IOS: app key + ad unit LevelPlay của app iOS (khác Android). Cache vì AdsIOS
 *   init ngay lúc splash, trước khi config về; rỗng thì AdsIOS lấy khoá Info.plist
 *   (RGLevelPlay*). Đổi khoá chỉ ăn ở lần mở app sau (LevelPlay không init lại trong phiên).
 * - levelPlayTestSuiteIOS: bật LevelPlay Integration Test Suite. KHÔNG cache, như adsTestMode.
 * - appStoreIdIOS: App Store id (cho rate + link cập nhật).
 * - forceUpdateUrlIOS: link App Store cho popup bắt cập nhật (Android dùng forceUpdateUrl).
 * - premium*IOS (07/12): gói Premium bỏ quảng cáo, lời mời tự hiện khi về menu (src/UI/IOSPremiumUI.js):
 *   premiumAutoInviteIOS (bật / tắt tự mời), premiumInterstitialsPerInviteIOS (số interstitial đã chiếu giữa hai lần
 *   mời), premiumInvitesPerDayIOS / premiumInvitesPerWeekIOS (trần ngày / 7 ngày trượt), premiumInviteDaysIOS (ngày
 *   thứ mấy kể từ cài thì mời thêm một lần, [2, 7]), premiumDismissStreakIOS + premiumDismissCooldownDaysIOS (bị tắt X
 *   bấy nhiêu lần liên tiếp thì giãn tối thiểu bấy nhiêu ngày), premiumProductPrefixIOS (tiền tố mã sản phẩm, rỗng =
 *   "<bundle>.premium."), premiumTermsUrlIOS / premiumPrivacyUrlIOS (link dưới màn mua; privacy rỗng = trang app),
 *   premiumCloseDelaySec (08/12, KV đúng tên này: số giây nút X màn mua hiện trễ khi màn TỰ HIỆN; 0 = hiện ngay; review
 *   và phiên mở app đầu luôn 0 — IOSPremiumPopup.closeDelay).
 */
JsonRemoteConfig.buildFieldsIOS = function () {
    return [
        { prop: "levelPlayAppKeyIOS", type: "string", cacheKey: CacheKey.LEVELPLAY_APP_KEY_IOS_KEY, def: "" },
        { prop: "levelPlayInterstitialIdIOS", type: "string", cacheKey: CacheKey.LEVELPLAY_INTERSTITIAL_IOS_KEY, def: "" },
        { prop: "levelPlayRewardedIdIOS", type: "string", cacheKey: CacheKey.LEVELPLAY_REWARDED_IOS_KEY, def: "" },
        { prop: "levelPlayBannerIdIOS", type: "string", cacheKey: CacheKey.LEVELPLAY_BANNER_IOS_KEY, def: "" },
        { prop: "levelPlayTestSuiteIOS", type: "bool", cacheKey: null, def: false },
        { prop: "appStoreIdIOS", type: "string", cacheKey: CacheKey.APP_STORE_ID_IOS_KEY, def: "" },
        { prop: "forceUpdateUrlIOS", type: "string", cacheKey: CacheKey.FORCE_UPDATE_URL_IOS_KEY, def: "" },
        { prop: "premiumAutoInviteIOS", type: "bool", cacheKey: CacheKey.PREMIUM_AUTO_INVITE_IOS_KEY, def: true },
        { prop: "premiumInterstitialsPerInviteIOS", type: "number", cacheKey: CacheKey.PREMIUM_INTERSTITIALS_PER_INVITE_IOS_KEY, def: 3 },
        { prop: "premiumInvitesPerDayIOS", type: "number", cacheKey: CacheKey.PREMIUM_INVITES_PER_DAY_IOS_KEY, def: 1 },
        { prop: "premiumInvitesPerWeekIOS", type: "number", cacheKey: CacheKey.PREMIUM_INVITES_PER_WEEK_IOS_KEY, def: 3 },
        { prop: "premiumInviteDaysIOS", type: "numlist", cacheKey: CacheKey.PREMIUM_INVITE_DAYS_IOS_KEY, def: "2,7" },
        { prop: "premiumDismissStreakIOS", type: "number", cacheKey: CacheKey.PREMIUM_DISMISS_STREAK_IOS_KEY, def: 3 },
        { prop: "premiumDismissCooldownDaysIOS", type: "number", cacheKey: CacheKey.PREMIUM_DISMISS_COOLDOWN_IOS_KEY, def: 3 },
        { prop: "premiumProductPrefixIOS", type: "string", cacheKey: CacheKey.PREMIUM_PRODUCT_PREFIX_IOS_KEY, def: "" },
        { prop: "premiumTermsUrlIOS", type: "string", cacheKey: CacheKey.PREMIUM_TERMS_URL_IOS_KEY,
          def: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" },
        { prop: "premiumPrivacyUrlIOS", type: "string", cacheKey: CacheKey.PREMIUM_PRIVACY_URL_IOS_KEY, def: "" },
        { prop: "premiumCloseDelaySec", type: "number", cacheKey: CacheKey.PREMIUM_CLOSE_DELAY_SEC_KEY, def: 0 },
        // 10/12 (chép từ Retro Console, App Review 2.5.18): link trang báo quảng cáo xấu — Settings Thư viện dòng
        // "Report an Ad"; rỗng = ẩn dòng. Bản LITE đặt cố định ở LiteConfig.js.
        { prop: "reportAdUrlIOS", type: "string", cacheKey: CacheKey.REPORT_AD_URL_IOS_KEY, def: "" }
    ];
};

JsonRemoteConfig.getInstance = function () {
    if (this.instance == null) {
        this.instance = new JsonRemoteConfig();
    }
    return this.instance;
};
