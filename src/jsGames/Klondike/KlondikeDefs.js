/**
 * Klondike (hiển thị là "Solitaire") — hằng số dùng chung.
 *
 * File này KHÔNG được đụng tới `cc`. KlondikeState.js require nó, mà State thì
 * phải chạy được dưới node cho tools/klondike-solver.js (00-TONG-QUAN §193).
 * Mọi thứ ở đây là số và bảng tra, không có node, không có màu cocos.
 *
 * Bảng điểm lấy đúng Microsoft Solitaire "Standard" — không phải vì nó hay, mà
 * vì người chơi Mỹ đã thuộc lòng nó ba mươi năm nay. Tự nghĩ ra bảng điểm khác
 * là tự chuốc một sao trên store.
 */

var KlondikeDefs = {

    // ---- Bố cục, khung 500x800 (01-SOLITAIRE-KLONDIKE §8) -----------------
    W: 500,
    H: 800,
    FONT: 'res/fonts/font_helve.ttf',

    // Bài gốc trong atlas là 72x101. Bảy cột x 72 = 504 > 500, tràn. Thu 0.92
    // được 66x93. Không thu nhỏ nữa: dưới 66 thì pip góc lá bài nhoè, mà pip góc
    // là thứ duy nhất đọc được khi bài chồng nhau chỉ hở 22px.
    //
    // Bảy cột 66 là 462, còn 38 điểm để chia. Bản đầu dồn hết vào lề (19 mỗi
    // bên, khe giữa cột 0) — nhưng bảy cột dán sát nhau thì hai lá đen cạnh nhau
    // đọc thành MỘT lá rộng gấp đôi, và tay thả bài trượt cột liên tục. Khe giữa
    // cột đáng giá hơn lề: 4 điểm khe x 6 = 24, lề còn 7 mỗi bên. Lề mỏng không
    // sao vì mép màn không phải chỗ ai thả bài.
    CARD_SCALE: 0.92,
    CARD_W: 66,
    CARD_H: 93,
    COLS: 7,
    COL_GAP: 4,
    MARGIN_X: 7,

    // Khoảng hở giữa hai lá chồng nhau trong một cột.
    //
    // Ba số này là mức TRẦN, không phải mức dùng: `KlondikeBoard._upOffset()`
    // chỉ BÓP xuống chứ không bao giờ nới ra. Nên đặt trần theo trường hợp xấu
    // nhất (cột 13 lá) là bàn lúc chia — cột dài nhất mới 7 lá — chỉ dùng ~24%
    // chiều cao có sẵn, bài dồn thành một cục ở đỉnh và hai phần ba bàn để
    // trống. Trần phải đặt theo cột NGẮN, để cột dài tự bóp về sàn.
    OFF_DOWN: 14,     // lá úp: chỉ cần thấy là "còn mấy lá nữa"
    OFF_UP: 34,       // lá ngửa: hở đủ đọc cả pip góc lẫn hình giữa
    OFF_UP_MIN: 14,   // cột nào dài quá thì tự bóp xuống, sàn là 14

    BAR_H: 56,        // thanh trên: nút thoát, tên game, xu
    TOP_ROW_H: 110,   // hàng nọc + bãi thải + 4 nền
    // 18/09 (anh chot): 46 -> 62 va dai nay LEN TREN, nam ngay duoi HUD. Ba
    // con so diem/gio/nuoc o cao 46 bi chu nhan va chu so chen nhau.
    // 18/09 dot 2 (anh chot): 62 -> 80. Ba con so nay la thu duy nhat tren
    // man doc noi van dang di the nao; in co 24 thi no be bang nhan cua chinh
    // no o may game khac.
    STATS_H: 80,      // hàng ĐIỂM / giờ / nước (nam duoi HUD)
    // 60 -> 78: bon nut gio co ICON phia tren chu, giong dai vat pham TriPeaks.
    BTN_H: 78,        // hàng UNDO / HINT / AUTO / NEW

    // ---- Luật -------------------------------------------------------------
    DRAW_1: 1,
    DRAW_3: 3,

    // ---- Bảng điểm Standard (§1.5) ---------------------------------------
    //
    // Nền -> cột là ÂM 15 dù đó là nước đi hợp lệ và đôi khi bắt buộc: nó tồn
    // tại để gỡ A bị kẹt, không phải để đi tới đi lui ăn điểm.
    SCORE: {
        WASTE_TO_TABLEAU: 5,
        WASTE_TO_FOUNDATION: 10,
        TABLEAU_TO_FOUNDATION: 10,
        FLIP: 5,
        FOUNDATION_TO_TABLEAU: -15,
        REDEAL_DRAW1: -100,   // chia 3 KHÔNG bị phạt: ở chia 3 vòng lại là bắt buộc
        TIME_BONUS_NUM: 700000,
        TIME_BONUS_MIN_SEC: 30
    },

    // ---- Vegas ------------------------------------------------------------
    VEGAS: {
        BUY_IN: -52,          // mua bộ bài, 1 đô một lá
        PER_CARD: 5,          // mỗi lá lên nền
        FULL_WIN: 208         // 52 x 5, lãi ròng +156
    },

    // ---- Kinh tế (§9) -----------------------------------------------------
    FREE_UNDO: 3,
    FREE_HINT: 3,
    /* 19/09 (tools/solo-econ-sim.js): 20 / 30 -> 30 / 45.
     *
     * Khong phai de lam kho nguoi choi - ba luot dau moi thu van mien phi, va
     * ban do cho thay nguoi choi cuong do trung binh gan nhu khong bao gio
     * cham toi cai gia nay. Ly do la CHO DI RA cua vi.
     *
     * Klondike chi co hai cho tieu tien: undo/hint, va nam cai ao bai 1200
     * (mua mot lan la xong doi). Voi gia cu, mot nguoi choi nhieu + xem het
     * video ket thang thu 30 voi gan 7 nghin coin nam khong - luc do moi con
     * so thuong trong game deu thanh vo nghia. Khong the them cho tieu (bang
     * gia ao bai/ni la cua CHUNG 10 game, sua la dong ca tam game ngang), nen
     * cho tieu duy nhat rieng cua game nay phai gong len.
     */
    COST_UNDO: 30,
    COST_HINT: 45,
    AD_UNDO_BONUS: 3,         // xem quảng cáo thưởng: +3 lượt undo

    REWARD_WIN: 50,
    REWARD_FAST: 25,

    /* HE SO THUONG THEO DO KHO (19/09, tools/solo-econ-sim.js).
     *
     * Do tren dung bang hat giong game dang phat, 150 van moi o, bot NORMAL
     * dong vai nguoi choi trung binh:
     *
     *     draw1 easy   93%      draw3 easy    35%
     *     draw1 medium 37%      draw3 medium   0%
     *     draw1 hard    1%      draw3 hard     0%
     *
     * Mot phan thuong PHANG tren cai bang do la hai lan sai cung mot luc:
     * draw1/easy thang 93% nen no la may in tien (50 + 25 nhanh + moc chuoi 5
     * gan nhu chac chan), con draw1/hard va ca hai ngan cua draw3 thi mot
     * thang khong ra noi mot dong - nguoi chon do kho cao bi PHAT vi da chon
     * kho hon.
     *
     * He so nay tra lai dung nghia cho cai can gat do kho: chon kho hon thi an
     * dam hon. Khong dung nghich dao ti le thang (1/0,01 = 100 lan) - phan
     * thuong phai la mot li do de thu, khong phai mot to ve so.
     */
    REWARD_DIFF: { easy: 0.6, medium: 1.0, hard: 2.2 },
    REWARD_DRAW3: 1.6,        // chia 3 kho hon chia 1 o MOI ngan
    FAST_SEC: 180,
    STREAK_REWARD: { 2: 30, 3: 60, 5: 150 },
    LOBBY_AD_REWARD: 40,
    LOBBY_AD_MAX_DAY: 5,

    // Hai giá này KHÔNG còn là nguồn sự thật. Cửa hàng skin là của chung sáu
    // game bài nên bảng giá nằm ở CardKit/CardSkins.js — Hearts không thể đi
    // hỏi KlondikeDefs. Giữ lại đúng số cũ cho khớp, ai sửa giá thì sửa bên
    // CardSkins.BACKS/FELTS, không sửa ở đây.
    PRICE_CARD_BACK: 1200,    // = CardSkins.BACKS[*].price (18/09: 500 -> 1200)
    PRICE_FELT: 2400,         // = CardSkins.FELTS[*].price (18/09: 800 -> 2400)

    /* 06/11 (reskin KLONDIKE GOLD RUSH, anh: "Them phan mua skin theme ban choi va mat sau la bai nhe"): GIA RIENG
     * Klondike - agent Fable can bang sim (scratch-mh/klondike-reskin-art/econ/gia_skin_klondike.md, bang B): mon dau
     * ngay 3, ban dau ~ngay 6 (de danh), mon dat nhat ~ngay 19, ca shop ~2,7 thang voi nguoi choi deu.
     * Khoa = id CardSkins (giu id: do da mua luu theo id). KlondikeGold.install() ghi de `price` cua BACKS/FELTS luc vao
     * game va tra lai luc ra (8 game ngang van 1.200 / 2.400). File nay khong co `cc` - sim / tool require duoc.
     *   lung: CLASSIC 0, NUGGET / TIMBER 600, COMPASS / LANTERN / SNOWFLAKE 1200, AURORA / GOLD LEAF 2000
     *   ban : DAWSON PARLOR 0, YUKON RIVER 1500, MINER'S CABIN 2400, NORTHERN LIGHTS 3600, GOLD VAULT 5000 */
    SKIN_PRICE: {
        back: { red: 0, dots: 600, xmas: 600, unicorn: 1200, shield: 1200, cake: 1200, paw: 2000, diamond: 2000 },
        felt: { casino: 0, green: 1500, garden: 2400, carpet: 3600, ocean: 5000 }
    },

    // ---- Vị trí (dùng cho move.from / move.to) ----------------------------
    //
    // Nước đi là 6 số nguyên, không phải object lồng nhau: một ván đi hơn 200
    // nước, mà chụp ảnh 52 lá mỗi nước là đúng con đường đã gây SIGSEGV ở
    // drawnode-ve-lai-moi-khung-lam-crash.
    LOC_TABLEAU: 0,   // 0..6
    LOC_WASTE: 7,
    LOC_STOCK: 8,
    LOC_FOUNDATION: 9,  // 9..12, chỉ số nền = suit

    // ---- BOT (§12.1) ------------------------------------------------------
    //
    // Một hàm tính điểm duy nhất, dùng chung cho nút AUTO trong ván, bàn demo
    // ngoài sảnh và khâu chấm hạt giống. Ba nơi mà ba công thức là ba lần
    // lệch nhau.
    BOT_W: {
        FLIP: 120,
        EMPTY_COL: 90,
        FOUND_SAFE: 40,
        FOUND_NEEDED: -60,
        WASTE_TO_TABLEAU: 25,
        KING_TO_EMPTY: 70,
        DRAW: -30,
        SHUFFLE_RUN: -15   // dời chồng bài mà không lật được lá nào
    },

    // Ngân sách tìm kiếm dưới node. KHÔNG phải một lượt 200.000 nút mà 40 lượt
    // 20.000 nút: DFS đi dài một lèo hay kẹt hướng, chọn nhầm nhánh ở tầng ba
    // là cả trăm nghìn nút sau đó tiêu vào góc chết. Đo trên 40 ván chia 1,
    // cùng cỡ ngân sách: 1x200.000 được 65%, 20x20.000 được 80%.
    SOLVER_RESTARTS: 40,
    SOLVER_NODES_PER_TRY: 20000,
    SOLVER_MAX_NODES: 200000,   // còn giữ cho chỗ nào cần một lượt đơn

    // 8000 cho nút AUTO trong app — quá số này thì đi nước NORMAL tốt nhất rồi
    // dừng, không được phép treo hình để nghĩ (§12.3).
    AUTO_MAX_NODES: 8000,
    AUTO_MS_PER_FRAME: 12,
    AUTO_MOVE_DELAY: 0.25,

    // ---- Bảng màu -----------------------------------------------------------
    //
    // MẢNG [r,g,b] hoặc [r,g,b,a], KHÔNG phải cc.color: file này bị
    // tools/klondike-solver.js require dưới node (qua KlondikeState), mà dưới
    // node thì `cc` không tồn tại — một dòng cc.color ở đây là ReferenceError
    // ngay lúc nạp, và cách chữa duy nhất khi đó là chép hằng số sang tool, tức
    // là hai bộ luật lệch nhau. KlondikeBoard.c() dựng cc.color lúc dùng.
    // 19/09 (anh chot): "ben trong game, doi theme xanh la sang trang xam".
    //
    // Nen ban gio la mot tam anh phu den (xem CardTable._buildFelt), khong con
    // la mat ni xanh nua - ma bang mau nay van dung sac xanh la de "an theo
    // ni". Ket qua la moi o, moi nut deu deo mot lop xanh khong con cho nao de
    // an ve. Xam trung tinh thi no lui han ve sau, con mau thi de cho la bai
    // (do/den) va con so vang.
    //
    // Giu nguyen `gold`, `win`, `lose`: ba mau do mang NGHIA (tien, thang,
    // thua), khong phai mau trang tri.
    C: {
        ink:        [238, 240, 243],
        ink2:       [168, 176, 184],
        gold:       [255, 214,   0],

        // Ô nền rỗng và ô nọc rỗng: viền mảnh trên nền tối hơn một chút. Phải
        // thấy được ô trống ở đâu, nhưng không được sáng bằng lá bài thật.
        slot:       [ 26,  28,  32, 180],
        slotEdge:   [156, 162, 172, 150],

        btn:        [ 74,  78,  86, 240],
        btnEdge:    [190, 196, 206, 220],
        btnOff:     [ 48,  50,  55, 220],
        btnOffEdge: [100, 104, 112, 160],
        btnHot:     [190, 132,  36, 245],
        btnHotEdge: [255, 208, 110, 220],

        panel:      [ 22,  24,  28, 244],
        panelEdge:  [168, 174, 184, 210],
        win:        [120, 240, 160],
        lose:       [244, 132, 132]
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { KlondikeDefs: KlondikeDefs };
}
