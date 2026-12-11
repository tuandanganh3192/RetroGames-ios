// FILE: src/jsGames/PixelFist/PFPad.js
/**
 * PFPad — tay cầm cảm ứng: cần tròn bên trái (8 hướng, núm chạy theo ngón, ngón chạm nửa trái màn thì BÁM cần tới lúc
 * nhấc; chạm NGOÀI vòng đế thì đế dời tới chỗ ngón — cần nổi, khỏi phải nhìn xuống tìm cần) + 4 nút bên phải: P đấm, K đá, S chiêu (S + hướng cần = chiêu theo ô), X tuyệt chiêu (sáng khi đủ nộ). Nút góc
 * trên phải = tạm dừng. Bàn phím (máy giả lập / web): WASD / mũi tên, J = P, K = K, L = S, I = X, P = tạm dừng.
 *
 * dir = hướng TUYỆT ĐỐI numpad (6 = phải màn hình), btn = bitmask PFData.BTN. Lên (nhảy) phải kéo xa hơn ngang / xuống
 * để ngón trôi không làm võ sĩ nhảy bậy.
 * Hình nút hôm nay là hình tạm (DrawNode vẽ MỘT lần lúc dựng); có art pf_ui (ui_stick, ui_knob, ui_btn_p/k/s/x) thì
 * dùng art.
 */
var PFPad = cc.Node.extend({
    ctor: function (winW, winH, onPause) {
        this._super();
        this.W = winW; this.H = winH;
        this.dir = 5; this.btn = 0;
        this._onPause = onPause;
        this._touches = {};
        this._keys = 0; this._kdir = 0;
        var u = winH / 500;
        this.u = u;
        var sx = PFUi.safeX();                              // iOS ngang: dời cần / nút khỏi tai thỏ + góc bo (Android 0)
        this._safeX = sx;
        this.stick = { x: 108 * u + sx, y: 98 * u, hx: 108 * u + sx, hy: 98 * u, r: 70 * u, id: null, dir: 5 };
        var B = PFData.BTN, rx = winW - sx;
        this.btns = [
            { b: B.P, x: rx - 176 * u, y: 64 * u, r: 40 * u, t: 'P', c: [240, 90, 70] },
            { b: B.K, x: rx - 84 * u, y: 92 * u, r: 40 * u, t: 'K', c: [70, 150, 240] },
            { b: B.S, x: rx - 196 * u, y: 156 * u, r: 35 * u, t: 'S', c: [250, 200, 60] },
            { b: B.X, x: rx - 108 * u, y: 182 * u, r: 35 * u, t: 'X', c: [200, 90, 240] }
        ];
        // dưới chân dung P2 (góc trên phải là chân dung + thanh máu của HUD — đặt ở đó thì đè lên, anh báo 29/10)
        this.pauseBtn = { x: rx - 36 * u, y: winH - 106 * u, r: 23 * u };
        this._build();

        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (ts) { self._touch(ts, true); },
            onTouchesMoved: function (ts) { self._touch(ts, true); },
            onTouchesEnded: function (ts) { self._touch(ts, false); },
            onTouchesCancelled: function (ts) { self._touch(ts, false); }
        });
        cc.eventManager.addListener(this._listener, this);
        if ('keyboard' in cc.sys.capabilities) {
            this._kl = cc.EventListener.create({
                event: cc.EventListener.KEYBOARD,
                onKeyPressed: function (code) { self._key(code, true); },
                onKeyReleased: function (code) { self._key(code, false); }
            });
            cc.eventManager.addListener(this._kl, this);
        }
    },

    _build: function () {
        var s = this.stick, u = this.u;
        var base = PFArt.sprite('ui_stick');
        if (base) base.setScale(s.r * 2 / base.getContentSize().width);
        else {
            base = new cc.DrawNode();
            base.drawDot(cc.p(0, 0), s.r, cc.color(255, 255, 255, 40));
            base.drawCircle(cc.p(0, 0), s.r, 0, 48, false, 2.5 * u, cc.color(255, 255, 255, 150));
        }
        base.setPosition(s.x, s.y);
        this.addChild(base, 1);
        this._base = base;
        var knob = PFArt.sprite('ui_knob');
        if (knob) knob.setScale(s.r * 1.1 / knob.getContentSize().width);
        else {
            knob = new cc.DrawNode();
            knob.drawDot(cc.p(0, 0), s.r * 0.46, cc.color(255, 255, 255, 120));
            knob.drawCircle(cc.p(0, 0), s.r * 0.46, 0, 32, false, 2 * u, cc.color(255, 255, 255, 200));
        }
        knob.setPosition(s.x, s.y);
        this.addChild(knob, 2);
        this._knob = knob;
        for (var i = 0; i < this.btns.length; i++) {
            var b = this.btns[i], n = PFArt.sprite('ui_btn_' + b.t.toLowerCase());
            if (n) n.setScale(b.r * 2 / n.getContentSize().width);
            else {
                n = new cc.Node();
                var d = new cc.DrawNode();
                d.drawDot(cc.p(0, 0), b.r, cc.color(b.c[0], b.c[1], b.c[2], 110));
                d.drawCircle(cc.p(0, 0), b.r, 0, 40, false, 2.5 * u, cc.color(255, 255, 255, 170));
                n.addChild(d, 0);
                var lb = PFArt.label(b.t, 26 * u, { color: [255, 255, 255] });
                n.addChild(lb, 1);
                n.setCascadeOpacityEnabled(true);
            }
            n.setPosition(b.x, b.y);
            n.setOpacity(PFPad.IDLE);
            this.addChild(n, 1);
            b.node = n; b.k = n.getScale();
        }
        var pz = PFArt.sprite('ui_pause');
        if (pz) pz.setScale(this.pauseBtn.r * 2 / pz.getContentSize().width);
        else {
            pz = new cc.Node();
            var pd = new cc.DrawNode();
            pd.drawDot(cc.p(0, 0), this.pauseBtn.r, cc.color(0, 0, 0, 110));
            pd.drawCircle(cc.p(0, 0), this.pauseBtn.r, 0, 32, false, 2 * u, cc.color(255, 255, 255, 170));
            pz.addChild(pd, 0);
            var bar1 = PFArt.block([255, 255, 255], 6 * u, 18 * u), bar2 = PFArt.block([255, 255, 255], 6 * u, 18 * u);
            bar1.setPosition(-9 * u, -9 * u); bar2.setPosition(3 * u, -9 * u);
            pz.addChild(bar1, 1); pz.addChild(bar2, 1);
        }
        pz.setPosition(this.pauseBtn.x, this.pauseBtn.y);
        this.addChild(pz, 1);
        this._superOn = false;
        this.setSuper(false);
    },

    /** Nút X sáng khi đủ nộ. */
    setSuper: function (on) {
        if (on === this._superOn) return;
        this._superOn = on;
        var x = this.btns[3].node;
        x.stopAllActions();
        x.setScale(this.btns[3].k);
        if (on) x.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.35, this.btns[3].k * 1.1), cc.scaleTo(0.35, this.btns[3].k))));
        this._paint();
    },

    _hit: function (b, x, y, extra) {
        var dx = x - b.x, dy = y - b.y, r = b.r + (extra || 0);
        return dx * dx + dy * dy <= r * r;
    },

    _inStick: function (x, y) { return x < this.W * 0.45 && y < this.H * 0.62; },

    /** Ngón cần ở (x, y): núm theo ngón (giữ trong đế), hướng 8 phía. */
    _stickAt: function (x, y) {
        var s = this.stick, dx = x - s.x, dy = y - s.y, l = Math.sqrt(dx * dx + dy * dy), d = 5;
        var m = s.r * PFPad.KNOB_MAX, kx = dx, ky = dy;
        if (l > m) { kx = dx / l * m; ky = dy / l * m; }
        this._knob.setPosition(s.x + kx, s.y + ky);
        if (l >= s.r * PFPad.DEAD) {
            var a = Math.atan2(dy, dx) * 180 / Math.PI, hx = 0, hy = 0;
            if (a > -67.5 && a < 67.5) hx = 1; else if (a > 112.5 || a < -112.5) hx = -1;
            if (a > 22.5 && a < 157.5) hy = l >= s.r * PFPad.UP_DEAD ? 1 : 0;
            else if (a < -22.5 && a > -157.5) hy = -1;
            d = 5 + hx + 3 * hy;
        }
        s.dir = d;
    },

    /** Nút gần nhất trong tầm ngón (trượt ngón từ nút này sang nút khác vẫn ăn). */
    _btnAt: function (x, y) {
        if (x < this.W * 0.5) return 0;
        var best = 0, bd = 1e9;
        for (var i = 0; i < this.btns.length; i++) {
            var b = this.btns[i], dx = x - b.x, dy = y - b.y, d2 = dx * dx + dy * dy, r = b.r + 16 * this.u;
            if (d2 <= r * r && d2 < bd) { bd = d2; best = b.b; }
        }
        return best;
    },

    _touch: function (ts, down) {
        var s = this.stick, k;
        for (var i = 0; i < ts.length; i++) {
            var t = ts[i], id = t.getID(), p = t.getLocation();
            if (down) {
                if (s.id === id) { this._stickAt(p.x, p.y); continue; }
                var fresh = this._touches[id] === undefined;
                if (fresh && this._hit(this.pauseBtn, p.x, p.y, 12 * this.u)) {
                    this._touches[id] = 0;
                    if (this._onPause) this._onPause();
                    continue;
                }
                if (fresh && s.id === null && this._inStick(p.x, p.y)) {
                    s.id = id;
                    var hx = p.x - s.hx, hy = p.y - s.hy;
                    if (hx * hx + hy * hy > s.r * s.r) this._home(Math.max(s.r * 0.9 + this._safeX, p.x), Math.max(s.r * 0.9, p.y));
                    this._stickAt(p.x, p.y);
                    continue;
                }
                this._touches[id] = this._btnAt(p.x, p.y);
            } else if (s.id === id) {
                s.id = null; s.dir = 5;
                this._home(s.hx, s.hy);
            } else {
                delete this._touches[id];
            }
        }
        var btn = 0;
        for (k in this._touches) if (this._touches.hasOwnProperty(k)) btn |= this._touches[k];
        this._tbtn = btn;
        this._mix();
    },

    _key: function (code, down) {
        var K = cc.KEY, B = PFData.BTN, bit = 0, dbit = 0;
        if (code === K.a || code === K.left) dbit = 1;
        else if (code === K.d || code === K.right) dbit = 2;
        else if (code === K.w || code === K.up) dbit = 4;
        else if (code === K.s || code === K.down) dbit = 8;
        else if (code === K.j) bit = B.P;
        else if (code === K.k) bit = B.K;
        else if (code === K.l) bit = B.S;
        else if (code === K.i) bit = B.X;
        else if (code === K.p && down && this._onPause) { this._onPause(); return; }
        if (dbit) this._kdir = down ? (this._kdir | dbit) : (this._kdir & ~dbit);
        if (bit) this._keys = down ? (this._keys | bit) : (this._keys & ~bit);
        this._mix();
    },

    _mix: function () {
        var d = this.stick.dir;
        if (d === 5 && this._kdir) {
            var kd = this._kdir, hx = (kd & 2 ? 1 : 0) - (kd & 1 ? 1 : 0), hy = (kd & 4 ? 1 : 0) - (kd & 8 ? 1 : 0);
            d = 5 + hx + 3 * hy;
        }
        this.dir = d;
        this.btn = (this._tbtn || 0) | this._keys;
        this._paint();
    },

    _paint: function () {
        var held = this.stick.id !== null;
        this._base.setOpacity(held ? PFPad.HELD : PFPad.IDLE);
        this._knob.setOpacity(held ? 255 : PFPad.IDLE);
        for (var i = 0; i < this.btns.length; i++) {
            var b = this.btns[i], on = (this.btn & b.b) !== 0;
            if (b.b === PFData.BTN.X && !this._superOn) { b.node.setOpacity(on ? 160 : 90); continue; }
            b.node.setOpacity(on ? 255 : PFPad.IDLE);
            if (b.b !== PFData.BTN.X) b.node.setScale(b.k * (on ? 0.92 : 1));
        }
    },

    /** Đặt tâm đế cần (cần nổi dời tới ngón / thả tay về chỗ cũ); núm về giữa. */
    _home: function (x, y) {
        var s = this.stick;
        s.x = x; s.y = y;
        this._base.setPosition(x, y);
        this._knob.setPosition(x, y);
    },

    reset: function () {
        this._touches = {}; this._tbtn = 0; this._keys = 0; this._kdir = 0;
        this.stick.id = null; this.stick.dir = 5;
        this._home(this.stick.hx, this.stick.hy);
        this._mix();
    },

    onExit: function () {
        if (this._listener) cc.eventManager.removeListener(this._listener);
        if (this._kl) cc.eventManager.removeListener(this._kl);
        this._listener = null; this._kl = null;
        this._super();
    }
});

PFPad.IDLE = 150;
PFPad.HELD = 220;
PFPad.KNOB_MAX = 0.6;
PFPad.DEAD = 0.22;
PFPad.UP_DEAD = 0.5;       // lên (nhảy) phải kéo >= 0,5 bán kính
