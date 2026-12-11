/**
 * BlockBlastDefs.js
 * Hằng số + luật thuần của "Block Rush" (bản clone Block Blast!).
 *
 * KHÔNG đụng tới cocos trong file này. Lý do rất cụ thể: bảng phân phối mảnh và
 * công thức điểm của bản gốc BỊ MÃ HOÁ, không đọc ra được con số nào, nên toàn
 * bộ cân bằng ở đây là TỰ THIẾT KẾ và phải được chứng minh bằng mô phỏng
 * headless. Mô phỏng chạy bằng node, `eval` thẳng file này — mà node thì không
 * có `cc`. Một dòng `cc.log` lọt vào đây là mất luôn khả năng kiểm chứng.
 *
 * Cái gì SUY RA được từ bản gốc, cái gì tự nghĩ ra, ghi rõ ngay tại chỗ.
 */

// ── Nhận dạng ────────────────────────────────────────────────────────

// Lưới 8x8. Đây là con số DUY NHẤT về luật chơi lấy được trực tiếp từ bản gốc:
// tấm nền bàn cờ nằm ở 'textures/board/trait/surfaceOptimizeState/
// backgroundkuai2-8x8' — chính bản gốc đặt "-8x8" vào tên file. Đọc pixel tấm
// đó ra cũng đúng 8 ô: viền 20 px, bước 106 px, 8 lần, trên ảnh 884 px.
var BB_COLS = 8;
var BB_ROWS = 8;
var BB_CELLS = BB_COLS * BB_ROWS;

// Ba mảnh mỗi đợt. Suy ra từ art: khay dưới bàn cờ của bản gốc có đúng ba ô
// (thấy trong các texture 'view_playgame_*'), và nhóm Trait 'threeBlockGuide*'
// nói về việc hướng dẫn dùng hết ba mảnh.
var BB_WAVE = 3;

// 8 màu khối, khớp bb_block_1..8 trong res/BlockBlast. Bản gốc dùng một shader
// tô màu trên đúng MỘT texture trắng nên không đếm được màu từ file khối; con
// số 8 lấy từ atlas hiệu ứng nổ (16 viên đã tô sẵn) rút xuống còn 8 sắc tách
// bạch — xem lý do chọn trong tools/extract_blockblast_art.py.
var BB_COLORS = 8;

// Chữ của bản gốc: Spartan Bold, giấy phép SIL OFL 1.1 nên chép lại được.
// CHỈ MỘT weight — bản gốc cũng chỉ nhúng đúng một file; đẻ thêm bản "title"
// là bắt người chơi tải thừa 38 KB cho cùng một bộ glyph.
// Pixelify Sans Bold (OFL, bản tĩnh wght 700 cắt bớt ký tự — tools/bb_art.py). Chữ pixel của mockup Pixel arcade.
var BB_FONT = 'res/BlockBlast/bb_pixel.ttf';

// Lý do hết ván in trên bảng kết thúc. Trò này chỉ có ĐÚNG MỘT đường thua (hết
// chỗ đặt mảnh — xem _checkStuck), nhưng câu chữ vẫn để một chỗ riêng: bảng kết
// thúc nhận nó qua tham số, nên thêm đường thua thứ hai về sau chỉ là truyền
// chuỗi khác vào, không phải mổ lại bố cục.
var BB_OVER_REASON = 'No Room Left';

// Khoá localStorage — tiền tố bb_ riêng, không giẫm lên bq_/gw_/tc_.
var BB_BEST_KEY   = 'bb_best';
var BB_CAREER_KEY = 'bb_career';

// ── Bảng màu ─────────────────────────────────────────────────────────
//
// MỘT CHỖ DUY NHẤT cho toàn bộ màu của game. Trước đây màu nằm rải ba nơi: một
// phần trong BBTheme (Assets), phần còn lại là hơn ba chục lần gõ thẳng
// cc.color(...) giữa GameLayer và Lobby. Hậu quả đo được chứ không phải lo xa:
// cùng một "hộp nổi" mà bên ván chơi đổ bóng alpha 120 còn bên sảnh 110, cùng
// một "vệt sáng mép trên" chỗ 40 chỗ 34 — chỉnh tông cả game là phải đi tìm
// từng dòng, và lần nào cũng sót vài chỗ. Gom về đây thì đổi tông là sửa một
// khối này.
//
// LƯU Ở DẠNG MẢNG SỐ [r, g, b] hoặc [r, g, b, a], KHÔNG phải cc.color: file này
// bị cấm đụng `cc` (bộ mô phỏng cân bằng `eval` nó dưới node, mà node không có
// cc — xem đầu file). Chỗ đổi sang cc.color là BBAssets.bbCol/BBCol.
//
// TÔNG NỀN. Bản đầu tiên dùng nền tím-đen #0E1228 và đó là lỗi thật: khối của
// bản gốc nổi lên được là nhờ mặt trên sáng + cạnh dưới TỐI, đặt trên nền tối
// thì cạnh dưới chìm vào nền, khối bẹt ra và cả bàn cờ xỉn đi. Nền phải SÁNG
// hơn tấm bàn cờ thì cái vát 3D mới đọc được. Con số #4E5EA0 là màu chủ dự án
// chỉ định theo ảnh gốc; bản trước lấy #315194 (đo pixel ảnh chụp) — cùng một
// hướng, bản này sáng và ngả tím hơn một nấc theo đúng yêu cầu.
var BB_PALETTE = {

    // Nền trang: bg ở đỉnh màn, deep ở đáy, dải chuyển giữa hai màu này.
    bg:         [ 78,  94, 160],
    deep:       [ 52,  63, 116],
    // Màu TÔ tấm bàn cờ. Tô trong JSB là phép NHÂN nên chỉ tối đi được chứ
    // không sáng lên: [255,255,255] = để nguyên ảnh gốc (navy bo góc).
    plate:      [255, 255, 255],

    // Hộp nổi (HUD, nút, dòng nhiệm vụ, ô skin).
    panel:      [ 33,  56, 105, 235],
    panelLit:   [ 62, 100, 178, 240],
    panelOff:   [ 40,  52,  80, 220],
    edge:       [126, 165, 232, 215],
    edgeSoft:   [126, 165, 232, 200],
    edgeHot:    [255, 214, 110, 250],

    // VÁT 3D dùng chung cho mọi hộp: bóng đổ lệch xuống dưới-phải, vệt sáng
    // mép trên. Cùng hướng nguồn sáng với cái vát in sẵn trên ảnh khối gốc —
    // lệch hướng là mắt đọc ra hai nguồn sáng và cả trang trông giả.
    shadow:     [ 12,  22,  46, 120],
    shadowSoft: [ 12,  22,  46, 110],
    shadowDeep: [  6,  12,  30, 140],
    shine:      [255, 255, 255,  40],
    shineSoft:  [255, 255, 255,  34],

    // Chữ.
    text:       [255, 255, 255],
    textDim:    [186, 208, 245],
    textOff:    [132, 146, 176],

    // Nhấn.
    gold:       [255, 212,  92],
    goldSoft:   [255, 236, 168],
    goldLine:   [255, 212,  92, 215],
    goldEdge:   [255, 212,  92, 190],
    goldOff:    [150, 130,  90],
    green:      [126, 232, 156],
    warm:       [255, 220, 130],
    warmSoft:   [255, 230, 140],
    hot:        [255, 132, 112],
    white:      [255, 255, 255],
    black:      [  0,   0,   0],
    ash:        [ 70,  74,  86],        // xám pha vào hộp "không mua nổi"
    silver:     [200, 200, 210],        // chấm ô trống trên bàn thu nhỏ ở sảnh
    hollow:     [  0,   0,   0,   0],

    // Khay mảnh: ô LÕM xuống (vệt tối ở mép trên), ngược với hộp nổi.
    slot:       [ 40,  67, 124, 190],
    slotLip:    [ 18,  34,  70, 150],

    // Nút hành động.
    play:       [ 46, 168,  92, 250],
    playAlt:    [ 52,  92, 150, 250],   // PLAY đổi thành NEW GAME khi có ván dở
    ok:         [ 46, 150,  86, 245],
    okDeep:     [ 36,  92,  66, 240],
    okDim:      [ 34,  58,  46, 235],
    okSel:      [ 34,  84,  56, 240],
    okToday:    [ 58, 132,  84, 250],
    okPassed:   [ 34,  62,  52, 235],
    adGold:     [168, 122,  44, 250],
    armed:      [150, 112,  42, 245],   // búa đã lên nòng
    badge:      [ 24,  92,  58, 235],   // huy hiệu "x2" trên nút booster
    onGreen:    [214, 240, 224],        // chữ trên nền xanh lá
    onGreenDim: [190, 226, 202],

    // Thanh tiến độ nhiệm vụ.
    barBg:      [ 24,  42,  82],
    barFill:    [ 96, 168, 255],

    // Thanh thẻ dưới đáy sảnh.
    navBar:     [ 18,  32,  66, 245],
    navEdge:    [ 90, 126, 196, 160],

    // Bàn cờ thu nhỏ ở dòng RESUME.
    mini:       [ 16,  30,  60, 235],
    miniEdge:   [200, 230, 210, 200],

    // Bảng kết thúc ván + popup điểm danh.
    dim:        [  0,   0,   0, 185],
    dimSoft:    [  8,  16,  38, 190],
    overShadow: [  0,   0,   0, 110],
    overBody:   [ 18,  26,  54, 252],
    overHead:   [ 31,  47,  94, 255],
    overCard:   [ 28,  44,  84, 240],
    overCoin:   [ 58,  46,  18, 240],
    overPlay:   [ 46,  76, 140, 245],
    overEdge:   [110, 150, 225, 230],

    // ── Màu chữ của mockup Pixel arcade (lấy mẫu pixel trên bb_mockup, 01/11/2026) ──
    cream:      [251, 239, 198],        // số điểm, chữ trên nút, tên skin
    ink:        [ 13,  19,  37],        // viền chữ chung
    pGold:      [250, 210,  60],        // BEST, tiêu đề BLOCK SKINS, nhãn thẻ đang mở
    pBlue:      [118, 203, 242],        // nhãn + icon thẻ chưa mở
    icoBlue:    [124, 205, 255],        // tint icon thẻ chưa mở: icon gốc màu kem (253,252,225) nhân ra ~ mockup (123,203,248)
    outGreen:   [  7,  70,  13],        // viền chữ trên nút xanh lá
    outBlue:    [  5,  40, 105],        // viền chữ trên nút xanh dương
    outRed:     [110,   8,   8],        // viền chữ trên biển / nút đỏ
    outGold:    [110,  70,   5],        // viền chữ trên nút vàng
    scrim:      [  6,  10,  24, 170]    // phủ tối sau popup (mockup GAME OVER: bàn còn thấy mờ)
};

/**
 * Màu ĐẶC của 8 texture khối bb_block_1..8, LẤY MẪU thẳng từ mặt phẳng giữa
 * từng ảnh chứ không đoán. Chỉ số 0 để trống cho khớp mã màu 1..8 của lưới.
 *
 * Cần bảng này vì ô preview/bóng mờ làm bằng bb_cell (texture TRẮNG): setColor
 * trên nền trắng ra đúng màu ở đây. Tô thẳng lên texture khối đã có màu thì hai
 * màu NHÂN nhau, đỏ tô xanh ra nâu bùn.
 */
var BB_BLOCK_TONE = [
    null,
    [196,  46,  49], [230, 115,  34], [234, 209,  53], [ 50, 223,  83],
    [  6, 218, 170], [ 58, 177, 223], [ 69,  97, 224], [166,  76, 244]
];

/** Bảy sắc của sóng xung kích lúc nổ nhiều hàng. */
var BB_RAINBOW_TONE = [
    [255,  92, 108], [255, 164,  62], [255, 226,  74], [122, 226, 118],
    [ 84, 196, 255], [122, 130, 255], [208, 118, 255]
];

// Hình học của tấm nền, ĐO TRỰC TIẾP từ pixel bb_board.png (884x884):
// ô đầu tiên bắt đầu ở 20 px, mỗi bước 106 px, tâm ô i nằm ở 71 + 106*i,
// ô thứ 8 kết thúc ở 864 px. Tức tấm nền có viền 20 px bao quanh lưới.
//
// Hệ quả dễ sai và đã suýt sai: bước lưới KHÔNG bằng bề rộng tấm chia 8
// (884/8 = 110,5 chứ không phải 106). Co tấm nền về đúng 8*cell rồi vẽ khối
// theo cell là lưới vẽ lệch dần khỏi lưới in trên ảnh, tới cột thứ 8 lệch hẳn
// nửa ô. Nên tấm nền phải to hơn lưới: plate = cell * 884/106.

// ── Bảng mảnh ────────────────────────────────────────────────────────
//
// Bản gốc không cho biết bộ mảnh của nó, nhưng thể loại này có bộ chuẩn và
// video/ảnh chụp Block Blast cho thấy: que 1..5, vuông 2x2 và 3x3, chữ nhật
// 2x3, góc 3 ô, góc 5 ô, L/J 4 ô, T 4 ô, S/Z. KHÔNG có xoay mảnh — đó là đặc
// trưng của dòng này, mọi thế xoay đều là một mảnh riêng trong bảng.
//
// Mỗi mảnh: { k: mã, c: danh sách [hàng, cột] tính từ góc trên-trái, w, h, g: nhóm }
// `g` là nhóm dùng cho bảng trọng số — cân bằng chỉnh ở mức NHÓM, không phải ở
// mức từng mảnh, vì bốn thế xoay của cùng một hình phải cùng tần suất, nếu
// không thì người chơi sẽ thấy "cứ ra chữ L quay phải".

function bbP(g, cells) {
    var w = 0, h = 0;
    for (var i = 0; i < cells.length; i++) {
        if (cells[i][1] + 1 > w) w = cells[i][1] + 1;
        if (cells[i][0] + 1 > h) h = cells[i][0] + 1;
    }
    return { c: cells, w: w, h: h, g: g, n: cells.length };
}

function bbRect(g, h, w) {
    var cells = [];
    for (var r = 0; r < h; r++) for (var c = 0; c < w; c++) cells.push([r, c]);
    return bbP(g, cells);
}

var BB_PIECES = [
    bbRect('dot', 1, 1),                                    // 0

    bbRect('dom', 1, 2), bbRect('dom', 2, 1),               // 1-2
    bbRect('tri', 1, 3), bbRect('tri', 3, 1),               // 3-4
    bbRect('quad', 1, 4), bbRect('quad', 4, 1),             // 5-6
    bbRect('pent', 1, 5), bbRect('pent', 5, 1),             // 7-8

    bbRect('sq2', 2, 2),                                    // 9
    bbRect('sq3', 3, 3),                                    // 10
    bbRect('rect', 2, 3), bbRect('rect', 3, 2),             // 11-12

    // Góc 3 ô (2x2 khuyết một) — bốn thế
    bbP('corner3', [[0, 0], [0, 1], [1, 0]]),               // 13
    bbP('corner3', [[0, 0], [0, 1], [1, 1]]),               // 14
    bbP('corner3', [[0, 1], [1, 0], [1, 1]]),               // 15
    bbP('corner3', [[0, 0], [1, 0], [1, 1]]),               // 16

    // Góc 5 ô (3x3 khuyết một góc vuông 2x2) — bốn thế
    bbP('corner5', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]),   // 17
    bbP('corner5', [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]]),   // 18
    bbP('corner5', [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]]),   // 19
    bbP('corner5', [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]]),   // 20

    // L / J bốn ô — tám thế (bốn thế xoay x hai chiều gương)
    bbP('ltet', [[0, 0], [1, 0], [2, 0], [2, 1]]),          // 21
    bbP('ltet', [[0, 0], [0, 1], [0, 2], [1, 0]]),          // 22
    bbP('ltet', [[0, 0], [0, 1], [1, 1], [2, 1]]),          // 23
    bbP('ltet', [[0, 2], [1, 0], [1, 1], [1, 2]]),          // 24
    bbP('ltet', [[0, 1], [1, 1], [2, 0], [2, 1]]),          // 25
    bbP('ltet', [[0, 0], [1, 0], [1, 1], [1, 2]]),          // 26
    bbP('ltet', [[0, 0], [0, 1], [1, 0], [2, 0]]),          // 27
    bbP('ltet', [[0, 0], [0, 1], [0, 2], [1, 2]]),          // 28

    // T bốn ô — bốn thế
    bbP('ttet', [[0, 0], [0, 1], [0, 2], [1, 1]]),          // 29
    bbP('ttet', [[0, 1], [1, 0], [1, 1], [1, 2]]),          // 30
    bbP('ttet', [[0, 0], [1, 0], [1, 1], [2, 0]]),          // 31
    bbP('ttet', [[0, 1], [1, 0], [1, 1], [2, 1]]),          // 32

    // S / Z — bốn thế
    bbP('sz', [[0, 1], [0, 2], [1, 0], [1, 1]]),            // 33
    bbP('sz', [[0, 0], [0, 1], [1, 1], [1, 2]]),            // 34
    bbP('sz', [[0, 0], [1, 0], [1, 1], [2, 1]]),            // 35
    bbP('sz', [[0, 1], [1, 0], [1, 1], [2, 0]])             // 36
];

/**
 * Trọng số theo NHÓM. Đây là con số quan trọng nhất của cả game.
 *
 * Logic đằng sau bảng này, chứ không phải "chọn cho đẹp":
 *
 *  - Mỗi đợt ba mảnh đổ vào bàn trung bình 3 * S ô (S = cỡ mảnh trung bình).
 *    Một hàng/cột nổ dọn đúng 8 ô. Muốn bàn không dâng thì phải nổ được
 *    3*S/8 hàng mỗi đợt. Bảng này cho S = 3,68 -> cần 1,38 hàng/đợt.
 *    ĐO THẬT (300 ván, AI có 25% nước không tối ưu = "người chơi thường"):
 *      trọng số phẳng (mọi nhóm = 10, S = 4,15): trung vị 29 lượt,
 *          10,3% chết trước lượt 15, 50,3% chết trước lượt 30
 *      bảng dưới đây          (S = 3,68): trung vị 47 lượt,
 *           2,7% chết trước lượt 15, 25,0% chết trước lượt 30
 *    Tức là chênh 0,47 ô ở cỡ mảnh trung bình đổi được gần bốn lần tỉ lệ
 *    chết-vì-xui. Đó là lý do bảng này không phải "chọn cho đẹp".
 *  - Mảnh 1 ô là VAN AN TOÀN duy nhất: nó luôn đặt được nếu bàn còn một ô
 *    trống. Cho quá nhiều thì game hết căng; cho quá ít thì thua vì xui chứ
 *    không phải vì chơi dở. 10/100 là chỗ mô phỏng ra tỉ lệ chết-vì-kẹt-sớm
 *    thấp nhất mà điểm trung bình không phình.
 *  - 3x3 (9 ô) là mảnh giết người: cần một khoảng 3x3 sạch, thứ biến mất rất
 *    nhanh khi bàn đầy quá nửa. Để 3 — có mặt để người chơi phải chừa chỗ,
 *    nhưng không đủ để thành án tử.
 *  - Que 5 ô cũng khó, nhưng khác 3x3 ở chỗ nó DỌN được nguyên một hàng khi
 *    kết hợp: giữ 7 vì nó vừa là mối đe doạ vừa là công cụ ghi điểm.
 *  - S/Z là hình để lại nhiều lỗ nhất trên lưới 8x8 (không có xoay để chữa),
 *    nên 6 — thấp nhất trong đám 4 ô.
 */
var BB_GROUP_W = {
    dot: 10,        // 1 ô
    dom: 13,        // 2 ô
    tri: 13,        // 3 ô
    quad: 9,        // 4 ô
    pent: 7,        // 5 ô
    sq2: 12,        // 4 ô, dễ chịu nhất trong nhóm 4
    sq3: 3,         // 9 ô
    rect: 8,        // 6 ô
    corner3: 11,    // 3 ô
    corner5: 5,     // 5 ô
    ltet: 9,        // 4 ô
    ttet: 8,        // 4 ô
    sz: 6           // 4 ô
};

// Bảng luỹ tích dựng một lần lúc nạp file: bốc mảnh chạy vài chục nghìn lần
// mỗi ván mô phỏng, cộng dồn lại mỗi lần bốc là phí.
var BB_PICK = (function () {
    var arr = [], total = 0, i;
    for (i = 0; i < BB_PIECES.length; i++) {
        // Trọng số của NHÓM chia đều cho các thế trong nhóm: nhóm 'ltet' có 8
        // thế mà nhóm 'dot' có 1, nếu không chia thì chữ L ra nhiều gấp 8 lần
        // ý định của bảng trên.
        var g = BB_PIECES[i].g, cnt = 0;
        for (var j = 0; j < BB_PIECES.length; j++) if (BB_PIECES[j].g === g) cnt++;
        var w = BB_GROUP_W[g] / cnt;
        total += w;
        arr.push(total);
    }
    return { cum: arr, total: total };
})();

/** Cỡ mảnh trung bình theo trọng số — mô phỏng in ra để kiểm tra cân bằng. */
function bbAvgPieceSize() {
    var sum = 0, w, prev = 0;
    for (var i = 0; i < BB_PIECES.length; i++) {
        w = BB_PICK.cum[i] - prev;
        prev = BB_PICK.cum[i];
        sum += w * BB_PIECES[i].n;
    }
    return sum / BB_PICK.total;
}

// ── Bộ sinh số ngẫu nhiên ────────────────────────────────────────────

/**
 * xorshift32 có hạt giống. Dùng thay Math.random vì mô phỏng phải LẶP LẠI
 * được: không có hạt giống thì "chỉnh trọng số xong tỉ lệ chết giảm" chẳng
 * chứng minh được gì, có thể chỉ là gặp may.
 * Không có phép nhân — JSB thiếu Math.imul, và nhân 32 bit bằng `*` thường
 * thì mất chính xác ở dấu phẩy động.
 */
function bbRng(seed) {
    var s = (seed >>> 0) || 0x9e3779b9;
    return function () {
        s ^= (s << 13); s >>>= 0;
        s ^= (s >>> 17);
        s ^= (s << 5);  s >>>= 0;
        return s / 4294967296;
    };
}

function bbPickPiece(rnd) {
    var x = rnd() * BB_PICK.total;
    // Tìm tuyến tính chứ không nhị phân: bảng chỉ 37 phần tử, nhị phân ở cỡ này
    // chậm hơn vì chi phí vòng lặp.
    for (var i = 0; i < BB_PICK.cum.length; i++) if (x < BB_PICK.cum[i]) return i;
    return BB_PICK.cum.length - 1;
}

// ── Lưới ─────────────────────────────────────────────────────────────
//
// Lưới là mảng phẳng 64 phần tử: 0 = trống, 1..8 = màu. Phẳng chứ không phải
// mảng-của-mảng vì mọi vòng lặp nóng (dò nước đi của AI: 37 mảnh x 64 ô mỗi
// lượt) đọc nó, và một tầng chỉ mục nữa là một tầng cấp phát nữa.

function bbNewGrid() {
    var g = new Array(BB_CELLS);
    for (var i = 0; i < BB_CELLS; i++) g[i] = 0;
    return g;
}

function bbIdx(r, c) { return r * BB_COLS + c; }

/** Đặt được mảnh `p` sao cho ô [0,0] của khung mảnh rơi vào (r, c)? */
function bbCanPlace(grid, p, r, c) {
    if (r < 0 || c < 0 || r + p.h > BB_ROWS || c + p.w > BB_COLS) return false;
    for (var i = 0; i < p.c.length; i++) {
        if (grid[(r + p.c[i][0]) * BB_COLS + (c + p.c[i][1])] !== 0) return false;
    }
    return true;
}

/** Đặt mảnh, tô màu `color`. Bên gọi tự bảo đảm đã bbCanPlace. */
function bbPlace(grid, p, r, c, color) {
    for (var i = 0; i < p.c.length; i++) {
        grid[(r + p.c[i][0]) * BB_COLS + (c + p.c[i][1])] = color;
    }
}

/** Mảnh này còn chỗ nào đặt được không? */
function bbFits(grid, p) {
    for (var r = 0; r + p.h <= BB_ROWS; r++) {
        for (var c = 0; c + p.w <= BB_COLS; c++) if (bbCanPlace(grid, p, r, c)) return true;
    }
    return false;
}

/** Còn ít nhất một trong `ids` đặt được không? Không còn = thua. */
function bbAnyFits(grid, ids) {
    for (var i = 0; i < ids.length; i++) {
        if (ids[i] >= 0 && bbFits(grid, BB_PIECES[ids[i]])) return true;
    }
    return false;
}

/** Danh sách hàng/cột đã đầy. */
function bbFindClears(grid) {
    var rows = [], cols = [], r, c, full;
    for (r = 0; r < BB_ROWS; r++) {
        full = true;
        for (c = 0; c < BB_COLS; c++) if (grid[r * BB_COLS + c] === 0) { full = false; break; }
        if (full) rows.push(r);
    }
    for (c = 0; c < BB_COLS; c++) {
        full = true;
        for (r = 0; r < BB_ROWS; r++) if (grid[r * BB_COLS + c] === 0) { full = false; break; }
        if (full) cols.push(c);
    }
    return { rows: rows, cols: cols };
}

/** Xoá các hàng/cột đã đầy, trả về danh sách chỉ số ô bị xoá (không trùng). */
function bbApplyClears(grid, cl) {
    var hit = {}, out = [], i, r, c;
    for (i = 0; i < cl.rows.length; i++) {
        r = cl.rows[i];
        for (c = 0; c < BB_COLS; c++) hit[r * BB_COLS + c] = 1;
    }
    for (i = 0; i < cl.cols.length; i++) {
        c = cl.cols[i];
        for (r = 0; r < BB_ROWS; r++) hit[r * BB_COLS + c] = 1;
    }
    for (var k in hit) { var n = parseInt(k, 10); grid[n] = 0; out.push(n); }
    return out;
}

function bbFilled(grid) {
    var n = 0;
    for (var i = 0; i < BB_CELLS; i++) if (grid[i] !== 0) n++;
    return n;
}

/**
 * "Nếu THẢ mảnh `p` xuống (r, c) thì hàng/cột nào sẽ nổ?"
 *
 * Đây là phần TOÁN của tính năng báo trước hàng sắp nổ — thứ người chơi thấy
 * khi còn đang cầm mảnh, chưa nhấc tay (ảnh gốc IMG_0146). Phần toán nằm ở đây
 * chứ không nằm trong lớp game vì đúng một lý do: file này chạy được dưới node,
 * nên nó KIỂM THỬ ĐƯỢC. Trạng thái "giữa cú kéo" là trạng thái không chụp lại
 * được từ ngoài — không có cách nào bắt máy dừng lại giữa lúc ngón tay còn trên
 * màn để soi. Nếu phép tính này nằm lẫn trong code vẽ thì nó vĩnh viễn chỉ được
 * nghiệm thu bằng mắt, mà mắt thì không soát được ca hiếm (nổ đồng thời hàng và
 * cột, mảnh trùm lên ô đã có khối).
 *
 * Trả về null khi KHÔNG đặt được (ra ngoài lưới hoặc đè lên ô đã có khối) —
 * null khác hẳn "đặt được nhưng không nổ gì" ({rows:[], cols:[], cells:[]}).
 * Bên vẽ phải phân biệt hai ca này: ca đầu không được sáng gì cả, ca sau vẫn
 * phải hiện bóng mờ của mảnh.
 *
 * `cells` là danh sách chỉ số ô của TOÀN BỘ dải sắp nổ, đã bỏ trùng ở chỗ hàng
 * cắt cột, và SẮP TĂNG DẦN. Sắp xếp tường minh chứ không phó mặc thứ tự duyệt
 * khoá của đối tượng: thứ tự đó tuy trên thực tế là tăng dần với khoá số, nhưng
 * đó là chi tiết cài đặt của máy JS chứ không phải lời hứa, và một bài kiểm thử
 * so khớp danh sách thì cần thứ tự chắc chắn.
 */
function bbPreviewClears(grid, p, r, c) {
    if (!bbCanPlace(grid, p, r, c)) return null;

    // Chạy thử trên BẢN SAO. Không bao giờ đụng lưới thật: hàm này được gọi
    // liên tục trong lúc kéo, chạm vào lưới thật là mỗi khung hình một nước đi
    // ma, và undo/booster sẽ chụp phải trạng thái không có thật.
    var g = grid.slice(0);
    // Tô bằng 1 vì bbFindClears chỉ phân biệt 0 với khác 0 — màu thật của mảnh
    // không ảnh hưởng tới việc hàng có đầy hay không.
    bbPlace(g, p, r, c, 1);

    var cl = bbFindClears(g);
    var hit = {}, i, rr, cc2;
    for (i = 0; i < cl.rows.length; i++) {
        rr = cl.rows[i];
        for (cc2 = 0; cc2 < BB_COLS; cc2++) hit[rr * BB_COLS + cc2] = 1;
    }
    for (i = 0; i < cl.cols.length; i++) {
        cc2 = cl.cols[i];
        for (rr = 0; rr < BB_ROWS; rr++) hit[rr * BB_COLS + cc2] = 1;
    }
    var cells = [];
    for (var k in hit) if (hit.hasOwnProperty(k)) cells.push(parseInt(k, 10));
    cells.sort(function (a, b) { return a - b; });

    return { rows: cl.rows, cols: cl.cols, cells: cells };
}

/**
 * ĐƯỜNG BAO NGOÀI của dải sắp nổ — phần toán của cái viền sáng.
 *
 * Vì sao không vẽ thẳng một khung chữ nhật cho mỗi hàng/cột như bản trước: khi
 * nổ đồng thời hàng VÀ cột, hai khung đó cắt nhau, và bốn đoạn của chúng chạy
 * XUYÊN QUA lòng hình chữ thập. Mắt đọc ra bốn cái hộp chồng lên nhau chứ không
 * đọc ra một khối sáng. Cái cần vẽ là biên của HỢP các ô — đúng một đường liền,
 * không có nét nào nằm trong lòng.
 *
 * Cách làm: một cạnh ô chỉ thuộc đường bao khi ô LÁNG GIỀNG bên kia cạnh đó
 * không nằm trong dải (ngoài lưới cũng tính là không nằm trong). Sau đó nối các
 * cạnh thẳng hàng liền nhau thành MỘT đoạn dài: một hàng đầy ra 4 đoạn thay vì
 * 18. Số đoạn ít đi không chỉ để chạy nhanh — mỗi đoạn vẽ ra một nét có đầu bo,
 * 18 nét nối đuôi nhau thì chỗ giáp mối dày lên thành một chuỗi hạt.
 *
 * Toạ độ trả về là ĐƠN VỊ Ô, gốc ở góc TRÊN-TRÁI của lưới, x chạy theo cột và y
 * chạy XUỐNG theo hàng — cùng quy ước với (row, col) ở mọi chỗ khác. Bên vẽ tự
 * đổi sang pixel; nhờ vậy hàm này không cần biết cỡ ô, và kiểm thử được bằng
 * node như phần còn lại của file.
 *
 * Thứ tự trả về là CỐ ĐỊNH (đoạn ngang theo y rồi x, sau đó đoạn dọc theo x rồi
 * y) để bài kiểm thử so khớp được cả danh sách chứ không chỉ đếm số đoạn.
 */
function bbBandOutline(cells) {
    if (!cells || cells.length === 0) return [];

    var inBand = {}, i;
    for (i = 0; i < cells.length; i++) inBand[cells[i]] = 1;

    var has = function (r, c) {
        if (r < 0 || r >= BB_ROWS || c < 0 || c >= BB_COLS) return false;
        return !!inBand[r * BB_COLS + c];
    };
    var add = function (map, key, v) {
        if (!map[key]) map[key] = [];
        map[key].push(v);
    };

    // hor[y] = danh sách CỘT có cạnh ngang nằm ở độ cao y.
    // ver[x] = danh sách HÀNG có cạnh dọc nằm ở cột x.
    var hor = {}, ver = {};
    for (i = 0; i < cells.length; i++) {
        var idx = cells[i];
        var r = Math.floor(idx / BB_COLS), c = idx % BB_COLS;
        if (!has(r - 1, c)) add(hor, r,     c);   // cạnh trên
        if (!has(r + 1, c)) add(hor, r + 1, c);   // cạnh dưới
        if (!has(r, c - 1)) add(ver, c,     r);   // cạnh trái
        if (!has(r, c + 1)) add(ver, c + 1, r);   // cạnh phải
    }

    var keysOf = function (m) {
        var k = [];
        for (var q in m) if (m.hasOwnProperty(q)) k.push(parseInt(q, 10));
        k.sort(function (a, b) { return a - b; });
        return k;
    };
    // Nối các số liền nhau thành khoảng [đầu, cuối+1): [2,3,4,7] -> [[2,5],[7,8]].
    var runs = function (list) {
        list.sort(function (a, b) { return a - b; });
        var out = [], s = list[0], p = list[0];
        for (var j = 1; j < list.length; j++) {
            if (list[j] === p + 1) { p = list[j]; continue; }
            out.push([s, p + 1]);
            s = p = list[j];
        }
        out.push([s, p + 1]);
        return out;
    };

    var segs = [], ks, rs, k, j;
    ks = keysOf(hor);
    for (k = 0; k < ks.length; k++) {
        rs = runs(hor[ks[k]]);
        for (j = 0; j < rs.length; j++) {
            segs.push({ x0: rs[j][0], y0: ks[k], x1: rs[j][1], y1: ks[k] });
        }
    }
    ks = keysOf(ver);
    for (k = 0; k < ks.length; k++) {
        rs = runs(ver[ks[k]]);
        for (j = 0; j < rs.length; j++) {
            segs.push({ x0: ks[k], y0: rs[j][0], x1: ks[k], y1: rs[j][1] });
        }
    }
    return segs;
}

// ── Sinh đợt ba mảnh ─────────────────────────────────────────────────

/**
 * Số lần được bốc lại một đợt khi CẢ BA mảnh đều không đặt được.
 *
 * Không có cái này thì cái chết đến từ máy phát số ngẫu nhiên chứ không từ nước
 * đi: bàn còn 20 ô trống rải rác mà rút trúng ba mảnh to là thua ngay, người
 * chơi không làm gì sai cả.
 *
 * NÓI THẬT về hiệu quả đo được: mô phỏng cho thấy nó chỉ nổ ở 0,03%-0,23% số
 * đợt, và bật/tắt nó gần như không đổi đường cong (trung vị 100 lượt cả hai
 * bên). Nghĩa là đây KHÔNG phải cơ chế cân bằng — nó là lưới an toàn cho một
 * trường hợp hiếm nhưng rất khó chịu khi dính. Giữ lại vì chi phí gần bằng
 * không, không giữ lại vì nó "làm game dễ hơn".
 *
 * 6 lần là đủ: 6 lần trượt liên tiếp gần như chỉ xảy ra khi bàn thật sự đã hết
 * cửa — và lúc đó thua là đúng.
 */
var BB_WAVE_REROLL = 6;

/**
 * Ngưỡng "bàn ngộp": từ mức lấp này trở lên, đợt mới ưu tiên mảnh <= 4 ô.
 *
 * 44/64 (68,75%): trên mức đó thì mảnh >= 5 ô hầu như chỉ còn đúng một chỗ đặt,
 * tức là game tự chơi hộ chứ không phải người chơi quyết định. Cùng loại với
 * BB_WAVE_REROLL — mô phỏng đo được nó chỉ chạm tới vài chục đợt trên hàng
 * nghìn, nên đây là lưới an toàn chứ không phải cần cẩu kéo độ khó.
 */
var BB_TIGHT_FILL = 44;
var BB_TIGHT_MAX_N = 4;   // bàn ngộp thì chỉ rút mảnh <= 4 ô

/**
 * Bốc một đợt BB_WAVE mảnh cho bàn `grid`.
 * Trả về mảng chỉ số mảnh. Không đụng vào grid.
 */
function bbMakeWave(grid, rnd) {
    var tight = bbFilled(grid) >= BB_TIGHT_FILL;
    for (var attempt = 0; attempt <= BB_WAVE_REROLL; attempt++) {
        var ids = [];
        for (var i = 0; i < BB_WAVE; i++) {
            var id = bbPickPiece(rnd);
            // Lần bốc cuối cùng thì thả lỏng ràng buộc "mảnh nhỏ": nếu tới đây
            // vẫn chưa ra được đợt hợp lệ thì thà cho mảnh to còn hơn kẹt vòng.
            if (tight && attempt < BB_WAVE_REROLL) {
                var guard = 0;
                while (BB_PIECES[id].n > BB_TIGHT_MAX_N && guard++ < 12) id = bbPickPiece(rnd);
            }
            ids.push(id);
        }
        if (bbAnyFits(grid, ids)) return ids;
    }
    // Bốc mãi không ra: trả đợt cuối, ván kết thúc ở đây. Đây là đường thua
    // "đúng luật" duy nhất.
    var last = [];
    for (var j = 0; j < BB_WAVE; j++) last.push(bbPickPiece(rnd));
    return last;
}

// ── Điểm ─────────────────────────────────────────────────────────────

/** Đặt một ô = 1 điểm. Nguồn thu nền, giữ cho điểm luôn nhích kể cả lượt trắng. */
var BB_PT_PER_CELL = 1;

/** Một hàng/cột = 10 điểm nền. Số tròn để người chơi nhẩm được. */
var BB_LINE_PT = 10;

/**
 * Nhân theo CHUỖI lượt liên tiếp có nổ (đơn vị 1/10 để điểm luôn là số nguyên).
 *
 * Vì sao chặn ở x4: chuỗi dài là kỹ năng thật, nhưng nhân không trần thì một
 * ván may mắn 15 lượt liên tiếp đẻ ra con số nuốt chửng mọi ván khác và bảng
 * kỷ lục thành trò xổ số. x4 vẫn đủ để một chuỗi 6 lượt đáng giá gấp bốn một
 * lượt lẻ — quá đủ động cơ để chơi cho có chuỗi.
 */
var BB_STREAK_MUL = [10, 10, 15, 20, 25, 30, 40];

/**
 * Điểm cho một lượt nổ `k` hàng/cột cùng lúc, với chuỗi `streak` (đã tính cả
 * lượt này).
 *
 * Nền là số tam giác: k=1 -> 10, k=2 -> 30, k=3 -> 60, k=4 -> 100. Nổ hai hàng
 * một lúc đáng giá gấp BA chứ không phải gấp hai một hàng, vì dựng được thế nổ
 * kép là chủ động còn nổ một hàng thì thường là tình cờ.
 */
function bbClearScore(k, streak) {
    if (k <= 0) return 0;
    var base = BB_LINE_PT * k * (k + 1) / 2;
    var s = streak < 1 ? 1 : (streak >= BB_STREAK_MUL.length ? BB_STREAK_MUL.length - 1 : streak);
    return Math.floor(base * BB_STREAK_MUL[s] / 10);
}

/**
 * Thưởng "dọn sạch bàn". Hiếm tới mức gần như là một cột mốc chứ không phải
 * nguồn điểm, nên cho hẳn 300 — bằng khoảng một phần tư ván trung bình, đủ để
 * người chơi kể lại được.
 */
var BB_CLEAR_BOARD_PT = 300;

// ── Coin ─────────────────────────────────────────────────────────────

/**
 * Quy điểm ra coin: 5 điểm = 1 coin.
 *
 * Con số này KHÔNG đoán mò, nó neo vào hai thứ đo được:
 *  - Mô phỏng: ván của "người chơi thường" (AI heuristic có 25% nước không tối
 *    ưu) có điểm trung vị 381. 381/5 = 76 coin/ván.
 *  - Brick Quest: một ván người mới ở đó ra ~75 coin, và cả thang giá skin/
 *    điểm danh của ba game casual hiện có đều dựng quanh mốc đó. Hai game nằm
 *    cạnh nhau trong cùng danh sách mà một ván bên này ra 3 coin còn bên kia ra
 *    75 thì người chơi đọc thành "game này keo", chứ không đọc thành "hai hệ
 *    kinh tế khác nhau".
 */
var BB_COIN_PER_POINT = 5;

/**
 * Phá kỷ lục thưởng thêm 40 — hơn nửa thu nhập một ván thường.
 * Cùng vai với BQ_COIN_BEST_BONUS = 30: thưởng cho chơi HAY chứ không phải cho
 * chơi NHIỀU, và vì ván đầu tiên bao giờ cũng là kỷ lục nên nó còn là món vốn
 * mồi để người chơi mua được thứ gì đó ngay sau ván đầu.
 */
var BB_COIN_BEST_BONUS = 40;

function bbRunCoins(score, isBest) {
    var c = Math.floor((score || 0) / BB_COIN_PER_POINT);
    if (isBest) c += BB_COIN_BEST_BONUS;
    return c;
}

/**
 * COIN RƠI NGAY TRONG VÁN — trả TRƯỚC một phần tiền công của ván, không phải
 * in thêm tiền.
 *
 * Vì sao cần: cả ba booster đều bấm được giữa ván, nhưng ví thì chỉ nở ra lúc
 * hết ván. Người chơi mới vào bàn đầu tiên có 0 coin, bí ở nước thứ mười, nhìn
 * ba cái nút xám — hệ booster coi như không tồn tại đúng lúc nó có ích nhất.
 *
 * Vì sao KHÔNG cộng thêm: bbRunCoins đã neo vào ~76 coin/ván (mô phỏng), mà cả
 * thang giá skin 90/220/400/700 lẫn giá booster 30/45/60 đều dựng trên con số
 * đó. Cộng thêm một nguồn nữa là tự phá thang giá của chính mình. Nên chỗ này
 * chỉ TRẢ SỚM: _endGame trừ đúng phần đã trả ra khỏi tiền cuối ván, tổng một
 * ván không đổi.
 *
 * Vì sao chỉ trả cho nổ >= 2 hàng cùng lúc (và dọn sạch bàn):
 *  - Đúng lời chủ dự án "kiếm coin ko dễ để tránh user spam item". Nổ một hàng
 *    là chuyện thường, gần như lượt nào cũng có; trả cho nó thì mỗi ván ra vài
 *    trăm coin và người chơi bấm booster như bấm nút bình thường.
 *  - Nổ kép trở lên phải DỰNG mới có, đúng thứ đáng thưởng — cùng lý do
 *    bbClearScore cho nổ đôi gấp ba nổ đơn chứ không gấp đôi.
 *
 * Mức tiền: nổ đôi 4, nổ ba 8, nổ bốn 14. Một cú swap giá 30, tức là phải dựng
 * được bảy cú nổ đôi mới đủ — trong một ván trung bình chỉ vừa đủ MỘT lần cứu,
 * đúng liều đã ghi ở khối BB_BOOSTERS ("mỗi ván người chơi được phép cứu mình
 * một lần, không hơn").
 *
 * Dọn sạch bàn 25: hiếm ngang cột mốc (xem BB_CLEAR_BOARD_PT), và nó là thứ
 * duy nhất ở đây một mình gần đủ tiền một cái swap.
 */
var BB_COIN_MULTI = [0, 0, 4, 8, 14];
var BB_COIN_BOARD = 25;

function bbLiveCoins(k, boardClear) {
    var c = 0;
    if (k >= 2) c += BB_COIN_MULTI[k < BB_COIN_MULTI.length ? k : BB_COIN_MULTI.length - 1];
    if (boardClear) c += BB_COIN_BOARD;
    return c;
}

// ── Booster ──────────────────────────────────────────────────────────
//
// Ba booster này KHÔNG phải em nghĩ ra từ đầu: tên thư mục Trait của bản gốc
// lộ ra chúng — nhóm 'refreshBlock*' (đổi bộ mảnh), 'hammerGuide*'/'propHammer*'
// (búa xoá ô), 'revokeStep*'/'undoTrait*' (hoàn lượt). Đó là bằng chứng gián
// tiếp mạnh nhất về bộ tính năng meta của bản gốc.
//
// GIÁ thì bản gốc giấu, nên tự đặt. Neo: một ván "người chơi thường" ra ~76
// coin (mô phỏng, xem BB_COIN_PER_POINT), nên cả ba giá đều nằm dưới thu nhập
// MỘT ván — mỗi ván người chơi được phép cứu mình một lần, không hơn. Thứ tự
// giá theo đúng thứ tự sức mạnh:
//
//  - swap 30: chỉ quay lại xúc xắc. Không giải được thế bí thật sự, chỉ mua
//    thêm một lần thử. Rẻ nhất vì nó vẫn có thể ra ba mảnh vô dụng.
//  - hammer 45: xoá đúng MỘT ô bất kỳ. Tất định — luôn mở được một khe. Đắt
//    hơn swap vì nó bảo đảm hiệu quả, nhưng chỉ một ô nên hiếm khi tự nó cứu
//    được bàn.
//  - undo 60: mạnh nhất và là thứ duy nhất sửa được SAI LẦM (trả lại cả thế
//    bàn lẫn mảnh vừa tiêu). Đắt gấp đôi swap là có chủ ý: nếu undo rẻ thì
//    người chơi bấm nó thay vì suy nghĩ, và cả game mất phần căng.
// Ví giả cho lúc test trên máy: >0 thì BlockBlastProfile ép coins về đúng số
// này mỗi lần nạp hồ sơ. ĐỂ 0 TRƯỚC KHI PUBLISH — cùng luật với BQ_CHEAT.
//
// ĐÃ TẮT (#218, chủ dự án: "bỏ hết cheat các game, giữ lại testads thôi").
// Lưu ý cho lần bật lại: nó ÉP ví về đúng số này mỗi lần nạp hồ sơ, tức là tiêu
// bao nhiêu cũng đầy lại sau khi ra vào sảnh — không đo được đường kiếm/tiêu
// coin thật khi còn bật. Và ví cheat KHÔNG chỉ sống trong RAM như chú thích cũ
// ngụ ý: _norm() ép coins rồi bất kỳ _save() nào sau đó (nhận điểm danh, bốc
// nhiệm vụ ngày mới, mua skin) cũng ghi luôn con số phồng xuống localStorage.
// Nên tắt cờ là hết cheat cho máy MỚI, còn máy đã chạy bản có cheat thì ví vẫn
// phồng — xem ghi chú "ví sót" ở cuối khối này.
var BB_CHEAT_COINS = 0;

/**
 * GIÀN GIÁO TEST đi kèm cheat, TÁCH RA thành cờ riêng.
 *
 * Trước đây hai thứ dưới đây bật chung với BB_CHEAT_COINS > 0:
 *   - vào ván là bàn đã có sẵn hai hàng đáy chừa đúng cột cuối (để soi quầng
 *     preview lúc sắp ăn hàng),
 *   - mở sảnh là cả ba nhiệm vụ bị bơm về "xong, chưa nhận" (để soi xu bay).
 * Cả hai đều ĐỔI THỨ NGƯỜI CHƠI NHÌN THẤY, mà lần này chủ dự án chỉ xin ví đầy
 * để thử booster. Dính chung thì mọi ván mới đều bắt đầu với bàn gần kín và
 * bảng nhiệm vụ lúc nào cũng sáng ba dấu tích — không còn chơi thử được nữa.
 * Nên tiền tách khỏi giàn giáo: bật cờ này chỉ khi thật sự cần soi hai hoạt
 * ảnh đó.
 */
var BB_CHEAT_SETUP = false;

/**
 * GIÀN GIÁO TEST thứ hai: vào ván là hết ván luôn, để soi BẢNG KẾT THÚC.
 *
 * Có mặt vì mọi thứ ở bảng đó — bố cục, số coin, và cú quảng cáo chèn khi bấm
 * TAP TO PLAY AGAIN — chỉ nhìn được sau khi bàn 8x8 kín. Chơi thật tới đó mất
 * khoảng mười lăm nước đặt mảnh, mỗi nước phải chụp màn đọc lại thế bàn rồi mới
 * biết kéo đi đâu; đủ đắt để lần nào cũng bỏ qua không test, mà bảng kết thúc
 * thì đợt nào cũng có việc phải sửa.
 *
 * Cách làm là _startRun đặt sẵn ba con số của ván rồi gọi _endGame(), KHÔNG dựng
 * một thế bàn tắc. Bản đầu định xếp ô đen trắng xen kẽ cho không mảnh nào đặt
 * được, nhưng BB_PIECES[0] là 'dot' 1x1: còn một ô trống là bàn còn đi được, mà
 * lấp kín 64 ô thì hàng nào cũng đủ tám ô và bị ăn sạch — không tồn tại thế bàn
 * nào vừa kín vừa không ăn. Đừng thử lại hướng đó.
 *
 * PHẢI về false trước khi publish bản thật, cùng lượt với BB_CHEAT_COINS và
 * BB_CHEAT_SETUP.
 */
var BB_CHEAT_JAM = false;

/**
 * Nút CHEAT ở sảnh (anh 01/11 "block blast thêm cheat gold (tăng, giảm)"): CHỈ gói test. Chuỗi gói lấy từ
 * NativeUtils.getPackageNameJS (nướng cứng trong JS) như SS_CHEAT_PKGS / AL_CHEAT_PKGS, nên bản app khác dùng chung
 * phần game trên CDN không bao giờ thấy nút. Bảng cheat: mỗi nút cộng / trừ BB_CHEAT_GOLD xu ngay vào ví (không âm);
 * ALL MISSIONS (anh 01/11) đưa mọi nhiệm vụ hôm nay chưa nhận lên đủ mục tiêu.
 */
var BB_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var BB_CHEAT_GOLD = [100, 1000, -100, -1000];

function bbCheatOn() {
    var pkg = (typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS) ? NativeUtils.getPackageNameJS() : '';
    return BB_CHEAT_PKGS.indexOf(pkg) >= 0;
}

var BB_BOOSTERS = [
    { id: 'swap',   name: 'SWAP',   cost: 30, ico: 'swap' },
    { id: 'hammer', name: 'HAMMER', cost: 45, ico: 'hammer' },
    { id: 'undo',   name: 'UNDO',   cost: 60, ico: 'undo' }
];

function bbBoosterDef(id) {
    for (var i = 0; i < BB_BOOSTERS.length; i++) if (BB_BOOSTERS[i].id === id) return BB_BOOSTERS[i];
    return null;
}

// ── Bố cục: ĐO TRÊN MOCKUP anh duyệt (bb_mockup.png 01/11/2026) ─────────────────────
//
// Mockup vẽ màn dọc 374 px rộng = 500 đv (FIXED_WIDTH), cao 1024 px = 1369 đv. Mọi số dưới đây là số đo trên mockup
// theo đv, toạ độ y tính TỪ ĐỈNH màn xuống (đọc như mockup); hàm bố cục đổi sang trục y cocos (đi lên).
//
// Máy thật thấp hơn mockup (20:9 -> 1111, trừ banner còn ~1056; 16:9 -> 889). Thứ tự nhường chỗ:
//   1. các KHE co từ số mockup về sàn,
//   2. phần tử ngoài bàn (HUD, nút trợ giúp, khay) thu đều tới 0,78,
//   3. cuối cùng mới thu bàn cờ.
// Bàn giữ ô VUÔNG: mockup vẽ ô hơi cao (42,5 x 44,5 px) — giữ vuông, bàn 481 x 481 đặt giữa dải bàn của mockup.
var BB_MOCK_H = 1369;

var BB_M = {
    back:   { cx: 49, cy: 83, h: 65 },
    // Biển xu: mockup 120 đv thì chữ chỉ còn 56 đv -> ví 5 chữ số (25361) co còn ~55% (anh chê 01/11). 170: 5 chữ số
    // gần đủ cỡ, 6 chữ số còn ~85%. Mép trái 314 vẫn cách nút CHEAT (hết 214) và nằm trên hàng BEST (y 113..163).
    coin:   { r: 484, cy: 80, w: 170, h: 56, ico: 36, txt: 35 },
    best:   { cy: 138, w: 174, h: 49, crown: 32, txt: 36 },
    score:  { cy: 212, w: 222, h: 84, txt: 89 },
    hudH:   254,                       // đỉnh màn -> đáy hộp điểm
    board:  481,                       // khung bàn (bề ngang mockup 360 px)
    inset:  14.7,                      // mép khung -> mép lưới
    gapA:   68.5, gapAMin: 14,         // hộp điểm -> khung bàn
    gapB:   66.5, gapBMin: 14,         // khung bàn -> nút trợ giúp
    boost:  { cx: [98, 249, 401], d: 117, priceDy: 87, priceW: 90, priceH: 40, coin: 31, txt: 30 },
    boostH: 165,                       // đỉnh vòng nút -> đáy biển giá
    gapC:   18, gapCMin: 10,           // biển giá -> khay
    tray:   { w: 473, h: 207, cell: 40, pad: 16 },
    bot:    108, botMin: 16,           // đáy khay -> đáy màn
    fMin:   0.78
};

/**
 * Độ dày viền khung bàn so với cỡ gốc của mảnh board (Scale9), theo skin. Mockup: viền 14,7 đv trên bàn 481; mảnh
 * gen vẽ viền ~38 đv ở cỡ gốc -> 0,4. Khung pixel (tờ bb_extra, 01/11): hạt kim cương góc ~42 đv ở cỡ gốc, mockup
 * ~21 đv -> 0,5. Bàn co trên màn thấp thì viền co theo (xem _layoutStatic).
 */
var BB_BOARD_EDGE = { pixel: 0.5, paper: 0.4, felt: 0.4, glass: 0.4 };

/** Ô khay mảnh: mockup 40 đv (0,70 ô bàn; màn thấp bàn co thì cho tới 0,81 ô bàn) — mảnh dài tự co, xem bbTrayCell. */
var BB_TRAY_CELL_R = 40 / 56.8;

/**
 * Vùng an toàn mép trên (tai thỏ / Dynamic Island), đv cc.winSize: chỉ iOS dọc > 0 (GameUtils.safeTopDesign của portal);
 * Android / portal cũ chưa có hàm / node test = 0. Banner neo trên iOS đã tính cả phần này (AdsIOS cộng safeAreaInsets
 * vào chiều cao báo lên), nên chỗ trừ đỉnh lấy max(banner, bbSafeTop()).
 */
function bbSafeTop() {
    var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
    return st > 0 ? st : 0;
}

/**
 * Bố cục bàn chơi theo chiều cao CÒN LẠI (đã trừ banner). Trả toạ độ cocos (gốc dưới-trái), đv.
 * `f` = hệ số thu phần tử ngoài bàn (1 ở khổ mockup).
 */
function bbLayout(W, H) {
    W = Math.round(W); H = Math.round(H);
    var M = BB_M, sx = W / 500;
    var E = M.hudH + M.boostH + M.tray.h;                    // phần tử ngoài bàn ở f = 1
    var G = M.gapA + M.gapB + M.gapC + M.bot;
    var Gmin = M.gapAMin + M.gapBMin + M.gapCMin + M.botMin;
    var B = Math.min(M.board * sx, W - 8);
    var f = 1, t = 1, extra = 0;
    if (H >= E + G + B) {
        extra = H - (E + G + B);                             // màn còn cao hơn mockup: dồn xuống đáy
    } else if (H >= E + Gmin + B) {
        t = (H - E - B - Gmin) / (G - Gmin);
    } else {
        t = 0;
        f = (H - Gmin - B) / E;
        if (f < M.fMin) { f = M.fMin; B = H - Gmin - E * f; }
    }
    var gap = function (full, min) { return min + (full - min) * t; };
    var gA = gap(M.gapA, M.gapAMin), gB = gap(M.gapB, M.gapBMin), gC = gap(M.gapC, M.gapCMin);

    // y TỪ ĐỈNH xuống
    var hudBot = M.hudH * f;
    var boardTop = hudBot + gA;
    var boostTop = boardTop + B + gB;
    var trayTop = boostTop + M.boostH * f + gC;

    var inset = M.inset * B / M.board;
    var cell = (B - 2 * inset) / BB_COLS;
    var boardX = (W - B) / 2;
    var trayW = M.tray.w * sx, trayH = M.tray.h * f;

    var L = {
        W: W, H: H, f: f, sx: sx,
        cell: cell,
        // khung bàn
        plate: B, plateX: boardX, plateY: H - boardTop - B,
        // góc dưới-trái LƯỚI 8x8
        gridX: boardX + inset, gridY: H - boardTop - B + inset, grid: cell * BB_COLS,
        // HUD (tâm), toạ độ cocos
        back:  { x: M.back.cx * sx, y: H - M.back.cy * f, h: M.back.h * f },
        coin:  { x: (M.coin.r - M.coin.w / 2) * sx, y: H - M.coin.cy * f, w: M.coin.w * f, h: M.coin.h * f },
        best:  { x: W / 2, y: H - M.best.cy * f, w: M.best.w * f, h: M.best.h * f },
        score: { x: W / 2, y: H - M.score.cy * f, w: M.score.w * f, h: M.score.h * f },
        // nút trợ giúp: tâm vòng + tâm biển giá
        boost: { y: H - boostTop - M.boost.d * f / 2, d: M.boost.d * f,
                 py: H - boostTop - (M.boost.d / 2 + M.boost.priceDy) * f,
                 pw: M.boost.priceW * f, ph: M.boost.priceH * f,
                 xs: [M.boost.cx[0] * sx, M.boost.cx[1] * sx, M.boost.cx[2] * sx] },
        // khay: góc dưới-trái + cỡ; 3 ô khay chia đều bề ngang trong
        trayX: (W - trayW) / 2, trayY: H - trayTop - trayH, trayW: trayW, trayH: trayH,
        slotW: (trayW - 2 * M.tray.pad) / BB_WAVE,
        trayCell: Math.min(M.tray.cell * f, cell * BB_TRAY_CELL_R * 1.15),
        extra: extra,
        fits: f >= M.fMin && B >= 280
    };
    return L;
}

/**
 * Ô khay của MỘT mảnh: cỡ mockup (L.trayCell), co thêm khi mảnh quá dài cho ô khay (que 5 ô ngang trong ô khay 147 đv,
 * que 5 ô dọc trong khay cao 207). Dồn hết vào một chỗ để khay và cú nhấc lên bàn (scale theo __bbCell) cùng một số.
 */
function bbTrayCell(L, p) {
    var pad = 10 * L.f;
    return Math.min(L.trayCell, (L.slotW - pad) / p.w, (L.trayH - 2 * BB_M.tray.pad * L.f) / p.h);
}

// ── Bố cục SẢNH (mockup màn 1 + 3), y từ đỉnh, đv ──────────────────────────────────────────
var BB_LM = {
    // màn HOME
    logo:   { cy: 266, w: 401 },
    crown:  { cy: 407, h: 48 },
    best:   { cy: 459, w: 204, h: 48, txt: 33 },
    stack:  { top: 483, bot: 949 },     // dải tranh chồng khối (giữa đáy biển BEST và đỉnh PLAY)
    play:   { cy: 1009, w: 414, h: 120, txt: 80 },
    resume: { cy: 1128, w: 349, h: 85, txt: 45 },
    groupTop: 154,                      // đỉnh logo
    // thanh thẻ (đáy màn)
    tabs:   { cx: [87.6, 251, 412], w: 168, h: 127, bot: 36, icoDy: 19, ico: 56, lblDy: -30, txt: 26, lblW: 100 },
    // màn SKINS
    title:  { cy: 186, w: 386, h: 70, txt: 57 },
    // chồng khối 3D (bb_stack_<skin>.webp 470 px, khối chiếm 414 px ngang, đáy khối ở 78% cao ảnh): rộng 503 đv để
    // hàng khối rộng 443 đv và đáy hàng khối ở 902 đv như mockup màn 1 -> đáy bệ 1002 đv, thụt sau nút PLAY (đỉnh 949)
    stackImg: { w: 503, bot: 1002 },
    // cụm xem trước thẻ skin (frame prev_<skin>): [bề ngang, tâm cách đỉnh thẻ], đo trên mockup màn 3; tâm lệch phải 2
    prevs:  { pixel: [178, 137], paper: [181, 146], felt: [185, 141], glass: [181, 145], dx: 2 },
    // ô cảnh lót sau cụm xem trước (anh 01/11 "skin thêm nền bên dưới cho sinh động"): lề trái / phải / trên `edge` px
    // atlas (khung card tờ Codex bb_card_frame: viền 23 / 24 / 24 px, ảnh cảnh thò vào dưới viền 1-2 px cho kín, viền
    // card_rim đục vẽ đè lên), xuống tới
    // `bot` đv dưới đỉnh thẻ, `fade` đv cuối tan vào lòng thẻ màu `col`; `crop` = [x, y, rộng] vùng cắt trên ảnh
    // nền 720x1080 của skin (cao tự tính theo tỉ lệ ô): pixel mặt trời + phố + cầu, paper đồi + nhà, felt cuộn len,
    // glass ô kính màu
    cardScene: { edge: 22, bot: 232, fade: 56, col: [2, 24, 58],
                 crop: { pixel: [231, 110, 420], paper: [300, 30, 420], felt: [0, 0, 420], glass: [150, 60, 420] } },
    // nút CHEAT (gói test): ngay sau nút BACK
    cheat:  { gap: 14, w: 118, h: 54, txt: 27 },
    cards:  { cx: [127, 371], cy: [533, 930], w: 225, h: 370, nameDy: 259, nameTxt: 30,
              plateDy: 319, plateW: 183, priceW: 164, plateH: 54, plateTxt: 33, coin: 36 }
};

/** Đỉnh nhóm nút dưới (PLAY) tới đáy màn ở mockup = 1369 - 949. */
var BB_LM_BOT = BB_MOCK_H - 949;

// ── Popup GAME OVER (mockup màn 4), dy tính từ ĐỈNH khung xuống, đv ───────────────────────────
var BB_PM = {
    w: 452, h: 594, cy: 665,
    title:  { dy: 88, w: 363, h: 90, txt: 55 },
    label:  { dy: 177, txt: 38 },
    score:  { dy: 238, txt: 96 },
    best:   { dy: 323, txt: 41, crown: 40 },
    coin:   { dy: 385, txt: 53, ico: 45 },
    btn:    { dy: 496, w: 192, h: 119, cx: [-103, 104], txt: 40, txt2: 42 }
};

// ── Chuyển động popup / sảnh (anh 01/11: "làm action popup, lobby cho sinh động") ─────────────────
// Popup (bbDialog, điểm danh, GAME OVER): lớp phủ tối dần trong scrimT, khung bung từ popK0 lên đủ cỡ quá đà chút ít
// (easeBackOut, popT); đóng thì rút về outK + phủ nhạt dần rồi gỡ (outT). GAME OVER: điểm đếm từ 0 sau countAt,
// dài 0.3 + điểm x countStep, không quá countMax.
// Sảnh (anh 01/11 lần 2: "effect xuất hiện ở lobby ... khối hình lâu lâu nhún, mission hiện từng cell ... nhẹ nhàng mà
// tinh tế"): vào trang (lần đầu mở sảnh / đổi thẻ) thì từng CỤM hiện lần lượt cách nhau grpGap giây, mỗi cụm grpT giây
// easeBackOut từ dạng grp[kiểu] = [cỡ đầu, dx, dy đv]: drop = logo rơi xuống, pop = bật ra (biển, nút, thẻ skin), rise =
// chồng khối nhô lên, row = hàng nhiệm vụ trượt vào từ phía thẻ vừa bấm. Thanh tiến độ nhiệm vụ chạy từ 0 trong barT.
// Chồng khối HOME cứ squashGap giây nhún một lần (neo đáy bệ): nén squash[0..1] -> vươn squash[2..3] -> về; cụm khối
// xem trước thẻ skin nhún nhẹ hơn (prevSquash), lệch nhịp theo thẻ. Dựng lại vì bấm (nhận thưởng, mua) thì đứng yên.
// Nút mời bấm (PLAY, CLAIM, PLAY AGAIN) "thở" breathK; logo / tháp khối trôi, vương miện lắc, xu lật.
//
// Lần 3 (anh 05/11 "vào sảnh, mở popup chưa có hiệu ứng khiến user wow"), popup theo brief chung: phủ scrimT ~0,15 s,
// khung popK0 -> ~1,04 -> 1 trong popT. Thêm:
//   lead    — MỞ sảnh thì khung màn vào cùng nhịp đầu: BACK bật ra, ví trượt từ phải (grp.wallet), thanh thẻ trồi từ đáy
//             (grp.navUp); các cụm của trang nối sau. Đổi thẻ thì khung màn đứng yên. Ví đếm từ 0 sau walletAt giây.
//   land    — logo chạm chỗ: nhún theo bậc landSq (ngang, dọc), loé (bản cộng màu của chính logo lên flashOp trong flashIn
//             rồi tắt trong flashOut) + burstN hạt lấp lánh toả ra burstR đv; sau đó cứ logoFlashGap giây loé lại.
//   twk     — hạt lấp lánh pixel (chữ thập cắt từ ô trắng của skin, cộng màu) đổi cỡ theo BẬC twkSteps, mỗi bậc giữ twkHold
//             giây (giật nấc kiểu arcade); vùng lấp lánh nảy một hạt cỡ ~twkSize đv mỗi twkGap giây, bắt đầu sau twkAt.
//   float   — khối nhỏ của skin trôi lên sau chồng khối HOME: mỗi floatGap giây một khối ~floatSize đv, lên floatDy đv
//             trong ~floatT giây, đục tối đa floatOp.
//   shine   — vệt sáng (hai vạch nghiêng shineRot độ) quét qua nút mời bấm mỗi shineGap giây, mỗi lượt shineT giây.
//   item    — nội dung popup hiện SO LE: món đầu sau itemAt giây, cách nhau itemGap, mỗi món itemT giây từ cỡ itemK0
//             (easeBackOut); tiêu đề đóng dấu theo bậc stampSteps (mỗi bậc stampHold giây).
//   count   — con số (thưởng, tiến độ, xu ván) đếm lên giật nấc tối đa countSteps bậc trong countT giây.
//   today   — ô hôm nay của điểm danh: xu của ô sáng nhịp (bản cộng màu của chính xu, đục todayOp[0] <-> [1], mỗi
//             nhịp todayT giây) + cả ô thở + vệt sáng + lấp lánh + số thưởng đếm lên.
//   best    — NEW BEST đóng dấu theo bestSteps (giữ bestHold mỗi bậc) khi điểm đếm xong, kèm chùm lấp lánh.
//   dailyAt — popup điểm danh tự bật SAU khi sảnh hiện xong (bật cùng lúc thì lớp phủ che mất cả cú vào sảnh).
var BB_FX_UI = {
    popT: 0.25, popK0: 0.55, outT: 0.12, outK: 0.85, scrimT: 0.15,
    grpT: 0.34, grpGap: 0.075, barT: 0.5,
    grp: { drop: [0.9, 0, 120], pop: [0.55, 0, 0], rise: [0.94, 0, -45], row: [0.96, 80, 0],
           wallet: [0.9, 130, 0], navUp: [1, 0, -120] },
    squashGap: 3.4, squash: [1.035, 0.94, 0.985, 1.04], prevSquash: [1.04, 0.93, 0.98, 1.05],
    breathK: 1.05, breathT: 0.75,
    bobT: 1.6, logoBob: 7, stackBob: 5, crownRot: 5,
    coinSpinGap: 2.6, coinSpinT: 0.12,
    countAt: 0.25, countStep: 0.004, countMax: 0.9,
    armK: 1.14, armBeat: 1.1, armT: 0.32, armHalo: 1.34, armHaloOp: [150, 255], armHintOp: 90,
    walletAt: 0.3,
    landSq: [[1.07, 0.9], [0.97, 1.05], [1, 1]], landHold: 0.05,
    flashIn: 0.08, flashOut: 0.32, flashOp: 170, logoFlashGap: 4.2, burstN: 8, burstR: 120,
    twkSteps: [0.35, 0.75, 1, 0.7, 1, 0.4], twkHold: 0.06, twkGap: 0.3, twkSize: 28, twkAt: 0.8,
    floatGap: 1.1, floatSize: 22, floatDy: 170, floatT: 5, floatOp: 160,
    shineGap: 2.6, shineT: 0.42, shineOp: 140, shineRot: 18,
    itemAt: 0.14, itemGap: 0.07, itemT: 0.24, itemK0: 0.55,
    stampSteps: [1.3, 1.12, 0.96, 1.02, 1], stampHold: 0.045,
    countT: 0.45, countSteps: 10,
    todayT: 0.55, todayOp: [0, 200],
    bestSteps: [1.65, 1.35, 1.1, 0.95, 1.03, 1], bestHold: 0.055,
    dailyAt: 0.75
};
// Búa lên nòng (anh 01/11: "item nên đậm để báo đang dùng" — đầu ván bấm nhầm búa, kéo mảnh không được, tưởng treo):
// nút phóng armK + phập phồng armBeat mỗi armT giây, sau nút là quầng = chính mặt nút phóng armHalo cộng màu (opacity
// armHaloOp), dòng TAP A BLOCK nhấp nháy giữa bàn (armHintOp..255) tới khi hạ búa.

var BB_DRAG_LIFT_R = 1.4;

/**
 * Bốn tầng chữ nổi lúc nổ hàng, tính theo tỉ lệ chiều cao mặt bàn kể từ đáy.
 *
 * Trước đây mỗi chỗ tự chọn một số: chữ "Combo" và "CLEAR BOARD" cùng rơi vào
 * giữa bàn, "xK LINES" chỉ lệch xuống 40px — nổ dọn sạch bàn là bốn dòng chồng
 * lên nhau thành một đống không đọc nổi chữ nào. Gom về một chỗ, thứ tự trên
 * xuống theo mức độ hiếm: Combo → số hàng → điểm → dọn bàn.
 *
 * Khoảng hở dưới chữ Combo phải rộng gấp đôi các tầng còn lại: ảnh "Combo" gốc
 * cao gần một tầng rưỡi, lại còn phình lên 1,3 lần lúc tan, nên xếp đều tay thì
 * "xK LINES" (vốn tự bay lên 46px) vẫn thúc vào chân chữ.
 */
var BB_FX_ROW_COMBO = 0.70;
var BB_FX_ROW_LINES = 0.48;
var BB_FX_ROW_GAIN  = 0.34;
var BB_FX_ROW_BOARD = 0.18;

/**
 * TRẦN CỨNG số mảnh vụn cho MỘT lần nổ, tính bằng sprite.
 *
 * Nổ hình chữ thập 4 hàng là 29 ô; mỗi ô bốn mảnh thành 116 sprite sinh ra
 * trong cùng một khung hình, cộng thêm 29 ô gốc + 29 chớp trắng nữa. Trên máy
 * thật đó là một cú khựng thấy rõ ngay giữa khoảnh khắc đáng lẽ phải sướng
 * nhất. 48 mảnh = 12 ô đầu vẫn vỡ tung, mấy ô sau chỉ có chớp trắng + khối
 * phóng to — mắt không đếm được ô nào có vụn ô nào không, nhưng máy thì đếm.
 */
var BB_FX_SHARD_CAP = 48;

// Cho phép node chạy được cả trong node.js (mô phỏng headless) lẫn trong JSB.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        BB_COLS: BB_COLS, BB_ROWS: BB_ROWS, BB_CELLS: BB_CELLS, BB_WAVE: BB_WAVE,
        BB_PIECES: BB_PIECES, BB_GROUP_W: BB_GROUP_W, BB_PICK: BB_PICK,
        BB_TIGHT_FILL: BB_TIGHT_FILL, BB_WAVE_REROLL: BB_WAVE_REROLL,
        bbAvgPieceSize: bbAvgPieceSize, bbRng: bbRng, bbPickPiece: bbPickPiece,
        bbNewGrid: bbNewGrid, bbIdx: bbIdx, bbCanPlace: bbCanPlace, bbPlace: bbPlace,
        bbFits: bbFits, bbAnyFits: bbAnyFits, bbFindClears: bbFindClears,
        bbApplyClears: bbApplyClears, bbFilled: bbFilled, bbMakeWave: bbMakeWave,
        bbPreviewClears: bbPreviewClears, bbBandOutline: bbBandOutline,
        bbClearScore: bbClearScore, bbRunCoins: bbRunCoins, bbLayout: bbLayout, bbTrayCell: bbTrayCell, bbSafeTop: bbSafeTop,
        BB_PALETTE: BB_PALETTE, BB_BLOCK_TONE: BB_BLOCK_TONE,
        BB_RAINBOW_TONE: BB_RAINBOW_TONE, BB_FX_SHARD_CAP: BB_FX_SHARD_CAP,
        BB_CLEAR_BOARD_PT: BB_CLEAR_BOARD_PT, BB_PT_PER_CELL: BB_PT_PER_CELL,
        BB_STREAK_MUL: BB_STREAK_MUL, BB_BOOSTERS: BB_BOOSTERS
    };
}
