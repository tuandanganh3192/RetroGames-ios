// FILE: src/jsGames/ManorMysteries/MNTutorial.js
/**
 * Màn hướng dẫn tương tác lần đầu (anh 30/11): vụ "tutorial" 4x4 viết tay (levels/tutorial.json, kiểm duy nhất nghiệm),
 * mỗi bước dạy đúng 1 luật. Inspector Hale nói bằng bóng thoại; chỉ phần đang nói sáng (4 tấm tối quanh khung, góc
 * vàng Codex), ngón tay chỉ đúng chỗ chạm, Hale + bóng thoại đứng ở nửa màn không che phần đang dạy.
 *
 *   B.tut = new MNTutorial(B)   (MNBoard dựng khi lv === 'tutorial');  B.tut.touch(phase, x, y) -> true = đã nuốt chạm
 *   Xong / Skip -> MNSave.get().tut = true. Cheat "Chơi lại hướng dẫn" -> MNTutorial.replay(scene).
 * Bước: wait 'tap' (chạm bất kỳ) | 'rect' (chạm đúng vùng) | 'pos' (người k đứng ô c) | 'any' (người k đã đặt) | 'done' (đã nộp đúng).
 */
function MNTutorial(B) {
    this.B = B;
    this.i = -1;
    this.node = new cc.Node();
    this.node.setCascadeOpacityEnabled(true);
    B.st.addChild(this.node, 850);
    this.steps = this._steps();
    this._skipBtn();
    MNDiag.send('mn_tut', 'start');
    this.next();
}

MNTutorial.prototype = {
    // ---------------------------------------------------------------- kịch bản (vụ tutorial: A ghế ô 5, B thảm ô 14, C cạnh chậu cây ô 3, V ô 8)
    _steps: function () {
        var B = this.B, self = this;
        var card = function (k) { return function () { var c = B.cards[k]; return { x: c.x, y: c.y, w: c.w + 16, h: c.h + 16 }; }; };
        var cell = function (q) { return function () { var c = B.cells[q], s = B.cell; return { x: c.x, y: c.y, w: s + 10, h: s + 10 }; }; };
        var board = function () { return { x: B.gx + B.G / 2, y: B.gy + B.G / 2, w: B.G + 40, h: B.G + 40 }; };
        var btn = function (b) { return function () { return { x: b.x, y: b.y, w: b.w + 24, h: b.h + 24 }; }; };
        return [
            { t: 'tut1', f: card(3), wait: 'tap' },
            { t: 'tut2', f: card(0), hand: card(0), wait: 'rect' },
            { t: 'tut3', f: board, hand: cell(5), ring: cell(5), wait: 'pos', k: 0, c: 5, no: 'tutNo1' },
            { t: 'tut4', f: board, wait: 'tap' },
            { t: 'tut5', f: card(1), hand: card(1), wait: 'rect' },
            { t: 'tut6', f: board, hand: cell(14), ring: cell(14), wait: 'pos', k: 1, c: 14, no: 'tutNo2' },
            { t: 'tut7', f: btn(B.hintBtn), hand: btn(B.hintBtn), wait: 'any', k: 2 },
            { t: 'tut8', f: card(3), hand: card(3), wait: 'rect', pre: function () { MNPopups.hideHint(B); } },
            { t: 'tut9', f: board, hand: cell(8), ring: cell(8), wait: 'pos', k: 3, c: 8, no: 'tutNo3' },
            { t: 'tut10', f: btn(B.bSubmit), hand: btn(B.bSubmit), wait: 'done' }
        ];
    },

    next: function () {
        var B = this.B;
        this.i++;
        var s = this.steps[this.i];
        if (!s) { this.finish(false); return; }
        if (s.pre) s.pre();
        // người cần đặt ở bước này = người đang chọn (thẻ đã chạm ở bước trước)
        if (s.k !== undefined && B.state.pos[s.k] < 0) { B.sel = s.k; B.mode = 'place'; B.refresh(); }
        this.cur = s;
        this.rect = s.f();
        this._draw();
        MNDiag.send('mn_tut', 'step ' + (this.i + 1));
    },

    /** Kiểm điều kiện bước sau mỗi chạm (board đã xử lý xong). */
    check: function () {
        var s = this.cur, S = this.B.state;
        if (!s) return;
        var ok = s.wait === 'pos' ? S.pos[s.k] === s.c : s.wait === 'any' ? S.pos[s.k] >= 0 : s.wait === 'done' ? this.B.done : false;
        if (ok) this.next();
    },

    // ---------------------------------------------------------------- chạm: chỉ cho chạm phần đang dạy
    touch: function (phase, x, y) {
        var s = this.cur, B = this.B;
        if (!s || this.over) return false;
        if (this.skip && this._hit(this.skip, x, y, 10)) {
            if (phase === 'ended') this.finish(true);
            return true;
        }
        if (s.wait === 'tap') { if (phase === 'ended') this.next(); return true; }
        var r = s.hand ? s.hand() : this.rect;
        if (phase === 'began') this._pass = this._hit(r, x, y, 0);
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
        // chạm sai chỗ: ô sai rung + Hale nhắc nhẹ (không phạt)
        if (phase === 'ended' && s.no) {
            var q = B.cellAt(x, y);
            if (q >= 0) {
                var wr = MNArt.sprite('tt_ring', B.cell * 0.9), wc = B.cells[q];
                wr.setPosition(wc.x, wc.y);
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

    // ---------------------------------------------------------------- vẽ: tối quanh khung + góc vàng + Hale + bóng thoại + ngón tay
    _draw: function () {
        var B = this.B, s = this.cur, r = this.rect, n = this.node;
        if (this.layer) this.layer.removeFromParent(true);
        this.say = null;       // nằm trong layer cũ: đã gỡ cùng layer (JSB nhả node)
        var L = this.layer = new cc.Node();
        n.addChild(L, 0);
        var W = B.W, H = B.H, x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, y0 = r.y - r.h / 2, y1 = r.y + r.h / 2, a = 175;
        var dim = function (x, y, w, h) {
            if (w <= 0 || h <= 0) return;
            var l = new cc.LayerColor(cc.color(8, 14, 10, a), w, h);
            l.setPosition(x, y);
            L.addChild(l, 0);
        };
        dim(0, y1, W, H - y1); dim(0, 0, W, y0); dim(0, y0, x0, y1 - y0); dim(x1, y0, W - x1, y1 - y0);
        // 4 góc vàng (1 mảnh Codex xoay 0/90/180/270) thở sáng
        var cs = Math.max(56, Math.min(110, Math.min(r.w, r.h) * 0.32));
        var CR = [[x0, y1, 0], [x1, y1, 90], [x1, y0, 180], [x0, y0, 270]];
        for (var k = 0; k < 4; k++) {
            var c = MNArt.sprite('tt_corner', cs);
            c.setAnchorPoint(0.18, 0.82);
            c.setPosition(CR[k][0], CR[k][1]);
            c.setRotation(CR[k][2]);
            L.addChild(c, 2);
            c.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 150), cc.fadeTo(0.6, 255))));
        }
        if (s.ring) {
            var rr = s.ring(), ring = MNArt.sprite('tt_ring', rr.w * 0.95);
            ring.setPosition(rr.x, rr.y);
            L.addChild(ring, 3);
            MNUi.Fx.breathe(ring, 0.08, 0.9, 0);
        }
        this._npc(L);
        if (s.hand) {
            var hr = s.hand(), hand = MNArt.sprite('tt_hand', 120);
            hand.setAnchorPoint(0.42, 0.97);    // đầu ngón trỏ
            var hx = hr.x + Math.min(40, hr.w * 0.15), hy = hr.y - Math.min(20, hr.h * 0.1);
            hand.setPosition(hx, hy);
            L.addChild(hand, 6);
            hand.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.45, cc.p(hx + 10, hy - 26)).easing(cc.easeSineInOut()),
                cc.moveTo(0.45, cc.p(hx, hy)).easing(cc.easeSineInOut()))));
        }
    },

    /** Hale (bán thân) + bóng thoại ở nửa màn KHÔNG chứa khung đang dạy. */
    _npc: function (L) {
        var B = this.B, s = this.cur, r = this.rect, T = MNText.T;
        var bw = Math.min(760, B.W - 300 - 40), bh = bw / 2.29, blockH = Math.max(bh, 300) + 20;
        var topY = B.TY - 262 - blockH / 2, botY = B.B + 30 + blockH / 2;     // trên: dưới nút SKIP
        var over = function (cy) { return Math.max(0, Math.min(cy + blockH / 2, r.y + r.h / 2) - Math.max(cy - blockH / 2, r.y - r.h / 2)); };
        var cy = over(topY) <= over(botY) ? topY : botY;
        var hale = MNArt.sprite('hale_peek', 300);
        hale.setPosition(B.OX + 160, cy - 10);
        L.addChild(hale, 4);
        MNUi.Fx.popIn(hale, 0, undefined, 0.6);
        var bub = MNArt.sprite('tt_bubble', bw);
        bub.setPosition(B.OX + 300 + bw / 2, cy + 20);
        L.addChild(bub, 4);
        MNUi.Fx.popIn(bub, 0.05, undefined, 0.7);
        var tapS = s.wait === 'tap';
        // chữ trong lòng bóng thoại; bước "chạm để tiếp" chừa dòng cuối cho lời nhắc (không lấn ra bàn)
        this.bub = { x: B.OX + 300 + bw / 2 + bw * 0.03, y: cy + 20 + bh * (tapS ? 0.1 : 0.04), w: bw * 0.8, h: bh * (tapS ? 0.5 : 0.66) };
        this._say(T[s.t]);
        if (tapS) {
            var tp = MNArt.label(T.tutTap, 28, cc.color(150, 90, 20), { font: 'round' });
            tp.setPosition(this.bub.x + bw * 0.18, cy + 20 - bh * 0.28);
            L.addChild(tp, 5);
            tp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 110), cc.fadeTo(0.7, 255))));
        }
    },

    _say: function (str) {
        if (this.say && this.say.getParent()) this.say.removeFromParent(true);
        var b = this.bub, fs = 38, t;
        for (;;) {
            t = MNArt.rich(str, fs, MNArt.C.navy, b.w, 1.18, { keep: true });
            if (t.getContentSize().height <= b.h || fs <= 24) break;
            fs -= 2;
        }
        MNArt.fit(t, b.w, b.h);
        t.setPosition(b.x, b.y);
        this.layer.addChild(t, 5);
        this.say = t;
    },

    _skipBtn: function () {
        var B = this.B, w = 220;
        var sp = MNArt.sprite('c_pill_all', w);
        var x = B.OX + 1080 - w / 2 - 24, y = B.TY - 96 - 104;
        sp.setPosition(x, y);
        this.node.addChild(sp, 9);
        var lb = MNArt.label(MNText.T.tutSkip, 34, MNArt.C.cream, { font: 'round' });
        lb.setPosition(x, y + 2);
        this.node.addChild(lb, 10);
        this.skip = { x: x, y: y, w: w, h: MNArt.h(sp) };
    },

    /** Xong (nộp đúng) hoặc Skip: đánh dấu đã học; Skip thì về sảnh. */
    finish: function (skipped) {
        if (this.over) return;
        this.over = true;
        this.cur = null;
        MNSave.get().tut = true;
        MNSave.flush();
        MNDiag.send('mn_tut', skipped ? 'skip ' + (this.i + 1) : 'done');
        if (this.node.getParent()) this.node.removeFromParent(true);
        if (skipped) this.B.scene.toLobby(false);
    }
};

/** Cheat / lần đầu: mở vụ hướng dẫn. */
MNTutorial.replay = function (scene) {
    MNSave.get().tut = false;
    MNSave.flush();
    scene.startTutorial();
};
