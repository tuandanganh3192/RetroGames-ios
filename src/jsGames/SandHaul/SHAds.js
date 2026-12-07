// FILE: src/jsGames/SandHaul/SHAds.js
/**
 * Quảng cáo Sky Sand: Airport Jam trên hạ tầng của portal (anh chốt 12/11: chỉ quảng cáo, không IAP):
 *   - interstitial sau mỗi màn THẮNG hoặc THUA (bấm CONTINUE / TRY AGAIN / HOME) qua CasualAds.roundEnded -> chung van
 *     tần suất của mọi game casual (đếm ván ROUNDS_PER_AD + van giãn cách bên Java, lượt miễn phí đầu đời);
 *   - rewarded khi người chơi tự bấm: hồi sinh / thêm chỗ (FREE), CLAIM x3, thêm 1 đạo cụ (FREE) — như DCAds / CardAds;
 *   - banner NEO ĐÁY trong màn chơi (anh 14/11: "thêm banner và bên dưới bàn chơi, nhớ điều chỉnh linh hoạt UI"), trừ màn
 *     hướng dẫn; sảnh không có banner. bannerReserve() = chỗ chừa lúc dựng màn, SHBoard dồn bàn chơi lên trên chỗ đó.
 * Mọi đường gọi lại đúng MỘT lần, kể cả khi không có quảng cáo / quá hạn 15 s; về game qua CasualAds.afterAd (chờ GL dựng
 * lại sau activity quảng cáo, #535). Chạy ngoài portal (harness) thì không có MyGameAds: rewarded báo false ngay.
 */
var SHAds = (function () {
    var FALLBACK_MS = 15000;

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

    /** Hết một màn (thắng / thua): xét chiếu interstitial theo luật chung rồi next(). */
    function roundEnded(next) {
        next = once(next);
        if (typeof CasualAds !== 'undefined' && CasualAds.roundEnded) {
            try { CasualAds.roundEnded(next); return; } catch (e) { cc.log('SHAds.roundEnded: ' + e); }
        }
        next();
    }

    function rewardReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }

    /** Rewarded: cb(true) khi xem đủ, cb(false) khi bỏ / không có. */
    function rewarded(reason, cb) {
        cb = once(cb);
        var a = ads(), got = false, shown = false, timer = null;
        var settle = once(function () {
            if (timer) clearTimeout(timer);
            if (typeof Analytics !== 'undefined' && Analytics.logEvent) {
                try { Analytics.logEvent('sh_reward_' + reason + (got ? '_done' : '_skip'), 'count'); } catch (e0) { /* bỏ qua */ }
            }
            after(function () { cb(got); });
        });
        if (a) {
            try { shown = a.showRewardedForReward(function () { got = true; }, settle); } catch (e) { shown = false; }
        }
        if (!shown) { cb(false); return false; }
        timer = setTimeout(function () { cc.log('SHAds: qua han rewarded ' + reason); settle(); }, FALLBACK_MS);
        return true;
    }

    // ---------------------------------------------------------------- banner đáy
    var BANNER_DP = 50;          // LevelPlay BANNER cố định 320 x 50 dp (IronSourceAds.java, không adaptive)

    /**
     * Chỗ chừa cho banner đáy lúc dựng màn, đơn vị thiết kế (= cc.winSize): max(cao banner đang hiện, cao dự kiến 50 dp theo DPI
     * máy khi được phép hiện banner). Banner thường về 1-3 s SAU khi màn dựng xong, mà sân đỗ là hình học logic của màn (không
     * co được giữa ván) -> chừa trước theo cao dự kiến. 0 = không có banner (cấu hình tắt / chạy ngoài portal).
     */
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

    /** Gắn banner đáy cho layer; onHeight(h đơn vị thiết kế) gọi ngay + mỗi lần đổi. false = không có hạ tầng banner. */
    function attachBanner(layer, onHeight) {
        if (typeof CasualAds === 'undefined' || !CasualAds.attachBanner || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return false;
        var fn = function (h) { tst.h = h; tst.fn = fn; onHeight(h > 0 ? h * tst.mul : 0); };
        try { CasualAds.attachBanner(layer, 'SandHaul', fn, MyGameAds.BannerAnchor.Bottom); return true; } catch (e) { cc.log('SHAds.attachBanner: ' + e); return false; }
    }

    /**
     * Phím thử banner trên máy thật (14/11) — CHỈ gói test (SHCheat.on()), bấm qua adb `input keyevent`: DPAD_UP ẩn banner thật
     * (native), DPAD_DOWN hiện lại, DPAD_RIGHT bật / tắt "banner cao x1,6" (chỉ số báo cho bàn, banner thật giữ cỡ -> soi stage
     * thu), DPAD_LEFT thắng ngay bàn đang chơi (thử bàn -> bàn qua popup thắng). true = đã nhận phím.
     */
    var tst = { mul: 1, h: 0, fn: null };
    function testKey(code, content) {
        if (typeof SHCheat === 'undefined' || !SHCheat.on() || !cc.KEY) return false;
        var a = ads();
        if (!a || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return false;
        if (code === cc.KEY.dpadUp) hideBanner();
        else if (code === cc.KEY.dpadDown) { try { a.showBanner(MyGameAds.BannerAnchor.Bottom, 'SandHaul'); } catch (e) { /* bỏ qua */ } }
        else if (code === cc.KEY.dpadRight) { tst.mul = tst.mul === 1 ? 1.6 : 1; if (tst.fn) tst.fn(tst.h); }
        else if (code === cc.KEY.dpadLeft) { if (content && content.sim && content.sim.cheatClear) content.sim.cheatClear(); }
        else return false;
        cc.log('SHBANNER phim ' + code + ' cao that ' + (a.getBannerHeight ? a.getBannerHeight() : '?') + ' x' + tst.mul);
        return true;
    }

    /** Bàn rời đi: CHỈ gỡ listener (bàn -> bàn: bàn mới đã showBanner trước khi bàn cũ rời, hide lúc này = mất banner). */
    function detachBanner(layer) {
        try { if (typeof CasualAds !== 'undefined' && CasualAds.detachBanner) CasualAds.detachBanner(layer); } catch (e) { /* bỏ qua */ }
    }

    /** Sảnh không có banner: sảnh vào (trước khi bàn cũ rời) thì tắt. */
    function hideBanner() {
        var a = ads();
        try { if (a && a.hideBanner) a.hideBanner(); } catch (e) { /* bỏ qua */ }
    }

    /** Vào màn mới: trả lại suất hồi sinh dùng chung của CasualAds (không dùng popup hồi sinh chung). */
    function runStarted() {
        if (typeof CasualAds !== 'undefined' && CasualAds.runStarted) { try { CasualAds.runStarted(); } catch (e) { /* bỏ qua */ } }
    }

    return { roundEnded: roundEnded, rewarded: rewarded, rewardReady: rewardReady, runStarted: runStarted,
             bannerReserve: bannerReserve, attachBanner: attachBanner, detachBanner: detachBanner, hideBanner: hideBanner, testKey: testKey };
})();
