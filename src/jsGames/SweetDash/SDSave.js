// FILE: src/jsGames/SweetDash/SDSave.js
/**
 * Hồ sơ Gummy Rush (mã nội bộ SweetDash; localStorage 'sd_profile', mọi đọc / ghi bọc try/catch): điểm cao nhất, quãng xa
 * nhất, ví xu + gems RIÊNG của game, cấp / XP, mạng (lives: { n, t } — SDMeta tính hồi theo giờ), điểm tuần (wk: { id, best }),
 * số ván, tổng giây chơi thật (cổng interstitial người mới), cài đặt nhạc / tiếng.
 * Bản 3 (02/12): hero / thú đã mở + cấp (hl / pl: { id: cấp }), đang dùng hero / pet ('' = không thú), kho báu (tre: own { id: sao },
 * dup { id: bản trùng }, eq [3 ô], free = lần bốc miễn phí cuối (ms), tickets = vé bốc), thống kê trọn đời (st), bộ đếm cửa hàng
 * trong ngày (day), nhiệm vụ ngày (miss), thành tích đã nhận (ach: { k: bậc }), quà ngày (login: { last: ngày, idx }), boost đã
 * mua cho ván sau (ready), tut = đã xong ván hướng dẫn (0 / 1; hồ sơ cũ thiếu trường = 1, SDTut). migrate(p): bản 2 (own / pets / up) -> bản 3; bản cũ hơn (Mallo) -> hero / thú khởi đầu; hero đã bỏ
 * khỏi dàn (SDData.RETIRED: TOFFEE -> LEMON ZAP, MINTY -> SOUR APPLE IMP cùng cấp; COTTON -> hoàn ngọc + xu nâng) — hàm
 * retire.
 *
 *   SDSave.load(); var p = SDSave.get(); p.coins += 5; SDSave.flush();
 *   SDSave.endRun(score, meters, coins, candies) -> { best, first, prev, bonus } (ghi kỷ lục + cộng xu + thưởng kẹo:
 *     bonus = floor(kẹo / SDData.CANDY_PER_COIN) xu — kinh tế chốt 02/12)
 */
var SDSave = (function () {
    var KEY = 'sd_profile';
    var _p = null;

    var V = 3;

    function fresh() {
        return { v: V, best: 0, bestM: 0, coins: 0, gems: 0, lv: 1, xp: 0, lives: null, wk: null, runs: 0, playSec: 0, candies: 0,
                 hero: 'gummy', hl: { gummy: 1 }, pet: 'bee', pl: { bee: 1 },
                 tre: { own: {}, dup: {}, eq: [null, null, null], free: 0, tickets: 0 },
                 st: { meters: 0, candies: 0, coins: 0, runs: 0, fevers: 0, smash: 0, jumps: 0 },
                 day: null, miss: null, ach: {}, login: { last: 0, idx: 0 }, ready: {}, wkPay: null, tut: 0,
                 cmb: {}, cmbNew: null,         // combo ẩn đã tìm ra (id hero -> 1) + combo vừa tìm ra chờ popup SECRET COMBO! ở sảnh
                 set: { music: true, sound: true, swap: false } };      // swap: đảo nút (JUMP phải / SLIDE trái), mặc định JUMP trái
    }

    function obj(v) { return v && typeof v === 'object' && !(v instanceof Array) ? v : null; }

    /**
     * Hero đã bỏ khỏi dàn (SDData.RETIRED, 02/12: TOFFEE PIRATE, COTTON FAIRY, MINTY) còn trong hồ sơ: có hero thay ('to', cùng hạng + giá
     * + đường giá nâng) mà chưa có -> nhận hero đó CÙNG cấp (đang dùng thì dùng luôn hero thay); không thì hoàn đúng giá mở (xu /
     * ngọc) + tổng xu đã nâng tới cấp đó, đang dùng -> Gummy. Chạy trước bước làm sạch (bước đó bỏ id lạ), lặp lại không đổi gì.
     */
    function retire(p, LV) {
        if (typeof SDData === 'undefined' || !SDData.RETIRED) return;
        var R = SDData.RETIRED, hl = obj(p.hl);
        if (!hl) return;
        for (var id in R) {
            if (!R.hasOwnProperty(id) || !hl.hasOwnProperty(id)) continue;
            var r = R[id], lv = Math.max(1, Math.min(LV, hl[id] | 0)), to = r.to;
            delete hl[id];
            if (to && SDData.hero(to) && !hl[to]) {
                hl[to] = lv;
                if (p.hero === id) p.hero = to;
            } else {
                p.coins = Math.max(0, p.coins | 0) + (r.price.c || 0) + SDData.upSpent(r.rar, lv);
                p.gems = Math.max(0, p.gems | 0) + (r.price.g || 0);
                if (p.hero === id) p.hero = 'gummy';
            }
        }
    }

    /** Chuyển hồ sơ cũ lên bản V + làm sạch các nhánh bản 3 (sửa tại chỗ, trả p). */
    function migrate(p) {
        var f = fresh(), k, i, LV = typeof SDData !== 'undefined' ? SDData.LV_MAX : 10;
        if (!(p.v >= 2)) { p.own = ['gummy']; p.pets = ['bee']; p.up = {}; p.hero = 'gummy'; p.pet = 'bee'; }   // bản Mallo cũ
        if (p.v === 2) {
            var up = obj(p.up) || {};
            p.hl = {}; p.pl = {};
            var own = p.own instanceof Array ? p.own : ['gummy'], pets = p.pets instanceof Array ? p.pets : ['bee'];
            for (i = 0; i < own.length; i++) p.hl[own[i]] = Math.max(1, up[own[i]] | 0);
            for (i = 0; i < pets.length; i++) p.pl[pets[i]] = Math.max(1, up[pets[i]] | 0);
            p.st = { meters: 0, candies: p.candies | 0, coins: 0, runs: p.runs | 0, fevers: 0, smash: 0, jumps: 0 };
            delete p.own; delete p.pets; delete p.up;
        }
        p.v = V;
        retire(p, LV);
        var known = function (id, kind) {
            if (typeof SDData === 'undefined') return id === (kind === 'h' ? 'gummy' : 'bee');
            return !!(kind === 'h' ? SDData.hero(id) : SDData.pet(id));
        };
        var clean = function (m, kind, start) {
            var out = {};
            m = obj(m) || {};
            for (k in m) if (m.hasOwnProperty(k) && known(k, kind)) out[k] = Math.max(1, Math.min(LV, m[k] | 0));
            if (!out[start]) out[start] = 1;
            return out;
        };
        p.hl = clean(p.hl, 'h', 'gummy');
        p.pl = clean(p.pl, 'p', 'bee');
        if (!p.hl[p.hero]) p.hero = 'gummy';
        if (p.pet !== '' && !p.pl[p.pet]) p.pet = 'bee';
        var t = obj(p.tre) || {};
        p.tre = { own: obj(t.own) || {}, dup: obj(t.dup) || {}, eq: t.eq instanceof Array ? t.eq.slice(0, 3) : [null, null, null],
                  free: +t.free || 0, tickets: Math.max(0, t.tickets | 0) };
        while (p.tre.eq.length < 3) p.tre.eq.push(null);
        for (i = 0; i < 3; i++) if (!p.tre.own[p.tre.eq[i]]) p.tre.eq[i] = null;
        p.st = obj(p.st) || f.st;
        for (k in f.st) if (f.st.hasOwnProperty(k)) p.st[k] = Math.max(0, +p.st[k] || 0);
        p.ach = obj(p.ach) || {};
        p.login = obj(p.login) || f.login;
        p.ready = obj(p.ready) || {};
        p.cmb = obj(p.cmb) || {};
        if (typeof p.cmbNew !== 'string') p.cmbNew = null;
        if (p.day !== null && !obj(p.day)) p.day = null;
        if (p.miss !== null && !obj(p.miss)) p.miss = null;
        if (!obj(p.wkPay) || !(p.wkPay.gems > 0)) p.wkPay = null;
        return p;
    }

    function store() { try { return cc.sys.localStorage; } catch (e) { return null; } }

    function load() {
        if (_p) return _p;
        var raw = null, p = null, k, ls = store();
        try { raw = ls ? ls.getItem(KEY) : null; } catch (e) { raw = null; }
        try { p = raw ? JSON.parse(raw) : null; } catch (e2) { p = null; }
        var f = fresh();
        if (!p || typeof p !== 'object') p = f;
        // hồ sơ CŨ (có trước khi có ván hướng dẫn) coi như đã xong hướng dẫn: người chơi cũ không bị ép vào ván hướng dẫn
        else if (p.tut === undefined) p.tut = 1;
        for (k in f) if (f.hasOwnProperty(k) && p[k] === undefined) p[k] = f[k];
        if (!p.set || typeof p.set !== 'object') p.set = f.set;
        for (k in f.set) if (f.set.hasOwnProperty(k) && typeof p.set[k] !== 'boolean') p.set[k] = f.set[k];
        p.best = Math.max(0, p.best | 0);
        p.bestM = Math.max(0, p.bestM | 0);
        p.coins = Math.max(0, p.coins | 0);
        p.runs = Math.max(0, p.runs | 0);
        p.playSec = Math.max(0, +p.playSec || 0);
        p.gems = Math.max(0, p.gems | 0);
        p.lv = Math.max(1, p.lv | 0);
        p.xp = Math.max(0, p.xp | 0);
        migrate(p);
        _p = p;
        return _p;
    }

    function get() { return _p || load(); }

    function flush() {
        if (!_p) return;
        var ls = store();
        try { if (ls) ls.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('SDSave.flush: ' + e); }
    }

    /** Kết thúc ván: cộng xu + thưởng kẹo, ghi kỷ lục. Trả { best: kỷ lục mới?, prev: kỷ lục cũ, bonus: xu thưởng kẹo }. */
    function endRun(score, meters, coins, candies) {
        var p = get(), prev = p.best, best = score > p.best;
        var per = typeof SDData !== 'undefined' && SDData.CANDY_PER_COIN ? SDData.CANDY_PER_COIN : 10;
        var bonus = Math.floor(Math.max(0, candies | 0) / per);
        if (best) p.best = score | 0;
        if (meters > p.bestM) p.bestM = meters | 0;
        p.coins = Math.max(0, p.coins + (coins | 0) + bonus);
        p.candies = (p.candies | 0) + (candies | 0);
        flush();
        return { best: best && prev > 0, first: best && prev === 0, prev: prev, bonus: bonus };
    }

    function reset() { _p = fresh(); flush(); return _p; }
    /** Đảo vị trí 2 nút bàn chơi (Cài đặt > SWITCH, chờ anh duyệt mockup hàng này): true = JUMP góc phải / SLIDE góc trái (vùng
     *  chạm nửa màn đảo theo). Không tham số = đọc. Đổi giữa ván: SDPlay.placeCtl() dựng lại vị trí. */
    function swap(v) {
        var p = get();
        if (v !== undefined) { p.set.swap = !!v; flush(); }
        return !!p.set.swap;
    }
    function _set(p) { _p = p; }

    return { KEY: KEY, V: V, load: load, get: get, flush: flush, endRun: endRun, reset: reset, swap: swap, fresh: fresh, migrate: migrate, _set: _set };
})();
