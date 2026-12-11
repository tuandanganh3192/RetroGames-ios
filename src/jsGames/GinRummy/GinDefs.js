/**
 * GinRummy — GinDefs.js — hằng số luật, mốc trận, thưởng, giá vật phẩm, bảng màu.
 *
 * ── VÌ SAO FILE NÀY CŨNG KHÔNG ĐƯỢC CHẠM `cc` ───────────────────────────
 *
 * Tài liệu chỉ bắt ba file GinMeld/GinState/GinAI phải chạy được dưới node. Nhưng
 * GinState chấm điểm bằng đúng mấy con số ở đây (KNOCK_MAX, GIN_BONUS, MATCH_TARGET),
 * nên `tools/gin-sim.js` require GinState là kéo theo GinDefs. Nếu ở đây có một
 * `cc.color` thôi thì node ném ReferenceError ngay dòng nạp, và cách chữa duy nhất
 * lúc đó là chép mấy con số sang tool — tức là hai bộ luật lệch nhau, đúng thứ đã
 * phải trả giá ở King Match (#420, #424).
 *
 * Nên MÀU Ở ĐÂY LÀ MẢNG [r,g,b] hoặc [r,g,b,a], không phải cc.color. Cùng cách
 * StackLobby (STK_UI) và Popups (POPUP_THEME_DEFAULT) đang làm; GinTable.js có hàm
 * `ginC()` dựng cc.color ngay lúc dùng.
 */

var GinDefs = {

    /* ── luật (§1) ───────────────────────────────────────────────────────── */

    HAND_SIZE: 10,          // mỗi người 10 lá, lá thứ 21 lật ngửa làm bãi thải

    // Deadwood tối đa còn được knock. Đây là con số làm nên cả game: hạ xuống 5
    // là gần như không ai knock được, nâng lên 15 là undercut biến mất.
    KNOCK_MAX: 10,
    BANNER: false,          // 14/09 (anh chot): 8 game ngang deu TAT banner trong ban
    RIG_MAX: 10,

    GIN_BONUS: 25,          // deadwood = 0
    BIG_GIN_BONUS: 31,      // 11 lá đều vào bộ, không cần bỏ lá
    UNDERCUT_BONUS: 25,     // người BỊ knock mà deadwood <= người knock

    // Big Gin mặc định BẬT (§1.5). Để thành cần gạt vì vài luật vùng bỏ nó, và vì
    // gin-sim cần tắt được để đo phần đóng góp của nó vào tỉ lệ Gin.
    BIG_GIN_ON: true,

    // Nọc còn ĐÚNG hoặc DƯỚI ngần này lá mà chưa ai knock ⇒ ván huỷ, chia lại,
    // người chia GIỮ NGUYÊN (§1.5).
    WASH_AT: 2,

    /* ── trận (§1.6) ─────────────────────────────────────────────────────── */

    MATCH_TARGET: 100,      // chơi tới 100 điểm
    GAME_BONUS: 100,        // thưởng cuối trận cho người thắng
    BOX_BONUS: 25,          // thưởng mỗi VÁN đã thắng (line/box bonus)

    /* ── cần gạt của AI (§5, §9.1) ───────────────────────────────────────── */

    // Lấy lá bãi khi nó giảm deadwood NHIỀU HƠN ngần này điểm. EASY hạ xuống 0 —
    // đó chính là thói quen "lấy lá bãi quá nhiều" ở §9.2, và là lỗ hổng người
    // chơi đọc được bài của nó.
    //
    // Tài liệu §5.1 ghi 5 và 1. ĐÃ HẠ xuống 2 và 0 theo số đo của gin-sim: với
    // 5/1 thì tỉ lệ lấy lá bãi chỉ còn 17,9% (NORMAL) và 34,4% (EASY), trong khi
    // mốc §9 là 28-36% và 45-55%. Bãi thải không ai nhặt là bàn Gin Rummy mất hẳn
    // một nửa phần đọc bài — người chơi không suy ra được máy đang gom gì.
    TAKE_GAIN_MIN: 2,
    TAKE_GAIN_MIN_EASY: 0,

    // Giá LỘ THÔNG TIN khi lấy lá bãi: lấy là đối phương biết ngay mình gom gì.
    // Chỉ HARD trả cái giá này (§9.1), nên chỉ HARD mới bỏ qua những lá lợi 2-3 điểm.
    TAKE_INFO_COST: 3,

    // Deadwood đang trên ngưỡng này thì lấy cả lá chỉ ghép vào "gần-bộ" (§5.1):
    // bài đang xấu thì một mảnh bộ tương lai đáng hơn 2 điểm hiện tại.
    TAKE_DESPERATE_DW: 20,

    // Hệ số công thức chấm lá bỏ (§5.2). Đặt tên theo đúng dòng trong tài liệu.
    DISC_POTENTIAL: 0.5,    // phá tiềm năng của chính mình  (NORMAL+)
    // Khớp thứ đối phương đang gom (HARD). HẠ 3.0 -> 1.8: đây là số hạng NẶNG
    // nhất trong sức mạnh của HARD sau epsilon — tắt hẳn (đặt 0) thì NORMAL thắng
    // 28,0% thay vì 23,5%. Không tắt vì "nó nhả lá mình đang chờ" chính là thứ
    // người chơi CẢM THẤY khi chọn cấp KHÓ; chỉ nới ra để cấp KHÓ thua được.
    DISC_OPP_READ: 1.8,
    DISC_DEAD: 0.4,         // lá "chết" đã bị bỏ nhiều      (NORMAL+)

    // Luật knock (§5.3). Ba con số dưới đây ĐÃ CHỈNH so với tài liệu (5 / 2 / 3)
    // sau khi đo bằng gin-sim: bộ số của tài liệu làm cả hai bên knock quá sớm,
    // tỉ lệ ván kết bằng Gin chỉ còn 5,6% (mốc §9 là 12-18%) và undercut 7,4%
    // (mốc 14-20%). Mà Gin và undercut là hai khoảnh khắc ĂN TIỀN của game này —
    // một bàn Gin Rummy toàn knock nhỏ thì ván nào cũng giống ván nào.
    KNOCK_STOCK_LOW: 10,    // nọc dưới ngần này lá thì knock luôn
    KNOCK_SAFE_DW: 2,       // deadwood <= 2 thì knock luôn (tài liệu: 5)
    KNOCK_OPP_TAKES: 3,     // đối phương đã lấy >= 3 lá bãi ⇒ nó sắp xong
    // KHÔNG BAO GIỜ knock với deadwood 8..10 khi nọc còn hơn ngần này lá.
    // Đây chính là chỗ AI kém tự thua (§5.3), nên nó là ngưỡng CỨNG ở NORMAL/HARD.
    KNOCK_FEAR_STOCK: 20,
    KNOCK_FEAR_DW: 8,
    // Chờ Gin tối đa mấy lượt rồi thôi, knock. ĐÃ TRẢ VỀ 3 như tài liệu: bản thử
    // 6 làm ván dài 14,8-15,7 lượt (mốc §9 là 9-14) mà chẳng đổi được tỉ lệ thắng
    // — cả hai bên chỉ cùng ngồi ôm bài lâu hơn.
    KNOCK_WAIT_MAX: 3,

    // EASY chờ bao nhiêu lượt CÓ QUYỀN knock rồi mới chịu knock.
    //
    // ĐO RỒI MỚI CHỐT 1, và con số này là chỗ đo ra kết quả TRÁI với dự đoán:
    //   wait 0 (knock ngay) → NORMAL thắng 77,3% · Gin 4,3% · ván 13,2 lượt
    //   wait 1              → NORMAL thắng 72,8% · Gin 7,8% · ván 14,2 lượt
    //   wait 2              → NORMAL thắng 69,5% · Gin 10,7% · ván 15,0 lượt
    //   wait 4              → NORMAL thắng 64,0%
    // Tức là CHỜ LÀM EASY MẠNH LÊN, không yếu đi — chờ thêm một lượt là thêm một
    // lần bốc để hạ deadwood, đó là nước hay chứ không phải nước dở. Nên đây KHÔNG
    // phải "khuyết điểm của cấp dễ" như bản đầu ghi; nó chỉ là cần gạt vặn tỉ lệ
    // thắng, và 1 là chỗ duy nhất vừa nằm trong mốc 70-78% vừa cho Gin 6-10%.
    EASY_KNOCK_WAIT: 1,

    // Mô phỏng xác suất Gin của HARD (§9.3). 200 lần thử ≈ 3ms trên máy phát
    // triển; ngân sách là 8ms/lượt đo trên BlueStacks A11, nên nếu vượt thì HẠ
    // XUỐNG 120 chứ đừng bỏ hẳn — nó là thứ duy nhất làm HARD khác NORMAL một
    // cách người chơi cảm nhận được.
    // Ba con số dưới đây HẠ so với bản đầu (200 / 3 / 0.85) VÌ TIỀN CPU, không
    // phải vì cân bằng. Đo bằng gin-sim: đặt HARD_TRIALS=1 (tức là phá hẳn phần
    // mô phỏng Gin) chỉ đổi tỉ lệ thắng của NORMAL từ 23,5% xuống 22,3% — nằm
    // trong sai số của 400 trận. HARD_WAIT_DISCOUNT vặn từ 0,2 tới 2,0 cũng chỉ
    // nhúc nhích 22,8% ↔ 23,5%. Cả cỗ máy đoán Gin này gần như KHÔNG đóng góp gì
    // vào sức mạnh của HARD; sức mạnh thật nằm ở epsilon = 0 và ở `_oppWants`.
    // Vậy thì chạy nó với nửa ngân sách, cho vừa trần 8ms/lượt trên BlueStacks.
    HARD_TRIALS: 120,
    HARD_LOOKAHEAD: 2,      // mô phỏng 2 lượt bốc tới
    HARD_WAIT_DISCOUNT: 0.70,   // chiết khấu rủi ro của việc chờ Gin

    /* ── nhịp suy nghĩ (§08 luật 4) ──────────────────────────────────────── */

    // complexity truyền vào CardBot.thinkDelay. KHÔNG phụ thuộc cấp độ — nếu
    // không, người chơi đọc được độ khó qua thời gian nghĩ.
    CX_DRAW: 0.25,
    CX_DISCARD: 0.55,
    CX_KNOCK: 1,

    /* ── tiền (15/09, anh chốt: cược theo điểm như Gin ngoài đời) ──────────── */

    // Mỗi ván, người thua trả người thắng `điểm × đơn vị`. Ván Gin dao động
    // 3 → ~80 điểm nên đơn vị phải nhỏ; Big Gin ở đơn vị 5 là 400 coin.
    // Kết trận (tới 100) nhất + TgKit.MATCH_REWARD.win.
    UNIT_CHOICES: [1, 2, 5],
    UNIT_DEFAULT: 2,
    BROKE_PTS: 25,          // ví < đơn vị × 25 (một ván trung bình) là phá sản -> về sảnh
    FORFEIT_PTS: 20,        // 20/09: bo cuoc giua van = thua unit x 20 (xem TgKit._tgHandRisk)

    /* ── giá vật phẩm ở sảnh ─────────────────────────────────────────────── */

    // Chỉ bán ĐÚNG MỘT thứ. Gin Rummy không có undo (bỏ lá xuống bãi là công khai,
    // "hoàn tác" đồng nghĩa với xoá trí nhớ của đối thủ — tức là gian lận), không
    // có wild, không có "thêm lá". Bày một quầy bốn ô mà ba ô vô nghĩa thì cửa
    // hàng trông như chép từ game khác sang.
    PRICE_PEEK: 150,        // 1 lượt "xem nửa tay của máy" (28/09: nửa tay, liền nhau; trước là 3 lá), đổi bằng coin thay vì xem quảng cáo

    /* ── quảng cáo (§7) ──────────────────────────────────────────────────── */

    // Sàn 60 giây giữa hai lần chiếu ở cú tap NEXT HAND. Ván Gin chỉ 3-5 phút và
    // một trận tới 100 điểm là 5-8 ván; không có sàn thì người chơi ăn 8 lần
    // interstitial trong 20 phút.
    AD_HAND_FLOOR_MS: 60000,
    AD_PLACEMENT: 'Gin',

    /* ── khung màn (§6) ──────────────────────────────────────────────────── */

    W: 800,
    H: 500,

    FONT: 'res/fonts/font_helve.ttf',

    /* ── bảng màu — MẢNG SỐ, xem ghi chú đầu file ────────────────────────── */

    C: {
        ink:        [236, 240, 236],       // chữ chính trên nền dạ
        ink2:       [156, 186, 168],       // chữ phụ
        gold:       [255, 214,   0],       // coin, điểm
        // Khung nhóm BỘ và nhóm LẺ dưới tay người chơi. Xanh = đã vào bộ, xám =
        // còn lẻ. Đây là tính năng bán game (§6): người mới không tự nhìn ra bộ.
        meldBox:    [ 74, 186, 122,  90],
        looseBox:   [ 18,  40,  30, 120],
        meldEdge:   [120, 226, 160, 220],
        looseEdge:  [110, 132, 120, 160],
        // DEADWOOD: đổi sang xanh khi <= KNOCK_MAX. Đây là tín hiệu duy nhất báo
        // "bấm KNOCK được rồi", nên hai màu phải khác nhau rõ ở ngoài nắng.
        dwHigh:     [232, 176, 120],
        dwLow:      [120, 240, 160],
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
    }
};

// Cho tools/gin-sim.js require() thẳng dưới node — xem ghi chú đầu file.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GinDefs: GinDefs };
}
