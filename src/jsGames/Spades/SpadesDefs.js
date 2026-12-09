/**
 * Spades — SpadesDefs.js — hằng số trận, thưởng, giá vật phẩm, bố cục, bảng màu.
 *
 * ── FILE NÀY KHÔNG ĐƯỢC CHẠM `cc` ────────────────────────────────────────
 *
 * `tools/spades-sim.js` require() SpadesState + SpadesAI để chạy hàng nghìn trận
 * dưới node. Hai file đó đọc mốc trận ở đây (MATCH_TARGET), nên một dòng
 * `cc.color` trong file này là bộ mô phỏng ném ReferenceError ngay lúc nạp, và
 * cách chữa nhanh nhất lúc đó sẽ là CHÉP mấy con số sang tool — tức hai bộ luật
 * lệch nhau, đúng cái giá đã trả ở King Match (#420, #424).
 *
 * Nên MÀU Ở ĐÂY LÀ MẢNG [r,g,b] hoặc [r,g,b,a]. `SpadesTable.c()` dựng cc.color
 * ngay lúc dùng. Cùng cách GinDefs / StackLobby / Popups đang làm.
 *
 * ── BỐ CỤC 800x500, CHỐT MỘT CHỖ ─────────────────────────────────────────
 *
 * Bốn người ngồi bốn phía nên mọi toạ độ đều là "phía nào" chứ không phải một
 * cột thẳng. Rải magic number trong SpadesTable là mỗi lần nhích một chỗ phải
 * đi tìm ba chỗ khác — nhóm hết vào `L` dưới đây.
 *
 *      y 500..448   thanh HUD của CardTable
 *      y 448..390   BẮC (đồng đội): quạt bài úp + bảng tên
 *      y 390..170   giữa bàn: vòng đang đánh, hai bên là TÂY / ĐÔNG
 *      y 280..170   hai bảng ĐIỂM (trái) và VÁN (phải)
 *      y 170..120   bảng tên NAM
 *      y 120..30    tay bài người chơi
 */

var SpadesDefs = {

    /* ── mốc trận (§1) ───────────────────────────────────────────────────── */

    // Đích 500 điểm là luật phổ thông, nhưng trên điện thoại quá dài: 09/11/2026 đo
    // 3000 trận/ô (harness match_len) - EASY 16,7 ván ~32 phút (25 % trận > 20 ván,
    // bot EASY bị SET ~8 lần/trận nên điểm cứ cộng rồi trừ), NORMAL/HARD 11,3 ván
    // ~22 phút. Anh: "đánh mãi ko kết thúc" -> chốt 300 cho MỌI bàn: EASY 8,8 ván
    // ~17 phút, NORMAL/HARD 6,2 ván ~12 phút; phạt 10 bag vẫn còn (EASY ~0,7/trận).
    // Bàn đang dở lưu mốc cũ thì `SpadesState.restore` hạ về mốc này.
    MATCH_TARGET: 300,

    ALLOW_BLIND_NIL: true,

    /* ── nhịp diễn hoạt ──────────────────────────────────────────────────── */

    // Nghỉ giữa hai nước bài. Nhân với CardBot.speedMul để chế độ test tăng tốc
    // được mà không phải sửa từng con số.
    BEAT: 0.34,
    // Vòng đủ 4 lá thì đứng lại ngần này giây TRƯỚC khi gom về người thắng.
    // Dưới 0,5s là người chơi không kịp đọc mình vừa thua vì lá nào.
    TRICK_HOLD: 0.62,
    TRICK_FLY: 0.30,
    // Nhịp nói cược của máy. Chậm hơn nhịp đánh vì đây là lúc người chơi đang
    // ĐỌC cược của ba người kia để quyết cược của mình.
    BID_BEAT: 0.46,

    CX_BID: 1,          // complexity truyền vào CardBot.thinkDelay
    CX_PLAY: 0.5,

    /* ── tiền (15/09, anh chốt: cùng cơ chế mỗi-ván-một-khoản của cả 8 game) ── */

    // Mỗi ván: (điểm phe mình − điểm phe kia) × đơn vị. Nil +100 / set −bid×10
    // tự thành khoản lớn vì chúng là cú nhảy điểm lớn — không cần bảng thưởng
    // thành tích riêng. Một ván Spades chênh ±30…±200 điểm nên đơn vị nhỏ.
    // Kết trận (MATCH_TARGET) nhất + TgKit.MATCH_REWARD.win.
    UNIT_CHOICES: [1, 2, 5],
    UNIT_DEFAULT: 1,
    BROKE_PTS: 100,         // ví < đơn vị × 100 là phá sản -> về sảnh
    FORFEIT_PTS: 40,        // 20/09: bo tran giua chung = thua unit x 40 (xem TgKit._tgHandRisk)

    /* ── quầy hàng ở sảnh ────────────────────────────────────────────────── */

    // Bán ĐÚNG MỘT món, cùng lý do đã ghi ở GinDefs: bày bốn ô mà ba ô vô nghĩa
    // thì cửa hàng trông như chép từ game khác.
    //
    // Món này là "xem bài đồng đội" — thứ duy nhất trong Spades vừa giúp thật
    // vừa không phải gian lận. Cược mù mối là chỗ người mới sai nhiều nhất: họ
    // không biết đồng đội có bao nhiêu vòng nên cả phe hoặc cược thừa (ăn -100
    // vì set) hoặc cược thiếu (dồn bag). Nhìn bài đồng đội MỘT LẦN trước khi
    // nói cược đúng bằng việc được bàn trước, thứ mà bàn Spades thật cho phép
    // bằng lời (bidding conventions) nhưng app một người thì không.
    PRICE_PEEK: 150,
    // 06/11 (anh: "khi an peek, danh sach bai cua user hien lau hon, khoang 30s, co option tat"): 4 -> 30 giay, bang
    // co nut X dong som (dong ho luot cuoc DUNG khi popup mo - TgKit._clockTick).
    PEEK_SEC: 30,

    /* ── quảng cáo (§7) ──────────────────────────────────────────────────── */

    // Sàn giữa hai lần chiếu ở cú tap NEXT HAND. Một trận 300 điểm là 6-9 ván;
    // không có sàn thì người chơi ăn hơn chục interstitial trong nửa giờ.
    AD_HAND_FLOOR_MS: 75000,
    AD_PLACEMENT: 'Spades',

    // 14/09 (vo Tongits Go): dong ho luot cua minh, dong CHEAT trong menu (ban test), banner trong ban.
    USER_SEC: 15,
    BANNER: false,

    /* ── khung màn ───────────────────────────────────────────────────────── */

    W: 800,
    H: 500,

    FONT: 'res/fonts/font_helve.ttf',

    /* ── tên bốn chỗ ngồi ────────────────────────────────────────────────── */

    // Thứ tự khớp seat 0..3 của SpadesState. ASCII sạch: font_helve chỉ có 246
    // codepoint và thiếu glyph thì nó vẽ ra cả một đoạn thông báo "Font chữ UTM
    // sử dụng..." nướng sẵn trong file (xem CardTable._buildHud).
    SEATS: ['SOUTH', 'EAST', 'NORTH', 'WEST'],

    /* ── bố cục, xem sơ đồ đầu file ─────────────────────────────────────── */

    L: {
        handY: 78,              // tâm tay bài người chơi
        handScale: 0.80,
        handStep: 48,           // bước giữa hai lá kề nhau
        handLift: 15,           // lá đang chọn nhô lên ngần này

        botScale: 0.30,
        botStep: 13,

        // ── NGÂN SÁCH DỌC, ĐO CHỨ KHÔNG ĐOÁN (#572) ─────────────────────
        //
        // `CardSprite` cỡ danh nghĩa 72x101 — KHÔNG phải 144x202 của khung
        // atlas, sprite con tự thu 0,5. Cao thật một lá = 101 * scale:
        //   tay bài 0,80 -> 80,8  ·  lá vòng 0,62 -> 62,6  ·  bài úp 0,30 -> 30,3
        //
        // Cột phía BẮC là chỗ chật nhất. Từ mép trên lá vòng BẮC lên đáy thanh
        // HUD (`top` = H - 52 = 448) phải nhét vừa: bảng tên cao 44 + quạt bài
        // úp cao 30,3 + ba khe hở. Với trickScale 0,72 cũ, lá vòng BẮC ăn lên
        // tới 386 nên chỉ còn 62 đơn vị cho 74,3 đơn vị đồ — quạt bài bị đẩy
        // xuống cắt ngang chữ "BAC (PARTNER)", đúng lỗi #572 đo trên máy. Hạ
        // scale còn 0,62 mở ra 89,7 đơn vị, khe hở ~5 mỗi chỗ.
        //
        // Phía NAM chặn ở dưới: mép trên tay bài ở 118,4 nên bảng tên NAM không
        // xuống dưới 144, kéo theo lá vòng NAM không lên trên 171. Hai đầu ép
        // lại là lý do trickY phải nằm quanh 265 chứ không nhích được mấy.
        //
        // Toạ độ Y của bảng tên và quạt bài KHÔNG để ở đây: chúng tính theo
        // `this.top` bên SpadesTable._build / _seatFan, vì `top` phụ thuộc
        // HUD_H của CardTable chứ không phải hằng số của game.

        sideX: 108,             // tâm quạt bài TÂY (ĐÔNG lấy W - sideX)

        // trickX BỎ KHÔNG DÙNG: 400 là nửa của cỡ THIẾT KẾ 800, mà màn thật rộng
        // 888,9 (xem #570). SpadesTable tự tính `this.cx = this.W / 2`.
        trickY: 265,
        trickScale: 0.62,
        trickDX: 84,            // lá của TÂY/ĐÔNG lệch ngang ngần này
        trickDY: 62,            // lá của NAM/BẮC lệch dọc ngần này

        southPlateY: 145,

        panelY: 172,
        panelW: 176,
        panelH: 108,
        panelPad: 12
    },

    /* ── bảng màu — MẢNG SỐ, xem ghi chú đầu file ───────────────────────── */

    C: {
        ink:        [236, 240, 236],
        ink2:       [156, 186, 168],
        gold:       [255, 214,   0],

        // Phe mình / phe đối thủ. Hai màu này phải phân biệt được ở ngoài nắng
        // vì bốn bảng tên quanh bàn chỉ dựa vào chúng để nói ai cùng phe với ai.
        us:         [126, 216, 255],
        them:       [255, 168, 132],

        // Bảng tên của người ĐANG ĐẾN LƯỢT. Sáng hẳn lên, không dùng viền mảnh:
        // bàn có bốn bảng giống nhau, viền 2px không đủ để mắt bắt được lượt đã
        // chuyển sang ai.
        turnEdge:   [255, 236, 140, 235],
        plate:      [ 14,  44,  32, 232],
        plateEdge:  [ 78, 142, 108, 190],

        // Cảnh báo bag. Đổi sang đỏ khi phe đã dồn >= BAG_WARN bag: người chơi
        // KHÔNG tự nhìn ra -100 đang đến, và §1 chốt bag phải hiện rõ chứ không
        // thì quả phạt đọc như ngẫu nhiên.
        bagOk:      [156, 186, 168],
        bagWarn:    [255, 150, 120],

        nil:        [212, 168, 255],

        btn:        [ 40, 120,  78, 240],
        btnEdge:    [120, 226, 160, 220],
        btnOff:     [ 44,  58,  50, 220],
        btnOffEdge: [ 92, 108,  98, 160],
        btnHot:     [190, 132,  36, 245],
        btnHotEdge: [255, 208, 110, 220],

        panel:      [ 12,  38,  27, 244],
        panelEdge:  [ 92, 176, 132, 210],

        win:        [120, 240, 160],
        lose:       [244, 132, 132]
    },

    // Dồn tới ngần này bag là bắt đầu tô đỏ. 7 chứ không phải 9: người chơi cần
    // hai-ba ván để kịp đổi cách chơi (cược cao hơn, thả vòng ít hơn), báo ở 9
    // là báo lúc không làm gì được nữa.
    BAG_WARN: 7
};

// Cho tools/spades-sim.js require() thẳng dưới node — xem ghi chú đầu file.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SpadesDefs: SpadesDefs };
}
