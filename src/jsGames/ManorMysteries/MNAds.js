// FILE: src/jsGames/ManorMysteries/MNAds.js
/**
 * Quảng cáo Manor Mysteries trên hạ tầng portal (CasualAds + MyGameAds, cùng khung ASAds đã chạy máy), chỉ quảng cáo
 * (anh duyệt 30/11):
 *   - INTERSTITIAL chỉ ở chỗ nghỉ sau CASE SOLVED (bấm NEXT CASE / ALL CASES), từ vụ thứ INTER_FROM (2; anh 12/12 "sau 2 case đầu
 *     thì trước khi sang case mới có interstitial", trước là 5) trở đi (đếm mọi vụ
 *     đã xong), cách lần quảng cáo trước (chèn hoặc rewarded vừa xem) >= GAP_SEC (60) giây; van giãn cách Java vẫn chặn thêm.
 *   - REWARDED khi người chơi tự bấm: thêm gợi ý (mỗi vụ 3 lượt miễn phí, hết thì xem video +1), x2 xu ở CASE SOLVED.
 *   - BANNER neo đáy CHỈ trong bàn chơi (sảnh, hướng dẫn không banner); MNBoard chừa đáy theo bannerReserve().
 * Mọi đường gọi lại ĐÚNG MỘT lần, kể cả không có quảng cáo / quá hạn 15 s; về game qua CasualAds.afterAd.
 */
var MNAds = (function () {
    var CFG = { INTER_FROM: 2, GAP_SEC: 60 };
    var FALLBACK_MS = 15000, PLACE = 'ManorMysteries';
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
        try { Analytics.logEvent('mn_' + ev, 'count'); } catch (e) { /* bỏ qua */ }
    }

    /** Lý do chặn interstitial ('' = qua cổng của game). done = số vụ đã xong (tính cả vụ vừa xong). */
    function gate(done) {
        if ((done | 0) < CFG.INTER_FROM) return 'first_cases';
        if (_last && Date.now() - _last < CFG.GAP_SEC * 1000) return 'gap';
        return '';
    }

    /** Chỗ nghỉ sau CASE SOLVED (bấm NEXT CASE / ALL CASES): qua cổng thì xin interstitial rồi next(), không thì next() ngay. */
    function interAfter(done, reason, next) {
        next = once(next);
        var why = gate(done);
        if (why || typeof CasualAds === 'undefined' || !CasualAds.roundEnded) {
            if (why) cc.log('MNAds: inter ' + reason + ' chan ' + why);
            next();
            return;
        }
        _last = Date.now();
        try { CasualAds.roundEnded(next); } catch (e) { cc.log('MNAds.interAfter: ' + e); next(); }
    }

    function rewardReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }

    /** Rewarded: cb(true) khi xem đủ, cb(false) khi bỏ / không có. Xem xong -> tính lại cooldown interstitial. */
    function rewarded(reason, cb) {
        cb = once(cb);
        // gói test: cheat 'video giả' -> thưởng ngay, không gọi quảng cáo (thử nút x2 / gợi ý thêm)
        if (typeof MNCheat !== 'undefined' && MNCheat.on() && MNSave.get().cheat.rv) { log('rv_' + reason + '_fake'); after(function () { cb(true); }); return true; }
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
        timer = setTimeout(function () { cc.log('MNAds: qua han rewarded ' + reason); settle(); }, FALLBACK_MS);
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

    /** Cao banner ĐANG hiện (đơn vị cc.winSize, 0 = không có): chỉ đọc số JS đang nhớ (hỏi lại Java qua syncBannerHeight sẵn có). */
    function bannerNow() {
        var a = ads();
        if (!a || typeof CasualAds === 'undefined' || !CasualAds.attachBanner) return 0;
        try { if (a.syncBannerHeight) a.syncBannerHeight(); return a.getBannerHeight() || 0; } catch (e) { return 0; }
    }

    /**
     * Soi banner mỗi giây khi đang ở bàn chơi (anh 03/12, máy thật: banner đè cả thanh đáy, không bấm được NỘP).
     * Gốc: Java chỉ ghi chiều cao banner khi onAdLoaded đo được view > 0; lượt nạp xong đúng lúc banner đang ẩn (về sảnh, HOW TO
     * PLAY) -> Java nhớ 0, banner hiện lại vẫn báo 0 (getBannerHeightPx = 0) tới lượt nạp kế -> JS không nâng thanh. Nhịp 1 s của
     * CasualAds chỉ HỎI lại con số 0 đó. Cách chữa (như TriPeaks / Klondike 09/11): đang xin banner thì nhờ Java ĐO LẠI view
     * (MyGameAds.relayoutBanner - cùng đợt Java với getBannerHeightPx, cầu đã dò sống thì chắc chắn có; _callBannerJava tự chặn
     * khi cầu chưa dò / đứt): view đang hiện thật -> đo ra > 0 -> báo lên listener.
     *   kick: true = gọi đo lại lượt này. Trả { h (đv cc.winSize), wanted (màn đang xin banner), can (được phép hiện) }.
     */
    function bannerWatch(kick) {
        var a = ads(), r = { h: 0, wanted: false, can: false };
        if (!a || typeof CasualAds === 'undefined' || !CasualAds.attachBanner) return r;
        r.wanted = !!a._bannerWanted;
        try { r.can = !!(a.canShowBanner && a.canShowBanner()); } catch (e0) { r.can = false; }
        try { if (a.syncBannerHeight) a.syncBannerHeight(); r.h = a.getBannerHeight() || 0; } catch (e1) { r.h = 0; }
        if (kick && r.wanted && a._callBannerJava) { try { a._callBannerJava('relayoutBanner', '()V'); } catch (e2) { /* bỏ qua */ } }
        return r;
    }

    /** Gắn banner đáy cho layer; onHeight(h đơn vị cc.winSize) gọi ngay + mỗi lần đổi. false = không có hạ tầng. */
    function attachBanner(layer, onHeight) {
        if (typeof CasualAds === 'undefined' || !CasualAds.attachBanner || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return false;
        try { CasualAds.attachBanner(layer, PLACE, onHeight, MyGameAds.BannerAnchor.Bottom); return true; } catch (e) { cc.log('MNAds.attachBanner: ' + e); return false; }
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

    return { CFG: CFG, gate: gate, interAfter: interAfter, rewardReady: rewardReady, rewarded: rewarded,
             bannerReserve: bannerReserve, bannerNow: bannerNow, bannerWatch: bannerWatch, attachBanner: attachBanner, detachBanner: detachBanner, hideBanner: hideBanner,
             runStarted: runStarted, log: log, _reset: function () { _last = 0; } };
})();
