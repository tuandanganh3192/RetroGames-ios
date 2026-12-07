// FILE: src/jsGames/AtticStash/ASBot.js
/**
 * Bot + bộ giải cho Attic Stash (ES5, không cc). Dùng trong tools/as (sinh màn, chấm độ khó) và trong game (gợi ý kính lúp).
 *
 *   ASBot.solve(level, cap, limit)   -> { ok, moves: [i...], nodes } : DFS đủ thông tin, nhớ trạng thái đã thua.
 *   ASBot.play(level, 'greedy'|'random', seed, cap) -> { win, picks, maxTray, nearFull } : chơi tới hết, không hồi sinh.
 *   ASBot.hint(game)                 -> chỉ số món nên nhặt (theo bộ giải từ trạng thái hiện tại), -1 nếu không có.
 *
 * greedy = "người chơi cẩn thận nhưng chỉ thấy món đang lộ": ưu tiên hoàn thành bộ đang có 2 trong khay, rồi bộ có 1,
 *          rồi món mở được nhiều món nhất; không bao giờ nhặt món làm khay đầy nếu còn cách khác.
 * random = chạm bừa một món đang lộ.
 *
 * MÀN BẢN 2 (lv.v === 2): cùng API, chạy trên hình học ASGeom — một nước = geo.remove(i) (món trên rơi, phần nhìn thấy tính
 * lại), lùi = geo.restore(i). solve / hint DFS trên một ASGeom riêng (hint: bản sao geo.clone() của ván đang chơi). greedy chấm
 * "mở được bao nhiêu món" bằng cách THỬ rút rồi trả lại (mô phỏng rơi thật), không đoán theo danh sách che.
 */
var ASBot = (function () {

    function rng(seed) {
        var s = (seed >>> 0) || 1;
        return function () {
            s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
            return s / 4294967296;
        };
    }

    /** Dựng mảng thô từ level: kind, over (món i che những món nào), số món che ban đầu, số loại. */
    function compile(lv) {
        var n = lv.items.length, kind = [], over = [], block = [], K = 0, i, j;
        for (i = 0; i < n; i++) over.push([]);
        for (i = 0; i < n; i++) {
            var it = lv.items[i], b = it.by || [];
            kind.push(it.k);
            if (it.k + 1 > K) K = it.k + 1;
            block.push(b.length);
            for (j = 0; j < b.length; j++) over[b[j]].push(i);
        }
        return { n: n, kind: kind, over: over, block: block, K: K };
    }

    /**
     * DFS bản 2 trên hình học từ trạng thái geo (+ khay cnt / trayLen). Thứ tự thử: hoàn thành bộ > ghép thêm > món đang ĐỠ
     * món khác / đang che món kẹt (rút ra mở đường) > còn lại. Trả {ok, path, nodes}.
     */
    function dfsGeo(geo, kind, K, cnt, trayLen, left, cap, limit) {
        var n = geo.n, nodes = 0, dead = {}, path = [];
        // món i che những món nào (tĩnh, theo trục x + z) -> ước "rút i mở đường cho món kẹt" không cần thử rút
        var under = [], i, j;
        for (i = 0; i < n; i++) under.push([]);
        for (i = 0; i < n; i++) for (j = 0; j < geo.occ[i].length; j++) under[geo.occ[i][j]].push(i);

        function score(it) {
            var k = kind[it], s = 0, u = under[it];
            if (cnt[k] === 2) s += 1000;
            else if (cnt[k] === 1) s += 300;
            for (var q = 0; q < u.length; q++) if (geo.on[u[q]] && !geo.pickable(u[q])) s += 40;
            if (geo.above(it).length) s += 20;
            return s;
        }

        function dfs() {
            if (left === 0 && trayLen === 0) return true;
            if (++nodes > limit) return false;
            var kk = geo.key() + '|' + cnt.join(',');
            if (dead[kk]) return false;
            var fr = [];
            for (var q = 0; q < n; q++) if (geo.on[q] && geo.pickable(q)) fr.push(q);
            var sc = {};
            for (q = 0; q < fr.length; q++) sc[fr[q]] = score(fr[q]);
            fr.sort(function (a, b) { return sc[b] - sc[a] || a - b; });
            for (var f = 0; f < fr.length; f++) {
                var it = fr[f], k = kind[it];
                var full = cnt[k] === 2;
                if (!full && trayLen + 1 >= cap) continue;      // nhặt món này là khay đầy -> thua
                geo.remove(it); left--;
                var saved = cnt[k];
                if (full) { cnt[k] = 0; trayLen -= 2; } else { cnt[k]++; trayLen++; }
                path.push(it);
                if (dfs()) return true;
                path.pop();
                if (full) { cnt[k] = saved; trayLen += 2; } else { cnt[k]--; trayLen--; }
                geo.restore(it); left++;
                if (nodes > limit) return false;
            }
            dead[kk] = 1;
            return false;
        }

        var ok = dfs();
        return { ok: ok, path: path, nodes: nodes };
    }

    function solveGeo(lv, cap, limit) {
        var geo = ASGeom.create(lv), kind = [], K = 0, cnt = [], i;
        for (i = 0; i < lv.items.length; i++) { kind.push(lv.items[i].k); if (lv.items[i].k + 1 > K) K = lv.items[i].k + 1; }
        for (i = 0; i < K; i++) cnt.push(0);
        var r = dfsGeo(geo, kind, K, cnt, 0, lv.items.length, cap || lv.tray || 7, limit || 200000);
        return { ok: r.ok, moves: r.ok ? r.path.slice() : null, nodes: r.nodes, capped: r.nodes > (limit || 200000) };
    }

    /** DFS đủ thông tin. Thứ tự thử: hoàn thành bộ > ghép thêm vào loại đã có > món mở nhiều món nhất > còn lại. */
    function solve(lv, cap, limit) {
        if (lv.v === 2) return solveGeo(lv, cap, limit);
        var c = compile(lv), n = c.n, K = c.K;
        cap = cap || lv.tray || 5;
        limit = limit || 200000;
        var on = [], block = c.block.slice(), cnt = [], i;
        for (i = 0; i < n; i++) on.push(1);
        for (i = 0; i < K; i++) cnt.push(0);
        var trayLen = 0, left = n, nodes = 0, dead = {}, path = [];

        function key() {
            return on.join('') + '|' + cnt.join(',');
        }

        function frees() {
            var out = [];
            for (var i = 0; i < n; i++) if (on[i] && block[i] === 0) out.push(i);
            return out;
        }

        function score(i) {
            var k = c.kind[i], s = 0, o = c.over[i];
            if (cnt[k] === 2) s += 1000;
            else if (cnt[k] === 1) s += 300;
            for (var j = 0; j < o.length; j++) if (block[o[j]] === 1) s += 40;
            return s;
        }

        function dfs() {
            if (left === 0 && trayLen === 0) return true;
            if (++nodes > limit) return false;
            var kk = key();
            if (dead[kk]) return false;
            var fr = frees();
            fr.sort(function (a, b) { return score(b) - score(a); });
            for (var f = 0; f < fr.length; f++) {
                var it = fr[f], k = c.kind[it], o = c.over[it], j;
                var full = cnt[k] === 2;
                if (!full && trayLen + 1 >= cap) continue;      // nhặt món này là khay đầy -> thua
                on[it] = 0; left--;
                for (j = 0; j < o.length; j++) block[o[j]]--;
                var saved = cnt[k];
                if (full) { cnt[k] = 0; trayLen -= 2; } else { cnt[k]++; trayLen++; }
                path.push(it);
                if (dfs()) return true;
                path.pop();
                if (full) { cnt[k] = saved; trayLen += 2; } else { cnt[k]--; trayLen--; }
                for (j = 0; j < o.length; j++) block[o[j]]++;
                on[it] = 1; left++;
                if (nodes > limit) return false;
            }
            dead[kk] = 1;
            return false;
        }

        var ok = dfs();
        return { ok: ok, moves: ok ? path.slice() : null, nodes: nodes, capped: nodes > limit };
    }

    /** Bản 2: số món đang kẹt sẽ NHẶT ĐƯỢC sau khi rút i (thử rút thật trên hình học rồi trả lại). */
    function opensGeo(g, i) {
        var geo = g.geo, before = [], q, c = 0;
        for (q = 0; q < g.n; q++) before.push(geo.on[q] && q !== i && !geo.pickable(q));
        geo.remove(i);
        for (q = 0; q < g.n; q++) if (before[q] && geo.pickable(q)) c++;
        geo.restore(i);
        return c;
    }

    function pickGreedy(g, r) {
        if (g.geo) {
            var fr2 = g.free(), b2 = -1, s2 = -1e9;
            for (var f2 = 0; f2 < fr2.length; f2++) {
                var i2 = fr2[f2], k2 = g.kind[i2], t2 = g.inTray(k2), v = 0;
                if (t2 === 2) v += 1000;
                else if (t2 === 1) v += 300;
                if (t2 < 2 && g.tray.length + 1 >= g.cap) v -= 100000;
                v += 40 * opensGeo(g, i2);
                v += r() * 30;
                if (v > s2) { s2 = v; b2 = i2; }
            }
            return b2;
        }
        var fr = g.free(), best = -1, bs = -1e9;
        for (var f = 0; f < fr.length; f++) {
            var i = fr[f], k = g.kind[i], inT = g.inTray(k), s = 0, o = g.over[i];
            if (inT === 2) s += 1000;
            else if (inT === 1) s += 300;
            if (inT < 2 && g.tray.length + 1 >= g.cap) s -= 100000;   // làm đầy khay
            for (var j = 0; j < o.length; j++) if (g.block[o[j]] === 1) s += 40;
            s += r() * 30;
            if (s > bs) { bs = s; best = i; }
        }
        return best;
    }

    function play(lv, mode, seed, cap) {
        var g = ASCore.create(lv), r = rng(seed || 1), picks = 0, maxTray = 0, nearFull = 0;
        if (cap) g.cap = cap;
        while (g.state === 'play') {
            var i;
            if (mode === 'random') {
                var fr = g.free();
                i = fr[(r() * fr.length) | 0];
            } else {
                i = pickGreedy(g, r);
            }
            if (i === undefined || i < 0) break;
            g.pick(i);
            picks++;
            if (g.tray.length > maxTray) maxTray = g.tray.length;
            if (g.tray.length === g.cap - 1) nearFull++;
        }
        return { win: g.state === 'win', picks: picks, maxTray: maxTray, nearFull: nearFull, boxes: g.boxes };
    }

    /**
     * Gợi ý (kính lúp / gợi ý khi đứng yên): nước ĐẦU của một thứ tự thắng tính từ trạng thái hiện tại.
     * Sửa 20/11 (bản dựng game đầu): bản cũ dựng màn ảo rồi gọi solveFrom — mỗi nút DFS tạo một ASCore mới (O(số món)),
     * tối đa 60 000 nút cho MỖI món đang lộ -> vài giây đứng hình trên JSB đúng lúc khay sắp đầy (lúc người chơi bấm kính
     * lúp nhiều nhất). Giờ DFS chạy thẳng trên mảng thô như solve() (không cấp phát game), chung một ngân sách `limit` nút.
     * Không tìm ra thứ tự thắng trong ngân sách (hoặc đã hết đường) -> nước tham lam, để kính lúp vẫn sáng một món hợp lý.
     * Trả -1 khi không còn món lộ / ván đã xong.
     */
    function hint(g, limit) {
        if (!g || g.state !== 'play') return -1;
        limit = limit || 30000;
        if (g.geo) {
            var K2 = 0, cnt2 = [], q2;
            for (q2 = 0; q2 < g.n; q2++) if (g.kind[q2] + 1 > K2) K2 = g.kind[q2] + 1;
            for (q2 = 0; q2 < K2; q2++) cnt2.push(0);
            for (q2 = 0; q2 < g.tray.length; q2++) cnt2[g.kind[g.tray[q2]]]++;
            var rr = dfsGeo(g.geo.clone(), g.kind, K2, cnt2, g.tray.length, g.left, g.cap, limit);
            if (rr.ok && rr.path.length) return rr.path[0];
            if (!g.free().length) return -1;
            return pickGreedy(g, function () { return 0.5; });
        }
        var n = g.n, K = 0, i;
        for (i = 0; i < n; i++) if (g.kind[i] + 1 > K) K = g.kind[i] + 1;
        var on = [], block = g.block.slice(), cnt = [], kind = g.kind, over = g.over, cap = g.cap;
        for (i = 0; i < n; i++) on.push(g.on[i] ? 1 : 0);
        for (i = 0; i < K; i++) cnt.push(0);
        for (i = 0; i < g.tray.length; i++) cnt[kind[g.tray[i]]]++;
        var trayLen = g.tray.length, left = g.left, nodes = 0, dead = {}, path = [];

        function score(it) {
            var k = kind[it], s = 0, o = over[it];
            if (cnt[k] === 2) s += 1000;
            else if (cnt[k] === 1) s += 300;
            for (var j = 0; j < o.length; j++) if (block[o[j]] === 1) s += 40;
            return s;
        }

        function dfs() {
            if (left === 0 && trayLen === 0) return true;
            if (++nodes > limit) return false;
            var kk = on.join('') + '|' + cnt.join(',');
            if (dead[kk]) return false;
            var fr = [];
            for (var q = 0; q < n; q++) if (on[q] && block[q] === 0) fr.push(q);
            fr.sort(function (a, b) { return score(b) - score(a); });
            for (var f = 0; f < fr.length; f++) {
                var it = fr[f], k = kind[it], o = over[it], j;
                var full = cnt[k] === 2;
                if (!full && trayLen + 1 >= cap) continue;
                on[it] = 0; left--;
                for (j = 0; j < o.length; j++) block[o[j]]--;
                var saved = cnt[k];
                if (full) { cnt[k] = 0; trayLen -= 2; } else { cnt[k]++; trayLen++; }
                path.push(it);
                if (dfs()) return true;
                path.pop();
                if (full) { cnt[k] = saved; trayLen += 2; } else { cnt[k]--; trayLen--; }
                for (j = 0; j < o.length; j++) block[o[j]]++;
                on[it] = 1; left++;
                if (nodes > limit) return false;
            }
            dead[kk] = 1;
            return false;
        }

        if (dfs() && path.length) return path[0];
        if (!g.free().length) return -1;
        return pickGreedy(g, function () { return 0.5; });
    }

    function copyState(src, dst) {
        dst.cap = src.cap;
        dst.on = src.on.slice();
        dst.block = src.block.slice();
        dst.left = src.left;
        dst.tray = src.tray.slice();
        dst.boxes = src.boxes;
        dst.hist = src.hist.slice();
        dst.state = src.state;
    }

    /** Có thắng được từ trạng thái game không (DFS trên bản sao). */
    function solveFrom(g, limit) {
        var nodes = 0, dead = {};
        function dfs() {
            if (g.state === 'win') return true;
            if (g.state !== 'play' || ++nodes > limit) return false;
            var kk = g.key();
            if (dead[kk]) return false;
            var fr = g.free();
            fr.sort(function (a, b) { return g.inTray(g.kind[b]) - g.inTray(g.kind[a]); });
            for (var f = 0; f < fr.length; f++) {
                var snap = ASCore.create(g.lv);
                copyState(g, snap);
                g.pick(fr[f]);
                if (dfs()) return true;
                copyState(snap, g);
                g.events.length = 0;
            }
            dead[kk] = 1;
            return false;
        }
        return dfs();
    }

    return { rng: rng, compile: compile, solve: solve, play: play, hint: hint, solveFrom: solveFrom, pickGreedy: pickGreedy };
})();
