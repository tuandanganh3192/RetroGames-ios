// FILE: src/jsGames/PipoRun/PRAds.js
/**
 * Quang cao Super Pipo Run tren quang cao cua portal (MyGameAds + CasualAds), cung chinh sach Bomb Knight: Dragon Castle
 * (anh duyet 29/10): chen o cho nghi - qua man ('stage_clear', moi PRPlay.AD_EVERY man) / qua lau dai ('world_clear'),
 * bam BACK TO MAP o GAME OVER ('game_over'), QUIT TO MAP trong tam dung ('quit'); deu qua van tan suat
 * MyGameAds.canShowAdInGame. Rewarded chi o CONTINUE cua GAME OVER (khong co hang thi CONTINUE mien phi).
 * Khong banner: man ngang khong co dai chet (HUD tren, can / nut tren dai dat duoi), cham nham banner la click rac.
 * Moi duong deu goi lai done() dung mot lan (ke ca khi khong mo duoc / qua han 15 s) - trang khong cho mai.
 * Ban sao DCAds.js (doi PLACE + ten log); sua mot ben thi soat ben kia.
 */
var PRAds = (function () {
    var PLACE = 'PipoRun';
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

    /** Interstitial o moc `pos` ('stage_clear' / 'world_clear' / 'game_over' / 'quit'); done() khi dong hoac khi khong hien. */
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
        var timer = setTimeout(function () { cc.log('PRAds: qua han interstitial'); after(done); }, FALLBACK_MS);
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
        timer = setTimeout(function () { cc.log('PRAds: qua han rewarded'); settle(); }, FALLBACK_MS);
        return true;
    }

    return { interstitial: interstitial, rewarded: rewarded, rewardReady: rewardReady };
})();
