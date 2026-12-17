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
        // vụ hướng dẫn tương tác (MNTutorial): vụ 1 chương 1 khi chưa học (anh 11/12) - giải xong ghi như vụ thường;
        // tutLv = vụ riêng levels/tutorial.json cũ (harness): không lưu, không thưởng
        this.tutLv = lv === 'tutorial';
        this.tutorial = this.tutLv || (lv === 'veryeasy' && idx === 1 && !MNSave.get().tut);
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
        // hướng dẫn: không banner (luật portal 14/11). Bres = chỗ DỰ KIẾN cho banner (đo bố cục bàn / thẻ, không đổi trong vụ);
        // B = banner đang hiện thật: thanh đáy đứng ngay trên nó, banner tới / đi thì thanh trượt theo (_onBanner)
        this.Bres = this.tutorial ? 0 : this._bannerV(MNAds.bannerReserve());
        // anh 03/12 (máy thật: banner đè thanh, không NỘP được): được phép hiện banner thì thanh NÂNG TRƯỚC tới chỗ banner dự kiến
        // (50 dp theo DPI thật); có số đo thật > 0 thì theo số thật; chỉ hạ về đáy khi Java đã ĐO LẠI view mà vẫn ra 0 (_bannerTick)
        var bnow = this.tutorial ? 0 : this._bannerV(MNAds.bannerNow());
        this.B = this.tutorial ? 0 : (bnow > 0 ? bnow : this.Bres);
        this._bZero = 0;
        this._build();
        var self = this;
        this.step(function () {
            MNUi.listen(self);
            if (self.tutorial) { self.tut = new MNTutorial(self); if (self._roomLbs) { self._plKey = null; self._platesUpdate(false); } }      // biển tránh nút SKIP
            // anh 12/12: vụ 2 (ngay sau vụ hướng dẫn) Hale nói 1 câu động viên phá án tiếp (bóng thoại như hướng dẫn, chạm để chơi), 1 lần
            else if (lv === 'veryeasy' && idx === 2 && !MNSave.get().coach.c2 && !MNSave.isSolved(lv, idx) && !MNSave.cur(lv, idx))
                self.tut = new MNTutorial(self, { id: 'c2', steps: [{ t: 'coach2', wait: 'tap' }] });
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
        this._bannerTick(true);
        this.schedule(this._bannerTick, 1);
        if (MNDiag.send) MNDiag.send('mn_banner', 'vao ban: res ' + Math.round(this.Bres) + ' B ' + Math.round(this.B) + ' sc ' + this.st.getScaleX().toFixed(3));
    },

    /**
     * Soi banner mỗi giây (anh 03/12 "fix triệt để"): đọc lại chiều cao thật; đang xin banner mà ra 0 thì cứ 2 s nhờ Java đo lại view
     * (gỡ ca Java kẹt 0, MNAds.bannerWatch); có số > 0 thì 10 s đo lại 1 lần (banner tự đổi cỡ). Ra 0 liên tiếp >= 4 lượt
     * (đã đo lại >= 2 lần) mới coi là thật không có banner -> hạ thanh về đáy; không xin banner (ẩn) -> hạ ngay.
     */
    _bannerTick: function (first) {
        if (this.tutorial || this._noBan) return;
        var n = this._bTickN = (this._bTickN || 0) + 1, cur = this._bTo === undefined ? this.B : this._bTo;
        var w = MNAds.bannerWatch(first === true || (cur > 0 ? n % 10 === 0 : n % 2 === 0)), v = this._bannerV(w.h);
        if (v > 0) {
            if (this._bZero >= 2 && MNDiag.send) MNDiag.send('mn_banner', 'do lai ra ' + Math.round(v) + ' sau ' + this._bZero + ' luot 0');
            this._bZero = 0;
            this._onBanner(w.h, true);
            return;
        }
        // listener vừa báo có banner (Java đo lại xong giữa lượt đọc - đường báo chạy sau) -> tin số đó, không hạ
        if ((this._bLastL || 0) > 0 && w.wanted) { this._bZero = 0; return; }
        this._bZero++;
        if (!w.wanted || !w.can || this._bZero >= 4) this._onBanner(0, true);
    },

    onExit: function () {
        this.unschedule(this._bannerTick);
        if (!this.tutorial && !this._noBan) MNAds.detachBanner(this);
        this._save();
        this._super();
    },

    /** Cao banner (đv cc.winSize) -> đv stage. */
    _bannerV: function (h) { return Math.max(0, h || 0) / this.st.getScaleX(); },

    _onBanner: function (h, sure) {
        var v = this.tutorial ? 0 : this._bannerV(h);
        if (!sure) this._bLastL = v;          // số listener (Java) báo gần nhất
        // báo 0 từ listener lúc màn vẫn đang xin banner: có thể là Java kẹt 0 -> giữ thanh, _bannerTick đo lại rồi mới hạ
        if (v <= 0 && !sure) { var w0 = MNAds.bannerWatch(false); if (w0.wanted && w0.can) return; }
        var to = this._bTo === undefined ? this.B : this._bTo;
        if (Math.abs(v - to) < 2) return;
        this._bTo = v;
        if (!this.barN || !this._barU) { this._barSet(v); return; }
        // thanh trượt lên / xuống 0,3 s (một nút update, đặt thanh + nút + đáy vùng thẻ cùng một giá trị)
        var self = this, b0 = this.B, t0 = Date.now(), D = 0.3, U = this._barU;
        U._fn = function () {
            var t = Math.min(1, (Date.now() - t0) / 1000 / D), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            self._barSet(b0 + (v - b0) * e);
            if (t >= 1) {
                U._fn = null;
                if (v > b0 && self.sel >= 0) self._scrollShow(self.sel);      // thanh lên: thẻ đang chọn vẫn lọt trong vùng thấy
            }
        };
    },

    /** Đặt thanh đáy ở độ cao B (đv stage): thanh + vùng chạm nút + đáy vùng thẻ (khuôn cắt, giới hạn cuộn, vùng chạm thẻ). */
    _barSet: function (B) {
        var BH = this.LO.bar.h, i;
        this.B = B;
        this.toolY = B + BH / 2;
        if (this.barN) this.barN.setPositionY(B);
        for (i = 0; i < this.btns.length; i++) if (this.btns[i].bar) this.btns[i].y = B + BH / 2;
        var S_ = this.scr;
        if (!S_) return;
        S_.bot = Math.min(S_.top - 40, B + BH + 8);
        var k = (S_.top - S_.bot) / (S_.top - S_.bot0);
        if (S_.st) { S_.st.setScaleY(k); S_.st.setPositionY(S_.top * (1 - k)); }      // khuôn vẽ 1 lần (bot0..top): chỉ co theo trục dọc
        if (S_.clip) S_.clip._clipRect = [-100, S_.bot, S_.W_, S_.top];
        S_.max = Math.max(0, S_.bot + 10 - S_.contBot);
        for (i = 0; i < this.cards.length; i++) if (this.cards[i].btn) this.cards[i].btn.clip = [S_.bot, S_.top];
        this._scrollSet(S_.off);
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
        cols: [274, 801.5], cardW: 512, cardGap: 16,
        // (khay 3 nút cũ b_tray2 01/12 đã thay bằng thanh đáy PA1 02/12; mảnh nút b_sqbtn / b_undo_ic / b_bulb2 / b_badge2 / b_adpill /
        // b_submit2(_off) / b_tx_* giữ, nền thanh b_bar = Codex theo tờ, tools/mn/cut_bar_kit.py)
        // thanh đáy PA1 (mk_bar1.png 940 x 1674, k = 1080 / 940): cao 115 px tờ = 132 đv; nút [tâm x cột 1080, rộng, cao], icon / chữ
        // [dx, dy so với tâm nút, rộng] / [dx, dy, -, cao chữ hoa, rộng tối đa]; huy hiệu / ▶ AD [dx, dy so với tâm bóng đèn, rộng]
        bar: { h: 132, imgH: 1, cap: 64, undo: [227.5, 246, 90], bulb: [455, 129, 95], submit: [769, 415, 90],
               undoIc: [-58, 0, 64], undoTx: [44, -1, 0, 27, 128], bulbIc: [0, 3, 86], badge: [38, 28, 50], ad: [30, 26, 80],
               submitTx: [0, 2, 0, 46, 320] }
    },
    // thẻ nghi phạm Codex 3 tỉ lệ (tb_cardA/B/C -> b_card<k>, _sel, _done); lỗ chân dung vuông theo phần rộng / cao thẻ (đo cut_board)
    // biển tên phòng: 1 = đồng, 2 = gỗ khắc, 3 = ruy băng giấy (tools/mn/cut_plate.py)
    PLMINDP: 9,       // chữ biển thu trên vạch tường không dưới 9 dp
    PLMODE: 'both',   // biển tên phòng: 'both' (PA1 đề xuất) = đường tường + chỗ trống dự phòng | 'free' = PA2 chỗ trống thật trong phòng (chờ anh chọn 01/12)
    PLATE: 2,   // anh / em chọn gỗ khắc 01/12: đọc rõ trên cả sàn sáng (cẩm thạch) lẫn tối (đá, thảm xanh)
    CARD: [
        { k: 'A', ar: 2.25, sel: 942 / 876, hole: [0.0525, 0.4224, 0.1054, 0.9075] },
        { k: 'B', ar: 2.6, sel: 1030 / 983, hole: [0.0560, 0.3733, 0.1323, 0.8783] },
        { k: 'C', ar: 3.1, sel: 1148 / 1101, hole: [0.0536, 0.2906, 0.1352, 0.8704] },
        // D = ảnh C ép dọc 6 % (thanh PA1, tờ mk_bar1: 3 hàng đủ ở 16:9, thẻ ~510 x 156); chân dung vuông nằm DƯỚI thẻ nên lỗ thấp
        // đi 6 % chỉ cắt bớt mép trên / dưới ảnh
        { k: 'C', ar: 3.3, sel: 1148 / 1101, hole: [0.0536, 0.2906, 0.1352, 0.8704], sq: (1101 / 355) / 3.3 }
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
        var bkB = MNUi.btn(this, V, 'b_back', L.back[1], 0, X(L.back[0]), hy, function () { self.onBack(); }, { z: 30 });
        // anh 01/12 "bỏ đếm ngược": HUD = ← | tên vụ | ? | ⚙ - pill tên vụ giãn chiếm chỗ đồng hồ (vẫn đếm ngầm this.sec cho
        // "Solved in m:ss"). Pill b_title chiều cao giữ nguyên: 2 đầu bo giữ nguyên, chỉ kéo ngang đoạn thân phẳng giữa (x 200..820 / 1021)
        var tW = L.titleL[1], tk = L.title[1] / 1021, tpN = new cc.Node();
        // vụ chốt (anh 15/12 "đổi màu luôn slot đó cho dễ nhìn"): pill đỏ thẫm viền vàng b_title_key (Codex, cùng khuôn b_title)
        var keyC0 = this.tutLv || this.daily || this.event ? 0 : MNProgress.keyCaseOf(this.lv, this.idx);
        var tImg = keyC0 && MNArt.has('b_title_key') ? 'b_title_key' : 'b_title';
        var pc = function (x0, w0, dx, sx) {
            var sp = MNArt.sprite(tImg);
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
        // anh 14/12 "vụ chốt phải khác để thấy là vụ quan trọng của chương": tên vụ vàng + chìa khoá vàng trước tên, pill ánh đỏ
        this.keyC = this.tutLv || this.daily || this.event ? 0 : MNProgress.keyCaseOf(this.lv, this.idx);
        if (this.keyC) {
            tl.removeFromParent(true);
            tl = MNArt.label(MNText.title(P.title || MNData.TITLES[(this.idx - 1) % 30]), L.titleTx, cc.color(255, 214, 110), { font: 'black', outline: cc.color(70, 12, 8) });
            var kk = MNArt.sprite('st_ic_key', 0, 54);
            MNArt.fit(tl, tW - 140, 70);
            var kw = MNArt.w(kk), tw2 = MNArt.w(tl), x0 = X(L.titleL[0]) - (kw + 10 + tw2) / 2;
            kk.setPosition(x0 + kw / 2, hy + 2); kk.setRotation(-20); V.addChild(kk, 21);
            tl.setPosition(x0 + kw + 10 + tw2 / 2, hy + 2); V.addChild(tl, 21);
            if (tImg === 'b_title') tpN.getChildren().forEach(function (q) { q.setColor(cc.color(255, 196, 180)); });
            this.titleN = [tpN, tl, kk];
        }
        this.helpBtn = MNUi.btn(this, V, 'b_help', L.help[1], 0, X(L.help[0]), hy, function () { MNPopups.tutorial(self, null); }, { z: 30 });
        this.gearBtn = MNUi.btn(this, V, 'b_gear', L.gear[1], 0, X(L.gear[0]), hy, function () { MNPopups.settings(self, true); }, { z: 30 });
        // đáy hàng HUD (đv stage): popup không được lấn lên (MNUi.Pop.place, anh 03/12)
        this.hudBot = Math.min(bkB.y - bkB.h / 2, this.helpBtn.y - this.helpBtn.h / 2, this.gearBtn.y - this.gearBtn.h / 2, hy - 224 * tk / 2);
        MNCheat.button(this, V, X(L.back[0]) + 14, hy - 104, 150);   // chỉ gói test
        // dải tiến độ chương dưới HUD (mockup C anh duyệt 12/12): chỉ vụ trong chương (không hướng dẫn / hôm nay / sự kiện); khung bàn
        // hạ xuống dưới dải
        this.chStrip = null;
        if (typeof MNStoryUI !== 'undefined' && MNStoryUI.inChapter(this)) {
            var sY = this.hudBot - 10 - MNStoryUI.STRIP_H / 2;
            this.chStrip = MNStoryUI.strip(this, V, X(540), sY, Math.min(900, this.W - 40));
            this._stripBot = sY - MNStoryUI.STRIP_H / 2;
        }
        // ---------- thanh đáy PA1 (anh chọn 02/12, manor-art/mk0212/mk_bar1.png): full ngang, sát đáy, cao 132 đv (~6,9 % màn 16:9);
        // UNDO = viên có icon + chữ, bóng đèn vuông + huy hiệu số, SUBMIT dài. Banner hiện -> cả thanh trượt lên đúng cao banner (anh 02/12
        // "đẩy lên khi có banner"), banner tắt -> trượt về đáy. Bàn + ruy băng + đỉnh vùng thẻ đo theo chỗ DỰ KIẾN cho banner (this.Bres)
        // nên không xê dịch khi banner tới / đi; chỉ đáy vùng thẻ (cuộn, cắt ClippingNode) đi theo thanh -> thẻ không bao giờ bị che.
        var BR = L.bar, BH = BR.h;
        this.trayH = BH;
        var bar = this.barN = new cc.Node();
        bar.setPosition(0, this.B);
        V.addChild(bar, 18);
        var bg2 = MNPopups._slice3('b_bar', this.W + 8, BH * BR.imgH, BR.cap);
        bg2.setPosition(this.W / 2, BH / 2);
        bar.addChild(bg2, 0);
        var mkBtn = function (img, cap, w, h, x, cb, sound) {
            var n = MNPopups._slice3(img, w, h, cap);
            n.setPosition(X(x), BH / 2);
            bar.addChild(n, 20);
            var b = { node: n, x: X(x), y: self.B + BH / 2, w: w, h: Math.max(h, BH), cb: cb, on: true, sound: sound, bar: true };
            self.btns.push(b);
            return b;
        };
        var U = BR.undo, Bu = BR.bulb, S = BR.submit;
        this.bUndo = mkBtn('b_sqbtn', 70, U[1], U[2], U[0], function () { self.doUndo(); }, 'undo');
        var uic = MNArt.sprite('b_undo_ic', BR.undoIc[2]);
        uic.setPosition(U[1] / 2 + BR.undoIc[0], U[2] / 2 + BR.undoIc[1]);
        this.bUndo.node.addChild(uic, 2);
        this._txImg(this.bUndo.node, 'b_tx_undo', BR.undoTx, BR.undoTx[4]);
        this.hintBtn = mkBtn('b_sqbtn', 70, Bu[1], Bu[2], Bu[0], function () { self.useHint(); }, 'hint');
        var bic = MNArt.sprite('b_bulb2', BR.bulbIc[2]);
        bic.setPosition(Bu[1] / 2 + BR.bulbIc[0], Bu[2] / 2 + BR.bulbIc[1]);
        this.hintBtn.node.addChild(bic, 2);
        this.bSubmit = mkBtn('b_submit2', 80, S[1], S[2], S[0], function () { self.submit(); }, 'button');
        this._txImg(this.bSubmit.node, 'b_tx_submit', BR.submitTx, BR.submitTx[4]);
        this.subOff = MNPopups._slice3('b_submit2_off', S[1], S[2], 80);
        this.subOff.setPosition(X(S[0]), BH / 2);
        bar.addChild(this.subOff, 21);
        this.subOffLb = this._txImg(this.subOff, 'b_tx_submit', BR.submitTx, BR.submitTx[4]);
        this.subOffLb.setColor(cc.color(196, 206, 192));             // NỘP tắt: cùng chữ ảnh, tối + mờ
        this.subOffLb.setOpacity(200);
        // huy hiệu số gợi ý (góc trên phải bóng đèn, trong thanh) / viên ▶ AD khi hết lượt
        var bx0 = X(Bu[0]), by0 = BH / 2;
        this.badge = MNArt.sprite('b_badge2', BR.badge[2]);
        this.badge.setPosition(bx0 + BR.badge[0], by0 + BR.badge[1]);
        bar.addChild(this.badge, 32);
        this.badgeLb = MNArt.label('3', 28, MNArt.C.white, { font: 'round' });
        this.badgeLb.setPosition(this.badge.getPositionX(), this.badge.getPositionY() + 1);
        bar.addChild(this.badgeLb, 33);
        // hết lượt (anh 08/12): dấu cộng xanh (Codex c_hb_plus) đúng chỗ huy hiệu số - ấn bóng đèn mở popup video / khiên (thay viên ▶ AD)
        this.adPill = MNArt.sprite('c_hb_plus', BR.badge[2]);
        this.adPill.setPosition(bx0 + BR.badge[0], by0 + BR.badge[1]);
        bar.addChild(this.adPill, 32);
        // vòng hồi kho gợi ý quanh bóng đèn + viên giờ đè mép dưới nút (thu theo nút mới)
        var rD = Bu[2] * 0.8, rx = bx0 + BR.bulbIc[0], ry = by0 + BR.bulbIc[1];
        this.hRingG = MNArt.sprite('g_ringgr', rD);
        this.hRingG.setPosition(rx, ry);
        bar.addChild(this.hRingG, 30);
        var rf = MNArt.sprite('g_ringfill'), rk = rD / rf.getContentSize().width;
        this.hRing = typeof cc.ProgressTimer === 'function' ? new cc.ProgressTimer(rf) : rf;
        if (this.hRing !== rf) { this.hRing.setType(cc.ProgressTimer.TYPE_RADIAL); this.hRing.setPercentage(0); }
        this.hRing.setScale(rk);
        this.hRing.setPosition(rx, ry);
        bar.addChild(this.hRing, 31);
        this.hPill = MNArt.sprite('c_pill_time', Bu[1] * 0.98, Bu[1] * 0.98 * 190 / 934);
        this.hPill.setPosition(bx0, by0 - Bu[2] / 2 + 4);
        bar.addChild(this.hPill, 32);
        this.hPillLb = MNArt.label('0:00:00', 22, MNArt.C.cream, { font: 'round' });
        this.hPillLb.setPosition(this.hPill.getPositionX(), this.hPill.getPositionY() + 1);
        bar.addChild(this.hPillLb, 33);
        this._badge();
        this.toolY = this.B + BH / 2;
        // ---------- phần giữa: khung bàn + SUSPECTS + thẻ. Anh 01/12 bản 2 "bàn chơi là khu tương tác nhiều nhất, full bề ngang như
        // demo": bàn ƯU TIÊN to nhất (lề 1,4 % mỗi bên); thẻ 2 cột lấy phần còn lại. Thanh PA1 (02/12): đo theo đáy vùng thẻ KHI KHÔNG
        // banner (thanh sát đáy) để mọi hàng thẻ lộ hết như tờ mk_bar1 (6 người = 3 hàng đủ); banner tới thì vùng thẻ co + cuộn, nhưng
        // vẫn phải lộ >= 1,5 hàng ở chỗ banner dự kiến (Bres). Thứ tự thử:
        //   1) khe rộng, thẻ to nhất vừa (A > B > C > D), bàn to nhất;
        //   2) khe gọn như tờ (ruy băng 0,7, thẻ cách 10), thẻ dẹt C / D, bàn co tới 95,5 % ngang (luật >= 94 %);
        //   3) không vừa: thẻ C + cuộn, bàn co để lộ >= 1,5 hàng khi có banner.
        var n = P.n, top = this.chStrip ? Math.min(TY - L.frameTop, this._stripBot - 12) : TY - L.frameTop, needF = Math.min(L.frameMax, 80 * n / 0.927);
        var cw = L.cardW, cols = 2, R = Math.ceil(this.N / 2), G0 = L.gapRib + L.gapCards;
        var FwMax = Math.min(L.frameMax, this.W - 2 * L.sideM), FwMin = Math.max(needF, Math.min(FwMax, 0.955 * Math.min(this.W, 1080)));
        var avail0 = top - (BH + 8), availR = top - (this.Bres + BH + 8);
        var need = function (h, g, r) { return r + R * h + (R - 1) * g; };
        var vis = function (h, g) { return Math.min(R, L.minRows) * (h + g); };
        var cv = null, ch = 0, cg = L.cardGap, gr = G0, Fw = FwMax, scrollM = false, h_, f_;
        for (i = 0; i < this.CARD.length && !cv; i++) {
            h_ = cw / this.CARD[i].ar;
            if (avail0 - need(h_, cg, G0) >= FwMax && availR - G0 - FwMax >= vis(h_, cg)) { cv = this.CARD[i]; ch = h_; }
        }
        for (i = 2; i < this.CARD.length && !cv; i++) {
            h_ = cw / this.CARD[i].ar;
            f_ = Math.min(FwMax, avail0 - need(h_, 10, G0 * 0.7));
            if (f_ >= FwMin && availR - G0 * 0.7 - f_ >= vis(h_, 10)) { cv = this.CARD[i]; ch = h_; cg = 10; gr = G0 * 0.7; Fw = f_; }
        }
        if (!cv) {
            scrollM = true;
            cv = this.CARD[2]; ch = cw / cv.ar; gr = G0 * 0.7;
            Fw = Math.max(needF, Math.min(FwMax, availR - gr - vis(ch, cg) - 10));
        }
        var spare = scrollM ? 0 : Math.max(0, avail0 - need(ch, cg, gr) - Fw);
        this.cardGapV = cg;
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
        this.band = { hi: fy - Fw / 2, lo: cy0 + ch / 2 + 10 };          // vùng thẻ luôn cuộn: mép trên vùng thấy = đỉnh thẻ + 10
        // vùng thẻ LUÔN cuộn + cắt (anh 02/12: thẻ không bao giờ bị thanh / banner che): đỉnh dưới ruy băng SUSPECTS, đáy = mép trên
        // thanh đáy (đi theo banner, _barSet). Khuôn chữ nhật vẽ 1 lần từ đáy thấp nhất (thanh sát đáy) tới đỉnh, chỉ co trục dọc.
        var vTop = cy0 + ch / 2 + 10, vBot0 = L.bar.h + 8, W_ = this.W + 200, stn = null, clipN = null;
        host = new cc.Node();
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            stn = new cc.DrawNode();
            stn.drawPoly([cc.p(-100, vBot0), cc.p(W_, vBot0), cc.p(W_, vTop), cc.p(-100, vTop)], cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
            clipN = new cc.ClippingNode(stn);
            clipN._clipRect = [-100, vBot0, W_, vTop];
            V.addChild(clipN, 20);
            clipN.addChild(host, 0);
        } else V.addChild(host, 20);
        var contBot = cy0 - (R - 1) * (ch + cg) - ch / 2;
        this.scr = { top: vTop, bot: vBot0, bot0: vBot0, off: 0, max: 0, node: host, contBot: contBot, st: stn, clip: clipN, W_: W_ };
        this._buildCards(host, cy0, ch, ch + cg);
        this._barSet(this.B);
        // nút update thanh trượt (bền, chỉ chạy khi có _fn): không tạo / gỡ nút giữa khung
        var BU = cc.Node.extend({ update: function () { if (this._fn) this._fn(); } });
        this._barU = new BU();
        V.addChild(this._barU);
        this._barU.scheduleUpdate();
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
            // cửa - lấn vào ô mỗi bên nửa biển (<= ~25 % ô).
            // anh 03/12 "nên đặt ở giữa chiều dài căn phòng đó": biển canh GIỮA đoạn tường của chính phòng; phòng chữ L (nhiều đoạn)
            // -> đoạn DÀI nhất trước. Ứng viên đầu = đúng giữa đoạn; đồ / người che giữa thì trượt ra 2 bên theo 1/8 ô (gần giữa trước).
            // Biển không tràn khỏi bàn: mép khung trên / dưới -> mép ngoài biển không vượt mép ngoài khung (fb).
            var segs = [], Lmax = 0, si;
            for (r = 0; r <= n; r++) {
                for (var side = 0; side < 2; side++) {          // 0: tường TRÊN của hàng r | 1: tường DƯỚI của hàng r - 1
                    var rr = side ? r - 1 : r, oth = side ? r : r - 1;
                    if (rr < 0 || rr >= n) continue;
                    for (q = 0; q < n; q++) {
                        if (!inK(rr, q) || inK(oth, q)) continue;
                        var z = q;
                        while (z + 1 < n && inK(rr, z + 1) && !inK(oth, z + 1)) z++;
                        segs.push({ r: r, side: side, rr: rr, sx0: gx + q * c, sx1: gx + (z + 1) * c });
                        Lmax = Math.max(Lmax, (z + 1 - q) * c);
                        q = z;
                    }
                }
            }
            // anh 03/12 ("Greenhouse chỉnh 3 lần vẫn không vào giữa cạnh viền"): gốc lỗi = máy dp cao (xhdpi 320 / 480 dpi) chữ biển to
            // theo dp -> biển cao hơn dải khung -> tâm dọc bị kẹp xuống (mép trên không quá mép ngoài khung) + mọi chỗ trên viền va cây
            // dương xỉ -> rơi về "chỗ trống dự phòng" TRONG phòng, góc phải. Luật mới cho MỌI biển: tâm biển = TRUNG ĐIỂM đoạn viền
            // của phòng, tâm dọc = đường giữa nét viền (viền ngoài: giữa dải khung, được đè góc khung trang trí); không trượt dọc đoạn,
            // không bao giờ vào trong phòng. Đoạn bị che thì chọn đoạn viền khác của phòng (vẫn ở trung điểm) / thu cỡ.
            for (si = 0; si < segs.length; si++) {
                var sg = segs[si], sx0 = sg.sx0, sx1 = sg.sx1, yW = gyTop - sg.r * c, narrow = W > sx1 - sx0 - 2 * inset;
                // đoạn hẹp hơn biển: tâm biển vẫn phải nằm trong đoạn (trước đây trượt được cả bề ngang bàn -> biển xa phòng)
                var lo = Math.max(gx + inset, narrow ? sx0 + c * 0.1 - W / 2 : sx0 + inset);
                var hi = Math.min(gx + n * c - inset - W, narrow ? sx1 - c * 0.1 - W / 2 : sx1 - inset - W);
                if (hi < lo) hi = lo;
                var mid0 = (sx0 + sx1) / 2 - W / 2, xc = Math.max(lo, Math.min(hi, mid0));
                var edge = (sg.r === 0 && !sg.side) || (sg.r === n && sg.side);
                // mép khung: hàng đầu -> biển trên dải khung, đáy chạm mép lưới nếu vừa, mép trên không quá mép ngoài khung;
                // hàng cuối -> giữa dải khung, mép dưới không quá mép ngoài khung (dưới là ruy băng SUSPECTS)
                var yF = sg.r === 0 ? gyTop + fb / 2 : gyTop - n * c - fb / 2;
                var base = (Lmax - (sx1 - sx0)) / c * 0.6 + sg.side * 0.3 + sg.rr * 0.05 + (narrow ? 1.5 : 0);
                // đúng trung điểm; chỉ dời khi biển rộng hơn cả bàn + khung (không tràn ra ngoài khung)
                var xs = [Math.max(gx - fb, Math.min(gx + n * c + fb - W, mid0))], m;
                for (m = 0; m < xs.length; m++) {
                    var pen0 = base + Math.abs(xs[m] - xc) / c * 2, segc = (sx0 + sx1) / 2;
                    // viền ngoài: CHỈ giữa dải khung (bỏ ứng viên mép lưới - biển lệch khỏi đường giữa nét viền, máy 16:9 dp cao)
                    if (edge) wallC.push({ pen: pen0 - 0.2, x0: xs[m], y: yF, sc: segc });
                    else wallC.push({ pen: pen0 - 0.3, x0: xs[m], y: yW, mid: true, sc: segc });
                }
            }
        }
        wallC.sort(function (u, v) { return u.pen - v.pen; });
        cands = wallC.slice();
        if (MODE === 'free') {      // PA cũ "chỗ trống trong phòng" - không dùng (anh 03/12: không bao giờ vào trong phòng)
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
        // nút SKIP của hướng dẫn (nằm ngoài this.btns): biển "Greenhouse" từng nằm dưới SKIP ở 16:9 (anh 03/12 "nhãn đặt sai")
        var sk = this.tut && !this.tut.over && this.tut.skip;
        if (sk) R.push([sk.x - sk.w / 2 - 6, sk.y - sk.h / 2 - 6, sk.x + sk.w / 2 + 6, sk.y + sk.h / 2 + 6]);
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
                // đồ (T.k): đè mép thảm / đồ thấp, chân đồ đặc trưng trong mức cho phép thì không tính (anh 03/12, MNArt.objCoverOk)
                if (ox > 1 && oy > 1 && !(T.k && MNArt.objCoverOk(T, x0, y0, x1, y1))) a += ox * oy;      // chạm mép <= 1 đv không tính (như harness)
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
        if (this._rg2 && this._rg2.getParent()) this._rg2.removeFromParent(true);       // -1 cũng tắt ô đồ vật sáng (tutorial bước 5)
        this._rg2 = null;
        if (who < 0 || this._tutOn()) return;      // tutorial: chỉ ô đích của bước được sáng (anh 03/12 "2 ô thảm nháy lên")
        var P = this.P, n = P.n, c = this.cell, at = P.chars[who].atoms || [], ks = [], i, r, q;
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
            g2.addChild(this._cellGlow(q));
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
            if (cv.sq) { bgN.setScaleY(bgN.getScaleY() * cv.sq); bgS.setScaleY(bgS.getScaleY() * cv.sq); bgD.setScaleY(bgD.getScaleY() * cv.sq); }
            node.addChild(bgN, 1);
            node.addChild(bgS, 2);
            node.addChild(bgD, 1);
            // thẻ đang chọn (anh 15/12 "scale to làm bố cục lệch, đổi thành ánh sáng nháy"; "ghép lệch, ánh sáng to - ôm sát thẻ"): KHÔNG
            // phóng; vòng sáng = CHÍNH viền vàng + quầng của b_cardX_sel đã bỏ lòng giấy (b_cardX_ring, cùng ảnh cùng khung -> khớp tuyệt
            // đối), cộng sáng đè lên viền, nhấp nháy
            var shd = MNArt.has('b_card' + cv.k + '_ring') ? MNArt.sprite('b_card' + cv.k + '_ring', cw * cv.sel) : new cc.Node();
            if (cv.sq) shd.setScaleY(shd.getScaleY() * cv.sq);
            if (shd.setBlendFunc) shd.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            shd.setVisible(false);
            node.addChild(shd, 3);
            var hs_ = null;
            if (this.event) { hs_ = MNArt.sprite('g_holly_s', cw * 0.13); hs_.setPosition(cw * 0.43, ch * 0.36); node.addChild(hs_, 6); }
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
            // cỡ chữ lời khai >= 20 đv (harness cards): phép tính có thể hụt vài phần nghìn so với nhãn dựng thật (900 x 1600: tính vừa
            // ở 20 mà dựng cao hơn -> fit co còn 19,96) -> dựng thật mà vẫn tràn thì hạ cỡ (còn > 20) hoặc thu tên bậc kế
            var fitsReal = function (n) { var z = n.getContentSize(); return z.height <= room + 0.01 && z.width <= tw + 0.01; };
            for (var nk = 0; nk < 3; nk++) {
                nmN.setScale(nmS * [1, 0.8, 0.65][nk]);
                nh = nH * nmN.getScaleY(); room = TXH - nh - gapC; fsz = Math.round(38 * ps);
                // thử cỡ bằng phép tính (bảng đệm bề rộng từ), dựng nhãn khi phép tính đã vừa
                while (fsz > 20 && MNArt.richMeasure(clue, fsz, tw, 1.2).h > room) fsz -= 1;
                if (MNArt.richMeasure(clue, fsz, tw, 1.2).h > room && nk < 2) continue;
                cl = MNArt.rich(clue, fsz, MNArt.C.navy, tw, 1.2);
                while (!fitsReal(cl) && fsz > 20) { fsz -= 1; cl = MNArt.rich(clue, fsz, MNArt.C.navy, tw, 1.2); }
                if (fitsReal(cl) || nk === 2) break;
                cl = null;
            }
            MNArt.fit(cl, tw, room);
            var chH = cl.getContentSize().height * cl.getScaleY(), top = (nh + gapC + chH) / 2;
            nmN.setAnchorPoint(0, 1); nmN.setPosition(tx, top);
            // vụ sự kiện: nhành nhựa ruồi góc trên phải đè cuối tên dài ("Lady Violet", soát 07/12 1080x2400) -> tên cùng dải dọc
            // với nhựa ruồi thì dừng trước mép trái nhựa ruồi 6 đv (thu tên, giữ chỗ / dòng)
            if (hs_) {
                var hx0 = hs_.getPositionX() - MNArt.w(hs_) / 2, hy0 = hs_.getPositionY() - MNArt.h(hs_) / 2;
                var nW = nmN.getContentSize().width * nmN.getScaleX(), lim = hx0 - 6 - tx;
                if (top - nh < hy0 + MNArt.h(hs_) && top > hy0 && nW > lim && lim > 0) nmN.setScale(nmN.getScaleX() * lim / nW);
            }
            node.addChild(nmN, 3);
            cl.setAnchorPoint(0, 1);
            cl.setPosition(tx, top - nh - gapC);
            node.addChild(cl, 3);
            this._cardTx = this._cardTx || [];
            this._cardTx[i] = fsz;
            var card = { node: node, bgS: bgS, bgN: bgN, bgD: bgD, shd: shd, por: por, tick: tick, crs: crs, x: x, y: y, y0: y, w: cw, h: ch, i: i, nm: nmN, cl: cl, tx: { x0: tx, x1: tx + tw, h: TXH } };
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
        var auto = MNSave.get().set.autoX, ax = {}, hold = this._axHold;
        if (auto) {
            for (i = 0; i < this.N; i++) {
                var pc = S.pos[i];
                if (pc < 0 || (hold && hold[i])) continue;       // tutorial bước 4: đặt xong CHƯA hiện X của người này (MNTutorial)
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
            if (!put.length && this._axFrom) put = this._axFrom;     // tutorial bước 5: thả X đã giữ, lan từ ô người đó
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
        this._axFrom = null;
        this._axIn = fxAdd;
        if (nAdd >= 2 && this.dyn && !this._xTick) this.dyn.runAction(cc.sequence(cc.delayTime(0.1), cc.callFunc(function () { MNSound.play('mark'); })));
        this._axPrev = ax;
        this._posPrev = S.pos.slice();
        var mxPrev = this._mxPrev, mxGone = {};
        if (mxPrev) for (q in mxPrev) if (mxPrev[q] && !S.x[q] && occ[q] === undefined && !ax[q]) mxGone[q] = 1;
        if (this.rvL && !this._revealing && !this.done) { if (this.rvL.getParent()) this.rvL.removeFromParent(true); this.rvL = null; if (this.rvD && this.rvD.getParent()) this.rvD.removeFromParent(true); this.rvD = null; }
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
                hg.setPosition(hc.x, hc.y);
            } else {
                hg = this._cellGlow(this._hintCell);      // đúng bằng ô đất (anh 03/12)
                hg._hintGlow = true;
                this.dyn.addChild(hg, 5);
                hg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 255))));
                // đang kéo người tới đúng ô này (ô trống, đặt được): chỉ hiện vòng vàng, ẩn ô vuông nhấp nháy (anh 03/12)
                if (this._dg && this._dg.on && this._dg.t === this._hintCell && !this._dg.bad) hg.setVisible(false);
            }
            this._hintG = hg;
        } else this._hintG = null;
        for (i = 0; i < this.cards.length; i++) {
            var cd = this.cards[i], placed = S.pos[i] >= 0, sel = i === this.sel, bd = cs[i] === 'bad';
            cd.bgS.setVisible(sel);
            cd.bgN.setVisible(!sel && !placed);
            cd.bgD.setVisible(!sel && placed);
            if (cd.shd && cd._lift !== sel) {      // quầng chọn: bật nháy / tắt
                cd._lift = sel;
                cd.node.setLocalZOrder(sel ? 26 : 20);      // quầng tràn ra ngoài thẻ: nằm trên thẻ bên cạnh
                cd.shd.stopAllActions();
                cd.shd.setVisible(sel);
                if (sel) {
                    cd.shd.setOpacity(255);      // JSB: repeatForever không được nằm trong sequence
                    cd.shd.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 0).easing(cc.easeSineInOut()), cc.fadeTo(0.5, 255).easing(cc.easeSineInOut()))));
                }
            }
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
        // UNDO trống: tối màu (không hạ opacity - nút 3 mảnh chồng mép 2 px, mờ thì lộ vệt nối)
        var ud = this.undo.length ? 255 : 150, un = this.bUndo.node;
        if (un._dimV !== ud) { un._dimV = ud; un.setCascadeColorEnabled(true); un.setColor(cc.color(ud, ud, ud)); }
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
        var s0 = mx.getScale(), self = this, c = this.cell, dl = (this._xStep || 0.035) * d;
        mx._s0 = s0;
        // tutorial (anh 03/12): mỗi nấc khoảng cách 1 tiếng tách nhỏ đúng lúc X nảy ra
        if (this._xTick && this.dyn && !this._xTick[d]) {
            this._xTick[d] = 1;
            this.dyn.runAction(cc.sequence(cc.delayTime(dl + 0.04), cc.callFunc(function () { MNSound.play('pin', 1.15); })));
        }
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
    TXCAP: { b_tx_submit: [5, 72], b_tx_undo: [3, 35] },
    _txImg: function (n, name, g, maxW) {
        var sp = MNArt.sprite(name), cs = sp.getContentSize(), key = name;      // VI dùng ảnh chữ EN (anh 03/12)
        var cap = this.TXCAP[key] || [0, cs.height], k = Math.min(g[3] / (cap[1] - cap[0]), maxW / cs.width);
        var ns = n._bs || [n.getScaleX(), n.getScaleY()], ncs = n.getContentSize(), dy = ((cap[0] + cap[1]) / 2 - cs.height / 2) * k;
        sp.setScale(k / ns[0], k / ns[1]);
        sp.setPosition(ncs.width / 2 + g[0] / ns[0], ncs.height / 2 + (g[1] + dy) / ns[1]);
        n.addChild(sp, 3);
        return sp;
    },

    /** Lượt riêng của vụ còn lại (cheat +5 / = 0 chỉnh hBonus, không đụng hUsed - sao chấm theo hUsed). */
    // anh 14/12 "hint tặng mỗi vụ hơi spam": lượt gợi ý riêng mỗi vụ CHỈ ở chương 1 (đang học luật); từ chương 2 dùng kho chung / video
    caseFree: function () { var c = 1; try { c = MNProgress.curChapter(); } catch (e) {} return c <= 1 || this.tutLv ? MNSave.FREE_HINTS : 0; },
    caseHints: function () { return Math.max(0, this.caseFree() + (this.hBonus || 0) - this.hCase); },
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
        var ad = !inf && left <= 0;                     // hết lượt: dấu cộng xanh thay huy hiệu số (08/12)
        if (this.badgeLb._lb) this.badgeLb._lb.setString(inf ? '+' : String(left));
        else if (this.badgeLb.setString) this.badgeLb.setString(inf ? '+' : String(left));
        MNArt.fit(this.badgeLb, this.LO.bar.badge[2] * 0.6);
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
            // chạm lại người đang chọn = nhấc khỏi bàn; THẺ VẪN CHỌN (anh 02/12 "nhân vật mất đi, nhưng ko mất focus thẻ"):
            // vòng sáng + đung đưa thẻ giữ, thẻ khuất thì cuộn tới; undo trả lại đúng chỗ + chọn đúng người
            if (who === this.sel) { this._push(); S.pos[who] = -1; MNSound.play('erase'); this._roomGlow(who); this._save(); this.refresh(); this._scrollShow(who); return; }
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
                this.sel = this._tutOn() ? -1 : this._nextFree(k0);      // tự chọn người kế (hết người = thôi chọn); tutorial: bước sau tự chọn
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
            // kéo ra ngoài bàn / về thẻ = nhấc khỏi bàn; thẻ người đó VẪN CHỌN (anh 02/12, như chạm lại để nhấc)
            this._push(); S.pos[k] = -1; MNSound.play('erase');
            this.sel = k; this._roomGlow(k); this._save(); this.refresh(); this._scrollShow(k);
            return;
        }
        if (S.pos[k] === i) return;
        for (var j = 0; j < this.N; j++) if (S.pos[j] === i) { this.sel = j; this.refresh(); return; }   // ô có người khác: không đè
        var why = this.whyNot(i, k, true);
        if (why) { this._refuse(i, why); return; }
        // đặt / dời y như chạm: undo, bỏ X tay ở ô, tiếng, lấp lánh + bụi, tự chọn người kế
        this._push(); delete S.x[i]; S.pos[k] = i; this._placeSnd(); this._pop(i);
        this.sel = this._tutOn() ? -1 : this._nextFree(k); this._roomGlow(this.sel);
        this._save();
        this.refresh();
    },

    /**
     * Ô sáng vàng ĐÚNG BẰNG 1 ô đất (anh 03/12 "ô sáng vàng nhấp nháy gợi ý nhỏ so với ô đất"): khung b_glow có quầng mờ ngoài
     * vạch; mép NGOÀI vạch vàng đặc (alpha >= 128, đo ảnh 337 x 334: x 21..316, y 21..312) trùng đúng 4 mép ô, tâm trùng tâm ô.
     * Quầng mờ (alpha < 50 %) loang ra ngoài vạch ~4 % ô như ánh sáng. Trả sprite đã đặt cỡ + vị trí ô q.
     */
    /** Vụ hướng dẫn đang chạy: bàn không tự chọn người kế / không sáng ô gợi ý lời khai (tutorial tự chỉ ô đích). */
    _tutOn: function () { return !!(this.tut && !this.tut.over); },
    /**
     * Bỏ qua hướng dẫn giữa chừng ở vụ 1 (anh 15/12): bàn giữ nguyên, thành vụ thường - lưu tiến độ, kéo thả, gợi ý theo kho, đếm
     * sai. Banner KHÔNG bật giữa vụ (bàn dựng không chừa chỗ banner - bật sẽ đè thanh nút); vụ sau có banner như thường.
     */
    leaveTutorial: function () {
        this.tutorial = false;
        this._noBan = true;
        this.sel = this._nextFree(this.N - 1);      // người đầu tiên chưa đặt (vòng bắt đầu từ 0)
        if (this._roomLbs) { this._plKey = null; this._platesUpdate(false); }      // biển phòng hết phải tránh nút SKIP
        this.refresh();
        this._save();
    },

    _cellGlow: function (q) {
        var g = MNArt.sprite('b_glow'), c = this.cell, cl = this.cells[q], G = this.GLOWBOX;
        var sx = c / (G[2] - G[0]), sy = c / (G[3] - G[1]), cs = g.getContentSize();
        g.setScale(sx, sy);
        // tâm hộp vạch lệch tâm ảnh (px ảnh, y xuống) -> bù để tâm vạch nằm đúng tâm ô
        g.setPosition(cl.x - ((G[0] + G[2]) / 2 - cs.width / 2) * sx, cl.y + ((G[1] + G[3]) / 2 - cs.height / 2) * sy);
        return g;
    },
    GLOWBOX: [21, 21, 316, 312],
    RINGBOX: [36, 35, 746, 750],      // b_ring 784 x 784: mép ngoài vành đặc (alpha >= 128)

    /** Vòng b_ring có mép ngoài vành = đúng cạnh ô (k = 1), tâm ô q (vòng đích khi kéo - anh 03/12 cỡ bằng ô). */
    _cellRing: function (sp, q, k) {
        var c = this.cell * (k || 1), R = this.RINGBOX, cs = sp.getContentSize(), sx = c / (R[2] - R[0]), sy = c / (R[3] - R[1]), cl = this.cells[q];
        sp.setScale(sx, sy);
        sp.setPosition(cl.x - ((R[0] + R[2]) / 2 - cs.width / 2) * sx, cl.y + ((R[1] + R[3]) / 2 - cs.height / 2) * sy);
        return sp;
    },

    /** Phản hồi chạm TỨC THÌ (cảm giác chơi 2): ô sáng mềm ngay lúc ngón chạm xuống, tắt 0,15 s (nằm ở view - refresh không gỡ). */
    _pressFx: function (i) {
        if (i < 0 || !this.cells || !this.view) return;
        var g = this._cellGlow(i);
        g._press = true;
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
        this._popFrom = this._popFrom0 || null;          // kéo thả: huy hiệu bay từ chỗ ngón thả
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
        // hết lượt (anh 07/12 "khiên = mua gợi ý"): popup 2 lựa chọn - 1 khiên hoặc video
        MNPopups.hintBuy(self);
    },

    /**
     * Gợi ý: người đặt sai -> chỉ ra; không thì MNSolver.hintStep tìm người suy ra được kế tiếp (mẹo bậc thấp nhất) rồi đặt giúp,
     * câu giải thích theo mẹo (ô duy nhất / loại hàng-cột / phòng / cặp-khoá nhóm / giả định). Tên người in đậm màu người,
     * tên phòng in đậm; dải gợi ý không che ô đích, huy hiệu, thẻ người được nhắc (MNPopups.hintCard).
     */
    _doHint: function (pay, via) {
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
        if (via) src = via;                              // 'shield': mua bằng khiên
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
            var first = this.tutLv ? false : this.event ? MNProgress.eventSolve(this.idx) : this.daily ? MNProgress.dailyFirst(this.lv, this.idx) : MNSave.solve(this.lv, this.idx, { t: this.sec, h: this.hUsed });
            if (this.daily) MNSave.dailyDone(this.lv, this.idx);
            var coins = this.tutLv ? (MNSave.get().tut ? 0 : 1) : first ? 1 : 0;      // khiên (mockup t6): +1 lần giải đầu; xong hướng dẫn +1
            MNDiag.send('mn_case_win', this.lv + '_' + this.idx + ' t' + Math.floor(this.sec) + ' h' + this.hUsed);
            if (!this.tutLv) this.progRes = this._prog('onSolve', { lv: this.daily || this.event ? this.P.level || 'medium' : this.lv, idx: this.idx, h: this.hUsed, wrong: this.wrongN, first: first, daily: this.daily && first, dl: this.daily || this.event });
            if (this.event && first && this.progRes) { this.progRes.evOrn = this.idx; this.progRes.evGift = MNEvent.GIFT[this.idx] || null; MNProgress.give(this.progRes.evGift); }
            this._reveal(res, true, function () {
                MNSound.play('win');
                var bs = self.progRes && !self.daily && !self.event ? MNProgress.stars(self.lv, self.idx) : self.progRes ? self.progRes.stars : 0;
                MNPopups.solved(self, { coins: coins, first: first, stars: self.tutLv ? null : { h: self.hUsed, w: self.wrongN, best: Math.max(bs, 1) } });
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
        var self = this, P = this.P, S = this.state, c = this.cell, V = this.view, i, SL = 1.7;
        if (this.rvL && this.rvL.getParent()) this.rvL.removeFromParent(true);
        var L = this.rvL = new cc.Node();
        V.addChild(L, 30);
        // anh 12/12 "phòng sáng nhưng không được đè lên tag tên phòng": lớp tối / sáng phòng nằm TRÊN người + dấu X (dyn, z 18, thêm sau
        // nên vẽ sau) và DƯỚI biển tên phòng (z 19); chữ tên phòng 1 ô (z 17) nâng lên 19 cho cùng tầng biển
        if (this.rvD && this.rvD.getParent()) this.rvD.removeFromParent(true);
        var LD = this.rvD = new cc.Node();
        V.addChild(LD, 18);
        for (i = 0; i < (this._roomLbs || []).length; i++) if (!this._roomLbs[i].node && this._roomLbs[i].lb) this._roomLbs[i].lb.setLocalZOrder(19);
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
                pt.runAction(cc.sequence(cc.delayTime(d), cc.progressTo(0.22 * SL, 100)));
            } else { n.setOpacity(0); n.runAction(cc.sequence(cc.delayTime(d), cc.fadeIn(0.2))); }
            return n;
        };
        // nhịp mỗi người co theo số người, vòng vẽ 0,22 s chồng nhịp (so le) -> vẫn thấy khoanh từng người; cả màn ~2 s
        // (đo máy 02/12 trước sửa: 2,6 s + popup trống 0,45 s)
        // anh 03/12 "đoạn khoanh từng nhân vật cho chậm lại": cả màn x1,7 (SL) - nhịp mỗi người, vòng vẽ, kính lúp, dấu GUILTY
        var T = [], t = 0.15 * SL, per = Math.max(0.11, Math.min(0.2, 1.0 / this.N)) * SL;
        // anh 12/12: bỏ chữ "Chạm để bỏ qua" + không cho tua (màn lật bài đủ nhanh)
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
        t += 0.1 * SL;
        if (win) {
            // CAO TRÀO (anh 03/12 "khi đến khoanh đỏ 2 nhân vật cần cao trào hơn"): chậm 1 nhịp + bàn tối dần; vòng ĐỎ nạn nhân rồi hung
            // thủ vẽ mạnh (to 1,38 + nảy) kèm rung màn + tiếng trầm "dun - dun"; sợi chỉ đỏ thám tử nối 2 người (ghim 2 đầu); zoom nhẹ
            // vào giữa 2 người; dấu GUILTY đóng xuống (rung + rung máy) rồi mới popup. Chạm = tua (x5) như cũ.
            var mur = MNRules.murdererOf ? MNRules.murdererOf(P, S.pos) : P.murderer;
            if (mur === undefined || mur < 0) mur = P.murderer;
            var vq = S.pos[P.victim], mq = S.pos[mur], V0 = { x: V.getPositionX(), y: V.getPositionY(), s: V.getScale() };
            var shakeV = function (a) {
                V.stopActionByTag(91);
                var sq = cc.sequence(cc.moveBy(0.04, cc.p(-a, a * 0.5)), cc.moveBy(0.04, cc.p(2 * a, -a)), cc.moveBy(0.04, cc.p(-1.5 * a, a)),
                    cc.moveBy(0.04, cc.p(0.5 * a, -0.5 * a)));
                sq.setTag(91); V.runAction(sq);
            };
            var punch = function (n) { var k = n.getScale(); n.setScale(k * 1.25); n.runAction(cc.scaleTo(0.22, k).easing(cc.easeBackOut())); };
            var dim = null;
            T.push(cc.delayTime(t - T.tEnd)); T.tEnd = t;
            T.push(cc.callFunc(function () {
                // anh 12/12 "khi khoanh đỏ cuối ván thì phòng đó sáng lên": các ô NGOÀI phòng nạn nhân tối dần (ô vuông đúng ô đất, liền
                // nhau), phòng nạn nhân + thủ phạm giữ sáng và ấm lên (cộng sáng kem nhẹ, thở) -> mắt dồn vào căn phòng của vụ án
                var rk = vq >= 0 ? P.roomOf[vq] : -1, nq = P.n * P.n, q, lit = new cc.Node();
                dim = new cc.Node();
                dim.setCascadeOpacityEnabled(true);
                lit.setCascadeOpacityEnabled(true);
                for (q = 0; q < nq; q++) {
                    var cl = self.cells[q], inR = P.roomOf[q] === rk;
                    var lc = new cc.LayerColor(inR ? cc.color(255, 226, 150, 255) : cc.color(0, 0, 0, 255), c + 1, c + 1);
                    lc.setPosition(cl.x - c / 2 - 0.5, cl.y - c / 2 - 0.5);
                    if (inR) { if (lc.setBlendFunc) lc.setBlendFunc(cc.SRC_ALPHA, cc.ONE); lc.setOpacity(70); lit.addChild(lc); }
                    else { lc.setOpacity(160); dim.addChild(lc); }
                }
                dim.setOpacity(0); lit.setOpacity(0);
                LD.addChild(dim, 1); LD.addChild(lit, 1);
                dim.runAction(cc.fadeIn(0.45));
                lit.runAction(cc.sequence(cc.fadeIn(0.45), cc.callFunc(function () { lit.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 150), cc.fadeTo(0.6, 255)))); })));
                self._litRoom = rk;
                gl.runAction(cc.fadeOut(0.3));
            }));
            T.push(cc.delayTime(0.45));
            T.push(cc.callFunc(function () {
                if (vq >= 0) punch(ring(vq, true, 0, 1.38));
                // khoanh nạn nhân / hung thủ = ghim bần (pin) + tiếng đặt, ghim chỉ đỏ = pin (s_mark mới là bút chì - không hợp). Lưu ý:
                // Android (AudioEngine) BỎ QUA pitch - số cao độ chỉ có tác dụng trên iOS. "èeee" anh nghe 15/12 thật ra là s_win jazz cũ
                // còn trong cache engine (xem MNSound.init)
                MNSound.play('pin', 0.9); shakeV(5); self._buzz(25);
            }));
            T.push(cc.delayTime(0.42));
            T.push(cc.callFunc(function () {
                if (mq >= 0) punch(ring(mq, true, 0, 1.38));
                MNSound.play('pin', 0.8); MNSound.play('place', 0.7); shakeV(7); self._buzz(35);
            }));
            T.push(cc.delayTime(0.36));
            T.push(cc.callFunc(function () {
                if (mq < 0 || vq < 0 || mq === vq || !MNArt.has('fx_string')) return;
                // sợi chỉ đỏ: ProgressTimer ngang chạy từ nạn nhân sang hung thủ (vẽ ra), ghim đồng 2 đầu
                var a = self.cells[vq], b = self.cells[mq], dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy);
                var sp = MNArt.sprite('fx_string'), cs = sp.getContentSize();
                var pt = typeof cc.ProgressTimer === 'function' ? new cc.ProgressTimer(sp) : null, n = pt || sp;
                n.setScale(len / cs.width, Math.max(0.6, c * 0.16 / cs.height));
                n.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2);
                n.setRotation(-Math.atan2(dy, dx) * 180 / Math.PI);
                L.addChild(n, 5);
                if (pt) { pt.setType(cc.ProgressTimer.TYPE_BAR); pt.setMidpoint(cc.p(0, 0.5)); pt.setBarChangeRate(cc.p(1, 0)); pt.setPercentage(0); pt.runAction(cc.progressTo(0.3, 100)); }
                var pins = [a, b];
                for (var k = 0; k < 2; k++) {
                    var pn = MNArt.sprite('fx_pin', c * 0.3);
                    pn.setPosition(pins[k].x, pins[k].y);
                    L.addChild(pn, 6);
                    MNUi.Fx.popIn(pn, k * 0.3, undefined, 1.8);
                }
                MNSound.play('pin');
            }));
            T.push(cc.delayTime(0.4));
            T.push(cc.callFunc(function () {
                if (mq < 0 || vq < 0) return;
                // zoom nhẹ 1,08 quanh giữa 2 người (V gốc toạ độ tại vị trí V: p' = m + (p - m) * k)
                var a = self.cells[vq], b = self.cells[mq], k = 1.08, mx = V0.x + (a.x + b.x) / 2 * V0.s, my = V0.y + (a.y + b.y) / 2 * V0.s;
                V.runAction(cc.spawn(cc.scaleTo(0.4, V0.s * k), cc.moveTo(0.4, cc.p(mx + (V0.x - mx) * k, my + (V0.y - my) * k))).easing(cc.easeSineOut()));
            }));
            T.push(cc.delayTime(0.3));
            T.push(cc.callFunc(function () {
                if (mq < 0) return;
                var b = self.cells[mq], st = MNArt.sprite('c_guilty', c * 1.35), k0 = st.getScale();
                // dấu GUILTY nằm TRÊN hết, trọn trong khung bàn (anh 03/12 "nhãn Guilty đang bị đè": dòng "Chạm để tua" z 6 đè lên dấu,
                // dấu ở hàng dưới cùng lòi ra ngoài khung): hộp xoay -12 độ kẹp trong bàn, dòng "Chạm để tua" mờ đi khi dấu đóng
                var sw = MNArt.w(st), sh = MNArt.h(st), R12 = 12 * Math.PI / 180;
                var hx = (sw * Math.cos(R12) + sh * Math.sin(R12)) / 2, hy = (sw * Math.sin(R12) + sh * Math.cos(R12)) / 2;
                var sx = Math.max(self.gx + hx + 4, Math.min(self.gx + self.G - hx - 4, b.x));
                var sy = Math.max(self.gy + hy + 4, Math.min(self.gy + self.G - hy - 4, b.y - c * 0.32));
                st.setPosition(sx, sy);
                st.setRotation(-12);
                st.setScale(k0 * 2.6); st.setOpacity(0);
                st._guilty = true;
                L.addChild(st, 8);
                // đập: rơi nhanh (ease-in) rồi chạm -> rung màn + rung máy + bụi vòng
                st.runAction(cc.sequence(cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.16, k0 * 0.94).easing(cc.easeIn(2.5))),
                    cc.callFunc(function () { shakeV(9); self._buzz(60); MNSound.play('place', 0.6); self._fxOnce(L, 'fx_ring', sx, sy, c * 1.4, 0.4, 1.4, 0.3, 9, 230); }),
                    cc.scaleTo(0.12, k0).easing(cc.easeBackOut())));
            }));
            T.push(cc.delayTime(0.75));   // thủ phạm: dừng nhấn trên dấu GUILTY
            T.push(cc.callFunc(function () {
                // trả zoom (popup sắp phủ); tối giữ nguyên dưới popup
                V.runAction(cc.spawn(cc.scaleTo(0.25, V0.s), cc.moveTo(0.25, cc.p(V0.x, V0.y))));
            }));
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
        // xong hướng dẫn -> SẢNH + giới thiệu chương 1 (luồng người mới anh đồng ý 02/12: LET'S GO trong giới thiệu mới vào vụ 1)
        if (this.tutLv) { this.scene.toLobby(); return; }
        if (this.daily) { this.toLobby(true); return; }                            // vụ hôm nay: về sảnh (lịch / chuỗi cập nhật)
        if (this.event) { MNEvent.reopen = true; this.toLobby(true); return; }    // vụ sự kiện: về sảnh, mở lại màn sự kiện (vụ kế sáng)
        // cốt truyện (anh 12/12): bảng chương sau mỗi vụ, chương vừa xong -> cảnh chốt chương (mảnh di chúc / thư trêu + đoán)
        if (!this._storyShown && typeof MNStoryUI !== 'undefined') {
            this._storyShown = true;
            if (MNStoryUI.afterCase(this, function () { self.nextCase(); })) return;
        }
        MNAds.interAfter(MNSave.get().done, 'next', function () {
            // khoá theo chương (anh 07/12): vụ chưa giải kế tiếp trong CHƯƠNG của vụ vừa giải; chương xong -> chương đang chơi (đã xem
            // lời dẫn); chương mới chưa xem lời dẫn -> về sảnh (sảnh tự mở lời dẫn như cũ)
            var c0 = MNProgress.chapterOf(self.lv, self.idx), nc = MNChapter.nextCase(c0);
            if (!nc) {
                var cur = MNProgress.curChapter();
                nc = MNProgress.chapter(cur).seen ? MNChapter.nextCase(cur) : null;
            }
            if (nc) self.scene.startCase(nc.lv, nc.idx); else self.scene.toLobby();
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
        if (this._revealing) return true;      // anh 12/12: màn lật bài không tua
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
     * Kéo thả (anh 01/12 + 02/12 "thêm option kéo nhân vật từ thẻ lên phòng"), song song với chạm:
     *  - huy hiệu NHẤC lên dưới ngón (to 1,18 lần, bóng đổ), nổi trên ngón 0,4 ô; ô đích sáng (đỏ = không đặt được, luật như chạm);
     *    ô đích tính theo TÂM huy hiệu (dropCell hít ô đặt được gần nhất);
     *  - thả ô đặt được = y như chạm (tiếng, lấp lánh, bụi vàng, tem lời khai, undo); thả chỗ khác: thẻ -> huy hiệu bay về thẻ;
     *    huy hiệu trên bàn kéo ra ngoài bàn / về thẻ = nhấc khỏi bàn (bay về thẻ, thẻ vẫn chọn); vào ô bị chặn = bay về ô cũ;
     *  - vùng thẻ (luôn cuộn): kéo CHÉO hoặc giữ >= 0,15 s rồi kéo = kéo người; kéo DỌC = cuộn, nhưng cuộn mà ngón ra khỏi mép trên
     *    vùng thẻ (đi lên bàn) thì chuyển sang kéo người. Không dùng cc.ScrollView (bẫy nuốt chạm JSB): cuộn tự làm (_scrollTouch).
     */
    _dragTouch: function (phase, x, y) {
        var d = this._dg, S = this.state, self = this;
        // hướng dẫn chỉ CHẠM (anh 03/12 "Hướng dẫn thì touch, ko kéo"): không nhấc thẻ / huy hiệu, kể cả kéo huy hiệu về vùng thẻ
        if (this.tutorial) { this._dg = null; return false; }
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
            if (k >= 0) this._dg = { k: k, x0: x, y0: y, t0: Date.now(), card: fromCard, on: false, sel0: this.sel, from: S.pos[k] };
            return false;
        }
        if (!d) return false;
        var thr = this._dpU ? this._dpU * 10 / 11 : 26, LIFT = this.cell * 0.4;
        if (phase === 'moved' && !d.on) {
            if (d.scroll) {
                // đang cuộn dọc: ngón kéo tiếp lên tới KHUNG BÀN (qua hẳn ruy băng) -> thành kéo người; vuốt cuộn dài lố lên ruy
                // băng vẫn chỉ là cuộn (không nhấc nhầm người)
                if (!(this.band && y > this.band.hi - 10)) return false;
            } else {
                var dx = Math.abs(x - d.x0), dy = Math.abs(y - d.y0);
                if (dx + dy < thr) return false;
                if (d.card && this.scr && Date.now() - d.t0 < 150 && dx < dy * 0.7) {
                    d.scroll = true;                       // vuốt dọc nhanh trên thẻ = cuộn (chờ xem có kéo ra khỏi vùng thẻ không)
                    return false;
                }
            }
            d.on = true;
            if (this._bst && this._bst.down) MNUi.press(this._bst, this.btns, 'cancelled', x, y);
            this._cellDown = -1;
            this._sd = null;
            this.sel = d.k;
            // huy hiệu nhấc: bóng (chính ảnh, tô đen mờ, lệch xuống phải) + ảnh; to dần 1 -> 1,18 (nảy nhẹ)
            var av = MNArt.avatar(this.P.chars[d.k]), gh = new cc.Node();
            gh.setCascadeOpacityEnabled(true);
            var shd = MNArt.sprite(av, this.cell * 0.95), img = MNArt.sprite(av, this.cell * 0.95);
            shd.setColor(cc.color(0, 0, 0));
            shd.setOpacity(85);
            shd.setPosition(this.cell * 0.07, -this.cell * 0.13);
            gh.addChild(shd, 0);
            gh.addChild(img, 1);
            gh.setPosition(x, y + LIFT);
            gh.setOpacity(225);                                   // hơi trong: ô đích sáng dưới vẫn thấy
            this.view.addChild(gh, 40);
            gh.runAction(cc.scaleTo(0.12, 1.18).easing(cc.easeBackOut()));
            d.gh = gh;
            // ô đích: CHỈ vòng tròn (anh 03/12 "hiện cả vòng vàng và ô vuông vàng, nên hiện vòng vàng thôi") - vòng TRÊN huy hiệu nhấc,
            // mép ngoài vành = đúng cạnh ô (huy hiệu 0,84 ô lọt trong vành)
            d.ring = MNArt.sprite('b_ring');
            d.ring.setVisible(false);
            this.view.addChild(d.ring, 41);
            this.refresh();
            MNSound.play('select');
        }
        if (!d.on) return false;
        if (phase === 'moved') {
            d.gh.setPosition(x, y + LIFT);                          // nổi trên ngón tay
            var t = this.dropCell(x, y + LIFT, d.k), bad = t >= 0 && S.pos[d.k] !== t && (this._takenBy(t, d.k) >= 0 || !!this.whyNot(t, d.k, true));
            d.ring.setVisible(t >= 0);
            if (t >= 0) {
                this._cellRing(d.ring, t);
                d.ring.setColor(bad ? cc.color(255, 110, 90) : cc.color(255, 255, 255));
            }
            d.t = t; d.bad = bad;
            // ô gợi ý nhấp nháy: ẩn đúng ô đang nhắm (đặt được), các ô khác giữ nguyên
            if (this._hintG && this._hintG._hintGlow) this._hintG.setVisible(!(t >= 0 && !bad && t === this._hintCell));
            return true;
        }
        if (phase === 'ended' || phase === 'cancelled') {
            var tc = phase === 'ended' ? this.dropCell(x, y + LIFT, d.k) : -2, gx = d.gh.getPositionX(), gy = d.gh.getPositionY();
            if (d.ring.getParent()) d.ring.removeFromParent(true);
            this._dg = null;
            if (this._hintG && this._hintG._hintGlow && this._hintG.getParent()) this._hintG.setVisible(true);
            var gone = function () { if (d.gh && d.gh.getParent()) d.gh.removeFromParent(true); d.gh = null; };
            // huy hiệu bay về (thẻ / ô cũ) rồi tan; bay xong mới hiện lại chỗ cũ không cần (huy hiệu cũ đã hết mờ ở refresh)
            var fly = function (p) {
                if (!p) { gone(); return; }
                var g = d.gh;
                g.stopAllActions();
                g.runAction(cc.sequence(cc.spawn(cc.moveTo(0.22, p).easing(cc.easeSineOut()), cc.scaleTo(0.22, 0.7), cc.fadeTo(0.22, 90)),
                    cc.callFunc(function () { gone(); })));
            };
            var toCard = function (k) {
                var cd = self.cards[k];
                if (!cd) return null;
                var cy = cd.y0 + (self.scr ? self.scr.off : 0);
                if (self.scr) cy = Math.max(self.scr.bot + 20, Math.min(self.scr.top - 20, cy));
                return cc.p(cd.x - cd.w * 0.32, cy);
            };
            var toCell = function (i) { return i >= 0 ? cc.p(self.cells[i].x, self.cells[i].y) : null; };
            // huỷ / thả về chính ô cũ / thẻ thả ngoài bàn: không đổi gì, người chọn như trước khi kéo (anh 01/12)
            if (tc === -2 || (tc >= 0 && S.pos[d.k] === tc)) { this.sel = d.sel0; this.refresh(); fly(d.card ? toCard(d.k) : toCell(S.pos[d.k])); return true; }
            if (tc < 0 && d.card) { this.sel = d.sel0; this.refresh(); fly(toCard(d.k)); return true; }
            if (tc < 0) { this.dropTo(d.k, -1); fly(toCard(d.k)); return true; }                    // huy hiệu ra ngoài bàn = nhấc
            var before = S.pos[d.k];
            this._popFrom0 = { x: gx, y: gy };
            this.dropTo(d.k, tc);
            this._popFrom0 = null;
            if (S.pos[d.k] === tc) { gone(); return true; }          // đặt được: huy hiệu bay từ chỗ ngón thả vào ô (_pop)
            this.refresh();                                           // bị chặn / ô có người: dựng lại (huy hiệu cũ hết mờ)
            fly(before >= 0 ? toCell(before) : toCard(d.k));
            return true;
        }
        return false;
    },

    /** Người khác (không phải k) đang đứng ở ô i: chỉ số người, không có = -1. */
    _takenBy: function (i, k) {
        for (var j = 0; j < this.N; j++) if (j !== k && this.state.pos[j] === i) return j;
        return -1;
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
     * Ô thả khi kéo: ô dưới TÂM huy hiệu (anh 02/12 "đặt theo tâm avatar"); ô đó không đặt được thì hít ô ĐẶT ĐƯỢC kề bên nếu tâm
     * cách mép ô đó <= 0,4 ô (thả lệch mép vẫn ăn - cảm giác chơi 9; trước 0,5 làm tâm ô bị chặn cũng hít sang ô bên, không bao giờ
     * đỏ); vòng đích luôn chỉ đúng ô sẽ đặt. Ô của chính người đó cũng tính (thả về chỗ cũ); không ô nào đặt được thì trả ô dưới tâm
     * (vòng đỏ + lý do), ngoài bàn = -1.
     */
    dropCell: function (x, y, k) {
        var n = this.P.n, c = this.cell, S = this.state, fx = (x - this.gx) / c, fy = (this.gy + this.G - y) / c, SN = 0.401;     // 0,4 ô (+ dư số thực)
        var best = -1, bd = 1e9, r, q, j;
        for (r = Math.floor(fy - SN); r <= Math.floor(fy + SN); r++) for (q = Math.floor(fx - SN); q <= Math.floor(fx + SN); q++) {
            if (r < 0 || q < 0 || r >= n || q >= n) continue;
            var dx = Math.max(q - fx, 0, fx - (q + 1)), dy = Math.max(r - fy, 0, fy - (r + 1));
            if (dx > SN || dy > SN) continue;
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
