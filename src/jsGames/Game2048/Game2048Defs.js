/**
 * Game2048Defs.js — hằng số, bảng màu, hình học bàn cờ và TOÀN BỘ phép tính chỉ số
 * của 2048.
 *
 * ══ VÌ SAO SINH RA FILE NÀY ═════════════════════════════════════════════════
 *
 * Bản cũ nhét tất cả vào Game2048GameLayer.js với một hằng `G2_GRID = 4` ở đầu file,
 * và chú thích đầu file ghi thẳng "idx = row*4 + col". Cái số 4 đó không nằm ở một
 * chỗ: nó nằm trong _linesFor (4 lần), _rowOf/_colOf, _checkOver, vòng dựng nhãn,
 * vòng khởi tạo bàn... Muốn cho người chơi chọn 4x4/5x5/6x6/8x8 thì phải rà cho hết,
 * mà rà bằng mắt trong một file 900 dòng vừa vẽ vừa tính thì kiểu gì cũng sót một
 * chỗ — và chỗ sót ấy chỉ lộ ra khi ai đó chơi bàn 8x8 tới nước thứ ba mươi.
 *
 * Nên MỌI phép đụng tới cạnh bàn cờ bị lôi hết ra đây, thành hàm thuần có tham số
 * `n`. Sau đó lớp vẽ không còn quyền tự tính chỉ số nữa: nó chỉ được gọi g2Idx /
 * g2RowOf / g2ColOf / g2LinesFor / g2PackLine / g2HasMove. Rà số 4 viết cứng vì thế
 * thu về đúng một file, và cái file đó ngắn.
 *
 * ══ FILE NÀY KHÔNG ĐƯỢC ĐỤNG VÀO cc.* Ở TẦNG KHAI BÁO ═══════════════════════
 *
 * Cùng lý do với Lines7Defs.js: mọi thứ ở phần "luật bàn cờ" là hàm thuần, để `node`
 * eval thẳng file này rồi mô phỏng vài trăm ván 8x8 mà không cần dựng engine. Màu vì
 * thế là mảng [r,g,b] chứ không phải cc.color; g2c() dựng cc.color ngay lúc vẽ.
 *
 * Ngoại lệ có chủ đích: nhóm hàm VẼ ở cuối file (g2FillRound, mảnh ảnh g2Sp / g2Nine,
 * g2MiniBoard, popup gỗ g2Dialog) tất nhiên phải gọi cc.* — nhưng chúng chỉ chạy lúc vẽ,
 * không chạy lúc nạp file, nên `node` vẫn eval được file này bình thường.
 */

// ── Font ────────────────────────────────────────────────────────────
/**
 * Lilita One (OFL) subset, res/Game2048/g2_lilita.ttf — chữ tròn đậm của mockup khối gỗ (anh duyệt 01/11/2026), cùng
 * font Two Cars / Pocket Sort. Đi theo res/Game2048 trên CDN (mục cloud), không nằm trong APK.
 *
 * Chữ trên khối màu / nút xanh đỏ là kem viền nâu (g2Txt có `out`); chữ trên gỗ sáng (popup, nút gỗ) là nâu đậm trơn.
 */
var G2_FONT = 'res/Game2048/g2_lilita.ttf';

// ── Cỡ bàn cho người chơi chọn ──────────────────────────────────────
/**
 * Bốn cỡ, đúng bốn ô trong lưới 2x2 của sảnh.
 *
 * Không có 7x7 và không có 3x3, và đó là cố ý chứ không phải quên:
 *   3x3  chín ô thì gần như không đủ chỗ để dồn, ván chết sau vài chục nước và
 *        người chơi tưởng game hỏng.
 *   7x7  nhìn không phân biệt được với 6x6 hay 8x8 ở cỡ ô mini trong sảnh, mà
 *        thêm một ô nữa vào lưới 2x2 là phải đổi sang lưới 2x3 — đổi cả bố cục
 *        sảnh để lấy một cỡ bàn không ai đòi.
 */
var G2_SIZES        = [4, 5, 6, 8];
var G2_DEFAULT_SIZE = 4;

/** Ghép tới ô này là "thắng", nhưng ván KHÔNG dừng. Xem _commitMove. */
var G2_WIN_VAL = 2048;

// ── Nhịp hoạt hoạ (giây) ────────────────────────────────────────────
var G2_SPAWN_DUR = 0.11;    // ô mới phình ra
var G2_MOVE_DUR  = 0.09;    // ô trượt tới đích
var G2_POP_DUR   = 0.16;    // ô vừa ghép nảy lên
var G2_MERGE_GAP = 0.045;   // khoảng cách hai tiếng ghép trong cùng một nước

// ══ BẢNG MÀU ════════════════════════════════════════════════════════
/**
 * Reskin khối gỗ đồ chơi (anh duyệt mockup 01/11/2026): mọi mặt phẳng giờ là ẢNH (xem phần ART cuối file), màu ở đây
 * chỉ còn cho CHỮ, lớp phủ và hạt nổ.
 */
var G2_C = {
    cream:     [255, 247, 228],   // chữ kem trên khối màu / nút / hộp gỗ sẫm
    capt:      [255, 226, 170],   // nhãn nhỏ "SCORE" / "BEST" trên hộp gỗ sẫm
    out:       [ 78,  42,  16],   // viền chữ kem (nâu đậm như mockup)
    ink:       [ 92,  50,  20],   // chữ nâu đậm trên gỗ sáng (popup, nút gỗ)
    inkSoft:   [138,  90,  50],   // chữ phụ trên gỗ sáng
    gold:      [255, 210,  70],   // băng-rôn mốc, điểm cộng, chữ tutorial
    outGreen:  [ 34,  86,  20],   // viền chữ nút xanh
    outRed:    [120,  22,  18],   // viền chữ nút đỏ
    wall:      [255, 222, 130],   // tô ô "Wall" của tutorial (nhân màu lên ô trống)
    scrim:     [ 26,  14,   6]    // lớp phủ mờ sau popup
};

/**
 * Màu từng bậc: CHỈ để bắn hạt nổ cùng màu khối (khối thật là ảnh g2_tiles t<v>). Thứ tự màu đúng tờ khối anh duyệt:
 * xanh trời, xanh lá, vàng cam, cam, đỏ, đỏ thẫm, xanh ngọc, xanh hoàng gia, tím, vàng chanh, cam ánh vàng (lấp lánh),
 * hồng, gỗ óc chó, đen viền vàng. Từ 32768 trở lên dùng lại bậc cuối.
 */
var G2_TILE = {
    2:     { bg: [ 40, 150, 230] },
    4:     { bg: [140, 190,  50] },
    8:     { bg: [250, 170,  30] },
    16:    { bg: [245, 120,  30] },
    32:    { bg: [230,  40,  40] },
    64:    { bg: [200,  20,  50] },
    128:   { bg: [ 20, 170, 160] },
    256:   { bg: [ 30,  90, 220] },
    512:   { bg: [140,  60, 220] },
    1024:  { bg: [250, 215,  30] },
    2048:  { bg: [250, 150,  30] },
    4096:  { bg: [240,  60, 110] },
    8192:  { bg: [120,  70,  40] },
    16384: { bg: [ 50,  45,  40] }
};

/** Ô lớn hơn mọi bậc đã khai thì dùng bậc cuối, đừng trả undefined rồi nổ lúc vẽ. */
function g2TileColor(v) { return G2_TILE[v] || G2_TILE[16384]; }

/** Tên mảnh khối của giá trị v (khối trơn, số viết bằng chữ). */
function g2TileFrame(v) { return 't' + (G2_TILE[v] ? v : 16384); }

/** [r,g,b] (hoặc [r,g,b,a]) -> cc.color. Chỉ gọi lúc vẽ, xem chú thích đầu file. */
function g2c(a, alpha) {
    return cc.color(a[0], a[1], a[2],
                    alpha !== undefined ? alpha : (a.length > 3 ? a[3] : 255));
}

// ══ HÌNH HỌC ════════════════════════════════════════════════════════
//
// Khung thiết kế của game casual DỌC trong repo này là 500x800 FIXED_WIDTH — không
// phải 900x1600. Xem GUIs.runJSGameScene: bề NGANG được ghim ở 500, chiều cao dôi ra
// theo tỉ lệ máy (máy 20:9 ra khoảng 500x1110). Nên mọi con số dưới đây tính theo W
// và H đọc lúc chạy, không có toạ độ nào gõ cứng theo 800.
//
// Bố cục bàn chơi theo mockup khối gỗ (màn 500 x 1147 đv, anh duyệt 01/11/2026): hàng đầu trang
// [<] [SCORE] [BEST] [↻] tâm cách đỉnh 180, khay bàn cờ ngay dưới, dưới khay để trống (thảm + đồ chơi của nền). Máy
// thật thấp hơn mockup nên khoảng cách đỉnh co theo H (g2HudCy).

/** Hàng đầu trang: hộp SCORE / BEST cao G2_HUD_H; nút tròn cạnh G2_HUD_BTN (mockup 70). */
var G2_HUD_H = 78;
var G2_HUD_BTN = 70;
/** Lề trái/phải của khay bàn cờ (mockup: khay 14 -> 486). */
var G2_EDGE = 14;

/** Tâm hàng đầu trang: mockup 180 đv dưới đỉnh màn 1147 (0,157 H); màn thấp co theo tỉ lệ, chặn [64, 180]. */
function g2HudCy(H) { return H - Math.max(64, Math.min(180, Math.round(H * 0.157))); }

/**
 * Khe từ đáy hộp SCORE / BEST tới mép trên khay: mockup 48 đv (chỗ điểm cộng "+32" bay). Màn thấp (16:9) co về 10 —
 * bàn cờ ở đó đã bị chặn theo chiều cao trước khi bị chặn theo bề ngang.
 */
function g2HeadGap(H) { return Math.max(10, Math.min(48, Math.round((H - 900) * 0.18) + 10)); }

/**
 * Khe giữa hai ô, theo cỡ bàn.
 *
 * Không để một hằng chung: khe 7 hợp 4x4 (mockup), nhưng cũng khe ấy đặt vào 8x8 thì bảy khe ăn mất 49 trên ~417
 * điểm bề ngang — ô còn 44 và bốn chữ số không vào nổi. Khe co dần theo n.
 */
function g2Gap(n) { return n <= 4 ? 7 : (n <= 5 ? 6 : (n <= 6 ? 5 : 4)); }

/**
 * Mọi số đo của bàn cờ, tính MỘT LẦN lúc dựng lớp chơi rồi truyền đi.
 *
 *  1. RUỘT khay (G2_ART.tray.win) là vùng bàn cờ VUÔNG cạnh w; khay ngoài = ruột + viền gỗ. Ảnh khay không vuông
 *     hẳn nên khay giãn theo hai trục riêng (tray.sx / tray.sy) cho ruột vuông.
 *  2. w bị chặn bởi CẢ hai chiều: bề ngang (khay ngoài lọt W - 2*G2_EDGE) và chiều cao từ đáy hàng đầu trang xuống
 *     tới `bot` — nhánh khung NGANG 800x500 fallback của runJSGameScene chỉ còn vài trăm điểm theo chiều dọc.
 *  3. Khay dán NGAY DƯỚI hàng đầu trang (mockup), phần trống dồn xuống dưới — dải đó là chỗ hai hộp TOP/MOVES, băng-
 *     rôn mốc, và chỗ NGÓN CÁI vuốt mà không che bàn.
 *  4. `bot` là dải CHẾT ở đáy màn: banner quảng cáo neo dưới. Nó là View Android nằm trên toàn bộ mặt game, chạm vào
 *     là tính click quảng cáo — nên ăn hẳn khỏi vùng dựng bàn. Banner về muộn 1-3 giây sau khi màn đã dựng, nên hàm
 *     này được gọi LẠI lúc đó với bot mới — mọi thứ nó trả về phải tính được lại từ đầu, không nhớ trạng thái.
 */
function g2Metrics(n, W, H, bot) {
    bot = bot || 0;
    var A = G2_ART.tray;
    var winW = A.w - A.win[0] - A.win[2], winH = A.h - A.win[1] - A.win[3];
    var fx = (A.win[0] + A.win[2]) / winW, fy = (A.win[1] + A.win[3]) / winH;
    var headBot = g2HudCy(H) - G2_HUD_H / 2 - g2HeadGap(H);
    var w = Math.floor(Math.min((W - G2_EDGE * 2) / (1 + fx), (headBot - bot - 12) / (1 + fy)));
    var sx = w / winW, sy = w / winH;
    var gap = g2Gap(n);
    var pad = Math.round(gap * 0.6);
    var cell = (w - pad * 2 - gap * (n - 1)) / n;

    var x = Math.round((W - w) / 2);
    var y = Math.round(headBot - A.win[1] * sy - w);

    return {
        n: n,
        x: x,
        y: y,
        w: w,
        pad: pad,
        gap: gap,
        cell: cell,
        // khay: góc dưới-trái + cỡ ngoài (đv) + tỉ lệ đv / px atlas theo hai trục
        tray: { x: x - A.win[0] * sx, y: y - A.win[3] * sy, w: A.w * sx, h: A.h * sy, sx: sx, sy: sy },
        headBot: headBot,
        bot: bot
    };
}

function g2CellX(m, col) { return m.x + m.pad + col * (m.cell + m.gap); }
function g2CellY(m, row) { return m.y + m.pad + row * (m.cell + m.gap); }

/**
 * Cỡ chữ cho một ô.
 *
 * Chia theo SỐ CHỮ SỐ chứ không theo giá trị: "1024" và "2048" cùng bốn chữ số nên phải cùng cỡ, còn cách chia theo
 * ngưỡng giá trị thì "128" ba chữ số và "1024" bốn chữ số chênh nhau quá ít — chữ ô 1024 tràn sát mép trong khi ô 128
 * còn thừa chỗ.
 *
 * Lilita One: một chữ số rộng trung bình 0,57 em, chữ hoa cao 0,72 em. Mockup: số một chữ số cao ~46% ô (-> 0,62 ô),
 * số dài nhất chiếm ~78% bề ngang ô.
 */
function g2FontSize(cell, value) {
    var digits = ('' + value).length;
    var byWidth  = (cell * 0.78) / (digits * 0.57);
    var byHeight = cell * 0.62;
    return Math.max(9, Math.round(Math.min(byWidth, byHeight)));
}

// ══ LUẬT BÀN CỜ — hàm thuần, không cc.*, tham số hoá theo n ══════════
//
// idx = row * n + col, row 0 là hàng DƯỚI CÙNG (toạ độ cocos gốc dưới-trái, Y hướng
// lên). Đây là chỗ DUY NHẤT trong cả game biết công thức đó.

function g2Idx(row, col, n)  { return row * n + col; }
function g2RowOf(idx, n)     { return Math.floor(idx / n); }
function g2ColOf(idx, n)     { return idx % n; }

function g2NewBoard(n) {
    var b = [], i, total = n * n;
    for (i = 0; i < total; i++) b.push(0);
    return b;
}

function g2EmptyCells(board) {
    var e = [], i;
    for (i = 0; i < board.length; i++) if (board[i] === 0) e.push(i);
    return e;
}

/**
 * n dãy ô theo hướng đi. Phần tử ĐẦU của mỗi dãy là ô sát mép mà các ô dồn về.
 *
 * Gói cả bốn hướng vào một chỗ để phần trượt/ghép chỉ phải viết đúng một lần — và
 * giờ thì cả bốn hướng đều đọc `n`, không còn dòng nào ghi số 4.
 */
function g2LinesFor(dir, n) {
    var lines = [], i, k, line;
    for (i = 0; i < n; i++) {
        line = [];
        for (k = 0; k < n; k++) {
            if      (dir === 'left')  line.push(i * n + k);
            else if (dir === 'right') line.push(i * n + (n - 1 - k));
            else if (dir === 'up')    line.push((n - 1 - k) * n + i);
            else                      line.push(k * n + i);
        }
        lines.push(line);
    }
    return lines;
}

/**
 * Dồn một dãy về phía đầu dãy rồi ghép các cặp bằng nhau.
 * Trả về [{val, srcs:[idx...], merged}] theo thứ tự đích 0..n.
 *
 * Nhảy hai bước sau khi ghép (i += 2) là chỗ dễ sai nhất của 2048: ô vừa ghép xong
 * KHÔNG được ghép tiếp trong cùng một nước, nếu không [4,4,8] sẽ ra 16 thay vì [8,8].
 * Trên bàn 8x8 hậu quả nặng hơn hẳn bàn 4x4 vì một dãy có tới tám ô, sai luật này là
 * cả dãy sụp thành một ô khổng lồ trong đúng một nước.
 *
 * Nhận `board` làm tham số chứ không đọc this._board: đây là hàm thuần, gọi được từ
 * script mô phỏng ngoài engine.
 */
function g2PackLine(board, indices) {
    var tiles = [], k;
    for (k = 0; k < indices.length; k++) {
        var v = board[indices[k]];
        if (v !== 0) tiles.push({ val: v, src: indices[k] });
    }
    var out = [], i = 0;
    while (i < tiles.length) {
        if (i + 1 < tiles.length && tiles[i].val === tiles[i + 1].val) {
            out.push({ val: tiles[i].val * 2, srcs: [tiles[i].src, tiles[i + 1].src], merged: true });
            i += 2;
        } else {
            out.push({ val: tiles[i].val, srcs: [tiles[i].src], merged: false });
            i += 1;
        }
    }
    return out;
}

/** Còn nước đi nào không: còn ô trống, hoặc còn hai ô cạnh nhau bằng nhau. */
function g2HasMove(board, n) {
    var r, c, v;
    for (r = 0; r < board.length; r++) if (board[r] === 0) return true;
    for (r = 0; r < n; r++) {
        for (c = 0; c < n; c++) {
            v = board[r * n + c];
            if (c + 1 < n && board[r * n + c + 1] === v) return true;
            if (r + 1 < n && board[(r + 1) * n + c] === v) return true;
        }
    }
    return false;
}

/**
 * Tính TRƯỚC một nước đi, không đụng vào bàn cờ truyền vào.
 *
 * Trả về null nếu nước đi không đổi được gì (đúng luật 2048: vuốt vào tường mà không
 * ô nào nhúc nhích thì KHÔNG sinh ô mới, nếu không người chơi vuốt bừa một hướng chết
 * là bàn tự lấp đầy).
 */
function g2PlanMove(board, n, dir) {
    var lines = g2LinesFor(dir, n);
    var newBoard = g2NewBoard(n);
    var moves = [], mergedCells = [], gained = 0, changed = false;
    var i, j, k;

    for (i = 0; i < lines.length; i++) {
        var packed = g2PackLine(board, lines[i]);
        for (j = 0; j < packed.length; j++) {
            var dest = lines[i][j];
            var p    = packed[j];
            newBoard[dest] = p.val;
            if (p.merged) {
                gained += p.val;
                mergedCells.push({ idx: dest, val: p.val });
                changed = true;
            }
            for (k = 0; k < p.srcs.length; k++) {
                if (p.srcs[k] !== dest) changed = true;
                moves.push({
                    val: board[p.srcs[k]],
                    fr: g2RowOf(p.srcs[k], n), fc: g2ColOf(p.srcs[k], n),
                    tr: g2RowOf(dest, n),      tc: g2ColOf(dest, n)
                });
            }
        }
    }
    if (!changed) return null;
    return { moves: moves, newBoard: newBoard, mergedCells: mergedCells, gained: gained };
}

// ══ HÌNH VẼ DÙNG CHUNG ══════════════════════════════════════════════
//
// Sau reskin khối gỗ (01/11/2026) nhóm DrawNode này chỉ còn vẽ mũi tên / dấu cộng / dấu bằng của tutorial; mọi mặt
// phẳng khác là mảnh ảnh (phần ART cuối file).

/**
 * Đỉnh của một chữ nhật bo góc.
 *
 * cc.DrawNode không có sẵn hàm này. Dựng đa giác LỒI (bo góc bằng bốn cung phần tư
 * nên luôn lồi) rồi tô đặc bằng drawPoly.
 *
 * Dùng drawPoly chứ KHÔNG drawSolidPoly: bản dựng JSB của engine này KHÔNG có
 * drawSolidPoly — gọi nó ném TypeError mỗi frame, nuốt im trong bản release. Two Cars
 * đã mất sạch xe và ô vuông vì đúng lỗi đó. Chữ ký đúng là
 * drawPoly(points, fillColor, borderWidth, borderColor).
 *
 * 5 đoạn mỗi góc: đủ mượt ở cỡ ô nhỏ nhất (49 điểm của bàn 8x8) mà một bàn 8x8 vẽ lại
 * mỗi khung hình cũng chỉ tốn 64 * 24 = 1536 đỉnh.
 */
function g2RoundPts(x, y, w, h, r) {
    if (r > h / 2) r = h / 2;
    if (r > w / 2) r = w / 2;
    if (r < 0) r = 0;
    var pts = [], seg = 5, i, j;
    var cs = [[x + w - r, y + r,     -Math.PI / 2],
              [x + w - r, y + h - r,  0],
              [x + r,     y + h - r,  Math.PI / 2],
              [x + r,     y + r,      Math.PI]];
    for (i = 0; i < 4; i++) {
        for (j = 0; j <= seg; j++) {
            var a = cs[i][2] + (Math.PI / 2) * (j / seg);
            pts.push(cc.p(cs[i][0] + Math.cos(a) * r, cs[i][1] + Math.sin(a) * r));
        }
    }
    return pts;
}

var G2_CLEAR = null;   // dựng lười: cc.color chưa chắc có lúc nạp file
function g2Clear() {
    if (!G2_CLEAR) G2_CLEAR = cc.color(0, 0, 0, 0);
    return G2_CLEAR;
}

/** Khối bo góc ĐẶC. `col` là mảng [r,g,b(,a)]. */
function g2FillRound(dn, x, y, w, h, r, col, alpha) {
    dn.drawPoly(g2RoundPts(x, y, w, h, r), g2c(col, alpha), 0, g2Clear());
}

/** Chữ nhật đặc, không bo góc — dùng cho nền màn và mấy dải mảnh. */
function g2FillRect(dn, x, y, w, h, col, alpha) {
    dn.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                g2c(col, alpha), 0, g2Clear());
}

/**
 * Mũi tên thân dày.
 *
 * Tutorial của bản gốc dùng mũi tên vàng to bản; DrawNode không có primitive nào cho
 * việc đó nên dựng bằng một đa giác 7 đỉnh. Đa giác này LÕM (chỗ nách giữa thân và
 * đầu mũi), mà drawPoly tô đa giác lõm bằng quạt tam giác từ đỉnh đầu tiên nên phần
 * nách bị trám thừa — nên vẽ thành HAI đa giác lồi: một chữ nhật thân, một tam giác
 * đầu. Chồng mép 1 điểm để không hở một sợi nền giữa hai mảnh.
 *
 * dir: 'left' | 'right' | 'up' | 'down'. (cx, cy) là tâm mũi tên.
 */
function g2DrawArrow(dn, cx, cy, len, thick, dir, col, alpha) {
    var head = Math.min(len * 0.42, thick * 1.5);
    var body = len - head;
    var hw   = thick / 2, hh = thick * 1.05;
    var C = g2c(col, alpha);
    var CL = g2Clear();
    var pts;

    if (dir === 'left' || dir === 'right') {
        var s = (dir === 'right') ? 1 : -1;
        var x0 = cx - s * len / 2;              // đuôi
        var x1 = cx + s * len / 2;              // chóp
        var xb = x0 + s * (body + 1);           // mép trong của đầu mũi
        pts = [cc.p(x0, cy - hw), cc.p(xb, cy - hw), cc.p(xb, cy + hw), cc.p(x0, cy + hw)];
        dn.drawPoly(pts, C, 0, CL);
        pts = [cc.p(xb - s, cy - hh), cc.p(x1, cy), cc.p(xb - s, cy + hh)];
        dn.drawPoly(pts, C, 0, CL);
    } else {
        var t = (dir === 'up') ? 1 : -1;
        var y0 = cy - t * len / 2;
        var y1 = cy + t * len / 2;
        var yb = y0 + t * (body + 1);
        pts = [cc.p(cx - hw, y0), cc.p(cx - hw, yb), cc.p(cx + hw, yb), cc.p(cx + hw, y0)];
        dn.drawPoly(pts, C, 0, CL);
        pts = [cc.p(cx - hh, yb - t), cc.p(cx, y1), cc.p(cx + hh, yb - t)];
        dn.drawPoly(pts, C, 0, CL);
    }
}

/** Dấu CỘNG dày, vẽ bằng hai thanh bo góc. Ảnh minh hoạ dùng ICON chứ không phải chữ. */
function g2DrawPlus(dn, cx, cy, size, col, alpha) {
    var t = size * 0.30, r = t * 0.35;
    g2FillRound(dn, cx - size / 2, cy - t / 2, size, t, r, col, alpha);
    g2FillRound(dn, cx - t / 2, cy - size / 2, t, size, r, col, alpha);
}

/** Dấu BẰNG dày, hai thanh ngang. Cùng lý do với g2DrawPlus. */
function g2DrawEquals(dn, cx, cy, size, col, alpha) {
    var t = size * 0.26, r = t * 0.35, off = size * 0.24;
    g2FillRound(dn, cx - size / 2, cy + off - t / 2, size, t, r, col, alpha);
    g2FillRound(dn, cx - size / 2, cy - off - t / 2, size, t, r, col, alpha);
}

// ══ ART: KHỐI GỖ ĐỒ CHƠI ════════════════════════════════════════════
/**
 * Reskin anh duyệt mockup 01/11/2026. Mọi mặt phẳng giờ là mảnh ảnh trong res/Game2048 (tools/g2_art.py cắt từ 4 tờ
 * Codex vẽ theo mockup):
 *   g2_ui     logo, biển "CHOOSE YOUR BOARD", thẻ cỡ bàn (thường / đang chọn), hộp kỷ lục, vương miện, nút PLAY, nút
 *             tròn < ? ↻ ✕, hộp SCORE / BEST, khung popup, biển tên cầu vồng, 6 nút popup, gạch ngang
 *   g2_tiles  14 khối số TRƠN (2 -> 16384; con số viết bằng chữ Lilita), ô trống, khay bàn cờ
 *   g2_bg     nền phòng đồ chơi (sảnh + bàn chơi)
 *
 * Mảnh cắt ở G2_ART_S px atlas / đv. Mảnh khung có ruột (thẻ, hộp, khay, ô, popup) ghi cỡ + bề dày viền ở G2_ART để
 * đặt nội dung vào đúng ruột và để Scale9 giữ nguyên viền.
 *
 * KHÔNG còn DrawNode nào vẽ theo khung hình trừ hạt nổ (xem _drawFx của màn chơi) — sprite chỉ setPosition/setScale.
 */
var G2_DIR = 'res/Game2048/';
var G2_ART_S = 1.8;
var G2_SHEETS = ['g2_ui', 'g2_tiles'];
var G2_BG = G2_DIR + 'g2_bg.webp';

// In ra bởi tools/g2_art.py: cỡ mảnh (px atlas) + viền quanh ruột [trái, trên, phải, dưới].
var G2_ART = {
    card: { w: 342, h: 352, win: [20, 21, 22, 86] },
    card_on: { w: 377, h: 380, win: [37, 37, 38, 98] },
    chip: { w: 389, h: 160, win: [20, 20, 23, 24] },
    scorebox: { w: 270, h: 127, win: [15, 15, 17, 18] },
    tray: { w: 850, h: 822, win: [48, 43, 52, 60] },
    slot: { w: 176, h: 175, win: [18, 16, 18, 20] },
    plank: { w: 630, h: 138, win: [20, 19, 22, 24] },
    panel: { w: 828, h: 517, win: [58, 67, 57, 62] }
};

/**
 * Nút popup: MỌI kiểu nút dựng cùng một cỡ trong một hàng (bài học Two Cars 31/10: nút to nút nhỏ, lấn viền). Ảnh nút
 * có icon ở đầu trái thì không co đều được — cắt Scale9 giữ nguyên hai đầu, chỉ khúc thân co giãn. cap = [trái, trên,
 * phải, dưới], text = [mép trái, mép phải] vùng chữ, px atlas (đo bằng tools: cột icon trên ảnh nút). col / out =
 * màu chữ / viền chữ (0 = chữ trơn: nút gỗ sáng).
 */
var G2_BTN = {
    watch:   { f: 'btn_watch',   cap: [150, 34, 40, 34], text: [150, 26], col: 'cream', out: 'outGreen' },
    giveup:  { f: 'btn_giveup',  cap: [126, 34, 40, 34], text: [124, 26], col: 'cream', out: 'outRed' },
    green:   { f: 'btn_green',   cap: [44, 34, 44, 34],  text: [26, 26],  col: 'cream', out: 'outGreen' },
    grid:    { f: 'btn_grid',    cap: [120, 34, 40, 34], text: [118, 22], col: 'ink',   out: 0 },
    wood:    { f: 'btn_wood',    cap: [44, 34, 44, 34],  text: [26, 26],  col: 'ink',   out: 0 },
    red:     { f: 'btn_red',     cap: [44, 34, 44, 34],  text: [26, 26],  col: 'cream', out: 'outRed' },
    restart: { f: 'btn_restart', cap: [130, 34, 40, 34], text: [128, 22], col: 'ink',   out: 0 }
};

var _g2ArtOn = false;

function _g2DropTex(key) {
    try { if (cc.textureCache.getTextureForKey(key)) cc.textureCache.removeTextureForKey(key); } catch (e) {}
}

/**
 * Nạp hai atlas (Game2048GameScene.onEnter). Gỡ texture cũ CÙNG KHOÁ trước khi nạp: bản CDN mới đè file cũ thì
 * textureCache vẫn giữ ảnh cũ trong phiên (bài học Minesweeper / Onet).
 */
function g2ArtUse() {
    if (_g2ArtOn) return;
    try {
        for (var i = 0; i < G2_SHEETS.length; i++) {
            var a = G2_DIR + G2_SHEETS[i] + '.webp';
            _g2DropTex(a);
            cc.textureCache.addImage(a);
            cc.spriteFrameCache.addSpriteFrames(G2_DIR + G2_SHEETS[i] + '.plist', a);
        }
        _g2DropTex(G2_BG);
    } catch (e) { cc.log('g2ArtUse: ' + e); }
    _g2ArtOn = true;
}

/** Rời hẳn 2048: trả hết texture (Game2048GameScene.onExit). */
function g2ArtFree() {
    if (!_g2ArtOn) return;
    try {
        for (var i = 0; i < G2_SHEETS.length; i++) {
            cc.spriteFrameCache.removeSpriteFramesFromFile(G2_DIR + G2_SHEETS[i] + '.plist');
            cc.textureCache.removeTextureForKey(G2_DIR + G2_SHEETS[i] + '.webp');
        }
        cc.textureCache.removeTextureForKey(G2_BG);
    } catch (e) { cc.log('g2ArtFree: ' + e); }
    _g2ArtOn = false;
}

/** Frame mảnh `name`. Mọi frame mang tiền tố g2_: SpriteFrameCache bỏ qua tên đã có, trùng tên game khác là lấy nhầm. */
function g2Frame(name) {
    var f = cc.spriteFrameCache.getSpriteFrame('g2_' + name);
    if (!f) cc.log('Game2048: thieu frame ' + name);
    return f;
}

/** Sprite mảnh `name`, cỡ gốc theo đv (đã nhân 1 / G2_ART_S). */
function g2Sp(name) {
    var f = g2Frame(name);
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    sp.setScale(1 / G2_ART_S);
    return sp;
}

/** Sprite co đều cho rộng w đv. */
function g2SpW(name, w) {
    var sp = g2Sp(name), cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(w / cs.width);
    return sp;
}

/** Sprite co đều cho cao h đv. */
function g2SpH(name, h) {
    var sp = g2Sp(name), cs = sp.getContentSize();
    if (cs.height > 0) sp.setScale(h / cs.height);
    return sp;
}

/**
 * Khung Scale9 cỡ w x h đv. cap = [trái, trên, phải, dưới] px atlas (bề dày viền của mảnh), bỏ trống = G2_ART[name].win
 * hoặc 30% mỗi cạnh. s = viền thu s lần so với cỡ gốc. Viền hai bên dài quá cạnh đích thì co cả mảnh xuống.
 */
function g2Nine(name, w, h, cap, s) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
    var f = g2Frame(name);
    if (!f) return new cc.Node();
    var r = f.getOriginalSize();
    if (!cap) {
        if (G2_ART[name]) cap = G2_ART[name].win;
        else {
            var cx = Math.floor(r.width * 0.3), cy = Math.floor(r.height * 0.3);
            cap = [cx, cy, cx, cy];
        }
    }
    var k = (s || 1) / G2_ART_S;
    var need = Math.min(w / ((cap[0] + cap[2] + 2) * k), h / ((cap[1] + cap[3] + 2) * k));
    if (need < 1) k *= need;
    if (!S9) {
        var sp = new cc.Sprite(f);
        sp.setScale(w / r.width, h / r.height);
        return sp;
    }
    var n = new S9(f);
    n.setCapInsets(cc.rect(cap[0], cap[1], r.width - cap[0] - cap[2], r.height - cap[1] - cap[3]));
    n.setContentSize(cc.size(w / k, h / k));
    n.setScale(k);
    return n;
}

/** Nền phòng đồ chơi phủ kín màn (co theo cạnh thiếu, cắt phần thừa), tâm giữa màn. */
function g2BgSprite(W, H) {
    var sp = new cc.Sprite(G2_BG);
    var cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(Math.max(W / cs.width, H / cs.height));
    sp.setPosition(W / 2, H / 2);
    return sp;
}

/**
 * Chữ Lilita One. `out` = bề dày viền (0 = không viền), màu viền mặc định nâu đậm G2_C.out. Lilita có tâm hộp dòng
 * trùng tâm chữ hoa / chữ số (ascent 923, descent 220, cao chữ 704) nên setPosition thẳng vào tâm là chữ nằm giữa.
 * enableOutline bọc try: bản JSB nào thiếu thì còn chữ trơn chứ không ném lỗi giữa ctor.
 */
function g2Txt(str, size, col, out, outCol) {
    var l = new ccui.Text(str, G2_FONT, size);
    l.setAnchorPoint(cc.p(0.5, 0.5));
    l.setColor(g2c(col || G2_C.cream));
    if (out) {
        try { l.enableOutline(g2c(outCol || G2_C.out), out); } catch (e) {}
    }
    return l;
}

/** Cỡ chữ lớn nhất (dò xuống từ size) để chuỗi lọt maxW. ccui.Text rời (không gắn cây) chỉ để đo. */
function g2FitSize(str, maxW, size, minSize) {
    var s = size, lo = minSize || 10;
    while (s > lo) {
        var t = new ccui.Text(str, G2_FONT, s);
        if (t.getContentSize().width <= maxW) break;
        s--;
    }
    return s;
}

/**
 * Bàn THU NHỎ bằng mảnh thật (ô trống + khối số) — sảnh (bốn thẻ chọn cỡ bàn) và tutorial dùng chung: xem trước phải
 * giống hệt thứ hiện ra sau khi bấm Play, lệch một chút là lời hứa bị sai.
 *
 * @param cells  {idx: value} — chỉ những ô CÓ số; ô vắng mặt là ô trống.
 * @param opt    {nums, wallCol, gapRatio, fontScale, z, tiles}
 *               `nums` viết số lên khối (tutorial); sảnh để trống — bàn 8x8 trong thẻ 150 đv có ô 17 đv, chữ ở cỡ đó
 *               là vệt bẩn. `wallCol` nhuộm vàng cột "Wall" của tutorial (dưới khối số). `gapRatio` nới khe: tutorial
 *               cần nhét dấu cộng / bằng vào khe. `tiles` (mảng) = nhận lại từng khối { r, c, sp, b (scale gốc), lbl }
 *               để sảnh / tutorial cho khối bung lần lượt (G2_FX).
 * Trả { cell, gap, pad }.
 */
function g2MiniBoard(parent, x, y, size, n, cells, opt) {
    opt = opt || {};
    var z = opt.z || 1;
    var gap  = Math.max(1, size * (opt.gapRatio || 0.022));
    var pad  = gap * 0.6;
    var cell = (size - pad * 2 - gap * (n - 1)) / n;
    var r, c, v, cx, cy, sp;
    for (r = 0; r < n; r++) {
        for (c = 0; c < n; c++) {
            cx = x + pad + c * (cell + gap) + cell / 2;
            cy = y + pad + r * (cell + gap) + cell / 2;
            sp = g2SpW('slot', cell);
            sp.setPosition(cx, cy);
            if (opt.wallCol !== undefined && c === opt.wallCol) sp.setColor(g2c(G2_C.wall));
            parent.addChild(sp, z);

            v = cells ? cells[g2Idx(r, c, n)] : 0;
            if (!v) continue;
            sp = g2SpW(g2TileFrame(v), cell);
            sp.setPosition(cx, cy);
            parent.addChild(sp, z + 1);
            var l = null;
            if (opt.nums) {
                l = g2Txt('' + v, Math.round(g2FontSize(cell, v) * (opt.fontScale || 1)), G2_C.cream,
                          Math.max(1, Math.round(cell * 0.035)), G2_C.out);
                l.setPosition(cx, cy);
                parent.addChild(l, z + 2);
            }
            if (opt.tiles) opt.tiles.push({ r: r, c: c, sp: sp, b: sp.getScaleX(), lbl: l });
        }
    }
    return { cell: cell, gap: gap, pad: pad };
}

// ══ HOẠT CẢNH "WOW" CỦA SẢNH + POPUP ═════════════════════════════════
/**
 * Anh 05/11/2026: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và thích thú, làm từng game
 * sống động hơn". Sảnh (Game2048Lobby._fxRun) hiện LẦN LƯỢT từng cụm rồi chạy vòng lặp nhẹ; popup gỗ (g2Dialog) bung
 * cả khối, nội dung so le, số đếm lên, nút chính thở, đóng thì rút nhanh; tutorial bung khối từng ô.
 *
 * Luật chung (bẫy JSB đã gặp):
 *   - hoạt cảnh VÀO kết thúc đúng toạ độ / scale / opacity lúc dựng — hàm nào cũng ĐỌC giá trị cũ trước khi dời;
 *     vùng chạm tính theo toạ độ CUỐI (lúc dựng) nên bấm được ngay giữa hoạt cảnh;
 *   - cc.repeatForever luôn là action ngoài cùng; có trễ thì sequence(delay, callFunc(chạy repeatForever));
 *   - action tạo đúng lúc runAction (tạo sẵn để khung sau mới chạy là JSB nhả, chết câm);
 *   - KHÔNG vẽ bằng code: "loé sáng" = BẢN SAO của chính mảnh đó trộn cộng (additive) nhấp nháy — atlas g2_ui
 *     không có mảnh hạt lấp lánh / tia sáng / quầng nào (đã soát 05/11).
 * Mọi hằng thời gian (giây) / độ dời (đv) ở bảng dưới.
 */
var G2_FX = {
    // ── popup gỗ (g2Dialog) ──
    scrim: 0.15,        // lớp phủ tối mờ dần vào
    popFrom: 0.55,      // khối popup (khung + tiêu đề + nội dung + nút) bung 0,55 -> 1,04 -> 1 ...
    popOver: 1.04,
    popUp: 0.15,        // ... lên 1,04 trong chừng này
    popDown: 0.08,      // ... rồi về 1 (cả nhịp ~0,23 s)
    rowAt: 0.14,        // hàng thân đầu tiên bắt đầu hiện (khối gần bung xong)
    rowGap: 0.06,       // hàng / nút sau trễ thêm chừng này
    item: 0.22,         // một hàng / nút / thẻ: itemFrom -> itemOver -> 1
    itemFrom: 0.6,
    itemOver: 1.06,
    count: 0.5,         // số đếm lên
    out: 0.12,          // đóng: rút về outTo + mờ rồi gỡ (đang rút không nhận chạm)
    outTo: 0.85,
    // ── vòng lặp nhẹ ──
    breath: 0.7,        // nút chính thở 1 <-> breathK: nửa chu kỳ (cả vòng 1,4 s)
    breathK: 1.05,
    glow: 0.8,          // LEAVE GAME?: biển tên sáng nhịp 0 <-> glowHi (nửa chu kỳ)
    glowHi: 110,
    // ── sảnh (Game2048Lobby) ──
    lbStep: 0.07,       // so le giữa hai nút / hai thẻ / hai hộp kỷ lục
    lbLogoDrop: 90,     // logo rơi từ cao hơn chỗ cuối chừng này đv, nảy nhẹ (easeBackOut)
    lbLogo: 0.45,
    lbPlank: 0.14,      // biển CHOOSE YOUR BOARD trồi lên từ thấp hơn lbPlankRise đv
    lbPlankRise: 26,
    lbCard: 0.22,       // thẻ đầu bung lúc này
    lbTile: 0.08,       // khối trong bàn nhỏ bung sau khi thẻ hiện, lan theo đường chéo từ góc trên-trái
    lbTileStep: 0.018,
    lbChip: 0.5,        // hai hộp kỷ lục trượt vào từ hai bên (lbChipSlide đv) rồi đếm số
    lbChipSlide: 50,
    lbPlay: 0.62,       // nút PLAY bung, xong thì thở
    lbFlash: 3.2,       // PLAY loé một nhịp mỗi chừng này giây (logo: + 1,1 s cho hai cái không loé cùng lúc)
    lbBob: 1.6,         // logo nhún lên lbBobY đv rồi về: nửa chu kỳ
    lbBobY: 5,
    lbGlow: 0.9,        // quầng thẻ đang chọn sáng nhịp 0 <-> lbGlowHi (nửa chu kỳ)
    lbGlowHi: 80,
    lbHop: 1.8,         // cứ chừng này giây một khối của bàn đang chọn nảy một nhịp
    // ── tutorial ──
    tutSlide: 70,       // trang sau trượt vào từ phải chừng này đv
    tutNudge: 7         // mũi tên nhích theo hướng vuốt chừng này đv (lặp)
};

/** Trộn cộng (texture premultiplied -> ONE, ONE). Gọi SAU khi sprite đã có frame: setSpriteFrame làm mất blend. */
function g2FxAdd(sp) {
    try {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    } catch (e) {}
}

/**
 * Vệt loé = bản sao trộn cộng của mảnh `name`, làm CON của `sp` (đè khít, ăn theo mọi scale / dời của sp), opacity 0.
 * sp phải dựng từ cùng mảnh. Bật cascade opacity cho sp để bản sao mờ theo khi sp mờ (popup rút).
 */
function g2FxShine(sp, name) {
    var f = g2Frame(name);
    if (!f) return null;
    var g = new cc.Sprite(f);
    g2FxAdd(g);
    var cs = sp.getContentSize();
    g.setPosition(cs.width / 2, cs.height / 2);
    g.setOpacity(0);
    sp.setCascadeOpacityEnabled(true);
    sp.addChild(g, 1);
    return g;
}

/**
 * Bung vào: node (đang ở đúng scale / opacity CUỐI) hiện từ `from` lần cỡ cuối, vọt `over` rồi về đúng cỡ cũ, mờ dần
 * vào cùng lúc. Node có con thì phải setCascadeOpacityEnabled(true) trước. Scale hai trục đọc riêng (khay giãn lệch).
 */
function g2FxPop(node, delay, from, over, dur) {
    var F = G2_FX, sx = node.getScaleX(), sy = node.getScaleY(), op = node.getOpacity();
    from = from === undefined ? F.itemFrom : from;
    over = over || F.itemOver;
    dur = dur || F.item;
    node.setScale(sx * from, sy * from);
    node.setOpacity(0);
    var a = cc.spawn(
        cc.fadeTo(Math.min(0.1, dur * 0.5), op),
        cc.sequence(cc.scaleTo(dur * 0.62, sx * over, sy * over).easing(cc.easeSineOut()),
                    cc.scaleTo(dur * 0.38, sx, sy).easing(cc.easeSineInOut())));
    node.runAction(delay > 0 ? cc.sequence(cc.delayTime(delay), a) : a);
}

/** Nút chính "thở": scale 1 <-> breathK lần cỡ gốc (sx, sy), chu kỳ 2 x G2_FX.breath. Nhấn nút thì stopAllActions. */
function g2FxBreath(node, sx, sy, delay) {
    var F = G2_FX;
    var go = function () {
        node.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(F.breath, sx * F.breathK, sy * F.breathK).easing(cc.easeSineInOut()),
            cc.scaleTo(F.breath, sx, sy).easing(cc.easeSineInOut()))));
    };
    if (delay > 0) node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(go)));
    else go();
}

/** Loé định kỳ: bản sao trộn cộng sáng lên `hi` rồi tắt, lặp mỗi `gap` giây (lần đầu sau `delay`). */
function g2FxFlash(g, hi, gap, delay) {
    var go = function () {
        g.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.16, hi).easing(cc.easeSineOut()),
            cc.fadeTo(0.42, 0).easing(cc.easeSineIn()),
            cc.delayTime(Math.max(0.1, gap - 0.58)))));
    };
    g.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(go)));
}

/** Sáng nhịp liên tục: opacity 0 <-> hi, nửa chu kỳ `half` giây (bắt đầu sau `delay`). */
function g2FxPulse(g, hi, half, delay) {
    var go = function () {
        g.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(half, hi).easing(cc.easeSineInOut()),
            cc.fadeTo(half, 0).easing(cc.easeSineInOut()))));
    };
    if (delay > 0) g.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(go)));
    else go();
}

/**
 * Số đếm lên: chữ về 0 rồi tăng tới `to` trong `dur` giây (sau `delay`), chậm dần về cuối, dừng ĐÚNG chuỗi '' + to.
 * pow2 = nhảy theo bậc khối 2, 4, 8 ... (ô cao nhất). Đếm bằng action callFunc + delayTime — KHÔNG scheduleOnce (bẫy
 * wrapper scheduler của JSB, xem _scheduleMergeSound màn chơi).
 */
function g2FxCount(lbl, to, delay, dur, pow2) {
    var vals = [], v, i, n;
    if (!(to > 0)) return;
    if (pow2) {
        for (v = 2; v < to; v *= 2) vals.push(v);
        vals.push(to);
    } else {
        n = Math.max(2, Math.round(dur * 30));
        for (i = 1; i <= n; i++) {
            v = Math.round(to * (1 - (1 - i / n) * (1 - i / n)));
            if (!vals.length || v !== vals[vals.length - 1]) vals.push(v);
        }
    }
    var dt = dur / vals.length, acts = [cc.delayTime(delay || 0)];
    var set = function (s) { return cc.callFunc(function () { lbl.setString(s); }); };
    for (i = 0; i < vals.length; i++) {
        acts.push(set('' + vals[i]));
        if (i < vals.length - 1) acts.push(cc.delayTime(dt));
    }
    lbl.setString(pow2 ? '2' : '0');
    lbl.runAction(cc.sequence(acts));
}

// ══ POPUP GỖ ════════════════════════════════════════════════════════

/**
 * Mặt nút popup kiểu `kind` (G2_BTN) cỡ w x h đv + chữ. Chữ nhiều dòng ('\n') dựng mỗi dòng một ccui.Text: bản JSB canh
 * dòng của Label không đều. `size` = cỡ chữ (đã dò sẵn cho cả hàng). `icon` (ic_film / ic_x) = icon NẰM TRÊN chữ như nút
 * WATCH / GIVE UP của mockup CONTINUE? (mặt nút trơn green / red). Trả node gốc ở tâm nút.
 *
 * Viền Scale9 theo tỉ lệ cao nút / 151 px gốc, chặn ở 0,62: nút cao 140 mà viền phóng theo thì gờ dưới dày gấp đôi mockup.
 */
function g2PopBtn(kind, w, h, text, size, icon) {
    var d = G2_BTN[kind] || G2_BTN.green, f = g2Frame(d.f);
    var fh = f ? f.getOriginalSize().height : 151, k = Math.min(h / fh, 0.62);
    var node = new cc.Node();
    node.setCascadeOpacityEnabled(true);        // nút bung + mờ dần vào cả khối (G2_FX)
    node.addChild(g2Nine(d.f, w, h, d.cap, k * G2_ART_S), 0);
    var l = d.text[0] * k, r = w - d.text[1] * k;
    var lines = ('' + text).split('\n'), lh = size * 1.02, i, y0 = 3 * k;
    if (icon) {
        var ic = g2SpH(icon, h * 0.34);
        ic.setPosition(0, h * 0.17);
        node.addChild(ic, 1);
        l = 22 * k; r = w - 22 * k;
        y0 = -h * 0.2;
    }
    for (i = 0; i < lines.length; i++) {
        var t = g2Txt(lines[i], size, G2_C[d.col], d.out ? 3 : 0, d.out ? G2_C[d.out] : null);
        t.setPosition((l + r) / 2 - w / 2, y0 + (lines.length - 1) * lh / 2 - i * lh);
        node.addChild(t, 1);
    }
    return node;
}

/** Bề rộng vùng chữ của nút `kind` cỡ w x h (có icon trên chữ thì cả bề ngang trừ lề). */
function g2PopBtnTextW(kind, w, h, icon) {
    var d = G2_BTN[kind] || G2_BTN.green, f = g2Frame(d.f);
    var k = Math.min(h / (f ? f.getOriginalSize().height : 151), 0.62);
    return icon ? w - 44 * k : w - (d.text[0] + d.text[1]) * k;
}

/**
 * Hộp thoại gỗ dùng chung: khung gỗ sáng của mockup, biển tên cầu vồng vắt trên mép trên, các dòng chữ nâu, hàng nút
 * cùng cỡ. Thay bảng DrawNode cũ (PAUSED / GAME OVER) + popup hồi sinh / rời game của Popups.js (popup chung chỉ đổi
 * được màu, không khoác được khung gỗ).
 *
 * opt = {
 *   title,
 *   body: [ { text: 'A\nB', size } | { pairs: [['SCORE', '8192'], ['TOP TILE', '512', 'pow2'], ...], size }
 *           | { divider: true } ],                       // cặp có số nguyên thì số ĐẾM LÊN; 'pow2' = đếm theo bậc khối
 *   buttons: [ [ { text, kind, icon, cb }, ... ], ... ]   // mỗi mảng con một hàng, nút trong hàng cùng cỡ
 *   close: cb,          // nút tròn ✕ góc trên-phải (tuỳ)
 *   deaf: giây,         // cửa sổ điếc đầu tiên (popup bật ra ngay dưới ngón tay đang vuốt dở)
 *   pop: false,         // không hoạt cảnh gì (mở / đóng tức thì)
 *   main: i,            // nút chính (thở) = nút thứ i đếm theo thứ tự dựng; bỏ trống = nút 'green' đầu tiên
 *   glow: true,         // biển tên sáng nhịp (LEAVE GAME?)
 *   onOutside: cb
 * }
 * Trả { node, rects, close() }. Nút ăn lúc NHẢ tay (trượt ra khỏi nút là huỷ). cb nhận api làm tham số.
 *
 * HOẠT CẢNH (anh 05/11, hằng ở G2_FX): lớp phủ mờ dần vào; khung + tiêu đề + nội dung + nút là con của MỘT khối `root`
 * bung 0,55 -> 1,04 -> 1; rồi từng hàng thân (mỗi hàng một node: nhãn + số nảy cùng nhau) và từng nút bung so le, số
 * đếm lên, nút chính thở. Đóng: rút về 0,85 + mờ trong G2_FX.out rồi gỡ — đang rút listener vẫn nuốt chạm, không nút
 * nào ăn. Vùng chạm (rects) tính theo toạ độ CUỐI nên bấm được ngay khi hết điếc.
 */
function g2Dialog(layer, opt) {
    var W = layer._W, H = layer._H, i, j, F = G2_FX, fx = opt.pop !== false;
    var node = new cc.Node();
    layer.addChild(node, 200);
    var scrim = new cc.LayerColor(g2c(G2_C.scrim, 165), W, H);
    node.addChild(scrim, 0);

    // Khung 478 (mockup: viền ngoài thấy được 16 -> 480; mảnh panel có bóng đổ ăn ~8 mỗi bên).
    var pw = Math.min(478, W - 10), k = pw / 478;
    var body = opt.body || [], rows = opt.buttons || [];

    // ── đo trước chiều cao ──
    var TOP = 92 * k, BOT = 44 * k, BH = 0;
    var heights = [];
    for (i = 0; i < body.length; i++) {
        var b = body[i], hh;
        if (b.divider) hh = 22 * k;
        else if (b.pairs) hh = (b.size || 26) * k * 1.45;
        else hh = ('' + b.text).split('\n').length * (b.size || 26) * k * 1.2 + 8 * k;
        heights.push(hh);
        BH += hh;
    }
    // Nút cao như mockup: icon trên chữ 140, chữ hai dòng 112, một dòng 84.
    var bhs = [];
    for (i = 0; i < rows.length; i++) {
        var two = false, ico = false;
        for (j = 0; j < rows[i].length; j++) {
            if (('' + rows[i][j].text).indexOf('\n') >= 0) two = true;
            if (rows[i][j].icon) ico = true;
        }
        bhs.push((ico ? 140 : (two ? 112 : 84)) * k);
        BH += bhs[i] + (i ? 14 * k : 18 * k);
    }
    var ph = TOP + BH + BOT;
    var cx = W / 2, cy = Math.min(H * 0.545, H - ph / 2 - 70 * k);      // tâm khung mockup: 0,535-0,547 H
    var px = cx - pw / 2, py = cy - ph / 2;

    var root = new cc.Node();
    root.setPosition(cx, cy);
    root.setCascadeOpacityEnabled(true);
    node.addChild(root, 1);

    root.addChild(g2Nine('panel', pw, ph), 0);
    var title = g2SpW('title', 380 * k);
    title.setPosition(0, ph / 2 - 9 * k);
    root.addChild(title, 2);
    // Tiêu đề gần kín biển tên như mockup (chữ ~340 / biển 380).
    var tt = g2Txt(opt.title, Math.round(g2FitSize(opt.title, 330, 62, 24) * k), G2_C.cream, 4, G2_C.out);
    tt.setPosition(0, ph / 2 - 4 * k);
    root.addChild(tt, 3);

    // Các khối hiện so le sau khi khung bung (theo thứ tự trên xuống): hàng thân rồi từng nút, cuối cùng nút ✕.
    var stag = [], counts = [];

    // ── thân ──
    // Mỗi hàng là MỘT node tâm (0, mid): nhãn + số của hàng nảy cùng nhau; toạ độ con = toạ độ cũ trừ mid.
    var y = ph / 2 - TOP;
    for (i = 0; i < body.length; i++) {
        var it = body[i], mid = y - heights[i] / 2, s = Math.round((it.size || 26) * k);
        var row = new cc.Node();
        row.setPosition(0, mid);
        row.setCascadeOpacityEnabled(true);
        root.addChild(row, 2);
        stag.push(row);
        if (it.divider) {
            row.addChild(g2SpW('divider', 380 * k), 0);
        } else if (it.pairs) {
            // mỗi cặp "NHÃN số": nhãn nhỏ hơn số một bậc; các cặp chia đều bề ngang
            var np = it.pairs.length, slot = (pw - 70 * k) / np;
            for (j = 0; j < np; j++) {
                var str = '' + it.pairs[j][1];
                var lab = g2Txt(it.pairs[j][0], Math.round(s * 0.78), G2_C.ink, 0);
                var val = g2Txt(str, s, G2_C.ink, 0);
                var lw = lab.getContentSize().width, vw = val.getContentSize().width, sp = 8 * k;
                var tw = lw + sp + vw, fit = Math.min(1, (slot - 8 * k) / tw);
                var x0 = -pw / 2 + 35 * k + slot * (j + 0.5) - tw * fit / 2;
                lab.setScale(fit);
                val.setScale(fit);
                lab.setPosition(x0 + lw * fit / 2, -1);
                // Số neo TRÁI ngay sau nhãn (chỗ cuối y hệt neo giữa cũ): lúc đếm lên chuỗi còn ngắn vẫn bám sát nhãn.
                val.setAnchorPoint(cc.p(0, 0.5));
                val.setPosition(x0 + (lw + sp) * fit, 0);
                row.addChild(lab, 0);
                row.addChild(val, 0);
                if (/^\d+$/.test(str) && +str > 0) {
                    counts.push({ lbl: val, to: +str, at: stag.length - 1, pow2: it.pairs[j][2] === 'pow2' });
                }
            }
        } else {
            var ls = ('' + it.text).split('\n'), lh = s * 1.2;
            for (j = 0; j < ls.length; j++) {
                var t = g2Txt(ls[j], g2FitSize(ls[j], pw - 80 * k, s, 12), G2_C.ink, 0);
                t.setPosition(0, (ls.length - 1) * lh / 2 - j * lh);
                row.addChild(t, 0);
            }
        }
        y -= heights[i];
    }

    // ── nút ──
    var rects = [], mainRc = null, nb = 0;
    for (i = 0; i < rows.length; i++) {
        y -= (i ? 14 * k : 18 * k);
        var brow = rows[i], n = brow.length, bh = bhs[i], gap = 16 * k;
        var bw = Math.min(300 * k, (pw - 64 * k - gap * (n - 1)) / n);
        var size = Math.round(36 * k);
        for (j = 0; j < n; j++) {
            var lines = ('' + brow[j].text).split('\n'), q;
            for (q = 0; q < lines.length; q++) {
                size = Math.min(size, g2FitSize(lines[q], g2PopBtnTextW(brow[j].kind, bw, bh, brow[j].icon) - 6 * k,
                                                size, 12));
            }
        }
        var bx = -((n * bw + (n - 1) * gap) / 2) + bw / 2, by = y - bh / 2;
        for (j = 0; j < n; j++, bx += bw + gap, nb++) {
            var holder = g2PopBtn(brow[j].kind, bw, bh, brow[j].text, size, brow[j].icon);
            holder.setPosition(bx, by);
            root.addChild(holder, 2);
            var rc = { x: cx + bx - bw / 2, y: cy + by - bh / 2, w: bw, h: bh, holder: holder, cb: brow[j].cb,
                       base: 1, at: stag.length };
            rects.push(rc);
            stag.push(holder);
            if (!mainRc && (opt.main !== undefined ? nb === opt.main : brow[j].kind === 'green')) mainRc = rc;
        }
        y -= bh;
    }

    if (opt.close) {
        var cl = g2SpH('close', 56 * k);
        // Góc trên-phải, chìa ra ngoài khung — lệch khỏi đầu biển tên (biển rộng 380, khung 460).
        cl.setPosition(pw / 2 - 24 * k, ph / 2 - 6 * k);
        root.addChild(cl, 4);
        rects.push({ x: cx + pw / 2 - 58 * k, y: cy + ph / 2 - 40 * k, w: 68 * k, h: 68 * k, holder: cl,
                     cb: opt.close, base: cl.getScale(), at: stag.length });
        stag.push(cl);
    }

    var closed = false, down = -1;

    // ── hoạt cảnh mở ──
    if (fx) {
        var so = scrim.getOpacity();
        scrim.setOpacity(0);
        scrim.runAction(cc.fadeTo(F.scrim, so));
        root.setScale(F.popFrom);
        root.setOpacity(0);
        root.runAction(cc.spawn(
            cc.fadeTo(0.1, 255),
            cc.sequence(cc.scaleTo(F.popUp, F.popOver).easing(cc.easeSineOut()),
                        cc.scaleTo(F.popDown, 1).easing(cc.easeSineInOut()))));
        for (i = 0; i < stag.length; i++) g2FxPop(stag[i], F.rowAt + i * F.rowGap);
        for (i = 0; i < counts.length; i++) {
            g2FxCount(counts[i].lbl, counts[i].to, F.rowAt + counts[i].at * F.rowGap + 0.06, F.count, counts[i].pow2);
        }
        if (mainRc) {
            mainRc.breath = true;
            g2FxBreath(mainRc.holder, 1, 1, F.rowAt + mainRc.at * F.rowGap + F.item + 0.05);
        }
        if (opt.glow) {
            // LEAVE GAME?: biển tên cầu vồng sáng nhịp (bản sao trộn cộng) — atlas không có mảnh hạt lấp lánh.
            var gl = g2FxShine(title, 'title');
            if (gl) g2FxPulse(gl, F.glowHi, F.glow, F.popUp + F.popDown);
        }
    }

    var deafUntil = Date.now() + Math.round((opt.deaf || 0) * 1000);
    function hit(p) {
        for (var q = rects.length - 1; q >= 0; q--) {
            var r = rects[q];
            if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return q;
        }
        return -1;
    }
    // Nhấn: dừng mọi action của nút (đang bung / đang thở) và đặt về đúng cỡ gốc x 0,95; nhả / trượt ra thì về cỡ gốc,
    // nút chính thở lại. Cỡ gốc lấy lúc dựng (rc.base) — đọc getScale() giữa nhịp bung / thở là kẹt nút ở cỡ lưng chừng.
    function press(q) {
        if (down >= 0) {
            var o = rects[down];
            o.holder.setScale(o.base);
            if (o.breath && fx && !closed) g2FxBreath(o.holder, o.base, o.base, 0);
        }
        down = q;
        if (q >= 0) {
            var r = rects[q];
            r.holder.stopAllActions();
            r.holder.setOpacity(255);
            r.holder.setScale(r.base * 0.95);
        }
    }
    var api = {
        node: node,
        rects: rects,
        close: function () {
            if (closed) return;
            closed = true;
            if (!fx) { node.removeFromParent(true); return; }
            var s0 = Math.min(1, root.getScale());
            root.stopAllActions();
            scrim.stopAllActions();
            root.runAction(cc.spawn(cc.scaleTo(F.out, s0 * F.outTo).easing(cc.easeSineIn()), cc.fadeTo(F.out, 0)));
            scrim.runAction(cc.fadeTo(F.out, 0));
            node.runAction(cc.sequence(cc.delayTime(F.out + 0.02), cc.removeSelf()));
        }
    };
    cc.eventManager.addListener({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch) {
            if (closed) return true;
            if (Date.now() < deafUntil) return true;
            press(hit(touch.getLocation()));
            return true;
        },
        onTouchMoved: function (touch) {
            if (closed) return;
            if (down >= 0 && hit(touch.getLocation()) !== down) press(-1);
        },
        onTouchEnded: function (touch) {
            if (closed) return;
            var p = touch.getLocation(), q = down;
            press(-1);
            if (q >= 0 && hit(p) === q) {
                if (rects[q].cb) rects[q].cb(api);
                return;
            }
            if (opt.onOutside && (p.x < px || p.x > px + pw || p.y < py || p.y > py + ph + 50 * k)) opt.onOutside(api);
        },
        onTouchCancelled: function () { if (!closed) press(-1); }
    }, node);
    return api;
}

/**
 * Popup hồi sinh (thay _showRevivePopup): cùng chốt điếc 0,5 s; KHÔNG pause director — setTimeout canh giờ quảng cáo
 * của CasualAds treo trên scheduler, pause là kẹt. Chạm ngoài hộp không tính là bỏ cuộc (đã có nút GIVE UP).
 * Nút chính (thở) = WATCH.
 */
function g2RevivePopup(layer, onYes, onNo) {
    var answered = false;
    return g2Dialog(layer, {
        title: 'CONTINUE?',
        body: [{ text: 'WATCH A VIDEO\nTO REVIVE', size: 36 }],
        deaf: 0.5,
        buttons: [[
            { text: 'WATCH', kind: 'green', icon: 'ic_film', cb: function (d) {
                if (answered) return; answered = true; d.close(); onYes();
            } },
            { text: 'GIVE UP', kind: 'red', icon: 'ic_x', cb: function (d) {
                if (answered) return; answered = true; d.close(); onNo();
            } }
        ]]
    });
}

/**
 * Popup rời game của sảnh (thay _showExitPopup). YES về danh sách game; NO / chạm ngoài hộp / back cứng lần hai thì
 * đóng (rút nhanh).
 *
 * KHÔNG cc.director.pause() nữa (anh 05/11 muốn popup có hoạt cảnh + ánh sáng nhịp: director dừng là mọi action đứng
 * im). Bỏ được vì popup này CHỈ mở ở sảnh (Game2048Lobby; back trong ván về thẳng sảnh) và sảnh không có gì tự chạy
 * ngoài hoạt cảnh trang trí: chạm đã bị hộp nuốt (listener nuốt chạm) + sảnh tự chặn khi _g2Leave còn đó, back lần hai
 * đóng hộp. Nhạc giữ y hành vi cũ: dừng khi mở, phát tiếp đúng chỗ khi đóng (musicHold — _mTick tự đứng khi held, không
 * cần director dừng); YES thì Game2048GameScene.onExit tắt hẳn.
 */
function g2LeavePopup(layer) {
    if (layer._g2Leave) { layer._g2Leave.close(); layer._g2Leave = null; G2048Sound.musicHold(false); return; }
    G2048Sound.musicHold(true);
    layer._g2Leave = g2Dialog(layer, {
        title: 'LEAVE GAME?',
        glow: true,
        body: [{ text: 'BACK TO THE GAME LIST', size: 32 }],
        buttons: [[
            { text: 'YES', kind: 'wood', cb: function () {
                cc.director.resume();       // phòng hờ: bản cũ pause ở đây, nơi khác lỡ pause thì về portal vẫn chạy
                GameUtils.backToMainScene();
            } },
            { text: 'NO', kind: 'green', cb: function (d) {
                d.close(); layer._g2Leave = null; G2048Sound.musicHold(false);
            } }
        ]],
        onOutside: function (d) { d.close(); layer._g2Leave = null; G2048Sound.musicHold(false); }
    });
}

// ══ TUTORIAL ════════════════════════════════════════════════════════
/**
 * Ba trang tutorial. Dữ liệu để đây, cách vẽ ở Game2048Tutorial.js.
 *
 * Trang 1 và 2 chép theo hai ảnh minh hoạ của bản gốc. Trang 3 KHÔNG có trong ảnh
 * (đếm ba chấm phân trang thì biết là có, nhưng ảnh chỉ chụp hai trang đầu) — nội
 * dung trang 3 dưới đây là do bản này TỰ NGHĨ RA, chờ chủ dự án duyệt. Chọn dạy MỤC
 * TIÊU vì đó là thứ duy nhất còn thiếu sau hai trang kia: trang 1 dạy "vuốt để dồn",
 * trang 2 dạy "hai ô bằng nhau thì cộng lại", còn câu "rồi sao nữa, chơi tới bao giờ
 * thì xong" thì chưa ai trả lời. Và nó trả lời luôn cả vế thứ hai, cái vế giữ chân
 * người chơi: chạm 2048 KHÔNG phải là hết ván.
 *
 * Cả ba trang đều minh hoạ trên bàn 4x4 kể cả khi người chơi chọn 8x8: tutorial dạy
 * LUẬT, mà luật không đổi theo cỡ bàn; vẽ bàn 8x8 thì ô bé tí và ba mũi tên vàng che
 * gần hết.
 */
var G2_TUT_PAGES = [
    {
        title: 'Slide to move all blocks',
        n: 4,
        wallCol: 0,
        wallLabel: 'Wall',
        // idx = row * 4 + col, row 0 là hàng DƯỚI CÙNG. Ba ô nằm ở ba hàng khác nhau,
        // cùng cột 2 — đúng bố cục ảnh: ba mũi tên song song chạy về cột trái.
        cells: { 14: 2, 6: 4, 2: 2 },
        // Mũi tên chạy từ MÉP ô nguồn (không đè lên con số) tới TÂM ô đích.
        arrows: [
            { row: 3, fromCol: 2, toCol: 0, dir: 'left' },
            { row: 1, fromCol: 2, toCol: 0, dir: 'left' },
            { row: 0, fromCol: 2, toCol: 0, dir: 'left' }
        ]
    },
    {
        title: 'Two blocks with the same number\ncan merge into one\nand show their sum!',
        n: 4,
        wallCol: 0,
        wallLabel: 'Wall',
        // Hàng 3 (trên cùng): 2 + 2 = 4. Hàng 1: 8 + 8 = 16.
        //
        // Ba ô LIỀN NHAU ở cột 0-1-2 chứ không rải ra, vì dấu cộng và dấu bằng phải nằm
        // trong KHE giữa hai ô: rải ô ra thì dấu bằng rơi vào giữa một ô trống và người
        // đọc hiểu thành "ô trống bằng 4".
        cells: { 12: 2, 13: 2, 14: 4, 4: 8, 5: 8, 6: 16 },
        // gapAfterCol = khe NẰM SAU cột đó (giữa cột k và cột k+1).
        glyphs: [
            { row: 3, gapAfterCol: 0, kind: 'plus'   },
            { row: 3, gapAfterCol: 1, kind: 'equals' },
            { row: 1, gapAfterCol: 0, kind: 'plus'   },
            { row: 1, gapAfterCol: 1, kind: 'equals' }
        ],
        // Mũi tên nằm ở HÀNG TRỐNG ngay dưới mỗi phép tính (row 2 và row 0) chứ không
        // đè lên chính hàng đó: đè lên là che mất đúng ba con số vừa bảo người ta nhìn.
        arrows: [
            { row: 2, fromCol: 0, toCol: 2, dir: 'right', bare: true },
            { row: 0, fromCol: 0, toCol: 2, dir: 'right', bare: true }
        ]
    },
    {
        // ═══ TRANG NÀY DO BẢN NÀY TỰ NGHĨ RA — xem chú thích ở trên ═══
        title: 'Merge up to 2048 to win\nthen keep going for more!',
        n: 4,
        cells: { 12: 1024, 13: 1024, 14: 2048, 1: 4096, 2: 8192 },
        glyphs: [
            { row: 3, gapAfterCol: 0, kind: 'plus'   },
            { row: 3, gapAfterCol: 1, kind: 'equals' }
        ],
        arrows: [
            { row: 2, fromCol: 0, toCol: 2, dir: 'right', bare: true }
        ],
        // Dòng nhỏ dưới bàn, chỉ trang này có. Đây là nửa sau của bài học: hai ô
        // 4096/8192 ở hàng dưới cho thấy bàn cờ không dừng ở 2048.
        note: 'The board never locks at 2048.'
    }
];
