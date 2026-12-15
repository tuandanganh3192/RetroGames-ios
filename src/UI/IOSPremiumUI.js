/* =========================================================================================================================
 * PREMIUM iOS — phần giao diện (nhánh ios, 07/12/2026). Lõi mua / quyền / chặn quảng cáo: IOSPremium (src/Ads/MyGameAds.js)
 * + native (premium/RGPremiumStore.swift, AdsIOS). File này CHỈ chạy trên iPhone: mọi cửa vào (attachPortalButton,
 * onMenuEnter, onMenuReturn, menuRows, open, debug) đều hỏi IOSPremiumUI.active() trước; Android / web nạp file này
 * nhưng không dựng gì, không ghi localStorage, không gọi native.
 *
 *  1. Nút GO PREMIUM (IOSPremiumButton, 08/12 thay viên NO ADS): ảnh res/ios_lib/btn_go_premium.webp (khuôn dải dưới
 *     paywall_B2). Portal góc trên trái đối xứng nút ≡ (attachPortalButton, cùng tâm dọc, cùng lề, đã tính vùng an toàn
 *     vì đọc toạ độ nút ≡); Thư viện iOS (src/UI/IOSLibraryUI.js) gắn cạnh "?" bằng IOSPremiumUI.attachButton(parent,
 *     x, y, z, scale). Thở 1,00 -> 1,06 -> 1,00 / 1,6 s, vệt sáng quét TRONG hình nút mỗi 4 s (ClippingNode khuôn =
 *     chính ảnh nút + alphaThreshold), sao lấp lánh quanh nút, bấm nảy. Đã Premium thì ẩn.
 *  2. Màn mua (IOSPremiumPopup, 08/12 theo khuôn kit/ref/pay1.png): màn đầy, robot + 4 quyền lợi, ruy băng, 3 thẻ gói
 *     giá TO lấy từ IOSPremium.getProducts (chưa có giá: "…" + CTA khoá), gói năm chọn sẵn, dùng thử CHỈ khi
 *     yearly.hasTrial === true, Restore | Terms | Privacy. Đóng bằng X: màn thu nhỏ bay theo đường cong về nút GO PREMIUM
 *     đang hiện, tới nơi nút nảy + loé. X trễ premiumCloseDelaySec giây (mặc định 0) chỉ khi màn tự hiện (vòng đếm
 *     ngược ProgressTimer), review / phiên đầu = 0.
 *  3. Lời mời tự hiện khi về menu (onMenuReturn / onMenuEnter -> _check): luật ở _decide, ngưỡng từ remote config
 *     (trường *IOS, RemoteConfig.buildFieldsIOS), trạng thái ở localStorage PREMIUM_INVITE_STATE_IOS.
 *  4. Móc test: IOSPremiumUI.debug("help").
 *
 * Ảnh: bộ kit Thư viện (res/ios_lib, RGL trong IOSLibraryUI.js nạp sau file này — chỉ dùng lúc chạy). Số đo gom ở
 * IOSPremiumUI.CFG.BTN / CFG.PAY (px khuôn pay1).
 * ES5 thuần (JSB): không let / const / arrow / class.
 * ======================================================================================================================= */

if (typeof GuiId !== "undefined" && GuiId.POPUP_PREMIUM_IOS === undefined) GuiId.POPUP_PREMIUM_IOS = 70;

var IOSPremiumUI = {
    // ⚠ CHẾ ĐỘ THỬ "giả user thường" (anh 09/12): true = Settings có dòng [TEST] bật / tắt (chỉ Simulator / TestFlight).
    // PHẢI ĐẶT false TRƯỚC KHI NỘP APP REVIEW (máy reviewer cũng là sandbox -> vẫn thấy dòng [TEST]). Xem docs checklist nộp.
    TEST_FREE_SWITCH: false,   // Retro Console ban full: TAT truoc khi nop review (anh 09/12)

    CFG: {
        BTN: {
            FILE: "res/ios_lib/btn_go_premium.webp",  // 608 x 151, thân 600 x 144 (icon AD gạch + chữ vẽ sẵn)
            BODY_W: 600,
            SPARK_FILE: "res/portrait/rp_spark.webp", // sao bốn cánh trắng 64
            SHINE_FILE: "res/portrait/rp_shine.webp", // dải sáng 256 x 64
            W: 300, H: 72,                            // thân nút trên portal (đv màn 1080); Thư viện gắn kèm scale
            SLOP: 16,                                 // vùng chạm rộng thêm mỗi phía
            MARGIN_X: 40,                             // portal: mép trái nút cách mép trái màn (= lề phải nút ≡)
            Z: 4,
            BREATH: 1.06, BREATH_T: 1.6,
            SHINE_EVERY: 4.0, SHINE_T: 0.7, SHINE_W: 56, SHINE_ROT: 20, SHINE_A: 210, SHINE_DELAY: 1.2,
            ALPHA_THRESHOLD: 0.5,
            // sao: [x, y (tâm nút = 0), cỡ, trễ trong chu kỳ]
            SPARKS: [[-158, 30, 0.36, 0.0], [156, -24, 0.30, 0.8], [98, 40, 0.24, 1.5], [-104, -38, 0.22, 2.0]],
            SPARK_PERIOD: 2.6, SPARK_COLOR: cc.color(255, 236, 170),
            NEXT_TO_GAP: 20                           // gắn cạnh nút khác (attachButtonNextTo): khoảng hở
        },
        // Portal (anh 08/12, mockup premium_btn_sheet2 ô 1): nút to robot ló + "GO PREMIUM" / thanh đỏ "NO ADS" trong nút.
        // Ảnh 720 x 281 (Codex, nền trong suốt) = cả robot + viên. Cao thật = vừa khoảng giữa vùng an toàn trên và đỉnh
        // tiêu đề (attachPortalButton), tối đa H. Thư viện iOS vẫn dùng BTN (viên cũ).
        BTN_BIG: {
            FILE: "res/ios_lib/btn_go_premium_big.webp",
            BODY_W: 720,
            SPARK_FILE: "res/portrait/rp_spark.webp",
            SHINE_FILE: "res/portrait/rp_shine.webp",
            W: 540, H: 211,
            SLOP: 12,
            MARGIN_X: 34,
            TITLE_GAP: 8,                             // đáy nút cách đỉnh tiêu đề
            TOP_SAFE: 0.55,                           // đỉnh nút = 0,55 x vùng an toàn trên (ngang đảo, né góc bo)
            ISLAND_L: 0.33,                           // mép phải nút <= 0,33 bề ngang màn (trái Dynamic Island)
            PILL_DY: 0.14,                            // tâm viên vàng thấp hơn tâm ảnh 0,14 H (đầu robot nhô trên; đo ảnh 85..275 / 281)
            Z: 4,
            BREATH: 1.035, BREATH_T: 1.8,
            SHINE_EVERY: 3.6, SHINE_T: 0.8, SHINE_W: 70, SHINE_ROT: 20, SHINE_A: 200, SHINE_DELAY: 1.0,
            ALPHA_THRESHOLD: 0.5,
            SPARKS: [[236, 58, 0.42, 0.0], [-40, 96, 0.30, 0.9], [250, -60, 0.28, 1.6], [120, 70, 0.24, 2.1]],
            SPARK_PERIOD: 2.6, SPARK_COLOR: cc.color(255, 236, 170)
        },
        // Màn mua: px ảnh khuôn pay1 (màn x 0..386, y 66..852), đổi bằng RGL.frame(RGL.FR.PAY) neo tâm màn.
        PAY: {
            PRICE_WAIT_MS: 8000,                      // chưa có giá sau chừng này -> TRY AGAIN
            X_CX: 347.5, X_CY: 130.5, X_SIZE: 35,
            TITLE_W: 272, TITLE_BOTTOM: 188, SUB_Y: 200, SUB_CAP: 11,
            ROBOT_W: 151, ROBOT_CX: 100, ROBOT_CY: 326,           // robot 85 % khuôn (178 px); tâm = tâm vùng robot khuôn (5..200 x 225..400)
            // cột quyền lợi: khuôn ô tích tâm x 215, chữ từ x 249; chữ đậm 1,2x cần ~136 px -> cả cột lùi trái 4-5 px (<= 1,4 % W)
            CHECK_X: 211, CHECK: 27, TEXT_X: 244,
            BEN_Y: [242, 285.5, 329, 374.5], BEN_CAP: 12, BEN_PITCH: 16,   // chữ hoa 12 px = 1,2x khuôn (10 px)
            RIBBON_W: 312, RIBBON_Y: 438,
            // monthly cx 184.7 (anh 08/12 "2 nút đầu cách thưa, 2 và 3 sát nhau"): đo Simulator khung thấy được hở 34 / 26 px -> đều
            // yearly (anh 08/12 "3 day trial sát icon tick"): đo Simulator iPhone 15 (px, 3,375 px / đv): đáy icon lịch 1515 ..
            // viền trong đáy khung 1896; khe icon-tên 20 / tên-giá 26 / giá-kỳ 18 / kỳ-dùng thử 18 / dùng thử-tick 28 / tick-đáy 28
            // (bản cũ: dùng thử chạm tick)
            PLANS: [
                { plan: "weekly", cx: 67.5, cy: 578.5, w: 109, h: 175, nameY: 557, priceY: 588, perY: 615, radioY: 638 },
                { plan: "monthly", cx: 184.7, cy: 578.5, w: 112, h: 175, nameY: 557, priceY: 588, perY: 615, radioY: 638 },
                { plan: "yearly", cx: 310.5, cy: 571, w: 123, h: 192, nameY: 550.5, priceY: 580, perY: 600.2, trialY: 616.4, radioY: 642.4 }
            ],
            // PRICE_MAX_W: giá dài (vd "1.299.000đ", "CHF 34.99") tự thu trong 80 % bề ngang thẻ (anh 08/12: không tràn khung)
            PRICE_MAX_W: 0.8,
            NAME_CAP: 12, PRICE_CAP: 21, PER_CAP: 8, RADIO: 24, RADIO_ON: 26,
            TRIAL_Y: 683, TRIAL_CAP: 8.6,
            CTA_W: 350, CTA_H: 50, CTA_Y: 733, CTA_CAP: 15,
            RENEW_Y: 778, RENEW_CAP: 8.4,
            FOOT_Y: 806, FOOT_CAP: 8.2, FOOT_X: [82.5, 202, 311], FOOT_BAR: [148.5, 255],   // đo pay1: chữ 32..133 / 166..238 / 272..350
            TEXT: {
                // 08/12 (anh): "retro premium" dễ hiểu nhầm chỉ bỏ QC game retro -> nhấn mạnh TẤT CẢ game (Retro, Casual, Card)
                SUB: "No ads in ALL games.",
                BENEFITS: ["No ads in Retro, Casual & Card", "Save State without waiting", "Load State instantly",
                           "Reset & replay freely"],
                // ngắt dòng đúng khuôn pay1 (dùng khi từng dòng vừa cột, không thì tự ngắt)
                BEN_LINES: [["No ads in Retro,", "Casual & Card"], ["Save State", "without waiting"], ["Load State", "instantly"],
                            ["Reset &", "replay freely"]],
                NAME: { weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" },
                PER: { weekly: "per week", monthly: "per month", yearly: "per year" },
                TRIAL_SHORT: "{d}-day free trial",
                TRIAL_LINE: "{d}-day free trial, then {p}/year",
                PER_WEEK: " (only {w}/week)",
                BILLED: { weekly: "{p} billed every week", monthly: "{p} billed every month", yearly: "{p} billed every year" },
                BUY: "CONTINUE", LOADING: "LOADING…", RETRY: "TRY AGAIN", BUSY: "PLEASE WAIT…", NO_PRICE: "…",
                RENEW: "Auto-renews. Cancel anytime in Settings.",
                RESTORE: "Restore Purchases", TERMS: "Terms of Use", PRIVACY: "Privacy Policy"
            }
        },
        FLY: { T: 0.5, END_W: 1.3 },                  // thẻ bay về: thời gian, bề ngang cuối = END_W x bề ngang nút
        POP: {                                        // thông báo (toast) của mua / khôi phục
            TEXT: {
                OK_BUY: "Premium is active. Enjoy playing without ads!",
                OK_RESTORE: "Purchases restored. Premium is active!",
                NOTHING: "No previous purchases were found.",
                FAIL: "Something went wrong. Please try again.",
                PRICES_FAIL: "Couldn't load prices. Check your connection and try again.",
                NO_NET: "No internet connection. Connect and tap TRY AGAIN."
            }
        },
        MENU: { EXTRA_W: 130, SUB: 27, SUB_GAP: 12,    // bảng menu ≡ thêm dòng Premium: rộng thêm; dòng phụ
                ICON_FILE: "res/ios_lib/ic_menu_crown.webp" },   // icon dòng Premium: vương miện vàng (nổi bật, giữ màu);
                                                                 // dòng Restore / Manage: icon nét "upd" như các dòng khác
        INVITE: { OPEN_DELAY_MS: 2500, RETURN_DELAY_MS: 1500, LATE_MS: 4000, KEEP: 12 }
    },

    /** Mặc định an toàn khi config chưa về / thiếu trường (khớp `def` trong RemoteConfig.buildFieldsIOS). */
    DEF: {
        premiumAutoInviteIOS: true,
        premiumInterstitialsPerInviteIOS: 3,
        premiumInvitesPerDayIOS: 1,
        premiumInvitesPerWeekIOS: 3,
        premiumInviteDaysIOS: "2,7",
        premiumDismissStreakIOS: 3,
        premiumDismissCooldownDaysIOS: 3,
        premiumProductPrefixIOS: "",
        premiumTermsUrlIOS: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
        premiumPrivacyUrlIOS: "",
        premiumCloseDelaySec: 0
    },

    STATE_KEY: "PREMIUM_INVITE_STATE_IOS",
    DAY_MS: 86400000,
    WAIT_ORDER: null,          // [NEW_GAME, RATE, PREMIUM] — dựng ở _init (GuiId có sẵn lúc đó)

    _inited: false,
    _state: null,
    _buttons: [],
    _popup: null,
    _visit: 0,                 // lượt về menu hiện tại
    _visitPopup: false,        // lượt này đã hiện NEW GAME / RATE
    _menuGuis: 0,              // số GUI menu đã dựng trong phiên (lần đầu = mở app)
    _sentPrefix: null,
    _waitQ: [],
    _ownQueue: false,

    /** Chỉ iPhone thật / Simulator (cc.sys.isNative + OS_IOS) và có lõi IOSPremium. */
    active: function () {
        if (typeof RGL !== "undefined" && RGL.webMock()) return typeof IOSPremium !== "undefined";   // trang thử web
        return typeof MyGameAds !== "undefined" && MyGameAds._isIOS && MyGameAds._isIOS() &&
               typeof IOSPremium !== "undefined";
    },

    log: function (s) { cc.log("IOSPremiumUI: " + s); },

    /* == Khởi động (lười: lần đầu có cửa vào gọi) ======================================================================= */

    _init: function () {
        if (this._inited || !this.active()) return;
        this._inited = true;
        var self = this;
        this.WAIT_ORDER = [GuiId.POPUP_NEW_GAME, GuiId.POPUP_RATE_APP, GuiId.POPUP_PREMIUM_IOS];
        var st = this._load();
        st.sessions = (st.sessions | 0) + 1;
        this._save();
        this.log("init: phien thu " + st.sessions + ", ngay " + this._dayIndex(Date.now()) + " tu luc cai");
        this.applyConfig();
        IOSPremium.addListener(function (s) { self._onPremiumState(s); });
        IOSPremium.setDebugAllowed(this.TEST_FREE_SWITCH);                // native tự gác môi trường thử
        this._hookGuiMgr();
    },

    /** Remote config vừa về (RemoteConfig gọi, chỉ iOS) hoặc trước khi hỏi giá: đẩy tiền tố mã sản phẩm xuống native. */
    applyConfig: function () {
        if (!this.active()) return;
        var p = String(this.cfg("premiumProductPrefixIOS") || "");
        if (p === this._sentPrefix || (p === "" && this._sentPrefix === null)) return;
        this._sentPrefix = p;
        this.log("setProductPrefix('" + p + "')");
        IOSPremium.setProductPrefix(p);
    },

    onConfig: function () {
        if (!this.active()) return;
        this._init();
        this.applyConfig();
    },

    /** Trường config iOS; thiếu / sai kiểu thì lấy DEF. */
    cfg: function (name) {
        var v;
        try { v = JsonRemoteConfig.getInstance()[name]; } catch (e) { v = undefined; }
        var d = this.DEF[name];
        if (v === undefined || v === null || typeof v !== typeof d) return d;
        if (typeof d === "number" && !isFinite(v)) return d;
        return v;
    },

    _inviteDays: function () {
        var s = String(this.cfg("premiumInviteDaysIOS") || ""), out = [], parts = s.split(",");
        for (var i = 0; i < parts.length; i++) {
            var n = parseInt(parts[i], 10);
            if (n > 0 && out.indexOf(n) < 0) out.push(n);
        }
        return out;
    },

    /* == Trạng thái lời mời (localStorage PREMIUM_INVITE_STATE_IOS, chuỗi JSON) ======================================== */

    _load: function () {
        if (this._state) return this._state;
        var st = null;
        try { st = JSON.parse(CacheUtils.getStringFromKey(this.STATE_KEY, "") || "null"); } catch (e) { st = null; }
        if (!st || typeof st !== "object") {
            var inst = 0;
            try { inst = CacheUtils.getNumberFromKey(CacheKey.DATE_INSTALLED_KEY, 0); } catch (e2) { inst = 0; }
            if (!(inst > 0)) inst = Date.now();
            st = { v: 1, install: inst, sessions: 0, invites: [], lastInvite: 0, streak: 0 };
        }
        if (!(st.install > 0)) st.install = Date.now();
        if (!(st.invites instanceof Array)) st.invites = [];
        st.streak = st.streak | 0;
        st.lastInvite = +st.lastInvite || 0;
        this._state = st;
        return st;
    },

    _save: function () {
        if (!this._state) return;
        CacheUtils.setStringFromKey(this.STATE_KEY, JSON.stringify(this._state));
    },

    _midnight: function (ms) {
        var d = new Date(ms);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    },

    /** Ngày thứ mấy kể từ ngày cài (ngày cài = 1), theo lịch máy. */
    _dayIndex: function (now) {
        var st = this._load();
        return Math.round((this._midnight(now) - this._midnight(st.install)) / this.DAY_MS) + 1;
    },

    _sameDay: function (a, b) { return a > 0 && b > 0 && this._midnight(a) === this._midnight(b); },

    /* == Luật lời mời ================================================================================================== */

    /**
     * Xét có mời không. reason: "open" (mở app, menu dựng lần đầu) | "native" / "js" (thoát game về menu) | "debug".
     * Trả { ok, why }. Không ghi gì.
     */
    _decide: function (reason) {
        var now = Date.now(), st = this._load(), DAY = this.DAY_MS, i;
        if (!this.cfg("premiumAutoInviteIOS")) return { ok: false, why: "premiumAutoInviteIOS = false" };
        if (!IOSPremium.isSupported()) return { ok: false, why: "may khong ban Premium (isSupported = false)" };
        if (IOSPremium.isPremium()) return { ok: false, why: "da Premium" };
        if (st.sessions <= 1) return { ok: false, why: "phien mo app dau tien" };
        // anh 15/12: mất mạng thì màn mua không có giá (StoreKit) -> không mời; chưa tìm game thì chưa thấy game nào -> chưa mời
        if (!NativeUtils.hasInternetConnection()) return { ok: false, why: "mat mang" };
        if (this._beforeSearch()) return { ok: false, why: "chua tim game (man TAP TO SEARCH / dang tim)" };

        var day = this._dayIndex(now), days = this._inviteDays(), invitedToday = this._sameDay(st.lastInvite, now);
        var n = Math.max(1, this.cfg("premiumInterstitialsPerInviteIOS") | 0), ads = IOSPremium.getInterstitialCount();
        var byDay = days.indexOf(day) >= 0 && !invitedToday;
        var byAds = reason !== "open" && ads >= n;
        if (!byDay && !byAds) {
            return { ok: false, why: "chua du dieu kien (interstitial " + ads + "/" + n + ", ngay " + day +
                     (days.length ? " / ngay moi [" + days.join(",") + "]" : "") + (invitedToday ? ", hom nay da moi" : "") + ")" };
        }

        var perDay = this.cfg("premiumInvitesPerDayIOS") | 0, perWeek = this.cfg("premiumInvitesPerWeekIOS") | 0;
        var today = 0, week = 0;
        for (i = 0; i < st.invites.length; i++) {
            var t = st.invites[i];
            if (this._sameDay(t, now)) today++;
            if (now - t < 7 * DAY) week++;
        }
        if (today >= perDay) return { ok: false, why: "cap ngay " + today + "/" + perDay };
        if (week >= perWeek) return { ok: false, why: "cap tuan (7 ngay truot) " + week + "/" + perWeek };
        var streakN = this.cfg("premiumDismissStreakIOS") | 0, cool = this.cfg("premiumDismissCooldownDaysIOS");
        if (streakN > 0 && st.streak >= streakN && now - st.lastInvite < cool * DAY) {
            return { ok: false, why: "bi tat X " + st.streak + " lan lien tiep -> gian " + cool + " ngay (con " +
                     ((cool * DAY - (now - st.lastInvite)) / 3600000).toFixed(1) + " gio)" };
        }
        return { ok: true, why: (byDay ? "ngay thu " + day + " (chua moi hom nay)" : "") + (byDay && byAds ? " + " : "") +
                 (byAds ? "da chieu " + ads + "/" + n + " interstitial" : "") };
    },

    /* == Về menu ======================================================================================================= */

    /** GuiRetroGamesPortrait.onEnter (chỉ iOS): lần đầu mỗi GUI = dựng menu; GUI đầu tiên trong phiên = mở app. */
    onMenuEnter: function (gui) {
        if (!this.active() || !gui) return;
        this._init();
        if (!gui._iosPremEntered) {
            gui._iosPremEntered = true;
            this._menuGuis++;
            if (this._menuGuis === 1) this._startVisit("open", this.CFG.INVITE.OPEN_DELAY_MS);
            return;                                  // dựng lại menu (đổi theme...) không phải về menu
        }
        this._startVisit("js", this.CFG.INVITE.RETURN_DELAY_MS);   // replaceScene từ game JS (casual / bài) về
    },

    /** GuiRetroGames.backToGameMenu (chỉ iOS): thoát game giả lập về menu. */
    onMenuReturn: function (kind) {
        if (!this.active()) return;
        this._init();
        this._startVisit(kind || "native", this.CFG.INVITE.RETURN_DELAY_MS);
    },

    _startVisit: function (reason, delay) {
        var self = this, id = ++this._visit, at = Date.now();
        this._visitPopup = false;
        setTimeout(function () { self._check(reason, id, at, delay); }, delay);
    },

    /** Menu thường chưa qua bước tìm game (nút TAP TO SEARCH / đang tìm / chưa bấm tìm). Menu review, Thư viện: không tính. */
    _beforeSearch: function () {
        var s = (typeof gv !== "undefined" && gv.guiMgr) ? gv.guiMgr.getGuiById(GuiId.START) : null, g = s && s.guiRetroGames;
        if (!g || g.reviewMode) return false;
        try {
            if (g.panelSearching && g.panelSearching.isVisible()) return true;
            if (g.btnSearch && g.btnSearch.isVisible()) return true;
            if (typeof g.reviewTabs === "function" && g.reviewTabs().length) return false;
            return typeof g.isSearchedGames === "function" && !g.isSearchedGames();
        } catch (e) { return false; }
    },

    _menuGui: function () {
        if (typeof gv === "undefined" || !gv.guiMgr) return null;
        var g = gv.guiMgr.getGuiById(GuiId.CASUAL_GAMES);
        if (!g && GuiId.IOS_LIBRARY !== undefined) g = gv.guiMgr.getGuiById(GuiId.IOS_LIBRARY);   // Thư viện iOS (review)
        if (!g) {
            var s = gv.guiMgr.getGuiById(GuiId.START);
            g = s && s.guiRetroGames;
        }
        return g || null;
    },

    _check: function (reason, id, at, delay) {
        var tag = "loi moi [" + reason + "]: ";
        if (id !== this._visit) { this.log(tag + "bo (da co luot ve menu moi hon)"); return; }
        if (delay > 0 && Date.now() - at > delay + this.CFG.INVITE.LATE_MS) {
            this.log(tag + "KHONG - hen gio no muon " + (Date.now() - at) + " ms (dang trong game?)");
            return;
        }
        var gui = this._menuGui();
        if (!gui || !gui.isRunning || !gui.isRunning() ||
            (typeof gv !== "undefined" && gv.mainScene && cc.director.getRunningScene() !== gv.mainScene)) {
            this.log(tag + "KHONG - menu khong dang hien");
            return;
        }
        if (this._visitPopup) { this.log(tag + "KHONG - lan ve menu nay da hien NEW GAME / RATE"); return; }
        if (this._popup) { this.log(tag + "KHONG - man mua dang mo"); return; }
        if (this._waitOpen() || this._layerBusy()) { this.log(tag + "KHONG - dang co popup khac"); return; }
        var d = this._decide(reason);
        this.log(tag + (d.ok ? "CO - " : "KHONG - ") + d.why);
        if (!d.ok) return;
        if (gui.rpMenu && gui.rpCloseMenu) gui.rpCloseMenu(true);
        var st = this._load(), now = Date.now();
        st.invites.push(now);
        while (st.invites.length > this.CFG.INVITE.KEEP) st.invites.shift();
        st.lastInvite = now;
        this._save();
        IOSPremium.resetInterstitialCount();
        this.open("invite");
    },

    _layerBusy: function () {
        try {
            var l1 = gv.layerMgr.getLayerByIndex(LayerId.LAYER_POPUP), l2 = gv.layerMgr.getLayerByIndex(LayerId.LAYER_POPUP_ONE_BY_ONE);
            return (l1 && l1.getChildrenCount() > 0) || (l2 && l2.getChildrenCount() > 0);
        } catch (e) { return false; }
    },

    /* == Hàng chờ popup menu (NEW GAME -> RATE -> PREMIUM, mỗi lúc một cái) =========================================== */

    _isWait: function (guiId) { return this.WAIT_ORDER && this.WAIT_ORDER.indexOf(guiId) >= 0; },

    _waitOpen: function () {
        var mgr = gv.guiMgr, L = mgr._listGui || {};
        for (var i = 0; i < this.WAIT_ORDER.length; i++) {
            var g = L[this.WAIT_ORDER[i]];
            if (g && g.getParent && g.getParent()) return true;
        }
        return false;
    },

    /**
     * Bọc gv.guiMgr (instance, chỉ iOS): ghi nhận NEW GAME / RATE hiện trong lượt về menu, và xếp hàng popup menu.
     * Nhánh đã có hàng chờ WAIT_POPUP_IDS trong UIMgr (main 287c1782) thì chỉ thêm PREMIUM vào hàng của nó; nhánh chưa
     * có thì dùng hàng chờ riêng ở đây (cùng luật: popup mời đang mở thì cái đến sau đợi, cùng loại đã đợi thì bỏ).
     */
    _hookGuiMgr: function () {
        var self = this, mgr = (typeof gv !== "undefined") ? gv.guiMgr : null;
        if (!mgr || mgr._iosPremHooked) return;
        mgr._iosPremHooked = true;
        var origAdd = mgr.addGui, origRemove = mgr.removeGuiInList;
        if (mgr.WAIT_POPUP_IDS) {
            if (mgr.WAIT_POPUP_IDS.indexOf(GuiId.POPUP_PREMIUM_IOS) < 0)
                mgr.WAIT_POPUP_IDS = mgr.WAIT_POPUP_IDS.concat([GuiId.POPUP_PREMIUM_IOS]);   // mảng riêng của instance
        } else {
            this._ownQueue = true;
        }
        mgr.addGui = function (gui, guiId, layerId) {
            if (guiId === GuiId.POPUP_NEW_GAME || guiId === GuiId.POPUP_RATE_APP) self._visitPopup = true;
            if (self._ownQueue && self._isWait(guiId) && self._waitOpen()) {
                for (var i = 0; i < self._waitQ.length; i++) {
                    if (self._waitQ[i].guiId === guiId) return;      // cùng loại đã chờ sẵn: bỏ cái mới
                }
                gui.retain();
                self._waitQ.push({ gui: gui, guiId: guiId, layerId: layerId });
                self._waitQ.sort(function (a, b) { return self.WAIT_ORDER.indexOf(a.guiId) - self.WAIT_ORDER.indexOf(b.guiId); });
                self.log("xep hang popup " + guiId + " (dang co popup moi khac)");
                return;
            }
            return origAdd.call(this, gui, guiId, layerId);
        };
        mgr.removeGuiInList = function (guiId) {
            origRemove.call(this, guiId);
            if (self._ownQueue && self._isWait(guiId) && self._waitQ.length > 0) {
                setTimeout(function () {
                    if (!self._waitQ.length || self._waitOpen()) return;
                    var next = self._waitQ.shift();
                    mgr.addGui(next.gui, next.guiId, next.layerId);
                    next.gui.release();
                }, 0);
            }
        };
    },

    /* == Nút GO PREMIUM ================================================================================================= */

    /** Portal dọc: góc trên trái, đối xứng nút ≡ (gui.rpMenuBtn) qua trục giữa màn. */
    attachPortalButton: function (gui) {
        if (!this.active() || !gui || !gui.rpMenuBtn) return null;
        this._init();
        var menu = gui.rpMenuBtn, parent = menu.getParent(), B = this.CFG.BTN_BIG;
        if (gui._iosPremBtn && gui._iosPremBtn.getParent()) {                       // dựng đầu trang lần hai
            if (gui._iosPremCy !== undefined) menu.setPositionY(gui._iosPremCy);    // nút ≡ mới dựng lại: cùng hàng
            return gui._iosPremBtn;
        }
        if (!parent) return null;
        // Khoảng cho nút (toạ độ parent = khung tiêu đề): góc trên trái NGANG Dynamic Island (phần màn trống bên trái đảo):
        // đỉnh = TOP_SAFE x vùng an toàn trên (tránh góc bo màn), đáy = đỉnh tiêu đề + TITLE_GAP; ngang tới ISLAND_L x màn
        // (mép trái đảo / tai thỏ ~0,34 W). Dưới đảo tới tiêu đề quá thấp (Simulator iPhone 15: nút chỉ ~100 đv, chạm chữ).
        var Hh = gui.RP_HEADER_H || parent.getContentSize().height, sTop = gui.rpSafeTop || 0;
        var top = Hh - Math.round(sTop * B.TOP_SAFE);
        var bottom = (Hh - gui.RP_LOGO_Y + (gui.RP_TITLE_H || 0) / 2) + B.TITLE_GAP;
        var d = menu.getContentSize().width;
        var x = Math.max(B.MARGIN_X, (menu.getPositionX() + d / 2 - parent.getContentSize().width) * -1);   // lề = lề nút ≡
        var room = top - bottom, maxW = parent.getContentSize().width * B.ISLAND_L - x;
        var k = room > 0 ? Math.min(1, room / B.H, maxW / B.W) : 0.6;
        var cy = room > 0 ? top - B.H * k / 2 : menu.getPositionY();
        this.log("nut GO PREMIUM lon: room " + Math.round(room) + " k " + k.toFixed(2));
        // nút ≡ lên cùng tâm dọc với GO PREMIUM (anh 10/12 "btn menu nên thẳng btn go premium cho cân đối"); giữ khi nút
        // mua ẩn (màn tìm game / ruy băng Premium) cho đầu trang không nhảy. Bảng menu neo theo góc nút nên đi theo.
        if (room > 0) {
            gui._iosPremCy = cy - B.H * k * B.PILL_DY;          // tâm viên vàng (không tính đầu robot)
            menu.setPositionY(gui._iosPremCy);
        }
        gui._iosPremBtn = this.attachButton(parent, x + B.W * k / 2, cy, B.Z, k, B);
        if (gui._iosPremBtn && gui.rpSyncPremHold) gui.rpSyncPremHold();
        return gui._iosPremBtn;
    },

    /**
     * Gắn nút GO PREMIUM vào `parent` tại tâm (x, y) toạ độ parent. Màn thư viện / review có nút "?" trên thanh trên: gọi
     * attachButtonNextTo(nútHỏi, "left" | "right"). Trả node nút hoặc null (Android / máy không bán Premium).
     */
    attachButton: function (parent, x, y, z, scale, cfg) {
        if (!this.active() || !parent) return null;
        this._init();
        if (!IOSPremium.isSupported()) { this.log("khong gan nut GO PREMIUM: isSupported = false"); return null; }
        var b = new IOSPremiumButton(cfg);
        b.setPosition(x, y);
        if (scale && scale !== 1) b.setScale(scale);
        parent.addChild(b, z === undefined ? this.CFG.BTN.Z : z);
        b.syncPremium();
        return b;
    },

    /** Gắn cạnh nút `other` (cùng cha, cùng tâm dọc) về phía `side`. */
    attachButtonNextTo: function (other, side, z) {
        if (!this.active() || !other || !other.getParent()) return null;
        var B = this.CFG.BTN, sz = other.getContentSize(), sx = other.getScaleX(), ax = other.getAnchorPoint().x;
        var w = sz.width * sx, k = Math.min(1, (sz.height * other.getScaleY()) / B.H) || 1;
        var cx = other.getPositionX() + (0.5 - ax) * w, dir = side === "right" ? 1 : -1;
        var y = other.getPositionY() + (0.5 - other.getAnchorPoint().y) * sz.height * other.getScaleY();
        return this.attachButton(other.getParent(), cx + dir * (w / 2 + B.NEXT_TO_GAP + B.W * k / 2), y, z, k);
    },

    _addButton: function (b) { if (this._buttons.indexOf(b) < 0) this._buttons.push(b); },
    _removeButton: function (b) {
        var i = this._buttons.indexOf(b);
        if (i >= 0) this._buttons.splice(i, 1);
    },

    /** Node và mọi tổ tiên đều visible + đang chạy. */
    _shown: function (node) {
        if (!node || !node.isRunning || !node.isRunning()) return false;
        for (var n = node; n; n = n.getParent()) {
            if (!n.isVisible()) return false;
        }
        return true;
    },

    /** Nút đích cho popup bay về: nút đang hiện gần nhất được gắn. */
    _targetButton: function () {
        if (IOSPremium.isPremium()) return null;
        for (var i = this._buttons.length - 1; i >= 0; i--) {
            if (this._shown(this._buttons[i])) return this._buttons[i];
        }
        return null;
    },

    _onPremiumState: function (st) {
        var on = !!(st && st.premium);
        this.log("quyen Premium doi: premium = " + on + (st && st.plan ? " (" + st.plan + ")" : ""));
        // soi máy thật (anh 09/12): mỗi lần native tính lại quyền -> PostHog premium_state_on/off, item = gói + lý do hết
        try {
            if (typeof Analytics !== "undefined") Analytics.logEvent("premium_state_" + (on ? "on" : "off"),
                String((st && (st.productId || st.plan)) || "-") + (st && st.inGrace ? " grace" : "") + (st && st.isTrial ? " trial" : ""));
        } catch (e) { /* bỏ */ }
        for (var i = 0; i < this._buttons.length; i++) this._buttons[i].syncPremium();
        try {
            var g = typeof IOSLibraryUI !== "undefined" ? IOSLibraryUI.gui() : null;   // huy hiệu PREMIUM MEMBER + vương miện
            if (g && g._syncPremBadge) g._syncPremBadge(true);
            var st0 = typeof gv !== "undefined" && gv.guiMgr ? gv.guiMgr.getGuiById(GuiId.START) : null;   // menu thường
            var hosts = [st0 && st0.guiRetroGames, gv.guiMgr && GuiId.CASUAL_GAMES !== undefined ? gv.guiMgr.getGuiById(GuiId.CASUAL_GAMES) : null];
            for (var h = 0; h < hosts.length; h++) if (hosts[h] && hosts[h].rpSyncPremium) hosts[h].rpSyncPremium(true);
        } catch (e2) { /* bỏ */ }
        if (on && this._popup && !this._popup._closing) this._popup.closeNow();
    },

    /* == Màn mua ======================================================================================================= */

    /** Mở màn mua. source: "button" | "menu" | "invite" | "debug". */
    open: function (source) {
        if (!this.active()) return null;
        this._init();
        if (this._popup) return this._popup;
        if (typeof RGL === "undefined") { this.log("open: thieu RGL (IOSLibraryUI.js)"); return null; }
        this.applyConfig();
        var p = new IOSPremiumPopup(source || "button");
        this._popup = p;
        gv.guiMgr.addGui(p, GuiId.POPUP_PREMIUM_IOS, LayerId.LAYER_POPUP);
        this._event("premium_popup_" + (source || "button"));
        return p;
    },

    restore: function () {
        if (!this.active()) return;
        var self = this, T = this.CFG.POP.TEXT;
        IOSPremium.restore(function (r) {
            r = r || {};
            self.log("restore (menu): " + r.status);
            self._event("premium_restore_" + r.status);
            if (r.status === "cancelled") return;
            if (r.status === "restored") {
                self._load().streak = 0;
                self._save();
            }
            if (r.status === "restored") self.celebrate("restored", r.message || T.OK_RESTORE);
            else self.toast(r.message || (r.status === "nothing" ? T.NOTHING : T.FAIL));
        });
    },

    /** Dòng [TEST] trong Settings: bật cờ + đang ở Simulator / TestFlight. */
    testSwitchOn: function () {
        return this.TEST_FREE_SWITCH && this.active() && IOSPremium.isSupported() && IOSPremium.isTestEnv();
    },

    /** Bật / tắt giả user thường; toast báo trạng thái mới (quyền đổi -> _onPremiumState cập nhật mọi màn). */
    toggleTestFree: function () {
        var on = !IOSPremium.isDebugFree();
        IOSPremium.setDebugFree(on);
        this._event("premium_test_free_" + (on ? "on" : "off"));
        this.toast(on ? "TEST: acting as a FREE user (ads, GO PREMIUM)" : "TEST: real Premium status restored");
    },

    /** Mua / khôi phục thành công: popup mừng (RGLPremiumCelebrate, anh 09/12) — chưa có (Android / web) thì toast cũ. */
    celebrate: function (kind, msg) {
        if (typeof RGLPremiumCelebrate !== "undefined" && RGLPremiumCelebrate.show(kind)) return;
        this.toast(msg);
    },

    manage: function () {
        if (!this.active()) return;
        var self = this;
        IOSPremium.openManageSubscriptions(function (r) {
            if (r && r.message) self.toast(r.message);
        });
    },

    toast: function (msg) {
        if (!msg) return;
        if (typeof UIUtils !== "undefined" && UIUtils.flyText) UIUtils.flyText(String(msg));
        else if (typeof NativeUtils !== "undefined") NativeUtils.showToast(String(msg));
    },

    _event: function (name) {
        try { if (typeof Analytics !== "undefined") Analytics.logEvent(name, "ios"); } catch (e) { /* bỏ */ }
    },

    /** Popup đóng: kind "x" (bấm X) | "bought" | "restored" | "other". */
    _onPopupClosed: function (popup, kind) {
        if (this._popup === popup) this._popup = null;
        var st = this._load();
        if (kind === "bought" || kind === "restored") st.streak = 0;
        else if (kind === "x" && popup.source === "invite") st.streak++;
        this._save();
        this.log("man mua dong (" + kind + ", nguon " + popup.source + "), streak X = " + st.streak);
    },

    /**
     * Giá / tuần của gói năm theo đúng định dạng chuỗi giá App Store (ký hiệu tiền, dấu thập phân của chuỗi bản địa
     * hoá): thay phần số trong `price` bằng priceValue / 52. Không tách được -> "".
     */
    _perWeek: function (p) {
        if (!p || !(p.priceValue > 0) || !p.price) return "";
        var s = String(p.price), m = s.match(/[0-9][0-9.,\s  ']*[0-9]|[0-9]/);
        if (!m) return "";
        // phần thập phân: dấu . / , cuối + 1-2 chữ số; còn lại (vd "999.000", "1,234") = số nguyên, dấu kia là ngăn nghìn
        var num = m[0], dm = num.match(/([.,])(\d{1,2})$/), digits = dm ? dm[2].length : 0, dec = dm ? dm[1] : "";
        var intPart = dm ? num.slice(0, num.length - dm[0].length) : num, gm = intPart.match(/[^0-9]/), grp = gm ? gm[0] : "";
        var v = (p.priceValue / 52).toFixed(digits), parts = v.split("."), ip = parts[0];
        if (grp) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, grp);
        else if (/^\d{4,}$/.test(ip) && dm && dec === ",") ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        else if (/^\d{4,}$/.test(ip) && dm) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return s.replace(num, parts.length > 1 ? ip + dec + parts[1] : ip);
    },

    /** Font chữ giá trên thẻ gói: Rubik Bold nếu có đủ ký tự, không thì font đậm hệ thống (₩ ₱ ₺ ₦ ฿ ₫). */
    _priceFont: function (str) {
        return /[₩₱₺₦฿₫]/.test(String(str)) && cc.sys.isNative ? "HelveticaNeue-Bold" : RGL.F.BOLD;
    },

    /* == Menu ≡: các dòng Premium (GuiRetroGamesPortrait.rpOpenMenu, chỉ iOS) ========================================= */

    /** Trả mảng dòng {label, icon, build(row, w, gui), onTap} đặt TRÊN Privacy / Theme; [] = không thêm. */
    menuRows: function () {
        if (!this.active()) return [];
        this._init();
        if (!IOSPremium.isSupported()) return [];
        var self = this, M = this.CFG.MENU;
        // icon: "crown" = ảnh vàng M.ICON_FILE (giữ màu); tên khác = icon nét trắng rp_pp_ic_<tên> tô màu chữ
        var build = function (sub, icon) {
            return function (row, w, gui) {
                var RM = RP.MENU, ic;
                if (row.icon) row.icon.removeFromParent();
                if (icon === "crown") {
                    ic = new cc.Sprite(M.ICON_FILE);
                    ic.setScale(RM.ICON / Math.max(ic.getContentSize().width, ic.getContentSize().height));
                } else {
                    ic = RP.ppIcon(icon, RM.ICON, RP.D.PP.TEXT);
                }
                ic.setPosition(row.iconX, 0);
                row.face.addChild(ic, 1);
                row.icon = ic;
                var room = w - RM.ICON_X - RM.ICON - RM.TEXT_DX - RM.CHEV_X - 40, CAP = RP.PP.CAP;
                var tx = -w / 2 + RM.ICON_X + RM.ICON + RM.TEXT_DX, k = 1;
                if (row.label) {
                    var t = row.label, tw = t.getContentSize().width * t.getScaleX();
                    if (tw > room) {
                        k = room / tw;
                        t.setScale(t.getScaleX() * k, t.getScaleY() * k);
                        t.ppSize *= k;
                    }
                    // hai dòng: khối (chữ hoa dòng chính + khe + chữ hoa dòng phụ) canh giữa dòng
                    var half = sub ? (CAP * t.ppSize + M.SUB_GAP + CAP * M.SUB) / 2 : CAP * t.ppSize / 2;
                    RP.ppBase(t, tx, half - CAP * t.ppSize);
                }
                if (sub) {
                    var s = RP.ppText(sub, false, M.SUB, RP.D.PP.BODY, room);
                    s.setAnchorPoint(0, 1);
                    RP.ppBase(s, tx, -(CAP * (row.label ? row.label.ppSize : RM.LABEL) + M.SUB_GAP + CAP * M.SUB) / 2);
                    row.face.addChild(s, 1);
                }
                row.face.addChild(gui.rpMenuChev(1, w / 2 - RM.CHEV_X), 2);
            };
        };
        // [TEST] giả user thường — chỉ TestFlight / Simulator khi TEST_FREE_SWITCH (tắt trước khi nộp review)
        var test = this.testSwitchOn() ? [{ label: "[TEST] FREE-USER MODE: " + (IOSPremium.isDebugFree() ? "ON" : "OFF"),
            build: build("Pretend not Premium (TestFlight only)", "upd"), onTap: function () { self.toggleTestFree(); } }] : [];
        if (IOSPremium.isPremium()) {
            return test.concat([{ label: "PREMIUM ACTIVE", build: build("Manage subscription", "crown"),
                      onTap: function () { self._event("premium_menu_manage"); self.manage(); } }]);
        }
        return test.concat([
            { label: "PREMIUM – NO ADS", build: build(null, "crown"), onTap: function () { self.open("menu"); } },
            { label: "RESTORE PURCHASES", build: build(null, "upd"),
              onTap: function () { self._event("premium_menu_restore"); self.restore(); } }
        ]);
    },

    menuExtraWidth: function () { return this.CFG.MENU.EXTRA_W; },

    /* == Móc test (Simulator: RG_DEBUG_EVAL_JS) ======================================================================== */

    /**
     * IOSPremiumUI.debug("help") — in ra log ("IOSPremiumUI: ...") và trả chuỗi.
     *   open                màn mua (nguồn debug)          close / closeNow   đóng màn mua: bay về nút / đóng ngay
     *   menu [native|js|open]  giả lập về menu: chạy luật mời ngay (bỏ trễ, bỏ cờ NEW GAME / RATE của lượt)
     *   state               in trạng thái + config + kết quả xét thử (không mời)
     *   reset               xoá lịch sử mời, ngày cài = hôm nay, phiên = 2 (không còn là phiên đầu), đếm interstitial = 0
     *   first               phiên = 1 (giả lập phiên mở app đầu tiên)
     *   day N               đặt ngày cài để hôm nay là ngày thứ N
     *   ads N               cộng N interstitial vào bộ đếm native (notePremiumInterstitialShown)
     *   shift H             lùi MỌI mốc (ngày cài, các lần mời) H giờ — giả lập thời gian trôi để thử cap ngày / tuần / giãn
     *   streak N            đặt số lần bị tắt X liên tiếp
     */
    debug: function (cmd) {
        if (!this.active()) return "IOSPremiumUI.debug: chi iOS";
        this._init();
        var a = String(cmd || "help").split(/\s+/), c = a[0], n = parseFloat(a[1]), st = this._load(), out, i;
        switch (c) {
            case "open": this.open("debug"); out = "mo man mua"; break;
            case "close": if (this._popup) this._popup.onClose(); out = "dong (X)"; break;
            case "closeNow": if (this._popup) this._popup.closeNow(); out = "dong ngay"; break;
            case "menu":
                this._visitPopup = false;
                var id = ++this._visit;
                this._check(a[1] || "debug", id, Date.now(), 0);
                out = "da xet loi moi (xem log 'loi moi')";
                break;
            case "reset":
                this._state = { v: 1, install: Date.now(), sessions: 2, invites: [], lastInvite: 0, streak: 0 };
                this._save();
                IOSPremium.resetInterstitialCount();
                out = "da dat lai";
                break;
            case "first": st.sessions = 1; this._save(); out = "phien = 1"; break;
            case "day":
                if (!(n >= 1)) return "day N (N >= 1)";
                st.install = this._midnight(Date.now()) - (n - 1) * this.DAY_MS + 12 * 3600000;
                this._save();
                out = "hom nay = ngay " + this._dayIndex(Date.now());
                break;
            case "ads":
                for (i = 0; i < (n | 0); i++) IOSPremium._call(null, "notePremiumInterstitialShown");
                out = "interstitial = " + IOSPremium.getInterstitialCount();
                break;
            case "shift":
                var dt = (n || 0) * 3600000;
                st.install -= dt;
                if (st.lastInvite) st.lastInvite -= dt;
                for (i = 0; i < st.invites.length; i++) st.invites[i] -= dt;
                this._save();
                out = "lui " + (n || 0) + " gio; hom nay = ngay " + this._dayIndex(Date.now());
                break;
            case "streak": st.streak = n | 0; this._save(); out = "streak = " + st.streak; break;
            case "state":
                var d = this._decide(a[1] || "native"), cfg = {};
                for (var k in this.DEF) if (this.DEF.hasOwnProperty(k)) cfg[k] = this.cfg(k);
                out = "state=" + JSON.stringify(st) + " ngay=" + this._dayIndex(Date.now()) +
                      " interstitial=" + IOSPremium.getInterstitialCount() + " premium=" + IOSPremium.isPremium() +
                      " supported=" + IOSPremium.isSupported() + " popup=" + !!this._popup + " nut=" + this._buttons.length +
                      " cfg=" + JSON.stringify(cfg) + " xet(" + (a[1] || "native") + ")=" + (d.ok ? "CO" : "KHONG") + " " + d.why;
                break;
            default:
                out = "lenh: open | close | closeNow | menu [native|js|open] | state [reason] | reset | first | day N | " +
                      "ads N | shift H | streak N";
        }
        this.log("debug(" + cmd + "): " + out);
        return out;
    }
};

/* == Nút GO PREMIUM ======================================================================================================
 * 08/12: thay viên NO ADS bằng ảnh nút GO PREMIUM (res/ios_lib/btn_go_premium.webp, khuôn dải dưới paywall_B2: icon AD
 * gạch + chữ vẽ sẵn). Cây node: nút (vùng chạm W x H, neo giữa) > breath (thở) > pop (ấn / nảy) > [loé (bản sao cộng sáng
 * của chính ảnh), ảnh nút, clip(vệt sáng, khuôn = chính ảnh nút)]; sao lấp lánh là con trực tiếp của nút. replaceScene
 * (vào game JS) dọn sạch action của cây menu: onEnter dựng lại hết. Không phụ thuộc RP (dùng được ở Thư viện).
 * =================================================================================================================== */
var IOSPremiumButton = cc.Node.extend({
    ctor: function (cfg) {
        this._super();
        this._B = cfg || IOSPremiumUI.CFG.BTN;
        var B = this._B, W = B.W, H = B.H, self = this;
        this.setContentSize(W, H);
        this.setAnchorPoint(0.5, 0.5);
        this.setCascadeOpacityEnabled(true);

        var breath = new cc.Node();
        breath.setPosition(W / 2, H / 2);
        breath.setCascadeOpacityEnabled(true);
        this.addChild(breath, 1);
        var pop = new cc.Node();
        pop.setCascadeOpacityEnabled(true);
        breath.addChild(pop);
        this._breath = breath;
        this._pop = pop;

        var k = W / B.BODY_W;
        var img = new cc.Sprite(B.FILE);
        img.setScale(k);
        pop.addChild(img, 1);
        var glow = new cc.Sprite(B.FILE);
        glow.setScale(k * 1.04);
        glow.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        glow.setOpacity(0);
        pop.addChild(glow, 3);
        this._glow = glow;

        // Vệt sáng: khuôn ClippingNode = chính ảnh nút (alphaThreshold) -> chỉ sáng phần nút, không loé ra ngoài.
        this._band = null;
        this._clip = null;
        if (cc.ClippingNode) {
            var st = new cc.Sprite(B.FILE);
            st.setScale(k);
            var clip = new cc.ClippingNode(st);
            clip.setAlphaThreshold(B.ALPHA_THRESHOLD);
            pop.addChild(clip, 2);
            this._clip = clip;
            this._band = this._makeBand();
            clip.addChild(this._band);
        }

        this._sparks = [];
        for (var i = 0; i < B.SPARKS.length; i++) {
            var s = new cc.Sprite(B.SPARK_FILE), o = B.SPARKS[i];
            s.setColor(B.SPARK_COLOR);
            s.setPosition(W / 2 + o[0], H / 2 + o[1]);
            s.rpS = o[2];
            s.rpD = o[3];
            this.addChild(s, 2);
            this._sparks.push(s);
        }

        var stt = { down: false };
        var inside = function (touch) {
            var p = self.convertToNodeSpace(touch.getLocation());
            // nút thu nhỏ vẫn giữ vùng chạm cao >= 44 pt: nới riêng phía trên / dưới (_slopTop / _slopBot, toạ độ nút)
            var st = self._slopTop > B.SLOP ? self._slopTop : B.SLOP, sb = self._slopBot > B.SLOP ? self._slopBot : B.SLOP;
            return p.x >= -B.SLOP && p.y >= -sb && p.x <= W + B.SLOP && p.y <= H + st;
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!IOSPremiumUI._shown(self) || !inside(touch)) return false;
                stt.down = true;
                pop.stopAllActions();
                pop.setScale(0.92);
                return true;
            },
            onTouchEnded: function (touch, event) {
                if (!stt.down) return;
                stt.down = false;
                if (event && event.stopPropagation) event.stopPropagation();
                pop.stopAllActions();
                pop.runAction(cc.sequence(cc.scaleTo(0.1, 1.12).easing(cc.easeSineOut()),
                    cc.scaleTo(0.22, 1).easing(cc.easeBackOut())));
                if (inside(touch)) IOSPremiumUI.open("button");
            },
            onTouchCancelled: function () {
                stt.down = false;
                pop.setScale(1);
            }
        }), this);
    },

    _makeBand: function () {
        var B = this._B, band = new cc.Sprite(B.SHINE_FILE), bs = band.getContentSize();
        band.setScale(B.SHINE_W / bs.width, (B.H + 60) / bs.height);
        band.setRotation(B.SHINE_ROT);
        band.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_COLOR);
        band.setOpacity(0);
        band.setPosition(-B.W / 2 - B.SHINE_W, 0);
        return band;
    },

    onEnter: function () {
        this._super();
        IOSPremiumUI._addButton(this);
        this.syncPremium();
        this._startFx();
    },

    onExit: function () {
        IOSPremiumUI._removeButton(this);
        this._super();
    },

    /** Đã Premium thì ẩn (IOSPremiumUI._onPremiumState gọi lại mỗi lần quyền đổi); màn chủ đang giữ (setHold) cũng ẩn. */
    syncPremium: function () {
        this.setVisible(!IOSPremium.isPremium() && !this._hold);
    },

    /** Màn chủ tạm giấu nút (menu thường: đang ở màn TAP TO SEARCH / đang tìm — anh 09/12 "chỉ hiện khi có list game"). */
    setHold: function (hold) {
        this._hold = !!hold;
        this.syncPremium();
    },

    /** Mọi vòng lặp: repeatForever NGOÀI CÙNG. Gọi lại an toàn (dừng rồi chạy lại). */
    _startFx: function () {
        var B = this._B, half = B.BREATH_T / 2, i;
        this._breath.stopAllActions();
        this._breath.setScale(1);
        this._breath.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(half, B.BREATH).easing(cc.easeSineInOut()),
            cc.scaleTo(half, 1).easing(cc.easeSineInOut()))));
        this._pop.stopAllActions();
        this._pop.setScale(1);
        this._glow.stopAllActions();
        this._glow.setOpacity(0);
        if (this._band) {
            var x0 = -B.W / 2 - B.SHINE_W, x1 = B.W / 2 + B.SHINE_W;
            this._band.stopAllActions();
            this._band.setOpacity(0);
            this._band.setPosition(x0, 0);
            this._band.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(B.SHINE_DELAY),
                cc.place(x0, 0),
                cc.spawn(cc.moveTo(B.SHINE_T, x1, 0).easing(cc.easeSineInOut()),
                    cc.sequence(cc.fadeTo(B.SHINE_T * 0.25, B.SHINE_A), cc.delayTime(B.SHINE_T * 0.5),
                        cc.fadeTo(B.SHINE_T * 0.25, 0))),
                cc.delayTime(Math.max(0.1, B.SHINE_EVERY - B.SHINE_DELAY - B.SHINE_T)))));
        }
        for (i = 0; i < this._sparks.length; i++) {
            var s = this._sparks[i], d = s.rpD, rest = Math.max(0.05, B.SPARK_PERIOD - d - 0.75);
            s.stopAllActions();
            s.setScale(0);
            s.setOpacity(0);
            s.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(Math.max(0.01, d)),
                cc.spawn(cc.scaleTo(0.3, s.rpS).easing(cc.easeSineOut()), cc.fadeTo(0.3, 255), cc.rotateBy(0.3, 45)),
                cc.spawn(cc.scaleTo(0.45, 0).easing(cc.easeSineIn()), cc.fadeTo(0.45, 0), cc.rotateBy(0.45, 45)),
                cc.delayTime(rest))));
        }
    },

    /** Màn mua bay về tới nơi: nảy + loé + một vệt sáng. */
    arrive: function () {
        var B = this._B;
        this._pop.stopAllActions();
        this._pop.setScale(1);
        this._pop.runAction(cc.sequence(cc.scaleTo(0.09, 1.25).easing(cc.easeSineOut()),
            cc.scaleTo(0.14, 0.94).easing(cc.easeSineInOut()), cc.scaleTo(0.14, 1).easing(cc.easeBackOut())));
        this._glow.stopAllActions();
        this._glow.setOpacity(0);
        this._glow.runAction(cc.sequence(cc.fadeTo(0.08, 170), cc.fadeTo(0.45, 0)));
        if (this._clip) {
            var b = this._makeBand();
            this._clip.addChild(b);
            b.runAction(cc.sequence(cc.spawn(cc.moveTo(0.45, B.W / 2 + B.SHINE_W, 0).easing(cc.easeSineOut()),
                cc.sequence(cc.fadeTo(0.1, 255), cc.delayTime(0.2), cc.fadeTo(0.15, 0))), cc.removeSelf()));
        }
    },

    /** Tâm nút trong toạ độ thế giới + bề ngang thật (đã nhân scale tổ tiên). */
    worldInfo: function () {
        var sz = this.getContentSize(), c = this.convertToWorldSpace(cc.p(sz.width / 2, sz.height / 2));
        var r = this.convertToWorldSpace(cc.p(sz.width, sz.height / 2));
        return { x: c.x, y: c.y, w: Math.abs(r.x - c.x) * 2 };
    }
});

/* == Màn mua Premium (08/12, khuôn kit/ref/pay1.png = paywall_B2 bản 1 + chỉnh sửa hợp đồng) ===========================
 * Màn đầy (nền bg_grid): RETRO PREMIUM + "Play with zero ads.", robot ~85 % cỡ khuôn bên trái + cột 4 quyền lợi (chữ
 * >= 1,2x khuôn, 1-2 dòng, không dấu phẩy / chấm cuối), ruy băng 100% AD-FREE, 3 thẻ gói giá TO (chuỗi App Store bản địa
 * hoá, không cứng), Yearly chọn sẵn + BEST VALUE + "3-day free trial" chỉ khi hasTrial, dòng dùng thử, CTA START FREE
 * TRIAL (không trial -> CONTINUE), Auto-renews..., Restore | Terms | Privacy. Số đo = px pay1 qua RGL.frame(RGL.FR.PAY)
 * neo tâm màn. Nội dung nằm trong `pivot` ở TÂM màn để bay về nút GO PREMIUM khi bấm X.
 * Nút X trễ (premiumCloseDelaySec, mặc định 0) CHỈ khi màn TỰ HIỆN (nguồn "invite"); review / phiên đầu = 0: trong lúc
 * trễ X là vòng đếm ngược cc.ProgressTimer RADIAL (ảnh radio_off), hết giờ X hiện + nảy; nút Back cũng bị chặn.
 * =================================================================================================================== */
var IOSPremiumPopup = BasePopup.extend({
    ctor: function (source) {
        this._super();
        this.source = source || "button";
        this._alive = true;
        this._busy = false;
        this._closing = false;
        this._products = null;     // {weekly: {...}, ...} khi đã có giá
        this._plan = "yearly";
        this._cards = {};
        this._loading = false;
        this._locked = false;      // nút X đang đếm ngược
        this.setDestroyWhenTouchOutOfBoundingBox(false);
        this.setAppearEffect(AppearEffects.NONE);
        this._build();
        this._loadProducts();
    },

    /** Số giây trễ nút X: chỉ màn tự hiện; review / phiên mở app đầu = 0. */
    closeDelay: function () {
        if (this.source !== "invite") return 0;
        try { if (typeof GameUtils !== "undefined" && GameUtils.isReview()) return 0; } catch (e) { return 0; }
        if ((IOSPremiumUI._load().sessions | 0) <= 1) return 0;
        var s = +IOSPremiumUI.cfg("premiumCloseDelaySec");
        return s > 0 ? Math.min(s, 30) : 0;
    },

    _build: function () {
        var P = IOSPremiumUI.CFG.PAY, T = P.TEXT, F = RGL.frame(RGL.FR.PAY), self = this, W = F.W, H = F.H, i;
        this._F = F;
        if (this.fogLayer) {
            this.fogLayer.setColor(cc.color(4, 0, 12));
            this.fogLayer.setOpacity(255);
        }
        var pivot = new cc.Node();
        pivot.setPosition(W / 2, H / 2);
        this.addChild(pivot, 10);
        this._pivot = pivot;
        var root = new cc.Node();
        root.setPosition(-W / 2, -H / 2);
        pivot.addChild(root);
        this._root = root;
        RGL.background(root);

        // tiêu đề (ảnh vương miện + PREMIUM — 08/12 bỏ chữ RETRO: gói bỏ QC mọi game; cắt từ title_retro_premium cùng tỉ lệ px)
        var tt = RGL.fit("title_premium", F.s(P.TITLE_W) * 440 / 708, null), ts = tt.getScale();
        tt.setPosition(W / 2, F.c(P.TITLE_BOTTOM) + 214 * ts / 2 - 4 * ts);
        root.addChild(tt, 2);
        this._title = tt;
        var sub = RGL.text(T.SUB, RGL.F.BOLD, F.s(P.SUB_CAP) / 0.7, RGL.C.WHITE, { shadow: true });
        sub.setPosition(W / 2, F.c(P.SUB_Y));
        var subG = new cc.Node();                             // chữ phụ + 2 gạch: 1 node (gốc 0,0) để vào màn theo lượt
        root.addChild(subG, 2);
        this._subG = subG;
        subG.addChild(sub, 2);
        // pay1: hai gạch hồng ngắn hai bên chữ phụ (dài 38 px khuôn, cách chữ 9,5 px, lõi 3 px)
        for (var sd = -1; sd <= 1; sd += 2) {
            RGL.underline(subG, W / 2 + sd * (sub._w / 2 + F.s(9.5) + F.s(19)), F.c(P.SUB_Y + 1.7), F.s(38), F.s(3), 2);
        }

        // robot ~85 % cỡ khuôn + cột quyền lợi
        var robot = RGL.fit("robot_premium", F.s(P.ROBOT_W), null);
        robot.setPosition(F.x(P.ROBOT_CX), F.c(P.ROBOT_CY));
        root.addChild(robot, 2);
        this._robot = robot;
        var bx = F.x(P.CHECK_X), tx = F.x(P.TEXT_X), tw = F.W - tx - F.s(5), bs = F.s(P.BEN_CAP) / RGL.CAP[RGL.F.BOLD];   // khuôn: chữ đậm
        this._checks = [];
        this._benText = [];                                   // chữ mỗi dòng gom 1 node (gốc 0,0) để vào màn cùng ô tích
        for (i = 0; i < T.BENEFITS.length; i++) {
            var cy = F.c(P.BEN_Y[i]);
            var cb = RGL.fit("check_box", F.s(P.CHECK), null);
            cb.setPosition(bx, cy);
            root.addChild(cb, 2);
            this._checks.push(cb);
            var ls = T.BEN_LINES && T.BEN_LINES[i], fit = !!ls;
            for (var li = 0; fit && li < ls.length; li++) if (RGL.measure(ls[li], RGL.F.BOLD, bs) > tw) fit = false;
            if (!fit) ls = RGL.wrap(T.BENEFITS[i], RGL.F.BOLD, bs, tw);
            if (ls.length > 2) ls = [ls[0], ls.slice(1).join(" ")];
            var pitch = F.s(P.BEN_PITCH);
            var grp = new cc.Node();
            root.addChild(grp, 2);
            this._benText.push(grp);
            RGL.lines(grp, "", RGL.F.BOLD, bs, RGL.C.WHITE, tx, cy + (ls.length - 1) * pitch / 2, pitch, tw,
                { ax: 0, lines: ls, shadow: true });
        }

        // ruy băng 100% AD-FREE
        var rb = RGL.fit("ribbon_adfree", F.s(P.RIBBON_W), null);
        rb.setPosition(W / 2, F.c(P.RIBBON_Y));
        root.addChild(rb, 2);
        this._ribbon = rb;

        // 3 thẻ gói
        for (i = 0; i < P.PLANS.length; i++) this._cards[P.PLANS[i].plan] = this._planCard(root, P.PLANS[i]);

        // dòng dùng thử / thanh toán
        this._trialNode = new cc.Node();
        root.addChild(this._trialNode, 3);

        // CTA
        var cw = F.s(P.CTA_W), chh = F.s(P.CTA_H);
        this._buy = RGL.button(root, cw, chh, function () { self.onBuy(); }, 6);
        this._buy.setPosition(W / 2, F.c(P.CTA_Y));

        var ar = RGL.text(T.RENEW, RGL.F.BODY, F.s(P.RENEW_CAP) / RGL.CAP[RGL.F.BODY], RGL.C.SOFT, { maxW: W - 60 });
        ar.setPosition(W / 2, F.c(P.RENEW_Y));
        root.addChild(ar, 2);
        this._renew = ar;

        // chân: Restore | Terms | Privacy (vào màn cuối cùng: this._foot)
        this._foot = [];
        var fs = F.s(P.FOOT_CAP) / RGL.CAP[RGL.F.BODY], fy = F.c(P.FOOT_Y), parts = [
            { s: T.RESTORE, fn: function () { self.onRestore(); }, cx: P.FOOT_X[0] },
            { s: T.TERMS, fn: function () { self.onLink("terms"); }, cx: P.FOOT_X[1] },
            { s: T.PRIVACY, fn: function () { self.onLink("privacy"); }, cx: P.FOOT_X[2] }
        ];
        for (i = 0; i < parts.length; i++) {
            var lt = RGL.text(parts[i].s, RGL.F.BODY, fs, RGL.C.WHITE, {});
            var lk = RGL.button(root, lt._w + 30, F.s(22), parts[i].fn, 6);
            lk.setPosition(F.x(parts[i].cx), fy);
            lk._face.addChild(lt);
            this._foot.push(lk);
            if (i === 0) this._restore = lk;
            if (i < 2) {
                var bar = RGL.text("|", RGL.F.BODY, fs, RGL.C.DIM, {});
                bar.setPosition(F.x(P.FOOT_BAR[i]), fy);
                root.addChild(bar, 2);
                this._foot.push(bar);
            }
        }

        // nút X (+ vòng đếm ngược khi trễ)
        var xs = F.s(P.X_SIZE), xb = RGL.button(root, xs, xs, function () { self.onClose(); }, 14);
        xb.setPosition(F.x(P.X_CX), F.c(P.X_CY));
        var xi = RGL.fit("btn_close", xs, null);
        xb._face.addChild(xi);
        this._xBtn = xb;
        var delay = this.closeDelay();
        this._delay = delay;
        if (delay > 0) {
            this._locked = true;
            xb.setVisible(false);
            var ring = new cc.ProgressTimer(RGL.fit("radio_off", xs * 0.92, null));
            ring.setType(cc.ProgressTimer.TYPE_RADIAL);
            ring.setReverseDirection(true);
            ring.setPercentage(100);
            ring.setScale(RGL.fit("radio_off", xs * 0.92, null).getScale());
            ring.setPosition(F.x(P.X_CX), F.c(P.X_CY));
            ring.setOpacity(150);
            root.addChild(ring, 7);
            this._ring = ring;
            ring.runAction(cc.sequence(cc.progressFromTo(delay, 100, 0), cc.callFunc(function () { self._unlockClose(); })));
            IOSPremiumUI.log("nut X tre " + delay + " s (nguon " + this.source + ")");
        }

        this._refresh();
        this._intro();
    },

    _unlockClose: function () {
        if (!this._alive) return;
        this._locked = false;
        if (this._ring) { this._ring.removeFromParent(); this._ring = null; }
        var xb = this._xBtn, f = xb._face;
        xb.setVisible(true);
        f.setScale(0.3);
        f.runAction(cc.sequence(cc.scaleTo(0.16, 1.18).easing(cc.easeSineOut()), cc.scaleTo(0.18, 1).easing(cc.easeBackOut())));
    },

    /** Thẻ gói: plan_card (Yearly: plan_card_best + BEST VALUE vẽ sẵn), tên, giá TO, kỳ, (dùng thử), ô chọn. */
    _planCard: function (root, d) {
        var F = this._F, self = this, best = d.plan === "yearly", w = F.s(d.w), h = F.s(d.h);
        var name = best ? "plan_card_best" : "plan_card", aw = best ? 291 : 273, k = w / aw;
        var caps = best ? [66, 132, 66, 66] : [62, 100, 62, 62];
        var hit = RGL.button(root, w, h, function () { self.selectPlan(d.plan); }, 4);
        hit.setPosition(F.x(d.cx), F.c(d.cy));
        hit._face.addChild(RGL.s9(name, w * (best ? 299 / 291 : 281 / 273), h * (best ? 401 / 393 : 361 / 353), k, caps), 0);
        hit._d = d;
        hit._labels = [];
        return hit;
    },

    /** Dựng lại chữ trong thẻ gói + dòng dùng thử + CTA theo giá / gói đang chọn. */
    _refresh: function () {
        var P = IOSPremiumUI.CFG.PAY, T = P.TEXT, F = this._F, prods = this._products || {}, y = prods.yearly, i, j;
        for (var plan in this._cards) {
            if (!this._cards.hasOwnProperty(plan)) continue;
            var c = this._cards[plan], d = c._d, pr = prods[plan], sel = plan === this._plan, cy = F.c(d.cy);
            for (j = 0; j < c._labels.length; j++) c._labels[j].removeFromParent();
            c._labels = [];
            var add = function (n, py) { n.setPosition(0, F.c(py) - cy); c._face.addChild(n, 2); c._labels.push(n); };
            add(RGL.text(T.NAME[plan], RGL.F.BOLD, F.s(P.NAME_CAP) / 0.7, RGL.C.WHITE, { maxW: F.s(d.w) - 20, shadow: true }), d.nameY);
            var ptxt = pr && pr.price ? pr.price : T.NO_PRICE;
            add(RGL.text(ptxt, IOSPremiumUI._priceFont(ptxt), F.s(P.PRICE_CAP) / 0.7, RGL.C.WHITE,
                { maxW: F.s(d.w * P.PRICE_MAX_W), shadow: true }), d.priceY);
            add(RGL.text(T.PER[plan], RGL.F.BODY, F.s(P.PER_CAP) / RGL.CAP[RGL.F.BODY], RGL.C.SOFT, { maxW: F.s(d.w) - 20 }), d.perY);
            if (plan === "yearly" && pr && pr.hasTrial === true) {
                add(RGL.text(T.TRIAL_SHORT.replace("{d}", String(pr.trialDays > 0 ? pr.trialDays : 3)), RGL.F.BOLD,
                    F.s(P.PER_CAP) / 0.7, RGL.C.YELLOW, { maxW: F.s(d.w) - 16 }), d.trialY);
            }
            var rd = RGL.fit(sel ? "radio_on" : "radio_off", F.s(sel ? P.RADIO_ON : P.RADIO), null);
            add(rd, d.radioY);
        }
        // dòng dưới thẻ
        this._trialNode.removeAllChildren();
        var cur = prods[this._plan], line = "";
        var trial = this._plan === "yearly" && y && y.hasTrial === true;
        if (cur && cur.price) {
            if (trial) {
                line = T.TRIAL_LINE.replace("{d}", String(y.trialDays > 0 ? y.trialDays : 3)).replace("{p}", y.price);
                var wk = IOSPremiumUI._perWeek(y);
                if (wk) line += T.PER_WEEK.replace("{w}", wk);
                line += ".";
            } else {
                line = T.BILLED[this._plan].replace("{p}", cur.price);
                if (this._plan === "yearly") {
                    var wk2 = IOSPremiumUI._perWeek(cur);
                    if (wk2) line += T.PER_WEEK.replace("{w}", wk2);
                }
                line += ".";
            }
        }
        if (line) {
            var tl = RGL.text(line, RGL.F.BODY, F.s(P.TRIAL_CAP) / RGL.CAP[RGL.F.BODY], RGL.C.WHITE, { maxW: F.W - 50, shadow: true });
            tl.setPosition(F.W / 2, F.c(P.TRIAL_Y));
            this._trialNode.addChild(tl);
        }
        // CTA: ảnh START FREE TRIAL khi có dùng thử, ảnh CONTINUE khi không; đang tải giá / đang mua: viên tag_pill + chữ
        var ready = !!(cur && cur.price), b = this._buy, cw = F.s(P.CTA_W), chh = F.s(P.CTA_H);
        b._face.removeAllChildren();
        if (ready && trial && !this._busy) {
            var imT = RGL.fit("btn_start_trial", cw * 1050 / 1043, null);
            b._face.addChild(imT, 1);
            RGL.shine(b._face, imT, 3.2, 0.9, 3);
        } else if (ready && !this._busy) {
            // cùng độ dày nút START FREE TRIAL (cao = cw * 151 / 1043 theo thân), giữ đúng tỉ lệ ảnh
            var imC = RGL.fit("btn_continue", null, cw * 151 / 1043 * 161 / 151);
            b._face.addChild(imC, 1);
            RGL.shine(b._face, imC, 3.2, 0.9, 3);
        } else {
            b._face.addChild(RGL.s9("tag_pill", cw, chh * 0.9, chh * 0.9 / 82), 0);
            var lbl = this._busy ? T.BUSY : (!ready ? (this._stalled ? T.RETRY : T.LOADING) : T.BUY);
            b._face.addChild(RGL.text(lbl, RGL.F.BOLD, F.s(P.CTA_CAP) / 0.7, RGL.C.INK, { maxW: cw - 60 }), 1);
        }
        b._face.setOpacity((ready || this._stalled) && !this._busy ? 255 : 170);
        if (this._restore) this._restore.setOpacity(this._busy ? 120 : 255);
        RGL.cascade(this._pivot);
    },

    /**
     * Hoạt cảnh vào (08/12 vòng 4, món chờ lượt ẨN HẲN): tiêu đề thả xuống nảy + vương miện lấp lánh -> robot bung rồi nhún
     * mãi -> quyền lợi trượt vào so le -> ruy băng mở ngang -> 3 thẻ giá bật so le (Yearly nhịp sáng + sao góc) -> CTA trồi
     * lên, thở, vệt sáng chạy trong hình nút. Đóng: bay về nút GO PREMIUM (closeToButton, giữ nguyên).
     */
    _intro: function () {
        var F = this._F, i, self = this;
        RGL.enter(this._title, 0.05, 0, F.s(40), 0.45);
        RGL.enter(this._robot, 0.3, -F.s(30), 0, 0.42, 0.5);
        for (i = 0; i < this._checks.length; i++) {
            RGL.enter(this._checks[i], 0.45 + i * 0.07, F.s(30), 0, 0.3, 0.5);
            if (this._benText && this._benText[i]) RGL.enter(this._benText[i], 0.48 + i * 0.07, F.s(40), 0, 0.3, 1);
        }
        RGL.unfold(this._ribbon, 0.72, 0.34);
        var k = 0;
        for (var p in this._cards) if (this._cards.hasOwnProperty(p)) RGL.enter(this._cards[p], 0.9 + (k++) * 0.09, 0, -F.s(40), 0.4, 0.6);
        RGL.enter(this._buy, 1.25, 0, -F.s(50), 0.42, 0.8);
        if (this._subG) RGL.enter(this._subG, 0.25, 0, F.s(16), 0.3, 1);
        if (this._trialNode) RGL.enter(this._trialNode, 1.15, 0, -F.s(10), 0.25, 1);
        if (this._renew) RGL.enter(this._renew, 1.4, 0, -F.s(10), 0.25, 1);
        for (i = 0; this._foot && i < this._foot.length; i++) RGL.enter(this._foot[i], 1.55 + i * 0.05, 0, -F.s(12), 0.25, 1);
        // tia sáng vàng xoay chậm sau vương miện (rp_rays cộng sáng, 1 vòng / 24 s), loé lên cùng tiêu đề
        var tt = this._title, tsc = tt.getScale(), tcs = tt.getContentSize(), tpp = tt.getPosition();
        var rays = new cc.Sprite("res/portrait/rp_rays.webp"), rsz = F.s(190);
        rays.setScale(rsz / rays.getContentSize().width);
        rays.setColor(cc.color(255, 206, 84));
        rays.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        rays.setPosition(tpp.x, tpp.y + tcs.height * tsc * 0.3);
        rays.setOpacity(0);
        tt.getParent().addChild(rays, 1);
        this._rays = rays;
        rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        rays.runAction(cc.sequence(cc.delayTime(0.4), cc.fadeTo(0.5, 240), cc.callFunc(function () {
            rays.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.6, 150).easing(cc.easeSineInOut()),
                cc.fadeTo(1.6, 255).easing(cc.easeSineInOut()))));
        })));
        // quầng vàng nhịp sáng quanh thẻ Yearly (rp_halo 9-slice, nằm dưới thẻ trong _face)
        var yc = this._cards.yearly;
        if (yc && yc._face) {
            // quầng mềm hình chữ nhật bo ôm thẻ (cách RP.pillGlow): rp_halo 9-slice nắp 127 + giữa 2 px, sống = thẻ thu c mỗi
            // chiều, phóng m -> mép thẻ ở bán kính quầng 0,3 (alpha ~146), tắt hẳn ~0,9 (lộ ngoài thẻ ~ 77 m đv)
            var ycs = yc.getContentSize(), m = F.s(14) / 77, c = 76.8 * m, S9 = RGL._S9();
            var gl = new S9("res/portrait/rp_halo.png");
            gl.setCapInsets(cc.rect(127, 127, 2, 2));
            gl.setContentSize(cc.size(Math.max(0, ycs.width - c) / m + 256, Math.max(0, ycs.height - c) / m + 256));
            gl.setScale(m);
            gl.setColor(cc.color(255, 196, 40));
            gl.setOpacity(0);
            yc._face.addChild(gl, -1);
            this._yGlow = gl;
            gl.runAction(cc.sequence(cc.delayTime(1.5), cc.fadeTo(0.3, 255), cc.callFunc(function () {
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 110).easing(cc.easeSineInOut()),
                    cc.fadeTo(0.9, 255).easing(cc.easeSineInOut()))));
            })));
        }
        // vương miện (đỉnh ảnh tiêu đề) lấp lánh
        var t = this._title, ts = t.getScale(), tsz = t.getContentSize(), tp = t.getPosition();
        RGL.twinkle(t.getParent(), tp.x - tsz.width * ts * 0.08, tp.y + tsz.height * ts * 0.32, F.s(16), 0.7, 2.2, 8);
        RGL.twinkle(t.getParent(), tp.x + tsz.width * ts * 0.1, tp.y + tsz.height * ts * 0.4, F.s(12), 1.2, 2.6, 8);
        var y = this._cards.yearly;
        if (y) {
            var ysz = y.getContentSize(), yp = y.getPosition();
            RGL.twinkle(y.getParent(), yp.x + ysz.width * 0.42, yp.y + ysz.height * 0.4, F.s(14), 1.5, 2.4, 9);
            RGL.twinkle(y.getParent(), yp.x - ysz.width * 0.44, yp.y - ysz.height * 0.3, F.s(11), 2.0, 3.0, 9);
        }
        var buy = this._buy, robot = this._robot;
        this.runAction(cc.sequence(cc.delayTime(1.75), cc.callFunc(function () {
            RGL.breathe(buy, 1.035, 1.6, 0);
            // robot nhún: lún xuống (dẹt) rồi bật lên, lặp mãi (scaleTo tuyệt đối, repeatForever ngoài cùng)
            var rb = robot.getScale(), rp = robot.getPosition();
            robot.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.scaleTo(0.18, rb * 1.05, rb * 0.93), cc.moveTo(0.18, rp.x, rp.y - F.s(3))),
                cc.spawn(cc.scaleTo(0.22, rb * 0.97, rb * 1.05).easing(cc.easeSineOut()), cc.moveTo(0.22, rp.x, rp.y + F.s(9)).easing(cc.easeSineOut())),
                cc.spawn(cc.scaleTo(0.3, rb, rb).easing(cc.easeSineIn()), cc.moveTo(0.3, rp.x, rp.y).easing(cc.easeBounceOut())),
                cc.delayTime(0.9))));
            if (self._cards.yearly && self._cards.yearly._face) RGL.breathe(self._cards.yearly._face, 1.03, 1.4, 0);
        })));
    },

    _loadProducts: function () {
        var self = this, T = IOSPremiumUI.CFG.POP.TEXT;
        if (this._loading) return;
        this._loading = true;
        var token = this._loadToken = (this._loadToken || 0) + 1;
        if (this._stalled) {
            this._stalled = false;
            this._refresh();
        }
        // Mất mạng: StoreKit có khi treo chờ mạng, không báo lỗi -> 8 s chưa có giá thì báo + nút TRY AGAIN (anh 15/12)
        setTimeout(function () {
            if (!self._alive || self._products || token !== self._loadToken || !self._loading) return;
            self._loading = false;
            self._stalled = true;
            IOSPremiumUI.toast(NativeUtils.hasInternetConnection() ? T.PRICES_FAIL : T.NO_NET);
            self._refresh();
        }, IOSPremiumUI.CFG.PAY.PRICE_WAIT_MS || 8000);
        IOSPremium.getProducts(function (r) {
            if (token === self._loadToken) self._loading = false;
            if (!self._alive) return;
            r = r || {};
            var list = r.products || [], map = null;
            for (var i = 0; i < list.length; i++) {
                if (!list[i] || !list[i].plan || !list[i].price) continue;
                map = map || {};
                map[list[i].plan] = list[i];
            }
            IOSPremiumUI.log("gia: status " + r.status + ", " + list.length + " goi" +
                (map && map.yearly ? ", yearly hasTrial = " + map.yearly.hasTrial : ""));
            if (!map) {
                if (self._products) return;                 // giá đã về từ lượt hỏi khác
                if (!self._stalled) IOSPremiumUI.toast(r.message || T.PRICES_FAIL);
                self._stalled = true;
                self._refresh();
                return;
            }
            self._stalled = false;
            self._products = map;
            if (!map[self._plan]) {
                for (var p in map) if (map.hasOwnProperty(p)) { self._plan = p; break; }
            }
            self._refresh();
        });
    },

    selectPlan: function (plan) {
        if (this._busy || this._closing || plan === this._plan) return;
        this._plan = plan;
        this._refresh();
        var c = this._cards[plan];
        if (c) {
            c._face.stopAllActions();
            c._face.setScale(1);
            c._face.runAction(cc.sequence(cc.scaleTo(0.08, 1.04), cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
        }
    },

    onBuy: function () {
        if (this._busy || this._closing) return;
        if (!this._products || !this._products[this._plan]) {      // giá chưa về / hỏng: bấm = hỏi lại
            this._loadProducts();
            return;
        }
        var self = this, T = IOSPremiumUI.CFG.POP.TEXT, plan = this._plan;
        this._busy = true;
        this._refresh();
        IOSPremiumUI.log("mua " + plan);
        IOSPremium.purchase(plan, function (r) {
            r = r || {};
            IOSPremiumUI.log("mua " + plan + ": " + r.status);
            IOSPremiumUI._event("premium_buy_" + r.status);
            // mừng TRƯỚC khi xét _alive: tin quyền Premium về cùng lúc có thể đã đóng màn mua (_onPremiumState)
            if (r.status === "success") IOSPremiumUI.celebrate("bought", r.message || T.OK_BUY);
            if (!self._alive) return;
            self._busy = false;
            if (r.status === "success") {
                self.closeNow("bought");
                return;
            }
            self._refresh();
            if (r.status !== "cancelled") IOSPremiumUI.toast(r.message || T.FAIL);
        });
    },

    onRestore: function () {
        if (this._busy || this._closing) return;
        var self = this, T = IOSPremiumUI.CFG.POP.TEXT;
        this._busy = true;
        this._refresh();
        IOSPremium.restore(function (r) {
            r = r || {};
            IOSPremiumUI.log("restore: " + r.status);
            IOSPremiumUI._event("premium_restore_" + r.status);
            if (r.status === "restored") IOSPremiumUI.celebrate("restored", r.message || T.OK_RESTORE);
            if (!self._alive) return;
            self._busy = false;
            if (r.status === "restored") {
                self.closeNow("restored");
                return;
            }
            self._refresh();
            if (r.status !== "cancelled") IOSPremiumUI.toast(r.message || (r.status === "nothing" ? T.NOTHING : T.FAIL));
        });
    },

    onLink: function (which) {
        var url = which === "terms" ? IOSPremiumUI.cfg("premiumTermsUrlIOS")
                                    : (IOSPremiumUI.cfg("premiumPrivacyUrlIOS") || GameUtils.PRIVACY_POLICY_URL);
        IOSPremiumUI.log("mo " + which + ": " + url);
        if (url) cc.sys.openURL(url);
    },

    onKeyBackClicked: function () { this.onClose(); },

    /**
     * X: thu nhỏ + bay theo đường cong về nút GO PREMIUM đang hiện (không có thì đóng thường). Đang trễ: bỏ qua.
     * Mở từ menu ≡ (anh 08/12): chỉ mờ đi, không bay về nút vàng (người chơi không bấm nút đó).
     */
    onClose: function () {
        if (this._busy || this._closing || this._locked) return;
        var btn = this.source === "menu" ? null : IOSPremiumUI._targetButton(), F = IOSPremiumUI.CFG.FLY, self = this;
        if (!btn) {
            this.closeNow("x");
            return;
        }
        this._closing = true;
        this.stopAllActions();
        this.setScale(1);
        this.setTouchEnabled(false);
        var pv = this._pivot, info = btn.worldInfo();
        var root = this._rootNode, s = pv.getPosition(), t = root.convertToNodeSpace(cc.p(info.x, info.y));
        var c1 = cc.p(s.x + (t.x - s.x) * 0.15 + 220, s.y + 260), c2 = cc.p(t.x + 240, t.y - 140);
        var endK = Math.max(0.03, info.w * F.END_W / cc.winSize.width);
        RGL.cascade(pv);
        if (this.fogLayer) this.fogLayer.runAction(cc.fadeOut(F.T * 0.8));
        pv.runAction(cc.sequence(
            cc.spawn(cc.bezierTo(F.T, [c1, c2, t]).easing(cc.easeSineIn()),
                cc.scaleTo(F.T, endK).easing(cc.easeSineIn()),
                cc.sequence(cc.delayTime(F.T * 0.6), cc.fadeTo(F.T * 0.4, 0))),
            cc.callFunc(function () {
                if (btn.isRunning && btn.isRunning()) btn.arrive();
                self._finish("x");
            })));
    },

    /** Đóng thường (mờ ra). kind: "x" | "bought" | "restored" | "other". */
    closeNow: function (kind) {
        if (this._closing) {
            // quyền Premium đổi (listener) đóng trước, callback mua / restore tới sau: giữ kết quả mua cho streak X
            if (kind === "bought" || kind === "restored") this._closeKind = kind;
            return;
        }
        this._closing = true;
        this._closeKind = kind || "other";
        var self = this;
        RGL.cascade(this._pivot);
        if (this.fogLayer) this.fogLayer.runAction(cc.fadeOut(0.25));
        this._pivot.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 0.92)),
            cc.callFunc(function () { self.removeGui(); })));
    },

    _finish: function (kind) {
        this._closeKind = kind;
        this.removeGui();
    },

    removeGui: function () {
        if (!this._alive) return;
        this._alive = false;
        IOSPremiumUI._onPopupClosed(this, this._closeKind || "other");
        this._super();
    }
});
