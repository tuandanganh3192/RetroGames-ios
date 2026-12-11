// FILE: src/jsGames/BrewPop/BPMeta.js
/**
 * Luật meta Brew Pop! (số theo Foodie Pop gốc, E:/game research/extracted/foodpop/META-FEATURES.md):
 *  - thứ tự tiệm + mở tiệm kế khi thắng ngày 30 tiệm trước (map_metadata_config numRequiredLevels = 30);
 *  - nâng dụng cụ Lv1 -> Lv5 bằng xu (giá Burger Stall gốc cho tiệm 1, mục 1.5); trang trí bằng xu, xây đủ thưởng
 *    100 gem + 1 booster (rewardFullUpgrade);
 *  - giá booster 600 / 500 / 600 / 700 gem (4.4), hồi đầy tim 800 gem (6.2), x2 tốc độ: QC +8 phút, 1200 gem +20 phút (6.1);
 *  - quà ngày: ô miễn phí (ngày lẻ 15 phút tim vô hạn, ngày chẵn 50 gem) + thang 4 ô QC 100 / 150 gem, 15 phút tim, 200
 *    gem (7.2); điểm danh 7 ngày (7.3); gem miễn phí ở cửa hàng 3 lần QC / ngày x 100 (cửa hàng chỉ QC, không IAP);
 *  - 7 ngày đầu thắng là vào thẳng ngày sau, từ ngày 8 về sảnh (progress_scenario.firstLvOutHome = 8);
 *  - thưởng thắng: gem 20 / 60 / 100 theo độ khó, QC nhân 2 từ ngày 3 (reward_config, GAMEPLAY-RULES 7.2).
 * Thêm của mình (anh 13/11 tối: giữ 2 loại tiền, "nghĩ cách cho user kiếm kim cương và xem video để lấy kim cương"):
 *  - cửa hàng 5 lượt QC / ngày (gốc 3);
 *  - nút Free ở sảnh: QC +FREE_GEM.gems, chờ FREE_GEM.cd giây giữa 2 lượt, tối đa FREE_GEM.max lượt / ngày;
 *  - thiếu gem lúc mua (booster / cứu ván / hồi tim / x2): popup NOT ENOUGH GEMS có QC +NEED_AD.gems (NEED_AD.max / ngày);
 *  - giao món COMBO xN (N >= 3) trong ván: tip TIP[N] gem (cộng ngay, hiện trong ô gem lúc thắng, QC x2 nhân cả tip).
 *  - xu (anh 14/11 "dấu cộng ô xu dẫn tới shop nhưng shop không bán xu"): popup GET COINS (dấu "+" ô xu) / NOT ENOUGH
 *    COINS (nâng / xây thiếu xu): QC +COIN_AD.coins (COIN_AD.max / ngày, ~nửa ngày chơi) hoặc đổi GEM_TRADE.gems gem lấy
 *    GEM_TRADE.coins xu (1 QC gem = 100 gem ~ 1 QC xu = 150 xu; nâng dụng cụ ~1000 xu, 1 ngày thắng 200 - 450 xu).
 */
var BPMeta = (function () {
    var SHOPS = ['hut', 'cave', 'lava'];
    var DAYS = 30;
    var TOOL_COST = {
        // tiệm 1 thực đơn đồ ăn (13/11): giá gốc map Burger — vỉ = griddle, thớt = cutting board, bát bột = flour,
        // vạc dầu = fryer, vòi nước = coca
        hut: { griddle: [550, 1000, 1100, 1200], board: [450, 1050, 1150, 1250], coat: [750, 1050, 1150, 1250],
               cauldron: [700, 1050, 1150, 1250], filler: [600, 1000, 1150, 1250] },
        // tiệm 2 = giá map Coffee gốc (tools.json: board / pan / oven / maker / blender), tiệm 3 = map Ice Cream gốc
        cave: { grinder: [850, 1000, 1100, 1200], maker: [750, 1150, 1250, 1350], board: [550, 1550, 1750, 1850],
                oven: [700, 1750, 1850, 2000], cauldron: [600, 1750, 1850, 1950] },
        lava: { board: [550, 650, 1350, 1450], conemaker: [600, 750, 1600, 1700], blender: [650, 800, 1550, 1600],
                shaver: [600, 1250, 1400, 1500], mixer: [600, 1350, 1500, 1650] }
    };
    // trang trí sân (cùng 4 món / hình dc_* của sân tiệm 1, giá nhích theo tiệm)
    var DECOR = { hut: [['lantern', 200], ['flowers', 300], ['sign', 450], ['bench', 800]],
                  cave: [['lantern', 250], ['flowers', 350], ['sign', 500], ['bench', 900]],
                  lava: [['lantern', 300], ['flowers', 400], ['sign', 550], ['bench', 1000]] };
    var DECOR_REWARD = { gems: 100, stack: 1 };
    var BOOST_PRICE = { pick: 600, shift: 500, auto: 600, stack: 700 };
    var LIFE_REFILL = 800, X2_AD_MIN = 8, X2_GEM_MIN = 20, X2_GEMS = 1200;
    var DAILY_ADS = [{ gems: 100 }, { gems: 150 }, { inf: 15 }, { gems: 200 }];
    var LOGIN7 = [{ gems: 50 }, { pick: 1 }, { gems: 100 }, { shift: 1 }, { gems: 150 }, { auto: 1 },
                  { gems: 200, stack: 1, inf: 30 }];
    var SHOP_ADS = 5, SHOP_AD_GEMS = 100;
    var FREE_GEM = { gems: 60, cd: 15 * 60, max: 8 }, NEED_AD = { gems: 100, max: 5 };
    var COIN_AD = { coins: 150, max: 5 }, GEM_TRADE = { gems: 300, coins: 500 };
    var TIP = [0, 0, 0, 2, 3, 5];                         // TIP[combo] (combo > 5 lấy TIP[5])
    var OUT_HOME_FROM = 8, HOME_EVERY = 4, BONUS_ADS_FROM = 3;

    function shopIndex(id) { return SHOPS.indexOf(id); }

    /** Tiệm mở chưa: tiệm đầu luôn mở; tiệm sau cần tiệm trước thắng ngày 30. */
    function unlocked(id) {
        var i = shopIndex(id);
        if (i <= 0) return true;
        var prev = BPSave.get().shops[SHOPS[i - 1]];
        return !!(prev && prev.best >= DAYS);
    }

    /** Tiệm có màn chơi chưa (tiệm 2 - 3 đang làm). */
    function playable(id) { return typeof BPLevels !== 'undefined' && !!BPLevels[id] && !!BPShops.byId(id); }

    function toolLevel(shop, tool) { return Math.max(1, Math.min(5, (BPSave.shop(shop).tools[tool] || 1))); }

    /** Giá nâng tiếp theo của dụng cụ (0 = đã tối đa). */
    function toolCost(shop, tool) {
        var lv = toolLevel(shop, tool), t = TOOL_COST[shop] && TOOL_COST[shop][tool];
        return (!t || lv >= 5) ? 0 : t[lv - 1];
    }

    function upgradeTool(shop, tool) {
        var c = toolCost(shop, tool);
        if (!c || !BPSave.spendCoins(c)) return false;
        var r = BPSave.shop(shop);
        r.tools[tool] = toolLevel(shop, tool) + 1;
        BPSave.flush();
        return true;
    }

    function decorList(shop) { return DECOR[shop] || []; }

    function decorBuilt(shop) {
        var L = decorList(shop), r = BPSave.shop(shop), n = 0;
        for (var i = 0; i < L.length; i++) if (r.decor[L[i][0]]) n++;
        return n;
    }

    /** Xây trang trí; xây đủ thì thưởng. Trả 'ok' | 'full' (vừa xây đủ) | false. */
    function buildDecor(shop, id) {
        var L = decorList(shop), r = BPSave.shop(shop), cost = 0;
        for (var i = 0; i < L.length; i++) if (L[i][0] === id) cost = L[i][1];
        if (!cost || r.decor[id] || !BPSave.spendCoins(cost)) return false;
        r.decor[id] = 1;
        if (decorBuilt(shop) >= L.length && !r.decorRw) { r.decorRw = 1; BPSave.grant(DECOR_REWARD); return 'full'; }
        BPSave.flush();
        return 'ok';
    }

    /** Số hạng mục nâng cấp đủ xu (chấm đỏ trên nút Upgrade). */
    function affordable(shop) {
        var P = BPSave.get(), n = 0, T = TOOL_COST[shop] || {}, k;
        for (k in T) if (T.hasOwnProperty(k)) { var c = toolCost(shop, k); if (c && P.coins >= c) n++; }
        var L = decorList(shop), r = BPSave.shop(shop);
        for (var i = 0; i < L.length; i++) if (!r.decor[L[i][0]] && P.coins >= L[i][1]) n++;
        return n;
    }

    /* ── quà ngày / điểm danh ─────────────────────────────────────────────────────────────────────────────── */

    function dailyState() {
        var D = BPSave.get().daily, t = BPSave.today();
        if (D.date !== t) { D.date = t; D.free = 0; D.ads = 0; BPSave.flush(); }
        return D;
    }

    /** Ô miễn phí hôm nay: ngày đăng nhập lẻ = 15 phút tim vô hạn, chẵn = 50 gem (mockup vẽ ô 50 gem). */
    function dailyFree() { return (BPSave.get().login.days % 2 === 1) ? { inf: 15 } : { gems: 50 }; }

    function dailyClaimable() { var D = dailyState(); return !D.free || D.ads < DAILY_ADS.length; }

    /** Ghi nhận đăng nhập ngày mới (gọi lúc vào game). */
    function touchLogin() {
        var L = BPSave.get().login, t = BPSave.today();
        if (L.last !== t) {
            L.last = t;
            L.days = (L.days || 0) + 1;
            L.ready = 1;                                   // hôm nay được nhận 1 ô điểm danh
            if (L.n >= LOGIN7.length) L.n = 0;             // hết vòng 7 ngày thì quay lại ngày 1
            BPSave.flush();
        }
        return L;
    }

    function loginClaimable() { var L = BPSave.get().login; return !!L.ready && L.n < LOGIN7.length; }

    function claimLogin() {
        var L = BPSave.get().login;
        if (!loginClaimable()) return null;
        var r = LOGIN7[L.n];
        BPSave.grant(r);
        L.n++;
        L.ready = 0;
        BPSave.flush();
        return r;
    }

    function shopAdsLeft() {
        var S = BPSave.get().shopAds, t = BPSave.today();
        if (S.date !== t) { S.date = t; S.n = 0; }
        return Math.max(0, SHOP_ADS - S.n);
    }

    /** Nút Free ở sảnh: { left: lượt còn hôm nay, wait: giây chờ tới lượt kế (0 = sẵn sàng) }. */
    function freeGem() {
        var S = BPSave.get().gemAds, t = BPSave.today();
        if (S.date !== t) { S.date = t; S.n = 0; S.next = 0; }
        var left = Math.max(0, FREE_GEM.max - S.n);
        return { left: left, wait: left > 0 ? Math.max(0, Math.ceil((S.next - Date.now()) / 1000)) : 0 };
    }

    /** Đã xem xong QC của nút Free: cộng gem, đặt giờ chờ lượt kế. */
    function claimFreeGem() {
        var S = BPSave.get().gemAds;
        freeGem();
        S.n++;
        S.next = Date.now() + FREE_GEM.cd * 1000;
        BPSave.grant({ gems: FREE_GEM.gems });
        return FREE_GEM.gems;
    }

    function needAdsLeft() {
        var S = BPSave.get().needAds, t = BPSave.today();
        if (S.date !== t) { S.date = t; S.n = 0; }
        return Math.max(0, NEED_AD.max - S.n);
    }

    function claimNeedAd() {
        needAdsLeft();
        BPSave.get().needAds.n++;
        BPSave.grant({ gems: NEED_AD.gems });
        return NEED_AD.gems;
    }

    /** Popup thiếu xu / GET COINS: lượt QC xu còn hôm nay. */
    function coinAdsLeft() {
        var S = BPSave.get().coinAds, t = BPSave.today();
        if (S.date !== t) { S.date = t; S.n = 0; }
        return Math.max(0, COIN_AD.max - S.n);
    }

    function claimCoinAd() {
        coinAdsLeft();
        BPSave.get().coinAds.n++;
        BPSave.grant({ coins: COIN_AD.coins });
        return COIN_AD.coins;
    }

    /** Tip gem khi giao món thứ `combo` liền tay (0 = không tip). */
    function tipOf(combo) { return TIP[Math.min(combo, TIP.length - 1)] || 0; }

    /** Ngày khó: 0 thường / 1 Hard / 2 Super Hard (theo màn sinh sẵn). */
    function diff(shop, day) {
        var L = BPLevels[shop];
        var lv = L && L[Math.min(day, L.length) - 1];
        return lv ? (lv.diff | 0) : 0;
    }

    return {
        SHOPS: SHOPS, DAYS: DAYS, BOOST_PRICE: BOOST_PRICE, LIFE_REFILL: LIFE_REFILL, X2_AD_MIN: X2_AD_MIN,
        X2_GEM_MIN: X2_GEM_MIN, X2_GEMS: X2_GEMS, DAILY_ADS: DAILY_ADS, LOGIN7: LOGIN7, SHOP_ADS: SHOP_ADS,
        SHOP_AD_GEMS: SHOP_AD_GEMS, FREE_GEM: FREE_GEM, NEED_AD: NEED_AD, OUT_HOME_FROM: OUT_HOME_FROM, HOME_EVERY: HOME_EVERY, BONUS_ADS_FROM: BONUS_ADS_FROM, TOOL_COST: TOOL_COST,
        unlocked: unlocked, playable: playable, toolLevel: toolLevel, toolCost: toolCost, upgradeTool: upgradeTool,
        decorList: decorList, decorBuilt: decorBuilt, buildDecor: buildDecor, affordable: affordable,
        dailyState: dailyState, dailyFree: dailyFree, dailyClaimable: dailyClaimable, touchLogin: touchLogin,
        loginClaimable: loginClaimable, claimLogin: claimLogin, shopAdsLeft: shopAdsLeft, diff: diff,
        freeGem: freeGem, claimFreeGem: claimFreeGem, needAdsLeft: needAdsLeft, claimNeedAd: claimNeedAd, tipOf: tipOf,
        COIN_AD: COIN_AD, GEM_TRADE: GEM_TRADE, coinAdsLeft: coinAdsLeft, claimCoinAd: claimCoinAd, DECOR_REWARD: DECOR_REWARD
    };
})();
