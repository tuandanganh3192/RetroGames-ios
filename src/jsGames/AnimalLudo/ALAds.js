// FILE: src/jsGames/AnimalLudo/ALAds.js
/**
 * Quang cao ANIMAL LUDO tren quang cao cua portal (MyGameAds + CasualAds), cung chinh sach Street Knuckle / Bomb Knight:
 * chi chen o cho nghi, khong bao gio giua van -
 *   'match_end'  bam nut o bang ket qua (moi ALAds.EVERY van);
 *   'quit'       QUIT trong bang tam dung.
 * Deu qua van tan suat MyGameAds.canShowAdInGame. Rewarded chi o nut x2 XU cua bang thang (khong co hang thi an nut).
 * Khong banner (man ngang, HUD hai mep). Moi duong deu goi lai done() dung mot lan (ke ca qua han 15 s).
 * Ban sao PFAds.js (doi PLACE + ten log); sua mot ben thi soat ben kia.
 */
var ALAds = (function () {
    var PLACE = 'AnimalLudo';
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

    /** Interstitial o moc `pos` ('match_end' / 'quit'); done() khi dong / khong hien. */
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
        var timer = setTimeout(function () { cc.log('ALAds: qua han interstitial'); after(done); }, FALLBACK_MS);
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
        timer = setTimeout(function () { cc.log('ALAds: qua han rewarded'); settle(); }, FALLBACK_MS);
        return true;
    }

    return { interstitial: interstitial, rewarded: rewarded, rewardReady: rewardReady };
})();
ALAds.EVERY = 2;
