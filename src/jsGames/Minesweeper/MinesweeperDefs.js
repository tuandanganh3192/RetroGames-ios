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
 * dựng cc.color ngay lúc vẽ. Nhóm hàm VẼ ở cuối file tất nhiên có gọi cc.p/cc.color,
 * nhưng chúng chỉ chạy lúc vẽ chứ không chạy lúc nạp.
 */

// ── Font ────────────────────────────────────────────────────────────
/**
 * font_helve.ttf, KHÔNG phải res.FONT_GAME (font_8bit).
 *
 * Yêu cầu là "tông màu sáng, hiện đại", mà font điểm ảnh 8-bit thì dựng lại đúng cái
 * máy arcade thập niên 80 — chọi thẳng với ý đó. Và phải là font nằm SẴN TRONG APK:
 * phần Minesweeper trong cdn-parts.json chỉ khai `files` (6 file .js), không có `extra`
 * — tức là chẳng file res nào đi kèm khi tải về. (Nó CÓ `cloud: true`, nhưng cloud chỉ
 * nói "mã nguồn đi qua CDN"; res chỉ theo nếu khai `extra`.) res/fonts/ thì được nướng
 * vào APK sẵn. Đây cũng là font 2048 dùng, vì đúng một lý do ấy.
 *
 * Kéo theo: canh chữ bằng setPosition thẳng, KHÔNG cộng bù quang học 20% của font
 * 8-bit (UIUtils.setOpticalCenter tự bỏ phần bù khi truyền font khác res.FONT_GAME).
 */
var MS_FONT = 'res/fonts/font_helve.ttf';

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

/**
 * Màu chữ số 1..8.
 *
 * Giữ ĐÚNG thứ tự ý nghĩa của bản gốc (1 xanh dương, 2 xanh lá, 3 đỏ) vì đó là thứ
 * người chơi dò mìn lâu năm đọc bằng phản xạ, không đọc bằng mắt. Chỉ đổi sắc độ
 * sang bộ màu bão hoà cao của giao diện phẳng để nằm được trên nền ô gần trắng.
 */
var MS_NUM = [
    null,
    [ 37,  99, 235],   // 1
    [ 22, 163,  74],   // 2
    [220,  38,  38],   // 3
    [124,  58, 237],   // 4
    [234,  88,  12],   // 5
    [  8, 145, 178],   // 6
    [ 51,  65,  85],   // 7
    [124, 137, 156]    // 8
];

// ══ HÌNH HỌC ════════════════════════════════════════════════════════
//
// Khung thiết kế: 800x500 SHOW_ALL/FIXED_HEIGHT (xem GUIs.runJSGameScene, nhánh
// !portrait). CHIỀU CAO ghim 500, bề NGANG dôi theo tỉ lệ máy:
//      16:9  -> W ≈ 889      20:9 -> W ≈ 1111      4:3 (tablet) -> W ≈ 667
// Nên KHÔNG có toạ độ nào dưới đây gõ theo số 800.

var MS_PAD  = 14;   // lề ngoài
var MS_TOP  = 64;   // dải HUD trên cùng
var MS_GAP  = 14;   // khe giữa bàn và cột nút bên phải

/**
 * Khoảng THỞ ở đáy, cộng thêm vào lề dưới.
 *
 * Bản trước cho bàn ăn hết chỗ trống giữa HUD và banner, nên hàng ô dưới cùng dừng
 * đúng 14 đơn vị trên mép banner — nhìn ra là bàn cờ bị "rơi" xuống đáy màn, và ngón
 * cái đặt ở mép dưới máy che luôn hàng đó. Cộng với MS_PAD thì đáy bàn nay cách banner
 * 40 đơn vị, đủ để mắt đọc ra bàn cờ là một khối rời nằm giữa màn.
 *
 * 26 chứ không phải nhiều hơn: mỗi đơn vị chừa ra ở đây là một đơn vị lấy khỏi cỡ ô.
 * 26 làm ô EASY 55 -> 51 và ô EXPERT 37 -> 34 (khoảng 24dp) — bàn nhỏ đi thấy rõ, mà
 * cấp EXPERT vẫn còn bấm được nhờ hai lớp chống bấm nhầm đã có (chốt lúc NHẢ tay, và
 * trượt để sửa ô — xem MinesweeperGameLayer._onMove). Chừa 40-50 đơn vị thì cấp EXPERT
 * tụt xuống dưới 22dp và bắt đầu bấm đâu trúng đó.
 *
 * Nó cộng vào cả hai vế: trừ khỏi chiều cao dùng để tính cỡ ô, VÀ đẩy đáy bàn lên.
 */
var MS_BOTGAP = 26;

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
 *  2. CẢ CỤM (bàn + cột nút) CĂN GIỮA, không phải bàn căn giữa rồi nhét nút vào mép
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
    var d = MS_DIFF[diffIdx] || MS_DIFF[0];

    var availH = H - MS_TOP - bot - MS_PAD * 2 - MS_BOTGAP;
    // Cột nút co theo bề ngang máy nhưng bị kẹp hai đầu: dưới 88 thì nút chế độ bé
    // hơn cả một ô bàn cờ (vô lý — nó là nút bấm nhiều nhất màn này), trên 126 thì
    // nó ăn mất chỗ đáng ra dành cho bàn.
    var sp = Math.round(Math.min(126, Math.max(88, W * 0.115)));
    var availW = W - MS_PAD * 2 - sp - MS_GAP;

    var cell = Math.floor(Math.min(availH / d.rows, availW / d.cols));
    if (cell < 20) cell = 20;

    var boardW = cell * d.cols;
    var boardH = cell * d.rows;

    var total = boardW + MS_GAP + sp;
    var bx = Math.round((W - total) / 2);
    if (bx < MS_PAD) bx = MS_PAD;

    var by = Math.round(bot + MS_PAD + MS_BOTGAP + (availH - boardH) / 2);
    if (by < bot + MS_BOTGAP) by = bot + MS_BOTGAP;

    // MỘT nút chế độ duy nhất (FLAG bật/tắt), canh giữa theo chiều cao bàn. Trước đây
    // có hai nút xếp dọc (DIG ở trên, FLAG ở dưới) và chúng phải chia nhau chiều cao
    // bàn; còn một nút thì nó được ăn nguyên bề rộng cột và cao thoải mái hơn — vừa
    // đúng ý, vì đây là nút duy nhất còn lại của cột này.
    var btn = Math.min(sp, Math.floor(boardH * 0.46));
    if (btn < 56) btn = 56;
    if (btn > boardH) btn = boardH;

    return {
        diff:   diffIdx,
        rows:   d.rows,
        cols:   d.cols,
        mines:  d.mines,
        cell:   cell,
        bx:     bx,
        by:     by,
        boardW: boardW,
        boardH: boardH,
        // Bo góc ô theo cỡ ô chứ không phải hằng số: cỡ ô chạy từ 55 (EASY trên máy
        // 16:9) xuống 33 (EXPERT trên tablet 4:3), nên một bán kính cố định 6 là bo
        // nhẹ đúng ý ở đầu này của thang mà thành viên thuốc ở đầu kia.
        rCell:  Math.max(3, Math.round(cell * 0.13)),
        panelX: bx + boardW + MS_GAP,
        panelW: sp,
        btn:    btn,
        // y của đáy nút FLAG — nút chế độ DUY NHẤT của màn chơi.
        btnY:   Math.round(by + boardH / 2 - btn / 2),
        topY:   H - MS_TOP,
        bot:    bot
    };
}

/** x của mép TRÁI ô, toạ độ cocos. */
function msCellX(m, col) { return m.bx + col * m.cell; }

/**
 * y của mép DƯỚI ô, toạ độ cocos.
 *
 * row 0 là hàng TRÊN CÙNG — ngược chiều với y của cocos, nên phải lật. Chọn hướng
 * này vì grid[row][col] đọc từ trên xuống đúng như nhìn màn hình, mà dò mìn thì cả
 * ngày ngồi đối chiếu "ô này với ô ngay trên nó"; để row 0 ở dưới là mỗi lần gỡ lỗi
 * lại phải lật ngược trong đầu. Đây là chỗ DUY NHẤT biết phép lật đó.
 */
function msCellY(m, row) { return m.by + (m.rows - 1 - row) * m.cell; }

/** Toạ độ chạm -> {row, col}, hoặc null nếu ngoài bàn. */
function msPointToCell(m, x, y) {
    var col = Math.floor((x - m.bx) / m.cell);
    var row = m.rows - 1 - Math.floor((y - m.by) / m.cell);
    if (col < 0 || col >= m.cols) return null;
    if (row < 0 || row >= m.rows) return null;
    return { row: row, col: col };
}

/** Cỡ chữ số trên ô. 0.5 là mức chữ còn thoáng trong ô mà vẫn đọc được ở ô 38. */
function msNumSize(cell) { return Math.max(11, Math.round(cell * 0.5)); }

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

var MS_CLEAR = null;   // dựng lười: cc.color chưa chắc có lúc nạp file
function msClear() {
    if (!MS_CLEAR) MS_CLEAR = cc.color(0, 0, 0, 0);
    return MS_CLEAR;
}

/**
 * drawSegment có KIỂM TRA. Mọi chỗ vẽ đoạn thẳng của game này phải đi qua đây.
 *
 * Ràng buộc JSB của drawSegment từ chối NaN — cả toạ độ lẫn bề dày (nó gọi
 * !std::isnan trên cả ba). Từ chối nghĩa là NÉM lỗi, mà lỗi ném ra giữa ctor thì
 * cả màn chơi không dựng được: người chơi bấm PLAY, nút lún xuống, rồi không có
 * gì xảy ra nữa. Bản release không hiện lỗi nào ra màn hình — dấu vết duy nhất là
 * một dòng "Error processing arguments" trong logcat, không kèm tên hàm JS nào.
 *
 * Nên: chặn ở đây, bỏ qua đúng nét bị hỏng, và ghi tên chỗ gọi ra log. Mất một nét
 * vẽ thì méo một cái icon; ném lỗi thì mất cả màn chơi.
 */
function msSeg(dn, p1, p2, th, col, tag) {
    if (!isFinite(p1.x) || !isFinite(p1.y) ||
        !isFinite(p2.x) || !isFinite(p2.y) || !isFinite(th) ||
        !col || typeof col !== 'object') {
        cc.log('MSTRACE seg hong ' + tag + ' p1=' + p1.x + ',' + p1.y +
               ' p2=' + p2.x + ',' + p2.y + ' th=' + th + ' col=' + col);
        return;
    }
    dn.drawSegment(p1, p2, th, col);
}

/**
 * Đỉnh của một chữ nhật bo góc.
 *
 * cc.DrawNode không có sẵn. Dựng đa giác LỒI (bo bằng bốn cung phần tư nên luôn lồi)
 * rồi tô đặc bằng drawPoly.
 *
 * drawPoly chứ KHÔNG drawSolidPoly: bản dựng JSB của engine này KHÔNG bind
 * drawSolidPoly — gọi vào là ném TypeError mỗi khung hình, và bản release nuốt im
 * (Two Cars đã mất sạch hình xe vì đúng lỗi này). Chữ ký đúng là
 * drawPoly(points, fillColor, borderWidth, borderColor).
 *
 * 4 đoạn mỗi góc, không phải 5 như 2048: bàn EXPERT có 144 ô và mỗi ô vẽ tới hai
 * khối bo góc (thân + dải sáng), tức là 288 lượt mỗi khung hình.
 */
function msRoundPts(x, y, w, h, r) {
    if (r > h / 2) r = h / 2;
    if (r > w / 2) r = w / 2;
    if (r < 0) r = 0;
    var pts = [], seg = 4, i, j;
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

/** Khối bo góc ĐẶC. `col` là mảng [r,g,b(,a)]. */
function msFillRound(dn, x, y, w, h, r, col, alpha) {
    dn.drawPoly(msRoundPts(x, y, w, h, r), msc(col, alpha), 0, msClear());
}

/** Chữ nhật đặc, không bo góc. */
function msFillRect(dn, x, y, w, h, col, alpha) {
    dn.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                msc(col, alpha), 0, msClear());
}

/** Viền bo góc, không ruột. Rộng <= 0 thì không vẽ gì. */
function msStrokeRound(dn, x, y, w, h, r, col, wide) {
    if (!(wide > 0)) return;
    dn.drawPoly(msRoundPts(x, y, w, h, r), msClear(), wide, msc(col));
}

/**
 * LÁ CỜ. (x,y,w,h) là ô vuông chứa nó.
 *
 * Ba mảnh LỒI rời nhau (cột cờ, tam giác vải, đế), không phải một hình. Cả hình lá
 * cờ gộp lại là đa giác LÕM, mà drawPoly tô đa giác bằng quạt tam giác từ đỉnh đầu
 * — hình lõm sẽ bị trám thừa vào chỗ nách giữa vải và cột.
 *
 * Bản cũ vẽ vải bằng cách xếp chồng hàng chục chữ nhật cao 1 điểm để giả tam giác:
 * đúng ba mươi lệnh vẽ cho một lá cờ, nhân với số cờ trên bàn, mỗi khung hình. Ở đây
 * là một drawPoly ba đỉnh.
 */
function msDrawFlag(dn, x, y, w, h) {
    var poleW = Math.max(2, Math.round(w * 0.085));
    var poleX = x + Math.round(w * 0.44);
    var poleB = y + Math.round(h * 0.22);
    var poleT = y + Math.round(h * 0.80);
    msFillRect(dn, poleX, poleB, poleW, poleT - poleB, MS_C.flagPole);

    var fw = w * 0.34, fh = h * 0.30;
    dn.drawPoly([cc.p(poleX, poleT),
                 cc.p(poleX, poleT - fh * 1.55),
                 cc.p(poleX - fw, poleT - fh * 0.78)],
                msc(MS_C.flag), 0, msClear());

    var baseW = Math.round(w * 0.46);
    msFillRound(dn, x + Math.round((w - baseW) / 2), poleB - Math.round(h * 0.04),
                baseW, Math.max(2, Math.round(h * 0.075)),
                Math.max(1, Math.round(h * 0.035)), MS_C.flagPole);
}

/**
 * QUẢ MÌN.
 *
 * ══ VÌ SAO VẼ LẠI ══════════════════════════════════════════════════════════
 *
 * Bản trước là một đĩa tròn đen với 8 cái GAI ĐỀU BỀ DÀY vẽ bằng drawSegment. Ba chỗ
 * xấu, và đều là chuyện hình dạng chứ không phải sở thích:
 *   - gai bề dày đều là một cái QUE, mà mìn đồ hoạ ở mọi nơi (cả bản Windows gốc lẫn
 *     emoji 💣) đều có gai NHỌN DẦN. Que thì đọc ra thành một bánh răng.
 *   - drawSegment ở JSB bo tròn hai đầu, nên đầu gai còn có một cái chỏm tròn — càng
 *     giống bánh răng.
 *   - không có gì nói đó là quả bom chứ không phải một hình tròn có gai. Cái nói ra
 *     điều đó, chỉ bằng vài nét, là NGÒI và TIA LỬA.
 *
 * Bản này:
 *   - 8 gai là TAM GIÁC thon (đáy rộng ở thân, chụm về mũi) — mỗi gai một drawPoly ba
 *     đỉnh, tam giác thì luôn LỒI nên drawPoly tô đúng.
 *   - thân là hai đĩa: đĩa đen chính, và một đĩa mờ nhạt hơn lệch lên trên-trái làm
 *     mặt sáng. Không dùng gradient (DrawNode không có), hai đĩa lồng nhau là cách rẻ
 *     nhất tạo cảm giác khối cầu.
 *   - ngòi cong bằng ba đoạn nối tiếp, thon dần, kết thúc bằng chấm lửa vàng-đỏ.
 *
 * Hàm này chỉ chạy khi bàn LỘ mìn (thua hoặc thắng), không chạy mỗi khung hình.
 */
function msDrawMine(dn, x, y, w, h) {
    var cx = x + w / 2, cy = y + h / 2 - Math.min(w, h) * 0.04;
    var r  = Math.max(3, Math.min(w, h) * 0.25);
    var C  = msc(MS_C.mine);
    var a, ang, ca, sa, px, py;

    // ── 8 gai tam giác ──
    // Đáy gai rộng r*0.30 nằm ngay trên viền thân, mũi vươn tới r*1.80. Tỉ lệ
    // mũi/đáy chừng 1:0.3 là cái mắt đọc ra "nhọn" mà vẫn còn đủ dày để thấy ở cỡ ô
    // nhỏ nhất (ô 33 -> gai dài chừng 8 đơn vị).
    for (a = 0; a < 8; a++) {
        ang = a * Math.PI / 4 + Math.PI / 8;
        ca = Math.cos(ang); sa = Math.sin(ang);
        px = -sa * r * 0.30; py = ca * r * 0.30;   // vector vuông góc, nửa bề rộng đáy
        dn.drawPoly([cc.p(cx + ca * r * 0.72 + px, cy + sa * r * 0.72 + py),
                     cc.p(cx + ca * r * 0.72 - px, cy + sa * r * 0.72 - py),
                     cc.p(cx + ca * r * 1.80,      cy + sa * r * 1.80)],
                    C, 0, msClear());
    }

    // ── Thân ──
    dn.drawSolidCircle(cc.p(cx, cy), r, 0, 18, C);
    // Mặt sáng: đĩa xám lệch lên trên-trái, bán kính 0.62 nên nó không chạm viền dưới
    // — chạm viền là mất luôn cảm giác khối.
    dn.drawSolidCircle(cc.p(cx - r * 0.22, cy + r * 0.22), r * 0.62, 0, 14,
                       msc(MS_C.mineShine, 70));
    // Chấm loé: nhỏ, sáng hẳn, lệch xa tâm hơn mặt sáng.
    dn.drawSolidCircle(cc.p(cx - r * 0.34, cy + r * 0.34), Math.max(1, r * 0.20), 0, 10,
                       msc(MS_C.white, 210));

    // ── Ngòi + tia lửa ──
    var th = Math.max(1, r * 0.20);
    var f0 = cc.p(cx + r * 0.52, cy + r * 0.72);
    var f1 = cc.p(cx + r * 0.98, cy + r * 1.24);
    var f2 = cc.p(cx + r * 1.52, cy + r * 1.18);
    msSeg(dn, f0, f1, th, msc(MS_C.flagPole), 'fuse-1');
    msSeg(dn, f1, f2, th * 0.82, msc(MS_C.flagPole), 'fuse-2');
    dn.drawSolidCircle(f2, Math.max(1.2, r * 0.34), 0, 10, msc(MS_C.gold));
    dn.drawSolidCircle(f2, Math.max(1, r * 0.17), 0, 8, msc(MS_C.white, 235));
}

/**
 * Đồng hồ nhỏ cho chip TIME: một vành tròn + hai kim.
 *
 * Vành vẽ bằng drawCircle (đường tròn rỗng) chứ không phải hai đĩa lồng nhau: đĩa
 * lồng đĩa thì đĩa trong phải trùng màu nền, mà chip này nằm trên nền trắng còn
 * bảng kết ván lại nền khác — sẽ có một cái đĩa sai màu ở một trong hai chỗ.
 */
function msDrawClock(dn, cx, cy, r, col) {
    var C = msc(col);
    /*
     * BẢY tham số, không phải sáu. jsb_cocos2d.js bọc lại cc.DrawNode nên chữ ký là
     * (center, radius, angle, segments, drawLineToCenter, lineWidth, color) — có
     * lineWidth chen vào TRƯỚC màu.
     *
     * Truyền màu vào ô thứ sáu thì màu rơi vào lineWidth, và dòng "lineWidth *= 0.5"
     * bên trong biến nó thành NaN. drawSegment từ chối NaN bằng cách NÉM lỗi, mà cú
     * ném đó nằm giữa ctor của màn chơi: bấm PLAY, nút lún xuống, rồi không có gì xảy
     * ra nữa — không màn hình đen, không thông báo, chỉ đứng im ở sảnh. Sky Shooter
     * cũng từng dính đúng chỗ này.
     */
    dn.drawCircle(cc.p(cx, cy), r, 0, 18, false, Math.max(1, r * 0.16), C);
    msSeg(dn, cc.p(cx, cy), cc.p(cx, cy + r * 0.58), Math.max(1, r * 0.16), C, 'clock-h');
    msSeg(dn, cc.p(cx, cy), cc.p(cx + r * 0.42, cy), Math.max(1, r * 0.16), C, 'clock-m');
}

/**
 * Icon "CẮM CỜ": một Ô BÀN CỜ có lá cờ cắm trên đó.
 *
 * Ô vuông bo góc là thứ người chơi vừa nhìn thấy hàng trăm cái trên bàn, nên nó tự
 * giải thích: nút này thao tác lên Ô. (Trước đây có một icon anh em — ô có mũi tên
 * chỉ xuống — cho nút DIG; nút đó đã bị bỏ, xem MinesweeperGameLayer._drawPanel.)
 *
 * Ô nền là thứ giữ cho lá cờ ĐỎ luôn nằm trên nền sáng — cờ đỏ đặt thẳng lên nền nút
 * xanh đậm lúc chế độ đang bật thì hai màu đánh nhau và mất hết hình dạng.
 */
function msDrawFlagIcon(dn, cx, cy, s, tileCol) {
    msFillRound(dn, cx - s / 2, cy - s / 2, s, s, Math.max(2, s * 0.18), tileCol);
    msDrawFlag(dn, cx - s / 2, cy - s / 2, s, s);
}

/**
 * Ổ KHOÁ. (cx,cy) là TÂM cả hình, `s` là chiều cao tổng.
 *
 * Thân là một khối bo góc đặc; quai là nửa vòng tròn vẽ bằng chuỗi drawSegment chứ
 * KHÔNG phải một đa giác — quai là hình chữ U, tức là hình LÕM, mà drawPoly quạt tam
 * giác từ đỉnh đầu nên nó sẽ trám đặc lòng chữ U và ta được một cái nấm.
 *
 * Lỗ khoá là một chấm tròn cùng màu nền thân. Truyền `holeCol` chứ không gõ cứng:
 * icon này nằm cả trên thẻ xám (sảnh) lẫn trên huy hiệu trắng (hiệu ứng mở khoá).
 */
function msDrawLock(dn, cx, cy, s, col, holeCol) {
    var bw = s * 0.74, bh = s * 0.55;
    var r  = s * 0.26, th = Math.max(1.6, s * 0.12);

    // Đặt ĐÁY THÂN theo tổng chiều cao thật (thân + quai) chứ không theo `s`: quai
    // nhô lên khỏi thân, nên lấy cy - s/2 làm đáy là cả hình lệch xuống dưới tâm chừng
    // một phần mười — nhìn thấy được khi ổ khoá nằm giữa một khung như thẻ cấp độ.
    var total = bh + r + th * 0.3;
    var by = cy - total / 2;
    msFillRound(dn, cx - bw / 2, by, bw, bh, Math.max(2, s * 0.12), col);

    var yc = by + bh - th * 0.2;
    var C  = msc(col), prev = null, i, a, p;
    for (i = 0; i <= 10; i++) {
        a = Math.PI * (i / 10);
        p = cc.p(cx - Math.cos(a) * r, yc + Math.sin(a) * r);
        if (prev) msSeg(dn, prev, p, th, C, 'lock-arc');
        prev = p;
    }

    // Lỗ khoá: chấm tròn + khe dọc bên dưới nó.
    var hc = holeCol || MS_C.panel;
    dn.drawSolidCircle(cc.p(cx, by + bh * 0.60), Math.max(1, s * 0.085), 0, 10, msc(hc));
    msFillRect(dn, cx - Math.max(1, s * 0.035), by + bh * 0.26,
               Math.max(2, s * 0.07), bh * 0.36, hc);
}

// Hàm msDrawSwitch (công tắc gạt viên thuốc + núm) từng nằm ở đây đã BỎ: nút FLAG là
// chỗ duy nhất gọi nó, và cái cần gạt ấy đã được thay bằng viền sáng quanh nút — xem
// MinesweeperGameLayer._drawPanel.

/** Mũi "<" của nút quay lại: hai đoạn thẳng dày. */
function msDrawChevron(dn, cx, cy, r, col) {
    var C = msc(col), th = Math.max(1.8, r * 0.26);
    msSeg(dn, cc.p(cx + r * 0.45, cy + r), cc.p(cx - r * 0.45, cy), th, C, 'chevron-1');
    msSeg(dn, cc.p(cx - r * 0.45, cy), cc.p(cx + r * 0.45, cy - r), th, C, 'chevron-2');
}

/**
 * Icon CHƠI LẠI: cung tròn + đầu mũi tên.
 *
 * Chuỗi drawSegment chứ không phải một đa giác vành khuyên: vành khuyên là hình LÕM
 * (có lỗ giữa), drawPoly sẽ trám luôn cái lỗ và ta được một cái đĩa đặc.
 */
function msDrawRestartIcon(dn, cx, cy, r, col) {
    var a0 = Math.PI * 0.35, a1 = Math.PI * 2.15;
    var steps = 16, th = Math.max(1.4, r * 0.19);
    var C = msc(col), prev = null, p, i, a;
    for (i = 0; i <= steps; i++) {
        a = a0 + (a1 - a0) * (i / steps);
        p = cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        if (prev) msSeg(dn, prev, p, th, C, 'restart');
        prev = p;
    }
    var ca = Math.cos(a1), sa = Math.sin(a1);
    var ex = cx + ca * r, ey = cy + sa * r;
    dn.drawPoly([cc.p(ex - sa * r * 0.62, ey + ca * r * 0.62),
                 cc.p(ex - ca * r * 0.52, ey - sa * r * 0.52),
                 cc.p(ex + ca * r * 0.52, ey + sa * r * 0.52)],
                C, 0, msClear());
}

/**
 * Bàn cờ THU NHỎ cho thẻ chọn cấp độ trong sảnh.
 *
 * Cùng lý do với g2DrawMiniBoard của 2048: "14x8, 24 mines" là ba con số, còn một
 * lưới 14 cột 8 hàng vẽ ra là một cảm giác. Người chưa chơi không suy được từ chữ
 * "EXPERT" rằng bàn đó rộng gấp mấy, nhìn bốn bức tranh cạnh nhau thì thấy ngay.
 *
 * @param mines  {số} chấm đỏ rải đều để gợi mật độ mìn; 0 thì không vẽ.
 * @param seed   {số} hạt giống chọn chỗ đặt mìn. Cùng seed -> CÙNG một hình, mãi mãi.
 */
function msDrawMiniBoard(dn, x, y, w, h, rows, cols, mines, alpha, seed) {
    var cell = Math.min(w / cols, h / rows);
    var gw = cell * cols, gh = cell * rows;
    var ox = x + (w - gw) / 2, oy = y + (h - gh) / 2;
    var r, c, i;

    msFillRound(dn, ox - 3, oy - 3, gw + 6, gh + 6, 5, MS_C.frame, alpha);
    for (r = 0; r < rows; r++) {
        for (c = 0; c < cols; c++) {
            msFillRound(dn, ox + c * cell + 0.5, oy + r * cell + 0.5,
                        cell - 1, cell - 1, Math.max(1, cell * 0.16),
                        ((r + c) % 2) ? MS_C.hiddenAlt : MS_C.hidden, alpha);
        }
    }

    /*
     * Chỗ đặt mìn: ngẫu nhiên NHÌN VÀO, nhưng tính bằng một dãy số giả ngẫu nhiên có
     * hạt giống cố định nên lần vẽ nào cũng ra đúng một hình.
     *
     * Bản trước rải theo BƯỚC ĐỀU: idx = i * (rows*cols/mines). Ổn định thì có ổn
     * định, nhưng bước ấy ở ba cấp cuối lại rơi đúng vào ước của số cột (MEDIUM
     * 84/14 = 6 với 12 cột, HARD 112/24 ≈ 4.67 với 14 cột, EXPERT 144/36 = 4 với 16
     * cột), nên mọi chấm mìn xếp thành HAI ĐẾN BỐN CỘT THẲNG ĐỨNG. Bàn dò mìn mà mìn
     * nằm thành hàng lối thì hình minh hoạ nói sai luôn cái nó định nói.
     *
     * Không dùng Math.random: sảnh dựng lại thẻ mỗi lần ngón tay chạm, nên ngẫu nhiên
     * thật thì bốn bức tranh nhảy loạn theo từng cú bấm và mắt hiểu nhầm là vừa có
     * chuyện gì xảy ra. LCG dưới đây là hằng số Numerical Recipes, chạy trong 32 bit
     * qua phép | 0 nên cho cùng một dãy trên mọi máy.
     *
     * Cách chọn là TRÁO Fisher-Yates rồi lấy `mines` phần tử đầu, không phải bốc lại
     * khi trùng: bốc-lại-khi-trùng ở EXPERT (36 mìn trên 144 ô) tốn số lượt bốc không
     * đoán trước được, còn tráo thì luôn đúng n bước và không bao giờ ra hai mìn chồng
     * nhau. Cả hàm này chỉ chạy lúc dựng thẻ, không chạy mỗi khung hình.
     */
    if (mines > 0) {
        var n = rows * cols;
        var order = [];
        for (i = 0; i < n; i++) order.push(i);

        // Trộn seed vào cả ba số đo bàn: hai cấp khác nhau phải ra hai hình khác nhau,
        // kể cả khi ai đó quên truyền seed.
        var st = ((seed || 0) * 7919 + rows * 733 + cols * 97 + mines * 31 + 12345) | 0;
        var j, tmp;
        for (i = n - 1; i > 0; i--) {
            st = (st * 1103515245 + 12345) | 0;
            // >>> 16 rồi mới chia: bit thấp của LCG tuyến tính có chu kỳ rất ngắn, lấy
            // thẳng st % (i+1) thì mìn dồn về một phía bàn.
            j = ((st >>> 16) % (i + 1));
            tmp = order[i]; order[i] = order[j]; order[j] = tmp;
        }

        for (i = 0; i < mines && i < n; i++) {
            r = Math.floor(order[i] / cols); c = order[i] % cols;
            dn.drawSolidCircle(cc.p(ox + c * cell + cell / 2, oy + r * cell + cell / 2),
                               Math.max(1, cell * 0.22), 0, 8,
                               msc(MS_C.flag, alpha === undefined ? 255 : alpha));
        }
    }
    return { cell: cell, x: ox, y: oy, w: gw, h: gh };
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
