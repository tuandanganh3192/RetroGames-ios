// FILE: src/jsGames/SandHaul/SHFx.js
/**
 * Hiệu ứng "juicy" của Sky Sand: Airport Jam (anh dặn 12/11): nhún khi chạm, rung + chớp đỏ khi máy bay bị chặn, rung
 * màn ngắn khi kẹt, vòng vàng khi đầy 100 %, khói + sao + giấy màu khi cất cánh, bùng nổ khi xong màn, đèn chỗ nhấp,
 * xu bay về HUD, bụi bánh xe. Mọi hình lấy từ SHArt (trang sh_fx của art thật; xu = ô xu của hud_coin_counter) — KHÔNG
 * vẽ bằng code; chỉ dùng sprite +
 * action có sẵn (không DrawNode). Mỗi sprite hiệu ứng tự gỡ khi xong (removeSelf); repeatForever luôn là action NGOÀI
 * CÙNG (bẫy JSB). Có mức trần số hiệu ứng sống cùng lúc (MAX_LIVE) để máy yếu không nghẹt.
 */
var SHFx = (function () {
    var MAX_LIVE = 90, _live = 0;
    // tên hiệu ứng trong code -> khung sh_fx của art (fx_sheet.png do agent art cắt lại thành khung rời)
    var FX = { fx_sparkle: 'fx_star', fx_smoke: 'fx_cloud' };

    function ok() { return _live < MAX_LIVE; }

    function done() { _live = Math.max(0, _live - 1); }

    /** Sprite hiệu ứng `key` tại (x, y) trong parent, z; tự trừ bộ đếm khi gỡ. */
    function spr(parent, key, x, y, z, scale) {
        var s = SHArt.sprite(FX[key] || key);
        s.setPosition(x, y);
        if (scale) s.setScale(scale);
        parent.addChild(s, z || 0);
        _live++;
        return s;
    }

    function endSeq(s, act) {
        s.runAction(cc.sequence(act, cc.callFunc(done), cc.removeSelf()));
    }

    /** Nhún khi chạm: (sx, sy) = tỉ lệ gốc của node. */
    function squash(node, sx, sy) {
        sx = sx || 1; sy = sy === undefined ? sx : sy;
        node.stopActionByTag && node.stopActionByTag(71);
        var a = cc.sequence(cc.scaleTo(0.06, sx * 1.12, sy * 0.86), cc.scaleTo(0.08, sx * 0.94, sy * 1.08),
                            cc.scaleTo(0.08, sx, sy));
        a.setTag(71);
        node.runAction(a);
    }

    /** Nhấp to rồi về (đèn chỗ sáng / số tăng). */
    function pulse(node, s, k) {
        s = s || 1; k = k || 1.3;
        node.stopActionByTag && node.stopActionByTag(72);
        var a = cc.sequence(cc.scaleTo(0.08, s * k), cc.scaleTo(0.14, s));
        a.setTag(72);
        node.runAction(a);
    }

    /** Rung ngang biên độ amp px trong t giây, trả node về (x0, y0). */
    function shake(node, amp, t, x0, y0) {
        var n = 6, d = t / n, acts = [];
        for (var i = 0; i < n; i++) acts.push(cc.moveTo(d, cc.p(x0 + (i % 2 ? -amp : amp) * (1 - i / n), y0)));
        acts.push(cc.moveTo(d, cc.p(x0, y0)));
        node.stopActionByTag && node.stopActionByTag(73);
        var a = cc.sequence(acts);
        a.setTag(73);
        node.runAction(a);
    }

    /** Chớp đỏ (máy bay bị chặn): tint đỏ rồi về màu cũ. */
    function flashRed(node, col) {
        col = col || [255, 255, 255];
        node.runAction(cc.sequence(cc.tintTo(0.06, 255, 70, 70), cc.tintTo(0.18, col[0], col[1], col[2])));
    }

    /** Một hình bung: phóng s0 -> s1 trong t giây, mờ dần, (quay rot độ). */
    function pop(parent, key, x, y, z, s0, s1, t, rot) {
        if (!ok()) return null;
        var s = spr(parent, key, x, y, z, s0);
        var acts = [cc.scaleTo(t, s1), cc.fadeOut(t)];
        if (rot) acts.push(cc.rotateBy(t, rot));
        endSeq(s, cc.spawn(acts));
        return s;
    }

    /** Giấy màu: n mảnh bay toả ra rồi rơi, xoay, mờ. */
    function confetti(parent, x, y, z, n, spread, s) {
        s = s || 0.35;
        for (var i = 0; i < n && ok(); i++) {
            var a = (i / n) * Math.PI * 2 + Math.random() * 0.6, r = spread * (0.5 + Math.random() * 0.6);
            var p = spr(parent, 'fx_confetti', x, y, z, s * (0.6 + Math.random() * 0.5));
            p.setRotation(Math.random() * 360);
            var up = cc.moveBy(0.35, cc.p(Math.cos(a) * r, Math.sin(a) * r * 0.8 + 40));
            var fall = cc.moveBy(0.7, cc.p(Math.cos(a) * r * 0.3, -spread * 0.9));
            endSeq(p, cc.spawn(cc.sequence(up, fall), cc.rotateBy(1.05, 360 + Math.random() * 360),
                               cc.sequence(cc.delayTime(0.6), cc.fadeOut(0.45))));
        }
    }

    /** Lấp lánh nhỏ (dòng cát, logo). */
    function sparkle(parent, x, y, z, s) {
        return pop(parent, 'fx_sparkle', x, y, z, (s || 0.3) * 0.4, (s || 0.3), 0.45, 90);
    }

    /** Khói / bụi: phồng + trôi + mờ. */
    function puff(parent, key, x, y, z, s, dx, dy, t) {
        if (!ok()) return null;
        var p = spr(parent, key, x, y, z, s * 0.6);
        p.setOpacity(200);
        endSeq(p, cc.spawn(cc.scaleTo(t, s * 1.3), cc.moveBy(t, cc.p(dx, dy)), cc.fadeOut(t)));
        return p;
    }

    /** Xu bay từ (x0, y0) về (x1, y1): n đồng so le, mỗi đồng chạm đích gọi onHit; xong hết gọi onDone. */
    function coins(parent, x0, y0, x1, y1, z, n, onHit, onDone) {
        var left = n;
        for (var i = 0; i < n; i++) {
            var c = SHArt.coin();
            c.setScale(0.72 * (c._k || 1));
            c.setPosition(x0 + (Math.random() - 0.5) * 120, y0 + (Math.random() - 0.5) * 80);
            parent.addChild(c, z);
            var cp1 = cc.p(x0 + (x1 - x0) * 0.2 - 120 + Math.random() * 240, y0 + 180 + Math.random() * 120);
            var cp2 = cc.p(x1 - 60 + Math.random() * 120, y1 - 220);
            c.runAction(cc.sequence(cc.delayTime(i * 0.06), cc.bezierTo(0.55, [cp1, cp2, cc.p(x1, y1)]),
                cc.callFunc(function () {
                    if (onHit) onHit();
                    left--;
                    if (left === 0 && onDone) onDone();
                }), cc.removeSelf()));
        }
        if (n <= 0 && onDone) onDone();
    }

    /** Vệt gió fx_trail sau đuôi máy bay đang lao tới đường băng: neo mép phải ở đuôi (x, y), kéo dài + mờ nhanh. */
    function trail(parent, x, y, z, s, flip) {
        if (!ok()) return null;
        var p = spr(parent, 'fx_trail', x, y, z, s);
        p.setAnchorPoint(flip ? 0 : 1, 0.5);
        p.setScale(flip ? -s * 0.6 : s * 0.6, s);
        p.setOpacity(210);
        endSeq(p, cc.spawn(cc.scaleTo(0.22, flip ? -s * 1.1 : s * 1.1, s * 0.7), cc.fadeOut(0.22)));
        return p;
    }

    /** Hạt cát rơi vào thùng: fx_splash tô màu cát, bung nhẹ lên rồi mờ. */
    function splash(parent, x, y, z, col, s) {
        if (!ok()) return null;
        var p = spr(parent, 'fx_splash', x, y, z, s * 0.6);
        p.setAnchorPoint(0.5, 0.2);
        if (col) p.setColor(cc.color(col[0], col[1], col[2]));
        endSeq(p, cc.spawn(cc.scaleTo(0.28, s), cc.moveBy(0.28, cc.p(0, 10)), cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.18))));
        return p;
    }

    /**
     * Hoạt hình khung rời của sh_taxi9 (fx9_dust_1..4 bụi bánh, fx9_bonk_1..4 va chạm — 13/11): nút chứa đủ các khung, mỗi
     * `dt` giây tắt khung trước / bật khung sau (KHÔNG setSpriteFrame — bẫy mất blend trên JSB), khung cuối mờ dần rồi gỡ.
     * flip = lật ngang, rot = xoay (độ, cocos); trôi (dx, dy) suốt thời gian sống.
     */
    function anim(parent, keys, x, y, z, s, dt, rot, flip, dx, dy) {
        if (!ok() || !keys || !keys.length) return null;
        var p = new cc.Node(), kids = [], seq = [], i, tot = dt * keys.length;
        if (p.setCascadeOpacityEnabled) p.setCascadeOpacityEnabled(true);
        p.setPosition(x, y);
        p.setScale(flip ? -s : s, s);
        if (rot) p.setRotation(rot);
        for (i = 0; i < keys.length; i++) {
            var k = SHArt.sprite(keys[i]);
            k.setVisible(i === 0);
            p.addChild(k, 0);
            kids.push(k);
        }
        parent.addChild(p, z || 0);
        _live++;
        function step(j) { return cc.callFunc(function () { kids[j - 1].setVisible(false); kids[j].setVisible(true); }); }
        for (i = 1; i < keys.length; i++) { seq.push(cc.delayTime(dt)); seq.push(step(i)); }
        seq.push(cc.fadeOut(dt));
        endSeq(p, (dx || dy) ? cc.spawn(cc.sequence(seq), cc.moveBy(tot, cc.p(dx || 0, dy || 0))) : cc.sequence(seq));
        return p;
    }

    /** Vệt bánh trên nhựa (fx9_skid_*): đặt sẵn độ mờ op, giữ một lúc rồi mờ hết trong t giây. */
    function mark(parent, key, x, y, z, s, rot, op, t) {
        if (!ok()) return null;
        var p = spr(parent, key, x, y, z, s);
        p.setRotation(rot || 0);
        p.setOpacity(op);
        endSeq(p, cc.sequence(cc.delayTime(t * 0.45), cc.fadeOut(t * 0.55)));
        return p;
    }

    /**
     * Vệt tốc độ (fx9_streak_*, đầu tròn bên PHẢI): neo đầu tròn ở đuôi máy bay (x, y), kéo dài về sau + mờ nhanh; flip = máy
     * bay chạy sang trái, rot = xoay theo hướng chạy (độ, cocos).
     */
    function streak(parent, key, x, y, z, s, flip, rot) {
        if (!ok()) return null;
        var p = spr(parent, key, x, y, z);
        p.setAnchorPoint(1, 0.5);
        p.setScale(flip ? -s * 0.7 : s * 0.7, s);
        if (rot) p.setRotation(rot);
        p.setOpacity(220);
        endSeq(p, cc.spawn(cc.scaleTo(0.24, flip ? -s * 1.25 : s * 1.25, s * 0.8), cc.fadeOut(0.24)));
        return p;
    }

    /** Nhún lên xuống dy px, nửa chu kỳ t giây (repeatForever NGOÀI CÙNG) — logo sảnh. */
    function bob(node, dy, t) {
        node.runAction(cc.repeatForever(cc.sequence(cc.moveBy(t, cc.p(0, dy)).easing(cc.easeSineInOut()),
                                                    cc.moveBy(t, cc.p(0, -dy)).easing(cc.easeSineInOut()))));
    }

    /** Nút / logo thở đều (repeatForever NGOÀI CÙNG). */
    function breathe(node, s, k, t) {
        node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(t || 0.7, s * (k || 1.05)), cc.scaleTo(t || 0.7, s))));
    }

    /** Bung vào (popup / khối sảnh): từ s0 lên 1 (ease back). */
    function popIn(node, delay, s0, sx, sy) {
        sx = sx || 1; sy = sy === undefined ? sx : sy;
        node.setScale(sx * (s0 || 0.6), sy * (s0 || 0.6));
        node.setOpacity && node.setOpacity(0);
        node.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.scaleTo(0.32, sx, sy).easing(cc.easeBackOut()), cc.fadeIn(0.18))));
    }

    /**
     * MẪU bắn MỘT chùm pháo hoa (agent art fx1511, 16/11 — CHƯA nơi nào gọi; phiên chính tự quyết dùng / chỉnh nhịp).
     * Art: trang sh_fw nhóm 'fw' -> gọi SHArt.need('fw') TRƯỚC (vd lúc mở popup thắng; nạp đồng bộ 1 trang 2048 x 1024).
     * (x, y) = chỗ NỔ trong parent, z; o (tuỳ chọn): key = tên chùm (SHArt.GEO.fw.burst; mặc định ngẫu nhiên trong peony /
     * ring / special), r = bán kính chùm trên màn (px, mặc định 150), rise = vệt bay lên dài bao nhiêu px trước khi nổ
     * (mặc định 0 = nổ ngay), delay (giây), sparks = số sao nháy quanh vành (mặc định 5), conf = số mảnh hoa giấy (mặc định 6).
     * Nhịp: vệt fw_trail_* bay lên 0,42 s (ease out) -> chớp fw_orb -> chùm phóng 0,2 -> 1 trong 0,32 s (ease out) rồi rơi
     * nhẹ + mờ 0,55 s -> sao fw_twinkle_* nháy ở vành, hoa giấy fw_conf_* / fw_curl_* / fw_star_gold rơi lả tả xoay.
     * Neo chùm = TÂM lõi sáng (GEO.fw.burst[tên][2..3]); tỉ lệ = r / GEO.fw.burst[tên][4] (bán kính nhìn thấy ~140 px khung).
     */
    function firework(parent, x, y, z, o) {
        o = o || {};
        var F = SHArt.GEO.fw;
        if (!F || !ok()) return null;
        var all = F.peony.concat(F.ring, F.special);
        var key = o.key || all[Math.floor(Math.random() * all.length)], B = F.burst[key];
        if (!B) return null;
        var R = o.r || 150, k = R / B[4], rise = o.rise || 0, t0 = o.delay || 0, i;
        if (rise > 0 && ok()) {
            var tk = Math.random() < 0.5 ? 'fw_trail_gold' : 'fw_trail_white', T = F.trail[tk];
            var tr = spr(parent, tk, x, y - rise, z, 0.8);
            tr.setAnchorPoint(T[2], T[3]);              // neo = đầu tròn sáng (đuôi kéo phía dưới)
            tr.setOpacity(0);
            endSeq(tr, cc.sequence(cc.delayTime(t0), cc.fadeIn(0.05),
                                   cc.moveTo(0.42, cc.p(x, y)).easing(cc.easeOut(2.0)), cc.fadeOut(0.08)));
            t0 += 0.45;
        }
        if (ok()) {                                      // chớp sáng lúc nổ
            var fl = spr(parent, 'fw_orb', x, y, z + 1, 0.5);
            fl.setOpacity(0);
            endSeq(fl, cc.sequence(cc.delayTime(t0), cc.fadeIn(0.03),
                                   cc.spawn(cc.scaleTo(0.25, R / 30), cc.fadeOut(0.25))));
        }
        var b = spr(parent, key, x, y, z, k * 0.2);
        b.setAnchorPoint(B[2], B[3]);
        b.setRotation(Math.random() * 360);
        b.setOpacity(0);
        endSeq(b, cc.sequence(cc.delayTime(t0),
            cc.spawn(cc.fadeIn(0.06), cc.scaleTo(0.32, k).easing(cc.easeOut(3.0))),
            cc.spawn(cc.moveBy(0.55, cc.p(0, -R * 0.12)), cc.scaleTo(0.55, k * 1.06), cc.fadeOut(0.55))));
        var ns = o.sparks === undefined ? 5 : o.sparks;
        for (i = 0; i < ns && ok(); i++) {
            var a = Math.random() * Math.PI * 2, rr = R * (0.75 + Math.random() * 0.3);
            var sk = Math.random() < 0.5 ? 'fw_twinkle_white' : 'fw_twinkle_gold', ss = 0.25 + Math.random() * 0.25;
            var s = spr(parent, sk, x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + 1, 0.01);
            endSeq(s, cc.sequence(cc.delayTime(t0 + 0.2 + Math.random() * 0.45),
                cc.spawn(cc.scaleTo(0.16, ss), cc.rotateBy(0.4, 90)), cc.scaleTo(0.24, 0.01)));
        }
        var CN = ['fw_conf_red', 'fw_conf_yellow', 'fw_conf_green', 'fw_conf_blue', 'fw_conf_pink', 'fw_conf_purple',
                  'fw_curl_orange', 'fw_curl_teal', 'fw_star_gold', 'fw_dot_yellow'];
        var nc = o.conf === undefined ? 6 : o.conf;
        for (i = 0; i < nc && ok(); i++) {
            var c = spr(parent, CN[Math.floor(Math.random() * CN.length)], x + (Math.random() - 0.5) * R * 1.2,
                        y + (Math.random() - 0.3) * R * 0.6, z + 2, 0.45 + Math.random() * 0.25);
            var tf = 1.3 + Math.random() * 0.6;
            c.setRotation(Math.random() * 360);
            c.setOpacity(0);
            endSeq(c, cc.sequence(cc.delayTime(t0 + 0.08 + Math.random() * 0.2), cc.fadeIn(0.08),
                cc.spawn(cc.moveBy(tf, cc.p((Math.random() - 0.5) * 140, -(R * 1.4 + Math.random() * 120))),
                         cc.rotateBy(tf, (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 360)),
                         cc.sequence(cc.delayTime(tf * 0.65), cc.fadeOut(tf * 0.35)))));
        }
        return b;
    }

    return { anim: anim, mark: mark, streak: streak, bob: bob,
             squash: squash, pulse: pulse, shake: shake, flashRed: flashRed, pop: pop, confetti: confetti, sparkle: sparkle,
             puff: puff, coins: coins, breathe: breathe, popIn: popIn, trail: trail, splash: splash,
             firework: firework,
             live: function () { return _live; },
             reset: function () { _live = 0; } };
})();
