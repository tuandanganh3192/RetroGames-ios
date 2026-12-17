// FILE: src/jsGames/ManorMysteries/MNTutorial.js
/**
 * Màn hướng dẫn tương tác lần đầu (anh 30/11, viết lại 02/12): vụ "tutorial" 4x4 viết tay (levels/tutorial.json, kiểm duy nhất
 * nghiệm), mỗi bước dạy đúng 1 ý, câu ngắn <= 2 dòng. Inspector Hale chào trước rồi mới vào luật; đủ 3 nghi phạm A -> B -> C rồi
 * mới tới nạn nhân V. Chỉ phần đang nói sáng (nhiều lỗ: bước đặt người trên bàn thì THẺ người đó vẫn sáng), ngón tay chỉ vào
 * CHÂN DUNG (đầu ngón ở ngực, thân tay thòng xuống dưới - không che mặt, không che lời khai), Hale + bóng thoại đứng chỗ không
 * che lỗ sáng lẫn bàn tay; chữ + "Chạm để tiếp tục" canh giữa MẶT kem của bóng thoại (đo alpha tt_bubble, FACE).
 *
 *   B.tut = new MNTutorial(B)   (MNBoard dựng khi lv === 'tutorial');  B.tut.touch(phase, x, y) -> true = đã nuốt chạm
 *   Xong / Skip -> MNSave.get().tut = true. Cheat "Chơi lại hướng dẫn" -> MNTutorial.replay(scene).
 * Bước: wait 'tap' (chạm bất kỳ) | 'rect' (chạm đúng vùng hit) | 'pos' (người k đứng ô c) | 'done' (đã nộp đúng).
 */
function MNTutorial(B, coach) {
    this.B = B;
    this.i = -1;
    this.coach = coach || null;          // { id, steps }: vài câu Hale ở vụ thường (anh 12/12: đầu vụ 2), xong ghi MNSave.coach[id]
    this.node = new cc.Node();
    this.node.setCascadeOpacityEnabled(true);
    B.st.addChild(this.node, 850);
    this.steps = coach ? coach.steps : this._steps();
    if (!coach) {
        // bàn mở sẵn chọn người đầu (sel 0): tutorial bỏ chọn - thẻ chỉ sáng khi tới bước "chạm thẻ" (anh 03/12 chỉ phần đang dạy sáng)
        B.sel = -1;
        B.refresh();
        this._skipBtn();
    }
    MNDiag.send('mn_tut', coach ? 'coach ' + coach.id : 'start');
    this.next();
}

/** Mặt kem tt_bubble (1126 x 491, y xuống, đo màu kem liền khối quanh tâm): [y, x0, x1] mỗi 16 px; đuôi dưới trái không tính. */
MNTutorial.FACE = { w: 1126, h: 491, rows: [[52, 290, 846], [68, 204, 931], [84, 159, 973], [100, 127, 1002], [116, 105, 1025],
    [132, 88, 1041], [148, 73, 1055], [164, 60, 1066], [180, 52, 1074], [196, 46, 1079], [212, 42, 1083], [228, 40, 1085],
    [244, 40, 1084], [260, 43, 1081], [276, 47, 1075], [292, 54, 1069], [308, 62, 1059], [324, 76, 1047], [340, 93, 1031],
    [356, 113, 1011], [372, 125, 986], [388, 123, 947], [404, 118, 876]] };

MNTutorial.prototype = {
    // ---------------------------------------------------------------- kịch bản (vụ tutorial: A ghế ô 5, B thảm ô 14, C cạnh chậu cây ô 3, V ô 8)
    _steps: function () {
        var B = this.B, self_ = this;
        var card = function (k) { return function () { var c = B.cards[k]; return { x: c.x, y: c.y, w: c.w + 16, h: c.h + 16 }; }; };
        var cell = function (q) { return function () { var c = B.cells[q], s = B.cell; return { x: c.x, y: c.y, w: s + 10, h: s + 10 }; }; };
        // lỗ sáng cả bàn = cả KHUNG (biển viền ngoài nằm giữa dải khung, ló ra ngoài <= ~10 đv - anh 03/12) + lề 15
        var board = function () { var F = (B.Fw || B.G / 0.927) + 30; return { x: B.gx + B.G / 2, y: B.gy + B.G / 2, w: F, h: F }; };
        var btn = function (b) { return function () { return { x: b.x, y: b.y, w: b.w + 24, h: b.h + 24 }; }; };
        // ngón tay: chân dung thẻ k (đầu ngón ở ngực, dưới mặt) | tâm ô / nút (đầu ngón lệch phải-dưới tâm)
        var face = function (k) { return function () { return self_._avatar(k); }; };
        var at = function (f) { return function () { var r = f(); return { x: r.x + Math.min(30, r.w * 0.12), y: r.y - Math.min(18, r.h * 0.1), w: 112 }; }; };
        // tay chỉ XUỐNG từ phía trên (nút sát đáy: tay chỉ từ dưới lên bị mép màn / thanh che - anh 03/12)
        var above = function (f) { return function () { var r = f(); return { x: r.x, y: r.y + r.h / 2 - 16, w: 112, down: true }; }; };
        // dải sáng HÀNG / CỘT của ô người k đang đứng (bước 5 "1 người / hàng / cột": phần còn lại tối)
        var line = function (k, col) { return function () {
            var q = B.state.pos[k], c = B.cells[q], s = B.cell;
            return col ? { x: c.x, y: B.gy + B.G / 2, w: s + 10, h: B.G + 10, nc: true } : { x: B.gx + B.G / 2, y: c.y, w: B.G + 10, h: s + 10, nc: true };
        }; };
        return [
            { t: 'tut1', wait: 'tap' },                                                                   // chào
            { t: 'tut2', f: card(3), wait: 'tap', near: true },                                           // nạn nhân + luật hung thủ (Hale đứng sát thẻ Victor)
            { t: 'tut3', f: card(0), hit: card(0), hand: face(0), wait: 'rect' },                         // A: chạm thẻ
            { t: 'tut4', f: board, also: card(0), hit: cell(5), hand: at(cell(5)), ring: cell(5), wait: 'pos', k: 0, c: 5, no: 'tutNo1', hold: true },
            // anh 03/12: đặt Agatha xong CHƯA hiện X; tới câu này hàng + cột của cô sáng, X xám hiện LAN từ gần ra xa (~90 ms / nấc,
            // nảy + tiếng tách), xong nhấp sáng 1 lần. Chạm khi đang lan = tua tới cuối (chạm tiếp mới sang bước sau)
            { t: 'tut5', f: line(0, false), also: line(0, true), wait: 'tap', spread: 0, quiet: true, band: true },
            { t: 'tut6', f: card(1), hit: card(1), hand: face(1), wait: 'rect' },                         // B: đồ đạc chặn, thảm đứng được
            { t: 'tut7', f: board, also: card(1), hit: cell(14), hand: at(cell(14)), ring: cell(14), wait: 'pos', k: 1, c: 14, no: 'tutNo2' },
            { t: 'tut8', f: card(2), hit: card(2), hand: face(2), wait: 'rect' },                         // C: cạnh chậu cây
            { t: 'tut9', f: board, also: card(2), hit: cell(3), hand: at(cell(3)), ring: cell(3), wait: 'pos', k: 2, c: 3, no: 'tutNo3' },
            { t: 'tut10', f: btn(B.hintBtn), wait: 'tap' },                                               // bóng đèn gợi ý (giới thiệu)
            { t: 'tut11', f: card(3), hit: card(3), hand: face(3), wait: 'rect' },                        // V: chạm thẻ
            { t: 'tut12', f: board, also: card(3), hit: cell(8), hand: at(cell(8)), ring: cell(8), wait: 'pos', k: 3, c: 8, no: 'tutNo4' },
            { t: 'tut13', f: btn(B.bSubmit), hit: btn(B.bSubmit), hand: above(btn(B.bSubmit)), room: true, wait: 'done' }   // phòng Victor + Basil sáng
        ];
    },

    /** Chân dung thẻ k (đv stage): tâm + cỡ lỗ chân dung; đầu ngón tay ở ngực (0,3 cao dưới tâm, hơi phải) - mặt ở nửa trên. */
    _avatar: function (k) {
        var B = this.B, c = B.cards[k], h = B.cardV.hole, cw = B.cardW, ch = c.h;
        var px = c.x - cw / 2 + (h[0] + h[1]) / 2 * cw, py = c.y + ch / 2 - (h[2] + h[3]) / 2 * ch;
        var hw = (h[1] - h[0]) * cw, hh = (h[3] - h[2]) * ch;
        return { x: px + hw * 0.1, y: py - hh * 0.3, w: Math.max(84, Math.min(104, hw * 0.86)), pw: hw, ph: hh, px: px, py: py };
    },

    next: function () {
        var B = this.B;
        this.i++;
        var s = this.steps[this.i];
        if (!s) { this.finish(false); return; }
        if (s.pre) s.pre();
        // người cần đặt ở bước này = người đang chọn (thẻ đã chạm ở bước trước)
        if (s.k !== undefined && B.state.pos[s.k] < 0) { B.sel = s.k; B.mode = 'place'; B.refresh(); }
        if (s.hold) { B._axHold = {}; B._axHold[s.k] = 1; }
        // bước 5: tắt người kế bàn tự chọn sau khi đặt (Basil) + ô vàng gợi ý thảm của anh ta - chỉ còn dải hàng / cột + X lan
        // (anh 03/12 "rối đúng lúc dạy X"); bước 6 "Tap Basil" chọn lại như thường
        if (s.quiet) { B.sel = -1; B._roomGlow(-1); B.refresh(); }
        this.cur = s;
        this.holes = [];
        if (s.f) this.holes.push(s.f());
        if (s.also) this.holes.push(s.also());
        if (s.room) this.holes = this.holes.concat(this._roomHoles());
        this.rect = this.holes[0] || null;
        this._draw();
        if (s.spread !== undefined) this._spread(s.spread);
        MNDiag.send('mn_tut', 'step ' + (this.i + 1));
    },

    /** Thả X xám đã giữ của người k: chờ huy hiệu bay vào xong (0,35 s) rồi X lan theo khoảng cách hàng / cột, xong nhấp sáng. */
    SPREAD: { wait: 0.35, step: 0.09, flash: 0.32 },
    _spread: function (k) {
        var B = this.B, self = this, P = this.SPREAD;
        this._spreading = true;
        this._spreadAct = cc.sequence(cc.delayTime(P.wait), cc.callFunc(function () { self._spreadGo(k); }));
        this.node.runAction(this._spreadAct);
    },
    _spreadGo: function (k) {
        var B = this.B, self = this, P = this.SPREAD, q, dMax = 0;
        if (!B._axHold) return;
        B._axHold = null;
        B._axFrom = [B.state.pos[k]];
        B._xStep = P.step; B._xTick = {};
        B.refresh();
        B._xStep = 0; B._xTick = null;
        var add = B._axIn || {};
        for (q in add) dMax = Math.max(dMax, add[q]);
        this._spreadAdd = add;
        this._spreadAct = cc.sequence(cc.delayTime(P.step * dMax + 0.3), cc.callFunc(function () { self._spreadEnd(); }));
        this.node.runAction(this._spreadAct);
    },
    /** Kết thúc lan (hết giờ hoặc chạm tua): mọi X về cỡ cuối, nhấp sáng vàng 1 lần. */
    _spreadEnd: function () {
        var B = this.B, q;
        if (!this._spreading) return;
        if (this._spreadAct) { this.node.stopAction(this._spreadAct); this._spreadAct = null; }
        if (B._axHold) {          // chạm tua trước khi X kịp thả: thả ngay (không lan)
            var k = this.cur && this.cur.spread;
            B._axHold = null; B._axFrom = [B.state.pos[k || 0]]; B.refresh();
            this._spreadAdd = B._axIn || {};
        }
        this._spreading = false;
        for (q in this._spreadAdd || {}) {
            var xe = B._xN && B._xN[q];
            if (!xe || !xe.node) continue;
            var mx = xe.node, s0 = mx._s0 || mx.getScale(), c0 = mx.getColor();
            mx.stopAllActions();
            mx.setScale(s0); mx.setRotation(0); mx.setOpacity(mx._op || 255);
            mx.runAction(cc.sequence(cc.spawn(cc.tintTo(0.12, 255, 226, 130), cc.scaleTo(0.12, s0 * 1.22).easing(cc.easeSineOut())),
                cc.spawn(cc.tintTo(this.SPREAD.flash, c0.r, c0.g, c0.b), cc.scaleTo(this.SPREAD.flash, s0).easing(cc.easeSineInOut()))));
        }
        this._spreadAdd = null;
    },

    /**
     * Lỗ sáng = phòng của nạn nhân (bước 13 "chỉ Basil ở cùng phòng với nạn nhân", anh 03/12): phòng không chữ nhật nên mỗi hàng
     * một dải ô liền (lề 5 đv); không góc vàng (nc) - góc vàng chỉ quanh nút SUBMIT.
     */
    _roomHoles: function () {
        var B = this.B, P = B.P, n = P.n, c = B.cell, vq = B.state.pos[P.victim], out = [], r, q, a;
        if (vq < 0) return out;
        var k = P.roomOf[vq];
        for (r = 0; r < n; r++) {
            a = -1;
            for (q = 0; q <= n; q++) {
                var inK = q < n && P.roomOf[r * n + q] === k;
                if (inK && a < 0) a = q;
                if (!inK && a >= 0) {
                    var x0 = B.cells[r * n + a].x - c / 2 - 5, x1 = B.cells[r * n + q - 1].x + c / 2 + 5;
                    out.push({ x: (x0 + x1) / 2, y: B.cells[r * n + a].y, w: x1 - x0, h: c + 10, nc: true });
                    a = -1;
                }
            }
        }
        return out;
    },

    /** Kiểm điều kiện bước sau mỗi chạm (board đã xử lý xong). */
    check: function () {
        var s = this.cur, S = this.B.state;
        if (!s) return;
        var ok = s.wait === 'pos' ? S.pos[s.k] === s.c : s.wait === 'done' ? this.B.done : false;
        if (!ok || this._placing) return;
        if (s.wait !== 'pos') { this.next(); return; }
        // anh 03/12 "sau khi đặt nhân vật, delay 1 xíu để nhân vật rõ ở ô rồi mới chuyển sang step tiếp": huy hiệu hạ vào ô (nảy) +
        // đứng yên rõ ràng PLACE_HOLD.stand rồi mới qua bước; tay chỉ / ô sáng tắt ngay; chặn chạm suốt lúc chờ
        var self = this, P = this.PLACE_HOLD;
        this._placing = true;
        if (this._handN) { this._handN.stopAllActions(); this._handN.runAction(cc.fadeOut(0.15)); }
        if (this._ringN) { this._ringN.stopAllActions(); this._ringN.runAction(cc.fadeOut(0.15)); }
        this.node.runAction(cc.sequence(cc.delayTime(P.land + P.stand), cc.callFunc(function () { self._placing = false; if (!self.over) self.next(); })));
    },
    PLACE_HOLD: { land: 0.35, stand: 0.7 },

    // ---------------------------------------------------------------- chạm: chỉ cho chạm phần đang dạy
    touch: function (phase, x, y) {
        var s = this.cur, B = this.B;
        if (!s || this.over) return false;
        if (this.skip && this._hit(this.skip, x, y, 10)) {
            if (phase === 'ended') this.finish(true);
            return true;
        }
        if (this._placing) return true;         // vừa đặt người: đứng yên cho rõ, không nhảy bước
        if (s.wait === 'tap') {
            if (phase === 'ended') {
                if (this.say && MNUi.Fx.telling(this.say)) MNUi.Fx.tellDone(this.say);      // chạm khi Hale đang kể = hiện hết câu
                else if (this._spreading) this._spreadEnd(); else this.next();
            }
            return true;
        }
        var r = s.hit ? s.hit() : this.rect;
        // hướng dẫn chỉ CHẠM (anh 03/12 "Hướng dẫn thì touch, ko kéo"): bàn tắt kéo khi tutorial (MNBoard._dragTouch).
        // Ghi điểm đặt ngón để biết lượt này là KÉO (đi xa hơn ngưỡng kéo của bàn) hay CHẠM
        if (phase === 'began') { this._pass = this._hit(r, x, y, 0); this._t0 = { x: x, y: y }; this._mv = false; }
        else if (this._t0 && !this._mv) {
            var thr = B._dpU ? B._dpU * 10 / 11 : 26;
            if (Math.abs(x - this._t0.x) + Math.abs(y - this._t0.y) >= thr) this._mv = true;
        }
        if (this._pass) {
            if (phase === 'ended') {
                var inside = this._hit(r, x, y, 0);
                this._pass = false;
                B._touch2(phase, x, y);
                if (s.wait === 'rect') { if (inside) this.next(); }
                else this.check();
                return true;
            }
            return false;
        }
        // chạm sai chỗ: ô sai rung + Hale nhắc nhẹ (không phạt). Cử chỉ KÉO thì bỏ qua im lặng (anh 03/12): kéo thẻ thả đúng ghế mà
        // Hale bảo "Not there!" là ngược - hướng dẫn chỉ dạy chạm, kéo không làm gì cả
        if (phase === 'ended' && s.no && !this._mv) {
            var q = B.cellAt(x, y);
            if (q >= 0) {
                // anh 03/12 "2 vòng tròn đè lên nhau": ô sai = ô vuông đỏ đúng bằng ô đất (cùng kiểu ô gợi ý), không vòng quanh vật
                var wr = B._cellGlow(q);
                wr._tutWrong = true;
                wr.setColor(cc.color(255, 96, 80));
                this.layer.addChild(wr, 3);
                MNUi.Fx.shake(wr);
                wr.runAction(cc.sequence(cc.delayTime(0.5), cc.fadeOut(0.3), cc.removeSelf()));
                this._say(MNText.T[s.no]);
                MNSound.play('wrong');
            }
        }
        return true;
    },

    _hit: function (r, x, y, pad) { return Math.abs(x - r.x) <= r.w / 2 + pad && Math.abs(y - r.y) <= r.h / 2 + pad; },

    // ---------------------------------------------------------------- vẽ: tối quanh các lỗ sáng + góc vàng + Hale + bóng thoại + ngón tay
    _draw: function () {
        var B = this.B, s = this.cur, n = this.node, k;
        if (this.layer) this.layer.removeFromParent(true);
        this.say = null; this.sayN = null;       // nằm trong layer cũ: đã gỡ cùng layer (JSB nhả node)
        var L = this.layer = new cc.Node();
        n.addChild(L, 0);
        this._bandClear();
        if (s.band) this._bandFx(L);
        else this._dim(L, this.holes);
        // 4 góc vàng (1 mảnh Codex xoay 0/90/180/270) thở sáng quanh mỗi lỗ
        for (k = 0; k < this.holes.length; k++) if (!this.holes[k].nc) this._corners(L, this.holes[k]);
        this._ringN = null; this._handN = null;
        if (s.ring) {
            // anh 03/12 "tay chỉ như có 2 vòng tròn đè lên nhau" (vòng tt_ring trùng viền thảm tròn): ô đích = MỘT ô vuông vàng nhấp nháy
            // đúng bằng ô đất (B._cellGlow, như ô gợi ý trong bàn chơi), không vẽ vòng quanh vật
            var ring = this._ringN = B._cellGlow(s.c);
            L.addChild(ring, 3);
            ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 255))));
        }
        this.handBox = null;
        if (s.hand) {
            var hr = s.hand(), hand = MNArt.sprite('tt_hand', hr.w), dn = hr.down ? -1 : 1;
            hand.setAnchorPoint(0.468, 0.985);      // đầu ngón trỏ (đo alpha tt_hand 262 x 419: đỉnh ngón x 0,468)
            hand.setPosition(hr.x, hr.y);
            if (hr.down) hand.setRotation(180);     // chỉ xuống: xoay quanh đầu ngón, thân tay nằm TRÊN điểm chỉ
            L.addChild(hand, 6);
            this._handN = hand;
            var hh = MNArt.h(hand);
            // hộp tránh tính cả nhịp chạm (tay lùi 22 đv dọc trục) + lề 22: [đầu ngón - 15 .. cổ tay + 46]
            this.handBox = hr.down ? { x: hr.x + hr.w * 0.468 - hr.w / 2, y: hr.y + (hh + 31) / 2, w: hr.w, h: hh + 61 }
                : { x: hr.x - hr.w * 0.468 + hr.w / 2, y: hr.y - (hh + 31) / 2, w: hr.w, h: hh + 61 };
            // nhịp chạm: ngón đi dọc trục ngón (lên - xuống), không quẹt ngang qua mặt / chữ
            hand.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.45, cc.p(hr.x, hr.y - 22 * dn)).easing(cc.easeSineInOut()),
                cc.moveTo(0.45, cc.p(hr.x, hr.y)).easing(cc.easeSineInOut()))));
        }
        this._npc(L);
    },

    /**
     * Dải sáng bước 5 (anh 03/12 "ô sáng đúng nhưng nhìn xấu do chỗ có tường, chỗ không"; anh chọn phương án B trong 3 phương án
     * A / B / C, tờ today_0312/tut_dai_sang_ABC.jpg): tối nhẹ 22 %, 2 dải "bút dạ quang" kem trong 30 % + viền vàng mảnh bo góc
     * (mảnh khung b_glow) phủ lên hàng / cột (tường vẫn thấy dưới dải), dải chạy dài ra từ ô Agatha về 2 phía (0,3 s) rồi X lan.
     */
    _bandClear: function () {
        for (var i = 0; i < (this._bandNs || []).length; i++) if (this._bandNs[i].getParent()) this._bandNs[i].removeFromParent(true);
        this._bandNs = [];
    },
    _bandFx: function (L) {
        var B = this.B, R = this.holes[0], C = this.holes[1], k = B.cell / 295 * 0.72, self = this;
        var rb = { x0: R.x - R.w / 2, x1: R.x + R.w / 2, y0: R.y - R.h / 2, y1: R.y + R.h / 2 };
        var cb = { x0: C.x - C.w / 2, x1: C.x + C.w / 2, y0: C.y - C.h / 2, y1: C.y + C.h / 2 };
        this._dim(L, this.holes, 56);
        this._bandNs = this._bandNs || [];
        var q = B.state.pos[this.cur.spread || 0], ac = B.cells[q], t = 24 * k;
        // dải nằm TRONG bàn (B.view z 16): trên sàn + tường (13) + đồ (15), DƯỚI X / huy hiệu (dyn 18) + biển phòng (19) -> mặt Agatha,
        // X không bị phủ kem; gỡ khi đổi bước (_bandClear)
        var band = function (r, horiz) {
            var g = new cc.Node();          // gốc = tâm ô Agatha: dải chạy dài ra 2 phía
            g.setPosition(ac.x, ac.y);
            B.view.addChild(g, 16);
            self._bandNs.push(g);
            var f = new cc.LayerColor(cc.color(255, 238, 168, 77), r.x1 - r.x0 - t, r.y1 - r.y0 - t);      // kem trong 30 %
            f.setPosition(r.x0 + t / 2 - ac.x, r.y0 + t / 2 - ac.y);
            g.addChild(f, 0);
            var o = new cc.Node();
            o.setPosition(-ac.x, -ac.y);
            g.addChild(o, 1);
            self._glowPoly(o, [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]], k);
            if (horiz) g.setScaleX(0.12); else g.setScaleY(0.12);
            g.runAction(cc.sequence(cc.delayTime(0.05), cc.scaleTo(0.3, 1, 1).easing(cc.easeCubicActionOut())));
        };
        band(rb, true);
        band(cb, false);
    },

    /**
     * Viền vàng phát sáng liền theo đa giác trục (đỉnh ngược chiều kim đồng hồ, y lên): ghép từ mảnh khung b_glow (Codex, 337 x 334:
     * mép ngoài vạch đặc cách mép ảnh 21 / 21 / 21 / 22 px, vạch dày ~24 px, quầng mềm 2 phía) - mỗi đỉnh 1 góc bo (góc lồi lẫn góc lõm:
     * chọn góc ảnh theo 2 hướng cạnh rời đỉnh), mỗi cạnh 1 đoạn thẳng kéo dài. Vạch nằm phía TRONG đường biên (mép ngoài vạch = biên).
     */
    GLOW_IMG: { w: 337, h: 334, m: [21, 21, 21, 22], cp: 96, t: 24 },
    _glowPoly: function (par, pts, k) {
        var G = this.GLOW_IMG, cp = G.cp, CPk = cp * k, t = G.t * k, i, n0 = pts.length, P = [];
        for (i = 0; i < n0; i++) {          // bỏ đỉnh trùng + đỉnh thẳng hàng (dải chạm mép bàn: chữ thập thành chữ T / L)
            var a = pts[i], b = pts[(i + 1) % n0];
            if (Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5) continue;
            P.push(a);
        }
        var ch = true;
        while (ch && P.length > 4) {
            ch = false;
            for (i = 0; i < P.length; i++) {
                var p0 = P[(i + P.length - 1) % P.length], p1 = P[i], p2 = P[(i + 1) % P.length];
                if ((Math.abs(p0[0] - p1[0]) < 0.5 && Math.abs(p1[0] - p2[0]) < 0.5) || (Math.abs(p0[1] - p1[1]) < 0.5 && Math.abs(p1[1] - p2[1]) < 0.5)) { P.splice(i, 1); ch = true; break; }
            }
        }
        var n = P.length, rects = [];
        var sgn = function (v) { return v > 0 ? 1 : -1; };
        var inside = function (a, b) {      // cạnh a -> b: phía trong = bên trái chiều đi
            if (Math.abs(a[1] - b[1]) < 0.5) return { h: true, s: sgn(b[0] - a[0]) };      // đi +x: trong ở trên (+1)
            return { h: false, s: -sgn(b[1] - a[1]) };                                    // đi +y: trong ở trái (-1)
        };
        var piece = function (rx, ry, rw, rh, x0, y0, w, h, z) {
            var sp = MNArt.sprite('b_glow');
            sp.setTextureRect(cc.rect(rx, ry, rw, rh));
            sp.setAnchorPoint(0, 0);
            sp.setScale(w / rw, h / rh);
            sp.setPosition(x0, y0);
            par.addChild(sp, z);
        };
        for (i = 0; i < n; i++) {
            var pv = P[(i + n - 1) % n], pc = P[i], pn = P[(i + 1) % n];
            var eIn = inside(pv, pc), eOut = inside(pc, pn);
            var eh = eIn.h ? eIn : eOut, ev = eIn.h ? eOut : eIn;
            var nh = Math.abs(pv[1] - pc[1]) < 0.5 ? pv : pn, nv = Math.abs(pv[0] - pc[0]) < 0.5 ? pv : pn;
            var right = nh[0] > pc[0], up = nv[1] > pc[1];          // 2 hướng cạnh rời đỉnh
            // dải vạch dọc [vx0, vx0 + t] (phía trong cạnh dọc), dải ngang [hy0, hy0 + t]
            var vx0 = ev.s > 0 ? pc[0] : pc[0] - t;
            var hy0 = eh.s > 0 ? pc[1] : pc[1] - t;
            var left = right, top = !up;      // vạch đi sang phải -> mảnh góc TRÁI ảnh; đi xuống -> mảnh góc TRÊN ảnh
            var x0 = left ? vx0 - G.m[0] * k : vx0 + t + G.m[2] * k - CPk;
            var y0 = top ? hy0 + t + G.m[1] * k - CPk : hy0 - G.m[3] * k;
            piece(left ? 0 : G.w - cp, top ? 0 : G.h - cp, cp, cp, x0, y0, CPk, CPk, 2);
            rects.push([x0, y0, x0 + CPk, y0 + CPk]);
        }
        for (i = 0; i < n; i++) {
            var A = P[i], Bp = P[(i + 1) % n], e = inside(A, Bp), ra = rects[i], rb2 = rects[(i + 1) % n], ov = 2;
            if (e.h) {
                var xa, xb;
                if (A[0] > Bp[0]) { xa = rb2[2]; xb = ra[0]; } else { xa = ra[2]; xb = rb2[0]; }
                if (xb - xa <= 0) continue;
                // trong ở trên -> vạch ở mép DƯỚI đường biên lên: dùng cạnh dưới ảnh (quầng hướng xuống = ra ngoài)
                if (e.s > 0) piece(cp, G.h - cp, G.w - 2 * cp, cp, xa - ov, A[1] - G.m[3] * k, xb - xa + 2 * ov, CPk, 1);
                else piece(cp, 0, G.w - 2 * cp, cp, xa - ov, A[1] + G.m[1] * k - CPk, xb - xa + 2 * ov, CPk, 1);
            } else {
                var ya, yb;
                if (A[1] > Bp[1]) { ya = rb2[3]; yb = ra[1]; } else { ya = ra[3]; yb = rb2[1]; }
                if (yb - ya <= 0) continue;
                if (e.s > 0) piece(0, cp, cp, G.h - 2 * cp, A[0] - G.m[0] * k, ya - ov, CPk, yb - ya + 2 * ov, 1);
                else piece(G.w - cp, cp, cp, G.h - 2 * cp, A[0] + G.m[2] * k - CPk, ya - ov, CPk, yb - ya + 2 * ov, 1);
            }
        }
    },

    /** Lớp tối phủ màn trừ các lỗ (chữ nhật trục): chia dải ngang theo mép lỗ, mỗi dải tô các khoảng không thuộc lỗ nào. */
    _dim: function (L, holes, alpha) {
        var W = this.B.W, H = this.B.H, a = alpha || 175, i, j;
        var hs = [];
        for (i = 0; i < holes.length; i++) {
            var r = holes[i];
            hs.push({ x0: Math.max(0, r.x - r.w / 2), x1: Math.min(W, r.x + r.w / 2), y0: Math.max(0, r.y - r.h / 2), y1: Math.min(H, r.y + r.h / 2) });
        }
        var ys = [0, H];
        for (i = 0; i < hs.length; i++) { ys.push(hs[i].y0); ys.push(hs[i].y1); }
        ys.sort(function (p, q) { return p - q; });
        var put = function (x, y, w, h) {
            if (w <= 0.5 || h <= 0.5) return;
            var l = new cc.LayerColor(cc.color(8, 14, 10, a), w, h);
            l.setPosition(x, y);
            L.addChild(l, 0);
        };
        for (i = 0; i + 1 < ys.length; i++) {
            var y0 = ys[i], y1 = ys[i + 1];
            if (y1 - y0 <= 0.5) continue;
            var iv = [];
            for (j = 0; j < hs.length; j++) if (hs[j].y0 < y1 - 0.25 && hs[j].y1 > y0 + 0.25) iv.push([hs[j].x0, hs[j].x1]);
            iv.sort(function (p, q) { return p[0] - q[0]; });
            var x = 0;
            for (j = 0; j < iv.length; j++) { put(x, y0, iv[j][0] - x, y1 - y0); x = Math.max(x, iv[j][1]); }
            put(x, y0, W - x, y1 - y0);
        }
    },

    _corners: function (L, r) {
        var x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, y0 = r.y - r.h / 2, y1 = r.y + r.h / 2;
        var cs = Math.max(48, Math.min(110, Math.min(r.w, r.h) * 0.32));
        var CR = [[x0, y1, 0], [x1, y1, 90], [x1, y0, 180], [x0, y0, 270]];
        for (var k = 0; k < 4; k++) {
            var c = MNArt.sprite('tt_corner', cs);
            c.setAnchorPoint(0.18, 0.82);
            c.setPosition(CR[k][0], CR[k][1]);
            c.setRotation(CR[k][2]);
            L.addChild(c, 2);
            c.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 150), cc.fadeTo(0.6, 255))));
        }
    },

    /**
     * Hale (bán thân, trái) + bóng thoại (phải): chọn chỗ (dưới nút SKIP / giữa màn / trên đáy) ít chồng nhất với các lỗ sáng +
     * bàn tay. Chữ + "Chạm để tiếp tục" là MỘT khối canh giữa mặt kem, lề >= 20 đv tới mép trong viền ở mọi hàng chữ.
     */
    _npc: function (L) {
        var B = this.B, s = this.cur, T = MNText.T, F = MNTutorial.FACE;
        // tránh: lỗ sáng (bàn cả khung = mềm, trọng số 0,15 - màn thấp / tablet hết chỗ thì cho đè góc bàn xa ô đích) + ô đích + tay
        var avoid = [], i0;
        for (i0 = 0; i0 < this.holes.length; i0++) avoid.push({ r: this.holes[i0], k: s.also && i0 === 0 ? 0.15 : 1 });
        if (s.ring) avoid.push({ r: s.ring(), k: 1 });
        if (this.handBox) avoid.push({ r: this.handBox, k: 1 });
        // chữ to hơn (anh 03/12 "+ chút"): bóng thoại rộng thêm ~7 % - Hale 300 -> 280, đuôi bóng gối 10 % lên vai Hale (đuôi trỏ vào
        // Hale, không che kính lúp)
        // anh 03/12 (lần 2): Hale = tượng bán thân hale_h1 có ĐƯỜNG VIỀN ĐÁY liền (vạt áo khép), không mờ đáy; to hơn ~1,25x (đầu
        // ~ 190 đv), nằm TRÊN bóng thoại: kính lúp đè mép trái bóng (không bị bóng che), chữ chỉ ở phần bóng ngoài thân Hale
        var hw0 = 330, HO = 0.8, bw0 = Math.min(800, B.W - hw0 * HO - 30), self = this;
        // Hale (tâm hx, cy - 10) + bóng thoại (tâm bx, cy + 20): tổng diện tích chồng lên lỗ sáng / bàn tay
        var geo = function (cy, sc) {
            var hw = hw0 * sc, bw = bw0 * sc, bh = bw * F.h / F.w, hh = hw * 608 / 527;
            return { hw: hw, bw: bw, bh: bh, h: { x: B.OX + hw / 2 + 10, y: cy - 10 * sc, w: hw, h: hh },
                     b: { x: B.OX + 10 + hw * HO + bw / 2, y: cy + 20 * sc, w: bw, h: bh } };
        };
        var area = function (r, q) {
            return Math.max(0, Math.min(r.x + r.w / 2, q.x + q.w / 2) - Math.max(r.x - r.w / 2, q.x - q.w / 2)) *
                Math.max(0, Math.min(r.y + r.h / 2, q.y + q.h / 2) - Math.max(r.y - r.h / 2, q.y - q.h / 2));
        };
        var over = function (g) { var t = 0; for (var i = 0; i < avoid.length; i++) t += (area(g.h, avoid[i].r) + area(g.b, avoid[i].r)) * avoid[i].k; return t; };
        // chỗ: quét dọc từ đáy (trên banner) lên dưới nút SKIP; hết chỗ trống thì thu khối 0,9 / 0,8; không lỗ (lời chào) = giữa màn
        // near (bước 2, anh 03/12): trong các chỗ không đè, lấy chỗ GẦN lỗ sáng nhất (Hale + bóng đứng sát thẻ Victor)
        var nearY = s.near && this.holes.length ? this.holes[0].y : null;
        var best = null, SC = [1, 0.9, 0.8, 0.74, 0.68, 0.62];
        for (var si = 0; si < SC.length && !(best && best.o === 0); si++) {
            var g0 = geo(0, SC[si]), half = Math.max(g0.bh / 2 + 20 * SC[si], g0.h.h / 2 + 10 * SC[si]);
            var lo = (B.B || 0) + 24 + half, hi = Math.min(B.TY - 240, self.skip ? self.skip.y - self.skip.h / 2 - 8 : 1e9) - half;   // dưới nút SKIP
            if (!avoid.length) { best = { cy: (lo + hi) / 2, sc: 1, o: 0 }; break; }
            for (var y = lo; y <= hi; y += 3) {
                var o = over(geo(y, SC[si]));
                // cùng mức chồng: ưu tiên gần đáy / đỉnh (không lơ lửng giữa bàn)
                var d = nearY !== null ? Math.abs(y - nearY) : Math.min(y - lo, hi - y);
                if (!best || o < best.o - 1e-6 || (o === best.o && best.sc === SC[si] && d < best.d)) best = { cy: y, sc: SC[si], o: o, d: d };
            }
        }
        var G = geo(best.cy, best.sc);
        if (MNTutorial.DBG) cc.log('NPC ' + (this.i + 1) + ' ' + JSON.stringify(best) + ' ' + JSON.stringify(avoid.map(function (a) { return [Math.round(a.r.x), Math.round(a.r.y), Math.round(a.r.w), Math.round(a.r.h), a.k]; })) + ' B ' + B.B + ' TY ' + B.TY);
        var hale = MNArt.sprite('hale_h1', G.hw);
        hale.setPosition(G.h.x, G.h.y);
        L.addChild(hale, 5);      // trên bóng thoại
        MNUi.Fx.popIn(hale, 0, undefined, 0.6);
        var bub = MNArt.sprite('tt_bubble', G.bw);
        bub.setPosition(G.b.x, G.b.y);
        L.addChild(bub, 4);
        MNUi.Fx.popIn(bub, 0.05, undefined, 0.7);
        this.npcR = [G.h, G.b];
        // chữ không vào phần bóng nằm dưới Hale: mép trái khối chữ >= mép phải Hale + 12 (toạ độ quanh tâm bóng)
        this.bub = { x: G.b.x, y: G.b.y, k: G.bw / F.w, tap: s.wait === 'tap', minX: (G.h.x + G.hw / 2 + 12) - G.b.x };
        this._say(T[s.t]);
    },

    /** Khoảng ngang dùng được của mặt kem giữa 2 cao độ (đv, so với tâm ảnh bóng thoại): [x0, x1] hoặc null. */
    _span: function (yLo, yHi) {
        var F = MNTutorial.FACE, k = this.bub.k, x0 = -1e9, x1 = 1e9, hit = false, R = F.rows;
        for (var i = 0; i < R.length; i++) {
            var y = (F.h / 2 - R[i][0]) * k;              // y lên, gốc tâm ảnh
            if (y < yLo - 8 * k || y > yHi + 8 * k) continue;
            hit = true;
            x0 = Math.max(x0, (R[i][1] - F.w / 2) * k); x1 = Math.min(x1, (R[i][2] - F.w / 2) * k);
        }
        if (!hit) return null;
        if (this.bub.minX !== undefined) x0 = Math.max(x0, this.bub.minX);
        return [x0, x1];
    },

    _say: function (str) {
        if (this.sayN && this.sayN.getParent()) this.sayN.removeFromParent(true);
        var b = this.bub, F = MNTutorial.FACE, k = b.k, M = 20 * Math.min(1, k * F.w / 740), gap = 6;
        // mặt kem theo trục dọc: y 44..412 px ảnh -> tâm mặt cao hơn tâm ảnh (245,5 - 228) px
        var fTop = (F.h / 2 - 44) * k, fBot = (F.h / 2 - 412) * k, fc = (fTop + fBot) / 2;
        var tapH = b.tap ? 34 : 0, fs, tw, m, blk, sp, ok = false, self = this;
        var u = Math.min(1, k * F.w / 740);
        // thử cỡ hi..lo, tối đa maxL dòng; bề rộng chữ giảm dần tới khi khối (chữ + lời nhắc) nằm trọn trong mặt, lề M ở mọi hàng
        var fit = function (hi, lo, maxL) {
            for (fs = Math.round(hi * u); fs >= Math.round(lo * u); fs -= 2) {
                for (tw = Math.round(700 * k * F.w / 740); tw >= 260; tw -= 20) {
                    m = MNArt.richMeasure(str, fs, tw, 1.18, { keep: true });
                    blk = m.h + (b.tap ? gap + tapH : 0);
                    if (blk > fTop - fBot - 2 * M) break;
                    sp = self._span(fc - blk / 2 - M, fc + blk / 2 + M);
                    if (sp && m.w <= sp[1] - sp[0] - 2 * M && m.lines <= maxL) return true;
                }
            }
            return false;
        };
        // chữ to hơn (anh 03/12, cũ 34-40): 2 dòng ở 46-44, không vừa thì 3 dòng ở 46-42, cuối cùng mới thu nhỏ (2 dòng)
        ok = fit(46, 44, 2) || fit(46, 42, 3) || fit(40, 24, 2);
        // cân dòng: thu bề rộng tới khi số dòng sắp tăng (tránh 1 chữ mồ côi ở dòng cuối)
        if (ok && m.lines > 1) {
            var n0 = m.lines;
            for (var tw2 = tw - 10; tw2 >= 200; tw2 -= 10) { var m2 = MNArt.richMeasure(str, fs, tw2, 1.18, { keep: true }); if (m2.lines > n0) break; tw = tw2; m = m2; }
        }
        if (!ok) { fs = 26; tw = 520; m = MNArt.richMeasure(str, fs, tw, 1.18, { keep: true }); blk = m.h + (b.tap ? gap + tapH : 0); sp = this._span(fc - blk / 2, fc + blk / 2) || [-tw / 2, tw / 2]; }
        var spC = this._span(fc - blk / 2, fc + blk / 2) || sp, cx = (spC[0] + spC[1]) / 2, node = new cc.Node();      // giữa phần mặt lộ ở đúng các hàng chữ
        node.setCascadeOpacityEnabled(true);
        var t = MNArt.rich(str, fs, MNArt.C.navy, tw, 1.18, { keep: true, center: true });
        t.setPosition(cx, fc + blk / 2 - m.h / 2);
        node.addChild(t, 1);
        var tp = null;
        if (b.tap) {
            tp = MNArt.label(MNText.T.tutTap, Math.round(30 * k * MNTutorial.FACE.w / 740), cc.color(140, 84, 18), { font: 'round' });
            tp.setPosition(cx, fc - blk / 2 + tapH / 2);
            node.addChild(tp, 1);
            tp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 110), cc.fadeTo(0.7, 255))));
        }
        // canh ngang lần cuối theo khung THẬT của khối (chữ + lời nhắc): lề trái (tới mép mặt lộ) = lề phải ở các hàng khối chiếm
        var ys = [t.getPositionY() - t.getContentSize().height * t.getScaleY() / 2, t.getPositionY() + t.getContentSize().height * t.getScaleY() / 2];
        var xs = [cx - t.getContentSize().width * t.getScaleX() / 2, cx + t.getContentSize().width * t.getScaleX() / 2];
        if (tp) { var tw2 = tp.getContentSize().width * tp.getScaleX(), th2 = tp.getContentSize().height * tp.getScaleY();
            ys = [Math.min(ys[0], tp.getPositionY() - th2 / 2), Math.max(ys[1], tp.getPositionY() + th2 / 2)]; xs = [Math.min(xs[0], cx - tw2 / 2), Math.max(xs[1], cx + tw2 / 2)]; }
        var spF = this._span(ys[0], ys[1]);
        if (spF) { var dx = ((spF[0] + spF[1]) - (xs[0] + xs[1])) / 2; t.setPositionX(t.getPositionX() + dx); if (tp) tp.setPositionX(tp.getPositionX() + dx); }
        node.setPosition(b.x, b.y);
        this.layer.addChild(node, 6);      // chữ trên Hale (z 5) nếu chạm mép
        this.sayN = node;
        this.say = t;
        MNUi.Fx.tell(t, 0.12, 44);      // anh 14/12 (feeling): lời Hale hiện dần
    },

    /**
     * Nút SKIP (anh 03/12 "xấu và hẹp chiều cao"): cùng tấm nút da xanh viền vàng của UNDO / bóng đèn (b_sqbtn slice3), cao 80 đv,
     * chữ kem + icon tua tt_skip (Codex, cùng nét icon UNDO) bên phải; khối chữ + icon canh giữa mặt nút.
     */
    _skipBtn: function () {
        var B = this.B, h = 80;
        // chữ + icon to thêm ~25 % (anh 03/12 "cho cân nút"): chữ 38 (cũ 30), icon 50 (cũ 40); khối canh giữa MẶT nút (b_sqbtn mặt
        // xanh y 27..249 / 278 px ảnh -> tâm mặt cao hơn tâm nút 0,2 đv), chữ hạ capDy cho tâm CHỮ HOA trùng tâm mặt. Nút rộng
        // 214 đv, chữ dài (BỎ QUA) thì nút rộng thêm cho vừa (lề 22 đv mỗi bên) - không co chữ
        var fs = 38, ic = MNArt.sprite('tt_skip', 50), lb = MNArt.label(MNText.T.tutSkip, fs, MNArt.C.cream, { font: 'round' });
        var g = 10, iw = MNArt.w(ic), w = Math.min(320, Math.max(214, Math.ceil(MNArt.w(lb) + g + iw + 44)));
        MNArt.fit(lb, w - 44 - g - iw, h - 26);
        var sp = MNPopups._slice3('b_sqbtn', w, h, 70);
        // anh 03/12 "biển Greenhouse chưa đặt đúng viền trên": SKIP cũ (dưới hàng HUD, góc phải) đè chỗ biển phòng trên viền bàn ->
        // biển bị đẩy khỏi viền. Nay SKIP nằm TRÊN HÀNG HUD, thế chỗ nút ? + bánh răng (ẩn suốt hướng dẫn - lớp tối nuốt chạm, không
        // dùng được), mép phải trùng mép phải bánh răng, tâm dọc = hàng HUD: ngoài khung bàn, không đè tên vụ, biển phòng về đúng viền.
        var hb = B.helpBtn, gb = B.gearBtn, x, y;
        if (hb && gb) {
            hb.node.setVisible(false); gb.node.setVisible(false);
            x = gb.x + gb.w / 2 - w / 2; y = B.hudY;
        } else { x = B.OX + 1080 - w / 2 - 24; y = B.TY - 96 - 110; }
        sp.setPosition(x, y);
        this.node.addChild(sp, 9);
        var lw = MNArt.w(lb), x0 = x - (lw + g + iw) / 2, fy = y + 0.2;
        lb.setPosition(x0 + lw / 2, fy - MNPopups.capDy('round', fs * lb.getScaleY()));
        ic.setPosition(x0 + lw + g + iw / 2, fy);
        this.node.addChild(lb, 10);
        this.node.addChild(ic, 10);
        this.skip = { x: x, y: y, w: w, h: h };
    },

    /** Xong (nộp đúng) hoặc Skip: đánh dấu đã học; Skip thì chơi vụ 1 như thường (vụ riêng cũ: về sảnh). */
    finish: function (skipped) {
        if (this.over) return;
        this.over = true;
        this.cur = null;
        if (this.B._axHold) { this.B._axHold = null; this._spreading = false; }
        if (this.coach) {
            MNSave.get().coach[this.coach.id] = 1;
            MNSave.flush();
            MNDiag.send('mn_tut', 'coach ' + this.coach.id + ' xong');
            if (this.node.getParent()) this.node.removeFromParent(true);
            return;
        }
        MNSave.get().tut = true;
        MNSave.flush();
        MNDiag.send('mn_tut', skipped ? 'skip ' + (this.i + 1) : 'done');
        this._bandClear();
        if (this.node.getParent()) this.node.removeFromParent(true);
        if (this.B.helpBtn) this.B.helpBtn.node.setVisible(true);
        if (this.B.gearBtn) this.B.gearBtn.node.setVisible(true);
        // Skip: vụ riêng cũ -> sảnh. Vụ 1 chương 1 (anh 15/12 "tutorial chính là map 1, skip ở bước nào thì dừng ở bước đó, user chơi
        // tiếp bình thường" - trước: mở lại hồ sơ + nạp lại cả vụ): giữ nguyên bàn (người đã đặt, X), bật chế độ vụ thường ngay tại chỗ
        if (skipped) { if (this.B.tutLv) this.B.scene.toLobby(false); else this.B.leaveTutorial(); }
    }
};

/** Cheat / lần đầu: mở vụ hướng dẫn. */
MNTutorial.replay = function (scene) {
    MNSave.get().tut = false;
    MNSave.flush();
    scene.startTutorial();
};
