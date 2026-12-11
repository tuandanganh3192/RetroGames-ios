// FILE: src/jsGames/PipoRun/PRSave.js
/**
 * Hồ sơ Super Pipo Run (localStorage 'pr_profile'): màn đã mở (chỉ số w*4+l, 0 = 1-1), màn đã qua, điểm cao nhất, bật /
 * tắt tiếng, đã xem trailer chưa. Đổi tên khoá là người chơi cũ mất tiến độ.
 */
var PRSave = (function () {
    var KEY = 'pr_profile';
    var _p = null;

    function defaults() {
        return { v: 2, unlocked: 0, cleared: {}, best: 0, sfx: true, music: true, vib: true, trailer: false, last: 0, runs: 0,
                 cheatGod: false };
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
        } catch (e) { cc.log('PRSave.load: ' + e); }
        if (!_p.cleared || typeof _p.cleared !== 'object') _p.cleared = {};
        // v2 (11/11/2026): màn tự thiết kế mới -> tiến độ 32 màn cũ không còn khớp, mở lại từ 1-1 (giữ cài đặt tiếng / rung)
        if (!(_p.v >= 2)) { _p.v = 2; _p.unlocked = 0; _p.cleared = {}; _p.last = 0; }
        return _p;
    }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('PRSave.flush: ' + e); }
    }

    function get() { return load(); }

    /** Đã tới màn idx (w*4+l): mở khoá tới đó. */
    function reach(idx) {
        var p = load();
        if (idx > p.unlocked) { p.unlocked = Math.min(PRLevels.order.length - 1, idx); flush(); }
    }

    function clear(idx) {
        var p = load();
        p.cleared[idx] = 1;
        if (idx + 1 > p.unlocked) p.unlocked = Math.min(PRLevels.order.length - 1, idx + 1);
        flush();
    }

    function score(v) {
        var p = load();
        if (v > p.best) { p.best = v; flush(); }
    }

    return { load: load, flush: flush, get: get, reach: reach, clear: clear, score: score };
})();
