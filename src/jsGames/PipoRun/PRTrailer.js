// FILE: src/jsGames/PipoRun/PRTrailer.js
/**
 * PRTrailer — đoạn mở đầu "công chúa bị bắt" tự diễn trong engine (không phải video): 6 cảnh ảnh (res/PipoRun/story,
 * cắt bằng tools/pipo/story.py) + máy quay đẩy/lia, chớp sét, mưa, rung, phụ đề gõ chữ, logo đập vào ở cảnh cuối.
 * Hai bên màn ngang phủ bản mờ tối của chính cảnh đó. Chạm khi đang chiếu -> nhảy tới cảnh cuối; chạm ở cảnh cuối -> vào.
 * done() gọi đúng một lần. Mọi chuyển động tính tay trong update (không chuỗi action lồng) và chỉ setPosition/Scale/Opacity.
 */
var PRTrailer = cc.Layer.extend({
    ctor: function (done) {
        this._super();
        this._doneCb = done;
        var ws = cc.winSize, W = this.W = ws.width, H = this.H = ws.height;
        this.t = 0;
        this.BART = 28;                         // khung đen trên
        this.BARB = 70;                         // dải phụ đề dưới
        this.addChild(new cc.LayerColor(cc.color(0, 0, 0, 255), W, H), 0);

        // --- các cảnh: nền mờ phủ kín + ảnh nét giữa khung
        this.root = new cc.Node();
        this.addChild(this.root, 1);
        var S = PRTrailer.SHOTS, i;
        this.shots = [];
        for (i = 0; i < S.length; i++) {
            var node = new cc.Node();
            node.setVisible(false);
            this.root.addChild(node, i);
            var bg = new cc.Sprite(PRTrailer.DIR + 's' + S[i].img + 'b.jpg');
            var bs = bg.getContentSize();
            bg.setScale(Math.max(W / bs.width, H / bs.height) * 1.08);
            bg.setPosition(W / 2, H / 2);
            node.addChild(bg, 0);
            var ph = new cc.Sprite(PRTrailer.DIR + 's' + S[i].img + '.jpg');
            var ps = ph.getContentSize();
            node.addChild(ph, 1);
            var base = S[i].wide ? Math.min(W * 0.92 / ps.width, H * 0.62 / ps.height) : (H - this.BART - this.BARB) / ps.height;
            this.shots.push({ node: node, bg: bg, ph: ph, base: base, d: S[i] });
        }

        // --- mưa (que mảnh rơi xiên), chỉ hiện ở cảnh bão
        this.rain = [];
        this.rainNode = new cc.Node();
        this.addChild(this.rainNode, 3);
        for (i = 0; i < 40; i++) {
            var r = new cc.LayerColor(cc.color(190, 200, 255, 110), 2, 18 + (i % 3) * 6);
            r.setRotation(14);
            var rx = Math.random() * (W + 100), ry = Math.random() * H;
            r.setPosition(rx, ry);
            this.rainNode.addChild(r);
            this.rain.push({ n: r, x: rx, y: ry, v: 700 + (i % 5) * 90 });
        }
        this.rainNode.setVisible(false);

        // --- khung điện ảnh trên/dưới + phụ đề
        this.addChild(new cc.LayerColor(cc.color(0, 0, 0, 255), W, this.BARB), 5);
        var top = new cc.LayerColor(cc.color(0, 0, 0, 255), W, this.BART);
        top.setPosition(0, H - this.BART);
        this.addChild(top, 5);
        this.cap = [];
        for (i = 0; i < 2; i++) {                               // chữ pixel viền xanh than như HUD (sắc, không phóng)
            var l = new PRArt.Text(PRTrailer.CAP_PX, 0);
            this.addChild(l, 7);
            this.cap.push(l);
        }
        this._capKey = '';

        // --- logo cảnh cuối + nhắc chạm
        this.logo = PRArt.sprite('logo');
        this.logoS = Math.min(360, W * 0.55) / this.logo.getContentSize().width;
        this.logo.setPosition(W / 2, H * 0.25);
        this.logo.setVisible(false);
        this.addChild(this.logo, 6);
        this.tap = new PRArt.Text(16);
        this.tap.setString('TAP TO START');
        this.tap.tint(255, 230, 120);
        this.tap.setPosition(W / 2, 24);
        this.tap.setVisible(false);
        this.addChild(this.tap, 8);
        this.skip = new PRArt.Text(11, 1);
        this.skip.setString('TAP TO SKIP');
        this.skip.tint(210, 210, 210);
        // iOS màn ngang: dời vào trong tai thỏ / góc bo (Android = 0, y nguyên)
        var SX = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? GameUtils.safeSideDesign() : 0;
        this.skip.setPosition(W - 14 - SX, H - this.BART / 2);
        this.skip.setVisible(false);
        this.addChild(this.skip, 8);

        // --- chớp sáng / tối
        this.flash = new cc.LayerColor(cc.color(235, 230, 255, 255), W, H);
        this.flash.setOpacity(0);
        this.addChild(this.flash, 9);
        this.fade = new cc.LayerColor(cc.color(0, 0, 0, 255), W, H);
        this.addChild(this.fade, 10);

        this._cur = -1;
        this._fx = {};
        this._shake = 0;
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function () { self._tap(); }
        }), this);
        PRSound.music('m_title', true);
        this.scheduleUpdate();
    },

    _tap: function () {
        var S = PRTrailer.SHOTS, last = S[S.length - 1];
        if (this.t < 0.6) return;
        if (this.t < last.t0) { this.t = last.t0; this._cur = -1; this._fx = {}; return; }
        if (this.t > last.t0 + 1.2) this._finish();
    },

    _shot: function () {
        var S = PRTrailer.SHOTS;
        for (var i = S.length - 1; i >= 0; i--) if (this.t >= S[i].t0) return i;
        return 0;
    },

    /** chạy một lần mỗi mốc (s) trong cảnh hiện tại */
    _once: function (key, at, lt) {
        if (lt < at || this._fx[key]) return false;
        this._fx[key] = true;
        return true;
    },

    update: function (dt) {
        if (this._fired) return;
        dt = Math.min(dt, 0.05);
        this.t += dt;
        var S = PRTrailer.SHOTS, k = this._shot(), d = S[k], lt = this.t - d.t0, W = this.W, H = this.H;
        var end = k + 1 < S.length ? S[k + 1].t0 : d.t0 + 99, len = end - d.t0;

        if (k !== this._cur) {
            this._cur = k;
            this._fx = {};
            if (d.music) PRSound.music(d.music, true);
        }
        // hiện cảnh k (mờ dần vào trong 0,5 s, cảnh trước giữ bên dưới), các cảnh khác ẩn
        for (var i = 0; i < this.shots.length; i++) {
            var s = this.shots[i], on = i === k || (i === k - 1 && lt < 0.5);
            if (s.node.isVisible() !== on) s.node.setVisible(on);
            if (!on) continue;
            var sd = s.d, sl = this.t - sd.t0, slen = (i + 1 < S.length ? S[i + 1].t0 : sd.t0 + 8) - sd.t0;
            var p = Math.max(0, Math.min(1, sl / slen)), e = p * p * (3 - 2 * p);
            var z = sd.zoom[0] + (sd.zoom[1] - sd.zoom[0]) * e;
            var px = sd.pan[0] + (sd.pan[2] - sd.pan[0]) * e, py = sd.pan[1] + (sd.pan[3] - sd.pan[1]) * e;
            s.ph.setScale(s.base * z);
            var cy = sd.wide ? H * 0.64 : (this.BARB + H - this.BART) / 2;
            s.ph.setPosition(W / 2 + px, cy + py);
            s.bg.setPosition(W / 2 - px * 0.4, H / 2 - py * 0.4);
            if (s.z !== (i === k ? 2 : 1)) { s.z = i === k ? 2 : 1; s.node.setLocalZOrder(s.z); }
            var op = i === k ? Math.min(255, Math.floor(255 * Math.min(1, sl / 0.5))) : 255;
            s.ph.setOpacity(op);
            s.bg.setOpacity(op);
        }

        // hiệu ứng theo cảnh
        var fx = d.fx || [];
        for (var f = 0; f < fx.length; f++) {
            var a = fx[f];
            if (!this._once(f, a[0], lt)) continue;
            if (a[1] === 'flash') { this._flashT = 0; this._flashA = a[2] || 220; PRSound.play('blast'); }
            else if (a[1] === 'shake') this._shake = a[2] || 8;
            else if (a[1] === 'sfx') PRSound.play(a[2]);
            else if (a[1] === 'logo') { this._logoT = 0; this.logo.setVisible(true); PRSound.play('oneup'); }
        }
        // chớp: hai nhịp sáng rồi tắt dần
        if (this._flashT !== undefined) {
            this._flashT += dt;
            var ft = this._flashT, fa = this._flashA;
            var o = ft < 0.06 ? fa : (ft < 0.12 ? fa * 0.25 : (ft < 0.18 ? fa * 0.8 : Math.max(0, fa * 0.8 * (1 - (ft - 0.18) / 0.35))));
            this.flash.setOpacity(Math.floor(o));
            if (ft > 0.6) { this._flashT = undefined; this.flash.setOpacity(0); }
        }
        // rung
        if (this._shake > 0.2) {
            this.root.setPosition((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
            this._shake *= Math.pow(0.02, dt);
        } else if (this._shake) { this._shake = 0; this.root.setPosition(0, 0); }
        // mưa
        var rainy = !!d.rain;
        if (this.rainNode.isVisible() !== rainy) this.rainNode.setVisible(rainy);
        if (rainy) {
            for (var r = 0; r < this.rain.length; r++) {
                var rn = this.rain[r];
                rn.y -= rn.v * dt; rn.x -= rn.v * 0.25 * dt;
                if (rn.y < -30) { rn.y = H + Math.random() * 40; rn.x = Math.random() * (W + 120); }
                rn.n.setPosition(rn.x, rn.y);
            }
        }
        // phụ đề gõ chữ, 30 ký tự/giây, mỗi dòng <= 27 ký tự
        var lines = d.cap || [], shown = Math.max(0, Math.floor((lt - 0.5) * 30)), key = k + ':' + Math.min(shown, 99);
        if (key !== this._capKey) {
            this._capKey = key;
            var left = shown;
            for (var c = 0; c < 2; c++) {
                var txt = lines[c] || '', n = Math.max(0, Math.min(txt.length, left));
                left -= txt.length;
                this.cap[c].setString(txt.substr(0, n));
                this.cap[c].setVisible(n > 0);
            }
        }
        // gõ từ trái sang: neo mép trái theo bề ngang cả dòng để chữ không trôi khi dài ra
        var two = lines.length > 1, capY = d.wide ? H * 0.25 : this.BARB / 2 + (two ? -13 : 0), P = PRTrailer.CAP_PX;
        this.cap[0].setPosition(W / 2 - (lines[0] || '').length * P / 2, capY + (two ? 26 : 0));
        this.cap[1].setPosition(W / 2 - (lines[1] || '').length * P / 2, capY);
        if (d.wide && this._logoT !== undefined && this.cap[0].isVisible()) this.cap[0].setVisible(false);
        // logo đập vào: phóng 2,2 -> 1 có nảy nhẹ
        if (this._logoT !== undefined) {
            this._logoT += dt;
            var lt2 = this._logoT, sc;
            if (lt2 < 0.22) sc = 2.2 - 1.3 * (lt2 / 0.22);
            else if (lt2 < 0.45) sc = 0.9 + 0.1 * Math.sin((lt2 - 0.22) / 0.23 * Math.PI / 2);
            else sc = 1 + 0.02 * Math.sin((lt2 - 0.45) * 3);
            this.logo.setScale(this.logoS * sc);
            this.logo.setOpacity(Math.min(255, Math.floor(255 * lt2 / 0.15)));
            if (lt2 > 0.22 && !this._logoHit) { this._logoHit = true; this._shake = 10; }
        }
        // nhắc chạm
        var lastShot = k === S.length - 1;
        this.skip.setVisible(!lastShot && this.t > 0.8);
        this.tap.setVisible(lastShot && lt > 2.2 && Math.floor(this.t * 2.5) % 2 === 0);
        // mở đầu từ đen, cảnh cuối tự vào sảnh sau 9 s
        this.fade.setOpacity(Math.max(0, Math.floor(255 * (1 - this.t / 0.8))));
        if (lastShot && lt > 9) this._finish();
    },

    _finish: function () {
        if (this._fired) return;
        this._fired = true;
        this.unscheduleUpdate();
        var cb = this._doneCb;
        this.scheduleOnce(function () { if (cb) cb(); }, 0);
    },

    onBack: function () { this._finish(); },

    onExit: function () {
        for (var i = 0; i < PRTrailer.SHOTS.length; i++) {
            var n = PRTrailer.DIR + 's' + PRTrailer.SHOTS[i].img;
            try { cc.textureCache.removeTextureForKey(n + '.jpg'); cc.textureCache.removeTextureForKey(n + 'b.jpg'); } catch (e) { /* bỏ qua */ }
        }
        this._super();
    }
});

PRTrailer.DIR = 'res/PipoRun/story/';
// t0: giây bắt đầu; zoom [đầu, cuối]; pan [x0, y0, x1, y1] px; fx: [giây trong cảnh, loại, tham số]
PRTrailer.CAP_PX = 20;                  // cỡ chữ phụ đề (mỗi ký tự rộng đúng cỡ chữ)
PRTrailer.SHOTS = [
    { img: 1, t0: 0, zoom: [1.0, 1.1], pan: [12, -8, -12, 6],
      cap: ['THE WATER KINGDOM WAS', 'CELEBRATING ITS FESTIVAL...'] },
    { img: 2, t0: 4.6, zoom: [1.1, 1.0], pan: [0, -14, 0, 4],
      cap: ['THE PRINCESS WAVED', 'TO HER PEOPLE.'] },
    { img: 3, t0: 8.4, zoom: [1.0, 1.14], pan: [-10, 0, 14, -6], rain: true, music: 'm_castle',
      fx: [[0, 'flash', 230], [0, 'shake', 10], [2.2, 'flash', 180]],
      cap: ['SUDDENLY A DARK AIRSHIP', 'TORE THROUGH THE STORM!'] },
    { img: 4, t0: 12.4, zoom: [1.16, 1.0], pan: [0, 18, 0, 0], rain: true,
      fx: [[0, 'sfx', 'bump'], [0.05, 'shake', 14], [0.1, 'sfx', 'kick']],
      cap: ['THE PRINCESS', 'WAS TAKEN!'] },
    { img: 5, t0: 16.0, zoom: [1.0, 1.08], pan: [16, 0, -16, 0], rain: true,
      fx: [[1.0, 'flash', 160], [3.0, 'flash', 120]],
      cap: ['...FAR AWAY, TO THE', 'FIRE ISLAND CASTLE.'] },
    { img: 6, t0: 20.0, zoom: [1.06, 1.0], pan: [0, 0, 0, 0], wide: true, music: 'm_ground',
      fx: [[0, 'flash', 255], [1.4, 'logo']],
      cap: ['ONLY PIPO CAN SAVE HER!'] }
];
