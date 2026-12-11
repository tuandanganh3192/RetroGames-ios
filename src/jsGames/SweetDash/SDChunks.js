// FILE: src/jsGames/SweetDash/SDChunks.js
/**
 * Các ĐOẠN (chunk) màn chạy của Gummy Rush (mã SweetDash) — TỰ THIẾT KẾ bằng lưới chữ (không lấy từ game nào), + bộ ghép ngẫu nhiên SDGen
 * có độ khó tăng dần theo quãng đường. Kiểm vượt được: `node tools/sd/scene-test.js check` (bot tìm đường ở 330 / 445 / 560
 * đv/s cho MỌI đoạn, không chạm, không rơi).
 *
 * Lưới: mỗi cột = 1 ô rộng CELL (40 đv); dòng CUỐI = mặt đất ('=' nền, '~' hố); các dòng trên tính từ dưới lên hàng 1, 2...
 * (mỗi hàng ROW = 30 đv). Ký hiệu:
 *   '#' khối nền nâng (bánh đặc, mặt trên = 30 x hàng cao nhất, đặc tới đáy)   '-' bục nổi (chỉ đỡ từ trên, mặt = 30 x hàng)
 *   'r' đá đường (nhảy qua)  'b' rào gậy kẹo (nhảy qua)  'T' chồng kẹo dẻo cao 160 (nhảy đôi)  'H' vật treo (mép dưới cao 74: trượt)
 *     -> chướng ngại đứng trên mặt đỡ gần nhất bên dưới ô của nó (khối / bục / đất)
 *   'c' kẹo  'p' kẹo hồng  'B' bánh to  'o' xu  'h' bình máu (tim)  'q' tim nếu đang thiếu, không thì bánh to
 *   'P' ô quyền năng (bộ ghép chọn M nam châm / G khổng lồ / D lướt)  'M' 'G' 'D' quyền năng cố định
 *   'a' cung kẹo nhảy đơn bắt đầu từ ô này (đỉnh cung ~3 ô sau)  'A' cung kẹo hồng nhảy đôi (đỉnh ~5 ô sau)
 * Vật phẩm ở hàng k cao 30k - 12 (hàng 1 = 18: chạy là ăn). Mỗi đoạn mở + đóng bằng >= 3 ô đất trống chướng ngại.
 *   tier 0 = mở màn, 1 dễ, 2 vừa, 3 khó.
 */
var SDChunks = (function () {
    var CELL = 40, ROW = 30;

    var LIST = [
        // ------------------------------------------------------------------ tier 0: mở màn
        { id: 'i01', tier: 0, map: [
            '                    o o o o o                     ',
            '                  o           o                   ',
            ' cccccccccccccccc                 cccccccccccccc  ',
            '=================================================='] },
        // ------------------------------------------------------------------ tier 1: dễ
        { id: 'e01', tier: 1, map: [
            '                         ooooo                ',
            '  cccccccccc        a   r       ccccccccccc   ',
            '=============================================='] },
        { id: 'e02', tier: 1, map: [
            '                  ooooooooo                        ',
            '   cccccc     a   b             a   r     cccccc   ',
            '==================================================='] },
        { id: 'e03', tier: 1, map: [
            '                                                  ',
            '  ccccccccc   a       cccccc   a   b    ccccccc   ',
            '================~~~================================'] },
        { id: 'e04', tier: 1, map: [
            '                                            ',
            '               HH                           ',
            '  ccccccccc  cccccccc    oooooo   cccccc    ',
            '============================================'] },
        { id: 'e05', tier: 1, map: [
            '                  oooooooo                      ',
            '                 ----------                     ',
            '                                                ',
            '  cccccc   a                  cccccccccccc      ',
            '================================================'] },
        { id: 'e06', tier: 1, map: [
            '                                                    ',
            '  cccccccc   a        cccc    a   r     cccccccc    ',
            '=================~~~================================'] },
        { id: 'e07', tier: 1, map: [
            '                     ppp                          ',
            '                   pp   pp                        ',
            '   ccccc  ccccc  pp   q   pp  ccccc  ccccc        ',
            '=================================================='] },
        { id: 'e08', tier: 1, map: [
            '                            P                     ',
            '                                                  ',
            '  cccccccc          a     r       cccccccccc      ',
            '=================================================='] },
        { id: 'e09', tier: 1, map: [
            '                    oooooooo                      ',
            '                   ########                       ',
            '  ccccccc   a      ########     cccccccccc        ',
            '================~~========================================'] },
        // ------------------------------------------------------------------ tier 2: vừa
        { id: 'm01', tier: 2, map: [
            '                    ppp                            ',
            '                  pp   pp                          ',
            '                 p       p                         ',
            '                                                   ',
            '                     T                             ',
            '  cccccccc   A                ccccccccccc          ',
            '==================================================='] },
        { id: 'm02', tier: 2, map: [
            '                                                       ',
            '  ccccc   a   r     cccc  a      cccc   a   r   ccccc  ',
            '==========================~~~=========================='] },
        { id: 'm03', tier: 2, map: [
            '                          ooooo                        ',
            '                          #####                        ',
            '                    ooooo #####                        ',
            '                   ############                        ',
            '  cccccc   a       ############      ccccccccc         ',
            '================~~~====================================='] },
        { id: 'm04', tier: 2, map: [
            '                                                    ',
            '            HHHH                                    ',
            '  cccccc  cccccccc   ccccc   a   r     ccccccc      ',
            '===================================================='] },
        { id: 'm05', tier: 2, map: [
            '                    oooo                            ',
            '                   ------                           ',
            '                                                    ',
            '  cccccc    a              a          ccccccc       ',
            '================~~~~~~~~~~~~~~~=====================' ] },
        { id: 'm06', tier: 2, map: [
            '                                                    ',
            '                          HH                        ',
            '  cccccc    a   r     ccccccccccc     ccccccc       ',
            '===================================================='] },
        { id: 'm07', tier: 2, map: [
            '                    ppp                              ',
            '                  pp   pp                            ',
            '                pp       pp                          ',
            '                                                     ',
            '  cccccccc   A               ccccccccccccc           ',
            '=================~~~~~~==============================='] },
        { id: 'm08', tier: 2, map: [
            '                            ppp                          ',
            '                          pp   pp                        ',
            '                                                         ',
            '                             T                           ',
            '  cccc   a   b       A               a   r    cccccc     ',
            '========================================================='] },
        { id: 'm09', tier: 2, map: [
            '                 o o o o o o o o                   ',
            '               o                 o                 ',
            '                       P                           ',
            '                                                   ',
            '  cccccccc   a   r          q         cccccccc     ',
            '==================================================='] },
        { id: 'm10', tier: 2, map: [
            '              oooooooooooo                          ',
            '             -------------                          ',
            '                                                    ',
            '               HH    HH                             ',
            '  cccccc   a   cccccccccc   ccccc      ccccccc      ',
            '===================================================='] },
        // ------------------------------------------------------------------ tier 3: khó
        { id: 'h01', tier: 3, map: [
            '                                 oooo                   ',
            '                                ######                  ',
            '                   oooo         ######                  ',
            '                  ######        ######                  ',
            '  cccccc   a      ######   a    ######   cccccccc       ',
            '===============~~~=======~~~~~~=========================='] },
        { id: 'h02', tier: 3, map: [
            '                                                        ',
            '         HH                     HH                      ',
            '  cccc  cccccc   a   r     ccccccccc   a   b    cccc    ',
            '========================================================'] },
        { id: 'h03', tier: 3, map: [
            '                            ppp                        ',
            '                          pp   pp                      ',
            '                                                       ',
            '                             T                         ',
            '                       ###########                     ',
            '  cccccc   a           ###########     cccccccc        ',
            '==================~~~=================================='] },
        { id: 'h04', tier: 3, map: [
            '                                                          ',
            '                                                          ',
            '                         HH                               ',
            '                   --------------                         ',
            '                                                          ',
            '  cccccc   a                          a      ccccccc      ',
            '================~~~~~~~~~~~~~~~~~~~~~~~=================='] },
        { id: 'h05', tier: 3, map: [
            '                                                       ',
            '  cccccc   a       a    r     a        cccccccc        ',
            '================~~~========~~~~========================'] },
        { id: 'h06', tier: 3, map: [
            '                  ppp                ppp                    ',
            '                pp   pp            pp   pp                  ',
            '                                                            ',
            '                   T                    T                   ',
            '  cccc   A                 a      A              ccccc      ',
            '============================~~~~============================'] },
        { id: 'h07', tier: 3, map: [
            '                                                          ',
            '  ccc   a   r    a   r    a   b      a   r   ccccccc      ',
            '=========================================================='] }
    ];

    // ---------------------------------------------------------------- cung kẹo theo quỹ đạo nhảy (tốc độ danh nghĩa)
    var VN = SDCore.C.V0, G = SDCore.C.G, JV = SDCore.C.JUMP_V, DJV = SDCore.C.DJUMP_V, BODY = 36;
    function arcSingle(x0, s) {
        var out = [];
        var air = 2 * JV / G;
        for (var t = 0.07; t < air - 0.05; t += 0.08) out.push([x0 + VN * t, s + JV * t - 0.5 * G * t * t + BODY]);
        return out;
    }
    function arcDouble(x0, s) {
        var out = [], t1 = JV / G, y1 = JV * t1 - 0.5 * G * t1 * t1;
        for (var t = 0.08; t < 1.2; t += 0.075) {
            var y = t < t1 ? JV * t - 0.5 * G * t * t : y1 + DJV * (t - t1) - 0.5 * G * (t - t1) * (t - t1);
            if (y < 0) break;
            out.push([x0 + VN * t, s + y + BODY]);
        }
        return out;
    }

    /** Lưới chữ -> { id, tier, len, floors, obs, items } toạ độ cục bộ (đv). Ném lỗi khi lưới sai. */
    function parse(def) {
        var L = def.map, n = L.length, r, c;
        var g = L[n - 1], w = g.length;              // dòng mặt đất quyết định bề dài đoạn
        for (r = 0; r < n - 1; r++) {
            if (L[r].length > w && /\S/.test(L[r].substring(w))) throw new Error(def.id + ': hang ' + (n - 1 - r) + ' dai qua mat dat');
        }
        var at = function (row, col) {           // row: 0 = mặt đất, 1.. lên trên
            var line = L[n - 1 - row];
            return line && col < line.length ? line.charAt(col) : ' ';
        };
        var H = n - 1, floors = [], obs = [], items = [];
        // nền đất
        var x0 = -1;
        for (c = 0; c <= w; c++) {
            var gr = c < w && g.charAt(c) === '=';
            if (gr && x0 < 0) x0 = c;
            if (!gr && x0 >= 0) { floors.push({ x0: x0 * CELL, x1: c * CELL, y: 0, solid: true, k: 'g' }); x0 = -1; }
            if (c < w && !gr && g.charAt(c) !== '~') throw new Error(def.id + ': ky tu mat dat la "' + g.charAt(c) + '" o cot ' + c);
        }
        // khối (theo cột: hàng # cao nhất), gộp cột liền cùng cao
        var top = [];
        for (c = 0; c < w; c++) {
            top[c] = 0;
            for (r = H; r >= 1; r--) if (at(r, c) === '#') { top[c] = r; break; }
            for (r = top[c] - 1; r >= 1; r--) if (top[c] && at(r, c) !== '#') throw new Error(def.id + ': khoi cot ' + c + ' khong dac toi dat');
        }
        for (c = 0; c < w;) {
            if (!top[c]) { c++; continue; }
            var s = c, tt = top[c];
            while (c < w && top[c] === tt) c++;
            floors.push({ x0: s * CELL, x1: c * CELL, y: tt * ROW, solid: true, k: 'b' });
        }
        // bục nổi (theo hàng, gộp ô liền)
        for (r = 1; r <= H; r++) {
            for (c = 0; c < w;) {
                if (at(r, c) !== '-') { c++; continue; }
                var s2 = c;
                while (c < w && at(r, c) === '-') c++;
                floors.push({ x0: s2 * CELL, x1: c * CELL, y: r * ROW, solid: false, k: 'p' });
            }
        }
        floors.sort(function (a, b) { return a.x0 - b.x0 || a.y - b.y; });
        // mặt đỡ dưới ô (c, r): khối / bục ở hàng thấp hơn, hoặc đất
        var surf = function (col, row) {
            for (var rr = row - 1; rr >= 1; rr--) { var ch = at(rr, col); if (ch === '#' || ch === '-') return rr * ROW; }
            if (g.charAt(col) === '=') return 0;
            return null;
        };
        for (r = 1; r <= H; r++) {
            for (c = 0; c < w; c++) {
                var ch = at(r, c), cx = c * CELL + CELL * 0.5, sy;
                if (ch === ' ' || ch === '#' || ch === '-') continue;
                if (ch === 'r' || ch === 'b' || ch === 'T' || ch === 'H') {
                    sy = surf(c, r);
                    if (sy === null) throw new Error(def.id + ': chuong ngai "' + ch + '" cot ' + c + ' khong co mat do');
                    var dim = SDCore.C.OB[ch];
                    var y0 = ch === 'H' ? sy + SDCore.C.HANG_CLEAR : sy;
                    obs.push({ k: ch, x0: cx - dim[0] * 0.5, x1: cx + dim[0] * 0.5, y0: y0, y1: ch === 'H' ? y0 + dim[1] : sy + dim[1] });
                } else if (ch === 'a' || ch === 'A') {
                    sy = surf(c, r);
                    if (sy === null) sy = 0;
                    var pts = ch === 'a' ? arcSingle(cx, sy) : arcDouble(cx, sy);
                    for (var i = 0; i < pts.length; i++) items.push({ k: ch === 'a' ? 'c' : 'p', x: pts[i][0], y: pts[i][1] });
                } else if ('cpBohqPMGD'.indexOf(ch) >= 0) {
                    items.push({ k: ch, x: cx, y: r * ROW - 12 });
                } else throw new Error(def.id + ': ky tu la "' + ch + '" hang ' + r + ' cot ' + c);
            }
        }
        obs.sort(function (a, b) { return a.x0 - b.x0; });
        items.sort(function (a, b) { return a.x - b.x; });
        return { id: def.id, tier: def.tier, len: w * CELL, floors: floors, obs: obs, items: items, cols: w };
    }

    var _parsed = null;
    function all() {
        if (_parsed) return _parsed;
        _parsed = [];
        for (var i = 0; i < LIST.length; i++) _parsed.push(parse(LIST[i]));
        return _parsed;
    }

    function byTier(t) {
        var out = [], A = all();
        for (var i = 0; i < A.length; i++) if (A[i].tier === t) out.push(A[i]);
        return out;
    }

    return { CELL: CELL, ROW: ROW, LIST: LIST, parse: parse, all: all, byTier: byTier };
})();

/**
 * Bộ ghép đoạn: mở màn i01, rồi bốc ngẫu nhiên (seed) theo trọng số tầng khó đổi dần theo quãng đường (bảng MIX), không lặp
 * 4 đoạn gần nhất. 'P' -> M / G / D (không lặp liền), 'q' -> tim khi chưa có tim trong HEART_GAP đv gần nhất, không thì bánh to.
 */
var SDGen = (function () {
    // [quãng (đv), trọng số tier1, tier2, tier3]
    var MIX = [[0, 10, 0, 0], [6000, 7, 3, 0], [16000, 4, 6, 1], [30000, 2, 6, 3], [50000, 1, 5, 5], [80000, 1, 4, 6]];
    var HEART_GAP = 9000;
    // tim tự thêm: mỗi khi quãng từ tim trước >= heartEvery(quãng) thì đổi 1 kẹo giữa đoạn vừa nối thành tim (+25). Máu tụt
    // 3 / s; đầu ván ~7 s một tim (bù vừa đủ), về sau thưa dần (~12 s) -> ván không va chạm nào cũng hết máu sau ~3-4 phút;
    // mỗi va chạm -40 nên người chơi thật chết sớm hơn nhiều.
    var LETTER_EVERY = 2600;      // ~5,5 s một chữ F-E-V-E-R ở tốc gốc
    var HEART_EVERY = [[0, 3400], [20000, 4400], [45000, 5600], [70000, 7000]];
    function heartEvery(d) {
        var v = HEART_EVERY[0][1];
        for (var i = 0; i < HEART_EVERY.length; i++) if (d >= HEART_EVERY[i][0]) v = HEART_EVERY[i][1];
        return v;
    }

    function rng(seed) {
        var a = (seed | 0) || 1;
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            var t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function weights(d) {
        var w = MIX[0];
        for (var i = 0; i < MIX.length; i++) if (d >= MIX[i][0]) w = MIX[i];
        return w;
    }

    function Gen(run, seed) {
        this.run = run;
        this.rand = rng(seed);
        this.end = 0;
        this.recent = [];
        this.lastHeart = 0;
        this.lastLetter = 0; this.nextL = 0; this.letters = 0;
        this.lastPow = '';
        this.count = 0;
        this.log = [];
    }

    Gen.prototype.pickChunk = function () {
        var A = SDChunks.all();
        if (this.count === 0) { for (var z = 0; z < A.length; z++) if (A[z].tier === 0) return A[z]; }
        var w = weights(this.end), tot = 0, i, cands = [];
        for (i = 0; i < A.length; i++) {
            var ch = A[i];
            if (ch.tier < 1 || !w[ch.tier] || this.recent.indexOf(ch.id) >= 0) continue;
            cands.push(ch); tot += w[ch.tier];
        }
        var r = this.rand() * tot;
        for (i = 0; i < cands.length; i++) { r -= w[cands[i].tier]; if (r <= 0) return cands[i]; }
        return cands[cands.length - 1];
    };

    /** Nối đoạn tới khi thế giới dài quá xTo. */
    Gen.prototype.fill = function (xTo) {
        var self = this;
        while (this.end < xTo) {
            var ch = this.pickChunk(), X = this.end;
            this.recent.push(ch.id);
            if (this.recent.length > 4) this.recent.shift();
            this.count++;
            this.log.push(ch.id);
            this.end = this.run.addChunk(ch, X, function (k) {
                if (k === 'P') {
                    var opts = ['M', 'G', 'D'], pick;
                    do { pick = opts[Math.floor(self.rand() * 3)]; } while (pick === self.lastPow);
                    self.lastPow = pick;
                    return pick;
                }
                if (k === 'q') {
                    if (X - self.lastHeart >= HEART_GAP) { self.lastHeart = X; return 'h'; }
                    return 'B';
                }
                if (k === 'h') self.lastHeart = X;
                return k;
            });
            if (this.end - this.lastHeart >= heartEvery(X)) this.addHeart(X, this.end);
            if (this.count > 1 && !this.run.fever && this.end - this.lastLetter >= LETTER_EVERY) this.addLetter(X, this.end);
        }
    };

    /**
     * Chữ F-E-V-E-R (đủ 5 = FEVER): đổi 1 kẹo thường THẤP (cao <= 80: chạy / nhảy đơn đúng đường là ăn) ở khoảng 35-80 % đoạn
     * thành chữ kế tiếp CHƯA ăn (xoay vòng; chữ lỡ thì vòng sau rải lại). Đã đủ 5 chữ (chờ vào FEVER) thì thôi.
     */
    Gen.prototype.addLetter = function (X0, X1) {
        var R = this.run, lit = R.lit | 0, idx = -1, j;
        if (lit === 31) return;
        for (j = 0; j < 5; j++) { var q = (this.nextL + j) % 5; if (!(lit & (1 << q))) { idx = q; break; } }
        if (idx < 0) return;
        var I = R.items, a = X0 + (X1 - X0) * 0.35, b = X0 + (X1 - X0) * 0.8, mid = X0 + (X1 - X0) * 0.6, best = null, bd = 1e9;
        for (var i = I.length - 1; i >= 0; i--) {
            var it = I[i];
            if (it.x < a) break;
            if (it.x > b || it.k !== 'c' || it.y > 80) continue;
            var d = Math.abs(it.x - mid);
            if (d < bd) { bd = d; best = it; }
        }
        if (!best) return;
        best.k = 'L'; best.n = idx;
        this.nextL = (idx + 1) % 5;
        this.lastLetter = X1;
        this.letters++;
    };

    /**
     * Tim (bình máu) ở ĐẦU đoạn [X0, X1): ô 2 (3 ô đầu đoạn luôn là đất phẳng không chướng ngại) cao 18 = chạy trên đất là ăn,
     * đoán trước được (người chơi biết tim nằm ở chỗ nối đoạn). Kẹo đứng sát chỗ đó thì đổi chính kẹo đó thành tim; không thì
     * chèn tim vào đúng thứ tự x (lõi duyệt vật phẩm theo x tăng dần).
     */
    Gen.prototype.addHeart = function (X0, X1) {
        var I = this.run.items, hx = X0 + SDChunks.CELL * 1.5, i, at = I.length;
        for (i = I.length - 1; i >= 0; i--) {
            var it = I[i];
            if (it.x < X0 - 1) break;
            if (Math.abs(it.x - hx) < 24 && it.y < 60 && it.k === 'c') { it.k = 'h'; it.x = hx; it.y = 18; this.lastHeart = X1; this.hearts = (this.hearts || 0) + 1; return; }
            if (it.x > hx) at = i;
        }
        I.splice(at, 0, { k: 'h', x: hx, y: 18, got: false, mag: false });
        this.lastHeart = X1;
        this.hearts = (this.hearts || 0) + 1;
    };

    return { MIX: MIX, LETTER_EVERY: LETTER_EVERY, HEART_GAP: HEART_GAP, HEART_EVERY: HEART_EVERY, heartEvery: heartEvery, rng: rng, Gen: Gen, weights: weights };
})();
