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
          RM_INTRO_HOLD, RM_INTRO_NET, _showRevivePopup */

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
    cc.color(240, 122, 210)    // 5 hồng
];

var RM_DEBRIS_OB = {
    box:      cc.color(206, 158, 100),
    vase:     cc.color(236, 226, 206),
    egg:      cc.color(250, 244, 228),
    owl:      cc.color(196, 158, 116),
    mail:     cc.color(240, 232, 210),
    coin:     cc.color(255, 216, 96),
    piggy:    cc.color(248, 156, 196),
    bird:     cc.color(122, 200, 240),
    cupboard: cc.color(178, 124, 76),
    potion:   cc.color(180, 220, 255),
    bush:     cc.color(96, 168, 72),
    safe:     cc.color(160, 168, 180),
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
var RM_POP_H       = 336;                          // chiều cao hộp
var RM_POP_TOP     = 140;                          // mép trên hộp, so với cy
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

        var lv = RMLevels.clone(this._levelNum);
        if (!lv) {
            cc.log('RM: KHONG CO man ' + this._levelNum + ' -> ve sanh');
            this._quitToLobby();
            return;
        }

        this._lv = lv;
        this._movesTotal = lv.moves;
        this._board = new RMBoard(lv);

        this._L = rmLayout(this._W, this._H - this._bannerH, lv.w, lv.h, 0);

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

        RMSound.init();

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
        var sx = 0, sy = 0;
        for (i = 0; i < extra.length; i++) { sx += extra[i].x; sy += extra[i].y; }
        var ctr = extra.length ? { x: sx / extra.length, y: sy / extra.length }
                               : { x: h.x1, y: h.y1 };

        /** Bắt một viên nhún theo hướng (dx,dy) rồi lùi về, lặp mãi. */
        var wiggle = function (cx, cy, dx, dy, grow, delay) {
            var it = self._board.at(cx, cy);
            var n = it ? self._nodes[it.id] : null;
            if (!n) return;
            for (var k = 0; k < list.length; k++) if (list[k] === n) return;
            n.stopAllActions();
            n.setScale(1);
            // Nhớ chỗ đứng thật để _clearHint trả về nguyên vẹn. Quên là viên
            // nằm lệch ô vĩnh viễn.
            n.__rmHome = cc.p(n.getPositionX(), n.getPositionY());

            /* ── ĐỪNG NHÉT repeatForever VÀO TRONG cc.sequence ──
             *
             * Bản trước viết `cc.sequence(cc.delayTime(delay), cc.repeatForever(...))`
             * và gợi ý CHẾT HẲN: log `RM: goi y nuoc di` vẫn in đều 3 giây một
             * lần nhưng trên máy không viên nào nhúc nhích — chụp 6 khung liên
             * tiếp ra sáu ảnh giống hệt nhau từng byte.
             *
             * Lý do: cc.RepeatForever không khai thời lượng (_duration = 0). Khi
             * bị bọc vào Sequence thì Sequence lấy tổng = delay + 0 = delay, rồi
             * chia tỉ lệ theo tổng đó. Với hai viên phải quẹt (delay = 0) là chia
             * cho 0 -> Sequence xong ngay ở khung đầu và tắt luôn cái vòng lặp
             * bên trong. Với mấy viên còn lại (delay 0,05-0,25 s) thì Sequence
             * hết hạn đúng lúc vòng lặp vừa bắt đầu, cũng tắt.
             *
             * Nên repeatForever phải là action NGOÀI CÙNG, còn độ trễ lệch pha
             * thì đưa vào trong thân vòng lặp. Hệ quả phụ lại đúng ý: chu kỳ mỗi
             * viên thành 0,74 s + delay riêng, cả cụm trôi lệch pha dần thay vì
             * giật chung một nhịp như bốn cái đèn.
             *
             * delay = 0 thì bỏ hẳn cc.delayTime(0): một action dài 0 giây nằm
             * trong Sequence lại đưa về đúng cái phép chia cho 0 ở trên.
             */
            /*
             * ══ NHỊP THỞ, KHÔNG PHẢI CÚ HÍCH ══
             *
             * Chủ dự án: "tìm cách thể hiện nước gợi ý nhẹ nhàng mà tinh tế hơn".
             * Bản trước đi 0,22 ô trong 0,22 giây với easeOut/easeIn — vào thì
             * bật ra, về thì thả rơi, nên mỗi chu kỳ đọc thành một CÚ GIẬT. Trên
             * bàn đứng im nó bắt mắt thật, nhưng bắt mắt kiểu bị chọc, không
             * phải kiểu được mời.
             *
             * Đổi sang easeSineInOut hai chiều: vận tốc lên xuống mượt, không có
             * điểm nào đổi hướng gấp, nên chuyển động đọc ra là "thở" chứ không
             * phải "nảy". Và kéo dài chu kỳ ra gần gấp đôi (0,42 + 0,48 + 0,42
             * nghỉ) — chậm thì mắt vẫn bắt được vì đây là thứ duy nhất động, mà
             * lại không giục.
             */
            var body = cc.sequence(
                cc.spawn(cc.moveBy(0.42, dx, dy).easing(cc.easeSineInOut()),
                         cc.scaleTo(0.42, grow).easing(cc.easeSineInOut())),
                cc.spawn(cc.moveBy(0.48, -dx, -dy).easing(cc.easeSineInOut()),
                         cc.scaleTo(0.48, 1.0).easing(cc.easeSineInOut())),
                cc.delayTime(0.42));
            if (delay > 0) body = cc.sequence(cc.delayTime(delay), body);
            n.runAction(cc.repeatForever(body));
            list.push(n);
        };

        // 1) Hai viên phải quẹt — xích thẳng về phía nhau.
        var swapCells = [{ x: h.x1, y: h.y1 }];
        if (pair) swapCells.push({ x: h.x2, y: h.y2 });
        for (i = 0; i < swapCells.length; i++) {
            var c = swapCells[i], dx = 0, dy = 0;
            if (pair) {
                var o = swapCells[1 - i];
                // 0,22 ô là gần một phần tư bề rộng viên: hai viên trông như
                // bị đẩy lệch ô. 0,13 vẫn đủ chỉ hướng mà không rời khỏi ô.
                dx = (o.x - c.x) * L.cell * 0.13;
                dy = (o.y - c.y) * L.cell * 0.13;
            }
            wiggle(c.x, c.y, dx, dy, 1.06, 0);
        }

        // 2) Phần còn lại của bộ — nghiêng về tâm cụm, lệch pha dần.
        for (i = 0; i < extra.length; i++) {
            var e = extra[i];
            var vx = ctr.x - e.x, vy = ctr.y - e.y;
            var len = Math.sqrt(vx * vx + vy * vy);
            if (len < 0.001) { vx = 0; vy = 0; } else { vx /= len; vy /= len; }
            // Mấy viên này chỉ là nền cho cụm: gần như không dịch, chỉ phình rất
            // khẽ. Lệch pha giãn ra 0,09 s cho sóng chạy qua cụm thay vì cả cụm
            // cùng nhún.
            wiggle(e.x, e.y, vx * L.cell * 0.05, vy * L.cell * 0.05,
                   1.03, 0.09 * (i + 1));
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
        CasualAds.attachBanner(this, 'RoyalMatch', function (h) {
            self._applyBannerHeight(h);
        });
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
        this._L = rmLayout(this._W, this._H - this._bannerH, this._lv.w, this._lv.h, 0);
        this._relayout();
    },

    // ── dựng hình ───────────────────────────────────────────────────

    _buildBg: function () {
        // Nền phòng của bản gốc, phủ kín màn hình. Ảnh cao hơn rộng nên lấy tỉ lệ
        // theo cạnh LỚN của hai tỉ lệ, không thì hở mép.
        var bg = RMAssets.loose('rm_bg_room', 0);
        var s = bg.getContentSize();
        var k = Math.max(this._W / s.width, this._H / s.height);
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
        this._boardRoot.addChild(this._itemLayer, 2);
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

        if (!this._cellNodes.length) {
            for (y = 0; y < b.h; y++) {
                for (x = 0; x < b.w; x++) {
                    i = b.idx(x, y);
                    if (b.blocked[i]) { this._cellNodes[i] = null; continue; }
                    sp = RMAssets.cell(L.cell, (x + y) % 2 === 0);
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

        var pad = Math.round(L.cell * 0.18);
        var w = b.w * L.cell + pad * 2;
        var h = b.h * L.cell + pad * 2;
        var cx = L.gridX + b.w * L.cell / 2;
        var cy = L.gridY + b.h * L.cell / 2;

        var pn = RMAssets.panel(w, h, cc.color(9, 26, 54), 165);
        if (pn) { pn.setPosition(cx, cy); this._boardRoot.addChild(pn, -1); this._panelParts.push(pn); }

        var top = RMAssets.goldStrip(w, 9, false);
        if (top) { top.setPosition(cx, cy + h / 2); this._boardRoot.addChild(top, -1); this._panelParts.push(top); }

        var bot = RMAssets.goldStrip(w, 9, true);
        if (bot) { bot.setPosition(cx, cy - h / 2); this._boardRoot.addChild(bot, -1); this._panelParts.push(bot); }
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
            art = RMAssets.item(it.color, L.cell * 0.92);
            shadow = RMAssets.itemShadow(it.color, L.cell * 0.92);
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
        var sh = RMAssets.itemShadow(it.color, L.cell * 0.92);
        if (sh) {
            sh.setPosition(0, -L.cell * 0.06);
            n.addChild(sh, -1);
            n.__shadow = sh;
        }
        var art = RMAssets.item(it.color, L.cell * 0.92);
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
                n.runAction(cc.sequence(
                    cc.delayTime(d),
                    cc.moveTo(FALL, p).easing(cc.easeIn(1.7)),
                    cc.scaleTo(0.05, 1.14, 0.86),
                    cc.scaleTo(0.07, 1.0, 1.0)));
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
        for (i = 0; i < offs.length; i++) {
            l = new cc.LabelTTF(text, RM_FONT, size);
            l.setColor(edge);
            l.setPosition(offs[i][0] * th, offs[i][1] * th);
            host.addChild(l, 0);
            subs.push(l);
        }
        l = new cc.LabelTTF(text, RM_FONT, size);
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
        var PW = 160, PH = 122, PK = 0.48;
        // Nẹp đội lên tấm: rộng gần bằng tấm, tâm nằm dưới mép trên tấm 4 điểm.
        var RW = PW - 2, RH = 48, RY = PH / 2 - 4;
        // Lòng tấm (phần kem) sau khi thu: viền ngang 12, viền trên 9, dưới 13.
        // Tâm kem lệch LÊN 2 so với tâm tấm ((13-9)/2) — đó là CY, đã đo lại trên
        // ảnh chụp máy: số 23 nằm đúng giữa vùng kem nhìn thấy.
        var CW = PW - 24, CH = PH - 22, CY = 2;
        // _placeHud cần đúng mấy số này để xếp cụm, đừng gõ lại lần thứ hai.
        this._plateGeo = { pw: PW, ph: PH, ry: RY, rh: RH };

        var NAVY = cc.color(20, 52, 112);
        var CREAM = cc.color(252, 246, 218);

        // ── tấm trái: TARGET ────────────────────────────────────────────
        this._targetHost = new cc.Node();
        this._hud.addChild(this._targetHost, 1);
        this._targetHost.addChild(RMAssets.plate9('rm_goal_panel', PW, PH, PK), 0);
        this._targetHost.addChild(this._mkRibbon('Target', RW, RH, RY), 1);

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
        this._kingFrame = RMAssets.loose('rm_node_bg', 106);
        if (this._kingFrame) this._hud.addChild(this._kingFrame, 0);

        this._kingNode = RMAssets.kingHead(92);
        if (this._kingNode) this._hud.addChild(this._kingNode, 1);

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
        this._levelLbl = this._mkOutline('LEVEL ' + this._levelNum, 19,
                                         cc.color(255, 255, 255), NAVY, 2);
        this._hud.addChild(this._levelLbl, 2);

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
        this._coinLbl = this._mkOutline('0', 19, cc.color(255, 236, 170), NAVY, 2);
        this._coinBox.addChild(this._coinLbl, 1);
        this._hud.addChild(this._coinBox, 2);

        // ── tấm phải: MOVES ─────────────────────────────────────────────
        this._movesHost = new cc.Node();
        this._hud.addChild(this._movesHost, 1);
        this._movesHost.addChild(RMAssets.plate9('rm_goal_panel', PW, PH, PK), 0);
        this._movesHost.addChild(this._mkRibbon('Moves', RW, RH, RY), 1);

        this._movesLbl = this._mkOutline('0', 50, NAVY, CREAM, 2);
        this._movesLbl.setPosition(0, CY);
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
        // Hai hàng chỉ cách nhau 0.44 lòng tấm chứ không phải 0.5: mép trên lòng
        // tấm bị môi dưới của nẹp che 7 điểm, chia đúng nửa là icon hàng trên
        // chui vào gầm nẹp.
        var cw = CW / 2, chh = CH * 0.44;
        var slots;
        if (n <= 1)      slots = [[0, CY]];
        else if (n === 2) slots = [[-cw / 2, CY], [cw / 2, CY]];
        else if (n === 3) slots = [[-cw / 2, CY + chh / 2], [cw / 2, CY + chh / 2],
                                   [0, CY - chh / 2]];
        else              slots = [[-cw / 2, CY + chh / 2], [cw / 2, CY + chh / 2],
                                   [-cw / 2, CY - chh / 2], [cw / 2, CY - chh / 2]];

        for (i = 0; i < n; i++) {
            var gi = live[i];
            var host = new cc.Node();
            host.setPosition(slots[i][0], slots[i][1]);

            // Icon nhỏ lại khi có hai HÀNG: lòng tấm cao 90, hai hàng cách nhau
            // 45, mà icon cao thì cao hơn rộng (cái lọ, cái tủ) — để 40 là hai
            // hàng chồng lên nhau.
            var big = (n <= 2);
            var ic = RMAssets.goalIcon(gs[gi].type, big ? 50 : 38);
            if (ic) host.addChild(ic, 0);

            // Số nằm ở GÓC DƯỚI-PHẢI của icon, xanh đêm viền trắng — đúng bản
            // gốc. Chỉ ghi số CÒN LẠI, không ghi "còn/tổng": ảnh chụp bản gốc
            // ghi 7, 15, 3 chứ không phải 7/12.
            var lbl = this._mkOutline('0', big ? 21 : 18, NAVY,
                                      cc.color(255, 255, 255), 2);
            lbl.setPosition(big ? 21 : 17, big ? -18 : -14);
            host.addChild(lbl, 2);

            // Xong thì thay số bằng DẤU TÍCH XANH của bản gốc (rm_check).
            var tick = RMAssets.check(big ? 28 : 23);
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

    /**
     * Nẹp cong đội trên tấm, có chữ ("Target" / "Moves").
     *
     * rm_goal_banner 390x141 CHÍNH LÀ cái nẹp đó trong bộ art gốc — xanh, viền
     * vàng, cong nhẹ. Đi qua scale9() (thu đều theo chiều cao, chỉ giãn dải giữa
     * theo bề ngang) nên độ cong không bị bóp.
     *
     * ══ CHỮ NẰM Ở ĐÂU TRONG NẸP ══
     *
     * Đã quét cột giữa của rm_goal_banner.png: hàng 0-10 xanh đậm, 11-20 nẹp
     * vàng trên, 21-77 DẢI XANH (chỗ đặt chữ), 78-87 nẹp vàng dưới, 88-106 môi
     * dưới + bóng, rồi 107-140 TRONG SUỐT HẾT.
     *
     * Tâm dải xanh là hàng 49, mà tâm node là hàng 70.5 — lệch 21.5 điểm ảnh
     * gốc, tức chữ phải đặt CAO hơn gốc node 21.5 * (h/141). Đặt y=4 như cũ là
     * thấp hơn tâm dải hơn 2 điểm, đo trên ảnh chụp máy đúng như vậy: khoảng
     * trên chữ 8.5 điểm, khoảng dưới 7.
     */
    _mkRibbon: function (text, w, h, y) {
        var n = new cc.Node();
        n.setPosition(0, y);
        n.addChild(RMAssets.scale9('rm_goal_banner', w, h, 40), 0);
        // Cỡ chữ ăn theo bề dày dải xanh (57/141 chiều cao nẹp) cho khỏi phải
        // sửa hai chỗ mỗi lần đổi cỡ nẹp.
        var band = h * 57 / 141;
        var l = new cc.LabelTTF(text, RM_FONT, Math.round(band * 1.1));
        l.setColor(cc.color(255, 255, 255));
        l.setPosition(0, Math.round(h * 21.5 / 141));
        n.addChild(l, 1);
        return n;
    },

    _placeHud: function () {
        var W = this._W, top = this._H - this._bannerH;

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
        var G = this._plateGeo || { ph: 122, ry: 57, rh: 48 };
        var ASM_UP = G.ry + G.rh / 2, ASM_DOWN = G.ph / 2, TRIM = 11;
        var pad = Math.round((this._TOPH - TRIM - (ASM_UP + ASM_DOWN)) / 2);
        if (pad < 0) pad = 0;
        var plateCy = top - pad - ASM_UP;

        this._targetHost.setPosition(88, plateCy);
        this._movesHost.setPosition(W - 88, plateCy);
        /*
         * Vua nhích lên so với tâm tấm: đầu cao hơn rộng nên trọng tâm THỊ GIÁC
         * (mặt + vương miện) nằm trên tâm hình học, đặt bằng nhau thì nhìn ra ông
         * vua bị tụt xuống so với hai tấm. Đẩy 9 (thay vì 4) để chừa chỗ cho
         * nhãn LEVEL dưới chân đĩa.
         */
        var KING_UP = 9, DISC = 106;
        if (this._kingFrame) this._kingFrame.setPosition(W / 2, plateCy + KING_UP);
        if (this._kingNode) this._kingNode.setPosition(W / 2, plateCy + KING_UP + 4);

        // Hàng LEVEL + xu nằm giữa chân đĩa vua và mép dưới ruột dải — khe cuối
        // cùng còn trống. Tính ra chứ không gõ số: đổi đĩa hay dải là nó tự theo.
        this._rowY = plateCy + KING_UP - DISC / 2;
        this._rowY = (this._rowY + (top - (this._TOPH - TRIM))) / 2;
        this._placeLevelRow();

        if (this._intro) this._intro.setPosition(W / 2, this._H * 0.56);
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
        var plateW = (this._plateGeo && this._plateGeo.pw) || 160;
        var avail = W - 2 * (88 + plateW / 2) - 8;
        var s = (total > avail && avail > 0) ? avail / total : 1;
        total *= s; lw *= s; cw *= s;

        this._levelLbl.setScale(s);
        this._levelLbl.setPosition(W / 2 - total / 2 + lw / 2, y);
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
        var s = this._fmtCoins(RMProfile.coins());
        if (this._coinTxt === s) return;      // chưa đổi thì đừng xếp lại hàng
        this._coinTxt = s;
        this._setOutline(this._coinLbl, s);
        this._placeLevelRow();
    },

    _refreshHud: function () {
        var b = this._board;
        this._setOutline(this._movesLbl, String(Math.max(0, b.moves)));
        // Sắp hết nước: con số nảy một cái. Không đổi màu chữ nữa vì chữ giờ có
        // viền (9 label chồng nhau), đổi màu phải đổi cả chín và ruột/viền lẫn
        // lộn — nảy thì nhìn thấy rõ hơn mà không đụng vào màu.
        if (b.moves <= 3 && b.moves > 0 && this._lastMoves !== b.moves) {
            this._movesLbl.stopAllActions();
            this._movesLbl.setScale(1);
            this._movesLbl.runAction(cc.sequence(
                cc.scaleTo(0.10, 1.25), cc.scaleTo(0.14, 1.0)));
        }
        this._lastMoves = b.moves;

        // Duyệt theo _goalNodes (đã bỏ mục tiêu need=0) và tra ngược board.goals
        // qua nd.gi — hai mảng KHÔNG còn cùng chỉ số nữa.
        for (var i = 0; i < this._goalNodes.length; i++) {
            var nd = this._goalNodes[i];
            var g = b.goals[nd.gi];
            if (!g) continue;
            var left = Math.max(0, g.need - g.got);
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
         * Dùng cc.LayerColor chứ không DrawNode: DrawNode KHÔNG nhận setOpacity
         * (đã ghi ở chú thích `halo` bên dưới), mà tấm này phải mờ vào / mờ ra
         * cùng nhịp với bảng, không thì nó bật/tắt cụp một cái.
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
        var w = Math.min(this._W - 40, 140 + n * 84);

        /**
         * ══ BẢNG NÀY PHẢI ĐẶC, KHÔNG ĐƯỢC MỜ ══
         *
         * Bản trước dùng RMAssets.panel(..., 205) — một khối màu bán trong suốt.
         * Nó nằm ngay trên bàn cờ đang đầy viên màu rực, nên các viên bên dưới
         * ăn xuyên qua và chữ "LEVEL X" chìm nghỉm vào chúng: đúng cái chủ dự án
         * gặp.
         *
         * Sửa theo đúng cách hộp kết quả đang làm (_buildPopupLayer): tấm kem
         * ĐẶC rm_goal_panel làm thân, dải xanh rm_goal_banner làm tiêu đề, và
         * một quầng tối vẽ sẵn ôm quanh để mép bảng bật ra khỏi bàn cờ.
         *
         * Quầng tối là DrawNode vẽ ĐÚNG MỘT LẦN lúc dựng, không clear/vẽ lại mỗi
         * khung (bẫy SIGSEGV trên JSB), và alpha nằm thẳng trong màu vì
         * setOpacity không ăn trên DrawNode.
         */
        var halo = new cc.DrawNode();
        var hw = w / 2 + 16, hh = 112;
        halo.drawPoly([cc.p(-hw, -hh), cc.p(hw, -hh), cc.p(hw, hh), cc.p(-hw, hh)],
                      cc.color(6, 12, 30, 165), 0, cc.color(0, 0, 0, 0));
        host.addChild(halo, 0);

        var bgp = RMAssets.scale9('rm_goal_panel', w, 186);
        if (bgp) { bgp.setPosition(0, -12); host.addChild(bgp, 1); }

        var ribW = Math.min(w - 16, 306);
        var ribbon = RMAssets.scale9('rm_goal_banner', ribW, 76);
        if (ribbon) { ribbon.setPosition(0, 74); host.addChild(ribbon, 2); }

        // +12: tâm hình học của rm_goal_banner nằm dưới tâm dải xanh vì cái bóng
        // đổ trong suốt ở đáy ảnh — xem chú thích dài ở _buildPopupLayer.
        /**
         * ══ MÀN THƯỞNG PHẢI TỰ XƯNG LÀ MÀN THƯỞNG ══
         *
         * 10 màn bội số của 20 là bàn xu, bản gốc cố ý cho quét sạch trong một
         * hai nước (bằng chứng ở RMLevels.isBonus và khối RM_TNT_RADIUS). Chơi
         * mà không được báo trước thì thắng sau một cú chạm đọc ra là game
         * hỏng — chính là điều chủ dự án phản ánh hai lần. Nói thẳng ra ở đây.
         */
        var bonus = RMLevels.isBonus(this._levelNum);

        /*
         * ══ TIÊU ĐỀ THẺ ĐẦU VÁN CŨNG PHẢI CONG ══
         *
         * Chủ dự án: "popup bonus level text bonus level x chưa uốn cong theo
         * nền bên dưới" — đúng, chỗ này còn sót lại một cc.LabelTTF THẲNG, trong
         * khi mọi tiêu đề popup khác đã đi qua arcTitle() từ #467. Câu "BONUS
         * LEVEL 200" dài hơn "LEVEL 200" nên hai đầu câu đâm hẳn ra khỏi lòng
         * dải xanh, đọc ra rõ nhất ở đúng mấy màn thưởng.
         *
         * Và hạ chữ xuống: bù võng đo được là +11 (21 điểm ảnh gốc x 76/141),
         * nhưng hộp LabelTTF còn chừa chỗ cho phần đuôi chữ thường mà cả câu
         * toàn CHỮ HOA, nên tâm quang học nằm cao hơn tâm hộp — nhìn ra "chữ hơi
         * cao" như chủ dự án nói.
         *
         * Phải đo trên máy hai vòng mới chốt được: +12 thì cao, hạ xuống +7 thì
         * chủ dự án bảo "hơi thấp, cho cao lên xíu". +9 nằm đúng giữa hai lần đo
         * và là chỗ chữ rơi vào giữa lòng dải xanh.
         */
        var t1 = RMAssets.arcTitle(RM_FONT, 27, cc.color(255, 240, 200), ribW, 76);
        t1.setPosition(0, 74 + 9);
        host.addChild(t1, 3);
        RMAssets.setArcTitle(t1, bonus ? 'BONUS LEVEL ' + this._levelNum
                                       : 'LEVEL ' + this._levelNum, ribW - 26);

        // Chữ nằm TRONG lòng tấm kem nên phải màu tối, chữ sáng là mất hút.
        var t2 = new cc.LabelTTF(bonus ? 'GRAB EVERY COIN YOU CAN!'
                                       : 'CLEAR ALL IN ' + this._movesTotal + ' MOVES', RM_FONT, 14);
        t2.setColor(cc.color(96, 62, 24));
        t2.setPosition(0, 26);
        host.addChild(t2, 3);

        var step = n > 0 ? Math.min(84, (w - 40) / n) : 0;
        var x0 = -(n - 1) * step / 2;
        for (var i = 0; i < n; i++) {
            var nd = this._goalNodes[i];
            var g = this._board.goals[nd.gi];
            var ic = RMAssets.goalIcon(nd.type, 46);
            if (ic) { ic.setPosition(x0 + i * step, -20); host.addChild(ic, 3); }
            var lb = new cc.LabelTTF('x' + g.need, RM_FONT, 17);
            lb.setColor(cc.color(96, 62, 24));
            lb.setPosition(x0 + i * step, -54);
            host.addChild(lb, 3);
        }

        host.setPosition(this._W / 2, this._H * 0.56);
        host.setScale(0.6);
        // Bật đổ độ đục TRƯỚC khi đặt opacity, không thì con không nhận giá trị
        // đầu và bảng loé lên một khung hình ở độ đục đầy trước lúc mờ dần vào.
        host.setCascadeOpacityEnabled(true);
        host.setOpacity(0);
        this.addChild(host, 9);
        this._intro = host;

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
            cc.spawn(cc.scaleTo(0.18, 1.0), cc.fadeIn(0.18)),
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

        for (var i = 0; i < RM_BOOSTERS.length; i++) {
            var def = RM_BOOSTERS[i];
            var host = new cc.Node();

            var sh = RMAssets.loose('rm_booster_bg', 68);
            if (sh) { sh.setPosition(0, -4); host.addChild(sh, 0); }
            var btn = RMAssets.loose('rm_booster_btn', 66);
            if (btn) host.addChild(btn, 1);
            var icon = RMAssets.boosterIcon(def.id, 44);
            if (icon) host.addChild(icon, 2);
            var frame = RMAssets.loose('rm_booster_frame', 78);
            if (frame) host.addChild(frame, 3);

            // Huy hiệu ĐỎ TRÒN ở góc dưới-phải, số trắng ở giữa. Bản gốc dùng
            // đúng cái đĩa đỏ này (rm_btn_red) thu nhỏ, không phải một ô vuông.
            var badge = new cc.Node();
            badge.setPosition(25, -23);
            var bd = RMAssets.loose('rm_btn_red', 30);
            if (bd) badge.addChild(bd, 0);
            var cnt = new cc.LabelTTF('0', RM_FONT, 15);
            cnt.setColor(cc.color(255, 255, 255));
            cnt.setPosition(0, 1);
            badge.addChild(cnt, 1);
            // Hết đồ thì đĩa đỏ nhường chỗ cho NÚT CỘNG gốc (rm_plus), giống
            // hệt sảnh. Trước đây trong ván vẽ dấu cộng bằng KÝ TỰ '+' của font
            // trên nền đỏ, ngoài sảnh lại là cái nút xanh — cùng một hành vi
            // "bấm để mua" mà hai chỗ nhìn khác nhau thì người chơi phải học
            // hai lần.
            var plus = RMAssets.plus(32);
            if (plus) { plus.setPosition(0, 0); badge.addChild(plus, 2); }
            host.addChild(badge, 4);

            /*
             * ══ GIÁ XU DƯỚI NÚT, CHỈ KHI HẾT ĐỒ ══
             *
             * Trong ván, nút hết đồ đổi huy hiệu thành dấu cộng: "bấm để mua".
             * Nhưng mua BAO NHIÊU thì phải bấm mới biết — và hộp thoại hiện ra
             * giữa ván, đúng lúc đang tính nước, nên đọc xong hay bấm CANCEL
             * cho xong chuyện. Ghi luôn 250 dưới chân nút thì quyết được TRƯỚC
             * khi chạm.
             *
             * Khác sảnh ở chỗ giá ẨN khi còn đồ: trong ván bấm là DÙNG, không
             * phải mua, treo giá lên là nói sai việc nút đang làm.
             *
             * Đặt ở -50: vành vàng hết ở -39, huy hiệu đỏ (tâm -23, đĩa 30) hết
             * ở -38, nên -50 là hàng đầu tiên không đè vào gì.
             */
            var pr = new cc.Node();
            pr.setPosition(0, -50);
            var prc = RMAssets.coin(15);
            if (prc) { prc.setPosition(-15, 0); pr.addChild(prc, 0); }
            // Viền xanh đêm quanh chữ: nền dưới chân nút là ảnh phòng ngai
            // vàng nhạt chỗ sáng chỗ tối, chữ kem trơn chìm ngay vào mảng sáng
            // — đúng lỗi "text coin lobby màu trắng bị chìm vào màu nền" cũ.
            var prl = this._mkOutline(String(def.cost), 14,
                                      cc.color(255, 236, 170),
                                      cc.color(20, 52, 112), 2);
            prl.setPosition(7, 0);
            pr.addChild(prl, 1);
            host.addChild(pr, 4);

            this._boostRoot.addChild(host);
            this._boostBtns.push({ id: def.id, def: def, host: host, bd: bd,
                                   cnt: cnt, plus: plus, badge: badge,
                                   icon: icon, frame: frame, price: pr });
        }

        var gh = new cc.Node();
        var gsh = RMAssets.loose('rm_booster_bg', 68);
        if (gsh) { gsh.setPosition(0, -4); gh.addChild(gsh, 0); }
        var gbg = RMAssets.loose('rm_btn_red', 66);
        if (gbg) gh.addChild(gbg, 1);
        /*
         * ══ CĂN CỬA VÀO GIỮA ĐĨA: ĐO CHỨ ĐỪNG ĐOÁN ══
         *
         * Bản trước hạ cửa xuống 2 với lý do "bản lề chìa trái nên trọng tâm thị
         * giác cao hơn tâm hình học". Đo lại thì lý do đó SAI: quét kênh alpha
         * của rm_cupboard_door (140x247) ra trọng tâm y = 123.1 trên khung cao
         * 247 — tức đúng giữa. Hạ thêm 2 là tự tay đẩy cửa xuống.
         *
         * Chụp máy đối chiếu (BlueStacks 900x1600, nút thoát ở 810/1440): vành
         * vàng là hình tròn hoàn hảo tâm (84.5, 84.5) trong khung cắt, còn thân
         * cửa trắng nằm ở y 50..125, tâm 87.5 — thấp hơn tâm vành 3 px màn, đúng
         * bằng 2 đơn vị vẽ nhân tỉ lệ 1.8. Bỏ số -2 là hết lệch dọc.
         *
         * Còn lệch NGANG thì nằm trong chính bức ảnh: mép phải là nhát cắt đặc
         * (cột 130-139 alpha 244) vì đây là cánh trái của cặp cửa đôi, mép trái
         * lại bo tròn — nên khối trắng nặng về bên phải, đo trên máy ra tâm thân
         * cửa 87.0 so với tâm vành 84.5, lệch 2.5 px màn ≈ 1.4 đơn vị vẽ. Kéo
         * trái 1 là thân cửa về đúng giữa mà bản lề vẫn chưa chạm vành.
         */
        var gic = RMAssets.frame('rm_cupboard_door', 26);
        if (gic) { gic.setPosition(-1, 0); gh.addChild(gic, 2); }
        var gfr = RMAssets.loose('rm_booster_frame', 78);
        if (gfr) gh.addChild(gfr, 3);
        this._boostRoot.addChild(gh);
        this._gearBtn = gh;

        this._placeBoosters();
        this._refreshBoosters();
    },

    /**
     * ══ VÌ SAO KHÔNG CÒN DÙNG RM_BOT_H / 2 ══
     *
     * RM_BOT_H là chỗ rmLayout() CHỪA RA cho dãy nút, không phải chỗ dãy nút
     * thật sự nằm. Bàn cờ luôn bị BỀ NGANG chặn trước (9 cột trên nền rộng 500
     * ra ô 52) nên chiều dọc còn dư cả trăm đơn vị, và rmLayout đem chỗ dư đó
     * chia đều trên/dưới — tức đáy bàn cờ (L.gridY) trôi lên cao hơn RM_BOT_H
     * khá nhiều. Đặt nút ở RM_BOT_H/2 = 48 là dán chúng xuống sát mép màn,
     * chừa một dải trống to giữa nút và bàn cờ: đúng lời than "dãy button ở
     * dưới cho nâng cao lên".
     *
     * Nên lấy CHÍNH GIỮA khoảng trống thật: giữa mép dưới bàn cờ (L.gridY) và
     * mép dưới màn hình (0), tức gridY / 2.
     *
     * Hai chốt chặn:
     *  - không thấp hơn 48: bán kính vành vàng là 39, thấp hơn nữa là cụt chân.
     *  - không cao hơn gridY - 44: nếu màn nào đó có bàn cờ tụt sát đáy thì
     *    vành vàng vẫn không được liếm vào hàng ô cuối.
     * Khi hai chốt cãi nhau (bàn cờ quá sát đáy) thì chốt dưới thắng — thà đè
     * hụt vào bàn còn hơn để nút lòi ra ngoài màn hình.
     */
    _placeBoosters: function () {
        var n = this._boostBtns.length + 1;      // 4 booster + nút thoát
        var step = this._W / n;                  // 500 / 5 = 100
        // Sàn 60 chứ không RM_BOT_H/2 = 48 nữa: dưới vành vàng còn HÀNG GIÁ ở
        // -50, chữ cao 14 nên đáy chữ ở -58. Đặt tâm nút ở 48 là hàng giá tụt
        // xuống dưới mép màn hình 10 điểm, mất một nửa con số.
        var floorY = 60;
        var y = Math.round((this._L ? this._L.gridY : RM_BOT_H) / 2);
        if (this._L) y = Math.min(y, this._L.gridY - 44);
        if (y < floorY) y = floorY;
        for (var i = 0; i < this._boostBtns.length; i++) {
            this._boostBtns[i].host.setPosition(step * (i + 0.5), y);
        }
        if (this._gearBtn) this._gearBtn.setPosition(step * (n - 0.5), y);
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
        var sl = new cc.LabelTTF('Shuffle!', RM_FONT, 24);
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
        var W = this._W, top = this._H - this._bannerH;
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
                'CANCEL', function () { RMSound.playClick(); });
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
            function () { RMSound.playClick(); });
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

        this._armBtnFace.removeAllChildren(true);
        var sh = RMAssets.loose('rm_booster_bg', 68);
        if (sh) { sh.setPosition(0, -4); this._armBtnFace.addChild(sh, 0); }
        var body = RMAssets.loose('rm_booster_btn', 66);
        if (body) this._armBtnFace.addChild(body, 1);
        var ic = RMAssets.boosterIcon(id, 44);
        if (ic) this._armBtnFace.addChild(ic, 2);
        var fr = RMAssets.loose('rm_booster_frame', 78);
        if (fr) this._armBtnFace.addChild(fr, 3);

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
         * Hai lớp chữa, cùng nằm trong MỘT DrawNode vẽ đúng một lần:
         *   1. tấm mờ toàn màn nâng lên 216 — nền sau tối hẳn.
         *   2. thêm một khối tối 150 to hơn hộp mỗi bề ~16 điểm, làm quầng viền
         *      để mép hộp bật ra khỏi nền thay vì chìm vào.
         *
         * Không dùng setOpacity trên DrawNode (không ăn trên JSB) — alpha nằm
         * thẳng trong màu truyền vào drawPoly.
         */
        var dim = new cc.DrawNode();
        dim.drawPoly([cc.p(0, 0), cc.p(this._W, 0),
                      cc.p(this._W, this._H), cc.p(0, this._H)],
                     cc.color(0, 0, 0, 216), 0, cc.color(0, 0, 0, 0));

        var hx = 182, hTop = cy + 154, hBot = cy - 210;
        dim.drawPoly([cc.p(cx - hx, hBot), cc.p(cx + hx, hBot),
                      cc.p(cx + hx, hTop), cc.p(cx - hx, hTop)],
                     cc.color(6, 12, 30, 150), 0, cc.color(0, 0, 0, 0));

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

        /**
         * ══ HỘP KẾT QUẢ PHẢI CÓ TẤM NỀN ══
         *
         * Bản trước chỉ có tấm mờ đen rồi thả chữ trôi lơ lửng lên trên bàn cờ.
         * Chụp màn hình lúc thua ra đúng một dòng "OUT OF MOVES" nổi giữa đám
         * viên màu — không ai đọc được đó là bảng kết quả hay là chữ trang trí,
         * và lúc THẮNG thì lại càng phải rõ (mục #151).
         *
         * Nền lấy rm_goal_panel (108x379, cùng tấm kem viền xanh mà ô Mục tiêu /
         * Nước đi trên thanh trên đang dùng) và dải tiêu đề lấy rm_goal_banner
         * (390x141, đúng dải xanh cong của bản gốc). Cả hai đi qua scale9() nên
         * bo góc giữ nguyên tỉ lệ — xem chú thích dài ở RMAssets.scale9.
         */
        /**
         * Hộp THẤP hơn bản trước 84 điểm: hàng ba ngôi sao ở giữa đã bỏ (xem đầu
         * RoyalMatchProfile.js). Giữ nguyên chiều cao cũ thì giữa hộp hở một dải
         * trống bằng cả cái nút — nhìn như thiếu mất thứ gì.
         */
        /**
         * ══ VÌ SAO HỘP CAO 336 CHỨ KHÔNG PHẢI 300, VÀ VÌ SAO ĐO TỪ MÉP KEM ══
         *
         * rm_goal_panel KHÔNG phải một tấm kem trơn: đo trên ảnh gốc 108x379 thì
         * hàng 0..5 là viền xanh trên, hàng 6..352 mới là lòng kem, hàng 353..378
         * là vệt xám rồi viền xanh dưới. Tức 26 hàng cuối KHÔNG dùng để đặt gì
         * lên được.
         *
         * scale9() ở đây không giãn dọc, chỉ setScale(h/379), nên 26 hàng đó co
         * thành 26*h/379 điểm màn hình. Với h=300 là 20,6 điểm: mép kem dưới nằm
         * ở cy-139,4 chứ không phải mép hộp cy-160. Nút cam cũ đặt ở cy-120 cao
         * 56 nên đáy nó ở cy-148 — thò ra NGOÀI lòng kem 8,6 điểm, đè lên đúng
         * cái viền xanh. Đó là cái nút CANCEL "thừa ra ngoài nền popup" trong ảnh
         * chủ dự án gửi, và cũng là nút MAP chạm viền ở hộp LEVEL x CLEAR.
         *
         * Chữa bằng cách nới hộp xuống chứ không kéo nút lên: kéo nút lên thì hai
         * nút dính vào nhau và chữ phụ hết chỗ xuống dòng. Hộp giữ NGUYÊN mép
         * trên (cy+140) để dải ruy-băng không phải tính lại, chỉ dài thêm xuống
         * dưới 36 điểm -> cao 336, tâm cy+140-168 = cy-28.
         *
         * Mép kem dưới mới: (cy-196) + 26*336/379 = cy-173. Mọi thứ đặt trong hộp
         * phải nằm TRÊN mốc này — xem RM_POP_* ngay dưới.
         */
        var panel = RMAssets.scale9('rm_goal_panel', 330, RM_POP_H);
        if (panel) { panel.setPosition(cx, cy + 140 - RM_POP_H / 2); this._popBox.addChild(panel, 1); }

        var ribbon = RMAssets.scale9('rm_goal_banner', 306, 82);
        if (ribbon) { ribbon.setPosition(cx, cy + 96); this._popBox.addChild(ribbon, 1); }

        /**
         * ══ CHỮ TIÊU ĐỀ KHÔNG ĐẶT THEO TÂM HÌNH HỌC CỦA DẢI ══
         *
         * rm_goal_banner là 390x141 nhưng dải xanh để viết chữ chỉ chiếm hàng
         * 22..77 (đo trên ảnh): trên nó là vệt vàng-cam viền, dưới nó là vệt
         * vàng-cam thứ hai rồi tới cái bóng đổ trong suốt kéo dài tới hàng 141.
         * Cái bóng đó mới là thứ dìm tâm hình học xuống — tâm ảnh ở hàng 70.5
         * trong khi tâm dải chữ ở hàng 49.5, lệch 21 điểm ảnh.
         *
         * scale9() ở đây KHÔNG giãn dọc, chỉ setScale(82/141) cả khối, nên 21
         * điểm ảnh đó co thành ~12 điểm màn hình. Đặt chữ đúng tâm ribbon là
         * chữ tụt xuống nằm đè vệt cam dưới — đúng cái "đang thấp" chủ dự án
         * thấy. Cộng 12 để chữ về giữa dải xanh.
         *
         * Và chữ phải CONG theo dải: arcTitle() bẻ từng ký tự lên đúng đường
         * võng đo được của rm_goal_banner (xem BANNER_SAG bên
         * RoyalMatchAssets.js), rồi xoay theo tiếp tuyến.
         */
        this._popTitle = RMAssets.arcTitle(RM_FONT, 30, cc.color(255, 240, 200), 306, 82);
        this._popTitle.setPosition(cx, cy + 96 + 12);
        this._popBox.addChild(this._popTitle, 2);

        /**
         * Chữ phụ nằm TRONG lòng tấm kem nên phải đổi sang màu tối, chữ trắng
         * trên nền kem là mất hút.
         *
         * ══ PHẢI CÓ setDimensions, KHÔNG CÓ LÀ TRÀN RA NGOÀI HỘP ══
         *
         * LabelTTF không có bề rộng thì vẽ tuốt một dòng, dài bao nhiêu cũng
         * mặc kệ mép hộp. Câu dài nhất đang dùng là "You have used all 2 ad
         * rewards for this item today" (44 ký tự) và "Level 188 progress will
         * be lost." — cả hai đều rộng hơn 330 điểm ở cỡ 20, nên chữ chạy thẳng
         * ra nền mờ hai bên. Đúng cái "text để 1 dòng dài chèn ra ngoài".
         *
         * setDimensions(w, 0) = khoá bề ngang, chiều cao tự nở theo số dòng.
         * Neo vẫn ở tâm nên nở đều hai phía quanh y đặt sẵn. Ba dòng cỡ 20 là
         * ±36 điểm: từ cy+18 nở ra cy-18..cy+54, vẫn nằm dưới đáy ruy-băng
         * (cy+55) và trên nóc nút chính (cy-24). Không cần bố cục lại.
         */
        this._popSub = new cc.LabelTTF('', RM_FONT, 20, cc.size(RM_POP_TEXT_W, 0),
                                       cc.TEXT_ALIGNMENT_CENTER);
        this._popSub.setColor(cc.color(96, 62, 24));
        this._popSub.setPosition(cx, cy + 18);
        this._popBox.addChild(this._popSub, 2);

        /**
         * ══ ĐỒNG XU ĐỨNG SAU DÒNG "+245 COINS" ══
         *
         * Chủ dự án: "text coins có icon coin phía sau". Cùng lý do với đồng xu
         * trên nút (khối chú thích ngay dưới): chữ COINS nói bằng tiếng Anh, còn
         * đồng xu thì ai nhìn cũng hiểu, và nó khớp với đồng xu đang chạy ở dải
         * trên bàn nên không phải học ký hiệu mới.
         *
         * Để RỜI khỏi _popSub chứ không ghép ký tự vào chuỗi: _popSub bị khoá bề
         * ngang bằng setDimensions nên nó tự xuống dòng, ghép thêm gì vào là có
         * ngày đồng xu rơi xuống dòng hai một mình.
         */
        this._popSubCoin = RMAssets.coin(RM_POP_SUB_COIN);
        if (this._popSubCoin) {
            this._popSubCoin.setVisible(false);
            this._popBox.addChild(this._popSubCoin, 2);
        }

        // Hai nút: chính (xanh lá) và phụ (cam). Toạ độ lấy từ RM_POP_* — mọi
        // số đo bám mép KEM chứ không bám mép hộp, xem đầu file.
        this._popMain = RMAssets.scale9('rm_btn_green', 190, RM_POP_MAIN_H);
        this._popMain.setPosition(cx, cy + RM_POP_MAIN_Y);
        this._popBox.addChild(this._popMain, 2);
        this._popMainLbl = new cc.LabelTTF('', RM_FONT, 20);
        this._popMainLbl.setColor(cc.color(255, 255, 255));
        this._popMainLbl.setPosition(cx, cy + RM_POP_MAIN_Y);
        this._popBox.addChild(this._popMainLbl, 3);

        /**
         * ══ GIÁ TRÊN NÚT PHẢI CÓ ĐỒNG XU ĐỨNG CẠNH ══
         *
         * Nhãn cũ viết "+5 MOVES (150)". Cái ngoặc đó không nói 150 là cái gì:
         * là 150 giây, 150 điểm, hay 150 nước? Chủ dự án đọc xong không hiểu —
         * mà đây lại đúng chỗ móc ví, chỗ tối kỵ để người chơi đoán mò.
         *
         * Chữa bằng ICON chứ không bằng chữ "coins": thêm chữ vào nhãn là nhãn
         * dài ra, rmFitLabel thu nhỏ lại, đọc còn khó hơn. Một đồng xu vàng
         * đứng ngay trước số là đọc phát hiểu, và đúng đồng xu đang hiện ở dải
         * trên bàn (#476) nên không phải học thêm ký hiệu mới.
         *
         * Hai node này nằm ngoài nhãn chính để _showPopup xếp lại được cả cụm —
         * "+5 MOVES" với "150" đổi bề ngang theo màn, gắn cứng là lệch.
         */
        this._popCoin = RMAssets.coin(RM_POP_COIN);
        if (this._popCoin) {
            this._popCoin.setVisible(false);
            this._popBox.addChild(this._popCoin, 3);
        }
        this._popCost = new cc.LabelTTF('', RM_FONT, 22);
        this._popCost.setColor(cc.color(255, 238, 170));
        this._popCost.setVisible(false);
        this._popBox.addChild(this._popCost, 3);

        this._popAlt = RMAssets.scale9('rm_btn_orange', 190, RM_POP_ALT_H);
        this._popAlt.setPosition(cx, cy + RM_POP_ALT_Y);
        this._popBox.addChild(this._popAlt, 2);
        this._popAltLbl = new cc.LabelTTF('', RM_FONT, 18);
        this._popAltLbl.setColor(cc.color(255, 255, 255));
        this._popAltLbl.setPosition(cx, cy + RM_POP_ALT_Y);
        this._popBox.addChild(this._popAltLbl, 3);
    },

    /**
     * @param altText để trống -> hộp chỉ còn MỘT nút, và nút đó phải tụt xuống
     *        giữa vùng nút (RM_POP_SOLO_Y). Giữ nguyên chỗ cũ thì đáy hộp hở
     *        một khoảng bằng cả cái nút, nhìn như thiếu mất thứ gì.
     * @param cost >0 -> nút chính mọc thêm ĐỒNG XU + số giá đứng sau nhãn, cả
     *        cụm canh giữa nút. 0/bỏ trống thì nút y như cũ.
     * @param fx true -> bắn pháo hoa sau hộp. Chỉ hộp THẮNG MÀN dùng; hộp mua
     *        đồ hay hộp hết nước mà cũng pháo hoa thì thành ăn mừng lúc thua.
     */
    _showPopup: function (title, sub, mainText, onMain, altText, onAlt, cost, fx) {
        var cy = this._H / 2;
        var showAlt = !!altText;

        RMAssets.setArcTitle(this._popTitle, title, RM_POP_TITLE_W);

        this._popSub.setString(sub || '');
        this._fitSub(sub || '');
        this._placeSub(sub || '');

        this._popMainLbl.setString(mainText || '');
        this._popAltLbl.setString(altText || '');
        rmFitLabel(this._popAltLbl, RM_POP_BTN_W);

        var mainY = cy + (showAlt ? RM_POP_MAIN_Y : RM_POP_SOLO_Y);
        this._popMain.setPosition(this._W / 2, mainY);
        this._placeMainLbl(mainY, cost > 0 ? cost : 0);

        this._popAlt.setVisible(showAlt);
        this._popAltLbl.setVisible(showAlt);
        this._onPopMain = onMain || null;
        this._onPopAlt = onAlt || null;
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
     */
    _popupEnter: function (fx) {
        this._popFx.stopAllActions();
        this._popFx.removeAllChildren();

        this._popBox.stopAllActions();
        this._popBox.setPosition(0, this._H * 0.42);
        this._popBox.runAction(
            cc.moveTo(0.34, cc.p(0, 0)).easing(cc.easeBackOut()));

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
     * ══ CHỮ PHỤ TO LÊN KHI CÂU NGẮN ══
     *
     * "Level 21" viết cỡ 20 giữa cái hộp rộng 330 thì bé như dòng ghi chú, mà
     * đó lại là thứ người chơi cần đọc nhất ở hộp OUT OF MOVES: đang thua màn
     * nào. Không thể phóng to CỨNG cả nhãn vì cùng nhãn đó còn phải chứa câu
     * dài nhất đang dùng — "You have used all 2 ad rewards for this item
     * today", 44 ký tự — cỡ 32 là tràn ra ngoài hộp.
     *
     * Nên chọn cỡ theo ĐỘ DÀI. Chữ RM_FONT rộng trung bình ~0,55 cỡ, mà lòng
     * kem cho 272 điểm, tức chứa được 272/(0,55*cỡ) ký tự trên một dòng:
     *   cỡ 32 -> 15 ký tự   ("Level 200" 9, "+245 COINS" 10)  ✔
     *   cỡ 24 -> 20 ký tự   ("Spend 900 coins?" 16)           ✔
     *   cỡ 20 -> 24 ký tự trở lên thì để nó tự xuống dòng như cũ.
     * Lấy ngưỡng 12 và 20 cho chắc, chừa chỗ cho chữ hoa và chữ rộng (W, M).
     *
     * Đổi fontSize chứ không setScale: phóng ảnh chữ đã nung ở cỡ 20 lên 1,6
     * lần là nhoè. Hộp mỗi ván mở vài lần nên dựng lại texture không đáng lo —
     * và chỉ gọi khi cỡ THỰC SỰ đổi.
     */
    _fitSub: function (s) {
        var want = s.length <= 12 ? 32 : (s.length <= 20 ? 24 : 20);
        if (this._popSubSize === want) return;
        this._popSubSize = want;
        this._popSub.setFontSize(want);
    },

    /**
     * ══ ĐỒNG XU SAU CHỮ: PHẢI ĐO CHỮ BẰNG NHÃN TẠM ══
     *
     * _popSub bị setDimensions(RM_POP_TEXT_W, 0) khoá bề ngang, nên
     * getContentSize().width của nó LUÔN trả về 272 bất kể chữ dài ngắn — lấy số
     * đó ra đặt đồng xu là xu văng hẳn ra ngoài mép hộp. Muốn biết chữ rộng thật
     * bao nhiêu thì phải dựng một nhãn KHÔNG khoá bề ngang, cùng phông cùng cỡ,
     * đo xong bỏ. Nhãn này không add vào cây node nên nó chết theo GC ngay.
     *
     * Chỉ gọi lúc mở hộp (vài lần một ván) nên dựng texture tạm không đáng lo.
     *
     * Cả cụm chữ + xu canh giữa hộp, không canh riêng chữ: canh riêng thì thêm
     * xu vào là chữ trông lệch hẳn sang trái (cùng bài với _placeMainLbl).
     */
    _placeSub: function (s) {
        var cx = this._W / 2, y = this._H / 2 + 18, GAP = 8;
        var coin = this._popSubCoin;
        // Chỉ dòng nói về XU mới có xu. Dòng "Level 21" hay "Spend 900 coins?"
        // mà cũng mọc xu thì hoặc vô nghĩa, hoặc thành hai lần nói cùng một thứ.
        if (!coin || !/^\+\d+\s+COINS?$/i.test(s)) {
            if (coin) coin.setVisible(false);
            this._popSub.setPosition(cx, y);
            return;
        }
        var m = new cc.LabelTTF(s, RM_FONT, this._popSubSize || 20);
        var tw = m.getContentSize().width;
        var cw = RM_POP_SUB_COIN + GAP;
        this._popSub.setPosition(cx - cw / 2, y);
        coin.setPosition(cx - cw / 2 + tw / 2 + GAP + RM_POP_SUB_COIN / 2, y);
        coin.setVisible(true);
    },

    /**
     * Xếp nhãn nút chính, kèm đồng xu + giá nếu nút này là nút móc ví.
     * Cả cụm canh giữa nút chứ không canh riêng từng phần: canh riêng thì thêm
     * đồng xu vào là chữ lệch hẳn sang trái.
     */
    _placeMainLbl: function (y, cost) {
        var cx = this._W / 2, GAP = 9, PAD = 4, lw, cw = 0, nw = 0;

        if (!cost) {
            rmFitLabel(this._popMainLbl, RM_POP_BTN_W);
            this._popMainLbl.setPosition(cx, y);
            if (this._popCoin) this._popCoin.setVisible(false);
            this._popCost.setVisible(false);
            return;
        }

        this._popCost.setString(String(cost));
        nw = this._popCost.getContentSize().width;
        cw = RM_POP_COIN + PAD + nw;
        // Chữ chỉ được lấy phần nút CÒN LẠI sau khi trừ cụm xu, nếu không nó
        // giãn hết bề ngang rồi đẩy đồng xu ra ngoài bo góc.
        rmFitLabel(this._popMainLbl, RM_POP_BTN_W - GAP - cw);
        lw = this._popMainLbl.getContentSize().width * this._popMainLbl.getScaleX();

        var left = cx - (lw + GAP + cw) / 2;
        this._popMainLbl.setPosition(left + lw / 2, y);
        if (this._popCoin) {
            this._popCoin.setPosition(left + lw + GAP + RM_POP_COIN / 2, y);
            this._popCoin.setVisible(true);
        }
        this._popCost.setPosition(left + lw + GAP + RM_POP_COIN + PAD + nw / 2, y);
        this._popCost.setVisible(true);
    },

    _hidePopup: function () {
        this._popup.setVisible(false);
        // Pháo hoa là repeatForever: không dừng tay thì nó cứ đẻ node vào một
        // lớp đã tắt hiển thị, chạy ngầm tới hết ván. Dừng vòng lặp TRƯỚC rồi
        // mới quét con, ngược lại là quét xong nó lại đẻ tiếp một quả.
        if (this._popFx) {
            this._popFx.stopAllActions();
            this._popFx.removeAllChildren();
        }
        if (this._popBox) {
            this._popBox.stopAllActions();
            this._popBox.setPosition(0, 0);
        }
        this._onPopMain = null;
        this._onPopAlt = null;
    },

    // ── bố cục lại khi banner đổi ───────────────────────────────────

    _relayout: function () {
        this._layoutCells();
        // Nút booster ĐẶT TRƯỚC thanh trên: _placeHud gọi tiếp _placeArm, mà
        // _placeArm bám theo vị trí nút đang lên nòng — đặt sau thì lớp lên nòng
        // đọc phải toạ độ của bố cục cũ và cái quầng sáng lệch khỏi nút.
        this._placeBoosters();
        this._placeHud();
        // Viên: dời theo lưới mới. Không dựng lại node, chỉ đặt lại vị trí + cỡ.
        var b = this._board, seen = {}, x, y, it, n;
        for (y = 0; y < b.h; y++) {
            for (x = 0; x < b.w; x++) {
                it = b.cells[b.idx(x, y)];
                if (!it || seen[it.id]) continue;
                seen[it.id] = true;
                n = this._nodes[it.id];
                if (!n) continue;
                var p = this._itemPos(it, x, y);
                n.setPosition(p.x, p.y);
            }
        }
        // Lớp phủ đổi cỡ ô nên phải dựng lại thật: xoá dấu rồi để _syncOverlays lo.
        for (var i = 0; i < this._ovState.length; i++) this._ovState[i] = null;
        this._syncOverlays();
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
            var cb = null, hitBtn = false;
            if (this._hit(loc, this._popMain, 190, RM_POP_MAIN_H)) {
                cb = this._onPopMain; hitBtn = true;
            } else if (this._popAlt.isVisible() &&
                       this._hit(loc, this._popAlt, 190, RM_POP_ALT_H)) {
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
                'LEAVE', function () { self0._quitToLobby(); });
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
                      na.runAction(cc.sequence(cc.moveTo(0.1, pc), cc.moveTo(0.1, pa))); }
            if (nc) { nc.stopAllActions(); nc.setScale(1);
                      nc.runAction(cc.sequence(cc.moveTo(0.1, pa), cc.moveTo(0.1, pc))); }
            return;
        }

        RMSound.playSwap();
        this._busy = true;
        this._chain = 0;
        if (na) { na.stopAllActions(); na.setScale(1); na.runAction(cc.moveTo(0.12, pc)); }
        if (nc) { nc.stopAllActions(); nc.setScale(1); nc.runAction(cc.moveTo(0.12, pa)); }
        this._refreshHud();

        var self = this;
        this.scheduleOnce(function () { self._runPhases(phases, 0); }, 0.13);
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
        for (var i = 0; i < (count || 3); i++) {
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
            this._syncAll();
            this._refreshHud();
            this._onSettled();
            return;
        }

        var dur = this._playPhase(phases[i], i);
        if (i >= 20)     dur *= 0.35;
        else if (i >= 8) dur *= 0.60;

        var self = this;
        this.scheduleOnce(function () { self._runPhases(phases, i + 1); }, dur);
    },

    /** Vẽ một nhịp. Trả về thời lượng (giây) để chỗ gọi hẹn nhịp kế. */
    _playPhase: function (ph, index) {
        var self = this, L = this._L, k, r, n, p;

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
                if (ph.add[k].born && ph.add[k].item) {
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

            this._spawnDebris(p.x, p.y, per, this._debrisColor(r.item), lag);
            if (origin || sweep) this._popAt(p.x, p.y, L.cell * 1.1, lag);

            // PHÌNH RA rồi mới XẸP + mờ dần. Bản trước chỉ phình rồi mờ trong
            // 0.14 giây, nhìn ra "ô biến mất" chứ không ra "ô bị phá vỡ".
            n.stopAllActions();
            n.runAction(cc.sequence(
                cc.delayTime(lag),
                cc.scaleTo(0.07, 1.34).easing(cc.easeOut(2)),
                cc.spawn(cc.scaleTo(0.13, 0.15), cc.fadeOut(0.13)),
                cc.removeSelf()));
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
        var moved = 0, born = {};
        for (k = 0; k < ph.add.length; k++) {
            r = ph.add[k];
            if (!r.item) continue;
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
                } else {
                    // Booster thả thẳng xuống ô: hiện tại chỗ, phóng ra.
                    n.setScale(0.2);
                    n.runAction(cc.scaleTo(0.14, 1.0));
                }
            } else {
                var fromY = (typeof r.from === 'number') ? r.from : this._board.h;
                var start = this._cellPos(r.x, Math.max(r.y + 1, fromY));
                var sy = Math.max(start.y, to.y + L.cell);
                n.setPosition(to.x, sy);
                n.setScale(1);
                n.setOpacity(255);
                n.setVisible(true);
                n.stopAllActions();
                // Viên còn rơi tiếp trong nhịp này: đừng chạy moveTo tới ô
                // nguồn, vòng 5 đưa nó đi một mạch tới đích cuối.
                // Rơi phải TĂNG TỐC rồi NÉN một cái lúc chạm chỗ. moveTo phẳng
                // cho ra viên trượt đều như thang máy — đó là gốc của "lúc rơi
                // hình chưa mượt". easeIn là trọng lực, scaleTo 1.14/0.88 rồi
                // trả về 1 là cú nện.
                if (!last[r.item.id]) {
                    n.runAction(cc.sequence(
                        cc.moveTo(0.22, to).easing(cc.easeIn(1.7)),
                        cc.scaleTo(0.05, 1.14, 0.86),
                        cc.scaleTo(0.07, 1.0, 1.0)));
                    this._maskFall(n, sy, to.y, 0.22, 1.7, 0);
                }
                moved++;
            }
        }

        // 5. Đưa từng viên tới đích cuối của nhịp.
        for (var id in last) {
            r = last[id];
            n = this._nodes[id];
            if (!n) continue;
            var p = this._itemPos(r.item, r.tx, r.ty);
            // Viên vừa "nở" đang phóng to: dừng hết hành động là mất cú phóng,
            // mà moveTo chạy song song được nên không cần dừng.
            var sy5 = n.getPositionY();
            if (!born[id]) n.stopAllActions();
            if (born[id]) {
                // Viên vừa "nở" đang phóng to, chồng thêm scaleTo là hỏng cú nở.
                n.runAction(cc.moveTo(0.20, p).easing(cc.easeIn(1.7)));
            } else {
                n.runAction(cc.sequence(
                    cc.moveTo(0.20, p).easing(cc.easeIn(1.7)),
                    cc.scaleTo(0.05, 1.14, 0.86),
                    cc.scaleTo(0.07, 1.0, 1.0)));
                this._maskFall(n, sy5, p.y, 0.20, 1.7, 0);
            }
            moved++;
        }

        // 6. Đếm mục tiêu.
        var gotAny = false;
        for (var g in ph.got) {
            if (!ph.got.hasOwnProperty(g)) continue;
            gotAny = true;
            // Nảy đúng cái icon vừa được cộng. Không có nó thì con số trên dải
            // đổi lặng lẽ giữa lúc cả bàn đang nổ tung — không ai kịp thấy, và
            // đó là một nửa lý do "chưa hiểu làm sao để qua level".
            var recs = this._goalByType[g];   // khoá đối tượng vốn là chuỗi, khớp thẳng
            if (recs) {
                for (var ri = 0; ri < recs.length; ri++) {
                    var rh = recs[ri].host;
                    rh.stopAllActions();
                    rh.setScale(1);
                    rh.runAction(cc.sequence(cc.scaleTo(0.09, 1.28), cc.scaleTo(0.13, 1.0)));
                }
            }
        }
        if (gotAny) {
            RMSound.playCollect();
            if (ph.got[RM_G.COIN]) RMSound.playCoin();
        }

        if (hasRm) { RMSound.playMatch(this._chain); this._chain++; }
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
        // 0.24 chứ không 0.22: cú rơi giờ dài 0.20-0.22 rồi mới tới cú nện. Cắt
        // đúng lúc viên chạm chỗ là nhịp sau ập vào giữa cú nện.
        var dur = moved > 0 ? 0.24 : (hasRm ? 0.18 : 0.10);
        dur += maxLag;
        if (ph.fx.length && dur < 0.34) dur = 0.34;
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
                this._popAt(p.x, p.y, L.cell * 1.2, lag + 0.06);
                this._spawnDebris(p.x, p.y, 2, col, lag + 0.06);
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
            this._sparkBurst(p.x, p.y, 16, L.cell * 4, cc.color(235, 246, 255));
            this._fxChunks(p.x, p.y, 14, L.cell * 3.2, cc.color(225, 244, 255));
            this._smokePuff(p.x, p.y, L.cell * 3.0, 5, cc.color(226, 242, 255));
            this._shake(L.cell * 0.34, 0.38);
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
            this._sparkBurst(p.x, p.y, 10, L.cell * 1.8, cc.color(255, 226, 170));
            // Bệ phóng: một vành nhỏ + khói còn đọng lại sau khi hai quả đã bay
            // đi. Không có khói thì chỗ phóng sạch bong ngay lập tức, nhìn như
            // hai quả hoả tiễn tự sinh ra từ hư không.
            this._shockRing(p.x, p.y, L.cell * 2.2, cc.color(255, 232, 176), 0);
            this._smokePuff(p.x, p.y, L.cell * 1.7, 3, cc.color(255, 226, 180));
            this._shake(L.cell * 0.20, 0.26);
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
            for (var i = 0; i < 12; i++) {
                var y2 = RMAssets.ray(full * 0.5, cc.color(255, 226, 150),
                                      L.cell * 0.30);
                if (!y2) break;
                y2.setRotation(i * 30);
                y2.setOpacity(230);
                g.addChild(y2, 0);
            }
            g.setScale(0.2);
            g.runAction(cc.sequence(
                cc.scaleTo(0.16, 1.0).easing(cc.easeOut(2)),
                cc.spawn(cc.scaleTo(0.24, 1.3), cc.fadeOut(0.24)),
                cc.removeSelf()));
            this._sparkBurst(p.x, p.y, 10, L.cell * rr, cc.color(255, 214, 140));
            /*
             * Bộ ba mới của quả bom, mỗi cái một việc:
             *   vành xung kích nở đúng bằng vùng sát thương (2r+1 ô) — người
             *     chơi đọc được TẦM nổ ngay cả khi quầng sáng đã tắt;
             *   mảnh khối văng ra rồi rơi xuống — cho vụ nổ có vật chất;
             *   khói đọng lại nửa giây — cho vụ nổ có phần "sau".
             */
            this._shockRing(p.x, p.y, full * 0.92, cc.color(255, 224, 150), 0.02);
            this._fxChunks(p.x, p.y, 12, L.cell * rr * 1.1,
                           cc.color(255, 216, 150));
            this._smokePuff(p.x, p.y, L.cell * rr * 1.2, 4,
                            cc.color(255, 222, 168));
            // Bom nổ thì bàn cờ RUNG. Không rung thì dù có quầng sáng, vụ nổ vẫn
            // nhẹ hều — đây là nửa còn lại của "bom nổ chỉ thấy mất ô".
            this._shake(L.cell * 0.26, 0.32);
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
            this._sparkBurst(p.x, p.y, 12, L.cell * 2.4, cc.color(220, 240, 255));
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
            this._sparkBurst(p.x, p.y, 8, L.cell * 1.7, cc.color(225, 245, 255));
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
                self2._sparkBurst(p.x, p.y, 12, L.cell * 2.0,
                                  cc.color(225, 245, 255));
                self2._shockRing(p.x, p.y, L.cell * 2.3,
                                 cc.color(210, 240, 255), 0);
                self2._fxChunks(p.x, p.y, 8, L.cell * 1.8,
                                cc.color(220, 242, 255));
                self2._smokePuff(p.x, p.y, L.cell * 1.5, 3,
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

        if (b.moves <= 3 && b.moves > 0) RMSound.playWarn();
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
        this.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () {
            self._winPopup(res.coins, hasNext, soloEnd, next);
        })));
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
            0, true);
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
            _showRevivePopup(this,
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
            canPay ? RM_REVIVE_COST : 0);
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
