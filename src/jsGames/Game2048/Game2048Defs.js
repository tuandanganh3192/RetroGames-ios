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
 * Ngoại lệ có chủ đích: nhóm hàm VẼ ở cuối file (g2RoundPts, g2FillRound,
 * g2DrawMiniBoard) tất nhiên phải gọi cc.p/cc.color — nhưng chúng chỉ chạy lúc vẽ,
 * không chạy lúc nạp file, nên `node` vẫn eval được file này bình thường.
 */

// ── Font ────────────────────────────────────────────────────────────
/**
 * font_helve.ttf, KHÔNG phải res.FONT_GAME (font_8bit).
 *
 * Hai lý do, lý do sau mới là lý do bắt buộc:
 *
 *  1. Ảnh minh hoạ là một giao diện phẳng hiện đại — chữ số nâu đậm nét tròn trên ô
 *     kem. Font điểm ảnh 8-bit dựng lên một cái máy arcade thập niên 80, đúng cái
 *     tông mà bản này KHÔNG có. Onet, Pocket Sort và Lines7 đã đi đường này rồi.
 *
 *  2. 2048 KHÔNG khai `cloud: true` trong cdn-parts.json, tức là mọi thứ nó dùng phải
 *     nằm sẵn trong APK. res/fonts/ được nướng vào APK; res/Stack/stk_font.ttf hay
 *     res/PocketSort/ps_font.ttf thì KHÔNG (build.gradle loại cả thư mục res của game
 *     cloud). Nên dù Urbanist/Poppins nhìn hợp hơn, chúng không dùng được ở đây mà
 *     không kéo theo cả một quyết định đổi cách phát hành game này.
 *
 * Kéo theo: mọi chỗ canh chữ phải truyền font này vào UIUtils.setOpticalCenter, hoặc
 * đơn giản là setPosition thẳng — font_helve có tâm hộp trùng tâm nét, cộng thêm 20%
 * bù của font 8-bit là chữ đội lên khỏi tâm nút (đúng lỗi "chữ WATCH hơi cao" của
 * Galaxy Wing).
 */
var G2_FONT = 'res/fonts/font_helve.ttf';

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
 * Tông kem/be ấm + nâu đất + điểm nhấn cam, lấy đúng mã màu trong ảnh minh hoạ.
 *
 * Bản cũ dùng bảng màu 2048 nguyên gốc trên nền trắng ngà (250,248,239). Nhìn thì
 * không sai, nhưng nó là bản web 2014 chứ không phải cái app trong ảnh: nền ở đây
 * ấm hơn hẳn, khung bàn nâu xám chứ không be, và các nút là khối nâu đặc.
 */
var G2_C = {
    bg:        [245, 237, 227],   // #F5EDE3 nền màn chơi
    bgLobby:   [250, 246, 238],   // #FAF6EE nền sảnh, nhạt hơn một bậc
    grain:     [214, 199, 183],   // vân nền, luôn vẽ ở alpha rất thấp
    board:     [188, 175, 164],   // #BCAFA4 khung bàn cờ
    hole:      [201, 188, 176],   // #C9BCB0 ô trống
    chip:      [168, 156, 144],   // #A89C90 hộp Score / Best
    btn:       [138, 122, 106],   // #8A7A6A nút vuông Pause / Restart
    btnDim:    [188, 178, 168],   // nút đang tắt
    ink:       [ 94,  77,  62],   // chữ nâu đậm: tiêu đề, số trên ô sáng
    inkSoft:   [140, 124, 108],   // chữ phụ
    onDark:    [255, 255, 255],   // chữ trên khối nâu / ô cam
    onDarkDim: [238, 230, 222],   // nhãn nhỏ "SCORE"/"BEST" trên hộp nâu
    play:      [240,  82,  47],   // #F0522F nút Play của sảnh, và mọi điểm nhấn cam
    tutTitle:  [240, 168,  30],   // #F0A81E chữ vàng cam của tutorial
    tutBg:     [252, 244, 238],   // nền hồng-kem của tutorial
    tutWall:   [247, 226, 160],   // cột "Wall" vàng nhạt trong tutorial
    scrim:     [ 62,  50,  40]    // lớp phủ mờ sau bảng tạm dừng / kết ván
};

/**
 * Thang màu ô. Giữ nguyên thang 2048 kinh điển vì đó là thứ người chơi ĐỌC ĐƯỢC mà
 * không cần nhìn số: kem nhạt (2/4) -> cam nhạt (8/16) -> cam đỏ (32/64) -> vàng
 * (128..2048).
 *
 * Từ 4096 trở lên đổi hẳn sang tím/lam. Bàn 8x8 có 64 ô nên vượt 2048 là chuyện bình
 * thường chứ không còn là kỳ tích như bàn 4x4 — mà cả dải vàng phía dưới đã dùng hết
 * bảy bậc, thêm bậc vàng nữa là hai ô cạnh nhau không phân biệt nổi.
 */
var G2_TILE = {
    2:     { bg: [238, 228, 218], fg: [ 94,  77,  62] },
    4:     { bg: [237, 224, 200], fg: [ 94,  77,  62] },
    8:     { bg: [242, 177, 121], fg: [255, 255, 255] },
    16:    { bg: [245, 149,  99], fg: [255, 255, 255] },
    32:    { bg: [246, 124,  95], fg: [255, 255, 255] },
    64:    { bg: [240,  82,  47], fg: [255, 255, 255] },
    128:   { bg: [237, 207, 114], fg: [255, 255, 255] },
    256:   { bg: [237, 204,  97], fg: [255, 255, 255] },
    512:   { bg: [237, 200,  80], fg: [255, 255, 255] },
    1024:  { bg: [237, 197,  63], fg: [255, 255, 255] },
    2048:  { bg: [237, 194,  46], fg: [255, 255, 255] },
    4096:  { bg: [120,  90, 190], fg: [255, 255, 255] },
    8192:  { bg: [ 80, 110, 210], fg: [255, 255, 255] },
    16384: { bg: [ 50, 160, 190], fg: [255, 255, 255] },
    32768: { bg: [ 40, 175, 150], fg: [255, 255, 255] }
};

/** Ô lớn hơn mọi bậc đã khai thì dùng bậc cuối, đừng trả undefined rồi nổ lúc vẽ. */
function g2TileColor(v) { return G2_TILE[v] || G2_TILE[32768]; }

/** [r,g,b] (hoặc [r,g,b,a]) -> cc.color. Chỉ gọi lúc vẽ, xem chú thích đầu file. */
function g2c(a, alpha) {
    return cc.color(a[0], a[1], a[2],
                    alpha !== undefined ? alpha : (a.length > 3 ? a[3] : 255));
}

// ══ HÌNH HỌC ════════════════════════════════════════════════════════
//
// Khung thiết kế của game casual DỌC trong repo này là 500x800 FIXED_WIDTH — không
// phải 900x1600. Xem GUIs.runJSGameScene: bề NGANG được ghim ở 500, chiều cao dôi ra
// theo tỉ lệ máy (máy 20:9 ra khoảng 500x1080). Nên mọi con số dưới đây tính theo W
// và H đọc lúc chạy, không có toạ độ nào gõ cứng theo 800.

/**
 * Chiều cao dải đầu màn: tiêu đề + hai hộp điểm + hàng nút Pause/Restart.
 *
 * 148 -> 172 khi phóng to HUD. Dải này ăn thẳng vào chiều cao còn lại cho bàn cờ, nên
 * mỗi điểm thêm vào đây là một điểm bớt của bàn — nhưng ở khung dọc bàn bị chặn bởi
 * BỀ NGANG (w = min(W - 44, ...)) chứ không phải chiều cao, nên trên máy dọc bình
 * thường bàn không nhỏ đi một chút nào; chỗ bị ăn là dải trống dưới bàn.
 */
var G2_HEADER = 172;

/** Mép trái/phải chừa cho khung bàn, ở khung 500 thì bàn rộng 456. */
var G2_MARGIN = 22;

/**
 * Khe giữa hai ô, theo cỡ bàn.
 *
 * Không để một hằng chung: ở 4x4 khe 12 là đúng tỉ lệ ảnh minh hoạ, nhưng cũng khe 12
 * ấy đặt vào 8x8 thì bảy khe ăn mất 84 trên 456 điểm bề ngang — ô còn 44 và bốn chữ
 * số không vào nổi. Khe co dần theo n để phần bề ngang dành cho Ô luôn ở khoảng 87%.
 */
function g2Gap(n) { return n <= 4 ? 12 : (n <= 5 ? 10 : (n <= 6 ? 9 : 7)); }

/**
 * Mọi số đo của bàn cờ, tính MỘT LẦN lúc dựng lớp chơi rồi truyền đi.
 *
 * Ba cái bẫy được xử ngay ở đây:
 *
 *  1. Bề ngang bàn bị chặn bởi CẢ chiều cao. Bàn là hình vuông, mà runJSGameScene có
 *     một nhánh hạ về khung NGANG 800x500 khi máy không quay được (xem chú thích của
 *     nó). Ở khung đó, W-2*22 = 756 trong khi chỗ trống theo chiều dọc chỉ còn 270 —
 *     lấy theo bề ngang là bàn tràn khỏi màn. Nên w = min(hai chiều).
 *
 *  2. Bàn CĂN GIỮA theo bề ngang chứ không dán vào lề trái. Ở khung dọc hai cách cho
 *     kết quả y hệt (bàn rộng đúng W - 2*margin); ở khung ngang fallback thì bàn hẹp
 *     hơn màn nhiều, dán lề trái là lệch hẳn sang một bên.
 *
 *  3. Chỗ trống dưới bàn KHÔNG bị vét sạch. Hệ số 0.55 đẩy bàn hơi cao hơn tâm vùng
 *     trống, chừa dưới đáy một khoảng cho dòng gợi ý — và quan trọng hơn, chừa chỗ
 *     cho NGÓN CÁI vuốt mà không che mất bàn.
 *
 *  4. `bot` là dải CHẾT ở đáy màn: banner quảng cáo neo dưới. Nó không phải "vẽ đè
 *     lên được" — đó là một View Android nằm trên toàn bộ mặt game, chạm vào là
 *     tính click quảng cáo. Nên nó ăn hẳn khỏi vùng dựng bàn, y như G2_HEADER ăn
 *     phần trên. Banner về muộn 1-3 giây sau khi màn đã dựng, nên hàm này được gọi
 *     LẠI lúc đó với bot mới — mọi thứ nó trả về phải tính được lại từ đầu, không
 *     được nhớ trạng thái.
 */
function g2Metrics(n, W, H, bot) {
    bot = bot || 0;
    var headBot = H - G2_HEADER;
    var w   = Math.min(W - G2_MARGIN * 2, headBot - bot - 90);
    var gap = g2Gap(n);
    var pad = gap;
    var cell = (w - pad * 2 - gap * (n - 1)) / n;

    var y = bot + Math.round((headBot - bot - w) * 0.55);
    if (y + w > headBot - 8) y = headBot - 8 - w;
    if (y < bot + 12) y = bot + 12;

    return {
        n: n,
        x: Math.round((W - w) / 2),
        y: y,
        w: w,
        pad: pad,
        gap: gap,
        cell: cell,
        // Bo góc ô theo cỡ ô chứ không phải một hằng: bán kính cố định 10 trên ô 99
        // là bo nhẹ đúng ý, nhưng trên ô 49 của bàn 8x8 thì thành viên thuốc.
        rCell:  Math.max(5, Math.round(cell * 0.15)),
        rFrame: 18,
        headBot: headBot,
        bot: bot
    };
}

function g2CellX(m, col) { return m.x + m.pad + col * (m.cell + m.gap); }
function g2CellY(m, row) { return m.y + m.pad + row * (m.cell + m.gap); }

/**
 * Cỡ chữ cho một ô.
 *
 * Chia theo SỐ CHỮ SỐ chứ không theo giá trị: "1024" và "2048" cùng bốn chữ số nên
 * phải cùng cỡ, còn cách chia theo ngưỡng giá trị của bản cũ (>=1024 thì 21, >=128
 * thì 25) thì "128" ba chữ số và "1024" bốn chữ số chỉ chênh nhau 4 điểm — chữ ô
 * 1024 tràn sát mép trong khi ô 128 còn thừa chỗ.
 *
 * Hệ số 1.55 là chiều rộng trung bình một chữ số của font_helve so với cỡ chữ; nhân
 * lên rồi chia vào 82% bề ngang ô là con chữ dài nhất vẫn còn lề hai bên.
 */
function g2FontSize(cell, value) {
    var digits = ('' + value).length;
    var byWidth  = (cell * 0.82) / (digits * 0.58);
    var byHeight = cell * 0.44;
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
 * Vân nền rất mờ.
 *
 * Ảnh minh hoạ có "hoạ tiết vân rất mờ" trên nền kem. Làm bằng các gạch chéo alpha 10
 * — ở alpha đó mắt không đọc ra từng nét, chỉ thấy mặt nền bớt phẳng chết. Cao hơn
 * một chút là thành giấy kẻ caro và nuốt mất chữ số.
 *
 * Vẽ vào một DrawNode RIÊNG, vẽ đúng một lần lúc dựng lớp. Nhét chung với _dn (thứ bị
 * clear() mỗi khung hình) là mỗi khung phải đẩy lại hơn trăm đường thẳng chỉ để có
 * cái nền không bao giờ đổi.
 */
function g2DrawGrain(dn, W, H, col) {
    var step = 34, x;
    for (x = -H; x < W + H; x += step) {
        dn.drawSegment(cc.p(x, 0), cc.p(x + H, H), 1.0, g2c(col, 12));
    }
}

/**
 * Bàn cờ THU NHỎ để minh hoạ — dùng ở CẢ sảnh (bốn ô chọn cỡ bàn) và tutorial.
 *
 * Một hàm cho cả hai chỗ vì hai chỗ phải trông giống hệt nhau: nếu ô "6x6" trong sảnh
 * vẽ theo một công thức còn bàn minh hoạ của tutorial vẽ theo công thức khác, người
 * chơi thấy hai thứ khác nhau và không nối được rằng đó là cùng một game.
 *
 * @param cells  {idx: value} — chỉ những ô CÓ số; ô vắng mặt là ô trống.
 * @param opt    {alpha, wallCol, wallRow, font, host, fontScale, gapRatio}
 *               `host` là node để gắn nhãn số vào (DrawNode không vẽ được chữ). Bỏ
 *               trống thì chỉ vẽ khối màu, không có số — đúng ý cho bản xem trước mờ.
 *               `gapRatio` nới khe giữa các ô: sảnh để mặc định (khe hẹp cho giống bàn
 *               thật), tutorial nâng lên vì nó còn phải nhét dấu cộng/bằng vào khe.
 */
function g2DrawMiniBoard(dn, x, y, size, n, cells, opt) {
    opt = opt || {};
    var a    = opt.alpha === undefined ? 255 : opt.alpha;
    var gap  = Math.max(2, Math.round(size * (opt.gapRatio || 0.018)));
    var pad  = gap;
    var cell = (size - pad * 2 - gap * (n - 1)) / n;
    var rC   = Math.max(2, Math.round(cell * 0.16));
    var r, c, idx, cx, cy, v, col;

    g2FillRound(dn, x, y, size, size, Math.max(4, Math.round(size * 0.06)), G2_C.board, a);

    for (r = 0; r < n; r++) {
        for (c = 0; c < n; c++) {
            idx = g2Idx(r, c, n);
            cx  = x + pad + c * (cell + gap);
            cy  = y + pad + r * (cell + gap);

            // Cột/hàng "Wall" của tutorial: tô vàng nhạt để mắt bám vào đúng chỗ các
            // ô sẽ dồn về. Vẽ ở đây chứ không phải một lớp phủ riêng, vì nó phải nằm
            // DƯỚI ô có số — ô có số vẫn phải đọc được bình thường.
            var isWall = (opt.wallCol !== undefined && c === opt.wallCol) ||
                         (opt.wallRow !== undefined && r === opt.wallRow);
            g2FillRound(dn, cx, cy, cell, cell, rC, isWall ? G2_C.tutWall : G2_C.hole, a);

            v = cells ? cells[idx] : 0;
            if (!v) continue;
            col = g2TileColor(v);
            g2FillRound(dn, cx, cy, cell, cell, rC, col.bg, a);

            if (opt.host) {
                var lbl = new ccui.Text('' + v, opt.font || G2_FONT,
                                        g2FontSize(cell, v) * (opt.fontScale || 1));
                lbl.setAnchorPoint(cc.p(0.5, 0.5));
                lbl.setPosition(cx + cell / 2, cy + cell / 2);
                lbl.setColor(g2c(col.fg));
                lbl.setOpacity(a);
                opt.host.addChild(lbl, 1);
            }
        }
    }
    return { cell: cell, gap: gap, pad: pad };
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

/**
 * Vương miện, dùng làm icon đứng trước kỷ lục BEST.
 *
 * Ghép từ những mảnh LỒI chứ không vẽ một đường bao: đường bao của vương miện có ba
 * cái hõm chữ V giữa các chóp, tức là một đa giác LÕM — mà drawPoly tô đa giác bằng
 * quạt tam giác từ đỉnh đầu tiên nên nó trám luôn ba cái hõm và ta được một hình thang
 * cụt. Ba tam giác rời + một thanh đế thì mỗi mảnh đều lồi và ra đúng hình.
 *
 * (cx, cy) là TÂM của icon; `s` là bề ngang tổng.
 */
function g2DrawCrown(dn, cx, cy, s, col, alpha) {
    var C  = g2c(col, alpha), CL = g2Clear();
    var hw = s / 2;
    var baseH = s * 0.26;
    var baseY = cy - s * 0.38;
    var topY  = cy + s * 0.42;
    var midY  = cy - s * 0.02;                 // đáy các hõm chữ V
    var peaks = [-hw * 0.94, 0, hw * 0.94];
    var i;

    g2FillRound(dn, cx - hw, baseY, s, baseH, baseH * 0.34, col, alpha);

    for (i = 0; i < peaks.length; i++) {
        var px = cx + peaks[i];
        var half = s * (i === 1 ? 0.30 : 0.26);
        var ty   = (i === 1) ? topY : topY - s * 0.10;
        dn.drawPoly([cc.p(px - half, midY), cc.p(px, ty), cc.p(px + half, midY)], C, 0, CL);
        // Hạt tròn trên mỗi chóp — chi tiết duy nhất khiến nó đọc ra "vương miện"
        // chứ không phải ba cái răng cưa.
        dn.drawDot(cc.p(px, ty + s * 0.06), s * 0.09, C);
    }
}

/**
 * Icon "ô cao nhất": một ô 2048 thu nhỏ, tô đúng màu bậc của giá trị đó.
 *
 * Dùng chính thang màu của bàn cờ chứ không một màu trung tính, vì đó là thứ người
 * chơi đã học thuộc trong ván: nhìn màu là biết mình đang ở bậc nào mà chưa cần đọc số.
 */
function g2DrawTileIcon(dn, cx, cy, s, value, alpha) {
    var col = g2TileColor(value || 2);
    g2FillRound(dn, cx - s / 2, cy - s / 2, s, s, Math.max(3, s * 0.18), col.bg, alpha);
}

/** Dấu BẰNG dày, hai thanh ngang. Cùng lý do với g2DrawPlus. */
function g2DrawEquals(dn, cx, cy, size, col, alpha) {
    var t = size * 0.26, r = t * 0.35, off = size * 0.24;
    g2FillRound(dn, cx - size / 2, cy + off - t / 2, size, t, r, col, alpha);
    g2FillRound(dn, cx - size / 2, cy - off - t / 2, size, t, r, col, alpha);
}

// ══ THEME CHO POPUP DÙNG CHUNG ══════════════════════════════════════
/**
 * Popups.js (popup rời game và popup hồi sinh) dùng chung cho mọi game casual, và bộ
 * màu mặc định của nó là hộp navy viền neon của Galaxy Wing. Bật cái đó ra giữa một
 * màn kem/nâu phẳng là một mảng tối của game khác rơi vào — đúng cái chọi mà Lines7 đã
 * gặp và đã có đường xử: đặt layer._popupTheme, từng khoá một.
 *
 * Màu ở đây là mảng [r,g,b(,a)] vì Popups.js đọc đúng dạng đó (nó nạp trước khi có
 * director ở vài đường boot nên không dám dựng cc.color sẵn).
 */
function g2PopupTheme() {
    return {
        scrim:   [G2_C.scrim[0], G2_C.scrim[1], G2_C.scrim[2], 170],
        panel:   [250, 244, 236, 255],
        border:  [188, 175, 164, 255],
        borderW: 2,
        btnBorderW: 0,          // giao diện phẳng: nút là khối màu đặc, không viền
        title:   G2_C.ink,
        sub:     G2_C.inkSoft,
        yes:     [ 90, 170, 100, 255],
        yesEdge: [ 90, 170, 100, 255],
        yesInk:  [255, 255, 255],
        no:      [201, 188, 176, 255],
        noEdge:  [201, 188, 176, 255],
        noInk:   G2_C.ink,
        noIcon:  G2_C.ink,
        danger:  G2_C.play,
        dangerEdge: G2_C.play,
        dangerInk:  [255, 255, 255],
        neutral:     [138, 122, 106, 255],
        neutralEdge: [138, 122, 106, 255],
        neutralInk:  [255, 255, 255]
    };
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
