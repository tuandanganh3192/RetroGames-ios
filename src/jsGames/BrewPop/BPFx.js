// FILE: src/jsGames/BrewPop/BPFx.js
/**
 * BPFx — hiệu ứng "đã mắt" dùng chung cho bàn chơi (anh 13/11 tối: "effect khi chế biến rất giả", "feeling khi hoàn thành
 * món chưa đã, chưa có cảm giác wow", "tự nghĩ và trau chuốt feeling cho game thật thu hút"): hạt bay vòng cung (giọt mỡ,
 * vụn, mảnh văng, confetti), nổ toả, tia sáng xoay, vòng sóng, quầng sáng, chữ khen bật, tim bay. Hình ở trang atlas
 * bp_fx (kit6, Codex vẽ nền trong suốt, tools/bp_art.py FX_W).
 *
 * Bẫy JSB: mọi node / action tạo ra đều addChild + runAction NGAY trong cùng khung (node / action tạo trước rồi hoãn chạy
 * bị nhả câm lặng — harness không bắt). Không dùng cc.show / cc.hide (harness không có): hiện trễ = opacity 0 rồi fadeTo.
 */
var BPFx = (function () {
    var WORDS = ['wd_yummy', 'wd_tasty', 'wd_delicious', 'wd_perfect'];
    var CONF = ['cf_purple', 'cf_star', 'cf_pink', 'cf_teal', 'cf_green', 'cf_orange'];

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    function spr(name) { return BPArt.frame(name) ? BPArt.sprite(name) : null; }
    /** Hoà sáng (cộng màu): tia, quầng, sao lấp lánh. Texture premultiplied (WebP nạp trên máy) thì src ONE, không thì
     *  SRC_ALPHA (như ALArt.additive / sao loé portal). Sprite có setBlendFunc(src, dst) trong jsb_cocos2d.js. */
    function glowBlend(s) {
        if (!s.setBlendFunc) return;
        var tx = s.getTexture && s.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        s.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    }

    /**
     * Một hạt: từ (x, y) tới (x + dx, y + dy), vồng h px (bezier lên rồi xuống = trọng lực giả; h 0 + grav = rơi thẳng
     * nhanh dần), xoay rot độ (bắt đầu r0),
     * cỡ k0 -> k1, màu col, độ đục op, mờ dần từ phần đời `fade` (0..1, mặc định 0,55), chờ `delay` giây mới hiện,
     * glow = hoà sáng. Tự gỡ khi hết đời.
     */
    function shot(parent, name, x, y, o) {
        var s = spr(name);
        if (!s || !parent) return null;
        o = o || {};
        var t = o.t || 0.5, k0 = o.k0 === undefined ? 1 : o.k0, k1 = o.k1 === undefined ? k0 : o.k1;
        var dx = o.dx || 0, dy = o.dy || 0, h = o.h || 0, fa = o.fade === undefined ? 0.55 : o.fade;
        var op = o.op === undefined ? 255 : o.op;
        s.setPosition(x, y);
        s.setScale(k0);
        if (o.col) s.setColor(o.col);
        if (o.r0) s.setRotation(o.r0);
        if (o.glow) glowBlend(s);
        parent.addChild(s, o.z || 0);
        var mv = h ? cc.bezierTo(t, [cc.p(x + dx * 0.25, y + h), cc.p(x + dx * 0.75, Math.max(y, y + dy) + h),
                                    cc.p(x + dx, y + dy)])
                   : cc.moveTo(t, x + dx, y + dy).easing(o.grav ? cc.easeIn(2) : cc.easeSineOut());   // grav: rơi nhanh dần
        var parts = [mv, cc.scaleTo(t, k1), cc.sequence(cc.delayTime(t * fa), cc.fadeOut(t * (1 - fa)))];
        if (o.rot) parts.push(cc.rotateBy(t, o.rot));
        var seq = [cc.spawn.apply(cc, parts), cc.removeSelf(true)];
        if (o.delay) {
            s.setOpacity(0);
            seq.unshift(cc.delayTime(o.delay), cc.fadeTo(0.02, op));
        } else s.setOpacity(op);
        s.runAction(cc.sequence.apply(cc, seq));
        return s;
    }

    /** Nổ toả tròn: n hạt (tên hoặc mảng tên) quanh (x, y). o: r tầm bay, flat dẹt dọc, up lệch lên, t, k0, k1, spin,
     *  col, glow, z, a0 góc đầu, fade. */
    function burst(parent, x, y, names, n, o) {
        o = o || {};
        for (var i = 0; i < n; i++) {
            var a = (i + Math.random() * 0.6) / n * Math.PI * 2 + (o.a0 || 0), r = (o.r || 80) * rnd(0.65, 1.1);
            shot(parent, typeof names === 'string' ? names : pick(names), x, y, {
                dx: Math.cos(a) * r, dy: Math.sin(a) * r * (o.flat || 1) + (o.up || 0),
                t: (o.t || 0.5) * rnd(0.85, 1.15), k0: (o.k0 || 0.5) * rnd(0.85, 1.15),
                k1: o.k1 === undefined ? undefined : o.k1 * rnd(0.85, 1.15),
                rot: o.spin ? rnd(-o.spin, o.spin) : 0, r0: o.spin ? rnd(0, 360) : 0, col: o.col, z: o.z, glow: o.glow,
                fade: o.fade, op: o.op
            });
        }
    }

    /** Văng rồi rơi (giọt mỡ, vụn rau, bụi bột, confetti): bắn lên vồng h rồi rơi xuống fall px, toả hai bên r px. */
    function spray(parent, x, y, names, n, o) {
        o = o || {};
        for (var i = 0; i < n; i++) {
            var side = (i % 2 ? 1 : -1) * rnd(0.25, 1);
            shot(parent, typeof names === 'string' ? names : pick(names), x + rnd(-(o.w || 8), o.w || 8), y, {
                dx: side * (o.r || 70), dy: -(o.fall === undefined ? 30 : o.fall) * rnd(0.6, 1.2),
                h: (o.h === undefined ? 70 : o.h) * rnd(0.7, 1.2), t: (o.t || 0.55) * rnd(0.85, 1.15),
                k0: (o.k0 || 0.5) * rnd(0.85, 1.15), k1: o.k1 === undefined ? undefined : o.k1 * rnd(0.85, 1.15),
                rot: o.spin === 0 ? 0 : rnd(-(o.spin || 240), o.spin || 240), r0: o.spin === 0 ? 0 : rnd(0, 360),
                col: o.col, z: o.z, op: o.op, glow: o.glow, fade: o.fade === undefined ? 0.7 : o.fade,
                delay: o.delay ? rnd(0, o.delay) : 0
            });
        }
    }

    /** Tia sáng xoay sau vật: bung (back-out) tới cỡ k, quay chậm, sống t giây rồi tắt. */
    function rays(parent, x, y, k, t, z) {
        var s = spr('fx_rays');
        if (!s) return null;
        t = Math.max(0.8, t || 1.4);
        s.setPosition(x, y);
        s.setScale(0.25 * k);
        s.setOpacity(0);
        glowBlend(s);
        parent.addChild(s, z || 0);
        s.runAction(cc.sequence(cc.spawn(cc.rotateBy(t, 80),
                                         cc.sequence(cc.spawn(cc.fadeTo(0.16, 235), cc.scaleTo(0.34, k).easing(cc.easeBackOut())),
                                                     cc.delayTime(t - 0.34 - 0.4), cc.fadeOut(0.4))),
                                cc.removeSelf(true)));
        return s;
    }

    /** Vòng sóng loang (fx_ring): cỡ k0 -> k1 trong t giây, mờ dần. */
    function ring(parent, x, y, k0, k1, t, z, col) {
        return shot(parent, 'fx_ring', x, y, { k0: k0, k1: k1, t: t || 0.45, z: z, col: col, glow: true, fade: 0.25 });
    }

    /** Quầng sáng mềm chớp lên rồi tắt. */
    function flash(parent, x, y, k, t, z, col) {
        var s = spr('fx_glow');
        if (!s) return null;
        s.setPosition(x, y);
        s.setScale(k * 0.4);
        s.setOpacity(0);
        if (col) s.setColor(col);
        glowBlend(s);
        parent.addChild(s, z || 0);
        t = t || 0.5;
        s.runAction(cc.sequence(cc.spawn(cc.fadeTo(t * 0.25, 255), cc.scaleTo(t * 0.3, k).easing(cc.easeSineOut())),
                                cc.fadeOut(t * 0.75), cc.removeSelf(true)));
        return s;
    }

    /** "Ding" lúc nấu xong: sao 4 cánh bung + quầng + vòng sóng + lấp lánh nhỏ toả ra. */
    function ding(parent, x, y, k, z) {
        k = k || 1;
        flash(parent, x, y, 0.9 * k, 0.45, z);
        shot(parent, 'fx_ding', x, y, { k0: 0.25 * k, k1: 0.95 * k, t: 0.42, z: (z || 0) + 1, glow: true, fade: 0.35, rot: 25 });
        ring(parent, x, y, 0.15 * k, 0.75 * k, 0.4, z);
        burst(parent, x, y, 'fx_star4', 6, { r: 75 * k, t: 0.5, k0: 0.32 * k, k1: 0.12 * k, z: (z || 0) + 1, glow: true,
                                            fade: 0.4 });
    }

    /** Chữ khen bật trên món (name = wd_*; không truyền thì ngẫu nhiên Yummy / Tasty / Delicious / Perfect). */
    function word(parent, x, y, k, z, name) {
        var s = spr(name || pick(WORDS));
        if (!s) return null;
        k = k || 0.6;
        s.setPosition(x, y);
        s.setScale(0.1 * k);
        s.setRotation(rnd(-6, 6));
        parent.addChild(s, z || 0);
        s.runAction(cc.sequence(cc.scaleTo(0.2, 1.18 * k).easing(cc.easeSineOut()), cc.scaleTo(0.12, k),
                                cc.spawn(cc.moveBy(0.95, 0, 46).easing(cc.easeSineOut()),
                                         cc.sequence(cc.delayTime(0.6), cc.fadeOut(0.35))),
                                cc.removeSelf(true)));
        burst(parent, x, y, 'fx_star4', 5, { r: 150 * k, flat: 0.45, t: 0.6, k0: 0.35, k1: 0.1, z: (z || 0) + 1,
                                            glow: true, fade: 0.4 });
        return s;
    }

    /** Tim bay lên lắc lư từ khách vui. */
    function hearts(parent, x, y, n, z, k) {
        k = k || 1;
        for (var i = 0; i < n; i++) {
            shot(parent, 'fx_heart', x + rnd(-40, 40) * k, y, {
                dx: rnd(-50, 50) * k, dy: rnd(110, 170) * k, t: rnd(0.8, 1.1), k0: 0.25 * k, k1: rnd(0.55, 0.75) * k,
                rot: rnd(-25, 25), z: z, fade: 0.6, delay: i * 0.08
            });
        }
    }

    /** Confetti bắn lên rồi rơi xoay. */
    function confetti(parent, x, y, n, z, k) {
        k = k || 1;
        spray(parent, x, y, CONF, n, { r: 170 * k, h: 190 * k, fall: 120 * k, t: 0.95, k0: 0.85 * k, spin: 540, z: z,
                                      fade: 0.75, w: 30 * k });
    }

    return {
        WORDS: WORDS, rnd: rnd, pick: pick, shot: shot, burst: burst, spray: spray, rays: rays, ring: ring, flash: flash,
        ding: ding, word: word, hearts: hearts, confetti: confetti, glowBlend: glowBlend
    };
})();
