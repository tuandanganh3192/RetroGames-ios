// FILE: src/jsGames/SkewerSort/SSSave.js
/**
 * Hồ sơ người chơi Skewer Sort trong cc.sys.localStorage, khoá 'ss_profile' (KHÔNG đổi tên khoá: đổi là mất tiến độ).
 * { v, level (màn đang tới), coins, bag {vật phẩm: số}, got {vật phẩm đã mở + tặng}, seen {mã thẻ giới thiệu},
 *   stars {màn: sao}, sfx, music, theme ('auto' = theo lịch SSArt.seasonTheme | 'halloween' | 'noel' = cheat ép cứng) }
 */
var SSSave = (function () {
    var KEY = 'ss_profile';
    var _p = null;

    function fresh() {
        var bag = {};
        for (var i = 0; i < SSDefs.ORDER.length; i++) bag[SSDefs.ORDER[i]] = 0;
        return { v: 3, level: 1, coins: SSDefs.START_COINS, bag: bag, got: {}, seen: {}, stars: {}, sfx: true, music: true,
                 theme: 'auto' };
    }

    function load() {
        if (_p) return _p;
        var p = null;
        try {
            var raw = cc.sys.localStorage.getItem(KEY);
            if (raw) p = JSON.parse(raw);
        } catch (e) { cc.log('SSSave: ho so hong, tao moi: ' + e); }
        var f = fresh();
        if (!p || typeof p !== 'object') p = f;
        // v2 (27/10): thẻ giới thiệu nay hiện cho MỌI thứ chưa xem có trong màn. Cờ seen cũ không tin được (máy test bị
        // bot / móc tạm bật hết, anh gặp Vampire không lời giới thiệu) -> dựng lại: mọi thẻ của các màn ĐÃ QUA coi như đã
        // xem, trừ thẻ ra mắt gần nhất (cho xem lại) — mỗi màn vẫn tối đa 1 thứ mới (anh 27/10)
        if (p && typeof p === 'object' && !(p.v >= 2)) {
            var keep = { story: p.seen && p.seen.story ? 1 : 0 }, last = null, upTo = Math.min((p.level | 0) - 1, SSLevels.length);
            for (var li = 0; li < upTo; li++) {
                (SSLevels[li].intro || []).forEach(function (id) { keep[id] = 1; if (id !== 'basic' && id !== 'layers') last = id; });
            }
            if (last) delete keep[last];
            p.seen = keep;
            p.v = 2;
        }
        // v3 (28/10): theme mở theo lịch. Bản v29 ghi sẵn 'noel' làm mặc định cho mọi hồ sơ (không phải người chơi chọn,
        // nút đổi theme ở sảnh nay đã bỏ) -> về 'auto'
        if (p && typeof p === 'object' && !(p.v >= 3)) {
            p.theme = 'auto';
            p.v = 3;
        }
        for (var k in f) if (p[k] === undefined || p[k] === null) p[k] = f[k];
        for (var b in f.bag) if (typeof p.bag[b] !== 'number') p.bag[b] = 0;
        p.level = Math.max(1, p.level | 0);
        p.coins = Math.max(0, p.coins | 0);
        if (p.theme !== 'halloween' && p.theme !== 'noel') p.theme = 'auto';
        _p = p;
        return p;
    }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('SSSave.flush: ' + e); }
    }

    function get() { return load(); }

    /** Vật phẩm đã mở chưa (theo màn đã tới). */
    function unlocked(id) { return load().level >= (SSDefs.UNLOCK[id] || 1); }

    /** Thắng màn n: mở màn sau, cộng xu, ghi sao. Trả số xu thưởng. */
    function win(n, tier, stars) {
        var p = load();
        var reward = SSDefs.REWARD[tier] || 10;
        p.coins += reward;
        if (n >= p.level) p.level = n + 1;
        if (!p.stars[n] || p.stars[n] < stars) p.stars[n] = stars;
        flush();
        return reward;
    }

    /** Màn n vừa mở các vật phẩm nào (lần đầu): tặng FREE_ON_UNLOCK mỗi cái. */
    function grantUnlocks(n) {
        var p = load(), out = [];
        for (var i = 0; i < SSDefs.SHOWN.length; i++) {
            var id = SSDefs.SHOWN[i];
            if (!p.got[id] && n >= (SSDefs.UNLOCK[id] || 1)) {
                p.got[id] = 1;
                p.bag[id] = (p.bag[id] || 0) + SSDefs.FREE_ON_UNLOCK;
                out.push(id);
            }
        }
        if (out.length) flush();
        return out;
    }

    return { load: load, get: get, flush: flush, unlocked: unlocked, win: win, grantUnlocks: grantUnlocks };
})();
