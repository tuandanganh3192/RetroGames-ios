// FILE: src/jsGames/SweetDash/SDAds.js
/**
 * Quảng cáo Gummy Rush (mã SweetDash) trên hạ tầng của portal (cùng API ASAds Attic Stash / SHAds: CasualAds + MyGameAds), không thêm hàm Java:
 *   - INTERSTITIAL chỉ ở chỗ nghỉ: bấm PLAY AGAIN / HOME trên bảng kết quả. Cổng của game xét TRƯỚC van portal
 *     (CasualAds.roundEnded -> giãn cách bên Java): ván thứ >= INTER_FROM (3), tổng giây chơi >= NEW_PLAYER_SEC (10 phút đầu
 *     không chèn), cách lần quảng cáo trước (chèn hoặc rewarded xem xong) >= CD giây. Số gom ở CFG.
 *   - REWARDED khi người chơi tự bấm: HỒI SINH 1 lần / ván.
 *   - BANNER CHỈ trong lúc chạy (sảnh / màn nạp hideBanner — luật studio 14/11), neo MÉP TRÊN giữa: hai góc dưới là nút
 *     NHẢY / TRƯỢT và cả nửa màn là vùng chạm, banner đáy sẽ ăn chạm nhầm. HUD trên né hộp banner (SDPlay._layoutHud).
 * Mọi đường gọi lại ĐÚNG MỘT lần, kể cả không có quảng cáo / quá hạn 15 s; về game qua CasualAds.afterAd.
 */
var SDAds = (function () {
    var CFG = { INTER_FROM: 3, NEW_PLAYER_SEC: 600, CD: 90 };
    var FALLBACK_MS = 15000, PLACE = 'SweetDash', BANNER_DP = 50;
    var _last = 0;

    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }
    function after(fn) { if (typeof CasualAds !== 'undefined' && CasualAds.afterAd) CasualAds.afterAd(fn); else fn(); }
    function once(fn) {
        var done = false;
        return function () { if (done) return; done = true; if (fn) fn.apply(null, arguments); };
    }
    function log(ev) {
        if (typeof Analytics === 'undefined' || !Analytics.logEvent) return;
        try { Analytics.logEvent('sd_' + ev, 'count'); } catch (e) { /* bỏ qua */ }
    }

    /** Lý do chặn interstitial ('' = qua cổng game). runNo = số ván đã chơi (kể ván vừa xong). */
    function gate(runNo) {
        if ((runNo | 0) < CFG.INTER_FROM) return 'first_runs';
        if ((SDSave.get().playSec || 0) < CFG.NEW_PLAYER_SEC) return 'new_player';
        if (_last && Date.now() - _last < CFG.CD * 1000) return 'cooldown';
        return '';
    }

    function interAfter(runNo, reason, next) {
        next = once(next);
        var why = gate(runNo);
        if (why || typeof CasualAds === 'undefined' || !CasualAds.roundEnded) {
            if (why) cc.log('SDAds: inter ' + reason + ' chan ' + why);
            next();
            return;
        }
        _last = Date.now();
        try { CasualAds.roundEnded(next); } catch (e) { cc.log('SDAds.interAfter: ' + e); next(); }
    }

    function rewardReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }

    /** Rewarded: cb(true) khi xem đủ, cb(false) khi bỏ / không có. Xem xong -> tính lại giãn cách interstitial. */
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
        timer = setTimeout(function () { cc.log('SDAds: qua han rewarded ' + reason); settle(); }, FALLBACK_MS);
        return true;
    }

    function dpu() {
        try {
            var dpi = cc.Device && cc.Device.getDPI ? cc.Device.getDPI() : 0, sx = cc.view && cc.view.getScaleX ? cc.view.getScaleX() : 1;
            return dpi > 0 && sx > 0 ? dpi / 160 / sx : 0;     // đơn vị thiết kế cho mỗi dp
        } catch (e) { return 0; }
    }

    /** Cao banner dự kiến (đơn vị cc.winSize): max(đang hiện, 50 dp theo DPI khi được phép hiện). */
    function bannerReserve() {
        var a = ads(), now = 0, exp = 0;
        if (!a || typeof CasualAds === 'undefined' || !CasualAds.attachBanner) return 0;
        try { if (a.syncBannerHeight) a.syncBannerHeight(); now = a.getBannerHeight() || 0; } catch (e) { now = 0; }
        try { if (a.canShowBanner && a.canShowBanner()) exp = BANNER_DP * dpu(); } catch (e2) { exp = 0; }
        return Math.max(now, exp);
    }

    /** Bề ngang banner dự kiến (đv): 320 dp điện thoại, 728 dp máy tính bảng (cạnh ngắn >= 600 dp); không biết DPI -> 0,45 màn. */
    function bannerWidth() {
        var k = dpu(), ws = cc.winSize;
        if (!(k > 0)) return ws.width * 0.45;
        var shortDp = Math.min(ws.width, ws.height) / k;
        return (shortDp >= 600 ? 728 : 320) * k;
    }

    function attachBanner(layer, onHeight) {
        if (typeof CasualAds === 'undefined' || !CasualAds.attachBanner || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return false;
        try { CasualAds.attachBanner(layer, PLACE, onHeight, MyGameAds.BannerAnchor.Top); return true; } catch (e) { cc.log('SDAds.attachBanner: ' + e); return false; }
    }

    /** Ván rời đi: gỡ listener + hạ banner (sảnh của game nằm trong cùng scene, không qua GuiRetroGames hạ hộ). */
    function detachBanner(layer) {
        try { if (typeof CasualAds !== 'undefined' && CasualAds.detachBanner) CasualAds.detachBanner(layer); } catch (e) { /* bỏ qua */ }
        hideBanner();
    }

    function hideBanner() {
        var a = ads();
        try { if (a && a.hideBanner) a.hideBanner(); } catch (e) { /* bỏ qua */ }
    }

    function runStarted() {
        if (typeof CasualAds !== 'undefined' && CasualAds.runStarted) { try { CasualAds.runStarted(); } catch (e) { /* bỏ qua */ } }
    }

    return { CFG: CFG, gate: gate, interAfter: interAfter, rewardReady: rewardReady, rewarded: rewarded, bannerReserve: bannerReserve,
             bannerWidth: bannerWidth, attachBanner: attachBanner, detachBanner: detachBanner, hideBanner: hideBanner,
             runStarted: runStarted, log: log, dpu: dpu, _reset: function () { _last = 0; } };
})();
