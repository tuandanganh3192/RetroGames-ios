// FILE: src/jsGames/HopBox/HBAds.js
/**
 * Quảng cáo Chick Carton trên hạ tầng chung của portal (CasualAds + MyGameAds), chỉ quảng cáo (không IAP):
 *   - INTERSTITIAL ở kết màn, TRƯỚC trang LEVEL COMPLETE (thứ tự gốc), từ kết màn `interStartLevel` (mặc định 5 - anh chốt
 *     20/11 "cho sớm hơn", gốc 15), cách lần trước >= 60 s (gốc inter_cd; van Java minAdIntervalSeconds vẫn chặn thêm).
 *     Lần đầu trong ngày có MÀN BÁO TRƯỚC QC (<= 1 / ngày, <= 5 lần trong đời) - HBFlow bước 'inter'.
 *     Số đọc từ config KV của gói (worker /config/<gói>): khoá `hopbox.interStartLevel` hoặc `hbInterStartLevel`; đổi số không
 *     cần code / CDN. Game tự hỏi config 1 lần mỗi phiên (RemoteConfig của portal không giữ trường lạ), nhớ vào localStorage.
 *   - REWARDED khi người chơi tự bấm (booster hết lượt, Extra Bonus, quà Daily Gift 2-5, Help me...).
 *   - BANNER neo đáy CHỈ trong màn chơi từ màn `bannerStartLevel` (14, gốc server bật từ 14) - đợt 1 (màn 1-10) chưa có banner
 *     nhưng bàn vẫn CHỪA dải kem đáy (như mockup) để bố cục không nhảy khi banner bật. Sảnh không banner.
 * Mọi đường gọi lại ĐÚNG MỘT lần, kể cả không có QC / quá hạn 15 s; về game qua CasualAds.afterAd (#535, sập sau QC).
 */
var HBAds = (function () {
    var FALLBACK_MS = 15000, PLACE = 'HopBox', BANNER_DP = 50;
    var CFG = { interStartLevel: 5, interGapSec: 60, noticePerDay: 1, noticeLife: 5, bannerStartLevel: 14 };
    var _last = 0, _cfgAsked = false, CFG_KEY = (typeof HBSave !== 'undefined' ? HBSave.PREFIX : 'hb_') + 'cfg';

    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }
    function after(fn) { if (typeof CasualAds !== 'undefined' && CasualAds.afterAd) CasualAds.afterAd(fn); else fn(); }
    function once(fn) { var d = false; return function () { if (d) return; d = true; if (fn) fn.apply(null, arguments); }; }
    function log(ev) {
        if (typeof Analytics === 'undefined' || !Analytics.logEvent) return;
        try { Analytics.logEvent('hb_' + ev, 'count'); } catch (e) { /* bỏ qua */ }
    }

    function applyCfg(o) {
        if (!o || typeof o !== 'object') return;
        var n = Number(o.interStartLevel);
        if (isFinite(n) && n >= 1) CFG.interStartLevel = Math.floor(n);
        n = Number(o.interGapSec);
        if (isFinite(n) && n >= 0) CFG.interGapSec = n;
        n = Number(o.bannerStartLevel);
        if (isFinite(n) && n >= 1) CFG.bannerStartLevel = Math.floor(n);
    }
    /** Nạp config: bản nhớ cũ ngay, rồi hỏi worker 1 lần / phiên (không chặn game). */
    function loadCfg() {
        try { applyCfg(JSON.parse(cc.sys.localStorage.getItem(CFG_KEY) || 'null')); } catch (e) { /* bỏ qua */ }
        if (_cfgAsked || typeof HttpUtils === 'undefined' || typeof JsonRemoteConfig === 'undefined') return;
        _cfgAsked = true;
        try {
            var rc = JsonRemoteConfig.getInstance(), url = rc.REMOTE_CONFIG_URL;
            if (!url) return;
            HttpUtils.get(url, function (ok, data) {
                if (ok !== true || !data || typeof data !== 'object') return;
                var o = data.hopbox || {};
                if (o.interStartLevel === undefined && data.hbInterStartLevel !== undefined) o.interStartLevel = data.hbInterStartLevel;
                applyCfg(o);
                try { cc.sys.localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } catch (e2) { /* bỏ qua */ }
                cc.log('HBAds: cfg interStart ' + CFG.interStartLevel + ' gap ' + CFG.interGapSec + ' banner ' + CFG.bannerStartLevel);
            });
        } catch (e3) { cc.log('HBAds.loadCfg: ' + e3); }
    }
    function cfg() { return CFG; }

    function nowMs() { return Date.now(); }
    function gameAdsReady() {
        var a = ads();
        try { return !!(a && a.isGameAdsReady()); } catch (e) { return false; }
    }
    /** Có xét chiếu interstitial sau màn này không (cổng riêng của game; van Java xét sau). */
    function interDue(level) {
        if (level < CFG.interStartLevel) return false;
        var P = HBSave.get(), last = Math.max(_last, P.ads.last || 0);
        if (last && nowMs() - last < CFG.interGapSec * 1000) return false;
        return gameAdsReady();
    }
    /** Màn báo trước QC: lần đầu trong ngày, tối đa 5 lần trong đời. */
    function noticeDue() {
        var P = HBSave.get(), k = HBMeta.dayKey();
        return P.ads.noticeDay !== k && (P.ads.noticeN | 0) < CFG.noticeLife;
    }
    function noticeShown() {
        var P = HBSave.get();
        P.ads.noticeDay = HBMeta.dayKey();
        P.ads.noticeN = (P.ads.noticeN | 0) + 1;
        HBSave.flush();
    }
    /** Chiếu interstitial rồi next() (đúng 1 lần). */
    function showInter(next) {
        next = once(next);
        if (typeof CasualAds === 'undefined' || !CasualAds.showThen) { next(); return; }
        _last = nowMs();
        var P = HBSave.get();
        P.ads.last = _last;
        HBSave.flush();
        log('inter');
        try { CasualAds.showThen('hb_level_end', next); } catch (e) { cc.log('HBAds.showInter: ' + e); next(); }
    }

    function rewardReady() {
        var a = ads();
        if (!a) return typeof HB_TEST_REWARD !== 'undefined' && HB_TEST_REWARD;
        try { return !!a.isRewardedForRewardReady(); } catch (e) { return false; }
    }
    /** Rewarded: cb(true) khi xem đủ, cb(false) khi bỏ / không có. Xem xong tính lại khoảng cách interstitial. */
    function rewarded(reason, cb) {
        cb = once(cb);
        var a = ads(), got = false, shown = false, timer = null;
        if (!a && typeof HB_TEST_REWARD !== 'undefined' && HB_TEST_REWARD) { cb(true); return true; }
        var settle = once(function () {
            if (timer) clearTimeout(timer);
            if (got) {
                _last = nowMs();
                // số QC thưởng đã xem TRỌN ĐỜI (gốc CanUpdateDelayedBoardModeTrigger: ô khoá map hole chỉ khi >= 3)
                try { var P = HBSave.get(); P.ads.rv = (P.ads.rv | 0) + 1; HBSave.flush(); } catch (e) { /* bỏ qua */ }
            }
            log('reward_' + reason + (got ? '_done' : '_skip'));
            after(function () { cb(got); });
        });
        if (a) { try { shown = a.showRewardedForReward(function () { got = true; }, settle); } catch (e) { shown = false; } }
        if (!shown) { cb(false); return false; }
        timer = setTimeout(function () { cc.log('HBAds: qua han rewarded ' + reason); settle(); }, FALLBACK_MS);
        return true;
    }

    // ---------------------------------------------------------------- banner đáy
    function bannerOn(level) { return level >= CFG.bannerStartLevel; }
    /** Chỗ chừa đáy (đơn vị stage) khi banner được phép: max(cao banner đang hiện, 50 dp theo DPI). */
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
    function attachBanner(layer, onHeight) {
        if (typeof CasualAds === 'undefined' || !CasualAds.attachBanner || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return false;
        try { CasualAds.attachBanner(layer, PLACE, onHeight, MyGameAds.BannerAnchor.Bottom); return true; } catch (e) { cc.log('HBAds.attachBanner: ' + e); return false; }
    }
    /** Bàn rời đi: CHỈ gỡ listener (bàn -> bàn: bàn mới đã show trước khi bàn cũ rời, hide lúc này = mất banner). */
    function detachBanner(layer) {
        try { if (typeof CasualAds !== 'undefined' && CasualAds.detachBanner) CasualAds.detachBanner(layer); } catch (e) { /* bỏ qua */ }
    }
    function hideBanner() {
        var a = ads();
        try { if (a && a.hideBanner) a.hideBanner(); } catch (e) { /* bỏ qua */ }
    }

    return { cfg: cfg, loadCfg: loadCfg, interDue: interDue, noticeDue: noticeDue, noticeShown: noticeShown, showInter: showInter,
             rewardReady: rewardReady, rewarded: rewarded, bannerOn: bannerOn, bannerReserve: bannerReserve,
             attachBanner: attachBanner, detachBanner: detachBanner, hideBanner: hideBanner, gameAdsReady: gameAdsReady };
})();
