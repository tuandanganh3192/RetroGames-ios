/**
 * Game2048Lobby.js — sảnh chọn cỡ bàn.
 *
 * Bốn lựa chọn 4x4 / 5x5 / 6x6 / 8x8 xếp lưới 2x2, mỗi lựa chọn là một BÀN CỜ THU NHỎ
 * vẽ thật (đúng số hàng cột, có vài ô màu) kèm nhãn dưới, cộng một nút Play cam-đỏ.
 *
 * ══ VÌ SAO PHẢI VẼ BÀN THU NHỎ CHỨ KHÔNG CHỈ VIẾT "6x6" ═════════════════════
 *
 * "6x6" là một con số; một lưới 6 hàng 6 cột là một cảm giác. Người chưa chơi 2048 bao
 * giờ không suy ra được từ "8x8" rằng ván đó dài gấp mấy lần — nhưng nhìn hai bức tranh
 * cạnh nhau thì thấy ngay. Đó cũng là lý do bốn ô này dùng CHUNG hàm vẽ với tutorial
 * (g2DrawMiniBoard trong Game2048Defs.js): xem trước phải giống hệt thứ sẽ hiện ra sau
 * khi bấm Play, lệch một chút là lời hứa bị sai.
 *
 * ══ HAI CÁCH VÀO GAME, CỐ Ý ════════════════════════════════════════════════
 *
 * Chạm ô ĐANG CHỌN = vào chơi luôn. Chạm ô khác = chỉ đổi lựa chọn.
 *
 * Nút Play vẫn còn và vẫn là nút chính (ảnh minh hoạ có nó, và nó là thứ duy nhất nói
 * cho người mới biết bước tiếp theo là gì). Nhưng người chơi quen thì mỗi lần vào game
 * đều phải bấm đúng hai nhát cho cùng một lựa chọn không đổi — nên ô đang chọn nhận
 * luôn vai trò nút bấm. Chạm ô KHÁC thì không vào chơi ngay, vì đó là lúc người ta còn
 * đang cân nhắc và cần nhìn bàn thu nhỏ vừa sáng lên đã.
 *
 * ══ KHÔNG CÓ GÌ KHÁC ═══════════════════════════════════════════════════════
 *
 * Ảnh minh hoạ bản gốc còn hai nút đổi kiểu hiển thị và một hàng bảng xếp hạng / thành
 * tựu ở dưới cùng. Bỏ hết: repo này không có hệ bảng xếp hạng lẫn thành tựu, nên chúng
 * sẽ là bốn nút bấm vào không ra gì. KHÔNG có item, KHÔNG có skin, KHÔNG có ví coin.
 */

var Game2048Lobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();

        this._scene = scene || null;

        var ws = cc.director.getWinSize();
        this._W = ws.width;
        // Hai tên cho cùng một số: sảnh dùng CẢ chiều cao màn vì không có quảng
        // cáo (xem onEnter). Giữ cả hai vì _build và mọi mốc con đọc _H, còn nền
        // vẽ theo _H0 — tách ra thì lần sau muốn chừa dải nào chỉ phải sửa _H.
        this._H0 = ws.height;
        this._H = ws.height;

        this._uiFont     = G2_FONT;      // Popups.js dùng chung đọc hai field này
        this._popupTheme = g2PopupTheme();

        this._sel = G2Profile.size();
        this._tut = null;                // tutorial đang mở hay không
        this._cards = [];

        var bg = new cc.DrawNode();
        // Nền phủ CẢ màn (_H0), kể cả phần _H có lúc nào đó không dùng tới.
        g2FillRect(bg, 0, 0, this._W, this._H0, G2_C.bgLobby);
        g2DrawGrain(bg, this._W, this._H0, G2_C.grain);
        this.addChild(bg, 0);
        this._bg = bg;

        this._build();
        this._setupInput();
        return true;
    },

    /**
     * SẢNH KHÔNG CÓ QUẢNG CÁO. Chủ dự án chốt: màn chọn cỡ bàn để trống, banner
     * chỉ chạy trong ván (Game2048GameLayer, neo dưới).
     *
     * Vẫn phải gọi hideBanner chứ không chỉ "không gắn": banner của màn chơi là
     * View Android sống độc lập với scene, rời màn chơi về đây nó còn treo nguyên
     * ở đáy. CasualAds.detachBanner chỉ gỡ listener chiều cao, không ẩn View.
     *
     * _H giữ nguyên _H0 từ đây trở đi — không còn ai hạ nó nữa, nên sảnh dựng
     * đúng một lần trong ctor.
     */
    onEnter: function () {
        this._super();
        try { MyGameAds.getInstance().hideBanner(); } catch (ex) {}
    },

    _text: function (str, size, col, x, y, ax, opacity) {
        var t = new ccui.Text(str, G2_FONT, size);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(x, y);
        t.setColor(g2c(col));
        if (opacity !== undefined) t.setOpacity(opacity);
        this._root.addChild(t, 3);
        return t;
    },

    /**
     * Bàn mẫu cho ô xem trước — SINH THEO CÔNG THỨC, không có Math.random.
     *
     * Ngẫu nhiên thật thì mỗi lần đổi lựa chọn (tức là mỗi lần dựng lại sảnh) bốn bức
     * tranh lại xáo tung, và mắt hiểu cái nhấp nháy đó là "có gì đó vừa xảy ra" trong
     * khi thật ra chẳng có gì. Công thức cho hình cố định mà vẫn đủ lộn xộn để trông
     * như một ván đang chơi dở, và tự chạy đúng với mọi n mà không phải chép tay bốn
     * bảng dữ liệu.
     *
     * Giá trị dừng ở 64: đó là chỗ dải màu 2048 đi hết từ kem nhạt sang cam-đỏ, nên
     * bức tranh có đủ cả hai đầu dải màu trong khi chữ số vẫn ngắn (một tới hai chữ số)
     * và đọc được ở cỡ tí hon.
     */
    _sampleCells: function (n) {
        var cells = {}, r, c, k;
        for (r = 0; r < n; r++) {
            for (c = 0; c < n; c++) {
                k = (r * 7 + c * 5) % 5;
                if (k === 0 || k === 3) continue;         // chừa khoảng 40% ô trống
                cells[g2Idx(r, c, n)] = Math.pow(2, 1 + ((r * 3 + c) % 6));
            }
        }
        return cells;
    },

    // ══ DỰNG SẢNH ═════════════════════════════════════════════════════
    //
    // Dựng lại TOÀN BỘ mỗi lần đổi lựa chọn. Ô được chọn khác ô không được chọn ở cả
    // độ mờ, viền, cỡ chữ lẫn việc có hiện số trên ô hay không — cập nhật tại chỗ là
    // bốn thứ đó phải nhớ hoàn tác cho ô cũ, sót một thứ là sảnh có hai ô cùng sáng.
    // Người chơi bấm nhiều lắm là vài nhát trước mỗi ván, không có gì để tối ưu.

    _build: function () {
        if (this._root) this._root.removeFromParent(true);
        this._root = new cc.Node();
        this.addChild(this._root, 5);

        var dn = new cc.DrawNode();
        this._root.addChild(dn, 0);

        var W = this._W, H = this._H, i;

        // ── Đầu màn ────────────────────────────────────────────────────
        //
        // Tiêu đề là thứ TO NHẤT màn này, và cố ý to quá mức cần để đọc: sảnh chỉ có
        // bốn ô vuông na ná nhau, không có tên game đập vào mắt thì người mở app lên
        // giữa chừng không biết mình đang đứng ở đâu. Nó cũng là mỏ neo để phần còn
        // lại dồn xuống dưới, chừa một khoảng thở giữa tiêu đề và lưới.
        this._text('2048', 62, G2_C.ink, W / 2, H - 86);
        this._text('CHOOSE YOUR BOARD', 17, G2_C.inkSoft, W / 2, H - 134);

        // Nút quay lại. Sảnh tự vẽ nút của mình thay vì gọi _addBackButton dùng chung:
        // hàm đó đặt một nút chữ nhật 90x34 ở góc trên-trái theo tông màu mặc định của
        // Galaxy Wing, chọi hẳn với giao diện kem/nâu phẳng ở đây.
        this._btnBack = { x: 16, y: H - 68, w: 50, h: 50 };
        this._drawIconBtn(dn, this._btnBack, G2_C.btnDim);
        this._drawChevron(dn, this._btnBack.x + this._btnBack.w / 2 + 2,
                          this._btnBack.y + this._btnBack.h / 2, 10, G2_C.ink);

        // Nút "?" xem lại hướng dẫn. Cần thiết vì tutorial chỉ tự bật đúng một lần
        // trong đời máy — không có cửa này thì ai lỡ bấm SKIP là mất luôn.
        this._btnHelp = { x: W - 66, y: H - 68, w: 50, h: 50 };
        this._drawIconBtn(dn, this._btnHelp, G2_C.btnDim);
        this._text('?', 27, G2_C.ink, this._btnHelp.x + this._btnHelp.w / 2,
                   this._btnHelp.y + this._btnHelp.h / 2);

        // ── Lưới 2x2 ───────────────────────────────────────────────────
        // Đáy màn giờ đỡ ba tầng: nút Play (104) + hai hộp kỷ lục (66) + lề giữa
        // chúng. Lưới bắt đầu từ mép trên tầng ấy trở lên.
        var playH = 104, playBot = 52;
        var statH = 66,  statY   = playBot + playH + 26;
        var gridBot = statY + statH + 30;
        var gridTop = H - 168;

        var margin = 26, colGap = 20, rowGap = 16, labelH = 30;
        var cardW = (W - margin * 2 - colGap) / 2;
        var cellH = (gridTop - gridBot - rowGap) / 2;
        var boardSize = Math.min(cardW, cellH - labelH);
        if (boardSize < 60) boardSize = 60;        // đáy chống cho khung ngang 800x500

        this._cards = [];
        for (i = 0; i < G2_SIZES.length; i++) {
            var n   = G2_SIZES[i];
            var col = i % 2, row = Math.floor(i / 2);
            // row 0 là hàng TRÊN của lưới (4x4 ở trên-trái, đúng ảnh minh hoạ) —
            // ngược chiều với row của bàn cờ, nên trừ dần từ gridTop xuống.
            var cxc = margin + col * (cardW + colGap) + cardW / 2;
            var top = gridTop - row * (cellH + rowGap);
            var bx  = Math.round(cxc - boardSize / 2);
            var by  = Math.round(top - boardSize);   // `top` là mép TRÊN của bàn thu nhỏ

            var on = (n === this._sel);

            // Viền chọn: một khối bo góc lớn hơn nằm DƯỚI bàn, thò ra 5 điểm quanh mép.
            // Vẽ khối đặc lớn hơn rồi đè bàn lên chứ không vẽ đường viền, vì DrawNode vẽ
            // viền bo góc bằng drawPoly borderWidth cho ra một đường răng cưa ở bán kính
            // nhỏ; khối đè khối thì mép luôn sạch.
            if (on) g2FillRound(dn, bx - 5, by - 5, boardSize + 10, boardSize + 10,
                                Math.max(6, boardSize * 0.06) + 3, G2_C.play);

            g2DrawMiniBoard(dn, bx, by, boardSize, n, this._sampleCells(n), {
                alpha: on ? 255 : 105,
                // Số chỉ hiện trên ô ĐANG CHỌN, và chỉ khi ô đủ to. Bàn 8x8 trong một
                // khung 150 điểm cho ô rộng 17 điểm — chữ ở cỡ đó là mấy vệt xám và
                // làm bức tranh bẩn đi thay vì rõ thêm.
                host: (on && boardSize / n >= 22) ? this._root : null,
                fontScale: 0.92
            });

            this._text(n + 'x' + n, on ? 21 : 18, on ? G2_C.ink : G2_C.inkSoft,
                       cxc, by - 18, 0.5, on ? 255 : 150);

            this._cards.push({ x: bx - 6, y: by - 30, w: boardSize + 12,
                               h: boardSize + 36, n: n });
        }

        // ── Kỷ lục của cỡ bàn đang chọn ────────────────────────────────
        //
        // Chỉ của đúng cỡ bàn đang chọn. Bày cả bốn cỡ là biến sảnh thành bảng thống kê;
        // mà kỷ lục ở đây có một việc duy nhất: nói cho người chơi biết đích cần vượt
        // của ván sắp bắt đầu.
        //
        // Hai HỘP chứ không một dòng chữ xám nhạt như trước. Một dòng
        // "BEST 12040    TOP TILE 512" cỡ 14 nằm lửng giữa lưới và nút Play thì mắt
        // lướt qua không đọc — nó không có hình khối nào để bám vào, mà đây lại đúng là
        // hai con số duy nhất người chơi quan tâm trước khi bấm Play. Đóng khung, thêm
        // icon, và cho con số cỡ 27 thì nó thành một mục để nhìn.
        var best = G2Profile.best(this._sel), bt = G2Profile.bestTile(this._sel);
        var sGap = 14, sW = (W - margin * 2 - sGap) / 2;

        this._drawStatChip(dn, margin, statY, sW, statH, 'crown', 'BEST',
                           best > 0 ? ('' + best) : '-', 0);
        this._drawStatChip(dn, margin + sW + sGap, statY, sW, statH, 'tile', 'TOP TILE',
                           bt > 0 ? ('' + bt) : '-', bt);

        // ── Nút Play ───────────────────────────────────────────────────
        // Khối vuông bo góc cam-đỏ, tam giác trắng — đúng ảnh minh hoạ. Vuông chứ không
        // phải nút chữ nhật có chữ "PLAY": nó là hành động chính duy nhất của màn này,
        // và một khối màu nóng đặc ở giữa đáy màn thì không cần đọc cũng biết bấm vào đâu.
        var ps = playH;
        this._btnPlay = { x: (W - ps) / 2, y: playBot, w: ps, h: ps };
        g2FillRound(dn, this._btnPlay.x, this._btnPlay.y - 5, ps, ps, 26,
                    [Math.round(G2_C.play[0] * 0.72), Math.round(G2_C.play[1] * 0.72),
                     Math.round(G2_C.play[2] * 0.72)]);
        g2FillRound(dn, this._btnPlay.x, this._btnPlay.y, ps, ps, 26, G2_C.play);

        var pcx = this._btnPlay.x + ps / 2 + ps * 0.05;   // dịch phải: tâm HÌNH HỌC của
        var pcy = this._btnPlay.y + ps / 2;               // tam giác lệch trái so với
        var pr  = ps * 0.24;                              // tâm thị giác của nó
        dn.drawPoly([cc.p(pcx - pr * 0.75, pcy - pr),
                     cc.p(pcx + pr,        pcy),
                     cc.p(pcx - pr * 0.75, pcy + pr)],
                    g2c(G2_C.onDark), 0, g2Clear());
    },

    /**
     * Một hộp kỷ lục: icon bên trái, nhãn nhỏ trên, con số to dưới.
     *
     * Nền là màu `hole` (màu ô trống của bàn cờ) chứ không phải khối nâu đặc như hộp
     * SCORE trong ván: ở đây chữ phải là nâu đậm trên nền sáng để con số đọc được từ
     * xa, mà nâu đậm trên nâu đặc thì chìm.
     *
     * @param icon  'crown' cho kỷ lục điểm, 'tile' cho ô cao nhất
     * @param val   chuỗi đã định dạng sẵn; truyền '-' khi chưa có kỷ lục
     * @param tile  giá trị ô cao nhất, chỉ dùng để chọn màu cho icon 'tile'
     */
    _drawStatChip: function (dn, x, y, w, h, icon, label, val, tile) {
        g2FillRound(dn, x, y, w, h, 16, G2_C.hole);

        var icx = x + 30, icy = y + h / 2;
        if (icon === 'crown') g2DrawCrown(dn, icx, icy, 26, G2_C.tutTitle);
        else                  g2DrawTileIcon(dn, icx, icy, 26, tile || 2);

        var tx = x + 52;
        this._text(label, 12, G2_C.inkSoft, tx, y + h - 21, 0);
        this._text(val,   27, G2_C.ink,     tx, y + 24,     0);
    },

    /** Khối vuông bo góc có gờ dưới — dùng cho nút back và nút "?". */
    _drawIconBtn: function (dn, b, col) {
        g2FillRound(dn, b.x, b.y - 3, b.w, b.h, 13,
                    [Math.round(col[0] * 0.78), Math.round(col[1] * 0.78),
                     Math.round(col[2] * 0.78)]);
        g2FillRound(dn, b.x, b.y, b.w, b.h, 13, col);
    },

    /** Mũi "<" của nút quay lại: hai đoạn thẳng dày, bo đầu. */
    _drawChevron: function (dn, cx, cy, r, col) {
        var C = g2c(col), th = Math.max(1.6, r * 0.24);
        dn.drawSegment(cc.p(cx + r * 0.45, cy + r), cc.p(cx - r * 0.45, cy), th, C);
        dn.drawSegment(cc.p(cx - r * 0.45, cy), cc.p(cx + r * 0.45, cy - r), th, C);
    },

    // ══ HÀNH ĐỘNG ═════════════════════════════════════════════════════

    _select: function (n) {
        if (n === this._sel) { this._play(); return; }   // chạm lại ô đang chọn = vào chơi
        this._sel = n;
        G2Profile.setSize(n);
        this._build();
    },

    /**
     * Vào chơi — nhưng lần đầu tiên thì chèn tutorial vào giữa.
     *
     * Chèn ở ĐÂY chứ không phải lúc mở sảnh: bật tutorial ngay khi vừa mở game là chặn
     * người chơi trước cả khi họ kịp nhìn thấy game trông thế nào, và phản xạ đầu tiên
     * của gần như tất cả mọi người trước một bức tường chữ chưa hỏi mà tự hiện ra là
     * bấm bừa cho nó biến mất. Bấm Play rồi mới đọc thì đó là lúc họ đã tự nguyện bước
     * vào ván chơi.
     */
    _play: function () {
        if (!G2Profile.tutorialDone()) { this._openTutorial(); return; }
        if (this._scene && this._scene.startGame) this._scene.startGame(this._sel);
    },

    _openTutorial: function () {
        if (this._tut) return;
        var self = this;
        this._tut = new Game2048Tutorial(function () {
            self._tut = null;
            if (self._scene && self._scene.startGame) self._scene.startGame(self._sel);
        });
        this.addChild(this._tut, 100);
    },

    /** Nút "?": xem lại hướng dẫn, xem xong thì Ở LẠI sảnh chứ không vào chơi. */
    _openTutorialOnly: function () {
        if (this._tut) return;
        var self = this;
        this._tut = new Game2048Tutorial(function () { self._tut = null; });
        this.addChild(this._tut, 100);
    },

    // ══ INPUT ═════════════════════════════════════════════════════════

    _hit: function (b, x, y) {
        return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    },

    _setupInput: function () {
        var self = this;

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !self._tut; },
            onTouchEnded: function (t) {
                if (self._tut) return;     // tutorial tự nuốt chạm, đây chỉ là chốt hai
                var loc = t.getLocation(), i;
                if (self._hit(self._btnBack, loc.x, loc.y)) { _showExitPopup(self); return; }
                if (self._hit(self._btnHelp, loc.x, loc.y)) { self._openTutorialOnly(); return; }
                if (self._hit(self._btnPlay, loc.x, loc.y)) { self._play(); return; }
                for (i = 0; i < self._cards.length; i++) {
                    if (self._hit(self._cards[i], loc.x, loc.y)) {
                        self._select(self._cards[i].n);
                        return;
                    }
                }
            }
        });
        cc.eventManager.addListener(touch, this);

        var kb = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            // Back cứng của Android chỉ xuống tới JS ở nhánh ACTION_UP, tức
            // onKeyReleased. Bắt ở onKeyPressed là không bao giờ nổ.
            onKeyReleased: function (key, ev) {
                if (key !== cc.KEY.escape && key !== cc.KEY.back &&
                    key !== cc.KEY.backspace) return;
                // Listener bàn phím KHÔNG nuốt sự kiện như listener chạm, nên khi
                // tutorial đang mở thì cả hai cùng nhận phím back — không chặn ở đây
                // là một nhát back vừa đóng tutorial vừa mở popup rời game.
                if (self._tut) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(kb, this);
    }
});
