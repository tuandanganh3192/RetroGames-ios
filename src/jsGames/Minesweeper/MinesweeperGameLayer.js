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
 *   | [<]  MEDIUM        [cờ 14]  [đồng hồ 0:00]              [↻]  |  dải HUD 64
 *   +--------------------------------------------------------------+
 *   |                                                              |
 *   |            #############################            +------+ |
 *   |            ########  BÀN CỜ  ###########            | FLAG | |
 *   |            #############################            +------+ |
 *   |                                                              |
 *   |                  (khoảng thở MS_BOTGAP)                      |
 *   +--------------------------------------------------------------+
 *   |                    banner quảng cáo (75)                     |
 *   +--------------------------------------------------------------+
 *
 * Cụm (bàn + nút) căn giữa như MỘT khối, xem msMetrics. Ý đồ: trong tư thế cầm ngang,
 * hai ngón cái nằm ở hai mép dưới; nút bám sát mép phải bàn cờ nên ngón cái đổi được
 * chế độ mà không phải rời khỏi vùng nó đang thao tác.
 *
 * Bàn KHÔNG chạm đáy: MS_BOTGAP chừa một dải trống trên banner. Trước đây bàn ăn hết
 * chỗ và hàng ô dưới cùng nằm sát mép banner — vừa trông như bị rơi khỏi màn, vừa là
 * hàng mà lòng bàn tay che mất khi cầm máy.
 *
 * ══ VÌ SAO KHÔNG DÙNG cc.Sprite / ẢNH PNG ═══════════════════════════════════
 *
 * Phần Minesweeper trong cdn-parts.json chỉ khai `files` (6 file .js), không khai
 * `extra` — nên không có ảnh nào tải kèm. (Nó CÓ `cloud: true`; cờ đó chỉ đưa MÃ
 * NGUỒN qua CDN, res chỉ theo nếu khai `extra`.) Muốn dùng PNG thì phải nướng vào APK,
 * và mỗi lần sửa ảnh là một lần phát hành lại app — trừ khi mở thêm `extra`, mà lúc đó
 * lại gánh thêm hàng chục blob cho một giao diện toàn hình khối phẳng.
 * Vẽ bằng DrawNode thì cả giao diện này đi qua CDN như mã nguồn thường.
 * Kèm theo một lý do kỹ thuật: ô bàn cờ đổi cỡ theo máy (msMetrics), mà ảnh bitmap
 * phóng lên thì nhoè.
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
        this._uiFont     = MS_FONT;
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
        this._fxOn   = false;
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
        // Nền + khung bàn: gần như không đổi, vẽ lại chỉ khi bố cục đổi.
        this._bgDn = new cc.DrawNode();
        this.addChild(this._bgDn, 0);

        /*
         * Bàn cờ nằm trong một node RIÊNG để rung được.
         *
         * Rung cả layer thì HUD và cột nút rung theo — trông như cả app vỡ chứ không
         * như quả mìn nổ. Và tệ hơn: toạ độ mà mã bắt nút dùng là toạ độ màn hình,
         * nên trong lúc rung thì nút vẽ một nơi còn vùng bấm nằm một nơi.
         */
        this._shakeNode = new cc.Node();
        this.addChild(this._shakeNode, 5);

        this._boardDn = new cc.DrawNode();
        this._shakeNode.addChild(this._boardDn, 0);

        this._numNode = new cc.Node();
        this._shakeNode.addChild(this._numNode, 1);

        this._fx = new cc.DrawNode();
        this._shakeNode.addChild(this._fx, 2);

        // Nút chế độ bên phải (chỉ còn FLAG).
        this._panelDn = new cc.DrawNode();
        this.addChild(this._panelDn, 6);
        this._lblFlag = this._mkLabel('FLAG OFF', 13, MS_C.ink, 7);

        // Dải HUD.
        this._hudDn = new cc.DrawNode();
        this.addChild(this._hudDn, 6);
        this._lblDiffName = this._mkLabel('', 18, MS_C.ink, 7);
        this._lblMines    = this._mkLabel('', 21, MS_C.ink, 7);
        this._lblTime     = this._mkLabel('', 21, MS_C.ink, 7);

        // Nhãn chữ số to giữa bàn để đếm ngược sau hồi sinh đã BỎ cùng trạng thái
        // COUNT — xem chú thích MS_ST ở đầu file.

        // Dải chữ "TAP = DIG   HOLD = FLAG" từng nằm ở đây đã BỎ HẲN (cả nhãn lẫn
        // DrawNode nền của nó): nó nằm đè lên dải ô dưới cùng của bàn — chỗ duy nhất
        // còn trống — nên trong mấy giây đầu ván người chơi không nhìn rõ chính hàng ô
        // họ sắp chạm vào. Nút FLAG bên phải đã tự nói ra chế độ đang bật.

        this._nums = [];   // ccui.Text cho chữ số, dựng lại khi đổi cấp/bố cục
        this._buildNumPool();
        this._relayout();
    },

    _mkLabel: function (str, size, col, z) {
        var l = new ccui.Text(str, MS_FONT, size);
        l.setAnchorPoint(cc.p(0.5, 0.5));
        l.setColor(msc(col));
        this.addChild(l, z === undefined ? 7 : z);
        return l;
    },

    /**
     * Tạo SẴN một nhãn cho mỗi ô, giữ nguyên suốt ván.
     *
     * Bản cũ có hàm _rebuildNumLabels: mỗi lần mở ô là xoá sạch nhãn cũ rồi tạo lại
     * toàn bộ. Một cú mở vùng trống 60 ô vì thế huỷ và dựng hơn trăm ccui.Text trong
     * một khung hình, mà mỗi ccui.Text lúc dựng phải nạp mặt chữ FreeType và cấp một
     * texture GL. Đó mới là nguyên nhân thật của cú khựng mỗi lần mở vùng lớn — không
     * phải "máy yếu".
     *
     * Ở đây nhãn chỉ bị bật/tắt và đổi chuỗi. Cỡ chữ chỉ đặt lại khi bố cục đổi
     * (setFontSize nạp lại mặt chữ; tuyệt đối không gọi nó mỗi khung hình).
     */
    _buildNumPool: function () {
        var i;
        for (i = 0; i < this._nums.length; i++) this._nums[i].removeFromParent(true);
        this._nums = [];

        var n = this._m.rows * this._m.cols, sz = msNumSize(this._m.cell);
        for (i = 0; i < n; i++) {
            var l = new ccui.Text('', MS_FONT, sz);
            l.setAnchorPoint(cc.p(0.5, 0.5));
            l.setVisible(false);
            l._msv = -1;
            this._numNode.addChild(l);
            this._nums.push(l);
        }
    },

    /** Đặt lại mọi toạ độ từ this._m. Gọi sau khi banner về hoặc khi đổi cấp. */
    _relayout: function () {
        var m = this._m, r, c, i;

        if (this._nums.length !== m.rows * m.cols) this._buildNumPool();

        var sz = msNumSize(m.cell);
        for (r = 0; r < m.rows; r++) {
            for (c = 0; c < m.cols; c++) {
                i = r * m.cols + c;
                this._nums[i].setFontSize(sz);
                this._nums[i].setPosition(msCellX(m, c) + m.cell / 2,
                                          msCellY(m, r) + m.cell / 2);
            }
        }

        this._drawBg();
        this._drawPanel();
        this._layoutHud();
        this._dirty = true;
    },

    // ── Vẽ nền ──────────────────────────────────────────────────────

    _drawBg: function () {
        var m = this._m, dn = this._bgDn;
        dn.clear();
        msFillRect(dn, 0, 0, this._W, this._H, MS_C.bg);

        /*
         * Khung quanh bàn dày 6 đơn vị.
         *
         * Không phải trang trí: nó là thứ nói cho người chơi biết bàn cờ HẾT ở đâu. Ô
         * chưa mở và nền màn cùng tông xanh-xám nhạt; thiếu khung thì mép bàn tan vào
         * nền và không ai biết cột cuối là cột nào — mà "ô này có nằm ở biên không"
         * là dữ kiện suy luận quan trọng bậc nhất của dò mìn.
         */
        msFillRound(dn, m.bx - 6, m.by - 6, m.boardW + 12, m.boardH + 12, 10, MS_C.frame);
    },

    /**
     * Nút chế độ — MỘT công tắc FLAG bật/tắt.
     *
     * ══ VÌ SAO KHÔNG CÒN NÚT DIG ════════════════════════════════════════════
     *
     * Trước đây có hai nút loại trừ nhau: DIG và FLAG. Hai nút cho hai giá trị của
     * cùng MỘT biến hai nấc là thừa một nút, và cái thừa ấy phải trả giá thật:
     *
     *   - Nửa số cú bấm vào cột này là bấm vào cái nút ĐANG bật — không làm gì cả.
     *     Người chơi bấm DIG khi đang ở chế độ DIG vì không chắc mình đang ở chế độ
     *     nào; một nút thì câu hỏi đó không tồn tại.
     *   - Hai nút chia nhau chiều cao bàn nên mỗi nút chỉ còn chừng một nửa. Nút bấm
     *     nhiều nhất màn này vì thế lại là nút nhỏ.
     *   - "Đang bật cái nào" đọc bằng cách so MÀU của hai nút với nhau, tức là phải
     *     nhìn cả hai rồi mới kết luận. Công tắc thì nói ra một mình nó.
     *
     * Bỏ DIG không mất chức năng nào: FLAG TẮT chính là DIG. Và nhấn giữ vẫn ĐẢO chế
     * độ cho riêng ô đang giữ, nên cắm một lá cờ lẻ giữa lúc đang đào (hoặc đào một ô
     * lẻ giữa lúc đang cắm cờ) vẫn không cần đụng vào nút.
     *
     * ══ VÌ SAO KHÔNG CÒN CẦN GẠT ════════════════════════════════════════════
     *
     * Trước đây trên nút còn một công tắc gạt (viên thuốc + núm chạy sang phải khi
     * bật). Bỏ, vì nó là cái nút THỨ HAI vẽ bên trong cái nút thứ nhất: hình công tắc
     * ở mọi nơi khác đều là thứ TỰ NÓ bấm được, nên đặt một cái vào giữa một nút bấm
     * là mời người chơi nhắm vào cái núm bé xíu thay vì nhắm vào cả nút. Và nó ăn mất
     * chừng một phần tư chiều cao nút — đúng phần đáng ra dành cho lá cờ, thứ nói ra
     * nút này làm gì.
     *
     * Trạng thái vẫn nói ra bằng BA thứ cùng lúc, vì nhầm nó là chết ván (một cú chạm
     * ĐÀO vào ô mình vừa định đánh dấu là mìn):
     *   - nền nút: xanh ĐẶC khi bật, trắng khi tắt;
     *   - VIỀN SÁNG: bật thì thêm một vành xanh nhạt dày 3 chạy quanh nút, tắt thì chỉ
     *     còn viền xám mảnh — chênh lệch này đọc được cả bằng đuôi mắt, tức là không
     *     phải rời mắt khỏi bàn cờ mới biết mình đang ở chế độ nào;
     *   - dòng chữ "FLAG ON" / "FLAG OFF".
     */
    _drawPanel: function () {
        var m = this._m, dn = this._panelDn;
        dn.clear();

        var on = this._flagMode;
        var cx = m.panelX + m.panelW / 2;

        msFillRound(dn, m.panelX, m.btnY, m.panelW, m.btn, 14,
                    on ? MS_C.accent : MS_C.panel);
        // Viền: bật thì vành xanh nhạt dày 3, tắt thì viền xám mảnh. Vẽ ở CẢ HAI nhánh
        // chứ không chỉ nhánh tắt như trước — vành sáng chính là thứ thay chỗ cần gạt.
        msStrokeRound(dn, m.panelX, m.btnY, m.panelW, m.btn, 14,
                      on ? MS_C.accentDim : MS_C.panelEdge, on ? 3 : 2);

        /*
         * Xếp từ ĐÁY LÊN, không chia theo tỉ lệ chiều cao nút.
         *
         * Chiều cao nút chạy từ 56 (bàn EXPERT trên máy hẹp) tới 126, mà dòng chữ thì
         * cao cố định — chia theo tỉ lệ là ở đầu thấp của thang chữ và icon chồng lên
         * nhau. Nên: neo chữ ở đáy bằng số đo thật, rồi CÒN BAO NHIÊU mới đưa cho icon.
         *
         * Bỏ cần gạt trả lại chừng 34 đơn vị chiều cao. Toàn bộ phần ấy đưa cho lá cờ
         * (trần icon nâng 50 -> 62) chứ không chia đều thành khoảng trắng: lá cờ là thứ
         * duy nhất trên nút nói ra NÚT NÀY LÀM GÌ, mà nó vốn đang bé hơn cả một ô bàn cờ.
         */
        var yTxt = m.btnY + 17;
        var top  = m.btnY + m.btn - 10;
        var iconS = Math.max(18, Math.min(62, (top - (yTxt + 10)) * 0.92));

        msDrawFlagIcon(dn, cx, (yTxt + 10 + top) / 2, iconS,
                       on ? MS_C.white : MS_C.hidden);

        // Một dòng "FLAG ON" / "FLAG OFF" chứ không phải hai dòng "FLAG" + "ON": tách
        // ra thì mắt phải ghép hai dòng lại mới đọc được trạng thái.
        this._lblFlag.setPosition(cx, yTxt);
        this._lblFlag.setString(on ? 'FLAG ON' : 'FLAG OFF');
        this._lblFlag.setColor(msc(on ? MS_C.white : MS_C.ink));
    },

    // ── HUD ─────────────────────────────────────────────────────────

    /** Ô chạm của mọi thứ trong dải HUD. Một nguồn duy nhất cho cả vẽ lẫn bắt chạm. */
    _hudRects: function () {
        var W = this._W, H = this._H;
        var b = 46, y = H - MS_TOP + (MS_TOP - b) / 2;
        var chipW = 108, chipH = 44, gap = 12;
        var chipY = H - MS_TOP + (MS_TOP - chipH) / 2;
        var cx = W / 2;
        return {
            back:    { x: MS_PAD,            y: y,     w: b,     h: b },
            restart: { x: W - MS_PAD - b,    y: y,     w: b,     h: b },
            mines:   { x: cx - chipW - gap / 2, y: chipY, w: chipW, h: chipH },
            time:    { x: cx + gap / 2,         y: chipY, w: chipW, h: chipH },
            name:    { x: MS_PAD + b + 12,   y: y,     w: 130,   h: b }
        };
    },

    _layoutHud: function () {
        var R = this._hudRects(), dn = this._hudDn, W = this._W, H = this._H;
        dn.clear();

        // Dải HUD nền trắng đặc: HUD phải tách hẳn khỏi bàn cờ, không thì con số "14"
        // của ô đếm mìn trôi lửng lơ ngay trên hàng ô đầu tiên và mắt đọc nhầm nó
        // thành một ô đã mở.
        msFillRect(dn, 0, H - MS_TOP, W, MS_TOP, MS_C.panel);
        msFillRect(dn, 0, H - MS_TOP - 1, W, 1, MS_C.panelEdge);

        msFillRound(dn, R.back.x, R.back.y, R.back.w, R.back.h, 13,
                    this._btn === 'back' ? MS_C.accentDim : MS_C.bg);
        msDrawChevron(dn, R.back.x + R.back.w / 2, R.back.y + R.back.h / 2, 10, MS_C.ink);

        msFillRound(dn, R.restart.x, R.restart.y, R.restart.w, R.restart.h, 13,
                    this._btn === 'restart' ? MS_C.accentDim : MS_C.bg);
        msDrawRestartIcon(dn, R.restart.x + R.restart.w / 2,
                          R.restart.y + R.restart.h / 2, 11, MS_C.ink);

        // Chip đếm mìn: nền + lá cờ nhỏ bên trái, số do nhãn vẽ.
        msFillRound(dn, R.mines.x, R.mines.y, R.mines.w, R.mines.h, 12, MS_C.bg);
        msDrawFlag(dn, R.mines.x + 8, R.mines.y + 7, 30, 30);

        msFillRound(dn, R.time.x, R.time.y, R.time.w, R.time.h, 12, MS_C.bg);
        msDrawClock(dn, R.time.x + 24, R.time.y + R.time.h / 2, 11, MS_C.inkSoft);

        this._lblDiffName.setAnchorPoint(cc.p(0, 0.5));
        this._lblDiffName.setPosition(R.name.x, R.name.y + R.name.h / 2);
        this._lblDiffName.setString(MS_DIFF[this._diff].name);

        // Số căn giữa phần CÒN LẠI của chip (sau icon) chứ không giữa cả chip: căn
        // giữa cả chip thì icon đẩy số lệch và hai chip trông so le nhau.
        this._lblMines.setPosition(R.mines.x + 42 + (R.mines.w - 42 - 8) / 2,
                                   R.mines.y + R.mines.h / 2);
        this._lblTime.setPosition(R.time.x + 42 + (R.time.w - 42 - 8) / 2,
                                  R.time.y + R.time.h / 2);
        this._updateHud();
    },

    _updateHud: function () {
        var left = this._m.mines - this._flagN;
        var s = (left < 0 ? '-' : '') + (Math.abs(left) < 10 ? '0' : '') + Math.abs(left);
        if (s !== this._minesStr) { this._minesStr = s; this._lblMines.setString(s); }
        // Đếm mìn xuống ÂM là chuyện bình thường (cắm thừa cờ) nhưng phải đổi màu để
        // người chơi biết mình đã cắm quá số mìn — không thì họ ngồi tìm mãi "ô cuối
        // cùng" vốn không tồn tại.
        this._lblMines.setColor(msc(left < 0 ? MS_C.flag : MS_C.ink));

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
        this._parts.length = 0;
        this._pi     = 0;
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

    _drawBoard: function () {
        var m = this._m, dn = this._boardDn, g = this._grid;
        dn.clear();

        var pr = -1, pc = -1;
        if (this._press && this._press.row >= 0) { pr = this._press.row; pc = this._press.col; }

        for (var r = 0; r < m.rows; r++) {
            for (var c = 0; c < m.cols; c++) {
                var cell = g[r][c];
                var x = msCellX(m, c), y = msCellY(m, r), s = m.cell;
                var alt = ((r + c) % 2) === 1;

                if (cell.open || (this._showMines && cell.mine && !cell.flag)) {
                    var bg = MS_C.open;
                    if (cell.mine) bg = cell.boom ? MS_C.mineHit : MS_C.openAlt;
                    else if (alt) bg = MS_C.openAlt;
                    msFillRound(dn, x + 1, y + 1, s - 2, s - 2, m.rCell, bg);
                    // Viền rất nhạt cho ô đã mở: không có nó thì cả vùng vừa bung ra
                    // là một mảng trắng liền, đếm ô trong vùng đó không nổi.
                    msStrokeRound(dn, x + 1, y + 1, s - 2, s - 2, m.rCell, MS_C.openEdge, 1);
                    if (cell.mine) msDrawMine(dn, x, y, s, s);
                } else if (r === pr && c === pc) {
                    // Ô đang bị ngón tay đè: tối hẳn một bậc, KHÔNG có dải sáng mép
                    // trên. Đây là thứ cho người chơi biết cú chạm sẽ rơi vào đâu
                    // TRƯỚC khi nó thành hành động — cùng ý với "trượt để sửa".
                    msFillRound(dn, x + 1, y + 1, s - 2, s - 2, m.rCell, MS_C.press);
                    if (cell.flag) msDrawFlag(dn, x, y, s, s);
                } else {
                    msFillRound(dn, x + 1, y + 1, s - 2, s - 2, m.rCell,
                                alt ? MS_C.hiddenAlt : MS_C.hidden);
                    // Dải sáng mép trên: thứ duy nhất cho ô cảm giác nhô lên. Rẻ hơn
                    // nhiều so với viền vát bốn cạnh kiểu Windows 3.1 của bản cũ, mà
                    // lại hợp tông phẳng.
                    msFillRound(dn, x + 3, y + s * 0.55, s - 6, s * 0.33,
                                m.rCell * 0.8, MS_C.hiddenTop, 150);
                    if (cell.flag) msDrawFlag(dn, x, y, s, s);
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
                if (cell.open && !cell.mine && cell.adj > 0) {
                    if (lbl._msv !== cell.adj) {
                        lbl._msv = cell.adj;
                        lbl.setString('' + cell.adj);
                        lbl.setColor(msc(MS_NUM[cell.adj]));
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

    /** Nút nào đang nằm dưới điểm p. null nếu không nút nào. */
    _hitButton: function (p) {
        var R = this._hudRects(), m = this._m;
        if (this._inRect(p, R.back))    return 'back';
        if (this._inRect(p, R.restart)) return 'restart';
        if (this._inRect(p, { x: m.panelX, y: m.btnY, w: m.panelW, h: m.btn })) return 'flag';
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
        if (b === 'back')    { this._back();          return; }
        if (b === 'restart') { this._requestRestart(); return; }
        // Đổi chế độ được phép cả khi đã thua/thắng — vô hại, mà chặn thì nút trông
        // như bị hỏng.
        this._flagMode = !this._flagMode;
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
            this._burst(msCellX(m, col) + m.cell / 2, msCellY(m, row) + m.cell / 2,
                        Math.min(18, n), MS_C.accent, 130);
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
            this._burst(msCellX(m, col) + m.cell / 2, msCellY(m, row) + m.cell / 2,
                        Math.min(18, n), MS_C.accent, 130);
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
        this._burst(msCellX(m, col) + m.cell / 2, msCellY(m, row) + m.cell / 2,
                    22, MS_C.flag, 220);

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
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: bỏ việc sau mà giữ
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
            _showRevivePopup(this,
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

        this._openModal('BOOM!', MS_C.flag,
                        'CLEARED ' + pct + '%    TIME ' + msTimeStr(Math.floor(this._time)),
                        'TRY AGAIN', 'LEVELS');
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
                        10, (i % 2) ? MS_C.gold : MS_C.safe, 200);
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

        this._openModal(this._winBeat ? 'NEW RECORD!' : 'CLEARED!',
                        this._winBeat ? MS_C.gold : MS_C.safe,
                        sub, 'PLAY AGAIN', 'LEVELS', note);
    },

    // ── Bảng kết ván ────────────────────────────────────────────────

    /**
     * Bảng kết ván tự vẽ, không dùng Popups.js.
     *
     * Popups.js chỉ có hai mẫu (hỏi rời game, hỏi hồi sinh) và cả hai đều là câu hỏi
     * có/không. Bảng này cần thứ khác: một tiêu đề, một dòng số liệu, và hai đường ĐI
     * TIẾP không đối lập nhau (chơi lại / đổi cấp). Nhét vào khuôn kia thì "LEVELS"
     * phải đóng vai nút NO, tức là mang màu và vị trí của một hành động từ chối.
     *
     * Nút chốt lúc NHẢ tay, không phải lúc chạm: cú chạm cuối của ván vừa thua rất dễ
     * còn dính lại đúng lúc bảng hiện ra, và nếu nó bấm trúng PLAY AGAIN thì người
     * chơi mất luôn cơ hội đọc kết quả.
     */
    _openModal: function (title, titleCol, sub, btnA, btnB, note) {
        this._closeModal();
        var W = this._W, H = this._H;
        var node = new cc.Node();
        this.addChild(node, 100);

        var dn = new cc.DrawNode();
        node.addChild(dn, 0);
        msFillRect(dn, 0, 0, W, H, MS_C.scrim, 150);

        var dw = Math.min(420, W - 80), dh = 226;
        var dx = (W - dw) / 2, dy = (H - dh) / 2;
        msFillRound(dn, dx, dy, dw, dh, 18, MS_C.panel);

        var bw = (dw - 3 * 22) / 2, bh = 58, by = dy + 26;
        var ax = dx + 22, bx2 = dx + 22 + bw + 22;
        msFillRound(dn, ax,  by, bw, bh, 14, MS_C.accent);
        msFillRound(dn, bx2, by, bw, bh, 14, MS_C.bg);

        var t = new ccui.Text(title, MS_FONT, 34);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(W / 2, dy + dh - 54);
        t.setColor(msc(titleCol));
        node.addChild(t, 1);

        var s = new ccui.Text(sub, MS_FONT, 17);
        s.setAnchorPoint(cc.p(0.5, 0.5));
        s.setPosition(W / 2, dy + dh - 96);
        s.setColor(msc(MS_C.inkSoft));
        node.addChild(s, 1);

        // Dòng phụ tuỳ chọn (hiện chỉ dùng cho tin mở khoá cấp mới). Nằm giữa dòng số
        // liệu và hai nút — chỗ đó đang trống 40 đơn vị, không phải cơi nới gì thêm.
        if (note) {
            var nt = new ccui.Text(note, MS_FONT, 18);
            nt.setAnchorPoint(cc.p(0.5, 0.5));
            nt.setPosition(W / 2, dy + dh - 126);
            nt.setColor(msc(MS_C.gold));
            node.addChild(nt, 1);
        }

        var la = new ccui.Text(btnA, MS_FONT, 21);
        la.setAnchorPoint(cc.p(0.5, 0.5));
        la.setPosition(ax + bw / 2, by + bh / 2);
        la.setColor(msc(MS_C.white));
        node.addChild(la, 1);

        var lb = new ccui.Text(btnB, MS_FONT, 21);
        lb.setAnchorPoint(cc.p(0.5, 0.5));
        lb.setPosition(bx2 + bw / 2, by + bh / 2);
        lb.setColor(msc(MS_C.ink));
        node.addChild(lb, 1);

        this._modal = {
            node: node,
            a: { x: ax,  y: by, w: bw, h: bh },
            b: { x: bx2, y: by, w: bw, h: bh }
        };
    },

    _closeModal: function () {
        if (!this._modal) return;
        this._modal.node.removeFromParent(true);
        this._modal = null;
    },

    _modalHit: function (p) {
        var md = this._modal;
        if (!md) return;
        // Đã bấm nút chơi lại và đang chờ quảng cáo: nuốt sạch. Bảng vẫn nằm nguyên
        // trên màn nên ngón tay vẫn bấm được, mà mỗi cú bấm lọt thêm là một lần xin
        // quảng cáo nữa chồng lên.
        if (this._state === MS_ST.WAITAD) return;
        if (this._inRect(p, md.a)) { this._restartFromModal(); return; }
        if (this._inRect(p, md.b)) { this._closeModal(); this._back(); }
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
     * 64 hạt là trần cứng: quá số đó thì hạt cũ nhất bị đè. Không chặn trần thì một
     * chuỗi chord liên tiếp trên bàn EXPERT dựng hàng trăm hạt, mà mỗi hạt là một
     * drawSolidCircle mỗi khung hình.
     */
    _burst: function (x, y, n, col, alpha) {
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = 60 + Math.random() * 150;
            var p;
            if (this._parts.length < 64) {
                p = {};
                this._parts.push(p);
            } else {
                this._pi = (this._pi + 1) % 64;
                p = this._parts[this._pi];
            }
            p.x = x; p.y = y;
            p.vx = Math.cos(a) * v;
            p.vy = Math.sin(a) * v;
            p.life = 0.45 + Math.random() * 0.3;
            p.max = p.life;
            p.r = 2 + Math.random() * 3;
            p.col = col;
            p.al = (alpha === undefined) ? 200 : alpha;
        }
        this._fxOn = true;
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
     * Lớp hiệu ứng: vòng nhấn giữ, hạt nổ, nháy sáng.
     *
     * Chỉ clear + vẽ lại khi THẬT SỰ có gì đang chạy. DrawNode.clear() nạp lại buffer
     * đỉnh lên GPU; gọi vô điều kiện mỗi khung hình là trả cái giá đó suốt ván trong
     * khi 95% thời gian lớp này trống trơn.
     */
    _updateFx: function (dt) {
        var holding = !!(this._press && !this._press.done && this._press.row >= 0 &&
                         this._press.t > 0.08);
        if (!this._parts.length && this._flash <= 0 && !holding) {
            if (this._fxOn) { this._fx.clear(); this._fxOn = false; }
            return;
        }
        this._fxOn = true;
        this._fx.clear();

        var m = this._m, i, p;

        /*
         * Vòng tròn lớn dần quanh ô đang bị đè: phản hồi cho thao tác nhấn giữ.
         *
         * Không có nó thì nhấn giữ là một khoảng im lặng — người chơi không biết mình
         * đã giữ đủ chưa nên nhấc tay sớm, mà cú nhấc sớm đó ĐÀO đúng ô họ định cắm
         * cờ. Vòng tô màu của HÀNH ĐỘNG SẮP XẢY RA (đỏ = sắp cắm cờ, xanh = sắp đào),
         * không phải màu của chế độ hiện tại.
         */
        if (holding) {
            var prog = Math.min(1, this._press.t / MS_HOLD);
            var cx = msCellX(m, this._press.col) + m.cell / 2;
            var cy = msCellY(m, this._press.row) + m.cell / 2;
            var rr = m.cell * 0.40, th = Math.max(2, m.cell * 0.09);
            var col = msc(this._flagMode ? MS_C.accent : MS_C.flag, 235);
            var steps = Math.max(1, Math.round(14 * prog)), prev = null, a, pt;
            for (i = 0; i <= steps; i++) {
                a = Math.PI / 2 - (Math.PI * 2) * (prog * i / steps);
                pt = cc.p(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
                if (prev) msSeg(this._fx, prev, pt, th, col, 'hold-ring');
                prev = pt;
            }
        }

        for (i = this._parts.length - 1; i >= 0; i--) {
            p = this._parts[i];
            p.life -= dt;
            if (p.life <= 0) { this._parts.splice(i, 1); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 320 * dt;                 // rơi xuống
            p.vx *= (1 - 1.6 * dt);
            var k2 = p.life / p.max;
            this._fx.drawSolidCircle(cc.p(p.x, p.y), p.r * k2, 0, 8,
                                     msc(p.col, Math.round(p.al * k2)));
        }
        if (!this._parts.length) this._pi = 0;

        if (this._flash > 0) {
            this._flash -= dt;
            if (this._flash > 0) {
                msFillRound(this._fx, m.bx - 6, m.by - 6, m.boardW + 12, m.boardH + 12, 10,
                            MS_C.white, Math.round(90 * (this._flash / 0.18)));
            }
        }
    }
});
