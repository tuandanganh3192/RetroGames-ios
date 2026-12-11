/**
 * RoyalMatchGameLayer.js — lớp VẼ và ĐIỀU KHIỂN một màn Royal Match.
 *
 * Mô hình nằm ở RoyalMatchBoard.js và nó đi TRƯỚC lớp này một quãng: gọi
 * board.swap() một phát là mô hình đã ở trạng thái CUỐI, còn ở đây mới bắt đầu
 * chạy hoạt ảnh đuổi theo qua từng "nhịp". Hệ quả bắt buộc, và nó là gốc của
 * gần hết mã điều khiển trong file này:
 *
 *   TRONG LÚC CHẠY HOẠT ẢNH, ĐẦU VÀO PHẢI KHOÁ, VÀ KHÔNG ĐƯỢC HỎI LẠI MÔ HÌNH
 *   "ô này đang có gì" — mô hình trả lời theo trạng thái tương lai.
 *
 * Nên mọi thứ vẽ ra đều lấy từ các bản ghi trong nhịp (rm/dmg/add/mv/fx/got)
 * chứ không đọc board.cells. Chỉ khi chuỗi chạy xong (_onSettled) mới đồng bộ
 * lại toàn bộ với mô hình.
 *
 * ══ SPRITE THEO ID, KHÔNG THEO Ô ══
 *
 * `this._nodes` tra theo item.id chứ không theo chỉ số ô. Match-3 xáo vị trí
 * liên tục; bảng theo ô thì mỗi lần rơi phải dời cả bảng và chỉ cần lệch một
 * bước là sprite gắn nhầm viên. id thì không bao giờ đổi trong đời một viên.
 *
 * ══ BỐN CÁI BẪY CỦA DỰ ÁN NÀY, VÀ CHỖ CHÚNG BỊ CHẶN ══
 *
 *  1. KHÔNG removeAllChildren() trên scene — quét sạch con của scene là mất
 *     camera, màn đen dù cây node còn nguyên. Rời màn ở đây đi qua
 *     cc.director.runScene(new RoyalMatchGameScene()) chứ không dọn scene cũ.
 *
 *  2. KHÔNG drawCircle (bảy tham số, rất dễ truyền màu vào ô thứ sáu ra NaN) và
 *     KHÔNG drawSolidPoly (JSB không có, lỗi câm trong bản release). File này
 *     không gọi cái nào trong hai cái đó.
 *
 *  3. KHÔNG dn.clear() rồi vẽ lại DrawNode mỗi khung — rác cc.p làm hỏng bộ nhớ
 *     SpiderMonkey rồi SIGSEGV giữa trận. Cả file có ĐÚNG MỘT DrawNode (tấm nền
 *     mờ sau popup), vẽ một lần lúc dựng rồi chỉ bật/tắt setVisible.
 *
 *  4. Phím back cứng chỉ bắt được ở onKeyReleased.
 */

/* global RM_T, RM_G, RM_FONT, RM_BOOSTERS, RM_TOP_H, RM_BOT_H,
          RM_REVIVE_MOVES, RM_REVIVE_COST, RM_AD_COINS, RM_AD_LIMIT,
          RMBoard, RMLevels, RMAssets, RMProfile, RMSound, rmLayout,
          rmFitLabel, CasualAds, MyGameAds, RoyalMatchGameScene, RM_DEBUG_BOARD,
          RM_INTRO_HOLD, RM_INTRO_NET, rmRevivePopup, RMPop, RM_WOW, rmPopIn,
          rmSparkleBurst */

/**
 * Màu MẢNH VỤN theo thứ vừa vỡ.
 *
 * Để ở đây chứ không ở Defs vì chúng là cc.color, mà RoyalMatchDefs.js phải chạy
 * được bằng node không có cc (RoyalMatchBoard.js nạp nó ở chế độ không đồ hoạ).
 *
 * Số lấy từ chính ảnh gốc: mở res/RoyalMatch/rm_atlas.png, chấm vào vùng sáng
 * nhất của từng viên. Mảnh sáng hơn thân viên một chút để nó nổi trên nền tối.
 */
var RM_DEBRIS_ITEM = [
    null,
    cc.color(96, 176, 255),    // 1 xanh dương
    cc.color(126, 214, 84),    // 2 xanh lá
    cc.color(255, 104, 104),   // 3 đỏ
    cc.color(255, 214, 74),    // 4 vàng
    cc.color(255, 156, 150)    // 5 hồng (đào)
];

// Nhiều nhất bấy nhiêu icon mục tiêu BAY lên tấm Target trong một nhịp (phần dư
// trừ thẳng vào số) — TNT / cầu sáng ăn cả chục kiện rơm một lúc.
var RM_FLY_MAX = 10;

// Còn bấy nhiêu lượt trở xuống thì số lượt ĐỎ nhấp nháy + tích tắc (FARM MATCH).
var RM_LOW_MOVES = 5;
// Quả nằm GỌN trong hộp vuông cỡ bấy nhiêu ô (đo theo cạnh DÀI của ảnh, RMAssets.item).
// Mockup kiểu 2: quả ~0,86 x 0,90 ô, chừa khoảng thở quanh tấm gỗ. Bản trước co theo bề
// ngang 0,92 ô nên táo (ảnh 104x116, cuống + lá) cao 1,03 ô, chờm lên ô trên.
var RM_ITEM_BOX = 0.88;

// ══ NHỊP ĂN / RƠI (anh 02/11 "Làm các action ăn rơi, mượt mà, đẹp, wow hơn nhé") ══
var RM_POP_AT = 0.09;        // bộ ba thường: nén lấy đà 0.06 rồi bung — mảnh, nước ép toé ra ở mốc này
var RM_FALL_T0 = 0.10;       // rơi d ô mất T0 + TK·√d giây: rơi xa thì lao nhanh hơn, như trọng lực
var RM_FALL_TK = 0.06;
var RM_FALL_STAG = 0.018;    // trong một cột, viên trên rơi trễ viên dưới bấy nhiêu — cột đổ như chuỗi hạt
var RM_FALL_STAG_MAX = 0.10;
var RM_CLIP_PAD = 0.06;      // khung cắt lớp viên: mép trên lưới + bấy nhiêu ô

/*
 * ══ NGÂN SÁCH HẠT MỖI NHỊP (anh 03/11 "đoạn có nhiều effect bị giật lắm") ══
 *
 * Đo trên BlueStacks (máy thật chậm hơn 3-5 lần): một nhịp ăn 26 ô mất 71 ms JS chỉ
 * để DỰNG hiệu ứng, nhịp bom tặng cuối ván (8 quả nổ cùng nhịp, 59 ô) mất 237 ms và
 * khung kế đứng 289 ms — 434 sprite trên lớp hiệu ứng. Ảnh đã nạp sẵn từ trước (preload),
 * nên giật là do TẠO quá nhiều sprite + action trong MỘT khung, không phải do tải.
 *
 * Hai cách, dùng cả hai:
 *   1. Trần: hạt "trang trí" (vụn, sao, khói, vòng, giọt, rơm, loé ô) của một nhịp
 *      không quá RM_FX_BUDGET; nhịp tua nhanh còn ít hơn. Viên vỡ (_popOut) và lõi
 *      vụ nổ (quầng, tia) KHÔNG tính — thiếu là mất nghĩa.
 *   2. Dựng ĐÚNG LÚC: hạt của từng ô tạo vào đúng giây ô đó bung (_fxLater gom theo
 *      1/30 s), không dựng sẵn cả trăm cái kèm delayTime ngay khung đầu.
 */
var RM_FX_BUDGET = 72;

// Chữ khen theo bậc chuỗi (anh 03/11 "khác màu và khi hiện liên tục tạo cao trào wow hơn").
var RM_PRAISE_TIER = { good: 0, great: 1, sweet: 2, amazing: 3, fantastic: 4 };
var RM_PRAISE_COL = [cc.color(150, 232, 90), cc.color(110, 205, 255), cc.color(255, 130, 190),
                     cc.color(190, 135, 255), cc.color(255, 172, 60)];
// Lượt dư lúc thắng: nhiều nhất bấy nhiêu tia bay xuống bàn thành tên lửa / TNT; dư
// hơn thì mỗi tia gánh vài lượt (xu vẫn đủ RM_COIN_STAR mỗi lượt).
var RM_BONUS_MAX = 8;

var RM_DEBRIS_OB = {
    box:      cc.color(236, 196, 96),
    vase:     cc.color(222, 120, 70),
    egg:      cc.color(250, 244, 228),
    owl:      cc.color(196, 158, 116),
    mail:     cc.color(240, 232, 210),
    coin:     cc.color(255, 216, 96),
    piggy:    cc.color(248, 156, 196),
    bird:     cc.color(255, 222, 96),
    cupboard: cc.color(206, 64, 52),
    potion:   cc.color(180, 220, 255),
    bush:     cc.color(96, 168, 72),
    safe:     cc.color(92, 160, 70),
    cbox:     cc.color(214, 178, 120),
    log:      cc.color(150, 110, 68)
};

var RM_DEBRIS_LAYER = {
    grass:   cc.color(118, 198, 66),
    honey:   cc.color(255, 196, 66),
    curtain: cc.color(214, 70, 78)
};

/**
 * ══ NHỊP BAY CỦA MŨI TÊN VÀ QUẢ ĐẠN ══
 *
 * Ba chỗ phải khớp nhau từng phần trăm giây, nên hằng số để ở đây chứ không
 * rải trong thân hàm:
 *
 *   _fxArrow / _fxCannon  vẽ vật bay theo đúng khoảng thời gian này;
 *   _playPhase            tính ĐỘ TRỄ VỠ của từng ô theo cùng công thức, để
 *                         ô chỉ vỡ đúng lúc vật bay ngang qua nó;
 *   _useBooster           không chờ hoạt ảnh dẫn nữa (lead = 0) vì giờ hai
 *                         thứ chạy SONG SONG chứ không nối đuôi.
 *
 * ══ VÌ SAO PHẢI CÓ HẰNG SỐ CHUNG ══
 *
 * Bản trước hai bên tính giờ ĐỘC LẬP nhau:
 *   - _useBooster chạy hoạt ảnh dẫn TRƯỚC (lead 0.26 cho tên, 0.46 cho pháo)
 *     rồi mới thả các nhịp của mô hình;
 *   - _playPhase hoãn mỗi ô một lượng CỐ ĐỊNH 0.022 giây/ô, trần 0.26.
 * Cộng lại: mũi tên bay hết hàng ở giây 0.26 trên một hàng còn NGUYÊN VẸN,
 * xong xuôi rồi hàng mới bắt đầu vỡ dần từ giây 0.26 tới 0.44. Thành ra xem
 * hai cảnh rời nhau — bay một lượt, vỡ một lượt — chứ không phải "bay đến đâu
 * hình vỡ đến đấy". Pháo còn lệch nặng hơn vì lead 0.46.
 *
 * Giờ cả ba chỗ đọc chung bộ hằng số này nên vật bay và ô vỡ luôn khớp.
 *
 * Mũi tên xuất phát ở x = -1.2 ô, ra khỏi bàn ở x = w + 1.2 ô.
 * Pháo lăn tới mất 0.22, châm ngòi 0.16 → đạn rời nòng ở giây 0.38.
 */
var RM_ARROW_FLY   = 0.42;      // giây, mũi tên đi hết (w + 2.4) ô
var RM_ARROW_BACK  = 1.2;       // số ô mũi tên đứng ngoài mép trái
var RM_CANNON_WIND = 0.38;      // lăn tới + châm ngòi
var RM_CANNON_FLY  = 0.38;      // giây, đạn đi hết (h + 1.35) ô
var RM_CANNON_LOW  = 0.55;      // số ô nòng pháo nằm dưới mép bàn

/**
 * ══ BỐ CỤC HỘP THOẠI — MỌI SỐ ĐO TỪ MÉP KEM, KHÔNG PHẢI MÉP HỘP ══
 *
 * Xem chú thích dài trong _buildPopupLayer. Tóm tắt: rm_goal_panel có 6 hàng
 * viền trên và 26 hàng viền/bóng dưới trên tổng 379 hàng ảnh gốc, và scale9()
 * chỉ thu theo tỉ lệ chứ không giãn dọc — nên phần "đặt được đồ" của hộp hụt
 * 26*H/379 điểm ở đáy. Bản trước quên trừ khoản này nên nút phụ thò ra ngoài.
 *
 * Gốc toạ độ dưới đây là tâm màn hình (cx, cy). Mép TRÊN hộp cố định ở cy+140
 * cho dải ruy-băng khỏi phải tính lại.
 */
var RM_POP_H       = 360;                          // chiều cao hộp
var RM_POP_TOP     = 160;                          // mép trên hộp, so với cy
var RM_POP_BOT     = RM_POP_TOP - RM_POP_H;        // mép dưới hộp = -196
var RM_POP_CREAM   = RM_POP_BOT + 26 * RM_POP_H / 379;   // mép KEM dưới ≈ -173
var RM_POP_PAD     = 17;                           // chừa hở giữa nút và mép kem
var RM_POP_ALT_H   = 56;
var RM_POP_MAIN_H  = 62;
/** Nút phụ (cam): đáy cách mép kem RM_POP_PAD điểm. */
var RM_POP_ALT_Y   = Math.round(RM_POP_CREAM + RM_POP_PAD + RM_POP_ALT_H / 2);   // -128
/** Nút chính (xanh) khi CÓ nút phụ: cách nút phụ 14 điểm. */
var RM_POP_MAIN_Y  = RM_POP_ALT_Y + RM_POP_ALT_H / 2 + 14 + RM_POP_MAIN_H / 2;   // -55
/** Nút chính khi ĐỨNG MỘT MÌNH: hạ xuống giữa vùng nút cho khỏi hụt hẫng. */
var RM_POP_SOLO_Y  = Math.round((RM_POP_ALT_Y - RM_POP_ALT_H / 2 +
                                 RM_POP_MAIN_Y + RM_POP_MAIN_H / 2) / 2);        // -92
/** Bề ngang chữ được phép chiếm. Hộp rộng 330, viền xanh hai bên ~14 mỗi bên. */
var RM_POP_TEXT_W  = 272;
/** Dải ruy-băng rộng 306; chữ tiêu đề phải nằm trong lòng dải xanh. */
var RM_POP_TITLE_W = 286;
/** Nút rộng 190, chữ không được chạm bo góc. */
var RM_POP_BTN_W   = 168;
/** Đồng xu đứng cạnh giá tiền trên nút. Nút cao 62 nên 26 là vừa mắt. */
var RM_POP_COIN    = 26;
/**
 * Đồng xu đứng SAU dòng chữ phụ ("+245 COINS"). To hơn đồng trên nút vì chữ
 * phụ lúc ngắn được _fitSub kéo lên cỡ 32 — xu 26 đứng cạnh chữ 32 là lép.
 */
var RM_POP_SUB_COIN = 32;
/**
 * Màu pháo hoa mừng thắng màn. Lấy đúng năm tông của năm viên trên bàn (vàng,
 * hồng, xanh lơ, tím, xanh lá) chứ không bịa màu mới — pháo hoa nổ ra màu lạ
 * hoắc thì nó tách hẳn khỏi phần còn lại của game.
 */
var RM_POP_FW_COLORS = [
    cc.color(255, 214, 92), cc.color(255, 128, 178), cc.color(120, 214, 255),
    cc.color(196, 140, 255), cc.color(140, 232, 130)
];

var RoyalMatchGameLayer = cc.Layer.extend({

    /** @param levelNum số màn (1..200). Sảnh quyết định, lớp này không tự chọn. */
    ctor: function (levelNum) {
        this._super();
        this._levelNum = levelNum || 1;
        return true;
    },

    // ── vòng đời ────────────────────────────────────────────────────

    onEnter: function () {
        this._super();
        /**
         * Vào lại layer đã dựng: KHÔNG dựng lại gì, nhưng PHẢI gắn lại banner.
         *
         * onExit lúc nào cũng detachBanner — gỡ listener và tắt nhịp đập. Còn
         * onEnter thì cú attach nằm tận cuối hàm, sau cái return này. Nên một
         * vòng ra-vào (đẩy scene khác lên rồi pop về) để lại layer sống nguyên
         * vẹn nhưng ĐIẾC: không ai báo chiều cao banner nữa, và cũng không ai
         * xin banner hiện lại. Bố cục đứng im ở con số cũ, banner về thì đè lên.
         */
        if (this._booted) { this._attachBanner(); return; }
        this._booted = true;

        var size = cc.director.getWinSize();
        this._W = size.width;
        this._H = size.height;
        this._uiFont = RM_FONT;      // Popups.js đọc cờ này

        /**
         * Banner của game casual neo TRÊN (xem CasualAds). Bố cục vì thế tính
         * trong khung CAO ĐI đúng bấy nhiêu, y hệt cách Lines7 làm: gọi rmLayout
         * với H nhỏ lại chứ không cộng trừ tay từng mốc.
         *
         * rmLayout có tham số bannerH riêng nhưng nó cộng vào lề DƯỚI (viết cho
         * banner đáy). Ở đây truyền 0 và co H — không dùng hai đường bù trừ cùng
         * lúc, không thì banner bị trừ hai lần và bàn cờ teo lại một nửa.
         *
         * 0 lúc này là cố ý: quảng cáo về sau 1-3 giây, khung hình đầu phải dựng
         * được ngay bằng bố cục đầy đủ chứ không đứng chờ.
         */
        this._bannerH = 0;
        // iOS dọc: vùng tai thỏ / Dynamic Island (đv thiết kế) -> HUD (Target / vua / Moves / LEVEL + xu) hạ xuống đúng
        // bấy nhiêu, rmLayout chừa thêm ở dải trên (bàn co / dời theo). Nền vẫn phủ kín. Android / portal cũ = 0.
        this._st = rmSafeTop();

        var lv = RMLevels.clone(this._levelNum);
        if (!lv) {
            cc.log('RM: KHONG CO man ' + this._levelNum + ' -> ve sanh');
            this._quitToLobby();
            return;
        }

        this._lv = lv;
        this._movesTotal = lv.moves;
        this._board = new RMBoard(lv);

        this._L = rmLayout(this._W, this._H, lv.w, lv.h, this._bannerH, this._st);

        this._nodes = {};        // item.id -> cc.Node
        this._cellNodes = [];    // ô lưới (nền), theo chỉ số ô
        this._overlay = [];      // {grass, honey, curtain} sprite theo chỉ số ô
        this._ovState = [];      // giá trị đã vẽ, để biết ô nào cần dựng lại

        this._busy = false;      // đang chạy hoạt ảnh -> khoá đầu vào
        this._over = false;      // đã thắng/thua, không nhận gì nữa
        this._leaving = false;
        // Bộ đếm "ngồi im" cho gợi ý nước đi — xem update() và _showHint().
        this._idleT = 0;
        this._hintFx = null;
        // Đang chờ quảng cáo chèn của nút RETRY bật lên. Xem _retryAfterAd.
        this._waitAd = false;
        this._armed = null;      // booster đang chờ chọn ô

        /**
         * ══ SỔ LƯỢT XEM QUẢNG CÁO ĐÃ DỜI SANG HỒ SƠ ══
         *
         * Trước đây sổ này là `this._adUsed = {}` nằm trên LAYER, và luật là "mỗi
         * item một lượt mỗi MÀN". Nghe gọn nhưng thực ra là một cái lỗ: mỗi màn
         * dựng một cảnh mới nên sổ reset theo, tức người chơi cứ thoát ra vào lại
         * là có lượt mới — trần quảng cáo bằng vô hạn.
         *
         * Giờ dùng RMProfile.adLeft/adUse: đếm theo NGÀY, theo từng item, và là
         * CÙNG MỘT sổ với sảnh. Chủ dự án chốt 2 lượt mỗi item mỗi ngày; con số
         * đó nằm ở RM_AD_LIMIT (RoyalMatchDefs) và cả hai chỗ đọc chung.
         */
        this._sel = null;        // ô đang giữ ngón {x,y}
        this._chain = 0;         // bậc dây chuyền, cho cao độ tiếng ăn
        this._pend = {};         // mục tiêu đang BAY lên tấm Target (loại -> số), xem _goalFly
        this._praiseNode = null; // chữ khen đang hiện (_praise)

        RMSound.init();
        RMSound.music(0.5);

        this._buildBg();
        this._buildBoard();
        this._buildHud();
        this._buildBoosters();
        this._buildPopupLayer();
        this._initInput();
        this._initBackKey();

        /**
         * ══ BÀN MỞ RA ĐÃ HẾT NƯỚC THÌ PHẢI XÁO NGAY ══
         *
         * Cửa "hết nước -> xáo" chỉ nằm ở cuối _onSettled(), mà _onSettled KHÔNG
         * chạy ở lần rót hình đầu tiên. Nên bàn nào SINH RA đã bí là đứng im vĩnh
         * viễn: người chơi quẹt gì cũng bị swap() trả null, không nước nào bị trừ,
         * không popup nào bật, không lối nào thoát ngoài nút Thoát.
         *
         * Quét 200 màn × 8 hạt giống: 18 màn mở ra được đúng vào tình trạng đó
         * (34 42 45 48 54 55 65 80 108 111 112 122 131 133 144 153 166 186), và
         * cả 18 đều được shuffle() cứu ngay lượt xáo đầu — không màn nào bí thật,
         * chỉ là chưa ai hỏi.
         *
         * Phải xáo Ở ĐÂY, trước _syncAll() đầu tiên, chứ không phải sau: dưới kia
         * _parkEntry() đã cất hình ra ngoài lưới chờ hiệu ứng rót, gọi _syncAll
         * lần nữa sau nó là kéo hình về chỗ, mất luôn màn mở.
         */
        if (!this._board.hasMove() && this._board.shuffle()) {
            cc.log('RM: ban mo ra da het nuoc -> xao truoc khi vao');
        }

        this._syncAll();
        this._refreshHud();
        // Cất hình đi TRƯỚC khi thẻ intro bật ra; cú rót do _showIntro gọi lại
        // đúng lúc thẻ mờ đi (xem chú thích dài ở _parkEntry).
        this._parkEntry();
        this._showIntro();

        CasualAds.runStarted();
        cc.log('RM: vao man ' + this._levelNum + ' (' + lv.w + 'x' + lv.h +
               ', ' + lv.moves + ' nuoc, ' + lv.goals.length + ' muc tieu)');

        /**
         * Hình học bàn cờ ra logcat.
         *
         * Bàn KHÔNG cố định 9x9 — mỗi màn một cỡ, và _L còn phụ thuộc chiều cao
         * banner nữa. Bộ chơi tự động chạy ngoài máy tính không có cách nào
         * đoán đúng tâm ô, mà đoán lệch một ô là quẹt sai chỗ rồi kết luận sai
         * là "game không nhận input" — đã mất một buổi vì đúng chuyện này.
         *
         * cc.log sống trong bản release (chỉ CCLOG bên C++ bị cắt), nên đây là
         * đường duy nhất soi được toạ độ thật trên máy không root. Một dòng
         * mỗi lần vào màn, không phải mỗi khung, nên không tốn gì.
         */
        cc.log('RM: layout gridX=' + Math.round(this._L.gridX) +
               ' gridY=' + Math.round(this._L.gridY) +
               ' cell=' + Math.round(this._L.cell) +
               ' w=' + lv.w + ' h=' + lv.h +
               ' scrH=' + Math.round(this._H));

        /**
         * Bàn lúc VỪA DỰNG cũng phải in ra, không chỉ sau mỗi lượt.
         *
         * _dumpBoard() chỗ kia treo ở cuối _onSettled(), mà _onSettled KHÔNG chạy
         * ở lần rót hình đầu tiên — bàn khởi tạo đi thẳng từ _syncAll/_parkEntry
         * sang thẻ intro. Hệ quả: bộ chơi tự động ngoài máy tính không có bàn nào
         * để tính nước đi ĐẦU TIÊN, mà nó lại cần đúng cú đó mới sinh ra được
         * dump tiếp theo. Vòng luẩn quẩn: không dump thì không quẹt trúng, không
         * quẹt trúng thì không có dump. Mất một buổi vì chuyện này, tưởng là CDN
         * chưa nạp cờ debug.
         */
        if (RM_DEBUG_BOARD) this._dumpBoard();

        // Nhịp duy nhất của layer: chỉ để đếm giây ngồi im cho gợi ý nước đi.
        // Mọi thứ khác đều chạy bằng cc.Action nên không cần update.
        this.scheduleUpdate();

        // Gắn CUỐI CÙNG: attachBanner gọi onHeight ngay trong lúc gắn, mà hàm đó
        // dựng lại bố cục — gắn sớm là gọi vào chỗ chưa dựng xong.
        this._attachBanner();
    },

    /**
     * ══ NGỒI IM MỘT LÚC THÌ BÀN TỰ CHỈ NƯỚC ══
     *
     * Chỉ đếm khi bàn ĐANG RẢNH: hết hoạt ảnh, chưa thắng/thua, không có thẻ
     * intro hay popup che, không đang lên nòng booster và ngón chưa chạm viên
     * nào. Đếm cả trong lúc chuỗi nổ đang chạy thì gợi ý sẽ nháy vào những ô
     * sắp rơi mất, chỉ sai chứ không giúp được gì.
     *
     * `_hintFx` khác null nghĩa là gợi ý đang hiện; lúc đó bộ đếm chạy tiếp cho
     * tới RM_HINT_REPEAT rồi nháy lại đúng cặp ô ấy (hoặc cặp mới nếu bàn đã đổi).
     */
    update: function (dt) {
        if (RM_DEBUG_BOARD) this._auditLip();
        if (this._relayoutPending && !this._busy && !this._leaving) {
            this._relayoutT += dt;
            this._relayoutSettle(this._relayoutT > 1.5);
        }

        if (this._busy || this._over || this._leaving || this._intro ||
            this._waitAd || this._armed || this._sel ||
            (this._popup && this._popup.isVisible())) {
            this._resetIdle();
            return;
        }
        this._idleT += dt;
        var due = this._hintFx ? RM_HINT_REPEAT : RM_HINT_IDLE;
        if (this._idleT >= due) {
            this._idleT = 0;
            this._showHint();
        }
    },

    /** Người chơi vừa động tay: xoá gợi ý đang nháy và đếm lại từ đầu. */
    _resetIdle: function () {
        this._idleT = 0;
        this._clearHint();
    },

    _clearHint: function () {
        if (!this._hintFx) return;
        for (var i = 0; i < this._hintFx.length; i++) {
            var n = this._hintFx[i];
            if (n.__rmHome) {
                // Node của VIÊN, không phải hiệu ứng: gỡ hoạt ảnh nhấp nháy rồi
                // trả cả CỠ lẫn CHỖ ĐỨNG về đúng như cũ, tuyệt đối không
                // removeSelf. Gợi ý có đẩy viên xích lại gần nhau, quên trả vị
                // trí là viên nằm lệch ô vĩnh viễn.
                n.stopAllActions();
                n.setScale(1);
                n.setPosition(n.__rmHome.x, n.__rmHome.y);
                n.__rmHome = null;
            } else if (n.getParent()) {
                n.removeFromParent();
            }
        }
        this._hintFx = null;
    },

    /**
     * ══ GỢI Ý = CẢ CỤM ĐỘNG ĐẬY, KHÔNG PHẢI ĐÈN NHÁY ══
     *
     * Bản trước chồng ba lớp hiệu ứng lên hai ô cần quẹt: quầng sáng thở đặt ở
     * _ovUnder, chùm tám tia quay, và một mảng rm_flash. Nhìn trên máy thì nó ra
     * một đốm vàng to đùng dưới chân viên, che mất chính cái viên mà nó đang
     * muốn chỉ, và vẫn không nói được là quẹt đi đâu. Chủ dự án gọi thẳng:
     * "gợi ý xấu quá... bỏ effect sang bên dưới đi".
     *
     * Bản gốc không vẽ thêm gì cả. Nó chỉ làm ĐÚNG MỘT việc: cho những viên sẽ
     * ăn được nhau khẽ nhúc nhích về phía nhau, như thể chúng đang hút nhau và
     * chỉ chờ người chơi đẩy nốt một bước. Mắt bắt được ngay vì trên bàn cờ
     * đứng im thì chuyển động là thứ duy nhất nổi lên.
     *
     * Nên ở đây:
     *   - KHÔNG dựng node hiệu ứng nào nữa. `list` giờ toàn node của viên.
     *   - Hai viên phải quẹt: xích về phía nhau mạnh nhất (0,22 ô) và hơi phình.
     *     Đây là lớp duy nhất chỉ ra HƯỚNG quẹt.
     *   - Những viên còn lại của bộ sắp thành (findHint trả kèm trong h.cells):
     *     nghiêng nhẹ về tâm cụm (0,10 ô), lệch pha một chút theo thứ tự để cả
     *     cụm thở chứ không giật cùng một nhịp như bốn cái đèn.
     *
     * findHint có thể trả về một vật đặc biệt đứng sẵn (không có x2) — lúc đó
     * chỉ nảy tại chỗ, nghĩa là "chạm thẳng vào cái này".
     *
     * FARM MATCH (02/11): thay bằng BÀN TAY KÉO QUẢ — xem chú thích trong thân hàm.
     */
    _showHint: function () {
        this._clearHint();

        /**
         * ══ LƯỚI AN TOÀN THỨ HAI CHO #493 ══
         *
         * "Chơi một lúc, ba viên đứng xếp hàng mà không tự ăn."
         *
         * Lưới thứ nhất nằm ở `_onSettled` — nhưng nó chỉ soi ĐÚNG MỘT lần,
         * ngay sau khi chuỗi rơi-nổ lắng xuống. Mọi đường KHÁC dẫn tới một bàn
         * đứng im đều lọt: dựng bàn đầu màn, xáo bàn, dùng booster, chuỗi bị
         * cắt vì chạm trần đời rơi. Suốt bấy nhiêu lượt chơi thử, dòng log của
         * lưới thứ nhất chưa kêu lần nào — nghĩa là nếu lỗi có thật thì nó
         * KHÔNG đi qua đường đó.
         *
         * Chỗ này thì bịt hết mọi đường, vì nó không hỏi "vừa xảy ra chuyện
         * gì" mà hỏi "NGAY BÂY GIỜ bàn có đang sai không". `update()` chỉ gọi
         * vào đây khi bàn thật sự rảnh (hết hoạt ảnh, không popup, không
         * booster, ngón không chạm), tức đúng lúc người chơi đang ngồi nhìn.
         * Còn bộ ăn được là sai, bất kể nó tới từ đâu.
         *
         * Đếm `_idleStuck` để phòng ngày `resettle()` trả về rỗng: lúc đó bàn
         * sai thật mà không giải được, cứ ba giây lại in một dòng thì log ngập
         * và mất luôn thứ cần soi. In ba lần rồi thôi, nhường chỗ cho gợi ý
         * chạy như thường.
         */
        var stuck = this._board.findMatches();
        if (stuck.length) {
            if ((this._idleStuck || 0) < 3) {
                this._idleStuck = (this._idleStuck || 0) + 1;
                cc.log('RM: BAN DUNG IM ma con ' + stuck.length +
                       ' bo an duoc -> giai not (lan ' + this._idleStuck + ')');
                var extra = this._board.resettle();
                if (extra && extra.length) {
                    this._busy = true;
                    this._hide(extra);
                    this._runPhases(extra, 0);
                    return;
                }
                cc.log('RM: resettle() khong tra ve gi - bo an duoc nay KHONG giai duoc');
            }
        } else {
            this._idleStuck = 0;
        }

        var h = this._board.findHint();
        if (!h) return;

        var self = this, L = this._L, list = [], i;
        var pair = (typeof h.x2 === 'number');

        // Ô sẽ ăn được nếu quẹt. _tryVirtual trả true (không phải mảng) trong
        // trường hợp hiếm là bộ không đi qua ô vừa tráo — lúc đó bỏ qua lớp này.
        var extra = (h.cells && h.cells.length) ? h.cells : [];

        /*
         * ══ FARM MATCH: BÀN TAY KÉO QUẢ (anh 02/11 "đổi phương án khác") ══
         *
         * Bản trước cho các viên xích lại gần nhau rồi lùi về (nhịp thở) — anh chưa
         * ưng. Giờ theo kiểu gợi ý quen thuộc của game match-3: bàn tay ông nông dân
         * (rm_b2_hand, Codex) đặt đầu ngón lên quả CẦN KÉO, ấn xuống, kéo sang ô đích,
         * nhả ra — đúng cái thao tác người chơi phải làm. Tay tới nơi thì cả cụm sẽ ăn
         * PHỒNG lên một nhịp cho mắt thấy bộ ba. Quả KHÔNG dịch chỗ (chỉ phồng tại chỗ)
         * nên không còn cảnh lệch ô khi gợi ý bị cắt ngang.
         *
         * Quả cần kéo: h.cells là ô của bộ SAU khi tráo. Có (x2,y2) trong bộ nghĩa là
         * viên ở (x1,y1) chạy sang (x2,y2) và thành bộ — kéo 1 -> 2; không thì ngược lại.
         * Vật đặc biệt đứng sẵn (không có x2): tay chạm hai lần tại chỗ.
         *
         * Mỗi lần _showHint chỉ chạy MỘT lượt (update() gọi lại sau RM_HINT_REPEAT). Tay
         * mờ đi chứ không removeSelf: _clearHint còn giữ node trong `list`, gỡ rồi mới
         * hỏi getParent() là dính Invalid Native Object.
         */
        var inSet = function (x, y) {
            for (var k = 0; k < extra.length; k++) if (extra[k].x === x && extra[k].y === y) return true;
            return false;
        };
        var from = { x: h.x1, y: h.y1 }, to = null;
        if (pair) {
            to = { x: h.x2, y: h.y2 };
            if (!inSet(h.x2, h.y2) && inSet(h.x1, h.y1)) { from = { x: h.x2, y: h.y2 }; to = { x: h.x1, y: h.y1 }; }
        }

        // Cụm sẽ ăn (trừ ô đích — ô đó giờ đang là viên kia) + quả cần kéo: phồng một nhịp.
        var grab = function (cx, cy) {
            var it = self._board.at(cx, cy);
            var n = it ? self._nodes[it.id] : null;
            if (!n) return null;
            for (var k = 0; k < list.length; k++) if (list[k] === n) return n;
            n.stopAllActions();
            n.setScale(1);
            n.__rmHome = cc.p(n.getPositionX(), n.getPositionY());
            list.push(n);
            return n;
        };
        var pulse = [];
        var mover = grab(from.x, from.y);
        if (mover) pulse.push(mover);
        for (i = 0; i < extra.length; i++) {
            if (to && extra[i].x === to.x && extra[i].y === to.y) continue;
            var pn = grab(extra[i].x, extra[i].y);
            if (pn && pn !== mover) pulse.push(pn);
        }
        var doPulse = function () {
            for (var k = 0; k < pulse.length; k++) {
                pulse[k].runAction(cc.sequence(
                    cc.delayTime(k * 0.04),
                    cc.scaleTo(0.16, 1.13).easing(cc.easeSineOut()),
                    cc.scaleTo(0.30, 1.0).easing(cc.easeSineInOut())));
            }
        };

        var pa = this._cellPos(from.x, from.y);
        var hand = RMAssets.loose('rm_b2_hand', 0);
        if (hand) {
            var hk = L.cell * 1.05 / hand.getContentSize().height;
            hand.setAnchorPoint(cc.p(0.101, 0.941));   // đầu ngón trỏ (tools/km_fx2.py đo)
            hand.setPosition(pa.x, pa.y);
            hand.setScale(hk * 1.15);
            hand.setOpacity(0);
            this._fxLayer.addChild(hand, 20);
            list.push(hand);
            var steps = [
                cc.spawn(cc.fadeIn(0.18), cc.scaleTo(0.22, hk).easing(cc.easeSineOut())),
                cc.delayTime(0.08),
                cc.scaleTo(0.10, hk * 0.9)];                       // ấn xuống
            if (to) {
                var pb = this._cellPos(to.x, to.y);
                steps.push(cc.moveTo(0.46, cc.p(pb.x, pb.y)).easing(cc.easeSineInOut()));
                steps.push(cc.scaleTo(0.10, hk));                  // nhả ra
                steps.push(cc.callFunc(doPulse));
            } else {
                steps.push(cc.scaleTo(0.10, hk), cc.callFunc(doPulse),
                           cc.scaleTo(0.10, hk * 0.9), cc.scaleTo(0.10, hk));
            }
            steps.push(cc.delayTime(0.45), cc.fadeOut(0.25));
            hand.runAction(cc.sequence(steps));
        } else {
            doPulse();
        }

        this._hintFx = list.length ? list : null;
        if (this._hintFx) cc.log('RM: goi y nuoc di ' + h.x1 + ',' + h.y1);
    },

    /**
     * Xin banner + nghe chiều cao. Tách ra vì onEnter có hai lối vào (lần đầu
     * dựng cả màn, lần sau về sớm) mà lối nào cũng phải đi qua đây.
     */
    _attachBanner: function () {
        var self = this;
        // FARM MATCH: banner neo ĐÁY (anh 02/11 "Banner chuyển xuống bên dưới nhé"). Kệ
        // booster + bàn nhường đúng chiều cao banner (rmLayout bannerH, _placeBoosters).
        CasualAds.attachBanner(this, 'RoyalMatch', function (h) {
            self._applyBannerHeight(h);
        }, MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        // Gỡ TRƯỚC _super(): sau _super() layer đã rời cây node, mà callback chiều
        // cao còn sống thì nó gọi vào một layer chết.
        CasualAds.detachBanner(this);
        if (this._touchLsn) { cc.eventManager.removeListener(this._touchLsn); this._touchLsn = null; }
        if (this._keyLsn) { cc.eventManager.removeListener(this._keyLsn); this._keyLsn = null; }
        RMSound.stopAll();
        this._super();
    },

    /**
     * Banner vừa hiện / đổi cỡ / biến mất. CasualAds gọi một lần lúc gắn (h
     * thường 0) rồi gọi lại mỗi lần chiều cao đổi.
     *
     * `h` đã là ĐƠN VỊ THIẾT KẾ (MyGameAds chia sẵn cho cc.view.getScaleY()).
     * Đừng chia lần nữa.
     *
     * Chốt chặn h === this._bannerH không phải để tiết kiệm: SDK bắn lại sự kiện
     * này mỗi lần refresh banner (30-60 giây), dựng lại bố cục mỗi lần là cứ ngần
     * ấy giây người chơi thấy màn hình chớp một cái giữa ván.
     */
    _applyBannerHeight: function (h) {
        h = h || 0;
        if (!this._booted || this._leaving) return;
        if (h === this._bannerH) return;
        this._bannerH = h;
        var oldL = this._L;
        this._L = rmLayout(this._W, this._H, this._lv.w, this._lv.h, this._bannerH, this._st);
        this._relayout(oldL);
    },

    // ── dựng hình ───────────────────────────────────────────────────

    _buildBg: function () {
        // Nền phòng của bản gốc, phủ kín màn hình. Ảnh cao hơn rộng nên lấy tỉ lệ
        // theo cạnh LỚN của hai tỉ lệ, không thì hở mép.
        // FARM MATCH kiểu 2: sân trại nắng (rm_b2_bg) thay phòng của bản gốc.
        var bg = RMAssets.loose('rm_b2_bg', 0);
        var s = bg.getContentSize();
        // x1,03: chừa lề cho nền RUNG theo bàn (_shake) mà không hở mép màn.
        var k = Math.max(this._W / s.width, this._H / s.height) * 1.03;
        bg.setScale(k);
        bg.setPosition(this._W / 2, this._H / 2);
        this.addChild(bg, 0);
        this._bg = bg;

        // Dải gradient trên đầu của bản gốc. RMAssets.bar() cắt ảnh làm hai mảnh
        // để nẹp vàng ở mép dưới giữ đúng bề dày — thu cả cột 556 điểm xuống 110
        // thì nẹp 16 điểm co còn 3 và biến mất.
        //
        // Lấy đúng RM_TOP_H mà rmLayout() dùng để chừa chỗ: hai con số này lệch
        // nhau là bàn cờ chui vào gầm thanh mục tiêu.
        this._TOPH = RM_TOP_H;
        this._topStrip = RMAssets.bar(this._W, this._TOPH, false);
        this.addChild(this._topStrip, 1);
        // Kiểu 2 (mockup anh chọn 02/11): KHÔNG có dải xanh — hai tấm HUD + chân dung
        // nổi thẳng trên bầu trời. Giữ node (bố cục còn đọc vị trí nó), chỉ ẩn đi.
        this._topStrip.setVisible(false);
    },

    _buildBoard: function () {
        this._boardRoot = new cc.Node();
        this.addChild(this._boardRoot, 2);

        // Năm tầng. Cỏ phải nằm DƯỚI viên: mô hình coi cỏ là nền ô (_hit bóc cỏ
        // rồi viên bên trên vẫn còn), nên vẽ cỏ đè lên là che sạch cả bàn — màn 4
        // trên máy thật chỉ thấy một mảng cỏ xanh, không biết viên nào màu gì.
        // Rèm thì ngược lại: nó CHẶN mọi thứ dưới nó nên phải nằm trên viên.
        this._cellLayer = new cc.Node();
        this._ovUnder = new cc.Node();
        this._itemLayer = new cc.Node();
        this._ovOver = new cc.Node();
        this._fxLayer = new cc.Node();
        this._boardRoot.addChild(this._cellLayer, 0);
        this._boardRoot.addChild(this._ovUnder, 1);
        // Vệt nước ép của quả vỡ: DƯỚI quả, trên cỏ — vết loang trên mặt gỗ, viên mới
        // rơi xuống đè lên. Bản trước vẽ trên _fxLayer nên vệt to tướng đè lên mặt mấy
        // quả bên cạnh, nhìn bẩn.
        this._fxUnder = new cc.Node();
        this._boardRoot.addChild(this._fxUnder, 1);
        /*
         * KHUNG CẮT lớp viên (scissor, ccui.Layout — binding JSB của ClippingRectangleNode
         * không có, ClippingNode stencil 1 bit thì đừng). Cắt ngang MÉP TRÊN lưới: viên mới
         * trượt ra từ dưới khung gỗ như bản gốc, thay cho kiểu cất đi rồi hiện mờ dần ở
         * hàng trên cùng (_maskFall) — anh thấy "chưa mượt". Layout đứng yên ở (0,0),
         * _sizeClip chỉ đổi contentSize (đổi cỡ thì Layout tự tính lại khung; DI CHUYỂN
         * chính nó thì không). _boardRoot rung (_shake) là việc của cha nên vẫn theo.
         */
        if (typeof ccui !== 'undefined' && ccui.Layout) {
            this._itemClip = new ccui.Layout();
            this._itemClip.setClippingEnabled(true);
            this._itemClip.setClippingType(ccui.Layout.CLIPPING_SCISSOR);
            this._itemClip.addChild(this._itemLayer);
            this._boardRoot.addChild(this._itemClip, 2);
        } else {
            this._boardRoot.addChild(this._itemLayer, 2);
        }
        this._boardRoot.addChild(this._ovOver, 3);
        this._boardRoot.addChild(this._fxLayer, 4);

        this._layoutCells();
    },

    /**
     * Ô nền: dựng một lần, chỉ đặt lại vị trí khi bố cục đổi.
     *
     * ══ VÌ SAO Ô PHẢI ĐƯỢC NHUỘM ══
     *
     * Khung rm_cell trong atlas là một cái ĐĨA BO TRÒN TRẮNG TINH 36x36 — mặt nạ
     * để Unity nhuộm theo tông từng khu, không phải hình hoàn chỉnh. Bản trước vẽ
     * thẳng nó ra nên sau mỗi viên có một cái đĩa trắng: đúng cái "slot trắng sau
     * ô, xấu quá". RMAssets.cell() giờ tự nhuộm về xanh đêm và hạ độ đục, và nhận
     * thêm cờ ca-rô để hai tông ô so le như bàn cờ của bản gốc.
     */
    _layoutCells: function () {
        var b = this._board, L = this._L, i, x, y, sp;
        if (this._itemClip) {
            this._itemClip.setContentSize(cc.size(this._W, L.gridY + (b.h + RM_CLIP_PAD) * L.cell));
        }

        if (!this._cellNodes.length) {
            for (y = 0; y < b.h; y++) {
                for (x = 0; x < b.w; x++) {
                    i = b.idx(x, y);
                    if (b.blocked[i]) { this._cellNodes[i] = null; continue; }
                    // FARM MATCH: ô ĐỀU một tông như mockup kiểu 2 (anh 02/11 "thử phương án
                    // này"). Bản gốc kẻ ca-rô (x + y) % 2 — anh hỏi "sao quả khác nhau nền
                    // vuông khác màu": màu đi theo VỊ TRÍ ô chứ không theo quả.
                    sp = RMAssets.cell(L.cell, false);
                    if (!sp) { this._cellNodes[i] = null; continue; }
                    this._cellLayer.addChild(sp);
                    this._cellNodes[i] = sp;
                }
            }
        }
        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                i = b.idx(x, y);
                sp = this._cellNodes[i];
                if (!sp) continue;
                sp.setScale(L.cell / sp.getContentSize().width);
                var p = this._cellPos(x, y);
                sp.setPosition(p.x, p.y);
            }
        }
        this._layoutBoardPanel();
    },

    /**
     * Tấm nền sau bàn cờ + hai nẹp vàng.
     *
     * Không có nó thì mấy chục cái ô mờ nằm lửng lơ trên ảnh phòng, không ra
     * hình khối gì. Bản gốc đặt lưới lên một tấm gỗ sẫm có nẹp vàng trên dưới —
     * ở đây dựng lại bằng ĐÚNG hai mảnh art đó: rm_border_fill (ô vuông trắng
     * đặc, nhuộm sẫm) và rm_border_side (lát cắt nẹp vàng rộng 1 điểm).
     *
     * Dựng lại hẳn thay vì đổi tỉ lệ: chỉ chạy lúc mở màn và lúc banner đổi cỡ,
     * mà mỗi lần đúng ba sprite.
     */
    _layoutBoardPanel: function () {
        var b = this._board, L = this._L;
        if (this._panelParts) {
            for (var k = 0; k < this._panelParts.length; k++) {
                this._panelParts[k].removeFromParent(true);
            }
        }
        this._panelParts = [];

        // FARM MATCH kiểu 2: khung viền gỗ XANH + lòng ván (rm_b2_frame, 9-slice) ôm
        // lưới đúng bề dày viền; ô bị chặn lộ lòng ván sẫm của khung.
        var F = RM_B2.frame, pad = F.pad;
        var w = b.w * L.cell + pad * 2;
        var h = b.h * L.cell + pad * 2;
        var cx = L.gridX + b.w * L.cell / 2;
        var cy = L.gridY + b.h * L.cell / 2;

        var fr = RMAssets.plate9('rm_b2_frame', w, h, pad / F.src, F.r);
        if (fr) { fr.setPosition(cx, cy); this._boardRoot.addChild(fr, -1); this._panelParts.push(fr); }
    },

    /** Tâm ô (x,y) trong toạ độ layer. y = 0 là hàng DƯỚI CÙNG. */
    _cellPos: function (x, y) {
        var L = this._L;
        return cc.p(L.gridX + (x + 0.5) * L.cell, L.gridY + (y + 0.5) * L.cell);
    },

    /**
     * Tâm hình của một VẬT. Vật 2x2 neo theo góc dưới-trái đã ghi trong item.ax/ay
     * lúc nạp lưới, nên tâm của nó lệch nửa ô so với ô đang xét.
     *
     * Vật 2x2 trong game này đều fall:false (tủ/bình/bụi/két) nên ax/ay không bao
     * giờ cũ đi. Vật rơi thì luôn 1x1 và dùng thẳng (x,y).
     */
    _itemPos: function (it, x, y) {
        if (it && it.sw > 1 && typeof it.ax === 'number') {
            var L = this._L;
            return cc.p(L.gridX + (it.ax + it.sw / 2) * L.cell,
                        L.gridY + (it.ay + it.sh / 2) * L.cell);
        }
        return this._cellPos(x, y);
    },

    /**
     * Dựng sprite cho một vật. Trả cc.Node neo giữa, đã đúng cỡ.
     *
     * Bóng đổ gắn vào cùng node và nằm dưới (zOrder -1) để nó đi theo viên khi
     * rơi mà chỗ gọi không phải nhớ có hai node.
     */
    _makeItemNode: function (it) {
        var L = this._L;
        var n = new cc.Node();
        var w = L.cell * (it.sw > 1 ? it.sw : 1);
        var art = null, shadow = null;

        if (it.kind === 'color') {
            art = RMAssets.item(it.color, L.cell * RM_ITEM_BOX);
            shadow = RMAssets.itemShadow(it.color, L.cell * RM_ITEM_BOX);
        } else if (it.kind === 'special') {
            art = RMAssets.special(it.sp, L.cell * 0.96);
            shadow = RMAssets.specialShadow(it.sp, L.cell * 0.96);
        } else {
            // obstacle
            if (it.ob === 'bird') {
                art = RMAssets.bird(L.cell * 0.94, it.hp, it.maxHp);
            } else if (it.ob === 'log') {
                art = RMAssets.log(L.cell, it.dir);
            } else if (it.ob === 'crusher') {
                // Số trên mặt đồng hồ = số ô gỗ CÒN LẠI của cây máy đang ngậm.
                // `beam` là mảng những khúc gỗ, mỗi nhát ăn pop một khúc
                // (RoyalMatchBoard.js:_feedLog), nên length chính là số cần in.
                n.__beam = it.beam ? it.beam.length : 0;
                art = RMAssets.crusher(L.cell, it.dir, n.__beam);
            } else if (it.sw > 1) {
                art = RMAssets.big2x2(it.ob, it.hp, it.maxHp, w * 0.96, it.color);
            } else {
                art = RMAssets.obstacle(it.ob, it.hp, it.maxHp, L.cell * 0.94, it.color);
            }
            shadow = RMAssets.obstacleShadow(it.ob, L.cell * 0.94);
        }

        if (shadow) {
            // Bóng nằm hơi thấp hơn viên, đúng như bộ art gốc dựng sẵn.
            shadow.setPosition(0, -L.cell * 0.06);
            n.addChild(shadow, -1);
        }
        if (art) n.addChild(art, 0);

        n.__art = art;
        n.__shadow = shadow;
        n.__kind = it.kind;
        n.__ob = it.ob;
        // Màu đang VẼ trên mặt node. Phải nhớ lại để _syncAll đối chiếu được với
        // màu trong mô hình — xem chú thích _recolor().
        n.__color = (it.kind === 'color') ? it.color : 0;
        // Để cc.fadeIn/fadeOut chạm được tới art + bóng. cc.Node trần không tự
        // truyền độ đục xuống con, thiếu dòng này thì mọi cú fade trên viên đều
        // là lệnh câm (xem _maskFall, _playEntry).
        n.setCascadeOpacityEnabled(true);
        this._syncBadge(n, it);
        return n;
    },

    /**
     * ══ CẤT VIÊN ĐI CHỪNG NÀO NÓ CÒN Ở NGOÀI BÀN ══
     *
     * Viên bổ sung sinh ra ở TRÊN mép lưới rồi rơi vào ô trống. Chỗ nó xuất
     * phát nằm ngoài tấm nền gỗ, mà tấm nền lại vẽ ở zOrder -1 (sau lưng viên),
     * nên không có gì che: người chơi thấy nguyên một dãy hình lơ lửng phía trên
     * bàn cờ rồi mới trôi xuống. Đúng lời anh: "rơi từ ngoài bảng vào thì trước
     * khi vào bảng phải ẩn đi".
     *
     * Không dùng cc.ClippingNode — trong repo này đã thử và bỏ (UI/GUIs.js:873):
     * trên JSB nó chạy bằng stencil 1 bit, có máy vẽ rách hoặc không vẽ gì.
     *
     * Cách ở đây: giấu node, rồi hẹn giờ mở lại ĐÚNG lúc nó chạm mép lưới. Muốn
     * biết lúc nào chạm thì phải đảo ngược đường cong của cú rơi:
     *   • easeIn(rate)   quãng đường = t^rate       →  t = f^(1/rate)
     *   • easeBounceOut  đoạn đầu = 7.5625·t²       →  t = √(f/7.5625)
     *     (đoạn đầu chạy tới hết quãng ở t≈0.364 rồi mới nảy, nên f<1 luôn rơi
     *      vào đoạn này)
     *
     * `rate` = 0 nghĩa là bounce. `delay` là quãng chờ trước khi cú rơi bắt đầu.
     *
     * Lưới an toàn nếu hẹn giờ bị stopAllActions nuốt mất: _syncAll gọi
     * setVisible(true) cho mọi viên ở mỗi lần lắng bàn, nên viên không thể kẹt
     * vô hình quá một nhịp.
     */
    _maskFall: function (n, fromY, toY, dur, rate, delay) {
        // Có khung cắt (_itemClip): mép lưới tự xén viên, không phải cất rồi hiện mờ.
        if (this._itemClip) { if (n) n.setVisible(true); return; }
        var L = this._L, b = this._board;
        // Dưới mốc này là viên đã nằm gọn trong lưới; trên mốc là còn thò ra.
        var lip = L.gridY + b.h * L.cell - L.cell * 0.5;
        if (!n) return;
        // Đã nằm trong bàn: mở lại cho chắc. Chỗ gọi vừa stopAllActions, mà cú
        // hẹn giờ mở của nhịp TRƯỚC có thể đang dở — không mở tay ở đây thì viên
        // kẹt vô hình cho tới lần _syncAll kế tiếp.
        if (fromY <= lip) { n.setVisible(true); return; }

        n.setVisible(false);
        var span = fromY - toY;
        var f = (span > 1) ? (fromY - lip) / span : 1;
        if (f > 1) f = 1;
        if (f < 0) f = 0;
        var t = (rate > 0) ? Math.pow(f, 1 / rate) : Math.sqrt(f / 7.5625);

        n.runAction(cc.sequence(
            cc.delayTime((delay || 0) + t * dur),
            cc.callFunc(function () {
                n.setVisible(true);
                n.setOpacity(0);
                n.runAction(cc.fadeIn(0.06));
            })));
    },

    /**
     * ══ CANH GÁC #497: KHÔNG VIÊN NÀO ĐƯỢC HIỆN Ở TRÊN MÉP LƯỚI ══
     *
     * `_maskFall` cất viên đi trong lúc nó còn thò ra ngoài bàn, nhưng nó chỉ
     * canh được ba chỗ gọi mà mình biết. Nếu còn một đường rơi nào khác quên
     * gọi thì mắt thường gần như không bắt được — cú thò ra chỉ kéo dài
     * ~0,1 giây, mà nó lại xảy ra giữa lúc cả bàn đang nổ.
     *
     * Nên để máy canh: mỗi khung hình, quét mọi node ĐANG HIỆN, đo xem cái cao
     * nhất thò lên trên mốc bao nhiêu pixel. Chạy mỗi khung nghe nặng nhưng bàn
     * to nhất cũng chỉ ~110 node và phép so sánh là số học thuần — đo trên
     * BlueStacks không rơi khung nào. Dù vậy vẫn chỉ bật khi RM_DEBUG_BOARD, và
     * bản phát hành thì cờ đó tắt.
     *
     * Mốc lấy ĐÚNG cái `_maskFall` dùng: tâm hàng trên cùng. Viên nằm trên mốc
     * là viên đang thò ra ngoài lưới thật, không phải chuyện tương đối.
     *
     * Cách in: chỉ kêu khi PHÁ KỶ LỤC của màn. In mọi khung vượt mốc thì một cú
     * rơi bình thường cũng đủ ngập log, mà thứ mình cần biết chỉ là "chỗ tệ nhất
     * tệ tới đâu". Kỷ lục khởi điểm ở 6px để rung lắc lặt vặt không tính, và mỗi
     * lần in phải hơn lần trước ≥3px nên tự tắt dần sau vài dòng.
     */
    _auditLip: function () {
        var L = this._L, b = this._board;
        if (!L || !b) return;
        var lip = L.gridY + b.h * L.cell - L.cell * 0.5;

        // Một dòng lúc canh gác vào ca. Không có nó thì "chạy suốt ván không báo
        // gì" đọc y hệt "bản cũ chưa có hàm này" — mà phân biệt được hai cái đó
        // chính là toàn bộ giá trị của #497. In một lần mỗi màn, kèm mốc để đối
        // chiếu tay với dòng `RM: layout`.
        if (this._lipArmed !== this._levelNum) {
            this._lipArmed = this._levelNum;
            this._lipWorst = 6;
            cc.log('RM LIP canh gac: man ' + this._levelNum + ' moc y=' + Math.round(lip));
        }

        var worst = 0, bad = null, badId = 0;
        for (var id in this._nodes) {
            if (!this._nodes.hasOwnProperty(id)) continue;
            var n = this._nodes[id];
            if (!n || !n.isVisible() || n.getOpacity() < 8) continue;
            var over = n.getPositionY() - lip;
            if (over > worst) { worst = over; bad = n; badId = id; }
        }

        if (bad && worst > this._lipWorst + 3) {
            this._lipWorst = worst;
            cc.log('RM LIP! man ' + this._levelNum + ' tho ra ' + Math.round(worst) +
                   'px (' + (worst / L.cell).toFixed(2) + ' o) id=' + badId +
                   ' kind=' + bad.__kind + ' ob=' + (bad.__ob || '-'));
        }
    },

    /**
     * ══ VẼ LẠI MẶT VIÊN KHI MÔ HÌNH ĐỔI MÀU NÓ ══
     *
     * Gần như mọi chỗ trong game đổi màu bàn cờ bằng cách THAY viên (sinh id
     * mới), nên lớp vẽ chỉ cần dựng node mới là xong. Đúng MỘT chỗ không theo
     * luật đó: nhánh cuối của RMBoard.shuffle() và _plantMove() sửa thẳng
     * `it.color` trên viên CŨ, giữ nguyên id — vì đến nước đường cùng thì xáo
     * chỗ không cứu được bàn nữa, phải gieo lại màu.
     *
     * _syncAll đi theo id: thấy id cũ là coi như node đã đúng, đặt lại chỗ rồi
     * thôi. Kết quả là mô hình một đằng, sprite một nẻo — người chơi nhìn thấy
     * ba viên GIỐNG HỆT nhau xếp thẳng hàng mà bàn cờ đứng im, còn lúc ăn thì
     * lại nổ ba viên trông khác màu. Đúng lời chủ dự án: "chơi 1 lúc 3 viên
     * đứng xếp hàng nhưng ko match". Chơi một lúc, vì phải hết nước đi thì mới
     * xáo bàn, mà xáo tới nhánh gieo lại màu thì còn hiếm hơn nữa.
     *
     * Không dựng lại cả node: id vẫn nguyên nên mọi thứ đang trỏ vào node này
     * (this._nodes, hoạt ảnh đang chạy, __rmHome của gợi ý) phải còn giá trị.
     * Chỉ thay hai đứa con mang màu là art và bóng.
     */
    _recolor: function (it, n) {
        var L = this._L;
        if (n.__art) { n.__art.removeFromParent(true); n.__art = null; }
        if (n.__shadow) { n.__shadow.removeFromParent(true); n.__shadow = null; }
        var sh = RMAssets.itemShadow(it.color, L.cell * RM_ITEM_BOX);
        if (sh) {
            sh.setPosition(0, -L.cell * 0.06);
            n.addChild(sh, -1);
            n.__shadow = sh;
        }
        var art = RMAssets.item(it.color, L.cell * RM_ITEM_BOX);
        if (art) { n.addChild(art, 0); n.__art = art; }
        n.__color = it.color;
    },

    /**
     * Ô này có đang bị cỏ / mật ong / rèm phủ lên không.
     *
     * Vật cản KHÔNG mang theo toạ độ (_mkObstacle chỉ trả id/kind/hp...), nên
     * muốn biết ô của nó có lớp phủ thì phải dò ngược trong b.cells. Nghe thì
     * phí nhưng bàn to nhất mới 9x11 = 99 ô, mà hàm chỉ chạy lúc DỰNG hoặc
     * DỰNG LẠI một node — không phải mỗi khung hình.
     *
     * Vật 2x2 tự đúng: cả bốn ô cùng trỏ về một `it`, chỉ cần MỘT ô còn phủ là
     * nhát tới đã có cái để nhìn rồi.
     */
    _hasCover: function (it) {
        var b = this._board, i;
        for (i = 0; i < b.n; i++) {
            if (b.cells[i] !== it) continue;
            if ((b.grass[i] || 0) > 0) return true;
            if ((b.honey[i] || 0) > 0) return true;
            if ((b.curtain[i] || 0) > 0) return true;
        }
        return false;
    },

    /**
     * Gắn/thay huy hiệu "còn mấy nhát" — CHỈ cho những ô mà nhát tới không đổi
     * hình gì cả. Luật nằm bên _needsBadge() trong RoyalMatchAssets.js, ở đây
     * chỉ đưa đủ dữ kiện: màu (vật 2x2 đổi khung theo màu) và ô có lớp phủ hay
     * không (cỏ tan cũng là một thay đổi nhìn thấy được).
     *
     * Để RIÊNG chứ không nhét vào __art: __art của vật 1x1 là sprite đã bị
     * frame() co theo bề ngang ô, treo chữ vào đó là chữ ăn luôn hệ số co.
     *
     * Vật 2x2 (bụi cây) lấy mốc 1.5 ô chứ không phải cả 2 ô: đặt theo 2 ô thì
     * huy hiệu văng ra đúng góc ngoài cùng, chờm sang ô bên cạnh.
     */
    _syncBadge: function (n, it) {
        if (!n) return;
        if (n.__badge) { n.__badge.removeFromParent(true); n.__badge = null; }
        if (!it || it.kind === 'color' || it.kind === 'special') return;
        var L = this._L;
        var bw = (it.sw > 1) ? L.cell * 1.5 : L.cell * 0.94;
        var bg = RMAssets.hpBadge(it.ob, it.hp, it.maxHp, bw,
                                  it.color, this._hasCover(it));
        if (bg) { n.addChild(bg, 5); n.__badge = bg; }
    },

    /**
     * Đồng bộ TOÀN BỘ hình với mô hình. Gọi lúc mở màn và sau mỗi chuỗi hoạt ảnh.
     *
     * Đây là lưới an toàn: dù một nhịp nào đó vẽ thiếu, sau khi chuỗi dừng thì
     * hình luôn khớp mô hình trở lại. Không có nó thì một lỗi vẽ nhỏ tích lại
     * thành bàn cờ hiển thị sai hoàn toàn mà không ai biết từ lúc nào.
     */
    _syncAll: function () {
        var b = this._board, seen = {}, x, y, i, it, recol = 0;
        this._relayoutPending = false;

        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                i = b.idx(x, y);
                it = b.cells[i];
                if (!it || seen[it.id]) continue;
                seen[it.id] = true;

                var n = this._nodes[it.id];
                if (!n) {
                    n = this._makeItemNode(it);
                    this._itemLayer.addChild(n);
                    this._nodes[it.id] = n;
                }
                n.stopAllActions();
                n.setScale(1);
                n.setOpacity(255);
                // Trả góc xoay về 0: mũ hề và mấy hiệu ứng có xoay viên, mà
                // stopAllActions dừng ở GÓC ĐANG DỞ chứ không hoàn nguyên — bỏ
                // dòng này là sau một lần xáo cả bàn nghiêng ngả vĩnh viễn.
                n.setRotation(0);
                n.setVisible(true);
                var p = this._itemPos(it, x, y);
                n.setPosition(p.x, p.y);

                // Viên màu bị mô hình gieo lại màu (nhánh cuối của shuffle) thì
                // phải vẽ lại mặt, không thì sprite giữ màu cũ tới hết màn.
                if (it.kind === 'color' && n.__color !== it.color) {
                    this._recolor(it, n);
                    recol++;
                }

                // Máy cưa in số gỗ CÒN LẠI lên mặt đồng hồ. Vòng lặp này chỉ
                // dựng node còn thiếu rồi đặt lại chỗ — nó KHÔNG bao giờ dựng
                // lại __art. Nên nhát ăn làm cây gỗ ngắn đi mà không ai gọi
                // _restyle thì con số đứng nguyên số cũ tới hết màn.
                if (it.ob === 'crusher') {
                    var bl = it.beam ? it.beam.length : 0;
                    if (n.__beam !== bl) this._restyle(it);
                }
            }
        }

        // Node của viên đã biến mất khỏi lưới: dọn đi. Không dọn thì chúng đứng
        // im giữa bàn như bóng ma và người chơi bấm vào một ô trống.
        for (var id in this._nodes) {
            if (!seen[id]) {
                this._nodes[id].removeFromParent(true);
                delete this._nodes[id];
            }
        }

        // Soi trên bản release: số này > 0 nghĩa là mô hình vừa gieo lại màu và
        // lớp vẽ vừa đuổi kịp. Trước khi vá thì nó im lặng và bàn cờ lệch màu.
        if (recol) cc.log('RM: ve lai mau ' + recol + ' vien (mo hinh doi mau tai cho)');

        this._syncOverlays();
        this._veilDim();
    },

    /**
     * ══ VIÊN NẰM DƯỚI RÈM PHẢI TRÔNG NHƯ NẰM DƯỚI RÈM ══
     *
     * Đây là gốc của #493 — "chơi một lúc thấy 3 viên đứng xếp hàng mà không tự
     * ăn". Mô hình không hề sai: findMatches() cố ý bỏ qua ô có rèm
     * (RoyalMatchBoard.js:708, `if (self.veiled(xx, yy)) return 0;`), đúng với
     * luật "dưới rèm thì khoá cứng, không rơi qua, không ăn được"
     * (RoyalMatchBoard.js:317).
     *
     * Sai là ở LỚP VẼ. Rèm gốc ghép từ `rm_curtain_mid` — art gốc gọi thẳng nó
     * là "lưới trơn", tức một tấm LƯỚI NHÌN XUYÊN QUA ĐƯỢC. Viên bên dưới hiện
     * nguyên màu, sắc nét y hệt viên đang nằm trên bàn. Ba viên cùng màu mà một
     * viên nấp dưới rèm thì trên màn hình chúng đọc ra đúng một bộ ba hợp lệ —
     * người chơi chờ nó nổ, nó không nổ, và kết luận game hỏng.
     *
     * Bộ soi scratchpad/rm_visual_audit.js quét 200 màn x 3 ván, đo bàn 10.480
     * lần bằng con mắt người chơi (ba ô kề nhau cùng màu, KHÔNG quan tâm lớp
     * phủ): bắt được 218 bộ ba nhìn thấy được còn nằm lại sau khi bàn đã lắng.
     * Quy trách nhiệm thì 218/218 đều có ít nhất một ô dính rèm — không một bộ
     * nào "sạch". Nói cách khác toàn bộ hiện tượng này là lỗi đọc hình, không
     * phải lỗi luật ăn.
     *
     * Nên hạ hẳn độ đục viên nằm dưới rèm: nó thành cái bóng sau tấm vải, đọc ra
     * "chỗ này chưa mở" thay vì "viên đang chờ ăn". Vẫn thấy lờ mờ có gì đó bên
     * trong nên người chơi biết phá rèm là được thưởng, mà không còn nhầm nó với
     * quân trên bàn nữa.
     *
     * Không đụng tới findMatches(): luật đang đúng. Cũng không che kín viên —
     * che kín thì bàn nhìn thủng một mảng đen, mất hết ý nghĩa của việc đi phá
     * rèm.
     *
     * Chỉ dùng độ đục, KHÔNG dùng setColor: node viên là cc.Node bọc ngoài, màu
     * của nó do _recolor() quản (xem __color trong _makeItemNode). Nhuộm ở đây
     * là giẫm lên chỗ đó và viên giữ màu xám vĩnh viễn sau khi rèm vỡ.
     * _makeItemNode đã bật setCascadeOpacityEnabled(true) nên độ đục chạm được
     * tới cả art, bóng đổ lẫn huy hiệu HP.
     */
    _veilDim: function () {
        var b = this._board, seen = {}, x, y, i, it, n;
        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                i = b.idx(x, y);
                it = b.cells[i];
                if (!it || seen[it.id]) continue;
                seen[it.id] = true;
                n = this._nodes[it.id];
                if (!n) continue;
                n.setOpacity(b.curtain[i] > 0 ? 60 : 255);
            }
        }
    },

    /**
     * ══ VÀO MÀN THÌ CẢ BÀN PHẢI RƠI XUỐNG, KHÔNG ĐỨNG SẴN ══
     *
     * Bản trước _syncAll đặt thẳng mọi viên vào đúng ô rồi thôi: mở màn ra là cả
     * bàn đã nằm im đó từ khung hình đầu tiên. Không có nhịp mở, không có cảm
     * giác "ván mới bắt đầu" — đúng cái chủ dự án kêu "các hình hiện sẵn".
     *
     * Cách làm: đẩy mọi viên lên trên mép lưới rồi thả xuống, TRỄ THEO HÀNG —
     * hàng dưới chạm sàn trước, hàng trên theo sau, y như đổ một hũ kẹo. Thêm
     * chút lệch theo cột cho khỏi thành một bức tường phẳng rơi xuống.
     *
     * easeBounceOut chứ không phải moveTo phẳng: viên nảy một cái lúc chạm chỗ,
     * đó là toàn bộ cái "đã tay" của nhịp mở màn.
     *
     * Khoá đầu vào trong lúc rơi. Không khoá thì người chơi quẹt được ngay lúc
     * viên còn trên không, _playPhase gọi stopAllActions và viên đứng luôn giữa
     * trời — bàn cờ trông như thủng lỗ dù mô hình vẫn đúng.
     *
     * ══ VÌ SAO PHẢI TÁCH LÀM HAI PHA ══
     *
     * Bản trước gọi _playEntry() ngay rồi _showIntro() ngay sau. Cả hai chạy
     * song song: thẻ "LEVEL X" sống 0,18 + 1,7 + 0,25 = 2,13 giây, còn cú rót
     * chỉ 0,76 giây. Tức là hình rót xong TRƯỚC KHI thẻ kịp mờ đi, và mắt
     * người chơi lúc đó đang dán vào thẻ chứ không vào bàn. Chụp 12 khung
     * liên tiếp trên máy thật thì thấy đúng thế: khung nào còn thẻ là bàn đã
     * đầy kín. Người chơi không hề thấy cú rót — y hệt "hình hiện sẵn".
     *
     * Nên chia: _parkEntry() đẩy hình ra khỏi lưới và tắt hẳn NGAY lúc dựng
     * cảnh (bàn để trống, chỉ còn lưới và thùng gỗ), rồi _playEntry() mới bắn
     * hình xuống, và nó được gọi từ đúng lúc thẻ intro bắt đầu mờ đi. Cú rót
     * thành thứ đầu tiên người chơi thấy sau khi thẻ tan.
     */
    _parkEntry: function () {
        var b = this._board, L = this._L, x, y, seen = {};
        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                var it = b.cells[b.idx(x, y)];
                if (!it || seen[it.id]) continue;
                seen[it.id] = true;
                var n = this._nodes[it.id];
                if (!n) continue;
                var p = this._itemPos(it, x, y);
                n.stopAllActions();
                // Xuất phát ngay trên mép lưới: đi xa hơn thì viên hàng dưới
                // phải bay qua cả bàn, nhìn ra "bắn xuống" chứ không ra "rơi".
                n.setPosition(p.x, p.y + L.cell * (b.h - y + 1.5));
                // Cất hẳn chứ không hạ độ đục: _playEntry sẽ mở lại đúng lúc
                // từng viên chạm mép lưới (_maskFall).
                n.setOpacity(255);
                n.setVisible(false);
            }
        }
        this._busy = true;   // khoá tay suốt cả lúc còn thẻ intro
        this._parked = true;

        /**
         * Lưới an toàn. Cú rót giờ phụ thuộc vào một callFunc nằm trong action
         * của thẻ intro. Nếu thẻ bị gỡ giữa chừng (đổi cảnh, _showIntro thoát
         * sớm vì đã có thẻ, action bị stop) thì callFunc không bao giờ chạy,
         * và bàn nằm im ở trạng thái vô hình + _busy = true: màn không chơi
         * được, không có đường thoát. Đặt hẹn giờ độc lập bắn cú rót nếu hết
         * RM_INTRO_NET giây mà hình vẫn còn bị cất.
         *
         * Hạn này LẤY TỪ RM_INTRO_HOLD chứ không gõ tay: nó phải dài hơn vòng
         * đời của thẻ intro, không thì lưới bắn trước — rồi thẻ bắn lại, và
         * _playEntry lần hai lại cất bàn đi rót lần nữa. Xem chú thích dài ở
         * RM_INTRO_HOLD bên RoyalMatchDefs.js.
         */
        var self = this;
        this.scheduleOnce(function () {
            if (self._parked) {
                cc.log('RM: intro khong goi lai _playEntry, chay luoi an toan');
                self._playEntry();
            }
        }, RM_INTRO_NET);
    },

    _playEntry: function () {
        if (!this._parked) this._parkEntry();
        this._parked = false;

        var b = this._board, x, y, seen = {}, maxEnd = 0;
        var FALL = 0.46;

        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                var it = b.cells[b.idx(x, y)];
                if (!it || seen[it.id]) continue;
                seen[it.id] = true;
                var n = this._nodes[it.id];
                if (!n) continue;

                var p = this._itemPos(it, x, y);
                var d = y * 0.030 + (x % 3) * 0.014;
                if (d + FALL + 0.12 > maxEnd) maxEnd = d + FALL + 0.12;

                n.stopAllActions();
                var sy = n.getPositionY();
                /**
                 * #497: chỗ này TỪNG dùng easeBounceOut. Đường cong đó chạm đích
                 * rồi nảy NGƯỢC lên lại đúng 25% quãng vừa rơi. Viên hàng trên
                 * cùng chỉ rơi 2,5 ô nên cú nảy của nó là ~0,6 ô — mà đích của nó
                 * đã là hàng trên cùng rồi, nên 0,6 ô ấy nằm hẳn NGOÀI mép lưới.
                 * Canh gác _auditLip bắt được đúng con số này trên màn 198:
                 * "tho ra 31px (0.59 o)". _maskFall không cứu được: nó mở viên ra
                 * ở lần chạm mép đầu tiên, cú nảy sau đó thì nó không biết.
                 *
                 * Nên bỏ nảy-bằng-vị-trí, dùng đúng công thức của cú rơi trong ván
                 * (vòng 4/5 của _applyPhase): easeIn là trọng lực, rồi NÉN bằng
                 * scaleTo. Nén thì viên vẫn đứng yên tại ô, không đi đâu ra ngoài
                 * bảng, mà cảm giác "nện" vẫn còn nguyên.
                 */
                n.runAction(cc.sequence([
                    cc.delayTime(d),
                    cc.spawn(cc.moveTo(FALL, p).easing(cc.easeIn(1.7)),
                             cc.scaleTo(FALL, 0.94, 1.07).easing(cc.easeIn(2)))]
                    .concat(this._jellyLand())));
                this._maskFall(n, sy, p.y, FALL, 1.7, d);
            }
        }

        this._busy = true;
        var self = this;
        this.scheduleOnce(function () {
            self._busy = false;
            // _maskFall mở viên ra bằng độ đục 255 ở lần chạm mép lưới, nên cú
            // rót mở màn xoá sạch phần hạ đục của _veilDim. Đặt lại sau khi cả
            // bàn đã tiếp đất, không thì màn nào có rèm cũng hiện sáng trưng ở
            // đúng khung hình đầu tiên — chính là lúc người chơi nhìn kỹ nhất.
            self._veilDim();
            RMSound.playDrop();
        }, maxEnd + 0.05);
    },

    /**
     * Cỏ / mật ong / rèm. Chỉ dựng lại ô nào ĐỔI GIÁ TRỊ.
     *
     * So với trạng thái đã vẽ (_ovState) chứ không xoá sạch rồi dựng lại: một bàn
     * 9x11 là 99 ô, dựng lại cả 99 sau mỗi nhịp của một chuỗi 8 nhịp là gần 800
     * lượt tạo sprite cho một nước đi.
     */
    _syncOverlays: function () {
        var b = this._board, L = this._L, x, y, i;
        // Ô kề bên CÓ rèm không. Mảnh rèm chọn hình theo hàng xóm, nên phá một ô
        // là ba ô quanh nó cũng phải vẽ lại — vì thế bốn giá trị này nằm luôn
        // trong khoá cache bên dưới.
        var cur = function (cx, cy) {
            return (cx >= 0 && cy >= 0 && cx < b.w && cy < b.h &&
                    b.curtain[b.idx(cx, cy)] > 0) ? 1 : 0;
        };
        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                i = b.idx(x, y);
                var key = (b.grass[i] || 0) + ':' + (b.honey[i] || 0) + ':' + (b.curtain[i] || 0);
                if (b.curtain[i]) {
                    key += ':' + cur(x, y + 1) + cur(x, y - 1) + cur(x - 1, y) + cur(x + 1, y);
                }
                if (this._ovState[i] === key) continue;
                this._ovState[i] = key;

                if (this._overlay[i]) {
                    for (var k = 0; k < this._overlay[i].length; k++) {
                        this._overlay[i][k].removeFromParent(true);
                    }
                    this._overlay[i] = null;
                }
                if (b.blocked[i]) continue;
                if (!b.grass[i] && !b.honey[i] && !b.curtain[i]) continue;

                var p = this._cellPos(x, y);
                var hosts = [];
                var hostU = null, hostO = null;
                var sp;
                // Hai cái chậu: một nằm DƯỚI viên (_ovUnder), một nằm TRÊN
                // (_ovOver). Dựng lười vì phần lớn ô chỉ cần một trong hai.
                // Viết dạng biểu thức, không phải khai báo hàm: khai báo hàm nằm
                // trong thân vòng lặp là chỗ SpiderMonkey chế độ nghiêm ngặt hay
                // càu nhàu.
                var under = function () {
                    if (!hostU) { hostU = new cc.Node(); hostU.setPosition(p.x, p.y); }
                    return hostU;
                };
                var over = function () {
                    if (!hostO) { hostO = new cc.Node(); hostO.setPosition(p.x, p.y); }
                    return hostO;
                };

                if (b.grass[i]) {
                    // Biến thể chọn theo ô (chẵn/lẻ) cho mảng cỏ đỡ lặp hình.
                    sp = RMAssets.grass(b.grass[i], (x + y) % 2, L.cell);
                    if (sp) under().addChild(sp, 0);
                }
                if (b.honey[i]) {
                    /**
                     * Mật ong = MỘT vũng đặc nằm dưới viên + MỘT lớp men mỏng
                     * phủ lên trên. Không phải một tấm cam đục đè lên.
                     *
                     * Bản cũ chỉ có tấm đè, để độ đục 150/255. Kết quả rơi vào
                     * đúng khoảng tệ nhất: không che nổi cái gì (nhìn xuyên qua
                     * vẫn đọc rõ viên bên trong) mà cũng không ra chất mật —
                     * nó chỉ làm ô mờ đi. Chủ dự án gọi thẳng là "ô ẩn vô
                     * nghĩa" khi xem màn 197.
                     *
                     * Không chữa được bằng cách tăng độ đục: mật CHÍNH LÀ mục
                     * tiêu của màn (RM_G.HONEY, màn 197 đòi 44 ô), và cách duy
                     * nhất phá nó là ăn đúng viên đang nằm trong nó. Che kín
                     * viên là người chơi không biết ăn gì nữa.
                     *
                     * Nên tách hai lớp. Vũng đặc phía dưới lấp kín ô bằng màu
                     * hổ phách, viên nổi bật hẳn hình trên nền đó; lớp men mỏng
                     * phía trên chỉ hắt nhẹ sắc vàng lên viên. Đọc ra "viên
                     * đang dính trong mật" thay vì "ô bị làm mờ", mà độ rõ của
                     * viên còn TĂNG so với bản cũ.
                     */
                    sp = RMAssets.honey(L.cell);
                    if (sp) under().addChild(sp, 1);      // vũng, đè lên cỏ
                    sp = RMAssets.honey(L.cell);
                    if (sp) { sp.setOpacity(80); over().addChild(sp, 0); }
                }
                if (b.curtain[i]) {
                    // Rèm ghép từ bốn mảnh NỬA Ô; mỗi mảnh chọn hình theo hàng
                    // xóm phía nó quay ra (xem RMAssets.curtain).
                    sp = RMAssets.curtain(L.cell, cur(x, y + 1), cur(x, y - 1),
                                          cur(x - 1, y), cur(x + 1, y), b.curtain[i]);
                    if (sp) over().addChild(sp, 2);
                }

                if (hostU) { this._ovUnder.addChild(hostU); hosts.push(hostU); }
                if (hostO) { this._ovOver.addChild(hostO); hosts.push(hostO); }
                this._overlay[i] = hosts.length ? hosts : null;
            }
        }
    },

    // ── HUD ─────────────────────────────────────────────────────────

    /**
     * Chữ CÓ VIỀN, dựng bằng 9 cái LabelTTF chồng lên nhau.
     *
     * ══ VÌ SAO KHÔNG DÙNG enableStroke ══
     *
     * cc.LabelTTF.enableStroke tồn tại trên bản web nhưng trên JSB nó đi qua
     * đường vẽ chữ của hệ điều hành và trên Android thì lặng lẽ không làm gì.
     * Bản gốc thì chữ nào cũng có viền dày (số mục tiêu: xanh đêm viền trắng;
     * tên booster: trắng viền vàng) — mất viền là chữ chìm nghỉm vào nền.
     *
     * Nên viền ở đây là THẬT: 8 bản sao lệch 1 bước theo 8 hướng, màu viền, rồi
     * bản chính màu ruột đè lên. 9 label cho một con số nghe nhiều, nhưng chúng
     * dựng MỘT LẦN rồi chỉ setString — không tạo lại mỗi khung hình.
     *
     * Trả cc.Node neo giữa; đổi chữ bằng _setOutline().
     */
    _mkOutline: function (text, size, fill, edge, th) {
        var host = new cc.Node();
        var offs = [[-1, -1], [0, -1], [1, -1], [-1, 0],
                    [1, 0], [-1, 1], [0, 1], [1, 1]];
        var subs = [], i, l;
        th = th || 2;
        // edge = null: chữ TRƠN, không viền (số trên biển Target / Moves — anh 03/11 "số
        // trên bảng target ko cần nền": tám bản viền kem trên ô kem thành một mảng nền).
        if (!edge) offs = [];
        for (i = 0; i < offs.length; i++) {
            l = rmTTF(text, size);
            l.setColor(edge);
            l.setPosition(offs[i][0] * th, offs[i][1] * th);
            host.addChild(l, 0);
            subs.push(l);
        }
        l = rmTTF(text, size);
        l.setColor(fill);
        host.addChild(l, 1);
        subs.push(l);
        host.__subs = subs;
        return host;
    },

    _setOutline: function (host, s) {
        if (!host || !host.__subs) return;
        for (var i = 0; i < host.__subs.length; i++) host.__subs[i].setString(s);
    },

    /**
     * Thanh trên: tấm "Target" trái — vua giữa — tấm "Moves" phải.
     *
     * ══ CÁI CŨ SAI Ở ĐÂU ══
     *
     * Bản trước lấy rm_goal_panel (ảnh ĐỨNG 108x379) ép thành ô vuông 76x76 rồi
     * nhét số nước đi vào, còn mục tiêu thì xếp thành MỘT HÀNG NGANG trên một
     * dải rm_goal_banner kéo dài 300 điểm. Bản gốc không có cái nào như thế: nó
     * là HAI TẤM giống hệt nhau hai bên, mỗi tấm đội một cái nẹp cong ghi chữ,
     * và mục tiêu xếp LƯỚI 2x2 trong lòng tấm bên trái.
     *
     * Số trên mỗi mục tiêu là SỐ CÒN LẠI và đếm LÙI (ảnh chụp bản gốc: cỏ 20 ->
     * 15 -> 13, cú 7 -> 7 -> 4). Xong một mục tiêu thì con số biến mất và thay
     * bằng DẤU TÍCH XANH, chứ không phải ngôi sao.
     *
     * Mỗi tấm là một node CON chứa sẵn mọi thứ ở toạ độ nội bộ, nên khi banner
     * quảng cáo đổi chiều cao thì _placeHud chỉ dời đúng ba cái node chứ không
     * phải tính lại từng nhãn.
     */
    _buildHud: function () {
        this._hud = new cc.Node();
        this.addChild(this._hud, 4);

        /**
         * Số đo của tấm. PK là hệ số thu: đã quét rm_goal_panel.png (108x379) —
         * lòng kem nằm ở hàng 19..352, cột 25..82, nên viền ảnh gốc dày 25 ngang,
         * 19 trên, 26 dưới. Nhân 0.48 ra 12 / 9 / 13 điểm trong bản vẽ.
         *
         * ══ TẤM TO RA (152x112 -> 160x122) ══
         *
         * Ruột dải trên cao 147 điểm mà cụm cũ chỉ chiếm 129, thừa 18 điểm nằm
         * không. Số nước với mấy icon mục tiêu vì thế đọc ra nhỏ và trũng xuống
         * giữa tấm. Tấm to ra 16x12 thì chữ được phóng theo (44 -> 50) mà cụm vẫn
         * nằm trong dải — chỗ trống đem cho chữ hết.
         */
        // FARM MATCH phương án 1 (anh 02/11 "1 nhé"): BIỂN GỖ TREO DÂY (rm_b2_sign_t / _m, bộ kit
        // Codex + tools/km_hud1.py). Gốc host = TÂM TẤM GỖ; dây thừng thò lên tới mép màn. Chữ
        // "Target" / "Moves" nâu sẫm như chữ khắc cháy trên dải gỗ, số trong ô kem.
        var BROWN = cc.color(58, 28, 8);
        var INK = cc.color(70, 34, 10), LIGHT = cc.color(255, 228, 168);
        var CREAM = cc.color(252, 246, 218);
        /** Số đo một biển (dv, gốc = tâm tấm gỗ). */
        var geo = function (S) {
            var H = S.w * S.hw;
            return { H: H, HY: (S.head - S.ay) * H,
                     CX: ((S.creamX[0] + S.creamX[1]) / 2 - 0.5) * S.w,
                     CY: ((S.cream[0] + S.cream[1]) / 2 - S.ay) * H,
                     CW: (S.creamX[1] - S.creamX[0]) * S.w, CH: (S.cream[1] - S.cream[0]) * H };
        };
        var st = this._st;
        var sign = function (host, S, name, word) {
            var sp = RMAssets.loose(name, S.w);
            sp.setAnchorPoint(cc.p(0.5, S.ay));
            host.addChild(sp, 0);
            // iOS tai thỏ (st > 0, anh 09/12 "2 bảng phía trên đang treo dây lơ lửng"): biển hạ st nên hai sợi dây (vốn thò
            // tới mép màn) đứt giữa trời -> LẶP 18 hàng đầu ảnh (2 vòng xoắn, chu kỳ 9 px; ngoài hai sợi dây là trong suốt)
            // chồng lên từ đỉnh ảnh tới quá mép màn, cùng hệ số thu (không kéo dãn). Android không tạo.
            if (st > 0) {
                var cs = sp.getContentSize(), k = sp.getScale(), rh = 18 * cs.width / S.iw;
                var y0 = (1 - S.ay) * cs.height * k, n = Math.ceil((st + 4) / (rh * k));
                for (var ri = 0; ri < n; ri++) {
                    var rp = new cc.Sprite(sp.getTexture(), cc.rect(0, 0, cs.width, rh));
                    rp.setAnchorPoint(cc.p(0.5, 0));
                    rp.setScale(k);
                    rp.setPosition(0, y0 + ri * rh * k);
                    host.addChild(rp, 0);
                }
            }
            var lb = this._mkOutline(word, 21, INK, LIGHT, 2);
            lb.setPosition(0, geo(S).HY);
            host.addChild(lb, 1);
        }.bind(this);
        var GT = geo(RM_B2.hud.sign_t), GM = geo(RM_B2.hud.sign_m);

        // ── biển trái: TARGET ───────────────────────────────────────────
        this._targetHost = new cc.Node();
        this._hud.addChild(this._targetHost, 1);
        sign(this._targetHost, RM_B2.hud.sign_t, 'rm_b2_sign_t', 'Target');

        // ── giữa: chân dung vua ─────────────────────────────────────────
        // Bản CHỈ ĐẦU: ảnh 195x250 nên rộng 92 thì cao 118, tâm đặt ở top-78 là
        // nằm gọn trong dải. Ảnh nửa người của sảnh cao gấp rưỡi bề rộng, nhét
        // vào đây là thò xuống bàn cờ.
        //
        // ══ HUY HIỆU SAU LƯNG VUA ══
        //
        // Hai bên là hai TẤM có viền vàng, ở giữa là một cái đầu trôi lơ lửng
        // trên nền xanh — mắt đọc ra "thiếu một cái gì", đúng ý "thêm khung cho
        // vua". Đĩa đặt sau là rm_node_bg, chính là cái nút màn trên bản đồ: đĩa
        // xanh viền vàng, cùng bộ màu với hai tấm, nên ba thứ thành MỘT HÀNG.
        //
        // Đĩa 106 nhỏ hơn đầu (118) là CỐ Ý: vương miện trồi lên trên vành, chòm
        // râu trùm xuống dưới — kiểu chân dung tràn khung của chính bản gốc. Đĩa
        // to hơn đầu thì thành cái nút bấm có mặt người ở trong.
        // FARM MATCH kiểu 2: chân dung GHÉP SẴN (đĩa xanh + ông cắt theo lòng đĩa, mũ
        // tràn vành + vành gỗ có lá — tools/km_board.py), neo ở TÂM VÒNG.
        this._kingFrame = null;
        this._kingNode = RMAssets.loose('rm_b2_portrait', RM_B2.hud.ring.d);
        this._kingNode.setAnchorPoint(cc.p(0.5, RM_B2.hud.ring.ay));
        this._hud.addChild(this._kingNode, 1);

        // Viên gỗ nâu sau hàng LEVEL + xu, đè chân chân dung như mockup. 9-slice theo
        // bề ngang (đầu bo = nửa cao); _placeLevelRow đặt bề rộng theo hàng chữ.
        var PL = RM_B2.pill;
        this._pillK = PL.h / PL.src;
        this._levelPill = RMAssets.plate9('rm_b2_pill', 160, PL.h, this._pillK, PL.r);
        this._hud.addChild(this._levelPill, 2);

        /**
         * ══ SỐ MÀN TRÊN BÀN CHƠI ══
         *
         * Cả bàn chơi trước giờ KHÔNG có chỗ nào ghi đang chơi màn mấy: vào từ
         * bản đồ thì còn nhớ, nhưng bấm NEXT ở popup kết màn vài lần là mất dấu,
         * mà popup "LEAVE LEVEL?" lại nhắc tên màn — đọc xong không đối chiếu
         * được với cái gì.
         *
         * Đặt dưới chân đĩa vua, giữa hai tấm: chỗ duy nhất trong dải còn trống,
         * và nằm ở trục giữa nên hai tấm Target/Moves vẫn cân. Chữ trắng viền
         * xanh đêm giống số mục tiêu, cùng một bộ chữ.
         */
        // Cỡ 19 chứ không 15: hàng này là hàng thông tin duy nhất trong ván,
        // 15 điểm trên màn 900 đọc ra như chú thích. Tràn thì _placeLevelRow tự
        // thu cả hàng lại — xem chỗ đó.
        this._levelLbl = this._mkOutline('LEVEL ' + this._levelNum, 17,
                                         cc.color(255, 255, 255), BROWN, 2);
        this._hud.addChild(this._levelLbl, 3);

        /**
         * ══ SỐ XU NGAY TRONG BÀN CHƠI ══
         *
         * Trong ván có tới bốn chỗ tiêu xu — mua booster ở dãy nút dưới, và mua
         * thêm nước ở hộp OUT OF MOVES — nhưng KHÔNG chỗ nào nói đang có bao
         * nhiêu. Người chơi phải thoát về sảnh mới đọc được ví, mà thoát thì mất
         * ván. Nút booster có ghi giá 250 dưới chân, đọc xong vẫn không biết mình
         * đủ hay thiếu.
         *
         * ══ VÌ SAO ĐẶT ĐÚNG CHỖ NÀY ══
         *
         * Đã đo hết chỗ trống trong bàn: lề hai bên lưới chỉ 16 điểm; khe giữa
         * mép trên bàn và thanh trên chạy từ 16 tới 57 điểm tuỳ cỡ lưới (9x11 ra
         * 31, 7x9 chỉ 16) nên không có băng nào luôn đủ; dưới bàn thì dãy năm nút
         * đã ăn từ gridY/2+39 xuống tận -58, hết đất.
         *
         * Chỗ duy nhất LUÔN trống là hàng cuối trong lòng thanh trên — dải giữa
         * chân đĩa vua (y = discBot) và mép dưới ruột thanh (y = innerBot), rộng
         * 164 điểm vì hai tấm Target/Moves chỉ chiếm tới 168 và từ 332. Hàng đó
         * hiện chỉ có mỗi nhãn LEVEL nằm giữa, thừa hơn trăm điểm hai bên.
         *
         * Nên xếp LEVEL và cụm xu THÀNH MỘT HÀNG, canh giữa cả cụm đôi. Cả hai
         * đều là "thông tin phụ về ván này", đứng cạnh nhau đọc một lượt.
         *
         * Số rút gọn khi quá to (10K, 1.2M): 999999 xu của chế độ cheat viết đủ
         * là 6 chữ số, cộng nhãn LEVEL 200 thì tràn khỏi 164 điểm và chui xuống
         * gầm hai tấm. Người chơi thật không bao giờ chạm mốc đó, nhưng để tràn
         * thì lỗi chỉ lộ ra đúng lúc đang test.
         */
        /*
         * ══ CỤM XU TO BẰNG NHÃN LEVEL ══
         *
         * Bản trước: đồng xu 17, số 14, cạnh nhãn LEVEL cỡ 15. Ba con số đó cho
         * ra một cụm bé hơn hẳn chữ bên trái — trong khi đây mới là con số người
         * chơi phải đối chiếu với giá 250 dưới chân mấy nút booster. Đồng bộ 19
         * với LEVEL, đồng xu 26 (to hơn thân chữ một chút, như mọi chỗ khác
         * trong game icon luôn trội hơn chữ đi kèm).
         */
        this._coinBox = new cc.Node();
        this._coinIcon = RMAssets.coin(26);
        if (this._coinIcon) this._coinBox.addChild(this._coinIcon, 0);
        this._coinLbl = this._mkOutline('0', 17, cc.color(255, 236, 170), BROWN, 2);
        this._coinBox.addChild(this._coinLbl, 1);
        this._hud.addChild(this._coinBox, 3);

        // ── biển phải: MOVES ────────────────────────────────────────────
        this._movesHost = new cc.Node();
        this._hud.addChild(this._movesHost, 1);
        sign(this._movesHost, RM_B2.hud.sign_m, 'rm_b2_sign_m', 'Moves');

        this._movesLbl = this._mkOutline('0', 46, INK, null);
        this._movesLbl.setPosition(GM.CX, GM.CY);
        this._movesNavy = INK;          // _lowMoves trả màu về đây sau khi nhấp nháy đỏ
        this._movesHost.addChild(this._movesLbl, 2);

        /**
         * ══ MỤC TIÊU need === 0 KHÔNG ĐƯỢC LÊN DẢI ══
         *
         * Quét cả 200 màn thì 23 màn (71-75, 78, 79, 87, 89, 95...) có mục tiêu
         * GoalType 13 (GRASS) với count 1 trong khi lưới của chúng KHÔNG có ô cỏ
         * nào. RMBoard._capGoals hạ need xuống 0 cho đúng (nếu không thì màn
         * không bao giờ thắng được), nhưng dải mục tiêu vẫn vẽ ra một icon cỏ
         * kèm số 0 — người chơi nhìn tưởng còn việc chưa xong, chơi tiếp rồi
         * "chơi 1 lúc thấy hoàn thành" mà không hiểu vì sao.
         *
         * Gốc của chênh lệch: cả 23 màn đó đều có kèm mục tiêu BUSH (22), và
         * bảng đếm `q` của màn có khoá 13 với giá trị ĐÚNG BẰNG số bụi. Khoá 13
         * trong `q` là ItemType 13 = Bush, một enum KHÁC với GoalType. Bản gốc
         * sinh cỏ động khi bụi lan ra; bản dựng lại này chưa có cơ chế đó nên ô
         * cỏ bằng 0 là đúng với lưới hiện có. Đụng vào bảng màn để "sửa" là sửa
         * dữ liệu sinh tự động — nên chỉ ẨN mục tiêu rỗng ở lớp vẽ.
         *
         * `gi` giữ chỉ số trong board.goals, vì sau khi bỏ bớt thì chỉ số trên
         * dải không còn khớp chỉ số mục tiêu nữa.
         */
        this._goalNodes = [];
        this._goalByType = {};
        var gs = this._board.goals;
        var live = [], i;
        var skipped = 0;
        for (i = 0; i < gs.length; i++) {
            if (gs[i].need <= 0) { skipped++; continue; }
            live.push(i);
        }
        if (skipped) {
            cc.log('RM: man ' + this._levelNum + ' co ' + skipped +
                   ' muc tieu need=0 -> an khoi tam Target');
        }

        /**
         * LƯỚI 2x2 trong lòng tấm. Quét cả 200 màn thì số mục tiêu thật là 1, 2,
         * 3 hoặc 4 — không màn nào quá 4, nên 2x2 luôn đủ và không cần đường lui.
         * Một mục tiêu thì đặt giữa, hai thì một hàng, ba thì 2 trên 1 dưới.
         */
        var n = live.length;
        // Phương án 1: ô kem dẹt (~113 x 60 dv) -> mỗi mục tiêu là MỘT Ô [icon | số] như mockup
        // ("kiện rơm 36"): 1 mục tiêu chiếm cả ô kem, 2 thì hai ô ngang, 3-4 thì lưới 2x2.
        var CX = GT.CX, CY = GT.CY, CW = GT.CW, CH = GT.CH;
        var cw = CW / 2, chh = CH / 2;
        var slots, cellW, ICON, FONT;
        if (n <= 1)       { slots = [[CX, CY]]; cellW = CW; ICON = 46; FONT = 32; }
        else if (n === 2) { slots = [[CX - cw / 2, CY], [CX + cw / 2, CY]]; cellW = cw; ICON = 32; FONT = 20; }
        else {
            slots = [[CX - cw / 2, CY + chh / 2], [CX + cw / 2, CY + chh / 2],
                     [CX - cw / 2, CY - chh / 2], [CX + cw / 2, CY - chh / 2]];
            if (n === 3) slots[2] = [CX, CY - chh / 2];
            cellW = cw; ICON = 24; FONT = 15;
        }

        for (i = 0; i < n; i++) {
            var gi = live[i];
            var host = new cc.Node();
            host.setPosition(slots[i][0], slots[i][1]);

            // Icon nhỏ lại khi có hai HÀNG: lòng tấm cao 90, hai hàng cách nhau
            // 45, mà icon cao thì cao hơn rộng (cái lọ, cái tủ) — để 40 là hai
            // hàng chồng lên nhau.
            var ic = RMAssets.goalIcon(gs[gi].type, ICON);
            if (ic) { ic.setPosition(-cellW * 0.22, 0); host.addChild(ic, 0); }

            // Số bên PHẢI icon, nâu sẫm TRƠN như số Moves (03/11: bỏ viền kem). Chỉ ghi số CÒN LẠI.
            var lbl = this._mkOutline('0', FONT, INK, null);
            lbl.setPosition(cellW * 0.2, 0);
            host.addChild(lbl, 2);

            // Xong thì thay số bằng DẤU TÍCH XANH của bản gốc (rm_check).
            var tick = RMAssets.check(Math.round(FONT * 1.1));
            if (tick) {
                tick.setPosition(lbl.getPositionX() - 2, lbl.getPositionY() - 1);
                tick.setVisible(false);
                host.addChild(tick, 3);
            }

            this._targetHost.addChild(host, 2);
            var rec = { gi: gi, type: gs[gi].type, host: host,
                        icon: ic, lbl: lbl, tick: tick, done: false };
            this._goalNodes.push(rec);
            // Tra nhanh theo loại để _playPhase nảy đúng icon vừa được cộng.
            if (!this._goalByType[gs[gi].type]) this._goalByType[gs[gi].type] = [];
            this._goalByType[gs[gi].type].push(rec);
        }

        this._placeHud();
    },

    _placeHud: function () {
        var W = this._W, top = this._H - this._st;     // banner neo ĐÁY (_attachBanner): đỉnh màn luôn trống; iOS trừ tai thỏ

        // Gốc toạ độ của bar() là MÉP DƯỚI dải (nẹp vàng nằm ngay dưới đó).
        this._topStrip.setPosition(W / 2, top - this._TOPH);

        /**
         * Ba mốc chia đều bề ngang 500: 88 / 250 / 412. Tấm rộng 160 nên mép
         * ngoài cách viền màn hình 8 điểm.
         *
         * ══ CỤM CAO BAO NHIÊU, ĐẶT Ở ĐÂU ══
         *
         * Đỉnh cụm là đỉnh nẹp (tâm nẹp + nửa nẹp), đáy cụm là đáy tấm. Ruột dải
         * là RM_TOP_H trừ 11 điểm nẹp vàng của chính cái dải = 147. Thừa bao
         * nhiêu thì chia đôi trên/dưới.
         *
         * Tấm to lên 160x122 nên cụm cao 142, chỉ còn thừa 5 — cụm tự dâng lên
         * sát mép trên dải, đỉnh nẹp ở top-3 thay vì top-9 như bản 152x112. Đây
         * là toàn bộ chỗ còn có thể dâng: ngay trên đó là banner quảng cáo.
         *
         * Viết theo công thức chứ không gõ số: đổi cỡ tấm hay RM_TOP_H một lần
         * nữa là chỗ này tự đúng, không phải nhớ ra mà sửa tay lần thứ hai.
         */
        // Banner có thể đổi cỡ bất cứ lúc nào -> _relayout gọi vào đây. Chưa dựng
        // xong HUD thì thôi, để _buildHud tự gọi lại ở cuối.
        // Phương án 1: mọi mốc ĐO trên mockup (RM_B2.hud, dv tính từ đỉnh màn), đặt đúng chỗ đó.
        var HT = RM_B2.hud;
        this._targetHost.setPosition(W / 2 + HT.sign_t.x - 250, top - HT.sign_t.y);
        this._movesHost.setPosition(W / 2 + HT.sign_m.x - 250, top - HT.sign_m.y);
        /*
         * Vua nhích lên so với tâm tấm: đầu cao hơn rộng nên trọng tâm THỊ GIÁC
         * (mặt + vương miện) nằm trên tâm hình học, đặt bằng nhau thì nhìn ra ông
         * vua bị tụt xuống so với hai tấm. Đẩy 9 (thay vì 4) để chừa chỗ cho
         * nhãn LEVEL dưới chân đĩa.
         */
        if (this._kingNode) this._kingNode.setPosition(W / 2 + HT.ring.x - 250, top - HT.ring.y);

        // Hàng LEVEL + xu trên viên gỗ nâu ĐÈ chân vòng chân dung (mockup).
        this._rowY = top - HT.pill.y;
        this._placeLevelRow();

        if (this._intro) this._intro.setPosition(W / 2, this._H / 2 - RM_TGT.lift);
        // Tấm đen phải căng lại theo màn: xoay máy hay banner đẩy layout mà
        // không kéo theo thì lòi ra một dải sáng ở mép.
        if (this._introDim) this._introDim.setContentSize(W, this._H);
        if (this._armLayer) this._placeArm();
    },

    /** Bề ngang phần chữ thật của một nhãn viền (mọi bản sao cùng cỡ). */
    _outlineW: function (host) {
        if (!host || !host.__subs) return 0;
        return host.__subs[host.__subs.length - 1].getContentSize().width;
    },

    /**
     * Xếp LEVEL và cụm xu thành một hàng, canh giữa CẢ CỤM ĐÔI.
     *
     * Gọi lại mỗi khi số xu đổi chữ số: 250 với 1250 không rộng bằng nhau, giữ
     * nguyên chỗ thì cụm lệch dần sang trái sau vài lần mua.
     */
    _placeLevelRow: function () {
        if (!this._levelLbl || this._rowY === undefined) return;
        var W = this._W, y = this._rowY, GAP = 16, ICON = 26, PAD = 4;

        var lw = this._outlineW(this._levelLbl);
        var nw = this._outlineW(this._coinLbl);
        var cw = ICON + PAD + nw;
        var total = lw + GAP + cw;

        /*
         * ══ TRÀN THÌ THU CẢ HÀNG, ĐỪNG ĐỂ CHUI XUỐNG GẦM HAI TẤM ══
         *
         * Hàng này nằm ở đáy dải trên, mà hai tấm Target/Moves cũng thò xuống
         * tới đó — khe giữa chúng chỉ rộng chừng 156 điểm. Phóng chữ lên 19 thì
         * "LEVEL 200" cộng "999K" vượt khe, hai đầu chui vào gầm tấm.
         *
         * Thu theo TỈ LỆ thay vì hạ cỡ chữ: cỡ chữ đổi thì phải dựng lại nhãn
         * viền (bốn bản sao lệch nhau), còn setScale rẻ và gọi được ở mọi lúc —
         * mà hàm này chạy lại mỗi lần số xu đổi chữ số.
         */
        // Khe giữa mép trong hai biển (phương án 1: viên LEVEL nằm lọt giữa hai biển).
        var HT = RM_B2.hud;
        var avail = (HT.sign_m.x - HT.sign_m.w / 2) - (HT.sign_t.x + HT.sign_t.w / 2) - 4 - RM_B2.pill.padX * 2;
        var s = (total > avail && avail > 0) ? avail / total : 1;
        total *= s; lw *= s; cw *= s;

        this._levelLbl.setScale(s);
        this._levelLbl.setPosition(W / 2 - total / 2 + lw / 2, y);
        if (this._levelPill) {
            var k = this._pillK;
            this._levelPill.setContentSize(cc.size(Math.round((total + RM_B2.pill.padX * 2) / k),
                                                   Math.round(RM_B2.pill.h / k)));
            this._levelPill.setPosition(W / 2, y);
        }
        if (this._coinBox) {
            this._coinBox.setScale(s);
            this._coinBox.setPosition(W / 2 + total / 2 - cw / 2, y);
            // Bên trong hộp vẫn là toạ độ CHƯA thu (setScale của hộp lo phần đó).
            var cw0 = cw / s;
            if (this._coinIcon) this._coinIcon.setPosition(-cw0 / 2 + ICON / 2, 0);
            this._coinLbl.setPosition(cw0 / 2 - nw / 2, 0);
        }
    },

    /**
     * 0..9999 viết đủ; to hơn thì rút gọn cho khỏi tràn khỏi dải 164 điểm.
     *
     * CẮT chứ không LÀM TRÒN. toFixed() làm tròn lên nên 999999 ra "1000K" —
     * bốn chữ số cộng hậu tố, vừa tràn dải vừa nói dối (chưa tới 1 triệu mà
     * khoe 1000K). Cắt xuống thì 999999 -> "999K", 99999 -> "99.9K", và số
     * hiện ra không bao giờ lớn hơn số vàng thật đang có.
     */
    _fmtCoins: function (n) {
        n = Math.max(0, Math.floor(n));
        if (n < 10000) return String(n);
        var cut = function (v, dec) {
            var p = Math.pow(10, dec);
            return (Math.floor(v * p) / p).toFixed(dec);
        };
        if (n < 1000000) return cut(n / 1000, n < 100000 ? 1 : 0) + 'K';
        return cut(n / 1000000, 1) + 'M';
    },

    _refreshCoins: function () {
        if (!this._coinLbl) return;
        // Lượt dư lúc thắng (_winBonus): ví hiện số ĐANG ĐẾM LÊN, không phải số trong hồ sơ.
        var s = this._fmtCoins(this._coinShown != null ? this._coinShown : RMProfile.coins());
        if (this._coinTxt === s) return;      // chưa đổi thì đừng xếp lại hàng
        this._coinTxt = s;
        this._setOutline(this._coinLbl, s);
        this._placeLevelRow();
    },

    _refreshHud: function () {
        var b = this._board;
        this._setOutline(this._movesLbl, String(Math.max(0, b.moves)));
        // Sắp hết nước (≤ RM_LOW_MOVES): con số nảy một cái mỗi lượt trừ, RUỘT chữ đỏ
        // nhấp nháy + quầng đỏ phập phồng sau số (_lowMoves); tích tắc ở _onSettled.
        // Chỉ đổi màu nhãn RUỘT (bản sao cuối), viền kem giữ nguyên.
        var low = b.moves > 0 && b.moves <= RM_LOW_MOVES && !this._over;
        if (low && this._lastMoves !== b.moves) {
            this._movesLbl.stopAllActions();
            this._movesLbl.setScale(1);
            this._movesLbl.runAction(cc.sequence(
                cc.scaleTo(0.10, 1.25), cc.scaleTo(0.14, 1.0)));
        }
        this._lowMoves(low);
        this._lastMoves = b.moves;

        // Duyệt theo _goalNodes (đã bỏ mục tiêu need=0) và tra ngược board.goals
        // qua nd.gi — hai mảng KHÔNG còn cùng chỉ số nữa.
        for (var i = 0; i < this._goalNodes.length; i++) {
            var nd = this._goalNodes[i];
            var g = b.goals[nd.gi];
            if (!g) continue;
            // Cộng thêm phần đang bay (_pend): số trên tấm chỉ trừ khi icon tới nơi.
            // + phần GIẤU (_hide: mô hình đã cộng mà nhịp chưa chạy tới).
            var left = Math.min(g.need, Math.max(0, g.need - g.got) +
                                ((this._hidden && this._hidden[g.type]) || 0) +
                                ((this._pend && this._pend[g.type]) || 0));
            (this._shownLeft || (this._shownLeft = {}))[g.type] = left;
            if (left === 0) {
                nd.lbl.setVisible(false);
                if (nd.tick) nd.tick.setVisible(true);
                // Xong rồi thì icon mờ bớt: mắt tự bỏ qua nó và dồn vào cái còn lại.
                if (nd.icon && !nd.done) {
                    nd.icon.setOpacity(150);
                    // Nảy MỘT lần đúng lúc vừa xong. Cờ done chặn nảy lại mỗi
                    // nhịp — _refreshHud gọi sau từng nhịp của chuỗi.
                    nd.host.stopAllActions();
                    nd.host.runAction(cc.sequence(
                        cc.scaleTo(0.12, 1.35), cc.scaleTo(0.18, 1.0)));
                }
                nd.done = true;
            } else {
                nd.lbl.setVisible(true);
                this._setOutline(nd.lbl, String(left));
                if (nd.tick) nd.tick.setVisible(false);
                if (nd.icon) nd.icon.setOpacity(255);
                nd.done = false;
            }
        }
    },

    /**
     * Bảng giới thiệu mục tiêu, hiện ~2 giây rồi tự tan.
     *
     * Chủ dự án kêu "chưa hiểu làm sao để qua level". Luật thắng thì đúng (thu
     * đủ mọi mục tiêu trước khi hết nước), nhưng chưa bao giờ có chỗ NÓI ra điều
     * đó — dải mục tiêu bé tí trên đầu là tất cả những gì người chơi có. Bản gốc
     * có hẳn màn hình "Level Start" liệt kê mục tiêu; đây là bản rút gọn.
     *
     * Không chặn đầu vào: nó chỉ là node hiện rồi tan, quẹt được ngay.
     */
    _showIntro: function () {
        if (this._intro) return;

        /**
         * ══ TẤM ĐEN PHỦ KÍN BÀN BÊN DƯỚI ══
         *
         * "popup level đầu ván chơi để panel đen phủ toàn bàn chơi bên dưới."
         *
         * Trước đây chỉ có một quầng tối bé (`halo`) ôm sát mép bảng, phần bàn
         * cờ còn lại vẫn sáng rực — mắt bị mấy chục viên màu bên dưới kéo đi,
         * bảng mục tiêu thành thứ yếu. Giờ tối cả màn, chỉ còn bảng nổi lên.
         *
         * Dùng cc.LayerColor chứ không DrawNode: DrawNode KHÔNG nhận setOpacity,
         * mà tấm này phải mờ vào / mờ ra cùng nhịp với bảng, không thì nó bật/tắt
         * cụp một cái.
         *
         * z = 8, ngay dưới bảng (z 9) và trên mọi thứ khác của bàn chơi.
         * Không đăng ký listener nên nó không nuốt chạm: chạm để bỏ qua thẻ
         * (_skipIntro) vẫn ăn.
         */
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 190), this._W, this._H);
        dim.setPosition(0, 0);
        dim.setOpacity(0);
        this.addChild(dim, 8);
        this._introDim = dim;
        dim.runAction(cc.fadeTo(0.18, 190));

        var host = new cc.Node();
        var n = this._goalNodes.length;

        /**
         * ══ THẺ TARGET FARM MATCH (anh 02/11: "popup target nhờ codex thiết kế lại
         * cho to đẹp hơn") ══
         *
         * Theo mockup Codex km_target.png (tools/km_target.py cắt mảnh): khung gỗ kem
         * to + biển LEVEL n (bộ popup sẵn có), chữ TARGET, ĐĨA mục tiêu to có icon + số,
         * bảng "n MOVES" có chiếc ủng, ông vẫy tay tựa mép trên trái. Số đo nằm ở
         * RM_TGT (đơn vị thiết kế, gốc = tâm khung).
         *
         * KHÔNG có chó (anh 02/11: "Thôi bỏ chó đi và để target cân đối giữa popup"):
         * hàng đĩa nằm chính giữa dải từ chữ TARGET xuống bảng số lượt, bảng số lượt
         * căn giữa khung.
         *
         * Lớp: khung 1 < ông 2 < biển 3 < bàn tay ông 4 < chữ / đĩa / bảng 5.
         * Ông nằm SAU biển vì đáy mảnh ông là đường cắt thẳng ngang yếm — biển che nó.
         * Nhưng bàn tay vắt lên đầu trái biển như mockup, nên tay là một lớp riêng
         * (rm_pop_tgt_gphand: cùng cỡ, cùng neo, chỉ giữ vùng bàn tay) đặt TRƯỚC biển.
         *
         * Hai mục tiêu trở lên: đĩa nhỏ lại (130); ba-bốn mục tiêu thì khung rộng thêm.
         *
         * Khung là tấm kem ĐẶC chứ không bán trong suốt: bàn cờ rực màu bên dưới mà ăn
         * xuyên qua thì chữ "LEVEL X" chìm nghỉm (lỗi cũ chủ dự án gặp).
         */
        var L = RM_TGT;
        var PW = n <= 2 ? L.w : Math.min(this._W - 40, L.w + (n - 2) * 40);
        var PH = L.h;
        var top = PH / 2;

        var bgp = RMAssets.plate9('rm_pop_panel', PW, PH, RM_POP_PANEL_K, 64);
        if (bgp) host.addChild(bgp, 1);

        // Ông + lớp bàn tay: neo ở bàn tay, đung đưa quanh đó như đang tựa mà vẫy.
        var gx = -PW / 2 + L.gp.x + L.gp.w * L.gp.ax, gy = top + L.gp.y;
        var gps = [RMAssets.loose('rm_pop_tgt_gp', L.gp.w), RMAssets.loose('rm_pop_tgt_gphand', L.gp.w)];
        for (var j = 0; j < 2; j++) {
            gps[j].setAnchorPoint(cc.p(L.gp.ax, 0));
            gps[j].setPosition(gx, gy);
            gps[j].setRotation(-L.gp.sway);
            host.addChild(gps[j], j ? 4 : 2);
            gps[j].runAction(cc.repeatForever(cc.sequence(
                cc.rotateTo(0.55, L.gp.sway).easing(cc.easeSineInOut()),
                cc.rotateTo(0.55, -L.gp.sway).easing(cc.easeSineInOut()))));
        }

        var signW = L.sign.w, ss = signW / 650;
        var ribbon = RMAssets.loose('rm_pop_sign', signW);
        if (ribbon) { ribbon.setPosition(L.sign.x, top + L.sign.y); host.addChild(ribbon, 3); }

        /**
         * ══ MÀN THƯỞNG PHẢI TỰ XƯNG LÀ MÀN THƯỞNG ══
         *
         * 10 màn bội số của 20 là bàn xu, bản gốc cố ý cho quét sạch trong một
         * hai nước (bằng chứng ở RMLevels.isBonus và khối RM_TNT_RADIUS). Chơi
         * mà không được báo trước thì thắng sau một cú chạm đọc ra là game
         * hỏng — chính là điều chủ dự án phản ánh hai lần. Nói thẳng ra ở đây.
         */
        var bonus = RMLevels.isBonus(this._levelNum);

        // Chữ trên biển: viền xanh đậm, lệch như mọi tiêu đề popup (bù võng của biển
        // cong: -8,5 / +6 điểm ảnh gốc), câu dài ("BONUS LEVEL 200") tự thu nhỏ.
        var t1 = rmPopText('', L.sign.font, cc.color(255, 255, 255), cc.color(24, 74, 16), 2);
        t1.setPosition(L.sign.x - 8.5 * ss, top + L.sign.y + 6 * ss + 1);
        host.addChild(t1, 5);
        rmPopSetText(t1, bonus ? 'BONUS LEVEL ' + this._levelNum
                                : 'LEVEL ' + this._levelNum, 454 * ss - 26);

        // Chữ nằm TRONG lòng tấm kem nên phải màu tối, chữ sáng là mất hút.
        var t2 = rmTTF(bonus ? 'GRAB EVERY COIN YOU CAN!' : 'TARGET', 
                                 bonus ? L.label.fontB : L.label.font);
        t2.setColor(cc.color(110, 62, 22));
        t2.setPosition(0, top + L.label.y);
        if (t2.getContentSize().width > PW - 60) t2.setScale((PW - 60) / t2.getContentSize().width);
        host.addChild(t2, 5);

        // Bảng số lượt: THÂN GỖ căn giữa khung (ảnh có chùm lá thò bên trái nên lùi
        // ảnh sang trái moves.x), chữ căn giữa phần kem bên phải chiếc ủng.
        // 05/11: bảng + chữ là con của MỘT nhóm đặt ở tâm bảng (bung cùng nhau, xem
        // cuối hàm); chỗ trên màn y như cũ.
        var my = -top + L.moves.y;
        var mvg = new cc.Node();
        mvg.setPosition(L.moves.x, my);
        mvg.setCascadeOpacityEnabled(true);
        host.addChild(mvg, 5);
        var mv = RMAssets.loose('rm_pop_tgt_moves', L.moves.w);
        mvg.addChild(mv, 0);
        var ml = rmTTF(this._movesTotal + ' MOVES', L.moves.font);
        ml.setColor(cc.color(70, 40, 14));
        ml.setPosition(-L.moves.w / 2 + L.moves.w * L.moves.tx, L.moves.ty);
        var mlw = ml.getContentSize().width, mmax = L.moves.w * L.moves.tw;
        if (mlw > mmax) ml.setScale(mmax / mlw);
        mvg.addChild(ml, 1);

        // Đĩa mục tiêu: một cái thì to; nhiều cái thì chia đều bề ngang. Tâm hàng đĩa
        // nằm GIỮA dải trống từ chân chữ TARGET xuống mép trên bảng số lượt.
        var bandTop = top + L.label.y - L.label.font * 0.6;
        var bandBot = my + mv.getContentSize().height * mv.getScale() / 2;
        var d = Math.min(n <= 1 ? L.slot.d : L.slot.d2, (PW - 40 - (n - 1) * 8) / Math.max(1, n));
        var step = d + 8, x0 = -(n - 1) * step / 2, sy = (bandTop + bandBot) / 2;
        var slots = [];
        for (var i = 0; i < n; i++) {
            var nd = this._goalNodes[i];
            var g = this._board.goals[nd.gi];
            var sx = x0 + i * step;
            // 05/11: đĩa + icon + số là con của MỘT nhóm ở tâm đĩa — bung cả cụm.
            var sg = new cc.Node();
            sg.setPosition(sx, sy);
            sg.setCascadeOpacityEnabled(true);
            host.addChild(sg, 5);
            slots.push(sg);
            var slot = RMAssets.loose('rm_pop_tgt_slot', d);
            sg.addChild(slot, 0);
            // Icon theo bề ngang; icon dáng đứng (chim...) thì chặn thêm theo chiều cao
            // để không đè xuống con số.
            var ic = RMAssets.goalIcon(nd.type, d * L.slot.icon);
            if (ic) {
                var ih = ic.getContentSize().height * ic.getScaleY();
                if (ih > d * L.slot.icon) ic.setScale(ic.getScale() * d * L.slot.icon / ih);
                ic.setPosition(0, d * L.slot.iconY);
                sg.addChild(ic, 1);
            }
            var lb = rmTTF(String(g.need), Math.max(16, Math.round(d * L.slot.num)));
            lb.setColor(cc.color(70, 40, 14));
            lb.setPosition(0, d * L.slot.numY);
            sg.addChild(lb, 1);
        }

        // Tâm cả cụm (khung + ông nhô trên) nằm giữa màn: ông cao hơn đáy khung ~ PH/2+174.
        host.setPosition(this._W / 2, this._H / 2 - L.lift);
        host.setScale(0.5);
        // Bật đổ độ đục TRƯỚC khi đặt opacity, không thì con không nhận giá trị
        // đầu và bảng loé lên một khung hình ở độ đục đầy trước lúc mờ dần vào.
        host.setCascadeOpacityEnabled(true);
        host.setOpacity(0);
        this.addChild(host, 9);
        this._intro = host;

        /*
         * 05/11 (anh: popup phải "wow"): trong lúc thẻ bung, nội dung hiện LẦN LƯỢT —
         * dòng LEVEL n nảy, từng đĩa mục tiêu bung + chùm sao, rồi bảng số lượt. Chỉ
         * đổi CỠ các nhóm con (chỗ y như cũ); thẻ bị bỏ qua (_skipIntro) thì mờ đi
         * cùng cả cụm (nhóm con bật đổ độ đục).
         */
        var W0 = RM_WOW, tIn = 0.14;
        rmPopIn(t1, tIn, t1.getScale());
        for (i = 0; i < slots.length; i++) {
            rmPopIn(slots[i], tIn + W0.inGap * (i + 1), 1, (function (sgi) {
                return function () {
                    var p = sgi.getPosition();
                    rmSparkleBurst(host, p.x, p.y, 5, d * 0.55, 28, 0, 6);
                };
            })(slots[i]));
        }
        rmPopIn(mvg, tIn + W0.inGap * (slots.length + 1), 1);

        var self = this;
        /**
         * Thời gian giữ nằm ở RM_INTRO_HOLD (Defs) chứ không gõ tay ở đây: lưới
         * an toàn bên _parkEntry phải dài hơn thẻ này, hai chỗ mà rời nhau thì
         * sớm muộn cũng lệch và bàn bị rót hai lần.
         *
         * _playEntry gọi ở đầu nhịp mờ đi, không phải sau: hình bắt đầu rót
         * trong lúc thẻ đang tan, hai nhịp gối nhau nên không có khoảng lặng
         * bàn trống.
         */
        host.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.32, 1.0).easing(cc.easeBackOut()), cc.fadeIn(0.14)),
            cc.delayTime(RM_INTRO_HOLD),
            cc.callFunc(function () { self._playEntry(); self._fadeIntroDim(0.25); }),
            cc.spawn(cc.scaleTo(0.25, 0.85), cc.fadeOut(0.25)),
            cc.callFunc(function () {
                if (self._intro) { self._intro.removeFromParent(true); self._intro = null; }
            })));
    },

    /**
     * Gỡ tấm đen của thẻ intro (#499).
     *
     * Gỡ biến TRƯỚC rồi mới chạy hoạt ảnh, y hệt cách _skipIntro xử this._intro:
     * bấm bỏ qua đúng lúc chuỗi tự tan đang chạy thì có hai lệnh cùng đòi gỡ một
     * node, để nguyên biến là lần thứ hai chạy fadeOut trên node đã bị xoá.
     */
    _fadeIntroDim: function (dur) {
        var d = this._introDim;
        if (!d) return;
        this._introDim = null;
        d.stopAllActions();
        d.runAction(cc.sequence(cc.fadeOut(dur), cc.removeSelf()));
    },

    /**
     * Chạm màn lúc thẻ intro còn sống = bỏ qua phần còn lại của thẻ.
     *
     * Giữ thẻ lâu (RM_INTRO_HOLD) là để người đọc chậm kịp đọc, nhưng người
     * chơi lại màn cũ thì đã thuộc lòng — bắt họ ngồi nhìn hơn hai giây mỗi lần
     * là phạt oan. Có đường bỏ qua thì kéo dài mới không tốn gì.
     *
     * Ba việc phải làm ĐÚNG THỨ TỰ này:
     *   1. Gỡ this._intro TRƯỚC. callFunc cuối của chuỗi cũ đọc biến đó để tự
     *      xoá mình; để nguyên là nó xoá nhầm node đang chạy nhịp tan nhanh.
     *   2. stopAllActions: chuỗi cũ còn một callFunc gọi _playEntry. Không cắt
     *      thì nó bắn lần nữa sau khi mình đã bắn ở bước 3, mà _playEntry gặp
     *      _parked = false sẽ CẤT LẠI cả bàn rồi rót lần hai.
     *   3. Rót hình, nhưng chỉ khi còn đang cất — bấm hai cái liên tiếp thì cú
     *      thứ hai không được đụng vào bàn đang rơi.
     */
    _skipIntro: function () {
        var host = this._intro;
        if (!host) return;
        this._intro = null;
        host.stopAllActions();
        this._fadeIntroDim(0.14);
        if (this._parked) this._playEntry();
        host.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.14, 0.85), cc.fadeOut(0.14)),
            cc.removeSelf()));
    },

    // ── booster ─────────────────────────────────────────────────────

    /**
     * Thanh dưới: NĂM nút tròn bằng nhau, chia đều hết bề ngang.
     *
     * Thứ tự đúng ảnh chụp bản gốc: búa | cung tên | pháo | mũ hề | bánh răng.
     * Bốn cái đầu lấy thẳng từ RM_BOOSTERS (Defs) nên thứ tự nằm ở MỘT chỗ.
     *
     * Mỗi nút booster xếp bốn lớp: bóng đổ (rm_booster_bg, đĩa đỏ sẫm) → thân
     * xanh (rm_booster_btn) → ảnh booster → vành vàng (rm_booster_frame). Vành
     * to hơn thân 12 điểm nên nó viền ra ngoài chứ không đè lên ảnh.
     *
     * Nút thứ năm thay thân xanh lá bằng rm_btn_red và KHÔNG có huy hiệu — nó
     * không phải booster, nó là nút THOÁT. Trước đây nút thoát nằm góc phải
     * thanh trên, nhưng chỗ đó giờ là tấm Moves.
     *
     * ══ VÌ SAO BỎ BÁNH RĂNG ══
     *
     * Bánh răng là ký hiệu của CÀI ĐẶT: người chơi bấm vào chờ ra bảng âm
     * thanh / ngôn ngữ, nhưng ở đây nó bắn thẳng về sảnh — bấm nhầm là mất ván
     * đang chơi. Ký hiệu nói một đằng, hành vi làm một nẻo.
     *
     * Nên đổi thành đúng cái nó làm: đĩa ĐỎ (rm_btn_red, cùng đĩa dùng cho huy
     * hiệu số lượng) + CÁNH CỬA. Đỏ trong bộ art này là màu của việc không quay
     * lại được; cánh cửa là ký hiệu thoát ai cũng đọc được, không cần chữ.
     *
     * Cánh cửa lấy từ atlas gốc: khung rm_cupboard_door (140x247) — cửa tủ kho
     * của bản gốc, và là ẢNH CỬA DUY NHẤT trong toàn bộ art. Không tự vẽ.
     *
     * Ảnh này là NỬA TRÁI của cặp cửa đôi (xem HALF_ART bên RoyalMatchAssets):
     * ở đây CỐ Ý dùng nửa, vì một cánh đơn có bản lề bên trái và tay nắm bên
     * phải mới đọc ra "cửa thoát"; soi gương thành cửa đôi là ra cái tủ.
     *
     * Bề ngang đặt 26 chứ không 44 như icon booster: cửa là ảnh ĐỨNG tỉ lệ
     * 140:247, để 44 ngang thì cao 78, thò ra ngoài cả vành vàng (78). 26 ngang
     * ra 46 cao, nằm gọn trong lòng đĩa 66.
     */
    _buildBoosters: function () {
        this._boostRoot = new cc.Node();
        this.addChild(this._boostRoot, 4);
        this._boostBtns = [];

        /*
         * ══ KỆ ITEM FARM MATCH KIỂU 2 (anh 02/11: "thiết kế lại khu item cho to đẹp và
         * khoa học hơn", "vẽ lại nút thoát game") ══
         *
         * Một kệ gỗ (rm_b2_shelf) trải hết bề ngang đáy màn: ngăn trái chứa bốn booster
         * — nút xanh vành gỗ to 74 (rm_b2_btn) + icon + huy hiệu đỏ số lượng + TÊN dưới
         * chân; ngăn phải tách bằng cột gỗ là nút EXIT cửa kho đỏ (rm_b2_exit) + chữ
         * EXIT — thoát nằm riêng một ngăn nên không lẫn với đồ dùng. Mọi mảnh Codex vẽ
         * (tools/km_board.py), số đo ở RM_B2.
         */
        var B = RM_B2.btn;
        this._shelf = RMAssets.loose('rm_b2_shelf', this._W + 8);
        this._shelf.setAnchorPoint(cc.p(0.5, 0));
        // Anh 02/11: "đổi chỗ thoát sang bên trái" — LẬT GƯƠNG kệ (ngăn EXIT về trái, bốn
        // ngăn booster sang phải). Kệ sáng từ trên xuống, hoa hai góc đối xứng nên lật vẫn tự
        // nhiên; _placeBoosters lật phân số ngăn theo.
        this._shelf.setFlippedX(true);
        this._boostRoot.addChild(this._shelf, 0);

        for (var i = 0; i < RM_BOOSTERS.length; i++) {
            var def = RM_BOOSTERS[i];
            var host = new cc.Node();

            var btn = RMAssets.loose('rm_b2_btn', B.d);
            host.addChild(btn, 1);
            var icon = RMAssets.boosterIcon(def.id, B.icon);
            if (icon) host.addChild(icon, 2);

            // Huy hiệu ĐỎ TRÒN ở góc dưới-phải, số trắng ở giữa; hết đồ thì đĩa đỏ
            // nhường chỗ cho NÚT CỘNG gốc (rm_plus), giống hệt sảnh.
            var badge = new cc.Node();
            badge.setPosition(B.d * 0.34, -B.d * 0.30);
            var bd = RMAssets.loose('rm_b2_badge', B.badge);
            if (bd) badge.addChild(bd, 0);
            var cnt = rmTTF('0', 15);
            cnt.setColor(cc.color(255, 255, 255));
            cnt.setPosition(0, 1);
            badge.addChild(cnt, 1);
            var plus = RMAssets.plus(30);
            if (plus) { plus.setPosition(0, 0); badge.addChild(plus, 2); }
            host.addChild(badge, 4);

            var nm = this._mkOutline(def.name.replace('!', '').toUpperCase(), B.label,
                                     cc.color(255, 255, 255), cc.color(70, 34, 8), 2);
            this._boostRoot.addChild(nm, 2);

            this._boostRoot.addChild(host, 1);
            this._boostBtns.push({ id: def.id, def: def, host: host, bd: bd,
                                   cnt: cnt, plus: plus, badge: badge,
                                   icon: icon, frame: null, price: null, name: nm });
        }

        var gh = new cc.Node();
        var gbg = RMAssets.loose('rm_b2_exit', B.d);
        gh.addChild(gbg, 1);
        this._boostRoot.addChild(gh, 1);
        this._gearBtn = gh;
        this._exitLbl = this._mkOutline('EXIT', B.label, cc.color(255, 255, 255), cc.color(70, 34, 8), 2);
        this._boostRoot.addChild(this._exitLbl, 2);

        this._placeBoosters();
        this._refreshBoosters();
    },

    _placeBoosters: function () {
        // Kệ nằm sát đáy màn (rmLayout đã chừa RM_BOT_H = cao kệ). Nút ở nửa trên lòng
        // ván, tên ở dải dưới; bốn booster chia đều ngăn trái, EXIT giữa ngăn phải.
        var S = RM_B2.shelf, B = RM_B2.btn;
        var sw = this._W + 8, sh = sw * S.hw, x0 = this._W / 2 - sw / 2;
        // Banner neo đáy: kệ đứng ngay TRÊN banner.
        var by = this._bannerH || 0;
        this._shelf.setPosition(this._W / 2, by);
        var b0 = sh * S.band[0], b1 = sh * S.band[1];
        var y = Math.round(by + b1 - B.d / 2 - 2);
        var ly = Math.round(by + b0 + 10);
        var L0 = x0 + sw * (1 - S.left[1]), L1 = x0 + sw * (1 - S.left[0]);      // kệ lật gương
        var n = this._boostBtns.length;
        var step = (L1 - L0) / n;
        for (var i = 0; i < n; i++) {
            var bx = Math.round(L0 + step * (i + 0.5));
            this._boostBtns[i].host.setPosition(bx, y);
            this._boostBtns[i].name.setPosition(bx, ly);
        }
        var ex = Math.round(x0 + sw * (1 - (S.exit[0] + S.exit[1]) / 2));
        if (this._gearBtn) this._gearBtn.setPosition(ex, y);
        if (this._exitLbl) this._exitLbl.setPosition(ex, ly);
        this._boostStep = step;
        this._boostY = y;
    },

    _refreshBoosters: function () {
        // Ví và dãy nút luôn đổi cùng một lúc (mua booster, xem quảng cáo đổi
        // xu, mua thêm nước rồi chơi tiếp) nên treo luôn vào đây, khỏi phải nhớ
        // gọi thêm một hàm nữa ở từng chỗ tiêu tiền.
        this._refreshCoins();
        for (var i = 0; i < this._boostBtns.length; i++) {
            var b = this._boostBtns[i];
            var c = RMProfile.boosterCount(b.id);
            // Hết lượt thì huy hiệu chuyển thành dấu CỘNG — đúng quy ước bản gốc
            // và nói thẳng "bấm vào thì mua được". Số 0 chỉ nói cái nút hỏng.
            // Bấm thật sự có mua bằng xu (xem _onDown).
            b.cnt.setVisible(c > 0);
            if (b.bd)   b.bd.setVisible(c > 0);
            if (b.plus) b.plus.setVisible(c <= 0);
            if (c > 0) {
                b.cnt.setString(String(c));
            } else if (b.plus) {
                // Sáng = bấm vào CÓ chuyện xảy ra. Xám = bấm cũng vô ích. Từ khi
                // có đường xem quảng cáo đổi xu thì "đủ xu" hết là điều kiện duy
                // nhất: còn lượt xem trong ngày và có video sẵn thì cũng sáng,
                // không thì người chơi nhìn nút xám rồi không bao giờ bấm thử.
                //
                // Nói bằng ĐỘ ĐỤC chứ không bằng setColor: rm_plus là ảnh màu
                // (vòng xanh, dấu cộng kem), nhuộm nó là ra một mảng bệt.
                var live = RMProfile.coins() >= b.def.cost ||
                           (RMProfile.adLeft(b.id) > 0 && this._adReady());
                b.plus.setOpacity(live ? 255 : 120);
            }
            // Hết lượt thì icon mờ đi. Chỉ đổi opacity của cc.Sprite thường —
            // KHÔNG đụng Scale9Sprite vì trên JSB setOpacity của nó không đáng tin.
            if (b.icon) b.icon.setOpacity(c > 0 ? 255 : 110);
            // Giá chỉ hiện đúng lúc nút đang ở trạng thái MUA (hết đồ). Còn đồ
            // thì bấm là dùng, treo giá lên là nói sai việc.
            if (b.price) b.price.setVisible(c <= 0);
            b.host.setScale(1.0);
        }
    },

    // ── màn "lên nòng" booster ──────────────────────────────────────

    /**
     * Lớp phủ lúc chọn booster: BÀN CỜ SÁNG BỪNG LÊN, cái nút vừa bấm sáng theo,
     * ảnh booster bay ra kèm tên và câu hướng dẫn.
     *
     * ══ TRƯỚC ĐÂY LÀM NGƯỢC: BÀN TỐI ĐI ══
     *
     * Bản trước phủ một tấm đen alpha 155 kín màn hình rồi vẽ đè mấy thứ sáng
     * lên trên. Ý đồ là "làm tối xung quanh cho nổi", nhưng thứ bị làm tối lại
     * chính là BÀN CỜ — mà bàn cờ đúng là chỗ người chơi phải nhìn để chọn ô đập.
     * Lên nòng cái búa xong nhìn xuống thì cả bàn xám ngoét, phải căng mắt tìm ô.
     *
     * Giờ đổi hẳn chiều: bỏ sạch tấm tối, thay bằng ÁNH SÁNG cộng vào bàn.
     *
     * ══ VÌ SAO LÀ SPRITE CHỨ KHÔNG PHẢI DRAWNODE ══
     *
     * Vùng bàn cờ đổi kích thước khi banner hiện/ẩn (_relayout). DrawNode muốn
     * đổi hình thì phải clear() rồi vẽ lại — đúng cái việc đã gây SIGSEGV (bẫy 3
     * đầu file). Sprite thì chỉ setPosition/setScale, không đụng gì tới bộ nhớ
     * hình học, nên toàn bộ lớp này dựng bằng rm_flash và rm_ray.
     *
     * Cả hai vẽ CỘNG SÁNG (xem chú thích ở RMAssets.flash): chúng cộng thêm ánh
     * sáng vào những gì đang có chứ không dán một lớp màu đè lên, nên viên trên
     * bàn vẫn giữ nguyên màu, chỉ rực lên.
     *
     * Nhấp nháy bằng fadeTo trên sprite, KHÔNG bằng setOpacity trên DrawNode:
     * DrawNode trên JSB nuốt setOpacity (màu nằm sẵn trong đỉnh đã nạp).
     *
     * Toàn bộ lớp dựng SẴN một lần; _armBooster() chỉ đổi chữ, đổi ảnh và bật lên.
     */
    _buildArmLayer: function () {
        var i;
        this._armLayer = new cc.Node();
        this._armLayer.setVisible(false);
        this.addChild(this._armLayer, 8);

        /**
         * ══ TẤM TỐI KHOÉT LỖ ĐÚNG CHỖ BÀN CỜ ══
         *
         * Bản trước không có tấm tối nào cả (xem đoạn "TRƯỚC ĐÂY LÀM NGƯỢC" ở
         * trên): sáng bàn lên là đủ. Nhưng sáng thêm mà xung quanh vẫn sáng
         * nguyên thì cả màn hình cùng rực — thanh Mục tiêu, hàng booster, nền
         * phòng, không cái nào lùi lại. Chủ dự án gọi đúng tên: lúc dùng item
         * thì CHỈ item, câu hướng dẫn và cái bàn được sáng.
         *
         * Nên phải tối phần còn lại, mà KHÔNG được tối cái bàn — làm tối bàn là
         * quay lại đúng lỗi cũ #197.
         *
         * ══ VÌ SAO LÀ BỐN Ô VUÔNG ĐƠN VỊ CHỨ KHÔNG PHẢI MỘT HÌNH CÓ LỖ ══
         *
         * Vùng bàn cờ đổi kích thước mỗi khi banner hiện/ẩn. Một DrawNode hình
         * chữ nhật-có-lỗ muốn đổi lỗ thì phải clear() rồi vẽ lại — đúng cái đã
         * gây SIGSEGV (bẫy 3 ở đầu file). Nên mỗi mảnh tối là một DrawNode vẽ
         * SẴN một ô vuông 1x1, rồi _placeArm chỉ setPosition + setScale. Kéo
         * giãn node không đụng tới bộ nhớ hình học nên tuyệt đối an toàn.
         *
         * Bốn mảnh: dưới bàn, trên bàn, trái bàn, phải bàn. Ghép lại kín màn
         * hình trừ đúng cái lỗ.
         */
        /*
         * ══ MẢNH DƯỚI TỐI HƠN BA MẢNH KIA ══
         *
         * Ba mảnh trên/trái/phải chỉ phủ nền phòng và thanh Mục tiêu — 168 là đủ
         * để chúng lùi lại. Mảnh DƯỚI thì khác: dưới đó là DÃY NÚT BOOSTER, và
         * ngay trên nó lớp này còn vẽ đè _armBtn (bản sao cái nút vừa bấm) kèm
         * quầng sáng. Bốn nút kia mờ cùng một mức 168 với nền phòng thì vẫn còn
         * đọc ra hình, nên bản sao sáng ở giữa không bật hẳn lên được: mắt thấy
         * NĂM cái nút, một cái sáng hơn, chứ không thấy "đang cầm cái này".
         *
         * 214 là mức mà bốn nút kia chỉ còn là bóng mờ, trong khi bản sao và cái
         * bàn giữ nguyên độ sáng — đúng ý "phần bên dưới đen hơn để nổi bàn và
         * booster đang dùng". Không đẩy lên 255 vì đen tuyệt đối cắt màn hình
         * làm đôi, mất cảm giác dãy nút vẫn ở đó.
         *
         * ══ NÂNG THÊM MỘT NẤC (#501) ══
         *
         * "khi dùng item, nền bên dưới, phía trên của bảng vẫn chưa đủ tối, cần
         * tối hơn."
         *
         * Mảnh TRÊN là chỗ hụt nhiều nhất: 168 phủ lên thanh Mục tiêu vốn đã là
         * một tấm nền sáng có chữ trắng, nên nó vẫn đọc rõ và mắt vẫn bị kéo lên
         * đó thay vì nhìn xuống bàn. Đưa ba mảnh trên/trái/phải lên 228 thì thanh
         * Mục tiêu chỉ còn thấy dáng, không còn tranh chỗ với cái bàn.
         *
         * Mảnh DƯỚI đi từ 214 lên 240 để giữ nguyên khoảng cách "dưới đen hơn"
         * đã có: dưới đó vẫn phải là chỗ tối nhất màn hình thì bản sao nút đang
         * cầm mới bật hẳn ra. 240 chứ không 255 — vẫn theo lý do ở trên, còn le
         * lói đủ để thấy dãy nút chưa biến mất.
         */
        this._armDim = [];
        for (i = 0; i < 4; i++) {
            var dm = new cc.DrawNode();
            dm.drawPoly([cc.p(0, 0), cc.p(1, 0), cc.p(1, 1), cc.p(0, 1)],
                        cc.color(4, 8, 24, i === 0 ? 240 : 228),
                        0, cc.color(0, 0, 0, 0));
            this._armLayer.addChild(dm, 0);
            this._armDim.push(dm);
        }

        // Quầng sáng ấm trùm cả bàn cờ. Cỡ đặt ở _placeArm vì nó bám theo lưới.
        this._armBoardGlow = RMAssets.flash(0, cc.color(255, 236, 176));
        if (this._armBoardGlow) {
            this._armBoardGlow.setOpacity(150);
            this._armBoardGlow.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.65, 205), cc.fadeTo(0.65, 120))));
            this._armLayer.addChild(this._armBoardGlow, 0);
        }

        // Bốn vệt sáng chạy dọc bốn mép bàn — cái viền báo "vùng này đang hoạt
        // động". Không có nó thì quầng sáng ở trên trông như một vệt loang giữa
        // màn hình chứ không ra hình cái bàn.
        this._armEdges = [];
        for (i = 0; i < 4; i++) {
            var eg = RMAssets.ray(100, cc.color(255, 224, 128), 12);
            if (!eg) break;
            eg.setOpacity(110);
            eg.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.5, 225), cc.fadeTo(0.5, 95))));
            this._armLayer.addChild(eg, 1);
            this._armEdges.push(eg);
        }

        // Chùm tia vàng quay chậm sau ảnh booster.
        this._armRays = new cc.Node();
        this._armLayer.addChild(this._armRays, 1);
        for (i = 0; i < 10; i++) {
            var ry = RMAssets.ray(78, cc.color(255, 228, 140));
            if (!ry) break;
            ry.setRotation(i * 36);
            ry.setOpacity(105);
            this._armRays.addChild(ry);
        }
        this._armRays.runAction(cc.repeatForever(cc.rotateBy(7.0, 360)));

        /**
         * Quầng sáng tròn ngay dưới ảnh booster.
         *
         * BỌC trong node trần rồi mới cho thở. rm_flash chỉ 64x64 nên
         * RMAssets.flash(150) đã đặt scale 2,34 để nở ra 150 điểm; đánh scaleTo
         * thẳng lên sprite là ghi đè con số đó, quầng tụt còn 1,12 x 64 = 72
         * điểm — teo mất một nửa ngay nhịp thở đầu tiên.
         */
        this._armHalo = new cc.Node();
        var ah = RMAssets.flash(150, cc.color(255, 232, 150));
        if (ah) {
            this._armHalo.setOpacity(190);
            this._armHalo.setCascadeOpacityEnabled(true);
            this._armHalo.addChild(ah, 0);
            this._armHalo.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.6, 1.12), cc.scaleTo(0.6, 0.94))));
            this._armLayer.addChild(this._armHalo, 1);
        }

        // Chỗ cắm ảnh booster (đổi theo cái vừa bấm).
        this._armArt = new cc.Node();
        this._armLayer.addChild(this._armArt, 2);

        this._armTitle = this._mkOutline('', 30, cc.color(255, 255, 255),
                                         cc.color(178, 104, 12), 2);
        this._armLayer.addChild(this._armTitle, 2);

        // Câu hướng dẫn cũng phải CÓ VIỀN. Trước đây nó là chữ trắng mảnh nằm
        // trên tấm tối nên đọc được; bỏ tấm tối rồi thì nó rơi thẳng lên nền
        // phòng (rm_bg_room) vốn cũng sáng màu — không viền là mất chữ.
        this._armTip = this._mkOutline('', 19, cc.color(255, 252, 236),
                                       cc.color(92, 52, 12), 2);
        this._armLayer.addChild(this._armTip, 2);

        // Bản sao của nút đang lên nòng, vẽ đè lên nút thật kèm quầng sáng riêng
        // — cách duy nhất làm một nút nổi hẳn lên mà không phải dời node thật
        // sang lớp khác rồi trả về (dời đi dời lại là chỗ hay làm mất node).
        this._armBtn = new cc.Node();
        this._armLayer.addChild(this._armBtn, 3);
        // Cũng bọc node trần vì lý do ghi ở _armHalo.
        this._armBtnGlow = new cc.Node();
        var abg = RMAssets.flash(120, cc.color(255, 226, 120));
        if (abg) {
            this._armBtnGlow.setOpacity(200);
            this._armBtnGlow.setCascadeOpacityEnabled(true);
            this._armBtnGlow.addChild(abg, 0);
            this._armBtnGlow.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.5, 1.15), cc.scaleTo(0.5, 0.9))));
            this._armBtn.addChild(this._armBtnGlow, 0);
        }
        this._armBtnFace = new cc.Node();
        this._armBtn.addChild(this._armBtnFace, 1);
        // Đốm lấp lánh quanh nút: 6 hạt rm_flash nhỏ, mỗi hạt nhấp nháy lệch pha.
        for (i = 0; i < 6; i++) {
            var ang = i * Math.PI / 3;
            // Đốm 16 điểm mà scaleTo thẳng lên sprite thì nó nhảy lên 1,5 x 64 =
            // 96 điểm — sáu quả cầu to đùng quây quanh nút, không còn ra "lấp
            // lánh". Bọc node trần, scale chỉ còn là hệ số nhân của 16 điểm.
            var sk = RMAssets.flash(16, cc.color(255, 246, 200));
            if (!sk) break;
            var skh = new cc.Node();
            skh.setPosition(Math.cos(ang) * 46, Math.sin(ang) * 46);
            skh.setCascadeOpacityEnabled(true);
            skh.addChild(sk, 0);
            skh.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(i * 0.13),
                cc.spawn(cc.scaleTo(0.3, 1.5), cc.fadeOut(0.3)),
                cc.spawn(cc.scaleTo(0.3, 0.7), cc.fadeIn(0.3)),
                cc.delayTime(0.8 - i * 0.13))));
            this._armBtn.addChild(skh, 2);
        }

        /**
         * Nút "Shuffle!" giữa bàn — chỉ mũ hề dùng. Mũ hề không chọn ô nào cả nên
         * phải có một chỗ để bấm xác nhận, đúng như ảnh IMG_0214: nút xanh lá bo
         * góc, viền cam, chữ kem.
         *
         * Viền cam làm bằng cách đặt rm_btn_orange to hơn 8 điểm nằm dưới tấm
         * xanh — bộ art không có nút xanh-viền-cam sẵn, mà chồng hai tấm 9-slice
         * thì viền đều tăm tắp và không phải vẽ tay cái nào.
         */
        this._shufBtn = new cc.Node();
        this._shufBtn.setVisible(false);
        this._shufBtn.addChild(RMAssets.scale9('rm_btn_orange', 196, 74, 40), 0);
        this._shufBtn.addChild(RMAssets.scale9('rm_btn_green', 184, 62, 40), 1);
        var sl = rmTTF('Shuffle!', 24);
        sl.setColor(cc.color(252, 246, 218));
        sl.setPosition(0, 1);
        this._shufBtn.addChild(sl, 2);
        this._shufBtn.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.45, 1.05), cc.scaleTo(0.45, 0.98))));
        this._armLayer.addChild(this._shufBtn, 3);

        this._placeArm();
    },

    _placeArm: function () {
        if (!this._armLayer) return;
        var W = this._W, top = this._H - this._st;     // iOS: trừ tai thỏ (st = 0 -> y như cũ)
        var L = this._L;
        var bw = L.cell * this._board.w, bh = L.cell * this._board.h;
        var bx = L.gridX + bw / 2, by = L.gridY + bh / 2;

        /**
         * ══ CỤM HƯỚNG DẪN PHẢI NẰM TRÊN MẶT BÀN, KHÔNG ĐÈ VÀO ══
         *
         * Chỗ cũ đóng cứng `top - RM_TOP_H - 66`, tức "ngay dưới thanh Mục tiêu".
         * Trên bàn thấp thì đúng, nhưng bàn 9x11 CAO tới sát gầm thanh đó: cỡ ô
         * bị chiều DỌC chặn (rmLayout lấy min của hai chiều), lưới ăn hết phần
         * giữa màn, và mép trên bàn leo lên trên chỗ này. Kết quả là câu "Tap any
         * object to clear its column!" nằm đè lên hai ba hàng viên — đúng ảnh
         * IMG_0249, chữ lẫn vào hình nên không đọc được.
         *
         * Nên tính lại theo MÉP TRÊN CỦA BÀN chứ không theo thanh Mục tiêu:
         * hạ thấp nhất là vừa chớm trên mép bàn, cao nhất là vẫn còn trong màn.
         * Cụm cao khoảng 108 điểm (ảnh booster 96 + chữ), lấy nửa là 54.
         *
         * Chồng lên THANH MỤC TIÊU thì không sao — lúc lên nòng cả thanh đó đã
         * nằm dưới tấm tối rồi, chỉ cái bàn là còn sáng.
         */
        var HALF = 54;
        var boardTop = L.gridY + bh;
        var lo = boardTop + 8 + HALF;         // thấp nhất mà chưa chạm mặt bàn
        var hi = top - 10 - HALF;             // cao nhất mà chưa tràn mép trên
        var ay = top - RM_TOP_H - 66;         // chỗ quen thuộc, nếu còn hợp lệ
        ay = (hi < lo) ? hi : Math.max(lo, Math.min(hi, ay));

        this._armRays.setPosition(96, ay);
        if (this._armHalo) this._armHalo.setPosition(96, ay);
        this._armArt.setPosition(96, ay);
        this._armTitle.setPosition(W / 2 + 58, ay + 22);
        this._armTip.setPosition(W / 2 + 58, ay - 18);

        this._shufBtn.setPosition(bx, by);

        // Quầng sáng phủ rộng hơn bàn 20% mỗi chiều: rm_flash nhạt dần ra mép,
        // ôm khít bàn thì bốn góc gần như không có ánh sáng nào.
        if (this._armBoardGlow) {
            var gs = this._armBoardGlow.getContentSize();
            if (gs.width > 0)  this._armBoardGlow.setScaleX(bw * 1.4 / gs.width);
            if (gs.height > 0) this._armBoardGlow.setScaleY(bh * 1.4 / gs.height);
            this._armBoardGlow.setPosition(bx, by);
        }

        // Bốn mảnh tối vây quanh bàn. Chừa thêm 6 điểm mỗi bề để cái lỗ hở đúng
        // bằng vùng bốn vệt viền sáng ở dưới, không thì viền nằm đè lên mảng tối
        // và nhìn ra một khung sáng lơ lửng cách bàn một vạch đen.
        var d = this._armDim, dp = 6;
        if (d && d.length === 4) {
            var lx = L.gridX - dp, rx = L.gridX + bw + dp;
            var byo = L.gridY - dp, tyo = L.gridY + bh + dp;
            var box = function (n, x, y, w2, h2) {
                n.setPosition(x, y);
                n.setScaleX(Math.max(1, w2));
                n.setScaleY(Math.max(1, h2));
            };
            box(d[0], 0, 0, W, byo);                       // dưới bàn
            box(d[1], 0, tyo, W, this._H - tyo);           // trên bàn
            box(d[2], 0, byo, lx, tyo - byo);              // trái bàn
            box(d[3], rx, byo, W - rx, tyo - byo);         // phải bàn
        }

        // Bốn vệt viền. rm_ray neo ở mép TRÁI và xoay theo chiều kim đồng hồ,
        // nên hai vệt đứng quay -90 để chạy từ dưới lên.
        var e = this._armEdges, pad = 6;
        if (e && e.length === 4) {
            this._placeEdge(e[0], L.gridX - pad, L.gridY - pad, bw + pad * 2, 0);
            this._placeEdge(e[1], L.gridX - pad, L.gridY + bh + pad, bw + pad * 2, 0);
            this._placeEdge(e[2], L.gridX - pad, L.gridY - pad, bh + pad * 2, -90);
            this._placeEdge(e[3], L.gridX + bw + pad, L.gridY - pad, bh + pad * 2, -90);
        }

        if (this._armed) {
            for (var i = 0; i < this._boostBtns.length; i++) {
                if (this._boostBtns[i].id !== this._armed) continue;
                var p = this._boostBtns[i].host.getPosition();
                this._armBtn.setPosition(p.x, p.y);
            }
        }
    },

    // ── xem quảng cáo đổi xu giữa màn ───────────────────────────────

    /** Có quảng cáo thưởng sẵn không. */
    _adReady: function () {
        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        return !!(ads && ads.isRewardedForRewardReady());
    },

    /**
     * Mở quảng cáo thưởng. `onReward` chỉ chạy khi SDK báo đã xem xong.
     *
     * CasualAds chỉ có hai cửa (thua-hồi-sinh và xen giữa ván) nên chỗ này gọi
     * thẳng MyGameAds, giống ps2WatchAd của Pocket Sort.
     *
     * Ba lớp chốt để không bao giờ kẹt: cờ `settled` (gọi lại nhiều lần cũng chỉ
     * ăn một lần), hẹn giờ 30 giây phòng SDK không gọi callback đóng, và `shown`
     * false thì kết thúc ngay.
     */
    _watchAd: function (onReward, onFail) {
        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        if (!ads || !ads.isRewardedForRewardReady()) { onFail(); return; }

        var rewarded = false, settled = false, timer = null;
        // onReward/onFail dựng node mới (đồ vừa mua, nhãn, popup), nên đi qua
        // CasualAds.afterAd: chạy ngay trong callback đóng quảng cáo thì ngữ cảnh
        // GL có thể chưa về. Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            CasualAds.afterAd(function () {
                if (rewarded) onReward(); else onFail();
            });
        };
        timer = setTimeout(settle, 30000);
        var shown = ads.showRewardedForReward(function () { rewarded = true; }, settle);
        if (!shown) settle();
    },

    /**
     * Hết đồ -> hỏi mua. ĐÚNG ba nhánh như sảnh (RoyalMatchLobby._askBuy), chỉ
     * khác một chỗ: mua xong thì LÊN NÒNG luôn, vì người chơi đang đứng giữa ván
     * và cái họ muốn là dùng ngay chứ không phải cất vào kho.
     *
     * ══ VÌ SAO KHÔNG MUA THẲNG NHƯ TRƯỚC ══
     *
     * Bản trước hết đồ mà đủ xu là TRỪ TIỀN NGAY, không hỏi. 900 xu bằng chừng
     * hai chục màn thắng, mà nút booster nằm ngay dưới bàn cờ trong tầm ngón cái
     * — chạm nhầm một phát là bay sạch. Ngoài sảnh đã có hộp xác nhận rồi thì
     * trong ván càng phải có: chỗ này còn dễ bấm nhầm hơn.
     */
    _askBuy: function (b) {
        var self = this;
        var name = b.def && b.def.name ? b.def.name.replace('!', '') : b.id;
        var coins = RMProfile.coins();

        if (coins >= b.def.cost) {
            this._showPopup('BUY ' + name.toUpperCase(),
                'Spend ' + b.def.cost + ' coins?',
                'BUY', function () { self._buyAndArm(b.id); },
                'CANCEL', function () { RMSound.playClick(); }, b.def.cost, false, { art: b.id });
            return;
        }

        var left = RMProfile.adLeft(b.id);
        if (left > 0 && this._adReady()) {
            this._offerAdCoins(b.id, left);
            return;
        }

        RMSound.playDenied();
        cc.log('RM: het booster ' + b.id + ', khong du xu (can ' + b.def.cost +
               ', co ' + coins + '), con ' + left + ' luot ads hom nay');
        this._showPopup(left > 0 ? 'NO ADS' : 'NO ADS LEFT',
            left > 0 ? 'No video available right now'
                     : 'You have used all ' + RM_AD_LIMIT +
                       ' ad rewards for this item today',
            'OK', null, '', null);
    },

    _buyAndArm: function (id) {
        if (!RMProfile.buyBooster(id)) { RMSound.playDenied(); return; }
        RMSound.playCoin();
        cc.log('RM: mua tai cho ' + id + ', con ' + RMProfile.coins() + ' xu');
        this._armBooster(id);
    },

    /**
     * Hết booster VÀ hết xu -> mời xem quảng cáo lấy đúng số xu mua được một cái.
     *
     * ══ VÌ SAO PHẢI HỎI CHỨ KHÔNG BẬT THẲNG QUẢNG CÁO ══
     *
     * Quảng cáo thưởng bắt buộc phải do người chơi tự chọn xem. Bấm vào nút búa
     * mà màn hình nhảy phắt sang một đoạn video 30 giây thì đó là quảng cáo ép,
     * vừa sai chính sách vừa làm người ta gỡ app.
     *
     * Câu chữ có kèm số lượt còn lại: trần 2 lượt/ngày mà không nói ra thì đến
     * lượt thứ ba người chơi tưởng app hỏng.
     */
    _offerAdCoins: function (id, left) {
        var self = this;
        this._showPopup(
            'NEED COINS',
            'Watch an ad for ' + RM_AD_COINS + ' coins  (' + left + ' left today)',
            'WATCH AD',
            function () { self._watchAdForCoins(id); },
            'NO THANKS',
            function () { RMSound.playClick(); }, 0, false,
            { art: 'coins', mainIcon: 'video' });
    },

    _watchAdForCoins: function (id) {
        var self = this;
        // Tiêu lượt TRƯỚC khi mở. Tiêu sau thì trong lúc video đang tải người
        // chơi bấm thêm phát nữa là mở hai quảng cáo chồng nhau.
        if (!RMProfile.adUse(id)) { RMSound.playDenied(); return; }

        this._watchAd(function () {
            RMProfile.addCoins(RM_AD_COINS);
            RMSound.playCoin();
            cc.log('RM: xem quang cao xong, +' + RM_AD_COINS + ' xu, co ' +
                   RMProfile.coins());
            if (RMProfile.buyBooster(id)) self._armBooster(id);
            else self._refreshBoosters();
        }, function () {
            // Không xem được thì TRẢ LẠI lượt: sổ đếm để chặn spam, không phải
            // để phạt người chơi vì SDK không có video.
            RMProfile.adRefund(id);
            RMSound.playDenied();
            cc.log('RM: quang cao khong chay hoac khong nhan thuong (' + id + ')');
            self._refreshBoosters();
        });
    },

    /** Kéo một vệt rm_ray thành cạnh dài `len` bắt đầu từ (x, y). */
    _placeEdge: function (sp, x, y, len, rot) {
        var s = sp.getContentSize();
        if (s.width > 0)  sp.setScaleX(len / s.width);
        if (s.height > 0) sp.setScaleY(14 / s.height);
        sp.setPosition(x, y);
        sp.setRotation(rot);
    },

    /** Bật lớp lên nòng cho booster `id`. Chưa trừ lượt — trừ lúc dùng thật. */
    _armBooster: function (id) {
        var def = null, i;
        for (i = 0; i < RM_BOOSTERS.length; i++) {
            if (RM_BOOSTERS[i].id === id) def = RM_BOOSTERS[i];
        }
        if (!def) return;

        this._armed = id;
        if (!this._armLayer) this._buildArmLayer();

        // Ảnh booster: dựng lại mỗi lần vì mỗi booster một ảnh. removeAllChildren
        // ở đây AN TOÀN — _armArt là cc.Node thường, không phải cc.Scene (bẫy 1).
        this._armArt.removeAllChildren(true);
        var art = RMAssets.boosterIcon(id, 96);
        if (art) this._armArt.addChild(art, 0);

        // Bản sao mặt nút trên kệ (kiểu 2: nút xanh vành gỗ rm_b2_btn + icon).
        this._armBtnFace.removeAllChildren(true);
        var body = RMAssets.loose('rm_b2_btn', RM_B2.btn.d);
        if (body) this._armBtnFace.addChild(body, 1);
        var ic = RMAssets.boosterIcon(id, RM_B2.btn.icon);
        if (ic) this._armBtnFace.addChild(ic, 2);

        this._setOutline(this._armTitle, def.name);
        this._setOutline(this._armTip, def.tip);
        // Mũ hề không chọn ô: hiện nút Shuffle giữa bàn thay cho lời "chạm vào ô".
        this._shufBtn.setVisible(!def.pick);

        this._placeArm();
        this._armLayer.setVisible(true);

        // Ảnh phóng ra: bắt đầu từ chỗ cái nút rồi bay lên vị trí trưng bày.
        var p = this._armBtn.getPosition(), q = this._armArt.getPosition();
        this._armArt.setPosition(p.x, p.y);
        this._armArt.setScale(0.45);
        this._armArt.stopAllActions();
        this._armArt.runAction(cc.spawn(
            cc.moveTo(0.28, cc.p(q.x, q.y)).easing(cc.easeBackOut()),
            cc.scaleTo(0.28, 1.0)));

        /*
         * ══ BAY LÊN XONG THÌ ĐỘNG ĐẬY MÃI ══
         *
         * Bay lên rồi đứng chết một chỗ thì cái ảnh to giữa màn đọc ra như một
         * tấm hình dán, không ra "món đồ đang cầm sẵn trên tay chờ chọn ô". Cho
         * nó lắc nhẹ + phập phồng không ngừng cho tới khi hạ nòng.
         *
         * Chú ý cái bẫy: cc.repeatForever KHÔNG được nằm trong cc.sequence —
         * repeatForever có _duration = 0 nên Sequence chia nhịp theo d1 + 0 rồi
         * chết ngay khung đầu (chính là lỗi #491). Nên nhịp lắc được BẬT TỪ
         * callFunc: lúc đó nó là một action riêng chạy thẳng trên node.
         */
        this._armArt.setRotation(0);
        this._armArt.runAction(cc.sequence(
            cc.delayTime(0.28),
            cc.callFunc(function (n) {
                n.runAction(cc.repeatForever(cc.sequence(
                    cc.spawn(cc.rotateTo(0.42, 7).easing(cc.easeSineInOut()),
                             cc.scaleTo(0.42, 1.06).easing(cc.easeSineInOut())),
                    cc.spawn(cc.rotateTo(0.42, -7).easing(cc.easeSineInOut()),
                             cc.scaleTo(0.42, 0.98).easing(cc.easeSineInOut())))));
            })));

        this._armTitle.setScale(0.6);
        this._armTitle.stopAllActions();
        this._armTitle.runAction(cc.sequence(
            cc.delayTime(0.10),
            cc.scaleTo(0.22, 1.0).easing(cc.easeBackOut())));

        RMSound.playClick();
        this._refreshBoosters();
        cc.log('RM: len nong booster ' + id);
    },

    /** Hạ nòng. KHÔNG trừ lượt — người chơi phải luôn có đường lui. */
    _disarm: function () {
        if (!this._armed) return false;
        this._armed = null;
        if (this._armLayer) {
            this._armLayer.setVisible(false);
            this._shufBtn.setVisible(false);
        }
        this._refreshBoosters();
        return true;
    },

    // ── popup thắng / thua ──────────────────────────────────────────

    /**
     * Tấm nền mờ + hộp kết quả. Dựng SẴN một lần rồi ẩn đi.
     *
     * DrawNode duy nhất của cả file nằm ở đây, và nó được vẽ ĐÚNG MỘT LẦN. Không
     * bao giờ clear() rồi vẽ lại — xem bẫy 3 ở đầu file.
     */
    _buildPopupLayer: function () {
        this._popup = new cc.Node();
        this._popup.setVisible(false);
        this.addChild(this._popup, 10);

        var cx = this._W / 2, cy = this._H / 2;

        /**
         * ══ TẤM MỜ PHẢI ĐỦ TỐI, VÀ PHẢI CÓ QUẦNG TỐI QUANH HỘP ══
         *
         * Hộp kết quả lấy rm_goal_panel — đúng tấm kem viền xanh mà ô Mục tiêu /
         * Nước đi trên thanh trên cũng dùng. Với tấm mờ 165 thì hai tấm kem đó
         * sáng ngang nhau, nên lúc popup hiện lên người chơi nhìn ra một mảng
         * kem liền một dải với bảng bên dưới, không tách được đâu là hộp mới —
         * đúng cái "lẫn với bảng bên dưới" chủ dự án gặp.
         *
         * Chữa: tấm mờ toàn màn nâng lên 216 — nền sau tối hẳn.
         *
         * 05/11 (anh: popup phải "wow"): tấm này là cc.LayerColor chứ không còn là
         * DrawNode — setOpacity không ăn trên DrawNode ở JSB, mà tấm tối phải MỜ DẦN
         * vào lúc hộp bay xuống (RM_WOW.dimT) và mờ đi lúc hộp rút. LayerColor dựng
         * một lần, chỉ đổi độ đục — không vẽ lại gì.
         */
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 216), this._W, this._H);

        this._popup.addChild(dim, 0);
        this._popupDim = dim;

        /**
         * ══ HỘP PHẢI NẰM TRONG MỘT NODE RIÊNG, KHÔNG GẮN THẲNG VÀO _popup ══
         *
         * Mục #503: hộp thắng màn phải BAY VÀO chứ không bật ra tại chỗ. Muốn
         * chạy một action cho cả cụm thì cả cụm phải là con của MỘT node — chạy
         * mười cái moveTo song song trên mười node rời là mười đồng hồ khác nhau,
         * lệch một khung là chữ trôi lệch khỏi tấm nền.
         *
         * Nhưng KHÔNG được cho tấm mờ vào cùng: tấm mờ phủ nguyên màn, nó mà
         * chạy theo thì lúc hộp còn ở trên cao là mép dưới màn hở ra bàn cờ sáng
         * trưng. Nên tách ba tầng:
         *   z0 _popupDim — tấm mờ, đứng yên.
         *   z1 _popFx    — pháo hoa, nằm SAU hộp (chủ dự án: "pháo hoa phía sau").
         *   z2 _popBox   — cả hộp, node duy nhất được chạy action.
         *
         * _popBox đứng ở (0,0) nên mọi toạ độ con giữ NGUYÊN như khi còn gắn
         * thẳng vào _popup — không phải tính lại một con số nào, và _hit() vẫn
         * đọc đúng vì nó lấy getPositionX/Y của nút trong hệ toạ độ cha.
         */
        this._popFx = new cc.Node();
        this._popup.addChild(this._popFx, 1);
        this._popBox = new cc.Node();
        this._popup.addChild(this._popBox, 2);

        // Hộp FARM MATCH (RMPop, RoyalMatchAssets.js): khung gỗ + biển tên +
        // nút viền gỗ + nhân vật theo tâm trạng; vẽ bằng Codex theo mockup.
        this._pop = new RMPop(this._W, this._H, { w: 330, mid: -20 });
        this._popBox.addChild(this._pop.node, 1);
    },

    /**
     * @param altText để trống -> hộp chỉ còn MỘT nút, đứng giữa vùng nút.
     * @param cost >0 -> nút chính mọc thêm ĐỒNG XU + số giá đứng sau nhãn.
     * @param fx true -> bắn pháo hoa sau hộp. Chỉ hộp THẮNG MÀN dùng.
     * @param kind (tuỳ chọn) dáng hộp FARM MATCH: { deco: 'win'|'lose'|'leave',
     *        art: 'coins'|id booster, altFace: 'red', mainIcon: 'video' }.
     */
    _showPopup: function (title, sub, mainText, onMain, altText, onAlt, cost, fx, kind) {
        var k = kind || {};
        this._pop.set({
            title: title, sub: sub, main: mainText, alt: altText,
            cost: cost > 0 ? cost : 0, altFace: k.altFace, mainIcon: k.mainIcon,
            art: k.art, deco: k.deco
        });
        this._onPopMain = onMain || null;
        this._onPopAlt = onAlt || null;
        this._popClosing = false;
        this._popup.setVisible(true);
        this._popupEnter(fx);
    },

    /**
     * ══ HỘP PHẢI BAY VÀO, KHÔNG BẬT RA TẠI CHỖ ══
     *
     * setVisible(true) trơn cho ra một cái hộp NHẤP nguyên khối giữa màn: khung
     * hình trước không có gì, khung hình sau đã đủ cả hộp lẫn chữ lẫn hai nút.
     * Mắt không kịp bám vào đâu, nên thắng màn xong cảm giác cụt ngủn — đúng
     * chỗ chủ dự án bảo "có action" (#503).
     *
     * Hộp thả từ TRÊN xuống rồi nảy quá đà một nhịp (easeBackOut). Rơi từ trên
     * chứ không phóng to từ tâm: phóng to phải bù trừ tâm quay cho từng con của
     * _popBox (chúng mang toạ độ tuyệt đối), còn dời cả node thì không phải tính
     * gì. Và tấm mờ nằm ngoài _popBox nên nền vẫn tối kín suốt lúc hộp đang bay.
     *
     * 0,34 giây: đủ để mắt bám theo, chưa tới mức phải ngồi chờ mới bấm được nút.
     *
     * 05/11 (anh: popup phải "wow"): tấm tối mờ dần vào; trong lúc hộp bay, nội dung
     * hiện LẦN LƯỢT (RMPop.enter: tiêu đề nảy, hình / "+N COINS" đếm lên + lấp lánh,
     * nút bung so le, nút chính thở, nhân vật trồi lên rồi nhún). Không pause gì —
     * hộp thắng / thua / CONTINUE? đi cùng CasualAds.
     */
    _popupEnter: function (fx) {
        this._popFx.stopAllActions();
        this._popFx.removeAllChildren();

        this._popupDim.stopAllActions();
        this._popupDim.setOpacity(0);
        this._popupDim.runAction(cc.fadeTo(RM_WOW.dimT, 216));

        // Hộp đang rút dở (đóng rồi mở ngay hộp khác): trả về cỡ / độ đục thật.
        var pn = this._pop.node;
        pn.stopAllActions();
        pn.setScale(1);
        pn.setOpacity(255);

        this._popBox.stopAllActions();
        this._popBox.setPosition(0, this._H * 0.42);
        this._popBox.runAction(
            cc.moveTo(0.34, cc.p(0, 0)).easing(cc.easeBackOut()));
        this._pop.enter(RM_WOW.inAt + 0.08);

        if (fx) this._popFireworksLoop();
    },

    /**
     * ══ PHÁO HOA PHẢI LÀ SPRITE, TUYỆT ĐỐI KHÔNG PHẢI DrawNode ══
     *
     * Cả file này có ĐÚNG MỘT DrawNode (tấm mờ ở _buildPopupLayer) và nó được vẽ
     * đúng một lần — xem bẫy 3 ở đầu file: clear() rồi vẽ lại mỗi khung là rác
     * cc.p đầu độc bộ nhớ SpiderMonkey, chơi vài phút là SIGSEGV. Nên pháo hoa
     * đi bằng rm_fx_* của bản gốc, y hệt mọi vụ nổ khác trong bàn.
     *
     * Vòng lặp: cc.repeatForever ĐỨNG NGOÀI CÙNG bọc lấy sequence, không bao giờ
     * ngược lại — repeatForever có _duration = 0 nên nhét vào trong sequence là
     * sequence chia nhịp sai rồi chết ngay khung đầu (đúng lỗi #491).
     *
     * Dọn dẹp nằm ở _popupEnter (mở hộp khác) và _hidePopup (đóng hộp): cả hai
     * đều stopAllActions + removeAllChildren, nên không có quả nào sống sót sang
     * màn sau.
     */
    _popFireworksLoop: function () {
        var self = this;
        var one = function () { self._popFirework(); };
        // Nổ một quả NGAY, đừng chờ hết nhịp đầu: hộp bay vào mất 0,34 giây, chờ
        // thêm 0,4 nữa mới thấy quả đầu là ăn mừng tới sau khi mừng xong.
        this._popFx.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(one), cc.delayTime(0.38))));
    },

    /** Bảng màu pháo hoa — vàng, hồng, xanh lơ, tím, xanh lá của bản gốc. */
    _popFirework: function () {
        var C = RM_POP_FW_COLORS;
        var col = C[Math.floor(Math.random() * C.length)];
        var cx = this._W / 2, cy = this._H / 2;

        // Nổ hai bên hộp và phía trên nó. Hộp rộng 330 nên tránh dải giữa ra,
        // bắn ngay sau lưng hộp thì quả nào cũng bị tấm kem che mất một nửa.
        var side = Math.random() < 0.5 ? -1 : 1;
        var x = cx + side * (120 + Math.random() * 130);
        var y = cy + 40 + Math.random() * (this._H * 0.28);

        // Đuôi bay lên trước rồi mới nở: pháo hoa nở thẳng giữa trời không có
        // đường bay thì nhìn ra vụ nổ, không ra pháo hoa.
        var tail = RMAssets.fx('dot', 14, col);
        if (tail) {
            tail.setPosition(x, y - 130);
            this._popFx.addChild(tail, 0);
            var self = this;
            tail.runAction(cc.sequence(
                cc.spawn(cc.moveTo(0.26, cc.p(x, y)).easing(cc.easeSineOut()),
                         cc.scaleTo(0.26, tail.getScale() * 0.5)),
                cc.callFunc(function () { self._popBoom(x, y, col); }),
                cc.removeSelf()));
        } else {
            this._popBoom(x, y, col);
        }
    },

    /** Một quả nở: vành xung kích + chùm tia bắn ra rồi rơi xuống, tắt dần. */
    _popBoom: function (x, y, col) {
        var rg = RMAssets.fx('ring', 40, col);
        if (rg) {
            rg.setPosition(x, y);
            this._popFx.addChild(rg, 1);
            var k = rg.getScale();
            rg.runAction(cc.sequence(
                cc.spawn(cc.scaleTo(0.42, k * 3.4), cc.fadeOut(0.42)),
                cc.removeSelf()));
        }

        for (var i = 0; i < 14; i++) {
            var sp = RMAssets.fx('spark', 14 + Math.random() * 10, col);
            if (!sp) break;
            // Bọc node trần rồi mới scaleTo — cùng lý do đã ghi ở _sparkBurst:
            // fx() đã đặt scale để đốm vừa cỡ, đè scaleTo thẳng lên sprite là
            // đốm không tắt dần mà cứ trôi ra rồi mất hút.
            var h = new cc.Node();
            h.setPosition(x, y);
            h.setCascadeOpacityEnabled(true);
            h.setRotation(Math.random() * 360);
            h.addChild(sp, 0);
            this._popFx.addChild(h, 2);

            var a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
            var d = 46 + Math.random() * 46;
            h.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.30, Math.cos(a) * d, Math.sin(a) * d)
                           .easing(cc.easeSineOut()),
                         cc.scaleTo(0.30, 0.75)),
                // Nhịp hai: rơi xuống theo trọng lực rồi tắt. Bắn ra xong tắt
                // ngay là ra pháo sáng; có đoạn rơi mới ra PHÁO HOA.
                cc.spawn(cc.moveBy(0.46, Math.cos(a) * d * 0.35, -70),
                         cc.scaleTo(0.46, 0.15), cc.fadeOut(0.46)),
                cc.removeSelf()));
        }
    },

    /**
     * Đóng hộp (05/11): hộp RÚT về 0,85 + mờ cùng tấm tối (RM_WOW.closeT) rồi mới ẩn.
     * Callback của nút chạy NGAY sau hàm này (_onDown) — không đợi rút xong. Trong lúc
     * rút _onDown nuốt mọi chạm (cờ _popClosing): không bấm nút lần hai, không lọt
     * xuống bàn cờ.
     */
    _hidePopup: function () {
        // Pháo hoa là repeatForever: không dừng tay thì nó cứ đẻ node vào một
        // lớp đã tắt hiển thị, chạy ngầm tới hết ván. Dừng vòng lặp TRƯỚC rồi
        // mới quét con, ngược lại là quét xong nó lại đẻ tiếp một quả.
        if (this._popFx) {
            this._popFx.stopAllActions();
            this._popFx.removeAllChildren();
        }
        this._onPopMain = null;
        this._onPopAlt = null;
        if (!this._popup.isVisible() || this._popClosing) return;
        var self = this;
        this._popClosing = true;
        // Hộp đang bay dở thì rút ngay tại chỗ đó; xong mới trả _popBox về (0, 0).
        this._popBox.stopAllActions();
        this._popupDim.stopAllActions();
        this._popupDim.runAction(cc.fadeTo(RM_WOW.closeT, 0));
        this._pop.close(function () {
            if (!self._popClosing) return;
            self._popClosing = false;
            self._popup.setVisible(false);
            self._popBox.setPosition(0, 0);
        });
    },

    // ── bố cục lại khi banner đổi ───────────────────────────────────

    _relayout: function (oldL) {
        this._layoutCells();
        // Nút booster ĐẶT TRƯỚC thanh trên: _placeHud gọi tiếp _placeArm, mà
        // _placeArm bám theo vị trí nút đang lên nòng — đặt sau thì lớp lên nòng
        // đọc phải toạ độ của bố cục cũ và cái quầng sáng lệch khỏi nút.
        this._placeBoosters();
        this._placeHud();
        /**
         * ══ BANNER BẬT RA GIỮA LÚC VIÊN ĐANG CHẠY ══
         *
         * Chủ dự án gửi ảnh màn 1: "hoa quả lệch lạc", ngờ do banner hiện bất ngờ.
         * Đúng thế — tái hiện được trên BlueStacks bằng móc bật banner giả. Bản
         * trước đặt TUYỆT ĐỐI mọi viên về ô mới, và hỏng ở ba chỗ:
         *
         *   1. Viên đang rơi (rót mở màn, rơi bù sau khi ăn): cc.moveTo của engine
         *      là loại "stackable" (CC_ENABLE_STACKABLE_ACTIONS = 1) — setPosition
         *      giữa chừng bị nó CỘNG vào đích. Nhảy viên về ô mới khi còn rơi dở
         *      thì nó rơi tiếp thêm đúng quãng còn lại, tiếp đất lệch xuống dưới
         *      ô cả hàng. Rót mở màn không đi qua _syncAll nên lệch tới tận nước
         *      đi đầu tiên — đúng lúc banner hay tải xong nhất.
         *   2. Gợi ý nhún: _showHint nhớ chỗ đứng (__rmHome) theo lưới CŨ, chạm tay
         *      là _clearHint trả viên về đó — cả cụm gợi ý lệch đúng bằng độ dời
         *      của bàn, và lần nháy sau còn nhớ lại chính chỗ lệch ấy.
         *   3. Viên đang cất chờ thẻ intro (_parked): bị kéo thẳng vào ô, mất cú rót.
         *
         * Giờ: gỡ gợi ý trước (trả viên về chỗ cũ cho sạch); viên đứng yên thì đặt
         * tuyệt đối như cũ; viên đang chạy hoạt ảnh hoặc đang cất thì DỜI THEO ĐỘ
         * LỆCH của chính ô nó (ô mới - ô cũ) — moveTo stackable mang luôn đích theo,
         * nên viên tiếp đất đúng ô mới. Riêng moveTo nằm sau delayTime chưa kịp chạy
         * thì vẫn bay về đích cũ: _relayoutPending + update() gọi _syncAll một lượt
         * khi cả bàn đã đứng yên.
         */
        this._clearHint();
        var b = this._board, seen = {}, x, y, it, n, L = this._L, moving = false;
        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                it = b.cells[b.idx(x, y)];
                if (!it || seen[it.id]) continue;
                seen[it.id] = true;
                n = this._nodes[it.id];
                if (!n) continue;
                var p = this._itemPos(it, x, y);
                if (oldL && (this._parked || n.getNumberOfRunningActions() > 0)) {
                    this._L = oldL;
                    var q = this._itemPos(it, x, y);
                    this._L = L;
                    n.setPosition(n.getPositionX() + p.x - q.x, n.getPositionY() + p.y - q.y);
                    moving = true;
                } else {
                    n.setPosition(p.x, p.y);
                }
            }
        }
        if (moving) { this._relayoutPending = true; this._relayoutT = 0; }
        // Lớp phủ đổi cỡ ô nên phải dựng lại thật: xoá dấu rồi để _syncOverlays lo.
        for (var i = 0; i < this._ovState.length; i++) this._ovState[i] = null;
        this._syncOverlays();
    },

    /**
     * Banner đổi giữa lúc viên đang chạy (_relayout bật _relayoutPending): đợi cả bàn
     * đứng yên rồi _syncAll một lượt, bắt nốt viên có moveTo chưa kịp chạy (còn bay
     * về đích theo lưới cũ). Đang có gợi ý thì gỡ trước — nhún mãi không bao giờ đứng yên.
     * `force` (đã chờ 1,5 s): có viên chạy hoạt ảnh lặp mãi thì không đợi nữa.
     */
    _relayoutSettle: function (force) {
        if (this._hintFx) this._clearHint();
        for (var id in this._nodes) {
            if (force) break;
            if (this._nodes.hasOwnProperty(id) && this._nodes[id].getNumberOfRunningActions() > 0) return;
        }
        cc.log('RM: banner doi giua hoat anh -> dat lai vien');
        this._syncAll();
    },

    // ── đầu vào ─────────────────────────────────────────────────────

    /** Ô dưới điểm chạm, hoặc null nếu ra ngoài lưới. */
    _cellAt: function (loc) {
        var L = this._L, b = this._board;
        var x = Math.floor((loc.x - L.gridX) / L.cell);
        var y = Math.floor((loc.y - L.gridY) / L.cell);
        if (x < 0 || y < 0 || x >= b.w || y >= b.h) return null;
        return { x: x, y: y };
    },

    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._onDown(t.getLocation()); },
            onTouchMoved: function (t) { self._onMove(t.getLocation()); },
            onTouchEnded: function (t) { self._onUp(t.getLocation()); },
            onTouchCancelled: function () { self._sel = null; }
        });
        cc.eventManager.addListener(this._touchLsn, this);
    },

    /** Điểm có nằm trong hộp quanh node không (node neo giữa). */
    _hit: function (loc, node, w, h) {
        var p = node.getPosition();
        return Math.abs(loc.x - p.x) <= w / 2 && Math.abs(loc.y - p.y) <= h / 2;
    },

    _onDown: function (loc) {
        // Ngón vừa chạm là gợi ý phải tắt NGAY trong nhịp này. Để update() dọn thì
        // trễ mất một khung: người chơi đã bắt đầu kéo viên mà viên vẫn đang phình
        // to theo hoạt ảnh nháy, nhìn như viên bị giật.
        this._resetIdle();

        // Đang chờ quảng cáo của RETRY: đông cứng cả màn, kể cả nút cửa. Khối popup
        // ngay dưới không đỡ được ca này vì hộp OUT OF MOVES đã bị ẩn ngay lúc nhận
        // cú chạm RETRY, tức bàn cờ hở ra trong lúc chờ. Cửa sổ này ngắn (không có
        // hàng thì roundEnded gọi lại ngay trong cùng nhịp) và khi có quảng cáo thật
        // thì nó che kín màn — không ai kẹt ở đây.
        if (this._waitAd) return true;

        // Thẻ "LEVEL X" còn trên màn: chạm đâu cũng chỉ có nghĩa "tôi đọc xong
        // rồi". Đặt TRƯỚC khối popup và mọi nút vì lúc này thẻ đang che giữa
        // màn — bấm xuyên qua nó vào nút bên dưới là bấm nhầm.
        if (this._intro) { this._skipIntro(); return true; }

        // Popup nuốt hết: bấm đâu cũng chỉ có hai nút.
        //
        // Bản trước đòi callback KHÁC NULL mới chịu đóng hộp. Hộp báo lỗi kiểu
        // "NO ADS LEFT" chỉ có mỗi nút OK và không cần làm gì, nên nó truyền
        // null — và cái hộp đó không bao giờ đóng được, khoá cứng cả ván. Giờ
        // trúng nút là ĐÓNG, còn callback có hay không thì tuỳ.
        if (this._popup.isVisible()) {
            if (this._popClosing) return true;      // hộp đang rút: nuốt
            var cb = null, hitBtn = false, ph = this._pop.hit(loc);
            if (ph === 'main') {
                cb = this._onPopMain; hitBtn = true;
            } else if (ph === 'alt') {
                cb = this._onPopAlt; hitBtn = true;
            }
            if (hitBtn) {
                RMSound.playClick();
                this._hidePopup();
                if (cb) cb();
            }
            return true;
        }

        /**
         * Nút đỏ cánh cửa = thoát về sảnh — NHƯNG PHẢI HỎI TRƯỚC.
         *
         * Nút này nằm ngay cạnh dãy booster, ở đúng tầm ngón cái khi đang
         * quẹt bàn. Trước đây bấm phát là bay thẳng về sảnh, mất sạch nước
         * đi đã tiêu lẫn booster đã đốt của ván đó, không có đường lui. Bấm
         * nhầm một lần là mất cả ván — cùng thứ đã phải sửa cho Brick Quest.
         */
        if (this._gearBtn && this._hit(loc, this._gearBtn, 78, 78)) {
            RMSound.playClick();
            this._disarm();
            if (this._over) { this._quitToLobby(); return true; }
            var self0 = this;
            this._showPopup(
                'LEAVE LEVEL?', 'Level ' + this._levelNum + ' progress will be lost',
                'STAY', null,
                'LEAVE', function () { self0._quitToLobby(); }, 0, false,
                { deco: 'leave', altFace: 'red' });
            return true;
        }

        // Mũ hề: không chọn ô, bấm nút Shuffle giữa bàn.
        if (this._armed && this._shufBtn && this._shufBtn.isVisible() &&
            this._hit(loc, this._shufBtn, 200, 78)) {
            if (this._busy || this._over) return true;
            this._useJester();
            return true;
        }

        // Booster: bấm để lên nòng, bấm lại để hạ.
        for (var i = 0; i < this._boostBtns.length; i++) {
            var b = this._boostBtns[i];
            if (!this._hit(loc, b.host, 82, 82)) continue;
            if (this._busy || this._over) return true;
            if (this._armed === b.id) {
                RMSound.playClick();
                this._disarm();
            } else if (RMProfile.boosterCount(b.id) > 0) {
                // Còn đồ thì bấm là DÙNG luôn — không hỏi gì.
                this._armBooster(b.id);
            } else {
                // Hết đồ thì đi qua ĐÚNG con đường của sảnh: hỏi xác nhận, hết
                // xu thì mời xem quảng cáo, hết lượt xem thì nói thẳng.
                RMSound.playClick();
                this._askBuy(b);
            }
            return true;
        }

        if (this._busy || this._over) return true;

        var c = this._cellAt(loc);

        // Đang lên nòng mà bấm ra NGOÀI bàn = huỷ, không mất lượt booster. Phải
        // luôn có đường lui: lỡ tay bấm nhầm búa mà không thoát được thì hoặc
        // đốt một cái búa hoặc thoát cả màn.
        if (this._armed && !c) { RMSound.playClick(); this._disarm(); return true; }

        if (!c) return true;

        if (this._armed) { this._useBooster(c); return true; }

        if (!this._board.swappable(c.x, c.y)) {
            // Chạm vào vật cản: không phải lỗi, chỉ là không kéo được. Không kêu
            // tiếng "sai" vì người chơi hay chạm thử để xem cái đó là gì.
            return true;
        }
        this._sel = c;
        RMSound.playTap();
        this._highlight(c, true);
        return true;
    },

    /**
     * Kéo sang ô kề là ĐỔI CHỖ NGAY, không cần nhả tay.
     *
     * Đây là cách bản gốc làm và là cách match-3 nào cũng làm: người chơi quẹt
     * một phát rồi thả, chứ không bấm ô A rồi bấm ô B. Ngưỡng nửa ô để cú quẹt
     * ngắn cũng ăn.
     */
    _onMove: function (loc) {
        if (!this._sel || this._busy || this._over) return;
        var from = this._cellPos(this._sel.x, this._sel.y);
        var dx = loc.x - from.x, dy = loc.y - from.y;
        var th = this._L.cell * 0.45;
        if (Math.abs(dx) < th && Math.abs(dy) < th) return;

        var tx = this._sel.x, ty = this._sel.y;
        if (Math.abs(dx) > Math.abs(dy)) tx += (dx > 0 ? 1 : -1);
        else ty += (dy > 0 ? 1 : -1);

        var s = this._sel;
        this._highlight(s, false);
        this._sel = null;
        this._trySwap(s.x, s.y, tx, ty);
    },

    /**
     * ══ CHẠM (KHÔNG QUẸT) LÊN VẬT ĐẶC BIỆT = KÍCH NỔ ══
     *
     * Đây là GỐC của lời than "các item đặc biệt chưa dùng đc". Mô hình có sẵn
     * RMBoard.activate() từ đầu, nhưng CẢ FILE NÀY KHÔNG CHỖ NÀO GỌI NÓ. _onDown
     * chỉ chọn rồi phóng to viên lên, _onMove lo quẹt, còn _onUp thì chỉ hạ cái
     * phóng to xuống. Nên hoả tiễn/TNT/quả cầu ghép ra được nhưng chỉ nổ khi
     * tình cờ nằm trong một dải ăn — chạm thẳng vào thì không có gì xảy ra.
     *
     * Kiểm ngón còn Ở TRONG Ô cũ trước khi nổ: quẹt ra ngoài bàn rồi thả không
     * được tính là chạm, không thì mọi cú quẹt hụt đều đốt mất một quả TNT.
     */
    _onUp: function (loc) {
        var c = this._sel;
        if (!c) return;
        this._highlight(c, false);
        this._sel = null;

        if (this._busy || this._over || this._armed) return;
        if (loc) {
            var c2 = this._cellAt(loc);
            if (!c2 || c2.x !== c.x || c2.y !== c.y) return;
        }
        var it = this._board.at(c.x, c.y);
        if (!it || it.kind !== 'special') return;
        this._activateSpecial(c);
    },

    /** Nổ vật đặc biệt tại ô `c`. Mô hình tự trừ nước đi (xem RMBoard.activate). */
    _activateSpecial: function (c) {
        var phases = this._board.activate(c.x, c.y);
        if (!phases || !phases.length) { RMSound.playBad(); return; }
        cc.log('RM: cham no vat dac biet tai (' + c.x + ',' + c.y + '), con ' +
               this._board.moves + ' nuoc');
        this._busy = true;
        this._chain = 0;
        this._hide(phases);
        this._refreshHud();
        this._runPhases(phases, 0);
    },

    /** Viên đang giữ ngón: phóng to nhẹ. Không vẽ thêm hình nào. */
    _highlight: function (c, on) {
        var it = this._board.at(c.x, c.y);
        if (!it) return;
        var n = this._nodes[it.id];
        if (!n) return;
        n.stopAllActions();
        n.runAction(cc.scaleTo(0.08, on ? 1.12 : 1.0));
    },

    // ── nước đi ─────────────────────────────────────────────────────

    _trySwap: function (x1, y1, x2, y2) {
        var b = this._board;
        if (!b.inside(x2, y2) || !b.swappable(x2, y2)) { RMSound.playBad(); return; }

        var a = b.at(x1, y1), c = b.at(x2, y2);
        var na = this._nodes[a.id], nc = this._nodes[c.id];
        var pa = this._cellPos(x1, y1), pc = this._cellPos(x2, y2);

        var phases = b.swap(x1, y1, x2, y2);

        if (!phases) {
            // Không ăn được: cho hai viên chạm nhau rồi bật về. Mô hình đã tự đổi
            // lại rồi nên đây thuần là hoạt ảnh, không đụng gì tới trạng thái.
            RMSound.playBad();
            if (na) { na.stopAllActions(); na.setScale(1);
                      na.runAction(cc.sequence(cc.moveTo(0.11, pc).easing(cc.easeSineOut()),
                                               cc.moveTo(0.13, pa).easing(cc.easeSineInOut()))); }
            if (nc) { nc.stopAllActions(); nc.setScale(1);
                      nc.runAction(cc.sequence(cc.moveTo(0.11, pa).easing(cc.easeSineOut()),
                                               cc.moveTo(0.13, pc).easing(cc.easeSineInOut()))); }
            return;
        }

        RMSound.playSwap();
        this._busy = true;
        this._chain = 0;
        this._hide(phases);
        // Trượt êm (easeSineInOut) thay cho trượt đều; viên bị KÉO phồng nhẹ giữa đường
        // như được nhấc lên rồi đặt xuống.
        if (na) { na.stopAllActions(); na.setScale(1);
                  na.runAction(cc.spawn(cc.moveTo(0.14, pc).easing(cc.easeSineInOut()),
                                        cc.sequence(cc.scaleTo(0.07, 1.1), cc.scaleTo(0.07, 1.0)))); }
        if (nc) { nc.stopAllActions(); nc.setScale(1); nc.runAction(cc.moveTo(0.14, pa).easing(cc.easeSineInOut())); }
        this._refreshHud();

        var self = this;
        this.scheduleOnce(function () { self._runPhases(phases, 0); }, 0.15);
    },

    /**
     * Dùng booster đang lên nòng lên ô `c`.
     *
     * Ba booster chọn ô đều chạy theo cùng một khuôn: hỏi mô hình xem có ăn được
     * không → trừ lượt → chạy MỘT hoạt ảnh dẫn (búa bổ xuống / mũi tên bay ngang
     * / pháo lăn tới) → hết hoạt ảnh dẫn mới chạy các nhịp của mô hình.
     *
     * Hoạt ảnh dẫn chạy TRƯỚC chứ không cùng lúc: bản gốc cho người chơi thấy
     * cái búa chạm xuống rồi ô mới vỡ. Chạy cùng lúc thì ô biến mất trước khi
     * búa tới nơi, và cú đập trông như trượt.
     */
    _useBooster: function (c) {
        var id = this._armed, self = this;
        var b = this._board;
        var phases = null, lead = 0;

        // Mũ hề không chọn ô: bấm vào bàn thì bỏ qua, chỉ nút Shuffle mới ăn.
        if (id === 'jester') return;

        /**
         * BÚA vẫn chờ: nó bổ xuống ĐÚNG MỘT ô, phải thấy đầu búa chạm rồi ô mới
         * vỡ, nên hoạt ảnh dẫn chạy trước 0.52 giây (ba nhịp bay-đà-đập).
         *
         * MŨI TÊN và PHÁO thì ngược lại — lead = 0, hai thứ chạy SONG SONG.
         * Chúng quét cả một hàng/cột, và cái đã mắt là thấy hình vỡ LẦN LƯỢT
         * theo vật đang bay. _playPhase tự hoãn từng ô theo RM_ARROW_FLY /
         * RM_CANNON_WIND + RM_CANNON_FLY (xem nhánh `sweep`). Chờ hết hoạt ảnh
         * dẫn rồi mới nổ như bản trước là xem hai cảnh rời nhau: mũi tên bay
         * hết một hàng còn nguyên vẹn, xong xuôi hàng mới lần lượt vỡ ở phía
         * sau lưng nó.
         */
        // 0.52 = bay đến 0.20 + lấy đà 0.17 + ghìm 0.05 + đập 0.10 (xem _fxHammer).
        if (id === 'hammer')      { phases = b.hammer(c.x, c.y);   lead = 0.52; }
        else if (id === 'arrow')  { phases = b.clearRow(c.y);      lead = 0;    }
        else if (id === 'cannon') { phases = b.clearColumn(c.x);   lead = 0;    }

        if (!phases || !phases.length) {
            RMSound.playDenied();
            cc.log('RM: booster ' + id + ' khong dung duoc o (' + c.x + ',' + c.y + ')');
            return;
        }

        // Trừ lượt SAU khi chắc chắn dùng được: trừ trước rồi ô không hợp lệ là
        // người chơi mất lượt mà không có gì xảy ra.
        RMProfile.useBooster(id);
        this._disarm();
        this._busy = true;
        this._chain = 0;
        this._hide(phases);

        if (id === 'hammer') this._fxHammer(c);
        else if (id === 'arrow') this._fxArrow(c.y);
        else this._fxCannon(c.x);

        cc.log('RM: dung booster ' + id + ' tai (' + c.x + ',' + c.y + '), con ' +
               RMProfile.boosterCount(id));
        this.scheduleOnce(function () { self._runPhases(phases, 0); }, lead);
    },

    /**
     * Mũ hề: xáo cả bàn. Không chọn ô, không trừ nước đi.
     *
     * RMBoard.shuffle() đã bảo đảm sau khi xáo vẫn còn nước ăn được (xáo rồi vá
     * tại chỗ), nên không cần kiểm lại ở đây. Nó trả false khi bàn không thể xáo
     * ra thế hợp lệ — bàn toàn vật cản, hoặc chỉ còn một màu — lúc đó hoàn lại
     * lượt booster chứ không nuốt.
     */
    _useJester: function () {
        var self = this, L = this._L, b = this._board;
        if (!RMProfile.useBooster('jester')) { RMSound.playDenied(); return; }
        this._disarm();
        this._busy = true;
        this._chain = 0;
        RMSound.playShuffle();

        var cx = L.gridX + L.cell * b.w / 2;
        var cy = L.gridY + L.cell * b.h / 2;

        // Mũ hề to hiện giữa bàn, lấp lánh.
        var hat = new cc.Node();
        hat.setPosition(cx, cy);
        var art = RMAssets.boosterIcon('jester', L.cell * 3.2);
        if (art) hat.addChild(art, 1);
        var halo = RMAssets.flash(L.cell * 5.0, cc.color(255, 236, 170));
        if (halo) { halo.setOpacity(0); hat.addChild(halo, 0); }
        hat.setScale(0.2);
        // Không bật cascade thì fadeOut ở cuối chuỗi chỉ mờ cái node rỗng, còn
        // hình cái mũ và quầng sáng con vẫn đục nguyên rồi biến mất đột ngột.
        hat.setCascadeOpacityEnabled(true);
        this.addChild(hat, 7);
        hat.runAction(cc.sequence(
            cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()),
            cc.delayTime(0.34),
            cc.spawn(cc.scaleTo(0.20, 0.3), cc.fadeOut(0.20)),
            cc.removeSelf()));
        if (halo) {
            halo.runAction(cc.sequence(cc.fadeTo(0.16, 170), cc.fadeOut(0.42)));
        }
        this._sparkBurst(cx, cy, 14, L.cell * 2.6, cc.color(255, 240, 190));

        // Viên bay lên rồi hút vào cái mũ.
        var id, n;
        for (id in this._nodes) {
            n = this._nodes[id];
            n.stopAllActions();
            n.runAction(cc.sequence(
                cc.delayTime(0.14),
                cc.spawn(cc.moveTo(0.22, cc.p(cx, cy)),
                         cc.scaleTo(0.22, 0.25),
                         cc.fadeOut(0.22))));
        }

        this.scheduleOnce(function () {
            if (self._leaving) return;
            if (!b.shuffle()) {
                // Không xáo được: trả lại lượt, không ai mất gì.
                cc.log('RM: mu he khong xao duoc -> hoan lai luot');
                RMProfile.addBooster('jester', 1);
                self._refreshBoosters();
            }
            self._syncAll();

            /**
             * Bung ra thành SÓNG LAN TỪ TÂM, không nở đồng loạt.
             *
             * Bản trước cho cả bàn scaleTo cùng một lúc: hút vào thì có nhịp,
             * nhả ra thì cả bàn bật lên một phát, mất hẳn nửa sau của trò ảo
             * thuật. Hoãn theo khoảng cách tới cái mũ là ra sóng toả.
             */
            self._flashAt(cx, cy, L.cell * 4.2, 12, cc.color(255, 240, 190));
            self._popAt(cx, cy, L.cell * 3.4, 0);
            var diag = Math.sqrt(b.w * b.w + b.h * b.h) * L.cell * 0.5;
            for (var k in self._nodes) {
                var nd = self._nodes[k];
                var dx = nd.getPositionX() - cx, dy = nd.getPositionY() - cy;
                var wait = diag > 0
                    ? 0.22 * Math.min(1, Math.sqrt(dx * dx + dy * dy) / diag) : 0;
                nd.stopAllActions();
                nd.setScale(0.2);
                nd.setOpacity(0);
                nd.runAction(cc.sequence(
                    cc.delayTime(wait),
                    cc.spawn(cc.scaleTo(0.20, 1.0).easing(cc.easeBackOut()),
                             cc.fadeIn(0.08))));
            }
            RMSound.playDrop();
            // 0.46 chứ không 0.24: sóng toả kéo dài tới 0.22 + 0.20 giây, mở
            // khoá sớm là người chơi bấm được vào lúc nửa bàn còn đang nở.
            self.scheduleOnce(function () { self._onSettled(); }, 0.46);
        }, 0.40);
    },

    // ── hiệu ứng booster ────────────────────────────────────────────

    /**
     * Chùm đốm sáng bắn ra từ (x,y). Mỗi đốm là MỘT cc.Sprite có sẵn chạy bằng
     * cc.Action — không có DrawNode nào bị vẽ lại mỗi khung (bẫy 4 đầu file).
     */
    _sparkBurst: function (x, y, count, dist, color) {
        for (var i = 0; i < count; i++) {
            // rm_fx_spark là ngôi sao BỐN CÁNH nhọn của bản gốc, thay cho quầng
            // tròn rm_flash dùng trước đây. Cùng một quỹ đạo bay ra, nhưng đốm
            // tròn thì nhìn như bụi, còn sao có cánh thì nhìn ra TIA LỬA — đây
            // là chỗ rẻ nhất để cả game "đã" hơn vì mọi vụ nổ đều gọi hàm này.
            var sp = RMAssets.fx('spark', 16 + Math.random() * 14, color);
            if (!sp) return;
            // Bọc node trần: RMAssets.fx đã đặt scale cho đốm vừa 16-30 điểm,
            // scaleTo(0.2) thẳng lên sprite là ghi đè, đốm "co lại" thành 0,2 x
            // bề ngang ảnh gốc — gần bằng cỡ ban đầu, nên nhìn như nó KHÔNG tắt
            // dần mà cứ trôi ra rồi mất hút.
            var sph = new cc.Node();
            sph.setPosition(x, y);
            sph.setCascadeOpacityEnabled(true);
            sph.setRotation(Math.random() * 360);
            sph.addChild(sp, 0);
            this.addChild(sph, 7);
            var a = Math.random() * Math.PI * 2;
            var d = dist * (0.45 + Math.random() * 0.75);
            sph.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.34, Math.cos(a) * d, Math.sin(a) * d),
                         cc.scaleTo(0.34, 0.2),
                         cc.rotateBy(0.34, (Math.random() < 0.5 ? -1 : 1) * 160),
                         cc.fadeOut(0.34)),
                cc.removeSelf()));
        }
    },

    /**
     * Vòng xung kích: một vành mảnh nở bung từ tâm rồi tan. Đây là thứ bản gốc
     * có mà bản mình thiếu hẳn — quầng sáng chỉ nói "chỗ này sáng", còn cái vành
     * nở ra mới nói "có SỨC ÉP đẩy ra ngoài". Dùng cho mọi cú nổ to.
     *
     * `size` là bề ngang vành lúc NỞ HẾT, tính theo điểm ảnh.
     */
    _shockRing: function (x, y, size, color, lag, host) {
        var rg = RMAssets.fx('ring', size, color || cc.color(255, 246, 214));
        if (!rg) return;
        var h = new cc.Node();
        h.setPosition(x, y);
        h.setScale(0.18);
        h.setOpacity(0);
        h.setCascadeOpacityEnabled(true);
        h.addChild(rg, 0);
        (host || this._fxLayer).addChild(h, 4);
        h.runAction(cc.sequence(
            cc.delayTime(lag || 0),
            cc.spawn(cc.scaleTo(0.26, 1.0).easing(cc.easeOut(2.4)),
                     cc.sequence(cc.fadeTo(0.05, 255), cc.fadeOut(0.21))),
            cc.removeSelf()));
    },

    /**
     * Cụm khói bốc lên sau vụ nổ. Nổ xong mà mặt bàn sạch bong ngay thì cú nổ
     * "hết" quá nhanh; bản gốc để lại khói tãi ra chừng nửa giây.
     *
     * Khói vẽ ở lớp DƯỚI (z 3) để không phủ mờ mấy viên vừa rơi xuống.
     */
    _smokePuff: function (x, y, size, count, color) {
        var col = color || cc.color(255, 232, 196);
        for (var i = 0; i < (count === undefined ? 3 : count); i++) {
            var sm = RMAssets.fx(i % 2 ? 'smoke' : 'puff',
                                 size * (0.7 + Math.random() * 0.6), col);
            if (!sm) return;
            var h = new cc.Node();
            var a = Math.random() * Math.PI * 2;
            h.setPosition(x + Math.cos(a) * size * 0.18,
                          y + Math.sin(a) * size * 0.18);
            h.setScale(0.45);
            h.setOpacity(0);
            h.setCascadeOpacityEnabled(true);
            h.addChild(sm, 0);
            this._fxLayer.addChild(h, 3);
            h.runAction(cc.sequence(
                cc.delayTime(i * 0.03),
                cc.spawn(cc.scaleTo(0.46, 1.25),
                         cc.moveBy(0.46, (Math.random() * 2 - 1) * size * 0.20,
                                   size * 0.22),
                         cc.rotateBy(0.46, (Math.random() * 2 - 1) * 50),
                         cc.sequence(cc.fadeTo(0.08, 180), cc.fadeOut(0.38))),
                cc.removeSelf()));
        }
    },

    /**
     * Mảnh vụn HÌNH KHỐI văng ra (rm_fx_chunk1..3 — ba khối lập phương trắng của
     * bản gốc). Khác _spawnDebris ở chỗ: _spawnDebris bắn đĩa tròn mềm cho MỖI Ô
     * vỡ khi ăn bộ ba, còn cái này chỉ dùng cho vụ nổ item — mảnh có cạnh, xoay
     * tít và RƠI XUỐNG theo trọng lực nên trông như gạch vỡ chứ không như bụi.
     *
     * Ba khối này KHÔNG dùng blend cộng sáng (xem RMAssets.chunk) — chúng là vật
     * chất đặc, cộng sáng vào là hoá trong suốt.
     */
    _fxChunks: function (x, y, count, dist, color) {
        for (var i = 0; i < count; i++) {
            var ck = RMAssets.chunk(1 + (i % 3), 10 + Math.random() * 9, color);
            if (!ck) return;
            var h = new cc.Node();
            h.setPosition(x, y);
            h.setCascadeOpacityEnabled(true);
            h.addChild(ck, 0);
            this._fxLayer.addChild(h, 7);
            // Bay ra theo hình cầu vồng: nhịp 1 vọt lên chếch, nhịp 2 rơi xuống
            // xa hơn. Hai cc.moveBy nối nhau rẻ hơn nhiều so với tự tính vật lý
            // mỗi khung, và cũng tránh luôn bẫy "vẽ lại mỗi khung".
            var a = Math.random() * Math.PI * 2;
            var d = dist * (0.5 + Math.random() * 0.7);
            var vx = Math.cos(a) * d, vy = Math.abs(Math.sin(a)) * d * 0.8;
            h.runAction(cc.sequence(
                cc.spawn(
                    cc.sequence(
                        cc.moveBy(0.20, vx * 0.55, vy + d * 0.30).easing(cc.easeOut(2)),
                        cc.moveBy(0.34, vx * 0.45, -(vy + d * 0.75)).easing(cc.easeIn(2))),
                    cc.rotateBy(0.54, (Math.random() < 0.5 ? -1 : 1) * (280 + Math.random() * 320)),
                    cc.sequence(cc.delayTime(0.30), cc.fadeOut(0.24))),
                cc.removeSelf()));
        }
    },

    /**
     * Búa bổ từ trên xuống ô `c`, chạm đất là loé sáng + mảnh đá văng ra.
     *
     * ══ ĐẦU BÚA PHẢI CHẠM Ô, KHÔNG PHẢI CÁI CÁN ══
     *
     * rm_hammer là ảnh 200x231 vẽ búa DỰNG ĐỨNG: khối đầu chiếm hàng 8..150,
     * cái cán thò xuống hàng 155..231. Bản trước xoay về 8 độ — tức gần như
     * giữ nguyên chiều ảnh — rồi hạ xuống ô. Đầu búa vì thế nằm ở TRÊN còn thứ
     * chạm vào ô là đầu cán. Nhìn ra đúng cảnh cầm ngược búa chọc xuống bàn.
     *
     * Hai chỗ sửa:
     *
     *   1. Xoay về ~184 độ, tức lật cho khối đầu quay xuống dưới và cán chổng
     *      lên — đúng tư thế bổ búa.
     *   2. Dời điểm neo lên TÂM KHỐI ĐẦU (0.5, 0.66 tính từ đáy ảnh: tâm đầu ở
     *      hàng 79 từ trên, tức 152/231 từ dưới). Xoay quanh tâm ảnh thì tâm đó
     *      rơi vào giữa cán, lật 180 độ là cả cây búa nhảy sang chỗ khác và
     *      phải bù trừ toạ độ bằng tay. Neo vào đầu búa thì setPosition đặt ở
     *      đâu là đầu búa đập đúng đó, không cần bù gì.
     */
    _fxHammer: function (c) {
        var L = this._L, p = this._cellPos(c.x, c.y), self = this;
        var h = RMAssets.boosterIcon('hammer', L.cell * 2.0);
        if (!h) return;
        h.setAnchorPoint(cc.p(0.5, 0.66));
        /*
         * ══ BA NHỊP: BAY ĐẾN – LẤY ĐÀ – ĐẬP ══
         *
         * Bản trước chỉ có MỘT nhịp: búa hiện ra ngay cạnh ô rồi hạ xuống trong
         * 0.22 giây. Không có quãng lấy đà nên mắt không đọc ra lực — nó giống
         * đặt búa xuống hơn là nện. Trong hoạt hoạ, cú đánh mạnh hay yếu nằm ở
         * quãng NGƯỢC CHIỀU trước khi đánh, không nằm ở tốc độ cú đánh.
         *
         *   1. BAY ĐẾN (0.20) — từ ngoài xa trên phải, easeOut nên vào nhanh rồi
         *      ghìm lại; vừa bay vừa dựng dần từ 150 về 132 độ.
         *   2. LẤY ĐÀ (0.17 + ghìm 0.05) — nhấc chếch lên sau, ngửa về 100 độ,
         *      easeSineOut cho quãng này CHẬM dần: đây là nhịp thở trước cú đánh.
         *   3. ĐẬP (0.10) — easeIn(3), nhanh gấp đôi quãng bay, quá tay tới 190
         *      độ rồi mới nảy về 184. Ngắn và gấp thì mới ra "nện".
         *
         * Tổng quãng dẫn = 0.52 giây, phải khớp với `lead` bên _useBooster —
         * lệch thì ô vỡ trước khi đầu búa chạm tới.
         */
        h.setPosition(p.x + L.cell * 3.4, p.y + L.cell * 3.5);
        h.setRotation(150);
        h.setScale(0.72);
        this.addChild(h, 7);
        h.runAction(cc.sequence(
            // 1. bay đến
            cc.spawn(cc.moveTo(0.20, cc.p(p.x + L.cell * 1.05, p.y + L.cell * 1.55))
                       .easing(cc.easeOut(2)),
                     cc.rotateTo(0.20, 132),
                     cc.scaleTo(0.20, 1.0)),
            // 2. lấy đà
            cc.spawn(cc.moveTo(0.17, cc.p(p.x + L.cell * 1.45, p.y + L.cell * 2.35))
                       .easing(cc.easeSineOut()),
                     cc.rotateTo(0.17, 100).easing(cc.easeSineOut())),
            cc.delayTime(0.05),
            // 3. đập
            cc.spawn(cc.moveTo(0.10, cc.p(p.x, p.y + L.cell * 0.05)).easing(cc.easeIn(3)),
                     cc.rotateTo(0.10, 190).easing(cc.easeIn(3))),
            cc.callFunc(function () {
                RMSound.playFx('hammer');
                /**
                 * "Bùa đập bằng đầu búa làm NÁT hình" — một cú loé sáng không
                 * ra được chữ "nát". Bốn lớp chồng nhau mới ra:
                 *   quầng trắng + 14 tia ở tâm cú đập,
                 *   vòng xung kích nở bung ra ngoài (_popAt),
                 *   18 đốm sáng bắn toé,
                 *   HAI đợt mảnh đá xám — đợt hai trễ 0.04 giây nên mảnh không
                 *   bay thành một chùm phẳng mà rơi lả tả.
                 * Rung mạnh hơn hẳn (0.34 ô thay vì 0.20) vì đây là cú đập, phải
                 * nghe được bằng mắt.
                 */
                self._flashAt(p.x, p.y, L.cell * 3.4, 14, cc.color(255, 250, 210));
                self._popAt(p.x, p.y, L.cell * 2.6, 0);
                self._sparkBurst(p.x, p.y, 18, L.cell * 2.1, cc.color(236, 228, 210));
                self._spawnDebris(p.x, p.y, 8, cc.color(202, 194, 178), 0);
                self._spawnDebris(p.x, p.y, 5, cc.color(146, 138, 124), 0.04);
                self._shake(L.cell * 0.34, 0.30);
            }),
            // Búa NẢY LÊN sau cú nện rồi mới bay đi. Đứng chết một chỗ 0.10 giây
            // như bản trước trông giống cái búa bị tắt, không giống vừa đập.
            cc.moveBy(0.07, 0, L.cell * 0.44).easing(cc.easeOut(2)),
            cc.delayTime(0.05),
            cc.spawn(cc.moveBy(0.16, 0, L.cell * 0.8), cc.fadeOut(0.16)),
            cc.removeSelf()));
    },

    /**
     * Mũi tên bay ngang hết hàng `y`, KÉO THEO một vệt sáng nở dần sau đuôi.
     *
     * ══ VỆT PHẢI DỪNG Ở ĐÚNG CHỖ MŨI TÊN ĐANG TỚI ══
     *
     * Bản trước vẽ một dải trắng dài đúng bề ngang bàn và cho nó hiện NGUYÊN
     * CON ngay nhịp đầu. Kết quả là cả hàng phát sáng cùng lúc, mũi tên bay
     * trên nền sáng sẵn — không đọc ra "có cái gì vừa xuyên qua đây".
     *
     * Giờ dải sáng nằm trong một node bọc neo ở mép trái, và node bọc giãn
     * scaleX từ 0 tới 1 trong đúng RM_ARROW_FLY giây — cùng khoảng thời gian
     * mũi tên bay. Nên đầu vệt luôn dính đuôi mũi tên. Thêm bốn chùm đốm rơi
     * lại dọc đường (không phải một chùm ở giữa hàng như trước) để có cái
     * "effect theo sau".
     *
     * Phải BỌC chứ không setScaleX thẳng lên tia: RMAssets.ray đã dùng scaleX
     * để đặt chiều dài, ghi đè là tia dài sai.
     */
    _fxArrow: function (y) {
        var L = this._L, b = this._board, self = this;
        var yy = this._cellPos(0, y).y;
        var span = L.cell * (b.w + RM_ARROW_BACK * 2);
        var x0 = L.gridX - L.cell * RM_ARROW_BACK;
        var x1 = x0 + span;
        RMSound.playFx('arrow');

        var streak = RMAssets.ray(span, cc.color(255, 255, 255), L.cell * 0.5);
        if (streak) {
            var host = new cc.Node();
            host.setPosition(x0, yy);
            host.setScaleX(0.02);
            host.setCascadeOpacityEnabled(true);
            host.setOpacity(0);
            host.addChild(streak, 0);
            this.addChild(host, 6);
            host.runAction(cc.sequence(
                cc.spawn(cc.fadeTo(0.05, 235),
                         cc.scaleTo(RM_ARROW_FLY, 1, 1)),
                cc.fadeOut(0.20),
                cc.removeSelf()));
        }

        // Đốm bụi rơi lại phía sau, rải đều dọc đường bay.
        var TRAIL = 5;
        for (var i = 1; i <= TRAIL; i++) {
            (function (f) {
                self.scheduleOnce(function () {
                    if (self._leaving) return;
                    self._sparkBurst(x0 + span * f, yy, 4, L.cell * 0.85,
                                     cc.color(255, 236, 190));
                }, RM_ARROW_FLY * f);
            })(i / (TRAIL + 1));
        }

        var a = RMAssets.boosterIcon('arrow', L.cell * 1.7);
        if (!a) return;
        a.setPosition(x0, yy);
        this.addChild(a, 7);
        a.runAction(cc.sequence(
            cc.moveTo(RM_ARROW_FLY, cc.p(x1, yy)),
            cc.fadeOut(0.08),
            cc.removeSelf()));
    },

    /**
     * Pháo lăn tới chân cột `x`, châm ngòi rồi bắn QUẢ ĐẠN chạy dọc lên.
     *
     * Lăn 0.22 + ngòi 0.16 = RM_CANNON_WIND, rồi đạn đi hết cột trong
     * RM_CANNON_FLY. _playPhase hẹn giờ ô vỡ theo đúng hai số đó, nên viên nào
     * đạn chưa tới thì viên đó còn nguyên.
     */
    _fxCannon: function (x) {
        var L = this._L, b = this._board, self = this;
        var px = this._cellPos(x, 0).x;
        var py = L.gridY - L.cell * RM_CANNON_LOW;
        var top = L.gridY + L.cell * (b.h + 0.8);

        var cn = RMAssets.boosterIcon('cannon', L.cell * 1.9);
        if (!cn) return;
        cn.setPosition(px - L.cell * 3.2, py);
        this.addChild(cn, 7);
        cn.runAction(cc.sequence(
            cc.moveTo(0.22, cc.p(px, py)).easing(cc.easeOut(2)),
            cc.callFunc(function () {
                // Ngòi xì lửa một nhịp trước khi bắn.
                self._sparkBurst(px, py + L.cell * 0.4, 8, L.cell * 0.8,
                                 cc.color(255, 210, 120));
            }),
            cc.delayTime(0.16),
            cc.callFunc(function () {
                RMSound.playFx('cannon');
                self._flashAt(px, py + L.cell * 0.5, L.cell * 2.2, 10,
                              cc.color(255, 238, 190));
                self._shake(L.cell * 0.28, 0.28);

                // Cột khói/lửa MỌC DẦN lên theo đạn, không hiện sẵn cả cột.
                // Bọc trong node vì RMAssets.ray đã xài scaleX để đặt chiều dài.
                var st = RMAssets.ray(top - py, cc.color(255, 255, 255),
                                      L.cell * 0.55);
                if (st) {
                    var hs = new cc.Node();
                    hs.setPosition(px, py);
                    hs.setRotation(-90);            // ray neo mép trái, xoay lên
                    hs.setScaleX(0.02);
                    hs.setCascadeOpacityEnabled(true);
                    hs.setOpacity(0);
                    hs.addChild(st, 0);
                    self.addChild(hs, 6);
                    hs.runAction(cc.sequence(
                        cc.spawn(cc.fadeTo(0.05, 230),
                                 cc.scaleTo(RM_CANNON_FLY, 1, 1)),
                        cc.fadeOut(0.22),
                        cc.removeSelf()));
                }

                // Quả đạn sáng chạy lên, để lại đốm lửa phía sau.
                var ball = RMAssets.flash(L.cell * 1.15, cc.color(255, 226, 150));
                if (ball) {
                    ball.setPosition(px, py);
                    self.addChild(ball, 8);
                    ball.runAction(cc.sequence(
                        cc.moveTo(RM_CANNON_FLY, cc.p(px, top)),
                        cc.fadeOut(0.08), cc.removeSelf()));
                }
                var TRAIL = 5;
                for (var i = 1; i <= TRAIL; i++) {
                    (function (f) {
                        self.scheduleOnce(function () {
                            if (self._leaving) return;
                            self._sparkBurst(px, py + (top - py) * f, 4,
                                             L.cell * 0.85, cc.color(255, 214, 140));
                        }, RM_CANNON_FLY * f);
                    })(i / (TRAIL + 1));
                }
            }),
            cc.delayTime(0.22),
            cc.spawn(cc.moveBy(0.18, 0, -L.cell * 1.2), cc.fadeOut(0.18)),
            cc.removeSelf()));
    },

    // ── chạy hoạt ảnh theo nhịp ─────────────────────────────────────

    /**
     * Chạy nhịp thứ `i`, rồi hẹn giờ chạy nhịp kế.
     *
     * Đệ quy qua scheduleOnce chứ không dựng một cc.Sequence khổng lồ: chuỗi có
     * thể dài chục nhịp, và mỗi nhịp có số node khác nhau. Hẹn giờ thì mỗi nhịp
     * tự tính thời lượng của mình.
     */
    _runPhases: function (phases, i) {
        if (this._leaving) return;
        if (i >= phases.length) { this._onSettled(); return; }

        /**
         * ══ TRẦN THỜI GIAN CHO MỘT NƯỚC ĐI ══
         *
         * Mô hình bàn cờ đã ở trạng thái CUỐI ngay lúc swap() trả về; danh sách
         * nhịp chỉ là kịch bản để lớp vẽ chạy theo. Nên cắt ngắn kịch bản không
         * làm sai bàn cờ một ly nào — _syncAll dựng lại nguyên trạng từ mô hình.
         *
         * Vì sao cần cắt: bộ soi 200 màn đo được nước đi dài nhất còn 424 nhịp
         * (sau khi _calmRefill đã chặn phần lớn). 424 nhịp x ~0.22 giây là gần
         * một phút rưỡi người chơi ngồi nhìn, không bấm được gì. Đúng cái
         * "khi nổ rơi liên tục rồi nổ, rất lâu".
         *
         * Hai tầng:
         *   1. GIẢM DẦN. Tám nhịp đầu chạy full tốc — đó là phần người chơi
         *      thực sự nhìn và ăn mừng. Càng về sau càng nhanh, như tua.
         *   2. CẮT HẲN. Quá 40 nhịp thì bỏ hoạt ảnh, nhảy tới trạng thái cuối.
         *      Chuỗi tới mức đó thì mắt cũng không theo kịp nữa.
         *
         * Số mục tiêu KHÔNG phụ thuộc hoạt ảnh: _refreshHud đọc thẳng từ mô
         * hình, nên bỏ nhịp không mất tiến độ, chỉ mất cú nảy của icon.
         */
        if (i >= 40) {
            this._hidden = {};
            this._syncAll();
            this._refreshHud();
            this._onSettled();
            return;
        }

        this._phaseIdx = i;
        var dur = this._playPhase(phases[i], i);
        this._fxLeft = null;
        this._fxBuckets = null;
        if (i >= 20)     dur *= 0.35;
        else if (i >= 8) dur *= 0.60;

        var self = this;
        this.scheduleOnce(function () { self._runPhases(phases, i + 1); }, dur);
    },

    /** Vẽ một nhịp. Trả về thời lượng (giây) để chỗ gọi hẹn nhịp kế. */
    _playPhase: function (ph, index) {
        var self = this, L = this._L, k, r, n, p;
        // Trần hạt trang trí của nhịp này (xem RM_FX_BUDGET); nhịp tua nhanh ít hơn.
        this._fxLeft = index >= 20 ? 16 : (index >= 8 ? 36 : RM_FX_BUDGET);
        this._fxBuckets = {};

        /**
         * 1. HIỆU ỨNG.
         *
         * ══ ĐÂY LÀ GỐC CỦA "BOM NỔ CHỈ THẤY MẤT Ô" ══
         *
         * Mô hình vẫn luôn ghi dấu hiệu ứng đầy đủ vào ph.fx — hoả tiễn ghi cả
         * chiều bay, TNT ghi cả bán kính, quả cầu, chong chóng ghi cả ô đích.
         * Nhưng bản trước vòng lặp này CHỈ LẤY ph.fx[k].t ĐỂ PHÁT TIẾNG rồi vứt
         * hết phần còn lại. Nên có tiếng nổ mà không có vụ nổ: ô chỉ co lại 16
         * phần trăm giây rồi biến mất, y hệt lúc ăn ba viên thường.
         *
         * Giờ mỗi dấu được VẼ RA (xem _drawFx). Ba dấu hammer/arrow/cannon là
         * của booster, hoạt ảnh dẫn đã vẽ và phát tiếng rồi nên bỏ qua, không
         * thì nổ hai lần và kêu hai tiếng.
         */
        var LEAD = { hammer: 1, arrow: 1, cannon: 1 };
        // Gốc vụ nổ phải là dấu CÓ TOẠ ĐỘ Ô. 'ballSweep' không có x/y (nó mang
        // một danh sách ô), lấy nhầm nó là mọi phép trừ ra NaN, cc.delayTime(NaN)
        // và cả nhịp đứng hình — kiểu lỗi im lặng đúng nghĩa.
        var origin = null;
        for (k = 0; k < ph.fx.length; k++) {
            if (typeof ph.fx[k].x === 'number' && typeof ph.fx[k].y === 'number') {
                origin = ph.fx[k];
                break;
            }
        }

        /**
         * ══ "BAY ĐẾN ĐÂU HÌNH VỠ ĐẾN ĐẤY" ══
         *
         * Dấu 'arrow'/'cannon' vẫn lọt vào `origin` ở trên (nó có đủ x,y), và
         * `origin` cho ra một độ trễ tăng dần thật — nhưng là 0.022 giây/ô cố
         * định, KHÔNG dính dáng gì tới tốc độ mũi tên bay. Cộng với việc
         * _useBooster chờ hết hoạt ảnh dẫn rồi mới thả nhịp, ô đầu tiên chỉ vỡ
         * SAU KHI mũi tên đã ra khỏi bàn. Xem thành hai cảnh rời nhau.
         *
         * `sweep` bắt riêng hai dấu đó và tính độ trễ theo VỊ TRÍ TRÊN ĐƯỜNG
         * BAY, dùng đúng bộ hằng số mà _fxArrow/_fxCannon dùng để vẽ. Ô nào vật
         * bay chưa tới thì ô đó còn nguyên.
         */
        var sweep = null;
        for (k = 0; k < ph.fx.length; k++) {
            if (ph.fx[k].t === 'arrow' || ph.fx[k].t === 'cannon') {
                sweep = ph.fx[k];
                break;
            }
        }
        for (k = 0; k < ph.fx.length; k++) {
            if (LEAD[ph.fx[k].t]) continue;
            RMSound.playFx(ph.fx[k].t);
            this._drawFx(ph.fx[k], origin);
        }

        /**
         * ══ ĂN QUÁ BA VIÊN: MẤY VIÊN ĐÓ CHỤM LẠI THÀNH MÓN ĐỒ ══
         *
         * "khi match > 3, tạo hiệu ứng các hinh match hợp lại với nhau thành
         * item." Trước đây hai chuyện xảy ra rời nhau và cùng một lúc: mấy viên
         * nổ tan tại chỗ, còn món đồ mới thì tự nhiên phình lên ở ô sinh. Mắt
         * đọc ra là "viên biến mất, đồ hiện ra", không đọc ra là "viên hoá
         * thành đồ".
         *
         * `gather` là ô sinh món đồ, moi từ bản ghi `born` trong ph.add. Có nó
         * thì vòng xoá bên dưới cho mỗi viên HÚT VỀ đó rồi mới tắt, và cú phình
         * của món đồ dời lại đúng bằng quãng hút (RM_GATHER).
         *
         * Chỉ làm khi đây là ăn hàng thường:
         *   • `sweep` khác null  → mũi tên/đại bác đang quét, có nhịp riêng
         *   • rm quá 8 viên      → là TNT/cầu vồng nổ dây, hút hết về một điểm
         *                          thì thành cái phễu, không ra vụ nổ
         */
        var GATHER = 0.30;      // cả quãng hút, giây
        var gather = null, gspot = null;
        /*
         * `gone` = vật có bản ghi rm trong CHÍNH nhịp này. Vật vừa đẻ (add born) mà cùng
         * nhịp đã nổ thì vòng xoá ở bước 2 chạy trước, lúc đó chưa có node nên bỏ qua; dựng
         * node cho nó ở bước 4 là thành vật MA nằm ở ô sinh tới hết chuỗi — quả nhịp sau rơi
         * đè lên, _syncAll mới xoá cái rụp (anh báo "quả rơi đè lên tên lửa dọc, rơi xong
         * tên lửa biến mất"). RMBoard._resolve đã thôi đẻ-rồi-nổ cùng nhịp; đây là chốt
         * chặn cuối cho mọi đường khác (dropSpecial...).
         */
        var gone = {};
        for (k = 0; k < ph.rm.length; k++) if (ph.rm[k].item) gone[ph.rm[k].item.id] = true;
        /*
         * ══ ĐẾM Ô: ĂN BỐN VIÊN THÌ ph.rm CHỈ CÓ BA ══
         *
         * Bản trước gác bằng `ph.rm.length > 3` với ý "ăn quá ba viên". Sai một
         * ô: bên bàn cờ, ô sinh món đồ được CHỪA RA khỏi danh sách xoá
         * (RoyalMatchBoard.js:1312 — `if (born && cl.x === spot.x ...) continue`)
         * vì viên ở đó không chết, nó BIẾN THÀNH món đồ. Nên ăn bốn viên thì rm
         * chỉ còn ba, `> 3` không đúng, hiệu ứng chỉ nổ khi ăn từ NĂM viên trở
         * lên. Ăn năm viên thì hiếm, chơi hết bảy màn liên tiếp không gặp lần
         * nào — nên dòng log `RM: gom ...` chưa bao giờ in ra và anh vẫn báo
         * "chưa thấy hiệu ứng gộp".
         *
         * Không cần đếm nữa: có bản ghi `born` NGHĨA LÀ mẫu vừa ăn đã lớn hơn ba
         * (_bornFrom chỉ trả về mẫu 4 ô trở lên). Chỉ giữ trần 8 để chuỗi nổ dây
         * của TNT/cầu vồng không bị hút hết về một điểm thành cái phễu.
         */
        if (!sweep && ph.rm.length && ph.rm.length <= 8) {
            for (k = 0; k < ph.add.length; k++) {
                if (ph.add[k].born && ph.add[k].item && !gone[ph.add[k].item.id]) {
                    gspot = ph.add[k];
                    gather = this._itemPos(ph.add[k].item, ph.add[k].x, ph.add[k].y);
                    cc.log('RM: gom ' + ph.rm.length + ' vien thanh item o ' +
                           ph.add[k].x + ',' + ph.add[k].y);
                    break;
                }
            }
        }

        /**
         * 2. Ô bị xoá: mảnh vụn MÀU CỦA CHÍNH NÓ văng ra rồi rơi xuống, viên co
         *    lại và mờ đi. Node xoá ở cuối hoạt ảnh.
         *
         * Thời điểm vỡ LỆCH THEO KHOẢNG CÁCH tới gốc vụ nổ. Cả hàng vỡ cùng một
         * lúc thì không ra "mũi tên chạy qua hàng", chỉ ra "hàng biến mất".
         */
        var hasRm = ph.rm.length > 0;
        // Nhiều ô chết cùng lúc thì bớt mảnh mỗi ô: một quả TNT ăn 25 ô, sáu
        // mảnh một ô là 150 sprite trong một nhịp — máy yếu tụt khung ngay.
        var per = ph.rm.length > 14 ? 2 : (ph.rm.length > 6 ? 3 : 5);
        var maxLag = 0;
        for (k = 0; k < ph.rm.length; k++) {
            r = ph.rm[k];
            if (!r.item) continue;
            n = this._nodes[r.item.id];
            if (!n) continue;
            delete this._nodes[r.item.id];

            var lag = 0;
            if (sweep) {
                var bd = this._board;
                lag = (sweep.t === 'arrow')
                    // Mũi tên xuất phát ở x = -RM_ARROW_BACK, tâm ô x ở x+0.5.
                    ? RM_ARROW_FLY * (r.x + 0.5 + RM_ARROW_BACK) /
                                     (bd.w + RM_ARROW_BACK * 2)
                    // Đạn rời nòng ở giây RM_CANNON_WIND, từ y = -RM_CANNON_LOW.
                    : RM_CANNON_WIND + RM_CANNON_FLY *
                                     (r.y + 0.5 + RM_CANNON_LOW) / (bd.h + 1.35);
            } else if (origin) {
                lag = Math.min(0.26, (Math.abs(r.x - origin.x) +
                                      Math.abs(r.y - origin.y)) * 0.022);
            }
            if (lag > maxLag) maxLag = lag;

            p = this._itemPos(r.item, r.x, r.y);

            // Một nhịp có thể có HAI bộ ăn cùng lúc, nhưng chỉ một bộ đẻ đồ.
            // Chỉ hút mấy viên NẰM CÙNG HÀNG HOẶC CÙNG CỘT với ô sinh — mọi mẫu
            // đẻ đồ (thẳng, chữ L, chữ T) đều bẻ góc tại ô sinh nên viên nào của
            // nó cũng thoả. Bộ kia vẫn nổ tan tại chỗ như thường.
            if (gather && (r.x === gspot.x || r.y === gspot.y)) {
                /*
                 * Hút về ô sinh. Ba nhịp, cố ý không phải một cú trượt thẳng:
                 *   • ưỡn NGƯỢC ra xa một quãng ngắn (lấy đà, easeOut)
                 *   • lao vào tâm, easeIn — càng gần càng nhanh
                 *   • tới nơi thì tắt, để cú phình của món đồ nối tiếp
                 * Viên nào ĐÃ đứng ngay ô sinh thì không có hướng để ưỡn, cho
                 * nó co lại tại chỗ (chuẩn hoá vector 0 sẽ ra NaN).
                 */
                var gx = p.x - gather.x, gy = p.y - gather.y;
                var gd = Math.sqrt(gx * gx + gy * gy);
                var back = (gd > 1)
                    ? cc.moveBy(GATHER * 0.34, cc.p(gx / gd * L.cell * 0.22,
                                                    gy / gd * L.cell * 0.22))
                        .easing(cc.easeOut(2))
                    : cc.delayTime(GATHER * 0.34);
                n.stopAllActions();
                n.setLocalZOrder(5);
                n.runAction(cc.sequence(
                    back,
                    cc.spawn(
                        cc.moveTo(GATHER * 0.66, gather).easing(cc.easeIn(2.2)),
                        cc.scaleTo(GATHER * 0.66, 0.34),
                        cc.sequence(cc.delayTime(GATHER * 0.4),
                                    cc.fadeOut(GATHER * 0.26))),
                    cc.removeSelf()));
                // Vụn vẫn có, nhưng nhả ra Ở TÂM và trễ đúng lúc mấy viên
                // chạm nhau — đó là cái "bụp" của lúc hợp thành đồ.
                this._spawnDebris(gather.x, gather.y, 2,
                                  this._debrisColor(r.item), GATHER * 0.92);
                continue;
            }

            // Bộ ba thường (không gốc nổ, không quét) thì viên NÉN lấy đà rồi mới bung
            // (_popOut), nên mọi thứ toé ra ở mốc lag + RM_POP_AT. Vỡ vì nổ / quét: ngay.
            var calm = !origin && !sweep;
            var at = lag + (calm ? RM_POP_AT : 0);
            var nrm = ph.rm.length;
            // Kế hoạch hạt của ô này, xin TRƯỚC từ ngân sách (thứ tự ưu tiên: vụn, nước ép,
            // vòng, sao, loé), dựng SAU đúng lúc ô bung (_fxLater).
            var plan = { x: p.x, y: p.y, col: this._debrisColor(r.item),
                         deb: this._fxTake(per), splat: 0, drops: 0, straw: 0, ring: 0, stars: 0, pop: 0 };
            // Quả vỡ bắn NƯỚC ÉP đúng màu quả; kiện rơm vỡ tung RƠM. Nhiều ô cùng lúc
            // thì bớt giọt / bỏ vệt (TNT ăn 25 ô) cho khỏi tụt khung.
            if (r.item.kind === 'color' && nrm <= 18) {
                plan.splat = this._fxTake(1);
                plan.drops = nrm > 8 ? 0 : this._fxTake(2);
            } else if (r.item.kind === 'obstacle' && r.item.ob === 'box') {
                plan.straw = this._fxTake(nrm > 8 ? 2 : 4);
            }
            // Ít ô thì thêm vòng sóng sáng (+ hai ngôi sao cho bộ ba thường).
            if (nrm <= 14) {
                plan.ring = this._fxTake(1);
                if (calm) plan.stars = this._fxTake(2);
            }
            if ((origin || sweep) && nrm <= 12) plan.pop = this._fxTake(2) >= 2 ? 1 : 0;
            this._fxLater(at, this._cellFx, plan);
            this._popOut(n, r.item, lag, calm);
        }
        if (gather) maxLag = GATHER;

        // 3. Ô bị hạ cấp: thay hình theo mức hỏng mới + rung một cái.
        for (k = 0; k < ph.dmg.length; k++) {
            r = ph.dmg[k];
            if (r.layer) {
                // Cỏ/mật ong/rèm không phải "vật" nên không có item để rung —
                // nhưng vẫn phải thấy nó vỡ. Mảnh cỏ XANH LÁ, mật ong VÀNG MẬT,
                // rèm ĐỎ: đúng màu của thứ vừa mất, như ảnh chụp bản gốc.
                if (r.layer === 'grass' || r.layer === 'honey' || r.layer === 'curtain') {
                    p = this._cellPos(r.x, r.y);
                    this._spawnDebris(p.x, p.y, 3, RM_DEBRIS_LAYER[r.layer], 0);
                    // Lớp phủ tan đi thì vật bên dưới có thể VỪA MỚI cần huy
                    // hiệu (trước đó không cần vì chính lớp phủ là cái thay
                    // đổi nhìn thấy được). Rèm chặn hẳn đòn nên vật bên dưới
                    // không có bản ghi dmg riêng — không gọi ở đây thì số góc
                    // mãi không hiện ra.
                    var un = this._board.cells[this._board.idx(r.x, r.y)];
                    if (un && un.kind === 'obstacle') this._restyle(un);
                }
                continue;
            }
            this._restyle(r.item);
            n = this._nodes[r.item ? r.item.id : -1];
            if (n) {
                n.stopAllActions();
                n.runAction(cc.sequence(cc.scaleTo(0.07, 1.16), cc.scaleTo(0.07, 1.0)));
            }
        }
        if (ph.dmg.length) RMSound.playCrack();

        /**
         * 4. Gom ĐÍCH CUỐI của mỗi viên trong nhịp này.
         *
         * `mv` có thể chứa CÙNG một viên nhiều lần (rơi từng bậc trong một
         * nhịp) nên chỉ giữ bậc cuối — chạy tuần tự từng bậc thì một nhịp kéo
         * dài mấy giây.
         */
        var last = {};
        for (k = 0; k < ph.mv.length; k++) {
            r = ph.mv[k];
            if (!r.item) continue;
            last[r.item.id] = r;
        }

        /**
         * ══ VIÊN MỚI PHẢI DỰNG TRƯỚC KHI CHẠY BƯỚC DI CHUYỂN ══
         *
         * Một nhịp của _settle gọi _gravity tới 400 lần liên tiếp và dồn hết
         * vào CÙNG một `ph`. Nên trình tự thật của một viên mới trong một nhịp
         * là: sinh ra ở ô nguồn (vào `ph.add`), rồi rơi tiếp mấy bậc nữa (vào
         * `ph.mv`). Hai chuyện đó ở chung một nhịp, không phải hai nhịp.
         *
         * Bản trước chạy `mv` TRƯỚC rồi mới dựng node cho `add`. Với viên mới,
         * lúc quét `mv` thì `this._nodes[id]` còn rỗng nên bước rơi bị bỏ qua
         * (`if (!n) continue`), và ngay sau đó vòng `add` lại kéo nó về đúng Ô
         * NGUỒN — chỗ nó vừa sinh ra chứ không phải chỗ nó dừng lại.
         *
         * Hậu quả đúng như anh thấy: viên mới nằm đè lên viên đang đứng ở ô
         * nguồn, còn ô nó đáng lẽ phải rơi tới thì trống trơn. Bàn chỉ đúng lại
         * khi cả chuỗi dừng hẳn và _syncAll quét lại — nên lúc thấy lúc không,
         * chuỗi càng dài càng lộ.
         *
         * Sửa: dựng node và đặt điểm XUẤT PHÁT trước; viên nào có bước rơi
         * trong `mv` thì để vòng dưới đưa thẳng tới đích cuối, chỉ một cú
         * moveTo, không giật.
         */
        var moved = 0, born = {}, fresh = [];
        for (k = 0; k < ph.add.length; k++) {
            r = ph.add[k];
            if (!r.item || gone[r.item.id]) continue;
            n = this._nodes[r.item.id];
            if (!n) {
                n = this._makeItemNode(r.item);
                this._itemLayer.addChild(n);
                this._nodes[r.item.id] = n;
            }
            var to = this._itemPos(r.item, r.x, r.y);
            if (r.born) {
                born[r.item.id] = true;
                n.setPosition(to.x, to.y);
                if (gather) {
                    /*
                     * Có cú hút (#492): món đồ phải xuất hiện ĐÚNG lúc mấy viên
                     * chạm nhau, không sớm hơn một nhịp nào — hiện trước thì lại
                     * thành "đồ mọc ra rồi viên mới bay tới", ngược đời.
                     * Cất hẳn trong lúc chờ; setScale(0) trên JSB vẫn có máy vẽ
                     * ra một chấm.
                     */
                    n.setVisible(false);
                    n.setScale(0.15);
                    n.runAction(cc.sequence(
                        cc.delayTime(GATHER * 0.92),
                        cc.show(),
                        cc.scaleTo(0.12, 1.22).easing(cc.easeOut(2)),
                        cc.scaleTo(0.08, 1.0)));
                    this._popAt(to.x, to.y, L.cell * 1.5, GATHER * 0.92);
                    // Đồ mới ra đời: quầng sáng ấm phồng ra + chùm sao lấp lánh.
                    this._fxGlow(to.x, to.y, L.cell * 2.4, GATHER * 0.92, this._fxLayer);
                    this._fxStars(to.x, to.y, 6, L.cell * 0.95, GATHER * 0.92, this._fxLayer);
                } else {
                    // Booster thả thẳng xuống ô: hiện tại chỗ, phóng ra.
                    n.setScale(0.2);
                    n.runAction(cc.scaleTo(0.14, 1.0));
                }
            } else {
                var fromY = (typeof r.from === 'number') ? r.from : this._board.h;
                n.setScale(1);
                n.setOpacity(255);
                n.setVisible(true);
                n.stopAllActions();
                // Chưa đặt chỗ xuất phát: viên mới cùng cột phải XẾP HÀNG trên mép (ngay
                // dưới vòng này). `lr` = bậc rơi cuối trong nhịp nếu viên còn rơi tiếp.
                var lr = last[r.item.id];
                fresh.push({ n: n, id: r.item.id, it: r.item, sx: r.x,
                             base: Math.max(r.y + 1, fromY),
                             tx: lr ? lr.tx : r.x, ty: lr ? lr.ty : r.y });
                moved++;
            }
        }

        /*
         * VIÊN MỚI XẾP HÀNG PHÍA TRÊN MÉP. Bản trước cho cả chồng viên mới của một cột
         * xuất phát từ CÙNG một điểm ngay trên mép rồi rơi cùng 0.22 giây — chồng khít lên
         * nhau, chỉ không lộ vì _maskFall giấu tới khi qua mép. Giờ khung cắt cho thấy viên
         * trượt ra từ mép bàn nên phải xếp đúng như hàng chờ: đích thấp nhất đứng dưới
         * cùng, mỗi viên trên cao thêm một ô.
         */
        var falls = [], isNew = {};
        fresh.sort(function (a, c) { return (a.sx - c.sx) || (a.ty - c.ty); });
        var prevX = null, prevRow = 0;
        for (k = 0; k < fresh.length; k++) {
            var fr = fresh[k];
            var row = fr.base;
            if (fr.sx === prevX && row <= prevRow) row = prevRow + 1;
            prevX = fr.sx;
            prevRow = row;
            var dst = this._itemPos(fr.it, fr.tx, fr.ty);
            var st = this._cellPos(fr.sx, row);
            fr.n.setPosition(st.x, st.y);
            isNew[fr.id] = true;
            falls.push({ n: fr.n, x: dst.x, y: dst.y, sy: st.y, col: fr.tx });
        }

        // 5. Đưa từng viên tới đích cuối của nhịp (viên mới đã vào `falls` ở trên).
        var bornEnd = 0;
        for (var id in last) {
            if (isNew[id]) continue;
            r = last[id];
            n = this._nodes[id];
            if (!n) continue;
            var p = this._itemPos(r.item, r.tx, r.ty);
            var sy5 = n.getPositionY();
            if (born[id]) {
                // Viên vừa "nở" đang phóng to: dừng hết hành động là mất cú phóng, chồng
                // thêm scaleTo là hỏng cú nở — moveTo chạy song song là đủ.
                n.runAction(cc.moveTo(0.20, p).easing(cc.easeIn(1.7)));
                bornEnd = 0.20;
            } else {
                n.stopAllActions();
                falls.push({ n: n, x: p.x, y: p.y, sy: sy5, col: r.tx });
            }
            moved++;
        }
        var fallEnd = Math.max(bornEnd, this._runFalls(falls));

        // 6. Đếm mục tiêu. Vật nào có chỗ (ph.gotAt) thì icon BAY từ đó lên tấm
        // Target, tấm nảy + số trừ khi nó TỚI nơi (_goalFly); loại không bay thì nảy ngay.
        var flown = this._goalFly(ph, maxLag, this._unhide(ph));
        var gotAny = false;
        for (var g in ph.got) {
            if (!ph.got.hasOwnProperty(g)) continue;
            gotAny = true;
            // Nảy đúng cái icon vừa được cộng. Không có nó thì con số trên dải
            // đổi lặng lẽ giữa lúc cả bàn đang nổ tung — không ai kịp thấy, và
            // đó là một nửa lý do "chưa hiểu làm sao để qua level".
            var recs = this._goalByType[g];   // khoá đối tượng vốn là chuỗi, khớp thẳng
            if (recs && !flown[g]) {
                for (var ri = 0; ri < recs.length; ri++) {
                    var rh = recs[ri].host;
                    rh.stopAllActions();
                    rh.setScale(1);
                    rh.runAction(cc.sequence(cc.scaleTo(0.09, 1.28), cc.scaleTo(0.13, 1.0)));
                }
            }
        }
        if (gotAny && !flown.any) {
            RMSound.playCollect();
            if (ph.got[RM_G.COIN]) RMSound.playCoin();
        }

        if (hasRm) {
            RMSound.playMatch(this._chain);
            this._chain++;
            // Bom tặng cuối ván: mỗi quả nổ một nhịp, chữ khen LEO một bậc mỗi quả (GOOD ->
            // ... -> FANTASTIC), FARMTASTIC để dành chốt cuối (_win -> party).
            if (ph.bonus) this._praise(['good', 'great', 'sweet', 'amazing', 'fantastic'][Math.min(4, ph.bonusK)]);
            else this._praiseChain(this._chain);
        }
        if (moved > 0) RMSound.playDrop();

        this._syncOverlays();
        this._refreshHud();

        /**
         * Thời lượng: nhịp có rơi thì phải chờ hết cú rơi, nhịp chỉ nổ thì ngắn.
         *
         * Cộng thêm maxLag vì các ô ở xa gốc nổ vỡ MUỘN hơn — không cộng thì
         * nhịp sau ập vào giữa lúc đuôi vụ nổ còn đang chạy, _syncAll dọn sạch
         * và nửa cuối cái quét không bao giờ được nhìn thấy. Nhịp có hiệu ứng
         * thì tối thiểu 0.34 giây, đủ để mắt kịp thấy quầng sáng.
         */
        // Nhịp rơi: chờ tới lúc viên CUỐI chạm chỗ + 0.05 cho cú nén kịp hiện (nhún
        // thạch sau đó chạy tiếp, nhịp sau chồng lên cũng không sao — _popOut và cú rơi
        // kế đều đi tiếp từ cỡ đang dở). Nhịp ăn bộ ba thường: viên còn nén lấy đà nên
        // 0.22 thay cho 0.18, đủ thấy cái bung trước khi viên trên đổ xuống.
        var calmRm = hasRm && !origin && !sweep;
        var dur = moved > 0 ? Math.max(0.2, fallEnd + 0.05) : (hasRm ? (calmRm ? 0.22 : 0.18) : 0.10);
        dur += maxLag;
        if (ph.fx.length && dur < 0.34) dur = 0.34;
        // Bom tặng: nổ dồn nhịp, quả sau tới nhanh hơn quả trước (0,30 -> 0,18 s) — tiếng
        // ăn cao dần (playMatch theo _chain) + chữ leo bậc = cao trào.
        if (ph.bonus) dur = Math.max(0.18, 0.30 - 0.02 * ph.bonusK);
        return dur;
    },

    // ── hiệu ứng vật đặc biệt trên bàn ──────────────────────────────

    /**
     * Màu mảnh vụn của một vật. Bản gốc cho mảnh mang MÀU CỦA THỨ VỪA VỠ — ô cỏ
     * ra mảnh xanh lá, viên ngọc hồng ra mảnh hồng. Mảnh trắng tất thì vụ nổ nào
     * cũng giống vụ nổ nào và mất hẳn cảm giác "vừa phá đúng cái mình nhắm".
     */
    _debrisColor: function (it) {
        if (!it) return cc.color(238, 232, 214);
        if (it.kind === 'color') return RM_DEBRIS_ITEM[it.color] || cc.color(255, 255, 255);
        if (it.kind === 'special') return cc.color(255, 232, 150);
        if (it.color && RM_DEBRIS_ITEM[it.color]) return RM_DEBRIS_ITEM[it.color];
        return RM_DEBRIS_OB[it.ob] || cc.color(214, 196, 166);
    },

    /**
     * Mảnh vụn bay ra rồi RƠI XUỐNG.
     *
     * Mỗi mảnh là một cc.Sprite có sẵn chạy bằng cc.Action: bắn lên theo đường
     * cong (easeOut lên, easeIn xuống) và tự xoay. KHÔNG có DrawNode nào bị
     * clear() rồi vẽ lại mỗi khung — đó là đường thẳng tới SIGSEGV trên JSB
     * (bẫy 4 ở đầu file), và một vụ nổ TNT là 50 mảnh cùng lúc.
     */
    _spawnDebris: function (x, y, count, color, lag) {
        var L = this._L;
        for (var i = 0; i < count; i++) {
            var tw = L.cell * (0.15 + Math.random() * 0.15);
            // Mảnh vỡ THẬT của bản gốc (rm_fx_chunk1..3) thay cho đĩa tròn mềm.
            // Đĩa tròn nhuộm màu gỗ ra mấy đốm nâu đục nằm chình ình trên nền
            // gỗ cam — nhìn như vết bùn chứ không ra "vừa có thứ gì vỡ".
            // rm_fx_chunk là mảnh có góc cạnh nên xoay lên là ra ngay cảm giác
            // vật chất văng. Chỉ đổi HÌNH, quỹ đạo giữ nguyên.
            var sp = RMAssets.chunk(1 + (i % 3), tw, color)
                  || RMAssets.debris(tw, color);
            if (!sp) return;
            sp.setPosition(x, y);
            sp.setOpacity(0);
            this._fxLayer.addChild(sp);
            var a = Math.random() * Math.PI * 2;
            var dx = Math.cos(a) * L.cell * (0.45 + Math.random() * 0.85);
            var up = L.cell * (0.35 + Math.random() * 0.55);
            sp.runAction(cc.sequence(
                cc.delayTime(lag || 0),
                cc.fadeIn(0.02),
                cc.spawn(
                    cc.sequence(
                        cc.moveBy(0.15, dx * 0.62, up).easing(cc.easeOut(2)),
                        cc.moveBy(0.27, dx * 0.38, -(up + L.cell * 1.15)).easing(cc.easeIn(2))),
                    cc.rotateBy(0.42, (Math.random() < 0.5 ? -300 : 300)),
                    cc.sequence(cc.delayTime(0.26), cc.fadeOut(0.16))),
                cc.removeSelf()));
        }
    },

    // ══ HIỆU ỨNG "ĐÃ" (anh 02/11: "nghiên cứu làm effect để chơi game đã hơn, wow hơn") ══
    //
    // Mảnh nào cũng từ tờ Codex rm_b2_fx (RMAssets.fx2). Toàn sprite + cc.Action tạo
    // và chạy NGAY trong cùng khung (action tạo sẵn rồi hoãn runAction là bị JSB nhả,
    // chết câm), không DrawNode nào.

    /** Nước ép: vệt loang theo màu quả phồng ra rồi tan + `drops` giọt văng vòng cung. */
    _fxSplat: function (x, y, col, lag, drops) {
        var L = this._L, layer = this._fxLayer;
        // Vệt loang nằm DƯỚI quả (_fxUnder), nhỏ hơn ô bên cạnh một chút và đọng lại lâu
        // hơn rồi mới tan: thành vết nước ép trên mặt gỗ, viên mới rơi đè lên.
        var sp = RMAssets.fx2('splat', L.cell * 1.0);
        if (!sp) return;
        var s = sp.getScale();
        sp.setColor(col);
        sp.setPosition(x, y);
        sp.setRotation(Math.random() * 360);
        sp.setScale(s * 0.3);
        sp.setOpacity(170);
        sp.setVisible(false);
        (this._fxUnder || layer).addChild(sp, 0);
        sp.runAction(cc.sequence(cc.delayTime(lag), cc.show(),
            cc.scaleTo(0.08, s).easing(cc.easeOut(2.5)),
            cc.delayTime(0.10),
            cc.spawn(cc.scaleTo(0.40, s * 1.08), cc.fadeOut(0.40)),
            cc.removeSelf()));
        for (var i = 0; i < drops; i++) {
            var d = RMAssets.fx2('drop', L.cell * (0.16 + Math.random() * 0.12));
            d.setColor(col);
            d.setPosition(x, y);
            d.setVisible(false);
            layer.addChild(d, 1);
            var a = Math.random() * Math.PI * 2, dist = L.cell * (0.6 + Math.random() * 0.6);
            d.runAction(cc.sequence(cc.delayTime(lag), cc.show(),
                cc.spawn(cc.jumpBy(0.44, cc.p(Math.cos(a) * dist, Math.sin(a) * dist * 0.5 - L.cell * 0.6),
                                   L.cell * (0.45 + Math.random() * 0.3), 1),
                         cc.sequence(cc.delayTime(0.28), cc.fadeOut(0.16))),
                cc.removeSelf()));
        }
    },

    /** Xin `n` hạt trang trí từ ngân sách nhịp; trả số được cấp (0 khi đã cạn). Ngoài nhịp: không trần. */
    _fxTake: function (n) {
        if (this._fxLeft == null) return n;
        var k = Math.max(0, Math.min(n, this._fxLeft));
        this._fxLeft -= k;
        return k;
    },

    /**
     * Gọi fn.call(this, arg) sau `t` giây, GOM theo 1/30 s: ô bung cùng lúc dùng chung một
     * lịch. Dưới 2/60 s thì chạy luôn. Không dựng action sẵn rồi hoãn (bẫy JSB) — hàm dựng
     * hạt chạy ĐÚNG khung đó, tạo xong là runAction luôn.
     */
    _fxLater: function (t, fn, arg) {
        if (t < 0.034) { fn.call(this, arg); return; }
        var key = Math.round(t * 30);
        var b = this._fxBuckets && this._fxBuckets[key];
        if (!b) {
            b = [];
            if (this._fxBuckets) this._fxBuckets[key] = b;
            var self = this;
            this.scheduleOnce(function () {
                if (self._leaving) return;
                for (var i = 0; i < b.length; i++) b[i].fn.call(self, b[i].arg);
            }, key / 30);
        }
        b.push({ fn: fn, arg: arg });
    },

    /** Dựng hạt của MỘT ô vỡ theo kế hoạch đã xin ngân sách (xem vòng xoá ở _playPhase). */
    _cellFx: function (q) {
        var L = this._L;
        if (q.deb) this._spawnDebris(q.x, q.y, q.deb, q.col, 0);
        if (q.pop) this._popAt(q.x, q.y, L.cell * 1.1, 0);
        if (q.splat) this._fxSplat(q.x, q.y, q.col, 0, q.drops);
        if (q.straw) this._fxStraw(q.x, q.y, q.straw, 0);
        if (q.ring) this._fxRing(q.x, q.y, q.col, 0);
        if (q.stars) this._fxStars(q.x, q.y, q.stars, L.cell * 0.8, 0, this._fxLayer, 3, true);
    },

    /**
     * Viên VỠ (anh 02/11 "ăn rơi mượt mà, đẹp, wow hơn").
     *
     * Bộ ba thường (`calm`): nén 0.84 lấy đà → bung 1.26 kèm LOÉ TRẮNG (bản sao cộng
     * sáng của chính hình quả, chồng lên rồi tắt) → co xoáy + mờ. Vỡ vì nổ / quét:
     * bung ngay, không nén, cho khớp nhịp mũi tên / sóng nổ.
     *
     * Node được nhấc khỏi khung cắt lên _fxLayer: viên hàng trên cùng bung to không bị
     * mép xén, và viên đang vỡ nổi trên các viên quanh nó. Đã xoá khỏi _nodes nên không
     * còn ai giữ nó; retain/release kẹp đúng một lệnh gỡ-gắn trong cùng khung.
     */
    _popOut: function (n, it, lag, calm) {
        var L = this._L;
        if (this._itemClip) {
            n.retain();
            n.removeFromParent(false);
            this._fxLayer.addChild(n, 1);
            n.release();
        }
        n.stopAllActions();
        var fl = null;
        if (this._fxLeft == null || this._fxLeft > 0) {
            if (it.kind === 'color') fl = RMAssets.item(it.color, L.cell * RM_ITEM_BOX);
            else if (it.kind === 'special') fl = RMAssets.special(it.sp, L.cell * 0.96);
        }
        if (fl && fl.setBlendFunc && this._fxTake(1)) {
            fl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            fl.setOpacity(0);
            n.addChild(fl, 2);
            fl.runAction(cc.sequence(cc.delayTime(lag + (calm ? 0.05 : 0)),
                cc.fadeTo(0.04, 210), cc.fadeTo(0.16, 0)));
        }
        var spin = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 12);
        var steps = [cc.delayTime(lag)];
        if (calm) steps.push(cc.scaleTo(0.06, 0.84).easing(cc.easeSineOut()));
        steps.push(cc.scaleTo(0.07, 1.26).easing(cc.easeOut(2)));
        steps.push(cc.spawn(cc.scaleTo(0.15, 0.12).easing(cc.easeIn(2)),
                            cc.rotateBy(0.15, spin), cc.fadeOut(0.15)));
        steps.push(cc.removeSelf());
        n.runAction(cc.sequence(steps));
    },

    /** Vòng sóng sáng loang ra từ ô vỡ, nhuộm theo màu quả cho sáng hơn một bậc. */
    _fxRing: function (x, y, col, lag) {
        var L = this._L;
        var rg = RMAssets.fx2('ring', L.cell * 1.5);
        if (!rg) return;
        var s = rg.getScale();
        // CỘNG SÁNG: vòng nhuộm nhạt vẽ alpha thường thì chìm hẳn trên mặt gỗ cam sáng
        // (soi chậm 0,3x trên BlueStacks không thấy vòng nào). Cộng sáng thì nó loé lên.
        rg.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        rg.setColor(cc.color(Math.min(255, col.r + 60), Math.min(255, col.g + 60), Math.min(255, col.b + 60)));
        rg.setPosition(x, y);
        rg.setScale(s * 0.35);
        rg.setOpacity(200);
        rg.setVisible(false);
        this._fxLayer.addChild(rg, 0);
        rg.runAction(cc.sequence(cc.delayTime(lag), cc.show(),
            cc.spawn(cc.scaleTo(0.30, s).easing(cc.easeOut(2.4)),
                     cc.sequence(cc.delayTime(0.08), cc.fadeOut(0.22))),
            cc.removeSelf()));
    },

    /**
     * Cú TIẾP ĐẤT kiểu thạch: nện bẹt 1.16/0.84 → bật cao 0.95/1.06 → lắc 1.02/0.98 → đứng.
     * Trả mảng action MỚI mỗi lần gọi (action không dùng chung giữa hai node được).
     * Chỉ đổi cỡ, không đổi chỗ: viên hàng trên cùng không bao giờ nảy ra ngoài mép (#497).
     */
    _jellyLand: function () {
        return [cc.scaleTo(0.05, 1.16, 0.84).easing(cc.easeOut(2)),
                cc.scaleTo(0.08, 0.95, 1.06).easing(cc.easeSineInOut()),
                cc.scaleTo(0.07, 1.02, 0.98).easing(cc.easeSineInOut()),
                cc.scaleTo(0.06, 1.0, 1.0)];
    },

    /**
     * Chạy các cú RƠI của một nhịp; trả về lúc viên cuối cùng chạm chỗ (giây).
     *
     * • Thời gian theo √quãng rơi (RM_FALL_T0 + TK·√ô): rơi 1 ô 0.16s, 4 ô 0.22s, 9 ô
     *   0.28s. Bản trước cố định 0.20-0.22s cho mọi quãng: rơi một ô thì lừ đừ, rơi cả
     *   cột thì vút như bị bắn.
     * • Cùng một cột: viên dưới đi trước, mỗi viên trên trễ RM_FALL_STAG — cả cột đổ như
     *   chuỗi hạt chứ không trôi xuống thành một khối như thang máy.
     * • Đang rơi thì GIÃN dọc (0.94/1.07, nhanh dần theo trọng lực) rồi tiếp đất kiểu thạch.
     */
    _runFalls: function (falls) {
        var L = this._L, byCol = {}, k, f, end = 0;
        for (k = 0; k < falls.length; k++) {
            f = falls[k];
            if (!byCol[f.col]) byCol[f.col] = [];
            byCol[f.col].push(f);
        }
        for (var c in byCol) {
            if (!byCol.hasOwnProperty(c)) continue;
            var arr = byCol[c];
            arr.sort(function (a, b) { return a.y - b.y; });
            for (k = 0; k < arr.length; k++) {
                f = arr[k];
                var cells = Math.max(0.3, (f.sy - f.y) / L.cell);
                var t = RM_FALL_T0 + RM_FALL_TK * Math.sqrt(cells);
                var d = Math.min(RM_FALL_STAG_MAX, k * RM_FALL_STAG);
                f.n.runAction(cc.sequence([
                    cc.delayTime(d),
                    cc.spawn(cc.moveTo(t, cc.p(f.x, f.y)).easing(cc.easeIn(1.8)),
                             cc.scaleTo(t, 0.94, 1.07).easing(cc.easeIn(2)))]
                    .concat(this._jellyLand())));
                this._maskFall(f.n, f.sy, f.y, t, 1.8, d);
                if (d + t > end) end = d + t;
            }
        }
        return end;
    },

    /** Kiện rơm vỡ: `n` chùm rơm tung lên, xoay, rơi xuống rồi tan. */
    _fxStraw: function (x, y, n, lag) {
        var L = this._L, layer = this._fxLayer;
        for (var i = 0; i < n; i++) {
            var st = RMAssets.fx2('straw', L.cell * (0.55 + Math.random() * 0.3));
            if (!st) return;
            st.setPosition(x, y);
            st.setRotation(Math.random() * 360);
            st.setVisible(false);
            layer.addChild(st, 2);
            var dx = (Math.random() - 0.5) * L.cell * 2.4;
            st.runAction(cc.sequence(cc.delayTime(lag), cc.show(),
                cc.spawn(cc.jumpBy(0.55, cc.p(dx, -L.cell * (0.5 + Math.random() * 0.6)),
                                   L.cell * (0.8 + Math.random() * 0.6), 1),
                         cc.rotateBy(0.55, (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 200)),
                         cc.sequence(cc.delayTime(0.32), cc.fadeOut(0.23))),
                cc.removeSelf()));
        }
    },

    /** Quầng sáng ấm phồng ra rồi tắt (đồ mới ra đời, chữ khen, vật tới tấm Target). */
    _fxGlow: function (x, y, size, lag, host, col) {
        var g = RMAssets.fx2('glow', size);
        if (!g) return;
        var s = g.getScale();
        g.setColor(col || cc.color(255, 236, 170));
        g.setPosition(x, y);
        g.setScale(s * 0.4);
        g.setOpacity(230);
        g.setVisible(false);
        (host || this._fxLayer).addChild(g, 0);
        g.runAction(cc.sequence(cc.delayTime(lag || 0), cc.show(),
            cc.scaleTo(0.12, s).easing(cc.easeOut(2)),
            cc.spawn(cc.scaleTo(0.30, s * 1.2), cc.fadeOut(0.30)),
            cc.removeSelf()));
    },

    /** Chùm `n` sao lấp lánh toả ra quanh (x, y), mỗi sao xoay + nhỏ dần. `glow`: vẽ cộng sáng. */
    _fxStars: function (x, y, n, dist, lag, host, z, glow) {
        var L = this._L;
        for (var i = 0; i < n; i++) {
            var st = RMAssets.fx2('sparkle', L.cell * (0.45 + Math.random() * 0.3));
            if (!st) return;
            var s = st.getScale();
            var a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
            var dd = dist * (0.7 + Math.random() * 0.5);
            st.setColor(cc.color(255, 246, 200));
            if (glow) st.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            st.setPosition(x, y);
            st.setVisible(false);
            (host || this._fxLayer).addChild(st, z || 3);
            st.runAction(cc.sequence(cc.delayTime(lag || 0), cc.show(),
                cc.spawn(cc.moveBy(0.42, cc.p(Math.cos(a) * dd, Math.sin(a) * dd)).easing(cc.easeOut(2.2)),
                         cc.rotateBy(0.42, 140),
                         cc.sequence(cc.delayTime(0.16), cc.spawn(cc.scaleTo(0.26, s * 0.2), cc.fadeOut(0.26)))),
                cc.removeSelf()));
        }
    },

    /**
     * ══ VẬT THU ĐƯỢC BAY LÊN TẤM TARGET ══
     *
     * Trước đây vật vỡ là số trên tấm Target trừ lặng lẽ — giữa lúc cả bàn nổ không
     * ai kịp thấy mình vừa "ăn" được gì. Giờ mỗi vật (tối đa RM_FLY_MAX một nhịp)
     * bật ra một icon, bay vòng cung lên đúng icon trên tấm, kéo vệt lấp lánh; tới
     * nơi thì tấm nảy, nổ sao, kêu "tách" và số mới trừ. Phần đang bay giữ trong
     * _pend để _refreshHud chưa trừ vội. Nhịp tua nhanh (từ nhịp 20) thì không bay.
     * Trả {loại: true, any: bool} cho các loại đã có vật bay.
     */
    /**
     * ══ SỐ MỤC TIÊU TRỪ THEO NHỊP, KHÔNG THEO MÔ HÌNH ══
     *
     * Mô hình nhảy tới trạng thái CUỐI ngay lúc swap()/activate()/booster trả về; các
     * nhịp chỉ là kịch bản. _refreshHud đọc thẳng mô hình nên số trên tấm Target tụt
     * hết ngay lúc vuốt, rồi vật bắt đầu bay (_pend) lại cộng lên — trên máy thấy 33 ->
     * 29 -> 32 -> 30. Giờ cả phần cộng của kịch bản vào _hidden ngay lúc mô hình nhảy;
     * mỗi nhịp chạy thì rút phần của nó ra (_unhide) — phần bay giữ trong _pend tới khi
     * tới nơi, phần không bay trừ ngay.
     *
     * Chặn trần theo số ĐANG HIỆN: nước ăn vượt mục tiêu (còn 6 mà ăn 10) thì phần vượt
     * không được giấu, không thì số nhảy LÊN.
     */
    _hide: function (phases) {
        var h = this._hidden || (this._hidden = {}), b = this._board, i, g;
        for (i = 0; i < phases.length; i++) {
            var got = phases[i].got || {};
            for (g in got) if (got.hasOwnProperty(g)) h[g] = (h[g] || 0) + got[g];
        }
        var shown = this._shownLeft || {};
        for (i = 0; i < b.goals.length; i++) {
            g = b.goals[i].type;
            if (h[g] === undefined || shown[g] === undefined) continue;
            var base = Math.max(0, b.goals[i].need - b.goals[i].got) + ((this._pend && this._pend[g]) || 0);
            h[g] = Math.max(0, Math.min(h[g], shown[g] - base));
        }
    },

    /** Nhịp `ph` chạy: rút phần của nó khỏi _hidden; trả {loại: số được lộ} cho _goalFly. */
    _unhide: function (ph) {
        var h = this._hidden || (this._hidden = {}), vis = {};
        for (var g in ph.got) {
            if (!ph.got.hasOwnProperty(g)) continue;
            var k = Math.min(ph.got[g], h[g] || 0);
            h[g] = (h[g] || 0) - k;
            vis[g] = k;
        }
        return vis;
    },

    _goalFly: function (ph, lag, vis) {
        var out = { any: false };
        if (!ph.gotAt || !ph.gotAt.length || this._phaseIdx >= 20 || this._bonus) return out;
        var n = 0;
        for (var i = 0; i < ph.gotAt.length && n < RM_FLY_MAX; i++) {
            var a = ph.gotAt[i];
            var recs = this._goalByType[a.t];
            if (!recs || !recs.length || !recs[0].host) continue;
            // Chỉ bay phần nhịp này được "lộ" (vis, đã trừ phần vượt mục tiêu).
            var amt = vis ? Math.min(a.k, vis[a.t] || 0) : a.k;
            if (amt <= 0) continue;
            if (vis) vis[a.t] -= amt;
            this._pend[a.t] = (this._pend[a.t] || 0) + amt;
            this._flyOne({ t: a.t, k: amt, x: a.x, y: a.y, item: a.item }, recs[0], lag + 0.06 + n * 0.05);
            out[a.t] = true;
            out.any = true;
            n++;
        }
        return out;
    },

    _flyOne: function (a, rec, delay) {
        var L = this._L, self = this;
        var p = a.item ? this._itemPos(a.item, a.x, a.y) : this._cellPos(a.x, a.y);
        var s = this.convertToNodeSpace(this._boardRoot.convertToWorldSpace(p));
        var t = this.convertToNodeSpace(rec.host.convertToWorldSpace(cc.p(0, 0)));
        var ic = RMAssets.goalIcon(a.t, L.cell * 0.9);
        if (!ic) { this._flyLand(a, rec, t); return; }
        var h = new cc.Node();
        h.addChild(ic);
        h.setPosition(s);
        h.setVisible(false);
        this.addChild(h, 7);
        var side = (s.x < this._W / 2) ? -1 : 1;
        var c1 = cc.p(s.x + side * L.cell * 1.4, s.y + L.cell * 0.4);
        var c2 = cc.p(t.x + side * L.cell * 0.6, t.y - L.cell * 2.6);
        var dx = t.x - s.x, dy = t.y - s.y;
        var dur = 0.46 + Math.min(0.24, Math.sqrt(dx * dx + dy * dy) / 2600);
        var steps = Math.max(1, Math.floor(dur / 0.045));
        h.runAction(cc.sequence(
            cc.delayTime(delay), cc.show(),
            cc.scaleTo(0.12, 1.25).easing(cc.easeOut(2)),
            cc.spawn(cc.bezierTo(dur, [c1, c2, t]).easing(cc.easeIn(1.6)),
                     cc.scaleTo(dur, 0.6)),
            cc.callFunc(function () { self._flyLand(a, rec, t); }),
            cc.removeSelf()));
        h.runAction(cc.sequence(
            cc.delayTime(delay + 0.12),
            cc.repeat(cc.sequence(cc.delayTime(0.045),
                                  cc.callFunc(function () { self._flyTrail(h.getPosition()); })), steps)));
    },

    _flyTrail: function (pos) {
        var st = RMAssets.fx2('sparkle', 20 + Math.random() * 12);
        if (!st) return;
        var s = st.getScale();
        st.setColor(cc.color(255, 232, 140));
        st.setPosition(pos.x + (Math.random() - 0.5) * 10, pos.y + (Math.random() - 0.5) * 10);
        st.setRotation(Math.random() * 90);
        this.addChild(st, 6);
        st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.30, s * 0.2), cc.fadeOut(0.30)), cc.removeSelf()));
    },

    _flyLand: function (a, rec, t) {
        this._pend[a.t] = Math.max(0, (this._pend[a.t] || 0) - a.k);
        if (rec.host) {
            rec.host.stopAllActions();
            rec.host.setScale(1);
            rec.host.runAction(cc.sequence(cc.scaleTo(0.08, 1.3), cc.scaleTo(0.14, 1.0)));
        }
        this._fxGlow(t.x, t.y, 70, 0, this);
        this._fxStars(t.x, t.y, 5, 34, 0, this, 8);
        var now = Date.now();
        if (!this._lastLand || now - this._lastLand > 70) {
            this._lastLand = now;
            RMSound.playCollect();
            if (a.t === RM_G.COIN) RMSound.playCoin();
        }
        this._refreshHud();
    },

    /**
     * ══ CHỮ KHEN THEO CHUỖI ══
     *
     * Bàn rơi dây chuyền là lúc đã nhất mà trước giờ chỉ có tiếng ăn cao dần. Giờ
     * chuỗi chạm mốc thì chữ Codex bật lên giữa bàn: 3 GOOD! / 4 GREAT! / 5 SWEET! /
     * 6 AMAZING! / 8 FANTASTIC! / 10 FARMTASTIC! (hai cầu sáng nhập nhau và thắng
     * màn cũng FARMTASTIC!). Mỗi lúc một chữ: chữ mới thay chữ cũ.
     */
    _praiseChain: function (c) {
        if (this._bonus) return;      // lượt dư nổ sau khi thắng: chữ FARMTASTIC đã lên rồi
        var W = { 3: 'good', 4: 'great', 5: 'sweet', 6: 'amazing', 8: 'fantastic' };
        if (W[c]) this._praise(W[c]);
        else if (c === 10) this._praiseHero();
    },

    /**
     * Chữ khen 5 MÀU leo bậc (anh 03/11: "các text good, sweet nên khác màu và khi hiện
     * liên tục tạo cao trào wow hơn"). Bậc t = 0..4 (GOOD xanh lá, GREAT xanh trời, SWEET
     * hồng, AMAZING tím, FANTASTIC lửa — Codex words2.png):
     *   • chữ TO dần (70 -> 106 dv), sao nhiều dần, quầng nhuộm đúng màu chữ;
     *   • từ SWEET có vòng sóng màu, từ AMAZING bàn rung + chớp màn;
     *   • chữ trước KHÔNG biến mất cái rụp: bị chữ mới HẤT lên rồi tan — nhìn ra chuỗi
     *     đang chồng lên nhau, leo lên.
     * Bung: phóng vọt 1.18 rồi dội về 1, nghiêng xen kẽ trái / phải theo từng lần.
     */
    _praise: function (word) {
        if (word === 'farmtastic') { this._praiseHero(); return; }
        var L = this._L;
        var t = RM_PRAISE_TIER[word] || 0, col = RM_PRAISE_COL[t];
        this._kingWink();
        this._kickPraise();
        var host = new cc.Node();
        host.setCascadeOpacityEnabled(true);
        host.setPosition(this._W / 2, L.gridY + L.gridH * 0.58);
        this.addChild(host, 6);
        this._praiseNode = host;

        var w = RMAssets.fx2('w_' + word, 70 + 9 * t, true);
        if (!w) return;
        if (w.getContentSize().width * w.getScale() > this._W - 30) {
            w.setScale((this._W - 30) / w.getContentSize().width);
        }
        host.addChild(w, 2);
        this._fxGlow(0, 0, 280 + 30 * t, 0, host, col);
        this._fxStars(0, 0, 6 + 2 * t, 150 + 14 * t, 0.04, host, 3, true);
        if (t >= 2) this._shockRing(0, 0, 300 + 40 * t, col, 0.02, host);
        if (t >= 3) {
            this._shake(L.cell * (0.05 + 0.03 * (t - 3)), 0.22);
            this._screenFlash(36 + 18 * (t - 3));
        }

        var self = this;
        this._praiseTilt = -(this._praiseTilt || 9);
        host.setScale(0.2);
        host.setRotation(this._praiseTilt);
        host.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.18, 1.18).easing(cc.easeOut(2.5)),
                     cc.rotateTo(0.18, 0).easing(cc.easeOut(2))),
            cc.scaleTo(0.10, 1.0).easing(cc.easeSineInOut()),
            cc.delayTime(0.50 + 0.05 * t),
            cc.spawn(cc.moveBy(0.30, cc.p(0, 40)), cc.fadeOut(0.30)),
            cc.callFunc(function () { if (self._praiseNode === host) self._praiseNode = null; }),
            cc.removeSelf()));
    },

    /** Chữ khen đang hiện bị chữ mới HẤT lên rồi tan (thay cho gỡ cái rụp). */
    _kickPraise: function () {
        var old = this._praiseNode;
        this._praiseNode = null;
        if (!old) return;
        old.stopAllActions();
        old.runAction(cc.sequence(
            cc.spawn(cc.moveBy(0.20, cc.p(0, 70)), cc.scaleTo(0.20, old.getScale() * 0.75),
                     cc.fadeOut(0.20)),
            cc.removeSelf()));
    },

    /**
     * FARMTASTIC! — biểu tượng to (anh 03/11 "text farmtastic chưa ấn tượng và đẹp"): chữ
     * cầu vồng + ruy băng + hoa quả (Codex farmtastic.png -> rm_b2_farmtastic). Dành cho
     * chuỗi 10, hai cầu sáng nhập nhau và CHỐT thắng màn. Quầng vàng xoay sau lưng, hai
     * vòng sóng nối đuôi, chùm sao cộng sáng, confetti bắn ra, bàn rung + chớp màn.
     */
    _praiseHero: function () {
        var L = this._L, W = this._W;
        this._kingWink();
        this._kickPraise();
        var host = new cc.Node();
        host.setCascadeOpacityEnabled(true);
        host.setPosition(W / 2, L.gridY + L.gridH * 0.56);
        this.addChild(host, 6);
        this._praiseNode = host;

        var em = RMAssets.loose('rm_b2_farmtastic', Math.min(W - 12, 480));
        if (!em) return;
        var gl = RMAssets.fx2('glow', 560);
        if (gl) {
            gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            gl.setColor(cc.color(255, 214, 110));
            gl.setOpacity(200);
            host.addChild(gl, 0);
            gl.runAction(cc.sequence(cc.delayTime(1.0), cc.fadeOut(0.4)));
        }
        host.addChild(em, 2);
        this._shockRing(0, 0, 520, cc.color(255, 228, 140), 0.02, host);
        this._shockRing(0, 0, 680, cc.color(255, 255, 255), 0.12, host);
        this._fxStars(0, 0, 16, 240, 0.05, host, 3, true);
        this._heroConfetti(host);
        this._shake(L.cell * 0.18, 0.30);
        this._screenFlash(80);

        var self = this;
        host.setScale(0.1);
        host.setRotation(-6);
        host.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.24, 1.14).easing(cc.easeOut(2.5)),
                     cc.rotateTo(0.24, 0).easing(cc.easeOut(2))),
            cc.scaleTo(0.12, 0.97).easing(cc.easeSineInOut()),
            cc.scaleTo(0.10, 1.0).easing(cc.easeSineInOut()),
            cc.rotateTo(0.14, 2.5), cc.rotateTo(0.14, -2.5), cc.rotateTo(0.12, 0),
            cc.delayTime(0.65),
            cc.spawn(cc.scaleTo(0.30, 1.08), cc.fadeOut(0.30)),
            cc.callFunc(function () { if (self._praiseNode === host) self._praiseNode = null; }),
            cc.removeSelf()));
    },

    /** 18 mảnh confetti / cánh hoa bắn tung ra từ sau biểu tượng FARMTASTIC rồi rơi. */
    _heroConfetti: function (host) {
        var kinds = ['conf0', 'conf1', 'conf2', 'petal', 'leaf', 'conf0'];
        for (var i = 0; i < 18; i++) {
            var nm = kinds[i % kinds.length];
            var sp = RMAssets.fx2(nm, nm === 'conf0' || nm === 'conf1' || nm === 'conf2' ? 20 : 26);
            if (!sp) return;
            var a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
            var d = 170 + Math.random() * 90;
            sp.setRotation(Math.random() * 360);
            host.addChild(sp, 1);
            sp.runAction(cc.sequence(
                cc.spawn(cc.jumpBy(1.0, cc.p(Math.cos(a) * d, Math.sin(a) * d * 0.6 - 120), 70 + Math.random() * 60, 1),
                         cc.rotateBy(1.0, (Math.random() < 0.5 ? -1 : 1) * 360),
                         cc.sequence(cc.delayTime(0.6), cc.fadeOut(0.4))),
                cc.removeSelf()));
        }
    },

    /** Thắng màn: mưa confetti + cánh hướng dương + lá rơi lượn khắp màn. */
    _winParty: function () {
        var W = this._W, H = this._H;
        var kinds = ['conf0', 'conf1', 'conf2', 'conf0', 'conf1', 'conf2', 'petal', 'petal', 'leaf'];
        for (var i = 0; i < 46; i++) {
            var nm = kinds[i % kinds.length];
            var sp = RMAssets.fx2(nm, nm === 'leaf' ? 26 : (nm === 'petal' ? 24 : 18 + Math.random() * 8));
            if (!sp) return;
            var x = Math.random() * W, y = H + 20 + Math.random() * 260;
            var ex = x + (Math.random() - 0.5) * 160, ey = -40;
            var sw = 60 + Math.random() * 70;
            var dur = 1.8 + Math.random() * 1.1;
            sp.setPosition(x, y);
            sp.setRotation(Math.random() * 360);
            this.addChild(sp, 11);
            sp.runAction(cc.sequence(
                cc.delayTime(Math.random() * 0.5),
                cc.spawn(cc.bezierTo(dur, [cc.p(x + sw, y - (y - ey) * 0.33),
                                           cc.p(ex - sw, y - (y - ey) * 0.66), cc.p(ex, ey)]),
                         cc.rotateBy(dur, (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 300))),
                cc.removeSelf()));
        }
    },

    /**
     * RUNG BÀN CỜ. Chỉ `_boardRoot` rung, không rung cả layer.
     *
     * Rung cả layer thì thanh Target/Moves và hàng booster rung theo (bản gốc
     * không làm thế), và tệ hơn: toạ độ chạm mà _cellAt tính lại lệch đúng bằng
     * độ rung, nên chạm giữa lúc rung là bắt nhầm ô. _boardRoot chỉ chứa lưới,
     * viên và lớp hiệu ứng — dời nó không đụng gì tới phép tính ô.
     *
     * Dựng bằng một chuỗi cc.moveTo giảm dần rồi CHỐT về đúng (0,0). Không dùng
     * cc.moveBy cộng dồn: lỡ một nhịp bị nuốt là bàn cờ lệch vĩnh viễn.
     */
    _shake: function (mag, dur) {
        var root = this._boardRoot;
        if (!root || !mag) return;
        root.stopAllActions();
        var steps = [], n = 6;
        for (var i = 0; i < n; i++) {
            var f = mag * (1 - i / n);
            steps.push(cc.moveTo(dur / n, cc.p((Math.random() * 2 - 1) * f,
                                               (Math.random() * 2 - 1) * f)));
        }
        steps.push(cc.moveTo(0.05, cc.p(0, 0)));
        root.runAction(cc.sequence(steps));

        // Nền trại rung theo NHẸ hơn (40%) — cả cảnh dội chứ không chỉ cái bàn. Nền
        // chỉ để nhìn (không dính phép tính ô); _buildBg đã chừa lề 3% nên không hở mép.
        var bg = this._bg;
        if (bg) {
            var bx = this._W / 2, by = this._H / 2, bs = [];
            bg.stopAllActions();
            for (var j = 0; j < n; j++) {
                var g = mag * 0.4 * (1 - j / n);
                bs.push(cc.moveTo(dur / n, cc.p(bx + (Math.random() * 2 - 1) * g,
                                                by + (Math.random() * 2 - 1) * g)));
            }
            bs.push(cc.moveTo(0.05, cc.p(bx, by)));
            bg.runAction(cc.sequence(bs));
        }
    },

    /** Chớp sáng cả màn (TNT, hai cầu sáng nhập nhau): lên `a`/255 rồi tắt trong 0,27 s. */
    _screenFlash: function (a) {
        var fl = new cc.LayerColor(cc.color(255, 248, 225), this._W, this._H);
        fl.setOpacity(0);
        this.addChild(fl, 9);
        fl.runAction(cc.sequence(cc.fadeTo(0.05, a), cc.fadeOut(0.22), cc.removeSelf()));
    },

    /**
     * Tên lửa phóng: VỆT SÁNG (tấm 'beam' Codex, cộng sáng, vàng ấm) QUÉT dọc hàng /
     * cột — nở từ bệ phóng ra cả đường trong 0,30 s đúng nhịp hai quả bay, rồi mỏng
     * dần và tắt; sao rắc dọc đường đúng lúc tên lửa đi qua.
     */
    _fxBeam: function (x, y, horiz, len) {
        var L = this._L, b = this._board, i;
        var bm = RMAssets.fx2('beam', 0);
        if (!bm) return;
        var cs = bm.getContentSize();
        var c0 = this._cellPos(0, 0), c1 = this._cellPos(b.w - 1, b.h - 1);
        var mx = horiz ? (c0.x + c1.x) / 2 : x, my = horiz ? y : (c0.y + c1.y) / 2;
        var sx = (horiz ? b.w : b.h) * L.cell * 1.25 / cs.width, sy = L.cell * 1.15 / cs.height;
        bm.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        bm.setColor(cc.color(255, 236, 170));
        bm.setRotation(horiz ? 0 : 90);
        bm.setPosition(x, y);
        bm.setScaleX(sx * 0.05);
        bm.setScaleY(sy);
        this._fxLayer.addChild(bm, 4);
        bm.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.30, sx, sy).easing(cc.easeOut(1.6)),
                     cc.moveTo(0.30, cc.p(mx, my)).easing(cc.easeOut(1.6))),
            cc.spawn(cc.scaleTo(0.28, sx, sy * 0.25), cc.fadeOut(0.28)),
            cc.removeSelf()));
        var n = horiz ? b.w : b.h;
        for (i = 0; i < n; i++) {
            if (Math.random() < 0.4) continue;
            var q = horiz ? this._cellPos(i, 0) : this._cellPos(0, i);
            var px = horiz ? q.x : x, py = horiz ? y : q.y;
            var d = Math.abs(horiz ? px - x : py - y);
            var st = RMAssets.fx2('sparkle', L.cell * (0.5 + Math.random() * 0.3));
            if (!st) break;
            var s = st.getScale();
            st.setColor(cc.color(255, 246, 200));
            st.setPosition(px + (Math.random() - 0.5) * L.cell * 0.4, py + (Math.random() - 0.5) * L.cell * 0.4);
            st.setVisible(false);
            this._fxLayer.addChild(st, 5);
            st.runAction(cc.sequence(cc.delayTime(Math.min(0.30, 0.30 * d / Math.max(1, len))), cc.show(),
                cc.spawn(cc.rotateBy(0.36, 120),
                         cc.sequence(cc.delayTime(0.12), cc.spawn(cc.scaleTo(0.24, s * 0.2), cc.fadeOut(0.24)))),
                cc.removeSelf()));
        }
    },

    /**
     * Còn ≤ RM_LOW_MOVES lượt: ruột số lượt nhấp nháy ĐỎ, quầng đỏ phập phồng sau số.
     * Gọi mỗi lần _refreshHud; chỉ làm việc khi trạng thái đổi.
     */
    _lowMoves: function (on) {
        on = !!on;
        if (on === !!this._lowOn || !this._movesLbl) return;
        this._lowOn = on;
        var fill = this._movesLbl.__subs[this._movesLbl.__subs.length - 1];
        fill.stopAllActions();
        if (!this._lowGlow) {
            this._lowGlow = RMAssets.fx2('glow', 112);
            if (this._lowGlow) {
                this._lowGlow.setColor(cc.color(255, 60, 40));
                this._lowGlow.setPosition(this._movesLbl.getPosition());
                this._lowGlow.setVisible(false);
                this._movesHost.addChild(this._lowGlow, 1);
            }
        }
        var g = this._lowGlow;
        if (on) {
            fill.runAction(cc.repeatForever(cc.sequence(
                cc.tintTo(0.32, 236, 44, 32), cc.tintTo(0.32, 140, 18, 18))));
            if (g) {
                g.stopAllActions();
                g.setOpacity(0);
                g.setVisible(true);
                g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.32, 170), cc.fadeTo(0.32, 30))));
            }
        } else {
            fill.setColor(this._movesNavy || cc.color(20, 52, 112));
            if (g) { g.stopAllActions(); g.setVisible(false); }
        }
    },

    /**
     * Chữ khen bật lên thì ông trên vòng chân dung NHÁY MẮT + giơ NGÓN CÁI (Codex
     * b2_wink, tools/km_board.py: cùng khung với rm_b2_portrait nên chồng khít).
     */
    _kingWink: function () {
        var kn = this._kingNode;
        if (!kn) return;
        if (!this._winkSp) {
            var cs = kn.getContentSize();
            this._kingS = kn.getScale();
            this._winkSp = RMAssets.loose('rm_b2_portrait_wink', 0);
            this._winkSp.setPosition(cs.width / 2, cs.height / 2);
            this._winkSp.setOpacity(0);
            kn.addChild(this._winkSp, 1);
            this._thumbSp = RMAssets.loose('rm_b2_thumb', 0);
            this._thumbSp.setAnchorPoint(cc.p(0.5, 0.3));
            // mép phải vòng, ngang tâm vòng (chừa viên LEVEL + xu bên dưới)
            this._thumbSp.setPosition(cs.width * 0.86, cs.height * (RM_B2.hud.ring.ay - 0.04));
            this._thumbSp.setVisible(false);
            kn.addChild(this._thumbSp, 2);
        }
        var w = this._winkSp, th = this._thumbSp, s0 = this._kingS;
        w.stopAllActions();
        w.runAction(cc.sequence(cc.fadeIn(0.06), cc.delayTime(1.0), cc.fadeOut(0.12)));
        th.stopAllActions();
        th.setOpacity(255);
        th.setScale(0.2);
        th.setRotation(-30);
        th.setVisible(true);
        th.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.22, 1.0).easing(cc.easeBackOut()), cc.rotateTo(0.22, 0)),
            cc.rotateTo(0.10, 10), cc.rotateTo(0.10, -6), cc.rotateTo(0.08, 0),
            cc.delayTime(0.45),
            cc.spawn(cc.scaleTo(0.14, 0.3), cc.fadeOut(0.14)),
            cc.hide()));
        kn.stopAllActions();
        kn.setScale(s0);
        kn.runAction(cc.sequence(cc.scaleTo(0.08, s0 * 1.08), cc.scaleTo(0.14, s0)));
    },

    /**
     * ══ LƯỢT DƯ LÚC THẮNG THÀNH ĐỒ NỔ (FARM MATCH, anh 02/11) ══
     *
     * Thắng mà còn dư lượt: từng lượt bay từ tấm Moves xuống một viên ngẫu nhiên, viên
     * đó hoá tên lửa / TNT (số lượt trừ dần, mỗi lượt +RM_COIN_STAR xu bay vào ví); bay
     * hết thì nổ CẢ LOẠT trong một nhịp, bàn rơi như thường, xong mới ăn mừng + hộp kết
     * quả (`done`). Xu đã cộng vào hồ sơ từ winLevel — ở đây chỉ cho ví ĐẾM LÊN theo
     * từng tia. Nhiều nhất RM_BONUS_MAX tia; dư hơn thì mỗi tia gánh vài lượt. Bàn không
     * còn viên màu nào thì xu bay thẳng từ tấm Moves vào ví.
     */
    _winBonus: function (left, coins, done) {
        var self = this, b = this._board;
        this._bonus = true;
        var list = b.bonusPlace(Math.min(left, RM_BONUS_MAX));
        var steps = list.length || Math.min(left, 5);
        this._coinShown = Math.max(0, RMProfile.coins() - coins);
        this._coinTxt = null;
        this._refreshCoins();
        var from = this.convertToNodeSpace(this._movesLbl.convertToWorldSpace(cc.p(0, 0)));
        var T0 = 0.7, GAP = 0.16, FLY = 0.36;
        for (var i = 0; i < steps; i++) {
            var share = Math.floor(left / steps) + (i < left % steps ? 1 : 0);
            this._bonusStep(list[i] || null, share, from, T0 + i * GAP, FLY);
        }
        var fire = function () {
            var phases = list.length ? b.bonusFire(list) : null;
            var fin = function () {
                self._coinShown = null;
                self._coinTxt = null;
                self._refreshCoins();
                done();
            };
            if (phases && phases.length) {
                cc.log('RM: luot du ' + left + ' -> ' + list.length + ' do no');
                self._bonusEnd = fin;
                self._chain = 0;
                self._runPhases(phases, 0);
            } else {
                fin();
            }
        };
        this.runAction(cc.sequence(cc.delayTime(T0 + (steps - 1) * GAP + FLY + 0.3), cc.callFunc(fire)));
    },

    /** Một tia lượt dư: trừ `share` lượt, bay tới ô `f` (null = không có ô), đổi hình + xu. */
    _bonusStep: function (f, share, from, delay, fly) {
        var self = this, b = this._board;
        var to = f ? this.convertToNodeSpace(this._boardRoot.convertToWorldSpace(
                         this._itemPos(f.item, f.x, f.y))) : null;
        var launch = function () {
            b.moves = Math.max(0, b.moves - share);
            self._refreshHud();
            self._movesLbl.stopAllActions();
            self._movesLbl.setScale(1);
            self._movesLbl.runAction(cc.sequence(cc.scaleTo(0.08, 1.3), cc.scaleTo(0.12, 1.0)));
            RMSound.playTap();
        };
        var land = function () {
            if (f) self._bonusSwap(f);
            self._bonusCoin(to || from, share);
        };
        var h = new cc.Node();
        h.setPosition(from);
        h.setVisible(false);
        this.addChild(h, 7);
        if (!to) {
            h.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(launch), cc.callFunc(land), cc.removeSelf()));
            return;
        }
        var g = RMAssets.fx2('glow', 58);
        if (g) { g.setColor(cc.color(255, 228, 130)); h.addChild(g, 0); }
        var st = RMAssets.fx2('sparkle', 40);
        if (st) { h.addChild(st, 1); st.runAction(cc.repeatForever(cc.rotateBy(0.4, 180))); }
        var side = (to.x < from.x) ? -1 : 1;
        var c1 = cc.p(from.x + side * 40, from.y + 70);
        var c2 = cc.p(to.x, to.y + 150);
        var n = Math.max(1, Math.floor(fly / 0.045));
        h.runAction(cc.sequence(
            cc.delayTime(delay), cc.callFunc(launch), cc.show(),
            cc.bezierTo(fly, [c1, c2, to]).easing(cc.easeIn(1.4)),
            cc.callFunc(land), cc.removeSelf()));
        h.runAction(cc.sequence(cc.delayTime(delay),
            cc.repeat(cc.sequence(cc.delayTime(0.045),
                                  cc.callFunc(function () { self._flyTrail(h.getPosition()); })), n)));
    },

    /** Tia tới ô: viên màu xẹp đi, đồ nổ (đã nằm sẵn trong mô hình) phồng ra tại chỗ. */
    _bonusSwap: function (f) {
        var L = this._L;
        var on = this._nodes[f.old.id];
        if (on) {
            delete this._nodes[f.old.id];
            on.stopAllActions();
            on.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.12, 0.2), cc.fadeOut(0.12)), cc.removeSelf()));
        }
        if (this._nodes[f.item.id]) return;            // _syncAll đã dựng trước rồi
        var nn = this._makeItemNode(f.item);
        this._itemLayer.addChild(nn);
        this._nodes[f.item.id] = nn;
        var to = this._itemPos(f.item, f.x, f.y);
        nn.setPosition(to.x, to.y);
        nn.setScale(0.2);
        nn.runAction(cc.sequence(cc.scaleTo(0.14, 1.22).easing(cc.easeOut(2)), cc.scaleTo(0.08, 1.0)));
        this._fxGlow(to.x, to.y, L.cell * 2.0, 0, this._fxLayer);
        this._fxStars(to.x, to.y, 5, L.cell * 0.8, 0, this._fxLayer);
        RMSound.playCollect();
    },

    /** Xu của một tia bay từ `p` (toạ độ layer) vào đồng xu trên viên LEVEL; tới nơi ví +. */
    _bonusCoin: function (p, share) {
        var self = this, ic = this._coinIcon;
        var add = function () {
            if (self._coinShown != null) {
                self._coinShown += share * RM_COIN_STAR;
                self._refreshCoins();
            }
            if (ic) {
                if (self._coinIconS === undefined) self._coinIconS = ic.getScale();
                var s0 = self._coinIconS;
                ic.stopAllActions();
                ic.setScale(s0);
                ic.runAction(cc.sequence(cc.scaleTo(0.07, s0 * 1.4), cc.scaleTo(0.12, s0)));
            }
            var now = Date.now();
            if (!self._lastCoinSnd || now - self._lastCoinSnd > 70) {
                self._lastCoinSnd = now;
                RMSound.playCoin();
            }
        };
        var co = RMAssets.fx2('coin', 30);
        if (!co || !ic) { add(); return; }
        var t = this.convertToNodeSpace(ic.convertToWorldSpace(
                    cc.p(ic.getContentSize().width / 2, ic.getContentSize().height / 2)));
        var s = co.getScale();
        co.setPosition(p);
        this.addChild(co, 8);
        var c1 = cc.p(p.x + (t.x - p.x) * 0.25 + 50, p.y + 90);
        var c2 = cc.p(t.x, t.y - 100);
        co.runAction(cc.sequence(
            cc.scaleTo(0.10, s * 1.3),
            cc.spawn(cc.bezierTo(0.5, [c1, c2, t]).easing(cc.easeIn(1.5)), cc.scaleTo(0.5, s * 0.8)),
            cc.callFunc(add),
            cc.removeSelf()));
    },

    /**
     * Loé sáng nhỏ đúng chỗ một ô vỡ.
     *
     * Hai lớp: quầng mềm rm_fx_flare làm nền, ngôi sao bốn cánh rm_fx_sparkle
     * nằm đè lên cho cái chớp có HÌNH. Hàm này bắn cho TỪNG ô nên chỉ được phép
     * hai sprite — quả cầu quét sạch một màu có thể gọi nó hai chục lần một nhịp.
     */
    _popAt: function (x, y, size, lag) {
        var fl = RMAssets.fx('flare', size, cc.color(255, 250, 220));
        if (!fl) return;
        var host = new cc.Node();
        host.setPosition(x, y);
        host.setScale(0.3);
        host.setOpacity(0);
        host.setCascadeOpacityEnabled(true);
        host.addChild(fl, 0);
        var st = RMAssets.fx('sparkle', size * 0.85, cc.color(255, 255, 255));
        if (st) {
            st.setRotation(Math.random() * 90);
            host.addChild(st, 1);
        }
        this._fxLayer.addChild(host);
        host.runAction(cc.sequence(
            cc.delayTime(lag || 0),
            cc.spawn(cc.scaleTo(0.13, 1.0), cc.fadeIn(0.05)),
            cc.spawn(cc.scaleTo(0.16, 1.4), cc.fadeOut(0.16)),
            cc.removeSelf()));
    },

    /**
     * Quầng sáng + chùm tia tại (x,y). Đây là "cái chớp" mà mọi vụ nổ đều có.
     *
     * `rays` tia toả đều quanh tâm. Cả quầng lẫn tia đều là ảnh TRẮNG rút từ
     * bundle gốc (rm_flash / rm_ray) nên nhuộm màu nào cũng được.
     */
    _flashAt: function (x, y, size, rays, color, host) {
        var col = color || cc.color(255, 250, 220);
        var g = new cc.Node();
        g.setPosition(x, y);
        g.setScale(0.28);
        g.setCascadeOpacityEnabled(true);
        (host || this._fxLayer).addChild(g, 5);

        var n = rays || 0, i;
        for (i = 0; i < n; i++) {
            var ry = RMAssets.ray(size * 0.60, col);
            if (!ry) break;
            ry.setRotation(i * (360 / n));
            ry.setOpacity(205);
            g.addChild(ry, 0);
        }
        // Hai lớp quầng chồng nhau vì lý do ghi ở nhánh 'tnt': một lớp rm_flash
        // cộng sáng vẫn quá nhạt khi phóng to quá hai ô.
        var fl = RMAssets.flash(size, col);
        if (fl) g.addChild(fl, 1);
        var fl2 = RMAssets.flash(size * 0.5, col);
        if (fl2) g.addChild(fl2, 2);

        /*
         * Ba lớp mới rút từ bản gốc, xếp từ ngoài vào trong:
         *
         *   rm_fx_burst  chùm tia không đều — cái làm vụ nổ hết "tròn xoe". Nó
         *                XOAY chậm ngược chiều lúc phình ra, nên hai cú nổ liên
         *                tiếp không bao giờ ra đúng một hình.
         *   rm_fx_flare  quầng mềm, trám chỗ trống giữa các tia.
         *   rm_fx_star5  ngôi sao lõi trắng, cái chấm chói ở tâm.
         *
         * Bốn lớp cộng sáng chồng nhau (kể cả hai lớp rm_flash trên) nghe thì
         * nhiều, nhưng ảnh nào cũng nền đen nên phần chồng chỉ CỘNG độ sáng —
         * không có mảng đục nào đè lên bàn cờ.
         */
        var bu = RMAssets.fx('burst', size * 1.15, col);
        if (bu) {
            bu.setOpacity(225);
            bu.setRotation(Math.random() * 360);
            g.addChild(bu, 0);
            bu.runAction(cc.rotateBy(0.34, (Math.random() < 0.5 ? -1 : 1) * 45));
        }
        var glo = RMAssets.fx('flare', size * 0.9, col);
        if (glo) g.addChild(glo, 3);
        var cor = RMAssets.fx('star5', size * 0.62, cc.color(255, 255, 255));
        if (cor) {
            cor.setRotation(Math.random() * 90);
            g.addChild(cor, 4);
        }

        g.runAction(cc.sequence(
            cc.scaleTo(0.12, 1.0).easing(cc.easeOut(2)),
            cc.spawn(cc.scaleTo(0.22, 1.45), cc.fadeOut(0.22)),
            cc.removeSelf()));
        return g;
    },

    /**
     * Vẽ MỘT dấu hiệu ứng của mô hình. Mỗi loại một hình riêng:
     *
     *   rocket  vệt sáng phóng đi HẾT hàng/cột theo đúng chiều mô hình ghi
     *   tnt     sóng nổ lan ra trọn vùng 5x5 + chớp lớn
     *   ball    quầng trắng chói + tia toả đều (quả cầu ăn theo màu)
     *   prop    chong chóng bốc lên
     *   propHit vệt bay từ chong chóng tới đúng ô nó nhắm
     *   ballSweep quả cầu quét sạch một màu — chớp một cái ở TỪNG ô nó nhắm
     *   ballball hai quả cầu chạm nhau: sóng trắng phủ cả bàn
     */
    _drawFx: function (f, origin) {
        if (f.t === 'ballball') this._praiseHero();
        var L = this._L, b = this._board, i, p;

        /**
         * 'ballSweep' KHÔNG có x/y — nó mang `cells`, danh sách mọi ô cùng màu.
         * Vào thẳng _cellPos(undefined, undefined) là ra NaN, và một sprite ở toạ
         * độ NaN thì không hiện mà cũng không báo lỗi. Phải chặn TRƯỚC.
         *
         * `origin` là dấu 'ball' của CÙNG nhịp (chỗ quả cầu nằm) — _playPhase đưa
         * xuống. Có nó thì bắn được TIA SÁNG từ quả cầu tới từng ô cùng màu,
         * đúng như bản gốc; không có thì vẫn chớp tại từng ô chứ không chết.
         */
        if (f.t === 'ballSweep') {
            var cs = f.cells || [];
            var col = RM_DEBRIS_ITEM[f.color] || cc.color(255, 255, 255);
            var o = (origin && typeof origin.x === 'number')
                    ? this._cellPos(origin.x, origin.y) : null;
            for (i = 0; i < cs.length; i++) {
                p = this._cellPos(cs[i].x, cs[i].y);
                var lag = Math.min(0.22, i * 0.014);
                if (o) {
                    var bx = p.x - o.x, by = p.y - o.y;
                    var blen = Math.sqrt(bx * bx + by * by);
                    if (blen > 4) {
                        // Dày 0.16 ô thì trên máy thật ra một sợi chỉ 3-4 điểm,
                        // quay phim 30 khung mới bắt được một khung có nó. Bản
                        // gốc bắn CHÙM sáng, nên nâng lên 0.30 ô và kéo dài thời
                        // gian tắt (mục #158: "phải nhìn thấy rõ").
                        var bolt = RMAssets.ray(blen, cc.color(255, 255, 255),
                                                L.cell * 0.30);
                        if (bolt) {
                            bolt.setPosition(o.x, o.y);
                            // ray neo ở MÉP TRÁI và setRotation quay THUẬN kim
                            // đồng hồ, còn atan2 trả góc ngược kim — nên phải đổi
                            // dấu, không thì mọi tia bắn về phía đối xứng gương.
                            bolt.setRotation(-Math.atan2(by, bx) * 180 / Math.PI);
                            bolt.setOpacity(0);
                            this._fxLayer.addChild(bolt, 6);
                            bolt.runAction(cc.sequence(
                                cc.delayTime(lag),
                                cc.fadeTo(0.04, 255),
                                cc.fadeOut(0.30),
                                cc.removeSelf()));
                        }
                    }
                }
                // Ô nổ SAU khi tia chạm tới, không phải cùng lúc.
                if (this._fxTake(2) >= 2) this._popAt(p.x, p.y, L.cell * 1.2, lag + 0.06);
                this._spawnDebris(p.x, p.y, this._fxTake(1), col, lag + 0.06);
            }
            return;
        }

        if (typeof f.x !== 'number' || typeof f.y !== 'number') return;
        p = this._cellPos(f.x, f.y);

        if (f.t === 'ballball') {
            // Hai quả cầu: sóng trắng phủ gần hết bàn.
            this._flashAt(p.x, p.y, L.cell * Math.max(b.w, b.h) * 0.9, 16,
                          cc.color(255, 255, 255));
            // Cú to nhất trong game: HAI vành xung kích nối đuôi nhau, vành sau
            // to hơn và trễ 0.09 giây, cho ra cảm giác sức ép dội hai lần.
            this._shockRing(p.x, p.y, L.cell * Math.max(b.w, b.h) * 0.75,
                            cc.color(235, 248, 255), 0);
            this._shockRing(p.x, p.y, L.cell * Math.max(b.w, b.h) * 1.05,
                            cc.color(200, 232, 255), 0.09);
            this._sparkBurst(p.x, p.y, this._fxTake(16), L.cell * 4, cc.color(235, 246, 255));
            this._fxChunks(p.x, p.y, this._fxTake(12), L.cell * 3.2, cc.color(225, 244, 255));
            this._smokePuff(p.x, p.y, L.cell * 3.0, this._fxTake(4), cc.color(226, 242, 255));
            this._shake(L.cell * 0.34, 0.38);
            this._screenFlash(120);
            return;
        }

        if (f.t === 'rocket') {
            var horiz = (f.dir === 'h' || f.dir === undefined);
            var len = horiz ? L.cell * b.w : L.cell * b.h;
            this._flashAt(p.x, p.y, L.cell * 1.8, 8, cc.color(255, 244, 200));

            /**
             * HAI QUẢ hoả tiễn THẬT bay ngược nhau, không phải hai vệt sáng suông.
             *
             * Bộ art gốc có sẵn bốn khung nửa-hoả-tiễn cho đúng việc này:
             * rm_rocket_h_left/right (mũi hồng quay trái/phải) và
             * rm_rocket_v_top/bot (mũi quay lên/xuống). Bản trước chỉ vẽ vệt sáng
             * nên nhìn ra "một tia loé" chứ không ra "quả hoả tiễn quét cả hàng".
             *
             * Vệt sáng giữ nguyên và chạy CÙNG LÚC, làm cái đuôi lửa.
             */
            var dirs = horiz
                ? [{ n: 'rm_rocket_h_left',  dx: -1, dy: 0, rot: 180 },
                   { n: 'rm_rocket_h_right', dx:  1, dy: 0, rot: 0 }]
                : [{ n: 'rm_rocket_v_bot',   dx: 0, dy: -1, rot: 90 },
                   { n: 'rm_rocket_v_top',   dx: 0, dy:  1, rot: -90 }];

            for (var s = 0; s < 2; s++) {
                var d = dirs[s];
                var st = RMAssets.ray(len, cc.color(255, 250, 225), L.cell * 0.5);
                if (st) {
                    st.setPosition(p.x, p.y);
                    st.setRotation(d.rot);
                    st.setOpacity(0);
                    this._fxLayer.addChild(st);
                    st.runAction(cc.sequence(
                        cc.fadeTo(0.05, 240), cc.delayTime(0.10),
                        cc.fadeOut(0.22), cc.removeSelf()));
                }
                var rk = RMAssets.frame(d.n, L.cell * 0.92);
                if (!rk) continue;
                rk.setPosition(p.x, p.y);
                this._fxLayer.addChild(rk, 6);
                rk.runAction(cc.sequence(
                    cc.spawn(cc.moveBy(0.30, d.dx * len, d.dy * len),
                             cc.sequence(cc.delayTime(0.20), cc.fadeOut(0.10))),
                    cc.removeSelf()));
            }
            // Khói lửa ở BỆ PHÓNG. Hoả tiễn bay đi mà chỗ nó vừa rời không có gì
            // thì cú phóng nhẹ tênh; bản gốc phụt cả một chùm tia lửa tại chỗ.
            this._sparkBurst(p.x, p.y, this._fxTake(8), L.cell * 1.8, cc.color(255, 226, 170));
            // Bệ phóng: một vành nhỏ + khói còn đọng lại sau khi hai quả đã bay
            // đi. Không có khói thì chỗ phóng sạch bong ngay lập tức, nhìn như
            // hai quả hoả tiễn tự sinh ra từ hư không.
            this._shockRing(p.x, p.y, L.cell * 2.2, cc.color(255, 232, 176), 0);
            this._smokePuff(p.x, p.y, L.cell * 1.7, this._fxTake(2), cc.color(255, 226, 180));
            this._fxBeam(p.x, p.y, horiz, len);
            this._shake(L.cell * 0.22, 0.28);
            return;
        }

        if (f.t === 'tnt') {
            var rr = (typeof f.r === 'number' ? f.r : 2);
            // Sóng nổ lan ra trọn vùng: quầng bắt đầu bằng một ô rồi phình tới
            // đúng (2r+1) ô, nên người chơi THẤY được tầm sát thương.
            var full = L.cell * (rr * 2 + 1);
            var g = new cc.Node();
            g.setPosition(p.x, p.y);
            g.setCascadeOpacityEnabled(true);
            this._fxLayer.addChild(g, 5);
            // Quầng vẽ CHỒNG BA lớp: rm_flash là gradient rất loãng, phóng lên
            // trọn vùng 5 ô thì một lớp gần như không thấy gì. Cộng sáng ba lớp
            // (to → nhỏ) ra được cái lõi trắng chói và rìa tãi dần, đúng kiểu
            // quả nổ của bản gốc.
            var sizes = [full, full * 0.62, full * 0.34];
            for (var ci = 0; ci < sizes.length; ci++) {
                var core = RMAssets.flash(sizes[ci], cc.color(255, 236, 170));
                if (core) g.addChild(core, 1 + ci);
            }
            for (var i = 0; i < 8; i++) {
                var y2 = RMAssets.ray(full * 0.5, cc.color(255, 226, 150),
                                      L.cell * 0.30);
                if (!y2) break;
                y2.setRotation(i * 45);
                y2.setOpacity(230);
                g.addChild(y2, 0);
            }
            g.setScale(0.2);
            g.runAction(cc.sequence(
                cc.scaleTo(0.16, 1.0).easing(cc.easeOut(2)),
                cc.spawn(cc.scaleTo(0.24, 1.3), cc.fadeOut(0.24)),
                cc.removeSelf()));
            this._sparkBurst(p.x, p.y, this._fxTake(8), L.cell * rr, cc.color(255, 214, 140));
            /*
             * Bộ ba mới của quả bom, mỗi cái một việc:
             *   vành xung kích nở đúng bằng vùng sát thương (2r+1 ô) — người
             *     chơi đọc được TẦM nổ ngay cả khi quầng sáng đã tắt;
             *   mảnh khối văng ra rồi rơi xuống — cho vụ nổ có vật chất;
             *   khói đọng lại nửa giây — cho vụ nổ có phần "sau".
             */
            this._shockRing(p.x, p.y, full * 0.92, cc.color(255, 224, 150), 0.02);
            this._fxChunks(p.x, p.y, this._fxTake(8), L.cell * rr * 1.1,
                           cc.color(255, 216, 150));
            this._smokePuff(p.x, p.y, L.cell * rr * 1.2, this._fxTake(3),
                            cc.color(255, 222, 168));
            // Bom nổ thì bàn cờ RUNG. Không rung thì dù có quầng sáng, vụ nổ vẫn
            // nhẹ hều — đây là nửa còn lại của "bom nổ chỉ thấy mất ô".
            this._shake(L.cell * 0.28, 0.34);
            this._screenFlash(70);
            return;
        }

        if (f.t === 'ball') {
            // Quả cầu SÁNG LÊN tại chỗ trước khi bắn tia đi (xem 'ballSweep').
            //
            // Bọc trong node trần rồi mới scaleTo: RMAssets.frame() đã đặt scale
            // cho vừa 1,05 ô, scaleTo thẳng lên sprite là XOÁ mất cái scale đó và
            // quả cầu nhảy phọt về 1,5 lần cỡ ảnh gốc — to gấp mấy ô bàn cờ.
            var lbh = new cc.Node();
            lbh.setPosition(p.x, p.y);
            lbh.setCascadeOpacityEnabled(true);
            this._fxLayer.addChild(lbh, 6);
            var lb = RMAssets.frame('rm_lightball', L.cell * 1.05);
            if (lb) {
                lbh.addChild(lb, 0);
                lbh.runAction(cc.sequence(
                    cc.spawn(cc.scaleTo(0.16, 1.5), cc.rotateBy(0.34, 220)),
                    cc.spawn(cc.scaleTo(0.18, 0.3), cc.fadeOut(0.18)),
                    cc.removeSelf()));
            } else {
                lbh.removeFromParent();
            }
            this._flashAt(p.x, p.y, L.cell * 3.4, 14, cc.color(255, 255, 255));
            this._shockRing(p.x, p.y, L.cell * 3.0, cc.color(220, 240, 255), 0.04);
            this._sparkBurst(p.x, p.y, this._fxTake(10), L.cell * 2.4, cc.color(220, 240, 255));
            this._shake(L.cell * 0.14, 0.24);
            return;
        }

        /**
         * ══ CHONG CHÓNG: LÊN NÒNG RỒI BAY ĐI ══
         *
         * Bản trước cả hai dấu chỉ có đúng một cái chớp nhỏ. Cánh quạt là vật đặc
         * biệt DUY NHẤT không phá ô tại chỗ mà bay sang ô khác, nên khi không thấy
         * gì bay thì người chơi chỉ thấy "tự nhiên ô đằng kia vỡ" — mất luôn phần
         * hay nhất của nó. Ba dấu tay ở đây: cánh quạt bung ra ('prop'), cánh quạt
         * BAY sang ô nhắm rồi nổ ở đó ('propHit').
         *
         * Cánh quạt luôn nằm trong một node bọc và mọi scaleTo đều đánh lên node
         * bọc, không đánh lên sprite: RMAssets.frame() đã đặt sẵn scale để vừa ô,
         * scaleTo thẳng lên sprite sẽ ghi đè cái scale đó và cánh quạt nhảy phọt
         * lên cỡ gốc của ảnh.
         */
        if (f.t === 'prop') {
            var bh = new cc.Node();
            bh.setPosition(p.x, p.y);
            bh.setScale(0.35);
            bh.setCascadeOpacityEnabled(true);
            this._fxLayer.addChild(bh, 6);
            var bl = RMAssets.frame('rm_propeller_blade', L.cell * 0.95);
            if (bl) bh.addChild(bl, 0);
            bh.runAction(cc.sequence(
                cc.spawn(cc.scaleTo(0.13, 1.25).easing(cc.easeOut(2)),
                         cc.rotateBy(0.13, 340)),
                cc.spawn(cc.scaleTo(0.12, 0.45), cc.fadeOut(0.12),
                         cc.rotateBy(0.12, 300)),
                cc.removeSelf()));

            this._flashAt(p.x, p.y, L.cell * 2.1, 8, cc.color(205, 238, 255));
            this._shockRing(p.x, p.y, L.cell * 1.9, cc.color(205, 238, 255), 0);
            this._sparkBurst(p.x, p.y, this._fxTake(6), L.cell * 1.7, cc.color(225, 245, 255));
            this._shake(L.cell * 0.10, 0.18);
            return;
        }

        if (f.t === 'propHit') {
            var q = this._cellPos(typeof f.fx === 'number' ? f.fx : f.x,
                                  typeof f.fy === 'number' ? f.fy : f.y);
            var FLY = 0.26;

            // Cánh quạt bay: quay tít suốt đường bay, tới nơi thì thu nhỏ đúng
            // lúc quả nổ bung ra nên nhìn ra "nó lao vào rồi nổ", không phải
            // "nó biến mất rồi có cái gì đó nổ".
            var fh = new cc.Node();
            fh.setPosition(q.x, q.y);
            fh.setCascadeOpacityEnabled(true);
            this._fxLayer.addChild(fh, 7);
            var fb = RMAssets.frame('rm_propeller_blade', L.cell * 0.85);
            if (fb) fh.addChild(fb, 0);
            fh.runAction(cc.sequence(
                cc.spawn(cc.moveTo(FLY, p.x, p.y),
                         cc.rotateBy(FLY, 900),
                         cc.sequence(cc.delayTime(FLY * 0.7),
                                     cc.scaleTo(FLY * 0.3, 1.3))),
                cc.removeSelf()));

            // Vệt khói: năm chấm sáng đặt SẴN dọc đường bay, mỗi chấm sáng lên
            // đúng lúc cánh quạt đi ngang qua rồi tắt dần. Rẻ hơn hẳn so với sinh
            // hạt theo từng khung, và không đụng vào luật "đừng vẽ lại mỗi khung".
            for (var pi = 1; pi <= 5; pi++) {
                var tt = pi / 6;
                var puff = RMAssets.flash(L.cell * (0.30 + tt * 0.25),
                                          cc.color(200, 236, 255));
                if (!puff) break;
                puff.setPosition(q.x + (p.x - q.x) * tt, q.y + (p.y - q.y) * tt);
                puff.setOpacity(0);
                this._fxLayer.addChild(puff, 5);
                puff.runAction(cc.sequence(
                    cc.delayTime(FLY * tt),
                    cc.fadeTo(0.04, 200),
                    cc.fadeOut(0.26),
                    cc.removeSelf()));
            }

            // Quả nổ ở ô nhắm, nổ SAU khi cánh quạt tới nơi. Cùng công thức ba
            // lớp quầng như TNT (một lớp rm_flash phóng to quá hai ô là nhạt
            // thếch) nhưng gọn hơn vì cánh quạt chỉ ăn một ô.
            var boom = new cc.Node();
            boom.setPosition(p.x, p.y);
            boom.setScale(0.2);
            boom.setOpacity(0);
            boom.setCascadeOpacityEnabled(true);
            this._fxLayer.addChild(boom, 6);
            var bs = [L.cell * 2.6, L.cell * 1.7, L.cell * 0.95];
            for (var bi = 0; bi < bs.length; bi++) {
                var bc = RMAssets.flash(bs[bi], cc.color(215, 242, 255));
                if (bc) boom.addChild(bc, 1 + bi);
            }
            for (var ri = 0; ri < 10; ri++) {
                var rr2 = RMAssets.ray(L.cell * 1.5, cc.color(200, 236, 255),
                                       L.cell * 0.24);
                if (!rr2) break;
                rr2.setRotation(ri * 36);
                rr2.setOpacity(225);
                boom.addChild(rr2, 0);
            }
            var self2 = this;
            var nSp = this._fxTake(10), nCk = this._fxTake(6), nSm = this._fxTake(2);
            boom.runAction(cc.sequence(
                cc.delayTime(FLY),
                cc.spawn(cc.scaleTo(0.14, 1.0).easing(cc.easeOut(2)),
                         cc.fadeIn(0.04)),
                cc.spawn(cc.scaleTo(0.22, 1.35), cc.fadeOut(0.22)),
                cc.removeSelf()));

            // Mảnh văng và cú rung phải đợi cánh quạt CHẠM ô mới bung. Bắn ngay
            // từ khung đầu thì ô mục tiêu tung toé trong lúc cánh quạt còn đang
            // bay giữa đường — hai thứ rời nhau, mất hết nhân quả.
            boom.runAction(cc.sequence(cc.delayTime(FLY), cc.callFunc(function () {
                self2._sparkBurst(p.x, p.y, nSp, L.cell * 2.0,
                                  cc.color(225, 245, 255));
                self2._shockRing(p.x, p.y, L.cell * 2.3,
                                 cc.color(210, 240, 255), 0);
                self2._fxChunks(p.x, p.y, nCk, L.cell * 1.8,
                                cc.color(220, 242, 255));
                self2._smokePuff(p.x, p.y, L.cell * 1.5, nSm,
                                 cc.color(220, 240, 255));
                self2._shake(L.cell * 0.22, 0.28);
            })));
            return;
        }

        // Dấu lạ: vẫn chớp một cái còn hơn không có gì.
        this._flashAt(p.x, p.y, L.cell * 1.6, 8, cc.color(255, 248, 215));
    },

    /** Đổi hình của một vật cản sang mức hỏng hiện tại. */
    _restyle: function (it) {
        if (!it) return;
        var n = this._nodes[it.id];
        if (!n) return;
        var L = this._L;
        if (n.__art) { n.__art.removeFromParent(true); n.__art = null; }
        var art;
        if (it.ob === 'bird') art = RMAssets.bird(L.cell * 0.94, it.hp, it.maxHp);
        else if (it.ob === 'log') art = RMAssets.log(L.cell, it.dir);
        else if (it.ob === 'crusher') {
            n.__beam = it.beam ? it.beam.length : 0;
            art = RMAssets.crusher(L.cell, it.dir, n.__beam);
        }
        else if (it.sw > 1) art = RMAssets.big2x2(it.ob, it.hp, it.maxHp, L.cell * it.sw * 0.96, it.color);
        else art = RMAssets.obstacle(it.ob, it.hp, it.maxHp, L.cell * 0.94, it.color);
        if (art) { n.addChild(art, 0); n.__art = art; }
        this._syncBadge(n, it);
    },

    /**
     * Chuỗi đã dừng. Đây là chỗ DUY NHẤT được phép hỏi lại mô hình và là chỗ
     * duy nhất quyết định thắng/thua.
     */
    _onSettled: function () {
        if (this._leaving) return;
        // Lượt dư lúc thắng (_winBonus) nổ xong: dọn bàn rồi sang ăn mừng, không xét
        // thắng / thua / xáo nữa.
        if (this._bonusEnd) {
            var fin = this._bonusEnd;
            this._bonusEnd = null;
            this._syncAll();
            this._refreshHud();
            fin();
            return;
        }
        this._hidden = {};       // mọi nhịp đã chạy: số trên tấm theo mô hình (+ vật còn bay)
        this._syncAll();
        this._refreshHud();

        var b = this._board;

        /**
         * ══ CHỐT CUỐI CHO #487 ══
         *
         * "Ăn xong hình rơi xuống tạo thành bộ 3 mà không ăn tiếp." Đây là chỗ
         * DUY NHẤT đọc lại mô hình sau khi hoạt ảnh chạy xong, nên cũng là chỗ
         * duy nhất phát hiện được bàn còn sót bộ ăn được. Thấy thì giải nốt rồi
         * chạy tiếp hoạt ảnh, người chơi chỉ thấy chuỗi combo dài thêm một nhịp.
         *
         * Trần ba lần một nước đi: nếu có ngày sinh ra một bộ ba thật sự không
         * giải được thì thà bàn đứng im còn hơn treo máy trong vòng lặp. Dòng
         * log ở dưới chính là thứ để soi ra ngày đó — cc.log sống cả ở bản
         * release nên bắt được trên máy thật.
         */
        var left = b.findMatches();
        if (!left.length) {
            this._resettles = 0;
        } else if ((this._resettles || 0) < 3) {
            this._resettles = (this._resettles || 0) + 1;
            cc.log('RM: con ' + left.length + ' bo an duoc sau khi lang -> giai not (lan ' +
                   this._resettles + ')');
            var extra = b.resettle();
            if (extra && extra.length) {
                this._busy = true;
                this._hide(extra);
                this._runPhases(extra, 0);
                return;
            }
        }

        if (b.done()) { this._win(); return; }
        if (b.failed()) { this._lose(); return; }

        // Hết nước đi ăn được thì XÁO, và không trừ nước — người chơi không gây
        // ra tình trạng này nên không được phạt vì nó.
        if (!b.hasMove()) {
            cc.log('RM: het nuoc di -> xao ban');
            RMSound.playShuffle();
            if (b.shuffle()) {
                this._syncAll();
            } else {
                // Xáo 40 lần vẫn kẹt: bàn cờ không còn nước nào về mặt toán học.
                // Coi như thua, chứ để người chơi ngồi nhìn một bàn chết thì tệ hơn.
                cc.log('RM: xao khong ra nuoc nao -> thua');
                this._lose();
                return;
            }
        }

        if (b.moves <= RM_LOW_MOVES && b.moves > 0) RMSound.playTick();
        this._busy = false;
        if (RM_DEBUG_BOARD) this._dumpBoard();
    },

    /**
     * In bàn ra logcat cho bộ đồ adb ngoài máy. Mỗi hàng một dòng, hàng 0 là hàng
     * DƯỚI CÙNG (cùng gốc với _cellPos), nên script ngoài không phải lật trục.
     *
     * Ký tự: 0-9 = màu thường, . = ô trống/khoá.
     *
     * Vật đặc biệt in bằng CHỮ THƯỜNG theo đúng it.sp:
     *   h = tên lửa ngang (rh), v = tên lửa dọc (rv), t = TNT,
     *   p = chong chóng (prop), o = quả cầu (ball), s = loại khác.
     * Vật cản in bằng CHỮ HOA lấy chữ đầu của it.ob (B=box, C=crate, ...),
     * ô nào không đọc được tên thì '#'.
     *
     * Trước đây mọi vật đặc biệt gộp thành 'S' và mọi vật cản gộp thành '#'.
     * Gộp thế thì bộ test ngoài máy không phân biệt nổi "vừa sinh ra tên lửa"
     * với "vừa sinh ra TNT", cũng không biết hai ô 'S' cạnh nhau có đáng tráo
     * để thử kết hợp hay không — đúng hai thứ cần đo cho #482 và #483.
     */
    _dumpBoard: function () {
        var SP = { rh: 'h', rv: 'v', tnt: 't', prop: 'p', ball: 'o' };
        var b = this._board, y, x, row, it, s;
        cc.log('RM DUMP man ' + this._levelNum + ' ' + b.w + 'x' + b.h +
               ' nuoc ' + b.moves);
        for (y = 0; y < b.h; y++) {
            row = '';
            for (x = 0; x < b.w; x++) {
                it = b.at(x, y);
                if (!it) s = '.';
                else if (it.kind === 'color') s = String(it.color);
                else if (it.kind === 'special') s = SP[it.sp] || 's';
                else s = it.ob ? String(it.ob).charAt(0).toUpperCase() : '#';
                row += s;
            }
            cc.log('RM ROW ' + y + ' ' + row);
        }

        // Rèm không nằm trong it.ob (nó là lớp phủ riêng, b.curtain), nên ô dưới
        // rèm vẫn in ra là một con số màu bình thường. Bộ test ngoài máy đọc thế
        // là tưởng ba viên cùng màu đang xếp hàng mà game không chịu ăn — báo
        // nhầm 7 lần ở màn 198 đúng vì chỗ đó. Luật thật nằm ở
        // RoyalMatchBoard.js:682 `if (self.veiled(xx, yy)) return 0;`, dưới rèm
        // thì không tính match. In thêm mặt nạ rèm để ngoài máy trừ đúng chỗ đó.
        for (y = 0; y < b.h; y++) {
            row = '';
            for (x = 0; x < b.w; x++) row += b.veiled(x, y) ? '1' : '0';
            cc.log('RM VEIL ' + y + ' ' + row);
        }

        // ── Mật (honey) — đúng cái bẫy của rèm, lần thứ hai ──────────────────
        // b.honey[] cũng là một lớp phủ riêng, KHÔNG nằm trong it.ob, nên ô dính
        // mật vẫn in ra là một con số màu bình thường. Nhưng luật ở
        // RoyalMatchBoard.js:841 là `if (this.honey[...]) return false;` trong
        // swappable() — dính mật thì KHÔNG KÉO ĐƯỢC.
        //
        // Bot ngoài máy đọc thiếu chỗ này là treo cứng: nó thấy 14 nước "đi
        // được", vuốt mãi mà game không nhận nước nào (màn 192 treo 100+ vòng,
        // số nước đứng nguyên ở 29). Trong khi chính game lúc đó gợi ý một ô
        // đơn lẻ — dấu hiệu của findHint() trả về vật đặc biệt vì không tìm nổi
        // một nước QUẸT nào.
        //
        // Khác rèm ở chỗ: dưới mật vẫn TÍNH match (ăn được thì mật tan ra,
        // :1044), chỉ là không được cầm kéo. Nên ngoài máy phải trừ ô mật khỏi
        // ĐẦU MÚT của nước quẹt, chứ không xoá khỏi lưới như ô dưới rèm.
        for (y = 0; y < b.h; y++) {
            row = '';
            for (x = 0; x < b.w; x++) row += b.honey[b.idx(x, y)] ? '1' : '0';
            cc.log('RM STICK ' + y + ' ' + row);
        }

        // Cỏ — lớp phủ thứ BA, cũng không nằm trong it.ob. Nó không cản gì nên
        // bot đọc thiếu vẫn chơi được, nhưng nhiều màn lấy CỎ làm mục tiêu
        // (RM_G.GRASS): không in ra thì bot không biết phải ăn ở đâu cho hết cỏ.
        // In luôn cho đủ bộ ba, khỏi lần thứ ba dính cùng một cái bẫy.
        for (y = 0; y < b.h; y++) {
            row = '';
            for (x = 0; x < b.w; x++) row += b.grass[b.idx(x, y)] ? '1' : '0';
            cc.log('RM LAWN ' + y + ' ' + row);
        }

        // ── Mục tiêu còn thiếu ───────────────────────────────────────────────
        // Không in ra thì bot ngoài máy chơi MÙ mục tiêu: nó chấm điểm nước đi
        // theo độ dài bộ 3 nên cứ ăn vui vẻ ở góc bàn, mục tiêu đứng im, hết
        // nước, rồi hộp OUT OF MOVES bán thêm nước bằng xu cheat — vòng lặp vô
        // tận 8 vòng/lần đã giam nó ở màn 194. Số nước nó tiêu ra cũng vô nghĩa,
        // trong khi #424 cần đúng con số của một người chơi tử tế.
        row = '';
        for (y = 0; y < b.goals.length; y++) {
            s = b.goals[y];
            row += (y ? ' ' : '') + s.type + ':' + s.got + '/' + s.need;
        }
        cc.log('RM GOAL ' + row);
    },

    // ── kết thúc ────────────────────────────────────────────────────

    _win: function () {
        if (this._over) return;
        this._over = true;
        this._busy = true;
        RMSound.playWin();

        var left = Math.max(0, this._board.moves);
        var res = RMProfile.winLevel(this._levelNum, left);

        cc.log('RM: THANG man ' + this._levelNum + ', thua ' + left +
               ' nuoc, +' + res.coins + ' xu');

        var self = this;
        var next = this._levelNum + 1;
        var hasNext = RMLevels.has(next);

        // Tiêu đề mang theo SỐ MÀN, đúng cách chủ dự án gọi cái hộp này
        // ("popup Level X Clear"). "LEVEL COMPLETE" trơn thì thắng màn 7 hay
        // màn 170 đọc y như nhau, mất luôn cảm giác đi được tới đâu.
        // "LEVEL 200 CLEAR" = 15 ký tự, cỡ 30 vẫn nằm gọn trong dải 306 điểm.
        /*
         * ══ MÀN CUỐI CHỈ CÓ MỘT NÚT ══
         *
         * Thắng màn 200 xong cái hộp mọc ra HAI nút cùng nghĩa: "BACK TO MAP"
         * xanh và "MAP" cam, bấm cái nào cũng chạy đúng _quitToMap(). Là vì
         * nhánh không-có-màn-sau chỉ đổi CHỮ của nút chính mà vẫn để nguyên
         * nút phụ. Người chơi đọc hai nút khác màu thì mặc định hiểu là hai
         * đường đi khác nhau, đứng lại đoán xem cái nào mới đúng.
         *
         * _showPopup đã sẵn chế độ một nút (altText rỗng thì nút chính tụt về
         * RM_POP_SOLO_Y, đứng giữa hộp), nên chỉ cần đừng khai nút phụ.
         */
        /**
         * ══ HỘP PHẢI CHỜ MỘT NHỊP RỒI MỚI HIỆN ══
         *
         * Ô cuối cùng vỡ ở khung nào thì hộp bật ra ngay khung đó: người chơi
         * còn chưa kịp thấy cú ăn thắng màn thì đã bị tấm mờ trùm lên. Mất hẳn
         * cái khoảnh khắc "à, xong rồi" — đúng chỗ chủ dự án bảo "hiện ra chậm
         * hơn 1 chút" (#503).
         *
         * 0,7 giây: vừa đủ cho cú nổ cuối tan hết (mọi hiệu ứng nổ trong file
         * này dài 0,3-0,5 giây) và cho tiếng thắng kịp vang lên trước.
         *
         * Chạy trên `this` (cả lớp) chứ không trên _popup: _popup lúc này còn
         * setVisible(false), mà node ẩn thì action vẫn chạy — nhưng để action
         * điều khiển hộp nằm trên chính node hộp là có ngày _popupEnter dừng
         * nhầm nó. Cờ _over đã bật nên không có nước đi nào chen vào được.
         */
        var soloEnd = !hasNext;
        // Ăn mừng NGAY TRÊN BÀN trước khi hộp kết quả lên: chữ FARMTASTIC! + mưa
        // confetti / cánh hướng dương / lá (rơi đè cả hộp, cho đã mắt). Hộp lên trễ
        // hơn 0,4 s để kịp đọc chữ.
        // 03/11: còn dư lượt thì FARMTASTIC để CHỐT sau loạt bom tặng (bom nổ lần lượt,
        // chữ khen leo GOOD -> FANTASTIC), không bật trước rồi tụt xuống GOOD.
        // Còn dư lượt: lượt dư thành tên lửa / TNT nổ lần lượt (+xu bay vào ví) RỒI mới
        // FARMTASTIC + mưa confetti + hộp kết quả.
        var party = function () {
            self._praiseHero();
            self._winParty();
            self.runAction(cc.sequence(cc.delayTime(1.5), cc.callFunc(function () {
                self._winPopup(res.coins, hasNext, soloEnd, next);
            })));
        };
        if (left > 0) this._winBonus(left, res.coins, party);
        else party();
    },

    _winPopup: function (coins, hasNext, soloEnd, next) {
        var self = this;
        this._showPopup(
            'LEVEL ' + this._levelNum + ' CLEAR', '+' + coins + ' COINS',
            hasNext ? 'NEXT LEVEL' : 'BACK TO MAP',
            function () {
                // Quảng cáo xen kẽ chèn TRƯỚC lúc dựng cảnh màn sau, giống
                // Pocket Sort / Galaxy Wing. Không tự đếm nhịp ở đây: MyGameAds
                // đã có khoảng cách tối thiểu giữa hai lần hiện, tự chặn thêm
                // một tầng nữa chỉ làm hai bộ đếm đá nhau.
                //
                // showThen tự gọi thẳng next() khi không có quảng cáo sẵn, và
                // có đồng hồ canh phòng SDK không gọi callback đóng — nên nhánh
                // này không bao giờ kẹt lại ở màn đen.
                if (hasNext) {
                    CasualAds.showThen('rm_next_level',
                                       function () { self._restart(next); });
                } else {
                    self._quitToMap();
                }
            },
            soloEnd ? '' : 'MAP',
            soloEnd ? null : function () { self._quitToMap(); },
            // cost = 0 (hộp này không móc ví), fx = true -> pháo hoa sau lưng.
            0, true, { deco: 'win' });
    },

    /**
     * Hết nước đi. Mời xem quảng cáo lấy thêm nước, từ chối thì lật sang hộp
     * OUT OF MOVES.
     *
     * KHÔNG còn đi qua CasualAds.gameOver. gameOver() gộp hai việc vào một cửa:
     * mời hồi sinh, và — ở nhánh người chơi TỪ CHỐI — chiếu ngay một quảng cáo
     * chèn. Nhánh thứ hai phải bỏ, vì hai lý do:
     *
     *   1. Nó nổ đúng giây người chơi vừa thua, cắt ngang lúc họ đang chờ xem hộp
     *      kết quả. Chủ dự án chốt quảng cáo phải nằm ở cú chạm CHỦ ĐỘNG để chơi
     *      lại, không phải lúc vừa thua.
     *   2. Nặng hơn: van giãn cách bên Java (minAdIntervalSeconds, đang là 60)
     *      đóng dấu mốc thời gian ngay lần chiếu ĐẦU TIÊN. Cú chiếu ở lúc thua ăn
     *      luôn suất của cú bấm RETRY ngay sau đó — tức chỗ mình CỐ Ý đặt quảng
     *      cáo thì lần nào cũng bị van chặn, và cả ván chỉ còn cú chiếu ở chỗ khó
     *      chịu nhất. Cùng một cái bẫy đã sửa cho Stack và Two Cars.
     *
     * Bỏ nhánh sau mà giữ nhánh trước thì chỉ còn đường gọi thẳng _showRevivePopup
     * rồi tự nối vào hai nhánh phía sau của CasualAds. KHÔNG chép phần đếm suất hồi
     * sinh + canh giờ chờ quảng cáo sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày
     * popup — bấm WATCH mà không có gì chiếu là người chơi tưởng game treo. Và khi
     * đó đi thẳng sang hộp OUT OF MOVES, KHÔNG có quảng cáo nào ở giữa.
     */
    _lose: function () {
        if (this._over) return;
        this._over = true;
        this._busy = true;
        RMSound.playLose();
        cc.log('RM: THUA man ' + this._levelNum);

        var self = this;
        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._showLosePopup(); };

        if (CasualAds.canRevive()) {
            rmRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    _revive: function () {
        cc.log('RM: hoi sinh +' + RM_REVIVE_MOVES + ' nuoc');
        this._board.moves += RM_REVIVE_MOVES;
        this._over = false;
        this._busy = false;
        this._refreshHud();
        this._onSettled();
    },

    /**
     * Hộp OUT OF MOVES. Nút chính là MỘT nút mang HAI nghĩa khác nhau, và chỉ một
     * trong hai nghĩa được có quảng cáo:
     *
     *   • Còn đủ xu -> nhãn "+N MOVES (giá)": mua thêm nước, chơi TIẾP ván đang dở.
     *     TUYỆT ĐỐI KHÔNG chiếu quảng cáo ở nhánh này. Người chơi vừa TRẢ TIỀN (xu)
     *     để không bị ngắt, và họ đang quay lại đúng cái bàn cờ đang bày dở — chèn
     *     quảng cáo vào giữa là bán một thứ rồi lấy lại ngay. Nó cũng không phải
     *     "hết ván": ván chưa kết thúc, nên gọi roundEnded ở đây còn làm sai luôn
     *     bộ đếm nhịp dùng chung của CasualAds.
     *
     *   • Không đủ xu -> nhãn "RETRY": bắt đầu LẠI màn từ đầu. Đây mới là cú chạm
     *     chủ động để chơi lại, và là chỗ duy nhất trong cả ván được đặt quảng cáo.
     *     Xem _retryAfterAd.
     *
     * Điều kiện `canPay && spend(...)` giữ nguyên thứ tự: spend() có thể trả false
     * (xu vừa bị tiêu ở đường khác giữa lúc dựng hộp và lúc bấm), lúc đó rơi xuống
     * nhánh RETRY — đúng, vì nước đi đã không được cộng.
     */
    _showLosePopup: function () {
        var self = this;
        var canPay = RMProfile.coins() >= RM_REVIVE_COST;

        // Giá đi vào tham số `cost` chứ không nằm trong chuỗi nhãn: có thế mới
        // đính được đồng xu vào cạnh con số. Nhánh RETRY không mất xu -> cost 0.
        this._showPopup(
            'OUT OF MOVES', 'Level ' + this._levelNum,
            canPay ? ('+' + RM_REVIVE_MOVES + ' MOVES') : 'RETRY',
            function () {
                if (canPay && RMProfile.spend(RM_REVIVE_COST)) {
                    self._revive();
                } else {
                    self._retryAfterAd();
                }
            },
            'MAP',
            function () { self._quitToMap(); },
            canPay ? RM_REVIVE_COST : 0, false, { deco: 'lose' });
    },

    /**
     * Bấm RETRY: xin một quảng cáo chèn TRƯỚC, màn mới dựng trong callback.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp
     * chung cho cả bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này
     * tự tách khỏi nhịp đó, và lần sau muốn chỉnh mật độ quảng cáo thì phải đi sửa
     * từng game một thay vì một con số.
     *
     * _waitAd bật NGAY dòng đầu, vì _onDown ĐÃ ẩn hộp trước khi gọi callback này
     * (xem khối popup ở đầu _onDown). Không chặn thì trong khoảng chờ quảng cáo bật
     * lên, bàn cờ hở ra và cú chạm thứ hai đi thẳng vào ô.
     *
     * Hai chốt sau quảng cáo: người chơi bấm nút cửa hoặc phím back về sảnh trong
     * lúc quảng cáo đang che màn, nên lúc callback về thì layer này đã chết —
     * _restart trên layer chết là runScene lần nữa lên một cảnh đã bị thay.
     *
     * Chốt số màn vào biến cục bộ trước khi chờ: chỉ đọc `this` sau quảng cáo là
     * thêm một đường phụ thuộc vào layer đã có thể bị dọn.
     */
    _retryAfterAd: function () {
        if (this._waitAd) return;
        this._waitAd = true;

        var self = this;
        var n = this._levelNum;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._restart(n);
        });
    },

    /**
     * Sang màn khác (hoặc chơi lại). Dựng cảnh MỚI thay vì dọn cảnh cũ.
     *
     * Cố ý không removeAllChildren() rồi addChild layer mới: quét sạch con của
     * scene là mất camera và ra màn đen. runScene thì cảnh cũ được engine dọn
     * đúng cách.
     */
    _restart: function (n) {
        if (this._leaving) return;
        this._leaving = true;
        var sc = new RoyalMatchGameScene();
        sc.__startLevel = n;
        cc.director.runScene(sc);
    },

    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        cc.director.runScene(new RoyalMatchGameScene());
    },

    /**
     * Nút MAP ở popup kết màn. Bảng chọn màn là con của SẢNH chứ không phải một
     * cảnh riêng, nên vẫn runScene về sảnh, chỉ cắm thêm cờ để sảnh bật bảng lên
     * ngay. Trước đây nút này gọi thẳng _quitToLobby() — nhãn ghi MAP mà lại đổ
     * người chơi ra sảnh, phải bấm PLAY thêm một nhát mới thấy bảng.
     */
    _quitToMap: function () {
        if (this._leaving) return;
        this._leaving = true;
        var sc = new RoyalMatchGameScene();
        sc.__openMap = true;
        cc.director.runScene(sc);
    },

    // ── phím back ───────────────────────────────────────────────────

    /**
     * BẮT Ở onKeyReleased, KHÔNG PHẢI onKeyPressed.
     *
     * Phím back cứng của Android chỉ bắn sự kiện released qua cocos; bắt ở
     * pressed là bắt hụt và bấm back không có gì xảy ra. Đây là lỗi đã tốn thời
     * gian của dự án này rồi.
     *
     * Đang có popup thì back đóng popup trước, chưa rời màn — bấm nhầm back lúc
     * vừa thắng mà mất luôn màn hình kết quả thì rất ức.
     */
    _initBackKey: function () {
        var self = this;
        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (self._popup.isVisible() && !self._over) { self._hidePopup(); }
                else if (self._disarm()) { /* hạ nòng booster, chưa rời màn */ }
                else { self._quitToLobby(); }
                if (ev && ev.stopPropagation) ev.stopPropagation();
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);
    }
});
