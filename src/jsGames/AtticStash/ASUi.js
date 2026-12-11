// FILE: src/jsGames/AtticStash/ASUi.js
/**
 * Khung popup + nút của Attic Stash (mẫu SHUi của Sky Sand). Popup KHÔNG tự gắn listener chạm: màn đang mở (ASBoard /
 * ASLobby) có MỘT listener duy nhất và chuyển chạm cho popup trên cùng trước (popup giữ chạm, cảnh dưới không nhận) —
 * tránh bẫy "gỡ listener 2 lần = popup kẹt" và thứ tự ưu tiên listener của JSB. Popup luôn nằm TRÊN cùng (z ASUi.Z).
 *
 *   var p = new ASUi.Pop(owner, 860, 900);     // owner: {stage, HH, pops: []}; khung popup_panel 9-slice (Codex 20/11)
 *   p.title('LEVEL 3 CLEAR!');  p.button('primary', 520, 0, -300, 'NEXT', function () {...});  p.open();  p.closeFx(after);
 * Nút: 'primary' (xanh) / 'secondary' (cam) = viên thuốc 9-slice cao o.h (mặc định 140); tên khác = hình ui/<tên> rộng w.
 * owner.touch -> ASUi.route(owner, phase, x, y) (toạ độ stage) trả true nếu popup đã nhận.
 */
var ASUi = (function () {
    var Z = 1000, TEAL = [14, 92, 104];

    /**
     * Gắn chữ (+ icon trái) làm CON của hình nút n (nhún / mờ cùng nút). Con của n đo theo px ảnh gốc của n, nên mọi cỡ
     * (px stage) chia n._sx. Cụm icon + chữ canh giữa nút, chữ thu cho vừa (w - 70) px.
     */
    function decorate(n, w, str, o) {
        var cs = n.getContentSize(), k = n._sx || 1, iw = o.icon ? (o.iconW || 64) : 0, gap = o.icon ? 12 : 0;
        var lb = ASArt.label(str, o.size || 50, o.plain ? { shadow: false, color: TEAL } : (o.edge ? { edge: o.edge } : null));
        var tw = lb.textW(), fitK = Math.min(1, (w - 70 - iw - gap) / Math.max(1, tw));
        var total = iw + gap + tw * fitK, x0 = -total * 0.5, cy = cs.height * 0.53;
        lb.setScale(fitK / k);
        lb.setPosition(cs.width * 0.5 + (x0 + iw + gap + tw * fitK * 0.5) / k, cy);
        n.addChild(lb, 3);
        n._label = lb;
        if (o.icon) {
            var ic = ASArt.ui(o.icon, iw);
            ic._sx = ic._sy = ic._sx / k;
            ic.setScale(ic._sx);
            ic.setPosition(cs.width * 0.5 + (x0 + iw * 0.5) / k, cy);
            n.addChild(ic, 2);
        }
        return lb;
    }

    function Pop(owner, w, h, o) {
        o = o || {};
        this.owner = owner;
        this.w = w; this.h = h;
        this.closable = o.closable !== false;
        this.onClose = o.onClose || null;
        this.onBack = o.onBack || null;
        var st = owner.stage, HH = owner.HH, SX = owner.SX || 0;
        this.layer = new cc.Node();
        st.addChild(this.layer, Z + owner.pops.length * 10);
        this.dim = new cc.LayerColor(cc.color(20, 10, 4, 170), 1080 + 2 * SX + 4, HH + 4);
        this.dim.setPosition(-SX - 2, -2);
        this.layer.addChild(this.dim, 0);
        this.box = new cc.Node();
        if (this.box.setCascadeOpacityEnabled) this.box.setCascadeOpacityEnabled(true);
        this.box.setPosition(540, HH * 0.5 + (o.dy || 0));
        // màn thấp (máy gập gần vuông + banner): thu cả khung cho vừa chiều cao (kể ruy băng tiêu đề trên mép)
        this.fit = Math.min(1, (HH - 40) / (h + 80));
        this.box.setScale(this.fit);
        this.layer.addChild(this.box, 1);
        // khung Codex: viền cam + ruột kem (popup_panel 9-slice, giữa phẳng)
        this.card = ASArt.panel(w, h);
        this.box.addChild(this.card, 0);
        this.frame = this.card;
        this.buttons = [];
        this._down = null;
        this.closed = false;
    }

    /** Ruy băng tiêu đề (ribbon Codex, đuôi rủ hai bên) đè mép trên khung; chữ code vẽ giữa THÂN ruy băng (trên tâm ảnh 17 %). */
    Pop.prototype.title = function (str) {
        var rw = Math.min(660, this.w * 0.8), rib = ASArt.ui('ribbon', rw), rh = rib.getContentSize().height * rib._sy;
        rib.setPosition(0, this.h * 0.5 - 6);
        this.box.addChild(rib, 5);
        var lb = ASArt.label(str, 54);
        ASArt.fit(lb, rw * 0.6);
        lb.setPosition(0, this.h * 0.5 - 6 + rh * 0.17);
        this.box.addChild(lb, 6);
        this.rib = rib;
        this.ribLabel = lb;
        return lb;
    };

    /** Chữ trong khung (toạ độ tương đối tâm khung). */
    Pop.prototype.text = function (str, size, x, y, o) {
        var lb = ASArt.label(str, size, o);
        lb.setPosition(x, y);
        this.box.addChild(lb, 6);
        return lb;
    };

    /** Hình ui/<name> rộng w tại (x, y) tương đối tâm khung. */
    Pop.prototype.art = function (name, w, x, y, z) {
        var n = ASArt.ui(name, w);
        n.setPosition(x, y);
        this.box.addChild(n, z === undefined ? 4 : z);
        return n;
    };

    /**
     * Nút = hình ui/<img> rộng w tại (x, y) + chữ `str` (o.size cỡ chữ, o.icon hình nhỏ bên trái chữ, o.badge chữ trên huy
     * hiệu đỏ góc phải). cb(b) khi nhả tay trong nút. Trả b {node, x, y, w, h, cb, on}.
     */
    Pop.prototype.button = function (img, w, x, y, str, cb, o) {
        o = o || {};
        // 'primary' xanh / 'secondary' cam = viên thuốc 9-slice (Codex 20/11) cao o.h; tên khác = hình ui/<img> rộng w
        var pill = img === 'primary' || img === 'secondary', ph = o.h || 140;
        var n = pill ? ASArt.btn(img, w, ph) : ASArt.ui(img, w);
        n.setPosition(x, y);
        this.box.addChild(n, 7);
        var cs = n.getContentSize(), h = pill ? ph : cs.height * n._sy;
        if (img === 'secondary' && !o.edge) o.edge = ASArt.BROWN;
        if (str) decorate(n, w, str, o);
        if (o.badge) {                    // huy hiệu video (icon_ad) góc phải trên = nút xem quảng cáo thưởng
            var bd = ASArt.ui('icon_ad', 82);
            bd._sx = bd._sy = bd._sx / n._sx;
            bd.setScale(bd._sx);
            bd.setPosition(cs.width - 26 / n._sx, cs.height - 14 / n._sx);
            n.addChild(bd, 4);
        }
        var b = { node: n, x: x, y: y, w: w, h: h, cb: cb, on: true, sound: o.sound === undefined ? 'button' : o.sound };
        this.buttons.push(b);
        return b;
    };

    /** Nút X (btn_close) góc phải trên khung: đóng popup (onClose chạy như bấm nút chính). */
    Pop.prototype.closeBtn = function () {
        var self = this;
        return this.button('btn_close', 96, this.w * 0.5 - 34, this.h * 0.5 - 30, '', function () { self.closeFx(); }, {});
    };

    Pop.prototype.open = function () {
        this.owner.pops.push(this);
        this.dim.setOpacity(0);
        this.dim.runAction(cc.fadeTo(0.2, 170));
        ASFx.popIn(this.box, 0, 0.6, this.fit);
        ASSound.play('popup');
        return this;
    };

    Pop.prototype.close = function () {
        if (this.closed) return;
        this.closed = true;
        var k = this.owner.pops.indexOf(this);
        if (k >= 0) this.owner.pops.splice(k, 1);
        if (this.onDispose) { var d = this.onDispose; this.onDispose = null; d(); }
        if (this.layer.getParent()) this.layer.removeFromParent(true);
        if (this.onClose) { var f = this.onClose; this.onClose = null; f(); }
    };

    /** Đóng có hoạt cảnh (khung thu + mờ, nền tối nhạt dần) rồi close() + after(). Đang rút thì nuốt chạm. */
    Pop.prototype.closeFx = function (after) {
        if (this.closed || this._closing) return;
        this._closing = true;
        var self = this;
        this.box.stopAllActions();
        this.box.runAction(cc.spawn(cc.scaleTo(0.18, 0.6 * this.fit).easing(cc.easeBackIn()), cc.fadeOut(0.18)));
        this.dim.runAction(cc.fadeOut(0.2));
        this.layer.runAction(cc.sequence(cc.delayTime(0.21), cc.callFunc(function () { self.close(); if (after) after(); })));
    };

    Pop.prototype._hit = function (x, y) {
        var lx = (x - this.box.getPositionX()) / this.fit, ly = (y - this.box.getPositionY()) / this.fit;
        for (var i = this.buttons.length - 1; i >= 0; i--) {
            var b = this.buttons[i];
            if (!b.on || (b.node.isVisible && !b.node.isVisible())) continue;
            if (Math.abs(lx - b.x) <= b.w * 0.5 && Math.abs(ly - b.y) <= b.h * 0.5) return b;
        }
        return null;
    };

    /** Toạ độ stage của tâm nút b (harness bấm, hiệu ứng bay). */
    Pop.prototype.btnPos = function (b) {
        return { x: this.box.getPositionX() + b.x * this.fit, y: this.box.getPositionY() + b.y * this.fit };
    };

    Pop.prototype.touch = function (phase, x, y) {
        if (this.closed || this._closing) return true;
        if (phase === 'began') {
            this._began = true;
            this._down = this._hit(x, y);
            if (this._down) {
                var n = this._down.node;
                n.runAction(cc.scaleTo(0.06, (n._sx || 1) * 0.92, (n._sy || 1) * 0.92));
            }
            return true;
        }
        if (phase === 'ended') {
            var d = this._down;
            this._down = null;
            this._began = false;
            if (!d) return true;
            ASFx.squash(d.node);
            if (this._hit(x, y) === d) {
                if (d.sound) ASSound.play(d.sound);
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

    /** Phím back khi có popup: popup có onBack thì gọi, closable thì đóng; trả true nếu đã xử lý. */
    function back(owner) {
        var ps = owner.pops;
        if (!ps.length) return false;
        var p = ps[ps.length - 1];
        if (p._closing || p.closed) return true;
        if (p.onBack) p.onBack();
        else if (p.closable) p.closeFx();
        return true;
    }

    /** Nút trên màn (ngoài popup): {node, x, y, w, h, cb, on} — owner tự thử. */
    function hitList(list, x, y) {
        for (var i = list.length - 1; i >= 0; i--) {
            var b = list[i];
            if (!b.on) continue;
            if (Math.abs(x - b.x) <= b.w * 0.5 && Math.abs(y - b.y) <= b.h * 0.5) return b;
        }
        return null;
    }

    return { Z: Z, Pop: Pop, route: route, back: back, hitList: hitList, decorate: decorate };
})();
