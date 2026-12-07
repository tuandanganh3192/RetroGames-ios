// FILE: src/jsGames/MonsterHunter/MHAdShop.js
/**
 * MHAdShop — hạn mức video thưởng thay IAP (ĐỢT 13, anh 09/11/2026: "bỏ mua item bằng IAP trên shop, chuyển qua dùng ads").
 * Logic thuần (không cc), hằng ở MHRules.ADSHOP, dữ liệu nằm trong hồ sơ MHProfile (trường `ads`, khởi tạo lười: hồ sơ cũ
 * không mất gì). Khoá hạn mức:
 *   'gem'              FREE GEMS (thẻ Shop, đảo gem tab BATTLE, BuyGemPopup "Missing N gems!") — một bộ đếm chung
 *   'item0'..'item3'   +1 Meteor / Storm / Freezer / LUCKY BOX: mỗi thẻ n lượt/ngày, hồi CHUNG cả mục (khoá hồi 'item')
 *   'heart'            +5 tim (AddHeartPopup)
 *   'bundle'           gói ưu đãi: n video mỗi KHUNG 8 giờ (MHRules.shopWindow), không theo ngày
 * Luật:
 *   - Lượt chỉ trừ khi video xem HẾT (use); bỏ ngang (cancel) không trừ lượt nhưng vẫn bắt đầu hồi; không mở được video
 *     (no-fill) không trừ gì, không hồi.
 *   - Ngày tính theo đồng hồ máy (yyyymmdd địa phương). Chống tua giờ LÙI: nhớ mốc lớn nhất đã thấy (seen); giờ máy sớm
 *     hơn mốc quá ADSHOP.lag thì KHÔNG sang ngày mới (lượt giữ nguyên) và thời gian hồi kẹp về tối đa một cd.
 *   - Trạng thái một khoá: 'ready' | 'cd' (đang hồi) | 'out' (hết lượt ngày / khung). "Không có video" do UI ghép thêm
 *     (MHBattlePopups.adReady) vì phụ thuộc SDK quảng cáo, không phải hồ sơ.
 */
var MHAdShop = (function () {
    var api = {};
    function R() { return MHRules.ADSHOP; }
    function now() { return MHProfile.now(); }
    function dayKey(ms) { var d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
    /** Loại hạn mức của khoá: item0..3 -> item; khác giữ nguyên. */
    function kind(key) { return R()[key.replace(/\d+$/, '')] || R().item; }
    /** Khoá đồng hồ hồi: thẻ item dùng chung 'item'. */
    function cdKey(key) { return /^item\d+$/.test(key) ? 'item' : key; }

    /** Trạng thái trong hồ sơ (khởi tạo lười) sau khi soát đồng hồ. */
    function S() {
        var p = MHProfile.data(), s = p.ads;
        if (!s || typeof s !== 'object') s = p.ads = { day: 0, used: {}, at: {}, seen: 0, win: -1, bw: 0 };
        if (!s.used || typeof s.used !== 'object') s.used = {};
        if (!s.at || typeof s.at !== 'object') s.at = {};
        tick(s);
        return s;
    }
    /**
     * Soát đồng hồ: giờ máy tiến (hoặc lùi ít hơn lag) thì ghi mốc; ngày máy khác ngày đã ghi -> xoá lượt ngày; khung 8 giờ
     * khác -> xoá lượt gói. Giờ máy lùi quá lag: không đổi gì (ngày cũ, lượt cũ). Chỉ ghi hồ sơ khi có gì đổi ngoài mốc.
     */
    function tick(s) {
        var t = now(), dirty = false;
        if (t + R().lag < s.seen) return false;
        if (t > s.seen) s.seen = t;
        var d = dayKey(t);
        if (s.day !== d) { s.day = d; s.used = {}; dirty = true; }
        var w = MHRules.shopWindow(t).key;
        if (s.win !== w) { s.win = w; s.bw = 0; dirty = true; }
        if (dirty) MHProfile.save();
        return dirty;
    }
    api.tick = function () { return tick(S()); };

    api.max = function (key) { return kind(key).n; };
    api.used = function (key) { var s = S(); return key === 'bundle' ? (s.bw || 0) : (s.used[key] || 0); };
    api.left = function (key) { return Math.max(0, api.max(key) - api.used(key)); };
    /** ms còn phải chờ (0 = hết hồi). Giờ máy lùi về trước mốc hồi: mốc dời về bây giờ (chờ đúng một cd rồi thôi, không kẹt). */
    api.wait = function (key) {
        var s = S(), ck = cdKey(key), at = s.at[ck] || 0, cd = kind(key).cd * 1000, t = now();
        if (!at || cd <= 0) return 0;
        if (t < at) { s.at[ck] = at = t; MHProfile.save(); }
        var w = at + cd - t;
        return w <= 0 ? 0 : Math.min(w, cd);
    };
    api.state = function (key) {
        if (api.left(key) <= 0) return 'out';
        if (api.wait(key) > 0) return 'cd';
        return 'ready';
    };
    /** Video xem hết: +1 lượt, bắt đầu hồi. Trả số thứ tự lượt (1..n) của ngày / khung, 0 nếu đã hết lượt. */
    api.use = function (key) {
        var s = S(), n;
        if (api.left(key) <= 0) return 0;
        if (key === 'bundle') n = s.bw = (s.bw || 0) + 1;
        else n = s.used[key] = (s.used[key] || 0) + 1;
        s.at[cdKey(key)] = now();
        MHProfile.save();
        return n;
    };
    /** Bỏ ngang video: không trừ lượt, vẫn hồi (AdsShopItemManager.FinishWatchAds gốc). */
    api.cancel = function (key) { var s = S(); s.at[cdKey(key)] = now(); MHProfile.save(); };
    /** Gem của lượt thứ nth (1..): MHRules.freeGemAmount(avgGem) + bonus ở lượt chia hết bonusEvery. */
    api.gemAmount = function (nth) {
        var g = R().gem, v = MHRules.freeGemAmount(MHProfile.data().avgGem);
        if (nth > 0 && g.bonusEvery > 0 && nth % g.bonusEvery === 0) v += g.bonus;
        return v;
    };
    /** Gem lượt kế tiếp (chữ trên nút / đảo gem). */
    api.nextGem = function () { return api.gemAmount(api.used('gem') + 1); };
    /** Lượt kế tiếp có bonus không (chữ "+50 BONUS" trên thẻ). */
    api.nextBonus = function () { var g = R().gem, n = api.used('gem') + 1; return g.bonusEvery > 0 && n % g.bonusEvery === 0 ? g.bonus : 0; };
    /** Túi gem của gói ưu đãi theo gói gem `cfg.pack` (gốc 0,75 x gói: 900 / 1800 / 4800 -> đợt 13: 100 / 200 / 400). */
    api.bundleGems = function (cfg) { var t = R().bundle.gems; return t[Math.min(cfg.pack, t.length - 1)] || t[t.length - 1]; };
    /** Thẻ item k (0..2 Meteor / Storm / Freezer, 3 LUCKY BOX) -> id item cộng; Lucky Box rút ngẫu nhiên. */
    api.itemOf = function (k, rng) { return k < 3 ? k : Math.floor((rng || Math.random)() * 3); };
    api.KEYS = ['gem', 'item0', 'item1', 'item2', 'item3', 'heart', 'bundle'];
    api.dayKey = dayKey;
    return api;
})();
