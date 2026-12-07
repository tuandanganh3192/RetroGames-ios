// FILE: src/jsGames/HopBox/HBGen.js
/**
 * Bộ sinh màn HopBox - của MÌNH (không chép file màn gốc). Chỉ bám SỐ ĐO TỔNG của chuỗi iOS (tools/hopbox/curve.json)
 * và mốc giới thiệu (tools/hopbox/roadmap.json). Chạy trong node (tools/hopbox/gen-levels.js), không cần trong JSB.
 *
 * Cách dựng: NGƯỢC thứ tự giải. Hố giải cuối được đặt trước, rồi tới hố giải áp chót... Lúc dựng hố k, bàn tạm chứa đúng
 * những gì còn trên bàn khi người chơi tới lượt hố k (hố > k ở chỗ cũ + bé của chúng + hàng máy nhả của chúng). Hố k đi một
 * đường "êm" (không nuốt gì của hố khác), bé của nó rải lên các ô nó phủ LẦN ĐẦU dọc đường; bé máy nhả (nếu có) chèn ĐẦU hàng
 * máy nhả mà hố dừng trước mặt. Mỗi hố dựng xong được CHẠY LẠI bằng HBCore để chắc luật đúng; cả màn chạy lại lần cuối.
 * Hố dựng sau (giải trước) ưu tiên nằm lên đường quét của hố giải sau -> bàn chật, thứ tự giải là lời giải (NGHIEN-CUU §14).
 * DÁNG BÀN dựng TRƯỚC (mặt nạ, 23/11): khuyết viền + lỗ trong lòng bàn như gốc (curve.shape - tools/hopbox/measure_shape.py);
 * gốc KHÔNG có khối / tường trên sân nên bộ sinh không ra '#'. Màn 1-60 + màn giới thiệu / thử: đúng loại dáng + số ô khuyết
 * + cỡ từng mảnh + lỗ trong của màn gốc cùng số; màn khác: rút 1 mẫu của dải gốc. Vị trí mảnh khuyết / lỗ là của mình.
 *
 *   var r = HBGen.make(level, { curve: curveJson, roadmap: roadmapJson, seed: 1 });   -> { lv, info } | null
 *   HBGen.replay(lv, lv.sol)  -> { ok, steps, win }
 */
var HBGen = (function () {
    var DIRS = HBTune.DIRS;
    // tên hình = cách measure_curve.py đặt tên (chuẩn hoá xoay + lật)
    var BASE = {
        '1x1': [[0, 0]], '1x2': [[0, 0], [1, 0]], '1x3': [[0, 0], [1, 0], [2, 0]], 'L3': [[0, 0], [1, 0], [0, 1]],
        '1x4': [[0, 0], [1, 0], [2, 0], [3, 0]], '2x2': [[0, 0], [1, 0], [0, 1], [1, 1]],
        'L4': [[0, 0], [0, 1], [0, 2], [1, 0]], 'T4': [[0, 0], [1, 0], [2, 0], [1, 1]], 'S4': [[0, 0], [1, 0], [1, 1], [2, 1]],
        '1x5': [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 'P5': [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
        'L5': [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0]], 'V5': [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]],
        'T5': [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], 'U5': [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
        'plus5': [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], '2x3': [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]
    };

    function normCells(cs) {
        var mx = 1e9, my = 1e9, i, out = [];
        for (i = 0; i < cs.length; i++) { if (cs[i][0] < mx) { mx = cs[i][0]; } if (cs[i][1] < my) { my = cs[i][1]; } }
        for (i = 0; i < cs.length; i++) { out.push([cs[i][0] - mx, cs[i][1] - my]); }
        out.sort(function (a, b) { return (a[1] - b[1]) || (a[0] - b[0]); });
        return out;
    }
    var _orCache = {};
    function orients(name) {
        if (_orCache[name]) { return _orCache[name]; }
        var base = BASE[name], res = [], seen = {}, r, f, k, i, x, y, t, cs, key;
        for (r = 0; r < 4; r++) {
            for (f = 0; f < 2; f++) {
                cs = [];
                for (i = 0; i < base.length; i++) {
                    x = base[i][0]; y = base[i][1];
                    if (f) { x = -x; }
                    for (k = 0; k < r; k++) { t = x; x = -y; y = t; }
                    cs.push([x, y]);
                }
                cs = normCells(cs);
                key = JSON.stringify(cs);
                if (!seen[key]) { seen[key] = 1; res.push(cs); }
            }
        }
        _orCache[name] = res;
        return res;
    }
    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    // ================= thông số màn (spec) =================
    function bandOf(curve, level) {
        var i, b;
        for (i = 0; i < curve.bands.length; i++) { b = curve.bands[i]; if (level >= b.from && level <= b.to) { return b; } }
        return curve.bands[curve.bands.length - 1];
    }
    function diffOf(curve, level) {
        var s = curve.diff, L = HBTune.rules.loopStart;
        if (level <= s.length) { return +s.charAt(level - 1); }
        return +s.charAt(L - 1 + ((level - L) % (s.length - L + 1)));
    }
    function elemStart(roadmap, key) {
        var i;
        for (i = 0; i < roadmap.elements.length; i++) { if (roadmap.elements[i].key === key) { return roadmap.elements[i].level; } }
        return 99999;
    }
    function introOf(roadmap, level) {
        var i;
        for (i = 0; i < roadmap.elements.length; i++) { if (roadmap.elements[i].level === level) { return roadmap.elements[i]; } }
        return null;
    }
    // màn thử sớm (FutureMech): json S và S+1 của từng phần tử (roadmap.trial.list)
    function trialLevels(roadmap) {
        var i, out = [], l = roadmap.trial ? roadmap.trial.list : [];
        for (i = 0; i < l.length; i++) { out = out.concat(l[i].levels); }
        return out;
    }
    function trialKeyOf(roadmap, level) {
        var i, l = roadmap.trial ? roadmap.trial.list : [];
        for (i = 0; i < l.length; i++) { if (l[i].levels.indexOf(level) >= 0) { return l[i].key; } }
        return null;
    }
    // số đo phần tử sau 150 của dải chứa màn (curve.elemX); sau dải cuối dùng dải cuối
    function elemXOf(curve, level) {
        var b = curve.elemX && curve.elemX.bands, i;
        if (!b || !b.length || level < b[0].from) { return null; }
        for (i = 0; i < b.length; i++) { if (level >= b[i].from && level <= b[i].to) { return b[i]; } }
        return b[b.length - 1];
    }
    function boardStep(roadmap, key) {
        var i;
        for (i = 0; i < roadmap.board_steps.length; i++) { if (roadmap.board_steps[i].key === key) { return roadmap.board_steps[i].level; } }
        return 1;
    }
    function pickWeighted(rng, dict, allowed) {
        var k, s = 0, r;
        for (k in dict) { if (dict.hasOwnProperty(k) && allowed[k]) { s += dict[k]; } }
        r = rng.next() * s;
        for (k in dict) {
            if (dict.hasOwnProperty(k) && allowed[k]) { r -= dict[k]; if (r <= 0) { return k; } }
        }
        return '1x2';
    }

    // khuôn đếm của màn gốc cùng số: 60 màn đầu (curve.early) + màn giới thiệu / thử sớm sau 60 (curve.intro)
    function templateOf(curve, level) {
        var i;
        if (level <= curve.early.length) { return curve.early[level - 1]; }
        for (i = 0; curve.intro && i < curve.intro.length; i++) { if (curve.intro[i].level === level) { return curve.intro[i]; } }
        return null;
    }
    // mục tiêu độ khó theo dải + bậc: đo trên màn gốc iOS bằng cùng bot (curve.hard, tools/hopbox/measure-hard.js)
    function hardTarget(curve, level, diff) {
        if (!curve.hard || !curve.hard.table) { return null; }
        var t = curve.hard.table, name = null, k, a, best = null;
        for (k in t) {
            if (!t.hasOwnProperty(k) || k.indexOf('-') < 0) { continue; }
            a = k.split('-');
            if (level >= +a[0] && level <= +a[1]) { name = k; }
            if (!best || +a[1] > +best.split('-')[1]) { best = k; }
        }
        var row = t[name || best];
        if (!row) { return null; }
        var r = row[String(diff)] || row['0'];
        if (!r) { return null; }
        return { hWin1: r.hWin1 ? r.hWin1.mean : 50, hReloc: r.hReloc ? r.hReloc.mean : 5, open0: r.open0 ? r.open0.mean : 50,
            reloc: r.reloc ? r.reloc.mean : 0.5, Z: r.Z ? r.Z.mean : 40, E: r.E ? r.E.mean : 1.3, D2: r.D2 ? r.D2.mean : 40 };
    }
    function elemOn(roadmap, level, key) { return level >= elemStart(roadmap, key); }

    // ================= dáng viền bàn: khuyết viền + lỗ trong (curve.shape, tools/hopbox/measure_shape.py) =================
    // Gốc: ô KHÔNG sân = khung ôm theo sân - khuyết viền (nối ra ngoài hình bao) hoặc lỗ trong lòng bàn (khung bao quanh); không
    // có khối trên sân (0 / 600 màn). Mô tả d = { cls, sym, comps: [[ô, rộng, cao, chạm góc 0/1, bậc]..], holes: [cỡ lỗ..] } - chỉ
    // số ĐẾM; mặt nạ (ô không sân trong khung W x H) đặt mảnh ở chỗ của MÌNH, giữ đúng loại dáng (cùng phép phân loại với Python).
    function shapeBandOf(curve, level) {
        var b = curve.shape && curve.shape.bands, i;
        if (!b || !b.length) { return null; }
        for (i = 0; i < b.length; i++) { if (level >= b[i].from && level <= b[i].to) { return b[i]; } }
        return b[b.length - 1];
    }
    function shapeTmplOf(curve, level) {
        var s = curve.shape, i;
        if (!s) { return null; }
        if (s.early && level <= s.early.length) { return s.early[level - 1]; }
        for (i = 0; s.intro && i < s.intro.length; i++) { if (s.intro[i].level === level) { return s.intro[i]; } }
        return null;
    }
    function descArea(d) {
        var n = 0, i;
        for (i = 0; i < d.comps.length; i++) { n += d.comps[i][0]; }
        for (i = 0; i < d.holes.length; i++) { n += d.holes[i]; }
        return n;
    }
    // loại dáng của mặt nạ g ({ 'x,y': id }) trên khung W x H - cùng định nghĩa measure_shape.py shape()
    function shapeClass(W, H, g) {
        var x, y, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, q = [], out = {}, i, k, notch = {}, nN = 0, nH = 0;
        function isF(a, b) { return a >= 1 && b >= 1 && a <= W && b <= H && !g[a + ',' + b]; }
        for (y = 1; y <= H; y++) {
            for (x = 1; x <= W; x++) {
                if (isF(x, y)) { if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } if (y < y0) { y0 = y; } if (y > y1) { y1 = y; } }
            }
        }
        if (x1 < 0) { return { cls: 'none', notch: 0, holes: 0 }; }
        for (x = x0 - 1; x <= x1 + 1; x++) { q.push([x, y0 - 1], [x, y1 + 1]); }
        for (y = y0; y <= y1; y++) { q.push([x0 - 1, y], [x1 + 1, y]); }
        for (i = 0; i < q.length; i++) { out[q[i][0] + ',' + q[i][1]] = 1; }
        for (i = 0; i < q.length; i++) {
            for (k = 0; k < 4; k++) {
                var nx = q[i][0] + DIRS[k][0], ny = q[i][1] + DIRS[k][1], nk = nx + ',' + ny;
                if (out[nk] || nx < x0 || nx > x1 || ny < y0 || ny > y1 || isF(nx, ny)) { continue; }
                out[nk] = 1; q.push([nx, ny]);
            }
        }
        for (y = y0; y <= y1; y++) {
            for (x = x0; x <= x1; x++) { if (!isF(x, y)) { if (out[x + ',' + y]) { notch[x + ',' + y] = 1; nN++; } else { nH++; } } }
        }
        if (!nN) { return { cls: 'rect', notch: 0, holes: nH }; }
        var CR = { tl: [x0, y0, 1, 1], tr: [x1, y0, -1, 1], bl: [x0, y1, 1, -1], br: [x1, y1, -1, -1] }, cset = {}, nc = 0, stair = false, c;
        for (c in CR) {
            if (!CR.hasOwnProperty(c) || !notch[CR[c][0] + ',' + CR[c][1]]) { continue; }
            cset[c] = 1; nc++;
            var seenW = {}, nw = 0, yy = CR[c][1], wv;
            while (notch[CR[c][0] + ',' + yy]) {
                wv = 0;
                while (notch[(CR[c][0] + CR[c][2] * wv) + ',' + yy]) { wv++; }
                if (!seenW[wv]) { seenW[wv] = 1; nw++; }
                yy += CR[c][3];
            }
            if (nw >= 2) { stair = true; }
        }
        var cls;
        if (nc === 4) { cls = 'cross'; } else {
            var PR = [['t', 'tl', 'tr'], ['b', 'bl', 'br'], ['l', 'tl', 'bl'], ['r', 'tr', 'br']], pair = null;
            for (i = 0; i < PR.length; i++) { if (cset[PR[i][1]] && cset[PR[i][2]]) { pair = PR[i][0]; } }
            if (pair) {
                var run = 0, L = 0;
                if (pair === 't' || pair === 'b') { for (x = x0; x <= x1; x++) { L++; if (isF(x, pair === 't' ? y0 : y1)) { run++; } } }
                else { for (y = y0; y <= y1; y++) { L++; if (isF(pair === 'l' ? x0 : x1, y)) { run++; } } }
                cls = run * 2 <= L ? 'bulge' : 'T';
            } else if (stair) { cls = 'stair'; } else if (nc) { cls = 'corner'; } else { cls = 'side'; }
        }
        return { cls: cls, notch: nN, holes: nH };
    }
    // mảnh khuyết theo lớp: lớp 0 sát mép / góc rộng w, các lớp sau không rộng hơn, đủ h lớp, tổng n (bậc thang = >= 2 bề rộng)
    function layerWidths(n, w, h, stair) {
        var ws = [w], r, rem = n - w, v, i, d = {};
        if (w < 1 || h < 1 || n < w + h - 1 || n > w * h) { return null; }
        for (r = 1; r < h; r++) { v = Math.min(ws[r - 1], rem - (h - 1 - r)); ws.push(v); rem -= v; }
        if (rem !== 0) { return null; }
        for (i = 0; i < ws.length; i++) { d[ws[i]] = 1; }
        if (stair && Object.keys(d).length < 2) { return null; }
        if (!stair && n === w * h && Object.keys(d).length > 1) { return null; }
        return ws;
    }
    var HOLES = {
        1: [[[0, 0]]],
        2: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]],
        3: [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]]],
        4: [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [0, 1], [1, 1]],
            [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]],
        5: [[[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]]],
        6: [[[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]],
        7: [[[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]]
    };
    function holeShapes(s) {
        if (HOLES[s]) { return HOLES[s]; }
        // >= 8: chữ I (2 thanh ngang 3 ô + thân dọc s - 6) như lỗ chữ I màn 41 gốc
        var cs = [[0, 0], [1, 0], [2, 0]], k;
        for (k = 1; k <= s - 6; k++) { cs.push([1, k]); }
        cs.push([0, s - 5], [1, s - 5], [2, s - 5]);
        return [cs];
    }
    // vai trò các góc theo loại dáng: cross 4 góc; T / lồi 2 góc CÙNG cạnh (đối xứng: trên / dưới); corner / bậc thang 1 góc hoặc 2
    // góc chéo; còn lại tuỳ ý (khác nhau)
    function cornerSlots(cls, n, sym, rng) {
        var all = ['tl', 'tr', 'bl', 'br'], out, side;
        if (!n) { return []; }
        if (cls === 'cross' || n >= 4) { return sym ? (rng.next() < 0.5 ? ['tl', 'tr', 'bl', 'br'] : ['bl', 'br', 'tl', 'tr']).slice(0, n) : rng.shuffle(all).slice(0, n); }
        if (cls === 'T' || cls === 'bulge') {
            side = sym ? rng.pick(['t', 'b']) : rng.pick(['t', 'b', 'l', 'r']);
            out = { t: ['tl', 'tr'], b: ['bl', 'br'], l: ['tl', 'bl'], r: ['tr', 'br'] }[side].slice(0);
            if (rng.next() < 0.5) { out.reverse(); }
            if (n > 2) { out = out.concat(rng.shuffle(all.filter(function (c) { return out.indexOf(c) < 0; }))); }
            return out.slice(0, n);
        }
        if (n === 2) { return rng.pick([['tl', 'br'], ['tr', 'bl'], ['br', 'tl'], ['bl', 'tr']]); }
        return rng.shuffle(all).slice(0, n);
    }
    // 1 lần đặt mặt nạ theo mô tả d; null = hỏng (gọi lại với rng đã tiến). free(x, y) (tuỳ chọn): chỉ khoét ô được phép (khoét
    // sau khi dựng: ô không khay / bé / đường quét / ô kích hoạt / máy nhả nào dùng); eff = số lần thử vị trí mỗi mảnh x eff
    function tryMask(W, H, d, rng, allowHoles, needCls, free, eff) {
        var g = {}, id = 0, i, j, k, x, y;
        eff = eff || 1;
        function clear(cells, lo, hiX, hiY) {
            var a, dx, dy;
            for (a = 0; a < cells.length; a++) {
                if (cells[a][0] < lo || cells[a][1] < lo || cells[a][0] > hiX || cells[a][1] > hiY) { return false; }
                if (free && !free(cells[a][0], cells[a][1])) { return false; }
                for (dx = -1; dx <= 1; dx++) { for (dy = -1; dy <= 1; dy++) { if (g[(cells[a][0] + dx) + ',' + (cells[a][1] + dy)]) { return false; } } }
            }
            return true;
        }
        function put(cells) { id++; for (var a = 0; a < cells.length; a++) { g[cells[a][0] + ',' + cells[a][1]] = id; } }
        function mirror(cells) { return cells.map(function (c) { return [W + 1 - c[0], c[1]]; }); }
        function same(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3] && a[4] === b[4]; }
        var corner = [], side = [];
        for (i = 0; i < d.comps.length; i++) { (d.comps[i][3] ? corner : side).push(d.comps[i]); }
        // ---- mảnh ở góc (cùng cỡ thì cùng chiều xoay -> cặp gương đúng hình)
        var slots = cornerSlots(d.cls, corner.length, d.sym, rng), rot = {};
        for (i = 0; i < corner.length; i++) {
            var cp = corner[i], rk = cp.join(','), ws, cw, ch;
            if (rot[rk] === undefined) { rot[rk] = rng.next() < 0.5; }
            cw = rot[rk] ? cp[2] : cp[1]; ch = rot[rk] ? cp[1] : cp[2];
            ws = layerWidths(cp[0], cw, ch, cp[4] >= 2) || layerWidths(cp[0], ch, cw, cp[4] >= 2);
            if (!ws) { return null; }
            var c = slots[i], sx = c.charAt(1) === 'l' ? 1 : -1, sy = c.charAt(0) === 't' ? 1 : -1, ox = sx > 0 ? 1 : W, oy = sy > 0 ? 1 : H, cells = [];
            for (y = 0; y < ws.length; y++) { for (x = 0; x < ws[y]; x++) { cells.push([ox + sx * x, oy + sy * y]); } }
            if (!clear(cells, 1, W, H)) { return null; }
            put(cells);
        }
        // ---- mảnh giữa cạnh: đối xứng thì ghép cặp cùng cỡ (trái-phải cùng hàng, hoặc cùng cạnh trên / dưới đối gương);
        // mảnh lẻ khi đối xứng đặt giữa cạnh trên / dưới
        var pend = side.slice(0);
        while (pend.length) {
            var sp0 = pend.shift(), mate = -1;
            if (d.sym) { for (j = 0; j < pend.length; j++) { if (same(pend[j], sp0)) { mate = j; break; } } }
            if (mate >= 0) { pend.splice(mate, 1); }
            var mode = mate >= 0 ? 2 : (d.sym ? 1 : 0), placed = false, tt;
            // mảnh lẻ của dáng đối xứng mà khung lệch chẵn lẻ (không đặt giữa được): đặt tự do
            if (mode === 1 && (W - (sp0[1] > sp0[2] ? sp0[1] : sp0[2])) % 2 && (W - sp0[1]) % 2 && (W - sp0[2]) % 2) { mode = 0; }
            for (tt = 0; tt < 12 * eff && !placed; tt++) {
                var vert = sp0[2] > sp0[1] ? rng.next() < 0.8 : (sp0[1] > sp0[2] ? rng.next() < 0.2 : rng.next() < 0.5);
                if (mode === 1) { vert = false; }
                // vert: cạnh trái / phải (dài theo y = cao, sâu theo x = rộng); không: cạnh trên / dưới (dài = rộng, sâu = cao)
                var len = vert ? sp0[2] : sp0[1], dep = vert ? sp0[1] : sp0[2];
                if (rng.next() < 0.25 && mode !== 1) { var tq = len; len = dep; dep = tq; }
                var wl = layerWidths(sp0[0], len, dep, sp0[4] >= 2);
                if (!wl) { continue; }
                var span = vert ? H : W, p;
                if (len > span - 2) { continue; }
                var edge = vert ? (rng.next() < 0.5 ? 'l' : 'r') : (rng.next() < 0.5 ? 't' : 'b');
                if (mode === 1) {
                    if ((W - len) % 2) { continue; }
                    p = (W - len) / 2 + 1;
                } else { p = rng.int(2, span - len); }
                var cs1 = [];
                for (k = 0; k < wl.length; k++) {
                    var off = Math.floor((len - wl[k]) / 2), q2;
                    for (q2 = 0; q2 < wl[k]; q2++) {
                        var a1 = p + off + q2;
                        if (edge === 't') { cs1.push([a1, 1 + k]); } else if (edge === 'b') { cs1.push([a1, H - k]); }
                        else if (edge === 'l') { cs1.push([1 + k, a1]); } else { cs1.push([W - k, a1]); }
                    }
                }
                if (!clear(cs1, 1, W, H)) { continue; }
                if (mode === 2) {
                    var cs2 = mirror(cs1);
                    put(cs1);
                    if (!clear(cs2, 1, W, H)) { id--; for (k = 0; k < cs1.length; k++) { delete g[cs1[k][0] + ',' + cs1[k][1]]; } continue; }
                    put(cs2);
                } else { put(cs1); }
                placed = true;
            }
            if (!placed) { return null; }
        }
        // ---- lỗ trong lòng bàn: cách khung >= 1 ô sân, không chạm mảnh khác (kể cả chéo)
        var hl = allowHoles ? d.holes.slice(0) : [];
        while (hl.length) {
            var s = hl.shift(), hm = -1;
            if (d.sym) { hm = hl.indexOf(s); if (hm >= 0) { hl.splice(hm, 1); } }
            var hmode = hm >= 0 ? 2 : (d.sym ? 1 : 0), hp = false, ht;
            for (ht = 0; ht < 16 * eff && !hp; ht++) {
                var hs = rng.pick(holeShapes(s)), bw = 0, bh = 0;
                for (k = 0; k < hs.length; k++) { bw = Math.max(bw, hs[k][0] + 1); bh = Math.max(bh, hs[k][1] + 1); }
                if (bw > W - 2 || bh > H - 2) { continue; }
                var hx, hy = rng.int(2, H - bh);
                if (hmode === 1) { if ((W - bw) % 2) { continue; } hx = (W - bw) / 2 + 1; } else { hx = rng.int(2, W - bw); }
                var hc = hs.map(function (c) { return [hx + c[0], hy + c[1]]; });
                if (hmode === 1) {
                    var mk = {}, mm = mirror(hc), ok1 = true;
                    for (k = 0; k < hc.length; k++) { mk[hc[k][0] + ',' + hc[k][1]] = 1; }
                    for (k = 0; k < mm.length; k++) { if (!mk[mm[k][0] + ',' + mm[k][1]]) { ok1 = false; } }
                    if (!ok1) { continue; }
                }
                if (!clear(hc, 2, W - 1, H - 1)) { continue; }
                if (hmode === 2) {
                    var hc2 = mirror(hc);
                    put(hc);
                    if (!clear(hc2, 2, W - 1, H - 1)) { id--; for (k = 0; k < hc.length; k++) { delete g[hc[k][0] + ',' + hc[k][1]]; } continue; }
                    put(hc2);
                } else { put(hc); }
                hp = true;
            }
            if (!hp) { return null; }
        }
        // ---- kiểm: mỗi hàng / cột còn sân (giữ hình bao), sân liền, đúng loại dáng
        for (y = 1; y <= H; y++) { var rr = false; for (x = 1; x <= W; x++) { if (!g[x + ',' + y]) { rr = true; } } if (!rr) { return null; } }
        for (x = 1; x <= W; x++) { var cc2 = false; for (y = 1; y <= H; y++) { if (!g[x + ',' + y]) { cc2 = true; } } if (!cc2) { return null; } }
        var start = null, seen = {}, qq = [], tot = 0, cnt = 0;
        for (y = 1; y <= H; y++) { for (x = 1; x <= W; x++) { if (!g[x + ',' + y]) { tot++; if (!start) { start = [x, y]; } } } }
        qq.push(start); seen[start[0] + ',' + start[1]] = 1;
        for (i = 0; i < qq.length; i++) {
            cnt++;
            for (k = 0; k < 4; k++) {
                var ax = qq[i][0] + DIRS[k][0], ay = qq[i][1] + DIRS[k][1], ak = ax + ',' + ay;
                if (ax < 1 || ay < 1 || ax > W || ay > H || g[ak] || seen[ak]) { continue; }
                seen[ak] = 1; qq.push([ax, ay]);
            }
        }
        if (cnt !== tot) { return null; }
        var sc = shapeClass(W, H, g);
        if (needCls && sc.cls !== d.cls) { return null; }
        var list = [];
        for (y = 1; y <= H; y++) { for (x = 1; x <= W; x++) { if (g[x + ',' + y]) { list.push([x, y]); } } }
        return { cells: list, cls: sc.cls, notch: sc.notch, holes: sc.holes };
    }
    // mặt nạ cho màn: thử lần lượt các mô tả (khuôn: 1 mô tả; dải: vài mẫu rút sẵn), mỗi mô tả 40 lần; khuôn mà không ra đúng loại
    // thì giữ số đếm, nhận lệch loại; cuối cùng chữ nhật (ghi miss)
    // số băm mặt nạ sân (ô '.' của rows), chuẩn hoá theo hình bao, nhỏ nhất qua 8 phép lật / xoay - CÙNG cách với measure_shape.py
    // mask_hash. Màn mình trùng Y HỆT mặt nạ màn gốc cùng số (curve.shape.mh, chỉ màn gốc không chữ nhật) = trượt (main 23/11)
    function maskHash(lv) {
        var pts = [], x, y, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, t, i, best = null;
        for (y = 0; y < lv.h; y++) {
            for (x = 0; x < lv.w; x++) {
                if (lv.rows[y].charAt(x) === '.') { pts.push([x, y]); if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } if (y < y0) { y0 = y; } if (y > y1) { y1 = y; } }
            }
        }
        var W = x1 - x0 + 1, H = y1 - y0 + 1;
        for (t = 0; t < 8; t++) {
            var w2 = t < 4 ? W : H, h2 = t < 4 ? H : W, g = {}, q, px, py, st = '';
            for (i = 0; i < pts.length; i++) {
                px = pts[i][0] - x0; py = pts[i][1] - y0;
                q = t === 0 ? [px, py] : t === 1 ? [W - 1 - px, py] : t === 2 ? [px, H - 1 - py] : t === 3 ? [W - 1 - px, H - 1 - py] :
                    t === 4 ? [py, px] : t === 5 ? [H - 1 - py, px] : t === 6 ? [py, W - 1 - px] : [H - 1 - py, W - 1 - px];
                g[q[0] + ',' + q[1]] = 1;
            }
            for (y = 0; y < h2; y++) { if (y) { st += '/'; } for (x = 0; x < w2; x++) { st += g[x + ',' + y] ? '1' : '0'; } }
            if (best === null || st < best) { best = st; }
        }
        var h = 5381;
        for (i = 0; i < best.length; i++) { h = ((h * 33) ^ best.charCodeAt(i)) >>> 0; }
        return h;
    }
    // số chuồng trái / phải (quay ngang, không tính tháp) nằm NGOÀI bề ngang hình bao sân = bàn rộng thêm vì chuồng
    function lrOutside(lv) {
        var x0 = 1e9, x1 = -1, x, y, i, n = 0;
        for (y = 0; y < lv.h; y++) { for (x = 0; x < lv.w; x++) { if (lv.rows[y].charAt(x) === '.') { if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } } } }
        for (i = 0; i < lv.disp.length; i++) {
            if (lv.disp[i].t !== 2 && (lv.disp[i].f === 1 || lv.disp[i].f === 3) && (lv.disp[i].x < x0 || lv.disp[i].x > x1)) { n++; }
        }
        return n;
    }
    function growW(sp, n) { sp.W += n; }
    function growH(sp, n) { sp.H += n; }

    function buildMask(sp, rng) {
        var list = sp.shapeD || [], i, t, m;
        if (sp.concave) {
            for (i = 0; i < list.length; i++) {
                if (!descArea(list[i])) { return { cells: [], cls: 'rect', notch: 0, holes: 0, d: list[i] }; }
                for (t = 0; t < 40; t++) { m = tryMask(sp.W, sp.H, list[i], rng, sp.islands, true); if (m) { m.d = list[i]; return m; } }
            }
            if (sp.shapeSrc === 'tmpl' && list.length) {
                for (t = 0; t < 40; t++) {
                    m = tryMask(sp.W, sp.H, list[0], rng, sp.islands, false);
                    if (m) { m.miss = 'cls'; m.d = list[0]; return m; }
                }
            }
        }
        return { cells: [], cls: 'rect', notch: 0, holes: 0, miss: list.length && descArea(list[0]) ? 'rect' : null, d: list[0] || null };
    }

    // khoét SAU khi dựng: mặt nạ chỉ trên ô KHÔNG dùng tới (khay, bé, đường quét, ô kích hoạt máy nhả, máy trong bàn). Thử đủ mô tả
    // (đúng loại -> lệch loại), rồi bỏ lỗ trong, rồi bớt dần mảnh nhỏ nhất; không vừa gì thì chữ nhật (ô thừa thành sân trống)
    function fitMask(sp, st, rng) {
        var list = sp.shapeD || [], d0, i, t, m, k, v;
        if (!sp.concave || !list.length || !descArea(list[0])) { return { cells: [], cls: 'rect', notch: 0, holes: 0, d: list[0] || null }; }
        var dsp = {};
        for (i = 0; i < st.disp.length; i++) { dsp[st.key(st.disp[i].x, st.disp[i].y)] = 1; }
        var free = function (x, y) { var n = st.key(x, y); return !st.occ[n] && !st.sweep[n] && !st.trig[n] && !dsp[n]; };
        // dáng đã định (ô né) còn trống nguyên thì lấy đúng nó
        var plan = sp.avoid || [], pg = {}, pOk = plan.length > 0;
        for (i = 0; i < plan.length; i++) { if (!free(plan[i][0], plan[i][1])) { pOk = false; } pg[plan[i][0] + ',' + plan[i][1]] = 1; }
        if (pOk) {
            var pc = shapeClass(sp.W, sp.H, pg);
            return { cells: plan.slice(0), cls: pc.cls, notch: pc.notch, holes: pc.holes, post: 1, d: sp.planD || list[0] };
        }
        d0 = list[0];
        // đúng loại: mô tả chính rồi các mẫu dự phòng của dải; sau đó mới nhận lệch loại / bớt lỗ / bớt mảnh của mô tả chính
        var vars = [[d0, true]];
        for (k = 1; k < list.length; k++) { if (descArea(list[k])) { vars.push([list[k], true]); } }
        vars.push([d0, false]);
        if (d0.holes.length) { vars.push([{ cls: d0.cls, sym: d0.sym, comps: d0.comps, holes: [] }, false]); }
        for (k = d0.comps.length - 1; k >= 1; k--) {
            v = { cls: d0.cls, sym: d0.sym, comps: d0.comps.slice(0, k), holes: [] };
            vars.push([v, false]);
        }
        for (i = 0; i < vars.length; i++) {
            for (t = 0; t < 60; t++) {
                m = tryMask(sp.W, sp.H, vars[i][0], rng, sp.islands, vars[i][1], free, 3);
                if (m) {
                    m.post = 1; m.d = vars[i][1] ? vars[i][0] : d0;
                    if (!vars[i][1]) { m.miss = vars[i][0] === d0 ? 'cls' : 'bot'; }
                    return m;
                }
            }
        }
        return { cells: [], cls: 'rect', notch: 0, holes: 0, miss: 'rect', post: 1, d: d0 };
    }
    // điểm phạt dáng (cộng vào điểm ứng viên): lệch loại dáng 3, mỗi ô khuyết / lỗ lệch 0,3 - so với mô tả đã dùng
    function shapePenalty(mk) {
        var d = mk.d, n = 0, h = 0, i;
        if (!d) { return 0; }
        for (i = 0; i < d.comps.length; i++) { n += d.comps[i][0]; }
        for (i = 0; i < d.holes.length; i++) { h += d.holes[i]; }
        if (!n && !h) { return 0; }
        return (mk.cls !== d.cls ? 3 : 0) + 0.3 * Math.abs(mk.notch - n) + 0.3 * Math.abs(mk.holes - h);
    }

    function makeSpec(level, curve, roadmap, rng) {
        var diff = diffOf(curve, level), intro = introOf(roadmap, level), trials = trialLevels(roadmap);
        var early = templateOf(curve, level);
        // màn <= 30 (QA 23/11: số bé / máy nhả / hình hố 22-30 như gốc, để thành tích 500 bé bật sau màn 25 như gốc) + màn giới
        // thiệu / màn thử: dựng theo đúng số đếm màn gốc cùng số (curve.early)
        var tmpl = early && (level <= 30 || intro || trials.indexOf(level) >= 0) ? early : null;
        var band = bandOf(curve, level), bd = band.by_diff[String(diff)] || band.by_diff['0'];
        var sp = { level: level, diff: diff, intro: intro ? intro.key : null, trial: trials.indexOf(level) >= 0, todo: [],
            concave: level >= boardStep(roadmap, 'concave'), islands: level >= boardStep(roadmap, 'islandWall'),
            hole1: level >= boardStep(roadmap, 'hole1x1') };
        var shapes = [], k, n, i, allow = {};
        for (k in BASE) { if (BASE.hasOwnProperty(k)) { allow[k] = true; } }
        if (!sp.hole1) { allow['1x1'] = false; }
        if (intro && intro.gen !== 'done') { sp.todo.push(intro.key); }
        // dáng bàn (khuyết viền + lỗ trong): màn 1-60 + màn giới thiệu / thử có khuôn = loại dáng + số ô + cỡ từng mảnh + lỗ trong
        // của màn gốc CÙNG SỐ (curve.shape.early / intro); màn khác = 4 mẫu rút từ dải gốc (mẫu đầu là chính, sau là dự phòng)
        var shT = (level <= 60 || tmpl || intro) ? shapeTmplOf(curve, level) : null, shB = shapeBandOf(curve, level), si, smp;
        sp.shapeD = [];
        if (shT) { sp.shapeSrc = 'tmpl'; sp.shapeD.push({ cls: shT.cls, sym: shT.symV, comps: shT.comps, holes: shT.hcomps || [] }); }
        else if (shB && shB.sample && shB.sample.length) {
            sp.shapeSrc = 'band';
            for (si = 0; si < 4; si++) {
                smp = shB.sample[rng.int(0, shB.sample.length - 1)];
                sp.shapeD.push({ cls: smp[0], sym: smp[1], comps: smp[2], holes: smp[3] });
            }
        }
        if (tmpl) {
            sp.W = tmpl.bbox_w; sp.H = tmpl.bbox_h;
            for (k in tmpl.shapes) {
                if (tmpl.shapes.hasOwnProperty(k)) { for (i = 0; i < tmpl.shapes[k]; i++) { shapes.push(BASE[k] ? k : '1x2'); } }
            }
            sp.colors = tmpl.colors; sp.arrowN = tmpl.arrow; sp.layerN = tmpl.layer; sp.combineN = tmpl.combine;
            sp.dispCats = tmpl.cats_disp; sp.dispN = tmpl.dispensers; sp.queueMax = Math.max(tmpl.queue_max, 1);
            sp.lockN = tmpl.lock || 0; sp.starN = tmpl.star || 0; sp.iceN = tmpl.ice || 0; sp.stoneN = tmpl.stone || 0;
            sp.towerN = tmpl.disp_tower || 0;
            sp.tnb = tmpl.tnb; sp.tb = tmpl.tb; sp.compare = tmpl.compare; sp.src = 'early';
            sp.emptyT = (tmpl.playable - (tmpl.cats - tmpl.cats_disp) - sumArea(shapes)) / Math.max(1, tmpl.playable);
        } else if (intro) {
            // màn giới thiệu sau 60 (phần tử chưa có luật dựng): bàn nhỏ như các màn giới thiệu gốc (4x4 .. 5x6, 2-3 hố)
            sp.W = 4 + rng.int(0, 1); sp.H = 5 + rng.int(0, 1);
            n = 2 + rng.int(0, 1);
            for (i = 0; i < n; i++) { shapes.push(['1x2', '2x2', 'L3', '1x3'][rng.int(0, 3)]); }
            sp.colors = n; sp.arrowN = 0; sp.layerN = 0; sp.combineN = 0; sp.dispCats = 0; sp.dispN = 0; sp.queueMax = 1;
            sp.lockN = 0; sp.starN = 0; sp.iceN = 0; sp.stoneN = 0; sp.towerN = 0;
            sp.src = 'intro'; sp.emptyT = 0.35;
        } else {
            n = clamp(Math.round(bd.pieces + rng.range(-1.5, 1.5)), Math.max(2, band.pieces_min), band.pieces_max);
            // bộ hình: rút n hình theo phân bố của dải, lấy lần rút có tổng ô gần số bé trung bình của bậc khó nhất
            var catT = bd.cats * (1 + rng.range(-0.12, 0.12)), bestD = 1e9, tr, cand;
            for (tr = 0; tr < 40; tr++) {
                cand = [];
                for (i = 0; i < n; i++) { cand.push(pickWeighted(rng, band.shapes, allow)); }
                var dd = Math.abs(sumArea(cand) - catT);
                if (dd < bestD) { bestD = dd; shapes = cand; }
            }
            sp.colors = clamp(Math.round(band.colors + rng.range(-1, 1)), 2, Math.min(10, n));
            sp.arrowN = (level >= elemStart(roadmap, 'arrow') && rng.next() < band.elem.arrow.levels) ?
                clamp(Math.round(band.elem.arrow.per_level), 1, n - 1) : 0;
            sp.layerN = (level >= elemStart(roadmap, 'layer') && rng.next() < band.elem.layer.levels) ?
                clamp(Math.round(band.elem.layer.per_level), 1, Math.max(1, n - 2)) : 0;
            sp.combineN = (level >= elemStart(roadmap, 'combine') && n >= 4 && rng.next() < band.elem.combine.levels) ?
                clamp(Math.round(band.elem.combine.per_level), 1, Math.floor(n / 3)) : 0;
            var cats = sumArea(shapes);
            sp.dispCats = level >= elemStart(roadmap, 'elevator') ? Math.round(cats * bd.cats_disp / Math.max(1, bd.cats)) : 0;
            sp.dispN = sp.dispCats > 0 ? clamp(Math.round(bd.dispensers), 1, 6) : 0;
            sp.queueMax = sp.dispN ? Math.max(Math.round(band.queue_max), Math.ceil(sp.dispCats / sp.dispN)) : 1;
            // khung: ô sân theo tỉ lệ ô sân / bé của dải + ô khuyết / lỗ của mẫu dáng, giữ tỉ lệ cao / rộng trung bình của dải; chọn
            // W x H sát diện tích nhất (phần dư thành ô sân trống, không khoét thêm)
            // (hr = phần ô không sân trong hình bao của dải gốc: chừa chỗ cho bộ dựng ngược như cũ, phần không dùng thành sân trống)
            var play = Math.round(bd.playable * cats / Math.max(1, bd.cats)), asp = band.bbox_h / band.bbox_w;
            var hr = band.holes / Math.max(1, band.bbox_w * band.bbox_h);
            var areaB = play / (1 - hr) + (sp.shapeD.length ? descArea(sp.shapeD[0]) : 0), wq, hq, errq, bestWH = null;
            var w0 = clamp(Math.round(Math.sqrt(areaB / asp) + rng.range(-0.6, 0.6)), 5, 9);
            for (wq = Math.max(5, w0 - 1); wq <= Math.min(9, w0 + 1); wq++) {
                hq = clamp(Math.round(areaB / wq), 6, 13);
                errq = Math.abs(wq * hq - areaB) + 0.6 * Math.abs(wq - w0);
                if (!bestWH || errq < bestWH[2]) { bestWH = [wq, hq, errq]; }
            }
            sp.W = bestWH[0]; sp.H = bestWH[1];
            sp.compare = band.compare_share >= 0.5 ? 1 : 0;
            sp.src = 'band';
            sp.emptyT = 0.12;
            // khoá / sao / băng / đá / tháp: theo tần suất của dải gốc (band.elem), chỉ từ mốc giới thiệu (roadmap)
            var EK = [['lock', 'lock', 'lockN'], ['star', 'star', 'starN'], ['ice', 'frozen', 'iceN'], ['stone', 'stone', 'stoneN'],
                ['disp_tower', 'tower', 'towerN']], ei, eb;
            for (ei = 0; ei < EK.length; ei++) {
                eb = band.elem[EK[ei][0]];
                sp[EK[ei][2]] = (eb && elemOn(roadmap, level, EK[ei][1]) && rng.next() < eb.levels) ?
                    clamp(Math.round(eb.per_level + rng.range(-0.3, 0.3)), 1, 3) : 0;
            }
            // màn > 150: SỐ phần tử đúng như màn gốc cùng số (curve.elemX.levels, chỉ số đếm) - rng vẫn rút như trên (giữ tất định)
            var lvE = curve.elemX && curve.elemX.levels ? curve.elemX.levels[String(level)] : null;
            if (lvE) {
                sp.lvE = lvE;
                sp.arrowN = Math.min(lvE.arrow || 0, n - 1);
                sp.layerN = Math.min(lvE.layer || 0, Math.max(0, n - 2));
                sp.combineN = n >= 4 ? Math.min(lvE.combine || 0, Math.floor(n / 3)) : 0;
                sp.lockN = Math.min(lvE.lock || 0, 3); sp.starN = Math.min(lvE.star || 0, 3); sp.iceN = Math.min(lvE.ice || 0, 3);
                sp.stoneN = Math.min(lvE.stone || 0, 3); sp.towerN = Math.min(lvE.tower || 0, 2);
            }
            if (sp.towerN && !sp.dispCats) { sp.dispCats = 2 + rng.int(0, 2); sp.dispN = 1; sp.queueMax = Math.max(sp.queueMax, 3); }
        }
        // CHUỒNG (anh 23/11): màn 1-60 giữ ĐÚNG chỗ chuồng của gốc -> dáng viền đúng ô (khuyết / lỗ / ô chuồng trong hình bao) + máy
        // định sẵn [x, y, hướng] (curve.shape.early[].outline / coops); màn khác: chuồng trái / phải chỉ ở tỉ lệ màn gốc của dải
        sp.lrOk = rng.next() < (shB && shB.coop_lr_lv !== undefined ? shB.coop_lr_lv : 0.15);
        var cs = level <= 60 && shT ? shT.coop_sides : null;
        if (cs && cs.t + cs.b + cs.l + cs.r > 0) {
            // màn 1-60: cùng SỐ chuồng + cùng PHÍA như màn gốc cùng số (main 23/11); vị trí chuồng / khuyết do bộ sinh tự đặt.
            // coopNeed theo hướng quay: 0 Lên = chuồng DƯỚI, 1 Phải = TRÁI, 2 Xuống = TRÊN, 3 Trái = PHẢI
            sp.coopNeed = [cs.b, cs.l, cs.t, cs.r];
            sp.dispN = cs.t + cs.b + cs.l + cs.r;
            sp.lrOk = cs.l + cs.r > 0;
            if (sp.dispCats < sp.dispN) { sp.dispCats = sp.dispN; }
            sp.queueMax = Math.max(sp.queueMax, Math.ceil(sp.dispCats / sp.dispN));
        } else if (cs && !sp.towerN) {
            sp.dispCats = 0; sp.dispN = 0;   // gốc cùng số không có chuồng -> mình cũng không
        }
        // phần tử sau 150 (thùng 200, dây 300, sàn màu 350, bí ẩn 400, rào 450): màn giới thiệu / thử sớm có 1 cái; màn dải theo
        // tần suất đo trên màn gốc cùng dải (curve.elemX), chỉ từ mốc giới thiệu
        var XK = [['crates', 'crates', 'crateN', 1], ['gate', 'gates', 'gateN', 3], ['rope', 'ropes', 'ropeN', 2], ['floor', 'floors', 'floorN', 1],
            ['secret', 'mystery', 'mystN', 3], ['barricade', 'bars', 'barN', 2]], xi, xb = elemXOf(curve, level), trialKey = trialKeyOf(roadmap, level);
        sp.ex = xb; sp.trialKey = trialKey;
        for (xi = 0; xi < XK.length; xi++) {
            var xkey = XK[xi][0];
            if (sp.intro === xkey || trialKey === xkey) { sp[XK[xi][2]] = 1; continue; }
            sp[XK[xi][2]] = 0;
            // màn có số đếm gốc (151-500): có / không + số cái như màn gốc cùng số; sau đó theo tần suất dải
            if (sp.lvE) {
                if (elemOn(roadmap, level, xkey)) { sp[XK[xi][2]] = Math.min(sp.lvE[XK[xi][1]] || 0, XK[xi][3]); }
                continue;
            }
            if (sp.src === 'band' && xb && xb[XK[xi][1]] && elemOn(roadmap, level, xkey) && rng.next() < xb[XK[xi][1]].levels) {
                sp[XK[xi][2]] = xkey === 'floor' ? 1 : clamp(Math.round(xb[XK[xi][1]].per_level + rng.range(-0.3, 0.3)), 1, 2);
            }
        }
        sp.shapes = shapes;
        if (!sp.tnb) {
            var spc = band.sec_per_cat_by_diff[String(diff)] || band.sec_per_cat;
            sp.tnb = Math.round(spc * (sumArea(shapes) * 1));
            sp.tb = Math.round(sp.tnb * band.tb_ratio);
        }
        // nút thắt (bé khác màu chặn đường hố khác): 0 màn 1-2, 1 màn 3-4, 2-4 từ màn 5 (NGHIEN-CUU §14); màn khó thêm
        sp.chokeT = level <= 2 ? 0 : (level <= 4 ? 1 : (sp.intro || sp.trial ? 1 : 2 + rng.int(0, 2) + 2 * diff));
        sp.maxTurns = level <= 4 ? 1 : (level <= 10 || sp.intro || sp.trial ? 2 : 3 + diff);
        // gốc từ màn 11: bé một màu RẢI dọc đường dài nhiều khúc (khay ăn 1 bé mỗi lần kéo, đi lại nhiều lần - đo solver: 3-4 lần
        // ăn / khay, quãng 1-9 ô), không xếp liền một dải như màn dạy -> bé chọn rải dọc đường + đường đi thêm vài bước
        sp.spread = (level <= 10 || sp.intro || sp.trial) ? 0 : 0.6 + 0.3 * diff;
        sp.extraWalk = (level <= 10 || sp.intro || sp.trial) ? -1 : 1 + diff;
        // NÚT THẮT BẮT BUỘC (dời khay): khi dựng mỗi khay K, xác suất chèn 1 cặp "khay J (giải sau) đứng chắn đường K + bé của K
        // chắn đường J" -> J phải dời ra chỗ đỗ, K đi, rồi J mới đi (đo gốc: 86-95 % màn thường từ 11 BẮT BUỘC dời khay)
        sp.relocP = (sp.intro || sp.trial || level < 5) ? 0 : (level <= 10 ? 0.15 : (diff === 2 ? 1 : (diff === 1 ? 0.95 : 0.8)));
        sp.relocMax = (sp.intro || sp.trial || level <= 10) ? 1 : 1 + diff;   // số cặp khoá chéo tối đa mỗi khay K
        sp.target = (sp.intro || sp.trial) ? null : hardTarget(curve, level, diff);
        // số lần xáo ngược (khay dời vào chỗ chắn đường) - ứng viên khác nhau thử mức khác nhau, chấm theo mục tiêu độ khó
        sp.scramble = (sp.intro || sp.trial || level < 5) ? 0 : (level <= 10 ? rng.int(0, 2) :
            (diff === 2 ? rng.int(6, 12) : (diff === 1 ? rng.int(5, 10) : rng.int(2, 8))));
        // máy nhả nằm TRONG bàn (gốc từ màn 21: 24 Hard, 26 Super Hard - band.inboard_levels theo bậc)
        sp.inboard = !sp.intro && level >= 21 && sp.dispCats > 0 && band.inboard_levels &&
            rng.next() < Math.max(band.inboard_levels[String(diff)] || 0, diff ? 0.25 : 0.1);
        if (sp.towerN) { sp.inboard = true; }
        sp.lockN = sp.lockN || 0; sp.starN = sp.starN || 0; sp.iceN = sp.iceN || 0; sp.stoneN = sp.stoneN || 0; sp.towerN = sp.towerN || 0;
        return sp;
    }
    function sumArea(shapes) { var s = 0, i; for (i = 0; i < shapes.length; i++) { s += BASE[shapes[i]].length; } return s; }

    // ================= đơn vị dựng (1 hố, hoặc 1 nhóm ghép 2 hố) =================
    function makeUnits(sp, rng) {
        var n = sp.shapes.length, idx = [], i, pal = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, Math.max(2, sp.colors));
        var pieces = [], used = {}, cnt = {};
        for (i = 0; i < n; i++) { idx.push(i); }
        var order = rng.shuffle(idx.slice(0));
        for (i = 0; i < n; i++) {
            var c;
            if (i < pal.length) { c = pal[i]; } else {
                var tries = 0;
                do { c = pal[rng.int(0, pal.length - 1)]; tries++; } while ((cnt[c] || 0) >= 3 && tries < 20);
            }
            cnt[c] = (cnt[c] || 0) + 1;
            pieces.push({ shape: sp.shapes[order[i]], c: c, arrow: 0, inner: null });
        }
        // mũi tên / lớp trong / ghép: chọn hố khác nhau
        var free = rng.shuffle(idx.slice(0)), k = 0;
        for (i = 0; i < sp.arrowN && k < free.length; i++, k++) {
            pieces[free[k]].arrow = rng.int(1, 2);
            // màn giới thiệu mũi tên (15): gốc 1 hố ngang + 1 hố dọc (QA 23/11 #12)
            if (sp.intro === 'arrow') { pieces[free[k]].arrow = 1 + (i % 2); }
        }
        for (i = 0; i < sp.layerN && k < free.length; i++, k++) {
            var p = pieces[free[k]], ic, t2 = 0;
            do { ic = pal[rng.int(0, pal.length - 1)]; t2++; } while (ic === p.c && t2 < 20);
            if (ic === p.c) { ic = (p.c + 1) % 10; }
            p.inner = [ic, BASE[p.shape].length];
        }
        var units = [], inGroup = {};
        for (i = 0; i < sp.combineN && k + 1 < free.length; i++, k += 2) {
            units.push({ members: [pieces[free[k]], pieces[free[k + 1]]], e: 0 });
            inGroup[free[k]] = 1; inGroup[free[k + 1]] = 1;
        }
        for (i = 0; i < n; i++) { if (!inGroup[i]) { units.push({ members: [pieces[i]], e: 0 }); } }
        // bé máy nhả: chia đều cho vài hố đơn (không lớp trong), mỗi hố còn >= 0 bé trên sân
        var dc = sp.dispCats, cand = [];
        for (i = 0; i < units.length; i++) { if (units[i].members.length === 1) { cand.push(units[i]); } }
        cand = rng.shuffle(cand);
        // gốc: hàng máy nhả đổi màu gần như mỗi 1-2 bé (qsw thường 2-3, Super Hard 5-7) -> chia bé máy cho NHIỀU khay, ~1,7 bé / khay
        var m = Math.min(cand.length, Math.max(sp.dispN, 1, Math.round(sp.dispCats / (sp.diff ? 1.5 : 1.8))));
        // mỗi khay có bé máy nhả cần 1 đoạn liền trong 1 máy (dựng ngược): giữ số khay <= 2 x số máy để còn chỗ đặt
        m = Math.min(m, Math.max(1, sp.dispN) * 2);
        if (sp.dispN > 0) { sp.queueMax = Math.max(sp.queueMax, Math.ceil(sp.dispCats / sp.dispN) + 1); }
        if (sp.src === 'early' && !sp.diff && sp.level <= 21) { m = Math.min(cand.length, Math.max(sp.dispN, 1)); }
        while (dc > 0 && m <= cand.length && m > 0) {
            var per = Math.ceil(dc / m), j;
            for (j = 0; j < m && dc > 0; j++) {
                var u = cand[j], cap = BASE[u.members[0].shape].length - u.e;
                var take = Math.min(per, cap, dc);
                u.e += take; dc -= take;
            }
            if (dc > 0) { m = Math.min(cand.length, m + 1); if (m === cand.length && per === 0) { break; } }
            if (dc > 0 && m === cand.length) {
                // hết chỗ: nhét nốt vào hố còn sức chứa
                for (j = 0; j < cand.length && dc > 0; j++) {
                    var cap2 = BASE[cand[j].members[0].shape].length - cand[j].e;
                    var t3 = Math.min(cap2, dc);
                    cand[j].e += t3; dc -= t3;
                }
                break;
            }
        }
        return units;
    }

    // ================= dựng =================
    function St(sp) {
        var mi;
        this.sp = sp;
        this.W = sp.W; this.H = sp.H; this.w = sp.W + 2; this.h = sp.H + 2;
        // mặt nạ dáng bàn (buildMask): ô khuyết viền / lỗ trong của khung W x H - KHÔNG phải sân, không dựng gì lên
        this.mask = {};
        for (mi = 0; sp.mask && mi < sp.mask.length; mi++) { this.mask[sp.mask[mi][1] * this.w + sp.mask[mi][0]] = 1; }
        // ô NÉ (mềm): dáng đã định khi dựng lại không mặt nạ cứng - khay / đường / bé tránh, để khoét sau đúng chỗ đó
        this.avoid = {}; this.avoidN = 0;
        for (mi = 0; sp.avoid && mi < sp.avoid.length; mi++) { this.avoid[sp.avoid[mi][1] * this.w + sp.avoid[mi][0]] = 1; this.avoidN++; }
        this.units = [];      // theo thứ tự dựng (= ngược thứ tự giải)
        this.disp = [];       // {x, y, t: 1, f, q: [[c,0,-1]..]}
        this.occ = {};        // ô -> 1 (chỗ đầu hố / bé)
        this.sweep = {};      // ô -> [chỉ số unit quét qua]
        this.trig = {};
        this.nextId = 1;
        this.chokes = 0; this.blocks = 0; this.relocs = 0; this.towers = 0; this.forced = 0;
    }
    St.prototype.inRect = function (x, y) { return x >= 1 && y >= 1 && x <= this.W && y <= this.H; };
    St.prototype.setMask = function (cells) { var i; this.mask = {}; for (i = 0; i < cells.length; i++) { this.mask[cells[i][1] * this.w + cells[i][0]] = 1; } };
    St.prototype.inCanvas = function (x, y) { return this.inRect(x, y) && !this.mask[y * this.w + x]; };
    St.prototype.key = function (x, y) { return y * this.w + x; };
    St.prototype.free = function (x, y) { return this.inCanvas(x, y) && !this.occ[this.key(x, y)]; };

    // màn tạm cho HBCore: các unit đã dựng + (tuỳ chọn) unit đang thử
    St.prototype.partial = function (extra) {
        var rows = [], y, x, s, i, j, lv, u, m;
        for (y = 0; y < this.h; y++) {
            s = '';
            for (x = 0; x < this.w; x++) { s += this.inCanvas(x, y) ? '.' : 'x'; }
            rows.push(s);
        }
        lv = { w: this.w, h: this.h, rows: rows, pieces: [], cats: [], disp: [], groups: [] };
        var list = this.units.slice(0);
        if (extra) { list.push(extra); }
        for (i = 0; i < list.length; i++) {
            u = list[i];
            var g = [];
            for (j = 0; j < u.mem.length; j++) {
                m = u.mem[j];
                lv.pieces.push({ id: m.id, c: m.c, x: m.x, y: m.y, cells: m.cells, need: m.cells.length, arrow: m.arrow,
                    inner: m.inner });
                g.push(m.id);
            }
            if (g.length > 1) { lv.groups.push(g); }
            for (j = 0; u.cats && j < u.cats.length; j++) { lv.cats.push(u.cats[j]); }
        }
        var segExtra = extra && extra.seg ? extra.seg : null, segPlaced = false;
        for (i = 0; i < this.disp.length; i++) {
            var d = this.disp[i], q = d.q.slice(0);
            if (segExtra && !segExtra.isNew && segExtra.di === i) { q = segExtra.q.concat(q); segPlaced = true; }
            lv.disp.push({ x: d.x, y: d.y, t: d.t || 1, f: d.f, q: q });
        }
        if (segExtra && segExtra.isNew) { lv.disp.push({ x: segExtra.x, y: segExtra.y, t: segExtra.t || 1, f: segExtra.f, q: segExtra.q.slice(0) }); }
        return lv;
    };

    // bước (ddx, ddy) của nhóm idx có nuốt gì không (bé trên sân / máy nhả có bé đầu hợp)
    function eatsAt(B, idx, ddx, ddy) {
        var a, i, cs, k, x, y, n, tl, t, hk, e;
        for (a = 0; a < idx.length; a++) {
            i = idx[a];
            if (B.rem[i]) { continue; }
            cs = B.cells[i];
            for (k = 0; k < cs.length; k++) {
                x = B.px[i] + cs[k][0] + ddx; y = B.py[i] + cs[k][1] + ddy; n = y * B.w + x;
                if (B.catAt[n] >= 0) { return true; }
                tl = B.trig[n];
                if (!tl) { continue; }
                for (t = 0; t < tl.length; t++) {
                    hk = B.dHead(tl[t]);
                    if (hk < 0) { continue; }
                    e = B.dq[tl[t]][hk];
                    if (B.canAcceptCat(i, e.c, e.star)) { return true; }
                }
            }
        }
        return false;
    }
    function teleport(B, idx, ddx, ddy) {
        var a;
        for (a = 0; a < idx.length; a++) { B.unreg(idx[a]); }
        for (a = 0; a < idx.length; a++) { B.px[idx[a]] += ddx; B.py[idx[a]] += ddy; B.reg(idx[a]); }
    }

    // vị trí đặt unit: mọi ô của mọi thành viên đều trống
    function layouts(u, rng) {
        var out = [], t, a, b, oa, ob, cands, i, j, k, dx, dy, ok, cellsA, cellsB;
        for (t = 0; t < 4; t++) {
            if (u.members.length === 1) {
                var os = orients(u.members[0].shape);
                out.push([{ cells: os[rng.int(0, os.length - 1)], ox: 0, oy: 0 }]);
                continue;
            }
            a = orients(u.members[0].shape); b = orients(u.members[1].shape);
            oa = a[rng.int(0, a.length - 1)]; ob = b[rng.int(0, b.length - 1)];
            cands = [];
            for (dx = -4; dx <= 4; dx++) {
                for (dy = -4; dy <= 4; dy++) {
                    ok = true; var touch = false;
                    for (i = 0; i < ob.length && ok; i++) {
                        for (j = 0; j < oa.length; j++) {
                            var bx = ob[i][0] + dx, by = ob[i][1] + dy;
                            if (bx === oa[j][0] && by === oa[j][1]) { ok = false; break; }
                            if (Math.abs(bx - oa[j][0]) + Math.abs(by - oa[j][1]) === 1) { touch = true; }
                        }
                    }
                    if (ok && touch) { cands.push([dx, dy]); }
                }
            }
            if (!cands.length) { continue; }
            k = cands[rng.int(0, cands.length - 1)];
            out.push([{ cells: oa, ox: 0, oy: 0 }, { cells: ob, ox: k[0], oy: k[1] }]);
        }
        return out;
    }

    function placeUnit(st, u, rng) {
        var sp = st.sp, lays = layouts(u, rng), cands = [], li, x, y, j, k, ok, sc, cx, cy, n, lay;
        for (li = 0; li < lays.length; li++) {
            lay = lays[li];
            for (y = 1; y <= st.H; y++) {
                for (x = 1; x <= st.W; x++) {
                    ok = true; sc = 0;
                    var adj = 0, fill = 0, av = 0;
                    for (j = 0; j < lay.length && ok; j++) {
                        for (k = 0; k < lay[j].cells.length; k++) {
                            cx = x + lay[j].ox + lay[j].cells[k][0]; cy = y + lay[j].oy + lay[j].cells[k][1];
                            if (!st.free(cx, cy)) { ok = false; break; }
                            n = st.key(cx, cy);
                            if (st.sweep[n]) { fill++; }
                            if (st.avoid[n]) { av++; }
                            if (st.occ[n - 1] || st.occ[n + 1] || st.occ[n - st.w] || st.occ[n + st.w]) { adj++; }
                        }
                    }
                    if (!ok) { continue; }
                    // bàn chật: lấp ô đường quét của hố giải sau; màn 1-2 (0 nút thắt) thì tránh
                    sc = (sp.chokeT > 0 ? 2.5 * fill : -4 * fill) + adj + rng.next() * 3;
                    if (!st.units.length) { sc = -Math.abs(x + 0.5 - (st.W + 1) / 2) - Math.abs(y + 0.5 - (st.H + 1) / 2) + rng.next() * 4; }
                    sc -= 6 * av;   // dựng lại sau mặt nạ cứng hỏng: né ô dáng đã định (mềm)
                    cands.push({ lay: lay, x: x, y: y, sc: sc });
                }
            }
        }
        cands.sort(function (a, b) { return b.sc - a.sc; });
        var c, pt;
        for (c = 0; c < cands.length && c < 14; c++) {
            for (pt = 0; pt < 5; pt++) {
                var res = tryPath(st, u, cands[c], rng);
                if (res) {
                    commit(st, u, res);
                    if (st.units.length > 1 && rng.next() < sp.relocP) {
                        var rk;
                        for (rk = 0; rk < (sp.relocMax || 1); rk++) { if (!relocate(st, rng)) { break; } }
                    }
                    return true;
                }
            }
        }
        return false;
    }

    function tryPath(st, u, cand, rng) {
        var sp = st.sp, mem = [], j, k, lay = cand.lay;
        for (j = 0; j < u.members.length; j++) {
            var p = u.members[j];
            mem.push({ id: 1000 + j, c: p.c, x: cand.x + lay[j].ox, y: cand.y + lay[j].oy, cells: lay[j].cells,
                arrow: p.arrow, inner: p.inner, shape: p.shape });
        }
        var ext = { mem: mem, cats: [], seg: null };
        var lv = st.partial(ext);
        var B = HBCore.create(lv, { events: false });
        var idx = [], P = B.P;
        for (j = 0; j < mem.length; j++) { idx.push(P - mem.length + j); }
        var lead = idx[0], snap0 = B.snapshot();
        var need = [], bneed = [], tot = 0;
        for (j = 0; j < mem.length; j++) {
            var full = mem[j].cells.length + (mem[j].inner ? mem[j].inner[1] : 0);
            need.push(full);
            bneed.push(j === 0 ? full - u.e : full);
            tot += bneed[j];
        }
        // ---- đi dạo: hướng giữ thẳng, rẽ ít; dừng khi đủ ô phủ lần đầu cho bé của từng thành viên
        var first = {}, fresh = [], cnt = [], steps = [], dir = -1, turns = 0, t = 0, s, d, n, x, y, cs;
        for (j = 0; j < mem.length; j++) {
            cnt.push(0);
            for (k = 0; k < mem[j].cells.length; k++) { first[st.key(mem[j].x + mem[j].cells[k][0], mem[j].y + mem[j].cells[k][1])] = 0; }
        }
        var maxLen = 3 + tot * (2 + (sp.spread ? 1 : 0)), wiggle = sp.level === 2 ? 1.2 : 0.15;
        var extra = sp.extraWalk >= 0 ? sp.extraWalk + rng.int(0, 2) : (rng.next() < 0.3 ? 1 : 0);
        var wantChoke = st.chokes < sp.chokeT;
        for (s = 0; s < maxLen && tot > 0; s++) {
            var opts = [], wsum = 0, wgt;
            for (d = 0; d < 4; d++) {
                if (!B.canStep(lead, DIRS[d][0], DIRS[d][1])) { continue; }
                if (eatsAt(B, idx, DIRS[d][0], DIRS[d][1])) { continue; }
                if (dir < 0) { wgt = 1; } else if (d === dir) { wgt = 6; } else if (d === (dir + 2) % 4) { wgt = wiggle; }
                else { wgt = turns < sp.maxTurns ? 1.5 : 0.05; }
                // cần thêm nút thắt: kéo đường đi qua ô đường quét của hố giải sau (bé đặt ở đó sẽ chặn hố đó)
                if (wantChoke) { wgt *= 1 + 1.2 * sweepAhead(st, B, idx, DIRS[d][0], DIRS[d][1]); }
                if (st.avoidN) { wgt *= Math.pow(0.15, sweepAhead(st, B, idx, DIRS[d][0], DIRS[d][1], st.avoid)); }
                opts.push(d, wgt); wsum += wgt;
            }
            if (!opts.length) { break; }
            var r = rng.next() * wsum;
            for (k = 0; k < opts.length; k += 2) { r -= opts[k + 1]; if (r <= 0) { break; } }
            d = opts[Math.min(k, opts.length - 2)];
            if (dir >= 0 && d !== dir) { turns++; }
            dir = d;
            B.tryStep(lead, DIRS[d][0], DIRS[d][1]);
            t++;
            steps.push(DIRS[d]);
            for (j = 0; j < mem.length; j++) {
                cs = B.cells[idx[j]];
                for (k = 0; k < cs.length; k++) {
                    x = B.px[idx[j]] + cs[k][0]; y = B.py[idx[j]] + cs[k][1]; n = st.key(x, y);
                    if (first[n] === undefined) { first[n] = t; fresh.push({ n: n, x: x, y: y, t: t, m: j, k: k }); cnt[j]++; }
                }
            }
            var done = true;
            for (j = 0; j < mem.length; j++) { if (cnt[j] < bneed[j]) { done = false; } }
            if (done) { if (extra-- <= 0) { break; } }
        }
        for (j = 0; j < mem.length; j++) { if (cnt[j] < bneed[j]) { return null; } }
        // ---- chọn ô bé: sớm nhất trước (bé nằm sát hố), đôi khi bỏ qua 1 ô (ô trống), ưu tiên / tránh ô đường quét hố sau
        var cats = [], tEnd = 0, chosen = [];
        for (j = 0; j < mem.length; j++) {
            var fl = [];
            for (k = 0; k < fresh.length; k++) {
                if (fresh[k].m !== j) { continue; }
                var f = fresh[k], onSw = st.sweep[f.n] ? 1 : 0;
                f.ord = f.t * (1 - 0.5 * sp.spread) + (onSw ? (wantChoke ? -1.6 : 0.6) : 0) + rng.next() * (0.9 + 4 * sp.spread) +
                    (st.avoid[f.n] ? 2.5 : 0);
                fl.push(f);
            }
            fl.sort(function (a, b) { return a.ord - b.ord; });
            var pick = fl.slice(0, bneed[j]);
            pick.sort(function (a, b) { return (a.t - b.t) || (a.k - b.k); });
            chosen.push(pick);
            for (k = 0; k < pick.length; k++) { if (pick[k].t > tEnd) { tEnd = pick[k].t; } }
        }
        // màu: lớp trong trước theo thứ tự nuốt; bước lớp trong xong không được có bé lớp ngoài
        for (j = 0; j < mem.length; j++) {
            var pk = chosen[j], innerN = mem[j].inner ? mem[j].inner[1] : 0;
            if (innerN > 0) {
                if (pk.length < innerN) { return null; }
                var tIn = pk[innerN - 1].t;
                for (k = innerN; k < pk.length; k++) { if (pk[k].t === tIn) { return null; } }
            }
            for (k = 0; k < pk.length; k++) {
                cats.push([pk[k].x, pk[k].y, k < innerN ? mem[j].inner[0] : mem[j].c]);
            }
        }
        steps = steps.slice(0, tEnd);
        // ---- máy nhả: đi tiếp (BFS êm) tới chỗ một ô của hố nằm ở mép bàn, máy nhả ở vòng ngoài quay vào ô đó
        var seg = null;
        if (u.e > 0) {
            B.restore(snap0);
            for (k = 0; k < steps.length; k++) { B.tryStep(lead, steps[k][0], steps[k][1]); }
            var bfs = bfsToDispenser(st, B, idx, u, rng, tEnd > 0, first);
            if (!bfs) { return null; }
            steps = steps.concat(bfs.path);
            seg = bfs.seg;
            var q = [];
            for (k = 0; k < u.e; k++) { q.push([mem[0].c, 0, -1]); }
            seg.q = q;
        }
        if (!steps.length) { return null; }
        // ---- chạy lại bằng lõi luật với bé + hàng máy nhả thật
        ext.cats = cats; ext.seg = seg;
        var lv2 = st.partial(ext);
        var B2 = HBCore.create(lv2, { events: true });
        var idx2 = [];
        for (j = 0; j < mem.length; j++) { idx2.push(B2.P - mem.length + j); }
        var catBase = lv2.cats.length - cats.length, segD = -1;
        if (seg) { segD = seg.isNew ? lv2.disp.length - 1 : seg.di; }
        var sweep = {}, used = 0, ev, e, stepOk = 0, sweepAt = {}, sn;
        for (j = 0; j < idx2.length; j++) { markCells(B2, idx2[j], sweep); }
        for (sn in sweep) { if (sweep.hasOwnProperty(sn)) { sweepAt[sn] = 0; } }
        for (k = 0; k < steps.length; k++) {
            var alive = -1;
            for (j = 0; j < idx2.length; j++) { if (!B2.rem[idx2[j]]) { alive = idx2[j]; break; } }
            if (alive < 0) { break; }
            if (!B2.tryStep(alive, steps[k][0], steps[k][1])) { return null; }
            stepOk++;
            for (j = 0; j < idx2.length; j++) { if (!B2.rem[idx2[j]]) { markCells(B2, idx2[j], sweep); } }
            for (sn in sweep) { if (sweep.hasOwnProperty(sn) && sweepAt[sn] === undefined) { sweepAt[sn] = k + 1; } }
            ev = B2.drain();
            for (e = 0; e < ev.length; e++) {
                if (ev[e].t !== 'eat') { continue; }
                if (ev[e].src === 0 && ev[e].cat < catBase) { return null; }
                if (ev[e].src === 1 && (ev[e].d !== segD || ev[e].qi >= u.e)) { return null; }
                used++;
            }
        }
        for (j = 0; j < idx2.length; j++) { if (!B2.rem[idx2[j]]) { return null; } }
        var tot2 = 0;
        for (j = 0; j < mem.length; j++) { tot2 += need[j]; }
        if (used !== tot2) { return null; }
        return { mem: mem, cats: cats, seg: seg, steps: steps.slice(0, stepOk), sweep: sweep, sweepAt: sweepAt };
    }
    // số ô mới phủ (sau bước ddx, ddy) nằm trên đường quét của hố giải sau
    function sweepAhead(st, B, idx, ddx, ddy, set) {
        set = set || st.sweep;
        var a, i, cs, k, n, c = 0;
        for (a = 0; a < idx.length; a++) {
            i = idx[a]; cs = B.cells[i];
            for (k = 0; k < cs.length; k++) {
                n = (B.py[i] + cs[k][1] + ddy) * B.w + B.px[i] + cs[k][0] + ddx;
                if (set[n]) { c++; }
            }
        }
        return c;
    }
    function markCells(B, i, set) {
        var cs = B.cells[i], k;
        for (k = 0; k < cs.length; k++) { set[(B.py[i] + cs[k][1]) * B.w + B.px[i] + cs[k][0]] = 1; }
    }

    // BFS êm từ vị trí hiện tại tới chỗ có máy nhả dùng được; trả đường + máy (mới hoặc có sẵn)
    function bfsToDispenser(st, B, idx, u, rng, allowZero, avoid) {
        var sp = st.sp, lead = idx[0], q = [0, 0], par = { '0,0': null }, head = 0, goals = [], ox, oy, d, nk;
        var base = [B.px[lead], B.py[lead]];
        while (head < q.length) {
            ox = q[head]; oy = q[head + 1]; head += 2;
            teleport(B, idx, ox - (B.px[lead] - base[0]), oy - (B.py[lead] - base[1]));
            if (ox !== 0 || oy !== 0 || allowZero) {
                var g = dispenserSpots(st, B, idx, u, avoid);
                if (g.length) { goals.push({ ox: ox, oy: oy, g: g }); if (goals.length >= 6) { break; } }
            }
            for (d = 0; d < 4; d++) {
                nk = (ox + DIRS[d][0]) + ',' + (oy + DIRS[d][1]);
                if (par[nk] !== undefined) { continue; }
                if (!B.canStep(lead, DIRS[d][0], DIRS[d][1])) { continue; }
                if (eatsAt(B, idx, DIRS[d][0], DIRS[d][1])) { continue; }
                par[nk] = [ox, oy, d];
                q.push(ox + DIRS[d][0], oy + DIRS[d][1]);
            }
        }
        teleport(B, idx, -(B.px[lead] - base[0]), -(B.py[lead] - base[1]));
        if (!goals.length) { return null; }
        var gi, inbG = [];
        if (sp.inboard) { for (gi = 0; gi < goals.length; gi++) { if (goals[gi].g[0].inb) { inbG.push(goals[gi]); } } }
        if (sp.towerN && st.towers < sp.towerN && !inbG.length) {
            // màn có tháp mà chưa đặt được: chỉ nhận máy có sẵn (tháp đặt ở khay khác)
            for (gi = 0; gi < goals.length; gi++) { if (!goals[gi].g[0].isNew) { inbG.push(goals[gi]); } }
            if (!inbG.length) { return null; }
        }
        var pool = inbG.length ? inbG : goals;
        var pickG = pool[rng.int(0, Math.min(pool.length, 3) - 1)];
        var path = [], cx = pickG.ox, cy = pickG.oy, e;
        while (cx !== 0 || cy !== 0) {
            e = par[cx + ',' + cy];
            path.push(DIRS[e[2]]);
            cx = e[0]; cy = e[1];
        }
        path.reverse();
        return { path: path, seg: pickG.g[0].inb ? pickG.g[0] : pickG.g[rng.int(0, pickG.g.length - 1)] };
    }
    // các chỗ đặt / dùng máy nhả cho hố đơn ở vị trí hiện tại: ô của hố ở mép bàn, ô vòng ngoài kề bên; màn có máy TRONG bàn
    // (sp.inboard, gốc từ màn 21) thì thêm ô sân trống kề hố mà KHÔNG khay nào đi qua (st.sweep), không là ô kích hoạt khác,
    // không nằm trên đường của chính khay này (avoid). Tháp (Tower, màn 90): máy trong bàn kích hoạt cả 4 ô kề.
    function dispenserSpots(st, B, idx, u, avoid) {
        var sp = st.sp, i = idx[0], cs = B.cells[i], out = [], k, d, x, y, X, Y, di, dd, n, inb = 0;
        for (dd = 0; dd < st.disp.length; dd++) { if (st.inCanvas(st.disp[dd].x, st.disp[dd].y)) { inb++; } }
        var inMax = sp.towerN ? sp.towerN : (sp.diff === 2 ? 2 : 1);
        for (k = 0; k < cs.length; k++) {
            x = B.px[i] + cs[k][0]; y = B.py[i] + cs[k][1];
            for (d = 0; d < 4; d++) {
                X = x + DIRS[d][0]; Y = y + DIRS[d][1];
                if (X < 0 || Y < 0 || X >= st.w || Y >= st.h) { continue; }
                var inside = st.inCanvas(X, Y);
                if (!inside && (X === 0 || X === st.w - 1) && (Y === 0 || Y === st.h - 1)) { continue; }
                var face = (d + 2) % 4;   // máy quay vào ô (x, y)
                di = -1;
                for (dd = 0; dd < st.disp.length; dd++) { if (st.disp[dd].x === X && st.disp[dd].y === Y) { di = dd; } }
                // máy MỚI ở ô khuyết / lỗ (trong khung W x H, không sân): chỉ khi ô đó kề ĐÚNG 1 ô sân (ô máy quay vào) - chuồng đứng
                // trong hốc. (Máy định sẵn của màn khuôn 1-60 = đúng chỗ gốc, không xét.)
                if (di < 0 && !inside && st.inRect(X, Y)) {
                    var fn = 0, e3;
                    for (e3 = 0; e3 < 4; e3++) { if (st.inCanvas(X + DIRS[e3][0], Y + DIRS[e3][1])) { fn++; } }
                    if (fn !== 1) { continue; }
                }
                // anh 23/11: gốc thường đặt chuồng TRÊN / DƯỚI (bề ngang không trống) - chuồng mới trái / phải (quay ngang) chỉ ở màn
                // được phép theo tỉ lệ màn gốc của dải (sp.lrOk, curve.shape.bands[].coop_lr_lv); bàn có ô thò ra hai bên chuồng (carve)
                if (di < 0 && !inside && (face === 1 || face === 3) && !sp.lrOk) { continue; }
                // chuồng trái / phải mới ở vòng ngoài: phải có chỗ cho ô thò ra (ô sân trên / dưới cột kề) - carve
                if (di < 0 && !inside && (face === 1 || face === 3) && !st.inRect(X, Y) &&
                    !(Y - 1 >= 1 && st.inCanvas(x, Y - 1)) && !(Y + 1 <= st.H && st.inCanvas(x, Y + 1))) { continue; }
                // màn 1-60: máy mới chỉ ở phía còn thiếu so với gốc cùng số (tháp không tính)
                if (di < 0 && sp.coopNeed && !(inside && sp.towerN && st.towers < sp.towerN)) {
                    var hv = 0, e5;
                    for (e5 = 0; e5 < st.disp.length; e5++) { if (st.disp[e5].t !== 2 && st.disp[e5].f === face) { hv++; } }
                    if (hv >= sp.coopNeed[face]) { continue; }
                }
                if (di >= 0) {
                    if ((st.disp[di].t !== 2 && st.disp[di].f !== face) || st.disp[di].q.length + u.e > sp.queueMax) { continue; }
                    out.push({ isNew: false, di: di, x: X, y: Y, f: st.disp[di].f, t: st.disp[di].t });
                } else if (st.disp.length < sp.dispN + (sp.towerN || 0)) {
                    if (!inside) {
                        if (sp.towerN && st.towers < sp.towerN) { continue; }   // màn có tháp: máy mới đầu tiên là tháp (trong bàn)
                        out.push({ isNew: true, di: -1, x: X, y: Y, f: face, t: 1 });
                        continue;
                    }
                    if (!sp.inboard || inb >= inMax) { continue; }
                    n = st.key(X, Y);
                    if (st.occ[n] || st.sweep[n] || st.trig[n] || (avoid && avoid[n] !== undefined) || B.pieceAt[n] >= 0 || B.catAt[n] >= 0) { continue; }
                    var tw = sp.towerN && st.towers < sp.towerN ? 2 : 1;
                    if (tw === 2) {
                        // tháp: 3 ô kề còn lại không được là đường của khay khác (tránh nhả nhầm)
                        var bad = false, e2, nn;
                        for (e2 = 0; e2 < 4; e2++) {
                            nn = st.key(X + DIRS[e2][0], Y + DIRS[e2][1]);
                            if (nn !== st.key(x, y) && (st.sweep[nn] || st.trig[nn])) { bad = true; }
                        }
                        if (bad) { continue; }
                    }
                    out.push({ isNew: true, di: -1, x: X, y: Y, f: face, t: tw, inb: 1 });
                }
            }
        }
        // ưu tiên máy trong bàn khi màn cần (tháp: bắt buộc)
        if (sp.inboard) { out.sort(function (a, b) { return (b.inb || 0) - (a.inb || 0); }); if (out.length && out[0].inb) { out.length = Math.min(out.length, 2); } }
        return out;
    }

    function commit(st, u, res) {
        var j, k, n, ids = [], uIndex = st.units.length;
        var rec = { mem: [], cats: res.cats, steps: res.steps, sweep: res.sweep, sweepAt: res.sweepAt, pre: [], hits: null,
            seg: res.seg ? { isNew: res.seg.isNew, di: res.seg.di, e: u.e } : null };
        // nút thắt: bé của hố này nằm trên đường quét của hố giải SAU (đã dựng) mà khác màu hố đó
        var hit = {};
        for (k = 0; k < res.cats.length; k++) {
            n = st.key(res.cats[k][0], res.cats[k][1]);
            var sw = st.sweep[n];
            if (!sw) { continue; }
            for (j = 0; j < sw.length; j++) {
                if (!hit[sw[j]] && unitColors(st.units[sw[j]]).indexOf(res.cats[k][2]) < 0) { hit[sw[j]] = 1; st.chokes++; }
            }
        }
        for (j = 0; j < res.mem.length; j++) {
            var m = res.mem[j];
            m.id = st.nextId++;
            rec.mem.push(m);
            for (k = 0; k < m.cells.length; k++) {
                n = st.key(m.x + m.cells[k][0], m.y + m.cells[k][1]);
                if (st.sweep[n]) { st.blocks++; }
                st.occ[n] = 1;
            }
        }
        for (k = 0; k < res.cats.length; k++) { st.occ[st.key(res.cats[k][0], res.cats[k][1])] = 1; }
        for (n in res.sweep) {
            if (res.sweep.hasOwnProperty(n)) {
                if (!st.sweep[n]) { st.sweep[n] = []; }
                st.sweep[n].push(uIndex);
            }
        }
        if (res.seg) {
            if (res.seg.isNew) {
                st.disp.push({ x: res.seg.x, y: res.seg.y, t: res.seg.t || 1, f: res.seg.f, q: res.seg.q.slice(0) });
                rec.seg.di = st.disp.length - 1;
                if (st.inCanvas(res.seg.x, res.seg.y)) { st.occ[st.key(res.seg.x, res.seg.y)] = 1; }   // máy trong bàn chiếm ô
                if (res.seg.t === 2) { st.towers++; }
            } else {
                st.disp[res.seg.di].q = res.seg.q.concat(st.disp[res.seg.di].q);
            }
            var dsp = st.disp[rec.seg.di];
            if (dsp.t === 2) { for (k = 0; k < 4; k++) { st.trig[st.key(dsp.x + DIRS[k][0], dsp.y + DIRS[k][1])] = 1; } }
            else { st.trig[st.key(dsp.x + DIRS[dsp.f][0], dsp.y + DIRS[dsp.f][1])] = 1; }
        }
        rec.hits = hit;
        st.units.push(rec);
    }
    // NÚT THẮT BẮT BUỘC ("dời khay"): một khay J giải SAU (đã dựng) được đặt ĐỨNG CHẮN đường quét của khay K vừa dựng; lời
    // giải phải dời J về chỗ cũ S_J (đường êm, không nuốt gì) ngay trước lượt K. Ưu tiên J mà bé của K nằm trên đường của J
    // (st.hits: J không ăn được gì cho tới khi K xong) và chỗ đứng mới X mà J KHÔNG có nước ăn nào -> bắt buộc phải dời,
    // không thể "dời kèm ăn". Ưu tiên X chắn sớm trên đường K (gần chỗ đầu của K). Kiểm bằng HBCore đúng trạng thái lượt K.
    function relocate(st, rng) {
        var kIdx = st.units.length - 1, kRec = st.units[kIdx], lv = st.partial(null), B = HBCore.create(lv, { events: false });
        var start = {}, j, k, n, cs, ci, early = {};
        for (j = 0; j < kRec.mem.length; j++) {
            cs = kRec.mem[j].cells;
            for (k = 0; k < cs.length; k++) { start[st.key(kRec.mem[j].x + cs[k][0], kRec.mem[j].y + cs[k][1])] = 1; }
        }
        // ô K quét trong 3 bước đầu (chắn ở đây thì K không né được)
        if (kRec.sweepAt) { for (n in kRec.sweepAt) { if (kRec.sweepAt.hasOwnProperty(n) && kRec.sweepAt[n] <= 3) { early[n] = 1; } } }
        // KHOÁ CHUỖI: đường về của khay J đã dời trước đó (kRec.pre) cũng là đích chắn -> J2 chắn đường về của J: phải dời J2 rồi
        // J rồi K mới ăn được (kẹt sâu 2 nước dời, gốc ~1/4 số lần kẹt). pre chạy theo thứ tự NGƯỢC lúc dựng (unshift).
        var chain = {}, pc;
        for (pc = 0; pc < kRec.pre.length; pc++) {
            if (!kRec.pre[pc].sw) { continue; }
            for (n in kRec.pre[pc].sw) { if (kRec.pre[pc].sw.hasOwnProperty(n)) { chain[n] = 1; } }
        }
        var hitC = [], other = [];
        for (j = 0; j < st.units.length - 1; j++) {
            if (st.units[j].mem.length !== 1) { continue; }
            if (kRec.hits && kRec.hits[j]) { hitC.push(j); } else { other.push(j); }
        }
        var cands = rng.shuffle(hitC).concat(rng.shuffle(other)), best = null;
        for (ci = 0; ci < cands.length && ci < 8; ci++) {
            var jr = st.units[cands[ci]], m = jr.mem[0], bi = B.byId[m.id], idx = [bi];
            var bx = B.px[bi], by = B.py[bi], q = [0, 0], par = { '0,0': null }, head = 0, goals = [], ox, oy, d, nk, ov, ev;
            while (head < q.length && q.length < 600) {
                ox = q[head]; oy = q[head + 1]; head += 2;
                teleport(B, idx, bx + ox - B.px[bi], by + oy - B.py[bi]);
                if (ox || oy) {
                    ov = 0; ev = 0; cs = B.cells[bi];
                    for (k = 0; k < cs.length; k++) {
                        n = (B.py[bi] + cs[k][1]) * B.w + B.px[bi] + cs[k][0];
                        if (kRec.sweep[n] && !start[n]) { ov++; if (early[n]) { ev++; } }
                        else if (chain[n]) { ov++; ev += 2; }
                        if (st.trig[n]) { ov = -99; }   // không đỗ chắn ô kích hoạt máy nhả (máy có thể nhả nhầm)
                    }
                    if (ov > 0) { goals.push({ ox: ox, oy: oy, sc: 2 * ev + ov - 0.25 * (Math.abs(ox) + Math.abs(oy)) + rng.next() * 1.5 }); }
                }
                for (d = 0; d < 4; d++) {
                    nk = (ox + DIRS[d][0]) + ',' + (oy + DIRS[d][1]);
                    if (par[nk] !== undefined) { continue; }
                    if (!B.canStep(bi, DIRS[d][0], DIRS[d][1]) || eatsAt(B, idx, DIRS[d][0], DIRS[d][1])) { continue; }
                    par[nk] = [ox, oy, d];
                    q.push(ox + DIRS[d][0], oy + DIRS[d][1]);
                }
            }
            teleport(B, idx, bx - B.px[bi], by - B.py[bi]);
            if (!goals.length) { continue; }
            goals.sort(function (a, b) { return b.sc - a.sc; });
            var gk;
            for (gk = 0; gk < goals.length && gk < 8; gk++) {
                var g = goals[gk], path = [], cx = g.ox, cy = g.oy, e;
                while (cx !== 0 || cy !== 0) {
                    e = par[cx + ',' + cy];
                    path.push([-DIRS[e[2]][0], -DIRS[e[2]][1]]);   // đường về: đảo hướng, đi từ chỗ mới về chỗ cũ
                    cx = e[0]; cy = e[1];
                }
                // kiểm: J ở chỗ mới, đi đường về phải êm và tới đúng chỗ cũ; J ở chỗ mới có nước ăn nào không (bắt buộc dời?)
                var ox0 = m.x, oy0 = m.y;
                m.x = ox0 + g.ox; m.y = oy0 + g.oy;
                var B2 = HBCore.create(st.partial(null), { events: true }), b2 = B2.byId[m.id], ok = true, sw = {};
                var forced = HBSolver.listEvents(B2, false, b2).length === 0, kBlocked = true, km;
                // K cũng không ăn được gì khi J đứng chắn (mọi đường ăn của K đều qua chỗ J) -> cặp khoá chéo, bắt buộc dời
                for (km = 0; km < kRec.mem.length && kBlocked; km++) {
                    if (B2.byId[kRec.mem[km].id] !== undefined && HBSolver.listEvents(B2, false, B2.byId[kRec.mem[km].id]).length) { kBlocked = false; }
                }
                markCells(B2, b2, sw);
                for (k = 0; k < path.length && ok; k++) {
                    if (!B2.tryStep(b2, path[k][0], path[k][1])) { ok = false; }
                    markCells(B2, b2, sw);
                }
                var evs = B2.drain();
                for (k = 0; k < evs.length; k++) { if (evs[k].t === 'eat') { ok = false; } }
                m.x = ox0; m.y = oy0;
                if (!ok || B2.px[b2] !== ox0 || B2.py[b2] !== oy0) { continue; }
                var lock = forced && kBlocked;
                var sc2 = g.sc + (forced ? 6 : 0) + (kBlocked ? 8 : 0) + (kRec.hits && kRec.hits[cands[ci]] ? 2 : 0);
                if (!best || sc2 > best.sc) { best = { ci: cands[ci], jr: jr, m: m, g: g, path: path, sw: sw, sc: sc2, forced: lock }; }
                if (lock) { break; }
            }
            if (best && best.forced) { break; }
        }
        if (!best) { return false; }
        var M = best.m, X0 = M.x, Y0 = M.y;
        cs = M.cells;
        for (k = 0; k < cs.length; k++) { delete st.occ[st.key(X0 + cs[k][0], Y0 + cs[k][1])]; }
        M.x = X0 + best.g.ox; M.y = Y0 + best.g.oy;
        for (k = 0; k < cs.length; k++) { st.occ[st.key(M.x + cs[k][0], M.y + cs[k][1])] = 1; }
        for (n in best.sw) {
            if (best.sw.hasOwnProperty(n)) { if (!st.sweep[n]) { st.sweep[n] = []; } st.sweep[n].push(best.ci); }
        }
        kRec.pre.unshift({ rec: best.jr, steps: best.path, sw: best.sw });
        st.relocs++;
        if (best.forced) { st.forced++; }
        return true;
    }
    function unitColors(rec) {
        var out = [], j;
        for (j = 0; j < rec.mem.length; j++) { out.push(rec.mem[j].c); if (rec.mem[j].inner) { out.push(rec.mem[j].inner[0]); } }
        return out;
    }

    // ================= sân theo mặt nạ + đóng gói =================
    // 0 ô sân, 2 ngoài bàn (vòng viền / khuyết viền / lỗ trong). Không có 1 (tường '#'): gốc không có khối trên sân (23/11).
    function carve(st) {
        var grid = [], x, y, n, i, k, dc = {};
        for (n = 0; n < st.w * st.h; n++) { grid.push(2); }
        for (y = 1; y <= st.H; y++) { for (x = 1; x <= st.W; x++) { if (st.inCanvas(x, y)) { grid[st.key(x, y)] = 0; } } }
        // anh 23/11: chuồng trái / phải ở vòng ngoài -> ô sân THÒ RA hai bên chuồng (cùng cột chuồng) để chuồng nằm lọt trong bề
        // ngang bàn, bàn không rộng thêm vì chuồng. Ô thò ra là sân trống (lời giải không đổi).
        if (st.disp.length) {
            for (i = 0; i < st.disp.length; i++) { dc[st.key(st.disp[i].x, st.disp[i].y)] = 1; }
            for (i = 0; i < st.disp.length; i++) {
                var d = st.disp[i];
                if (d.t === 2 || (d.f !== 1 && d.f !== 3) || (d.x !== 0 && d.x !== st.w - 1)) { continue; }
                var ix = d.x === 0 ? 1 : st.w - 2;   // cột sân kề
                for (k = -1; k <= 1; k += 2) {
                    y = d.y + k;
                    if (y < 1 || y > st.H || dc[st.key(d.x, y)] || !st.inCanvas(ix, y)) { continue; }
                    grid[st.key(d.x, y)] = 0;
                }
            }
        }
        return grid;
    }

    function finish(st, sp, grid, rng) {
        var rows = [], y, x, s, i, j, k, ch;
        // cắt khung về bbox sân thật (+1 vòng viền)
        var minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
        for (y = 0; y < st.h; y++) {
            for (x = 0; x < st.w; x++) {
                if (grid[st.key(x, y)] !== 2) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
            }
        }
        var ox = minX - 1, oy = minY - 1, w = maxX - minX + 3, h = maxY - minY + 3, dcell = {};
        for (i = 0; i < st.disp.length; i++) { if (st.inCanvas(st.disp[i].x, st.disp[i].y)) { dcell[st.key(st.disp[i].x, st.disp[i].y)] = 1; } }
        for (y = 0; y < h; y++) {
            s = '';
            for (x = 0; x < w; x++) {
                var gx = x + ox, gy = y + oy, g = (gx < 0 || gy < 0 || gx >= st.w || gy >= st.h) ? 2 : grid[st.key(gx, gy)];
                s += dcell[gy * st.w + gx] ? 'x' : (g === 0 ? '.' : (g === 1 ? '#' : 'x'));
            }
            rows.push(s);
        }
        // thứ tự giải = ngược thứ tự dựng; thứ tự cấu hình hố = xáo (không lộ lời giải)
        var solveOrder = st.units.slice(0).reverse();
        var allMem = [];
        for (i = 0; i < solveOrder.length; i++) { for (j = 0; j < solveOrder[i].mem.length; j++) { allMem.push(solveOrder[i].mem[j]); } }
        var cfg = rng.shuffle(allMem.slice(0)), idMap = {};
        for (i = 0; i < cfg.length; i++) { idMap[cfg[i].id] = i + 1; }
        var lv = { w: w, h: h, rows: rows, pieces: [], cats: [], disp: [], groups: [] };
        for (i = 0; i < cfg.length; i++) {
            var m = cfg[i], p = { id: idMap[m.id], c: m.c, x: m.x - ox, y: m.y - oy, cells: m.cells, need: m.cells.length };
            if (m.arrow) { p.arrow = m.arrow; }
            if (m.inner) { p.inner = m.inner; }
            lv.pieces.push(p);
        }
        for (i = 0; i < solveOrder.length; i++) {
            var u = solveOrder[i];
            if (u.mem.length > 1) {
                var g = [];
                for (j = 0; j < u.mem.length; j++) { g.push(idMap[u.mem[j].id]); }
                lv.groups.push(g);
            }
            for (k = 0; k < u.cats.length; k++) { lv.cats.push([u.cats[k][0] - ox, u.cats[k][1] - oy, u.cats[k][2]]); }
        }
        if (!lv.groups.length) { delete lv.groups; }
        for (i = 0; i < st.disp.length; i++) {
            var d = st.disp[i], q = [];
            for (k = 0; k < d.q.length; k++) { q.push(d.q[k][0]); }
            lv.disp.push({ x: d.x - ox, y: d.y - oy, t: d.t || 1, f: d.f, q: q });
        }
        // lời giải: [id hố, dx, dy] theo bước lưới (chọn thành viên còn sống của nhóm lúc chạy lại)
        var B = HBCore.create(lv, { events: false }), sol = [];
        for (i = 0; i < solveOrder.length; i++) {
            var uu = solveOrder[i], pr;
            for (pr = 0; pr < uu.pre.length; pr++) {
                var mm = B.byId[idMap[uu.pre[pr].rec.mem[0].id]];
                for (k = 0; k < uu.pre[pr].steps.length; k++) {
                    if (B.rem[mm] || !B.tryStep(mm, uu.pre[pr].steps[k][0], uu.pre[pr].steps[k][1])) { return null; }
                    sol.push([B.pid[mm], uu.pre[pr].steps[k][0], uu.pre[pr].steps[k][1]]);
                }
            }
            for (k = 0; k < uu.steps.length; k++) {
                var alive = -1;
                for (j = 0; j < uu.mem.length; j++) {
                    var bi = B.byId[idMap[uu.mem[j].id]];
                    if (!B.rem[bi]) { alive = bi; break; }
                }
                if (alive < 0) { break; }
                if (!B.tryStep(alive, uu.steps[k][0], uu.steps[k][1])) { return null; }
                sol.push([B.pid[alive], uu.steps[k][0], uu.steps[k][1]]);
            }
        }
        if (!B.isWin()) { return null; }
        lv.sol = sol;
        return lv;
    }

    // ================= phần tử gắn SAU khi có lời giải (khoá / băng / sao / đá) =================
    // Mỗi hàm sửa bản sao màn, chạy lại TOÀN BỘ lời giải bằng HBCore; không thắng thì bỏ (trả null).
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function wins(lv) { var r = replay(lv, lv.sol); return r.ok && r.win; }
    // chạy lời giải có sự kiện: thứ tự bé bị ăn (bé sân: cat; máy nhả: d + qi), bước đầu mỗi khay đi, số khay (+ lớp trong) xong
    // trước bước đó, ô bị khay chiếm theo bước (firstUse / lastUse; -1 = chỗ đứng đầu)
    function trace(lv) {
        var B = HBCore.create(lv, { events: true }), k, i, ev, e, done = 0, a, cs, n;
        // colUse[ô] = màu (lúc đó) các khay từng đứng (đá 99, thùng 98); catStep[bé sân] = bước bị ăn; doneAtEat[id] = số khay xong
        // trước lần ăn đầu; eatCum[bước] = số bé đã ăn trước bước đó
        var out = { eats: [], first: {}, firstUse: {}, lastUse: {}, colUse: {}, catStep: {}, doneAtEat: {}, eatCum: [] }, eaten = 0;
        var use = function (pi, step) {
            cs = B.cells[pi];
            var col = B.beh[pi] === 1 ? 99 : (B.beh[pi] === 2 ? 98 : B.color(pi));
            for (a = 0; a < cs.length; a++) {
                n = (B.py[pi] + cs[a][1]) * B.w + B.px[pi] + cs[a][0];
                if (out.firstUse[n] === undefined) { out.firstUse[n] = step; }
                out.lastUse[n] = step;
                (out.colUse[n] = out.colUse[n] || {})[col] = 1;
            }
        };
        for (i = 0; i < B.P; i++) { use(i, -1); }
        for (k = 0; k < lv.sol.length; k++) {
            out.eatCum.push(eaten);
            i = B.byId[lv.sol[k][0]];
            if (out.first[lv.sol[k][0]] === undefined) { out.first[lv.sol[k][0]] = { step: k, done: done }; }
            if (i === undefined || !B.tryStep(i, lv.sol[k][1], lv.sol[k][2])) { return null; }
            var g = B.moveGroup(i, []);
            for (a = 0; a < g.length; a++) { use(g[a], k); }
            if (B.rem[i]) { use(i, k); }
            ev = B.drain();
            for (e = 0; e < ev.length; e++) {
                if (ev[e].t === 'eat') {
                    // lx, ly = ô khay nhận bé; bit = mặt bé đi vào (1 trên, 2 phải, 4 dưới, 8 trái - như HBCore.gateBlocked)
                    var ex2 = ev[e].src === 1 ? B.dx[ev[e].d] - ev[e].x : lv.sol[k][1], ey2 = ev[e].src === 1 ? B.dy[ev[e].d] - ev[e].y : lv.sol[k][2];
                    out.eats.push({ step: k, p: B.pid[ev[e].p], cat: ev[e].cat, d: ev[e].d, qi: ev[e].qi, c: ev[e].c,
                        lx: ev[e].x - B.px[ev[e].p], ly: ev[e].y - B.py[ev[e].p], bit: ex2 > 0 ? 2 : (ex2 < 0 ? 8 : (ey2 < 0 ? 1 : 4)) });
                    eaten++;
                    if (ev[e].src === 0 && ev[e].cat >= 0) { out.catStep[ev[e].cat] = k; }
                    if (out.doneAtEat[B.pid[ev[e].p]] === undefined) { out.doneAtEat[B.pid[ev[e].p]] = done; }
                }
                if (ev[e].t === 'done' || ev[e].t === 'innerDone') { done++; }
            }
        }
        return out;
    }
    function inGroup(lv, id) {
        var g, k;
        for (g = 0; lv.groups && g < lv.groups.length; g++) { for (k = 0; k < lv.groups[g].length; k++) { if (lv.groups[g][k] === id) { return true; } } }
        return false;
    }
    function plain(lv, p) { return !p.inner && !p.lock && !p.ice && !p.star && !p.stone && !inGroup(lv, p.id); }
    // gắn trường cho bé đã bị ăn (ev từ trace): idx 3 sao, 4 màu chìa, 5 búa, 6 màu kéo (bé sân [x, y, c, sao, chìa, búa, kéo];
    // máy nhả [c, sao, chìa, búa, kéo]) - ô trống điền mặc định đúng nghĩa (sao / búa 0, chìa / kéo -1)
    function setCatField(lv, ev, idx, val) {
        var a;
        if (ev.cat >= 0) {
            a = lv.cats[ev.cat];
            while (a.length <= idx) { a.push(a.length === 3 || a.length === 5 || a.length === 7 ? 0 : -1); }
            a[idx] = val;
        } else {
            a = lv.disp[ev.d].q[ev.qi];
            if (typeof a === 'number') { a = [a, 0, -1]; }
            while (a.length <= idx - 2) { a.push(a.length === 1 || a.length === 3 ? 0 : -1); }
            a[idx - 2] = val;
            lv.disp[ev.d].q[ev.qi] = a;
        }
    }
    // KHOÁ (màn 70): khay L giải muộn bị xích; chìa = bé (màu khoá) bị ăn TRƯỚC bước đầu của L. Chìa bay tới khay khoá cùng màu
    // gần nhất (ApplyKeyProgressIfNeeded) -> mỗi màu khoá chỉ 1 khay. Khay khoá không đi / không nhận bé tới khi đủ chìa.
    function addLock(lv, rng, keys) {
        var tr = trace(lv), cand = [], i, p, lockCols = {};
        if (!tr) { return null; }
        for (i = 0; i < lv.pieces.length; i++) { if (lv.pieces[i].lock) { lockCols[lv.pieces[i].lock[0]] = 1; } }
        for (i = 0; i < lv.pieces.length; i++) {
            p = lv.pieces[i];
            if (!plain(lv, p) || lockCols[p.c] || !tr.first[p.id]) { continue; }
            var fs = tr.first[p.id].step, pid = p.id;
            var before = tr.eats.filter(function (e) { return e.step < fs && e.p !== pid; });
            if (before.length >= keys) { cand.push({ p: p, before: before, sc: fs + rng.next() * 3 }); }
        }
        if (!cand.length) { return null; }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var t, c2, out;
        for (t = 0; t < cand.length && t < 4; t++) {
            out = clone(lv);
            var cid = cand[t].p.id, q = out.pieces.filter(function (x) { return x.id === cid; })[0];
            var pool = rng.shuffle(cand[t].before.slice(-Math.max(keys + 2, 5))).slice(0, keys);
            q.lock = [q.c, keys];
            for (c2 = 0; c2 < pool.length; c2++) { setCatField(out, pool[c2], 4, q.c); }
            if (wins(out)) { return out; }
        }
        return null;
    }
    // BĂNG (màn 130): khay F không đi / không nhận tới khi đủ số khay khác xong (cả xong lớp trong) - số băng <= số khay xong
    // trước bước đầu của F
    function addIce(lv, rng) {
        var tr = trace(lv), cand = [], i, p;
        if (!tr) { return null; }
        for (i = 0; i < lv.pieces.length; i++) {
            p = lv.pieces[i];
            if (!plain(lv, p) || !tr.first[p.id] || tr.first[p.id].done < 1) { continue; }
            cand.push({ p: p, done: tr.first[p.id].done, sc: tr.first[p.id].done + rng.next() * 2 });
        }
        if (!cand.length) { return null; }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var t, out;
        for (t = 0; t < cand.length && t < 4; t++) {
            out = clone(lv);
            var cid = cand[t].p.id;
            out.pieces.filter(function (x) { return x.id === cid; })[0].ice = rng.int(Math.min(2, cand[t].done), Math.min(4, cand[t].done));
            if (wins(out)) { return out; }
        }
        return null;
    }
    // SAO (màn 110): khay T + mọi bé của nó đổi sang MÀU CỦA KHAY KHÁC và gắn sao -> 2 khay cùng màu, bé sao chỉ vào khay sao
    // (lời giải không đổi: không khay nào ăn bé của khay khác)
    function addStar(lv, rng) {
        var tr = trace(lv), i, p, cand = [], starCols = {};
        if (!tr) { return null; }
        for (i = 0; i < lv.pieces.length; i++) { if (lv.pieces[i].star) { starCols[lv.pieces[i].c] = 1; } }
        for (i = 0; i < lv.pieces.length; i++) { p = lv.pieces[i]; if (plain(lv, p)) { cand.push(p); } }
        cand = rng.shuffle(cand);
        var t, out, k;
        for (t = 0; t < cand.length && t < 4; t++) {
            var cid = cand[t].id;
            var others = lv.pieces.filter(function (x) { return x.id !== cid && !x.stone && !starCols[x.c]; });
            if (!others.length) { continue; }
            var col = rng.pick(others).c;
            out = clone(lv);
            var q = out.pieces.filter(function (x) { return x.id === cid; })[0];
            q.c = col; q.star = 1;
            for (k = 0; k < tr.eats.length; k++) {
                if (tr.eats[k].p !== cid) { continue; }
                setCatField(out, tr.eats[k], 3, 1);
                if (tr.eats[k].cat >= 0) { out.cats[tr.eats[k].cat][2] = col; } else { out.disp[tr.eats[k].d].q[tr.eats[k].qi][0] = col; }
            }
            if (wins(out)) { return out; }
        }
        return null;
    }
    // ĐÁ (màn 150): khối kéo được, không nhận bé, không tính thắng. Đặt trên đường của một khay K (ô trống lúc đầu, K là khay ĐẦU
    // TIÊN đi qua); chèn vào lời giải ngay trước bước đó: dời đá ra chỗ đỗ mà từ đó về sau không khay nào đi qua.
    function addStone(lv, rng) {
        var tr = trace(lv), B0, k, n, x, y, cand = [], shapes = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]]], s, a;
        if (!tr) { return null; }
        B0 = HBCore.create(lv, { events: false });
        var free = function (nn) {
            return nn >= 0 && B0.floor[nn] && !B0.wall[nn] && B0.dispAt[nn] < 0 && B0.pieceAt[nn] < 0 && B0.catAt[nn] < 0 && B0.floorColor[nn] < 0;
        };
        for (y = 0; y < B0.h; y++) {
            for (x = 0; x < B0.w; x++) {
                for (s = 0; s < shapes.length; s++) {
                    var ok = true, t1 = 1e9;
                    for (a = 0; a < shapes[s].length && ok; a++) {
                        n = B0.cell(x + shapes[s][a][0], y + shapes[s][a][1]);
                        if (!free(n)) { ok = false; break; }
                        if (tr.firstUse[n] !== undefined && tr.firstUse[n] < t1) { t1 = tr.firstUse[n]; }
                    }
                    if (ok && t1 < 1e9 && t1 >= 1) { cand.push({ x: x, y: y, cells: shapes[s], t1: t1 }); }
                }
            }
        }
        cand = rng.shuffle(cand);
        var c, maxId = 0;
        for (k = 0; k < lv.pieces.length; k++) { if (lv.pieces[k].id > maxId) { maxId = lv.pieces[k].id; } }
        for (c = 0; c < cand.length && c < 12; c++) {
            var cd = cand[c], out = clone(lv), sid = maxId + 1;
            out.pieces.push({ id: sid, c: 0, x: cd.x, y: cd.y, cells: cd.cells, need: 0, stone: 1 });
            var B = HBCore.create(out, { events: false }), si = B.byId[sid], good = true;
            for (k = 0; k < cd.t1 && good; k++) { if (!B.tryStep(B.byId[out.sol[k][0]], out.sol[k][1], out.sol[k][2])) { good = false; } }
            if (!good) { continue; }
            // BFS đá ở trạng thái trước bước t1; chỗ đỗ: mọi ô không bị khay nào chiếm từ bước t1 trở đi, không phải ô kích hoạt
            var q = [0, 0], par = { '0,0': null }, head = 0, goal = null, ox, oy, d, nk, sx = B.px[si], sy = B.py[si];
            while (head < q.length && !goal) {
                ox = q[head]; oy = q[head + 1]; head += 2;
                teleport(B, [si], sx + ox - B.px[si], sy + oy - B.py[si]);
                if (ox || oy) {
                    var park = true, cs = B.cells[si];
                    for (a = 0; a < cs.length; a++) {
                        n = (B.py[si] + cs[a][1]) * B.w + B.px[si] + cs[a][0];
                        if (tr.lastUse[n] !== undefined && tr.lastUse[n] >= cd.t1) { park = false; }
                        if (B.trig[n]) { park = false; }
                    }
                    if (park) { goal = [ox, oy]; break; }
                }
                for (d = 0; d < 4; d++) {
                    nk = (ox + DIRS[d][0]) + ',' + (oy + DIRS[d][1]);
                    if (par[nk] !== undefined || !B.canStep(si, DIRS[d][0], DIRS[d][1])) { continue; }
                    par[nk] = [ox, oy, d];
                    q.push(ox + DIRS[d][0], oy + DIRS[d][1]);
                }
            }
            if (!goal) { continue; }
            var path = [], cx = goal[0], cy = goal[1], e2;
            while (cx !== 0 || cy !== 0) { e2 = par[cx + ',' + cy]; path.push([sid, DIRS[e2[2]][0], DIRS[e2[2]][1]]); cx = e2[0]; cy = e2[1]; }
            path.reverse();
            if (!path.length) { continue; }
            out.sol = out.sol.slice(0, cd.t1).concat(path, out.sol.slice(cd.t1));
            if (wins(out)) { return out; }
        }
        return null;
    }

    // ================= XÁO NGƯỢC (nút thắt bắt buộc kiểu "bãi đỗ") =================
    // Đo gốc (bot người mới, tools/hopbox): ~20 % trạng thái gặp phải KHÔNG có nước ăn nào nhưng bàn không chết - phải dời khay
    // (1-3 khay liền) mới mở đường; mỗi trạng thái chỉ ~1-1,8 nước ăn. Dựng: chọn thời điểm t trong lời giải (0 hoặc ngay trước
    // lượt đầu của một khay), một khay X CHƯA đi trước t; đặt chỗ đầu của X sang chỗ P mà X ở trạng thái t đi ÊM (không ăn gì)
    // về được và làm GIẢM nhiều nhất số nước ăn ở trạng thái t (bằng 0 = bắt buộc dời); lời giải chèn đường P -> chỗ cũ vào
    // đúng bước t. P phải trống ở bàn đầu; chạy lại toàn bộ lời giải để chắc X đứng ở P không chắn bước nào trước t.
    // số nước dời (1 bước kéo êm) mở ra được ít nhất 1 nước ăn; 0 = kẹt sâu (phải dời >= 2 khay liền mới có nước ăn)
    function quietOpeners(B) {
        var q = HBSolver.listEvents(B, true), k, s = 0, snap;
        if (!q.length) { return 0; }
        snap = B.snapshot();
        for (k = 0; k < q.length; k++) {
            if (q[k].eat.length) { continue; }
            HBSolver.applyEvent(B, q[k]);
            if (HBSolver.listEvents(B, false).length) { s++; }
            B.restore(snap);
        }
        return s;
    }
    // ---------- phần tử sau màn 150 (gắn sau, giữ lời giải; mỗi hàm chạy lại lời giải bằng HBCore để chắc) ----------
    // cỡ theo phân bố đo trên màn gốc (curve.elemX, tools/hopbox/measure-elems.js); không có số đo thì dùng mặc định
    function pickHist(rng, h, lo, hi, def) {
        var k, s = 0, r, keys = [];
        if (h) { for (k in h) { if (h.hasOwnProperty(k) && +k >= lo && +k <= hi) { keys.push(k); s += h[k]; } } }
        if (!s) { return def; }
        r = rng.next() * s;
        for (k = 0; k < keys.length; k++) { r -= h[keys[k]]; if (r <= 0) { return +keys[k]; } }
        return +keys[keys.length - 1];
    }
    function cellFree0(B, n) { return B.playable(n) && B.dispAt[n] < 0 && B.pieceAt[n] < 0; }
    function exOf(sp, key) { return sp && sp.ex && sp.ex[key] ? sp.ex[key] : null; }
    // THÙNG (màn 200): phủ khay K (giải muộn) + vài ô kề (ô có bé thì bé đó bị ăn sau khi thùng vỡ); bé BÚA (ăn trước bước đầu
    // của K) đập thùng gần nhất 1 cú, đủ số cú thì vỡ -> K lộ ra. Lời giải không đổi.
    function addCrate(lv, rng, sp) {
        var tr = trace(lv), i, p, cand = [], ex = exOf(sp, 'crates');
        if (!tr || (lv.crates && lv.crates.length)) { return null; }
        var B = HBCore.create(lv, { events: false });
        for (i = 0; i < lv.pieces.length; i++) {
            p = lv.pieces[i];
            if (!plain(lv, p) || p.mystery || !tr.first[p.id]) { continue; }
            var fs = tr.first[p.id].step, pid = p.id;
            var before = tr.eats.filter(function (e) { return e.step < fs && e.p !== pid; });
            if (before.length >= 1) { cand.push({ p: p, fs: fs, before: before, sc: fs + rng.next() * 4 }); }
        }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var t, out, k;
        for (t = 0; t < cand.length && t < 5; t++) {
            var c0 = cand[t], cells = [], seen = {}, pi = B.byId[c0.p.id], cs = B.cells[pi];
            for (k = 0; k < cs.length; k++) {
                var n0 = (B.py[pi] + cs[k][1]) * B.w + B.px[pi] + cs[k][0];
                seen[n0] = 1; cells.push(n0);
            }
            // mở rộng tới cỡ mục tiêu bằng ô kề: chưa khay nào dùng trước bước K đi, bé ở đó (nếu có) bị ăn sau đó
            var want = Math.max(cells.length, pickHist(rng, ex && ex.cells, 2, 9, cells.length + 1)), grow = true;
            while (cells.length < want && grow) {
                grow = false;
                var nb = [];
                for (k = 0; k < cells.length; k++) {
                    var x = cells[k] % B.w, y = Math.floor(cells[k] / B.w), d;
                    for (d = 0; d < 4; d++) {
                        var nn = (y + DIRS[d][1]) * B.w + x + DIRS[d][0];
                        if (seen[nn] || !B.playable(nn) || B.dispAt[nn] >= 0 || B.pieceAt[nn] >= 0 || B.trig[nn]) { continue; }
                        if (tr.firstUse[nn] !== undefined && tr.firstUse[nn] < c0.fs) { continue; }
                        if (B.catAt[nn] >= 0 && tr.catStep[B.catAt[nn]] !== undefined && tr.catStep[B.catAt[nn]] < c0.fs) { continue; }
                        nb.push(nn);
                    }
                }
                if (nb.length) { var pk = nb[rng.int(0, nb.length - 1)]; seen[pk] = 1; cells.push(pk); grow = true; }
            }
            var hits = Math.min(c0.before.length, pickHist(rng, ex && ex.hits, 1, 6, 3));
            if (sp && sp.intro === 'crates') { hits = Math.min(hits, 2); }
            out = clone(lv);
            var pool = rng.shuffle(c0.before.slice(0)).slice(0, hits), cc = [];
            for (k = 0; k < pool.length; k++) { setCatField(out, pool[k], 5, 1); }
            for (k = 0; k < cells.length; k++) { cc.push([cells[k] % B.w, Math.floor(cells[k] / B.w)]); }
            out.crates = [{ cells: cc, n: hits }];
            if (wins(out)) { return out; }
        }
        return null;
    }
    // CỔNG MỘT CHIỀU (màn 250, PieceModel.IsCatGateBlocked RVA 0x022CF560): mặt đóng của 1 ô khay - bé không vào ô đó qua mặt
    // đó (khay đi theo hướng ấy mà ô dẫm lên bé thì KHÔNG đi được; máy nhả từ phía ấy không nhả). Đóng mặt NGOÀI mà lời giải không
    // dùng cho ô đó -> lời giải giữ nguyên, các đường ăn tắt khác mất.
    var GATE_BITS = [1, 2, 4, 8], GATE_D = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };
    function addGate(lv, rng, sp) {
        var tr = trace(lv), ex = exOf(sp, 'gates'), i, k, p, cand = [];
        if (!tr) { return null; }
        for (i = 0; i < lv.pieces.length; i++) {
            p = lv.pieces[i];
            if (!plain(lv, p) || p.mystery || (p.gates && p.gates.length)) { continue; }
            var used = {}, ne = 0;
            for (k = 0; k < tr.eats.length; k++) {
                if (tr.eats[k].p !== p.id) { continue; }
                var key = tr.eats[k].lx + ',' + tr.eats[k].ly;
                used[key] = (used[key] || 0) | tr.eats[k].bit; ne++;
            }
            if (ne) { cand.push({ p: p, used: used, sc: ne + rng.next() * 3 }); }
        }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var t, out;
        for (t = 0; t < cand.length && t < 5; t++) {
            var c0 = cand[t], cells = rng.shuffle(c0.p.cells.slice(0)), own = {}, gates = [], m;
            for (k = 0; k < c0.p.cells.length; k++) { own[c0.p.cells[k][0] + ',' + c0.p.cells[k][1]] = 1; }
            var want = pickHist(rng, ex && ex.cells, 1, Math.min(4, cells.length), Math.min(2, cells.length));
            if (sp && sp.intro === 'gate') { want = cells.length; }
            for (k = 0; k < cells.length && gates.length < want; k++) {
                var lx = cells[k][0], ly = cells[k][1], u = c0.used[lx + ',' + ly] || 0, free = [];
                for (m = 0; m < 4; m++) {
                    var b = GATE_BITS[m];
                    if (!(u & b) && !own[(lx + GATE_D[b][0]) + ',' + (ly + GATE_D[b][1])]) { free.push(b); }
                }
                if (!free.length) { continue; }
                free = rng.shuffle(free);
                gates.push([lx, ly, free.length > 1 && rng.next() < 0.25 ? free[0] | free[1] : free[0]]);
            }
            if (!gates.length) { continue; }
            out = clone(lv);
            var cid = c0.p.id;
            out.pieces.filter(function (x) { return x.id === cid; })[0].gates = gates;
            if (wins(out)) { return out; }
        }
        return null;
    }
    // DÂY (màn 300): đoạn thẳng 2-4 ô trên đường đi của khay (lúc đầu trống), chặn tới khi bé KÉO (cùng màu dây, bị ăn trước
    // lần đầu có khay đi qua) cắt đủ nấc.
    function addRope(lv, rng, sp) {
        var tr = trace(lv), ex = exOf(sp, 'ropes'), B, n, cand = [], d, k;
        if (!tr) { return null; }
        B = HBCore.create(lv, { events: false });
        for (n = 0; n < B.n; n++) {
            if (!cellFree0(B, n) || B.catAt[n] >= 0 || B.xblock[n] || tr.firstUse[n] === undefined || tr.firstUse[n] < 1) { continue; }
            cand.push({ n: n, t: tr.firstUse[n], sc: tr.firstUse[n] + rng.next() * 6 });
        }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var tt, out;
        for (tt = 0; tt < cand.length && tt < 8; tt++) {
            var c0 = cand[tt], notches = pickHist(rng, ex && ex.notches, 1, 3, 3);
            if (sp && sp.intro === 'rope') { notches = Math.min(notches, 2); }
            // màu kéo: màu có đủ bé bị ăn trước bước c0.t
            var byCol = {}, cols = [], c;
            for (k = 0; k < tr.eats.length; k++) {
                if (tr.eats[k].step >= c0.t) { continue; }
                c = tr.eats[k].c;
                (byCol[c] = byCol[c] || []).push(tr.eats[k]);
            }
            for (c in byCol) { if (byCol.hasOwnProperty(c) && byCol[c].length >= notches) { cols.push(+c); } }
            if (!cols.length) { continue; }
            var col = cols[rng.int(0, cols.length - 1)], pool = rng.shuffle(byCol[col].slice(0)).slice(0, notches), cut = 0;
            for (k = 0; k < pool.length; k++) { if (pool[k].step > cut) { cut = pool[k].step; } }
            // dải thẳng qua c0.n: ô trống lúc đầu, khay dùng (nếu có) SAU bước cắt xong
            var len = pickHist(rng, ex && ex.cells, 2, 4, 3), dirs = rng.shuffle([1, 2]), best = null;
            for (d = 0; d < dirs.length && !best; d++) {
                var st = DIRS[dirs[d]], line = [c0.n], m;
                if (tr.firstUse[c0.n] <= cut) { break; }
                for (m = 1; line.length < len; m++) {
                    var nf = c0.n + m * (st[1] * B.w + st[0]), nb2 = c0.n - m * (st[1] * B.w + st[0]), got = false;
                    var okf = function (q) {
                        return q >= 0 && q < B.n && cellFree0(B, q) && B.catAt[q] < 0 && !B.xblock[q] &&
                            (tr.firstUse[q] === undefined || tr.firstUse[q] > cut);
                    };
                    if (Math.abs((nf % B.w) - (c0.n % B.w)) <= len && okf(nf)) { line.push(nf); got = true; }
                    if (line.length < len && Math.abs((nb2 % B.w) - (c0.n % B.w)) <= len && okf(nb2)) { line.unshift(nb2); got = true; }
                    if (!got) { break; }
                }
                if (line.length >= 2) { best = line; }
            }
            if (!best) { continue; }
            out = clone(lv);
            for (k = 0; k < pool.length; k++) { setCatField(out, pool[k], 6, col); }
            var rc = [];
            for (k = 0; k < best.length; k++) { rc.push([best[k] % B.w, Math.floor(best[k] / B.w)]); }
            out.ropes = (out.ropes || []).concat([{ cells: rc, c: col, n: notches }]);
            if (wins(out)) { return out; }
        }
        return null;
    }
    // SÀN MÀU (màn 350): cụm ô chỉ khay màu C đi được; chọn ô mà suốt lời giải chỉ khay màu C (lúc đó) dùng - và ô trống không ai
    // dùng kề bên (chặn thêm đường tắt của khay khác)
    function addFloor(lv, rng, sp) {
        var tr = trace(lv), ex = exOf(sp, 'floors'), B, n, byCol = {}, c, k;
        if (!tr || (lv.floors && lv.floors.length)) { return null; }
        B = HBCore.create(lv, { events: false });
        for (n = 0; n < B.n; n++) {
            if (!B.playable(n) || B.dispAt[n] >= 0 || !tr.colUse[n]) { continue; }
            var only = -1, many = false;
            for (c in tr.colUse[n]) { if (tr.colUse[n].hasOwnProperty(c)) { if (only < 0) { only = +c; } else { many = true; } } }
            if (many || only < 0 || only >= 98) { continue; }
            (byCol[only] = byCol[only] || []).push(n);
        }
        var cols = [];
        for (c in byCol) { if (byCol.hasOwnProperty(c) && byCol[c].length >= 2) { cols.push(+c); } }
        cols = rng.shuffle(cols);
        var t, out;
        for (t = 0; t < cols.length && t < 4; t++) {
            var col = cols[t], pool = byCol[col], set = {}, cl = [], want = pickHist(rng, ex && ex.cells, 2, 8, 4);
            if (sp && sp.intro === 'floor') { want = Math.max(want, 4); }
            var seed0 = pool[rng.int(0, pool.length - 1)];
            set[seed0] = 1; cl.push(seed0);
            var grew = true;
            while (cl.length < want && grew) {
                grew = false;
                var nb = [];
                for (k = 0; k < cl.length; k++) {
                    var x = cl[k] % B.w, y = Math.floor(cl[k] / B.w), d;
                    for (d = 0; d < 4; d++) {
                        var q = (y + DIRS[d][1]) * B.w + x + DIRS[d][0];
                        if (set[q] || !B.playable(q) || B.dispAt[q] >= 0) { continue; }
                        var okc = pool.indexOf(q) >= 0 || (!tr.colUse[q] && B.pieceAt[q] < 0);
                        if (okc) { nb.push(q); }
                    }
                }
                if (nb.length) { var pk = nb[rng.int(0, nb.length - 1)]; set[pk] = 1; cl.push(pk); grew = true; }
            }
            if (cl.length < 2) { continue; }
            out = clone(lv);
            out.floors = [];
            for (k = 0; k < cl.length; k++) { out.floors.push([cl[k] % B.w, Math.floor(cl[k] / B.w), col]); }
            if (wins(out)) { return out; }
        }
        return null;
    }
    // BÍ ẨN (màn 400): khay M úp màu, không nhận bé tới khi đủ số khay KHÁC xong (vẫn kéo được) - đếm <= số khay xong trước lần
    // ăn đầu của M
    function addMystery(lv, rng, sp) {
        var tr = trace(lv), ex = exOf(sp, 'mystery'), i, p, cand = [];
        if (!tr) { return null; }
        for (i = 0; i < lv.pieces.length; i++) {
            p = lv.pieces[i];
            if (!plain(lv, p) || p.mystery || tr.doneAtEat[p.id] === undefined || tr.doneAtEat[p.id] < 1) { continue; }
            cand.push({ p: p, done: tr.doneAtEat[p.id], sc: tr.doneAtEat[p.id] + rng.next() * 2 });
        }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var t, out;
        for (t = 0; t < cand.length && t < 4; t++) {
            var cnt = Math.min(cand[t].done, pickHist(rng, ex && ex.count, 1, 4, 2)), cid = cand[t].p.id;
            out = clone(lv);
            out.pieces.filter(function (x) { return x.id === cid; })[0].mystery = cnt;
            if (wins(out)) { return out; }
        }
        return null;
    }
    // RÀO (màn 450): ô điều khiển (không khay nào dùng) chặn mãi + dải dài N theo hướng; mỗi bé bị ăn rào co 1 ô. Ô thứ k rảnh khi
    // đã ăn >= N - k + 1 bé -> N lớn nhất mà mọi ô của dải rảnh trước lần đầu khay đi qua (lời giải không đổi)
    var BAR_STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    function addBarricade(lv, rng, sp) {
        var tr = trace(lv), ex = exOf(sp, 'bars'), B, n, d, k, cand = [];
        // tối đa 2 rào / màn (gốc 451-550: 459, 463, 515 có 2); rào thứ 2 tránh ô rào thứ nhất (xblock) - mọi rào cùng co theo số bé
        if (!tr || (lv.bars && lv.bars.length >= 2)) { return null; }
        B = HBCore.create(lv, { events: false });
        var maxL = sp && sp.intro === 'barricade' ? 4 : 9;
        for (n = 0; n < B.n; n++) {
            if (!cellFree0(B, n) || B.catAt[n] >= 0 || B.xblock[n] || tr.firstUse[n] !== undefined || B.trig[n]) { continue; }
            var x = n % B.w, y = Math.floor(n / B.w);
            for (d = 0; d < 4; d++) {
                var used = 0, L = 0;
                for (k = 1; k <= maxL; k++) {
                    var cx = x + BAR_STEP[d][0] * k, cy = y + BAR_STEP[d][1] * k, q = cy * B.w + cx;
                    if (cx < 0 || cy < 0 || cx >= B.w || cy >= B.h || !B.playable(q) || B.dispAt[q] >= 0 || B.xblock[q]) { break; }
                    if (tr.firstUse[q] === -1) { break; }
                    L = k;
                    if (tr.firstUse[q] !== undefined) { used++; }
                }
                // N lớn nhất <= L: mọi k <= N dùng ở bước t thì đã ăn >= N - k + 1 trước bước t
                var N, ok2;
                for (N = L; N >= 2; N--) {
                    ok2 = true;
                    for (k = 1; k <= N && ok2; k++) {
                        var q2 = (y + BAR_STEP[d][1] * k) * B.w + x + BAR_STEP[d][0] * k;
                        if (tr.firstUse[q2] !== undefined && tr.eatCum[tr.firstUse[q2]] < N - k + 1) { ok2 = false; }
                    }
                    if (ok2) { break; }
                }
                if (N >= 2 && used) { cand.push({ x: x, y: y, d: d, N: N, sc: used * 2 + N + rng.next() * 3 }); }
            }
        }
        cand.sort(function (a, b) { return b.sc - a.sc; });
        var t, out;
        for (t = 0; t < cand.length && t < 6; t++) {
            var want = pickHist(rng, ex && ex.len, 2, 9, 5);
            out = clone(lv);
            out.bars = (lv.bars || []).concat([{ x: cand[t].x, y: cand[t].y, d: cand[t].d, n: Math.max(2, Math.min(cand[t].N, want)) }]);
            if (wins(out)) { return out; }
        }
        return null;
    }
    function scramble(lv, rng, n) {
        var it, out = clone(lv), done = 0, forced = 0, used = [];
        for (it = 0; it < n * 3 && done < n; it++) {
            var tr = trace(out);
            if (!tr) { break; }
            var times = [0], id;
            for (id in tr.first) { if (tr.first.hasOwnProperty(id) && tr.first[id].step > 0) { times.push(tr.first[id].step); } }
            // chồng nhiều lần xáo vào cùng một thời điểm -> kẹt sâu (gốc: 2-5 nước dời liền ~1/4 số lần kẹt)
            var t = used.length && rng.next() < 0.45 ? rng.pick(used) : (rng.next() < 0.25 ? 0 : times[rng.int(0, times.length - 1)]);
            var B0 = HBCore.create(out, { events: false }), B = HBCore.create(out, { events: false }), i, k, moved = {};
            for (k = 0; k < t; k++) { B.tryStep(B.byId[out.sol[k][0]], out.sol[k][1], out.sol[k][2]); moved[out.sol[k][0]] = 1; }
            var base = HBSolver.listEvents(B, false), baseOpen = openCount(B, base), cands = [], grp = [];
            var baseQo = base.length ? 99 : quietOpeners(B);
            for (i = 0; i < B.P0; i++) {
                if (B.rem[i] || moved[B.pid[i]] || !B.canMove(i) || B.beh[i] === 2) { continue; }
                if (B.grp[i] >= 0 && B.moveGroup(i, grp)[0] !== i) { continue; }
                var g = B.moveGroup(i, []), sx = B.px[i], sy = B.py[i], q = [0, 0], par = { '0,0': null }, head = 0, ox, oy, d, nk, pos = [];
                while (head < q.length && q.length < 400) {
                    ox = q[head]; oy = q[head + 1]; head += 2;
                    teleport(B, g, sx + ox - B.px[i], sy + oy - B.py[i]);
                    if ((ox || oy) && !onTrig(B, g) && freeAtStart(B0, g, ox, oy)) { pos.push([ox, oy]); }
                    for (d = 0; d < 4; d++) {
                        nk = (ox + DIRS[d][0]) + ',' + (oy + DIRS[d][1]);
                        if (par[nk] !== undefined || !B.canStep(i, DIRS[d][0], DIRS[d][1]) || eatsAt(B, g, DIRS[d][0], DIRS[d][1])) { continue; }
                        par[nk] = [ox, oy, d];
                        q.push(ox + DIRS[d][0], oy + DIRS[d][1]);
                    }
                }
                teleport(B, g, sx - B.px[i], sy - B.py[i]);
                pos = rng.shuffle(pos).slice(0, 40);
                for (k = 0; k < pos.length; k++) {
                    teleport(B, g, pos[k][0], pos[k][1]);
                    var ev = HBSolver.listEvents(B, false), op = openCount(B, ev), qo = ev.length ? 99 : quietOpeners(B);
                    teleport(B, g, -pos[k][0], -pos[k][1]);
                    cands.push({ i: i, g: g, pid: B.pid[i], ox: pos[k][0], oy: pos[k][1], par: par, z: ev.length === 0, deep: qo === 0,
                        sc: (ev.length - base.length) + 2 * (op - baseOpen) - (ev.length === 0 ? 3 : 0) +
                            (ev.length === 0 && !base.length ? 0.8 * (Math.min(qo, 6) - Math.min(baseQo, 6)) - (qo === 0 ? 3 : 0) + 3 : 0) +
                            rng.next() * 0.8 });
                }
            }
            if (!cands.length) { if (scramble.dbg) { scramble.dbg.push('t' + t + ':0cand'); } continue; }
            cands.sort(function (a, b) { return a.sc - b.sc; });
            var c = cands[0];
            if (scramble.dbg) { scramble.dbg.push('t' + t + ':' + cands.length + 'c best' + c.sc.toFixed(1)); }
            if (c.sc > -0.5) { continue; }   // chỗ này không làm bàn chật thêm
            var back = [], cx = c.ox, cy = c.oy, e;
            while (cx !== 0 || cy !== 0) { e = c.par[cx + ',' + cy]; back.push([c.pid, -DIRS[e[2]][0], -DIRS[e[2]][1]]); cx = e[0]; cy = e[1]; }
            var tmp = clone(out), a;
            for (a = 0; a < c.g.length; a++) {
                var pid = B.pid[c.g[a]], pp = tmp.pieces.filter(function (x) { return x.id === pid; })[0];
                pp.x += c.ox; pp.y += c.oy;
            }
            tmp.sol = tmp.sol.slice(0, t).concat(back, tmp.sol.slice(t));
            if (!wins(tmp)) { if (scramble.dbg) { scramble.dbg.push('fail'); } continue; }
            out = tmp; done++;
            if (c.z) { forced++; }
            if (c.deep) { out.scrD = (out.scrD || 0) + 1; }
            if (used.indexOf(t) < 0) { used.push(t); }
        }
        out.scr = done; out.scrF = forced; out.scrD = out.scrD || 0;
        return out;
    }
    // các ô của nhóm g dời (ox, oy) có trống ở BÀN ĐẦU không (không khay khác / bé / máy nhả / tường / ô ngoài)
    function freeAtStart(B0, g, ox, oy) {
        var a, k, cs, x, y, n, pi;
        for (a = 0; a < g.length; a++) {
            cs = B0.cells[g[a]];
            for (k = 0; k < cs.length; k++) {
                x = B0.px[g[a]] + cs[k][0] + ox; y = B0.py[g[a]] + cs[k][1] + oy;
                if (x < 0 || y < 0 || x >= B0.w || y >= B0.h) { return false; }
                n = y * B0.w + x;
                if (!B0.floor[n] || B0.wall[n] || B0.dispAt[n] >= 0 || B0.catAt[n] >= 0 || B0.floorColor[n] >= 0) { return false; }
                pi = B0.pieceAt[n];
                if (pi >= 0 && g.indexOf(pi) < 0) { return false; }
            }
        }
        return true;
    }
    function openCount(B, evs) { var o = {}, k, s = 0; for (k = 0; k < evs.length; k++) { if (!o[evs[k].p]) { o[evs[k].p] = 1; s++; } } return s; }
    function onTrig(B, g) {
        var a, k, cs, n;
        for (a = 0; a < g.length; a++) {
            cs = B.cells[g[a]];
            for (k = 0; k < cs.length; k++) { n = (B.py[g[a]] + cs[k][1]) * B.w + B.px[g[a]] + cs[k][0]; if (B.trig[n]) { return true; } }
        }
        return false;
    }

    // ================= TINH CHỈNH CÓ MỤC TIÊU (tìm kiếm cục bộ trên bố cục) =================
    // Dựng từng khay để lại nhiều khay ăn được ngay (E ~4 nước ăn / lúc, gốc 1-1,8; gốc 30-60 % lúc KHÔNG có nước ăn nào).
    // Leo đồi trên màn đã dựng, giữ nguyên cỡ bàn / khay / số bé mỗi màu / phần tử:
    //   - đổi màu 2 bé trên sân;  - đổi màu bé sân <-> bé trong hàng máy nhả;  - đổi 2 bé trong hàng máy nhả;
    //   - dời 1 bé sang ô trống.
    // Điểm = khoảng cách tới số đo gốc cùng dải + bậc (curve.hard): bot người mới (HBBot 'human', luật y như hard-metrics:
    // chơi lại 1 lần cho nhanh - các tỉ lệ theo lượt quyết định gần như không đổi) thắng ngay %, E (nước ăn TB / lúc),
    // Z (% lúc không có nước ăn), D2 (% đợt kẹt phải dời >= 2). Hạt giống bot cố định trong 1 lần chỉnh (so công bằng các bố cục). Chỉ nhận bố cục CÓ lời giải: bot
    // thắng (ghi lại nước đi) hoặc solver (trần số nút, không trần giờ -> tất định). lv.sol = lời giải mới.
    function tuneEval(lv, level, runs) {
        var k, r, dec = 0, ev = 0, zero = 0, ep = 0, deep = 0, fw = 0, rl = 0, sol = null;
        for (k = 0; k < runs; k++) {
            r = HBBot.play(lv, 'human', HBTune.hash('tune:' + level + ':' + k), { maxDrags: 300, record: true, restarts: 1 });
            dec += r.dec; ev += r.evSum; zero += r.zero; ep += r.ep; deep += r.deep; rl += r.relocs;
            if (r.firstWin) { fw++; }
            if (r.win && !sol) { sol = r.sol; }
        }
        return { hWin1: 100 * fw / runs, E: ev / Math.max(1, dec), Z: 100 * zero / Math.max(1, dec), D2: ep ? 100 * deep / ep : 0,
            hReloc: rl / runs, sol: sol };
    }
    function tuneScore(m, T) {
        return Math.max(0, Math.abs(m.hWin1 - T.hWin1) - 5) / 30 + Math.abs(m.E - T.E) / Math.max(0.5, T.E) +
            Math.abs(m.Z - T.Z) / Math.max(10, T.Z) + 0.5 * Math.abs(m.D2 - T.D2) / Math.max(15, T.D2);
    }
    // lời giải khi bot không thắng ván nào: thêm vài ván bot "nhìn 1 bước", rồi solver (trần nút)
    function tuneSolve(lv, level, nodes) {
        var k, r;
        for (k = 0; k < 12; k++) {
            r = HBBot.play(lv, 'human', HBTune.hash('tunes:' + level + ':' + k), { maxDrags: 300, record: true, look1: k % 2 === 1 });
            if (r.win) { return r.sol; }
        }
        var s = HBSolver.create(HBCore.create(lv, { events: false }), { mode: 'solve', nodes: nodes, maxMs: 0 });
        s.run();
        if (s.status !== 'solved') { return null; }
        var B = HBCore.create(lv, { events: false }), sol = [], a, j;
        for (a = 0; a < s.plan.length; a++) {
            for (j = 0; j < s.plan[a].path.length; j++) { sol.push([B.pid[s.plan[a].p], s.plan[a].path[j][0], s.plan[a].path[j][1]]); }
        }
        return sol;
    }
    function qColor(e) { return typeof e === 'number' ? e : e[0]; }
    function qSet(q, i, c) { if (typeof q[i] === 'number') { q[i] = c; } else { q[i] = q[i].slice(0); q[i][0] = c; } }
    function tuneMutate(lv, rng) {
        var x = JSON.parse(JSON.stringify(lv)), cats = x.cats, nc = cats.length, qs = [], d, k, i, j, r = rng.next(), tmp;
        for (d = 0; d < (x.disp || []).length; d++) { for (k = 0; k < x.disp[d].q.length; k++) { qs.push([d, k]); } }
        if (r < 0.5 || (!qs.length && r < 0.75)) {
            i = rng.int(0, nc - 1); j = rng.int(0, nc - 1);
            if (i === j || cats[i][2] === cats[j][2]) { return null; }
            tmp = cats[i][2]; cats[i][2] = cats[j][2]; cats[j][2] = tmp;
        } else if (r < 0.65 && qs.length) {
            i = rng.int(0, nc - 1); var a = qs[rng.int(0, qs.length - 1)], qa = x.disp[a[0]].q, ca = qColor(qa[a[1]]);
            if (cats[i][2] === ca) { return null; }
            qSet(qa, a[1], cats[i][2]); cats[i][2] = ca;
        } else if (r < 0.75 && qs.length > 1) {
            var p1 = qs[rng.int(0, qs.length - 1)], p2 = qs[rng.int(0, qs.length - 1)];
            var q1 = x.disp[p1[0]].q, q2 = x.disp[p2[0]].q, c1 = qColor(q1[p1[1]]), c2 = qColor(q2[p2[1]]);
            if (c1 === c2) { return null; }
            qSet(q1, p1[1], c2); qSet(q2, p2[1], c1);
        } else {
            var B = HBCore.create(x, { events: false }), em = B.emptyCells();
            if (!em.length) { return null; }
            var e = em[rng.int(0, em.length - 1)];
            i = rng.int(0, nc - 1);
            cats[i] = cats[i].slice(0); cats[i][0] = e[0]; cats[i][1] = e[1];
        }
        return x;
    }
    // o.tuneIters (mặc định theo bậc), o.tuneRuns (10), o.tuneNodes (trần nút solver khi bot không thắng, 12000)
    function tune(lv, sp, rng, o) {
        var T = sp.target;
        if (!T || typeof HBBot === 'undefined') { return null; }
        var runs = o.tuneRuns || 10, iters = o.tuneIters || (sp.diff === 2 ? 500 : (sp.diff === 1 ? 400 : 300));
        var cur = tuneEval(lv, sp.level, runs), cs = tuneScore(cur, T), acc = 0, it, x, m, sc, sol, s0 = cs, t0 = Date.now(), ns = 0, nsMs = 0, t1;
        for (it = 0; it < iters && cs > 0.25; it++) {
            x = tuneMutate(lv, rng);
            if (!x) { continue; }
            m = tuneEval(x, sp.level, runs);
            sc = tuneScore(m, T);
            if (sc >= cs) { continue; }
            if (m.sol) { sol = m.sol; } else { t1 = Date.now(); ns++; sol = tuneSolve(x, sp.level, o.tuneNodes || 12000); nsMs += Date.now() - t1; }
            if (!sol) { continue; }
            x.sol = sol; lv = x; cur = m; cs = sc; acc++;
        }
        if (!lv.sol || !wins(lv)) { return null; }
        return { lv: lv, acc: acc, it: it, sc0: Math.round(100 * s0) / 100, sc: Math.round(100 * cs) / 100, ms: Date.now() - t0, ns: ns, nsMs: nsMs,
            m: { hWin1: Math.round(cur.hWin1), E: Math.round(100 * cur.E) / 100, Z: Math.round(10 * cur.Z) / 10, D2: Math.round(10 * cur.D2) / 10 } };
    }

    // ================= đo + chấm =================
    function measure(lv) {
        var B = HBCore.create(lv, { events: false }), n, floor = 0, wall = 0, i, j, k, area = 0, distSum = 0, d3 = 0, dmax = 0;
        for (n = 0; n < B.n; n++) { if (B.floor[n]) { floor++; if (B.wall[n]) { wall++; } } }
        for (i = 0; i < B.P; i++) { area += B.cells[i].length; }
        var playable = floor - wall, empty = playable - area - B.C;
        for (k = 0; k < B.C; k++) {
            var best = 1e9;
            for (i = 0; i < B.P; i++) {
                if (B.pc[i] !== B.cc[k] && B.ic[i] !== B.cc[k]) { continue; }
                var dd = B.minDist2(i, B.cx[k], B.cy[k]);
                if (dd < best) { best = dd; }
            }
            var dist = Math.sqrt(best);
            distSum += dist; if (dist <= 3) { d3++; } if (dist > dmax) { dmax = dist; }
        }
        var dc = 0;
        for (j = 0; j < B.D; j++) { dc += B.dq[j].length; }
        return { playable: playable, empty: empty, emptyPct: Math.round(100 * empty / Math.max(1, playable)), walls: wall,
            pieces: B.P, cats: B.C + dc, catsBoard: B.C, catsDisp: dc, disp: B.D,
            catDist: B.C ? Math.round(10 * distSum / B.C) / 10 : 0, cat3: B.C ? Math.round(100 * d3 / B.C) : 100,
            w: lv.w - 2, h: lv.h - 2, solLen: lv.sol.length };
    }

    function make(level, o) {
        var seed = (o.seed === undefined ? 1 : o.seed), best = null, bestSc = 1e9, a, okN = 0, tries = o.tries || 80;
        var want = o.candidates || (o.noTune ? 6 : 4), t0 = Date.now(), budget = o.ms || 12000, hardBudget = o.hardMs || 40000;
        // o.attempt (+ o.relax): dựng lại đúng một lần thử đã chọn (lv.gen = [seed, lần thử, mức nới]) - kiểm tất định
        var a0 = o.attempt === undefined ? 0 : o.attempt, a1 = o.attempt === undefined ? tries : o.attempt + 1;
        for (a = a0; a < a1; a++) {
            var rng = HBTune.rng(HBTune.hash('hopbox:' + level + ':' + seed + ':' + a));
            var sp = makeSpec(level, o.curve, o.roadmap, rng);
            // o.force: ép tối thiểu số phần tử (vd Journey J59-J80 { crateN: 1 })
            if (o.force) { for (var fk in o.force) { if (o.force.hasOwnProperty(fk)) { sp[fk] = Math.max(sp[fk] || 0, o.force[fk]); } } }
            // chưa ra màn nào sau 1/4 số lần thử: nới máy nhả (thêm máy, hàng dài hơn) + bớt nút thắt dời khay; sau 2/4: bàn rộng
            // thêm 1 cột (giữ số bé máy nhả - đúng tỉ lệ gốc); sau 3/4: thêm 1 hàng + bớt 40 % bé máy nhả ra sân
            var relax = o.attempt !== undefined ? (o.relax || 0) : (okN ? 0 : Math.floor(4 * a / tries));
            // o.relaxFloor 4 (gen-levels khi mọi hạt giống hỏng, vd màn 423 Super Hard: 12 khay + 32 bé máy nhả trên 6x8 - gốc lấp 87 %
            // ô sàn): nới như mức 3 + thêm 2 cột 1 hàng nữa (ghi lv.gen[2] = 4 để dựng lại đúng)
            if (o.relaxFloor && o.attempt === undefined) { relax = Math.max(relax, o.relaxFloor); }
            var grow = !sp.intro && !(sp.src === 'early' && sp.level <= 21);
            // màn dựng theo số đếm gốc (src early): giữ đúng số máy nhả + số bé trong máy (QA 23/11 #13: màn 20 gốc 2 máy), chỉ nới hàng
            if (relax >= 1 && sp.dispCats > 0) { if (sp.src !== 'early' && !sp.coopNeed) { sp.dispN += relax; } sp.queueMax += 2 * relax; sp.relaxed = relax; }
            // chuồng trái / phải: nới từ mức 2 (bàn chật, cạnh trên / dưới hết chỗ)
            if (relax >= 2) { sp.lrOk = true; }
            if (relax >= 1) { sp.relocP *= relax >= 2 ? 0.2 : 0.5; sp.scramble = Math.floor(sp.scramble / 2); sp.relaxed = relax; }
            if (relax >= 2 && grow) { growW(sp, 1); sp.extraWalk = Math.min(sp.extraWalk, 1); }
            if (relax >= 3 && grow) { growH(sp, 1); sp.spread = 0; }
            if (relax >= 3 && sp.src !== 'early') { sp.dispCats = Math.floor(sp.dispCats * 0.6); }
            if (relax >= 4 && grow) { growW(sp, 2); growH(sp, 1); }
            if (sp.diff > 0) { want = Math.max(want, o.hardCandidates || (o.noTune ? 24 : 6)); }
            // màn theo khuôn có dáng mà bàn gốc lấp gần kín sân (19 / 22 / 48 trống 0 ô): từ lần thử 20, lần LẺ nới khung 1 cột / hàng
            // để mặt nạ cứng (đúng dáng) dựng được; lần CHẴN dựng lại khung chữ nhật rồi khoét sau (dưới). Điểm ứng viên chọn giữa
            // (bàn rộng hơn bị phạt ô trống, khoét thiếu bị phạt dáng). Theo a, không theo tries -> lv.gen dựng lại đúng.
            var shGrow = sp.shapeSrc === 'tmpl' && sp.shapeD.length && descArea(sp.shapeD[0]) > 0 && a >= 20 && a % 2 === 1;
            // (dáng đối xứng trái-phải: nới hàng để giữ chẵn lẻ chiều ngang cho mảnh giữa cạnh / lỗ giữa)
            if (shGrow) { if (!sp.shapeD[0].sym && (sp.W < sp.H - 1 || (sp.W < sp.H && rng.next() < 0.5))) { growW(sp, 1); } else { growH(sp, 1); } }
            // dáng bàn (mặt nạ) theo W x H sau khi nới - cùng rng nên lv.gen dựng lại đúng
            var mk = buildMask(sp, rng);
            sp.mask = mk.cells;
            var units = makeUnits(sp, rng);
            // hố có bé máy nhả dựng sớm (= giải muộn): lúc đó bàn còn thưa, dễ tìm đường tới mép bàn
            var order = [], eu = [], i, ok = true;
            for (i = 0; i < units.length; i++) { if (units[i].e > 0) { eu.push(units[i]); } else { order.push(units[i]); } }
            order = rng.shuffle(order); eu = rng.shuffle(eu);
            for (i = 0; i < eu.length; i++) { order.splice(rng.int(0, Math.floor(order.length * 0.6)), 0, eu[i]); }
            var st = new St(sp);
            for (i = 0; i < order.length; i++) { if (!placeUnit(st, order[i], rng)) { ok = false; break; } }
            // 20 lần thử đầu chỉ nhận mặt nạ cứng (đúng dáng); sau đó mới cho dựng lại + khoét sau (hằng số, không theo tries ->
            // lv.gen dựng lại đúng)
            if (!ok && mk.cells.length && a >= 20 && !shGrow) {
                // mặt nạ cứng làm bàn quá chật (màn gốc lấp kín sân: 19 / 22 / 48 trống 0 ô): dựng lại trên khung chữ nhật rồi KHOÉT
                // dáng vào các ô không ai dùng (như bộ sinh cũ khoét lõm) - giữ loại dáng + số ô nếu vừa, không thì bớt mảnh
                sp.avoid = mk.cells; sp.planD = mk.d; sp.mask = [];
                st = new St(sp); ok = true;
                for (i = 0; i < order.length; i++) { if (!placeUnit(st, order[i], rng)) { ok = false; break; } }
                if (ok) { mk = fitMask(sp, st, rng); st.setMask(mk.cells); }
                sp.avoid = null; sp.planD = null;
            }
            if (!ok) { continue; }
            // màn 1-60: đủ số chuồng từng phía như gốc; từ lần thử 40 nhận thiếu (ghi coopDrop, phạt điểm)
            var coopDrop = 0;
            if (sp.coopNeed) {
                var hvF = [0, 0, 0, 0], fq;
                for (fq = 0; fq < st.disp.length; fq++) { if (st.disp[fq].t !== 2) { hvF[st.disp[fq].f]++; } }
                for (fq = 0; fq < 4; fq++) { coopDrop += Math.max(0, sp.coopNeed[fq] - hvF[fq]); }
                if (coopDrop && a < 40) { continue; }
            }
            var grid = carve(st);
            var lv = finish(st, sp, grid, rng);
            if (!lv) { continue; }
            // không trùng y hệt mặt nạ màn gốc cùng số (kể cả lật / xoay)
            var mhO = o.curve.shape && o.curve.shape.mh ? o.curve.shape.mh[level - 1] : 0;
            if (mhO && maskHash(lv) === mhO) { continue; }
            // chuồng trái / phải phải lọt trong bề ngang sân (carve thêm ô thò ra; không thêm được - vd khuyết sát trên dưới - thì bỏ)
            if (lrOutside(lv)) { continue; }
            // xáo ngược (nút thắt bắt buộc kiểu bãi đỗ) trước khi gắn phần tử
            if (sp.scramble > 0) { lv = scramble(lv, rng, sp.scramble); }
            // phần tử gắn sau (cần lời giải): đá -> sao -> khoá -> băng; màn giới thiệu phần tử mà gắn không được thì bỏ ứng viên
            var miss = [], ek, r2, cnt;
            var EL = [['stone', sp.stoneN, addStone], ['star', sp.starN, addStar], ['lock', sp.lockN, null], ['frozen', sp.iceN, addIce],
                ['crates', sp.crateN, addCrate], ['gate', sp.gateN, addGate], ['rope', sp.ropeN, addRope], ['floor', sp.floorN, addFloor],
                ['secret', sp.mystN, addMystery], ['barricade', sp.barN, addBarricade]];
            for (ek = 0; ek < EL.length; ek++) {
                for (cnt = 0; cnt < EL[ek][1]; cnt++) {
                    r2 = EL[ek][0] === 'lock' ? addLock(lv, rng, rng.next() < 0.6 ? 1 : 2) : EL[ek][2](lv, rng, sp);
                    if (r2) { lv = r2; } else { miss.push(EL[ek][0]); break; }
                }
            }
            if (sp.intro && miss.indexOf(sp.intro) >= 0) { continue; }
            // màn thử sớm (S, S+1) cũng phải có đúng phần tử của nó
            if (sp.trial && sp.trialKey && miss.indexOf(sp.trialKey) >= 0 && a < tries - 1) { continue; }
            if (sp.towerN && st.towers < 1) { if (sp.intro === 'tower') { continue; } miss.push('tower'); }
            var me = measure(lv);
            // điểm bố cục: lệch ô trống mục tiêu + lệch nút thắt + lệch số bé máy nhả + bé xa hố + phần tử thiếu
            var sc = Math.abs(me.emptyPct / 100 - Math.max(0, sp.emptyT)) * 20 + Math.abs(st.chokes - sp.chokeT) * 1.5 +
                Math.abs(me.catsDisp - sp.dispCats) * 0.7 + Math.max(0, 80 - me.cat3) * 0.05 + rng.next() * 0.2 + miss.length * 2 +
                shapePenalty(mk) + 3 * coopDrop;
            // ĐỘ KHÓ: đo bằng cùng bộ số với màn gốc (tools/hopbox/hard-metrics.js qua o.rate) và kéo về mục tiêu của dải + bậc
            // (curve.hard): bot người mới thắng ngay lần đầu %, số lần dời khay, % khay ăn được ngay, bắt buộc dời khay
            var rt = null;
            if (o.rate) {
                lv.id = level; lv.diff = sp.diff;
                rt = o.rate(lv, sp);
                if (rt && sp.target) {
                    var T = sp.target;
                    rt.dsc = 3 * Math.abs(rt.hWin1 - T.hWin1) / 100 + 1.5 * Math.abs(Math.log((rt.hReloc + 1) / (T.hReloc + 1))) +
                        1.5 * Math.abs(rt.open0 - T.open0) / 100 + 2 * Math.abs(rt.reloc - T.reloc);
                    sc += 3 * rt.dsc;
                }
            }
            okN++;
            if (sc < bestSc) {
                bestSc = sc;
                lv.id = level; lv.diff = sp.diff;
                if (sp.intro) { lv.intro = sp.intro; }
                if (sp.trial) { lv.trial = 1; }
                lv.tnb = sp.tnb; lv.tb = sp.tb; lv.cmp = sp.compare;
                lv.gen = [seed, a, relax];
                best = { lv: lv, info: { spec: sp.src, attempt: a, chokes: st.chokes, chokeT: sp.chokeT, blocks: st.blocks,
                    shape: { want: sp.shapeD && sp.shapeD.length ? sp.shapeD[0].cls : 'rect', got: mk.cls, notch: mk.notch,
                        holes: mk.holes, miss: mk.miss || null, src: sp.shapeSrc || null, pen: Math.round(100 * shapePenalty(mk)) / 100,
                        coopDrop: coopDrop },
                    relocs: st.relocs, forced: st.forced, scr: lv.scr || 0, m: me, todo: sp.todo, emptyT: Math.round(100 * sp.emptyT), dispT: sp.dispCats,
                    rate: rt, relaxed: sp.relaxed || 0, miss: miss, target: sp.target }, sp: sp };
            }
            if (okN >= want || Date.now() - t0 > (sp.diff ? hardBudget : budget)) { break; }
        }
        if (best) { best.info.tries = a + 1; best.info.ok = okN; }
        // tinh chỉnh có mục tiêu (màn 11+, không phải màn giới thiệu / thử): kéo E / Z / D2 / thắng ngay về số đo gốc
        if (best && !o.noTune && best.sp.level > 10 && best.sp.target) {
            var trng = HBTune.rng(HBTune.hash('hopbox-tune:' + level + ':' + seed + ':' + best.info.attempt));
            var tr = tune(best.lv, best.sp, trng, o);
            if (tr) {
                best.lv = tr.lv;
                best.info.tune = { acc: tr.acc, it: tr.it, sc0: tr.sc0, sc: tr.sc, m: tr.m, ms: tr.ms, ns: tr.ns, nsMs: tr.nsMs };
                if (o.rate) { best.info.rate = o.rate(best.lv, best.sp); }
                best.info.m = measure(best.lv);
            }
        }
        if (best) { delete best.sp; }
        return best;
    }

    // chạy lại lời giải: [[id, dx, dy]..]
    function replay(lv, sol, opts) {
        var B = HBCore.create(lv, opts || { events: false }), k, i;
        for (k = 0; k < sol.length; k++) {
            i = B.byId[sol[k][0]];
            if (i === undefined || !B.tryStep(i, sol[k][1], sol[k][2])) { return { ok: false, at: k, win: B.isWin(), b: B }; }
        }
        return { ok: true, at: sol.length, win: B.isWin(), b: B };
    }

    return { make: make, maskHash: maskHash, makeSpec: makeSpec, replay: replay, measure: measure, orients: orients, SHAPES: BASE, diffOf: diffOf,
        tune: tune, addCrate: addCrate, addGate: addGate, addRope: addRope, addFloor: addFloor, addMystery: addMystery, addBarricade: addBarricade,
        trace: trace, scramble: scramble, addLock: addLock, addIce: addIce, addStar: addStar, addStone: addStone };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBGen; }
