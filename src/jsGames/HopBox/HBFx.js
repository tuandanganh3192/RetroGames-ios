// FILE: src/jsGames/HopBox/HBFx.js
/**
 * Hoạt cảnh dùng chung của Chick Carton (sảnh, bàn, popup). Chỉ dùng action có sẵn của cocos (không DrawNode mỗi khung).
 * Luật JSB: RepeatForever ở NGOÀI CÙNG; action tạo xong runAction NGAY (không giữ để chạy sau); hạt hiệu ứng có trần LIVE.
 * Mảnh hạt lấy từ art nhóm 'fx' (thiếu art thì bỏ qua hạt, không vẽ thay).
 */
var HBFx = (function () {
    var LIVE = 0, MAX_LIVE = 90;

    // anh 24/11 "nhiều gui khi hiện các phần tử bên trong để nhỏ, đợi 1 lúc mới scale ra nhìn như lỗi (daily streak, claim, spin...)":
    // món chờ lượt phải ẨN HẲN (setVisible false) tới lượt mới hiện + bung - opacity 0 không đủ vì cc.Node / Sprite không cascade
    // (con vẫn hiện nhỏ). waitShow: ẩn nếu đang hiện, trả action hiện lại đúng lượt (giữ ẩn nếu chủ ý ẩn từ trước)
    function waitShow(n) {
        var vis = n.isVisible ? n.isVisible() : true;
        if (vis) n.setVisible(false);
        return cc.callFunc(function () { if (vis) n.setVisible(true); });
    }
    function popIn(n, delay, from, to) {
        var sx = to === undefined ? (n._sx || 1) : to, sy = to === undefined ? (n._sy || 1) : to;
        n.setScale(sx * (from || 0.3), sy * (from || 0.3));
        // node rỗng (cc.Node gom ảnh + chữ) không truyền độ mờ xuống con -> lúc chờ lượt con vẫn hiện bé tí (anh 25/11 viên x1 sảnh)
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        if (n.setOpacity) n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(delay || 0), waitShow(n),
            cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, sx, sy).easing(cc.easeBackOut()))));
    }
    function dropIn(n, delay, dy) {
        var x = n.getPositionX(), y = n.getPositionY();
        n.setPosition(x, y + (dy || 300));
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        if (n.setOpacity) n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(delay || 0), waitShow(n), cc.spawn(cc.fadeIn(0.15),
            cc.moveTo(0.45, cc.p(x, y)).easing(cc.easeBackOut())),
            cc.scaleTo(0.08, (n._sx || 1) * 1.06, (n._sy || 1) * 0.92), cc.scaleTo(0.12, n._sx || 1, n._sy || 1)));
    }
    function slideIn(n, delay, dx, dy) {
        var x = n.getPositionX(), y = n.getPositionY();
        n.setPosition(x + (dx || 0), y + (dy || 0));
        n.runAction(cc.sequence(cc.delayTime(delay || 0), waitShow(n), cc.moveTo(0.35, cc.p(x, y)).easing(cc.easeBackOut())));
    }
    /** Thở đều (phóng nhẹ) mãi. */
    function breathe(n, amp, period) {
        var sx = n._sx || 1, sy = n._sy || 1, a = amp || 0.04, t = (period || 1.4) / 2;
        n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(t, sx * (1 + a), sy * (1 + a)).easing(cc.easeSineInOut()),
            cc.scaleTo(t, sx, sy).easing(cc.easeSineInOut()))));
    }
    /** Nhún lên xuống mãi (lệch pha delay). Dùng moveBy (không dời đích khi setPosition giữa chừng). */
    function bob(n, dy, period, delay) {
        var t = (period || 1.6) / 2;
        n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.moveBy(t, cc.p(0, dy || 8)).easing(cc.easeSineInOut()),
                cc.moveBy(t, cc.p(0, -(dy || 8))).easing(cc.easeSineInOut()))));
        })));
    }
    /** Lắc nhẹ quanh trục (gà mẹ vẫy). */
    function sway(n, deg, period) {
        var t = (period || 2) / 4;
        n.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(t, deg || 4).easing(cc.easeSineInOut()),
            cc.rotateTo(2 * t, -(deg || 4)).easing(cc.easeSineInOut()), cc.rotateTo(t, 0).easing(cc.easeSineInOut()))));
    }
    /** Nén bật khi bấm. */
    function squash(n) {
        var sx = n._sx || 1, sy = n._sy || 1;
        n.stopActionByTag && n.stopActionByTag(77);
        var a = cc.sequence(cc.scaleTo(0.06, sx * 1.08, sy * 0.92), cc.scaleTo(0.1, sx, sy).easing(cc.easeBackOut()));
        a.setTag && a.setTag(77);
        n.runAction(a);
    }
    function punch(n, k) {
        var sx = n._sx || 1, sy = n._sy || 1;
        n.runAction(cc.sequence(cc.scaleTo(0.08, sx * (k || 1.2), sy * (k || 1.2)), cc.scaleTo(0.16, sx, sy).easing(cc.easeBackOut())));
    }
    /** Đếm số trên nhãn (label.setText) từ a tới b trong dur giây. */
    function countUp(lb, a, b, dur, fmt, delay) {
        fmt = fmt || function (v) { return HBText.num(v); };
        lb.setText(fmt(a));
        if (a === b) return;
        var steps = Math.max(1, Math.min(30, Math.abs(b - a))), i = 0, acts = [cc.delayTime(delay || 0)];
        for (i = 1; i <= steps; i++) {
            (function (v) { acts.push(cc.delayTime(dur / steps), cc.callFunc(function () { lb.setText(fmt(v)); })); })(Math.round(a + (b - a) * i / steps));
        }
        lb.runAction(cc.sequence(acts));
    }

    // ---------------------------------------------------------------- hạt
    // Đếm hạt sống theo HẠN (không theo callback: cha bị gỡ giữa chừng thì callFunc không chạy, bộ đếm sẽ kẹt).
    var _exp = [], _var = {};
    function live() {
        var now = Date.now(), k = 0, i;
        for (i = 0; i < _exp.length; i++) if (_exp[i] > now) _exp[k++] = _exp[i];
        _exp.length = k;
        return k;
    }
    /** Tên hạt: đúng tên, không có thì chọn ngẫu nhiên trong các biến thể '<tên>_*' (feather_white, confetti_red ...). */
    function pick(name) {
        if (HBArt.has('fx', name)) return name;
        var v = _var[name];
        if (!v) {
            v = [];
            var g = (HBArt.manifest().groups || {}).fx || {}, key;
            for (key in g) if (g.hasOwnProperty(key) && key.indexOf(name + '_') === 0) v.push(key);
            _var[name] = v;
        }
        return v.length ? v[Math.floor(Math.random() * v.length)] : null;
    }
    function particle(parent, name, x, y, z, w) {
        var nm = pick(name);
        if (!nm || live() >= MAX_LIVE) return null;
        var p = HBArt.spriteW('fx', nm, w || 40);
        p.setPosition(x, y);
        parent.addChild(p, z || 50);
        _exp.push(Date.now() + 4000);
        return p;
    }
    function kill(p) { return cc.callFunc(function () { p.removeFromParent(true); }); }

    /** Toả hạt quanh (x, y): sao lấp lánh + lông vũ (khay đầy, nhận thưởng). */
    function burst(parent, x, y, o) {
        o = o || {};
        var n = o.n || 10, i, names = o.names || ['sparkle', 'feather'], z = o.z || 60, r = o.r || 140;
        for (i = 0; i < n; i++) {
            var p = particle(parent, names[i % names.length], x, y, z, (o.size || 46) * (0.7 + Math.random() * 0.6));
            if (!p) continue;
            var a = Math.random() * Math.PI * 2, d = r * (0.5 + Math.random() * 0.6), t = 0.45 + Math.random() * 0.35;
            p.setRotation(Math.random() * 360);
            var sx = p._sx;
            p.setScale(sx * 0.3);
            p.runAction(cc.sequence(cc.spawn(cc.moveBy(t, cc.p(Math.cos(a) * d, Math.sin(a) * d - (o.fall || 0))).easing(cc.easeOut(2)),
                cc.scaleTo(t * 0.4, sx), cc.rotateBy(t, (Math.random() - 0.5) * 240),
                cc.sequence(cc.delayTime(t * 0.55), cc.fadeOut(t * 0.45))), kill(p)));
        }
    }
    /** Mưa giấy màu từ trên (màn thắng). */
    function confetti(parent, W, H, n, z) {
        var names = ['confetti'], k;
        if (!pick('confetti')) return;
        for (k = 0; k < (n || 40); k++) {
            var p = particle(parent, names[k % names.length], Math.random() * W, H + 30 + Math.random() * 200, z || 80, 26 + Math.random() * 16);
            if (!p) break;
            var t = 1.8 + Math.random() * 1.4;
            p.runAction(cc.sequence(cc.delayTime(Math.random() * 0.8), cc.spawn(cc.moveBy(t, cc.p((Math.random() - 0.5) * 260, -(H + 300))),
                cc.rotateBy(t, (Math.random() - 0.5) * 900)), kill(p)));
        }
    }
    /** Vòng sáng nở ra rồi tan (khay đầy). */
    function ring(parent, x, y, w, z) {
        var p = particle(parent, 'ring', x, y, z || 55, w || 200);
        if (!p) return;
        var sx = p._sx;
        p.setScale(sx * 0.4);
        p.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, sx * 1.3).easing(cc.easeOut(2)), cc.fadeOut(0.4)), kill(p)));
    }
    /** Xu bay từ (x0,y0) tới (x1,y1), n đồng so le; onHit mỗi đồng chạm đích; done khi hết. */
    function flyCoins(parent, x0, y0, x1, y1, n, onHit, done, z) {
        n = Math.max(1, Math.min(14, n || 6));
        var left = n, i;
        if (!HBArt.has('ui', 'coin')) { if (onHit) onHit(); if (done) done(); return; }
        for (i = 0; i < n; i++) {
            (function (i) {
                var c = HBArt.ui('coin', 70);
                c.setPosition(x0 + (Math.random() - 0.5) * 80, y0 + (Math.random() - 0.5) * 60);
                parent.addChild(c, z || 90);
                c.setScale(0.01);
                var mid = cc.p((c.getPositionX() + x1) / 2 + (Math.random() - 0.5) * 160, Math.max(y0, y1) + 120);
                c.runAction(cc.sequence(cc.delayTime(i * 0.06), cc.scaleTo(0.15, c._sx).easing(cc.easeBackOut()),
                    cc.bezierTo(0.55, [mid, mid, cc.p(x1, y1)]).easing(cc.easeIn(1.6)),
                    cc.callFunc(function () { if (onHit) onHit(); left--; if (!left && done) done(); }),
                    cc.removeSelf(true)));
            })(i);
        }
    }

    function reset() { _exp.length = 0; }

    // ---------------------------------------------------------------- HỒ SPRITE hiệu ứng (nhánh hopbox-feel 23/11)
    /**
     * Hồ sprite dùng lại cho hiệu ứng LẶP NHIỀU (gà vào ổ, khay đầy): sprite là con ẨN của `host` (đã gắn cây -> JSB không nhả, khỏi
     * retain), lấy ra = đổi khung (HBArt.frameTo, cùng tấm thì chỉ setTextureRect) + đặt lại cỡ / mờ / xoay; xong action thì ẩn và
     * trả về hồ (callFunc cuối) - không tạo / gỡ node mỗi lần. Hết chỗ (max) thì bỏ hạt đó (không cấp thêm). Gỡ host là gỡ hết.
     *   var pl = HBFx.pool(host, 48);  var s = pl.take('afx', 'dust_ring_1', w);  s.runAction(cc.sequence(..., pl.back(s)));
     *   pl.warm('afx', 'star_pop_single', 12)  (tạo sẵn, mỗi lần gọi <= n con)
     */
    function Pool(host, max) { this.host = host; this.max = max || 48; this.n = 0; this.free = []; }
    Pool.prototype.make = function (g, name) {
        var s = HBArt.sprite(g, name);
        if (s._missing) return null;
        s._ag = g; s._an = name; s._pl = this;
        s.setVisible(false);
        this.host.addChild(s, 0);
        this.n++;
        return s;
    };
    Pool.prototype.warm = function (g, name, n) {
        while (n-- > 0 && this.n < this.max) { var s = this.make(g, name); if (!s) return; this.free.push(s); }
    };
    /** Sprite (g, name) rộng w, hiện, mờ 255, xoay 0, ở (x, y) của host, z; null nếu thiếu art / hết chỗ. */
    Pool.prototype.take = function (g, name, w, x, y, z) {
        var it = HBArt.info(g, name), s = null, i;
        if (!it || !it.r) return null;
        for (i = this.free.length - 1; i >= 0; i--) if (this.free[i]._ag === g) { s = this.free[i]; this.free.splice(i, 1); break; }
        if (!s) { if (this.n >= this.max) return null; s = this.make(g, name); if (!s) return null; }
        HBArt.frameTo(s, name);
        var k = w / Math.max(1, it.w);
        s._sx = s._sy = k;
        s.setScale(k);
        s.setOpacity(255);
        s.setRotation(0);
        s.setPosition(x || 0, y || 0);
        s.setLocalZOrder(z || 0);
        s.setVisible(true);
        return s;
    };
    /** Action cuối chuỗi: ẩn + trả hồ. */
    Pool.prototype.back = function (s) {
        var pl = this;
        return cc.callFunc(function () { s.setVisible(false); if (pl.free.indexOf(s) < 0) pl.free.push(s); });
    };
    function pool(host, max) { return new Pool(host, max); }

    /** Chuỗi khung (đổi khung bằng callFunc) rồi mờ + trả hồ. */
    function seqBack(pl, s, names, times, fade) {
        var a = [], i;
        for (i = 1; i < names.length; i++) {
            a.push(cc.delayTime(times[i - 1]));
            (function (n) { a.push(cc.callFunc(function () { HBArt.frameTo(s, n); })); })(names[i]);
        }
        a.push(cc.delayTime(times[names.length - 1] || 0.05));
        if (fade) a.push(cc.fadeOut(fade));
        a.push(pl.back(s));
        s.runAction(cc.sequence(a));
    }
    /** n hạt văng ra quanh (x, y) bán kính r trong t giây (lấy từ hồ). */
    function flingPool(pl, g, names, n, x, y, r, w, t, z) {
        var i;
        for (i = 0; i < n; i++) {
            var nm = names[i % names.length];
            if (g === 'fx') nm = pick(nm);
            if (!nm) continue;
            var s = pl.take(g, nm, w * (0.75 + Math.random() * 0.4), x, y, z);
            if (!s) return;
            var a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.8, d = r * (0.65 + Math.random() * 0.35), k = s._sx;
            s.setRotation(Math.random() * 360);
            s.setScale(k * 0.4);
            s.runAction(cc.sequence(cc.spawn(cc.moveBy(t, cc.p(Math.cos(a) * d, Math.sin(a) * d * 0.8 + r * 0.2)).easing(cc.easeOut(2.2)),
                cc.scaleTo(t * 0.35, k), cc.rotateBy(t, (Math.random() - 0.5) * 200),
                cc.sequence(cc.delayTime(t * 0.5), cc.fadeOut(t * 0.5))), pl.back(s)));
        }
    }
    /**
     * Gà vào ổ (x, y = đáy ngăn trong host, w = bề ngang ngăn): vòng bụi rơm 1 -> 2 -> 3 dưới chân + 2-3 sao nhỏ bật ra. Cấp
     * `power` (chuỗi dài hơn -> nhiều sao hơn, tối đa 4). Toàn bộ từ hồ. nest (gà nằm TRONG ổ v8): (x, y) = mép trên lỗ, không
     * vòng bụi (vòng bụi đè lên mặt gà đang thò đầu) - rơm + sao bật ra từ mép lỗ.
     */
    function landPuff(pl, x, y, w, C, power, nest) {
        if (nest) {
            flingPool(pl, 'afx', ['straw_bit'], 3, x, y, C * 0.42, C * 0.16, 0.3, 2);
            flingPool(pl, 'afx', ['star_pop_single'], Math.min(4, 2 + (power | 0)), x, y + C * 0.08, C * 0.5, C * 0.2, 0.3, 3);
            return;
        }
        var s = pl.take('afx', 'dust_ring_1', w * 1.15 * 185 / 355, x, y, 1);
        if (s) seqBack(pl, s, ['dust_ring_1', 'dust_ring_2', 'dust_ring_3'], [0.04, 0.05, 0.06], 0.08);
        flingPool(pl, 'afx', ['star_pop_single'], Math.min(4, 2 + (power | 0)), x, y + C * 0.18, C * 0.5, C * 0.2, 0.3, 3);
    }
    /** Khay đầy (x, y = tâm khay, R = nửa đường chéo khay): quầng loé + sao bung 1 -> 3 + sao lẻ / lông bay. */
    function fullBurst(pl, x, y, R, C) {
        var g = pl.take('fx', 'ring_glow', R * 1.6, x, y, 0);
        if (g) {
            var k = g._sx;
            g.setScale(k * 0.35);
            g.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, k * 1.35).easing(cc.easeOut(2)), cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.2))), pl.back(g)));
        }
        var sp = pl.take('afx', 'star_pop_1', C * 1.5 * 151 / 262, x, y, 4);
        if (sp) seqBack(pl, sp, ['star_pop_1', 'star_pop_2', 'star_pop_3'], [0.05, 0.05, 0.08], 0.08);
        flingPool(pl, 'afx', ['star_pop_single'], 6, x, y, R * 1.1, C * 0.24, 0.42, 5);
        flingPool(pl, 'fx', ['feather'], 4, x, y, R * 0.9, C * 0.3, 0.5, 5);
    }

    return { waitShow: waitShow, popIn: popIn, dropIn: dropIn, slideIn: slideIn, breathe: breathe, bob: bob, sway: sway, squash: squash, punch: punch,
             countUp: countUp, burst: burst, confetti: confetti, ring: ring, flyCoins: flyCoins, particle: particle, reset: reset,
             pool: pool, landPuff: landPuff, fullBurst: fullBurst, flingPool: flingPool };
})();
