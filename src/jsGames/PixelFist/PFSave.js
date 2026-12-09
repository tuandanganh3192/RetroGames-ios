// FILE: src/jsGames/PixelFist/PFSave.js
/**
 * Hồ sơ PixelFist (localStorage 'pf_profile'): âm thanh / rung, độ khó máy (0 dễ, 1 thường, 2 khó), võ sĩ chọn lần trước,
 * số lần phá đảo ARCADE theo võ sĩ (phá đảo một lần thì mở khoá trùm M. BARON ở VERSUS / TRAINING), thống kê trận. Đổi tên khoá
 * là người chơi cũ mất tiến độ.
 */
var PFSave = (function () {
    var KEY = 'pf_profile';
    var _p = null;

    function defaults() {
        return { v: 1, sfx: true, music: true, vib: true, diff: 1, last: 'tetsu', clears: {}, boss: false,
                 plays: 0, wins: 0, losses: 0, best: 0 };
    }

    function load() {
        if (_p) return _p;
        _p = defaults();
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) {
                var o = JSON.parse(s);
                for (var k in o) if (o.hasOwnProperty(k)) _p[k] = o[k];
            }
        } catch (e) { cc.log('PFSave.load: ' + e); }
        if (!_p.clears || typeof _p.clears !== 'object') _p.clears = {};
        return _p;
    }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('PFSave.flush: ' + e); }
    }

    function get() { return load(); }

    /** Phá đảo ARCADE bằng võ sĩ `id` với điểm `score`. */
    function cleared(id, score) {
        var p = load();
        p.clears[id] = (p.clears[id] || 0) + 1;
        p.boss = true;
        if (score > p.best) p.best = score;
        flush();
    }

    function result(won) {
        var p = load();
        p.plays++;
        if (won) p.wins++; else p.losses++;
        flush();
    }

    return { load: load, flush: flush, get: get, cleared: cleared, result: result };
})();
