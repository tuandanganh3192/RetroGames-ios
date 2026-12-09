// FILE: src/jsGames/SandHaul/SHSave.js
/**
 * Hồ sơ Sky Sand: Airport Jam (localStorage 'sh_profile'), anh chốt 12/11: chỉ quảng cáo (không IAP, không online),
 * KHÔNG có mạng (life). Ví xu RIÊNG của game: portal không có ví chung (Brew Pop / Skewer Sort / Galaxy Shooter đều giữ
 * ví trong hồ sơ riêng). Số khởi đầu theo bản gốc (ECONOMY-MONETIZATION.md): 1 000 xu khi cài; thắng +50 (anh chốt);
 * hồi sinh / thêm chỗ 900 xu; đạo cụ mở ở màn 3 / 5 / 10, tặng 3 lần lúc mở, mua 300 / 300 / 900 xu (số ở SHTune economy).
 * Đạo cụ 3 = máy bay cầu vồng 'rainbow' (16/11, thay 'shuffle'): hồ sơ cũ chuyển MỘT lần trong load() (cờ rb0).
 *
 *   SHSave.load(); var p = SHSave.get(); p.coins += 50; SHSave.flush();
 *   SHSave.unlockUpTo(level) -> ['hammer', ...] đạo cụ vừa mở (đã cộng quà) để hiện popup NEW BOOSTER
 * level = số màn người chơi thấy (có thể > số màn có trong gói: SHLevels.indexFor quay vòng như bản gốc).
 */
var SHSave = (function () {
    var KEY = 'sh_profile';
    var KINDS = ['hammer', 'wand', 'rainbow'];
    var _p = null;

    function eco() { return SHTune.COMMON.economy; }

    function fresh() {
        return {
            v: 1, level: 1, best: 0, coins: eco().start_coins, wins: 0, plays: 0,
            boost: { hammer: 0, wand: 0, rainbow: 0 },
            unlocked: { hammer: false, wand: false, rainbow: false },
            seen: {},                                         // popup NEW BOOSTER đã hiện
            set: { music: true, sound: true, vibrate: false }    // rung mặc định TẮT (anh 15/11)
        };
    }

    function load() {
        if (_p) return _p;
        var raw = null, p = null;
        try { raw = cc.sys.localStorage.getItem(KEY); } catch (e) { raw = null; }
        try { p = raw ? JSON.parse(raw) : null; } catch (e2) { p = null; }
        var f = fresh(), k;
        if (!p || typeof p !== 'object') p = f;
        for (k in f) if (f.hasOwnProperty(k) && p[k] === undefined) p[k] = f[k];
        if (!p.rb0) migrateRainbow(p);
        for (k in f.boost) if (f.boost.hasOwnProperty(k) && typeof p.boost[k] !== 'number') p.boost[k] = 0;
        for (k in f.set) if (f.set.hasOwnProperty(k) && typeof p.set[k] !== 'boolean') p.set[k] = f.set[k];
        if (!p.vib0) { p.set.vibrate = false; p.vib0 = true; }   // máy đã chơi trước 15/11 (mặc định cũ BẬT rung): tắt 1 lần
        p.level = Math.max(1, p.level | 0);
        _p = p;
        return _p;
    }

    /**
     * Hồ sơ trước 16/11 (đạo cụ 3 = Shuffle): số lượt CỘNG DỒN sang máy bay cầu vồng, đã mở / đã xem popup NEW BOOSTER giữ
     * nguyên -> không mất lượt đã mua, không hiện lại popup. Chạy MỘT lần (cờ rb0), kể cả hồ sơ mới (không có gì để chuyển).
     */
    function migrateRainbow(p) {
        var b = p.boost || (p.boost = {}), u = p.unlocked || (p.unlocked = {}), sn = p.seen || (p.seen = {});
        if (typeof b.shuffle === 'number') b.rainbow = (typeof b.rainbow === 'number' ? b.rainbow : 0) + Math.max(0, b.shuffle);
        delete b.shuffle;
        if (u.shuffle) u.rainbow = true;
        delete u.shuffle;
        if (sn.boost_shuffle) sn.boost_rainbow = true;
        delete sn.boost_shuffle;
        p.rb0 = true;
    }

    function get() { return _p || load(); }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('SHSave.flush: ' + e); }
    }

    /** Mở mọi đạo cụ có mốc <= level chưa mở; cộng initial_prop_count lần cho mỗi cái vừa mở. */
    function unlockUpTo(level) {
        var p = get(), lv = eco().prop_unlock_level, out = [];
        for (var i = 0; i < KINDS.length; i++) {
            var k = KINDS[i];
            if (!p.unlocked[k] && level >= lv[k]) {
                p.unlocked[k] = true;
                p.boost[k] += eco().initial_prop_count;
                out.push(k);
            }
        }
        if (out.length) flush();
        return out;
    }

    function addCoins(n) { var p = get(); p.coins = Math.max(0, p.coins + n); flush(); return p.coins; }

    /** Trừ xu nếu đủ; trả true khi trừ được. */
    function spend(n) {
        var p = get();
        if (p.coins < n) return false;
        p.coins -= n;
        flush();
        return true;
    }

    function reset() { _p = fresh(); flush(); return _p; }

    /** Harness: ép hồ sơ (không ghi đĩa). */
    function _set(p) { _p = p; }

    return { KEY: KEY, KINDS: KINDS, load: load, get: get, flush: flush, unlockUpTo: unlockUpTo, addCoins: addCoins,
             spend: spend, reset: reset, fresh: fresh, _set: _set };
})();
