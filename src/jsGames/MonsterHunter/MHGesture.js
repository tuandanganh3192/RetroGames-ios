// FILE: src/jsGames/MonsterHunter/MHGesture.js
/**
 * MHGesture — nhận dạng nét vẽ của Monster Catch.
 *
 * Chép đúng hai tầng của Poke Clash (GAMEPLAY-RULES.txt mục 2.5):
 *   1. Đếm điểm tự cắt trên điểm THÔ: 1 cắt -> gamma/phi, 2 cắt -> sol/doubleCircle,
 *      >= 3 cắt -> unrecognizable. Nét đã tự cắt thì không bao giờ vào tầng 2.
 *   2. Nét không tự cắt: nới hộp bao thành hình vuông rồi đưa về [0,1] (giữ tỉ lệ, bỏ cỡ),
 *      lấy lại 101 điểm cách đều theo độ dài cung, so với 15 mẫu cả chiều xuôi lẫn ngược,
 *      score = (4*vị trí + độ cong + góc) / 6, nhận khi >= 0,75.
 *
 * Không đụng cocos — tools/mh-tests.js chạy file này bằng node.
 * Toạ độ vào là toạ độ màn hình y hướng LÊN (cocos và Unity giống nhau).
 */
var MHGesture = (function () {
    var N = 101, ACCEPT = 0.75, H_ONLY = 0.94;
    var T = { VERTICAL: 1, HORIZON: 2, UP: 3, DOWN: 4, U: 5, GAMMA: 6, ZAP: 7, PHI: 8, DOUBLEW: 9,
              SOL: 10, DCIRCLE: 11, UNRECOGNIZABLE: 17, DIAGUP: 18, DIAGDOWN: 19, HORIZONTAL_ONLY: 20 };
    // Enum.GetNames(InputGestureType): cũng chính là tên sprite ký hiệu trong OfficialSpriteCollection.
    var NAMES = ['any', 'verticalLine', 'horizonLine', 'arrowUp', 'arrowDown', 'uLine', 'gammaLine',
                 'zapLine', 'phiLine', 'doubleWLine', 'solLine', 'doubleCircle', 'epsilonLine', 'MLine',
                 'NLine', 'WLine', 'spiral', 'unrecognizable', 'diagUp', 'diagDown', 'horizontalOnly'];
    var ID_TYPE = { v: 1, h: 2, u: 3, d: 4, c: 5, du: 18, dd: 19 };
    // GameTools.inputToPossibleGestures: nét "mơ hồ" thử lần lượt, ứng viên đầu tiên trúng quái thì ăn.
    var CANDIDATES = { 1: [1], 20: [2], 2: [2, 4, 3], 18: [1, 2, 3], 19: [2, 1, 4, 5], 3: [3, 2],
                       4: [4, 5, 2], 5: [5, 4], 6: [6, 4], 8: [8, 5], 10: [10], 11: [11], 17: [5, 8, 3, 4] };
    var _tpl = null;

    function sq(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return dx * dx + dy * dy; }
    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function ang(dx, dy) { var a = Math.atan2(dy, dx) * 180 / Math.PI; return a < 0 ? a + 360 : a; }
    /** Mathf.DeltaAngle: hiệu ngắn nhất, trong [-180, 180]. */
    function delta(a, b) { var d = ((b - a) % 360 + 360) % 360; return d > 180 ? d - 360 : d; }

    function orient(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    /** Phép thử hướng NGHIÊM NGẶT như Intersects gốc: chạm đầu mút không tính là cắt. */
    function crosses(p1, p2, p3, p4) {
        var d1 = orient(p3, p4, p1), d2 = orient(p3, p4, p2);
        var d3 = orient(p1, p2, p3), d4 = orient(p1, p2, p4);
        return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
    }

    /** CountNumOfCut: đoạn i (i = 2..n-2) thử với mọi đoạn j <= i-2; mỗi lần cắt ghi trung điểm đoạn i. */
    function cutPoints(p) {
        var out = [], i, j;
        if (p.length < 4) return out;
        for (i = 2; i <= p.length - 2; i++) {
            for (j = 0; j <= i - 2; j++) {
                if (crosses(p[i], p[i + 1], p[j], p[j + 1]))
                    out.push([(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]);
            }
        }
        return out;
    }

    /** Tầng 1. Trả 0 = không cắt (sang tầng 2), -1 = bản gốc im lặng. */
    function tier1(p) {
        var c = cutPoints(p);
        if (c.length === 0) return 0;
        if (c.length >= 3) return T.UNRECOGNIZABLE;
        var f = p[0], l = p[p.length - 1];
        if (c.length === 2) {
            var low = Math.min(c[0][1], c[1][1]);
            return (f[1] < low && l[1] < low) ? T.DCIRCLE : T.SOL;
        }
        var cy = c[0][1];
        if (f[1] > cy && l[1] > cy) return T.GAMMA;
        if ((f[1] - cy) * (l[1] - cy) < 0) return T.PHI;
        return -1;
    }

    /** NormalizeScale: hộp bao nới thành hình vuông cạnh max(w,h) cùng tâm, đưa về [0,1]. */
    function normalize(p) {
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, i;
        for (i = 0; i < p.length; i++) {
            if (p[i][0] < minX) minX = p[i][0];
            if (p[i][0] > maxX) maxX = p[i][0];
            if (p[i][1] < minY) minY = p[i][1];
            if (p[i][1] > maxY) maxY = p[i][1];
        }
        var side = Math.max(maxX - minX, maxY - minY);
        if (!(side > 0)) return null;
        var ox = (minX + maxX) / 2 - side / 2, oy = (minY + maxY) / 2 - side / 2, out = [];
        for (i = 0; i < p.length; i++) out.push([(p[i][0] - ox) / side, (p[i][1] - oy) / side]);
        return out;
    }

    /** NormalizeDistribution(100): 101 điểm cách đều theo độ dài cung (t = i/100). */
    function resample(p) {
        var len = [0], i;
        for (i = 1; i < p.length; i++) len.push(len[i - 1] + Math.sqrt(sq(p[i], p[i - 1])));
        var total = len[len.length - 1];
        if (!(total > 0)) return null;
        var out = [], k = 1;
        for (i = 0; i < N; i++) {
            var d = total * i / (N - 1);
            while (k < p.length - 1 && len[k] < d) k++;
            var seg = len[k] - len[k - 1], t = seg > 0 ? (d - len[k - 1]) / seg : 0;
            t = clamp01(t);
            out.push([p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t]);
        }
        return out;
    }

    /** CalcCurvature + CalcAngles trên 101 điểm. */
    function features(p) {
        var k = [], a = [], i;
        for (i = 0; i < N; i++) {
            if (i < 10 || i > N - 11) k.push(0);
            else k.push(delta(ang(p[i][0] - p[i - 10][0], p[i][1] - p[i - 10][1]),
                              ang(p[i + 10][0] - p[i][0], p[i + 10][1] - p[i][1])));
            var hi = Math.min(i + 10, N - 1), lo = Math.max(i - 10, 0);
            a.push(ang(p[hi][0] - p[lo][0], p[hi][1] - p[lo][1]));
        }
        return { p: p, k: k, a: a };
    }

    /** Score.get_score: hằng 50 / 4 / 6 đọc từ disassembly (2.5.3). */
    function score(f, g) {
        var pos = 0, cur = 0, an = 0, i;
        for (i = 0; i < N; i++) {
            pos += Math.sqrt(sq(f.p[i], g.p[i]));
            cur += Math.abs(f.k[i] - g.k[i]);
            an += Math.abs(delta(f.a[i], g.a[i]));
        }
        pos /= 1.4142135; cur /= 360; an /= 360;
        return clamp01((4 * clamp01(1 - pos / 50) + clamp01(1 - cur / 50) + clamp01(1 - an / 50)) / 6);
    }

    function templates() {
        if (_tpl) return _tpl;
        _tpl = [];
        var src = MHData.gestures, i;
        for (i = 0; i < src.length; i++) {
            var n = normalize(src[i].pts), r = n && resample(n);
            if (!r) continue;
            // useLinesDirections = 0 ở cả 15 mẫu: chấm thêm chiều ngược, lấy điểm cao hơn
            _tpl.push({ id: src[i].id, fw: features(r), bw: features(r.slice().reverse()) });
        }
        return _tpl;
    }

    function tier2(p) {
        var n = normalize(p), r = n && resample(n);
        if (!r) return { type: -1, score: 0, tier: 2 };
        var f = features(r), tp = templates(), best = 0, bestId = null, i;
        for (i = 0; i < tp.length; i++) {
            var s = Math.max(score(f, tp[i].fw), score(f, tp[i].bw));
            if (s > best) { best = s; bestId = tp[i].id; }
        }
        if (bestId === null || best < ACCEPT) return { type: -1, score: best, tier: 2 };
        if (bestId === 'h') return { type: best > H_ONLY ? T.HORIZONTAL_ONLY : T.HORIZON, score: best, tier: 2 };
        return { type: ID_TYPE[bestId], score: best, tier: 2 };
    }

    function detail(pts) {
        if (!pts || pts.length < 2) return { type: -1, score: 0, tier: 0 };
        var t1 = tier1(pts);
        if (t1 !== 0) return { type: t1, score: 1, tier: 1 };
        return tier2(pts);
    }

    return {
        T: T,
        NAMES: NAMES,
        MIN_STEP: 5,
        detail: detail,
        recognize: function (pts) { return detail(pts).type; },
        candidates: function (type) { return CANDIDATES[type] || []; }
    };
})();
