// FILE: src/jsGames/AnimalLudo/ALUi.js
/**
 * ALUi — nút + lớp phủ dùng chung. Nút = khung cắt từ mockup ghép 3 mảnh (đầu trái / thân kéo ngang / đầu phải, cắt
 * bằng texture rect của cùng một frame nên không méo góc): 'green' = nút UPGRADE (upgrade_b), 'plate' = tấm tối viền vàng
 * ui_panel.png (btn_plate px16_c đã gỡ quầng cam, tools/al/gen_art.py panel). Lớp phủ: MỘT listener chạm nuốt chạm, thử
 * nút theo khung chữ nhật, nút lún khi bấm + tiếng.
 * Không gọi destroy / removeFromParent trên lớp đã gỡ (JSB ném Invalid Native Object).
 */
var ALUi = (function () {
    var CAP = { btn_green: 0.34, btn_plate: 0.36, ui_panel: 0.43, toast_navy: 1.03, toast_red: 1.03, lb_btn: 0.45, lb_plate: 0.45 };
    // nền nút theo o.art: plate (tấm tối viền vàng), blue / navy (nút xanh / bảng xanh đậm viền vàng của sảnh mẫu A), mặc định xanh lá
    var ART = { plate: 'ui_panel', blue: 'lb_btn', navy: 'lb_plate' };   // bề rộng đầu nút / chiều cao khung gốc

    /** Khung `name` kéo ngang thành w x h (tâm 0,0). */
    function slice3(name, w, h) {
        var n = new cc.Node(), f = name === 'ui_panel' ? null : ALArt.frame(name), r, tex;
        n.setCascadeColorEnabled(true);
        n.setCascadeOpacityEnabled(true);
        if (f) { r = f.getRect(); tex = f.getTexture(); }
        else if (name === 'ui_panel') { tex = ALArt.image('ui_panel.png').getTexture(); r = cc.rect(0, 0, 168, 70); }
        if (!tex) return n;
        var k = h / r.height;
        var cap = Math.floor(r.height * (CAP[name] || 0.35)), capW = cap * k;
        if (capW * 2 > w) { capW = w / 2; }
        var kx = capW / cap;
        var L = new cc.Sprite(tex, cc.rect(r.x, r.y, cap, r.height));
        var M = new cc.Sprite(tex, cc.rect(r.x + cap, r.y, r.width - cap * 2, r.height));
        var R = new cc.Sprite(tex, cc.rect(r.x + r.width - cap, r.y, cap, r.height));
        L.setAnchorPoint(0, 0.5); L.setScale(kx, k); L.setPosition(-w / 2, 0);
        R.setAnchorPoint(1, 0.5); R.setScale(kx, k); R.setPosition(w / 2, 0);
        M.setScale((w - capW * 2 + 2) / (r.width - cap * 2), k);
        n.addChild(M, 0); n.addChild(L, 1); n.addChild(R, 1);
        return n;
    }

    /**
     * Khung atlas `name` cắt 9 mảnh thành w x h (tâm 0,0): i = viền (px khung gốc) ở 4 cạnh, s = cỡ viền trên màn / i; mỗi mảnh
     * (trừ hàng / cột cuối) đè sang mảnh kế 1 px cho khỏi lộ khe.
     */
    function slice9(name, w, h, i, s) {
        var n = new cc.Node(), f = ALArt.frame(name);
        n.setCascadeOpacityEnabled(true);
        n.setCascadeColorEnabled(true);
        if (!f) return n;
        var r = f.getRect(), tex = f.getTexture(), e = Math.round(i * (s || 1));
        var CX = [[0, i], [i, r.width - 2 * i], [r.width - i, i]], CY = [[0, i], [i, r.height - 2 * i], [r.height - i, i]];
        var DW = [e, Math.max(0, Math.round(w) - 2 * e), e], DH = [e, Math.max(0, Math.round(h) - 2 * e), e], y = Math.round(h / 2);
        for (var ry = 0; ry < 3; ry++) {
            var x = -Math.round(w / 2);
            for (var c = 0; c < 3; c++) {
                if (DW[c] > 0 && DH[ry] > 0) {
                    var p = new cc.Sprite(tex, cc.rect(r.x + CX[c][0], r.y + CY[ry][0], CX[c][1], CY[ry][1]));
                    p.setAnchorPoint(0, 1);
                    p.setScale((DW[c] + (c < 2 ? 1 : 0)) / CX[c][1], (DH[ry] + (ry < 2 ? 1 : 0)) / CY[ry][1]);
                    p.setPosition(x, y);
                    n.addChild(p, 0);
                }
                x += DW[c];
            }
            y -= DH[ry];
        }
        return n;
    }

    /**
     * Bảng w x h (tâm 0,0) cắt 9 mảnh từ ui_panel.png (tấm tối viền vàng, tools/al/gen_art.py panel): 3 cột (đầu trái / dải
     * 4 px giữa kéo ngang / đầu phải) x 5 hàng (góc trên / dải kéo / đinh tán / dải kéo / góc dưới). s = cỡ viền (1 = đầu tấm
     * 30 px). hollow: bỏ lòng giữa — làm khung đè lên hình (lòng tối sát viền thành viền đệm).
     */
    function panel(w, h, s, hollow) {
        s = s || 0.8;
        var n = new cc.Node(), tex = ALArt.image('ui_panel.png').getTexture();
        n.setCascadeOpacityEnabled(true);
        n.setCascadeColorEnabled(true);
        if (!tex) return n;
        var COLS = [[0, 30, 0], [82, 4, 1], [138, 30, 0]], ROWS = [[0, 24, 0], [24, 4, 1], [28, 14, 0], [42, 4, 1], [46, 24, 0]];
        // cỡ mảnh làm tròn px + mỗi mảnh (trừ hàng / cột cuối) đè sang mảnh kế 1 px: không lộ khe nền giữa hai mảnh
        var cap = Math.round(30 * s), sw = Math.max(0, Math.round(w) - cap * 2), y = Math.round(h / 2);
        var fx = [Math.round(24 * s), Math.round(14 * s), Math.round(24 * s)];
        var sh0 = Math.max(0, Math.round(h) - fx[0] - fx[1] - fx[2]), sh = [Math.floor(sh0 / 2), sh0 - Math.floor(sh0 / 2)];
        var RH = [fx[0], sh[0], fx[1], sh[1], fx[2]], CW = [cap, sw, cap];
        for (var r = 0; r < ROWS.length; r++) {
            var R = ROWS[r], rh = RH[r], x = -cap - Math.round(sw / 2);
            for (var c = 0; c < COLS.length; c++) {
                var C = COLS[c], cw = CW[c];
                if (rh > 0 && cw > 0 && !(hollow && c === 1 && r > 0 && r < 4)) {
                    var p = new cc.Sprite(tex, cc.rect(C[0], R[0], C[1], R[1]));
                    p.setAnchorPoint(0, 1);
                    p.setScale((cw + (c < 2 ? 1 : 0)) / C[1], (rh + (r < 4 ? 1 : 0)) / R[1]);
                    p.setPosition(x, y);
                    n.addChild(p);
                }
                x += cw;
            }
            y -= rh;
        }
        return n;
    }

    /**
     * Nút w x h, chữ cỡ size. o = { art: 'green'|'plate'|'blue'|'navy', color: chữ, size, icon: chừa dòng dưới chữ, badge: frame
     * huy hiệu tròn đầu trái (chữ dời phải) }.
     */
    function button(text, w, h, cb, o) {
        o = o || {};
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setCascadeColorEnabled(true);
        var bg = slice3(ART[o.art] || 'btn_green', w, h);
        n.addChild(bg, 0);
        var lb = ALArt.label(text, o.size || h * 0.36, { color: o.color || [255, 255, 255] }), fw = w * 0.78;
        lb.setPosition(0, o.icon ? h * 0.12 : 0);
        n.addChild(lb, 2);
        if (o.badge) {
            var bd = ALArt.sprite(o.badge);
            ALArt.fit(bd, h * BADGE_K, h * BADGE_K);
            bd.setPosition(-w / 2 + h * 0.5, 0);
            n.addChild(bd, 3);
            n._badge = bd;
            fw = w - h * 1.25;
            lb.setPosition(h * 0.45, 0);
        }
        lb.fitWidth(fw);
        n._label = lb;
        n._bg = bg;
        n._w = w + 6; n._h = h + 6; n._cb = cb;
        n.setText = function (s) { this._label.setString(s); this._label.fitWidth(fw); };
        /** Đổi huy hiệu (cùng trang al_res: setSpriteFrame không mất blend). */
        n.setBadge = function (name) { var f = ALArt.frame(name); if (f && this._badge) this._badge.setSpriteFrame(f); };
        n.setEnabled = function (on) {
            this._off = !on;
            this._bg.setColor(on ? cc.color(255, 255, 255) : cc.color(120, 120, 120));
            this._label.setOpacity(on ? 255 : 150);
        };
        return n;
    }

    var BADGE_K = 0.86;      // huy hiệu tròn trái nút (o.badge) cao bằng BADGE_K lần nút

    /** Nút chỉ là một sprite (nút quay lại, xúc xắc...). pad: nới vùng chạm. */
    function spriteButton(name, cb, pad) {
        var s = ALArt.sprite(name), cs = s.getContentSize();
        s._w = cs.width + (pad || 10); s._h = cs.height + (pad || 10); s._cb = cb;
        return s;
    }

    /** Lớp phủ: màn tối alpha + các nút; .add(btn, x, y). onTap(p) khi chạm ngoài nút. */
    var Overlay = cc.Node.extend({
        ctor: function (W, H, alpha) {
            this._super();
            this._btns = [];
            this.setCascadeOpacityEnabled(true);
            if (alpha > 0) {
                var veil = new cc.LayerColor(cc.color(8, 6, 18, alpha), W, H);
                this.addChild(veil, -1);
                this._veil = veil;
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

        add: function (btn, x, y, z) {
            btn.setPosition(x, y);
            this.addChild(btn, z || 5);
            this._btns.push(btn);
            return btn;
        },

        hit: function (p) {
            for (var i = this._btns.length - 1; i >= 0; i--) {
                var b = this._btns[i];
                if (!b.isVisible() || b._off) continue;
                var bp = b.getParent().convertToWorldSpace(b.getPosition());
                var sc = b._sw || 1;
                if (Math.abs(p.x - bp.x) <= b._w * sc / 2 && Math.abs(p.y - bp.y) <= b._h * sc / 2) return b;
            }
            return null;
        },

        _down: function (p) {
            if (!this.isVisible() || this._closed) return false;
            var b = this.hit(p);
            this._pressed = b;
            if (b) b.setScale((b._s0 = b._s0 || b.getScale()) * 0.94);
            else if (this.onTap) this.onTap(p);
            return true;
        },

        _up: function (p) {
            var b = this._pressed;
            this._pressed = null;
            if (!b) return;
            b.setScale(b._s0);
            if (this.hit(p) === b && b._cb && !this._closed) {
                ALSound.sfx(b._back ? 'back' : 'click');
                b._cb();
            }
        },

        close: function () {
            if (this._closed) return;
            this._closed = true;
            if (this.getParent()) this.removeFromParent(true);
        },

        onExit: function () {
            if (this._tl) cc.eventManager.removeListener(this._tl);
            this._tl = null;
            this._super();
        }
    });

    // bong bóng thoại liền đuôi (al_fx, Codex fx32 — anh 31/10 chê vết ghép thân + đuôi). Thông số px khung in từ
    // `gen_art.py fx` (say_geom / shout_geom; gen lại thì chép lại): SAY = thân + đuôi chỉ phải, kéo 3 mảnh ngang (nắp trái l,
    // nắp phải r chứa đuôi, giữa là dải thẳng), top / bot = mép thân, bodyR = mép phải thân, tipY = hàng mũi đuôi (từ trên);
    // SHOUT = bong bóng gai, gai dài chỉ phải: cx = tâm thân, tw / th = khung chữ ở cỡ gốc
    var SAY = { w: 480, h: 116, top: 0, bot: 115, l: 41, r: 94, bodyR: 425, tipY: 79 };
    var SHOUT = { w: 400, h: 179, tipY: 91, cx: 168, tw: 180, th: 90 };
    // bề ngang dấu cách (em, Nunito Black) + giây giữa hai ký tự khi chữ hiện dần
    var SPEECH_SPACE = 0.26, SPEECH_CPS = 0.035;
    // ruy băng thông báo (al_fx, Codex fx33; in từ `gen_art.py fx` plate_geom): l / r = nắp đuôi, top / bot = mép thân ruy băng
    var PLATE = { toast_navy: { w: 560, h: 88, l: 88, r: 88, top: 3, bot: 73 }, toast_red: { w: 560, h: 88, l: 90, r: 90, top: 3, bot: 73 } };

    /** Chữ nổi giữa (x, y) của parent rồi mờ đi. */
    function toast(parent, text, x, y, size, rgb, z) {
        var lb = ALArt.label(text, size || 30, { color: rgb || [255, 230, 120] });
        lb.setPosition(x, y);
        var k = lb.getScale();
        lb.setScale(k * 0.4);
        parent.addChild(lb, z || 50);
        lb.runAction(cc.sequence(
            cc.scaleTo(0.16, k * 1.12).easing(cc.easeBackOut()),
            cc.scaleTo(0.08, k),
            cc.delayTime(0.55),
            cc.spawn(cc.moveBy(0.35, 0, 18), cc.fadeOut(0.35)),
            cc.removeSelf()
        ));
        return lb;
    }

    /**
     * Thông báo giữa bàn trên ruy băng (anh 31/10 "text thông báo giữa bàn thêm slot ở dưới và làm đẹp hơn"): ruy băng kéo
     * ngang vừa chữ — đỏ khi chữ đỏ (nguy / bị đá / thua), còn lại xanh tím; ruy băng bung ngang, chữ nảy, giữ rồi bay lên mờ.
     */
    function notice(parent, text, x, y, size, rgb, z) {
        rgb = rgb || [255, 230, 120];
        size = size || 30;
        var name = rgb[0] > 200 && rgb[1] < 150 && rgb[2] < 150 ? 'toast_red' : 'toast_navy';
        if (!ALArt.has(name)) return toast(parent, text, x, y, size, rgb, z);
        var P = PLATE[name], n = new cc.Node(), lb = ALArt.label(text, size, { color: rgb });
        var tw = lb.textWidth ? lb.textWidth() : lb.getContentSize().width * lb.getScale();
        var h = Math.max(54, size * 1.55 * P.h / (P.bot - P.top)), k = h / P.h, w = Math.max(h * 3.2, tw + P.l * k * 1.3 + 30);
        n.setCascadeOpacityEnabled(true);
        n.setPosition(x, y);
        n.setScale(parent._noticeK || 1);       // bàn cờ bị thu theo khổ màn: ALPlay đặt board._noticeK cho chữ đủ to
        parent.addChild(n, z || 50);
        var pl = slice3(name, w, h);
        pl.setScaleX(0.2);
        pl.runAction(cc.scaleTo(0.2, 1).easing(cc.easeBackOut()));
        n.addChild(pl, 0);
        var k0 = lb.getScale();
        lb.setPosition(0, (P.h / 2 - (P.top + P.bot) / 2) * k);
        lb.setScale(k0 * 0.4);
        lb.runAction(cc.sequence(cc.delayTime(0.06), cc.scaleTo(0.16, k0 * 1.12).easing(cc.easeBackOut()), cc.scaleTo(0.08, k0)));
        n.addChild(lb, 1);
        n.runAction(cc.sequence(cc.delayTime(1.0), cc.spawn(cc.moveBy(0.35, 0, 18), cc.fadeOut(0.35)), cc.removeSelf()));
        return n;
    }

    /** Cắt câu thành các dòng <= n ký tự (theo từ). */
    function wrap(text, n) {
        var words = String(text).split(' '), out = [], cur = '';
        for (var i = 0; i < words.length; i++) {
            var w = words[i];
            if (cur && cur.length + 1 + w.length > n) { out.push(cur); cur = w; }
            else cur = cur ? cur + ' ' + w : w;
        }
        if (cur) out.push(cur);
        return out;
    }

    /**
     * Bong bóng giải thích trên khung nút tối: tiêu đề màu + thân cắt dòng. life > 0: tự mờ rồi gỡ sau life giây.
     * .close() gỡ sớm (an toàn khi đã tự gỡ: JSB ném Invalid Native Object nếu gỡ node đã nhả).
     */
    function bubble(parent, title, body, x, y, rgb, z, life) {
        var lines = wrap(ALArt.sentence(body), 36), w = 380, h = 44 + lines.length * 23;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.addChild(slice3('ui_panel', w, h), 0);
        var t = ALArt.label(title, 19, { color: rgb || [255, 214, 70] });
        t.setPosition(0, h / 2 - 21);
        t.fitWidth(w - 40);
        n.addChild(t, 1);
        for (var i = 0; i < lines.length; i++) {
            var lb = ALArt.label(lines[i], 17, { color: [240, 240, 250], lite: true, body: true });
            lb.setPosition(0, h / 2 - 46 - i * 23);
            lb.fitWidth(w - 40);
            n.addChild(lb, 1);
        }
        n.setPosition(x, y);
        parent.addChild(n, z || 60);
        n.setScale(0.6);
        n.runAction(cc.scaleTo(0.12, 1).easing(cc.easeBackOut()));
        if (life) n.runAction(cc.sequence(cc.delayTime(life), cc.fadeOut(0.25), cc.callFunc(function () { n._gone = true; }), cc.removeSelf()));
        n.close = function () {
            if (this._gone) return;
            this._gone = true;
            this.stopAllActions();
            this.removeFromParent(true);
        };
        return n;
    }

    /**
     * Bong bóng thoại (art Codex al_fx, anh 31/10 "thêm câu text và bubble chat để 3 boss nói"): bub_say liền đuôi kéo 3 mảnh
     * ngang theo bề ngang chữ, co đều theo số dòng; o.shout: bong bóng gai bub_shout co theo chữ. Gốc node = MŨI ĐUÔI; o.flip =
     * đuôi chỉ sang phải (art gốc; bong bóng đứng bên trái thẻ boss), không flip thì lật hình sang trái (chữ không lật). Chữ tối
     * không viền (viền tối mặc định dính chữ thành khối, anh "text đen không đọc được"). o.zoom phóng cả bong bóng lẫn chữ (cỡ
     * chữ + lề). Chữ hiện TỪNG KÝ TỰ (anh 31/10 "text có hiệu ứng xuất hiện từng chữ"): mỗi ký tự một label dựng sẵn MỘT LẦN
     * lúc mở bong bóng rồi nảy hiện lần lượt (không setString mỗi khung: dựng lại texture native liên tục từng gây SIGSEGV).
     * life giây (mặc định: thời gian hiện chữ + đọc) rồi tự mờ, .close() gỡ sớm.
     */
    function speech(text, o) {
        o = o || {};
        var Z = o.zoom || 1, shout = !!o.shout && ALArt.has('bub_shout'), fs = Math.round((o.size || 26) * Z);
        var lines = wrap(text, o.wrap || (shout ? 16 : 20)), n = new cc.Node(), art = new cc.Node(), tw = 0, i, j;
        var rgb = o.rgb || [42, 22, 54], gap = fs * SPEECH_SPACE, rows = [];
        n.setCascadeOpacityEnabled(true);
        art.setCascadeOpacityEnabled(true);
        art.setScaleX(o.flip ? 1 : -1);
        n.addChild(art, 0);
        for (i = 0; i < lines.length; i++) {
            var row = { ch: [], w: 0 };
            for (j = 0; j < lines[i].length; j++) {
                var c = lines[i].charAt(j);
                if (c === ' ') { row.ch.push({ sp: true, w: gap }); row.w += gap; continue; }
                var l = ALArt.label(c, fs, { color: rgb, body: true, sw: 0 }), cw = l.textWidth ? l.textWidth() : l.getContentSize().width * l.getScale();
                row.ch.push({ l: l, w: cw });
                row.w += cw;
            }
            rows.push(row);
            tw = Math.max(tw, row.w);
        }
        var lh = Math.round(fs * 1.2), th = lines.length * lh, cx, cy;
        if (shout) {
            var sh = ALArt.sprite('bub_shout');
            var sx = Math.max(0.7 * Z, (tw + 16 * Z) / SHOUT.tw);
            var sy = Math.min(1.3 * Z, Math.max(0.7 * Z, (th + 10 * Z) / SHOUT.th, sx * 0.62));
            sh.setAnchorPoint(1, 1 - SHOUT.tipY / SHOUT.h);         // mũi gai
            sh.setScale(sx, sy);
            art.addChild(sh, 0);
            cx = -(SHOUT.w - SHOUT.cx) * sx;
            cy = (SHOUT.tipY - SHOUT.h / 2) * sy;
        } else {
            var f = ALArt.frame('bub_say');
            if (!f) return n;
            var r = f.getRect(), tex = f.getTexture(), m0 = SAY.w - SAY.l - SAY.r;
            var k = Math.max(0.6 * Z, (th + 30 * Z) / (SAY.bot - SAY.top));
            var mid = Math.max(0, tw + 48 * Z - k * (SAY.bodyR - m0));
            var W = k * SAY.l + mid + k * SAY.r, x0 = -W, y0 = -k * (SAY.h - SAY.tipY);   // mũi đuôi ở mép phải, hàng tipY
            var parts = [[0, SAY.l, k], [SAY.l, m0, (mid + 1) / m0], [SAY.l + m0, SAY.r, k]], x = x0;
            for (i = 0; i < 3; i++) {
                if (parts[i][0] === SAY.l && mid <= 0) continue;
                var p = new cc.Sprite(tex, cc.rect(r.x + parts[i][0], r.y, parts[i][1], SAY.h));
                p.setAnchorPoint(0, 0);
                p.setScale(parts[i][2], k);
                p.setPosition(x, y0);
                art.addChild(p, 0);
                x += i === 1 ? mid : parts[i][1] * k;
            }
            cx = x0 + (k * SAY.l + mid + k * (SAY.bodyR - SAY.l - m0)) / 2;
            cy = y0 + k * (SAY.h - (SAY.top + SAY.bot) / 2);
        }
        if (!o.flip) cx = -cx;
        // chữ: từng ký tự nảy hiện lần lượt (sau lúc bong bóng bung ra), dấu cách chỉ là khoảng trống
        var q = 0;
        for (i = 0; i < rows.length; i++) {
            var x = cx - rows[i].w / 2, y = cy + ((rows.length - 1) / 2 - i) * lh;
            for (j = 0; j < rows[i].ch.length; j++) {
                var it = rows[i].ch[j];
                if (!it.sp) {
                    var k0 = it.l.getScale();
                    it.l.setPosition(x + it.w / 2, y);
                    it.l.setScale(k0 * 0.3);
                    it.l.setOpacity(0);
                    n.addChild(it.l, 2);
                    it.l.runAction(cc.sequence(cc.delayTime(0.14 + q * SPEECH_CPS), cc.spawn(cc.fadeIn(0.05), cc.scaleTo(0.08, k0 * 1.25)),
                        cc.scaleTo(0.06, k0)));
                    q++;
                }
                x += it.w;
            }
        }
        n.setScale(0.4);
        n.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
        if (shout) n.runAction(cc.sequence(cc.delayTime(0.16), cc.rotateTo(0.05, -3), cc.rotateTo(0.05, 3), cc.rotateTo(0.05, -2), cc.rotateTo(0.05, 0)));
        var life = o.life || 0.14 + q * SPEECH_CPS + 1.6 + q * 0.02;
        n.runAction(cc.sequence(cc.delayTime(life), cc.spawn(cc.fadeOut(0.2), cc.moveBy(0.2, 0, 10)),
            cc.callFunc(function () { n._gone = true; }), cc.removeSelf()));
        n.close = function () {
            if (this._gone) return;
            this._gone = true;
            this.stopAllActions();
            this.removeFromParent(true);
        };
        return n;
    }

    /**
     * Khe an toàn mỗi bên (đơn vị cc.winSize) cho máy iOS màn ngang có tai thỏ / góc bo (anh 08/12 "tai thỏ che mất khu của
     * mình, phải đẩy lùi sang"): GameUtils.safeSideDesign() của portal, dùng chung hai bên (xoay 180 độ tai thỏ đổi bên).
     * Android / portal cũ chưa có hàm = 0 -> mọi bố cục y nguyên.
     */
    function safeSide() {
        var s = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? GameUtils.safeSideDesign() : 0;
        return s > 0 ? s : 0;
    }

    return { slice3: slice3, slice9: slice9, panel: panel, button: button, spriteButton: spriteButton, Overlay: Overlay, toast: toast, notice: notice, wrap: wrap,
             bubble: bubble, speech: speech, safeSide: safeSide };
})();
