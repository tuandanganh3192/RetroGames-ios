// FILE: src/jsGames/DragonCastle/DCAds.js
/**
 * Quang cao Bomb Knight: Dragon Castle tren quang cao cua portal (MyGameAds + CasualAds), chinh sach anh chon cho Bomb
 * Knight 3D (chen luc qua man + GAME OVER, rewarded cho CONTINUE) dat o cho nghi - xem dau DCPlay.js: moc 'stage_clear',
 * 'round_clear', 'game_over' (cu bam END), 'quit' (TITLE trong tam dung), deu qua van tan suat MyGameAds.canShowAdInGame.
 * Khong co banner: man ngang khong co dai chet (HUD tren, joystick / nut bom hai ben), cham nham banner la click rac.
 * Moi duong deu goi lai done() dung mot lan (ke ca khi khong mo duoc / qua han 15 s) - trang khong cho mai.
 */
var DCAds = (function () {
    var PLACE = 'DragonCastle';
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

    /** Interstitial o moc `pos` ('stage_clear' / 'round_clear' / 'game_over' / 'quit'); done() khi dong hoac khi khong hien. */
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
        var timer = setTimeout(function () { cc.log('DCAds: qua han interstitial'); after(done); }, FALLBACK_MS);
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
        timer = setTimeout(function () { cc.log('DCAds: qua han rewarded'); settle(); }, FALLBACK_MS);
        return true;
    }

    return { interstitial: interstitial, rewarded: rewarded, rewardReady: rewardReady };
})();
