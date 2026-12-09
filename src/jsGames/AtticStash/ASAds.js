// FILE: src/jsGames/AtticStash/ASAds.js
/**
 * Quảng cáo Attic Stash trên hạ tầng của portal (cùng API Sky Sand SHAds: CasualAds + MyGameAds), chỉ quảng cáo:
 *   - INTERSTITIAL chỉ ở chỗ nghỉ (sau thắng bấm NEXT, sau thua bấm TRY AGAIN, rời màn về sảnh) — không bao giờ giữa thao tác.
 *     Cổng riêng của game (R3 Find The Cat 2 + Search It, 20/11), xét TRƯỚC van của portal (CasualAds.roundEnded -> van
 *     giãn cách bên Java):
 *       1. màn vừa chơi >= INTER_FROM (5);
 *       2. tổng giây chơi thật >= NEW_PLAYER_SEC (15 phút đầu không quảng cáo chèn);
 *       3. từ lần quảng cáo trước (chèn HOẶC rewarded vừa xem xong — xem RV xong là tính lại từ đầu) >= cooldown(màn) =
 *          max(45, 120 - 5 x màn) giây.
 *     Mọi số gom ở CFG để sau đẩy qua KV (inter_config) mà không đổi luật.
 *   - REWARDED khi người chơi tự bấm: hồi sinh +2 ô, booster hết lượt, thưởng cuối màn x3 xu, bong bóng gợi ý.
 *   - BANNER neo đáy CHỈ trong màn chơi (không ở sảnh, không ở màn 1 hướng dẫn) — luật studio 14/11; chỗ chừa đáy 160 px
 *     thiết kế (LAYOUT banner_h), banner thật cao hơn thì ASBoard thu stage.
 * Mọi đường gọi lại ĐÚNG MỘT lần, kể cả không có quảng cáo / quá hạn 15 s; về game qua CasualAds.afterAd.
 */
var ASAds = (function () {
    var CFG = { INTER_FROM: 5, NEW_PLAYER_SEC: 900, CD_MAX: 120, CD_STEP: 5, CD_MIN: 45 };
    var FALLBACK_MS = 15000, PLACE = 'AtticStash';
    var _last = 0;              // ms lúc quảng cáo gần nhất (chèn hoặc rewarded xem xong) trong phiên

    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }

    function after(fn) {
        if (typeof CasualAds !== 'undefined' && CasualAds.afterAd) CasualAds.afterAd(fn); else fn();
    }

    function once(fn) {
        var done = false;
        return function () { if (done) return; done = true; if (fn) fn.apply(null, arguments); };
    }

    function log(ev) {
        if (typeof Analytics === 'undefined' || !Analytics.logEvent) return;
        try { Analytics.logEvent('as_' + ev, 'count'); } catch (e) { /* bỏ qua */ }
    }

    function cooldown(level) { return Math.max(CFG.CD_MIN, CFG.CD_MAX - CFG.CD_STEP * (level | 0)); }

    /** Lý do chặn interstitial ('' = qua cổng của game). */
    function gate(level) {
        if ((level | 0) < CFG.INTER_FROM) return 'first_level';
        var P = ASSave.get();
        if ((P.playSec || 0) < CFG.NEW_PLAYER_SEC) return 'new_player';
        if (_last && Date.now() - _last < cooldown(level) * 1000) return 'cooldown';
        return '';
    }

    /**
     * Chỗ nghỉ sau màn `level` (thắng / thua / về sảnh): qua cổng thì xin interstitial (CasualAds.roundEnded) rồi next(),
     * không thì next() ngay.
     */
    function interAfter(level, reason, next) {
        next = once(next);
        var why = gate(level);
        if (why || typeof CasualAds === 'undefined' || !CasualAds.roundEnded) {
            if (why) cc.log('ASAds: inter ' + reason + ' chan ' + why);
            next();
            return;
        }
        _last = Date.now();
        try { CasualAds.roundEnded(next); } catch (e) { cc.log('ASAds.interAfter: ' + e); next(); }
    }

    function rewardReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }

    /** Rewarded: cb(true) khi xem đủ, cb(false) khi bỏ / không có. Xem xong -> tính lại cooldown interstitial. */
    function rewarded(reason, cb) {
        cb = once(cb);
        var a = ads(), got = false, shown = false, timer = null;
        var settle = once(function () {
            if (timer) clearTimeout(timer);
            log('rv_' + reason + (got ? '_done' : '_skip'));
            if (got) _last = Date.now();
            after(function () { cb(got); });
        });
        if (a) {
            try { shown = a.showRewardedForReward(function () { got = true; }, settle); } catch (e) { shown = false; }
        }
        if (!shown) { cb(false); return false; }
        timer = setTimeout(function () { cc.log('ASAds: qua han rewarded ' + reason); settle(); }, FALLBACK_MS);
        return true;
    }

    // ---------------------------------------------------------------- banner đáy (chỉ trong màn chơi)
    var BANNER_DP = 50;

    /** Cao banner dự kiến (đơn vị cc.winSize): max(đang hiện, 50 dp theo DPI máy khi được phép hiện banner). */
    function bannerReserve() {
        var a = ads(), now = 0, exp = 0;
        if (!a || typeof CasualAds === 'undefined' || !CasualAds.attachBanner) return 0;
        try { if (a.syncBannerHeight) a.syncBannerHeight(); now = a.getBannerHeight() || 0; } catch (e) { now = 0; }
        try {
            if (a.canShowBanner && a.canShowBanner() && cc.Device && cc.Device.getDPI) {
                var dpi = cc.Device.getDPI(), sy = cc.view && cc.view.getScaleY ? cc.view.getScaleY() : 1;
                if (dpi > 0 && sy > 0) exp = BANNER_DP * dpi / 160 / sy;
            }
        } catch (e2) { exp = 0; }
        return Math.max(now, exp);
    }

    /** Gắn banner đáy cho layer; onHeight(h đơn vị cc.winSize) gọi ngay + mỗi lần đổi. false = không có hạ tầng. */
    function attachBanner(layer, onHeight) {
        if (typeof CasualAds === 'undefined' || !CasualAds.attachBanner || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return false;
        try { CasualAds.attachBanner(layer, PLACE, onHeight, MyGameAds.BannerAnchor.Bottom); return true; } catch (e) { cc.log('ASAds.attachBanner: ' + e); return false; }
    }

    /** Bàn rời đi: CHỈ gỡ listener (bàn -> bàn: bàn mới đã showBanner trước khi bàn cũ rời; hide lúc này = mất banner). */
    function detachBanner(layer) {
        try { if (typeof CasualAds !== 'undefined' && CasualAds.detachBanner) CasualAds.detachBanner(layer); } catch (e) { /* bỏ qua */ }
    }

    /** Sảnh / màn hướng dẫn không có banner. */
    function hideBanner() {
        var a = ads();
        try { if (a && a.hideBanner) a.hideBanner(); } catch (e) { /* bỏ qua */ }
    }

    function runStarted() {
        if (typeof CasualAds !== 'undefined' && CasualAds.runStarted) { try { CasualAds.runStarted(); } catch (e) { /* bỏ qua */ } }
    }

    return { CFG: CFG, cooldown: cooldown, gate: gate, interAfter: interAfter, rewardReady: rewardReady, rewarded: rewarded,
             bannerReserve: bannerReserve, attachBanner: attachBanner, detachBanner: detachBanner, hideBanner: hideBanner,
             runStarted: runStarted, log: log, _reset: function () { _last = 0; } };
})();
