/**
 * MinesweeperDefs.js — hằng số, bảng màu, hình học bàn cờ và TOÀN BỘ luật dò mìn.
 *
 * ══ VÌ SAO SINH RA FILE NÀY ═════════════════════════════════════════════════
 *
 * Bản cũ nhét cả game vào một file 1200 dòng: bốn bộ độ khó, bảng màu, toạ độ nút
 * menu gõ cứng theo khung 800x500, luật lan vùng trống, và cả phần vẽ. Hậu quả cụ
 * thể chứ không phải chuyện gọn gàng: mảng MS_MENU_BTNS ghi thẳng [210,125] cho nút
 * EASY, mà khung ngang của repo này là FIXED_HEIGHT — chiều cao ghim 500 còn bề
 * NGANG dôi ra theo tỉ lệ máy (máy 20:9 ra tận 1111). Bốn cái nút ấy vì thế dồn về
 * bên trái màn trên mọi máy đời mới, và không ai nhìn ra vì trên trình giả lập 16:9
 * thì W đúng bằng 800.
 *
 * Nên MỌI phép đụng tới cạnh màn bị lôi hết ra đây thành hàm nhận W/H làm tham số
 * (msMetrics), và mọi phép đụng tới lưới thành hàm thuần nhận rows/cols. Lớp vẽ
 * không còn quyền tự tính toạ độ.
 *
 * ══ FILE NÀY KHÔNG ĐƯỢC ĐỤNG cc.* Ở TẦNG KHAI BÁO ══════════════════════════
 *
 * Cùng lý do với Game2048Defs.js: file nạp động qua CDN, thứ tự nạp so với engine
 * không phải thứ mình kiểm soát được tuyệt đối, nên không được có lệnh chạy ở tầng
 * cao nhất phụ thuộc cc.*. Màu vì thế là mảng [r,g,b] chứ không phải cc.color; msc()
 * dựng cc.color ngay lúc vẽ. Nhóm hàm skin ở cuối file tất nhiên có gọi cc.*, nhưng
 * chúng chỉ chạy lúc dựng màn chứ không chạy lúc nạp.
 */

// ── Bốn cấp độ ──────────────────────────────────────────────────────
/**
 * Vẫn ĐÚNG BỐN cấp và vẫn bốn cái tên cũ — nhưng cỡ bàn thì làm lại hết.
 *
 * Bản cũ: 9x9/10, 16x9/40, 20x11/70, 24x13/99, kèm `cellSize` gõ cứng 36/26/22/18.
 * Con số 18 ấy là gốc của cả yêu cầu "bàn không được quá bé": khung thiết kế cao 500
 * đơn vị trải trên cạnh NGẮN của máy (khoảng 360dp), tức 1 đơn vị ≈ 0.72dp. Ô 18 đơn
 * vị = 13dp. Đầu ngón tay người lớn phủ khoảng 9mm ≈ 45dp — tức là một cú chạm phủ
 * gần BỐN ô theo mỗi chiều. Không ai chơi nổi, và mỗi lần bấm nhầm trong dò mìn là
 * chết ván chứ không phải "thao tác lại".
 *
 * Bản này ĐẢO NGƯỢC cách nghĩ: chọn trước cỡ ô tối thiểu chấp nhận được rồi mới suy
 * ra số hàng. Chỗ trống theo chiều dọc sau khi trừ dải HUD 64, banner 75 và lề 2x14
 * còn 333 đơn vị, nên:
 *      6 hàng -> ô 55 (40dp)   9 hàng -> ô 37 (27dp)
 * 27dp là đáy của cái còn bấm được khi đã có "nhả tay mới ăn" và "trượt để sửa" (xem
 * MS_HOLD và _onMove), nên 9 hàng là trần tuyệt đối. Bản cũ đòi 13 hàng.
 *
 * Bù lại phần chiều dọc mất đi bằng chiều NGANG: màn ngang thừa bề rộng, nên số cột
 * tăng dần 10/12/14/16. Tổng số ô vì thế vẫn leo 60 -> 84 -> 112 -> 144, và mật độ
 * mìn leo theo 13% -> 17% -> 21% -> 25% (Minesweeper gốc: 12.3% / 15.6% / 20.6%).
 * Tức là độ khó vẫn có bốn nấc thật, chỉ là nấc khó nay khó vì MẬT ĐỘ MÌN chứ không
 * vì ô bé tới mức bấm trượt.
 *
 * KHÔNG còn trường `cellSize`: cỡ ô nay do msMetrics tính từ W/H thật của máy.
 */
var MS_DIFF = [
    { name: 'EASY',   cols: 10, rows: 6, mines:  8 },
    { name: 'MEDIUM', cols: 12, rows: 7, mines: 14 },
    { name: 'HARD',   cols: 14, rows: 8, mines: 24 },
    { name: 'EXPERT', cols: 16, rows: 9, mines: 36 }
];

var MS_DEFAULT_DIFF = 0;

/** Mở cùng lúc từ ngần này ô trở lên thì mới bắn hạt + nháy sáng. */
var MS_FLOOD_THRESH = 10;

/**
 * Giữ ngón tay lâu chừng này (giây) trên một ô thì đảo chế độ cho riêng ô đó.
 *
 * 0.35 chứ không phải 0.5 như bản cũ: bản cũ đếm 30 frame ≈ 0.5s, mà nửa giây là
 * quá lâu khi việc này lặp lại vài chục lần một ván — người chơi nhấc tay sớm và
 * đào trúng mìn. Dưới 0.3 thì ngược lại: một cú chạm bình thường hơi chậm tay cũng
 * thành cắm cờ.
 */
var MS_HOLD = 0.35;

// MS_REVIVE_COUNT (đếm ngược sau hồi sinh) đã BỎ: xem chú thích MS_ST ở đầu
// MinesweeperGameLayer.js. Hồi sinh xong là chơi được ngay.

// ══ BẢNG MÀU ════════════════════════════════════════════════════════
/**
 * Tông xanh-xám rất sáng (slate/blue của bảng màu phẳng hiện đại), điểm nhấn xanh
 * dương. Bản cũ là xám than #2D2D32 với ô xám bê-tông và viền vát 3D kiểu Windows
 * 3.1 — đúng nguyên bản 1990 nhưng chọi hẳn với yêu cầu "sáng, hiện đại".
 *
 * Hai sắc ô (hidden/hiddenAlt và open/openAlt) chênh nhau vừa đủ để thấy dạng bàn
 * cờ caro rất mờ. Đó không phải trang trí: bàn 16 cột toàn một màu thì mắt trượt
 * hàng khi đếm ô, mà đếm ô là toàn bộ việc phải làm trong dò mìn.
 *
 * ══ Ô CHƯA MỞ ĐÃ ĐƯỢC HẠ TỐI MỘT BẬC ═══════════════════════════════════════
 *
 * Bộ cũ (hidden 193,210,232) chỉ tối hơn nền màn (238,243,250) chừng 17%. Trên máy
 * để độ sáng thấp hoặc ngoài nắng, cả bàn cờ tan vào nền và người chơi không thấy
 * ĐƯỜNG BIÊN của bàn — mà biên bàn là dữ kiện suy luận. Bộ mới hạ xuống quanh
 * (150,175,209): chênh với nền gần 40%, vẫn giữ nguyên tông xanh-xám sáng, và quan
 * trọng hơn cả là chênh RÕ với ô ĐÃ MỞ (gần trắng) — đó mới là phép so mắt phải làm
 * liên tục suốt ván. Chữ số màu đậm vẫn nằm trên ô đã mở nên không bị ảnh hưởng.
 */
var MS_C = {
    bg:        [238, 243, 250],
    bgLobby:   [245, 249, 253],
    frame:     [201, 215, 234],   // khung bo quanh bàn
    hidden:    [150, 175, 209],   // ô chưa mở, ô "trắng" của bàn caro
    hiddenAlt: [138, 164, 201],   // ô chưa mở, ô "đen"
    hiddenTop: [181, 201, 228],   // dải sáng mép trên: thứ duy nhất cho ô bề dày
    press:     [104, 133, 175],   // ô đang bị ngón tay đè
    open:      [249, 251, 255],   // ô đã mở
    openAlt:   [241, 246, 252],
    openEdge:  [225, 233, 244],

    ink:       [ 27,  38,  56],   // chữ chính
    inkSoft:   [104, 120, 142],   // chữ phụ
    panel:     [255, 255, 255],   // hộp trắng: chip HUD, thẻ trong sảnh
    panelEdge: [220, 229, 241],

    accent:    [ 45, 125, 246],   // xanh: nút chính, chế độ đang bật
    accentDim: [219, 233, 254],   // xanh rất nhạt: nền chế độ đang tắt
    accentInk: [255, 255, 255],

    flag:      [239,  68,  68],
    flagPole:  [ 51,  65,  85],
    mine:      [ 30,  41,  59],
    mineShine: [148, 163, 184],
    mineHit:   [252, 165, 165],   // nền ô mìn vừa nổ
    safe:      [ 34, 197,  94],
    gold:      [245, 158,  11],
    // Thẻ cấp độ CHƯA MỞ trong sảnh. Xám hẳn, không phải "xanh nhạt đi": thẻ khoá
    // phải đọc ra là KHÔNG BẤM ĐƯỢC ngay từ cái liếc đầu, mà giảm độ trong suốt của
    // đúng bộ màu cũ thì nó chỉ trông như một thẻ mờ hơn — người chơi vẫn bấm.
    lockBg:    [232, 236, 242],
    lockEdge:  [214, 220, 229],
    lockInk:   [143, 154, 170],
    white:     [255, 255, 255],
    scrim:     [ 15,  23,  42]    // lớp phủ mờ sau bảng kết ván
};

// ══ HÌNH HỌC ════════════════════════════════════════════════════════
//
// Khung thiết kế: 800x500 SHOW_ALL/FIXED_HEIGHT (xem GUIs.runJSGameScene, nhánh
// !portrait). CHIỀU CAO ghim 500, bề NGANG dôi theo tỉ lệ máy:
//      16:9  -> W ≈ 889      20:9 -> W ≈ 1111      4:3 (tablet) -> W ≈ 667
// Nên KHÔNG có toạ độ nào dưới đây gõ theo số 800.

var MS_PAD  = 14;   // lề ngoài

/**
 * Mọi số đo của màn chơi, tính lại được bất cứ lúc nào từ (cấp độ, W, H, bot).
 *
 * `bot` là chiều cao dải CHẾT ở đáy: banner quảng cáo neo dưới. Nó không phải "chỗ
 * vẽ đè lên được" — đó là một View Android nằm trên toàn bộ mặt game, chạm vào là
 * tính một cú click quảng cáo. Trong dò mìn thì hậu quả nặng gấp đôi game khác: cú
 * chạm ấy vừa không mở được ô vừa tạo click rác cho LevelPlay.
 *
 * Banner về MUỘN 1-3 giây sau khi màn đã dựng, nên hàm này bị gọi LẠI lúc đó với
 * bot mới. Vì thế nó không được nhớ gì cả — mọi thứ trả về phải tính lại từ đầu.
 *
 * Ba chuyện được xử ngay ở đây:
 *
 *  1. CỠ Ô SUY RA TỪ CHỖ TRỐNG, không phải hằng số. Bản cũ gõ cellSize vào bảng độ
 *     khó, nên trên máy 20:9 (rộng hơn 25%) bàn vẫn bé y như trên máy 16:9 và cả
 *     một dải bên phải bỏ không.
 *
 *  2. CẢ CỤM (khung bàn + công tắc) CĂN GIỮA (lệch đúng B.groupDx như mockup), không phải bàn căn giữa rồi nhét nút vào mép
 *     phải. Trên máy rất rộng, bàn ở giữa còn nút dán mép phải thì hai thứ cách nhau
 *     hai trăm đơn vị trống — ngón cái phải rời hẳn bàn cờ để với tới nút.
 *
 *  3. ĐÁY CHỐNG cell >= 20. Trên tablet 4:3 (W ≈ 667) cấp EXPERT 16 cột bị bề NGANG
 *     chặn xuống ô 33 thay vì 37 — vẫn ổn, vì màn tablet to hơn nên một đơn vị thiết
 *     kế ứng với nhiều dp hơn. Nhưng nếu gặp máy có tỉ lệ lạ hơn nữa thì thà để bàn
 *     tràn một chút còn hơn để ô teo tới mức bấm đâu trúng đó.
 */
function msMetrics(diffIdx, W, H, bot) {
    bot = bot || 0;
    var d = MS_DIFF[diffIdx] || MS_DIFF[0], B = MS_SK.B;

    // Reskin Hầm mỏ (31/10/2026): bố cục theo mockup anh duyệt chứ không theo dải HUD 64 + cột nút cũ. Khung gỗ đứng
    // giữa [B.bottom, H - B.top] (banner cao hơn B.bottom thì khung đứng trên banner), ô lấp chiều cao khung — EASY
    // 16:9 ra ô 52,5 đúng mockup (51,3 x 52,3). Cấp lớn bàn hẹp ngang thì ô co theo bề ngang còn lại.
    var frTop = H - B.top;
    var frBot = Math.max(B.bottom, bot + 6);
    var availH = frTop - frBot - 2 * B.fr;
    var availW = W - MS_PAD * 2 - 2 * B.fr - B.swGap - B.swW;

    // Ô mockup hơi hẹp ngang (51,3 x 52,3): giữ đúng tỉ lệ B.cellK cho mọi cấp. `cell` = cạnh NGẮN, dùng để
    // co chữ số / dấu / huy hiệu; vị trí ô đi theo cw (ngang) / ch (dọc).
    var ch = Math.floor(Math.min(availH / d.rows, availW / (d.cols * B.cellK)) * 10) / 10;
    if (ch < 20) ch = 20;
    var cw = Math.round(ch * B.cellK * 10) / 10;
    var cell = Math.min(cw, ch);

    var boardW = cw * d.cols;
    var boardH = ch * d.rows;

    // Cả cụm (khung + công tắc) canh giữa ngang như mockup (khung trái 102,5 trên màn 889).
    var groupW = boardW + 2 * B.fr + B.swGap + B.swW;
    var gx = Math.round((W - groupW) / 2 + B.groupDx);
    if (gx < MS_PAD) gx = MS_PAD;

    var bx = gx + B.fr;
    var by = Math.round(frBot + B.fr + (availH - boardH) / 2);
    var frW = boardW + 2 * B.fr, frH = boardH + 2 * B.fr;

    return {
        diff:   diffIdx,
        rows:   d.rows,
        cols:   d.cols,
        mines:  d.mines,
        cell:   cell,
        cw:     cw,
        ch:     ch,
        bx:     bx,
        by:     by,
        boardW: boardW,
        boardH: boardH,
        frX:    bx - B.fr,
        frY:    by - B.fr,
        frW:    frW,
        frH:    frH,
        swX:    bx - B.fr + frW + B.swGap,
        swY:    Math.round(by - B.fr + frH / 2 - B.swH / 2 - B.swDy),
        swW:    B.swW,
        swH:    B.swH,
        gx:     gx,
        gw:     groupW,
        bot:    bot
    };
}

/** x của mép TRÁI ô, toạ độ cocos. */
function msCellX(m, col) { return m.bx + col * m.cw; }

/**
 * y của mép DƯỚI ô, toạ độ cocos.
 *
 * row 0 là hàng TRÊN CÙNG — ngược chiều với y của cocos, nên phải lật. Chọn hướng
 * này vì grid[row][col] đọc từ trên xuống đúng như nhìn màn hình, mà dò mìn thì cả
 * ngày ngồi đối chiếu "ô này với ô ngay trên nó"; để row 0 ở dưới là mỗi lần gỡ lỗi
 * lại phải lật ngược trong đầu. Đây là chỗ DUY NHẤT biết phép lật đó.
 */
function msCellY(m, row) { return m.by + (m.rows - 1 - row) * m.ch; }

/** Toạ độ chạm -> {row, col}, hoặc null nếu ngoài bàn. */
function msPointToCell(m, x, y) {
    var col = Math.floor((x - m.bx) / m.cw);
    var row = m.rows - 1 - Math.floor((y - m.by) / m.ch);
    if (col < 0 || col >= m.cols) return null;
    if (row < 0 || row >= m.rows) return null;
    return { row: row, col: col };
}

// ══ LUẬT BÀN CỜ — hàm thuần, không cc.* ═════════════════════════════

function msNewGrid(rows, cols) {
    var g = [], r, c;
    for (r = 0; r < rows; r++) {
        g[r] = [];
        for (c = 0; c < cols; c++) {
            g[r][c] = { mine: false, adj: 0, open: false, flag: false, boom: false };
        }
    }
    return g;
}

/**
 * Rắc mìn SAU nước đi đầu, chừa nguyên vùng 3x3 quanh chỗ vừa chạm.
 *
 * Chừa cả vùng 3x3 chứ không chỉ đúng ô ấy: chừa một ô thì nước đầu rất hay mở ra
 * đúng một con số lẻ loi, và ván bắt đầu bằng một cú đoán mò 50/50. Chừa 3x3 thì ô
 * đầu gần như luôn có adj = 0 và bung ra một vùng trống — tức là ván nào cũng bắt
 * đầu bằng một chỗ đứng để suy luận.
 *
 * Bốc mẫu theo DANH SÁCH ô hợp lệ rồi tráo, không bốc ngẫu nhiên rồi thử lại: cấp
 * EXPERT có 36 mìn trên 135 ô hợp lệ (27%), vòng thử-lại ở mật độ đó chạy thừa hàng
 * trăm vòng và về lý thuyết không có trần.
 */
function msPlaceMines(grid, rows, cols, mines, safeRow, safeCol) {
    var pool = [], r, c, i, j, t;
    for (r = 0; r < rows; r++) {
        for (c = 0; c < cols; c++) {
            if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) continue;
            pool.push(r * cols + c);
        }
    }
    // Fisher-Yates một phần: chỉ cần `mines` phần tử đầu là đủ.
    for (i = 0; i < mines && i < pool.length; i++) {
        j = i + Math.floor(Math.random() * (pool.length - i));
        t = pool[i]; pool[i] = pool[j]; pool[j] = t;
        grid[Math.floor(pool[i] / cols)][pool[i] % cols].mine = true;
    }

    for (r = 0; r < rows; r++) {
        for (c = 0; c < cols; c++) {
            if (grid[r][c].mine) continue;
            grid[r][c].adj = msCountAdj(grid, rows, cols, r, c, 'mine');
        }
    }
}

/** Đếm hàng xóm 8 hướng có cờ `key` bật. key = 'mine' | 'flag'. */
function msCountAdj(grid, rows, cols, row, col, key) {
    var n = 0, dr, dc, r, c;
    for (dr = -1; dr <= 1; dr++) {
        for (dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            r = row + dr; c = col + dc;
            if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
            if (grid[r][c][key]) n++;
        }
    }
    return n;
}

/**
 * Mở một ô, lan sang hàng xóm nếu ô đó không có mìn kề. Trả về SỐ Ô vừa mở.
 *
 * Dùng ngăn xếp chứ không đệ quy như bản cũ. Bản cũ gọi _revealCell đệ quy tám
 * hướng, tức chiều sâu ngăn xếp tối đa bằng số ô của vùng trống — trên bàn 24x13 cũ
 * là 312 khung lồng nhau, mỗi khung có vòng lặp 3x3 riêng. JSB chạy trên SpiderMonkey
 * với ngăn xếp nhỏ hơn trình duyệt nhiều, và cái ngã đó không ném lỗi đọc được, nó
 * chỉ làm đứt cả nhánh xử lý chạm.
 */
function msReveal(grid, rows, cols, row, col) {
    var cell = grid[row][col];
    if (cell.open || cell.flag) return 0;

    var stack = [row * cols + col], n = 0;
    while (stack.length) {
        var idx = stack.pop();
        var r = Math.floor(idx / cols), c = idx % cols;
        var cur = grid[r][c];
        if (cur.open || cur.flag) continue;
        cur.open = true;
        n++;
        if (cur.adj !== 0 || cur.mine) continue;
        for (var dr = -1; dr <= 1; dr++) {
            for (var dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                var nr = r + dr, nc = c + dc;
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                if (grid[nr][nc].open || grid[nr][nc].flag) continue;
                stack.push(nr * cols + nc);
            }
        }
    }
    return n;
}

/** Thắng khi mọi ô KHÔNG mìn đều đã mở. Cờ cắm đúng hay sai không tính. */
function msCheckWin(grid, rows, cols) {
    for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
            if (!grid[r][c].mine && !grid[r][c].open) return false;
        }
    }
    return true;
}

/** 'M:SS' — đọc nhanh hơn '137s' khi ván dài quá một phút. */
function msTimeStr(secs) {
    var m = Math.floor(secs / 60), s = secs % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
}

// ══ HÌNH VẼ DÙNG CHUNG ══════════════════════════════════════════════

/** [r,g,b(,a)] -> cc.color. Chỉ gọi lúc vẽ, xem chú thích đầu file. */
function msc(a, alpha) {
    return cc.color(a[0], a[1], a[2],
                    alpha !== undefined ? alpha : (a.length > 3 ? a[3] : 255));
}

// ══ THEME CHO POPUP DÙNG CHUNG ══════════════════════════════════════
/**
 * Popups.js (popup rời game + popup hồi sinh) dùng chung cho mọi game casual, và bộ
 * màu mặc định của nó là hộp navy viền neon của Galaxy Wing. Bật cái đó ra giữa một
 * màn xanh-trắng phẳng là một mảng tối của game khác rơi vào giữa màn hình. Đường xử
 * đã có sẵn: đặt layer._popupTheme, từng khoá một.
 *
 * Màu ở đây là mảng [r,g,b(,a)] vì Popups.js đọc đúng dạng đó.
 */
function msPopupTheme() {
    return {
        scrim:   [MS_C.scrim[0], MS_C.scrim[1], MS_C.scrim[2], 165],
        panel:   [255, 255, 255, 255],
        border:  [MS_C.panelEdge[0], MS_C.panelEdge[1], MS_C.panelEdge[2], 255],
        borderW: 2,
        btnBorderW: 0,          // giao diện phẳng: nút là khối màu đặc, không viền
        title:   MS_C.ink,
        sub:     MS_C.inkSoft,
        yes:     [ 34, 170,  90, 255],
        yesEdge: [ 34, 170,  90, 255],
        yesInk:  [255, 255, 255],
        no:      [226, 233, 243, 255],
        noEdge:  [226, 233, 243, 255],
        noInk:   MS_C.ink,
        noIcon:  MS_C.inkSoft,
        danger:  [225,  70,  70, 255],
        dangerEdge: [225,  70,  70, 255],
        dangerInk:  [255, 255, 255],
        neutral:     MS_C.accent,
        neutralEdge: MS_C.accent,
        neutralInk:  [255, 255, 255],
        // Nút "< BACK" dùng chung: game này tự vẽ nút quay lại của mình nên mấy khoá
        // back* dưới đây chỉ có tác dụng nếu ai đó gọi _addBackButton — để tông sáng
        // cho khỏi lệch nếu chuyện đó xảy ra.
        backBg:   [255, 255, 255, 230],
        backEdge: MS_C.panelEdge,
        backInk:  MS_C.ink
    };
}

// ══ SKIN "HẦM MỎ ĐÀO VÀNG" (reskin 31/10/2026) ══════════════════════════════
/**
 * Anh chọn chủ đề Hầm mỏ trong tờ mockup Codex, duyệt hai bản 16:9 (sảnh + bàn chơi) và phương án A cho cờ (công tắc
 * DIG / FLAG + huy hiệu báo nhấn giữ nổi trên ngón tay), dặn "phải làm giống hệt mockup". Mọi số trong MS_SK đo trên
 * mockup (px / 1,726 ở bàn chơi, / 1,668 ở sảnh = đơn vị thiết kế, khung ngang cao 500) — đổi số là lệch khỏi mockup.
 * Mảnh ảnh: res/Minesweeper/ms_ui (tools/ms_art.py dựng từ tờ Codex), vẽ ở MS_ART_S px mỗi đơn vị nên sprite nào
 * cũng nhân 1 / MS_ART_S. Chữ: Rubik Bold cắt gọn (ms_font.ttf) đi kèm gói game — bản app ngang không có sẵn font này.
 *
 * Bẫy JSB đã biết (đừng đi lại):
 *  - Scale9 dựng MỘT lần đúng cỡ (dựng lại mỗi khung -> SIGSEGV); setColor lên Scale9 không tin được.
 *  - Không ghép chuỗi / tạo node trong vòng update: bàn ô dùng sprite đặt sẵn, chỉ đổi frame khi ô đổi trạng thái.
 */
var MS_RES       = 'res/Minesweeper/';
var MS_SKIN_FONT = MS_RES + 'ms_font.ttf';
var MS_ART_S     = 1.8;
var MS_UI_PLIST  = MS_RES + 'ms_ui.plist';
var MS_UI_TEX    = MS_RES + 'ms_ui.webp';
var MS_BG_LOBBY  = MS_RES + 'ms_bg_lobby.webp';
var MS_BG_BOARD  = MS_RES + 'ms_bg_board.webp';

var MS_SK = {
    // màu đo trên mockup
    cream:      [245, 241, 215],   // EASY / số HUD / chữ công tắc
    cardName:   [250, 241, 172],
    cardLock:   [246, 213, 160],
    stat:       [250, 234, 175],   // "10 x 6", "NOT PLAYED YET"
    mines:      [238,  33,  21],   // "8 MINES"
    pillInk:    [ 62,  35,  15],   // "NO RECORD" trên viên sáng
    pillLock:   [230, 190, 142],   // "CLEAR EASY" trên viên tối
    playInk:    [ 77,  31,   0],
    outline:    [ 38,  16,   4],
    gap:        [ 38,  13,   2],   // khe tối giữa các ô
    miniPanel:  [212, 148,  82],
    miniGap:    [215, 152,  84],
    gold:       [255, 206,  64],
    // số 1 / 2 đo trên mockup; 3..8 giữ thứ tự nghĩa cổ điển, đậm lên cho đọc được trên ô cát
    num: [null, [10, 95, 237], [11, 147, 44], [214, 40, 30], [112, 48, 200],
          [190, 72, 10], [8, 128, 150], [70, 42, 26], [110, 98, 86]],

    // ── bàn chơi ──
    B: {
        top: 75.9,          // mép trên khung gỗ cách đỉnh màn
        bottom: 75.3,       // mép dưới khung tối thiểu (banner cao hơn thì đứng trên banner)
        fr: 17,             // bề dày khung gỗ
        frCap: 36,          // px Scale9 mỗi góc khung (gồm đinh tán)
        gap: 2.3,           // khe giữa hai ô
        cellK: 0.981,       // ngang / dọc của ô (mockup 51,3 x 52,3)
        swW: 96.8, swH: 227.1, swGap: 26.7, swDy: 2.3,
        groupDx: -6.4,      // mockup: cụm khung + công tắc lệch trái 6,4 so với giữa màn
        hudY: 41.1,         // tâm hàng HUD cách đỉnh
        btn: 48,
        backDx: -15.6,      // mép trái nút back so với mép trái khung
        restartDx: 27.3,    // mép phải nút chơi lại so với mép phải công tắc
        nameDx: 11, nameSz: 23,
        // hai chip cắt thẳng từ mockup (cờ / đồng hồ vẽ sẵn): cỡ = viền cam ngoài; cụm chip lệch phải chipDx
        chipH: 44, chipW: [106, 114.1], chipGap: 12.2, chipDx: 3.7,
        chipNum: [75, 80.2], chipSz: 21,           // tâm số cách mép trái chip
        // trong công tắc (toạ độ từ góc TRÊN-trái công tắc)
        segCx: 48.4, segW: 82.9,
        seg: [{ cy: 58.5, h: 104.3 }, { cy: 171.2, h: 95.6 }],
        icon: [{ cx: 48.7, cy: 49.5, h: 45.8 }, { cx: 46.3, cy: 159.6, h: 43.5 }],
        label: [{ cy: 96.2 }, { cy: 204.5 }], labelSz: 16,
        numK: 0.65, numDy: -0.035,                 // cỡ chữ số / lệch tâm theo cỡ ô
        badgeW: 0.825, badgeIn: 0.28               // huy hiệu: bề ngang theo ô, mũi ăn sâu vào ô
    },

    // ── sảnh ──
    L: {
        back: [42.0, 46.8, 47.4],                  // [x trái, cách đỉnh, cỡ]
        signBottom: 134.4, signK: 1.031,           // đáy ảnh biển tên cách đỉnh; biển to hơn cỡ cắt 3 %
        cardW: 183.5, cardH: 241, selW: 189.4, selH: 244.6, pitch: 193, cardCy: 260.2,
        nameDy: 92.9, nameSz: 19, nameSelSz: 27,  // mockup: tên thẻ đang chọn to hẳn
        mini: { dy: 31.5, w: 154.7, h: 86.9, pad: 3.4, gap: 2.2, dot: 0.9 },
        line1: -29.1, line2: -47.8, line3: -66.9, statSz: 16, minesSz: 16, line3Sz: 14,
        pill: { dy: -90, w: 153.5, h: 23.4, sz: 13 },
        lockDy: 21.9, lockH: 72.5,
        play: { cy: 432.3, dx: 5.4, w: 251.2, h: 71.9, sz: 45 },
        side: 24
    }
};

// ══ HOẠT CẢNH SẢNH + HỘP THOẠI (anh 05/11/2026) ═══════════════════════════════
/**
 * Anh 05/11: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và thích thú". Mọi hằng thời gian
 * (giây) / biên độ của phần chuyển động gom ở đây — chỉnh nhịp thì chỉnh bảng này, đừng rải số vào code.
 *
 * Chỉ THÊM chuyển động: mọi hoạt cảnh vào kết thúc đúng toạ độ / cỡ của bố cục mockup đã duyệt (MS_SK), và vùng chạm
 * của sảnh / hộp thoại tính theo hình học CUỐI (_geo, rects) chứ không theo node đang bay — bấm được ngay từ khung đầu.
 *
 * Hạt sáng dùng đúng mảnh i_spark có sẵn (sao 4 cánh vàng). Atlas KHÔNG có quầng sáng (glow), đèn lồng rời hay hạt bụi
 * riêng: đèn lồng vẽ chết trong tranh nền nên không lắc được; bụi than = sao i_spark thật nhỏ, mờ, tông cam.
 */
var MS_FX = {
    // nảy hiện chung (nút, thẻ, chữ hộp thoại): ẩn tới lượt -> popFrom -> vọt popOver -> về cỡ cũ
    popFrom: 0.6, popOver: 1.06, popUp: 0.14, popBack: 0.10,
    // ── sảnh: mốc tính từ lúc vào sảnh (cả cụm ~0,8 s) ──
    signFrom: 170, signDrop: 0.46,          // biển tên rơi từ cao hơn chỗ cuối signFrom đơn vị, nảy nhẹ khi dừng
    signSwing: 0.8, signSwingT: 3.6,         // rồi lắc lư quanh đỉnh xích: biên độ (độ), chu kỳ (giây)
    glintAt: 0.9, glintT: 0.55, glintGap: 4.5,   // vệt loé chạy ngang chữ MINESWEEPER: lần đầu, thời gian chạy, nhịp lặp
    signTxtPx: [52, 512, 150, 222],          // khung chữ MINESWEEPER trên ảnh ms_sign (px 562 x 288: trái, phải, trên, dưới)
    backAt: 0.10,
    cardAt: 0.16, cardGap: 0.08, cardPop: 0.22, cardRise: 28,   // thẻ trồi lên + bung, so le cardGap
    playAt: 0.50,
    breathK: 1.05, breathT: 1.4,             // nút chính "thở": cỡ lớn nhất, chu kỳ
    playGlintGap: 2.6,                       // sao loé trên nút PLAY
    selTwinkleT: 2.2,                        // sao lấp lánh ở góc thẻ đang chọn
    goldTwinkleT: 3.2,                       // sao lấp lánh trên đống quặng vàng của tranh nền
    dustN: 8, dustT: [7, 11], dustOp: [90, 170],   // bụi than / hạt sáng trôi chậm: số hạt, giây mỗi lượt, độ đậm
    dustCol: [255, 196, 120],                // nhuộm cam ấm cho hạt bụi (sao i_spark vàng nhân màu này)
    // tâm các cục quặng vàng sáng trong tranh nền ms_bg_lobby (px trên ảnh 1536 x 822, đo bằng ngưỡng màu vàng) —
    // chỗ đặt sao lấp lánh; quy ra toạ độ màn theo đúng cách msBgSprite phủ ảnh nên máy tỉ lệ nào cũng trúng quặng
    goldPx: [[204, 750], [1452, 444], [1404, 684], [60, 324], [264, 780], [1284, 768], [1116, 732], [1092, 660],
             [60, 636], [1020, 780]],
    countT: 0.45, countN: 9,                 // số đếm lên: tổng giây, số bước
    burstT: 0.55,                            // tia sao bung ra (mở khoá, tiêu đề thắng)
    // ── hộp thoại ──
    scrimIn: 0.15, scrimA: 170,              // phủ tối mờ vào
    dlgFrom: 0.55, dlgOver: 1.04, dlgUp: 0.15, dlgBack: 0.08,   // cả khối bung 0,55 -> 1,04 -> 1 (~0,23 s)
    dlgItemGap: 0.08,                        // dòng số / ghi chú nảy lên so le SAU khi khối bung xong
    dlgOut: 0.12, dlgOutK: 0.85,             // đóng: rút nhanh về 0,85 + mờ rồi gỡ
    rivetT: 2.4                              // sao lấp lánh trên đinh tán góc hộp
};

/**
 * Nảy hiện: node ẩn (cỡ ~0) tới `at` giây rồi from (mặc định popFrom) -> popOver -> cỡ cuối `k` (bỏ trống = cỡ hiện tại,
 * ghi lại TRƯỚC khi đổi; node phải co đều — sprite kéo méo thì bọc trong holder). Trả về giây lúc xong để nối hoạt cảnh
 * sau (thở, lấp lánh).
 */
function msPopIn(node, at, from, k) {
    if (k === undefined) k = node.getScale();
    var f = (from === undefined) ? MS_FX.popFrom : from;
    node.setScale(k * 0.001);
    node.runAction(cc.sequence(
        cc.delayTime(at),
        cc.callFunc(function () { node.setScale(k * f); }),
        cc.scaleTo(MS_FX.popUp, k * MS_FX.popOver).easing(cc.easeOut(2)),
        cc.scaleTo(MS_FX.popBack, k).easing(cc.easeSineInOut())
    ));
    return at + MS_FX.popUp + MS_FX.popBack;
}

/** Thở: lặp mãi cỡ k <-> k * breathK từ giây `at`. repeatForever phải là action ngoài cùng nên khởi động từ callFunc. */
function msBreathe(node, at, k) {
    k = k || 1;
    node.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
        node.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(MS_FX.breathT / 2, k * MS_FX.breathK).easing(cc.easeSineInOut()),
            cc.scaleTo(MS_FX.breathT / 2, k).easing(cc.easeSineInOut()))));
    })));
}

/**
 * Sao i_spark cao h, CỘNG SÁNG: chồng sao vàng đục lên quặng / viền vàng thì chìm, cộng sáng thì loé trắng lên như ánh
 * kim. Cùng cách ALArt.additive (Ludo, đang chạy thật): texture premultiplied thì ONE, không thì SRC_ALPHA. Chỉ gọi một
 * lần lúc dựng — sprite này không bao giờ đổi frame (setSpriteFrame sang trang atlas khác làm mất blend).
 */
function msSpark(h) {
    var sp = msSpH('i_spark', h);
    try {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    } catch (e) {}
    return sp;
}

/** Sao lấp lánh (i_spark cao h) tại (x, y): nở + xoay rồi tắt, lặp mỗi `period` giây, lần đầu ở giây `at`. */
function msTwinkle(parent, x, y, h, at, period, z) {
    var sp = msSpark(h), k = sp.getScale();
    sp.setPosition(x, y);
    sp.setScale(k * 0.001);
    parent.addChild(sp, z || 0);
    sp.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.scaleTo(0.22, k).easing(cc.easeOut(2)), cc.rotateBy(0.22, 45)),
            cc.spawn(cc.scaleTo(0.34, k * 0.001).easing(cc.easeIn(2)), cc.rotateBy(0.34, 45)),
            cc.delayTime(Math.max(0.05, period - 0.56)))));
    })));
    return sp;
}

/** Tia sao: n sao i_spark bung ra từ (x, y) tới bán kính ~r rồi tắt, ở giây `at`; tự gỡ khi xong. */
function msSparkBurst(parent, x, y, n, r, h, at, z) {
    var T = MS_FX.burstT;
    for (var i = 0; i < n; i++) {
        var a = (i + 0.5) * 2 * Math.PI / n + (Math.random() - 0.5) * 0.5;
        var d = r * (0.75 + Math.random() * 0.4);
        var sp = msSpark(h * (0.7 + Math.random() * 0.5)), k = sp.getScale();
        sp.setPosition(x, y);
        sp.setScale(k * 0.001);
        parent.addChild(sp, z || 0);
        sp.runAction(cc.sequence(
            cc.delayTime(at),
            cc.spawn(cc.moveBy(T, Math.cos(a) * d, Math.sin(a) * d).easing(cc.easeOut(2.5)),
                     cc.rotateBy(T, 120),
                     cc.sequence(cc.scaleTo(T * 0.3, k).easing(cc.easeOut(2)),
                                 cc.scaleTo(T * 0.7, k * 0.001).easing(cc.easeIn(2)))),
            cc.removeSelf()));
    }
}

/**
 * Số đếm lên: lb.setString(fn(k)) với k = 0 ngay, rồi 1/n .. 1 rải đều trong `dur` giây từ giây `at`. fn(1) PHẢI ra
 * đúng chuỗi cuối (chuỗi tĩnh cũ). Một sequence callFunc trên chính nhãn — không scheduleOnce (rò JSScheduleWrapper).
 */
function msCountUp(lb, fn, at, dur, n) {
    n = n || MS_FX.countN;
    lb.setString(fn(0));
    var acts = [cc.delayTime(at)];
    for (var i = 1; i <= n; i++) {
        acts.push(cc.callFunc(msCountStep(lb, fn, i / n)));
        if (i < n) acts.push(cc.delayTime(dur / n));
    }
    lb.runAction(cc.sequence(acts));
}

function msCountStep(lb, fn, k) { return function () { lb.setString(fn(k)); }; }

/** Chuỗi "PLAYED n  WON m" của thẻ sảnh theo k (0..1) cho msCountUp; k = 1 ra đúng chuỗi tĩnh. */
function msPlayedStr(pl, wn) {
    return function (k) { return 'PLAYED ' + Math.round(pl * k) + '  WON ' + Math.round(wn * k); };
}

var _msArtReady = false;

/** Nạp atlas. Có bản cũ trong cache (CDN vừa đổi ảnh giữa phiên) thì gỡ ra nạp lại — xem Skewer Sort. */
function msArtLoad() {
    if (_msArtReady) return;
    try {
        if (cc.textureCache.getTextureForKey(MS_UI_TEX)) {
            cc.spriteFrameCache.removeSpriteFramesFromFile(MS_UI_PLIST);
            cc.textureCache.removeTextureForKey(MS_UI_TEX);
        }
        cc.textureCache.addImage(MS_UI_TEX);
        cc.spriteFrameCache.addSpriteFrames(MS_UI_PLIST, MS_UI_TEX);
        if (cc.textureCache.getTextureForKey(MS_BG_LOBBY)) cc.textureCache.removeTextureForKey(MS_BG_LOBBY);
        if (cc.textureCache.getTextureForKey(MS_BG_BOARD)) cc.textureCache.removeTextureForKey(MS_BG_BOARD);
        _msArtReady = true;
    } catch (e) { cc.log('msArtLoad: ' + e); }
}

function msArtUnload() {
    try {
        cc.spriteFrameCache.removeSpriteFramesFromFile(MS_UI_PLIST);
        cc.textureCache.removeTextureForKey(MS_UI_TEX);
        cc.textureCache.removeTextureForKey(MS_BG_LOBBY);
        cc.textureCache.removeTextureForKey(MS_BG_BOARD);
    } catch (e) { cc.log('msArtUnload: ' + e); }
    _msArtReady = false;
}

/**
 * Khung atlas theo tên ngắn. Tên trong plist mang tiền tố ms_: SpriteFrameCache dùng chung cả app và addSpriteFrames
 * BỎ QUA tên đã có, nên một 'lock' / 'chip' của game mở trước sẽ thế chỗ khung của mình (BMArt đã dính với Monster Catch).
 */
function msFrame(name) {
    var f = cc.spriteFrameCache.getSpriteFrame('ms_' + name);
    if (!f) cc.log('Minesweeper: thieu frame ' + name);
    return f;
}

/** Sprite atlas, cỡ theo đơn vị thiết kế (đã nhân 1 / MS_ART_S). */
function msSp(name) {
    var f = msFrame(name);
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    sp.setScale(1 / MS_ART_S);
    return sp;
}

/** Sprite co ĐỀU cho cao đúng h (đơn vị thiết kế). */
function msSpH(name, h) {
    var sp = msSp(name), cs = sp.getContentSize();
    if (cs.height > 0) sp.setScale(h / cs.height);
    return sp;
}

/** Sprite kéo đúng w x h (đơn vị thiết kế) — chỉ dùng cho mảnh tool đã dựng sẵn đúng tỉ lệ. */
function msSpFit(name, w, h) {
    var sp = msSp(name), cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(w / cs.width, h / cs.height);
    return sp;
}

/** Khung Scale9 cỡ w x h (đơn vị thiết kế), chừa cap px ảnh mỗi góc. Dựng MỘT lần, không đổi cỡ mỗi khung. */
function msNine(name, w, h, cap) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
           : (cc.Scale9Sprite || null);
    var f = msFrame(name);
    if (!S9 || !f) return msSpFit(name, w, h);
    var r = f.getOriginalSize();
    var c = Math.min(cap, Math.floor(r.width / 2) - 1, Math.floor(r.height / 2) - 1);
    var n = new S9(f);
    n.setCapInsets(cc.rect(c, c, Math.max(1, r.width - 2 * c), Math.max(1, r.height - 2 * c)));
    n.setContentSize(cc.size(w * MS_ART_S, h * MS_ART_S));
    n.setScale(1 / MS_ART_S);
    return n;
}

/** Nền phủ kín màn (co theo cạnh thiếu, cắt phần thừa), tâm giữa màn. */
function msBgSprite(file, W, H) {
    var sp = new cc.Sprite(file);
    var cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(Math.max(W / cs.width, H / cs.height));
    sp.setPosition(W / 2, H / 2);
    return sp;
}

/**
 * Chữ Rubik Bold. `out` = bề dày viền tối (0 = không viền) — chữ kem trên nền gỗ / hầm tối như mockup.
 * Viền đặt bằng enableOutline của Label; máy nào thiếu thì còn chữ trơn chứ không ném lỗi.
 */
function msText(str, size, col, out) {
    var l = new ccui.Text(str, MS_SKIN_FONT, size);
    l.setAnchorPoint(cc.p(0.5, 0.5));
    l.setColor(msc(col));
    if (out) {
        try { l.enableOutline(msc(MS_SK.outline), out); } catch (e) {}
    }
    return l;
}

/** Rung nhẹ khi cắm / gỡ cờ. cc.Device.vibrate nhận GIÂY; máy / bản engine nào không có thì thôi. */
function msBuzz(sec) {
    if (typeof cc === 'undefined' || !cc.Device || typeof cc.Device.vibrate !== 'function') return;
    try { cc.Device.vibrate(sec); } catch (e) {}
}

/**
 * Chỗ đặt chấm mìn trên bàn mini của thẻ sảnh: cùng thuật toán + hạt giống với msDrawMiniBoard cũ (Fisher-Yates trên
 * LCG cố định) để hình mỗi cấp không đổi giữa các lần dựng sảnh. Trả mảng chỉ số ô (r * cols + c).
 */
function msMiniMines(rows, cols, mines, seed) {
    var n = rows * cols, order = [], i, j, tmp;
    for (i = 0; i < n; i++) order.push(i);
    var st = ((seed || 0) * 7919 + rows * 733 + cols * 97 + mines * 31 + 12345) | 0;
    for (i = n - 1; i > 0; i--) {
        st = (st * 1103515245 + 12345) | 0;
        j = ((st >>> 16) % (i + 1));
        tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    return order.slice(0, Math.min(mines, n));
}

/**
 * Hộp thoại gỗ dùng chung cho popup rời game / hồi sinh / kết ván (thay Popups.js: popup chung chỉ đổi được màu, không
 * khoác được khung gỗ). Giữ nguyên các chốt đắt giá của Popups.js: nuốt hết chạm, cửa sổ điếc `deaf` giây đầu.
 *
 * opt = { title, titleCol, titleFx, sub, subAt, note, buttons: [{ text, kind: 'gold' | 'wood', icon, cb }], deaf,
 *         onOutside, pop }
 * icon = frame atlas đứng trước chữ (WATCH: 'i_video'). Trả { node, close(now) }. Nút chạm lúc NHẢ tay (trượt ra khỏi nút
 * là huỷ), giống mọi nút khác của game.
 *
 * Khung, chữ, nút là con của MỘT khối `box` tâm màn: lúc mở cả khối bung cùng nhau, lớp phủ tối mờ dần vào (anh 05/11
 * "popup cảm giác chỉ nền zoom, button hiện sẵn" — bản trước chỉ phóng khung, chữ + nút gắn thẳng vào node nên hiện sẵn).
 *
 * Hoạt cảnh (anh 05/11 "mở popup chưa có hiệu ứng ... wow", nhịp ở MS_FX):
 *  - khối (khung + tiêu đề + nút) bung CÙNG NHAU 0,55 -> 1,04 -> 1; khối đáp xong thì nội dung chính — dòng số, ghi chú
 *    phần thưởng — nảy lên SO LE;
 *  - `subAt(k)` (k 0..1, subAt(1) = sub): số trong dòng phụ đếm lên (TIME, CLEARED %);
 *  - `titleFx` (chạy lúc khối đáp): 'burst' tiêu đề nhấn nhịp + tia sao (thắng), 'record' thêm sao lấp lánh hai đầu
 *    (kỷ lục), 'wobble' tiêu đề phồng to rồi lắc (BOOM!), 'glint' sao lấp lánh nhẹ hai đầu (LEAVE GAME?); ghi chú
 *    (UNLOCKED!) có tia sao riêng;
 *  - đinh tán bốn góc khung lóe sao lần lượt; nút vàng (hành động chính) thở; icon trên nút lắc nhẹ từng nhịp;
 *  - close(): rút nhanh về 0,85 + mờ rồi mới gỡ — trong lúc rút vẫn nuốt chạm, không nút nào nhận nữa. close(true) gỡ
 *    ngay. Director đang dừng thì action đứng im, nên khi đó cũng gỡ ngay.
 * Vùng chạm của nút tính từ toạ độ CUỐI (rects), không phụ thuộc nút đã nảy xong hay chưa.
 * opt.pop === false: không hoạt cảnh gì (hiện ngay, đóng ngay) — để dành cho popup nào phải mở lúc director dừng.
 */
var MS_BTN_ICON_H = 30;          // cao icon trên nút hộp thoại (nút 168 x 56)

function msDialog(layer, opt) {
    var W = layer._W, H = layer._H, FX = MS_FX;
    var anim = (opt.pop !== false);
    var node = new cc.Node();
    layer.addChild(node, 200);

    var scrim = new cc.LayerColor(cc.color(10, 5, 0, FX.scrimA), W, H);
    node.addChild(scrim, 0);
    var box = new cc.Node();
    box.setPosition(W / 2, H / 2);
    box.setCascadeOpacityEnabled(true);   // đóng: mờ cả khối (holder / inner của nút cũng bật, xem dưới)
    node.addChild(box, 1);
    var ox = W / 2, oy = H / 2;           // toạ độ màn -> toạ độ trong box

    var btns = opt.buttons || [];
    var bw = 168, bh = 56, bgap = 26;
    var pw = Math.max(380, btns.length * bw + (btns.length - 1) * bgap + 70);
    pw = Math.min(pw, W - 40);
    var ph = opt.note ? 262 : 232;
    var px = (W - pw) / 2, py = (H - ph) / 2;

    var panel = msNine('card_n', pw, ph, 60);
    panel.setPosition(0, 0);
    box.addChild(panel, 1);

    // Khối đáp lúc `land` (giây kể từ lúc mở); dòng số rồi ghi chú nảy lên so le từ đó.
    var land = FX.dlgUp + FX.dlgBack, at = land, gap = FX.dlgItemGap;

    var t = msText(opt.title, 38, opt.titleCol || MS_SK.gold, 3);
    var ty = py + ph - 56 - oy;
    t.setPosition(0, ty);
    box.addChild(t, 2);

    var s = null, sAt = 0;
    if (opt.sub) {
        s = msText(opt.sub, 18, MS_SK.stat, 2);
        s.setPosition(0, py + ph - 100 - oy);
        box.addChild(s, 2);
        sAt = at;
        at += gap;
    }
    var nt = null, nAt = 0;
    if (opt.note) {
        nt = msText(opt.note, 20, MS_SK.gold, 2);
        nt.setPosition(0, py + ph - 132 - oy);
        box.addChild(nt, 2);
        nAt = at;
        at += gap;
    }

    var rects = [], i;
    var total = btns.length * bw + (btns.length - 1) * bgap;
    var bx0 = W / 2 - total / 2, by = py + 34;
    for (i = 0; i < btns.length; i++) {
        var b = btns[i], cx = bx0 + i * (bw + bgap) + bw / 2, cy = by + bh / 2;
        // holder: lún khi bị đè (press). inner: nảy hiện + thở — tách hai node để press không cắt ngang hoạt cảnh.
        var holder = new cc.Node();
        holder.setPosition(cx - ox, cy - oy);
        holder.setCascadeOpacityEnabled(true);
        box.addChild(holder, 2);
        var inner = new cc.Node();
        inner.setCascadeOpacityEnabled(true);
        holder.addChild(inner, 0);
        var face = (b.kind === 'gold') ? msSpFit('btn_play', bw, bh) : msNine('chip', bw, bh, 30);
        inner.addChild(face, 0);
        var lb = msText(b.text, 22, b.kind === 'gold' ? MS_SK.playInk : MS_SK.cream, b.kind === 'gold' ? 0 : 2);
        lb.setPosition(0, 1);
        inner.addChild(lb, 1);
        var ic = null;
        if (b.icon) {
            // icon + khe 8 + chữ căn giữa mặt nút như một cụm
            ic = msSpH(b.icon, MS_BTN_ICON_H);
            var iw = ic.getContentSize().width * ic.getScaleX();
            var lw = lb.getContentSize().width, gx = -(iw + 8 + lw) / 2;
            ic.setPosition(gx + iw / 2, 1);
            lb.setPosition(gx + iw + 8 + lw / 2, 1);
            inner.addChild(ic, 1);
        }
        rects.push({ x: cx - bw / 2, y: by, w: bw, h: bh, holder: holder, cb: b.cb });
        if (anim) {
            // Nút bung cùng khối (anh 05/11: "button hiện sẵn" là lỗi); nút vàng = hành động chính thì thở sau đó.
            if (b.kind === 'gold') msBreathe(inner, land + 0.3);
            if (ic) msDlgWiggle(ic, land + 0.5);
        }
    }

    if (anim) {
        box.setScale(FX.dlgFrom);
        box.runAction(cc.sequence(
            cc.scaleTo(FX.dlgUp, FX.dlgOver).easing(cc.easeOut(2)),
            cc.scaleTo(FX.dlgBack, 1).easing(cc.easeSineInOut())));
        scrim.setOpacity(0);
        scrim.runAction(cc.fadeTo(FX.scrimIn, FX.scrimA));

        var fx = opt.titleFx;
        if (fx === 'wobble') {
            // BOOM!: tiêu đề phồng to rồi lắc như vừa trúng nổ — không tia sao (thua thì không pháo hoa).
            t.runAction(cc.sequence(cc.delayTime(land),
                cc.scaleTo(0.08, 1.25).easing(cc.easeOut(2)), cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
            t.runAction(cc.sequence(cc.delayTime(land + 0.06),
                cc.rotateTo(0.06, -7), cc.rotateTo(0.08, 6), cc.rotateTo(0.08, -3), cc.rotateTo(0.06, 0)));
        } else if (fx === 'burst' || fx === 'record') {
            t.runAction(cc.sequence(cc.delayTime(land),
                cc.scaleTo(0.10, 1.12).easing(cc.easeOut(2)), cc.scaleTo(0.14, 1).easing(cc.easeSineInOut())));
            msSparkBurst(box, 0, ty, 10, 130, 24, land + 0.04, 4);
        }
        // Bề ngang tiêu đề đo theo chữ thật, có đường lui khi font chưa nạp xong (JSB trả 0).
        var tw = t.getContentSize().width;
        if (!(tw > 0)) tw = opt.title.length * 38 * 0.6;
        if (fx === 'record' || fx === 'glint') {
            var sx = tw / 2 + 24;
            msTwinkle(box, -sx, ty + 8, 24, land + 0.2, 1.8, 4);
            msTwinkle(box, sx, ty - 6, 20, land + 1.0, 1.8, 4);
        }
        if (s) {
            msPopIn(s, sAt);
            if (opt.subAt) msCountUp(s, opt.subAt, sAt + 0.05, FX.countT);
        }
        if (nt) {
            msPopIn(nt, nAt);
            msSparkBurst(box, 0, py + ph - 132 - oy, 8, 110, 18, nAt + 0.08, 4);
        }
        // Đinh tán bốn góc khung (card_n: tâm đinh cách góc 15 x 12,2 đơn vị) lóe sao lần lượt theo vòng.
        var rx = pw / 2 - 15, ry = ph / 2 - 12.2, rv = [[-rx, ry], [rx, ry], [rx, -ry], [-rx, -ry]];
        for (i = 0; i < 4; i++) msTwinkle(box, rv[i][0], rv[i][1], 20, 0.35 + i * FX.rivetT / 4, FX.rivetT, 3);
    }

    var closed = false, down = -1;
    var deafUntil = Date.now() + Math.round((opt.deaf || 0) * 1000);
    function hit(p) {
        for (var k = 0; k < rects.length; k++) {
            var r = rects[k];
            if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return k;
        }
        return -1;
    }
    function press(k) {
        if (down >= 0) rects[down].holder.setScale(1);
        down = k;
        if (k >= 0) rects[k].holder.setScale(0.95);
    }
    var api = {
        node: node,
        close: function (now) {
            if (closed) return;
            closed = true;
            var paused = cc.director.isPaused && cc.director.isPaused();
            if (now || !anim || paused || !node.isRunning()) { node.removeFromParent(true); return; }
            // Rút: cả khối co về dlgOutK + mờ, phủ tối mờ theo, rồi gỡ. Listener còn tới lúc gỡ và nuốt chạm (closed).
            box.stopAllActions();
            scrim.stopAllActions();
            box.runAction(cc.spawn(cc.scaleTo(FX.dlgOut, box.getScale() * FX.dlgOutK).easing(cc.easeIn(2)),
                                   cc.fadeTo(FX.dlgOut, 0)));
            scrim.runAction(cc.fadeTo(FX.dlgOut, 0));
            node.runAction(cc.sequence(cc.delayTime(FX.dlgOut + 0.02), cc.removeSelf()));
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
            var p = touch.getLocation(), k = down;
            press(-1);
            if (k >= 0 && hit(p) === k) {
                MinesweeperSound.click();
                if (rects[k].cb) rects[k].cb(api);
                return;
            }
            if (opt.onOutside && (p.x < px || p.x > px + pw || p.y < py || p.y > py + ph)) opt.onOutside(api);
        },
        onTouchCancelled: function () { if (!closed) press(-1); }
    }, node);
    return api;
}

/** Icon trên nút hộp thoại (máy quay WATCH) lắc nhẹ mỗi ~2 s từ giây `at` — gợi "bấm vào đây có quà". */
function msDlgWiggle(ic, at) {
    ic.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
        ic.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(0.07, -12), cc.rotateTo(0.09, 10), cc.rotateTo(0.08, -5), cc.rotateTo(0.06, 0),
            cc.delayTime(1.7))));
    })));
}

/**
 * Popup rời game (thay _showExitPopup của Popups.js cho Minesweeper, anh dặn 31/10 "nhớ làm cả popup leave game").
 * YES về danh sách game; NO / chạm ngoài hộp / back cứng lần hai thì đóng.
 *
 * KHÔNG pause director nữa (05/11). Bản chung Popups.js pause vì nó bật GIỮA VÁN; hộp này chỉ mở ở SẢNH (nút back +
 * back cứng của MinesweeperLobby — trong bàn chơi back chỉ về sảnh, không hỏi), mà sảnh không có vòng update nào cần
 * đóng băng. Pause thì mọi action đứng im: hộp hiện cứng không nảy, sao lấp lánh chết — đúng cái anh chê. Hộp vẫn nuốt
 * hết chạm (listener swallow, z 200 trên sảnh). Nhạc vì thế chạy tiếp dưới hộp: scheduler không dừng nên bộ lặp nhạc
 * (_mTick) vẫn nối, KHÔNG cần MinesweeperSound.hold. Lỡ có đường nào mở hộp lúc director đang dừng thì msDialog.close
 * tự gỡ ngay (không kẹt node rút dở).
 */
function msLeavePopup(layer) {
    // Đang mở mà gọi lại (back cứng lần hai) thì đóng hộp, như NO.
    if (layer._msLeave) { layer._msLeave.close(); layer._msLeave = null; return; }
    layer._msLeave = msDialog(layer, {
        title: 'LEAVE GAME?',
        titleFx: 'glint',
        sub: 'BACK TO THE GAME LIST',
        buttons: [
            { text: 'YES', kind: 'wood', cb: function () {
                GameUtils.backToMainScene();
            } },
            { text: 'NO', kind: 'gold', cb: function (d) {
                d.close(); layer._msLeave = null;
            } }
        ],
        onOutside: function (d) { d.close(); layer._msLeave = null; }
    });
}

/** Popup hồi sinh (thay _showRevivePopup): cùng chốt điếc 0,5 s, không pause director (setTimeout của quảng cáo). */
function msRevivePopup(layer, onYes, onNo) {
    var answered = false;
    msDialog(layer, {
        title: 'CONTINUE?',
        sub: 'WATCH A VIDEO TO REVIVE',
        deaf: 0.5,
        buttons: [
            { text: 'WATCH', kind: 'gold', icon: 'i_video', cb: function (d) {
                if (answered) return; answered = true; d.close(); onYes();
            } },
            { text: 'GIVE UP', kind: 'wood', cb: function (d) {
                if (answered) return; answered = true; d.close(); onNo();
            } }
        ]
    });
}

/** Tên frame ô / dấu, và khoá trạng thái dựng SẴN (_drawBoard so khoá mỗi khung — không được ghép chuỗi ở đó). */
var MS_CLOSED_F = ['c_closed1', 'c_closed2', 'c_closed3'];
var MS_OPEN_F   = ['c_open1', 'c_open2'];
var MS_MARK_F   = [null, 'i_flag', 'i_tnt', 'i_wrong'];     // 1 cờ, 2 TNT lộ ra, 3 cờ cắm sai
var MS_MARK_K   = [0, 0.72, 0.82, 0.76];                    // cao dấu theo cỡ ô
var MS_KEY_OF   = (function () {
    var f = ['c_closed1', 'c_closed2', 'c_closed3', 'c_open1', 'c_open2', 'c_press', 'c_boom'], o = {}, i, k;
    for (i = 0; i < f.length; i++) {
        o[f[i]] = [];
        for (k = 0; k < 4; k++) o[f[i]].push(f[i] + '|' + k);
    }
    return o;
})();
