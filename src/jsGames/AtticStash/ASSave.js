// FILE: src/jsGames/AtticStash/ASSave.js
/**
 * Hồ sơ Attic Stash (localStorage 'as_profile'): màn hiện tại, xu, số booster, cờ đã mở, tổng giây chơi thật (cổng
 * interstitial 15 phút đầu), cài đặt. Ví xu RIÊNG của game (portal không có ví chung — như Sky Sand / Witchy Feast).
 *
 *   ASSave.load(); var p = ASSave.get(); p.coins += 20; ASSave.flush();
 *   ASSave.unlockUpTo(level) -> ['undo', ...] booster vừa mở ở màn này (đã cộng quà) để hiện popup NEW BOOSTER
 * Booster mở dần (R2 Tile Explorer: mở lv2-5, tặng khi mở): màn 2 hoàn tác (tặng 2), màn 3 kính lúp (tặng 3 — R3: Search It
 * tặng 3, FTC2 tặng 4), màn 4 +1 ô khay (tặng 2). Hết lượt thì nút booster thành nút xem rewarded (+1 dùng ngay).
 */
var ASSave = (function () {
    var KEY = 'as_profile';
    var KINDS = ['hint', 'undo', 'slots'];
    var UNLOCK = { undo: 2, hint: 3, slots: 4 };
    var GIFT = { undo: 2, hint: 3, slots: 2 };
    var START_COINS = 100;
    var _p = null;

    function fresh() {
        return {
            v: 1, level: 1, coins: START_COINS, wins: 0, plays: 0, playSec: 0,
            boost: { hint: 0, undo: 0, slots: 0 },
            unlocked: { hint: false, undo: false, slots: false },
            set: { music: true, sound: true }
        };
    }

    function load() {
        if (_p) return _p;
        var raw = null, p = null, k;
        try { raw = cc.sys.localStorage.getItem(KEY); } catch (e) { raw = null; }
        try { p = raw ? JSON.parse(raw) : null; } catch (e2) { p = null; }
        var f = fresh();
        if (!p || typeof p !== 'object') p = f;
        for (k in f) if (f.hasOwnProperty(k) && p[k] === undefined) p[k] = f[k];
        for (k in f.boost) if (f.boost.hasOwnProperty(k) && typeof p.boost[k] !== 'number') p.boost[k] = 0;
        for (k in f.unlocked) if (f.unlocked.hasOwnProperty(k) && typeof p.unlocked[k] !== 'boolean') p.unlocked[k] = false;
        for (k in f.set) if (f.set.hasOwnProperty(k) && typeof p.set[k] !== 'boolean') p.set[k] = f.set[k];
        p.level = Math.max(1, p.level | 0);
        p.coins = Math.max(0, p.coins | 0);
        p.playSec = Math.max(0, +p.playSec || 0);
        _p = p;
        return _p;
    }

    function get() { return _p || load(); }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('ASSave.flush: ' + e); }
    }

    /** Mở mọi booster có mốc <= level chưa mở; cộng GIFT cho mỗi cái vừa mở. */
    function unlockUpTo(level) {
        var p = get(), out = [];
        for (var i = 0; i < KINDS.length; i++) {
            var k = KINDS[i];
            if (!p.unlocked[k] && level >= UNLOCK[k]) {
                p.unlocked[k] = true;
                p.boost[k] += GIFT[k];
                out.push(k);
            }
        }
        if (out.length) flush();
        return out;
    }

    function addCoins(n) { var p = get(); p.coins = Math.max(0, p.coins + (n | 0)); flush(); return p.coins; }

    /** Dùng 1 lượt booster nếu còn; true khi trừ được. */
    function useBoost(k) {
        var p = get();
        if ((p.boost[k] | 0) <= 0) return false;
        p.boost[k]--;
        flush();
        return true;
    }

    function reset() { _p = fresh(); flush(); return _p; }

    /** Harness: ép hồ sơ (không ghi đĩa). */
    function _set(p) { _p = p; }

    return { KEY: KEY, KINDS: KINDS, UNLOCK: UNLOCK, GIFT: GIFT, load: load, get: get, flush: flush, unlockUpTo: unlockUpTo,
             addCoins: addCoins, useBoost: useBoost, reset: reset, fresh: fresh, _set: _set };
})();
