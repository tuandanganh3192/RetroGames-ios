// FILE: src/jsGames/SweetDash/SDChunks.js
/**
 * Các ĐOẠN (chunk) màn chạy của Gummy Rush (mã SweetDash) — TỰ THIẾT KẾ bằng lưới chữ (không lấy từ game nào), + bộ ghép ngẫu nhiên SDGen
 * có độ khó tăng dần theo quãng đường. Kiểm vượt được: `node tools/sd/scene-test.js check` (bot tìm đường ở tốc gốc / giữa / tối đa
 * cho MỌI đoạn, không chạm, không rơi; đường kẹo nằm đúng quỹ đạo nhảy, không vật phẩm đè chướng ngại).
 *
 * Mỗi đoạn = { id, tier, map: [...], run: '...' }.
 * map — địa hình + chướng ngại: mỗi cột = 1 ô rộng CELL (40 đv); dòng CUỐI = mặt đất ('=' nền, '~' hố); các dòng trên tính từ dưới
 * lên hàng 1, 2... (mỗi hàng ROW = 30 đv). Ký hiệu:
 *   '#' khối nền nâng (bánh đặc, mặt trên = 30 x hàng cao nhất, đặc tới đáy)   '-' bục nổi (chỉ đỡ từ trên, mặt = 30 x hàng)
 *   'r' đá đường (nhảy qua)  'b' rào gậy kẹo (nhảy qua)  'T' chồng kẹo dẻo cao 160 (nhảy đôi)  'H' vật treo (mép dưới cao 74: trượt)
 *     -> chướng ngại đứng trên mặt đỡ gần nhất bên dưới ô của nó (khối / bục / đất)
 *   vật phẩm rời (ngoài đường kẹo, ở hàng k cao 30k - 12): 'c' kẹo 'p' kẹo vàng 'B' kẹo mút to 'o' xu 'h' tim 'q' 'P' 'M' 'G' 'D'
 * run — ĐƯỜNG KẸO, dài đúng bằng dòng mặt đất, mỗi ký tự = 1 cột:
 *   ' ' tắt (khoảng nghỉ)   '.' bật: kẹo rải dọc đường chạy (mỗi dải bật liền = 1 nhóm cùng màu)
 *   'j' nhảy đơn / 'J' nhảy đôi qua chướng ngại / hố / bậc KẾ TIẾP phía trước (cất cánh tự chọn để ĐỈNH cung nằm ngay trên tâm
 *       chướng ngại; không có gì trong tầm thì nhảy tại cột này) — kẹo bám đúng quỹ đạo nhảy thật (mô phỏng SDCore ở tốc gốc)
 *   'o' 'p' 'B' 'q' 'h' 'P' 'M' 'G' 'D': ô kẹo gần tâm cột này nhất thành vật phẩm đó (trên đường, cùng độ cao)
 *   (dưới vật treo 'H' đường tự hạ xuống tầm trượt; rơi khỏi mép khối / bục thì kẹo theo đường rơi)
 * Quy tắc đường kẹo — HỌC THEO bản gốc cùng thể loại (đo trên map gốc 02/12, chỉ học nguyên tắc / nhịp / mật độ, không chép map):
 *   - nhịp đều: 1 kẹo / 0,1 s ở tốc gốc (gốc: 1 ô jelly 30 đv ở tốc 300) -> PITCH = V0 x 0,1 = 46,875 đv, cả trên cung lẫn mặt đất;
 *   - kẹo bay ngang tầm ngực / mặt (LINE trên chân), trượt thì hạ xuống tầm trượt (gốc: hạ 2-3 hàng dưới thanh trượt);
 *   - cung qua chướng ngại = đúng quỹ đạo nhảy, đỉnh ngay trên tâm chướng ngại (gốc: 74 % cung lệch 0 ô), kẹo đối xứng quanh đỉnh
 *     (2 kẹo sát đỉnh như mẫu (2,4,4,2) hàng của gốc), nối liền đường mặt đất hai bên;
 *   - màu theo nhóm (cả dải một màu, đổi màu ở khoảng nghỉ — gốc: dải cùng loại, đổi ~10 lần / 100 ô); kẹo vàng ở đỉnh cung nhảy
 *     đôi + cuối dải dài (gốc: đỉnh cung có gấu / xu nhiều gấp đôi sườn); phủ ~70 % quãng (gốc 69 %).
 *   tier 0 = mở màn, 1 dễ, 2 vừa, 3 khó. Mỗi đoạn mở + đóng bằng >= 3 ô đất trống chướng ngại.
 */
var SDChunks = (function () {
    var CELL = 40, ROW = 30;
    var C = SDCore.C, DT = 1 / 60;
    var PITCH = C.V0 * 0.1;          // 46,875 đv: 0,1 s / kẹo ở tốc gốc
    var LINE = 62, SLINE = 32;       // tâm kẹo trên chân: chạy (tầm ngực / mặt, hộp cao 84) / trượt (hộp 56, mép dưới vật treo 74)
    var T2S = [0.15, 0.2, 0.25];     // nhảy đôi: bấm lần 2 sau ... s (ưu tiên sớm: cung tròn đều như gốc; xa hơn mới bấm muộn)

    var LIST = [
        // ------------------------------------------------------------------ tier 0: mở màn
        { id: 'i01', tier: 0, art: [[7, 'GUMMY'], [40, 'HEART']], map: [
            '=================================================='],
          run: '  ....                        .j..oo...        ...' },
        // ------------------------------------------------------------------ tier 1: dễ
        { id: 'e01', tier: 1, art: [[4, 'STAR'], [36, 'RING']], map: [
            '                        r',
            '=============================================='],
          run: '  ............  ...j...o.o...ooo..  ........  ' },
        { id: 'e02', tier: 1, art: [[4, 'GEM'], [41, 'HEART']], map: [
            '                  b                 r',
            '==================================================='],
          run: '  ......... .j...o.o...ooo..  .j...o.o...........  ' },
        { id: 'e03', tier: 1, art: [[22, 'ARROW'], [41, 'GEM']], map: [
            '                                   b',
            '================~~~================================'],
          run: '  ......... j...p.p........  .j..................  ' },
        { id: 'e04', tier: 1, art: [[26, 'YUM!']], map: [
            '               HH',
            '',
            '============================================'],
          run: '  ........ ..........oooo...  ............  ' },
        { id: 'e05', tier: 1, art: [[31, 'RUN!']], map: [
            '                 ----------',
            '',
            '',
            '================================================'],
          run: '  .......  ...j.....oooooo......  ............  ' },
        { id: 'e06', tier: 1, art: [[23, 'GEM'], [40, 'SMILE']], map: [
            '                                  r',
            '=================~~~================================'],
          run: '  ......... .j.............. .j..o.o.............   ' },
        { id: 'e07', tier: 1, art: [[26, 'SWEET']], map: [
            '=================================================='],
          run: '  .......  ....J...q.............  ............   ' },
        { id: 'e08', tier: 1, art: [[4, 'HEART'], [37, 'STAR']], map: [
            '                          r',
            '=================================================='],
          run: '  .........  ........j....P.......  ..........    ' },
        { id: 'e09', tier: 1, art: [[32, 'GUMMY']], map: [
            '                   ########',
            '                   ########',
            '================~~========================================'],
          run: '  ........ .j.......ooooo.........  .................     ' },
        // ------------------------------------------------------------------ tier 2: vừa
        { id: 'm01', tier: 2, art: [[30, 'WOW!']], map: [
            '                     T',
            '',
            '==================================================='],
          run: '  ......... .J................  ..............     ' },
        { id: 'm02', tier: 2, art: [[31, 'GEM']], map: [
            '              r                             r',
            '==========================~~~=========================='],
          run: '  ....... j..o.o...... .j........... .j....o.o.......  ' },
        { id: 'm03', tier: 2, art: [[37, 'YAY!']], map: [
            '                          #####',
            '                          #####',
            '                   ############',
            '                   ############',
            '================~~~====================================='],
          run: '  .......  .j.......ooj.....ooo.......  .............   ' },
        { id: 'm04', tier: 2, art: [[20, 'ARROW'], [40, 'HEART']], map: [
            '            HHHH',
            '                                 r',
            '===================================================='],
          run: '  ....... ..............  ...j..o.o..........       ' },
        { id: 'm05', tier: 2, art: [[33, 'YUM!']], map: [
            '                   ------',
            '',
            '',
            '================~~~~~~~~~~~~~~~====================='],
          run: '  .......  .j.......oooj............  ...........   ' },
        { id: 'm06', tier: 2, art: [[32, 'STAR'], [40, 'CANDY']], map: [
            '                          HH',
            '                r',
            '===================================================='],
          run: '  .......  .j..o.o..... ............  ...........   ' },
        { id: 'm07', tier: 2, art: [[28, 'JUMP!'], [48, 'LOLLI']], map: [
            '=================~~~~~~==============================='],
          run: '  ......... .J..................  ............        ' },
        { id: 'm08', tier: 2, art: [[46, 'HEART']], map: [
            '                             T',
            '             b                           r',
            '========================================================='],
          run: '  ..... .j........  .J.......B...... j..o.o..........    ' },
        { id: 'm09', tier: 2, art: [[22, 'RING']], map: [
            '                 r',
            '==================================================='],
          run: '  ......... .j...P..........  ..J..o.o......q....  ' },
        { id: 'm10', tier: 2, art: [[28, 'SWEET']], map: [
            '             -------------',
            '',
            '               HH    HH',
            '',
            '===================================================='],
          run: '  ....... .......oooo..........  ............       ' },
        // ------------------------------------------------------------------ tier 3: khó
        { id: 'h01', tier: 3, art: [[44, 'CANDY']], map: [
            '                                ######',
            '                                ######',
            '                  ######        ######',
            '                  ######        ######',
            '===============~~~=======~~~~~~=========================='],
          run: '  ...... ..j.......ooJ...........oooo.........  ......   ' },
        { id: 'h02', tier: 3, art: [[48, 'GEM5']], map: [
            '         HH                     HH',
            '                     r                     b',
            '========================================================'],
          run: '  ............. .j..o.o...... .........j..o.o........   ' },
        { id: 'h03', tier: 3, art: [[4, 'GEM'], [40, 'STAR']], map: [
            '                             T',
            '                       ###########',
            '                       ###########',
            '==================~~~=================================='],
          run: '  ....... ...j...........J...B...........  .........   ' },
        { id: 'h04', tier: 3, art: [[45, 'HEART']], map: [
            '                         HH',
            '                   --------------',
            '',
            '',
            '================~~~~~~~~~~~~~~~~~~~~~~~=================='],
          run: '  .......  .j.................j............  ........    ' },
        { id: 'h05', tier: 3, art: [[34, 'WOW!']], map: [
            '                        r',
            '================~~~========~~~~========================'],
          run: '  ....... ..j.......J...oo.............  ..........    ' },
        { id: 'h06', tier: 3, art: [[47, 'SMILE']], map: [
            '                   T                    T',
            '',
            '============================~~~~============================'],
          run: '  ...... ..J.......B..... j......J......q......  .........  ' },
        { id: 'h07', tier: 3, art: [[47, 'RING']], map: [
            '            r        r        b          r',
            '=========================================================='],
          run: '  ..... j........j..o.o... j....... .j..o.o..........     ' }
    ];

    // ---------------------------------------------------------------- địa hình
    /** Lưới chữ -> { id, tier, len, floors, obs, items (vật phẩm rời), cols }. Ném lỗi khi lưới sai. */
    function terrain(def) {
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
                    var dim = C.OB[ch];
                    var y0 = ch === 'H' ? sy + C.HANG_CLEAR : sy;
                    obs.push({ k: ch, x0: cx - dim[0] * 0.5, x1: cx + dim[0] * 0.5, y0: y0, y1: ch === 'H' ? y0 + dim[1] : sy + dim[1] });
                } else if ('cpBohqPMGD'.indexOf(ch) >= 0) {
                    items.push({ k: ch, x: cx, y: r * ROW - 12, ph: 0 });
                } else throw new Error(def.id + ': ky tu la "' + ch + '" hang ' + r + ' cot ' + c);
            }
        }
        obs.sort(function (a, b) { return a.x0 - b.x0; });
        return { id: def.id, tier: def.tier, len: w * CELL, floors: floors, obs: obs, items: items, cols: w };
    }

    // ---------------------------------------------------------------- mô phỏng đường chạy (lõi thật SDCore, tốc cố định)
    function world(T, withItems) {
        var r = new SDCore.Run(0, { noGen: true });
        r.addChunk({ len: 0, floors: [{ x0: -800, x1: 0, y: 0, solid: true, k: 'g' }], obs: [], items: [] }, 0);
        r.addChunk({ len: T.len, floors: T.floors, obs: T.obs, items: withItems ? T.items : [] }, 0);
        r.addChunk({ len: 800, floors: [{ x0: 0, x1: 800, y: 0, solid: true, k: 'g' }], obs: [], items: [] }, T.len);
        r.hpMax = r.hp = 1e9;
        return r;
    }

    /** Đang tới / đang dưới vật treo: giữ trượt. */
    function underHang(T, x, v) {
        var hw = C.W * 0.5, O = T.obs;
        for (var i = 0; i < O.length; i++) {
            var o = O[i];
            if (o.k === 'H' && o.x0 - hw - 18 - v * DT <= x && x - hw - 2 <= o.x1) return o;
        }
        return null;
    }

    /**
     * Chạy người chạy qua đoạn ở tốc v với lịch nhảy J = [{ x: chỗ cất cánh, k: 1 | 2, t2, lazy }] (trượt tự giữ dưới vật treo) tới khi
     * x >= xStop (upTo: dừng sớm khi cú nhảy thứ upTo đã chạm đất được 0,3 s). lazy: cú nhảy chờ chạm đất mới cất cánh (nháp cú
     * kế tiếp khi thử cú đang xét). withItems: nạp cả vật phẩm (harness đếm kẹo ăn được: r.items[i].got).
     * Trả { why: '' (sạch) | lý do hỏng, tr: [x, y, trượt] mỗi bước, jumps: [{ k, tx, ax, ay, lx, ly }], r }.
     */
    function sim(T, v, J, xStop, upTo, withItems) {
        var r = world(T, withItems), tr = [], jumps = [], ji = 0, t2n = -1, cj = null, why = '';
        r.fixSpeed = v; r.x = -3 * CELL;
        for (var n = 0; n < 6000 && r.x < xStop && !why; n++) {
            if (upTo !== undefined && upTo !== null && jumps.length > upTo && jumps[upTo].lx && r.x > jumps[upTo].lx + v * 0.3) break;
            var inp = { jump: false, slide: false }, tk = false;
            if (ji < J.length && r.x + v * DT >= J[ji].x && (!J[ji].lazy || r.ground)) {
                inp.jump = true; tk = true;
                cj = { k: J[ji].k, t2: J[ji].t2, tx: 0, ax: 0, ay: -1e9, lx: 0, ly: 0 };
                jumps.push(cj);
                t2n = J[ji].k === 2 ? n + Math.round(J[ji].t2 / DT) : -1;
                ji++;
            } else if (n === t2n) { inp.jump = true; t2n = -1; }
            if (r.ground && !inp.jump && underHang(T, r.x, v)) inp.slide = true;
            r.step(DT, inp);
            var ev = r.events;
            for (var e = 0; e < ev.length; e++) {
                var t = ev[e].t;
                if (t === 'hit') why = 'cham ' + ev[e].a + ' x=' + Math.round(r.x);
                else if (t === 'jump') { if (tk) cj.tx = r.x; else why = 'nhay ngoai lich x=' + Math.round(r.x); }
                else if (t === 'djump') { if (!cj || cj.k !== 2 || tk) why = 'nhay doi sai cho x=' + Math.round(r.x); }
                else if (t === 'land' && cj && cj.tx && !cj.lx) { cj.lx = r.x; cj.ly = r.y; }
            }
            r.events.length = 0;
            if (tk && !cj.tx) why = why || 'cat canh khi chua cham dat x=' + Math.round(r.x);
            if (cj && !cj.lx && r.y > cj.ay) { cj.ay = r.y; cj.ax = r.x; cj.an = tr.length; }
            if (r.dead) why = why || 'chet ' + r.dead + ' x=' + Math.round(r.x);
            if (r.stuck) why = why || 'ket x=' + Math.round(r.x);
            tr.push([r.x, r.y, r.slide ? 1 : 0]);
        }
        if (t2n >= 0 && !why && (upTo === undefined || upTo === null)) why = 'chua bam lan 2';
        // đỉnh cung chính xác dưới bước (parabol qua 3 mẫu quanh đỉnh); chỗ cất cánh thật = đầu bước nhấn (y tính từ đầu bước)
        for (var q = 0; q < jumps.length; q++) {
            var jq = jumps[q], m0 = jq.an;
            if (m0 > 0 && m0 + 1 < tr.length) {
                var y0 = tr[m0 - 1][1], y1 = tr[m0][1], y2 = tr[m0 + 1][1], den = y0 - 2 * y1 + y2;
                if (den < -1e-6) jq.ax = tr[m0][0] + v * DT * 0.5 * (y0 - y2) / den;
            }
            if (jq.tx) jq.tx -= v * DT;
        }
        return { why: why, tr: tr, jumps: jumps, r: r };
    }

    /** Mọi chướng ngại / hố / bậc của đoạn: [{ x0, x1, cx, k: 'o' | 'g' | 'w', y }] theo x0. */
    function hazards(T) {
        if (T._hz) return T._hz;
        var F = T.floors, O = T.obs, out = [], i, j;
        for (i = 0; i < O.length; i++) if (O[i].k !== 'H') out.push({ x0: O[i].x0, x1: O[i].x1, cx: (O[i].x0 + O[i].x1) * 0.5, k: 'o', y: O[i].y1 });
        // hố: khoảng không có mặt đỡ nào
        var ends = [];
        for (i = 0; i < F.length; i++) ends.push([F[i].x0, F[i].x1]);
        ends.sort(function (a, b) { return a[0] - b[0]; });
        var cov = -1e9;
        for (i = 0; i < ends.length; i++) {
            if (cov > 0 && ends[i][0] > cov + 1) out.push({ x0: cov, x1: ends[i][0], cx: (cov + ends[i][0]) * 0.5, k: 'g', y: 0 });
            cov = Math.max(cov, ends[i][1]);
        }
        // bậc: mép trái khối đặc cao hơn mặt ngay trước nó
        for (i = 0; i < F.length; i++) {
            var f = F[i];
            if (!f.solid || f.x0 <= 0) continue;
            var lo = 1e9;
            for (j = 0; j < F.length; j++) if (F[j].solid && F[j].x0 < f.x0 && F[j].x1 >= f.x0 && F[j] !== f) lo = Math.min(lo, F[j].y);
            if (lo < f.y - C.STEP) out.push({ x0: f.x0, x1: f.x0 + CELL, cx: f.x0, k: 'w', y: f.y });
        }
        out.sort(function (a, b) { return a.x0 - b.x0; });
        return (T._hz = out);
    }

    /**
     * Chướng ngại kế tiếp sau x trong tầm reach; các chướng ngại / hố cách nhau < 0,25 s chạy gộp thành 1 cụm (1 cung qua cả cụm,
     * như gốc vẽ 1 cung qua cụm chướng ngại). Trả { x0, x1, cx, k, y } hoặc null.
     */
    function hazard(T, x, reach, v) {
        var H = hazards(T), h = null, i;
        for (i = 0; i < H.length; i++) if (H[i].x0 > x - 4 && H[i].x0 < x + reach) { h = H[i]; break; }
        if (!h || h.k === 'w') return h;
        var g = { x0: h.x0, x1: h.x1, cx: h.cx, k: h.k, y: h.y };
        for (i = i + 1; i < H.length; i++) {
            if (H[i].k === 'w' || H[i].x0 > g.x1 + v * 0.25) break;
            g.x1 = Math.max(g.x1, H[i].x1); g.cx = (g.x0 + g.x1) * 0.5; g.k = H[i].k === 'g' ? 'g' : g.k; g.y = Math.max(g.y, H[i].y);
        }
        return g;
    }

    /**
     * Chỗ cất cánh lý tưởng của dấu nhảy mk ở tốc v: đỉnh cung trên tâm chướng ngại kế tiếp; không có gì trong tầm (cung trang trí)
     * thì đỉnh cố định = đỉnh của cú cất cánh tại cột này ở tốc gốc (tốc khác vẫn cùng đỉnh).
     */
    function ideal(T, mk, v, t2) {
        var reach = (mk.k === 1 ? 6 : 10) * CELL * v / C.V0, hz = hazard(T, mk.c * CELL, reach, v);
        var tA = mk.k === 1 ? C.JUMP_V / C.G : t2 + C.DJUMP_V / C.G;      // giây từ cất cánh tới đỉnh
        return { hz: hz, x: (hz ? hz.cx : (mk.c + 0.5) * CELL + C.V0 * tA) - v * tA };
    }

    /** Lịch nhảy cho đoạn T ở tốc v theo chuỗi run: mỗi 'j' / 'J' cất cánh để đỉnh cung ngay trên tâm chướng ngại kế tiếp. */
    function plan(T, run, v) {
        var J = [], marks = [], c;
        for (c = 0; c < run.length; c++) {
            var m = run.charAt(c);
            if (m === 'j' || m === 'J') marks.push({ c: c, k: m === 'J' ? 2 : 1 });
        }
        for (var mi = 0; mi < marks.length; mi++) {
            var mk = marks[mi], best = null, bs = 1e9, t2s = mk.k === 2 ? T2S : [0], nx = [];
            if (mi + 1 < marks.length) {                       // nháp cú kế tiếp (chờ chạm đất): cú đang xét phải để lại đường đi tiếp
                var mn = marks[mi + 1];
                nx = [{ x: ideal(T, mn, v, T2S[0]).x, k: mn.k, t2: T2S[0], lazy: true }];
            }
            for (var ti = 0; ti < t2s.length; ti++) {
                var id = ideal(T, mk, v, t2s[ti]), hz = id.hz;
                for (var oi = 0; oi <= 60; oi++) {           // lệch 0, +6, -6, +12, -12 ... +-180 đv quanh chỗ cất cánh lý tưởng
                    var d = (oi % 2 ? 1 : -1) * Math.ceil(oi / 2) * 6;
                    if (Math.abs(d) + ti * 40 >= bs) break;
                    var x = id.x + d, Jc = J.concat([{ x: x, k: mk.k, t2: t2s[ti] }], nx);
                    var s = sim(T, v, Jc, x + v * 1.6 + 2 * CELL, J.length), jj = s.jumps[J.length];
                    var ok = !s.why && jj && jj.tx && jj.lx && (!hz || hz.k === 'w' || jj.lx > hz.x1) &&
                        (!hz || hz.k !== 'w' || jj.ly >= hz.y - 0.5);
                    if (ok) { bs = Math.abs(d) + ti * 40; best = { x: x, k: mk.k, t2: t2s[ti] }; break; }
                }
            }
            if (!best) throw new Error(T.id + ': khong tim duoc cho nhay cho "' + (mk.k === 2 ? 'J' : 'j') + '" cot ' + mk.c + ' o toc ' + Math.round(v));
            J.push(best);
        }
        return J;
    }

    // ---------------------------------------------------------------- rải kẹo theo đường chạy
    var ITEMK = 'opBqhPMGD', BIGK = 'BqhPMGD';

    /** Độ cao chân (nội suy) + đang trượt tại x trên vết mô phỏng tr. */
    function trackAt(tr, x) {
        var lo = 0, hi = tr.length - 1;
        if (x <= tr[0][0]) return tr[0];
        if (x >= tr[hi][0]) return tr[hi];
        while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (tr[mid][0] <= x) lo = mid; else hi = mid; }
        var a = tr[lo], b = tr[hi], u = (x - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return [x, a[1] + (b[1] - a[1]) * u, a[2] || b[2] ? 1 : 0];
    }

    /**
     * Trần cho tâm kẹo tại x (trên chân): trượt -> SLINE; dưới thân bục nổi / móc treo -> thấp hơn mép dưới hình 21 đv; không thì LINE.
     * Hình bục: mặt y, thân xuống tới y - 49 (SDPlay._platform); móc: mép dưới y0 - 2.
     */
    function capAt(T, tr, x) {
        var tk = trackAt(tr, x), cap = tk[2] ? SLINE : LINE, F = T.floors, O = T.obs, i, R = 15 + 6;
        for (i = 0; i < F.length; i++) {
            var f = F[i];
            if (f.k !== 'p' || x < f.x0 - 4 - R || x > f.x1 + 4 + R || f.y <= tk[1] + 1) continue;
            if (f.y - 49 - R - tk[1] < LINE) cap = SLINE;       // dưới thân bục: hạ hẳn xuống tầm trượt (đường phẳng, không nhấp nhô)
        }
        for (i = 0; i < O.length; i++) {
            var o = O[i];
            if (o.k !== 'H' || x < (o.x0 + o.x1) * 0.5 - 36 - R || x > (o.x0 + o.x1) * 0.5 + 36 + R) continue;
            cap = Math.min(cap, o.y0 - 2 - R - tk[1]);
        }
        return Math.max(SLINE, cap);
    }

    /** Độ cao kẹo trên chân tại x: trần capAt, chuyển dần (hạ / lên) trong ~1 nhịp hai bên. */
    function lineAt(T, tr, x) {
        var best = LINE, slope = (LINE - SLINE) / (PITCH * 1.25);
        for (var d = -1.25 * PITCH; d <= 1.25 * PITCH + 0.01; d += PITCH / 8) best = Math.min(best, capAt(T, tr, x + d) + Math.abs(d) * slope);
        return best;
    }

    /** Rải kẹo theo chuỗi run trên vết chạy ở tốc gốc. Trả { items, arcs, phN }. */
    function lay(T, run, S) {
        var tr = S.tr, i, k, phases = [], c;
        // các dải bật
        for (c = 0; c < run.length;) {
            if (run.charAt(c) === ' ') { c++; continue; }
            var s0 = c;
            while (c < run.length && run.charAt(c) !== ' ') c++;
            phases.push([s0 * CELL, c * CELL]);
        }
        // mốc cố định: kẹo đối xứng quanh đỉnh mỗi cung nhảy (trong khoảng cất cánh .. chạm đất)
        var anchors = [], arcs = [];
        for (i = 0; i < S.jumps.length; i++) {
            var jp = S.jumps[i];
            for (k = 0; k < 20; k++) {
                for (var sg = -1; sg <= 1; sg += 2) {
                    var ax0 = jp.ax + sg * (k + 0.5) * PITCH;
                    if (ax0 >= jp.tx - 2 && ax0 <= jp.lx + 2) anchors.push(ax0);
                }
            }
            arcs.push({ k: jp.k, x0: jp.tx, x1: jp.lx, ax: jp.ax });
        }
        anchors.sort(function (p, q) { return p - q; });
        var items = [], phN = 0;
        for (var pi = 0; pi < phases.length; pi++) {
            var X0 = phases[pi][0], X1 = phases[pi][1], A = [], xs = [];
            for (i = 0; i < anchors.length; i++) {
                var an = anchors[i];
                if (an >= X0 + PITCH * 0.3 && an <= X1 - PITCH * 0.3 && (!A.length || an - A[A.length - 1] > PITCH * 0.6)) A.push(an);
            }
            var a0 = X0 + PITCH * 0.5, a1 = X1 - PITCH * 0.5;
            if (!A.length) {
                var nn = Math.max(0, Math.round((a1 - a0) / PITCH));
                for (i = 0; i <= nn; i++) xs.push(nn ? a0 + (a1 - a0) * i / nn : (a0 + a1) * 0.5);
            } else {
                // đầu dải -> mốc đầu, giữa các mốc, mốc cuối -> cuối dải: chia đều gần PITCH
                var pts = [a0].concat(A, [a1]);
                if (A[0] - a0 < PITCH * 0.3) pts.shift();
                if (a1 - A[A.length - 1] < PITCH * 0.3) pts.pop();
                for (i = 0; i < pts.length; i++) {
                    if (i > 0) {
                        var p = pts[i - 1], q = pts[i], m = Math.round((q - p) / PITCH);
                        for (k = 1; k < m; k++) xs.push(p + (q - p) * k / m);
                    }
                    xs.push(pts[i]);
                }
            }
            if (!xs.length) continue;
            for (i = 0; i < xs.length; i++) {
                var tk = trackAt(tr, xs[i]);
                items.push({ k: 'c', x: xs[i], y: tk[1] + lineAt(T, tr, xs[i]), ph: phN });
            }
            phN++;
        }
        var arcOf = function (x) {
            for (var q = 0; q < arcs.length; q++) if (x > arcs[q].x0 + 2 && x < arcs[q].x1 - 2) return q;
            return -1;
        };
        for (i = 0; i < items.length; i++) { var ai = arcOf(items[i].x); if (ai >= 0) items[i].arc = ai + 1; }
        // vật phẩm trên đường: trong cung -> bám đỉnh cung (gần đỉnh nhất trước; 1 vật phẩm to = đúng đỉnh, thay 2 kẹo sát đỉnh);
        // ngoài cung -> ô kẹo gần tâm cột nhất
        var byArc = {};
        for (c = 0; c < run.length; c++) {
            var ik = run.charAt(c);
            if (ITEMK.indexOf(ik) < 0) continue;
            var cx = (c + 0.5) * CELL, ia = arcOf(cx);
            if (ia >= 0) { (byArc[ia] = byArc[ia] || []).push(ik); continue; }
            var bi = -1, bd = PITCH;
            for (i = 0; i < items.length; i++) {
                var dd = Math.abs(items[i].x - cx);
                if (items[i].k === 'c' && dd < bd) { bd = dd; bi = i; }
            }
            if (bi < 0) throw new Error(T.id + ': vat pham "' + ik + '" cot ' + c + ' khong nam tren duong keo');
            items[bi].k = ik;
        }
        for (var key in byArc) {
            if (!byArc.hasOwnProperty(key)) continue;
            var arc = arcs[+key], ks = byArc[key], near = [];
            for (i = 0; i < items.length; i++) if (items[i].arc === +key + 1 && items[i].k === 'c') near.push(items[i]);
            near.sort(function (u, w) { return Math.abs(u.x - arc.ax) - Math.abs(w.x - arc.ax); });
            if (ks.length === 1 && BIGK.indexOf(ks[0]) >= 0 && near.length >= 2) {
                var top = { k: ks[0], x: arc.ax, y: trackAt(tr, arc.ax)[1] + lineAt(T, tr, arc.ax), ph: near[0].ph, arc: +key + 1 };
                items.splice(items.indexOf(near[0]), 1);
                items.splice(items.indexOf(near[1]), 1);
                items.push(top);
                continue;
            }
            if (near.length < ks.length) throw new Error(T.id + ': cung ' + (+key + 1) + ' khong du cho cho ' + ks.join(''));
            var pick = near.slice(0, ks.length).sort(function (u, w) { return u.x - w.x; });
            for (i = 0; i < pick.length; i++) pick[i].k = ks[i];
        }
        items.sort(function (u, w) { return u.x - w.x; });
        // điểm nhấn: 2 kẹo sát đỉnh cung nhảy đôi -> kẹo vàng; kẹo cuối dải dài (>= 6) -> kẹo vàng
        for (i = 0; i < arcs.length; i++) {
            if (arcs[i].k !== 2) continue;
            for (k = 0; k < items.length; k++) if (items[k].k === 'c' && Math.abs(items[k].x - arcs[i].ax) < PITCH * 0.55) items[k].k = 'p';
        }
        var byPh = {};
        for (i = 0; i < items.length; i++) (byPh[items[i].ph] = byPh[items[i].ph] || []).push(items[i]);
        for (key in byPh) {
            if (!byPh.hasOwnProperty(key)) continue;
            var L = byPh[key], last = L[L.length - 1];
            if (L.length >= 6 && last.k === 'c') last.k = 'p';
        }
        return { items: items, arcs: arcs, phN: phN };
    }

    // ---------------------------------------------------------------- HÌNH / CHỮ bằng kẹo (học cách bày của bản gốc cùng thể loại,
    // tự thiết kế): khối kẹo đứng trên quãng đất phẳng trống, hàng DƯỚI CÙNG ở tầm ngực (ART_BASE, ngay dưới đường kẹo LINE) — chạy
    // qua là ăn 2 hàng dưới, nhảy / nhảy đôi xuyên hình ăn thêm. Lưới SX x SY xếp dày như gốc (số đo dưới).
    // 03/12 (anh: "thích xếp dày như bản gốc, không dày thì chữ chưa rõ"; đo map gốc runner-work/rl-i/measure_orig.py): gốc ô 30 x 20
    // với jelly hiện 19-27 x 25 -> bước dọc = 0,78-0,8 cao jelly (chồng nhau), bước ngang = 1,1 rộng gấu; chữ 3 x 7 nét 1 viên, cách
    // chữ 1 cột. Mình: kẹo 34 x 34 -> SX 35 (sát viền ngang), SY 27,25 (= 0,8 cao: chồng như gốc), chữ 3 x 7 (M / W 5 x 7), GAP 1.
    // Hàng dưới ART_BASE 52 (dưới đường kẹo LINE 10 đv): 7 hàng + nửa kẹo = mép trên 228,5 trên chân -> dưới ô đếm kẹo HUD (y 388).
    var SX = 35, SY = 27.25, GAP = 1, ART_BASE = 52;
    // ký tự: '#' màu A, '+' màu B, 'p' gấu vàng, 'B' kẹo mút to, 'o' xu, '.' trống. Dòng đầu = hàng TRÊN. a / b = màu kẹo (it.c0..4:
    // đỏ / vàng / xanh lá / xanh / tím). Tối đa 7 hàng (tầm nhảy đơn ăn tới hàng trên cùng).
    var SHAPES = {
        HEART: { a: 0, b: 4, g: ['.##.##.', '###p###', '#######', '#######', '.#####.', '..###..', '...#...'] },
        STAR: { a: 1, b: 1, g: ['....#....', '...###...', '#########', '.###p###.', '..#####..', '.###.###.', '##.....##'] },
        GEM: { a: 3, b: 4, g: ['...#...', '..#+#..', '.#+++#.', '#++p++#', '.#+++#.', '..#+#..', '...#...'] },
        GEM5: { a: 3, b: 4, g: ['..#..', '.#+#.', '#+p+#', '.#+#.', '..#..'] },          // thoi nhỏ cho quãng hẹp (h02)
        ARROW: { a: 2, b: 2, g: ['#...#...', '##..##..', '.##..##.', '..##..##', '.##..##.', '##..##..', '#...#...'] },
        CANDY: { a: 4, b: 1, g: ['#..###..#', '##+++++##', '#+++++++#', '##+++++##', '#..###..#'] },
        RING: { a: 1, b: 1, g: ['..###..', '.#...#.', '#.....#', '#..o..#', '#.....#', '.#...#.', '..###..'] },
        SMILE: { a: 2, b: 1, g: ['.#...#.', '.#...#.', '.......', '#.....#', '.#...#.', '..+++..'] },
        LOLLI: { a: 0, b: 0, g: ['B', '.'] }
    };
    // chữ 7 hàng nét 1 viên (bề ngang 1-5 cột, như font gốc 3 x 7), cách chữ GAP cột; màu xoay theo chữ cái (cầu vồng kẹo dẻo)
    var FONT = {
        A: ['.#.', '#.#', '#.#', '###', '#.#', '#.#', '#.#'], E: ['###', '#..', '#..', '###', '#..', '#..', '###'],
        G: ['###', '#..', '#..', '#.#', '#.#', '#.#', '###'], J: ['..#', '..#', '..#', '..#', '..#', '#.#', '###'],
        M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'], N: ['#..#', '##.#', '##.#', '#.##', '#.##', '#..#', '#..#'],
        O: ['###', '#.#', '#.#', '#.#', '#.#', '#.#', '###'], P: ['###', '#.#', '#.#', '###', '#..', '#..', '#..'],
        R: ['###', '#.#', '#.#', '##.', '#.#', '#.#', '#.#'], S: ['###', '#..', '#..', '###', '..#', '..#', '###'],
        T: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '#.#', '#.#', '###'],
        W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'], Y: ['#.#', '#.#', '#.#', '.#.', '.#.', '.#.', '.#.'],
        '!': ['#', '#', '#', '#', '#', '.', '#']
    };
    var WORD_PAL = [0, 1, 2, 3, 4];

    /** Tên hình / chữ -> [{ c (cột trái 0..), r (hàng trên 0..), k, cl }], w, h. Chữ IN HOA không có trong SHAPES = từ. */
    function glyphs(name) {
        var out = [], r, c, ch, S = SHAPES[name];
        if (S) {
            for (r = 0; r < S.g.length; r++) for (c = 0; c < S.g[r].length; c++) {
                ch = S.g[r].charAt(c);
                if (ch === '.') continue;
                out.push({ c: c, r: r, k: ch === '#' || ch === '+' ? 'c' : ch, cl: ch === '+' ? S.b : S.a });
            }
            return { cells: out, w: S.g[0].length, h: S.g.length };
        }
        var x = 0;
        for (var i = 0; i < name.length; i++) {
            var F = FONT[name.charAt(i)];
            if (!F) throw new Error('hinh / chu la "' + name + '"');
            for (r = 0; r < F.length; r++) for (c = 0; c < F[r].length; c++) {
                if (F[r].charAt(c) === '#') out.push({ c: x + c, r: r, k: 'c', cl: WORD_PAL[i % WORD_PAL.length] });
            }
            x += F[0].length + GAP;
        }
        return { cells: out, w: x - GAP, h: 7 };
    }

    /** Bề ngang (đv) và cột lưới đoạn bị hình phủ (để tắt đường kẹo) của mục art [cột, tên]. */
    function artSpan(a) {
        var G = glyphs(a[1]), xL = a[0] * CELL + SX * 0.5, xR = xL + (G.w - 1) * SX;
        return { G: G, xL: xL, xR: xR, c0: Math.floor((xL - SX * 0.5) / CELL), c1: Math.floor((xR + SX * 0.5) / CELL) };
    }

    /**
     * Đặt hình / chữ def.art = [[cột, tên], ...] vào đoạn T (đã rải đường kẹo trên vết S). Quãng dưới hình phải là đất phẳng: không hố /
     * khối / bục / chướng ngại trong +-1 ô, vết chạy chuẩn chạm đất suốt bề ngang (không cung nhảy đi qua). Trả mảng vật phẩm.
     */
    function placeArt(T, def, S) {
        var out = [], A = def.art || [], i, j;
        for (i = 0; i < A.length; i++) {
            var sp = artSpan(A[i]), G = sp.G, x0 = sp.xL - SX, x1 = sp.xR + SX;
            if (sp.c0 < 3 || sp.c1 > T.cols - 4) throw new Error(def.id + ': hinh ' + A[i][1] + ' cham 3 o dau / cuoi doan');
            var gnd = false;
            for (j = 0; j < T.floors.length; j++) {
                var f = T.floors[j];
                if (f.k === 'g' && f.x0 <= x0 && f.x1 >= x1) gnd = true;
                else if (f.k !== 'g' && f.x1 > x0 - CELL && f.x0 < x1 + CELL) throw new Error(def.id + ': hinh ' + A[i][1] + ' de len khoi / buc');
            }
            if (!gnd) throw new Error(def.id + ': hinh ' + A[i][1] + ' khong tren dat phang lien');
            for (j = 0; j < T.obs.length; j++) {
                if (T.obs[j].x1 > x0 - CELL && T.obs[j].x0 < x1 + CELL) throw new Error(def.id + ': hinh ' + A[i][1] + ' sat chuong ngai');
            }
            for (j = 0; j < S.tr.length; j++) {
                if (S.tr[j][0] >= x0 && S.tr[j][0] <= x1 && S.tr[j][1] > 0.5) throw new Error(def.id + ': hinh ' + A[i][1] + ' nam tren cung nhay');
            }
            for (j = 0; j < G.cells.length; j++) {
                var g = G.cells[j], it = { k: g.k, x: sp.xL + g.c * SX, y: ART_BASE + (G.h - 1 - g.r) * SY, art: i + 1, ar: G.h - 1 - g.r };
                if (g.k === 'c') it.cl = g.cl;
                out.push(it);
            }
        }
        return out;
    }

    /** Lưới chữ + chuỗi run -> { id, tier, len, floors, obs, items, cols, jumps, arcs, phN } toạ độ cục bộ (đv). */
    function parse(def) {
        var T = terrain(def), run = def.run || '';
        if (run && run.length !== T.cols) throw new Error(def.id + ': chuoi run dai ' + run.length + ' khac mat dat ' + T.cols);
        T.jumps = [];
        T.arcs = [];
        T.phN = 0;
        if (!run) return T;
        for (var c = 0; c < run.length; c++) {
            if ((' .jJ' + ITEMK).indexOf(run.charAt(c)) < 0) throw new Error(def.id + ': ky tu run la "' + run.charAt(c) + '" cot ' + c);
        }
        // hình / chữ: đường kẹo tự tắt dưới bề ngang hình (dấu nhảy / vật phẩm trong đó = lỗi thiết kế)
        var A = def.art || [];
        for (var ai = 0; ai < A.length; ai++) {
            var sp = artSpan(A[ai]);
            for (c = Math.max(0, sp.c0); c <= Math.min(run.length - 1, sp.c1); c++) {
                if (run.charAt(c) !== ' ' && run.charAt(c) !== '.') throw new Error(def.id + ': hinh ' + A[ai][1] + ' phu dau "' + run.charAt(c) + '" cot ' + c);
            }
            run = run.substring(0, Math.max(0, sp.c0)) + new Array(Math.min(run.length - 1, sp.c1) - Math.max(0, sp.c0) + 2).join(' ') + run.substring(sp.c1 + 1);
        }
        var J = plan(T, run, C.V0), S = sim(T, C.V0, J, T.len + CELL);
        if (S.why) throw new Error(def.id + ': duong chay hong (' + S.why + ')');
        var F = lay(T, run, S);
        T.items = T.items.concat(F.items, placeArt(T, def, S));
        T.art = A;
        T.items.sort(function (a, b) { return a.x - b.x; });
        T.jumps = J;
        T.arcs = F.arcs;
        T.phN = F.phN;
        T.run = run;
        return T;
    }

    // ---------------------------------------------------------------- ván HƯỚNG DẪN (SDTut): đoạn riêng, KHÔNG vào bộ ghép
    // Thứ tự học như bản gốc cùng thể loại (thu thập -> nhảy -> nhảy đôi -> trượt -> năng lượng / bình máu -> hố -> chữ FEVER ->
    // quyền năng -> xong). Mỗi đoạn dạy MỘT việc trên nền phẳng, chướng ngại đứng giữa đoạn (đủ chỗ cho chữ + chờ bấm). tier -1:
    // SDGen.pickChunk bỏ qua (chỉ tier >= 0). Bước dạy từng đoạn (cột, dấu nhảy, vật treo) ở SDTut.STEPS.
    var TUT = [
        { id: 't01', tier: -1, map: [
            '================================================================'],
          run: '  ........p...  ............p..  ............  .o.o.o  ...p..   ' },
        { id: 't02', tier: -1, map: [
            '                      r                       ',
            '=============================================='],
          run: '  ...........  ...j...............  .......   ' },
        { id: 't03', tier: -1, map: [
            '                        T                     ',
            '',
            '=============================================='],
          run: '  ...........  ...J..................  ....   ' },
        { id: 't04', tier: -1, map: [
            '                     HHHH                   ',
            '',
            '============================================'],
          run: '  ..........  ....................  .....   ' },
        { id: 't05', tier: -1, map: [
            '===================================================='],
          run: '  .............  .......................h......     ' },
        { id: 't06', tier: -1, map: [
            '=====================~~~======================'],
          run: '  ..........  ..j....................  ....   ' },
        { id: 't07', tier: -1, map: [
            '=================================================='],
          run: '  .............................................   ' },
        { id: 't08', tier: -1, art: [[34, 'STAR']], map: [
            '================================================================'],
          run: '  .............  .......M......                      ........   ' },
        { id: 't09', tier: -1, art: [[16, 'YAY!']], map: [
            '===================================================='],
          run: '  .........                                ......   ' },
        // nền trống nối sau đoạn cuối (thế giới vẫn vẽ tới mép phải trong lúc hiện bảng xong)
        { id: 'tz', tier: -1, map: [
            '========================================'],
          run: '                                        ' }
    ];
    var _tut = null;
    /** Đoạn hướng dẫn đã parse theo id (t01..t09, tz). */
    function tut(id) {
        if (!_tut) {
            _tut = {};
            for (var i = 0; i < TUT.length; i++) _tut[TUT[i].id] = parse(TUT[i]);
        }
        return _tut[id] || null;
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

    return { CELL: CELL, ROW: ROW, PITCH: PITCH, LINE: LINE, SLINE: SLINE, SX: SX, SY: SY, ART_BASE: ART_BASE, SHAPES: SHAPES, FONT: FONT, glyphs: glyphs,
             artSpan: artSpan, LIST: LIST, TUT: TUT, tut: tut, parse: parse, all: all, byTier: byTier, plan: plan, sim: sim };
})();

/**
 * Bộ ghép đoạn: mở màn i01, rồi bốc ngẫu nhiên (seed) theo trọng số tầng khó đổi dần theo quãng đường (bảng MIX), không lặp
 * 4 đoạn gần nhất. 'P' -> M / G / D (không lặp liền), 'q' -> tim khi chưa có tim trong HEART_GAP đv gần nhất, không thì bánh to.
 */
var SDGen = (function () {
    // [quãng (đv), trọng số tier1, tier2, tier3]
    var MIX = [[0, 10, 0, 0], [6000, 7, 3, 0], [16000, 4, 6, 1], [30000, 2, 6, 3], [50000, 1, 5, 5], [80000, 1, 4, 6]];
    var HEART_GAP = 9000;
    // tim (bình máu to) theo LỊCH: tim kế tiếp ở đúng quãng tim trước + heartEvery(x) (đổi kẹo đường gần nhất thành tim, +25) —
    // biết trước vị trí nên HUD có thanh "còn bao xa tới bình máu" như bản gốc (thanh howfar dưới thanh năng lượng). Máu tụt
    // 3 / s; đầu ván ~9 s một tim, về sau thưa dần (~17 s) -> ván không va chạm nào cũng hết máu sau ~3-4 phút; mỗi va chạm -40
    // nên người chơi thật chết sớm hơn nhiều. (Trước 02/12: tim ở đầu đoạn nối sau khi CUỐI đoạn có tim cách >= 3400 / 4400 /
    // 5600 / 7000 -> khoảng cách thật trung bình + ~1000 dv: bảng mới cộng sẵn 1000 để giữ cân bằng máu.)
    var LETTER_EVERY = 2600;      // ~5,5 s một chữ F-E-V-E-R ở tốc gốc
    var HEART_EVERY = [[0, 4400], [20000, 5400], [45000, 6600], [70000, 8000]];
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
        this.hx = heartEvery(0);          // quãng tim theo lịch kế tiếp (chưa đặt)
        this.hq = [];                     // tim theo lịch đã đặt (vật phẩm), tăng dần theo x
        this.lastLetter = 0; this.nextL = 0; this.letters = 0;
        this.lastPow = '';
        this.powAcc = 0; this.luckN = 0;     // Lucky Horn: vật phẩm thêm đang chờ kẹo to / đã thêm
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
            var nPow = 0;
            this.end = this.run.addChunk(ch, X, function (k) {
                if (k === 'P') {
                    var opts = ['M', 'G', 'D'], pick;
                    do { pick = opts[Math.floor(self.rand() * 3)]; } while (pick === self.lastPow);
                    self.lastPow = pick;
                    nPow++;
                    return pick;
                }
                if (k === 'M' || k === 'G' || k === 'D') nPow++;
                if (k === 'q') {
                    if (X - self.lastHeart >= HEART_GAP) { self.lastHeart = X; return 'h'; }
                    return 'B';
                }
                if (k === 'h') self.lastHeart = X;
                return k;
            });
            // SPRINKLE UNICORN (Lucky Horn): mỗi vật phẩm của đoạn có xác suất luck sinh thêm 1 (chờ trong powAcc), đổi 1 kẹo to (ngoài
            // hình / chữ) của đoạn này / đoạn sau thành vật phẩm; số ngẫu nhiên của ván (run.rnd): bộ ghép đoạn không lệch so với không thú
            var lk = this.run.M && this.run.M.luck;
            if (lk > 0) {
                for (var q = 0; q < nPow; q++) if (this.run.rnd() < lk) this.powAcc++;
                if (this.powAcc >= 1) this.luckPow(X, this.end);
            }
            while (this.hx < this.end) this.addHeart(X, this.end);
            if (this.count > 1 && !this.run.fever && this.end - this.lastLetter >= LETTER_EVERY) this.addLetter(X, this.end);
        }
    };

    /** Lucky Horn: đổi kẹo to (không thuộc hình / chữ) trong [X0, X1) thành vật phẩm, mỗi lần trừ 1 điểm tích luỹ. */
    Gen.prototype.luckPow = function (X0, X1) {
        var I = this.run.items, opts = ['M', 'G', 'D'];
        for (var i = I.length - 1; i >= 0 && this.powAcc >= 1; i--) {
            var it = I[i];
            if (it.x < X0) break;
            if (it.x >= X1 || it.k !== 'B' || it.art || it.got) continue;
            var pick, n = 0;
            do { pick = opts[Math.floor(this.run.rnd() * 3)]; n++; } while (pick === this.lastPow && n < 5);
            this.lastPow = pick;
            it.k = pick; it.luck = 1;
            this.powAcc -= 1; this.luckN++;
        }
    };

    /**
     * Chữ F-E-V-E-R (đủ 5 = FEVER): đổi 1 kẹo thường THẤP (cao <= 80: đường kẹo mặt đất, chạy đúng đường là ăn) ở khoảng 35-80 %
     * đoạn thành chữ kế tiếp CHƯA ăn (xoay vòng; chữ lỡ thì vòng sau rải lại). Đã đủ 5 chữ (chờ vào FEVER) thì thôi.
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
            if (it.x > b || it.k !== 'c' || it.y > 80 || it.art) continue;     // không chen chữ FEVER vào giữa hình / chữ kẹo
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
     * Tim theo lịch trong đoạn vừa nối [X0, X1): kẹo gần quãng hx nhất thành tim (giữ đúng chỗ trên đường kẹo; ưu tiên kẹo đường
     * thấp hơn kẹo hình / chữ); đoạn không có kẹo -> chèn tim ở ô 2 đầu đoạn (3 ô đầu luôn là đất phẳng), đúng thứ tự x (lõi duyệt
     * vật phẩm theo x tăng dần). Lịch tiếp tính từ QUÃNG LỊCH (không từ chỗ tim thật): hx += heartEvery -> lịch không trôi.
     */
    Gen.prototype.addHeart = function (X0, X1) {
        var I = this.run.items, t = Math.max(this.hx, X0 + SDChunks.CELL * 1.5), i, best = null, bd = 1e9, at = I.length, hit;
        for (i = I.length - 1; i >= 0; i--) {
            var it = I[i];
            if (it.x < X0 - SDChunks.CELL * 2) break;          // đuôi đoạn trước (đã sinh, còn ngoài màn) cũng được
            if (it.x > X0 + SDChunks.CELL * 1.5) at = i;
            if (it.k !== 'c' || it.x >= X1) continue;
            var d = Math.abs(it.x - t) + (it.art ? 12 : 0) + Math.max(0, it.y - 100) * 0.3;
            if (d < bd) { bd = d; best = it; }
        }
        if (best) { best.k = 'h'; hit = best; }
        else {
            hit = { k: 'h', x: X0 + SDChunks.CELL * 1.5, y: SDChunks.LINE, got: false, mag: false };
            I.splice(at, 0, hit);
        }
        hit.sched = 1;
        this.hq.push(hit);
        while (this.hq.length > 8) this.hq.shift();
        this.lastHeart = hit.x;
        this.hx = t + heartEvery(t);
        this.hearts = (this.hearts || 0) + 1;
    };

    /**
     * Thanh "còn bao xa tới bình máu to" (HUD, dưới thanh năng lượng): tại quãng px trả { x0: tim theo lịch trước (0 = đầu ván),
     * x1: tim kế tiếp (đã đặt, hoặc quãng lịch hx nếu chưa sinh tới), f: 0..1 đã đi, m: số mét còn (1 m = 40 đv) }. Tim bị FEVER
     * dọn (dropped) thì bỏ qua. o (tuỳ chọn) = object ghi kết quả vào (HUD gọi mỗi khung: không tạo object mới).
     */
    Gen.prototype.heartBar = function (px, o) {
        var q = this.hq, x0 = 0, x1 = this.hx;
        for (var i = 0; i < q.length; i++) {
            if (q[i].dropped) continue;
            if (q[i].x <= px) x0 = q[i].x;
            else { x1 = q[i].x; break; }
        }
        var f = (px - x0) / Math.max(1, x1 - x0);
        o = o || {};
        o.x0 = x0; o.x1 = x1; o.f = f < 0 ? 0 : f > 1 ? 1 : f; o.m = Math.max(0, Math.ceil((x1 - px) / 40));
        return o;
    };

    return { MIX: MIX, LETTER_EVERY: LETTER_EVERY, HEART_GAP: HEART_GAP, HEART_EVERY: HEART_EVERY, heartEvery: heartEvery, rng: rng, Gen: Gen, weights: weights };
})();
