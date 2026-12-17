// FILE: src/jsGames/ManorMysteries/MNIntro.js
/**
 * Truyện tranh mở đầu (anh 11/12 "vào game có giới thiệu câu chuyện 1 cách hấp dẫn bằng hình ảnh, sau đó đi vào chương 1, vụ 1 là
 * tutorial"): 7 khung Codex (in_p1..7, manor-art/intro) xếp dọc kiểu webtoon - mỗi chạm một nhịp: khung mới trượt vào (2 khung trên
 * màn, khung cũ đẩy lên), khung chậm rãi zoom (Ken Burns), lời dẫn trên dải giấy in_cap, lời thoại trong bóng tt_bubble, lá thư in_letter
 * bật giữa màn, chớp loé + rung ở khung bão; khung 7 (kẻ đeo găng đóng dấu quạ) đứng một mình giữa màn tối.
 * Hết truyện (hoặc BỎ QUA / Back): người mới -> giới thiệu chương 1 (MNChapter.story, LET'S GO) -> vụ 1 có hướng dẫn tương tác;
 * người cũ (đã qua hướng dẫn) -> sảnh. Xem một lần: MNSave.get().intro. Cheat "Xem lại truyện mở đầu" -> MNIntro.replay(scene).
 *
 *   scene._swap(function () { return new MNIntro(scene); }, 'intro')
 * Màn có st / W / H / TY / B / pops / btns như sảnh để popup chương (MNUi.Pop) dùng chung luồng chạm.
 */
var MNIntro = cc.Node.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var S = MNArt.stage(1800);
        this.st = S.node; this.W = S.W; this.H = S.H; this.TY = S.TY; this.B = 0;
        this.addChild(this.st);
        this.pops = [];
        this.btns = [];
        this.i = -1;
        this.panels = [];
        this.busy = 0;
        this._build();
        MNUi.listen(this);
        MNDiag.send(this.TAG, 'start');
        var self = this;
        this._load(function () { self._next(); });
    },

    onEnter: function () {
        this._super();
        MNAds.hideBanner();
    },

    // ---------------------------------------------------------------- kịch bản (toạ độ bóng thoại = tỉ lệ trong khung, gốc góc dưới trái)
    // p: khung | cap: lời dẫn (capAt 'r' = góc trên phải, mặc định trái) | say: {t, x, y, flip, down} đuôi bóng chỉ vào (x, y) của khung, flip = đuôi bên phải, down = bóng nằm DƯỚI
    // mũi đuôi (lật dọc, đuôi chĩa lên - khỏi che cảnh trên khung) | bolt: chớp | letter: lá thư
    BEATS: [
        { p: 1, cap: 'cap1', bolt: true },
        { letter: true },
        { p: 2, say: { t: 'drv', x: 0.75, y: 0.42, down: true, flip: true } },
        { p: 3, cap: 'cap3' },
        { p: 4, cap: 'cap4', capAt: 'r' },
        { p: 5, say: { t: 'vic', x: 0.50, y: 0.72, flip: true } },
        { p: 6, say: { t: 'hale', x: 0.3, y: 0.42, flip: true, down: true }, bolt: true },      // anh 15/12: bóng dưới trái, không đè mũ / mặt Hale
        { p: 7, teaser: true }
    ],
    TAG: 'mn_intro',
    /** Bảng chữ của truyện (màn kết MNEpilogue đổi sang MNText.T.epi). */
    _tx: function () { return MNText.T.intro; },
    IMGS: ['in_p1', 'in_p2', 'in_p3', 'in_p4', 'in_p5', 'in_p6', 'in_p7', 'in_letter', 'in_cap', 'tt_bubble', 'cm_say'],

    _load: function (done) {
        var tc = cc.textureCache, list = this.IMGS, left = list.length, self = this, fired = false;
        var one = function () { if (--left <= 0 && !fired) { fired = true; if (self.getParent()) done(); } };
        if (!tc || typeof tc.addImageAsync !== 'function') { done(); return; }
        for (var i = 0; i < list.length; i++) {
            try {
                var f = MNArt.path(list[i]);
                if (tc.getTextureForKey && tc.getTextureForKey(f)) one(); else tc.addImageAsync(f, one, null);
            } catch (e) { one(); }
        }
    },

    _build: function () {
        var W = this.W, H = this.H, self = this;
        var bg = new cc.LayerColor(cc.color(14, 11, 20, 255), W, H);
        this.st.addChild(bg, 0);
        this.strip = new cc.Node();
        this.st.addChild(this.strip, 5);
        this.top = new cc.Node();
        this.st.addChild(this.top, 20);
        // khung: rộng màn trừ lề, cao 2/3 rộng; 2 khung + khe vừa vùng giữa nút BỎ QUA và dòng "chạm để tiếp"
        var G = 44, aTop = this.TY - 150, aBot = 130;
        this.PW = Math.min(1040, W - 48);
        this.PH = this.PW * 2 / 3;
        if (2 * this.PH + G > aTop - aBot) { this.PH = (aTop - aBot - G) / 2; this.PW = this.PH * 1.5; }
        this.G = G;
        this.yA = (aTop + aBot) / 2 + (this.PH + G) / 2;
        this.yB = this.yA - this.PH - G;
        this._skipBtn();
        var tp = MNArt.label(MNText.T.tapCont, 30, cc.color(230, 214, 186), { font: 'round' });
        tp.setPosition(W / 2, 70);
        this.st.addChild(tp, 30);
        tp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 90), cc.fadeTo(0.8, 230))));
        this.tapHint = tp;
        // chớp: lớp trắng xanh phủ màn, dưới nút
        this.flash = new cc.LayerColor(cc.color(225, 235, 255, 255), W, H);
        this.flash.setOpacity(0);
        this.st.addChild(this.flash, 25);
    },

    /** Nút BỎ QUA: cùng tấm nút + icon tua của hướng dẫn (MNTutorial._skipBtn), góc trên phải. */
    _skipBtn: function () {
        var h = 80, fs = 38, ic = MNArt.sprite('tt_skip', 50), lb = MNArt.label(MNText.T.tutSkip, fs, MNArt.C.cream, { font: 'round' });
        var g = 10, iw = MNArt.w(ic), w = Math.min(320, Math.max(214, Math.ceil(MNArt.w(lb) + g + iw + 44)));
        var sp = MNPopups._slice3('b_sqbtn', w, h, 70), x = this.W - w / 2 - 24, y = this.TY - 70, self = this;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        sp.setPosition(0, 0);
        n.addChild(sp, 0);
        var lw = MNArt.w(lb), x0 = -(lw + g + iw) / 2;
        lb.setPosition(x0 + lw / 2, 0.2 - MNPopups.capDy('round', fs * lb.getScaleY()));
        ic.setPosition(x0 + lw + g + iw / 2, 0.2);
        n.addChild(lb, 1); n.addChild(ic, 1);
        n.setPosition(x, y);
        this.st.addChild(n, 30);
        this.btns.push({ node: n, x: x, y: y, w: w, h: h, cb: function () { self._end(true); }, on: true, sound: 'button' });
    },

    // ---------------------------------------------------------------- nhịp
    _next: function () {
        if (this.over) return;
        this.i++;
        var b = this.BEATS[this.i];
        if (!b) { this._end(false); return; }
        this.busy = Date.now() + 450;          // chạm vội trong 0,45 s đầu nhịp không nhảy cóc
        if (b.letter) { this._letter(); return; }
        if (b.teaser) { this._teaser(b); return; }
        var P = this._panel(b.p), self = this;
        this._push(P);
        if (b.cap) this._caption(P, this._tx()[b.cap], 0.35, b.capAt === 'r');
        if (b.say) this._bubble(P, b.say, 0.45);
        if (b.bolt) this.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () { self._bolt(); })));
    },

    /** Khung n: ClippingNode chữ nhật PW x PH, ảnh phủ kín + phóng 8 % rồi lùi dần (Ken Burns 9 s). */
    _panel: function (n) {
        var PW = this.PW, PH = this.PH, node = new cc.Node(), sp = MNArt.sprite(this.IMGS[n - 1]), cs = sp.getContentSize();
        node.setCascadeOpacityEnabled(true);
        var k = cs.width ? Math.max(PW / cs.width, PH / cs.height) : 1;
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            var stc = new cc.DrawNode(), wc = cc.color(255, 255, 255, 255);
            stc.drawPoly([cc.p(-PW / 2, -PH / 2), cc.p(PW / 2, -PH / 2), cc.p(PW / 2, PH / 2), cc.p(-PW / 2, PH / 2)], wc, 0, wc);
            var clip = new cc.ClippingNode(stc);
            clip._clipRect = [-PW / 2, -PH / 2, PW / 2, PH / 2]; clip._clipOwn = true;      // harness vẽ cắt (render.py)
            clip.setCascadeOpacityEnabled(true);
            clip.addChild(sp);
            node.addChild(clip, 1);
            sp.setScale(k * 1.08);
            var dx = (n % 2 ? 1 : -1) * PW * 0.02;
            sp.setPosition(-dx, 0);
            sp.runAction(cc.spawn(cc.scaleTo(9, k * 1.0).easing(cc.easeSineOut()), cc.moveTo(9, cc.p(dx, 0)).easing(cc.easeSineOut())));
        } else {
            sp.setScale(PW / Math.max(1, cs.width), PH / Math.max(1, cs.height));
            node.addChild(sp, 1);
        }
        node._n = n;
        return node;
    },

    /** Khung mới vào ô dưới (khung đầu: ô trên); đủ 2 khung thì cả dải đẩy lên, khung trên cùng mờ đi. Vào: trượt ngang + mờ hiện. */
    _push: function (P) {
        var ps = this.panels, W = this.W, up = this.PH + this.G, y = ps.length ? this.yB : this.yA, i;
        if (ps.length >= 2) {
            var gone = ps.shift();
            gone.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, cc.p(0, up)).easing(cc.easeSineInOut()), cc.fadeOut(0.4)), cc.removeSelf(true)));
            for (i = 0; i < ps.length; i++) ps[i].runAction(cc.moveBy(0.45, cc.p(0, up)).easing(cc.easeSineInOut()));
        }
        var from = (P._n % 2 ? -1 : 1) * W * 0.6;
        P.setPosition(W / 2 + from, y);
        P.setOpacity(0);
        this.strip.addChild(P, 1);
        P.runAction(cc.sequence(cc.delayTime(ps.length >= 2 ? 0.15 : 0), cc.spawn(cc.moveTo(0.5, cc.p(W / 2, y)).easing(cc.easeBackOut()), cc.fadeIn(0.3))));
        ps.push(P);
        MNSound.play2('whoosh', 'select');
    },

    /** Lời dẫn: dải giấy in_cap đè mép trên khung (lệch trái), chữ navy giữa dải. */
    _caption: function (P, str, delay, right) {
        var o = { center: true, font: 'round', bfont: 'round', bcol: MNArt.C.burgundy };
        var t = MNArt.rich(str, 38, MNArt.C.navy, this.PW * 0.56, 1.22, o);
        var cw = Math.min(this.PW * 0.66, Math.max(this.PW * 0.34, MNArt.w(t) + 96)), ch = MNArt.h(t) + 52;
        var cap = MNPopups._slice3('in_cap', cw, ch, 90);
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.addChild(cap, 0);
        t.setPosition(0, 2);
        n.addChild(t, 1);
        n.setPosition((right ? 1 : -1) * (this.PW / 2 - cw / 2 + 18), this.PH / 2 - ch * 0.3);
        P.addChild(n, 5);
        n.setOpacity(0);
        n.setScale(0.9);
        n.runAction(cc.sequence(cc.delayTime(delay), cc.spawn(cc.fadeIn(0.3), cc.scaleTo(0.35, 1).easing(cc.easeBackOut()))));
        this._tellOn(t, delay + 0.2);
    },

    /**
     * Bóng thoại (1126 x 491, đuôi dưới trái; flip = đuôi phải): mũi đuôi đặt ở (x, y) tỉ lệ trong khung.
     * anh 15/12 "box chat nhiều chỗ to quá, đè mặt nhân vật; viền quá dày": bóng ÔM CHỮ (rộng theo dòng dài nhất, cao theo số dòng,
     * trần BUB_K x bề rộng khung) + ảnh cm_say viền mực mảnh (thiếu thì tt_bubble viền vàng cũ).
     */
    _bubble: function (P, s, delay) {
        var F = MNTutorial.FACE, img = MNArt.has('cm_say') ? 'cm_say' : 'tt_bubble';
        var bwMax = Math.min(640, this.PW * (s.k || this.BUB_K || 0.62)), fs = this.BUB_FS || 40;      // s.k: trần rộng riêng nhịp (bóng hẹp ở góc)
        var t = MNArt.rich(this._tx()[s.t], fs, MNArt.C.navy, bwMax * 0.72, 1.2, { center: true, keep: true, font: 'round', bfont: 'round', bcol: MNArt.C.burgundy });
        // mặt kem: x ~ 60..1066, y 44..412 px ảnh -> chữ chiếm <= 0,78 bề rộng và <= 0,8 cao mặt
        var bw = Math.max(this.PW * 0.26, Math.min(bwMax, MNArt.w(t) / 0.74)), kx = bw / F.w;
        var ky = Math.max(kx * 0.75, Math.min(kx * 1.35, MNArt.h(t) / ((412 - 44) * 0.74))), bh = F.h * ky;
        MNArt.fit(t, bw * 0.78, (412 - 44) * ky * 0.8);
        var bub = MNArt.sprite(img);
        bub.setScale((s.flip ? -1 : 1) * kx, (s.down ? -1 : 1) * ky);
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.addChild(bub, 0);
        var fc = (s.down ? -1 : 1) * (F.h / 2 - 228) * ky, k = kx;
        t.setPosition(0, fc);
        n.addChild(t, 1);
        // mũi đuôi ở ảnh: ~ (150, 478) px (dưới trái) -> tâm bóng = mũi + (563 - 150, 478 - 245) * k
        var tipX = -this.PW / 2 + s.x * this.PW, tipY = -this.PH / 2 + s.y * this.PH;
        var cx = tipX + (s.flip ? -1 : 1) * (563 - 150) * kx, cy = tipY + (s.down ? -1 : 1) * (478 - 245.5) * ky;
        cx = Math.max(-this.PW / 2 + bw / 2 - 30, Math.min(this.PW / 2 - bw / 2 + 30, cx));
        n.setPosition(cx, cy);
        P.addChild(n, 6);
        n.setOpacity(0);
        n.setScale(0.6);
        var self = this;
        n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { MNSound.play('popup'); }),
            cc.spawn(cc.fadeIn(0.2), cc.scaleTo(0.35, 1).easing(cc.easeBackOut()))));
        this._tellOn(t, delay + 0.25);
    },

    /** anh 14/12: chữ lời dẫn / bóng thoại / thư hiện dần như đang kể; chạm khi đang kể = hiện hết (không sang nhịp). */
    _tellOn: function (t, delay) {
        MNUi.Fx.tell(t, delay, 34);
        this.tells = (this.tells || []).filter(function (q) { return MNUi.Fx.telling(q); });
        this.tells.push(t);
    },
    _tellSkip: function () {
        var on = (this.tells || []).filter(function (q) { return MNUi.Fx.telling(q); });
        on.forEach(function (q) { MNUi.Fx.tellDone(q); });
        this.tells = [];
        return on.length > 0;
    },

    /** Chớp kép + rung nhẹ cả màn. */
    _bolt: function () {
        if (!this.flash) return;
        MNSound.play('thunder');
        this.flash.stopAllActions();
        this.flash.runAction(cc.sequence(cc.fadeTo(0.05, 170), cc.fadeTo(0.08, 20), cc.fadeTo(0.05, 130), cc.fadeTo(0.5, 0)));
        var s = this.strip;
        s.stopAllActions();
        s.setPosition(0, 0);
        s.runAction(cc.sequence(cc.moveBy(0.04, cc.p(8, -5)), cc.moveBy(0.05, cc.p(-14, 9)), cc.moveBy(0.05, cc.p(10, -6)), cc.moveTo(0.06, cc.p(0, 0))));
    },

    /** Lá thư bật giữa màn (nền tối); chạm -> thư bay đi, sang nhịp sau. */
    _letter: function () {
        var W = this.W, lw = Math.min(760, W - 120), L = MNArt.sprite('in_letter', lw), lh = MNArt.h(L), self = this;
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), W, this.H);
        dim.setOpacity(0);
        this.top.addChild(dim, 0);
        dim.runAction(cc.fadeTo(0.25, 150));
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.addChild(L, 0);
        // vùng viết trống của tờ thư (đo trên in_letter): giữa x 0,14..0,86, y 0,16..0,80 tính từ trên
        var tw = lw * this.LETTER.w, th = lh * this.LETTER.h, ink = cc.color(58, 36, 24), Lt = this._tx().letter;
        var t = new cc.Node(), parts = [MNArt.label(Lt[0], 40, ink, { align: 'left' }), MNArt.rich(Lt[1], 44, ink, tw, 1.32, { center: true, bcol: MNArt.C.burgundy }),
            MNArt.label(Lt[2], 40, MNArt.C.burgundy, { font: 'black' })], gap = 46, hh = -gap, i;
        t.setCascadeOpacityEnabled(true);
        for (i = 0; i < parts.length; i++) { MNArt.fit(parts[i], tw); hh += MNArt.h(parts[i]) + gap; }
        var y = hh / 2;
        for (i = 0; i < parts.length; i++) {
            var ph = MNArt.h(parts[i]), pw = MNArt.w(parts[i]);
            // chào: sát trái; thân: giữa; ký tên: sát phải
            parts[i].setPosition(i === 0 ? -tw / 2 + pw / 2 : i === 2 ? tw / 2 - pw / 2 : 0, y - ph / 2);
            t.addChild(parts[i], 1);
            y -= ph + gap;
        }
        t.setContentSize(cc.size(tw, hh));
        if (hh > th) t.setScale(th / hh);
        t.setPosition(lw * this.LETTER.x, lh * this.LETTER.y);
        n.addChild(t, 1);
        n.setPosition(W / 2, (this.TY + 130) / 2);
        n.setRotation(-4);
        n.setScale(0.4);
        n.setOpacity(0);
        this.top.addChild(n, 1);
        n.runAction(cc.spawn(cc.fadeIn(0.25), cc.scaleTo(0.45, 1).easing(cc.easeBackOut()), cc.rotateTo(0.45, -1.5)));
        this._tellOn(t, 0.4);
        MNSound.play2('paper', 'popup');
        this.letter = { n: n, dim: dim };
    },
    // tâm vùng chữ (so với tâm ảnh, tỉ lệ cạnh) + cỡ vùng chữ (tỉ lệ cạnh) trên in_letter
    LETTER: { x: 0, y: 0.04, w: 0.66, h: 0.56 },

    _letterOff: function () {
        var L = this.letter;
        this.letter = null;
        MNSound.play('paper', 1.15);
        L.n.runAction(cc.sequence(cc.spawn(cc.moveBy(0.35, cc.p(this.W * 0.9, 80)).easing(cc.easeSineIn()), cc.rotateBy(0.35, 18), cc.fadeOut(0.35)), cc.removeSelf(true)));
        L.dim.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf(true)));
    },

    /** Khung 7: các khung cũ mờ đi, khung kẻ đeo găng hiện giữa màn, câu thách thức chữ đỏ hiện chậm bên dưới. */
    _teaser: function (b) {
        var ps = this.panels, W = this.W, self = this, i;
        for (i = 0; i < ps.length; i++) ps[i].runAction(cc.sequence(cc.fadeOut(0.5), cc.removeSelf(true)));
        this.panels = [];
        this.tapHint.runAction(cc.fadeOut(0.2));
        var P = this._panel(b.p), cy = (this.TY + 130) / 2 + 60;
        P.setPosition(W / 2, cy);
        P.setOpacity(0);
        P.setScale(0.94);
        this.strip.addChild(P, 2);
        P.runAction(cc.sequence(cc.delayTime(0.45), cc.spawn(cc.fadeIn(0.9), cc.scaleTo(1.4, 1).easing(cc.easeSineOut()))));
        MNSound.play('sting');
        if (b.cap) this._caption(P, this._tx()[b.cap], 1.0, b.capAt === 'r');
        var tc = this.TEASER_COL || [236, 64, 58];
        var t = MNArt.label(this._tx().teaser, 46, cc.color(tc[0], tc[1], tc[2]), { font: 'black', shadow: cc.color(0, 0, 0) });
        MNArt.fit(t, W - 120);
        t.setPosition(W / 2, cy - this.PH / 2 - 80);
        t.setOpacity(0);
        this.strip.addChild(t, 3);
        // anh 14/12 (feeling): câu thách thức đập như nhịp tim sau khi hiện, màn rung khẽ lúc chữ tới
        var ts = t.getScale();
        t.runAction(cc.sequence(cc.delayTime(1.5), cc.callFunc(function () { if (self.TEASER_BOLT !== false) self._bolt(); }), cc.fadeIn(0.8), cc.callFunc(function () {
            self.tapHint.runAction(cc.fadeIn(0.4));
            t.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.12, ts * 1.05), cc.scaleTo(0.18, ts), cc.scaleTo(0.1, ts * 1.03), cc.scaleTo(0.3, ts), cc.delayTime(0.9))));
        })));
        this.busy = Date.now() + 1800;
    },

    // ---------------------------------------------------------------- hết truyện
    _end: function (skipped) {
        if (this.over) return;
        this.over = true;
        var S = MNSave.get(), self = this, scene = this.scene;
        S.intro = 1;
        MNSave.flush();
        MNDiag.send('mn_intro', skipped ? 'skip ' + (this.i + 1) : 'done');
        if (this.letter) this._letterOff();
        this.tapHint.stopAllActions();
        this.tapHint.runAction(cc.fadeOut(0.2));
        if (this.btns[0]) { this.btns[0].on = false; this.btns[0].node.runAction(cc.fadeOut(0.2)); }
        if (S.tut) {         // người cũ: về sảnh (màn loading như lúc mở game)
            this.runAction(cc.sequence(cc.fadeOut(0.3), cc.callFunc(function () {
                if (scene._content === self) scene._content = null;
                self.removeFromParent(true);
                scene._loadThenLobby();
            })));
            return;
        }
        // người mới: giới thiệu chương 1 (LET'S GO = vụ 1, có hướng dẫn); đóng popup cũng vào vụ 1
        MNChapter.ready(this, function () {
            MNChapter.story(self, 1, function () { scene.startCase('veryeasy', 1); });
        }, true);
    },

    onBack: function () {
        if (MNUi.back(this)) return;
        this._end(true);
    },

    // ---------------------------------------------------------------- chạm
    _touchW: function (phase, loc) {
        var p = MNUi.toStage(this, loc);
        return this._touch(phase, p.x, p.y);
    },

    _touch: function (phase, x, y) {
        if (MNUi.route(this, phase, x, y)) return true;
        if (!this._bst) this._bst = {};
        if (phase === 'began') { this._tapOk = true; if (MNUi.press(this._bst, this.btns, phase, x, y)) this._tapOk = false; return true; }
        if (this._bst.down) { MNUi.press(this._bst, this.btns, phase, x, y); return true; }
        if (phase !== 'ended' || !this._tapOk || this.over) return true;
        if (Date.now() < this.busy) return true;
        if (this._tellSkip()) return true;
        if (this.letter) { this._letterOff(); }
        this._next();
        return true;
    }
});

/** Cheat: xem lại truyện mở đầu (người cũ xem xong về sảnh). */
MNIntro.replay = function (scene) {
    scene._dropLobby();
    scene._swap(function () { return new MNIntro(scene); }, 'intro');
};

/**
 * MÀN KẾT (anh 15/12 "nên diễn từ người áo đen rồi action gì đó mở ra kết quả, giải thích vì sao kẻ đó là thủ phạm, vẽ comic lí do gây
 * án dẫn đến toàn bộ câu chuyện... như kể 1 câu chuyện"): cùng khung truyện mở đầu (webtoon, lời dẫn in_cap, bóng tt_bubble, thư,
 * chớp), 7 tranh Codex ep1..7 (manor-art/epi): kẻ áo đen ở Phòng Chủ Nhân -> 5 dấu vết khớp một người -> giật mũ lộ mặt Gilbert (dấu
 * THỦ PHẠM) -> hồi tưởng nâu: Lord Arthur + 2 con nhỏ -> đêm bão Victor cắt dây thuyền -> Gilbert làm tài xế, mời thám tử, giành mảnh
 * -> di chúc đủ 15 mảnh -> Harriet gặp em trai -> Victor bị bắt. Hết truyện = trang hồ sơ (MNStoryUI.record) mở ngay trên màn này,
 * TIẾP TỤC -> gỡ màn, gọi done (bàn đi tiếp như cũ).
 *   scene.addChild(new MNEpilogue(scene, done), 90)      (lớp phủ trên bàn; scene._epi nhận phím Back)
 */
var MNEpilogue = MNIntro.extend({
    TAG: 'mn_epi',
    _tx: function () { return MNText.T.epi; },
    ctor: function (scene, done) {
        this.done = done;
        this._super(scene);
        MNAds.hideBanner();
    },
    BEATS: [
        { p: 1, cap: 'cap1', say: { t: 'hale1', x: 0.74, y: 0.62, flip: true, down: true }, bolt: true },
        { clues: true },
        { p: 2, say: { t: 'gil1', x: 0.36, y: 0.84, flip: true }, stamp: true },
        { p: 3, cap: 'cap3' },
        { p: 4, cap: 'cap4', capAt: 'r', bolt: true },
        { p: 5, cap: 'cap5' },
        { letter: true },
        // anh 15/12 "thoại nữ mà trỏ vào thám tử" + "chỉ chưa thẳng vào nhân vật": bóng HẸP ở góc trên trái (rèm, không người), đuôi phải
        // chĩa xuống-phải, mũi chạm đỉnh trái đầu Harriet (đo tranh: vương miện x 0,2..0,4, đỉnh y 0,75) - không che mũ Hale
        { p: 6, say: { t: 'har1', x: 0.31, y: 0.77, flip: true, k: 0.3 } },      // anh: dịch phải - mũi trên giữa đầu
        { p: 7, cap: 'cap7', teaser: true }      // khung cuối đứng riêng giữa màn, lời cảm ơn của Hale chữ vàng bên dưới
    ],
    TEASER_COL: [255, 214, 110], TEASER_BOLT: false,
    BUB_K: 0.5, BUB_FS: 38,      // anh 15/12: bóng thoại nhỏ hơn truyện mở đầu, khỏi đè mặt
    IMGS: ['ep1', 'ep2', 'ep3', 'ep4', 'ep5', 'ep6', 'ep7', 'in_letter', 'in_cap', 'tt_bubble', 'cm_say', 'k_stamp', 'eb_note', 'eb_pin',
           'st_ic_oil', 'st_ic_glove', 'st_ic_quill', 'st_ic_sched', 'st_ic_key'],

    _next: function () {
        if (this.over) return;
        var b = this.BEATS[this.i + 1];
        if (b && b.clues) { this.i++; this.busy = Date.now() + 450; this._clues(); return; }
        this._super();
        if (b && b.stamp && this.panels.length) this._stamp(this.panels[this.panels.length - 1]);
    },

    /** 5 dấu vết (giấy note + icon + tên, như bảng chứng cứ) bật lần lượt giữa màn tối, câu chốt bên dưới; chạm = bay đi như lá thư. */
    _clues: function () {
        var W = this.W, T = this._tx(), ST = MNStory.T(), self = this, i;
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), W, this.H);
        dim.setOpacity(0);
        this.top.addChild(dim, 0);
        dim.runAction(cc.fadeTo(0.25, 215));
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setPosition(W / 2, (this.TY + 130) / 2);
        this.top.addChild(n, 1);
        var hd = MNArt.label(T.cluesT, 64, MNArt.C.cream, { font: 'black', outline: cc.color(96, 12, 18) });
        MNArt.fit(hd, W - 160);
        hd.setPosition(0, 470);
        n.addChild(hd, 2);
        var ICON = ['st_ic_oil', 'st_ic_glove', 'st_ic_quill', 'st_ic_sched', 'st_ic_key'];
        var POS = [[-330, 200], [0, 215], [330, 200], [-170, -130], [170, -130]], ROT = [-4, 2, 4, -3, 3], NW = 300;
        for (i = 0; i < 5; i++) {
            var c = new cc.Node();
            c.setCascadeOpacityEnabled(true);
            var nt = MNArt.sprite('eb_note', NW), nh = MNArt.h(nt);
            c.addChild(nt, 0);
            var pn = MNArt.sprite('eb_pin', 52);
            pn.setPosition(0, nh * 0.44);
            c.addChild(pn, 3);
            var ic = MNArt.sprite(ICON[i], 0, nh * 0.36);
            ic.setPosition(0, nh * 0.06);
            c.addChild(ic, 1);
            var lb = MNArt.label(String(ST.clueName[i]), 44, MNArt.C.navy, { font: 'black' });
            MNArt.fit(lb, NW * 0.72, nh * 0.2);
            lb.setPosition(0, -nh * 0.27 - MNPopups.capDy('black', lb._fs * lb.getScaleY()));
            c.addChild(lb, 1);
            c.setPosition(POS[i][0], POS[i][1]);
            c.setRotation(ROT[i]);
            c.setScale(1.6); c.setOpacity(0);
            n.addChild(c, 1);
            (function (q, d) {
                q.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { MNSound.play2('pin', 'select'); }),
                    cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.3, 1).easing(cc.easeBackOut()))));
            })(c, 0.3 + i * 0.32);
        }
        var en = MNArt.rich(T.cluesEnd, 46, MNArt.C.cream, W - 200, 1.24, { center: true, font: 'black', bfont: 'black', bcol: cc.color(255, 206, 96) });
        MNArt.fit(en, W - 160, 170);
        en.setPosition(0, -470);
        n.addChild(en, 2);
        this._tellOn(en, 2.0);
        this.busy = Date.now() + 1900;
        this.letter = { n: n, dim: dim };
    },

    /** Dấu đỏ THỦ PHẠM đập xuống góc tranh lộ mặt (k_stamp rỗng + chữ theo ngôn ngữ), màn rung. */
    _stamp: function (P) {
        var w = this.PW * 0.4, sp = MNArt.sprite('k_stamp', w), self = this;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.addChild(sp, 0);
        var lb = MNArt.label(this._tx().stamp, 80, cc.color(196, 26, 30), { font: 'black' });
        MNArt.fit(lb, w * 0.76, MNArt.h(sp) * 0.5);
        lb.setPosition(0, -MNPopups.capDy('black', lb._fs * lb.getScaleY()));
        n.addChild(lb, 1);
        n.setPosition(-this.PW * 0.27, -this.PH * 0.27);      // góc dưới trái (thảm), không che Gilbert / Hale
        n.setRotation(-12);
        n.setOpacity(0); n.setScale(2.4);
        P.addChild(n, 7);
        n.runAction(cc.sequence(cc.delayTime(1.6), cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.2, 1).easing(cc.easeIn(3))), cc.callFunc(function () {
            MNSound.play2('sting', 'wrong');
            var s = self.strip;
            s.stopAllActions(); s.setPosition(0, 0);
            s.runAction(cc.sequence(cc.moveBy(0.04, cc.p(0, -12)), cc.moveBy(0.06, cc.p(0, 18)), cc.moveTo(0.06, cc.p(0, 0))));
        })));
        this.busy = Date.now() + 1900;
    },

    /** Hết truyện / BỎ QUA / Back: ẩn dải tranh, trang hồ sơ mở trên màn này; TIẾP TỤC -> gỡ màn, done(). */
    _end: function (skipped) {
        if (this.over) return;
        this.over = true;
        var self = this, scene = this.scene;
        MNDiag.send(this.TAG, skipped ? 'skip ' + (this.i + 1) : 'done');
        if (this.letter) this._letterOff();
        this.tapHint.stopAllActions();
        this.tapHint.runAction(cc.fadeOut(0.2));
        if (this.btns[0]) { this.btns[0].on = false; this.btns[0].node.runAction(cc.fadeOut(0.2)); }
        this.strip.runAction(cc.sequence(cc.delayTime(0.1), cc.callFunc(function () {
            self.panels.forEach(function (q) { q.runAction(cc.fadeTo(0.4, 70)); });
            MNStoryUI.record(self, function () {
                if (scene._epi === self) scene._epi = null;
                self.removeFromParent(true);
                if (self.done) self.done();
            });
        })));
    },

    onBack: function () {
        if (MNUi.back(this)) return;
        if (!this.over) this._end(true);
    }
});
