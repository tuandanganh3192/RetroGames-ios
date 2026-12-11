// FILE: src/jsGames/PixelFist/PFAds.js
/**
 * Quang cao STREET KNUCKLE: WORLD TOUR tren quang cao cua portal (MyGameAds + CasualAds), cung chinh sach Dragon Castle /
 * Super Pipo Run (anh duyet 29/10): chi chen o cho nghi, khong bao gio giua tran -
 *   'match_clear'  ARCADE thang tran (moi PFAds.EVERY tran), truoc man VS tran sau;
 *   'arcade_clear' het phim ket ARCADE, truoc khi ve tieu de;
 *   'game_over'    CONTINUE? chon NO / het dem;
 *   'versus_end'   bam REMATCH / FIGHTERS / TITLE o ket qua VERSUS (moi PFAds.EVERY tran);
 *   'quit'         QUIT trong bang tam dung (moi che do).
 * Deu qua van tan suat MyGameAds.canShowAdInGame. Rewarded chi o YES cua CONTINUE? (khong co hang thi tiep mien phi).
 * Khong banner: man ngang khong co dai chet (HUD tren, can / nut duoi), cham nham banner la click rac.
 * Moi duong deu goi lai done() dung mot lan (ke ca khi khong mo duoc / qua han 15 s) - trang khong cho mai.
 * Ban sao PRAds.js / DCAds.js (doi PLACE + ten log); sua mot ben thi soat ben kia.
 */
var PFAds = (function () {
    var PLACE = 'PixelFist';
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

    /** Interstitial o moc `pos` ('match_clear' / 'arcade_clear' / 'game_over' / 'versus_end' / 'quit'); done() khi dong / khong hien. */
    function interstitial(pos, done) {
        done = once(done);
        var a = ads();
        var ready = false;
        try { ready = !!(a && a.isGameAdsReady()); } catch (e) { ready = false; }
        var ok = false;
        if (ready) {
            try { ok = a.canShowAdInGame(PLACE + '_' + pos); } catch (e2) { ok = false; }
        }
        if (!ok) { done(); return false; }
        var timer = setTimeout(function () { cc.log('PFAds: qua han interstitial'); after(done); }, FALLBACK_MS);
        try {
            a.showGameAds(function () { clearTimeout(timer); after(done); });
        } catch (e3) { clearTimeout(timer); done(); }
        return true;
    }

    function rewardReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }

    /** Rewarded: cb(true) khi xem du, cb(false) khi bo / khong co. */
    function rewarded(cb) {
        cb = once(cb);
        var a = ads(), got = false, shown = false;
        var timer = null;
        var settle = function () {
            if (timer) clearTimeout(timer);
            after(function () { cb(got); });
        };
        if (a) {
            try { shown = a.showRewardedForReward(function () { got = true; }, settle); } catch (e) { shown = false; }
        }
        if (!shown) { cb(false); return false; }
        timer = setTimeout(function () { cc.log('PFAds: qua han rewarded'); settle(); }, FALLBACK_MS);
        return true;
    }

    return { interstitial: interstitial, rewarded: rewarded, rewardReady: rewardReady };
})();
PFAds.EVERY = 2;
