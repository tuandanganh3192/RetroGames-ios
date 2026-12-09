// FILE: src/jsGames/ManorMysteries/MNSolver.js
/**
 * Manor Mysteries - bộ giải.
 *   solveLogic(P, level): giải KHÔNG đoán, chỉ bằng các luật suy luận (mức 1 / 2 / 3). Mọi luật đều "chắc chắn đúng"
 *     (chỉ gạch ô không thể), nên giải ra đủ người tức là bàn có ĐÚNG 1 nghiệm.
 *       mức 1: lời khai về chính ô (phòng, đồ, góc, mép), mỗi hàng/cột 1 người (đơn lẻ + ẩn đơn), cùng phòng / hướng
 *              với người khác, "alone", luật nạn nhân (phòng có đúng 2 người).
 *       mức 2: + khoá hàng/cột theo nhóm 2-3 người (naked subset), + luật chữ nhật (người chỉ còn 2 ô chéo nhau).
 *       mức 3: + thử một bước ("nếu X đứng đây thì ai đó hết chỗ") rồi gạch.
 *   countSolutions(P, max): đếm nghiệm bằng quay lui (để kiểm chéo trong harness).
 */
var MNSolver = (function () {
    var R = MNRules;
    var NOTE = null;            // luật vừa gạch được ghi gì (cho câu gợi ý): {k, who, ...}

    function initDomains(P) {
        var D = [], N2 = P.n * P.n;
        for (var i = 0; i < P.chars.length; i++) {
            var at = P.chars[i].atoms, d = [];
            for (var c = 0; c < N2; c++) {
                if (P.blocked[c]) continue;
                var ok = true;
                for (var k = 0; k < at.length && ok; k++) {
                    var u = R.evalUnary(P, at[k], c);
                    if (u === false) ok = false;
                }
                if (ok) d.push(c);
            }
            D.push(d);
        }
        return D;
    }
    function clone(D) { var o = []; for (var i = 0; i < D.length; i++) o.push(D[i].slice()); return o; }
    function roomOfDef(P, d) {
        if (!d.length) return -2;
        var r = P.roomOf[d[0]];
        for (var i = 1; i < d.length; i++) if (P.roomOf[d[i]] !== r) return -1;
        return r;
    }

    /** Lọc D[i] giữ ô thoả f; trả -1 nếu rỗng, 1 nếu có đổi, 0 nếu không. */
    function keep(D, i, f) {
        var d = D[i], o = [];
        for (var k = 0; k < d.length; k++) if (f(d[k])) o.push(d[k]);
        if (o.length === d.length) return 0;
        D[i] = o;
        return o.length ? 1 : -1;
    }

    // ---------------------------------------------------------------- các luật, mỗi hàm 1 lượt: -1 mâu thuẫn, 1 có gạch, 0 không
    // (1a) người đã chốt ô -> gạch hàng, cột của người đó ở người khác
    function r1a(P, D) {
        var n = P.n, m = D.length, ch = 0;
        for (var i = 0; i < m; i++) {
            if (D[i].length !== 1) continue;
            var ci = D[i][0], ri = Math.floor(ci / n), cci = ci % n;
            for (var j = 0; j < m; j++) {
                if (j === i) continue;
                var res = keep(D, j, function (c) { return Math.floor(c / n) !== ri && c % n !== cci; });
                if (res < 0) return -1;
                if (res > 0) { ch = 1; NOTE = { k: 'fix', by: i }; }
            }
        }
        return ch;
    }
    // (1b) ẩn đơn: hàng / cột chỉ một người còn với tới -> người đó ở hàng / cột đó
    function r1b(P, D) {
        var n = P.n, m = D.length, ch = 0;
        for (var axis = 0; axis < 2; axis++) {
            for (var line = 0; line < n; line++) {
                var who = -1, cnt = 0;
                for (var i = 0; i < m; i++) {
                    for (var k = 0; k < D[i].length; k++) {
                        var v = axis ? D[i][k] % n : Math.floor(D[i][k] / n);
                        if (v === line) { cnt++; who = i; break; }
                    }
                }
                if (cnt === 0) return -1;
                if (cnt === 1) {
                    var res = keep(D, who, function (c) { return (axis ? c % n : Math.floor(c / n)) === line; });
                    if (res < 0) return -1;
                    if (res > 0) { ch = 1; NOTE = { k: 'line', who: who, axis: axis, line: line }; }
                }
            }
        }
        return ch;
    }
    // (1c) lời khai hai người (hướng, cùng phòng, cạnh nhau...): mỗi ô của mình phải còn ô hợp của người kia
    function r1c(P, D) {
        var n = P.n, m = D.length, ch = 0;
        for (var i = 0; i < m; i++) {
            var at = P.chars[i].atoms;
            for (var k = 0; k < at.length; k++) {
                if (!R.isPair(at[k])) continue;
                var a = at[k], q = a.p, res;
                res = keep(D, i, function (c) {
                    for (var t = 0; t < D[q].length; t++) {
                        var d2 = D[q][t];
                        if (Math.floor(d2 / n) === Math.floor(c / n) || d2 % n === c % n) continue;
                        if (R.evalPair(P, a, c, d2)) return true;
                    }
                    return false;
                });
                if (res < 0) return -1; if (res > 0) { ch = 1; NOTE = { k: 'pair', who: i, other: q }; }
                res = keep(D, q, function (d2) {
                    for (var t = 0; t < D[i].length; t++) {
                        var c = D[i][t];
                        if (Math.floor(d2 / n) === Math.floor(c / n) || d2 % n === c % n) continue;
                        if (R.evalPair(P, a, c, d2)) return true;
                    }
                    return false;
                });
                if (res < 0) return -1; if (res > 0) { ch = 1; NOTE = { k: 'pair', who: q, other: i }; }
            }
        }
        return ch;
    }
    // (1d) "ở một mình" + nạn nhân (phòng có đúng 2 người: nạn nhân + hung thủ)
    function r1d(P, D) {
        var r = r1d0(P, D);
        if (r > 0) NOTE = { k: 'room' };
        return r;
    }
    function r1d0(P, D) {
        var n = P.n, m = D.length, ch = 0, i, j, k, res, def = [];
        for (i = 0; i < m; i++) def[i] = roomOfDef(P, D[i]);
        for (i = 0; i < m; i++) {
            var atoms = P.chars[i].atoms, isAlone = false, isVic = false;
            for (k = 0; k < atoms.length; k++) { if (atoms[k].t === 'alone') isAlone = true; if (atoms[k].t === 'victim') isVic = true; }
            if (!isAlone && !isVic) continue;
            if (isAlone) {
                res = keep(D, i, function (c) {
                    var A = P.roomOf[c];
                    for (var q2 = 0; q2 < m; q2++) if (q2 !== i && def[q2] === A) return false;
                    return true;
                });
                if (res < 0) return -1; if (res > 0) { ch = 1; def[i] = roomOfDef(P, D[i]); }
                if (def[i] >= 0) {
                    var A1 = def[i];
                    for (j = 0; j < m; j++) {
                        if (j === i) continue;
                        res = keep(D, j, function (c) { return P.roomOf[c] !== A1; });
                        if (res < 0) return -1; if (res > 0) { ch = 1; def[j] = roomOfDef(P, D[j]); }
                    }
                }
            }
            if (isVic) {
                res = keep(D, i, function (c) {
                    var A = P.roomOf[c], defCnt = 0, poss = 0, rC = Math.floor(c / n), cC = c % n;
                    for (var q2 = 0; q2 < m; q2++) {
                        if (q2 === i) continue;
                        if (def[q2] === A) defCnt++;
                        for (var t = 0; t < D[q2].length; t++) {
                            var d3 = D[q2][t];
                            if (P.roomOf[d3] === A && Math.floor(d3 / n) !== rC && d3 % n !== cC) { poss++; break; }
                        }
                    }
                    return defCnt < 2 && poss > 0;
                });
                if (res < 0) return -1; if (res > 0) { ch = 1; def[i] = roomOfDef(P, D[i]); }
                if (def[i] >= 0) {
                    var A2 = def[i], defs = [], possL = [];
                    for (j = 0; j < m; j++) {
                        if (j === i) continue;
                        if (def[j] === A2) defs.push(j);
                        for (k = 0; k < D[j].length; k++) if (P.roomOf[D[j][k]] === A2) { possL.push(j); break; }
                    }
                    if (defs.length > 1 || possL.length === 0) return -1;
                    if (defs.length === 1) {
                        for (j = 0; j < m; j++) {
                            if (j === i || j === defs[0]) continue;
                            res = keep(D, j, function (c) { return P.roomOf[c] !== A2; });
                            if (res < 0) return -1; if (res > 0) ch = 1;
                        }
                    } else if (possL.length === 1) {
                        res = keep(D, possL[0], function (c) { return P.roomOf[c] === A2; });
                        if (res < 0) return -1; if (res > 0) ch = 1;
                    }
                }
            }
        }
        return ch;
    }
    // (2a) luật chữ nhật: người còn đúng 2 ô chéo nhau -> 2 góc kia không ai khác đứng được
    function r2a(P, D) {
        var n = P.n, m = D.length;
        for (var i = 0; i < m; i++) {
            if (D[i].length !== 2) continue;
            var x = D[i][0], y = D[i][1], rx = Math.floor(x / n), cx = x % n, ry = Math.floor(y / n), cy = y % n;
            if (rx === ry || cx === cy) continue;
            var c1 = rx * n + cy, c2 = ry * n + cx, ch = 0;
            for (var j = 0; j < m; j++) {
                if (j === i) continue;
                var res = keep(D, j, function (c) { return c !== c1 && c !== c2; });
                if (res < 0) return -1; if (res > 0) ch = 1;
            }
            if (ch) { NOTE = { k: 'rect', who: i }; return 1; }
        }
        return 0;
    }
    // (2b) khoá nhóm: k người (2-3) chỉ nằm trong đúng k hàng (cột) -> người khác không vào các hàng (cột) đó
    function r2b(P, D) {
        var n = P.n, m = D.length, i, j, k;
        for (var ax = 0; ax < 2; ax++) {
            var sets = [];
            for (i = 0; i < m; i++) {
                var s_ = {};
                for (k = 0; k < D[i].length; k++) s_[ax ? D[i][k] % n : Math.floor(D[i][k] / n)] = true;
                sets.push(s_);
            }
            var combos = [];
            for (i = 0; i < m; i++) for (j = i + 1; j < m; j++) { combos.push([i, j]); for (k = j + 1; k < m; k++) combos.push([i, j, k]); }
            for (var cb = 0; cb < combos.length; cb++) {
                var g = combos[cb], uni = {}, us = 0, ch = 0;
                for (k = 0; k < g.length; k++) for (var key in sets[g[k]]) if (!uni[key]) { uni[key] = true; us++; }
                if (us !== g.length) continue;
                for (j = 0; j < m; j++) {
                    if (g.indexOf(j) >= 0) continue;
                    var res = keep(D, j, function (c) { return !uni[ax ? c % n : Math.floor(c / n)]; });
                    if (res < 0) return -1; if (res > 0) ch = 1;
                }
                if (ch) { NOTE = { k: 'lock', grp: g.slice(), axis: ax }; return 1; }
            }
        }
        return 0;
    }
    // (3) giả định 1 bước: "nếu X đứng ô này thì (lan truyền mức 2) có người hết chỗ" -> gạch ô đó
    function r3(P, D) {
        for (var i = 0; i < D.length; i++) {
            if (D[i].length < 2) continue;
            var bad = [];
            for (var k = 0; k < D[i].length; k++) {
                var T = clone(D), sv = NOTE; T[i] = [D[i][k]];
                if (!propagate(P, T, 2, null)) bad.push(D[i][k]);
                NOTE = sv;
            }
            if (bad.length) {
                var r = keep(D, i, function (c) { return bad.indexOf(c) < 0; }) < 0 ? -1 : 1;
                NOTE = { k: 'try', who: i };
                return r;
            }
        }
        return 0;
    }

    /**
     * Lan truyền tới khi đứng yên. Trả false nếu mâu thuẫn. st (tuỳ chọn) ghi mức luật cao nhất đã phải dùng.
     */
    function propagate(P, D, level, st) {
        var guard = 0, res;
        while (++guard <= 400) {
            var ch = 0, F = [r1a, r1b, r1c, r1d];
            for (var f = 0; f < F.length; f++) { res = F[f](P, D); if (res < 0) return false; if (res > 0) ch = 1; }
            if (ch) continue;
            if (level < 2) break;
            res = r2a(P, D); if (res < 0) return false;
            if (!res) { res = r2b(P, D); if (res < 0) return false; }
            if (res) { if (st) st.level = Math.max(st.level || 1, 2); continue; }
            if (level < 3) break;
            res = r3(P, D); if (res < 0) return false;
            if (res) { if (st) st.level = 3; continue; }
            break;
        }
        return true;
    }

    /**
     * Chấm độ khó như người giải: mỗi lượt dùng mẹo BẬC THẤP NHẤT còn gạch được, đếm số lượt mỗi bậc.
     *   bậc 1: lời khai về chính ô (đã lọc lúc đầu) + người đã chốt gạch hàng / cột;
     *   bậc 2: loại trừ hàng / cột (ẩn đơn), phòng ("một mình", nạn nhân), lời khai 2 người;
     *   bậc 3: cặp / tam giác (khoá nhóm 2-3 người trong 2-3 hàng / cột, chữ nhật);
     *   bậc 4: giả định 1 bước + lan truyền bậc 1-3 ra mâu thuẫn.
     * Trả { ok, steps: [_, b1, b2, b3, b4], secs } (secs = thời gian giải ước tính, giây).
     */
    function grade(P) {
        var D = initDomains(P), st = [0, 0, 0, 0, 0], T = [[r1a], [r1b, r1d, r1c], [r2b, r2a], [r3]], guard = 0;
        for (var i0 = 0; i0 < D.length; i0++) if (D[i0].length === 1) st[1]++;   // lời khai chốt ngay 1 ô
        while (!solved(D) && ++guard < 600) {
            var done = false;
            for (var t = 0; t < T.length && !done; t++) {
                for (var f = 0; f < T[t].length && !done; f++) {
                    var res = T[t][f](P, D);
                    if (res < 0) return { ok: false, steps: st, secs: 0 };
                    if (res > 0) { st[t + 1]++; done = true; }
                }
            }
            if (!done) break;
        }
        var ok = solved(D);
        if (ok) { var pos = []; for (var k = 0; k < D.length; k++) pos.push(D[k][0]); ok = R.verify(P, pos); }
        return { ok: ok, steps: st, secs: Math.round(P.n * P.n * 0.6 + st[1] * 3 + st[2] * 6 + st[3] * 18 + st[4] * 40) };
    }


    /**
     * Gợi ý kế tiếp như người giải: từ các người đã đặt ĐÚNG (fixed[i] = ô hoặc -1), dùng mẹo bậc thấp nhất mỗi lượt tới khi
     * một người CHƯA đặt chỉ còn 1 ô. Trả { who, cell, tier (bậc cao nhất đã dùng), why: NOTE của lượt cao nhất / lượt chốt } hoặc null.
     */
    function hintStep(P, fixed) {
        var D = initDomains(P), T = [[r1a], [r1b, r1d, r1c], [r2b, r2a], [r3]], i, guard = 0, top = 0, topNote = null;
        for (i = 0; i < D.length; i++) if (fixed[i] >= 0) D[i] = [fixed[i]];
        function found() {
            for (var q = 0; q < D.length; q++) if (fixed[q] < 0 && D[q].length === 1) return q;
            return -1;
        }
        var w = found();
        if (w >= 0) return { who: w, cell: D[w][0], tier: 1, why: { k: 'clue', who: w } };
        while (++guard < 600) {
            var done = false, t;
            for (t = 0; t < T.length && !done; t++) {
                for (var f = 0; f < T[t].length && !done; f++) {
                    NOTE = null;
                    var res = T[t][f](P, D);
                    if (res < 0) return null;
                    if (res > 0) {
                        done = true;
                        if (t + 1 >= top) { top = t + 1; topNote = NOTE; }
                    }
                }
            }
            if (!done) return null;
            w = found();
            if (w >= 0) return { who: w, cell: D[w][0], tier: top, why: top >= 3 ? topNote : NOTE || topNote };
        }
        return null;
    }

    function solved(D) { for (var i = 0; i < D.length; i++) if (D[i].length !== 1) return false; return true; }

    /** Giải không đoán. Trả { ok, pos, level, D }. */
    function solveLogic(P, level) {
        var D = initDomains(P), st = { level: 1 };
        var ok = propagate(P, D, level, st);
        var res = { ok: false, D: D, level: st.level };
        if (!ok || !solved(D)) return res;
        var pos = []; for (var i = 0; i < D.length; i++) pos.push(D[i][0]);
        if (!R.verify(P, pos)) return res;
        res.ok = true; res.pos = pos;
        return res;
    }

    /** Đếm nghiệm (tối đa max) bằng quay lui + lan truyền mức 2. */
    function countSolutions(P, max, budget) {
        max = max || 2; budget = budget || 20000;
        var found = 0, nodes = 0, first = null;
        function rec(D) {
            if (found >= max || ++nodes > budget) return;
            if (!propagate(P, D, 2, null)) return;
            var best = -1;
            for (var i = 0; i < D.length; i++) if (D[i].length > 1 && (best < 0 || D[i].length < D[best].length)) best = i;
            if (best < 0) {
                var pos = []; for (var k = 0; k < D.length; k++) pos.push(D[k][0]);
                if (R.verify(P, pos)) { found++; if (!first) first = pos; }
                return;
            }
            for (var t = 0; t < D[best].length && found < max; t++) {
                var T = clone(D); T[best] = [D[best][t]]; rec(T);
            }
        }
        rec(initDomains(P));
        return { count: found, timedOut: nodes > budget, first: first };
    }

    return { initDomains: initDomains, propagate: propagate, solveLogic: solveLogic, countSolutions: countSolutions, clone: clone, grade: grade, hintStep: hintStep };
})();
