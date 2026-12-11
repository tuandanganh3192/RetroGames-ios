// FILE: src/jsGames/SandHaul/SHUi.js
/**
 * Khung popup + nút của Sky Sand: Airport Jam. KHÔNG tự gắn listener chạm: màn đang mở (SHBoard / SHLobby) có MỘT
 * listener duy nhất và chuyển mọi chạm cho popup trên cùng trước (popup giữ chạm, bàn chơi dưới không nhận) — khỏi bẫy
 * "gỡ listener 2 lần = popup kẹt" và thứ tự ưu tiên listener của JSB. Popup luôn nằm TRÊN cùng (z SHUi.Z).
 *
 *   var p = new SHUi.Pop(owner, 'win_panel');        // owner: {stage, HH, pops: []}; khung = POS (9-slice)
 *   p.art('win_rib');  p.button('win_claim', function () {...}, { sound: 'button' });
 *   p.text('win_coins', '+50');  p.open();  ...  p.close();
 * owner.touch(began / moved / ended) -> SHUi.route(owner, 'began', x, y) (toạ độ stage) trả true nếu popup đã nhận.
 */
var SHUi = (function () {
    var Z = 1000;

    function Pop(owner, panelKey, o) {
        o = o || {};
        this.owner = owner;
        this.key = panelKey;
        this.closable = o.closable !== false;     // phím back / chạm nền tối có đóng không
        this.tapClose = !!o.tapClose;             // chạm bất kỳ đâu ngoài nút thì đóng (anh 15/11: popup RUNWAY FULL khi bấm máy bay)
        this.onClose = o.onClose || null;
        this.k = o.scale || 1;                    // phóng cả khung (SELECT LEVEL anh 15/11: "vừa bé"); vùng chạm chia k
        var st = owner.stage, HH = owner.HH;
        this.layer = new cc.Node();
        st.addChild(this.layer, Z + owner.pops.length);
        this.dim = new cc.LayerColor(cc.color(4, 12, 40, 165), 1080 + 2 * (owner.SX || 0), HH);
        this.dim.setPosition(-(owner.SX || 0), 0);
        this.layer.addChild(this.dim, 0);
        // khung: POS[panelKey] (popup_panel 9-slice đúng cỡ đo trên mockup) — box ở tâm khung
        var P = SHArt.pos(panelKey);
        this.box = new cc.Node();
        if (this.box.setCascadeOpacityEnabled) this.box.setCascadeOpacityEnabled(true);
        this.box.setPosition(P[1], SHArt.sy(P[2], P[4], HH));
        this.layer.addChild(this.box, 1);
        this.panel = P[5] ? SHArt.nine(P[0], P[5], P[6]) : SHArt.sprite(P[0], P[3]);
        this.box.addChild(this.panel, 0);
        this.buttons = [];
        this._down = null;
        this.closed = false;
    }

    function hitSize(n) {
        var cs = n.getContentSize ? n.getContentSize() : { width: 0, height: 0 };
        return { w: cs.width * (n._sx || 1), h: cs.height * (n._sy || 1) };
    }

    /** Hình của POS[posKey] (khung + tỉ lệ) đặt tương đối tâm popup; frame thay khung khác cùng chỗ (vd. công tắc tắt). */
    Pop.prototype.art = function (posKey, z, frame) {
        var P = SHArt.pos(posKey), r = SHArt.rel(posKey, this.key);
        var n = SHArt.sprite(frame || P[0], P[3]);
        n.setPosition(r.x, r.y);
        this.box.addChild(n, z === undefined ? 3 : z);
        return n;
    };

    /** Nút = hình POS[posKey] (o.frame đổi khung); cb khi nhả tay trong nút. Vùng chạm = cỡ hình. */
    Pop.prototype.button = function (posKey, cb, o) {
        o = o || {};
        var n = this.art(posKey, o.z || 5, o.frame), r = SHArt.rel(posKey, this.key);
        if (o.k) { n._sx *= o.k; n._sy *= o.k; n.setScale(n._sx, n._sy); }      // o.k: phóng nút so với mockup (vd. CONTINUE)
        var hs = hitSize(n);
        var b = { node: n, x: r.x, y: r.y, w: hs.w, h: hs.h, cb: cb, sound: o.sound === undefined ? 'button' : o.sound,
                  on: true, sc: SHArt.pos(posKey)[3] * (o.k || 1) };
        this.buttons.push(b);
        return b;
    };

    /** Nút khung `frame` ở toạ độ tương đối tâm popup (rx, ry), tỉ lệ sc (popup cheat / nút không có trong mockup). */
    Pop.prototype.buttonAt = function (frame, rx, ry, sc, cb, o) {
        o = o || {};
        var n = SHArt.sprite(frame, sc);
        n.setPosition(rx, ry);
        this.box.addChild(n, o.z || 5);
        var hs = hitSize(n);
        var b = { node: n, x: rx, y: ry, w: hs.w, h: hs.h, cb: cb, sound: o.sound === undefined ? 'button' : o.sound,
                  on: true, sc: sc };
        this.buttons.push(b);
        return b;
    };

    /** Đổi hình của nút (công tắc bật / tắt): thay sprite tại chỗ, giữ vùng chạm. */
    Pop.prototype.reskin = function (b, frame) {
        var n = SHArt.sprite(frame, b.sc);
        n.setPosition(b.x, b.y);
        var z = b.node.getLocalZOrder ? b.node.getLocalZOrder() : 5;
        if (b.node.getParent()) b.node.removeFromParent(true);
        this.box.addChild(n, z);
        b.node = n;
    };

    Pop.prototype.text = function (key, str, o) { return SHArt.popText(this.box, key, this.key, str, 8, o); };

    /** Node con tại POS[posKey] (tương đối tâm popup). */
    Pop.prototype.put = function (node, posKey, z) {
        var r = SHArt.rel(posKey, this.key);
        node.setPosition(r.x, r.y);
        this.box.addChild(node, z || 3);
        return node;
    };

    /** Nới khung popup xuống dưới dy px (thêm nút dưới cùng): khung 9-slice cao thêm, tâm hạ dy / 2. */
    Pop.prototype.grow = function (dy) {
        var P = SHArt.pos(this.key);
        if (!P[5] || !this.panel.setContentSize) return;
        this.panel.setContentSize(cc.size(P[5], P[6] + dy));
        this.panel.setPosition(0, -dy * 0.5);
    };

    Pop.prototype.open = function () {
        this.owner.pops.push(this);
        this.dim.setOpacity(0);
        this.dim.runAction(cc.fadeTo(0.2, 165));
        SHFx.popIn(this.box, 0, 0.7, this.k);
        SHSound.play('popup');
        return this;
    };

    Pop.prototype.close = function () {
        if (this.closed) return;
        this.closed = true;
        var k = this.owner.pops.indexOf(this);
        if (k >= 0) this.owner.pops.splice(k, 1);
        // dọn con của box (tranh SHCanvas) TRƯỚC khi gỡ layer: JSB nhả luôn node con cùng layer, gọi getParent sau đó = "Invalid
        // Native Object" -> văng lỗi giữa nút CONTINUE / RETRY / HOME, không sang màn (máy thật 14/11)
        if (this.onDispose) { var d = this.onDispose; this.onDispose = null; d(); }
        if (this.layer.getParent()) this.layer.removeFromParent(true);
        if (this.onClose) { var f = this.onClose; this.onClose = null; f(); }
    };

    Pop.prototype._hit = function (x, y) {
        var bx = this.box.getPositionX ? this.box.getPositionX() : 0, by = this.box.getPositionY ? this.box.getPositionY() : 0;
        var k = this.k || 1, lx = (x - bx) / k, ly = (y - by) / k;
        for (var i = this.buttons.length - 1; i >= 0; i--) {
            var b = this.buttons[i];
            if (!b.on || (b.node.isVisible && !b.node.isVisible())) continue;
            if (Math.abs(lx - b.x) <= b.w * 0.5 && Math.abs(ly - b.y) <= b.h * 0.5) return b;
        }
        return null;
    };

    /** Toạ độ stage của tâm nút b (tính cả tỉ lệ khung k) — chỗ bay hiệu ứng / harness bấm. */
    Pop.prototype.btnPos = function (b) {
        var k = this.k || 1;
        return { x: this.box.getPositionX() + b.x * k, y: this.box.getPositionY() + b.y * k };
    };

    /**
     * Đóng có hoạt cảnh (anh 15/11: mua / xem video xong popup phải "biến mất có hiệu ứng"): khung thu + mờ, nền tối nhạt dần,
     * xong mới close() + after(). Đang rút thì nuốt chạm. Action chạy trên layer (tự gỡ trong callFunc như removeSelf).
     */
    Pop.prototype.closeFx = function (after) {
        if (this.closed || this._closing) return;
        this._closing = true;
        var self = this;
        this.box.stopAllActions();
        this.box.runAction(cc.spawn(cc.scaleTo(0.2, 0.55 * (this.k || 1)).easing(cc.easeBackIn()), cc.fadeOut(0.2)));
        this.dim.runAction(cc.fadeOut(0.22));
        this.layer.runAction(cc.sequence(cc.delayTime(0.23), cc.callFunc(function () { self.close(); if (after) after(); })));
    };

    Pop.prototype.touch = function (phase, x, y) {
        if (this.closed || this._closing) return true;
        if (phase === 'began') {
            this._began = true;                   // chạm bắt đầu TRONG popup (chạm vừa mở popup thì 'ended' của nó không tính)
            this._down = this._hit(x, y);
            if (this._down) {
                var n = this._down.node;
                n.runAction(cc.scaleTo(0.06, (n._sx || 1) * 0.92, (n._sy || 1) * 0.92));
            }
            return true;
        }
        if (phase === 'ended') {
            var d = this._down, began = this._began;
            this._down = null;
            this._began = false;
            if (!d) {
                if (this.tapClose && began && !this._hit(x, y)) this.closeFx(this.onTapClose);
                return true;
            }
            var m = d.node;
            SHFx.squash(m, m._sx || 1, m._sy || 1);
            if (this._hit(x, y) === d) {
                if (d.sound) SHSound.play(d.sound);
                if (d.cb) d.cb(d);
            }
        }
        return true;
    };

    /** Chuyển chạm cho popup trên cùng (nếu có). */
    function route(owner, phase, x, y) {
        var ps = owner.pops;
        if (!ps.length) return false;
        ps[ps.length - 1].touch(phase, x, y);
        return true;
    }

    /** Back khi có popup: đóng popup trên cùng nếu đóng được; trả true nếu đã xử lý. */
    function back(owner) {
        var ps = owner.pops;
        if (!ps.length) return false;
        var p = ps[ps.length - 1];
        if (p.closable) p.close();
        return true;
    }

    /** Chữ bay ngắn giữa màn (toast). */
    function toast(owner, str, y) {
        var T = SHArt.TEXT.toast;
        if (owner._toast && owner._toast.getParent()) owner._toast.removeFromParent(true);
        var l = SHArt.label(str, T[2]);
        l.setPosition(540, y === undefined ? SHArt.sy(T[1], T[3], owner.HH) : y);
        if (l.setCascadeOpacityEnabled) l.setCascadeOpacityEnabled(true);
        owner.stage.addChild(l, Z + 50);
        owner._toast = l;
        // tự gỡ thì bỏ tham chiếu luôn (JSB nhả node: toast sau gọi getParent lên node chết = Invalid Native Object)
        l.runAction(cc.sequence(cc.moveBy(0.9, cc.p(0, 70)), cc.fadeOut(0.35),
            cc.callFunc(function () { if (owner._toast === l) owner._toast = null; }), cc.removeSelf()));
        return l;
    }

    /** Nút trên màn (không trong popup): {node, x, y, w, h, cb}; owner tự thử hit. */
    function hitList(list, x, y) {
        for (var i = list.length - 1; i >= 0; i--) {
            var b = list[i];
            if (!b.on) continue;
            if (Math.abs(x - b.x) <= b.w * 0.5 && Math.abs(y - b.y) <= b.h * 0.5) return b;
        }
        return null;
    }

    return { Z: Z, Pop: Pop, route: route, back: back, toast: toast, hitList: hitList };
})();
