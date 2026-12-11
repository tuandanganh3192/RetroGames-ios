// FILE: src/jsGames/BattleMatch/BMAdShop.js
/**
 * BMAdShop — hạn mức video thưởng thay IAP của Tile Tamers (việc 19, anh 09/11/2026: "bỏ mua item bằng IAP trên shop, chuyển
 * qua dùng ads"; cơ chế chép từ bộ AdShop của game Monster Hunter đợt 13). Logic thuần (không cc), hằng ở BMRules.ADSHOP, dữ liệu
 * nằm trong hồ sơ BMProfile (trường `ads`, khởi tạo lười: hồ sơ cũ không mất gì, không cần đổi phiên bản hồ sơ).
 * Khoá hạn mức:
 *   'gem'              FREE GEMS (thẻ Shop thay mục gem IAP + đảo gem tab Home): MỘT bộ đếm chung, +20 gem, lượt 4 / 8 bonus +50
 *   'item0'..'item3'   +1 Meteor / Freezer / Revive, LUCKY BOX (+1 ngẫu nhiên): mỗi thẻ n lượt / ngày, hồi CHUNG cả mục ('item')
 *   'heart'            +5 tim (AddHeartPopup)
 *   'bundle'           gói ưu đãi: n video mỗi KHUNG 8 giờ (cùng cách chia khung với SpecialOfferScrollElement), không theo ngày
 * Luật:
 *   - Lượt chỉ trừ khi video xem HẾT (use); bỏ ngang (cancel) không trừ lượt nhưng vẫn bắt đầu hồi; không mở được video
 *     (no-fill) không trừ gì, không hồi.
 *   - Ngày tính theo đồng hồ MÁY (yyyymmdd địa phương). Chống tua giờ LÙI: nhớ mốc lớn nhất đã thấy (seen); giờ máy sớm hơn
 *     mốc quá ADSHOP.lag thì KHÔNG sang ngày / khung mới (lượt giữ nguyên) và thời gian hồi kẹp về tối đa một cd.
 *   - Trạng thái một khoá: 'ready' | 'cd' (đang hồi) | 'out' (hết lượt ngày / khung). "Không có video" do UI ghép thêm
 *     (BMShopPopups.adState) vì phụ thuộc SDK quảng cáo, không phải hồ sơ.
 * Nạp sau BMEconomy (chỉ đọc BMRules / BMProfile lúc gọi).
 */
var BMAdShop = (function () {
    var api = {};
    function R() { return BMRules.ADSHOP; }
    function now() { return BMProfile.now(); }
    function dayKey(ms) { var d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
    /** Mã khung 8 giờ của gói ưu đãi: ngày máy x 10 + (giờ < 8 ? 1 : giờ < 16 ? 2 : 3) — cùng ranh giới với BMEconomy.offerTimeCode. */
    function winKey(ms) { var h = new Date(ms).getHours(); return dayKey(ms) * 10 + (h < 8 ? 1 : (h < 16 ? 2 : 3)); }
    /** Loại hạn mức của khoá: item0..3 -> item; khác giữ nguyên. */
    function kind(key) { return R()[key.replace(/\d+$/, '')] || R().item; }
    /** Khoá đồng hồ hồi: thẻ item dùng chung 'item'. */
    function cdKey(key) { return /^item\d+$/.test(key) ? 'item' : key; }

    /** Trạng thái trong hồ sơ (khởi tạo lười) sau khi soát đồng hồ. */
    function S() {
        var p = BMProfile.data(), s = p.ads;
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
        var w = winKey(t);
        if (s.win !== w) { s.win = w; s.bw = 0; dirty = true; }
        if (dirty) BMProfile.save();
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
        if (t < at) { s.at[ck] = at = t; BMProfile.save(); }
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
        BMProfile.save();
        return n;
    };
    /** Bỏ ngang video: không trừ lượt, vẫn hồi (như AdsShopItemManager.FinishWatchAds gốc). */
    api.cancel = function (key) { var s = S(); s.at[cdKey(key)] = now(); BMProfile.save(); };
    /** Gem của lượt thứ nth (1..): ADSHOP.gem.amount + bonus ở lượt chia hết bonusEvery (lượt 4 / 8). */
    api.gemAmount = function (nth) {
        var g = R().gem, v = g.amount;
        if (nth > 0 && g.bonusEvery > 0 && nth % g.bonusEvery === 0) v += g.bonus;
        return v;
    };
    /** Gem lượt kế tiếp (chữ trên nút / đảo gem). */
    api.nextGem = function () { return api.gemAmount(api.used('gem') + 1); };
    /** Lượt kế tiếp có bonus không (dòng "+50 BONUS included!" trên khay). */
    api.nextBonus = function () { var g = R().gem, n = api.used('gem') + 1; return g.bonusEvery > 0 && n % g.bonusEvery === 0 ? g.bonus : 0; };
    /** Túi gem của gói ưu đãi id (BMData.bundles 0..3: Bronze / Silver / Silver / Golden) -> 100 / 200 / 300 / 500. */
    api.bundleGems = function (id) { var t = R().bundle.gems; return t[Math.max(0, Math.min(t.length - 1, id | 0))]; };
    /** Thẻ item k (0..2 Meteor / Freezer / Revive = chỉ số itemConfig, 3 LUCKY BOX) -> chỉ số item cộng (BMProfile.METEOR + chỉ số). */
    api.itemOf = function (k, rng) { return k < 3 ? k : Math.floor((rng || Math.random)() * 3); };
    api.ITEM_NAME = ['Meteor', 'Freezer', 'Revive'];
    api.KEYS = ['gem', 'item0', 'item1', 'item2', 'item3', 'heart', 'bundle'];
    api.dayKey = dayKey;
    api.winKey = winKey;
    return api;
})();
