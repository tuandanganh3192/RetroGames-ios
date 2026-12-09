/**
 * MinesweeperGameLayer.js — màn CHƠI của dò mìn.
 *
 * Chỉ lo phần chơi. Chọn cấp độ nằm ở MinesweeperLobby, luật bàn cờ nằm ở
 * MinesweeperDefs (hàm thuần), kỷ lục nằm ở MinesweeperProfile, âm thanh nằm ở
 * MinesweeperSoundEngine. File này giữ đúng ba việc: bố cục, đầu vào chạm, hoạt cảnh.
 *
 * ══ BỐ CỤC MÀN NGANG ════════════════════════════════════════════════════════
 *
 *   +--------------------------------------------------------------+
 *   |   [<] EASY        [cờ 08] [đồng hồ 0:00]            [↻]      |  hàng HUD (tâm cách đỉnh 41)
 *   |   #####################################     +------+         |
 *   |   #   KHUNG GỖ                        #     | DIG  |         |
 *   |   #   BÀN CỜ                          #     |------|         |
 *   |   #                                   #     | FLAG |         |
 *   |   #####################################     +------+         |
 *   |                    banner quảng cáo                          |
 *   +--------------------------------------------------------------+
 *
 * Cụm (khung + công tắc) căn giữa như MỘT khối, xem msMetrics; nút back neo theo mép
 * trái khung, nút chơi lại theo mép phải công tắc — đúng mockup Hầm mỏ anh duyệt.
 * Công tắc bám sát mép phải bàn nên ngón cái đổi chế độ mà không rời vùng thao tác.
 *
 * Khung đứng giữa [MS_SK.B.bottom, H - MS_SK.B.top]; banner cao hơn dải đáy thì khung
 * đứng trên banner, không ô nào lọt xuống dưới nó.
 *
 * ══ SKIN HẦM MỎ (31/10/2026) ═══════════════════════════════════════════════
 *
 * Bản trước vẽ toàn bộ bằng DrawNode vì phần game không tải kèm ảnh. Reskin Hầm mỏ
 * mở `res: ["res/Minesweeper"]` trong cdn-parts.json, nên ảnh nay đi CDN cùng mã nguồn
 * và màn này dựng bằng sprite: một sprite mỗi ô (chỉ đổi frame khi ô đổi trạng thái),
 * khung gỗ Scale9 dựng một lần mỗi bố cục, hạt sao là pool sprite đặt sẵn. Không còn
 * DrawNode nào vẽ lại mỗi khung — đường quen tới SIGSEGV trên arm64.
 *
 * Cột nút bên phải là CÔNG TẮC 2 NẤC DIG / FLAG (phương án A anh chọn): chạm nấc nào là
 * bật nấc đó, nhấn giữ trên ô vẫn làm việc NGƯỢC chế độ, và một huy hiệu nổi PHÍA TRÊN
 * ngón tay cho thấy việc sắp xảy ra cùng vòng tiến độ giữ. Số đo nằm ở MS_SK.B.
 */

/**
 * Trạng thái màn chơi.
 *
 * WAITAD tách riêng khỏi DEAD vì một lý do rất cụ thể: trong lúc đang hỏi "xem quảng
 * cáo để chơi tiếp?" thì popup nằm đè lên, nhưng listener chạm của layer này vẫn còn
 * sống bên dưới. Gộp chung một trạng thái thì cú chạm vào nút GIVE UP rơi xuyên xuống
 * và bị hiểu thành một thao tác trên bàn.
 *
 * WAITAD gánh HAI khoảng chờ, không phải một: khoảng hỏi hồi sinh nói ở trên, và
 * khoảng giữa lúc bấm TRY AGAIN / PLAY AGAIN trên bảng kết ván và lúc quảng cáo chèn
 * hiện lên (xem _restartFromModal). Dùng chung một trạng thái được vì cả hai đều có
 * đúng một yêu cầu giống nhau: đóng băng bàn cờ và nuốt mọi cú chạm cho tới khi biết
 * kết quả. Ván mới bao giờ cũng đưa trạng thái về PLAY, nên không có đường nào kẹt
 * lại ở đây.
 *
 * TỪNG CÓ trạng thái thứ năm, COUNT — ba giây đếm ngược sau hồi sinh. Đã BỎ theo
 * lệnh chủ dự án. Đếm ngược có nghĩa ở game phản xạ (Flappy Bird, Two Cars): ở đó
 * hồi sinh giữa lúc màn đang chạy, không có ba giây lấy lại tay là chết ngay lần
 * hai. Dò mìn thì bàn đứng yên chờ, không có gì chạy tới, nên ba giây ấy chỉ là ba
 * giây bắt người vừa xem hết quảng cáo ngồi nhìn.
 */
var MS_ST = { PLAY: 0, DEAD: 1, WIN: 2, WAITAD: 3 };

var MinesweeperGameLayer = cc.Layer.extend({

    /**
     * @param diffIdx  chỉ số trong MS_DIFF
     * @param onBack   gọi khi người chơi muốn về sảnh chọn cấp. Không truyền thì rơi
     *                 về danh sách game của app (đường vào cũ, khi chưa có sảnh).
     */
    ctor: function (diffIdx, onBack) {
        this._super();

        this._diff   = (typeof diffIdx === 'number') ? diffIdx : MSProfile.diff();
        this._onBack = onBack || null;
        this._dead   = false;

        var s = cc.director.getWinSize();
        this._W = s.width;
        this._H = s.height;

        // Hai thứ Popups.js đọc để tự khoác tông của game này. Phải đặt TRƯỚC mọi
        // đường có thể bật popup.
        this._uiFont     = MS_SKIN_FONT;
        this._popupTheme = msPopupTheme();

        // Đọc chiều cao banner NGAY tại đây chứ không chỉ đợi callback.
        //
        // Vào màn này từ sảnh thì banner của phiên trước có khi vẫn đang hiện, mà
        // callback của attachBanner chỉ báo khi giá trị ĐỔI. Không đọc trước thì bàn
        // cờ dựng theo bố cục "không banner" rồi nhảy một nhịp ngay giây đầu — hoặc
        // tệ hơn, không nhảy gì cả và hàng ô dưới cùng nằm khuất dưới banner cả ván.
        this._bannerH = 0;
        try { this._bannerH = CasualAds.bannerHeight() || 0; } catch (ex) {}

        this._m = msMetrics(this._diff, this._W, this._H, this._bannerH);

        // Chế độ cắm cờ. TẮT = chạm để đào, BẬT = chạm để cắm cờ. Chỉ còn đúng một
        // biến boolean, không còn cặp hằng số chế độ: đây là một công tắc hai nấc chứ
        // không phải một danh sách chế độ, mà số nào cũng có ngày mọc thêm nấc thứ ba.
        this._flagMode   = false;
        this._press      = null;   // {row, col, t, done} — ngón tay đang đè
        this._btn        = null;   // id nút đang bị đè
        this._modal      = null;
        // Đang chờ quảng cáo của nút chơi lại. Xem _requestRestart.
        this._restartWait = false;

        // Hai giá trị này HUD đọc để dựng chuỗi. _newGame() đặt lại chúng, nhưng
        // _buildNodes() chạy TRƯỚC _newGame() và đã vẽ HUD một lần — thiếu chỗ này
        // thì khung hình đầu tiên hiện chuỗi "NaN" trong ô đếm mìn.
        this._flagN = 0;
        this._time  = 0;

        this._shake  = 0;
        this._parts  = [];       // hạt nổ, tái dùng chứ không tạo mới
        this._pi     = 0;
        this._flash  = 0;
        this._askT   = -1;
        this._winT   = -1;
        this._dirty  = true;
        this._winBeat = false;
        this._winSecs = 0;
        this._winUnlocked = false;   // ván thắng này có mở khoá cấp kế tiếp không

        try { MinesweeperSound.init(); } catch (ex) {}

        this._buildNodes();
        this._newGame();
        this._initTouch();
        this._initKeys();
        this.scheduleUpdate();
        return true;
    },

    // ── Vòng đời ────────────────────────────────────────────────────

    onEnter: function () {
        this._super();
        var self = this;
        /*
         * Banner NEO DƯỚI, ngược với mặc định Top của CasualAds.
         *
         * Mặc định Top được đặt cho game màn DỌC, nơi đáy màn là chỗ ngón tay đặt
         * suốt ván. Màn NGANG thì ngược hẳn: mép trên là dải HUD chứa nút quay lại và
         * nút chơi lại — neo trên là banner đè thẳng lên hai nút đó. Còn dải đáy dưới
         * bàn cờ ở đây là dải chết thật: không nút, không thông tin, và msMetrics đã
         * trừ đúng chiều cao banner ra khỏi vùng tính bàn nên không ô nào lọt xuống
         * dưới nó. Onet (cũng màn ngang) chọn y hệt vì cùng lý do.
         */
        CasualAds.attachBanner(this, 'Minesweeper', function (h) {
            self._onBannerHeight(h);
        }, MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        // Dựng cờ TRƯỚC _super: _super gỡ listener và có thể chạy callback, mà
        // CasualAds còn giữ hàm hồi sinh của layer này trong một setTimeout tới 15
        // giây sau. Không có cờ này thì cú gọi muộn đó thao tác lên một layer đã rời
        // khỏi cây node.
        this._dead = true;
        CasualAds.detachBanner(this);
        this._super();
    },

    /**
     * Banner về (hoặc biến mất). Tính lại TOÀN BỘ bố cục, KHÔNG đụng ván đang chơi.
     *
     * Đây là chỗ dễ sai nhất của cả file: cám dỗ là gọi _newGame() cho gọn. Nhưng
     * banner về ở khoảng giây thứ hai của ván, tức là làm thế thì cứ vào game là ván
     * đầu bị xoá trắng ngay sau nước đi đầu tiên.
     */
    _onBannerHeight: function (h) {
        if (this._dead || this._bannerH === h) return;
        this._bannerH = h;
        this._m = msMetrics(this._diff, this._W, this._H, h);
        this._relayout();
    },

    // ── Dựng node ───────────────────────────────────────────────────

    _buildNodes: function () {
        msArtLoad();

        // Nền hầm mỏ: tranh vẽ lại từ chính mockup bàn chơi, đã xoá UI (tools/ms_art.py). Phủ kín màn.
        this.addChild(msBgSprite(MS_BG_BOARD, this._W, this._H), 0);

        this._shakeNode = new cc.Node();
        this.addChild(this._shakeNode, 5);

        // Khung gỗ + nền khe tối + sprite từng ô: dựng lại khi đổi bố cục (_relayout), KHÔNG mỗi khung hình.
        this._boardRoot = new cc.Node();
        this._shakeNode.addChild(this._boardRoot, 0);

        this._numNode = new cc.Node();
        this._shakeNode.addChild(this._numNode, 3);

        // Hạt sao + loé sáng: pool sprite dựng sẵn (bản cũ vẽ lại DrawNode mỗi khung — đường quen tới SIGSEGV).
        this._fxNode = new cc.Node();
        this._shakeNode.addChild(this._fxNode, 4);
        for (var i = 0; i < 64; i++) {
            var sp = msSp('i_spark');
            sp.setVisible(false);
            this._fxNode.addChild(sp);
            this._parts.push({ sp: sp, life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, s: 1, al: 255 });
        }
        this._pi = 0;

        this._swRoot = new cc.Node();
        this.addChild(this._swRoot, 6);

        this._hudRoot = new cc.Node();
        this.addChild(this._hudRoot, 6);

        this._nums  = [];   // ccui.Text chữ số, một ô một nhãn, dựng lại khi đổi bố cục
        this._cells = [];
        this._marks = [];
        this._badge = null;
        this._relayout();
    },

    _buildNumPool: function () {
        var m = this._m, i, r, c;
        this._numNode.removeAllChildren(true);
        this._nums = [];
        var sz = Math.max(12, Math.round(m.cell * MS_SK.B.numK));
        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++) {
                var l = msText('', sz, MS_SK.num[1], 0);
                l.setPosition(msCellX(m, c) + m.cw / 2, msCellY(m, r) + m.ch / 2 + MS_SK.B.numDy * m.cell);
                l.setVisible(false);
                l._msv = -1;
                this._numNode.addChild(l);
                this._nums.push(l);
            }
        }
    },

    /** Dựng lại mọi thứ phụ thuộc this._m. Gọi khi banner về hoặc đổi cấp — không gọi mỗi khung. */
    _relayout: function () {
        this._buildBoard();
        this._buildNumPool();
        this._buildSwitch();
        this._buildHud();
        this._buildBadge();
        if (this._grid) this._syncNums();
        this._dirty = true;
    },

    // ── Khung bàn + công tắc ────────────────────────────────────────

    /**
     * Khung gỗ (Scale9 theo cỡ bàn) + nền khe tối + một sprite cho mỗi ô và một sprite dấu (cờ / TNT / cờ sai) đè trên.
     * _drawBoard chỉ đổi frame của sprite có sẵn, và chỉ khi trạng thái ô đổi (this._cellKey).
     */
    _buildBoard: function () {
        var m = this._m, B = MS_SK.B, r, c;
        this._boardRoot.removeAllChildren(true);
        this._cellSc = null;
        this._cells = [];
        this._marks = [];
        this._cellKey = [];

        var bg = new cc.LayerColor(msc(MS_SK.gap), m.boardW + 4, m.boardH + 4);
        bg.setPosition(m.bx - 2, m.by - 2);
        this._boardRoot.addChild(bg, 0);

        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++) {
                var x = msCellX(m, c) + m.cw / 2, y = msCellY(m, r) + m.ch / 2;
                var sp = msSp('c_closed1'), cs = sp.getContentSize();
                sp.setScale((m.cw - B.gap) / cs.width, (m.ch - B.gap) / cs.height);
                if (!this._cellSc) {
                    // [ô kín: chừa khe tối] / [ô đã mở: kín bước ô — mảnh cắt từ mockup đã có sẵn viền mảnh]
                    this._cellSc = [(m.cw - B.gap) / cs.width, (m.ch - B.gap) / cs.height, m.cw / cs.width, m.ch / cs.height];
                }
                sp.setPosition(x, y);
                this._boardRoot.addChild(sp, 1);
                this._cells.push(sp);
                var mk = msSp('i_flag');
                mk.setPosition(x, y);
                mk.setVisible(false);
                this._boardRoot.addChild(mk, 2);
                this._marks.push(mk);
            }
        }

        // Loé sáng khi mở một mảng lớn (thay hộp trắng vẽ DrawNode mỗi khung của bản cũ).
        this._flashLayer = new cc.LayerColor(cc.color(255, 236, 170, 255), m.boardW, m.boardH);
        this._flashLayer.setPosition(m.bx, m.by);
        this._flashLayer.setOpacity(0);
        this._boardRoot.addChild(this._flashLayer, 3);

        var fr = msNine('fr_board', m.frW, m.frH, B.frCap);
        fr.setPosition(m.frX + m.frW / 2, m.frY + m.frH / 2);
        this._boardRoot.addChild(fr, 4);
    },

    /** Công tắc DIG / FLAG (phương án A anh chọn 31/10): khung gỗ 2 ô, ô vàng chạy theo chế độ đang bật. */
    _buildSwitch: function () {
        var m = this._m, B = MS_SK.B, root = this._swRoot, i;
        root.removeAllChildren(true);
        root.setPosition(m.swX, m.swY);

        var fr = msSpFit('sw_frame', B.swW, B.swH);
        fr.setPosition(B.swW / 2, B.swH / 2);
        root.addChild(fr, 0);

        this._swOn = msSp('sw_on');
        root.addChild(this._swOn, 1);

        this._swParts = [];
        for (i = 0; i < 2; i++) {
            var holder = new cc.Node();
            holder.setPosition(B.segCx, B.swH - B.seg[i].cy);
            holder.setCascadeOpacityEnabled(true);
            root.addChild(holder, 2);
            var ic = msSpH(i === 0 ? 'i_pick' : 'i_flag_hud', B.icon[i].h);
            ic.setPosition(B.icon[i].cx - B.segCx, B.seg[i].cy - B.icon[i].cy);
            holder.addChild(ic, 0);
            var lb = msText(i === 0 ? 'DIG' : 'FLAG', B.labelSz, MS_SK.cream, 1);
            lb.setPosition(0, B.seg[i].cy - B.label[i].cy);
            holder.addChild(lb, 1);
            this._swParts.push(holder);
        }
        this._drawPanel();
    },

    /** Trạng thái công tắc: ô vàng ở chế độ đang bật, nửa đang bị đè lún nhẹ. Rẻ — gọi lúc chạm, không mỗi khung. */
    _drawPanel: function () {
        if (!this._swOn) return;
        var B = MS_SK.B, on = this._flagMode ? 1 : 0;
        var sp = this._swOn, cs = sp.getContentSize();
        sp.setScale(B.segW / cs.width, B.seg[on].h / cs.height);
        sp.setPosition(B.segCx, B.swH - B.seg[on].cy);
        for (var k = 0; k < 2; k++) {
            var id = (k === 0) ? 'dig' : 'flag';
            this._swParts[k].setScale(this._btn === id ? 0.9 : 1);
            this._swParts[k].setOpacity(k === on ? 255 : 215);
        }
    },

    // ── HUD ─────────────────────────────────────────────────────────

    /** Ô chạm của mọi thứ trên hàng HUD. Một nguồn cho cả vẽ lẫn bắt chạm; neo theo cụm khung + công tắc như mockup. */
    _hudRects: function () {
        var m = this._m, B = MS_SK.B, W = this._W, H = this._H;
        var cy = H - B.hudY, b = B.btn;
        var backX = Math.max(8, m.gx + B.backDx);
        var rsR = Math.min(W - 8, m.gx + m.gw + B.restartDx);
        var cw0 = B.chipW[0], cw1 = B.chipW[1];
        var c0 = Math.round(W / 2 + B.chipDx - (cw0 + B.chipGap + cw1) / 2);
        return {
            back:    { x: backX,  y: cy - b / 2, w: b, h: b },
            restart: { x: rsR - b, y: cy - b / 2, w: b, h: b },
            mines:   { x: c0, y: cy - B.chipH / 2, w: cw0, h: B.chipH },
            time:    { x: c0 + cw0 + B.chipGap, y: cy - B.chipH / 2, w: cw1, h: B.chipH },
            name:    { x: backX + b + B.nameDx, y: cy - b / 2, w: 130, h: b }
        };
    },

    _buildHud: function () {
        var R = this._hudRects(), B = MS_SK.B, root = this._hudRoot;
        root.removeAllChildren(true);

        var self = this;
        function btn(name, r) {
            var holder = new cc.Node();
            holder.setPosition(r.x + r.w / 2, r.y + r.h / 2);
            holder.addChild(msSpH(name, r.h));
            root.addChild(holder, 1);
            return holder;
        }
        this._hudBack = btn('btn_back', R.back);
        this._hudRestart = btn('btn_restart', R.restart);

        // Chip cắt thẳng từ mockup (cờ / đồng hồ vẽ sẵn bên trong) — số do nhãn vẽ đè.
        var chips = [R.mines, R.time], i;
        for (i = 0; i < 2; i++) {
            var ch = msSp(i === 0 ? 'chip_mines' : 'chip_time');
            ch.setPosition(chips[i].x + chips[i].w / 2, chips[i].y + chips[i].h / 2);
            root.addChild(ch, 0);
        }

        this._lblDiffName = msText(MS_DIFF[this._diff].name, B.nameSz, MS_SK.cream, 2);
        this._lblDiffName.setAnchorPoint(cc.p(0, 0.5));
        this._lblDiffName.setPosition(R.name.x, R.name.y + R.name.h / 2);
        root.addChild(this._lblDiffName, 1);

        this._lblMines = msText('', B.chipSz, MS_SK.cream, 1);
        this._lblMines.setPosition(R.mines.x + B.chipNum[0], R.mines.y + R.mines.h / 2);
        root.addChild(this._lblMines, 2);
        this._lblTime = msText('', B.chipSz, MS_SK.cream, 1);
        this._lblTime.setPosition(R.time.x + B.chipNum[1], R.time.y + R.time.h / 2);
        root.addChild(this._lblTime, 2);

        this._minesStr = null;
        this._timeStr = null;
        this._minesNeg = null;
        this._updateHud();
        this._layoutHud();
    },

    /** Nút HUD đang bị đè thì lún nhẹ. Tên giữ như cũ vì các đường chạm gọi nó sau mỗi lần _btn đổi. */
    _layoutHud: function () {
        if (!this._hudBack) return;
        this._hudBack.setScale(this._btn === 'back' ? 0.9 : 1);
        this._hudRestart.setScale(this._btn === 'restart' ? 0.9 : 1);
    },

    _updateHud: function () {
        if (!this._lblMines) return;
        var left = this._m.mines - this._flagN;
        var s = (left < 0 ? '-' : '') + (Math.abs(left) < 10 ? '0' : '') + Math.abs(left);
        if (s !== this._minesStr) { this._minesStr = s; this._lblMines.setString(s); }
        var neg = left < 0;
        if (neg !== this._minesNeg) {
            this._minesNeg = neg;
            this._lblMines.setColor(msc(neg ? MS_SK.mines : MS_SK.cream));
        }

        var t = msTimeStr(Math.min(5999, Math.floor(this._time)));
        if (t !== this._timeStr) { this._timeStr = t; this._lblTime.setString(t); }
    },

    // ── Ván mới ─────────────────────────────────────────────────────

    _newGame: function () {
        var m = this._m;
        this._grid    = msNewGrid(m.rows, m.cols);
        this._seeded  = false;   // mìn chỉ rắc sau nước đi đầu
        this._running = false;   // đồng hồ chỉ chạy sau nước đi đầu
        this._time    = 0;
        this._flagN   = 0;
        this._showMines = false;
        this._boomCell  = null;
        this._state   = MS_ST.PLAY;
        this._press   = null;
        this._clearParts();
        this._shake  = 0;
        this._flash  = 0;
        this._askT   = -1;
        this._winT   = -1;
        this._minesStr = null;
        this._timeStr  = null;
        this._closeModal();
        this._shakeNode.setPosition(0, 0);

        // Trả lại suất hồi sinh. Phải gọi ở ĐÂY chứ không chỉ ở ctor: bấm nút chơi
        // lại cũng là một ván mới, không gọi thì người chơi chỉ được hồi sinh đúng
        // một lần cho cả phiên chứ không phải một lần mỗi ván.
        try { CasualAds.runStarted(); } catch (ex) {}

        this._syncNums();
        this._updateHud();
        this._dirty = true;
    },

    // ── Vẽ bàn cờ ───────────────────────────────────────────────────

    /**
     * Đồng bộ sprite ô với lưới. Mỗi ô một khoá "frame|dấu": khoá trùng thì bỏ qua, nên khung hình thường chỉ là 144
     * phép so chuỗi có sẵn — không tạo node, không ghép chuỗi mới (khoá dựng từ bảng tên cố định).
     */
    _drawBoard: function () {
        var m = this._m, g = this._grid, i = 0, r, c;
        var pr = -1, pc = -1;
        if (this._press && this._press.row >= 0) { pr = this._press.row; pc = this._press.col; }

        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++, i++) {
                var cell = g[r][c], key, mark = 0;
                if (cell.open || (this._showMines && cell.mine && !cell.flag)) {
                    if (cell.mine) {
                        key = cell.boom ? 'c_boom' : MS_OPEN_F[(r + c) % 2];
                        mark = cell.boom ? 0 : 2;
                    } else {
                        key = MS_OPEN_F[(r + c) % 2];
                    }
                } else if (r === pr && c === pc) {
                    key = 'c_press';
                    if (cell.flag) mark = 1;
                } else {
                    key = MS_CLOSED_F[(r * 7 + c * 3) % 3];
                    if (cell.flag) mark = (this._showMines && !cell.mine) ? 3 : 1;
                }
                var k2 = MS_KEY_OF[key][mark];
                if (this._cellKey[i] === k2) continue;
                this._cellKey[i] = k2;
                var cs2 = this._cells[i], full = (key === 'c_open1' || key === 'c_open2');
                cs2.setSpriteFrame(msFrame(key));
                if (full) cs2.setScale(this._cellSc[2], this._cellSc[3]);
                else cs2.setScale(this._cellSc[0], this._cellSc[1]);
                var mk = this._marks[i];
                if (mark) {
                    mk.setSpriteFrame(msFrame(MS_MARK_F[mark]));
                    mk.setScale(MS_MARK_K[mark] * m.cell / mk.getContentSize().height);
                    mk.setVisible(true);
                } else if (mk.isVisible()) {
                    mk.setVisible(false);
                }
            }
        }
    },

    /** Bật/tắt và đặt chuỗi cho nhãn số. Chỉ chạy khi bàn đổi, không chạy mỗi khung. */
    _syncNums: function () {
        var m = this._m, g = this._grid, r, c, i, cell, lbl;
        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++) {
                i = r * m.cols + c;
                cell = g[r][c];
                lbl = this._nums[i];
                if (!lbl) continue;
                if (cell.open && !cell.mine && cell.adj > 0) {
                    if (lbl._msv !== cell.adj) {
                        lbl._msv = cell.adj;
                        lbl.setString('' + cell.adj);
                        lbl.setColor(msc(MS_SK.num[cell.adj]));
                    }
                    if (!lbl.isVisible()) lbl.setVisible(true);
                } else if (lbl.isVisible()) {
                    lbl.setVisible(false);
                }
            }
        }
    },

    // ── Chạm ────────────────────────────────────────────────────────

    _initTouch: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan:     function (t) { return self._onDown(t.getLocation()); },
            onTouchMoved:     function (t) { self._onMove(t.getLocation()); },
            onTouchEnded:     function (t) { self._onUp(t.getLocation()); },
            onTouchCancelled: function ()  { self._onCancel(); }
        }, this);
    },

    _inRect: function (p, r) {
        return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    },

    /** Thứ nào đang nằm dưới điểm p: 'back' | 'restart' | 'dig' | 'flag' (nửa trên / dưới công tắc) | null. */
    _hitButton: function (p) {
        var R = this._hudRects(), m = this._m;
        if (this._inRect(p, R.back))    return 'back';
        if (this._inRect(p, R.restart)) return 'restart';
        if (this._inRect(p, { x: m.swX, y: m.swY, w: m.swW, h: m.swH })) {
            return (p.y >= m.swY + m.swH / 2) ? 'dig' : 'flag';
        }
        return null;
    },

    _onDown: function (p) {
        if (this._dead) return false;

        // Đang chờ quảng cáo của nút chơi lại: nuốt hết. Quảng cáo che màn hình thật,
        // nhưng khoảng nửa giây giữa lúc bấm và lúc nó hiện ra thì bàn cờ vẫn nhận
        // chạm — và ván sắp bị xoá đến nơi, mọi cú chạm vào nó đều là chạm oan.
        if (this._restartWait) return true;

        // Bảng kết ván đang mở: nuốt sạch, và xử lý ở lúc NHẢ (xem _onUp).
        if (this._modal) return true;

        var b = this._hitButton(p);
        if (b) { this._btn = b; this._layoutHud(); this._drawPanel(); return true; }

        if (this._state !== MS_ST.PLAY) return true;

        var c = msPointToCell(this._m, p.x, p.y);
        if (c) {
            this._press = { row: c.row, col: c.col, t: 0, done: false };
            this._dirty = true;
        }
        return true;
    },

    _onMove: function (p) {
        if (this._dead || this._modal) return;

        if (this._btn) {
            // Trượt ra khỏi nút thì bỏ nút đó. Đây là cách người dùng huỷ một cú bấm
            // lỡ tay trên mọi hệ cảm ứng — không cho huỷ thì chạm nhầm nút BACK giữa
            // ván là mất ván.
            if (this._hitButton(p) !== this._btn) {
                this._btn = null;
                this._layoutHud();
                this._drawPanel();
            }
            return;
        }
        if (!this._press || this._press.done) return;

        var c = msPointToCell(this._m, p.x, p.y);
        if (!c) {
            // Ra ngoài bàn: giữ nguyên đối tượng press (để lúc nhả không làm gì) nhưng
            // bỏ ô đang chọn. Đây cũng là đường HUỶ một cú chạm đã lỡ đặt xuống.
            if (this._press.row >= 0) { this._press.row = -1; this._dirty = true; }
            return;
        }
        if (c.row !== this._press.row || c.col !== this._press.col) {
            /*
             * TRƯỢT ĐỂ SỬA — lớp chống bấm nhầm chính của màn này.
             *
             * Hành động chốt lúc NHẢ tay chứ không lúc chạm xuống, và ô được tính là
             * ô đang nằm dưới ngón tay lúc nhả. Đặt ngón xuống lệch một ô thì cứ rê
             * sang ô đúng rồi nhấc; ô đang được chọn luôn được tô đậm nên nhìn thấy
             * trước khi cam kết. Trong dò mìn, chốt lúc chạm xuống nghĩa là mọi cú
             * lệch tay đều có thể là một quả mìn — game này không có "làm lại".
             *
             * Đồng hồ nhấn giữ đặt lại về 0 mỗi lần đổi ô: không thì rê tay chậm qua
             * vài ô sẽ tự cắm cờ vào ô vừa đi ngang.
             */
            this._press.row = c.row;
            this._press.col = c.col;
            this._press.t = 0;
            this._dirty = true;
        }
    },

    _onUp: function (p) {
        if (this._dead) return;

        if (this._modal) { this._modalHit(p); return; }

        if (this._btn) {
            var b = this._btn;
            this._btn = null;
            if (this._hitButton(p) === b) this._fireButton(b);
            else { this._layoutHud(); this._drawPanel(); }
            return;
        }

        var pr = this._press;
        this._press = null;
        this._dirty = true;
        if (!pr || pr.done || pr.row < 0) return;
        if (this._state !== MS_ST.PLAY) return;
        this._act(pr.row, pr.col, this._flagMode);
    },

    _onCancel: function () {
        this._btn = null;
        if (this._press) { this._press = null; this._dirty = true; }
        this._layoutHud();
        this._drawPanel();
    },

    _fireButton: function (b) {
        MinesweeperSound.click();
        if (b === 'back')    { this._back();          return; }
        if (b === 'restart') { this._requestRestart(); return; }
        // Công tắc 2 nấc: chạm nấc nào là bật nấc đó (chạm lại nấc đang bật thì thôi). Đổi chế độ được cả khi đã
        // thua/thắng — vô hại, mà chặn thì nút trông như bị hỏng.
        this._flagMode = (b === 'flag');
        this._layoutHud();
        this._drawPanel();
    },

    /**
     * Nút chơi lại giữa ván: chiếu quảng cáo TRƯỚC rồi mới dựng ván mới.
     *
     * Cùng khuôn với Game2048._requestRestart, và cùng hai lớp chốt:
     *
     *   1. `_restartWait` chặn bấm chồng. showThen mất một nhịp mới bật được quảng cáo
     *      lên; không có cờ này thì ba cú bấm sốt ruột thành ba lần xin quảng cáo, và
     *      cái thứ hai với thứ ba chạy callback lên một ván vừa được dựng lại xong.
     *   2. `isRunning()` trong callback. Quảng cáo có thể đóng sau khi người chơi đã
     *      bấm back về sảnh (hoặc Android đã dựng lại màn): lúc đó layer này không còn
     *      trong cây node, và dựng ván mới trên nó là thao tác lên một cái xác.
     *
     * Cờ KHÔNG được hạ ở nhánh chết: layer đã rời cây node thì nó không còn được dùng
     * nữa, hạ cờ chỉ mở đường cho một cú chạm muộn nào đó lọt vào.
     *
     * Nút chơi lại trên BẢNG KẾT VÁN thì không đi qua đây, nó có đường riêng
     * (_restartFromModal). Khác nhau ở van đếm: bỏ dở một ván giữa chừng KHÔNG phải
     * một ván kết thúc nên không được tính vào ROUNDS_PER_AD, còn bấm chơi lại sau khi
     * thua/thắng thì có. Vì thế chỗ này dùng showThen, chỗ kia dùng roundEnded.
     */
    _requestRestart: function () {
        if (this._restartWait || this._dead) return;
        var self = this;

        // CỬA LỌC DUY NHẤT: chưa mở ô nào thì không xin quảng cáo.
        //
        // `_seeded` còn false nghĩa là chưa có nước đi nào — mìn chỉ được rắc sau
        // nước đầu. Bàn lúc đó trống trơn, bấm chơi lại không đổi gì trên màn hình,
        // nên chiếu một quảng cáo cho cú bấm đó là chiếu cho một thao tác rỗng. Nó
        // còn là chỗ dò mìn hay bị bấm dồn — người chơi bấm liên tục lúc chưa vào
        // ván để xin một khai cuộc đẹp — mà mỗi cú xin ĐƯỢC duyệt lại khoá van giãn
        // cách bên Java, làm cú tap chơi lại trên bảng kết ván không còn gì để chiếu.
        //
        // Ngưỡng 25 giây dựng ở #449 thì ĐÃ GỠ theo #536: mở được một ô là đã vào
        // ván thật, bỏ dở thì tính là bỏ dở, không cần hỏi thêm ván dài hay ngắn.
        if (!this._seeded) {
            cc.log('CasualAds: ms_restart - chua mo o nao, khong xin quang cao');
            this._btn = null;
            this._newGame();
            this._layoutHud();
            return;
        }

        this._restartWait = true;
        this._btn = null;
        this._layoutHud();
        this._drawPanel();

        CasualAds.showThen('ms_restart', function () {
            if (self._dead) return;
            if (self.isRunning && !self.isRunning()) return;
            self._restartWait = false;
            self._newGame();
            self._layoutHud();
        });
    },

    _initKeys: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key) {
                if (key !== cc.KEY.escape || self._dead) return;
                // Nút back cứng luôn về SẢNH, kể cả khi bảng kết ván đang mở. Không
                // hỏi xác nhận ở đây: sảnh mới là chỗ hỏi "rời game?".
                self._back();
            }
        }, this);
    },

    _back: function () {
        if (this._dead) return;
        if (this._onBack) this._onBack();
        else GameUtils.backToMainScene();
    },

    // ── Luật chơi ───────────────────────────────────────────────────

    /**
     * Một thao tác lên ô (row, col). `flagIt` = true thì cắm/gỡ cờ, false thì đào.
     *
     * Tham số này KHÔNG phải lúc nào cũng bằng this._flagMode: nhấn giữ truyền vào giá
     * trị ĐẢO của chế độ đang bật (xem update). Nên nó phải là tham số chứ không được
     * đọc thẳng cờ chế độ ở trong này.
     *
     * Ô ĐÃ MỞ thì bỏ qua `flagIt` và luôn là "chord" (mở hết hàng xóm khi số cờ đã
     * khớp). Ô đã mở vốn không đào lại được cũng không cắm cờ được, nên cả hai thao tác
     * đằng nào cũng vô nghĩa ở đó — dùng chỗ ấy cho thao tác tăng tốc quý nhất của dò
     * mìn thay vì để nó thành một cú chạm rơi vào hư không.
     */
    _act: function (row, col, flagIt) {
        var cell = this._grid[row][col];

        if (cell.open) { this._doChord(row, col); return; }

        if (flagIt) {
            cell.flag = !cell.flag;
            this._flagN += cell.flag ? 1 : -1;
            msBuzz(0.02);   // rung nhẹ: cờ cắm / gỡ thật sự (phương án A)
            try {
                if (cell.flag) MinesweeperSound.flag();
                else MinesweeperSound.unflag();
            } catch (ex) {}
            this._dirty = true;
            this._updateHud();
            return;
        }

        /*
         * Ô đang cắm cờ thì cú đào KHÔNG ăn.
         *
         * Đây là khoá an toàn quan trọng nhất của cả màn: lá cờ là chỗ người chơi đã
         * tự tay tuyên bố "dưới đây là mìn". Cho đào xuyên qua nó thì công dụng duy
         * nhất của việc cắm cờ biến mất. Muốn đào thật thì gỡ cờ trước — đúng một cú
         * nhấn giữ.
         */
        if (cell.flag) return;

        this._dig(row, col);
    },

    _dig: function (row, col) {
        var m = this._m;

        if (!this._seeded) {
            msPlaceMines(this._grid, m.rows, m.cols, m.mines, row, col);
            this._seeded  = true;
            this._running = true;
        }

        if (this._grid[row][col].mine) { this._boom(row, col); return; }

        var n = msReveal(this._grid, m.rows, m.cols, row, col);
        if (n <= 0) return;

        try {
            if (n >= 3) MinesweeperSound.reveal_multi();
            else MinesweeperSound.reveal();
        } catch (ex) {}

        if (n >= MS_FLOOD_THRESH) {
            // Mở được một vùng lớn là khoảnh khắc sướng nhất của dò mìn; đánh dấu nó.
            this._burst(msCellX(m, col) + m.cw / 2, msCellY(m, row) + m.ch / 2,
                        Math.min(18, n), MS_SK.gold, 230);
            this._flash = 0.18;
        }

        this._dirty = true;
        this._syncNums();
        this._checkWin();
    },

    /**
     * Chord: chạm vào một ô SỐ đã mở, nếu số cờ xung quanh đúng bằng số đó thì mở hết
     * các ô còn lại quanh nó.
     *
     * Giữ nguyên từ bản cũ vì đây là thao tác làm nên tốc độ của dò mìn: không có nó
     * thì ván EXPERT là hơn trăm cú chạm lẻ. Nó cũng chính là lý do việc cắm cờ phải
     * dễ — cờ ở đây không chỉ là ghi chú, nó là dữ liệu đầu vào của thao tác này.
     *
     * Duyệt HAI LƯỢT: lượt đầu chỉ để xem có ô mìn nào chưa cắm cờ không. Mở trước rồi
     * mới phát hiện mìn thì trên màn hình sẽ có một loạt ô vừa bung ra rồi lập tức bị
     * màn thua đè lên — người chơi không kịp thấy mình sai ở đâu.
     */
    _doChord: function (row, col) {
        var m = this._m, g = this._grid, cell = g[row][col];
        if (cell.mine || cell.adj === 0) return;
        if (msCountAdj(g, m.rows, m.cols, row, col, 'flag') !== cell.adj) return;

        var dr, dc, r, c, boom = null, todo = [];
        for (dr = -1; dr <= 1; dr++) {
            for (dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                r = row + dr; c = col + dc;
                if (r < 0 || r >= m.rows || c < 0 || c >= m.cols) continue;
                if (g[r][c].open || g[r][c].flag) continue;
                if (g[r][c].mine) boom = { r: r, c: c };
                todo.push([r, c]);
            }
        }
        if (!todo.length) return;
        if (boom) { this._boom(boom.r, boom.c); return; }

        var n = 0, i;
        for (i = 0; i < todo.length; i++) {
            n += msReveal(g, m.rows, m.cols, todo[i][0], todo[i][1]);
        }
        if (n <= 0) return;

        try { MinesweeperSound.chord(); } catch (ex) {}
        if (n >= MS_FLOOD_THRESH) {
            this._burst(msCellX(m, col) + m.cw / 2, msCellY(m, row) + m.ch / 2,
                        Math.min(18, n), MS_SK.gold, 230);
            this._flash = 0.18;
        }
        this._dirty = true;
        this._syncNums();
        this._checkWin();
    },

    // ── Thua ────────────────────────────────────────────────────────

    _boom: function (row, col) {
        var m = this._m;
        this._grid[row][col].boom = true;
        this._boomCell  = { r: row, c: col };
        this._showMines = true;
        this._running   = false;
        this._state     = MS_ST.DEAD;
        this._press     = null;

        try { MinesweeperSound.explode(); } catch (ex) {}
        this._shake = 0.4;
        this._burst(msCellX(m, col) + m.cw / 2, msCellY(m, row) + m.ch / 2,
                    22, MS_SK.mines, 235);

        this._dirty = true;
        this._syncNums();

        // Chờ ba phần tư giây rồi mới hỏi hồi sinh. Bật popup ngay tức thì thì nó che
        // mất đúng cái người chơi cần thấy: quả mìn nằm ở đâu và mình sai chỗ nào.
        this._askT = 0.75;
    },

    /**
     * Vừa nổ mìn: mời xem quảng cáo hồi sinh, hoặc lật thẳng sang bảng thua.
     *
     * KHÔNG còn quảng cáo chèn ở nhịp này. Trước đây chỗ này gọi CasualAds.gameOver,
     * mà cửa đó ghép cứng hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván": từ
     * chối popup, hoặc hết suất hồi sinh, là quảng cáo bật lên NGAY giây vừa chết —
     * cắt trước cả bảng BOOM! báo dọn được bao nhiêu phần trăm.
     *
     * Cái tệ hơn nằm ở chỗ khó thấy: van giãn cách bên Java (minAdIntervalSeconds,
     * đang là 60) đóng dấu mốc thời gian ngay lần chiếu ĐẦU. Nên cú quảng cáo lúc vừa
     * chết ăn luôn suất của cú bấm TRY AGAIN vài giây sau đó — tức đúng chỗ ta CỐ Ý
     * đặt quảng cáo thì lần nào cũng bị chặn, còn chỗ không ai muốn có thì lần nào
     * cũng nổ. Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm ở _restartFromModal.
     *
     * Tự gọi popup hồi sinh (nay là msRevivePopup gỗ của skin) thay vì
     * việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. Cùng khuôn với
     * Two Cars, Stack và Block Blast. KHÔNG chép phần đếm suất hồi sinh + canh giờ
     * chờ quảng cáo sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC khi bày popup: hết suất hoặc kho rewarded trống thì
     * bấm WATCH sẽ không có gì chiếu, và người chơi ngồi nhìn một màn hình không phản
     * hồi.
     */
    _askRevive: function () {
        if (this._dead) return;
        var self = this;
        this._state = MS_ST.WAITAD;

        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._loseScreen(); };

        if (CasualAds.canRevive()) {
            msRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Hồi sinh: giấu lại mìn, và TỰ CẮM CỜ vào quả vừa nổ.
     *
     * Cắm cờ hộ là bắt buộc chứ không phải chiều người chơi. Không có nó thì họ quay
     * lại đúng thế cờ vừa thua, ô mìn trông y hệt mọi ô chưa mở khác, và cú chạm tiếp
     * theo rất dễ lại là nó — tức là ba mươi giây xem quảng cáo đổi lấy đúng hai giây
     * chơi. Cắm cờ cũng là việc họ ĐÁNG RA đã làm nếu biết, nên đây là trả lại đúng
     * thông tin vừa mua bằng quảng cáo, không phải cho không.
     */
    _revive: function () {
        if (this._dead) return;
        var b = this._boomCell;
        if (b) {
            var cell = this._grid[b.r][b.c];
            cell.boom = false;
            if (!cell.flag) { cell.flag = true; this._flagN++; }
        }
        this._showMines = false;
        this._boomCell  = null;
        this._press     = null;
        this._shake     = 0;
        this._shakeNode.setPosition(0, 0);
        // Vào chơi NGAY, không đếm ngược (lệnh chủ dự án — lý do ở chú thích MS_ST).
        this._state  = MS_ST.PLAY;
        this._dirty  = true;
        this._syncNums();
        this._updateHud();
    },

    _loseScreen: function () {
        if (this._dead) return;
        this._state = MS_ST.DEAD;
        MSProfile.noteLoss(this._diff);
        try { MinesweeperSound.gameover(); } catch (ex) {}

        // Báo phần trăm đã dọn được thay vì chỉ nói "thua": người chơi cần một thước
        // đo tiến bộ, mà dò mìn thì không có điểm số nào khác.
        var m = this._m, opened = 0, total = m.rows * m.cols - m.mines, r, c;
        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++) if (this._grid[r][c].open) opened++;
        }
        var pct = Math.round(opened * 100 / Math.max(1, total));
        var secs = Math.floor(this._time);

        // Hai con số đếm lên từ 0 khi bảng bung (05/11); subAt(1) ra đúng chuỗi cũ.
        this._openModal('BOOM!', MS_C.flag,
                        'CLEARED ' + pct + '%    TIME ' + msTimeStr(secs),
                        'TRY AGAIN', 'LEVELS', null, {
                            titleFx: 'wobble',
                            subAt: function (k) {
                                return 'CLEARED ' + Math.round(pct * k) + '%    TIME ' + msTimeStr(Math.round(secs * k));
                            }
                        });
    },

    // ── Thắng ───────────────────────────────────────────────────────

    _checkWin: function () {
        var m = this._m;
        if (!msCheckWin(this._grid, m.rows, m.cols)) return;

        this._state   = MS_ST.WIN;
        this._running = false;
        this._press   = null;

        // Cắm cờ hộ toàn bộ mìn còn lại: bàn thắng phải nhìn ra là ĐÃ XONG, chứ không
        // phải còn một nhúm ô xám chưa rõ là gì.
        var r, c;
        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++) {
                if (this._grid[r][c].mine && !this._grid[r][c].flag) {
                    this._grid[r][c].flag = true;
                    this._flagN++;
                }
            }
        }
        this._dirty = true;
        this._updateHud();

        var secs = Math.floor(this._time);
        this._winBeat = MSProfile.noteWin(this._diff, secs);
        this._winSecs = secs;

        /*
         * Mở cấp kế tiếp NGAY tại đây, không đợi bảng kết quả.
         *
         * Từ lúc này tới lúc người chơi bấm nút trên bảng thắng còn một quãng bất định
         * — 1.2 giây chờ, rồi bao lâu tuỳ họ đọc, rồi một quảng cáo chèn nếu bấm chơi
         * lại; quảng cáo chèn lại đúng là lúc Android hay thu hồi app nhất. Ghi tiến
         * độ trước thì ván thắng ấy không bao giờ mất, dù app bị giết ở khúc nào trong
         * quãng đó. MSProfile cũng tự ghi xuống đĩa ngay.
         */
        this._winUnlocked = MSProfile.unlockNext(this._diff);

        try {
            MinesweeperSound.win();
            if (this._winBeat) MinesweeperSound.newbest();
        } catch (ex) {}

        for (var i = 0; i < 5; i++) {
            this._burst(m.bx + Math.random() * m.boardW,
                        m.by + m.boardH * (0.3 + Math.random() * 0.6),
                        10, (i % 2) ? MS_SK.gold : MS_SK.cardName, 235);
        }

        // Cho người chơi nhìn bàn đã dọn sạch một nhịp rồi mới cắt sang quảng cáo và
        // bảng kết quả. Bật bảng ngay là cướp mất đúng phần thưởng của ván.
        this._winT = 1.2;
    },

    /**
     * Bảng thắng. KHÔNG có quảng cáo ở đây nữa.
     *
     * Trước đây hàm này bọc _openModal trong CasualAds.roundEnded, tức quảng cáo chèn
     * nổ ngay khoảnh khắc dọn xong bàn — chen vào giữa cú thắng và bảng báo thành
     * tích, đúng cái phần thưởng duy nhất của cả ván dò mìn. Và nó còn ăn mất van
     * giãn cách 60 giây bên Java, nên đến lúc người chơi bấm PLAY AGAIN thì không còn
     * gì chiếu; xem chú thích dài ở _askRevive.
     *
     * Ván thắng VẪN phải được van đếm ván tính — người chơi giỏi mà không bao giờ ăn
     * quảng cáo thì hỏng cả nhịp chung. Việc đếm chỉ dời chỗ: nó nằm ở
     * _restartFromModal, chạy khi người chơi bấm nút chơi lại trên bảng này.
     */
    _winScreen: function () {
        if (this._dead) return;
        var best = MSProfile.best(this._diff);
        var sub  = 'TIME ' + msTimeStr(this._winSecs) +
                   (best > 0 ? '    BEST ' + msTimeStr(best) : '');
        // Cấp vừa mở được nói ra ngay trên bảng thắng, dù sảnh cũng sẽ ăn mừng lần
        // nữa: bảng này là chỗ người chơi đang nhìn, và "được thêm cái gì" là lý do
        // duy nhất để họ bấm LEVELS thay vì PLAY AGAIN.
        var nxt = MS_DIFF[this._diff + 1];
        var note = (this._winUnlocked && nxt) ? (nxt.name + ' UNLOCKED!') : null;
        var secs = this._winSecs;

        // Tia sao quanh tiêu đề (kỷ lục thêm sao lấp lánh hai đầu), giờ ván đếm lên; BEST giữ nguyên (05/11).
        this._openModal(this._winBeat ? 'NEW RECORD!' : 'CLEARED!',
                        this._winBeat ? MS_C.gold : MS_C.safe,
                        sub, 'PLAY AGAIN', 'LEVELS', note, {
                            titleFx: this._winBeat ? 'record' : 'burst',
                            subAt: function (k) {
                                return 'TIME ' + msTimeStr(Math.round(secs * k)) +
                                       (best > 0 ? '    BEST ' + msTimeStr(best) : '');
                            }
                        });
    },

    // ── Bảng kết ván ────────────────────────────────────────────────

    /**
     * Bảng kết ván: hộp gỗ msDialog của skin, không dùng Popups.js.
     *
     * Popups.js chỉ có hai mẫu (hỏi rời game, hỏi hồi sinh) và cả hai đều là câu hỏi
     * có/không. Bảng này cần thứ khác: một tiêu đề, một dòng số liệu, và hai đường ĐI
     * TIẾP không đối lập nhau (chơi lại / đổi cấp). Nhét vào khuôn kia thì "LEVELS"
     * phải đóng vai nút NO, tức là mang màu và vị trí của một hành động từ chối.
     *
     * Nút chốt lúc NHẢ tay, không phải lúc chạm: cú chạm cuối của ván vừa thua rất dễ
     * còn dính lại đúng lúc bảng hiện ra, và nếu nó bấm trúng PLAY AGAIN thì người
     * chơi mất luôn cơ hội đọc kết quả.
     *
     * fx = { titleFx, subAt } (05/11): hiệu ứng tiêu đề + số đếm lên của dòng phụ, xem msDialog.
     */
    _openModal: function (title, titleCol, sub, btnA, btnB, note, fx) {
        this._closeModal();
        var self = this;
        fx = fx || {};
        var d = msDialog(this, {
            title: title, titleCol: titleCol, sub: sub, note: note,
            titleFx: fx.titleFx, subAt: fx.subAt,
            buttons: [
                { text: btnA, kind: 'gold', cb: function () {
                    if (self._dead || self._state === MS_ST.WAITAD) return;
                    self._restartFromModal();
                } },
                { text: btnB, kind: 'wood', cb: function () {
                    if (self._dead || self._state === MS_ST.WAITAD) return;
                    self._closeModal();
                    self._back();
                } }
            ]
        });
        this._modal = { node: d.node, close: d.close };
    },

    _closeModal: function () {
        if (!this._modal) return;
        this._modal.close();
        this._modal = null;
    },

    /** Hộp gỗ tự bắt chạm của nó (msDialog nằm trên, nuốt chạm) — còn hàm này cho đường _onUp cũ khỏi gãy. */
    _modalHit: function (p) {
    },

    /**
     * Nút chơi lại trên bảng kết ván (TRY AGAIN khi thua, PLAY AGAIN khi thắng): xin
     * quảng cáo chèn TRƯỚC, ván mới dựng trong callback.
     *
     * ĐÂY là chỗ duy nhất của cả ván còn chiếu quảng cáo chèn, và nó ở đây có lý do:
     * người chơi vừa CHỦ ĐỘNG bấm một nút để chuyển cảnh, tức là đang chờ sẵn một
     * khoảng ngắt. Hai nhịp cũ — giây vừa nổ mìn và giây vừa dọn xong bàn — đều là
     * nhịp người chơi đang muốn xem kết quả, và cái ở đó còn khoá luôn cái ở đây vì
     * van giãn cách bên Java tính từ lần chiếu gần nhất. Xem _askRevive.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp
     * chung cho cả bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này tự
     * tách khỏi nhịp đó, và hôm nào muốn giãn ra thì phải đi sửa từng game.
     *
     * KHÔNG đi qua _requestRestart: hàm kia dùng showThen với lý do riêng của nó (nút
     * chơi lại giữa ván không phải một ván kết thúc, không được tính vào bộ đếm).
     *
     * Không đóng bảng trước khi chiếu: quảng cáo có thể không có hàng và callback về
     * ngay trong cùng nhịp, đóng sớm thì màn hình nháy một cái trống trơn. Bảng tự
     * chết trong _newGame.
     *
     * Hai chốt trong callback, vì callback có thể về rất muộn: `_dead` bắt trường hợp
     * người chơi bấm back cứng về sảnh trong lúc quảng cáo đang che màn, `isRunning()`
     * bắt trường hợp Android dựng lại cảnh. Dựng ván mới lên một layer đã rời cây node
     * là thao tác lên một cái xác.
     *
     * Trạng thái KHÔNG được trả lại ở hai nhánh chết đó: layer ấy không còn dùng nữa,
     * hạ cờ chỉ mở đường cho một cú chạm muộn lọt vào.
     */
    _restartFromModal: function () {
        if (this._dead || this._state === MS_ST.WAITAD) return;
        var self = this;
        this._state = MS_ST.WAITAD;

        CasualAds.roundEnded(function () {
            if (self._dead) return;
            if (self.isRunning && !self.isRunning()) return;
            self._newGame();
            self._layoutHud();
        });
    },

    // ── Hạt nổ ──────────────────────────────────────────────────────

    /**
     * Bắn `n` hạt từ (x,y). Mảng hạt được TÁI DÙNG, không tạo đối tượng mới mỗi lần.
     *
     * 64 hạt là trần cứng (pool sprite dựng sẵn ở _buildNodes): quá số đó thì hạt cũ
     * nhất bị đè. Không chặn trần thì một chuỗi chord trên bàn EXPERT dựng hàng trăm hạt.
     */
    _burst: function (x, y, n, col, alpha) {
        var tint = msc(col);
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = 60 + Math.random() * 150;
            var p = this._parts[this._pi];
            this._pi = (this._pi + 1) % this._parts.length;
            p.x = x; p.y = y;
            p.vx = Math.cos(a) * v;
            p.vy = Math.sin(a) * v;
            p.life = 0.45 + Math.random() * 0.3;
            p.max = p.life;
            p.s = (8 + Math.random() * 8) / p.sp.getContentSize().width;   // hạt 8..16 đơn vị
            p.al = (alpha === undefined) ? 220 : alpha;
            p.sp.setColor(tint);
            p.sp.setPosition(x, y);
            p.sp.setVisible(true);
        }
    },

    _clearParts: function () {
        for (var i = 0; i < this._parts.length; i++) {
            this._parts[i].life = 0;
            this._parts[i].sp.setVisible(false);
        }
        this._pi = 0;
    },

    /**
     * Huy hiệu báo nhấn giữ (phương án A): nổi PHÍA TRÊN ô đang bị đè — ngón tay không che — vòng vàng chạy theo
     * MS_HOLD, icon là việc SẼ xảy ra khi giữ đủ (đang DIG thì cờ, đang FLAG thì cuốc). Dựng một lần mỗi bố cục.
     */
    _buildBadge: function () {
        if (this._badge) this._badge.removeFromParent(true);
        var m = this._m, B = MS_SK.B;
        // Gắn thẳng vào layer, trên cả HUD: hàng ô trên cùng đẩy huy hiệu lên tới dải chip.
        var node = new cc.Node();
        this.addChild(node, 8);

        var w = B.badgeW * m.cell;
        var base = msSp('badge'), cs = base.getContentSize();
        var k = w / cs.width;
        base.setScale(k);
        base.setAnchorPoint(cc.p(0.5, 0));
        node.addChild(base, 0);

        var ccy = cs.height * k - w / 2;            // tâm vòng tròn: cách đỉnh nửa bề ngang
        var ring = new cc.ProgressTimer(new cc.Sprite(msFrame('badge_ring')));
        ring.setType(cc.ProgressTimer.TYPE_RADIAL);
        ring.setPercentage(0);
        ring.setScale(k);
        ring.setPosition(0, ccy);
        node.addChild(ring, 1);

        var icPick = msSpH('i_pick', w * 0.5);
        icPick.setPosition(0, ccy);
        node.addChild(icPick, 2);
        var icFlag = msSpH('i_flag_hud', w * 0.52);
        icFlag.setPosition(0, ccy);
        node.addChild(icFlag, 2);

        node.setVisible(false);
        this._badge = node;
        this._badgeRing = ring;
        this._badgeIc = [icPick, icFlag];
        this._badgeAt = -1;
    },

    // ── Vòng cập nhật ───────────────────────────────────────────────

    update: function (dt) {
        if (this._dead) return;
        // Quay lại từ một quảng cáo toàn màn hình thì dt của khung đầu có thể là vài
        // giây. Kẹp lại, không thì đồng hồ ván nhảy vọt và hạt nổ bay khỏi màn.
        if (dt > 0.1) dt = 0.1;

        if (this._running && this._state === MS_ST.PLAY) {
            var was = Math.floor(this._time);
            this._time += dt;
            if (Math.floor(this._time) !== was) this._updateHud();
        }

        // Nhấn giữ -> đảo chế độ, chỉ cho riêng ô này
        if (this._press && !this._press.done && this._press.row >= 0 &&
            this._state === MS_ST.PLAY) {
            this._press.t += dt;
            if (this._press.t >= MS_HOLD) {
                var hr = this._press.row, hc = this._press.col;
                this._press.done = true;
                this._press.row = -1;    // bỏ tô đậm, và lúc nhả tay không làm gì thêm
                // ĐẢO chế độ đang bật, không phải "luôn cắm cờ": đang bật FLAG thì
                // nhấn giữ là đường đào một ô lẻ mà không phải tắt/bật lại nút.
                this._act(hr, hc, !this._flagMode);
                this._dirty = true;
            }
        }

        if (this._askT > 0) {
            this._askT -= dt;
            if (this._askT <= 0) { this._askT = -1; this._askRevive(); }
        }

        if (this._winT > 0) {
            this._winT -= dt;
            if (this._winT <= 0) { this._winT = -1; this._winScreen(); }
        }

        if (this._shake > 0) {
            this._shake -= dt;
            if (this._shake <= 0) {
                this._shake = 0;
                this._shakeNode.setPosition(0, 0);
            } else {
                var k = this._shake * 22;
                this._shakeNode.setPosition((Math.random() - 0.5) * k,
                                            (Math.random() - 0.5) * k);
            }
        }

        if (this._dirty) { this._drawBoard(); this._dirty = false; }

        this._updateFx(dt);
    },

    /**
     * Lớp hiệu ứng: hạt sao, loé sáng, huy hiệu nhấn giữ. Chỉ đặt vị trí / độ mờ của
     * sprite có sẵn — không tạo node, không vẽ lại DrawNode.
     */
    _updateFx: function (dt) {
        var i, p;
        for (i = 0; i < this._parts.length; i++) {
            p = this._parts[i];
            if (p.life <= 0) continue;
            p.life -= dt;
            if (p.life <= 0) { p.sp.setVisible(false); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 320 * dt;                 // rơi xuống
            p.vx *= (1 - 1.6 * dt);
            var k2 = p.life / p.max;
            p.sp.setPosition(p.x, p.y);
            p.sp.setScale(p.s * (0.4 + 0.6 * k2));
            p.sp.setOpacity(Math.round(p.al * k2));
        }

        if (this._flash > 0) {
            this._flash -= dt;
            this._flashLayer.setOpacity(this._flash > 0 ? Math.round(110 * (this._flash / 0.18)) : 0);
        }

        // Huy hiệu nhấn giữ: hiện sau 0,08 s (chạm thường không nháy), vòng chạy theo tiến độ MS_HOLD.
        var b = this._badge;
        if (!b) return;
        var pr = this._press;
        var holding = !!(pr && !pr.done && pr.row >= 0 && pr.t > 0.08 && this._state === MS_ST.PLAY);
        if (!holding) {
            if (b.isVisible()) { b.setVisible(false); this._badgeAt = -1; }
            return;
        }
        var m = this._m, at = pr.row * m.cols + pr.col;
        if (at !== this._badgeAt) {
            this._badgeAt = at;
            b.setPosition(msCellX(m, pr.col) + m.cw / 2,
                          msCellY(m, pr.row) + m.ch - MS_SK.B.badgeIn * m.cell);
            var flagNext = !this._flagMode;         // giữ đủ = làm NGƯỢC chế độ đang bật
            this._badgeIc[0].setVisible(!flagNext);
            this._badgeIc[1].setVisible(flagNext);
            b.setVisible(true);
        }
        this._badgeRing.setPercentage(Math.min(100, pr.t / MS_HOLD * 100));
    }
});
