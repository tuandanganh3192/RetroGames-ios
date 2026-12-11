// FILE: src/jsGames/PixelFist/PFUi.js
/**
 * PFUi — nút + lớp phủ dùng chung cho menu / tạm dừng PixelFist. Nút = tấm kim loại xám pf_ui ghép 3 mảnh (ui_btn_l / m / r,
 * tô màu bằng setColor; thiếu art thì khối màu viền tối) + chữ. Lớp phủ: MỘT listener chạm nuốt chạm, thử nút theo khung
 * chữ nhật, nút lún khi bấm + tiếng. Không gọi destroy / removeFromParent trên lớp đã gỡ (JSB ném Invalid Native Object).
 */
var PFUi = (function () {
    /** Tấm nút w x h tâm (0, 0): hai đầu giữ tỉ lệ theo h, thân kéo ngang (chồng 1 px khỏi hở khe). null nếu thiếu art. */
    function plate(w, h) {
        var l = PFArt.sprite('ui_btn_l');
        if (!l) return null;
        var m = PFArt.sprite('ui_btn_m'), r = PFArt.sprite('ui_btn_r');
        var ls = l.getContentSize(), ky = h / ls.height, kx = ky, cw = ls.width * kx;
        if (cw * 2 > w * 0.8) { cw = w * 0.4; kx = cw / ls.width; }      // nút hẹp: hai đầu co ngang
        var p = new cc.Node();
        p.setCascadeColorEnabled(true);
        p.setCascadeOpacityEnabled(true);
        m.setScale((w - 2 * cw + 2) / m.getContentSize().width, ky);
        p.addChild(m, 0);
        l.setAnchorPoint(0, 0.5);
        l.setScale(kx, ky);
        l.setPosition(-w / 2, 0);
        p.addChild(l, 1);
        r.setAnchorPoint(1, 0.5);
        r.setScale(kx, ky);
        r.setPosition(w / 2, 0);
        p.addChild(r, 1);
        return p;
    }

    /** Nút chữ nhật w x h, chữ cỡ size. o = { color: nền, text: màu chữ, size }. Nút có setText / setEnabled / setOn. */
    function button(text, w, h, cb, o) {
        o = o || {};
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        var c = o.color || [60, 40, 110];
        var art = plate(w, h);
        if (art) {
            art.setColor(cc.color(c[0], c[1], c[2]));
            n.addChild(art, 0);
            n._bg = art;
        } else {
            var edge = PFArt.block([12, 8, 20], w + 6, h + 6);
            edge.setPosition(-w / 2 - 3, -h / 2 - 3);
            n.addChild(edge, 0);
            var bg = PFArt.block(c, w, h);
            bg.setPosition(-w / 2, -h / 2);
            n.addChild(bg, 1);
            var hi = PFArt.block([255, 255, 255], w, h * 0.18, 50);
            hi.setPosition(-w / 2, h / 2 - h * 0.18);
            n.addChild(hi, 2);
            n._bg = bg;
        }
        var lb = PFArt.label(text, o.size || 20, { color: o.text || [255, 255, 255] });
        n.addChild(lb, 3);
        n._label = lb;
        n._w = w + 8; n._h = h + 8; n._cb = cb; n._c = c;
        n.setText = function (s) { this._label.setString(s); };
        n.setEnabled = function (on) { this._off = !on; this.setOpacity(on ? 255 : 110); };
        n.setOn = function (on) {
            var k = on ? 1 : 0.55, cc0 = this._c;
            this._bg.setColor(cc.color(Math.round(cc0[0] * k + (on ? 40 : 0)), Math.round(cc0[1] * k + (on ? 40 : 0)), Math.round(cc0[2] * k + (on ? 40 : 0))));
        };
        return n;
    }

    /** Khung nền (bảng) w x h tâm (0,0). */
    function panel(w, h, rgb, a) {
        var n = new cc.Node();
        var edge = PFArt.block([255, 220, 120], w + 6, h + 6, a === undefined ? 255 : a);
        edge.setPosition(-w / 2 - 3, -h / 2 - 3);
        n.addChild(edge, 0);
        var bg = PFArt.block(rgb || [24, 16, 44], w, h, a === undefined ? 245 : a);
        bg.setPosition(-w / 2, -h / 2);
        n.addChild(bg, 1);
        return n;
    }

    /** Lớp phủ: màn tối alpha + các nút; .add(btn, x, y). onTap(p) khi chạm ngoài nút. */
    var Overlay = cc.Node.extend({
        ctor: function (W, H, alpha) {
            this._super();
            this._btns = [];
            if (alpha > 0) {
                var veil = new cc.LayerColor(cc.color(6, 4, 14, alpha), W, H);
                this.addChild(veil, -1);
            }
            var self = this;
            this._tl = cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                onTouchBegan: function (t) { return self._down(t.getLocation()); },
                onTouchEnded: function (t) { self._up(t.getLocation()); }
            });
            cc.eventManager.addListener(this._tl, this);
        },

        add: function (btn, x, y) {
            btn.setPosition(x, y);
            this.addChild(btn, 5);
            this._btns.push(btn);
            return btn;
        },

        _hit: function (p) {
            for (var i = this._btns.length - 1; i >= 0; i--) {
                var b = this._btns[i];
                if (!b.isVisible() || b._off) continue;
                var bp = b.getParent().convertToWorldSpace(b.getPosition());
                if (Math.abs(p.x - bp.x) <= b._w / 2 && Math.abs(p.y - bp.y) <= b._h / 2) return b;
            }
            return null;
        },

        _down: function (p) {
            if (!this.isVisible()) return false;
            var b = this._hit(p);
            this._pressed = b;
            if (b) b.setScale((b._s0 = b._s0 || b.getScale()) * 0.95);
            else if (this.onTap) this.onTap(p);
            return true;
        },

        _up: function (p) {
            var b = this._pressed;
            this._pressed = null;
            if (!b) return;
            b.setScale(b._s0);
            if (this._hit(p) === b && b._cb) {
                PFSound.sfx('menu');
                b._cb();
            }
        },

        onExit: function () {
            if (this._tl) cc.eventManager.removeListener(this._tl);
            this._tl = null;
            this._super();
        }
    });

    // Bảng chiêu cho điện thoại (anh chê bản chữ 'S + FWD or QCF + P' 29/10: trông như phím bàn phím, lệnh tay cầm vô nghĩa
    // trên cảm ứng): vẽ bằng chính hình nút trên màn (nắm đấm / chân / lửa / sao) và cần điều khiển đẩy về một hướng.
    var BTN = { P: 'ui_btn_p', K: 'ui_btn_k', S: 'ui_btn_s', X: 'ui_btn_x' };
    var DIR = { f: [1, 0, 'FWD'], b: [-1, 0, 'BACK'], u: [0, 1, 'UP'], d: [0, -1, 'DOWN'] };

    /** Cách ra chiêu bằng cảm ứng: tuyệt chiêu = nút X; chiêu đặc biệt = (cần đẩy hướng) + nút S. */
    function moveIcons(mv) {
        if (mv.super) return ['X'];
        return DIR[mv.sp] ? [mv.sp, '+', 'S'] : ['S'];
    }

    /** Hàng biểu tượng cao h, gốc (0, 0) = mép trái, giữa dọc; node._w = bề ngang. Phần tử: 'P' 'K' 'S' 'X' (nút),
     *  'f' 'b' 'u' 'd' (cần đẩy về hướng đó — FWD = về phía đối thủ, vẽ như đang đứng bên trái), chữ khác in nguyên. */
    function icons(list, h) {
        var n = new cc.Node(), x = 0, gap = h * 0.16;
        for (var i = 0; i < list.length; i++) {
            var it = list[i], w = h, node = null, b, k;
            if (BTN[it] && (b = PFArt.sprite(BTN[it]))) {
                b.setScale(h / b.getContentSize().width);
                b.setPosition(x + h / 2, 0);
                node = b;
            } else if (DIR[it] && (b = PFArt.sprite('ui_stick'))) {
                node = new cc.Node();
                b.setScale(h / b.getContentSize().width);
                node.addChild(b, 0);
                k = PFArt.sprite('ui_knob');
                if (k) {
                    k.setScale(h * 0.55 / k.getContentSize().width);
                    k.setPosition(DIR[it][0] * h * 0.26, DIR[it][1] * h * 0.26);
                    node.addChild(k, 1);
                }
                var dl = PFArt.label(DIR[it][2], h * 0.28, { color: [255, 230, 150], lite: true });
                dl.setPosition(0, -h * 0.66);
                node.addChild(dl, 2);
                node.setPosition(x + h / 2, 0);
            } else {
                var s = DIR[it] ? DIR[it][2] : it, sz = it === '+' || it === '/' ? h * 0.5 : h * 0.4;
                node = PFArt.label(s, sz, { color: [255, 255, 255], ax: 0 });
                w = node.textWidth();
                node.setPosition(x, 0);
            }
            n.addChild(node);
            x += w + gap;
        }
        n._w = Math.max(0, x - gap);
        return n;
    }

    /** Lề an toàn hai bên (đơn vị winSize) cho màn ngang iOS: tai thỏ + góc bo (anh 09/12 "chưa căn lề 2 bên"). Đối xứng
     *  (xoay 180° đảo bên). Android / portal cũ chưa có hàm = 0 -> mọi toạ độ y nguyên như trước. */
    function safeX() {
        var s = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? GameUtils.safeSideDesign() : 0;
        return s > 0 ? s : 0;
    }

    return { button: button, panel: panel, Overlay: Overlay, moveIcons: moveIcons, icons: icons, safeX: safeX };
})();
