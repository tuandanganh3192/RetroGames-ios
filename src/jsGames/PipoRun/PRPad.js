// FILE: src/jsGames/PipoRun/PRPad.js
/**
 * PRPad — dải điều khiển dưới đáy (cần điều khiển trái, B / A phải, nằm trên dải đất lót cao BAND) + HUD trên đỉnh (điểm,
 * xu, world, giờ, nút tạm dừng). Vị trí đo trên mockup landscape_mock_1.png (1536x1024 -> cao 500: x 0,488), nút trong
 * mờ màu be (ZPS ui/zps_pad_1), chữ HUD ghép glyph (PRArt.Text). bits = hợp các nút theo bit tay cầm gốc (A 0x80, B 0x40,
 * Lên 8, Xuống 4, Trái 2, Phải 1).
 *
 * Cần điều khiển (v13, thay D-pad chữ thập): đế tròn + núm chạy theo ngón. Ngón chạm trong nửa trái dải đất thì BÁM cần tới
 * lúc nhấc (trượt ra ngoài vẫn lái). Hướng 4 phía, ngang ưu tiên: xuống / lên chỉ khi kéo gần thẳng đứng — ngón trôi chéo
 * khi chạy không làm Pipo lớn ngồi thụp. Đẩy kịch vành (>= RUN_AT) = tự chạy (bit B, autoB) để ngón phải chỉ lo nhảy; vào
 * vùng chạy không tính là bấm B (PRPlay chặn quả lửa), bấm nút B lúc đang tự chạy thì nhả B một khung (bGap) cho ra lửa.
 * Nút B / A: mỗi ngón quy ra nút theo vị trí hiện tại (trượt ngón từ B sang A vẫn ăn).
 */
var PRPad = cc.Node.extend({
    ctor: function (winW, winH, band, onPause) {
        this._super();
        this.W = winW; this.H = winH; this.BAND = band;
        this.bits = 0;
        this._touches = {};
        this._pauseIds = {};
        this._onPause = onPause;
        var u = winH / 500, cy = 76 * u;            // tâm nút cách đáy 76 (mockup)
        var R = 74 * u;                             // bán kính đế cần (D-pad cũ 58)
        this.u = u;
        // iOS màn ngang: tai thỏ + góc bo che mép trái / phải -> dời cần, B / A, HUD vào trong _sideX (Android = 0, y nguyên)
        var SX = this._sideX = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? GameUtils.safeSideDesign() : 0;
        this.stick = { x: 100 * u + SX, y: 82 * u, r: R, id: null, bits: 0 };
        this.btnB = { x: winW - 157 * u - SX, y: cy, r: 37 * u };
        this.btnA = { x: winW - 59 * u - SX, y: cy, r: 37 * u };
        this.autoB = false;
        this.bGap = 0;

        var base = PRArt.sprite('ui_stick'), bs = (R * 2) / base.getContentSize().width;
        base.setScale(bs);
        base.setPosition(this.stick.x, this.stick.y);
        base.setOpacity(PRPad.IDLE);
        this.addChild(base, 1);
        this._base = base;
        this._knob = PRArt.sprite('ui_knob');
        this._knob.setScale(bs);                    // cùng tỉ lệ tờ ZPS: núm ~0,53 đường kính đế
        this._knob.setPosition(this.stick.x, this.stick.y);
        this._knob.setOpacity(PRPad.IDLE);
        this.addChild(this._knob, 2);
        this._mkBtn(this.btnB, 'ui_btnB');
        this._mkBtn(this.btnA, 'ui_btnA');
        this._coinT = 0;

        this._buildHud();

        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (ts) { self._touch(ts, true); },
            onTouchesMoved: function (ts) { self._touch(ts, true); },
            onTouchesEnded: function (ts) { self._touch(ts, false); },
            onTouchesCancelled: function (ts) { self._touch(ts, false, true); }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    _mkBtn: function (b, frame) {
        var sp = PRArt.sprite(frame);                   // chữ B / A vẽ sẵn trong hình (màu be như mockup)
        b.k = (b.r * 2) / sp.getContentSize().width;
        sp.setScale(b.k);
        sp.setPosition(b.x, b.y);
        sp.setOpacity(PRPad.IDLE);
        this.addChild(sp, 1);
        b.sp = sp;
    },

    _buildHud: function () {
        var u = this.H / 500, y = this.H - 21 * u, W = this.W, sz = 12.7 * u, SX = this._sideX;
        var mk = function (self, ax, x, str) {
            var t = new PRArt.Text(sz, ax);
            t.setString(str);
            t.setPosition(x, y);
            self.addChild(t, 5);
            return t;
        };
        this.hScore = mk(this, 0, 24 * u + SX, 'SCORE 000000');
        var coin = PRArt.sprite('hud_coin');
        coin.setScale(19.5 * u / 42);
        coin.setPosition(W * 0.325, y);
        this.addChild(coin, 5);
        this._coin = coin;
        this._coinS = 19.5 * u / 42;
        this.hCoins = mk(this, 0, W * 0.348, 'COINS x00');
        this.hWorld = mk(this, 0, W * 0.58, 'WORLD 1-1');
        this.hTime = mk(this, 1, W - 74 * u - SX, 'TIME 400');
        var pz = PRArt.sprite('ui_pause');
        pz.setScale(36 * u / 96);                       // mockup: nút 36 x 36, tâm cách phải 28, cách trên 25
        pz.setPosition(W - 28 * u - SX, this.H - 25 * u);
        this.addChild(pz, 5);
        this.pauseBtn = { x: W - 28 * u - SX, y: this.H - 25 * u, r: 28 * u };
        this._hud = {};
    },

    setHud: function (key, node, text) {
        if (this._hud[key] === text) return;
        this._hud[key] = text;
        node.setString(text);
    },

    showHud: function (on) {
        this.hScore.setVisible(on); this.hCoins.setVisible(on); this.hWorld.setVisible(on); this.hTime.setVisible(on);
        this._coin.setVisible(on);
    },

    _hit: function (b, x, y, extra) {
        var dx = x - b.x, dy = y - b.y, r = b.r + (extra || 0);
        return dx * dx + dy * dy <= r * r;
    },

    /** Vùng bắt đầu chạm của cần: nửa trái dải đất (rộng hơn đế, ngón cái không cần nhắm). */
    _inStick: function (x, y) { return x < this.W * 0.42 && y < this.BAND + 60 * this.u; },

    /** Ngón cần ở (x, y): núm theo ngón (giữ trong đế), hướng 4 phía ngang ưu tiên, kịch vành = tự chạy. */
    _stickAt: function (x, y) {
        var s = this.stick, dx = x - s.x, dy = y - s.y, l = Math.sqrt(dx * dx + dy * dy), b = 0;
        var m = s.r * PRPad.KNOB_MAX, kx = dx, ky = dy;
        if (l > m) { kx = dx / l * m; ky = dy / l * m; }
        this._knob.setPosition(s.x + kx, s.y + ky);
        if (l >= s.r * PRPad.DEAD) {
            var a = Math.atan2(dy, dx) * 180 / Math.PI;
            if (a > -PRPad.HORIZ && a < PRPad.HORIZ) b = 1;
            else if (a > 180 - PRPad.HORIZ || a < PRPad.HORIZ - 180) b = 2;
            else if (l >= s.r * PRPad.VERT_DEAD) b = a > 0 ? 8 : 4;
            if ((b & 3) && l >= s.r * PRPad.RUN_AT) b |= 0x40;
        }
        s.bits = b;
    },

    _bitsAt: function (x, y) {
        if (x > this.W * 0.55 && y < this.BAND + 50) {
            // vùng giữa hai nút = cả A + B (chạy + nhảy bằng một ngón)
            var hA = this._hit(this.btnA, x, y, 14), hB = this._hit(this.btnB, x, y, 14);
            var mid = (this.btnA.x + this.btnB.x) / 2;
            if (hA && hB) return 0xc0;
            if (hA) return 0x80;
            if (hB) return 0x40;
            if (Math.abs(x - mid) < 16 && Math.abs(y - (this.btnA.y + this.btnB.y) / 2) < 40) return 0xc0;
            return x > mid ? 0x80 : 0x40;
        }
        return 0;
    },

    /**
     * Nút tạm dừng ăn lúc NHẤC ngón (như nút cheat ở sảnh), ngón đặt xuống ở nút được ghi vào _pauseIds tới lúc nhấc.
     * Trước đây (anh 09/12 iPhone: "phải click đúng vào 1 điểm nhỏ mới thấy popup") bật ngay lúc chạm xuống: togglePause
     * gọi reset() xoá _touches, ngón rung 1 px sinh touchesMoved -> PRPad tưởng ngón MỚI chạm nút -> bật lần 2 = đóng
     * popup tức thì; chỉ cú chạm không rung chút nào mới giữ được bảng.
     */
    _touch: function (ts, down, cancel) {
        var s = this.stick, prevBtn = 0, k;
        for (k in this._touches) prevBtn |= this._touches[k];
        for (var i = 0; i < ts.length; i++) {
            var t = ts[i], id = t.getID(), p = t.getLocation();
            PRTouchPin.hold(t, id);
            if (this._pauseIds[id]) {                       // ngón của nút tạm dừng: chỉ chờ nhấc
                if (down) continue;
                delete this._pauseIds[id];
                if (!cancel && this._hit(this.pauseBtn, p.x, p.y, 24) && this._onPause) this._onPause();
                continue;
            }
            if (down) {
                if (s.id === id) { this._stickAt(p.x, p.y); continue; }
                var fresh = this._touches[id] === undefined;
                if (fresh && this._hit(this.pauseBtn, p.x, p.y, 10)) {
                    this._pauseIds[id] = true;
                    continue;
                }
                if (fresh && s.id === null && this._inStick(p.x, p.y)) {
                    s.id = id;
                    this._stickAt(p.x, p.y);
                    continue;
                }
                this._touches[id] = this._bitsAt(p.x, p.y);
            } else if (s.id === id) {
                s.id = null; s.bits = 0;
                this._knob.setPosition(s.x, s.y);
            } else {
                delete this._touches[id];
            }
        }
        var btn = 0;
        for (k in this._touches) btn |= this._touches[k];
        // nút B mới bấm lúc cần đang tự chạy: nhả B một khung để lõi thấy cú bấm (ném lửa)
        if ((btn & 0x40) && !(prevBtn & 0x40) && (this.bits & 0x40)) this.bGap = 1;
        this.autoB = !!(s.bits & 0x40) && !(btn & 0x40);
        this._btn = btn;
        this._show(btn | s.bits, s.id !== null);
    },

    _show: function (b, held) {
        this.bits = b;
        var run = !!(this.stick.bits & 0x40), bb = !!((this._btn || 0) & 0x40);
        this._base.setOpacity(held ? (run ? 255 : PRPad.HELD) : PRPad.IDLE);
        this._knob.setOpacity(held ? 255 : PRPad.IDLE);
        this.btnA.sp.setOpacity(b & 0x80 ? 255 : PRPad.IDLE);
        this.btnB.sp.setOpacity(bb ? 255 : PRPad.IDLE);
        this.btnA.sp.setScale(this.btnA.k * (b & 0x80 ? 0.93 : 1));
        this.btnB.sp.setScale(this.btnB.k * (bb ? 0.93 : 1));
    },

    /** Xu nhảy lên ở HUD khi ăn xu (PRView gọi). */
    pulseCoin: function () { this._coinT = 10; },

    /** Mỗi lần vẽ: hoạt cảnh nhỏ của HUD. */
    tick: function () {
        if (this._coinT > 0) {
            this._coinT--;
            var q = this._coinT / 10;
            this._coin.setScale(this._coinS * (1 + 0.45 * q * q));
        }
    },

    reset: function () {
        this._touches = {}; this._btn = 0; this.bits = 0; this.autoB = false; this.bGap = 0;
        this.stick.id = null; this.stick.bits = 0;
        this._knob.setPosition(this.stick.x, this.stick.y);
        this._show(0, false);
    },

    onExit: function () {
        if (this._listener) cc.eventManager.removeListener(this._listener);
        this._listener = null;
        this._super();
    }
});

PRPad.IDLE = 190;          // độ đục nút / cần khi không chạm (mockup: be trong mờ)
PRPad.HELD = 225;
PRPad.KNOB_MAX = 0.55;     // tâm núm đi tối đa 0,55 bán kính đế
PRPad.DEAD = 0.2;          // vùng chết giữa
PRPad.VERT_DEAD = 0.4;     // lên / xuống phải kéo xa hơn
PRPad.HORIZ = 55;          // ±55° quanh trục ngang là trái / phải; còn lại (70° quanh trục dọc) là lên / xuống
PRPad.RUN_AT = 0.72;       // kéo >= 0,72 bán kính = tự chạy

/**
 * PRTouchPin - giữ tham chiếu JS tới mọi cc.Touch mà cần điều khiển nhận (như DCTouchPin của Bomb Knight, 30/10/2026).
 * JSB tạo object JS cho cc.Touch bằng jsb_get_or_create_weak_jsobject: KHÔNG root nhưng vẫn ghi bảng native -> JS. Giữ
 * joystick = một cc.Touch native sống suốt cú kéo; GC chạy giữa hai sự kiện thì sự kiện sau JSB trả con trỏ chết ->
 * t.getID() = SIGSEGV trong SpiderMonkey (Bomb Knight sập máy anh Mi A2 sau 1-5 phút, ép lại được bằng GC mỗi khung).
 * Ghim theo ID, KHÔNG xoá lúc nhả (chỉ ghi đè khi ID dùng lại). Bản sửa gốc C++ chỉ tới máy khi cài APK mới.
 */
var PRTouchPin = {
    m: {},
    hold: function (t, id) { this.m[id] = t; }
};
