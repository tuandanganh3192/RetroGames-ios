/**
 * Game2048GameLayer.js — màn chơi 2048.
 *
 * Renderer  : cc.DrawNode (KHÔNG dùng canvas 2D API — JSB không có)
 * Input     : cc.EventListener.KEYBOARD + cc.EventListener.TOUCH_ALL_AT_ONCE
 * Game loop : scheduleUpdate()
 * Text      : ccui.Text
 * Coords    : gốc dưới-trái, Y hướng lên. Mọi phép tính chỉ số nằm ở Game2048Defs.js;
 *             file này KHÔNG được tự viết `row * n + col` ở đâu cả.
 *
 * ═══ BỐN THỨ ĐỔI SO VỚI BẢN TRƯỚC ═══════════════════════════════════════════
 *
 * 1. MÀN DỌC. Bản trước chạy khung ngang 800x500 vì dòng khai game trong
 *    CasualGameList thiếu cờ `portrait: true`, và cả bố cục được dựng theo khung đó:
 *    bàn cờ dán sát lề trái, còn nửa phải là một cột chữ (SCORE, BEST, NEXT TILE, TOP
 *    TILE, MOVES, MERGES, GAMES, ALL-TIME TILE, TOTAL MERGES, hai dòng hướng dẫn phím)
 *    — mười một con số cho một game có đúng hai con số đáng nhìn. Bản này là khung dọc
 *    500x800 (xem GUIs.runJSGameScene: FIXED_WIDTH, bề ngang ghim 500, chiều cao dôi
 *    theo máy), bàn cờ chiếm gần trọn bề ngang, và HUD rút về đúng những gì có trong
 *    ảnh minh hoạ: tiêu đề, hai hộp Score/Best, hai nút Pause/Restart.
 *
 * 2. CỠ BÀN LÀ THAM SỐ. `G2_GRID = 4` biến mất; cỡ bàn đi vào từ sảnh và nằm ở
 *    this._N. Xem chú thích đầu Game2048Defs.js về việc gom hết phép tính chỉ số ra
 *    một file — đó là điều kiện để chuyện này không rò rỉ chỗ nào.
 *
 * 3. BỎ HOÀN TÁC. Bản trước có "hoàn tác 3 lượt". Đã gỡ hẳn, cùng ba nút item của ảnh
 *    minh hoạ (undo / đũa thần / búa) — mà undo chính là một trong ba nút đó. Lý do
 *    xếp nó vào ITEM chứ không phải chức năng cơ bản: nó có SỐ LƯỢT, tức là một tài
 *    nguyên tiêu hao; mọi thứ có số lượt đều tự nhiên đi tới cửa "hết lượt thì xem
 *    quảng cáo lấy thêm", và đó đúng là định nghĩa của item. Pause và Restart thì
 *    không có số lượt, bấm bao nhiêu lần cũng được — nên chúng ở lại.
 *    Cửa cứu ván vẫn còn nguyên: _checkOver mở popup hồi sinh -> _revive.
 *
 * 4. TẤT CẢ VẼ LẠI THEO ẢNH MINH HOẠ. Khối bo góc thay cho chữ nhật vuông góc; nền
 *    kem ấm có vân mờ; khung bàn nâu xám; nút là khối nâu đặc có gờ dưới.
 *
 * ═══ GIỮ NGUYÊN (ba thứ bản trước làm đúng, đừng phá) ═══════════════════════
 *
 *  • Ô TRƯỢT CÓ HÌNH. Không có pha trượt thì ô nhảy cóc trong một khung hình và không
 *    ai nhìn ra ô nào ghép với ai.
 *  • THẮNG RỒI CHƠI TIẾP. Chạm 2048 chỉ bật băng-rôn, KHÔNG đổi _state — bản đầu tiên
 *    của game này khoá bàn ngay lúc thắng, tức là chặn đúng cái thứ giữ chân người
 *    chơi 2048.
 *  • TIẾNG GHÉP LÊN CAO DẦN theo giá trị (Game2048SoundEngine.js), rải ra theo thời
 *    gian nên một nước ghép dây chuyền phát ra một câu nhạc đi lên.
 */

// ══ VẾT CHÂN ĐỂ SOI CRASH ══════════════════════════════════════════════════════
//
// Bản release VẪN in cc.log ra logcat (tag "cocos2d-x debug info"): chỉ macro CCLOG
// bên C++ mới bị cắt, còn cocos2d::log() mà cc.log gọi xuống thì luôn sống. Đây là
// cách DUY NHẤT còn lại để biết game chết ở bước nào, vì máy test không root nên
// không đọc được tombstone có ký hiệu, mà backtrace thì chỉ có mỗi một dòng địa chỉ
// trần trong vùng mã sinh động.
//
// Cách dùng: chạy tới lúc chết rồi đọc `logcat -d | grep G2TRACE | tail`. Dòng cuối
// cùng chính là bước cuối cùng chạy trót lọt.
//
// Đã bắt được thủ phạm (xem chú thích dài ở _syncTiles) nên để tắt. Giữ nguyên bộ vết
// chân này chứ đừng xoá: nó là thứ duy nhất soi được vào bản release trên máy không
// root, và nếu crash quay lại thì chỉ cần bật một dòng.
var G2_TRACE = false;
function g2t(s) { if (G2_TRACE) cc.log('G2TRACE ' + s); }

// ══ CÔNG TẮC CẮT KHỐI ĐỂ KHOANH VÙNG CRASH ═════════════════════════════════════
//
// Crash là SIGSEGV trên GLThread, địa chỉ lỗi lúc thì rỗng lúc thì rác — tức là hỏng
// vùng nhớ chứ không phải một con trỏ rỗng cố định. Không root được máy nên không có
// backtrace có ký hiệu; cách còn lại là tắt từng khối rồi đo xem khối nào tắt đi thì
// game sống.
//
// PHẢI VỀ false TRƯỚC KHI PHÁT HÀNH. Bật lên là bàn cờ đứng hình.
var G2_NODRAW = false;   // bỏ hẳn lượt cập nhật ô mỗi khung

var Game2048GameLayer = cc.Layer.extend({

    // ── ctor ───────────────────────────────────────────────────────────
    /**
     * @param size   cỡ bàn (4/5/6/8). Bỏ trống thì lấy lựa chọn đã lưu — cửa này để
     *               CasualAds hay code cũ gọi `new Game2048GameLayer()` vẫn chạy.
     * @param scene  scene cha, để nút EXIT quay về sảnh. Bỏ trống thì tra runningScene.
     */
    ctor: function (size, scene) {
        this._super();

        this._scene = scene || null;
        this._N = (G2_SIZES.indexOf(size) >= 0) ? size : G2Profile.size();

        var ws = cc.director.getWinSize();
        this._W = ws.width;
        this._H = ws.height;
        this._m = g2Metrics(this._N, this._W, this._H);

        // Popups.js dùng chung đọc hai field này: popup hồi sinh của CasualAds bật ra
        // giữa màn chơi nên nó phải mang đúng font và đúng tông màu của game.
        this._uiFont     = G2_FONT;
        this._popupTheme = g2PopupTheme();

        this._tiles     = [];     // mỗi ô một node vẽ sẵn — xem _syncTiles
        this._popups    = [];
        this._popupNext = 0;
        this._particles = [];
        this._mergeSnd  = [];     // nốt ghép đang chờ tới lượt kêu — xem _scheduleMergeSound
        this._spawns    = {};
        this._pops      = {};
        this._anim      = null;
        this._board     = [];

        this._hud       = [];     // vùng chạm của HUD
        this._modal     = null;   // node bảng tạm dừng / kết ván
        this._modalHit  = [];

        this._state      = 'playing';
        this._score      = 0;
        this._maxTile    = 0;
        this._moves      = 0;
        this._merges     = 0;
        this._elapsed    = 0;
        this._wonShown   = false;
        this._bestShown  = false;
        this._bannerTime  = 0;
        this._bannerTotal = 0;
        this._bannerH     = 0;   // chiều cao dải quảng cáo neo dưới, xem onEnter

        this._touchX = 0; this._touchY = 0; this._swipeBlocked = false;

        this._buildStatic();
        this._buildHUD();
        this._startGame();
        this._setupInput();
        G2048Sound.init();
        this.scheduleUpdate();
        return true;
    },

    /**
     * Cửa cũ. Bản trước là `layer.init()` sau khi new, và CasualAds/mã cũ có thể còn
     * gọi. ctor đã làm hết rồi nên đây chỉ là chỗ đỡ đòn, KHÔNG được dựng lại gì —
     * dựng lại là có hai bộ nhãn chồng lên nhau.
     */
    init: function () { return true; },

    /**
     * ═══ BANNER NEO DƯỚI ═══
     *
     * Ngoại lệ của quy ước "casual thì neo trên" (xem CasualAds.attachBanner), và
     * có lý do riêng: đỉnh màn 2048 là dải HUD dày 148 điểm — tên game, hai hộp
     * SCORE/BEST, hàng nút Pause/Restart — nên neo trên là đè thẳng vào chỗ bấm.
     * Đáy màn thì ngược lại: dưới bàn cờ không có nút nào, chỉ có hai dòng chữ
     * thống kê, và luật chơi là VUỐT trên mặt bàn chứ không chạm đáy.
     *
     * Bàn cờ tránh banner bằng tham số `bot` của g2Metrics chứ không vẽ đè lên:
     * banner là View Android nằm trên toàn bộ mặt game, chạm vào là tính click
     * quảng cáo — vuốt trúng nó thì vừa mất nước đi vừa tạo click rác.
     *
     * Banner thường về MUỘN 1-3 giây sau khi màn đã dựng, nên _onBannerHeight
     * phải sửa được bố cục giữa ván. Nó không dựng lại gì cả (bản trước bỏ hẳn
     * banner ở đây vì tưởng phải dựng lại): bàn cờ và nhãn ô đều được đặt lại vị
     * trí theo this._m ở MỖI khung hình, nên đổi this._m là xong; chỉ ba cái nhãn
     * đặt-một-lần bên dưới là phải tự tay dời.
     */
    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'Game2048', function (h) {
            self._onBannerHeight(h);
        }, MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    },

    _onBannerHeight: function (h) {
        if (this._bannerH === h) return;
        this._bannerH = h;
        this._m = g2Metrics(this._N, this._W, this._H, h);
        // Không phải vẽ lại ô nào: hình ô được vẽ sẵn theo _baseCell, còn chênh lệch
        // cỡ ô sau khi banner về thì _syncTiles nuốt vào hệ số setScale.
        this._layoutFloating();
    },

    // ══ DỰNG GIAO DIỆN ═════════════════════════════════════════════════

    /**
     * Nền + vân, vẽ ĐÚNG MỘT LẦN vào một DrawNode riêng.
     *
     * Vân nền là hơn ba mươi đường chéo. Nhét chúng vào _dn (thứ bị clear() rồi vẽ lại
     * mỗi khung hình) là mỗi khung tốn thêm ngần ấy lệnh vẽ cho một cái nền không bao
     * giờ đổi — trên bàn 8x8 thì _dn đã phải đẩy 64 khối bo góc mỗi khung rồi.
     */
    _buildStatic: function () {
        var bg = new cc.DrawNode();
        g2FillRect(bg, 0, 0, this._W, this._H, G2_C.bg);
        g2DrawGrain(bg, this._W, this._H, G2_C.grain);
        this.addChild(bg, 0);

        // _dnFix giữ mọi thứ KHÔNG đổi trong lúc chơi: hai hộp điểm, hai nút, nhãn cỡ
        // bàn, khung bàn và 64 ô trống. Chúng chỉ đổi khi bố cục đổi (banner về), nên
        // vẽ lại chúng mỗi khung hình là vô ích — mà cái vô ích ấy chiếm tới ba phần tư
        // số hình của mỗi khung. Xem chú thích dài ở _syncTiles.
        this._dnFix = new cc.DrawNode();
        this.addChild(this._dnFix, 1);

        // _dn giờ CHỈ còn hạt nổ. Các ô có số đã dọn sang node riêng của từng ô
        // (xem _buildHUD / _syncTiles), nên node này thường rỗng và cả clear() lẫn
        // drawDot chỉ chạy ở những khung hình thật sự có hạt.
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 12);
        this._fxOn = false;    // khung trước có vẽ hạt không — để biết lúc nào cần xoá
    },

    /**
     * Vẽ phần khung cố định. Gọi lại đúng lúc bố cục đổi, không gọi trong vòng lặp.
     */
    _drawFixed: function () {
        if (!this._chipScore) return;      // _buildHUD chưa chạy xong
        var dn = this._dnFix, m = this._m, N = this._N, r, c, pos;

        dn.clear();
        g2FillRound(dn, this._chipScore.x, this._chipScore.y,
                    this._chipScore.w, this._chipScore.h, 12, G2_C.chip);
        g2FillRound(dn, this._chipBest.x, this._chipBest.y,
                    this._chipBest.w, this._chipBest.h, 12, G2_C.chip);

        this._drawSquareBtn(this._btnPause, G2_C.btn, dn);
        this._drawSquareBtn(this._btnRestart, G2_C.btn, dn);
        this._drawPauseIcon(this._btnPause.x + this._btnPause.w / 2,
                            this._btnPause.y + this._btnPause.h / 2, 18, G2_C.onDark, dn);
        this._drawRestartIcon(this._btnRestart.x + this._btnRestart.w / 2,
                              this._btnRestart.y + this._btnRestart.h / 2, 10, G2_C.onDark, dn);
        g2FillRound(dn, this._pill.x, this._pill.y, this._pill.w, this._pill.h, 17, G2_C.hole);

        g2FillRound(dn, m.x, m.y, m.w, m.w, m.rFrame, G2_C.board);
        for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
                pos = this._cellPos(r, c);
                g2FillRound(dn, pos.x, pos.y, m.cell, m.cell, m.rCell, G2_C.hole);
            }
        }

        // Hộp TOP / MOVES dưới bàn. _layoutFloating để null khi dải dưới quá hẹp.
        if (this._statPill) {
            var sp = this._statPill;
            g2FillRound(dn, sp.x, sp.y, sp.w, sp.h, 16, G2_C.hole);
            g2FillRect(dn, sp.x + sp.w / 2 - 1, sp.y + 10, 2, sp.h - 20, G2_C.board);
        }
    },

    /** ccui.Text tiện tay. anchor mặc định giữa. */
    _text: function (str, size, col, x, y, z, ax, ay) {
        var t = new ccui.Text(str, G2_FONT, size);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, ay === undefined ? 0.5 : ay));
        t.setPosition(x, y);
        t.setColor(g2c(col));
        this.addChild(t, z === undefined ? 10 : z);
        return t;
    },

    /**
     * Dải đầu màn + hai nút, đúng bố cục ảnh minh hoạ:
     *
     *   [2048]                              [SCORE][BEST]
     *   [⏸][↻]                                      [4x4]
     *
     * Bên phải hàng nút, ảnh gốc có ba nút item — đã BỎ HẲN theo yêu cầu. Chỗ trống ấy
     * không để trơ: nó nhận một cái nhãn nhỏ ghi cỡ bàn đang chơi. Không phải item
     * (không bấm được, không có số lượt), nhưng cần thiết vì từ bản này người chơi có
     * bốn cỡ bàn để chọn và hai ván 5x5/6x6 nhìn từ xa rất giống nhau — không có nhãn
     * thì mở app lên giữa chừng không biết mình đang ở bàn nào.
     */
    _buildHUD: function () {
        var W = this._W, H = this._H, m = this._m;

        this._text('2048', 42, G2_C.ink, G2_MARGIN, H - 52, 10, 0, 0.5);

        // Hai hộp điểm. Toạ độ nhớ lại để _drawFixed vẽ khối nền một lần.
        var cw = 116, ch = 64, cy = H - 84;
        this._chipBest  = { x: W - G2_MARGIN - cw, y: cy, w: cw, h: ch };
        this._chipScore = { x: this._chipBest.x - 10 - cw, y: cy, w: cw, h: ch };

        this._text('SCORE', 12, G2_C.onDarkDim,
                   this._chipScore.x + cw / 2, cy + ch - 17, 10);
        this._text('BEST', 12, G2_C.onDarkDim,
                   this._chipBest.x + cw / 2, cy + ch - 17, 10);
        this._lblScore = this._text('0', 26, G2_C.onDark, this._chipScore.x + cw / 2, cy + 21, 10);
        this._lblBest  = this._text('0', 26, G2_C.onDark, this._chipBest.x + cw / 2, cy + 21, 10);

        // Hàng nút. 46 là mốc dưới của vùng chạm dễ bấm trên máy thật; 54 thì ngón cái
        // đặt xuống là trúng ngay, không phải nhắm.
        var bs = 54, by = H - 156;
        this._btnPause   = { x: G2_MARGIN,           y: by, w: bs, h: bs, act: 'pause' };
        this._btnRestart = { x: G2_MARGIN + bs + 12, y: by, w: bs, h: bs, act: 'restart' };
        this._hud = [this._btnPause, this._btnRestart];

        this._pill = { x: W - G2_MARGIN - 90, y: by + 8, w: 90, h: 38 };
        this._text(this._N + 'x' + this._N, 18, G2_C.ink,
                   this._pill.x + this._pill.w / 2, this._pill.y + this._pill.h / 2, 10);

        // ── Nhãn "trôi" theo bố cục ────────────────────────────────────
        //
        // Hộp thống kê và dòng gợi ý nằm DƯỚI bàn, băng-rôn mốc nằm TRÊN bàn. Tất cả
        // đều được đặt-một-lần nên khi banner quảng cáo về muộn và bàn cờ dời chỗ thì
        // phải dời theo — việc của _layoutFloating, gọi cả ở đây lẫn lúc banner đổi.
        //
        // TOP và MOVES tách thành nhãn-nhỏ + số-to thay vì một dòng
        // "TOP 128    MOVES 42" cỡ 13: dòng đó có hai con số trộn lẫn với hai chữ cùng
        // cỡ cùng màu, mắt phải ĐỌC mới tách ra được. Số cỡ 24 dưới một nhãn cỡ 12 thì
        // liếc một cái là thấy.
        this._lblTopCap = this._text('TOP',   12, G2_C.inkSoft, W / 2, 0, 10);
        this._lblTopVal = this._text('0',     24, G2_C.ink,     W / 2, 0, 10);
        this._lblMovCap = this._text('MOVES', 12, G2_C.inkSoft, W / 2, 0, 10);
        this._lblMovVal = this._text('0',     24, G2_C.ink,     W / 2, 0, 10);
        this._statPill  = null;

        this._lblHint   = this._text('Swipe to move', 16, G2_C.inkSoft, W / 2, 0, 10);
        this._lblBanner = this._text('', 34, G2_C.play, W / 2, 0, 25);
        this._layoutFloating();

        // ── Rổ ô: mỗi ô một node vẽ sẵn, nhãn số là CON của nó ─────────
        //
        // Một node cho mỗi ô của bàn; pha trượt đẩy tối đa n*n ô nên ngần này đủ cho cả
        // hai trạng thái. Nhãn làm con để một lời setPosition/setScale lên node cha là
        // cả khối lẫn con số cùng chạy — đúng bằng số lệnh của bản cũ mà không phải
        // đồng bộ hai chỗ.
        //
        // _baseCell là cỡ ô lúc CHƯA có banner, tức cỡ TO NHẤT (banner về là bàn co
        // lại). Hình ô và cỡ chữ đều dựng theo nó, rồi mọi thay đổi về sau chỉ còn là
        // setScale co xuống — không lần nào phải phóng to, vì phóng to một nhãn là kéo
        // giãn ảnh trong atlas và chữ sẽ nhoè.
        var i, total = this._N * this._N;
        this._baseCell = this._m.cell;              // cỡ ô lúc CHƯA có banner
        this._lblBase  = g2FontSize(this._baseCell, 2);
        for (i = 0; i < total; i++) {
            var node = new cc.DrawNode();
            this.addChild(node, 11);
            node.setVisible(false);

            var lbl = new ccui.Text('', G2_FONT, this._lblBase);
            lbl.setAnchorPoint(cc.p(0.5, 0.5));
            lbl.setPosition(0, 0);
            node.addChild(lbl, 1);

            this._tiles.push({ node: node, lbl: lbl, val: -1, ratio: 1 });
        }

        for (i = 0; i < 6; i++) {
            var p = new ccui.Text('', G2_FONT, 26);
            p.setAnchorPoint(cc.p(0.5, 0.5));
            p.setVisible(false);
            this.addChild(p, 15);
            this._popups.push({ node: p, life: 0, x: 0, y: 0 });
        }
    },

    /**
     * Đặt lại ba nhãn trôi theo this._m. Gọi lúc dựng và mỗi lần banner đổi cao.
     *
     * DẢI DƯỚI = từ mép trên banner (m.bot) tới đáy bàn (m.y), chỗ của hai dòng
     * thống kê. Cần chừng 56 điểm; hẹp hơn thì ẨN HẲN chứ không nhồi — đè lên bàn
     * hay đè lên quảng cáo đều tệ hơn là không có. Đây cũng là lý do phải tính
     * theo m.bot chứ không theo 0: dải trống thật sự bắt đầu từ mép banner.
     *
     * DẢI TRÊN = từ đỉnh bàn tới đáy HUD (m.headBot), chỗ của băng-rôn mốc
     * ('2048! KEEP GOING', 'NEW BEST!', 'REVIVED'). Trước đây băng-rôn nằm GIỮA
     * BÀN: chữ 30 điểm đè lên đúng những con số người chơi đang đọc, vừa không đọc
     * nổi chữ vừa mất luôn thế cờ trong hai giây. Dải này thì trống hoàn toàn và
     * nằm ngay dưới hộp SCORE — mắt vốn đã ở đó sau mỗi nước ghép.
     */
    _layoutFloating: function () {
        var m = this._m, W = this._W;

        // Hộp thống kê cao 52 và cần lề trên dưới; dòng gợi ý cần thêm chừng 30 nữa.
        // Hai ngưỡng riêng chứ không một cái: dải dưới hẹp thì thà bỏ dòng gợi ý (nó
        // chỉ cần cho ván đầu đời) và giữ lại hai con số, còn hơn giấu cả hai.
        var pillH = 52;
        var lowH  = m.y - m.bot;
        var showPill = (lowH >= pillH + 12);
        var showHint = (lowH >= pillH + 42);

        this._lblTopCap.setVisible(showPill);
        this._lblTopVal.setVisible(showPill);
        this._lblMovCap.setVisible(showPill);
        this._lblMovVal.setVisible(showPill);
        this._lblHint.setVisible(showHint);

        if (showPill) {
            var pw = Math.min(W - G2_MARGIN * 2, 330);
            // Có dòng gợi ý thì hộp dán sát đáy bàn và nhường phần dưới cho nó; không
            // có thì hộp đứng giữa dải trống.
            var py = showHint ? (m.y - 10 - pillH) : (m.bot + (lowH - pillH) / 2);
            this._statPill = { x: Math.round((W - pw) / 2), y: Math.round(py),
                               w: pw, h: pillH };

            var lcx = this._statPill.x + pw * 0.25;
            var rcx = this._statPill.x + pw * 0.75;
            this._lblTopCap.setPosition(lcx, this._statPill.y + 38);
            this._lblTopVal.setPosition(lcx, this._statPill.y + 18);
            this._lblMovCap.setPosition(rcx, this._statPill.y + 38);
            this._lblMovVal.setPosition(rcx, this._statPill.y + 18);

            if (showHint) {
                this._lblHint.setPosition(W / 2, m.bot + (this._statPill.y - m.bot) / 2);
            }
        } else {
            this._statPill = null;
        }

        // Cỡ chữ băng-rôn co theo dải trống phía trên bàn: 34 là mốc đẹp ở khung
        // dọc, nhưng nhánh khung ngang fallback của runJSGameScene chỉ chừa lại
        // vài chục điểm ở đây.
        //
        // Băng-rôn có pha bung ra tới 1.15 lần (xem update), nên cỡ chữ tính ở đây
        // phải chừa chỗ cho pha đó: lấy 0.54 chứ không phải 0.62 của bản trước.
        var topH = m.headBot - (m.y + m.w);
        this._lblBanner.setPosition(W / 2, m.y + m.w + topH / 2);
        this._lblBanner.setFontSize(Math.max(16, Math.min(34, Math.round(topH * 0.54))));

        // Bố cục vừa đổi: khung cố định phải vẽ lại một lần, và phần động cũng vậy.
        this._drawFixed();
        this._dnDirty = true;
    },

    // ══ VÒNG ĐỜI VÁN ═══════════════════════════════════════════════════

    _startGame: function () {
        g2t('VAN MOI');
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._closeModal();
        this._board     = g2NewBoard(this._N);
        this._score     = 0;
        this._state     = 'playing';
        this._wonShown  = false;
        this._bestShown = false;
        this._maxTile   = 0;
        this._moves     = 0;
        this._merges    = 0;
        this._elapsed   = 0;
        this._spawns    = {};
        this._pops      = {};
        this._anim      = null;
        this._particles.length = 0;
        this._mergeSnd.length  = 0;
        this._bannerTime  = 0;
        this._bannerTotal = 0;
        this._dnDirty     = true;
        this._lblBanner.setString('');

        this._spawn(true);
        this._spawn(true);
        this._updateHUD();
    },

    _spawn: function (silent) {
        var e = g2EmptyCells(this._board);
        if (!e.length) return;
        var idx = e[Math.floor(Math.random() * e.length)];
        var val = Math.random() < 0.9 ? 2 : 4;
        this._board[idx] = val;
        this._spawns[idx] = G2_SPAWN_DUR;
        if (val > this._maxTile) this._maxTile = val;
        if (!silent) G2048Sound.playSpawn();
    },

    /**
     * Nhận một nước đi. Mọi phép tính do g2PlanMove lo; ở đây chỉ còn việc bật pha
     * hoạt hoạ. Trả null nghĩa là vuốt vào tường mà không ô nào nhúc nhích — KHÔNG
     * sinh ô mới, đúng luật 2048.
     */
    _move: function (dir) {
        if (this._state !== 'playing' || this._anim || this._modal) return;
        var plan = g2PlanMove(this._board, this._N, dir);
        if (!plan) return;

        G2048Sound.playMove();
        plan.t = 0;
        this._anim = plan;
    },

    /** Chốt pha trượt: gắn bàn cờ mới, chấm điểm, nổ hiệu ứng, sinh ô mới. */
    _commitMove: function () {
        var a = this._anim;
        this._anim = null;
        this._board = a.newBoard;
        this._moves += 1;
        g2t('commit#' + this._moves + ' merged=' + a.mergedCells.length);

        var i, m = this._m, reachedNewMax = 0;

        for (i = 0; i < a.mergedCells.length; i++) {
            var mc = a.mergedCells[i];
            this._pops[mc.idx] = G2_POP_DUR;
            this._merges += 1;
            var c = this._cellCenter(g2RowOf(mc.idx, this._N), g2ColOf(mc.idx, this._N));
            this._burst(c.x, c.y, g2c(g2TileColor(mc.val).bg), 6 + Math.min(10, i * 2), 90);
            if (mc.val > this._maxTile) {
                this._maxTile = mc.val;
                reachedNewMax = mc.val;
            }
        }

        // Nghe thành một câu nhạc đi lên: sắp tăng dần rồi rải ra theo thời gian. Bắn
        // cùng lúc thì bốn nốt chồng thành một hợp âm và mất hẳn cảm giác leo bậc.
        a.mergedCells.sort(function (x, y) { return x.val - y.val; });
        for (i = 0; i < a.mergedCells.length; i++) {
            this._scheduleMergeSound(a.mergedCells[i].val, i * G2_MERGE_GAP);
        }

        if (a.gained > 0) {
            this._score += a.gained;
            // Bay lên NGAY DƯỚI hộp SCORE chứ không lơ lửng trên đỉnh bàn: mắt người
            // chơi phải tìm số điểm ở đâu thì cho điểm cộng đi về đúng đó.
            //
            // 40 điểm dưới đáy hộp, và tầm bay của popup (18/s trong 1,33s) chỉ hơn 24
            // — cố tình để nó TẮT TRƯỚC KHI chạm hộp. Bay vào trong hộp thì chữ '+32'
            // che đúng con số tổng mà nó vừa cộng vào, hỏng cả hai. Cột này không có gì
            // khác: hai nút nằm hẳn bên trái, nhãn cỡ bàn lệch phải hơn trăm điểm.
            this._popup(this._chipScore.x + this._chipScore.w / 2,
                        this._chipScore.y - 40, '+' + a.gained, G2_C.play);

            // Ghi kỷ lục NGAY mỗi nước, không đợi kết ván: Android giết app lúc nào
            // cũng được. noteScore trả true đúng lần VỪA vượt kỷ lục cũ (và chỉ khi
            // từng có kỷ lục — ván đầu tiên đời người thì không hô hào gì).
            if (G2Profile.noteScore(this._N, this._score) && !this._bestShown) {
                this._bestShown = true;
                G2048Sound.playNewBest();
                this._banner('NEW BEST!', 2.4);
            }
        }
        G2Profile.noteTile(this._N, this._maxTile);

        // Chạm 2048 lần đầu: chúc mừng rồi CHƠI TIẾP. Không đổi _state, không khoá bàn.
        if (!this._wonShown && this._maxTile >= G2_WIN_VAL) {
            this._wonShown = true;
            G2048Sound.playWin();
            this._banner('2048! KEEP GOING', 3.4);
        } else if (reachedNewMax >= 128) {
            G2048Sound.playMilestone();
            this._banner('' + reachedNewMax + '!', 2.2);
        }

        g2t('commit#' + this._moves + ' -> spawn');
        this._spawn(false);
        g2t('commit#' + this._moves + ' -> checkOver');
        this._checkOver();
        g2t('commit#' + this._moves + ' -> hud');
        this._updateHUD();
        g2t('commit#' + this._moves + ' xong');
    },

    /**
     * ══ TUYỆT ĐỐI KHÔNG scheduleOnce Ở ĐÂY ═════════════════════════════════════
     *
     * Bản trước gọi `this.scheduleOnce(function () { ... }, delay)` cho TỪNG nốt của
     * TỪNG nước ghép. Mỗi lần gọi là một hàm ẩn danh MỚI — hai lần ghép giống hệt nhau
     * vẫn là hai đối tượng hàm khác nhau.
     *
     * Trên JSB, mỗi hàm lạ đưa vào scheduler đẻ một JSScheduleWrapper native, và bản
     * cocos2d-x này KHÔNG dọn sạch bảng băm ánh xạ hàm→wrapper sau khi một lượt
     * scheduleOnce bắn xong. Nên bảng ấy dài thêm sau mỗi nước đi, trong khi phía JS
     * mấy cái closure kia đã hết ai giữ và bị GC thu. Tới lúc scheduler chạm phải một
     * mục mà phần JS đã biến mất, nó đọc con trỏ rỗng và cả tiến trình chết bằng
     * SIGSEGV — NGAY TRÊN GLThread, giữa trận, sau vài chục nước. Đúng lỗi anh gặp trên
     * máy thật (trận nào cũng dính) và bắt được 5 lần trên giả lập.
     *
     * BẪY ĐÃ TỪNG MẤT CÔNG: đừng đi lại đường "tại engine tiếng". Chạy bản câm hoàn
     * toàn vẫn chết y hệt, vì lúc đó mới chỉ vô hiệu chỗ PHÁT tiếng, còn chỗ ĐĂNG KÝ
     * hẹn giờ vẫn nguyên. Thủ phạm là cái scheduleOnce, không phải cái loa.
     *
     * Đổi sang hàng đợi riêng: game đã có sẵn update() chạy mỗi khung hình, đếm lùi
     * trong đó không tốn thêm gì và không đụng tới scheduler của engine.
     */
    _scheduleMergeSound: function (val, delay) {
        if (delay <= 0) { G2048Sound.playMerge(val); return; }
        // Bàn 8x8 ghép dây chuyền có thể ra rất nhiều nốt một lúc. Quá 24 nốt thì tai
        // cũng không phân biệt được nữa, bỏ phần thừa còn hơn để hàng đợi phình.
        if (this._mergeSnd.length >= 24) return;
        this._mergeSnd.push({ val: val, t: delay });
    },

    /**
     * Bàn đã hết nước đi. Mời hồi sinh, từ chối thì lật bảng GAME OVER.
     *
     * KHÔNG dùng CasualAds.gameOver, dù nó dựng đúng cái popup này. Vì van 60 giây
     * bên Java (MyGameAds.passesGates, minAdIntervalSeconds = 60, đo bằng
     * elapsedRealtime) hoạt động theo kiểu: quảng cáo chèn nào chiếu được TRƯỚC sẽ
     * đóng dấu mốc thời gian và khoá mọi lần xin trong 60 giây sau đó. gameOver nhét
     * một cú roundEnded vào nhánh GIVE UP, tức ngay giây bàn vừa chết. Cú đó thắng,
     * và cú ở _requestRestart — chỗ ta CỐ Ý chọn, vì người chơi bấm PLAY AGAIN là
     * đang chờ sẵn một nhịp chuyển cảnh — nằm cách đó vài giây nên LUÔN bị van chặn.
     * Nói cách khác chỗ chiếu chính thức của game này chưa từng chạy lần nào.
     *
     * Giờ nhánh GIVE UP đi thẳng sang _endGame, không đụng roundEnded/showThen.
     *
     * Nhánh WATCH vẫn phải qua CasualAds._playRevive chứ đừng tự gọi
     * showRewardedForReward: trong đó có suất hồi sinh (một ván một lần, tiêu TRƯỚC
     * khi chiếu) và đồng hồ 15 giây cho ca callback đóng không bao giờ tới.
     *
     * Cả hai đường đều dẫn tới đúng một lần chạy tiếp — hoặc _revive, hoặc _endGame.
     * State 'waitad' đặt ngay dòng đầu để bàn không nhận thêm cú quẹt nào trong lúc
     * popup/quảng cáo đang lên.
     */
    _checkOver: function () {
        if (g2HasMove(this._board, this._N)) return;
        var self = this;
        this._state = 'waitad';
        var toEnd = function () { self._endGame(); };

        // Hết suất hồi sinh hoặc kho rewarded trống thì đừng mở popup mời một thứ
        // bấm vào không có gì xảy ra.
        if (!CasualAds.canRevive()) { g2t('HET NUOC -> het suat hoi sinh'); toEnd(); return; }

        g2t('HET NUOC -> moi hoi sinh');
        _showRevivePopup(this,
            function () { CasualAds._playRevive(function () { self._revive(); }, toEnd); },
            toEnd);
    },

    /**
     * Sống lại: xoá mọi ô mang GIÁ TRỊ NHỎ NHẤT đang có trên bàn, giữ nguyên điểm.
     *
     * Chọn ô nhỏ nhất vì đó đúng là thứ làm bàn cờ chết: mấy con 2 và 4 lẻ kẹt giữa
     * các ô lớn, không ghép được với ai. Xoá ô lớn thì vừa phá thành quả vừa không gỡ
     * được thế bí.
     *
     * Trên bàn 8x8 phép này mạnh hơn hẳn (xoá được cả chục ô) — chấp nhận: bàn 8x8
     * cũng khó chết hơn nhiều, nên tới lúc chết là thế bí thật sự.
     */
    _revive: function () {
        g2t('REVIVE vao');
        this._trAR = 10;
        var i, min = 0;
        for (i = 0; i < this._board.length; i++) {
            var v = this._board[i];
            if (v > 0 && (min === 0 || v < min)) min = v;
        }
        // Nhặt vị trí trước khi xoá, để còn biết bắn pháo hoa ở đâu. Chặn ở 10 ô: bàn
        // 8x8 có thể xoá vài chục ô một lúc, mỗi ô 10 hạt là quá tay cho một khung.
        var spots = [];
        for (i = 0; i < this._board.length; i++) {
            if (this._board[i] === min) {
                if (spots.length < 10) {
                    var pc = this._cellPos(Math.floor(i / this._N), i % this._N);
                    spots.push(cc.p(pc.x + this._m.cell / 2, pc.y + this._m.cell / 2));
                }
                this._board[i] = 0;
            }
        }
        this._spawns  = {};
        this._pops    = {};
        this._state   = 'playing';
        this._dnDirty = true;   // bàn vừa đổi mà không có hoạt hoạ nào bật lên hộ
        for (i = 0; i < spots.length; i++) {
            this._burst(spots[i].x, spots[i].y, G2_C.play, 10, this._m.cell * 2.2);
        }
        G2048Sound.playMilestone();
        g2t('REVIVE -> banner');
        this._banner('REVIVED', 2.4);
        g2t('REVIVE -> hud');
        this._updateHUD();
        g2t('REVIVE ra');
    },

    _endGame: function () {
        g2t('END GAME');
        this._state = 'gameover';
        G2048Sound.playGameOver();
        G2Profile.noteGameOver(this._merges);
        this._showGameOver();
        g2t('END GAME xong');
    },

    /**
     * Bật băng-rôn giữa màn. `_bannerTotal` lưu lại để update() biết chữ đã hiện được
     * bao lâu rồi — chỉ còn `_bannerTime` đếm ngược thì không suy ra được pha bung.
     */
    _banner: function (text, secs) {
        this._lblBanner.setString(text);
        this._lblBanner.setOpacity(0);
        this._lblBanner.setScale(0.45);
        this._bannerTime  = secs;
        this._bannerTotal = secs;
    },

    // ══ HUD ════════════════════════════════════════════════════════════

    _updateHUD: function () {
        this._lblScore.setString('' + this._score);
        this._lblBest.setString('' + G2Profile.best(this._N));
        this._lblTopVal.setString('' + (this._maxTile || 0));
        this._lblMovVal.setString('' + this._moves);
    },

    // ══ HIỆU ỨNG ═══════════════════════════════════════════════════════

    _popup: function (x, y, text, col) {
        var p = this._popups[this._popupNext];
        this._popupNext = (this._popupNext + 1) % this._popups.length;
        p.x = x; p.y = y; p.life = 1.0;
        p.node.setString(text);
        p.node.setColor(g2c(col));
        p.node.setPosition(x, y);
        p.node.setOpacity(0);
        p.node.setScale(0.5);
        p.node.setVisible(true);
    },

    /**
     * Số điểm cộng bay lên. Chậm hơn bản trước (1.5 -> 0.75, tức là hơn một giây rưỡi
     * thay vì hai phần ba giây) vì nó là thứ duy nhất nói cho người chơi biết nước vừa
     * rồi ăn được bao nhiêu — bay vụt qua thì coi như không có.
     */
    _updatePopups: function (dt) {
        for (var i = 0; i < this._popups.length; i++) {
            var p = this._popups[i];
            if (p.life <= 0) continue;
            p.life -= dt * 0.75;
            if (p.life <= 0) { p.node.setVisible(false); continue; }
            p.y += dt * 18;
            p.node.setPosition(p.x, p.y);
            p.node.setOpacity(Math.round(255 * Math.min(1, p.life * 2.6)));

            // Nảy ra rồi lún về 1: bung quá cỡ trong 0.16s đầu, hạ dần trong 0.22s sau.
            var age = 1 - p.life;
            p.node.setScale(age < 0.16
                ? 0.5 + 0.68 * (age / 0.16)
                : 1.18 - 0.18 * Math.min(1, (age - 0.16) / 0.22));
        }
    },

    _burst: function (cx, cy, color, count, speed) {
        for (var i = 0; i < count; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = speed * (0.4 + Math.random() * 0.8);
            this._particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: 0.35 + Math.random() * 0.3, max: 0.65,
                r: 1.5 + Math.random() * 2.5, c: color
            });
        }
    },

    _updateParticles: function (dt) {
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.life -= dt;
            if (p.life <= 0) { this._particles.splice(i, 1); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 200 * dt;
            p.vx *= 0.97;
        }
    },

    /** `for..in` một lần rồi thoát: rẻ hơn Object.keys vì không dựng mảng mới. */
    _hasKeys: function (o) {
        for (var k in o) return true;
        return false;
    },

    // ══ TOẠ ĐỘ ═════════════════════════════════════════════════════════

    _cellPos: function (row, col) {
        return { x: g2CellX(this._m, col), y: g2CellY(this._m, row) };
    },

    _cellCenter: function (row, col) {
        var m = this._m;
        return { x: g2CellX(m, col) + m.cell / 2, y: g2CellY(m, row) + m.cell / 2 };
    },

    /** Cỡ ô lúc này: ô mới phình từ 0.6 lên 1, ô vừa ghép nảy quá 1 rồi về. */
    _scaleAt: function (idx) {
        if (this._spawns[idx] !== undefined) {
            return 0.6 + 0.4 * (1 - this._spawns[idx] / G2_SPAWN_DUR);
        }
        if (this._pops[idx] !== undefined) {
            var t = 1 - this._pops[idx] / G2_POP_DUR;      // 0 -> 1
            return 1 + 0.20 * Math.sin(t * Math.PI);
        }
        return 1;
    },

    // ══ VẼ ═════════════════════════════════════════════════════════════

    /**
     * Vẽ HÌNH của một ô vào node riêng của nó: khối bo góc + dải sáng mỏng ở mép trên.
     *
     * Dải sáng ấy là thứ duy nhất cho ô một chút bề dày trong giao diện phẳng; thiếu nó
     * thì bàn cờ là một mảng ô dẹt dán lên nhau. Chỉ ô CÓ SỐ mới có — ô trống phải lún
     * xuống chứ không nổi lên.
     *
     * Vẽ quanh GỐC TOẠ ĐỘ của node và ở cỡ _baseCell, chứ không phải ở vị trí và cỡ
     * thật trên bàn. Nhờ vậy hình này không phụ thuộc vào chỗ đứng, cỡ ô hiện tại hay
     * pha phình/nảy — cả ba thứ ấy đã nằm gọn trong setPosition/setScale của node.
     * Hàm chỉ chạy khi ô ĐỔI GIÁ TRỊ (vài lần mỗi nước đi), không chạy theo khung hình.
     */
    _paintTile: function (t, value) {
        var dn = t.node, size = this._baseCell, half = size / 2;
        var col = g2TileColor(value), r = Math.max(5, Math.round(size * 0.15));
        dn.clear();
        g2FillRound(dn, -half, -half, size, size, r, col.bg);
        g2FillRound(dn, -half + size * 0.06, half - size * 0.10,
                    size * 0.88, size * 0.07, size * 0.035,
                    [Math.min(255, col.bg[0] + 26),
                     Math.min(255, col.bg[1] + 26),
                     Math.min(255, col.bg[2] + 26)]);

        t.val   = value;
        t.ratio = g2FontSize(this._baseCell, value) / this._lblBase;
        t.lbl.setString('' + value);
        t.lbl.setColor(g2c(col.fg));
        t.lbl.setScale(t.ratio);
    },

    /** Nút vuông nâu có gờ dưới. Gờ là thứ duy nhất nói "chỗ này bấm được". */
    _drawSquareBtn: function (b, col, into) {
        var dn = into || this._dn, r = 12;
        g2FillRound(dn, b.x, b.y - 3, b.w, b.h, r,
                    [Math.round(col[0] * 0.72), Math.round(col[1] * 0.72), Math.round(col[2] * 0.72)]);
        g2FillRound(dn, b.x, b.y, b.w, b.h, r, col);
    },

    /** Icon tạm dừng: hai vạch dọc bo góc. */
    _drawPauseIcon: function (cx, cy, s, col, into) {
        var dn = into || this._dn;
        var w = s * 0.22, h = s * 0.96, gap = s * 0.20;
        g2FillRound(dn, cx - gap / 2 - w, cy - h / 2, w, h, w * 0.35, col);
        g2FillRound(dn, cx + gap / 2,     cy - h / 2, w, h, w * 0.35, col);
    },

    /**
     * Icon chơi lại: mũi tên xoay tròn.
     *
     * Vẽ bằng chuỗi drawSegment chứ không phải một đa giác vành khuyên: vành khuyên là
     * hình LÕM (có lỗ ở giữa), mà drawPoly tô đa giác lõm bằng quạt tam giác nên nó sẽ
     * trám luôn cái lỗ và ta được một đĩa đặc. Chuỗi đoạn thẳng dày thì đúng là một
     * cung, và cũng rẻ hơn.
     */
    _drawRestartIcon: function (cx, cy, r, col, into) {
        var dn = into || this._dn, i;
        var a0 = Math.PI * 0.35, a1 = Math.PI * 2.15;
        var steps = 18, th = Math.max(1.4, r * 0.17);
        var C = g2c(col), prev = null, p;
        for (i = 0; i <= steps; i++) {
            var a = a0 + (a1 - a0) * (i / steps);
            p = cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            if (prev) dn.drawSegment(prev, p, th, C);
            prev = p;
        }
        // Đầu mũi tên ở cuối cung, chỉ theo phương TIẾP TUYẾN (-sin, cos).
        var ca = Math.cos(a1), sa = Math.sin(a1);
        var ex = cx + ca * r, ey = cy + sa * r;
        var tx = -sa, ty = ca;
        dn.drawPoly([cc.p(ex + tx * r * 0.62, ey + ty * r * 0.62),
                     cc.p(ex - ca * r * 0.52, ey - sa * r * 0.52),
                     cc.p(ex + ca * r * 0.52, ey + sa * r * 0.52)],
                    C, 0, g2Clear());
    },

    /**
     * ══ KHÔNG DỰNG LẠI HÌNH MỖI KHUNG — CHỈ DỜI CHỖ ════════════════════════════
     *
     * Bản đầu clear() rồi dựng lại TOÀN BỘ mặt game mỗi khung hình: hai hộp điểm, hai
     * nút, hai icon, khung bàn, 64 ô trống, rồi mới tới các ô có số. Mỗi khối bo góc là
     * 24 đối tượng cc.p mới, nên một khung hình ngốn cả nghìn đối tượng và một giây
     * ngốn cả trăm nghìn — tất cả đổ vào một DrawNode bị nạp lại liên tục.
     *
     * ĐO ĐƯỢC TRÊN MÁY, ba lần chạy dài:
     *   - bỏ hẳn lượt vẽ (G2_NODRAW): sống qua 960 cú vuốt liên tục, không chết lần nào;
     *   - vẽ đủ như bản đầu: chết trong 60–480 cú, có lần ngay ở cú thứ 60;
     *   - chỉ tách phần khung cố định ra _dnFix rồi vẫn vẽ lại các ô mỗi khung: vẫn chết,
     *     ở cú thứ 360. Tức là bớt việc thôi thì KHÔNG đủ.
     *
     * Crash là SIGSEGV trên GLThread, và thanh ghi lúc chết nói rõ chỗ chết: rip nằm
     * trong vùng [anon:Mem_0x20000000] — mã do SpiderMonkey sinh nóng — với rbx giữ
     * 0x9e3779b9, đúng hằng số tỉ lệ vàng mà nó dùng để băm bảng, còn thanh ghi bị đi
     * theo thì mang địa chỉ rác. Nghĩa là máy JS đang tra bảng băm thì vấp con trỏ
     * hỏng. Địa chỉ lỗi mỗi lần một khác (0xf8, 0x40, 0x6f45ce129, 0x7392a8689) nên
     * đây là HỎNG VÙNG NHỚ do dọn rác, không phải một con trỏ rỗng cố định. Không vá
     * được phía JS; chỉ còn cách đừng dí máy JS vào chỗ ấy.
     *
     * Nên bây giờ KHÔNG CÒN LƯỢT VẼ NÀO chạy theo khung hình:
     *   - khung cố định nằm ở _dnFix, vẽ một lần (xem _drawFixed);
     *   - mỗi ô có node vẽ sẵn riêng, chỉ vẽ lại khi ô ĐỔI GIÁ TRỊ (xem _paintTile);
     *   - mỗi khung hình chỉ còn setPosition/setScale — không sinh đối tượng nào;
     *   - hạt nổ ở _dn, và chỉ dựng lại ở khung nào thật sự có hạt (xem _drawFx).
     *
     * NẾU ĐỊNH SỬA: đừng gom ngược trở lại một DrawNode "cho gọn", và đừng đưa
     * g2FillRound trở vào vòng lặp khung hình. Chỗ này gọn thì game chết giữa trận.
     */
    _syncTiles: function () {
        var m = this._m, N = this._N, T = this._tiles;
        var r, c, idx, i, t, used = 0;
        var fit = m.cell / this._baseCell;      // bàn co lại khi banner về

        if (this._anim) {
            // Đang trượt: bàn cờ chưa đổi, đi theo danh sách ô đang chạy.
            var k = this._anim.t / G2_MOVE_DUR;
            if (k > 1) k = 1;
            var e = k * (2 - k);                // ease-out, ô phanh lại ở đích
            for (i = 0; i < this._anim.moves.length && used < T.length; i++) {
                var mv = this._anim.moves[i];
                t = T[used++];
                if (t.val !== mv.val) this._paintTile(t, mv.val);
                var fx = g2CellX(m, mv.fc), fy = g2CellY(m, mv.fr);
                var tx = g2CellX(m, mv.tc), ty = g2CellY(m, mv.tr);
                t.node.setPosition(fx + (tx - fx) * e + m.cell / 2,
                                   fy + (ty - fy) * e + m.cell / 2);
                t.node.setScale(fit);
                t.node.setVisible(true);
            }
        } else {
            for (r = 0; r < N && used < T.length; r++) {
                for (c = 0; c < N && used < T.length; c++) {
                    idx = g2Idx(r, c, N);
                    if (this._board[idx] === 0) continue;
                    t = T[used++];
                    if (t.val !== this._board[idx]) this._paintTile(t, this._board[idx]);
                    t.node.setPosition(g2CellX(m, c) + m.cell / 2,
                                       g2CellY(m, r) + m.cell / 2);
                    t.node.setScale(fit * this._scaleAt(idx));
                    t.node.setVisible(true);
                }
            }
        }

        for (i = used; i < T.length; i++) {
            if (T[i].node.isVisible()) T[i].node.setVisible(false);
        }
    },

    /**
     * Hạt nổ. Đây là thứ DUY NHẤT còn phải dựng lại mỗi khung hình, và nó chỉ chạy ở
     * những khung có hạt — bình thường bàn cờ đứng yên thì hàm này không đụng tới
     * DrawNode một lần nào.
     */
    _drawFx: function () {
        var dn = this._dn, n = this._particles.length, i;
        if (n === 0) {
            if (this._fxOn) { dn.clear(); this._fxOn = false; }
            return;
        }
        dn.clear();
        this._fxOn = true;
        for (i = 0; i < n; i++) {
            var pt = this._particles[i];
            var al = Math.max(0, Math.min(1, pt.life / pt.max));
            dn.drawDot(cc.p(pt.x, pt.y), pt.r * al,
                       cc.color(pt.c.r, pt.c.g, pt.c.b, Math.round(255 * al)));
        }
    },

    /*
     * ══ VÌ SAO NHÃN SỐ KHÔNG BAO GIỜ setFontSize ═══════════════════════════════
     *
     * (Ghi lại ở đây vì nhãn giờ là CON của node ô, và ai đọc _paintTile sẽ tự hỏi sao
     * không đơn giản đặt cỡ chữ cho đúng.)
     *
     * Bản đầu gọi setFontSize(cỡ * scale) cho MỌI nhãn ở MỌI khung hình. Trên JSB, đổi
     * cỡ chữ của một Label TTF không phải đổi một con số: Label gọi setTTFConfig, nó đi
     * tìm FontAtlas theo cỡ mới, không có thì nạp lại face FreeType, kết xuất lại bộ chữ
     * số và TẠO MỘT TEXTURE GL MỚI, rồi thả texture cũ ra. Ô mới sinh phình từ 0.6 lên 1
     * và ô vừa ghép nảy quá 1 rồi về — cả hai đổi scale từng khung hình ngay sau MỖI CÚ
     * VUỐT, tức mỗi nước đi kéo theo vài chục lượt tạo/huỷ texture GL dồn cục.
     *
     * Bản kế tiếp tưởng đã yên vì chỉ setFontSize lúc ô đổi giá trị. Cũng không yên: hồi
     * đó nhãn là một RỔ DÙNG CHUNG phát lại theo thứ tự bàn cờ, nên gần như khung nào
     * một nhãn cũng nhận giá trị khác. Giờ thì mỗi nhãn đã dính chặt vào một node ô nên
     * chuyện đó hết, nhưng cỡ chữ vẫn cố định:
     *
     *   - nhãn dựng MỘT LẦN ở cỡ lớn nhất game cần (_lblBase, tính theo _baseCell);
     *   - cỡ mong muốn của từng giá trị quy thành TỈ LỆ so với _lblBase (t.ratio);
     *   - phình/nảy và co theo banner nằm ở setScale của node CHA, nhãn ăn theo.
     *
     * Không còn một lời gọi setFontSize nào trong lúc chơi.
     *
     * NẾU ĐỊNH SỬA: _lblBase tính từ cỡ ô lúc CHƯA có banner, tức cỡ TO NHẤT. Đừng đổi
     * sang tính lúc đã có banner — ratio sẽ vọt quá 1 và chữ nhoè.
     */

    // ══ VÒNG LẶP ═══════════════════════════════════════════════════════

    update: function (dt) {
        var idx, k;

        if (this._state === 'playing' && !this._modal) this._elapsed += dt;

        // Nhịp mỗi giây: biết vòng vẽ còn sống tới đâu, và đống nào đang phình.
        if (G2_TRACE) {
            this._trFrames = (this._trFrames || 0) + 1;
            this._trTick   = (this._trTick   || 0) + dt;
            if (this._trTick >= 1) {
                this._trTick = 0;
                g2t('nhip f=' + this._trFrames + ' state=' + this._state +
                    ' moves=' + this._moves + ' modal=' + (this._modal ? 1 : 0) +
                    ' hat=' + this._particles.length +
                    ' not=' + this._mergeSnd.length +
                    ' pop=' + this._popups.length);
            }
        }

        // Nốt ghép tới lượt thì kêu. Đi lùi để splice không nhảy cóc phần tử.
        for (k = this._mergeSnd.length - 1; k >= 0; k--) {
            var ms = this._mergeSnd[k];
            ms.t -= dt;
            if (ms.t <= 0) {
                this._mergeSnd.splice(k, 1);
                G2048Sound.playMerge(ms.val);
            }
        }

        if (this._anim) {
            this._anim.t += dt;
            if (this._anim.t >= G2_MOVE_DUR) this._commitMove();
        }

        for (idx in this._spawns) {
            this._spawns[idx] -= dt;
            if (this._spawns[idx] <= 0) delete this._spawns[idx];
        }
        for (idx in this._pops) {
            this._pops[idx] -= dt;
            if (this._pops[idx] <= 0) delete this._pops[idx];
        }

        // Băng-rôn: bung ra rồi rung nhẹ tắt dần. Chỉ setScale/setOpacity mỗi khung —
        // KHÔNG setFontSize, cái đó dựng lại FontAtlas và cả texture GL mỗi khung.
        if (this._bannerTime > 0) {
            this._bannerTime -= dt;
            var el = this._bannerTotal - this._bannerTime, sc;
            if (el < 0.24) {
                var u = el / 0.24;                       // bung: 0.45 -> 1.15, chậm dần
                sc = 0.45 + 0.70 * (1 - (1 - u) * (1 - u));
            } else {
                var v = Math.min(1, (el - 0.24) / 0.30); // lún về 1 rồi rung tắt dần
                sc = 1.15 - 0.15 * v + 0.045 * Math.sin((el - 0.24) * 5.2) * (1 - v * 0.5);
            }
            this._lblBanner.setScale(sc);
            this._lblBanner.setOpacity(Math.round(255 * Math.min(1, this._bannerTime * 2.2)));
            if (this._bannerTime <= 0) this._lblBanner.setString('');
        }

        // Mấy khung hình đầu sau khi hồi sinh là chỗ game chết (đo được: 0,5 giây sau
        // khi quảng cáo có thưởng đóng). Soi từng chặng, chỉ trong ít khung đó.
        var ar = G2_TRACE && this._trAR > 0;
        if (ar) { this._trAR--; g2t('AR khung con lai ' + this._trAR + ' -> hat'); }
        this._updateParticles(dt);
        if (ar) g2t('AR -> popup');
        this._updatePopups(dt);
        // Có gì nhúc nhích không? Bàn đứng yên thì không dựng lại hình làm gì — mà bàn
        // đứng yên là phần lớn thời gian, kể cả lúc vuốt liên tục.
        var live = !!this._anim || this._particles.length > 0 ||
                   this._hasKeys(this._spawns) || this._hasKeys(this._pops);
        if (live) this._dnDirty = true;

        if (ar) g2t('AR -> ve');
        if (this._dnDirty && !G2_NODRAW) {
            this._syncTiles();
            this._dnDirty = live;
        }
        if (ar) g2t('AR -> hat');
        this._drawFx();
        if (ar) g2t('AR khung xong');
    },

    // ══ BẢNG TẠM DỪNG / KẾT VÁN ════════════════════════════════════════
    //
    // Hai bảng dùng chung một hàm dựng. Chúng khác nhau đúng ba thứ (tiêu đề, mấy dòng
    // số, danh sách nút) nên viết hai lần là hai bố cục sẽ trôi khỏi nhau sau vài lần
    // sửa — mà chúng lại là hai bảng người chơi thấy liên tiếp nhau.
    //
    // KHÔNG gọi cc.director.pause(). Popup hồi sinh của CasualAds có thể đang chờ đếm
    // giờ, và pause director là dừng luôn scheduler của nó; bản dùng chung trong
    // Popups.js đã ghi rõ cái bẫy này. Ở đây chỉ cần _state/_modal chặn nước đi là đủ,
    // vì 2048 không có gì tự chạy khi người chơi không vuốt.

    _closeModal: function () {
        if (this._modal) { this._modal.removeFromParent(true); this._modal = null; }
        this._modalHit = [];
    },

    /**
     * @param title   chuỗi tiêu đề
     * @param lines   mảng chuỗi, mỗi phần tử một dòng số liệu (có thể rỗng)
     * @param btns    [{label, act, col, ink}] xếp DỌC, nút đầu là nút chính
     */
    _openModal: function (title, lines, btns) {
        this._closeModal();
        var W = this._W, H = this._H, i;

        var node = new cc.Node();
        this.addChild(node, 60);
        this._modal = node;

        var pw = Math.min(360, W - 44);
        var bw = pw - 56, bh = 50, bgap = 12;
        var ph = 84 + lines.length * 24 + 14 + btns.length * (bh + bgap);
        var px = (W - pw) / 2, py = (H - ph) / 2;

        var dn = new cc.DrawNode();
        node.addChild(dn, 0);
        g2FillRect(dn, 0, 0, W, H, G2_C.scrim, 165);
        g2FillRound(dn, px, py, pw, ph, 20, [250, 244, 236]);

        var mk = function (str, size, col, x, y) {
            var t = new ccui.Text(str, G2_FONT, size);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            t.setPosition(x, y);
            t.setColor(g2c(col));
            node.addChild(t, 2);
            return t;
        };

        var cy = py + ph - 40;
        mk(title, 26, G2_C.ink, W / 2, cy);
        cy -= 34;
        for (i = 0; i < lines.length; i++) {
            mk(lines[i], 14, G2_C.inkSoft, W / 2, cy);
            cy -= 24;
        }

        cy -= 10;
        for (i = 0; i < btns.length; i++) {
            var b = btns[i];
            var bx = px + 28, by = cy - bh;
            g2FillRound(dn, bx, by - 4, bw, bh, 14,
                        [Math.round(b.col[0] * 0.72), Math.round(b.col[1] * 0.72),
                         Math.round(b.col[2] * 0.72)]);
            g2FillRound(dn, bx, by, bw, bh, 14, b.col);
            mk(b.label, 18, b.ink || G2_C.onDark, bx + bw / 2, by + bh / 2);
            // Vùng chạm tính cả cái gờ dưới: ngón tay bấm trúng gờ mà không ăn thì
            // người chơi tưởng nút hỏng và bấm mạnh hơn.
            this._modalHit.push({ x: bx, y: by - 4, w: bw, h: bh + 4, act: b.act });
            cy -= bh + bgap;
        }
    },

    _openPause: function () {
        if (this._modal || this._state === 'waitad') return;
        this._openModal('PAUSED', [
            'SCORE ' + this._score,
            'TOP TILE ' + (this._maxTile || 0) + '    MOVES ' + this._moves,
            'TIME ' + Math.floor(this._elapsed) + 's'
        ], [
            { label: 'RESUME',    act: 'resume',  col: G2_C.play },
            { label: 'RESTART',   act: 'restart', col: G2_C.btn  },
            { label: 'BOARD SIZE', act: 'lobby',  col: G2_C.hole, ink: G2_C.ink }
        ]);
    },

    _showGameOver: function () {
        this._openModal('GAME OVER', [
            'SCORE ' + this._score,
            'BEST ' + G2Profile.best(this._N) + '    TOP TILE ' + (this._maxTile || 0),
            'MOVES ' + this._moves + '    MERGES ' + this._merges
        ], [
            { label: 'PLAY AGAIN', act: 'restart', col: G2_C.play },
            { label: 'BOARD SIZE', act: 'lobby',   col: G2_C.hole, ink: G2_C.ink }
        ]);
    },

    /** Quay về sảnh chọn cỡ bàn. */
    _toLobby: function () {
        this._closeModal();
        var sc = this._scene || cc.director.getRunningScene();
        if (sc && sc.backToLobby) sc.backToLobby();
    },

    /**
     * Chơi lại: đi qua cửa quảng cáo xen kẽ.
     *
     * showThen bảo đảm gọi `next` ĐÚNG MỘT LẦN dù có quảng cáo hay không, nên không
     * cần nhánh dự phòng ở đây. Trạng thái 'waitad' chặn bấm chồng: quảng cáo mất một
     * nhịp mới bật lên, trong nhịp đó nút vẫn ăn chạm.
     *
     * PLAY AGAIN ở bảng GAME OVER cũng dùng act 'restart' nên cũng chui qua đây, và
     * đây là chỗ chiếu DUY NHẤT của game. Trước kia _checkOver còn bắn thêm một cú ở
     * giây bàn vừa chết; cú đó luôn đóng dấu mốc van 60 giây bên Java trước, làm cú
     * ở đây luôn bị chặn. Đã bỏ (xem _checkOver). Đừng nhét quảng cáo trở lại vào
     * khoảnh khắc thua, sẽ vô hiệu hoá lại chỗ này.
     */
    _requestRestart: function () {
        if (this._state === 'waitad') return;
        var self = this;
        this._state = 'waitad';
        this._closeModal();
        CasualAds.showThen('g2_restart', function () {
            if (self.isRunning && !self.isRunning()) return;
            self._startGame();
        });
    },

    _doAct: function (act) {
        if (act === 'resume')  { this._closeModal();   return; }
        if (act === 'restart') { this._requestRestart(); return; }
        if (act === 'lobby')   { this._toLobby();      return; }
    },

    // ══ INPUT ══════════════════════════════════════════════════════════

    _hit: function (b, x, y) {
        return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    },

    _setupInput: function () {
        var self = this;

        var kb = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            // Nút back cứng của Android KHÔNG đi qua onKeyPressed — Cocos2dxGLSurfaceView
            // chỉ đẩy nó xuống ở nhánh ACTION_UP, tức onKeyReleased. Bắt back ở
            // onKeyPressed là bắt hụt: bấm back trong ván không có gì xảy ra.
            // Các phím chơi (mũi tên, WASD, R, P) vẫn nằm ở onKeyPressed cho nhạy.
            onKeyReleased: function (key, ev) {
                if (key !== cc.KEY.escape && key !== cc.KEY.back &&
                    key !== cc.KEY.backspace) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                // Đưa về SẢNH chứ không popScene: scene này do GUIs.runJSGameScene chạy
                // bằng runScene, không có scene nào nằm dưới để pop ra — pop là màn đen.
                self._toLobby();
            },
            onKeyPressed: function (key) {
                if (self._modal) return;
                if (key === 82 || key === cc.KEY.r) { self._requestRestart(); return; }
                if (key === 80 || key === cc.KEY.p) { self._openPause(); return; }
                if (key === cc.KEY.left  || key === 65) self._move('left');
                if (key === cc.KEY.right || key === 68) self._move('right');
                if (key === cc.KEY.up    || key === 87) self._move('up');
                if (key === cc.KEY.down  || key === 83) self._move('down');
            }
        });
        cc.eventManager.addListener(kb, this);

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                // TOUCH_ALL_AT_ONCE vẫn có thể gọi vào đây với mảng RỖNG (một ngón
                // nhấc ra khỏi mép màn giữa lúc gom sự kiện). touches[0] lúc đó là
                // undefined và .getLocation() ném lỗi ngay trong lòng bộ điều phối
                // chạm — cả nhánh vẽ của khung hình đó đứt theo.
                if (!touches || !touches.length) return;
                var loc = touches[0].getLocation(), i;
                self._touchX = loc.x; self._touchY = loc.y;
                self._swipeBlocked = false;

                // Bảng đang mở thì NUỐT hết: không nút nào của HUD ăn, và không có
                // cú vuốt nào lọt xuống bàn cờ phía sau lớp phủ.
                if (self._modal) {
                    self._swipeBlocked = true;
                    return;
                }
                // 'waitad' = popup hồi sinh của CasualAds đang mở. Popup đó là con của
                // layer này và có nuốt chạm, nhưng chốt thêm ở đây: nếu vì lý do nào
                // đó một cú chạm lọt xuống, nó bấm trúng nút RESTART nằm ngay dưới
                // popup và xoá luôn cái ván mà người chơi đang định cứu.
                if (self._state === 'waitad') { self._swipeBlocked = true; return; }
                // Chạm trúng nút thì xử ngay và khoá luôn phần vuốt, nếu không một cú
                // chạm nút hơi xê dịch sẽ vừa bấm nút vừa đẩy cả bàn cờ.
                for (i = 0; i < self._hud.length; i++) {
                    if (self._hit(self._hud[i], loc.x, loc.y)) {
                        self._swipeBlocked = true;
                        if (self._hud[i].act === 'pause')   self._openPause();
                        if (self._hud[i].act === 'restart') self._requestRestart();
                        return;
                    }
                }
            },
            onTouchesEnded: function (touches) {
                if (!touches || !touches.length) return;   // xem chú thích ở onTouchesBegan
                var loc = touches[0].getLocation(), i;

                if (self._modal) {
                    // Nút của bảng ăn ở lúc NHẤC TAY chứ không phải lúc chạm: bảng kết
                    // ván bật ra ngay dưới ngón tay đang vuốt dở, ăn ở lúc chạm thì cú
                    // vuốt cuối cùng của ván trước bấm luôn "PLAY AGAIN".
                    for (i = 0; i < self._modalHit.length; i++) {
                        if (self._hit(self._modalHit[i], loc.x, loc.y)) {
                            self._doAct(self._modalHit[i].act);
                            break;
                        }
                    }
                    self._swipeBlocked = false;
                    return;
                }
                if (self._swipeBlocked) { self._swipeBlocked = false; return; }

                var dx = loc.x - self._touchX, dy = loc.y - self._touchY;
                // Ngưỡng 34 chứ không phải 40 của bản ngang: khung dọc hẹp hơn nên
                // cùng một cú vuốt "ngắn" của ngón cái đi được ít điểm hơn.
                if (Math.abs(dx) < 34 && Math.abs(dy) < 34) return;
                if (Math.abs(dx) > Math.abs(dy)) self._move(dx > 0 ? 'right' : 'left');
                else                             self._move(dy > 0 ? 'up' : 'down');
            }
        });
        cc.eventManager.addListener(touch, this);
    }
});

/** Cửa cũ, giữ để mã cũ gọi Game2048GameLayer.create() không vỡ. */
Game2048GameLayer.create = function (size, scene) {
    return new Game2048GameLayer(size, scene);
};
