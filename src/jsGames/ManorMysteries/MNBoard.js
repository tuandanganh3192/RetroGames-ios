// FILE: src/jsGames/ManorMysteries/MNBoard.js
/**
 * Bàn chơi Manor Mysteries theo mockup t6 cột giữa (anh chọn 30/11; kit Codex tb_* -> ui/b_*, tools/mn/cut_board.py). Từ trên
 * xuống: HUD (BACK | tên vụ | đồng hồ | ? hướng dẫn | bánh răng), khung bàn n x n (sàn theo phòng, dầm tường, đồ đạc to, tên phòng
 * chữ trắng giữa phòng; không số hàng / cột), ruy băng SUSPECTS, thẻ nghi phạm 2 cột (chân dung VUÔNG to bên trái, tên màu theo
 * chữ cái, lời khai từ khoá đậm; chọn = viền vàng, đã đặt = thẻ xám), khay công cụ (X | tẩy | UNDO | bóng đèn gợi ý | SUBMIT),
 * banner đáy (chỉ bàn chơi có banner).
 *
 * Cách chơi: chạm thẻ để chọn người, chạm ô để đặt (người đã đặt = huy hiệu chữ tròn; ô cản = lắc). Chạm ô đang có người = chọn
 * người đó; chạm lại = gỡ. Giữ lâu (≥ 0,7 s) rồi thả = huỷ (ghi chú đã bỏ, anh 01/12). Chế độ X:
 * chạm ô = bật / tắt dấu X. Tẩy: chạm ô = xoá sạch ô. UNDO lùi một bước. Auto X (cài đặt): X mờ cùng hàng / cột người đã đặt.
 * Đủ người -> SUBMIT sáng; nộp đúng -> CASE SOLVED, sai -> NOT QUITE (MNPopups).
 *
 * Bố cục: stage 1080 / u (MNArt.stage), cột thiết kế 1080 giữa (OX), số đo t6 ở LO. Dọc: HUD neo đỉnh (TY), khay công cụ neo trên
 * banner (B), giữa = khung bàn rộng như t6 (Fw <= 1047, lề 1,4 %) + SUSPECTS + hàng thẻ (thẻ to nhất vừa, không vừa thì thẻ dẹt + cuộn, lộ >= 1,5 hàng).
 */
var MNBoard = cc.Layer.extend({
    ctor: function (scene, lv, idx, staged) {
        this._super();
        // dựng RẢI (anh 01/12 "chạm hồ sơ treo"): staged -> các phần nặng xếp vào this._steps, MNController chạy dần mỗi khung
        // dưới màn chuyển hồ sơ (không khung nào đứng hình); không staged (harness, dựng lại khi banner đổi) -> chạy ngay
        this._staged = !!staged;
        this._steps = [];
        this.scene = scene;
        this.lv = lv;
        this.idx = idx;
        this.tutorial = lv === 'tutorial';      // vụ hướng dẫn tương tác (MNTutorial): không lưu, không thưởng
        this.event = /^event\//.test(lv);       // vụ sự kiện (S6): skin Noel, giải = 1 đồ trang trí, không ghi solved theo mức
        MNArt.skin = this.event ? 'xmas' : null;
        this.daily = /^daily\//.test(lv);       // vụ hôm nay (pack tháng): không ghi solved theo mức, lần đầu trong ngày = chuỗi
        this.P = MNLevels.get(lv, idx);
        if (!this.P) throw new Error('khong nap duoc vu ' + lv + ' ' + idx);
        var P = this.P, n = P.n, i;
        this.N = P.chars.length;
        var save = this.tutorial ? null : MNSave.cur(lv, idx);
        this.state = { pos: [], x: {} };          // ghi chú đã bỏ (anh 01/12): save cũ có note -> bỏ qua
        for (i = 0; i < this.N; i++) this.state.pos.push(-1);
        this.sec = 0;
        this.hUsed = 0;
        this.hCase = 0;           // lượt gợi ý riêng của vụ đã dùng (phương án C: 1 / vụ), khác hUsed (tổng, chấm sao)
        this.wrongN = 0;          // số lần NỘP sai (sao "không sai" - giữ chân mục 2)
        // bài dở chỉ nạp khi đúng vụ đó (01/12 sinh lại medium / hard / expert theo bậc suy luận: bài dở cũ của vụ khác thì bỏ)
        this.sig = P.seed + ':' + P.sol.join('.');
        if (save && (save.sig ? save.sig !== this.sig : (lv !== 'veryeasy' && lv !== 'easy'))) save = null;
        if (save && save.pos && save.pos.length === this.N) {
            this.state.pos = save.pos.slice();
            this.state.x = save.x || {};
            this.sec = save.t || 0;
            this.hUsed = save.h || 0;
            this.hCase = save.hc !== undefined ? save.hc : Math.min(MNSave.FREE_HINTS, this.hUsed);
            this.wrongN = save.w || 0;
            for (i = 0; i < this.N; i++) {
                var c = this.state.pos[i];
                if (c >= n * n || (c >= 0 && P.blocked[c])) this.state.pos[i] = -1;
            }
        }
        this.undo = [];
        this.mode = 'place';
        this.sel = this._firstFree();
        this.done = false;
        this.pops = [];
        var S = MNArt.stage(1800);
        this.st = S.node; this.W = S.W; this.H = S.H; this.TY = S.TY; this.OX = (S.W - 1080) / 2;
        this.addChild(this.st);
        var bg = MNArt.sprite('bg_felt');
        MNArt.size(bg, Math.max(this.W, this.H * 993 / 1833) + 4, 0);
        if (MNArt.h(bg) < this.H + 4) MNArt.size(bg, 0, this.H + 4);
        bg.setPosition(this.W / 2, this.H / 2);
        this.st.addChild(bg, 0);
        this.B = this.tutorial ? 0 : this._bannerV(MNAds.bannerReserve());     // hướng dẫn: không banner (luật portal 14/11)
        this._build();
        var self = this;
        this.step(function () {
            MNUi.listen(self);
            if (self.tutorial) self.tut = new MNTutorial(self);
            self.tickNode = new cc.Node();
            self.addChild(self.tickNode);
            self.tickNode.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(function () { self._tick(); }))));
            MNDiag.send('mn_case_start', lv + '_' + idx);
            MNAds.runStarted();
            self._staged = false;
        }, 'cuoi');
    },

    /** Một phần dựng: staged thì xếp hàng (MNController chạy dần), không thì chạy ngay. */
    step: function (fn, name, open) {
        if (name) fn._n = name;
        if (open) fn._open = true;          // từ bước này hồ sơ chuyển cảnh được mở (MNController._runSteps)           // tên bước: log mn_perf bước nặng
        if (this._staged) this._steps.push(fn); else fn();
    },

    onEnter: function () {
        this._super();
        var self = this;
        if (this.tutorial) { MNAds.hideBanner(); return; }
        MNAds.attachBanner(this, function (h) { self._onBanner(h); });
    },

    onExit: function () {
        if (!this.tutorial) MNAds.detachBanner(this);
        this._save();
        this._super();
    },

    /** Cao banner (đv cc.winSize) -> đv stage. */
    _bannerV: function (h) { return Math.max(0, h || 0) / this.st.getScaleX(); },

    _onBanner: function (h) {
        var v = this._bannerV(h);
        if (v > this.B + 6) { this.B = v; this._rebuild(); }
    },

    _firstFree: function () {
        for (var i = 0; i < this.N; i++) if (this.state.pos[i] < 0) return i;
        return 0;
    },

    /** Cảm giác chơi (anh 01/12): đặt xong tự chọn người KẾ chưa đặt (vòng sau k), hết người = -1. Tắt: AUTO_NEXT = false. */
    AUTO_NEXT: true,
    LIVE_CHECK: true,       // tự tích lời khai thoả + vòng / viền đỏ mềm khi sai (anh 01/12: mặc định bật, chưa có công tắc)
    _nextFree: function (k) {
        if (!this.AUTO_NEXT) return -1;
        for (var d = 1; d <= this.N; d++) { var j = (k + d) % this.N; if (this.state.pos[j] < 0) return j; }
        return -1;
    },

    // ================================================================ dựng
    _rebuild: function () {
        if (this._staged) return;          // đang dựng rải: banner đổi cao -> phần sau tự theo this.B
        if (this.view && this.view.getParent()) this.view.removeFromParent(true);
        this._build();
    },

    // số đo mockup t6 cột giữa (meas/t6_board_1080.png, 1080 x 2400, y xuống): [x, y, rộng sprite]
    LO: {
        hudY: 96, back: [81.5, 124], title: [379, 462], titleL: [475, 650], titleTx: 50, timer: [709, 185], timerTx: 48, help: [868, 124], gear: [1000, 126],
        badge: [662, -42, 50],                 // huy hiệu số gợi ý trên góc phải nút bóng đèn (lệch so với tâm nút)
        frameTop: 171, frameMax: 1047, sideM: 16, minRows: 1.5, gapRib: 61, ribW: 690, ribTx: 60, gapCards: 58,
        cols: [274, 801.5], cardW: 512, cardGap: 16, gapTool: 32,
        // khay 3 nút = PA1 xem/so/so_khay_nut_mockup_2pa.jpg (anh 01/12 "ghép giống hệt mockup"): đo viền vàng / khớp mảnh trên
        // mockup (khay ngoài 961 x 228 px, tâm (511.5, 306)), k = 1053 / 961; [dx, dy] so với tâm khay (y lên), rộng / cao = ẢNH ĐỦ
        // (cả lề 4 px của mảnh cắt). Kit Codex tách lớp từ mockup: b_tray2, b_sqbtn, b_undo_ic, b_bulb2, b_badge2, b_adpill, b_submit2(_off)
        tray: [542.5, 1053, 249.8], trayImg: [1063.3, 265.9],
        tk: { sq: [203, 189.6], undo: [-379.7, 0], bulb: [-169.8, 0], undoIc: [-2.2, 24.1, 99.7], undoTx: [0.6, -40.5, 42.3],
              bulbIc: [2.7, 3.8, 153.4], undoImg: [2.8, -37.4, 135.9, 35.0], submitImg: [2.7, 6.8, 358.3, 73.4], badge: [-110.7, 64.6, 86.6], ad: [-119.4, 59.2, 134.8],
              submit: [220.3, -1.6, 537.4, 187], submitTx: [0.5, 3.8, 91] }
    },
    // thẻ nghi phạm Codex 3 tỉ lệ (tb_cardA/B/C -> b_card<k>, _sel, _done); lỗ chân dung vuông theo phần rộng / cao thẻ (đo cut_board)
    // biển tên phòng: 1 = đồng, 2 = gỗ khắc, 3 = ruy băng giấy (tools/mn/cut_plate.py)
    PLMINDP: 9,       // chữ biển thu trên vạch tường không dưới 9 dp
    PLMODE: 'both',   // biển tên phòng: 'both' (PA1 đề xuất) = đường tường + chỗ trống dự phòng | 'free' = PA2 chỗ trống thật trong phòng (chờ anh chọn 01/12)
    PLATE: 2,   // anh / em chọn gỗ khắc 01/12: đọc rõ trên cả sàn sáng (cẩm thạch) lẫn tối (đá, thảm xanh)
    CARD: [
        { k: 'A', ar: 2.25, sel: 942 / 876, hole: [0.0525, 0.4224, 0.1054, 0.9075] },
        { k: 'B', ar: 2.6, sel: 1030 / 983, hole: [0.0560, 0.3733, 0.1323, 0.8783] },
        { k: 'C', ar: 3.1, sel: 1148 / 1101, hole: [0.0536, 0.2906, 0.1352, 0.8704] }
    ],
    // màu tên theo chữ cái (t6: A tím, B xanh rêu, C xanh dương, D nâu vàng, E đỏ, V tím)
    // màu tên theo người: MNArt.whoCol (mẫu t6)

    _build: function () {
        var self = this, P = this.P, OX = this.OX, TY = this.TY, L = this.LO, i;
        this.view = new cc.Node();
        this.st.addChild(this.view, 1);
        var V = this.view;
        this.btns = [];
        var X = function (x) { return OX + x; };
        // ---------- HUD
        var hy = TY - L.hudY;
        this.hudY = hy;
        MNUi.btn(this, V, 'b_back', L.back[1], 0, X(L.back[0]), hy, function () { self.onBack(); }, { z: 30 });
        // anh 01/12 "bỏ đếm ngược": HUD = ← | tên vụ | ? | ⚙ - pill tên vụ giãn chiếm chỗ đồng hồ (vẫn đếm ngầm this.sec cho
        // "Solved in m:ss"). Pill b_title chiều cao giữ nguyên: 2 đầu bo giữ nguyên, chỉ kéo ngang đoạn thân phẳng giữa (x 200..820 / 1021)
        var tW = L.titleL[1], tk = L.title[1] / 1021, tpN = new cc.Node();
        var pc = function (x0, w0, dx, sx) {
            var sp = MNArt.sprite('b_title');
            sp.setTextureRect(cc.rect(x0, 0, w0, 224));
            sp.setScale(tk * sx, tk);
            sp.setPosition(dx, 0);
            tpN.addChild(sp);
        };
        var capL = 200 * tk, capR = 201 * tk, midW = tW - capL - capR;
        pc(0, 200, -tW / 2 + capL / 2, 1);
        pc(200, 620, -tW / 2 + capL + midW / 2, midW / (620 * tk));
        pc(820, 201, tW / 2 - capR / 2, 1);
        tpN.setPosition(X(L.titleL[0]), hy);
        V.addChild(tpN, 20);
        var tl = MNArt.label(MNText.title(P.title || MNData.TITLES[(this.idx - 1) % 30]), L.titleTx, MNArt.C.white, { font: 'black', outline: MNArt.C.shadow });
        MNArt.fit(tl, tW - 70, 70);
        tl.setPosition(X(L.titleL[0]), hy + 2);
        V.addChild(tl, 21);
        this.titleN = [tpN, tl];
        MNUi.btn(this, V, 'b_help', L.help[1], 0, X(L.help[0]), hy, function () { MNPopups.tutorial(self, null); }, { z: 30 });
        MNUi.btn(this, V, 'b_gear', L.gear[1], 0, X(L.gear[0]), hy, function () { MNPopups.settings(self, true); }, { z: 30 });
        MNCheat.button(this, V, X(L.back[0]) + 14, hy - 104, 150);   // chỉ gói test
        // ---------- thanh công cụ (khay neo trên banner)
        // màn thấp (16:9): khay PA1 cao hơn khay cũ ~90 -> bàn hụt bề ngang (luật >= 0,94). Co ĐỀU cả khay (giữ đúng tỉ lệ mockup)
        // vừa đủ để bàn rộng hết cỡ + lộ 1,5 hàng thẻ, không dưới 0,8
        var ts = this._trayScale(TY), K_ = L.tk, cx = L.tray[0], TH = L.tray[2] * ts;
        K_ = this._tkScaled(ts);
        var padB = ts < 1 ? 8 : 16, gapT = ts < 1 ? L.gapTool * 0.4 : L.gapTool;       // màn thấp: khít khe trên / dưới khay
        var ty = this.B + padB + TH / 2;
        this.toolY = ty;
        this.trayH = TH;
        this.trayS = ts;
        var tray = MNArt.sprite('b_tray2', L.trayImg[0] * ts, L.trayImg[1] * ts);
        tray.setPosition(X(cx), ty);
        V.addChild(tray, 18);
        var cream = cc.color(247, 231, 180);
        // chữ trên nút = chữ ẢNH (anh 01/12: mockup đậm + dày hơn Nunito): EN cắt thẳng từ mockup (tools: manor-art/t6/cut_tx.py),
        // VI Codex vẽ cùng kiểu chữ (b_tx_*_vi, MNArt.VI_ART tự đổi)
        this.bUndo = MNUi.btn(this, V, 'b_sqbtn', K_.sq[0], K_.sq[1], X(cx + K_.undo[0]), ty + K_.undo[1], function () { self.doUndo(); },
            { icon: 'b_undo_ic', iconW: K_.undoIc[2], iconX: K_.undoIc[0], iconY: K_.undoIc[1] - (0.52 - 0.5) * K_.sq[1], sound: 'undo' });
        this.hintBtn = MNUi.btn(this, V, 'b_sqbtn', K_.sq[0], K_.sq[1], X(cx + K_.bulb[0]), ty + K_.bulb[1], function () { self.useHint(); },
            { icon: 'b_bulb2', iconW: K_.bulbIc[2], iconX: K_.bulbIc[0], iconY: K_.bulbIc[1] - (0.52 - 0.5) * K_.sq[1], sound: 'hint' });
        this.badge = MNArt.sprite('b_badge2', K_.badge[2]);
        this.badge.setPosition(X(cx + K_.badge[0]), ty + K_.badge[1]);
        V.addChild(this.badge, 32);
        this.badgeLb = MNArt.label('3', Math.round(46 * ts), MNArt.C.white, { font: 'round' });
        this.badgeLb.setPosition(this.badge.getPositionX(), this.badge.getPositionY() + 1);
        V.addChild(this.badgeLb, 33);
        // vòng hồi kho gợi ý (mockup S2-[6]): đường kính 0,8 bề cao nút, tâm = tâm bóng đèn; viên giờ đè mép dưới nút
        var hb = this.hintBtn.node, rD = K_.sq[1] * 0.8, rx = hb.getPositionX() + K_.bulbIc[0], ry = hb.getPositionY() + K_.bulbIc[1] - (0.52 - 0.5) * K_.sq[1];
        this.hRingG = MNArt.sprite('g_ringgr', rD);
        this.hRingG.setPosition(rx, ry);
        V.addChild(this.hRingG, 30);
        var rf = MNArt.sprite('g_ringfill'), rk = rD / rf.getContentSize().width;
        this.hRing = typeof cc.ProgressTimer === 'function' ? new cc.ProgressTimer(rf) : rf;
        if (this.hRing !== rf) { this.hRing.setType(cc.ProgressTimer.TYPE_RADIAL); this.hRing.setPercentage(0); }
        this.hRing.setScale(rk);
        this.hRing.setPosition(rx, ry);
        V.addChild(this.hRing, 31);
        this.hPill = MNArt.sprite('c_pill_time', K_.sq[0] * 0.82, K_.sq[0] * 0.82 * 190 / 934);
        this.hPill.setPosition(hb.getPositionX(), hb.getPositionY() - K_.sq[1] * 0.5);
        V.addChild(this.hPill, 32);
        this.hPillLb = MNArt.label('0:00:00', Math.round(34 * ts), MNArt.C.cream, { font: 'round' });
        this.hPillLb.setPosition(this.hPill.getPositionX(), this.hPill.getPositionY() + 1);
        V.addChild(this.hPillLb, 33);
        this.adPill = MNArt.sprite('b_adpill', K_.ad[2]);              // hết lượt: ▶ AD (vẽ sẵn trong mảnh)
        this.adPill.setPosition(X(cx + K_.ad[0]), ty + K_.ad[1]);
        V.addChild(this.adPill, 32);
        var sT = K_.submitTx, sB = K_.submit;
        this._txImg(this.bUndo.node, 'b_tx_undo', K_.undoImg, K_.sq[0] * 0.86);
        this.bSubmit = MNUi.btn(this, V, 'b_submit2', sB[2], sB[3], X(cx + sB[0]), ty + sB[1], function () { self.submit(); }, {});
        this._txImg(this.bSubmit.node, 'b_tx_submit', K_.submitImg, sB[2] * 0.78);
        this.subOff = MNArt.sprite('b_submit2_off', sB[2], sB[3]);
        this.subOff.setPosition(X(cx + sB[0]), ty + sB[1]);
        V.addChild(this.subOff, 21);
        this.subOffLb = this._txImg(this.subOff, 'b_tx_submit', K_.submitImg, sB[2] * 0.78);
        this.subOffLb.setColor(cc.color(196, 206, 192));             // NỘP tắt: cùng chữ ảnh, tối + mờ
        this.subOffLb.setOpacity(200);
        this._badge();
        // ---------- phần giữa: khung bàn + SUSPECTS + thẻ. Anh 01/12 bản 2 "bàn chơi là khu tương tác nhiều nhất, full bề ngang như
        // demo": bàn ƯU TIÊN to nhất = rộng như t6 cột giữa (lề 1,4 % mỗi bên, đo meas/t6_board_1080.png); thẻ 2 cột lấy phần còn lại:
        // vừa hết thì thẻ to nhất vừa (A > B > C), không vừa thì thẻ dẹt C + CUỘN dọc, luôn lộ >= 1,5 hàng (bàn chỉ co khi cần chừa
        // 1,5 hàng - tablet / màn thấp, giới hạn theo chiều cao)
        var n = P.n, top = TY - L.frameTop, bot = ty + TH / 2 + gapT, avail = top - bot, needF = Math.min(L.frameMax, 80 * n / 0.927);
        var cv = null, ch = 0, cw = L.cardW, cols = 2, Fw, R = Math.ceil(this.N / 2), gr = L.gapRib + L.gapCards;
        var FwMax = Math.min(L.frameMax, this.W - 2 * L.sideM);
        for (i = 0; i < this.CARD.length; i++) {
            var h_ = cw / this.CARD[i].ar;
            if (avail - gr - R * (h_ + L.cardGap) >= FwMax) { cv = this.CARD[i]; ch = h_; break; }
        }
        var scrollM = !cv;
        if (scrollM) {
            cv = this.CARD[2]; ch = cw / cv.ar; gr = (L.gapRib + L.gapCards) * 0.7;
            Fw = Math.max(needF, Math.min(FwMax, avail - gr - Math.min(R, L.minRows) * (ch + L.cardGap) - 10));
        } else Fw = FwMax;
        var spare = Math.max(0, avail - gr - R * (ch + L.cardGap) - Fw);
        this.cardCols = cols;
        this.cardW = cw;
        this.cardV = cv;
        var fy = top - spare * 0.25 - Fw / 2;
        this.frameY = fy;
        this.Fw = Fw;
        this._buildBoard(V, X(540), fy, Fw);
        var ry = fy - Fw / 2 - gr * L.gapRib / (L.gapRib + L.gapCards) - spare * 0.25;
        var rib = MNArt.sprite('b_suspects', L.ribW);
        rib.setPosition(X(540), ry);
        V.addChild(rib, 20);
        var rl = MNArt.label(MNText.T.suspects, L.ribTx, MNArt.C.white, { font: 'black', outline: MNArt.C.shadow });
        MNArt.fit(rl, L.ribW * 0.56, 0);
        rl.setPosition(X(540), ry + 2);
        V.addChild(rl, 21);
        // bộ đếm tiến độ "3 / 5" (cảm giác chơi 6): chỗ trống giữa đuôi ruy băng và mép phải khung bàn
        var pg = MNArt.label('0 / ' + this.P.chars.length, 40, MNArt.C.cream, { font: 'black', outline: MNArt.C.shadow });
        var pgR = X(540) + Fw / 2 - 12, pgL = X(540) + L.ribW / 2 + 6;
        MNArt.fit(pg, Math.max(60, pgR - pgL), 0);
        pg.setPosition((pgL + pgR) / 2, ry + 2);
        V.addChild(pg, 21);
        this.progLb = pg;
        this.ribN = [rib, rl, pg];
        var cy0 = ry - gr * L.gapCards / (L.gapRib + L.gapCards) - ch / 2 - spare * 0.1, host = V;
        // dải giữa khung bàn và hàng thẻ (chỗ ruy băng SUSPECTS): dải gợi ý thế chỗ ruy băng khi vừa
        this.band = { hi: fy - Fw / 2, lo: cy0 + ch / 2 + (scrollM ? 10 : 0) };
        this.scr = null;
        if (scrollM) {
            // vùng cuộn: dưới ruy băng SUSPECTS tới trên khay công cụ; cắt bằng ClippingNode khuôn chữ nhật (drawPoly, 1 lần)
            var vTop = cy0 + ch / 2 + 10, vBot = ty + TH / 2 + 8;
            host = new cc.Node();
            if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
                var stn = new cc.DrawNode(), W_ = this.W + 200;
                stn.drawPoly([cc.p(-100, vBot), cc.p(W_, vBot), cc.p(W_, vTop), cc.p(-100, vTop)], cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
                var clipN = new cc.ClippingNode(stn);
                clipN._clipRect = [-100, vBot, W_, vTop];
                V.addChild(clipN, 20);
                clipN.addChild(host, 0);
            } else V.addChild(host, 20);
            var contBot = cy0 - (R - 1) * (ch + L.cardGap) - ch / 2;
            this.scr = { top: vTop, bot: vBot, off: 0, max: Math.max(0, vBot + 10 - contBot), node: host };
        }
        this._buildCards(host, cy0, ch, ch + L.cardGap);
        this.step(function () { self.refresh(); }, 'refresh');
    },

    /** Khung bàn rộng Fw tâm (cx, cy): sàn từng ô, tường giữa phòng, đồ đạc, tên phòng to giữa phòng, lớp người / X. */
    _buildBoard: function (V, cx, cy, Fw) {
        var P = this.P, n = P.n, i, r, k;
        var frame = MNArt.sprite('b_frame', Fw);
        frame.setPosition(cx, cy);
        V.addChild(frame, 14);
        if (this.event) MNEvent.boardSkin(V, cx, cy, Fw);
        // khung Codex: lỗ trong 0,0366..0,9634 (cut_board) -> lưới G
        var G = Fw * 0.927;
        this.G = G; this.cell = G / n;
        var c = this.cell;
        this.gx = cx - G / 2;
        this.gy = cy - G / 2;
        var gx = this.gx, gy = this.gy, self = this;
        this.cells = [];
        for (i = 0; i < n * n; i++) {
            var rr = Math.floor(i / n), cc_ = i % n, x = gx + (cc_ + 0.5) * c, y = gy + G - (rr + 0.5) * c;
            this.cells.push({ x: x, y: y, r: rr, c: cc_ });
        }
        this.step(function () {
            for (var q = 0; q < n * n; q++) {
                var fl = MNArt.sprite(MNArt.floorOf(P.rooms[P.roomOf[q]].name), c + 1);
                fl.setPosition(self.cells[q].x, self.cells[q].y);
                V.addChild(fl, 10);
            }
        }, 'san');
        this.step(function () { self._grid(V); }, 'luoi');
        // tường: cạnh giữa 2 ô khác phòng = dầm gỗ tối (mảnh dài Codex cắt theo chiều dài, co đều theo bề dày)
        var wt = Math.max(8, c * 0.085);
        this.step(function () {
            for (var q = 0; q < n * n; q++) {
                var r_ = Math.floor(q / n), k_ = q % n, cl = self.cells[q];
                if (k_ < n - 1 && P.roomOf[q] !== P.roomOf[q + 1]) self._wall(V, cl.x + c / 2, cl.y, c + wt, wt, true);
                if (r_ < n - 1 && P.roomOf[q] !== P.roomOf[q + n]) self._wall(V, cl.x, cl.y - c / 2, c + wt, wt, false);
            }
        }, 'tuong');
        var cellsRef = this.cells;
        this._objR = [];
        this.step(function () { MNArt.objects(P, V, 15, function (q) { return cellsRef[q]; }, c, null, self._objR); }, 'do');
        // tên phòng (t6): chữ trắng viền tối 1 dòng ở chỗ trống của phòng. Vị trí tính 1 lần lúc dựng (không nhảy khi đặt người):
        // ưu tiên ĐƯỜNG GIỮA 2 hàng của cùng phòng (huy hiệu 0,7 ô ở tâm ô chừa băng 0,3 ô -> không bao giờ đè người),
        // rồi tâm ô trống; tránh ô có đồ, gần trọng tâm phòng; không vừa 1 dòng thì co 0,85 rồi mới xuống 2 dòng.
        this._roomLbs = [];
        this._plKey = null;
        for (k = 0; k < P.rooms.length; k++) (function (k) { self.step(function () { self._roomPlate(V, k, gx, gy + G); }, 'bien' + k); })(k);   // gy + G = mép trên lưới
        this.dyn = new cc.Node();
        V.addChild(this.dyn, 18);
        this._tokN = null; this._xN = null;      // node bền huy hiệu / X thuộc dyn cũ: dựng lại từ đầu
    },

    /**
     * Biển tên phòng (anh 01/12): biển gỗ khắc Codex 3 mảnh (b_pl<k>_l / _m / _r, thân phẳng kéo ngang - chữ không bao giờ giãn),
     * 1 dòng, đặt SÁT MÉP TRÊN BÊN TRÁI trong phòng. Cỡ chữ >= ~11 dp thật (theo DPI máy), không quá 0,34 ô.
     * Ứng viên tính 1 lần (mọi đoạn hàng của phòng, canh từng ô); phạt: đồ đặc trưng dưới biển 8, đồ cản 3, đồ đứng được 1,
     * mỗi hàng xuống 1,2, mỗi ô lệch phải 0,4. Người / X tay đặt vào ô của biển -> biển TRƯỢT sang ứng viên kế
     * (_platesUpdate); hết chỗ thì thu 0,72 ở mép trên phòng, nằm TRÊN huy hiệu (chỉ che tóc, không che mặt).
     */
    _roomPlate: function (V, k, gx, gyTop) {
        var P = this.P, n = P.n, c = this.cell, st = this.PLATE, i, r, q;
        var rname = MNText.room(P.rooms[k].name), sig = MNData.SIG[P.rooms[k].name];
        var dpU = 0;
        try {
            var dpi = cc.Device && cc.Device.getDPI ? cc.Device.getDPI() : 0, sy = cc.view && cc.view.getScaleY ? cc.view.getScaleY() : 1;
            if (dpi > 0 && sy > 0) dpU = 11 * dpi / 160 / sy / (this.st ? this.st.getScaleY() : 1);
        } catch (e) { dpU = 0; }
        // chữ biển >= 11 dp (5x5 - 6x6 ô to: 12 dp) - điều phối soát v46: biển 5x5 quá nhỏ
        var fs0 = Math.max(20, Math.min(n <= 6 ? 32 : 28, c * 0.19), Math.min(dpU * (n <= 6 ? 12 : 11) / 11, c * 0.34)), wt = Math.max(8, c * 0.085), inset = wt / 2 + 3;
        var COL = { 1: cc.color(74, 44, 16), 2: cc.color(246, 222, 160), 3: cc.color(92, 50, 22) };
        var mk = null, cands = [], fs = Math.round(fs0), lb = MNArt.label(rname, fs, COL[st], { font: 'black' });
        var tw = lb.getContentSize().width, ph = fs * 1.6;
        var pl = MNArt.sprite('b_pl' + st + '_l'), pr = MNArt.sprite('b_pl' + st + '_r'), pm = MNArt.sprite('b_pl' + st + '_m');
        var kk = ph / pl.getContentSize().height, lw = pl.getContentSize().width * kk, rw = pr.getContentSize().width * kk;
        var mw = Math.max(ph * 0.2, tw + ph * 0.5 - (lw + rw) * 0.4), W = lw + mw + rw, Gx0 = gx + inset, Gx1 = gx + n * c - inset - W;
        mk = { lb: lb, pl: pl, pm: pm, pr: pr, lw: lw, mw: mw, rw: rw, kk: kk, W: W, fs: fs, ph: ph };
        var inK = function (rr, q_) { return rr >= 0 && rr < n && q_ >= 0 && q_ < n && P.roomOf[rr * n + q_] === k; };
        var fb = (this.Fw || n * c / 0.927) * 0.0366;      // bề dày khung quanh lưới (lỗ b_frame 0,0366..0,9634)
        var MODE = this.PLMODE, wallC = [];
        {
            // PA "biển treo tường": tâm biển nằm ĐÚNG đường tường trên / dưới của phòng (dầm gỗ hoặc mép khung), như biển treo
            // cửa - lấn vào ô mỗi bên nửa biển (<= ~25 % ô). Trượt dọc đoạn tường theo 1/8 ô.
            for (r = 0; r <= n; r++) {
                for (var side = 0; side < 2; side++) {          // 0: tường TRÊN của hàng r | 1: tường DƯỚI của hàng r - 1
                    var rr = side ? r - 1 : r, oth = side ? r : r - 1;
                    if (rr < 0 || rr >= n) continue;
                    for (q = 0; q < n; q++) {
                        if (!inK(rr, q) || inK(oth, q)) continue;
                        var z = q;
                        while (z + 1 < n && inK(rr, z + 1) && !inK(oth, z + 1)) z++;
                        var sx0 = gx + q * c, sx1 = gx + (z + 1) * c, yW = gyTop - r * c, narrow = W > sx1 - sx0 - 2 * inset;
                        var lo = Math.max(gx + inset, narrow ? (sx0 + sx1) / 2 - W / 2 : sx0 + inset);
                        var hi = Math.min(gx + n * c - inset - W, narrow ? lo : sx1 - inset - W);
                        var edge = (r === 0 && !side) || (r === n && side);
                        // mép khung: hàng đầu -> biển đứng trên dải khung, đáy biển chạm mép lưới (không lấn ô, ghé ra nền nỉ phía trên);
                        // hàng cuối -> tâm giữa dải khung (dưới là ruy băng SUSPECTS, không ghé ra)
                        var yF = r === 0 ? gyTop + Math.max(fb / 2, ph / 2 + 1) : gyTop - n * c - fb / 2;
                        for (var x0 = lo; x0 <= hi + 0.5; x0 += c / 8) {
                            var pen0 = side * 0.6 + rr * 0.35 + (x0 - sx0) / c * 0.25 + (narrow ? 1.5 : 0);
                            if (edge) wallC.push({ pen: pen0 - 0.2, x0: Math.min(x0, hi), y: yF });
                            wallC.push({ pen: pen0 + (edge ? 0 : -0.3), x0: Math.min(x0, hi), y: yW, mid: !edge });
                        }
                        q = z;
                    }
                }
            }
        }
        wallC.sort(function (u, v) { return u.pen - v.pen; });
        if (MODE === 'wall' || MODE === 'both') cands = wallC.slice();
        if (MODE !== 'wall') {
            // PA "chỗ trống thật": biển nằm trọn trong phòng (cách tường inset), trượt theo 1/4 ô; ưu tiên trên-trái
            var stp = c / 4;
            for (var yy = gyTop + fb - ph / 2; yy >= gyTop - n * c - fb + ph / 2 - 0.5; yy -= stp) {
                for (var xq = gx - fb; xq <= gx + n * c + fb - W + 0.5; xq += stp) {
                    var okIn = true;
                    // điểm mẫu quanh biển (lùi inset ra ngoài) đều thuộc phòng k
                    for (var sxp = 0; sxp <= 4 && okIn; sxp++) for (var syp = 0; syp <= 2 && okIn; syp++) {
                        var px_ = xq - inset + (W + 2 * inset) * sxp / 4, py_ = yy - ph / 2 - inset + (ph + 2 * inset) * syp / 2;
                        var cq = Math.floor((px_ - gx) / c - (sxp === 4 ? 1e-6 : 0)), rq = Math.floor((gyTop - py_) / c - (syp === 0 ? 1e-6 : 0));
                        // điểm nằm trong phòng k, hoặc trên dải khung quanh lưới (biển ghé mép khung)
                        var onFrame = (rq < 0 || rq >= n || cq < 0 || cq >= n) && px_ >= gx - fb && px_ <= gx + n * c + fb && py_ <= gyTop + fb && py_ >= gyTop - n * c - fb;
                        var nb = onFrame ? (inK(Math.max(0, Math.min(n - 1, rq)), Math.max(0, Math.min(n - 1, cq)))) : false;
                        if (!inK(rq, cq) && !nb) okIn = false;
                    }
                    if (okIn) cands.push({ pen: (gyTop - yy) / c * 0.8 + (xq - gx) / c * 0.3 + (MODE === 'both' ? 4 : 0), x0: xq, y: yy });
                }
            }
        }
        if (!cands.length) {   // phòng 1 ô hẹp: chữ co vừa ô (không biển)
            this._roomLabel(V, k, gx, gyTop);
            return;
        }
        cands.sort(function (u, v) { return u.pen - v.pen; });
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(cands[0].x0, cands[0].y);
        V.addChild(node, 19);   // trên lớp dấu X tự động (18) - biển đã né người / X tay
        mk.pl.setScale(mk.kk); mk.pl.setAnchorPoint(0, 0.5); mk.pl.setPosition(0, 0);
        mk.pm.setScaleY(mk.kk); mk.pm.setScaleX(mk.mw / mk.pm.getContentSize().width + 0.02); mk.pm.setAnchorPoint(0, 0.5); mk.pm.setPosition(mk.lw - 0.5, 0);
        mk.pr.setScale(mk.kk); mk.pr.setAnchorPoint(0, 0.5); mk.pr.setPosition(mk.lw + mk.mw - 1, 0);
        node.addChild(mk.pm, 0); node.addChild(mk.pl, 1); node.addChild(mk.pr, 1);
        mk.lb.setPosition(mk.W / 2, this.PLATE === 2 ? 1 : 0);
        node.addChild(mk.lb, 2);
        var h = mk.kk * mk.pl.getContentSize().height;
        // dự phòng (bổ sung 01/12): vạch tường GIỮA 2 phòng trước, mép khung sau
        var wallF = wallC.filter(function (u) { return u.mid; }).concat(wallC.filter(function (u) { return !u.mid; }));
        // thu nhỏ chỉ khi buộc nằm vạch tường hẹp, và chữ vẫn >= 9 dp (dpU = 11 dp)
        var tsMin = dpU > 0 ? Math.min(1, Math.max(0.5, this.PLMINDP / 11 * dpU / mk.fs)) : 0.8;
        this._roomLbs.push({ lb: mk.lb, node: node, k: k, cands: cands, wall: wallF.length ? wallF : cands, tsMin: tsMin, cur: 0, hid: false, w: mk.W, h: h, fs: mk.fs, dpU: dpU,
                             x: cands[0].x0 + mk.W / 2, y: cands[0].y, tx: cands[0].x0, ty: cands[0].y, ts: 1 });
    },

    /** Hộp mọi thứ trên bàn biển không được đè (anh 01/12, luật cứng): đồ, huy hiệu người + tag, dấu X tay + tự động. */
    occRects: function () {
        var P = this.P, n = P.n, S = this.state, c = this.cell, R = (this._objR || []).slice(), i, k, occ = {}, ax = {};
        var tokR = [], box = function (x, y, h, tk) { R.push([x - h, y - h, x + h, y + h]); if (tk) tokR.push([x - h, y - h, x + h, y + h]); };
        for (i = 0; i < this.N; i++) if (S.pos[i] >= 0) occ[S.pos[i]] = 1;
        if (MNSave.get().set.autoX) for (i = 0; i < this.N; i++) if (S.pos[i] >= 0) {
            var r = Math.floor(S.pos[i] / n), cl = S.pos[i] % n;
            for (k = 0; k < n; k++) { ax[r * n + k] = 1; ax[k * n + cl] = 1; }
        }
        for (i = 0; i < n * n; i++) {
            var C = this.cells[i];
            if (occ[i]) { box(C.x, C.y, c * 0.42, true); continue; }       // huy hiệu 0,84 ô (tag góc nằm trong hộp)
            if (P.blocked[i]) continue;
            // dấu X: đúng cỡ node vẽ (ảnh cao hơn rộng ~4 %): X tay 0,47 ô, X tự động 0,32 ô
            if (S.x[i]) box(C.x, C.y, c * this.XM * 0.53);
            else if (ax[i]) box(C.x, C.y, c * Math.max(0.4, this.XA) * 0.53);
        }
        R.hard = R.length;      // từ đây: vùng CẤM tuyệt đối (kể cả lúc biển phải lấn)
        R.tok = tokR;
        // nút HUD / CHEAT + mép trên vùng hiển thị (tai thỏ): biển không bị che / cắt (soát v46)
        var cardN = (this.cards || []).map(function (q) { return q.node; });     // thẻ (vùng cuộn, nằm dưới ruy băng) không tính
        for (i = 0; i < this.btns.length; i++) {
            var bt = this.btns[i];
            if (bt.node && bt.node.isVisible() && bt.w && cardN.indexOf(bt.node) < 0) R.push([bt.x - bt.w / 2 - 4, bt.y - bt.h / 2 - 4, bt.x + bt.w / 2 + 4, bt.y + bt.h / 2 + 4]);
        }
        R.push([-1e5, this.TY - 2, 1e5, 1e5]);
        R.push([-1e5, -1e5, 2, 1e5]); R.push([this.W - 2, -1e5, 1e5, 1e5]);
        return R;
    },

    /**
     * Biển chọn ứng viên đầu tiên (theo điểm phạt) KHÔNG giao bất kỳ hộp nào của occRects + biển khác: cỡ 1 rồi 0,8 trên ứng viên
     * của PA đang dùng (PLMODE). Hết chỗ (bổ sung 01/12: KHÔNG ẩn hẳn) -> thu 0,62 / 0,5 đặt trên vạch tường giữa 2 phòng (pt.wall,
     * PA nào cũng có); vẫn kẹt thì nằm vạch tường ở chỗ lấn ít nhất, cỡ 0,5 (pt.forced - harness đếm). Đổi chỗ: tắt ngay ở chỗ
     * cũ, hiện dần ở chỗ mới (không trượt ngang qua đồ / X).
     */
    _platesUpdate: function (anim) {
        // 9x9 đầy X: mỗi lần chạm tốn ~20 ms ở đây (đo máy 02/12) -> bỏ qua khi bàn không đổi; mỗi biển chỉ xét hộp chạm vùng của nó
        var S0 = this.state, xk = [], key;
        for (var q0 in S0.x) if (S0.x[q0]) xk.push(q0);
        key = S0.pos.join(',') + '|' + xk.join(',') + '|' + MNSave.get().set.autoX + '|' + this.cell;
        if (this._plKey === key) return;
        this._plKey = key;
        var R = this.occRects(), taken = [], i, HARD = R.slice(R.hard), RA = R, HA = HARD;
        var near = function (L, bb) {
            var o = [];
            for (var u = 0; u < L.length; u++) { var T = L[u]; if (T[2] > bb[0] && T[0] < bb[2] && T[3] > bb[1] && T[1] < bb[3]) o.push(T); }
            return o;
        };
        var area = function (x0, y0, x1, y1, L) {
            var a = 0;
            for (var u = 0; u < L.length; u++) {
                var T = L[u], ox = Math.min(x1, T[2]) - Math.max(x0, T[0]), oy = Math.min(y1, T[3]) - Math.max(y0, T[1]);
                if (ox > 1 && oy > 1) a += ox * oy;      // chạm mép <= 1 đv không tính (như harness)
            }
            return a;
        };
        var hit = function (x0, y0, x1, y1, L) { return area(x0, y0, x1, y1, L) > 0; };
        if (!this._plOrder) {
            var L0 = this._roomLbs;
            this._plOrder = [];
            for (i = 0; i < L0.length; i++) this._plOrder.push(i);
            this._plOrder.sort(function (x, y) { return ((L0[x].cands || []).length - (L0[y].cands || []).length) || x - y; });
        }
        // cỡ thật: chỗ của PA rồi vạch tường; hết chỗ mới thu trên vạch tường (không dưới tsMin = chữ 9 dp)
        var TIERS = [[1, 'cands'], [1, 'wall'], [0.9, 'wall'], [0.8, 'wall'], [0.7, 'wall'], [0.62, 'wall'], [0.5, 'wall']];
        for (var oi = 0; oi < this._plOrder.length; oi++) {
            var pt = this._roomLbs[this._plOrder[oi]];
            if (!pt.cands) continue;
            if (!pt._bb) {      // hộp bao mọi chỗ biển có thể đứng (cỡ thật = lớn nhất)
                var LB = pt.wall.concat(pt.cands), bb = [1e9, 1e9, -1e9, -1e9];
                for (var u = 0; u < LB.length; u++) {
                    bb[0] = Math.min(bb[0], LB[u].x0 - 4); bb[2] = Math.max(bb[2], LB[u].x0 + pt.w + 4);
                    bb[1] = Math.min(bb[1], LB[u].y - pt.h / 2 - 4); bb[3] = Math.max(bb[3], LB[u].y + pt.h / 2 + 4);
                }
                pt._bb = bb;
            }
            R = near(RA, pt._bb); HARD = near(HA, pt._bb);
            // anh 01/12: biển ĐỨNG YÊN chỗ đang đứng, chỉ né khi THẬT SỰ đè mặt huy hiệu / dấu X (không còn "về chỗ ưu tiên"
            // mỗi khi chỗ đó trống lại - trước đây biển nhảy đi nhảy lại theo từng nước đặt)
            if (pt.inited && pt.cur && !pt.forced) {
                var kr = [pt.tx, pt.ty - pt.h * pt.ts / 2, pt.tx + pt.w * pt.ts, pt.ty + pt.h * pt.ts / 2];
                if (!hit(kr[0], kr[1], kr[2], kr[3], R) && !hit(kr[0], kr[1], kr[2], kr[3], taken)) {
                    taken.push([kr[0] - 2, kr[1] - 2, kr[2] + 2, kr[3] + 2]);
                    continue;
                }
            }
            var pick = null, ts = 1, xs = 0, forced = false, t, j, cd, w, h, x0;
            for (t = 0; t < TIERS.length && !pick; t++) {
                ts = TIERS[t][0];
                if (ts < pt.tsMin - 1e-6) continue;
                var L1 = pt[TIERS[t][1]];
                w = pt.w * ts; h = pt.h * ts;
                for (j = 0; j < L1.length && !pick; j++) {
                    cd = L1[j]; x0 = cd.x0 + (pt.w - w) / 2;
                    if (!hit(x0, cd.y - h / 2, x0 + w, cd.y + h / 2, R) && !hit(x0, cd.y - h / 2, x0 + w, cd.y + h / 2, taken)) { pick = cd; xs = x0; }
                }
            }
            if (!pick) {      // lấn ít nhất (biển khác tính nặng gấp 50)
                ts = 1; w = pt.w; h = pt.h; forced = true;      // phải lấn thì giữ cỡ thật (chữ đọc được, soát v46: biển 5x5 quá nhỏ)
                var best = 1e18, LL = pt.wall.concat(pt.cands);
                for (j = 0; j < LL.length; j++) {
                    cd = LL[j]; x0 = cd.x0 + (pt.w - w) / 2;
                    if (hit(x0, cd.y - h / 2, x0 + w, cd.y + h / 2, HARD) && j < LL.length - 1) continue;
                    var sc = area(x0, cd.y - h / 2, x0 + w, cd.y + h / 2, R) + 50 * area(x0, cd.y - h / 2, x0 + w, cd.y + h / 2, taken) + j * 0.01;
                    if (sc < best) { best = sc; pick = cd; xs = x0; }
                }
            }
            taken.push([xs - 2, pick.y - pt.h * ts / 2 - 2, xs + pt.w * ts + 2, pick.y + pt.h * ts / 2 + 2]);
            pt.forced = forced;
            if (pt.inited && pick === pt.cur && ts === pt.ts) continue;
            var moved = pt.inited;
            pt.inited = true;
            pt.hid = false;
            pt.node.stopAllActions();
            pt.cur = pick;
            pt.tx = xs; pt.ty = pick.y; pt.ts = ts;
            pt.x = pt.tx + pt.w * ts / 2; pt.y = pt.ty;
            pt.node.setPosition(pt.tx, pt.ty);
            pt.node.setScale(ts);
            if (anim && moved) { pt.node.setOpacity(0); pt.node.runAction(cc.fadeIn(0.18)); }
            else pt.node.setOpacity(255);
        }
    },

    /**
     * Chạm thẻ có lời khai nhắc phòng (room / notRoom) -> viền phòng đó sáng vàng nhấp nháy ~1,6 s (bổ sung 01/12). Dùng lại vạch
     * sáng của khung b_glow (không vẽ mảnh mới); gộp đoạn liền theo hàng / cột.
     */
    _roomGlow: function (who) {
        if (this._rg && this._rg.getParent()) this._rg.removeFromParent(true);
        this._rg = null;
        if (who < 0) return;
        var P = this.P, n = P.n, c = this.cell, at = P.chars[who].atoms || [], ks = [], i, r, q;
        if (this._rg2 && this._rg2.getParent()) this._rg2.removeFromParent(true);
        this._rg2 = null;
        for (i = 0; i < at.length; i++) if ((at[i].t === 'room' || at[i].t === 'notRoom') && ks.indexOf(at[i].r) < 0) ks.push(at[i].r);
        // liên kết thẻ -> bàn (cảm giác chơi 7): ô có đồ vật lời khai nhắc ("beside / on a chair") sáng khung mềm; người được nhắc
        // ("east of Edmund", "with ...") đã đặt thì vòng sáng quanh huy hiệu. Cùng nhịp sáng với viền phòng, không chặn chạm.
        var os = {}, ps = [], g2 = new cc.Node(), S2 = this.state, any2 = false;
        g2.setCascadeOpacityEnabled(true);
        for (i = 0; i < at.length; i++) {
            if (at[i].t === 'beside' || at[i].t === 'on') os[at[i].o] = 1;
            if (MNRules.isPair(at[i]) && S2.pos[at[i].p] >= 0 && ps.indexOf(at[i].p) < 0) ps.push(at[i].p);
        }
        for (q = 0; q < n * n; q++) if (P.obj[q] && os[P.obj[q]]) {
            var og = MNArt.sprite('b_glow', c * 1.02);
            og.setPosition(this.cells[q].x, this.cells[q].y);
            g2.addChild(og);
            any2 = true;
        }
        for (i = 0; i < ps.length; i++) {
            var pr = MNArt.sprite('b_ring', c * 1.02);
            pr.setColor(cc.color(255, 246, 150));
            pr.setPosition(this.cells[S2.pos[ps[i]]].x, this.cells[S2.pos[ps[i]]].y);
            g2.addChild(pr);
            any2 = true;
        }
        if (any2) {
            this.view.addChild(g2, 16);
            this._rg2 = g2;
            g2.setOpacity(0);
            var self2 = this;
            g2.runAction(cc.sequence(cc.fadeTo(0.15, 255), cc.fadeTo(0.3, 120), cc.fadeTo(0.3, 255), cc.fadeTo(0.25, 200), cc.fadeOut(0.25),
                cc.callFunc(function () { if (self2._rg2 === g2) self2._rg2 = null; }), cc.removeSelf()));      // node tự gỡ bị nhả: bỏ tham chiếu
        }
        if (!ks.length) return;
        var g = new cc.Node(), wt = Math.max(8, c * 0.085), self = this;
        g.setCascadeOpacityEnabled(true);
        this.view.addChild(g, 14);
        this._rg = g;
        // đoạn thẳng giữa cạnh trên của khung sáng b_glow (Codex): x 110..226, y 6..60 px - vạch vàng + quầng, kéo dọc chiều dài
        var seg = function (x, y, len, vert) {
            var sp = MNArt.sprite('b_glow');
            sp.setTextureRect(cc.rect(110, 6, 116, 54));
            sp.setScaleX(len / 116);
            sp.setScaleY(wt * 3.2 / 54);
            if (vert) sp.setRotation(90);
            sp.setPosition(x, y);
            g.addChild(sp);
        };
        for (var u = 0; u < ks.length; u++) {
            var K = ks[u], inK = function (rr, qq) { return rr >= 0 && rr < n && qq >= 0 && qq < n && P.roomOf[rr * n + qq] === K; };
            for (r = 0; r <= n; r++) {            // cạnh ngang: giữa hàng r-1 và r
                for (q = 0; q < n; q++) {
                    if (inK(r - 1, q) === inK(r, q)) continue;
                    var z = q;
                    while (z + 1 < n && inK(r - 1, z + 1) !== inK(r, z + 1) && inK(r - 1, z + 1) === inK(r - 1, q)) z++;
                    seg(this.gx + (q + z + 1) * c / 2, this.gy + this.G - r * c, (z - q + 1) * c + wt, false);
                    q = z;
                }
            }
            for (q = 0; q <= n; q++) {            // cạnh dọc: giữa cột q-1 và q
                for (r = 0; r < n; r++) {
                    if (inK(r, q - 1) === inK(r, q)) continue;
                    var z2 = r;
                    while (z2 + 1 < n && inK(z2 + 1, q - 1) !== inK(z2 + 1, q) && inK(z2 + 1, q - 1) === inK(r, q - 1)) z2++;
                    seg(this.gx + q * c, this.gy + this.G - (r + z2 + 1) * c / 2, (z2 - r + 1) * c + wt, true);
                    r = z2;
                }
            }
        }
        g.setOpacity(0);
        g.runAction(cc.sequence(cc.fadeTo(0.15, 255), cc.fadeTo(0.3, 110), cc.fadeTo(0.3, 255), cc.fadeTo(0.25, 200),
            cc.fadeOut(0.25), cc.callFunc(function () { if (self._rg === g) self._rg = null; }), cc.removeSelf()));
    },

    _roomLabel: function (V, k, gx, gy) {
        var P = this.P, n = P.n, c = this.cell, i, r, q, self = this;
        var inR = function (rr, cc_) { return rr >= 0 && rr < n && cc_ >= 0 && cc_ < n && P.roomOf[rr * n + cc_] === k; };
        var sx = 0, sy = 0, m = 0;
        for (i = 0; i < n * n; i++) if (P.roomOf[i] === k) { sx += this.cells[i].x; sy += this.cells[i].y; m++; }
        sx /= m; sy /= m;
        var rname = MNText.upper(MNText.room(P.rooms[k].name)), fs0 = Math.min(48, c * 0.29);
        var mk = function (t, fs) { return MNArt.label(t, fs, MNArt.C.white, { font: 'black', outline: MNArt.C.shadow }); };
        // ứng viên: (hàng r, kiểu 'b' = đường giữa hàng r và r+1 | 'c' = tâm hàng r), đoạn cột liền [a, b]
        var cands = [];
        for (r = 0; r < n; r++) {
            for (var kind = 0; kind < 2; kind++) {
                var a = -1;
                for (q = 0; q <= n; q++) {
                    var ok = q < n && inR(r, q) && (kind === 1 || inR(r + 1, q));
                    if (ok && a < 0) a = q;
                    if (!ok && a >= 0) { cands.push({ r: r, b: kind === 0, a: a, z: q - 1 }); a = -1; }
                }
            }
        }
        var tries = [[rname, fs0], [rname, fs0 * 0.85]];
        if (rname.indexOf(' ') > 0) tries.push([rname.replace(' ', '\n'), fs0 * 0.85]);
        var best = null, lb = null, TP = [0, 1, 2.5];   // phạt: cỡ t6 0 | co 0,85: 1 | 2 dòng: 2,5
        for (var t = 0; t < tries.length; t++) {
            var lbT = mk(tries[t][0], tries[t][1]);
            var w = lbT.getContentSize().width, two = tries[t][0].indexOf('\n') >= 0;
            for (i = 0; i < cands.length; i++) {
                var cd = cands[i], spanW = (cd.z - cd.a + 1) * c;
                if (w > spanW * 0.94) continue;
                if (two && cd.b) continue;
                var y = gy - (cd.r + 0.5) * c + (cd.b ? -c / 2 : (two ? 0 : c * 0.28));   // tâm ô: nhích lên nửa trên ô, dấu X (0,4 ô) không chạm chữ
                // trượt theo nửa ô trong đoạn
                for (var x = gx + cd.a * c + w / 2; x <= gx + (cd.z + 1) * c - w / 2 + 0.5; x += c / 4) {
                    var c0 = Math.floor((x - w / 2 - gx) / c + 0.02), c1 = Math.floor((x + w / 2 - gx) / c - 0.02), pen = cd.b ? 0 : 3.5;   // tâm ô: huy hiệu / dấu X có thể nằm dưới chữ
                    for (q = c0; q <= c1; q++) {
                        if (P.obj[cd.r * n + q]) pen += 1;
                        if (cd.b && P.obj[(cd.r + 1) * n + q]) pen += 1;
                    }
                    pen += TP[t] + 0.4 * Math.sqrt(Math.pow(x - sx, 2) + Math.pow(y - sy, 2)) / c;
                    if (!best || pen < best.pen) { best = { pen: pen, x: x, y: y }; lb = lbT; }
                }
            }
        }
        if (!best) {   // phòng 1 ô hẹp: tâm ô gần trọng tâm, co vừa ô
            lb = mk(rname, fs0);
            var bd = 1e9;
            for (i = 0; i < n * n; i++) if (P.roomOf[i] === k) {
                var d2 = Math.pow(this.cells[i].x - sx, 2) + Math.pow(this.cells[i].y - sy, 2);
                if (d2 < bd) { bd = d2; best = { x: this.cells[i].x, y: this.cells[i].y }; }
            }
            MNArt.fit(lb, c * 0.94, c * 0.9);
        }
        lb.setPosition(best.x, best.y);
        V.addChild(lb, 17);
        this._roomLbs.push({ lb: lb, k: k, x: best.x, y: best.y });
    },

    /** Dầm tường dài len, dày w (đv); vert = dầm dọc. Mảnh b_wall dài (tỉ lệ 30:1) cắt theo chiều dài - không kéo giãn. */
    /**
     * Lưới ô mờ (anh 01/12 "ô vuông trong phòng chơi rõ hơn bởi nét mờ"): nét mảnh ~1,25 dp giữa 2 ô CÙNG phòng (chỗ có tường thì
     * không kẻ), TRÊN sàn (z 10) DƯỚI tường / đồ / X / huy hiệu / biển. Nét = mảnh cắt từ kit có sẵn, không vẽ bằng code: sàn sáng ->
     * thân dầm b_wall (nâu tối, mép mềm) mờ; sàn tối (thảm xanh / đỏ, cỏ) -> mặt kem trong dot_off mờ. Đoạn liền trên cùng một
     * đường + cùng sàn gộp thành 1 sprite (9x9 ~ 20-40 sprite).
     */
    GRID: {
        // sàn có đường ron riêng (gạch, cẩm thạch, đá) cần đậm hơn ron để đọc ra ô
        b_f_marble: ['d', 0.30], b_f_corr: ['d', 0.32], b_f_checker: ['d', 0.30], b_f_parquet: ['d', 0.32], b_f_stone: ['d', 0.38],
        b_f_oak: ['d', 0.36], b_f_grass: ['l', 0.26], b_f_blue: ['l', 0.24], b_f_red: ['l', 0.24]
    },
    _grid: function (V) {
        var P = this.P, n = P.n, c = this.cell, self = this, q, r, k;
        var px = 0;
        try {
            var dpi = cc.Device && cc.Device.getDPI ? cc.Device.getDPI() : 0, sy = cc.view && cc.view.getScaleY ? cc.view.getScaleY() : 1;
            if (dpi > 0 && sy > 0) px = dpi / 160 / sy / (this.st ? this.st.getScaleY() : 1);
        } catch (e) { px = 0; }
        var th = Math.max(2.5, Math.min(c * 0.035, (px || 2.6) * 1.25));
        var fl = function (q) { return MNArt.floorOf(P.rooms[P.roomOf[q]].name); };
        var line = function (x, y, len, vert, f) {
            var g = self.GRID[f] || ['d', 0.22], s;
            if (g[0] === 'd') {
                s = MNArt.sprite('b_wall');
                var cs = s.getContentSize();
                if (s.setTextureRect) s.setTextureRect(cc.rect(cs.width * 0.1, cs.height * 0.12, cs.width * 0.8, cs.height * 0.76));
                s.setScale(len / (cs.width * 0.8), th / (cs.height * 0.76));
            } else {
                s = MNArt.sprite('dot_off');
                var cd = s.getContentSize(), w0 = cd.width * 0.2;
                if (s.setTextureRect) s.setTextureRect(cc.rect(cd.width * 0.4, cd.height * 0.4, w0, w0));
                s.setScale(len / w0, th / w0);
            }
            s.setOpacity(Math.round(255 * g[1]));
            if (vert) s.setRotation(90);
            s.setPosition(x, y);
            V.addChild(s, 11);
        };
        // cạnh dọc giữa cột k và k+1 (cùng phòng), gộp theo hàng liên tiếp cùng sàn
        for (k = 0; k < n - 1; k++) {
            var run = null;
            for (r = 0; r <= n; r++) {
                q = r * n + k;
                var ok = r < n && P.roomOf[q] === P.roomOf[q + 1], f = ok ? fl(q) : null;
                if (run && (!ok || f !== run.f)) { line(this.gx + (k + 1) * c, this.gy + this.G - (run.r0 + r) / 2 * c, (r - run.r0) * c - th, true, run.f); run = null; }
                if (ok && !run) run = { r0: r, f: f };
            }
        }
        // cạnh ngang giữa hàng r và r+1
        for (r = 0; r < n - 1; r++) {
            var run2 = null;
            for (k = 0; k <= n; k++) {
                q = r * n + k;
                var ok2 = k < n && P.roomOf[q] === P.roomOf[q + n], f2 = ok2 ? fl(q) : null;
                if (run2 && (!ok2 || f2 !== run2.f)) { line(this.gx + (run2.k0 + k) / 2 * c, this.gy + this.G - (r + 1) * c, (k - run2.k0) * c - th, false, run2.f); run2 = null; }
                if (ok2 && !run2) run2 = { k0: k, f: f2 };
            }
        }
    },

    _wall: function (V, x, y, len, w, vert) {
        var s = MNArt.sprite('b_wall'), cs = s.getContentSize(), k = w / cs.height, need = Math.min(cs.width, len / k);
        if (s.setTextureRect) s.setTextureRect(cc.rect((cs.width - need) / 2, 0, need, cs.height));
        s.setScale(k);
        if (vert) s.setRotation(90);
        s.setPosition(x, y);
        V.addChild(s, 13);
    },

    /** Thẻ nghi phạm 2 cột: chân dung vuông to trái (lỗ thẻ), tên màu theo chữ cái, lời khai từ khoá đậm. */
    _buildCards: function (V, cy0, ch, p) {
        var P = this.P, OX = this.OX, L = this.LO, cv = this.cardV, self = this, i;
        this.cards = [];
        var cw = this.cardW, hole = cv.hole, hw = (hole[1] - hole[0]) * cw, hh = (hole[3] - hole[2]) * ch, nc_ = this.cardCols;
        var XS = nc_ === 3 ? [182, 540, 898] : L.cols;
        var ps = Math.max(0.62, Math.min(1, ch / 227));   // cỡ chữ theo thẻ t6 (512 x 227 ở 6 người); thẻ nhỏ không dưới 0,62
        for (i = 0; i < this.N; i++) this.step((function (i) { return function () { self._buildCard(V, i, cy0, ch, p, XS, ps, hw, hh, hole); }; })(i), 'the' + i, i === 0);
    },

    _buildCard: function (V, i, cy0, ch, p, XS, ps, hw, hh, hole) {
        var P = this.P, OX = this.OX, cv = this.cardV, self = this, cw = this.cardW, nc_ = this.cardCols;
        {
            var col = i % nc_, row = Math.floor(i / nc_);
            var x = OX + XS[col], y = cy0 - row * p;
            var node = new cc.Node();
            node.setPosition(x, y);
            V.addChild(node, 20);
            if (this._opened) MNUi.Fx.popIn(node, 0, 1, 0.6);      // dựng sau khi hồ sơ đã mở: bung
            var bgN = MNArt.sprite('b_card' + cv.k, cw), bgS = MNArt.sprite('b_card' + cv.k + '_sel', cw * cv.sel), bgD = MNArt.sprite('b_card' + cv.k + '_done', cw);
            node.addChild(bgN, 1);
            node.addChild(bgS, 2);
            node.addChild(bgD, 1);
            if (this.event) { var hs_ = MNArt.sprite('g_holly_s', cw * 0.13); hs_.setPosition(cw * 0.43, ch * 0.36); node.addChild(hs_, 6); }
            // 4 trạng thái thẻ (anh 01/12): chưa đặt kem | đang chọn viền vàng | đã đặt xanh lá nhạt + tick | nạn nhân ửng hồng đỏ
            bgD.setColor(cc.color(212, 240, 204));
            if (i === P.victim) { bgN.setColor(cc.color(255, 212, 204)); bgD.setColor(cc.color(240, 214, 208)); }
            var ch_ = P.chars[i], px = -cw / 2 + (hole[0] + hole[1]) / 2 * cw, py = ch / 2 - (hole[2] + hole[3]) / 2 * ch;
            var por = MNArt.sprite(MNArt.square(ch_), Math.max(hw, hh) * 1.04);
            por.setPosition(px, py);
            node.addChild(por, 0);
            var tick = MNArt.sprite('b_tick', Math.max(hw, hh) * 0.42);
            tick.setPosition(px + hw / 2 - Math.max(hw, hh) * 0.12, py + hh / 2 - Math.max(hw, hh) * 0.12);
            tick.setVisible(false);
            node.addChild(tick, 4);
            // lời khai đang SAI (cảm giác chơi 4): dấu X đỏ tròn viền vàng (c_cross, kit t6) đúng chỗ tick
            var crs = MNArt.sprite('c_cross', Math.max(hw, hh) * 0.4);
            crs.setPosition(tick.getPositionX(), tick.getPositionY());
            crs.setVisible(false);
            node.addChild(crs, 4);
            // chữ thẻ đo theo t6 (thẻ 506 x 225): chữ cái Merriweather Black 62, tên 52, lời khai 38 (từ khoá Black), dòng 1,2;
            // khối tên + lời khai canh giữa dọc thẻ; lời khai dài thì co dần tới khi vừa
            // vùng chữ = mặt kem trong viền vàng (đo b_card*: viền ~3,6 % cao, ~1,5 % rộng) trừ lề: phải 4,5 % rộng, trên / dưới 10 % cao
            var tx = -cw / 2 + hole[1] * cw + 14 * ps, tw = cw / 2 - cw * 0.045 - tx, TXH = ch * 0.8;
            // tên chỉ còn tên người (màu theo người); chữ cái = tag tròn góc dưới trái chân dung (anh 30/11, khác t6 có chủ đích)
            var ncol = MNArt.whoCol(ch_.L), nH;
            var nmN = MNArt.label(MNText.who(ch_.name), Math.round(52 * ps), ncol, { font: 'black' });
            nH = nmN.getContentSize().height;
            MNArt.fit(nmN, tw, 0);
            var tgs = Math.max(hw, hh) * 0.4, tg = MNArt.tag(ch_.L, tgs);
            tg.setPosition(px - hw / 2 + tgs * 0.38, py - hh / 2 + tgs * 0.38);
            node.addChild(tg, 3);
            var nmS = nmN.getScaleX(), clue = MNRules.clueText(P, i), fsz, cl, nh, gapC = 10 * ps, room;
            // thẻ nhỏ (tablet 3 cột): lời khai chạm cỡ 18 vẫn chưa vừa thì thu tên 0,8 / 0,65 cho lời khai chỗ
            for (var nk = 0; nk < 3; nk++) {
                nmN.setScale(nmS * [1, 0.8, 0.65][nk]);
                nh = nH * nmN.getScaleY(); room = TXH - nh - gapC; fsz = Math.round(38 * ps);
                // thử cỡ bằng phép tính (bảng đệm bề rộng từ), chỉ dựng nhãn 1 lần
                while (fsz > 20 && MNArt.richMeasure(clue, fsz, tw, 1.2).h > room) fsz -= 1;
                if (MNArt.richMeasure(clue, fsz, tw, 1.2).h <= room) break;
            }
            cl = MNArt.rich(clue, fsz, MNArt.C.navy, tw, 1.2);
            MNArt.fit(cl, tw, room);
            var chH = cl.getContentSize().height * cl.getScaleY(), top = (nh + gapC + chH) / 2;
            nmN.setAnchorPoint(0, 1); nmN.setPosition(tx, top);
            node.addChild(nmN, 3);
            cl.setAnchorPoint(0, 1);
            cl.setPosition(tx, top - nh - gapC);
            node.addChild(cl, 3);
            this._cardTx = this._cardTx || [];
            this._cardTx[i] = fsz;
            var card = { node: node, bgS: bgS, bgN: bgN, bgD: bgD, por: por, tick: tick, crs: crs, x: x, y: y, y0: y, w: cw, h: ch, i: i, nm: nmN, cl: cl, tx: { x0: tx, x1: tx + tw, h: TXH } };
            this.cards.push(card);
            (function (k) {
                var bt = { node: node, x: x, y: y, w: cw, h: ch, on: true, sound: 'select', cb: function () { self.select(k); } };
                if (self.scr) bt.clip = [self.scr.bot, self.scr.top];   // thẻ khuất dưới khay / ruy băng không nhận chạm
                card.btn = bt;
                self.btns.push(bt);
            })(i);
        }
    },

    /** Cuộn vùng thẻ tới off (0 = hàng đầu sát ruy băng). */
    _scrollSet: function (off) {
        var S_ = this.scr;
        if (!S_) return;
        S_.off = Math.max(0, Math.min(S_.max, off));
        S_.node.setPositionY(S_.off);
        for (var i = 0; i < this.cards.length; i++) {
            var cd = this.cards[i];
            cd.y = cd.y0 + S_.off;
            if (cd.btn) cd.btn.y = cd.y;
        }
    },

    /** Thẻ người i lọt hẳn vào vùng thấy (tự chọn người kế / gợi ý / hướng dẫn). */
    _scrollShow: function (i) {
        var S_ = this.scr, cd = this.cards[i];
        if (!S_ || !cd) return;
        var o = S_.off;
        if (cd.y0 + o + cd.h / 2 > S_.top - 10) o = S_.top - 10 - cd.h / 2 - cd.y0;     // 10 = lề trên vùng cuộn (hàng đầu: off 0)
        if (cd.y0 + o - cd.h / 2 < S_.bot + 10) o = S_.bot + 10 + cd.h / 2 - cd.y0;
        this._scrollSet(o);
    },

    /** Kéo dọc trong vùng thẻ: quá 14 đv là cuộn (huỷ nhún thẻ đang giữ), không thì để chạm thẻ như thường. */
    _scrollTouch: function (phase, x, y) {
        var S_ = this.scr;
        if (phase === 'began') {
            this._sd = y < S_.top && y > S_.bot ? { y0: y, o0: S_.off, moved: false } : null;
            return false;
        }
        var d = this._sd;
        if (!d) return false;
        if (phase === 'moved') {
            if (!d.moved && Math.abs(y - d.y0) > 14) {
                d.moved = true;
                if (this._bst && this._bst.down) MNUi.press(this._bst, this.btns, 'cancelled', x, y);
                this._cellDown = -1;
            }
            if (d.moved) this._scrollSet(d.o0 + (y - d.y0));
            return d.moved;
        }
        this._sd = null;
        return d.moved;
    },

    // ================================================================ trạng thái -> hình
    refresh: function () {
        if (this.scr && this.sel !== this._selSeen) { this._selSeen = this.sel; if (this.sel >= 0) this._scrollShow(this.sel); }
        if (this._roomLbs) { this._platesUpdate(!!this._platesOn); this._platesOn = true; }
        var P = this.P, n = P.n, S = this.state, c = this.cell, i, k;
        // node bền (_keep: huy hiệu, tag, X) giữ lại; node tạm (vòng chọn, gợi ý, bóng X) gỡ như cũ
        var kids0 = this.dyn.getChildren().slice();
        for (i = 0; i < kids0.length; i++) if (!kids0[i]._keep) kids0[i].removeFromParent(true);
        if (!this._tokN || this._tokC !== c) {
            for (k in this._tokN || {}) { this._tokN[k].tok.removeFromParent(true); this._tokN[k].dl.removeFromParent(true); }
            for (k in this._xN || {}) this._xN[k].node.removeFromParent(true);
            this._tokN = {}; this._xN = {}; this._tokC = c;
        }
        var occ = {};
        for (i = 0; i < this.N; i++) if (S.pos[i] >= 0) occ[S.pos[i]] = i;
        // lời khai từng người theo bàn đang xếp (tự tích khi thoả / báo xung đột - cảm giác chơi 3 + 4). LIVE_CHECK = false: tắt cả hai
        var cs = [];
        for (i = 0; i < this.N; i++) cs.push(this.LIVE_CHECK ? MNRules.clueState(P, S.pos, i) : (S.pos[i] >= 0 ? 'ok' : 'open'));
        this._clue = cs;
        var auto = MNSave.get().set.autoX, ax = {};
        if (auto) {
            for (i = 0; i < this.N; i++) {
                var pc = S.pos[i];
                if (pc < 0) continue;
                var r = Math.floor(pc / n), cl = pc % n;
                for (k = 0; k < n; k++) { ax[r * n + k] = 1; ax[k * n + cl] = 1; }
            }
        }
        // hiệu ứng X lan (anh 30/11): so tập X tự động với lần vẽ trước; gốc = ô người vừa đặt / vừa bỏ (cả undo, tẩy)
        var fxAdd = {}, fxDel = {}, prevAx = this._axPrev, prevPos = this._posPrev;
        if (prevAx && prevPos) {
            var put = [], gone = [], q, d, best, dMax = 0;
            for (i = 0; i < this.N; i++) if (S.pos[i] !== prevPos[i]) {
                if (S.pos[i] >= 0) put.push(S.pos[i]);
                if (prevPos[i] >= 0) gone.push(prevPos[i]);
            }
            var lineD = function (a_, list) {   // khoảng cách theo hàng / cột tới gốc gần nhất trong list
                var bb = -1;
                for (var t = 0; t < list.length; t++) {
                    var o = list[t], dr = Math.abs(Math.floor(a_ / n) - Math.floor(o / n)), dc = Math.abs(a_ % n - o % n);
                    if (dr && dc) continue;
                    var dd = dr + dc;
                    if (bb < 0 || dd < bb) bb = dd;
                }
                return bb < 0 ? 0 : bb;
            };
            for (q = 0; q < n * n; q++) {
                if (ax[q] && !prevAx[q] && put.length) fxAdd[q] = lineD(q, put);
                if (!ax[q] && prevAx[q] && gone.length && !S.x[q] && occ[q] === undefined && !P.blocked[q] && prevPos.indexOf(q) < 0) { d = lineD(q, gone); fxDel[q] = d; dMax = Math.max(dMax, d); }
            }
            for (q in fxDel) fxDel[q] = dMax - fxDel[q];
        }
        var nAdd = 0;
        for (q in fxAdd) nAdd++;
        if (nAdd >= 2 && this.dyn) this.dyn.runAction(cc.sequence(cc.delayTime(0.1), cc.callFunc(function () { MNSound.play('mark', 0.75); })));
        this._axPrev = ax;
        this._posPrev = S.pos.slice();
        var mxPrev = this._mxPrev, mxGone = {};
        if (mxPrev) for (q in mxPrev) if (mxPrev[q] && !S.x[q] && occ[q] === undefined && !ax[q]) mxGone[q] = 1;
        if (this.rvL && !this._revealing && !this.done) { if (this.rvL.getParent()) this.rvL.removeFromParent(true); this.rvL = null; }
        this._mxPrev = {};
        for (q in S.x) if (S.x[q]) this._mxPrev[q] = 1;
        for (i = 0; i < n * n; i++) {
            var cell = this.cells[i];
            if (occ[i] !== undefined) {
                var who = occ[i], ch = P.chars[who];
                var picked = who === this.sel && this.mode === 'place';
                if (picked) {
                    // vòng tròn vàng ôm huy hiệu (Codex b_ring), thở nhẹ (anh 01/12: không ô vuông)
                    var rg = MNArt.sprite('b_ring', c * 0.97), rk = rg.getScale();
                    rg.setPosition(cell.x, cell.y);
                    this.dyn.addChild(rg, 1);
                    rg.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, rk * 1.05).easing(cc.easeSineInOut()), cc.scaleTo(0.6, rk).easing(cc.easeSineInOut()))));
                }
                // người đã đặt = huy hiệu TRÒN chân dung chibi trong vòng màu theo người + tag chữ nhỏ góc dưới trái (anh 01/12).
                // Node tạo 1 lần / người (nhãn tag là LabelTTF - tạo mỗi lần chạm làm khựng 0,1-0,5 s trên máy), sau đó chỉ dời chỗ.
                var tn = this._tokN[who];
                if (!tn) {
                    tn = this._tokN[who] = { tok: MNArt.sprite(MNArt.avatar(ch), c * 0.84), dl: MNArt.tag(ch.L, c * 0.34), at: -1, sw: false };
                    tn.tok._keep = tn.dl._keep = true;
                    this.dyn.addChild(tn.tok, 2);
                    this.dyn.addChild(tn.dl, 3);
                }
                tn.live = true;
                var tok = tn.tok, dl = tn.dl;
                if (tn.at !== i) {
                    tn.at = i;
                    tok.stopActionByTag(78); dl.stopActionByTag(78);
                    tok.setPosition(cell.x, cell.y);
                    dl.setPosition(cell.x - c * 0.3, cell.y - c * 0.3);
                }
                if (picked !== tn.sw) {        // đung đưa "sẵn sàng đổi chỗ" ±6 độ
                    tn.sw = picked;
                    tok.stopActionByTag(77);
                    tok.setRotation(0);
                    if (picked) {
                        var swA = cc.repeatForever(cc.sequence(cc.rotateTo(0.28, 6).easing(cc.easeSineInOut()), cc.rotateTo(0.28, -6).easing(cc.easeSineInOut())));
                        swA.setTag(77);
                        tok.runAction(swA);
                    }
                }
                tok.setOpacity(this._dg && this._dg.on && this._dg.k === who ? 90 : 255);     // đang kéo: chỗ cũ mờ
                if (cs[who] === 'bad' && !this._revealing) {
                    // xung đột: vòng bút ĐỎ (cùng nét màn lật bài) đứng yên quanh huy hiệu, không nhấp nháy (anh 01/12 "kiểu nhẹ")
                    var bad = MNArt.sprite('b_pen_r', c * 1.06);
                    bad.setOpacity(215);
                    bad.setRotation(-20 + (i * 37) % 40);
                    bad.setPosition(cell.x, cell.y);
                    bad._bad = true;
                    this.dyn.addChild(bad, 0);
                }
                if (i === this._popCell) this._flyIn(tn, cell, who);
                continue;
            }
            if (P.blocked[i]) continue;
            if (S.x[i] || ax[i]) {
                // anh 01/12 "ô bị loại vẫn là X, mờ khó nhìn": X TAY = dấu mực ĐỎ RƯỢU to đậm (b_mark_xr, 0,42 ô);
                // X TỰ ĐỘNG = X xám trung tính MẢNH, nhỏ (b_mark_xg, 0,32 ô, đục 70 %) - khác hẳn nhau, không nhầm.
                // Node bền theo ô: cùng loại thì giữ nguyên (không tạo lại), đổi loại mới thay.
                var red = !!S.x[i], xe = this._xN[i];
                if (xe && xe.red === red && xe.node.getParent() === this.dyn) { xe.live = true; continue; }
                if (xe) xe.node.removeFromParent(true);
                var mx = red ? this._xRed(c) : this._xGrey(c);
                mx.setPosition(cell.x, cell.y);
                mx._isX = true;
                mx._keep = true;
                this.dyn.addChild(mx, 1);
                this._xN[i] = { node: mx, red: red, live: true };
                if (!red && fxAdd[i] !== undefined) this._xIn(mx, fxAdd[i], null);
                else if (red && mxPrev && !mxPrev[i]) this._xIn(mx, 0, cell);        // X tay vừa đánh: đóng dấu + toé mực
            } else if (mxGone[i]) {
                // X tay vừa bỏ: thu lại + mờ, ngắn
                var gm = this._xRed(c);
                gm.setPosition(cell.x, cell.y);
                gm._ghost = true;
                this.dyn.addChild(gm, 1);
                gm.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.14, gm.getScale() * 0.4).easing(cc.easeSineIn()), cc.fadeOut(0.14)), cc.removeSelf()));
            } else if (fxDel[i] !== undefined) {
                // X tự động vừa mất (bỏ người / undo): bóng X thu lại từ XA về GẦN người rồi biến mất
                var gx_ = this._xGrey(c);
                gx_.setPosition(cell.x, cell.y);
                gx_._ghost = true;
                this.dyn.addChild(gx_, 1);
                this._xOut(gx_, fxDel[i]);
            }
        }
        for (k in this._tokN) {
            var tq = this._tokN[k];
            if (!tq.live) { tq.tok.removeFromParent(true); tq.dl.removeFromParent(true); delete this._tokN[k]; }
            else tq.live = false;
        }
        for (k in this._xN) {
            var xq = this._xN[k];
            if (!xq.live) { xq.node.removeFromParent(true); delete this._xN[k]; }
            else xq.live = false;
        }
        if (this._hintCell !== undefined && this._hintCell >= 0) {
            // anh 01/12: đích là NGƯỜI -> vòng tròn sáng ôm huy hiệu (b_ring nhuộm vàng chanh), nằm DƯỚI huy hiệu + tag chữ cái
            // (tag luôn đọc rõ); đích là ô trống -> khung ô bo mềm b_glow
            var hc = this.cells[this._hintCell], onWho = occ[this._hintCell] !== undefined, hg;
            if (onWho) {
                hg = MNArt.sprite('b_ring', c * 1.02);
                hg.setColor(cc.color(255, 246, 150));
                hg._hintRing = true;
                this.dyn.addChild(hg, 0);
                var hk = hg.getScale();
                hg.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, hk * 1.06).easing(cc.easeSineInOut()), cc.scaleTo(0.5, hk).easing(cc.easeSineInOut()))));
            } else {
                hg = MNArt.sprite('b_glow', c * 1.04);
                this.dyn.addChild(hg, 5);
                hg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 255))));
            }
            hg.setPosition(hc.x, hc.y);
        }
        for (i = 0; i < this.cards.length; i++) {
            var cd = this.cards[i], placed = S.pos[i] >= 0, sel = i === this.sel, bd = cs[i] === 'bad';
            cd.bgS.setVisible(sel);
            cd.bgN.setVisible(!sel && !placed);
            cd.bgD.setVisible(!sel && placed);
            if (cd.crs) {      // lời khai sai: X đỏ tròn ở góc chân dung (thay tick)
                if (bd && !cd.crs.isVisible()) MNUi.Fx.popIn(cd.crs, 0, undefined, 0.5);
                cd.crs.setVisible(bd);
            }
            // tick tròn góc = lời khai ĐÃ THOẢ (cảm giác chơi 3; trước là "đã đặt"); chân dung mờ khi đã đặt, đang chọn thì vẫn rõ
            var okNow = placed && cs[i] === 'ok';
            if (cd.tick) {
                if (okNow && !cd.tick.isVisible() && this._cardsSeen && !this._revealing && !this.done) this._tickFx(cd);
                cd.tick.setVisible(okNow);
            }
            if (cd.por) cd.por.setOpacity(placed && !sel ? 140 : 255);
        }
        this._cardsSeen = true;
        if (this.progLb) {
            var nP = 0;
            for (i = 0; i < this.N; i++) if (S.pos[i] >= 0) nP++;
            if (this._progN !== nP) {      // nhãn viền = nhiều bản chồng: đổi số thì dựng lại nhãn (chỉ khi số đổi)
                var o0 = this.progLb, par = o0.getParent(), pg2 = MNArt.label(nP + ' / ' + this.N, 40, MNArt.C.cream, { font: 'black', outline: MNArt.C.shadow });
                pg2.setScale(o0.getScaleX());
                pg2.setPosition(o0.getPositionX(), o0.getPositionY());
                pg2.setVisible(o0.isVisible());
                if (par) { par.addChild(pg2, 21); o0.removeFromParent(true); }
                if (this.ribN) this.ribN[2] = pg2;
                this.progLb = pg2;
                if (this._progN !== undefined && nP > this._progN) MNUi.Fx.popIn(pg2, 0, undefined, 0.8);
                this._progN = nP;
            }
        }
        var all = this.allPlaced();
        if (all && this._allSeen === false && !this.done && !this._revealing) this._readyFx();
        this._allSeen = all;
        this.bSubmit.node.setVisible(all);
        this.bSubmit.on = all;
        this.subOff.setVisible(!all);
        this.subOffLb.setVisible(!all);
        this.bUndo.node.setOpacity(this.undo.length ? 255 : 150);
        this._popCell = -1;
    },

    /**
     * X hiện kiểu "đóng dấu" (anh 01/12): trễ 35 ms mỗi ô theo khoảng cách (X tự động lan gần -> xa), scale 0 -> 1,25 -> 1,
     * xoay -12 -> 0 độ, lúc chạm ô toé 5 hạt mực (x_ink*, Codex) + 1 bụi than (x_dust*), kèm tiếng "tách" (mark, có khoảng nghỉ).
     */
    // cỡ X tay / X tự động (phần ô). X xám nhuộm 0,62 + đục 92 %: soát 9 sàn NEAREST 3x - xám 70 % chìm hẳn trên đá / cẩm thạch
    XM: 0.47, XA: 0.32, XA_OP: 235, XA_MUL: 158,          // XM tính cả viền kem dày (ảnh 596 px, X 534 px = 0,42 ô)
    /** X tay: dấu đỏ rượu + bóng tối mềm dưới (tách khỏi thảm đỏ). Mờ dần cả bóng (cascade). */
    _xRed: function (c) {
        var mx = MNArt.sprite('b_mark_xr', c * this.XM), cs = mx.getContentSize();
        mx.setCascadeOpacityEnabled(true);
        var sh = MNArt.sprite('b_mark_xr', cs.width * 1.08);
        sh.setColor(cc.color(0, 0, 0));
        sh.setOpacity(130);
        sh.setPosition(cs.width / 2 + cs.width * 0.02, cs.height / 2 - cs.height * 0.035);
        mx.addChild(sh, -1);
        return mx;
    },
    _xGrey: function (c) {
        var mx = MNArt.sprite('b_mark_xg', c * this.XA);
        mx.setColor(cc.color(this.XA_MUL, this.XA_MUL, this.XA_MUL));
        mx._op = this.XA_OP;
        mx.setOpacity(this.XA_OP);
        return mx;
    },

    _xIn: function (mx, d, cell) {
        var s0 = mx.getScale(), self = this, c = this.cell, dl = 0.035 * d;
        mx.setScale(0.01);
        mx.setRotation(-12);
        mx.setOpacity(0);
        mx.runAction(cc.sequence(cc.delayTime(dl), cc.spawn(cc.fadeTo(0.06, mx._op || 255), cc.rotateTo(0.16, 0).easing(cc.easeSineOut()),
            cc.sequence(cc.scaleTo(0.11, s0 * 1.25).easing(cc.easeSineOut()), cc.scaleTo(0.16, s0).easing(cc.easeBackOut())))));
        if (!cell) return;
        var host = this.dyn, x = cell.x, y = cell.y, seed = (cell.r * 7 + cell.c * 13) % 6;
        host.runAction(cc.sequence(cc.delayTime(dl + 0.09), cc.callFunc(function () {
            if (!self.dyn || self.dyn !== host) return;
            var du = MNArt.sprite(['x_dust1', 'x_dust2', 'x_dust3'][seed % 3], c * 0.5);
            var k0 = du.getScale();
            du.setPosition(x, y); du.setScale(k0 * 0.5); du.setOpacity(150);
            host.addChild(du, 0);
            du._ghost = true;
            du.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.32, k0 * 1.1).easing(cc.easeSineOut()), cc.fadeOut(0.32)), cc.removeSelf()));
            for (var j = 0; j < 5; j++) {
                var a = (seed * 0.9 + j * 1.2566) % (Math.PI * 2), r0 = c * (0.2 + 0.03 * ((j + seed) % 3)), r1 = c * (0.36 + 0.05 * ((j * 2 + seed) % 3));
                var pz = MNArt.sprite(['x_ink1', 'x_ink2', 'x_ink3', 'x_ink4', 'x_ink5', 'x_ink6'][(j + seed) % 6], c * (0.09 + 0.02 * (j % 2)));
                var k1 = pz.getScale();
                pz.setPosition(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
                pz.setRotation((j * 67 + seed * 31) % 360);
                pz.setScale(k1 * 0.4);
                pz._ghost = true;
                host.addChild(pz, 1);
                pz.runAction(cc.sequence(cc.spawn(cc.moveTo(0.26, cc.p(x + Math.cos(a) * r1, y + Math.sin(a) * r1)).easing(cc.easeSineOut()),
                    cc.scaleTo(0.1, k1), cc.sequence(cc.delayTime(0.14), cc.fadeOut(0.16))), cc.removeSelf()));
            }
            if (!self._xSndT || Date.now() - self._xSndT > 70) { self._xSndT = Date.now(); MNSound.play('mark'); }
        })));
    },

    /** X mất: trễ theo thứ tự xa -> gần, thu 1 -> 0,3 + mờ rồi gỡ. */
    _xOut: function (mx, d) {
        var s0 = mx.getScale();
        mx.runAction(cc.sequence(cc.delayTime(0.035 * d), cc.spawn(cc.scaleTo(0.18, s0 * 0.3).easing(cc.easeBackIn()), cc.fadeOut(0.18)), cc.removeSelf()));
    },

    /** Số dấu X đang hiện (bỏ bóng X đang biến mất) - harness so với trạng thái logic. */
    xShown: function () {
        var k = this.dyn.getChildren(), m = 0;
        for (var i = 0; i < k.length; i++) if (k[i]._isX) m++;
        return m;
    },

    /** Số dấu X theo logic: (X tay ∪ X tự động) trừ ô có người / ô chặn. */
    xLogic: function () {
        var P = this.P, n = P.n, S = this.state, ax = {}, occ = {}, i, k, m = 0;
        for (i = 0; i < this.N; i++) if (S.pos[i] >= 0) occ[S.pos[i]] = 1;
        if (MNSave.get().set.autoX) for (i = 0; i < this.N; i++) if (S.pos[i] >= 0) {
            var r = Math.floor(S.pos[i] / n), cl = S.pos[i] % n;
            for (k = 0; k < n; k++) { ax[r * n + k] = 1; ax[k * n + cl] = 1; }
        }
        for (i = 0; i < n * n; i++) if ((S.x[i] || ax[i]) && !occ[i] && !P.blocked[i]) m++;
        return m;
    },

    allPlaced: function () {
        for (var i = 0; i < this.N; i++) if (this.state.pos[i] < 0) return false;
        return true;
    },

    /**
     * Chữ ảnh làm CON của nút n: g = [dx, dy, rộng EN, cao thân chữ EN] (đơn vị khay đã co) so với tâm nút; bản VI cùng cao thân
     * chữ (dấu thò ra ngoài), tâm thân chữ ở đúng chỗ EN, hẹp lại nếu quá maxW. Trả sprite (subOff dùng làm "nhãn" để ẩn / hiện).
     */
    // thân chữ HOA (px ảnh, từ trên): [trên, dưới] - đo alpha (bản VI có dấu nên ảnh cao hơn thân chữ)
    TXCAP: { b_tx_submit: [5, 72], b_tx_undo: [3, 35], b_tx_submit_vi: [27, 109], b_tx_undo_vi: [26, 85] },
    _txImg: function (n, name, g, maxW) {
        var sp = MNArt.sprite(name), cs = sp.getContentSize(), key = MNText.lang() === 'vi' ? name + '_vi' : name;
        var cap = this.TXCAP[key] || [0, cs.height], k = Math.min(g[3] / (cap[1] - cap[0]), maxW / cs.width);
        var ns = n._bs || [n.getScaleX(), n.getScaleY()], ncs = n.getContentSize(), dy = ((cap[0] + cap[1]) / 2 - cs.height / 2) * k;
        sp.setScale(k / ns[0], k / ns[1]);
        sp.setPosition(ncs.width / 2 + g[0] / ns[0], ncs.height / 2 + (g[1] + dy) / ns[1]);
        n.addChild(sp, 3);
        return sp;
    },

    /** Hệ số co đều khay PA1 (1 = đúng cỡ mockup): đủ chỗ cho bàn rộng FwMax + 1,5 hàng thẻ C (chế độ cuộn), sàn 0,8. */
    _trayScale: function (TY) {
        var L = this.LO, P = this.P, R = Math.ceil(P.chars.length / 2), cw = L.cardW, FwMax = Math.min(L.frameMax, this.W - 2 * L.sideM);
        var B = this.B, room = function (th, tight) { return TY - L.frameTop - (B + (tight ? 8 : 16) + th + L.gapTool * (tight ? 0.4 : 1)); };
        var a1 = room(L.tray[2], false), gr = L.gapRib + L.gapCards, i;
        for (i = 0; i < this.CARD.length; i++) if (a1 - gr - R * (cw / this.CARD[i].ar + L.cardGap) >= FwMax) return 1;
        var chC = cw / this.CARD[2].ar, need = FwMax + gr * 0.7 + Math.min(R, L.minRows) * (chC + L.cardGap) + 10;
        if (a1 >= need) return 1;
        var a2 = room(L.tray[2], true);
        return Math.max(0.8, Math.min(0.999, (L.tray[2] - (need - a2)) / L.tray[2]));
    },

    /** L.tk nhân hệ số co (dx, dy, rộng, cao, cỡ chữ). */
    _tkScaled: function (k) {
        var t = this.LO.tk, o = {}, key, j;
        for (key in t) if (t.hasOwnProperty(key)) { o[key] = []; for (j = 0; j < t[key].length; j++) o[key].push(t[key][j] * k); }
        return o;
    },

    /** Lượt riêng của vụ còn lại (cheat +5 / = 0 chỉnh hBonus, không đụng hUsed - sao chấm theo hUsed). */
    caseHints: function () { return Math.max(0, MNSave.FREE_HINTS + (this.hBonus || 0) - this.hCase); },
    /** Kho chung (gợi ý thưởng + kho hồi theo giờ); lỗi lõi -> coi như rỗng. */
    _pool: function () {
        try { return MNProgress.hintPool(); } catch (e) { MNDiag.error('hint pool', e); return { n: 0, bonus: 0, max: 3, next: 0, regen: 1 }; }
    },
    /** Tổng gợi ý còn dùng được = số trên bóng đèn: lượt riêng của vụ + gợi ý thưởng + kho hồi. */
    hintsLeft: function () { var p = this._pool(); return this.caseHints() + p.bonus + p.n; },
    /** Trừ 1 lượt theo thứ tự lượt vụ -> thưởng -> kho. Trả nguồn ('case' | 'pool') hoặc null (hết: xem video). */
    _payHint: function () {
        if (this.caseHints() > 0) { this.hCase++; return 'case'; }
        var ok = false;
        try { ok = MNProgress.takePoolHint(); } catch (e) { MNDiag.error('hint take', e); }
        return ok ? 'pool' : null;
    },

    _badge: function () {
        var left = this.hintsLeft();
        var inf = MNSave.get().cheat.hint;
        var ad = !inf && left <= 0;                     // hết lượt: pill ▶ AD thay huy hiệu số (PA1)
        if (this.badgeLb._lb) this.badgeLb._lb.setString(inf ? '+' : String(left));
        else if (this.badgeLb.setString) this.badgeLb.setString(inf ? '+' : String(left));
        MNArt.fit(this.badgeLb, 52 * (this.trayS || 1));
        this.badge.setVisible(!ad);
        this.badgeLb.setVisible(!ad);
        if (this.adPill) this.adPill.setVisible(ad);
        // vòng hồi + giờ tới lượt kế: chỉ khi kho chưa đầy (vụ hướng dẫn / cheat vô hạn: ẩn)
        if (this.hRing) {
            var pl = this._pool(), on = !inf && !this.tutorial && pl.n < pl.max && pl.next > 0;
            this.hRing.setVisible(on); this.hRingG.setVisible(on); this.hPill.setVisible(on); this.hPillLb.setVisible(on);
            if (on) {
                var pc = Math.max(0, Math.min(100, 100 * (1 - pl.next / pl.regen)));
                if (this.hRing.setPercentage) this.hRing.setPercentage(pc);
                var s = Math.ceil(pl.next / 1000), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
                var str = hh + ':' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
                if (this.hPillLb._lb) this.hPillLb._lb.setString(str);
                MNArt.fit(this.hPillLb, MNArt.w(this.hPill) * 0.74);
            }
        }
    },

    // ================================================================ thao tác
    setMode: function (m) {
        this.mode = m;
        this.refresh();
    },

    /** Chạm thẻ: chọn người; chạm lại thẻ đang chọn = thôi chọn (chạm ô trống lúc đó = đánh X). */
    select: function (i) {
        this.mode = 'place';
        this.sel = this.sel === i ? -1 : i;
        this._roomGlow(this.sel);
        this.refresh();
    },

    _push: function () {
        var S = this.state;
        this.undo.push(JSON.stringify(S));
        if (this.undo.length > 120) this.undo.shift();
    },

    doUndo: function () {
        if (!this.undo.length) return;
        var old = this.state.pos;
        this.state = JSON.parse(this.undo.pop());
        // chọn lại đúng người vừa bị hoàn tác (soát cảm giác chơi 02/12: trước giữ người KẾ -> chạm tiếp đặt nhầm người)
        for (var j = 0; j < this.N; j++) if (old[j] !== this.state.pos[j]) { this.sel = j; break; }
        this._hintCell = -1;
        this._save();
        this.refresh();
    },

    /**
     * Lý do ô i KHÔNG đặt được người k (anh 01/12): null = đặt được | {k: 'obj'} đồ chặn | {k: 'x'} X tay |
     * {k: 'row' | 'col', who} X tự động vì người khác đã ở hàng / cột đó (người k tự chiếm hàng mình thì vẫn dời trong hàng được).
     */
    whyNot: function (i, k, ignoreX) {
        var P = this.P, n = P.n, S = this.state;
        if (P.blocked[i]) return { k: 'obj' };
        if (S.x[i] && !ignoreX) return { k: 'x' };
        if (MNSave.get().set.autoX) {
            for (var j = 0; j < this.N; j++) {
                if (j === k || S.pos[j] < 0) continue;
                if (Math.floor(S.pos[j] / n) === Math.floor(i / n)) return { k: 'row', who: j };
                if (S.pos[j] % n === i % n) return { k: 'col', who: j };
            }
        }
        return null;
    },

    /** Không đặt được: ô rung + X loé đỏ + dải nhắc lý do. */
    _refuse: function (i, why) {
        var c = this.cells[i], T = MNText.T, msg;
        if (why.k === 'obj') msg = T.noObj;
        else if (why.k === 'x') msg = T.noX;
        else msg = MNText.fmt(why.k === 'row' ? T.noRow : T.noCol, MNText.who(this.P.chars[why.who].name));
        MNSound.play('wrong');
        this._buzz(40);
        var fl = MNArt.sprite('b_mark_xr', this.cell * 0.46);
        fl.setColor(cc.color(255, 60, 50));
        fl.setPosition(c.x, c.y);
        fl._ghost = true;
        this.dyn.addChild(fl, 6);
        var x0 = c.x;
        fl.runAction(cc.sequence(cc.moveTo(0.04, cc.p(x0 - 8, c.y)), cc.moveTo(0.06, cc.p(x0 + 8, c.y)), cc.moveTo(0.05, cc.p(x0 - 5, c.y)),
            cc.moveTo(0.05, cc.p(x0, c.y)), cc.delayTime(0.25), cc.fadeOut(0.25), cc.removeSelf()));
        MNPopups.nudge(this, msg);
        this._refused = { i: i, t: Date.now() };
    },

    /**
     * Chạm ô i (UX anh 01/12, bỏ nút X / tẩy): ô có người -> chọn người đó (huy hiệu đung đưa), chạm lại -> nhấc khỏi bàn;
     * ô trống + đang chọn người -> đặt / dời người đó (ô bị loại thì từ chối + nhắc lý do; chạm lại ô X tay vừa bị từ chối = bỏ X);
     * ô trống + không chọn ai -> bật / tắt X tay. (Ghi chú giữ lâu đã bỏ - anh 01/12.)
     */
    tapCell: function (i) {
        var P = this.P, S = this.state, k, who = -1;
        for (k = 0; k < this.N; k++) if (S.pos[k] === i) who = k;
        this._hintCell = -1;
        if (who >= 0) {
            if (who === this.sel) { this._push(); S.pos[who] = -1; this.sel = -1; MNSound.play('erase'); }
            else { this.sel = who; MNSound.play('select'); this.refresh(); return; }
        } else if (this.sel >= 0) {
            var why = this.whyNot(i, this.sel, true);
            if (why) { this._refuse(i, why); return; }
            else {
                var k0 = this.sel;
                this._push();
                delete S.x[i];          // ô X tay: đặt luôn, X tự bỏ (anh 01/12)
                S.pos[k0] = i;
                this._placeSnd();
                this._pop(i, k0);
                this.sel = this._nextFree(k0);      // tự chọn người kế (hết người = thôi chọn)
                this._roomGlow(this.sel);
            }
        } else {
            if (P.blocked[i]) { this._refuse(i, { k: 'obj' }); return; }
            this._push();
            if (S.x[i]) delete S.x[i]; else { S.x[i] = 1; this._prog('onX'); }
        }
        this._save();
        this.refresh();
    },

    /** Kéo thả xong: người k thả vào ô i (i < 0 = thả ngoài bàn -> nhấc khỏi bàn). */
    dropTo: function (k, i) {
        var S = this.state;
        this._hintCell = -1;
        if (i < 0) {
            if (S.pos[k] < 0) return;
            this._push(); S.pos[k] = -1; MNSound.play('erase');
        } else {
            if (S.pos[k] === i) return;
            for (var j = 0; j < this.N; j++) if (S.pos[j] === i) { this.sel = j; this.refresh(); return; }   // ô có người khác: không đè
            var why = this.whyNot(i, k, true);
            if (why) { this._refuse(i, why); return; }
            var wasOff = S.pos[k] < 0;
            this._push(); delete S.x[i]; S.pos[k] = i; this._placeSnd(); this._pop(i);
            if (wasOff) { this.sel = this._nextFree(k); this._roomGlow(this.sel); this._save(); this.refresh(); return; }
        }
        this.sel = -1;
        this._save();
        this.refresh();
    },

    /** Phản hồi chạm TỨC THÌ (cảm giác chơi 2): ô sáng mềm ngay lúc ngón chạm xuống, tắt 0,15 s (nằm ở view - refresh không gỡ). */
    _pressFx: function (i) {
        if (i < 0 || !this.cells || !this.view) return;
        var cl = this.cells[i], g = MNArt.sprite('b_glow', this.cell * 1.02);
        g.setPosition(cl.x, cl.y);
        g.setOpacity(170);
        this.view.addChild(g, 19);
        g.runAction(cc.sequence(cc.fadeOut(0.15), cc.removeSelf()));
    },

    /** Lời khai vừa thoả: tick ĐÓNG TEM (1,9 -> 1, 0,2 s) + loé sao vàng sau tick (Codex fx_burst) + "ting" cao. */
    _tickFx: function (cd) {
        var t = cd.tick, b = t._bs || [t.getScaleX(), t.getScaleY()];
        t._bs = b;
        t.stopActionByTag(79);
        t.setScale(b[0] * 1.9, b[1] * 1.9);
        var a = cc.scaleTo(0.2, b[0], b[1]).easing(cc.easeBackOut());
        a.setTag(79);
        t.runAction(a);
        var w = t.getContentSize().width * b[0];
        this._fxOnce(t.getParent(), 'fx_burst', t.getPositionX(), t.getPositionY(), w * 2.3, 0.4, 1.1, 0.3, 3, 255, 0.08);
        MNSound.play('coin', 1.45);
    },

    /** Đủ người: NỘP bung + vòng sáng + lấp lánh + tiếng "sẵn sàng" (thở do nút vàng tự có). */
    _readyFx: function () {
        var n = this.bSubmit.node, b = n._bs || [n.getScaleX(), n.getScaleY()];
        n._bs = b;
        n.stopActionByTag(77);
        n.setScale(b[0] * 0.8, b[1] * 0.8);
        var a = cc.scaleTo(0.25, b[0], b[1]).easing(cc.easeBackOut());
        a.setTag(77);
        n.runAction(a);
        var p = n.getParent(), x = n.getPositionX(), y = n.getPositionY(), w = n.getContentSize().width * b[0];
        this._fxOnce(p, 'fx_ring', x, y, w * 0.9, 0.5, 1.25, 0.36, 30, 220, 0.05);
        MNUi.Fx.sparkle(p, x, y, w * 0.42, 5, 31, 0.08);
        MNSound.play('coin', 1.2);
    },

    /** Tiếng đặt người cao dần theo số người đã đặt (cảm giác tiến tới đích), 1,0 -> ~1,3. */
    _placeSnd: function () {
        var m = 0;
        for (var j = 0; j < this.N; j++) if (this.state.pos[j] >= 0) m++;
        MNSound.play('place', 1 + 0.3 * Math.max(0, m - 1) / Math.max(1, this.N - 1));
        this._buzz(12);
    },

    _buzz: function (ms) { MNSound.vibrate(ms); },

    /** Hiệu ứng một lần (Codex, nền trong suốt) trên node host: to dần k0 -> k1 lần cỡ w, mờ dần trong dur giây, cộng sáng; không chặn chạm. */
    _fxOnce: function (host, name, x, y, w, k0, k1, dur, z, op, delay) {
        var f = MNArt.sprite(name, w), s = f.getScale();
        f.setPosition(x, y);
        f.setScale(s * k0);
        f.setOpacity(0);
        f._ghost = true;
        if (f.setBlendFunc) f.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        host.addChild(f, z);
        f.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.04, op || 255),
            cc.spawn(cc.scaleTo(dur, s * k1).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(dur * 0.35), cc.fadeOut(dur * 0.65))), cc.removeSelf()));
        return f;
    },

    /** Ô vừa đặt người: lấp lánh (token bung ở refresh). */
    _pop: function (i, k) {
        var cl = this.cells[i];
        this._popCell = i;
        this._popFrom = null;
        // đặt bằng chạm thẻ -> ô: huy hiệu BAY từ chân dung trên thẻ vào ô (thẻ đang hiện trong vùng cuộn)
        var cd = k !== undefined && this.cards ? this.cards[k] : null;
        if (cd && cd.node.isVisible()) {
            var cy = cd.y0 + (this.scr ? this.scr.off : 0);
            if (!this.scr || (cy < this.scr.top && cy > this.scr.bot)) this._popFrom = { x: cd.x - cd.w * 0.32, y: cy };
        }
        MNUi.Fx.sparkle(this.view, cl.x, cl.y, this.cell * 0.5, 5, 40);
        // huy hiệu đáp xuống ô: vòng bụi vàng toả ra (0,32 s) - trễ bằng nhịp bay vào
        this._fxOnce(this.view, 'fx_puff', cl.x, cl.y, this.cell * 1.1, 0.55, 1.15, 0.32, 18, 230, this._popFrom ? 0.17 : 0.03);
    },

    /** Huy hiệu vào ô: bay từ thẻ (0,2 s, không chặn chạm) hoặc nảy tại chỗ (kéo thả / undo). Hành động gắn tag 78. */
    _flyIn: function (tn, cell, who) {
        var c = this.cell, tok = tn.tok, dl = tn.dl;
        if (tn.bs === undefined) { tn.bs = tok.getScaleX(); tn.bd = dl.getScaleX(); }
        tok.stopActionByTag(78); dl.stopActionByTag(78);
        var f = this._popFrom, T = 0.2, a, b;
        if (f) {
            tok.setPosition(f.x, f.y); tok.setScale(tn.bs * 0.75);
            dl.setPosition(f.x - c * 0.3, f.y - c * 0.3); dl.setScale(tn.bd * 0.75);
            a = cc.spawn(cc.moveTo(T, cc.p(cell.x, cell.y)).easing(cc.easeSineOut()), cc.scaleTo(T, tn.bs).easing(cc.easeBackOut()));
            b = cc.spawn(cc.moveTo(T, cc.p(cell.x - c * 0.3, cell.y - c * 0.3)).easing(cc.easeSineOut()), cc.scaleTo(T, tn.bd).easing(cc.easeBackOut()));
        } else {
            tok.setScale(tn.bs * 0.6); dl.setScale(tn.bd * 0.6);
            a = cc.scaleTo(0.18, tn.bs).easing(cc.easeBackOut());
            b = cc.scaleTo(0.18, tn.bd).easing(cc.easeBackOut());
        }
        a.setTag(78); b.setTag(78);
        tok.runAction(a); dl.runAction(b);
        this._popFrom = null;
    },

    _save: function () {
        if (this.done || this.tutorial) return;
        MNSave.setCur(this.lv, this.idx, { pos: this.state.pos.slice(), x: this.state.x, t: Math.floor(this.sec), h: this.hUsed, hc: this.hCase, w: this.wrongN, sig: this.sig });
        MNSave.flush();
    },

    _tick: function () {
        if (!this.done) this._badge();
        if (this.done || this.pops.length) return;
        this.sec++;
        if (this.sec % 10 === 0) this._save();
    },

    // ---------------------------------------------------------------- gợi ý
    useHint: function () {
        if (this.done) return;
        var self = this;
        if (this.tutorial || MNSave.get().cheat.hint) { this._doHint(false); return; }
        if (this.hintsLeft() > 0) { this._doHint(true); return; }
        MNAds.rewarded('hint', function (ok) {
            if (ok) self._doHint(false);
            else MNPopups.toast(self, MNText.T.noVideo);
        });
    },

    /**
     * Gợi ý: người đặt sai -> chỉ ra; không thì MNSolver.hintStep tìm người suy ra được kế tiếp (mẹo bậc thấp nhất) rồi đặt giúp,
     * câu giải thích theo mẹo (ô duy nhất / loại hàng-cột / phòng / cặp-khoá nhóm / giả định). Tên người in đậm màu người,
     * tên phòng in đậm; dải gợi ý không che ô đích, huy hiệu, thẻ người được nhắc (MNPopups.hintCard).
     */
    _doHint: function (pay) {
        var P = this.P, S = this.state, T = MNText.T, i, txt, cell = -1, cols = [], who = [], pick = -1;
        var nm = function (k) { return MNText.who(P.chars[k].name); }, col = function (k) { return MNArt.whoCol(P.chars[k].L); };
        for (i = 0; i < this.N; i++) {
            if (S.pos[i] >= 0 && S.pos[i] !== P.sol[i]) {
                cell = S.pos[i];
                txt = MNText.fmt(T.hintWrong, nm(i));
                cols = [col(i)]; who = [i];
                this.sel = i;
                break;
            }
        }
        if (cell < 0) {
            var fixed = [], h = null;
            for (i = 0; i < this.N; i++) fixed.push(S.pos[i] >= 0 ? S.pos[i] : -1);
            try { h = MNSolver.hintStep(P, fixed); } catch (e) { MNDiag.error('hint step', e); }
            if (h && h.cell === P.sol[h.who]) pick = h.who;
            if (pick < 0) { h = null; for (i = 0; i < this.N; i++) if (S.pos[i] < 0) { pick = i; break; } }
            if (pick < 0) { MNPopups.hintCard(this, T.hintNone, [], { who: [] }); return; }
            this._push();
            S.pos[pick] = P.sol[pick];
            delete S.x[P.sol[pick]];
            cell = P.sol[pick];
            this.sel = pick;
            var room = MNText.room(P.rooms[P.roomOf[cell]].name), y = h ? h.why || {} : { k: 'clue' };
            cols = [col(pick), null]; who = [pick];
            if (y.k === 'fix') txt = MNText.fmt(T.hFix, nm(pick), room);
            else if (y.k === 'line') txt = MNText.fmt(T.hLine, nm(pick), room, y.axis ? T.hCol : T.hRow);
            else if (y.k === 'pair' || y.k === 'rect') {
                var q = y.k === 'pair' ? (y.who === pick ? y.other : y.who) : y.who;
                if (q === pick || q === undefined) txt = MNText.fmt(T.hClue, nm(pick), room);
                else { txt = MNText.fmt(y.k === 'pair' ? T.hPair : T.hRect, nm(pick), room, nm(q)); cols.push(col(q)); who.push(q); }
            } else if (y.k === 'room') txt = MNText.fmt(T.hRoom, nm(pick), room);
            else if (y.k === 'lock' && y.grp && y.grp.length > 1) {
                var g = y.grp, list = '';
                for (i = 0; i < g.length; i++) {
                    list += (i ? (i === g.length - 1 ? T.hAnd : ', ') : '') + '*' + nm(g[i]) + '*';
                    cols.push(col(g[i])); who.push(g[i]);
                }
                txt = MNText.fmt(T.hLock, nm(pick), room, list, y.axis ? T.hCols : T.hRows);
            } else if (y.k === 'try') txt = MNText.fmt(T.hTry, nm(pick), room);
            else txt = MNText.fmt(T.hClue, nm(pick), room);
            this._hintKind = h ? (h.why ? h.why.k : 'clue') + h.tier : 'first';
            MNSound.play('place');
        }
        // trừ lượt chỉ khi gợi ý thật sự hiện (hết người để gợi ý thì không mất lượt); video / vụ hướng dẫn / cheat: không trừ
        var src = 'rewarded';
        if (this.tutorial) src = 'tutorial';
        if (pay) src = this._payHint();
        if (!MNSave.get().cheat.hint) this.hUsed++;     // cheat: gợi ý không trừ lượt
        this._prog('onHint');
        this._hintCell = cell;
        this._badge();
        this._save();
        this.refresh();
        this._hintSweep(cell, pick >= 0 && S.pos[pick] === cell ? pick : -1);
        MNPopups.hintCard(this, txt, cols, { who: who, cell: cell });
        MNDiag.send('mn_hint', this.lv + '_' + this.idx + ' ' + this.hUsed + ' ' + src);
    },

    /**
     * Gợi ý (cảm giác chơi 02/12): kính lúp ld_glass lướt từ nút bóng đèn tới ô (0,3 s), tới nơi loé sáng (Codex fx_glint +
     * vòng fx_ring); người gợi ý (k >= 0) hiện lúc kính tới. Không chặn chạm (node view, _ghost).
     */
    _hintSweep: function (cell, k) {
        var V = this.view, cl = this.cells[cell], c = this.cell, self = this;
        if (!V || !cl) return;
        var hb = this.hintBtn && this.hintBtn.node, p0 = hb ? hb.getParent().convertToWorldSpace(hb.getPosition()) : null;
        p0 = p0 ? V.convertToNodeSpace(p0) : cc.p(cl.x, cl.y - c * 3);
        var g = MNArt.sprite('ld_glass', c * 1.05), gs = g.getScale(), off = cc.p(c * 0.22, c * 0.22);
        g.setPosition(p0);
        g.setScale(gs * 0.6);
        g.setRotation(-25);
        g._ghost = true;
        V.addChild(g, 26);
        g.runAction(cc.sequence(cc.spawn(cc.moveTo(0.3, cc.p(cl.x + off.x, cl.y + off.y)).easing(cc.easeSineInOut()), cc.scaleTo(0.3, gs).easing(cc.easeSineOut()),
            cc.rotateTo(0.3, 0)), cc.callFunc(function () {
                self._fxOnce(V, 'fx_glint', cl.x, cl.y, c * 1.4, 0.6, 1.1, 0.32, 27, 255);
                self._fxOnce(V, 'fx_ring', cl.x, cl.y, c * 1.1, 0.45, 1.2, 0.3, 18, 200);
                MNSound.play('coin', 1.3);
            }), cc.delayTime(0.12), cc.spawn(cc.fadeOut(0.16), cc.scaleTo(0.16, gs * 1.15)), cc.removeSelf()));
        var tn = k >= 0 && this._tokN ? this._tokN[k] : null;
        if (tn) {
            tn.tok.setOpacity(0); tn.dl.setOpacity(0);
            var bs = tn.tok.getScaleX(), bd = tn.dl.getScaleX();
            tn.tok.setScale(bs * 0.5); tn.dl.setScale(bd * 0.5);
            tn.tok.runAction(cc.sequence(cc.delayTime(0.3), cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.2, bs).easing(cc.easeBackOut()))));
            tn.dl.runAction(cc.sequence(cc.delayTime(0.3), cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.2, bd).easing(cc.easeBackOut()))));
        }
    },

    /** Ghi tiến độ giữ chân (MNProgress, lõi không giao diện) - lỗi ở đây không được làm hỏng ván. */
    _prog: function (fn, o) {
        try { if (typeof MNProgress !== 'undefined') return MNProgress[fn](o); } catch (e) { MNDiag.error('progress ' + fn, e); }
        return null;
    },

    // ---------------------------------------------------------------- nộp
    submit: function () {
        if (this.done) return;
        if (!this.allPlaced()) { MNUi.Fx.shake(this.subOff); MNPopups.toast(this, MNText.T.needAll); return; }
        var P = this.P, S = this.state, ok = 0, i, res = [];
        for (i = 0; i < this.N; i++) { var g = S.pos[i] === P.sol[i]; res.push(g); if (g) ok++; }
        var self = this, win = ok === this.N || MNRules.verify(P, S.pos);
        if (win) {
            this.done = true;
            for (i = 0; i < this.N; i++) res[i] = true;                    // lời giải khác nhưng hợp lệ: mọi người đều đúng
            var first = this.tutorial ? false : this.event ? MNProgress.eventSolve(this.idx) : this.daily ? MNProgress.dailyFirst(this.lv, this.idx) : MNSave.solve(this.lv, this.idx, { t: this.sec, h: this.hUsed });
            if (this.daily) MNSave.dailyDone(this.lv, this.idx);
            var coins = this.tutorial ? (MNSave.get().tut ? 0 : 1) : first ? 1 : 0;      // khiên (mockup t6): +1 lần giải đầu; xong hướng dẫn +1
            MNDiag.send('mn_case_win', this.lv + '_' + this.idx + ' t' + Math.floor(this.sec) + ' h' + this.hUsed);
            if (!this.tutorial) this.progRes = this._prog('onSolve', { lv: this.daily || this.event ? this.P.level || 'medium' : this.lv, idx: this.idx, h: this.hUsed, wrong: this.wrongN, first: first, daily: this.daily && first, dl: this.daily || this.event });
            if (this.event && first && this.progRes) { this.progRes.evOrn = this.idx; this.progRes.evGift = MNEvent.GIFT[this.idx] || null; MNProgress.give(this.progRes.evGift); }
            this._reveal(res, true, function () {
                MNSound.play('win');
                var bs = self.progRes && !self.daily && !self.event ? MNProgress.stars(self.lv, self.idx) : self.progRes ? self.progRes.stars : 0;
                MNPopups.solved(self, { coins: coins, first: first, stars: self.tutorial ? null : { h: self.hUsed, w: self.wrongN, best: Math.max(bs, 1) } });
            });
        } else {
            MNDiag.send('mn_case_wrong', this.lv + '_' + this.idx + ' ' + ok + '/' + this.N);
            this.wrongN++;
            this._save();
            if (!this.tutorial) this._prog('onWrong');
            this._reveal(res, false, function () {
                MNSound.play('wrong');
                MNPopups.wrong(self, ok, res);
            });
        }
    },

    /**
     * Màn "lật bài" khi NỘP (anh 01/12 "nộp chỉ hiện popup nên nhạt"): khoá chạm, bàn sáng lên; lần lượt theo thứ tự thẻ
     * vòng bút XANH (Codex b_pen_g) được VẼ quanh huy hiệu bằng ProgressTimer radial + "ting" cao dần + thẻ bung tick (nhịp
     * 1,8 s / số người, 0,22-0,38 s); người SAI
     * = vòng ĐỎ + rung + tiếng trầm. Đúng hết: khoanh đỏ nạn nhân + hung thủ, kính lúp lướt nạn nhân -> hung thủ, dấu GUILTY đóng lên
     * hung thủ, rồi mới popup. Chạm màn hình = tua nhanh (x5). Lớp this.rvL (z 30) gỡ ở lần refresh kế.
     */
    _reveal: function (res, win, done) {
        var self = this, P = this.P, S = this.state, c = this.cell, V = this.view, i;
        if (this.rvL && this.rvL.getParent()) this.rvL.removeFromParent(true);
        var L = this.rvL = new cc.Node();
        V.addChild(L, 30);
        this._revealing = true;
        this.sel = -1;
        this.refresh();
        // bàn sáng lên: tấm mềm b_xdim nhuộm kem, cộng sáng
        var gl = MNArt.sprite('b_xdim', this.G * 1.12);
        gl.setColor(cc.color(255, 236, 190));
        gl.setPosition(this.gx + this.G / 2, this.gy + this.G / 2);
        if (gl.setBlendFunc) gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        gl.setOpacity(0);
        L.addChild(gl, 0);
        gl.runAction(cc.fadeTo(0.25, 46));
        var ring = function (q, red, d, kk) {
            var cl = self.cells[q], sp = MNArt.sprite(red ? 'b_pen_r' : 'b_pen_g'), cs = sp.getContentSize();
            var pt = typeof cc.ProgressTimer === 'function' ? new cc.ProgressTimer(sp) : null, n = pt || sp;
            n.setScale(c * (kk || 1.12) / cs.width);
            n.setPosition(cl.x, cl.y);
            n.setRotation(-20 + (q * 37) % 40);
            L.addChild(n, 2);
            if (pt) {
                pt.setType(cc.ProgressTimer.TYPE_RADIAL);
                pt.setPercentage(0);
                pt.runAction(cc.sequence(cc.delayTime(d), cc.progressTo(0.22, 100)));
            } else { n.setOpacity(0); n.runAction(cc.sequence(cc.delayTime(d), cc.fadeIn(0.2))); }
            return n;
        };
        // nhịp mỗi người co theo số người, vòng vẽ 0,22 s chồng nhịp (so le) -> vẫn thấy khoanh từng người; cả màn ~2 s
        // (đo máy 02/12 trước sửa: 2,6 s + popup trống 0,45 s)
        var T = [], t = 0.15, per = Math.max(0.11, Math.min(0.2, 1.0 / this.N));
        // chữ nhỏ dưới bàn: chạm để tua (người chơi không biết là tua được - soát cảm giác chơi 01/12)
        var sk = MNArt.label(MNText.T.tapSkip, 30, MNArt.C.cream, { font: 'bold', outline: MNArt.C.shadow });
        sk.setPosition(this.gx + this.G / 2, this.gy - c * 0.02 - 22);
        sk.setOpacity(0);
        L.addChild(sk, 6);
        sk.runAction(cc.sequence(cc.delayTime(0.4), cc.fadeTo(0.2, 220)));
        for (i = 0; i < this.N; i++) {
            if (S.pos[i] < 0) continue;
            (function (i, t0, ok) {
                T.push(cc.delayTime(t0 - (T.tEnd || 0)));
                T.tEnd = t0;
                T.push(cc.callFunc(function () {
                    if (self.scr) self._scrollShow(i);
                    ring(S.pos[i], !ok, 0);
                    var cd = self.cards[i];
                    if (ok) {
                        MNSound.play('coin', Math.min(2, 1 + 0.07 * i));
                        if (cd && cd.tick) { cd.tick.setVisible(true); MNUi.Fx.popIn(cd.tick, 0.05, undefined, 0.3); }
                        if (cd) MNUi.Fx.squash(cd.node);
                    } else {
                        MNSound.play('wrong', 0.8);
                        if (cd) { cd.bgN.setColor(cc.color(255, 200, 190)); MNUi.Fx.shake(cd.node); }
                        var tk = self.dyn.getChildren().filter(function (k) { return Math.abs(k.getPositionX() - self.cells[S.pos[i]].x) < 1 && Math.abs(k.getPositionY() - self.cells[S.pos[i]].y) < 1; });
                        for (var k = 0; k < tk.length; k++) MNUi.Fx.shake(tk[k]);
                    }
                }));
            })(i, t, res[i]);
            t += per;
        }
        t += 0.1;
        if (win) {
            // hung thủ + nạn nhân: khoanh đỏ, kính lúp lướt nạn nhân -> hung thủ, dấu GUILTY
            var mur = MNRules.murdererOf ? MNRules.murdererOf(P, S.pos) : P.murderer;
            if (mur === undefined || mur < 0) mur = P.murderer;
            var vq = S.pos[P.victim], mq = S.pos[mur];
            T.push(cc.delayTime(t - T.tEnd)); T.tEnd = t;
            T.push(cc.callFunc(function () {
                if (vq >= 0) ring(vq, true, 0, 1.32);
                MNSound.play('mark', 0.9);
            }));
            T.push(cc.delayTime(0.15));
            T.push(cc.callFunc(function () {
                if (mq < 0 || vq < 0) return;
                var a = self.cells[vq], b = self.cells[mq], g = MNArt.sprite('ld_glass', c * 0.9);
                g.setPosition(a.x + c * 0.25, a.y + c * 0.25);
                L.addChild(g, 4);
                g.runAction(cc.sequence(cc.moveTo(0.22, cc.p(b.x + c * 0.25, b.y + c * 0.25)).easing(cc.easeSineInOut()),
                    cc.callFunc(function () { ring(mq, true, 0, 1.32); MNSound.play('mark', 0.9); }),
                    cc.delayTime(0.15), cc.fadeOut(0.12), cc.removeSelf()));
            }));
            T.push(cc.delayTime(0.36));
            T.push(cc.callFunc(function () {
                if (mq < 0) return;
                var b = self.cells[mq], st = MNArt.sprite('c_guilty', c * 1.35), k0 = st.getScale();
                st.setPosition(b.x, b.y - c * 0.32);
                st.setRotation(-12);
                st.setScale(k0 * 2.2); st.setOpacity(0);
                L.addChild(st, 5);
                st.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.2, k0).easing(cc.easeBackOut())));
                MNSound.play('place', 0.7);
                self._buzz(45);
            }));
            T.push(cc.delayTime(0.42));        // thủ phạm: dừng nhấn trên dấu GUILTY
        } else {
            T.push(cc.delayTime(t - T.tEnd));
        }
        T.push(cc.callFunc(function () { self._revealing = false; self._revSp = null; done(); }));
        var seq = cc.sequence(T), spd = typeof cc.speed === 'function' ? cc.speed(seq, 1) : null;
        this._revSp = spd;
        L.runAction(spd || seq);
    },

    /** Vụ kế: vụ tiếp theo cùng mức (hết mức thì về sảnh). */
    nextCase: function () {
        var self = this, cnt = MNLevels.count(this.lv);
        if (this.tutorial) { this.scene.startCase('veryeasy', 1); return; }     // xong hướng dẫn -> vụ đầu tiên
        if (this.daily) { this.toLobby(true); return; }                            // vụ hôm nay: về sảnh (lịch / chuỗi cập nhật)
        if (this.event) { MNEvent.reopen = true; this.toLobby(true); return; }    // vụ sự kiện: về sảnh, mở lại màn sự kiện (vụ kế sáng)
        MNAds.interAfter(MNSave.get().done, 'next', function () {
            var nx = MNSave.nextCase(self.lv, cnt);
            if (nx) self.scene.startCase(self.lv, nx); else self.scene.toLobby();
        });
    },

    toLobby: function (withAd) {
        var self = this;
        this._save();
        if (withAd) MNAds.interAfter(MNSave.get().done, 'lobby', function () { self.scene.toLobby(); });
        else this.scene.toLobby();
    },

    onBack: function () {
        if (MNUi.back(this)) return;
        this.toLobby(false);
    },

    // ================================================================ chạm
    _touchW: function (phase, loc) {
        var p = MNUi.toStage(this, loc);
        return this._touch(phase, p.x, p.y);
    },

    _touch: function (phase, x, y) {
        if (this.tut && !this.tut.over && !this.pops.length && this.tut.touch(phase, x, y)) return true;
        if (phase === 'moved') return this._touch2(phase, x, y);
        // nhật ký chạm (logcat, không gửi analytics): pha, ô, chọn trước/sau, đổi vị trí, ms xử lý - đo cảm giác chơi trên máy
        var t0 = Date.now(), s0 = this.sel, p0 = this.state ? this.state.pos.join(',') : '', r = this._touch2(phase, x, y);
        var p1 = this.state ? this.state.pos.join(',') : '';
        cc.log('ManorMysteries mn_tap: ' + phase + ' cell ' + this.cellAt(x, y) + ' sel ' + s0 + '>' + this.sel + (p0 !== p1 ? ' pos ' + p1 : '') +
            (this._dg && this._dg.on ? ' drag' : '') + ' ' + (Date.now() - t0) + 'ms');
        return r;
    },

    _touch2: function (phase, x, y) {
        if (this._revealing) { if (phase === 'began' && this._revSp && this._revSp.setSpeed) this._revSp.setSpeed(5); return true; }
        if (MNUi.route(this, phase, x, y)) return true;
        // gợi ý đang hiện: chạm đâu cũng tắt VÀ lượt chạm đó vẫn tác dụng như thường (chơi tiếp ngay, anh 01/12)
        if (this._hintOv && phase === 'began') MNPopups.hideHint(this);
        if (this.done) return true;
        if (!this._bst) this._bst = {};
        if (this._dragTouch(phase, x, y)) return true;
        if (this.scr && this._scrollTouch(phase, x, y)) return true;
        var b = MNUi.press(this._bst, this.btns, phase, x, y);
        if (b) return true;
        if (phase === 'began') { this._cellDown = this.cellAt(x, y); this._downT = Date.now(); this._pressFx(this._cellDown); }
        else if (phase === 'ended') {
            var c = this.cellAt(x, y);
            if (c >= 0 && c === this._cellDown) {
                // ghi chú giữ lâu đã bỏ (anh 01/12). Giữ >= 0,7 s rồi thả (không kéo) = HUỶ, không làm gì: người đang lưỡng lự
                // không bị đặt nhầm; chạm thường (kể cả chạm chậm ~0,3-0,5 s) vẫn tác dụng
                if (Date.now() - (this._downT || 0) < 700) this.tapCell(c);
            }
            this._cellDown = -1;
        }
        return true;
    },

    /**
     * Kéo thả (anh 01/12): kéo huy hiệu từ ô -> ô (thả ngoài bàn = nhấc khỏi bàn), kéo thẻ nghi phạm -> ô = đặt. Ngưỡng ~10 dp
     * phân biệt chạm / kéo; vùng thẻ cuộn: giữ >= 0,22 s rồi mới kéo (vuốt nhanh vẫn là cuộn - không nuốt kéo của nhau).
     */
    _dragTouch: function (phase, x, y) {
        var d = this._dg, S = this.state;
        if (phase === 'began') {
            this._dg = null;
            var c = this.cellAt(x, y), k = -1, fromCard = false, j;
            if (c >= 0) for (j = 0; j < this.N; j++) if (S.pos[j] === c) k = j;
            if (k < 0) {
                for (j = 0; j < this.cards.length; j++) {
                    var cd = this.cards[j], cy = cd.node.getPositionY() + (this.scr ? this.scr.off : 0);
                    if (this.scr && (y > this.scr.top || y < this.scr.bot)) continue;
                    if (Math.abs(x - cd.x) < cd.w / 2 && Math.abs(y - cy) < cd.h / 2) { k = j; fromCard = true; break; }
                }
            }
            if (k >= 0) this._dg = { k: k, x0: x, y0: y, t0: Date.now(), card: fromCard, on: false, sel0: this.sel };
            return false;
        }
        if (!d) return false;
        var thr = this._dpU ? this._dpU * 10 / 11 : 26;
        if (phase === 'moved' && !d.on) {
            if (Math.abs(x - d.x0) + Math.abs(y - d.y0) < thr) return false;
            if (d.card && this.scr && Date.now() - d.t0 < 220) { this._dg = null; return false; }    // vuốt nhanh trên thẻ = cuộn
            d.on = true;
            if (this._bst && this._bst.down) MNUi.press(this._bst, this.btns, 'cancelled', x, y);
            this._cellDown = -1;
            this._sd = null;
            this.sel = d.k;
            var gh = MNArt.sprite(MNArt.avatar(this.P.chars[d.k]), this.cell * 0.95);
            gh.setOpacity(190);
            this.view.addChild(gh, 40);
            d.gh = gh;
            d.ring = MNArt.sprite('b_ring', this.cell * 0.97);
            d.ring.setVisible(false);
            this.view.addChild(d.ring, 19);
            this.refresh();
            MNSound.play('select');
        }
        if (!d.on) return false;
        if (phase === 'moved') {
            d.gh.setPosition(x, y + this.cell * 0.35);               // nổi trên ngón tay
            var t = this.dropCell(x, y + this.cell * 0.35, d.k);
            d.ring.setVisible(t >= 0);
            if (t >= 0) { d.ring.setPosition(this.cells[t].x, this.cells[t].y); d.ring.setColor(this.whyNot(t, d.k) ? cc.color(255, 110, 90) : cc.color(255, 255, 255)); }
            return true;
        }
        if (phase === 'ended' || phase === 'cancelled') {
            var tc = phase === 'ended' ? this.dropCell(x, y + this.cell * 0.35, d.k) : -2;
            if (d.gh.getParent()) d.gh.removeFromParent(true);
            if (d.ring.getParent()) d.ring.removeFromParent(true);
            this._dg = null;
            // mọi kết thúc kéo đều trả huy hiệu (hết mờ) + thẻ (người đang chọn trước khi kéo) về đúng trạng thái (anh 01/12
            // "kéo đi rồi kéo về đúng chỗ cũ thì nhân vật vẫn mờ"): huỷ / touch cancel, thẻ thả ngoài bàn, thả về chính ô cũ
            if (tc === -2 || (tc < 0 && d.card) || (tc >= 0 && S.pos[d.k] === tc)) { this.sel = d.sel0; this.refresh(); return true; }
            this.dropTo(d.k, tc);
            if (S.pos[d.k] !== tc) this.refresh();                   // bị chặn / ô có người: dựng lại (huy hiệu cũ hết mờ)
            return true;
        }
        return false;
    },

    cellAt: function (x, y) {
        var n = this.P.n, c = this.cell;
        // chạm lệch ra ngoài mép lưới <= 0,3 ô (trên khung gỗ) vẫn tính ô mép (cảm giác chơi 9: vùng chạm ô mép rộng hơn)
        var fx = (x - this.gx) / c, fy = (this.gy + this.G - y) / c;
        if (fx < -0.3 || fy < -0.3 || fx >= n + 0.3 || fy >= n + 0.3) return -1;
        var cx = Math.max(0, Math.min(n - 1, Math.floor(fx))), cy = Math.max(0, Math.min(n - 1, Math.floor(fy)));
        return cy * n + cx;
    },

    /**
     * Ô thả khi kéo (cảm giác chơi 9 - hít ô): mọi ô có mép cách điểm thả <= 0,5 ô là ứng viên; lấy ô ĐẶT ĐƯỢC gần tâm nhất
     * (ô của chính người đó cũng tính - thả về chỗ cũ); không ô nào đặt được thì trả ô dưới ngón (để báo lý do), ngoài cả = -1.
     */
    dropCell: function (x, y, k) {
        var n = this.P.n, c = this.cell, S = this.state, fx = (x - this.gx) / c, fy = (this.gy + this.G - y) / c;
        var best = -1, bd = 1e9, r, q, j;
        for (r = Math.floor(fy - 0.5); r <= Math.floor(fy + 0.5); r++) for (q = Math.floor(fx - 0.5); q <= Math.floor(fx + 0.5); q++) {
            if (r < 0 || q < 0 || r >= n || q >= n) continue;
            var dx = Math.max(q - fx, 0, fx - (q + 1)), dy = Math.max(r - fy, 0, fy - (r + 1));
            if (dx > 0.5 || dy > 0.5) continue;
            var i = r * n + q, own = S.pos[k] === i, taken = false;
            for (j = 0; j < this.N; j++) if (j !== k && S.pos[j] === i) taken = true;
            if (!own && (taken || this.whyNot(i, k, true))) continue;
            var d = Math.pow(q + 0.5 - fx, 2) + Math.pow(r + 0.5 - fy, 2);
            if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0) return best;
        var cx = Math.floor(fx), cy = Math.floor(fy);
        return cx < 0 || cy < 0 || cx >= n || cy >= n ? -1 : cy * n + cx;
    },

    /** Toạ độ stage tâm ô i (harness). */
    cellPos: function (i) { return { x: this.cells[i].x, y: this.cells[i].y }; }
});
