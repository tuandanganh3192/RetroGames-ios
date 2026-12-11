// FILE: src/jsGames/AnimalLudo/ALAI.js
/**
 * ALAI — boss chọn nước. Chấm điểm từng nước hợp lệ: đá quân (quân bị đá càng xa nhà càng đáng, ưu tiên đá người chơi),
 * về chuồng, ra quân, đứng ô khiên / ô có lợi, tránh chông, tránh đứng trong tầm 1..6 ô phía sau của quân phe khác,
 * cộng quãng đường. Màn thấp boss "lơ đễnh": chỉ chọn nước tốt nhất với xác suất ALData.smart(màn).
 * Dùng chung cho tự chơi (tools/al/sim.js) nên không đụng cocos.
 */
var ALAI = (function () {
    /** Số quân phe khác có thể đá ô idx ở lượt tới (đứng 1..6 ô phía sau theo đường của chúng). */
    function threats(g, idx, me) {
        if (ALData.TILES[idx] === 'safe') return 0;
        var n = 0;
        for (var i = 0; i < 4; i++) {
            if (i === me) continue;
            var s = g.seats[i];
            for (var k = 0; k < s.p.length; k++) {
                var r = s.p[k].r;
                if (r < 0 || r > ALData.LAST) continue;
                var their = (idx - ALData.START[s.color] + ALData.N) % ALData.N;
                var d = their - r;
                if (d >= 1 && d <= 6 && their <= ALData.LAST) n++;
            }
        }
        return n;
    }

    function score(g, m) {
        var s = g.seat(), v = 0;
        if (m.from < 0) v += 60;
        if (m.kick) {
            var vr = g.seats[m.kick.s].p[m.kick.k].r;
            v += 100 + vr * 1.5 + (m.kick.s === 0 ? 25 : 0);
        }
        if (m.to >= ALData.N) {
            v += 80 + m.to;
        } else {
            var idx = g.idx(s, m.to), tile = ALData.TILES[idx];
            if (tile === 'safe') v += 30;
            else if (tile === 'portal') {
                var to = (ALData.PORTAL_PAIR[idx] - ALData.START[s.color] + ALData.N) % ALData.N;
                if (to > m.to) v += 45;
            } else if (tile === 'dash') v += 25;
            else if (tile === 'chest') v += 15;
            else if (tile === 'trap') v -= 35;
            var th = threats(g, idx, s.i);
            v -= th * 28 * (s.p[m.k].guard > 0 ? 0.3 : 1);
            v += m.to * 0.6;
        }
        // quân đang bị dọa mà chạy thoát
        if (m.from >= 0 && m.from <= ALData.LAST) {
            var th0 = threats(g, g.idx(s, m.from), s.i);
            if (th0 > 0) v += 18 * th0;
        }
        return v;
    }

    /** Chỉ số nước đi chọn trong g.moves. */
    function choose(g, smart) {
        var ms = g.moves;
        if (!ms.length) return -1;
        if (smart === undefined) smart = ALData.smart(g.stage);
        if (g.rng() > smart) return Math.floor(g.rng() * ms.length);
        var best = 0, bv = -1e9;
        for (var i = 0; i < ms.length; i++) {
            var v = score(g, ms[i]);
            if (v > bv) { bv = v; best = i; }
        }
        return best;
    }

    return { choose: choose, score: score, threats: threats };
})();
