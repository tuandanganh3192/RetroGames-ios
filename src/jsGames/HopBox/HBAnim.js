/**
 * Chick Carton - HBAnim: hoạt cảnh nhân vật (gà con / gà mẹ / cáo / cast sảnh / nút) gom MỘT chỗ để chỉnh nhanh (anh 20/11:
 * "các character cho action, anim cho game hấp dẫn" — nhân vật LUÔN động).
 *
 * Kit đợt 3 có KHUNG HÀNH ĐỘNG THẬT (tools/hopbox_ui/pack_more.py, art.json["anim"]): mọi khung của một nhân vật cắt chung hộp
 * + chung điểm neo chân -> đổi khung bằng HBArt.frameTo (setTextureRect), không trượt. Chuỗi + thời lượng theo MANIFEST kit
 * mục "Chuỗi anim":
 *   gà con: nhảy vào khay = stand -> crouch 0,08 -> jump 0,08 -> air (suốt đường bay, phóng 1,05, swoosh) -> seat (nhún 1,1 -> 1
 *           trong 0,1 s) -> seat_flap 0,12 -> seat; lông bung lúc bật, bụi rơm 1 -> 2 -> 3 + rơm văng lúc đáp.
 *           bị chặn = surprise 0,35 s (rung ±4 px x 3) + giọt mồ hôi; đứng yên > 8 s = doze (giữ) + bong bóng z; chớp = blink
 *           0,12 s mỗi 2,5-4 s; nghiêng đầu = tilt 0,6 s mỗi 4-7 s.
 *   khay đầy: star_pop 1 -> 2 -> 3 giữa khay + 4-6 sao lẻ bay ra.
 *   gà mẹ: idle = breathe_in <-> breathe_out 0,6 s, thỉnh thoảng nod 0,4 s; mừng = wings_mid 0,12 -> wings_up 0,25 (x 3)
 *          -> clap <-> breathe_in 0,15 (x 3) -> idle. Dáng không có khung thở (ôm khay, lo lắng, vẫy...): thở bằng scaleY.
 *   cáo màn khó: walk_a <-> walk_b 0,16 s trong lúc trượt vào 0,8 s -> vẫy đuôi cross_tail_l <-> r 0,3 s -> frown 0,5 s khi chữ
 *          HARD / SUPER HARD hiện -> lại vẫy đuôi.
 *   cast sảnh: gà mẹ thở scaleY 1 <-> 1,02 (1,2 s), gà con nhún lệch pha 0,2 s, gà vàng nâng giỏ, gà ngọc lắc bình ±5°.
 *
 * Bẫy JSB: repeatForever luôn là action NGOÀI CÙNG (bọc delay trước bằng callFunc), chỉ chạy action trên node ĐÃ gắn cha,
 * không DrawNode, dọn action khi gỡ (removeFromParent(true) dọn theo). Hẹn giờ chớp / đổi động tác / ngủ gật chạy trong update
 * của màn (`tick`) — không mỗi con một chuỗi action dài.
 */
var HBAnim = (function () {
    'use strict';
    // ------------------------------------------------------------------ THAM SỐ (đơn vị: giây, ô C, độ)
    var P = {
        breathe: { amp: 0.035, period: 1.8, jitter: 0.5 },          // gà đứng thở: scaleY 1 -> 1,035, chu kỳ 1,8 ± 0,5 s, lệch pha
        blink: { min: 2.5, max: 4, dur: 0.12 },                      // chớp (khung blink) 0,12 s mỗi 2,5-4 s
        fidget: { min: 4, max: 7, tilt: 0.6, pTilt: 0.65, hop: 0.10, dur: 0.38 }, // nghiêng đầu (khung tilt 0,6 s) hoặc nhún 0,1 ô
        doze: { after: 8, spread: 2.5, zEvery: 2.4, zT: 1.2, zDy: 40, zW: 0.34, zMax: 6 }, // đứng yên > 8 s: ngủ gật lần lượt
        hop: { crouch: 0.08, jump: 0.08, k: 1.05, h: 0.75, rot: 8, squash: 1.1, land: 0.1, flap: 0.12 },
        dust: { t: [0.06, 0.06, 0.10], w: 1.25 },                    // vòng bụi rơm lúc đáp (rộng 1,25 ngăn)
        straw: { n: [3, 5], r: 0.7, w: 0.3, t: 0.45 },                // rơm văng lúc đáp
        puff: { t: 0.25, from: 0.8, to: 1.1, w: 0.85 },              // lông bung lúc bật (rộng 0,85 ô)
        swoosh: { w: 0.75, t: 0.22 },                                // vệt gió sau lưng khi bay
        surprise: { t: 0.35, dx: 4, n: 3, cool: 0.8, push: 0.03 },   // bị chặn: khung surprise, rung ±4 px (khổ 108 px / ô) x 3
        sweat: { pop: 0.1, hold: 0.3, fall: 10, w: 0.26 },           // giọt mồ hôi cạnh đầu
        starPop: { t: [0.07, 0.07, 0.12], w: 1.5, n: [4, 6], single: 0.32, r: 1.3 }, // khay đầy: sao bung giữa khay + sao lẻ
        trayFull: { k: 1.1, t: 0.13, hop: 0.12 },                    // khay đầy: nảy 1,1, gà trong khay nhún đồng loạt
        peek: { from: 0.55, over: 1.1, t: 0.2 },                     // gà ló cửa chuồng nhô lên (scaleY từ đáy cửa) khi tới lượt
        hen: { breathe: 0.6, nodEvery: 3, nod: 0.4, amp: 0.02, t: 1.2, bob: 5 }, // gà mẹ idle (khung thở / scaleY cho dáng khác)
        cheer: { mid: 0.12, up: 0.25, n: 3, clap: 0.15, clapN: 3, hop: 26, t: 0.32 }, // gà mẹ mừng (khung cánh / vỗ tay)
        fox: { walk: 0.16, slide: 0.8, tail: 0.3, frown: 0.5 },      // cáo màn khó
        cast: { henT: 1.2, henAmp: 0.02, bobT: 1.1, bob: 0.03, phase: 0.2, rot: 5, rotT: 1.3, lift: 6 }, // cast sảnh
        btn: { amp: 0.035, t: 1.1, shine: 2.8, shineT: 0.9 },        // nút LEVEL thở 3,5 % + vệt sáng TRONG hình nút mỗi 2,8 s
        popIn: { from: 0.6, over: 1.05, t1: 0.22, t2: 0.12 },        // nhân vật popup bung 0,6 -> 1,05 -> 1
        twinkle: { t: 0.9, step: 0.37, low: 0.25, alpha: 60, rot: 45 }, // lấp lánh: co về 25 % + mờ rồi bung lại, lệch pha
        floaty: { dy: 10, t: 1.6, rot: 12 },                          // giấy màu / lông quanh khung: nhấp nhô + lắc nhẹ
        halo: { amp: 0.06, t: 2.4, alpha: 150 },                       // quầng sáng sau logo / gà mẹ: thở chậm
        face: { sleepy: 12, sleep: 25 }                              // mặt HUD (Journey) theo giây đứng yên: lim dim / ngủ
    };
    var CHICK_W = 296;          // bề ngang khung gà CŨ (px nguồn) = đơn vị `w` của makeChick (w = C * 0,92 như đợt 1)
    var _zAlive = 0;

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function sine(a) { return a.easing(cc.easeSineInOut()); }
    function fr(f) { return cc.callFunc(f); }

    /** Có khung `name` cho gà màu `color` không (thiếu thì `fallback`). */
    function frame(color, name, fallback) {
        return HBArt.hasFrame('chick', HBArt.kc(color) + '_' + name) ? name : fallback;
    }

    // ------------------------------------------------------------------ hiệu ứng nhỏ (fx/anim)
    /** Sprite hiệu ứng afx rộng w (đổi khung bằng HBArt.frameTo: cùng nhóm, cỡ ảnh khác nhau -> phóng theo ảnh). */
    function fxs(name, w) {
        var it = HBArt.info('afx', name), s = HBArt.spriteW('afx', name, w);
        s._ag = 'afx'; s._an = name;
        if (!it) s._missing = true;
        return s;
    }
    /** Chuỗi khung afx [tên...] x thời lượng [t...] tại (x, y) trong parent rồi tự gỡ (rộng w theo khung ĐẦU). */
    function fxSeq(parent, names, times, x, y, w, z) {
        if (!HBArt.has('afx', names[0])) return null;
        var s = fxs(names[0], w), acts = [], i;
        s.setPosition(x, y);
        parent.addChild(s, z || 9);
        for (i = 0; i < names.length; i++) {
            (function (n) { acts.push(fr(function () { HBArt.frameTo(s, n); })); })(names[i]);
            acts.push(cc.delayTime(times[i]));
        }
        acts.push(cc.removeSelf(true));
        s.runAction(cc.sequence(acts));
        return s;
    }
    /** Mảnh rơm / sao lẻ văng ra quanh (x, y). */
    function fling(parent, name, n, x, y, r, w, t, z) {
        if (!HBArt.has('afx', name)) return;
        for (var i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + rnd(-0.4, 0.4), d = r * rnd(0.6, 1), s = fxs(name, w * rnd(0.75, 1.1));
            s.setPosition(x, y);
            s.setRotation(rnd(-60, 60));
            parent.addChild(s, z || 9);
            s.runAction(cc.sequence(cc.spawn(cc.moveBy(t, cc.p(Math.cos(a) * d, Math.sin(a) * d * 0.7 + r * 0.25)).easing(cc.easeSineOut()),
                cc.rotateBy(t, rnd(-180, 180)), cc.sequence(cc.delayTime(t * 0.5), cc.fadeOut(t * 0.5))), cc.removeSelf(true)));
        }
    }

    // ------------------------------------------------------------------ gà đứng trên bàn
    /**
     * Dựng gà đứng: node ngoài (vị trí chân trong ô) > thân (thở / nhún / rung) > sprite khung anim (neo chân). Trả node ngoài,
     * có ._body, ._sp, ._base (khung nền: stand / doze), ._ov (khung tạm đang hiện + ._ot còn lại). GỌI startIdle SAU khi gắn cha.
     * w = bề ngang khung gà CŨ (296 px nguồn) hiển thị — giữ đúng cỡ gà đợt 1.
     */
    function makeChick(color, w) {
        var n = new cc.Node(), b = new cc.Node(), ks = w / CHICK_W, sp = HBArt.chickA(color, 'stand', ks);
        b.addChild(sp, 0);
        n.addChild(b, 0);
        n._body = b; n._sp = sp; n._base = 'stand'; n._ov = null; n._ot = 0;
        n._bt = rnd(P.blink.min * 0.3, P.blink.max);
        n._ft = rnd(P.fidget.min, P.fidget.max);
        n._dz = rnd(0, P.doze.spread);
        n._zt = rnd(0.3, P.doze.zEvery);
        n._color = color; n._kc = HBArt.ckc(color); n._w = w; n._ks = ks;
        return n;
    }
    function show(n, f) { HBArt.frameTo(n._sp, n._kc + '_' + f); }
    /** Khung tạm f trong t giây (tick trả về khung nền). */
    function flash(n, f, t) { n._ov = f; n._ot = t; show(n, f); }
    function startIdle(n) {
        var b = n._body, T = P.breathe.period + rnd(-P.breathe.jitter, P.breathe.jitter), a = P.breathe.amp;
        b.runAction(cc.sequence(cc.delayTime(Math.random() * T), cc.callFunc(function () {
            b.runAction(cc.repeatForever(cc.sequence(sine(cc.scaleTo(T / 2, 1 - a * 0.3, 1 + a)), sine(cc.scaleTo(T / 2, 1, 1)))));
        })));
    }
    /**
     * Mỗi khung: chớp / nghiêng đầu / nhún theo hẹn ngẫu nhiên; `think` (giây đứng yên của người chơi) >= 8 s thì gà ngủ gật
     * lần lượt (lệch ._dz) + bong bóng z (tối đa zMax cái cùng lúc); có thao tác (think về 0) thì thức. list = mảng gà (null bỏ qua).
     */
    function tick(list, dt, C, think) {
        var D = P.doze, sleepy = think !== undefined && think >= D.after, i, n;
        for (i = 0; i < list.length; i++) {
            n = list[i];
            if (!n || !n._sp) continue;
            var want = sleepy && think >= D.after + n._dz ? 'doze' : 'stand';
            if (want !== n._base) { n._base = want; if (!n._ov) show(n, want); }
            if (n._ov) {
                n._ot -= dt;
                if (n._ot <= 0) { n._ov = null; show(n, n._base); }
            }
            if (n._base === 'doze') {
                n._zt -= dt;
                if (n._zt <= 0) { n._zt = D.zEvery + rnd(0, 1.2); if (_zAlive < D.zMax) zBubble(n, C); }
                continue;
            }
            n._bt -= dt;
            if (n._bt <= 0) {
                n._bt = rnd(P.blink.min, P.blink.max);
                if (!n._ov) flash(n, 'blink', P.blink.dur);
            }
            n._ft -= dt;
            if (n._ft <= 0) { n._ft = rnd(P.fidget.min, P.fidget.max); fidget(n, C); }
        }
    }
    function fidget(n, C) {
        var b = n._body, F = P.fidget;
        if (n._ov) return;
        if (Math.random() < F.pTilt) { flash(n, 'tilt', F.tilt); return; }
        if (b.getNumberOfRunningActions && b.getNumberOfRunningActions() > 1) return;     // đang rung / nhún thì thôi
        b.runAction(cc.jumpBy(F.dur, cc.p(0, 0), F.hop * C, Math.random() < 0.4 ? 2 : 1));
    }
    function zBubble(n, C) {
        if (!HBArt.has('afx', 'z_bubble')) return;
        var D = P.doze, o = HBArt.bboxOff(n._sp), z = fxs('z_bubble', C * D.zW), k = z._sx || 1, dy = D.zDy * C / 108;
        z.setPosition(o.x + o.w * 0.32, o.y + o.h * 0.42);
        z.setScale(k * 0.5);
        z.setOpacity(0);
        n.addChild(z, 5);
        _zAlive++;
        z.runAction(cc.sequence(cc.spawn(cc.moveBy(D.zT, cc.p(dy * 0.35, dy)).easing(cc.easeSineOut()), cc.scaleTo(D.zT, k),
            cc.sequence(cc.fadeIn(D.zT * 0.25), cc.delayTime(D.zT * 0.35), cc.fadeOut(D.zT * 0.4))),
            cc.callFunc(function () { _zAlive = Math.max(0, _zAlive - 1); }), cc.removeSelf(true)));
    }
    /** Gà cản đường khay: khung surprise 0,35 s + rung ngang ±4 px x 3 + giọt mồ hôi cạnh đầu. */
    function surprised(n, C) {
        if (!n || !n._body || n._shakeT > Date.now()) return;
        var S = P.surprise, b = n._body, dx = S.dx * C / 108, q = S.t / (S.n * 4), acts = [], i;
        n._shakeT = Date.now() + S.cool * 1000;
        n._base = 'stand';
        flash(n, 'surprise', S.t);
        for (i = 0; i < S.n; i++) {
            acts.push(cc.moveBy(q, cc.p(dx, 0)));
            acts.push(cc.moveBy(q * 2, cc.p(-dx * 2, 0)));
            acts.push(cc.moveBy(q, cc.p(dx, 0)));
        }
        b.runAction(cc.sequence(acts));
        if (HBArt.has('afx', 'sweat_drop')) {
            var W = P.sweat, o = HBArt.bboxOff(n._sp), s = fxs('sweat_drop', C * W.w), k = s._sx || 1;
            s.setPosition(o.x + o.w * 0.42, o.y + o.h * 0.3);
            s.setScale(0.01);
            n.addChild(s, 6);
            s.runAction(cc.sequence(cc.scaleTo(W.pop, k).easing(cc.easeBackOut()), cc.delayTime(W.hold),
                cc.spawn(cc.moveBy(0.25, cc.p(0, -W.fall * C / 108)), cc.fadeOut(0.25)), cc.removeSelf(true)));
        }
    }

    // ------------------------------------------------------------------ gà nhảy vào khay
    /**
     * `ch` = gà khung anim (HBArt.chickA, neo chân) ĐÃ gắn cha, đứng ở điểm xuất phát. Chuỗi kit: crouch -> jump -> air (cung
     * parabol tới `to` = điểm CHÂN lúc ngồi, phóng 1,05 rồi về cỡ ngồi ksSeat, swoosh sau lưng) -> seat (nhún 1,1 -> 1) ->
     * seat_flap -> seat. Lông bung lúc bật; bụi rơm 1 -> 2 -> 3 + rơm văng tại `dust` (toạ độ cha, rộng dw) lúc đáp.
     * cb() lúc ĐÁP. Trả thời gian tới lúc đáp.
     */
    function hopInto(ch, to, fly, C, ksSeat, dust, dw, cb) {
        var H = P.hop, g = ch._ag || 'chick', m = HBArt.animMeta(g), k0 = ch._sx || 1, par = ch.getParent(), kc = ch._kc;
        var k1 = m ? ksSeat * (g === 'duck' ? HBArt.DUCK_K : 1) / m.scale : k0;
        var x0 = ch.getPositionX(), y0 = ch.getPositionY(), dir = to.x >= x0 ? 1 : -1;
        function f(n) { return fr(function () { HBArt.frameTo(ch, kc + '_' + n); }); }
        ch.runAction(cc.sequence(
            f('crouch'), cc.delayTime(H.crouch),
            f('jump'), fr(function () {
                var o = HBArt.bboxOff(ch);
                var pf = fxSeq(par, ['feather_puff'], [P.puff.t], x0 + o.x, y0 + o.y * 0.6, C * P.puff.w * P.puff.from, 7);
                if (pf) { var kp = pf._sx || 1; pf.runAction(cc.spawn(cc.scaleTo(P.puff.t, kp * P.puff.to / P.puff.from), cc.fadeOut(P.puff.t))); }
            }), cc.delayTime(H.jump),
            f('air'), fr(function () {
                if (!HBArt.has('afx', 'swoosh')) return;
                // vệt gió ở điểm bật, hướng theo chiều bay (gà bay đi để lại vệt) rồi mờ
                var sw = fxs('swoosh', C * P.swoosh.w), ks = sw._sx || 1, o = HBArt.bboxOff(ch);
                sw.setPosition(x0 + o.x - dir * C * 0.2, y0 + o.y);
                sw.setScale(dir * ks, ks);
                par.addChild(sw, 6);
                sw.runAction(cc.sequence(cc.delayTime(P.swoosh.t * 0.4), cc.fadeOut(P.swoosh.t * 0.6), cc.removeSelf(true)));
            }),
            cc.spawn(cc.jumpTo(fly, to, H.h * C, 1),
                     cc.sequence(cc.scaleTo(fly * 0.4, k0 * H.k), cc.scaleTo(fly * 0.6, k1)),
                     cc.sequence(cc.rotateTo(fly * 0.5, dir * H.rot), cc.rotateTo(fly * 0.5, 0))),
            fr(function () {
                HBArt.frameTo(ch, kc + '_seat');
                ch.setScale(k1 * H.squash, k1 / H.squash);
                ch._sx = ch._sy = k1;
                if (dust) {
                    fxSeq(par, ['dust_ring_1', 'dust_ring_2', 'dust_ring_3'], P.dust.t, dust.x, dust.y, dw * P.dust.w * 185 / 355, 1);
                    fling(par, 'straw_bit', P.straw.n[0] + Math.floor(Math.random() * (P.straw.n[1] - P.straw.n[0] + 1)), dust.x, dust.y,
                          C * P.straw.r, C * P.straw.w, P.straw.t, 9);
                }
                if (cb) cb();
            }),
            cc.scaleTo(H.land, k1, k1).easing(cc.easeBackOut()),
            f('seat_flap'), cc.delayTime(H.flap), f('seat')));
        return H.crouch + H.jump + fly;
    }
    /** (giữ tên cũ) gà vừa ngồi: lông bay nhẹ. Khung thật đã nhún + vỗ cánh trong hopInto. */
    function land(seat, parent, x, y, color, C) {
        HBFx.burst(parent, x, y, { n: 2, names: ['sparkle'], r: C * 0.45, size: C * 0.18, z: 9 });
    }

    // ------------------------------------------------------------------ khay đầy
    /** Khay đầy: cả khay nảy, gà ngồi trong khay vỗ cánh + nhún đồng loạt, sao bung (star_pop 1 -> 3 + sao lẻ). Trả thời gian. */
    function trayFull(t, layer, cx, cy, C) {
        var T = P.trayFull, S = P.starPop, n = t.node, i;
        n.runAction(cc.sequence(cc.scaleTo(T.t, T.k).easing(cc.easeSineOut()), cc.scaleTo(T.t, 1).easing(cc.easeBackOut())));
        for (i = 0; i < (t.seats || []).length; i++) {
            var s = t.seats[i];
            if (!s || !s.getParent()) continue;
            s.stopAllActions();
            s.setRotation(0);
            if (s._sx) s.setScale(s._sx, s._sy);
            if (s._nest) {
                // v8 gà nằm TRONG ổ (HBBoard.nestPose): giữ dáng nằm, chỉ nhún nhẹ trong ổ + cười (khung happy) rồi về khung nằm
                var ne = s._nest, fn = (s._kc || 'yellow') + '_' + HBBoard.NEST.frame;
                s.setPosition(ne.x, ne.y);
                if (s._kc) HBArt.frameTo(s, s._kc + '_happy');
                (function (q, f) {
                    q.runAction(cc.sequence(cc.delayTime(0.02 * (i % 3)), cc.jumpBy(T.t * 2.2, cc.p(0, 0), ne.hole.h * HBBoard.NEST.bob * 2, 1),
                        fr(function () { HBArt.frameTo(q, f); })));
                })(s, fn);
                continue;
            }
            if (s._kc) HBArt.frameTo(s, s._kc + '_seat_flap');
            (function (q) {
                q.runAction(cc.sequence(cc.delayTime(0.02 * (i % 3)), cc.jumpBy(T.t * 2.2, cc.p(0, 0), T.hop * C, 1),
                    fr(function () { if (q._kc) HBArt.frameTo(q, q._kc + '_seat'); })));
            })(s);
        }
        if (HBArt.has('afx', 'star_pop_1')) {
            fxSeq(layer, ['star_pop_1', 'star_pop_2', 'star_pop_3'], S.t, cx, cy, C * S.w * 151 / 262, 72);
            fling(layer, 'star_pop_single', S.n[0] + Math.floor(Math.random() * (S.n[1] - S.n[0] + 1)), cx, cy, C * S.r, C * S.single, 0.5, 72);
        } else HBFx.burst(layer, cx, cy, { n: 7, names: ['star_tiny', 'sparkle'], r: C * 1.2, size: C * 0.3, z: 72 });
        return T.t * 2.2;
    }

    // ------------------------------------------------------------------ chuồng: gà kế tiếp ló lên
    function peekUp(s) {
        var sx = s._sx || s.getScaleX(), sy = s._sy || s.getScaleY(), K = P.peek;
        s.setScale(sx, sy * K.from);
        s.runAction(cc.sequence(cc.scaleTo(K.t, sx * 0.96, sy * K.over).easing(cc.easeSineOut()), cc.scaleTo(K.t * 0.7, sx, sy).easing(cc.easeBackOut())));
    }

    // ------------------------------------------------------------------ gà mẹ / nhân vật popup
    /** Nhân vật trong popup bung vào 0,6 -> 1,05 -> 1 (gọi sau khi gắn; node có ._sx/_sy từ HBArt). */
    function popIn(n, delay) {
        var sx = n._sx || n.getScaleX(), sy = n._sy || n.getScaleY(), K = P.popIn;
        n._noStagger = true;
        n.setScale(sx * K.from, sy * K.from);
        // ẩn tới lượt (anh 24/11: không đứng nhỏ chờ - HBFx.waitShow)
        n.runAction(cc.sequence(cc.delayTime(delay || 0.12), HBFx.waitShow(n), cc.scaleTo(K.t1, sx * K.over, sy * K.over).easing(cc.easeSineOut()),
                                cc.scaleTo(K.t2, sx, sy).easing(cc.easeSineInOut())));
    }
    function henF(n, f) { return fr(function () { if (n._ag === 'hen') HBArt.frameTo(n, f); }); }
    /**
     * Gà mẹ đứng yên (sau popIn). Dáng thở (breathe_in / idle): khung breathe_in <-> breathe_out 0,6 s, cứ 3 nhịp gật đầu (nod
     * 0,4 s). Dáng khác (ôm khay / lo / vẫy / chỉ...): thở scaleY 1 <-> 1,02 + nhấp nhô nhẹ.
     */
    function henIdle(n, delay) {
        var H = P.hen, sx = n._sx || 1, sy = n._sy || 1, y = n.getPositionY();
        var breath = (n._an === 'breathe_in' || n._an === 'breathe_out' || n._an === 'idle' || n._an === 'nod') &&
                     HBArt.hasFrame('hen', 'breathe_out');
        n.runAction(cc.sequence(cc.delayTime(delay || 0.5), cc.callFunc(function () {
            if (breath) {
                var a = [], i;
                for (i = 0; i < H.nodEvery; i++) { a.push(henF(n, 'breathe_in'), cc.delayTime(H.breathe), henF(n, 'breathe_out'), cc.delayTime(H.breathe)); }
                a.push(henF(n, 'nod'), cc.delayTime(H.nod));
                n.runAction(cc.repeatForever(cc.sequence(a)));
            } else {
                n.runAction(cc.repeatForever(cc.sequence(sine(cc.scaleTo(H.t / 2, sx, sy * (1 + H.amp))), sine(cc.scaleTo(H.t / 2, sx, sy)))));
            }
            n.runAction(cc.repeatForever(cc.sequence(sine(cc.moveTo(H.t, cc.p(n.getPositionX(), y + H.bob))), sine(cc.moveTo(H.t, cc.p(n.getPositionX(), y))))));
        })));
    }
    /**
     * Gà mẹ mừng: có khung cánh (wings_mid / wings_up / clap) thì chạy chuỗi kit rồi về idle (khung breathe_in); dáng ôm khay
     * (popup thắng) thì nhảy 2 nhịp rồi thở.
     */
    function henCheer(n, delay) {
        var K = P.cheer, hold = n._an === 'hug_tray' || n._an === 'hug_chest' || !HBArt.hasFrame('hen', 'wings_up');
        if (hold) {
            n.runAction(cc.sequence(cc.delayTime(delay || 0.4), cc.jumpBy(K.t * 2, cc.p(0, 0), K.hop, 2), cc.callFunc(function () { henIdle(n, 0); })));
            return;
        }
        var a = [cc.delayTime(delay || 0.4)], i;
        for (i = 0; i < K.n; i++) a.push(henF(n, 'wings_mid'), cc.delayTime(K.mid), henF(n, 'wings_up'), cc.delayTime(K.up));
        for (i = 0; i < K.clapN; i++) a.push(henF(n, 'clap'), cc.delayTime(K.clap), henF(n, 'breathe_in'), cc.delayTime(K.clap));
        a.push(cc.callFunc(function () { n._an = 'breathe_in'; henIdle(n, 0); }));
        n.runAction(cc.sequence(a));
    }
    /** Gà mẹ cầm cờ (sự kiện): flag_a <-> flag_b 0,18 s + lắc ±6°. */
    function henFlag(n) {
        n.runAction(cc.repeatForever(cc.sequence(henF(n, 'flag_a'), cc.delayTime(0.18), henF(n, 'flag_b'), cc.delayTime(0.18))));
        n.runAction(cc.repeatForever(cc.sequence(sine(cc.rotateTo(0.36, 3)), sine(cc.rotateTo(0.36, -3)))));
    }

    // ------------------------------------------------------------------ cáo màn khó
    /**
     * Cáo (khung anim 'fox', v = 'red' | 'night') trượt từ cạnh vào tới (x, y) (chân): walk_a <-> walk_b 0,16 s trong 0,8 s ->
     * vẫy đuôi lặp; frown(fox) khi chữ HARD hiện. Trả node.
     */
    function foxIn(parent, v, x, y, ks, fromX, z) {
        var F = P.fox, f = HBArt.actor('fox', v + '_walk_a', ks), walk = [], i;
        f.setPosition(fromX, y);
        parent.addChild(f, z || 5);
        f._v = v;
        var n = Math.max(1, Math.round(F.slide / (F.walk * 2)));
        for (i = 0; i < n; i++) walk.push(foxF(f, 'walk_a'), cc.delayTime(F.walk), foxF(f, 'walk_b'), cc.delayTime(F.walk));
        f.runAction(cc.sequence(cc.spawn(cc.moveTo(F.slide, cc.p(x, y)).easing(cc.easeSineOut()), cc.sequence(walk)),
            cc.callFunc(function () { foxWag(f); })));
        return f;
    }
    function foxF(f, n) { return fr(function () { HBArt.frameTo(f, f._v + '_' + n); }); }
    function foxWag(f) {
        var F = P.fox;
        f.stopActionByTag(77);
        var a = cc.repeatForever(cc.sequence(foxF(f, 'cross_tail_l'), cc.delayTime(F.tail), foxF(f, 'cross_tail_r'), cc.delayTime(F.tail)));
        a.setTag(77);
        f.runAction(a);
    }
    function foxFrown(f) {
        var F = P.fox;
        f.stopActionByTag(77);
        f.runAction(cc.sequence(foxF(f, 'frown'), cc.delayTime(F.frown), cc.callFunc(function () { foxWag(f); })));
    }

    // ------------------------------------------------------------------ cast sảnh (lobby/cast)
    /**
     * Động cho cast sảnh tách lớp: gà mẹ thở scaleY (neo chân), gà con nhún lệch pha 0,2 s, gà vàng nâng giỏ (nhún cao hơn), gà
     * ngọc lắc bình ±5°. items = [{n: node, k: tên cast}] (node neo CHÂN, đã gắn cha).
     */
    function castIdle(items) {
        var C = P.cast, i, ph = 0;
        for (i = 0; i < items.length; i++) {
            var it = items[i], n = it.n, sx = n._sx || 1, sy = n._sy || 1, k = it.k;
            if (k.indexOf('egg_tray') >= 0) continue;
            if (k === 'cast_hen') {
                n.runAction(cc.repeatForever(cc.sequence(sine(cc.scaleTo(C.henT / 2, sx, sy * (1 + C.henAmp))), sine(cc.scaleTo(C.henT / 2, sx, sy)))));
                continue;
            }
            (function (n, sx, sy, d, k) {
                var a = k.indexOf('basket') >= 0 ? C.bob * 1.6 : C.bob;
                n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
                    n.runAction(cc.repeatForever(cc.sequence(sine(cc.scaleTo(C.bobT / 2, sx * (1 + a * 0.4), sy * (1 - a))),
                        sine(cc.scaleTo(C.bobT / 2, sx * (1 - a * 0.2), sy * (1 + a))), sine(cc.scaleTo(C.bobT / 2, sx, sy)))));
                    if (k.indexOf('_can') >= 0) n.runAction(cc.repeatForever(cc.sequence(sine(cc.rotateTo(C.rotT, C.rot)), sine(cc.rotateTo(C.rotT, -C.rot)))));
                    if (k.indexOf('basket') >= 0) n.runAction(cc.repeatForever(cc.sequence(sine(cc.moveBy(C.bobT * 0.75, cc.p(0, C.lift))), sine(cc.moveBy(C.bobT * 0.75, cc.p(0, -C.lift))))));
                })));
            })(n, sx, sy, ph, k);
            ph += C.phase;
        }
    }

    // ------------------------------------------------------------------ nút LEVEL: thở + vệt sáng trong hình nút
    function breatheBtn(n) {
        var B = P.btn, sx = n._sx || 1, sy = n._sy || 1;
        n.runAction(cc.repeatForever(cc.sequence(sine(cc.scaleTo(B.t, sx * (1 + B.amp), sy * (1 + B.amp * 0.6))), sine(cc.scaleTo(B.t, sx, sy)))));
    }
    /**
     * Vệt sáng xiên lướt qua ảnh nút (g, name) đã dựng thành `btn` (spriteW hoặc nine 9-slice, neo giữa, cùng cha `parent`):
     * N hàng x 7 cột mảnh CỦA CHÍNH ảnh nút (setTextureRect, cộng sáng additive) -> chỉ sáng trên mặt nút, không loé ra
     * ngoài viền (luật vet-sang-nut-trong-hinh-nut, cách của Spades fx.shine). 9-slice: mỗi mảnh ánh xạ ngược điểm hiển thị
     * -> điểm ảnh theo lề giữ nguyên / thân giãn như Scale9Sprite. Lặp mỗi `every` s. Ảnh trong atlas: cộng gốc ô (rectOf).
     */
    function shine(parent, g, name, btn, z, every) {
        var it = HBArt.info(g, name), p = HBArt.path(g, name);
        if (!it || !p || !btn) return null;
        var TW = it.w, TH = it.h, W, H, k, ins = btn._ins;
        if (btn._nineK && ins) { k = btn._nineK; W = btn._cw; H = btn._ch; }
        else { k = btn._sx || 1; W = TW * k; H = TH * (btn._sy || k); ins = null; }
        // điểm hiển thị (gốc trên-trái, px) -> điểm ảnh
        function mapX(d) {
            if (!ins) return d / k;
            var l = ins[0] * k, r = ins[2] * k;
            if (d <= l) return d / k;
            if (d >= W - r) return TW - (W - d) / k;
            return ins[0] + (d - l) * (TW - ins[0] - ins[2]) / Math.max(1, W - l - r);
        }
        function mapY(d) {
            if (!ins) return d / (btn._sy || k);
            var t = ins[1] * k, b = ins[3] * k;
            if (d <= t) return d / k;
            if (d >= H - b) return TH - (H - d) / k;
            return ins[1] + (d - t) * (TH - ins[1] - ins[3]) / Math.max(1, H - t - b);
        }
        var N = 18, PROF = [0.12, 0.35, 0.7, 1, 0.7, 0.35, 0.12], C = PROF.length, bw = W * 0.09, cw = bw / C, sl = Math.tan(24 * Math.PI / 180);
        var sh = H / N, x0 = -W / 2 - bw / 2 - H * sl, dx = W + bw + H * sl, i, c, cells = [];
        var host = new cc.Node();
        host.setPosition(btn.getPositionX(), btn.getPositionY());
        parent.addChild(host, z);
        for (i = 0; i < N; i++) {
            for (c = 0; c < C; c++) {
                var sp = new cc.Sprite(p, HBArt.rectOf(g, name, 0, 0, 1, 1));
                sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                sp.setColor(cc.color(255, 250, 225));
                sp.setOpacity(Math.round(150 * PROF[c]));
                sp.setVisible(false);
                host.addChild(sp);
                cells.push(sp);
            }
        }
        function put(e) {
            var bx = x0 + dx * e, n = 0, r, q;
            for (r = 0; r < N; r++) {
                var ytop = H - (r + 1) * sh, ty0 = mapY(ytop), ty1 = mapY(ytop + sh), xs = bx + (r + 0.5) * sh * sl;
                for (q = 0; q < C; q++, n++) {
                    var cp = cells[n], xl = Math.max(-W / 2, xs + (q - C / 2) * cw), xr = Math.min(W / 2, xs + (q + 1 - C / 2) * cw);
                    if (xr - xl < 0.05) { cp.setVisible(false); continue; }
                    var tx0 = mapX(xl + W / 2), tx1 = mapX(xr + W / 2);
                    if (tx1 - tx0 < 0.05 || ty1 - ty0 < 0.05) { cp.setVisible(false); continue; }
                    cp.setTextureRect(HBArt.rectOf(g, name, tx0, ty0, tx1 - tx0, ty1 - ty0));
                    cp.setScale((xr - xl) / (tx1 - tx0), sh / (ty1 - ty0));
                    cp.setPosition((xl + xr) / 2, -H / 2 + r * sh + sh / 2);
                    cp.setVisible(true);
                }
            }
        }
        var tt = -1, T = P.btn.shineT, gap = every || P.btn.shine;
        host._put = put;
        host.schedule(function (dt) {
            tt += dt;
            if (tt < 0) return;
            if (tt > T) {
                for (var j = 0; j < cells.length; j++) cells[j].setVisible(false);
                if (tt > T + gap) tt = 0;
                return;
            }
            var u = tt / T;
            put((1 - Math.cos(Math.PI * u)) / 2);
        }, 0);
        return host;
    }

    /** Mặt HUD (Journey, đợt sau): 0 bình thường, 1 lim dim, 2 ngủ theo giây đứng yên. */
    function face(think) { return think >= P.face.sleep ? 2 : (think >= P.face.sleepy ? 1 : 0); }

    // ==================================================================================================================
    // CẢM GIÁC THU GÀ (nhánh hopbox-feel 23/11 - anh: "kéo tới đâu thu tới đó, nhanh gọn và ấn tượng")
    // ==================================================================================================================
    /**
     * Gốc (MvpLevelViewBinder const): bé bay 0,2 s, máy nhả 0,2 s + rơi >= 0,18 s, bé cuối 0,34 s + giữ 0,14 s, hố biến mất 0,22 s,
     * máy nhả con kế >= 0,5 s; gốc CHỐT KHAY về lưới lúc nuốt (SnapMoveGroupPieceViewsToGridForConsume RVA 0x026E2184) và rung mỗi
     * lần nuốt khi kéo (ShouldPlayConsumeVibration = NormalMove). Bản cũ của mình: gà gắn vào khay NGAY lúc lõi chốt bước (khay mới
     * tới nửa ô) -> trượt theo khay 0,16 s (crouch + jump) rồi bay 0,2 s; khay đầy đứng khựng giữa đường ~1,27 s.
     *
     * Bản này (số TỰ CHỌN, nhanh + đã hơn gốc):
     *  - Lõi đi trước, hình đuổi theo: sự kiện 'eat' -> gà trên bàn nén (crouch) tại chỗ, CHỜ tới khi miệng ngăn của khay (ô khay
     *    lx/ly nuốt nó) cách tâm gà <= `arrive` ô trên MÀN HÌNH (HBDrag chốt bước ở 0,75 ô nên thường là ngay khung nuốt), khay đã đi
     *    tiếp / lùi (px đổi) hoặc quá `maxWait` -> bật. Khay ở xa (booster, chuồng) -> bật ngay.
     *  - Nhảy tự tính mỗi khung (không action): toạ độ TRONG khay = điểm xuất phát (cố định trên bàn) đổi hệ theo vị trí khay hiện
     *    tại -> gà rời chỗ đứng đúng chỗ, đuổi theo ngăn đang chạy, đáp đúng tư thế ngồi. Nén -> giãn -> cung thấp -> đáp nén + nảy.
     *  - Ngăn: ô khay vừa nuốt nếu trống, không thì ngăn trống gần nhất (gà rơi xuống ngay ngăn dưới nó).
     *  - Nhiều con cùng khung (1 bước nuốt nhiều) bật so le `stagger` (gợn sóng, chồng nhau, không xếp hàng chờ).
     *  - Mỗi con đáp: bụi rơm + sao (hồ sprite HBFx.pool, không tạo node), ổ nảy, "pop" cao dần theo chuỗi (`semi`), rung nhẹ (nếu
     *    bật), số trên khay đếm lùi lúc đáp; chuỗi dài: chữ khen. Khay đầy: chờ con cuối đáp -> loé + sao + khay bay đi `full*`.
     * Dáng CUỐI của gà trong ổ do lớp bố cục quyết: HBBoard.nestPose(board, tray, k, ch, e) -> {x, y, sx, sy, frame, z, apply?}
     * (toạ độ trong khay; frame = tên trạng thái 'seat'...; apply(ch) gọi sau khi đáp, vd gắn mép ổ che nửa dưới). Chưa có thì
     * dùng nestDefault (tư thế ngồi cũ). API cho HBBoard: eat(board, e), tick(board, dt) [sau khi đặt vị trí khay], trayDone(board,
     * t, e), inFlight(t, inner). Harness: HBAnim.trace = function (kind 'eat' | 'start' | 'land', hop) (tools/hopbox_ui/feel-test.js).
     */
    var FEEL = {
        arrive: 0.25,        // ô: miệng ngăn cách tâm gà <= 0,25 ô -> bật (HBDrag chốt bước ở 0,7501 ô = đúng mốc này)
        maxWait: 0.12,       // s: khay dừng giữa chừng (giữ ngón trước mốc) -> vẫn bật sau 0,12 s, quãng còn lại gà tự nhảy
        near: 1.3,           // ô: khay xa hơn lúc nuốt (booster) -> bật ngay
        hopT: [0.13, 0.2],   // s: thời lượng nhảy theo quãng 0 -> 2,5 ô (gốc 0,2 / con cuối 0,34 + giữ 0,14)
        farT: [0.24, 0.36],  // s: quãng xa (booster hút từ xa; gốc nam châm 0,38)
        coopT: 0.2,          // s: từ cửa chuồng vào ngăn
        arc: 0.34, arcK: 0.14, farArc: 0.8,   // ô: cung thấp = 0,34 + 0,14 x quãng; quãng xa cung cao hơn
        crouch: 0.16,        // phần đầu cú nhảy nén lấy đà (theo thời lượng)
        sq: 0.16, st: 0.15,  // nén lấy đà / giãn lúc bật (tỉ lệ)
        land: [1.24, 0.78, 0.05, 0.08, 0.06], // đáp: nén x/y rồi nảy (3 nhịp giây)
        stagger: 0.03, staggerMax: 0.15,      // s: so le các con bật cùng khung (8 con: gợn sóng 0,15 s)
        coopGap: 0.16,       // s: chuồng nhả con kế (gốc 0,5 s - CardBoxQueueAdvanceMinDurationSeconds)
        comboWin: 0.75,      // s: đáp trong khoảng này sau con trước = cùng chuỗi
        semi: [0, 2, 4, 5, 7, 9, 11, 12],     // nửa cung tiếng "pop" theo chuỗi (giữ ở 12 = một quãng tám)
        praiseAt: [6, 10, 15], praiseFrom: 2, // chuỗi 6 / 10 / 15 con: Good / Great / Amazing (màn >= 2)
        vib: 12, vibGap: 0.07,                // ms rung mỗi con đáp (chỉ khi bật rung), cách >= 0,07 s
        cupK: 1.14,          // ổ nảy khi gà đáp
        fullHold: 0.04, fullPunch: 0.08, fullFly: 0.22, fullK: 1.08,   // khay đầy: chờ / phồng / bay đi
        winWait: 0.9,        // s: thắng -> popup (đủ cho con cuối bật + đáp + khay bay; gốc ~1,13 s)
        poolLow: 44, poolHigh: 30
    };
    var API = null;

    function feelState(b) {
        var F = b._fl;
        if (F) return F;
        F = b._fl = { hops: [], t: 0, combo: 0, lastLand: -9, lastVib: -9, warm: 0, low: null, high: null, tool: null, toolEnd: 0, pops: [] };
        // hồ sprite: lớp thấp (z 29: trên khay 10 / 25, dưới gà đứng 30+) cho bụi lúc đáp; lớp cao (z 75) cho khay đầy
        var lo = new cc.Node(), hi = new cc.Node();
        b.layer.addChild(lo, 29);
        b.layer.addChild(hi, 75);
        F.low = HBFx.pool(lo, FEEL.poolLow);
        F.high = HBFx.pool(hi, FEEL.poolHigh);
        // hồ booster (z 70: trên chuồng 60, dưới gà bay 71 / kẹp 72 / nam châm 73): vệt sáng, tia, vòng từ trường
        var tl = new cc.Node();
        b.layer.addChild(tl, 70);
        F.tool = HBFx.pool(tl, 56);
        return F;
    }
    /** Số gà ĐÃ nuốt nhưng CHƯA đáp của khay t (lớp trong / ngoài) - số trên khay đếm lùi lúc đáp. */
    function inFlight(t, inner) { return t && t.fly ? (inner ? t.fly[1] : t.fly[0]) : 0; }

    /** Ngăn cho gà: ô khay (lx, ly) nếu trống, không thì ngăn trống gần nhất; đầy hết (Shrinker 1 ô) thì ngăn ít gà nhất. */
    function pickCup(t, inner, lx, ly, cells) {
        var occ = inner ? (t.iocc || (t.iocc = [])) : (t.occ || (t.occ = [])), n = t.cups.length, k, best = 0, bd = 1e18, c, d;
        for (k = 0; k < n; k++) {
            c = cells && cells.length === n ? cells[k] : null;
            d = c ? (c[0] - lx) * (c[0] - lx) + (c[1] - ly) * (c[1] - ly) : k;
            d += (occ[k] | 0) * 1e6;
            if (d < bd) { bd = d; best = k; }
        }
        occ[best] = (occ[best] | 0) + 1;
        return best;
    }

    /** Tư thế ngồi mặc định (= bản cũ: tâm hộp alpha khung seat ở (cup.x, cup.y + 0,05 ngăn), cỡ 1,06 ngăn / 250 px nguồn). */
    function nestDefault(b, t, k, ch, e) {
        var cup = t.cups[k], m = HBArt.animMeta(ch._ag || 'chick'), ks = cup.w * 1.06 / 250;
        var k1 = m ? ks * (ch._ag === 'duck' ? HBArt.DUCK_K : 1) / m.scale : (ch._sx || 1);
        var so = HBArt.bboxOff(ch, ch._ag, ch._kc + '_seat'), rk = k1 / (ch._sx || 1);
        return { x: cup.x - so.x * rk, y: cup.y + cup.h * 0.05 - so.y * rk, sx: k1, sy: k1, frame: 'seat', z: e && e.inner ? 3 : 2 };
    }
    /**
     * Tư thế đáp (toạ độ TRONG khay): lớp UI có HBBoard.nestGeom / nestPose (v8, gà nằm TRONG ổ thò đầu) thì gà bay tới chỗ nghỉ
     * + NEST.sink x cao lỗ với cỡ nghỉ (như _onEat v8), đáp thì HBBoard.nestPose(ch, hole) chuyển gà vào clip khuôn lỗ và chui
     * xuống ổ. Lỗ: ngăn k (t.cups[k]) hoặc lót lớp trong (_linerHole). Không có thì nestDefault (ngồi giỏ cũ).
     */
    function nestPose(b, t, k, ch, e) {
        if (typeof HBBoard !== 'undefined' && HBBoard.nestGeom && HBBoard.nestPose && HBBoard.NEST) {
            var hole = e && e.inner && b._linerHole ? b._linerHole(t, k) : t.cups[k], N = HBBoard.NEST;
            var gm = HBBoard.nestGeom(ch, hole);
            return { x: gm.x, y: gm.y + N.sink * hole.h, sx: gm.s, sy: gm.s, frame: N.frame, z: e && e.inner ? 3 : 2, hole: hole };
        }
        return nestDefault(b, t, k, ch, e);
    }

    /**
     * Sự kiện lõi 'eat' (HBBoard._onEat gọi): ghi ngăn, đếm, gà trên bàn nén lấy đà và CHỜ khay tới (tick bật); gà từ chuồng bật ngay
     * (+ hẹn chuồng nhả con kế sau coopGap). Lõi đã cập nhật; mọi thứ ở đây chỉ là hình.
     */
    function eat(b, e) {
        var F = feelState(b), B = b.B, i = e.p, t = b.trays[i], C = b.C;
        if (!t || !t.cups || !t.cups.length) return;
        var inner = !!e.inner;
        if (inner) { t.ifill = (t.ifill | 0) + 1; t.ipend++; } else b.fill[i]++;
        var lx = e.lx !== undefined ? e.lx : e.x - B.px[i], ly = e.ly !== undefined ? e.ly : e.y - B.py[i];
        var h = { e: e, p: i, t: t, inner: inner, x: e.x, y: e.y, lx: lx, ly: ly, px0: e.x - lx, py0: e.y - ly, wait: 0, st: 0,
                  go: -1, duck: b.duckC >= 0 && e.c === b.duckC && !e.star };
        if (h.duck) t._ducks = (t._ducks | 0) + 1;              // vịt: chỉ tính khi khay vịt ĐẦY (trayFly)
        if (b._tool) { h.tool = b._tool; h.go = 1e9; b._tool.hops.push(h); }     // booster: useTool xếp lịch bật
        h.k = pickCup(t, inner, lx, ly, B.cells[i]);
        t.fly = t.fly || [0, 0];
        t.fly[inner ? 1 : 0]++;
        t._sync = 1;
        b._anim++;
        if (e.src === 0 && e.cat >= 0) {
            var cn = b.cats[e.cat];
            b.cats[e.cat] = null;
            h.cn = cn;
            if (b.evIdx && b.evIdx[e.cat]) { b.got.items++; h.item = true; }
            if (cn) {
                h.sx = cn.getPositionX(); h.sy = cn.getPositionY();
                var bd = cn._body;
                if (h.tool) {}                  // booster: dáng chờ do toolShow (ngạc nhiên, rung, nhấc về phía nam châm)
                else {
                    if (cn._sp) { cn._ov = 'crouch'; cn._ot = 1; show(cn, 'crouch'); }
                    if (bd) { bd.stopAllActions(); bd.setScale(1 + FEEL.sq * 0.6, 1 - FEEL.sq * 0.6); }
                }
            } else { h.sx = (e.x + 0.5) * C; h.sy = -(e.y + 1) * C + C * 0.08; }
            var dx = b.D.viewX(i) + lx - e.x, dy = b.D.viewY(i) + ly - e.y;
            h.near = Math.abs(dx) <= FEEL.near && Math.abs(dy) <= FEEL.near;
        } else {
            var co = b.coops && b.coops[e.d];
            // co.from: chân gà chờ trong hốc chuồng (HBBoard._makeCoop) - nhảy ra từ đúng chỗ gà đang đứng; silo: dưới tâm 0,15 cao
            if (co && co.from) { h.sx = co.from.x; h.sy = co.from.y; }
            else if (co) { h.sx = co.node.getPositionX(); h.sy = co.node.getPositionY() - (co.chh || C) * 0.15; }
            else { h.sx = (e.x + 0.5) * C; h.sy = -(e.y + 0.5) * C; }
            h.coop = true; h.near = false;
            if (!h.tool) coopOut(b, e.d);
        }
        F.hops.push(h);
        if (API.trace) API.trace('eat', h);
    }

    /**
     * Pinata (bé meta, sự kiện lõi 'pinata' {p, cat, x, y, lx, ly}; HBBoard._onPinata gọi): CÙNG đường nhảy gà thường - nén tại
     * chỗ, CHỜ miệng ngăn tới, cung thấp hopT (<= 0,2 s) vào ngăn TRỐNG gần ô nó đứng nhất (pickCup như gà, giữ chỗ tới khi
     * pinata rời ổ: b._pinLand nhả t.occ), đáp chui ổ (HBBoard.nestPose) + bụi + "pop" + pinata_collect. Không ghi fill / tiến độ.
     * Trước 26/11: ngăn = cups[fill % số ngăn] (không theo ô pinata, trùng ngăn gà) + jumpTo 0,45 s ngay lúc nuốt trong toạ độ
     * khay đang trượt (điểm xuất phát trôi theo khay) -> nhảy lệch ô / bay tới chỗ bất định (anh 26/11 màn 35).
     */
    function pinata(b, e) {
        var F = feelState(b), B = b.B, i = e.p, t = b.trays[i], C = b.C, cn = b.cats[e.cat];
        b.cats[e.cat] = null;
        if (!t || !t.cups || !t.cups.length || !cc.sys.isObjectValid(t.node)) {
            if (cn) { cn.stopAllActions(); cn.removeFromParent(true); }
            return false;
        }
        var inner = !!(B.innerActive && B.innerActive(i) && b._linerHole && t.liners && t.liners.length);
        var lx = e.lx !== undefined ? e.lx : e.x - B.px[i], ly = e.ly !== undefined ? e.ly : e.y - B.py[i];
        e.inner = inner;                                    // nestPose: lớp trong đang phủ -> ổ lót lớp trong
        var h = { e: e, p: i, t: t, inner: inner, pin: true, x: e.x, y: e.y, lx: lx, ly: ly, px0: e.x - lx, py0: e.y - ly,
                  wait: 0, st: 0, go: -1 };
        h.k = pickCup(t, inner, lx, ly, B.cells[i]);
        t.fly = t.fly || [0, 0];
        t.fly[inner ? 1 : 0]++;
        b._anim++;
        h.cn = cn;
        if (cn) {
            h.sx = cn.getPositionX(); h.sy = cn.getPositionY();
            var bd = cn._body;
            if (bd) { bd.stopAllActions(); bd.setScale(1 + FEEL.sq * 0.6, 1 - FEEL.sq * 0.6); }
            if (cn._stand && cn._happy) { cn._stand.setVisible(true); cn._happy.setVisible(false); }
        } else { h.sx = (e.x + 0.5) * C; h.sy = -(e.y + 1) * C + C * 0.08; }
        var dx = b.D.viewX(i) + lx - e.x, dy = b.D.viewY(i) + ly - e.y;
        h.near = Math.abs(dx) <= FEEL.near && Math.abs(dy) <= FEEL.near;
        F.hops.push(h);
        if (API.trace) API.trace('pinata', h);
        return true;
    }
    /** Pinata bay (ảnh pinata_happy): cùng bề ngang hộp alpha + neo chân như pinata đứng trên bàn (HBBoard._makePinata). */
    function pinSprite(C) {
        var nm = 'pinata_happy', it = HBArt.info('pinata', nm), bb = it && it.bbox;
        var s = HBArt.spriteW('pinata', nm, C * 0.82 * (bb ? it.w / (bb[2] - bb[0]) : 1));
        if (bb) s.setAnchorPoint(0.5, 1 - bb[3] / it.h);
        s._sg = 'pinata'; s._sn = nm;
        return s;
    }

    /** Gà ra khỏi chuồng d: gà ló cửa = chính con vừa ra -> ẩn ngay, 0,08 s sau _syncCoop dựng con kế; chuồng nghỉ coopGap. */
    function coopOut(b, d) {
        var co = b.coops && b.coops[d];
        if (co && co.peek) co.peek.setVisible(false);
        if (b._busy && d >= 0) b._busy[d] = Math.max(b._busy[d] || 0, Date.now() + FEEL.coopGap * 1000);
        HBSound.play('coop');
        b.runAction(cc.sequence(cc.delayTime(0.08), cc.callFunc(function () { if (b._syncCoop) b._syncCoop(d); })));
    }

    /**
     * Bật: gỡ gà đứng trên bàn, dựng gà khung anim ở đúng chỗ đứng cũ (nhảy thường: TRONG khay; booster: ở lớp bàn z 71, trên
     * chuồng / gà khác, hopLand dựng gà ngồi trong khay), tính tư thế đáp + thời lượng.
     */
    function hopStart(b, h, late) {
        var t = h.t, C = b.C, e = h.e;
        if (h.cn) {
            h.sx = h.cn.getPositionX(); h.sy = h.cn.getPositionY();     // nam châm đã nhấc gà lên lúc nạp
            if (h.item && b._flyItem) {
                var io = h.cn._item ? h.cn._item.getPosition() : cc.p(C * 0.2, C * 0.3);
                b._flyItem(cc.p(b.ox + h.sx + io.x, b.oy + h.sy + io.y));
            }
            h.cn.stopAllActions();
            h.cn.removeFromParent(true);
            h.cn = null;
        }
        if (h.coop && h.tool) coopOut(b, e.d);
        var k0 = C * 0.92 / CHICK_W, ch;
        if (h.pin) ch = pinSprite(C);
        else {
            ch = HBArt.chickA(e.c, h.mode === 'claw' ? 'stand' : (h.mode ? 'surprise' : 'crouch'), k0);
            ch._kc = HBArt.ckc(e.c);
        }
        var tx = t.node.getPositionX(), ty = t.node.getPositionY();
        // booster + gà từ chuồng: bay ở lớp bàn z 71 (TRƯỚC chuồng z 60 / gà khác), đáp thì dựng gà nằm trong khay
        if (h.mode || h.coop) { ch.setPosition(h.sx, h.sy); b.layer.addChild(ch, 71); h.fl = true; }
        else { ch.setPosition(h.sx - tx, h.sy - ty); t.node.addChild(ch, 8); }
        h.ch = ch; h.k0 = ch._sx || 1;
        h.pose = nestPose(b, t, h.k, ch, e);
        var dx = (h.pose.x - (h.sx - tx)) / C, dy = (h.pose.y - (h.sy - ty)) / C, dist = Math.sqrt(dx * dx + dy * dy);
        h.dir = dx >= 0 ? 1 : -1;
        if (h.mode === 'mag') { h.T = TOOL.mag.fly; h.fr = 'surprise'; }
        else if (h.mode === 'claw') { h.T = TOOL.claw.land; h.fr = 'stand'; }
        else if (h.coop) { h.T = FEEL.coopT; h.arc = (FEEL.arc + FEEL.arcK * dist) * C; }
        else if (!h.near) {
            h.T = FEEL.farT[0] + (FEEL.farT[1] - FEEL.farT[0]) * Math.min(1, dist / 5);
            h.arc = (FEEL.farArc + 0.08 * dist) * C;
        } else {
            h.T = FEEL.hopT[0] + (FEEL.hopT[1] - FEEL.hopT[0]) * Math.min(1, dist / 2.5);
            h.arc = (FEEL.arc + FEEL.arcK * Math.min(dist, 2.5)) * C;
        }
        h.el = late > 0 ? Math.min(late, h.T * 0.5) : 0;
        if (!h.mode) h.fr = 'crouch';
        h.st = 1;
        if (API.trace) API.trace('start', h);
    }
    function frameOf(h, f) { if (h.fr !== f) { h.fr = f; if (!h.pin) HBArt.frameTo(h.ch, h.ch._kc + '_' + f); } }

    /** Một khung bay: nén lấy đà tại chỗ -> bật giãn -> cung thấp đuổi theo ngăn (toạ độ trong khay tính lại mỗi khung) -> đáp. */
    function hopFly(b, h, dt) {
        var ch = h.ch, t = h.t;
        if (!ch || !cc.sys.isObjectValid(ch) || !cc.sys.isObjectValid(t.node)) { hopAbort(b, h); return; }
        h.el += dt;
        if (h.mode === 'mag') { magFly(b, h, dt); return; }
        if (h.mode === 'claw') { clawFly(b, h); return; }
        var u = Math.min(1, h.el / h.T), P = h.pose, c = FEEL.crouch;
        var x0 = h.sx - t.node.getPositionX(), y0 = h.sy - t.node.getPositionY(), k0 = h.k0, x, y, sx, sy, rot = 0;
        if (u < c) {
            var q = Math.sin(Math.PI * 0.5 * u / c);
            frameOf(h, 'crouch');
            x = x0; y = y0;
            sx = k0 * (1 + FEEL.sq * q); sy = k0 * (1 - FEEL.sq * q);
        } else {
            var v = (u - c) / (1 - c), base = k0 + (P.sx - k0) * v, a = FEEL.st * Math.max(0, 1 - 2.4 * v) + FEEL.st * 0.45 * Math.max(0, (v - 0.72) / 0.28);
            frameOf(h, v < 0.22 ? 'jump' : 'air');
            x = x0 + (P.x - x0) * v;
            y = y0 + (P.y - y0) * v + h.arc * 4 * v * (1 - v);
            sx = base * (1 - a * 0.6); sy = (k0 + (P.sy - k0) * v) * (1 + a);
            rot = h.dir * 9 * Math.sin(Math.PI * v);
        }
        if (u >= 1) { hopLand(b, h); return; }
        if (h.fl) { x += t.node.getPositionX(); y += t.node.getPositionY(); }      // gà bay ở lớp bàn (chuồng)
        ch.setPosition(x, y);
        ch.setScale(sx, sy);
        ch.setRotation(rot);
    }
    function hopAbort(b, h) {
        h.st = 2;
        if (h.fl && h.ch && cc.sys.isObjectValid(h.ch)) h.ch.removeFromParent(true);
        if (h.claw) clawAway(b, h);
        if (h.t && h.t.fly) h.t.fly[h.inner ? 1 : 0] = Math.max(0, h.t.fly[h.inner ? 1 : 0] - 1);
        if (h.inner && h.t) h.t.ipend = Math.max(0, (h.t.ipend | 0) - 1);
        b._anim = Math.max(0, b._anim - 1);
    }

    /** Đáp: tư thế ngồi + nén / nảy, ổ nảy, bụi + sao, "pop" chuỗi, rung, đếm lùi, khen chuỗi; khay đầy mà hết gà bay -> bay đi. */
    function hopLand(b, h) {
        var F = b._fl, ch = h.ch, t = h.t, P = h.pose, L = FEEL.land, C = b.C, i = h.p;
        if (h.pin) { pinLand(b, h); return; }
        h.st = 2;
        if (h.fl) {                         // gà bay ở lớp bàn (booster / chuồng) -> gà mới trong khay (không đổi cha node đang sống)
            var ns = HBArt.chickA(h.e.c, P.frame, h.k0);
            ns._kc = ch._kc;
            t.node.addChild(ns, P.z);
            ch.removeFromParent(true);
            ch = h.ch = ns;
            h.fl = false;
            if (h.claw) clawAway(b, h);
        }
        HBArt.frameTo(ch, ch._kc + '_' + P.frame);
        ch.setRotation(0);
        ch.setPosition(P.x, P.y);
        ch.setLocalZOrder(P.z);
        ch._sx = P.sx; ch._sy = P.sy;
        if (P.hole) {
            // v8: chui xuống ổ (HBBoard.nestPose: dừng action, chuyển gà vào clip khuôn lỗ, từ +sink lún rồi nảy về chỗ nghỉ)
            P.hole.z = P.z;
            try { HBBoard.nestPose(ch, P.hole); } catch (x) { cc.log('HBAnim nestPose: ' + x); ch.setScale(P.sx, P.sy); }
        } else {
            ch.setScale(P.sx * L[0], P.sy * L[1]);
            var acts = [cc.scaleTo(L[2], P.sx * 0.94, P.sy * 1.07)];
            if (P.frame === 'seat') acts.push(cc.callFunc(function () { HBArt.frameTo(ch, ch._kc + '_seat_flap'); }));
            acts.push(cc.scaleTo(L[3], P.sx * 1.02, P.sy * 0.98), cc.scaleTo(L[4], P.sx, P.sy));
            if (P.frame === 'seat') acts.push(cc.callFunc(function () { HBArt.frameTo(ch, ch._kc + '_seat'); }));
            ch.runAction(cc.sequence(acts));
        }
        if (h.inner) { t.iseats.push(ch); t.ipend = Math.max(0, t.ipend - 1); } else (t.seats = t.seats || []).push(ch);
        t.fly[h.inner ? 1 : 0] = Math.max(0, t.fly[h.inner ? 1 : 0] - 1);
        b._anim = Math.max(0, b._anim - 1);
        // chuỗi
        F.combo = F.t - F.lastLand <= FEEL.comboWin ? F.combo + 1 : 1;
        F.lastLand = F.t;
        // ổ nảy + bụi / sao (toạ độ lớp = vị trí khay + ngăn)
        var cup = t.cups[h.k], tx = t.node.getPositionX(), ty = t.node.getPositionY();
        cupBounce(t, h.k, ch._nest ? ch._nest.clip : null);
        if (P.hole) HBFx.landPuff(F.low, tx + P.hole.x, ty + P.hole.y + P.hole.h * 0.42, P.hole.w, C, F.combo >= 8 ? 2 : (F.combo >= 4 ? 1 : 0), true);
        else HBFx.landPuff(F.low, tx + cup.x, ty + cup.y - cup.h * 0.2, cup.w, C, F.combo >= 8 ? 2 : (F.combo >= 4 ? 1 : 0));
        var semi = FEEL.semi[Math.min(F.combo, FEEL.semi.length) - 1];
        HBSound.play(h.e.last ? 'hop_last' : 'hop', Math.pow(2, semi / 12));
        if (F.t - F.lastVib >= FEEL.vibGap) { F.lastVib = F.t; HBSound.vibrate(FEEL.vib); }
        t._sync = 1;
        if (h.inner && b._peel) b._peel(i);
        comboPraise(b, F, tx + cup.x, ty + cup.y);
        if (API.trace) API.trace('land', h);
        if (t.full && !t.fly[0] && !t.fly[1]) trayFly(b, t);
    }
    /** Pinata đáp: chui ổ như gà (nestPose), ổ nảy, bụi, "pop" cao + pinata_collect; b._pinLand lo phần thu (lấp lánh, bay lên). */
    function pinLand(b, h) {
        var F = b._fl, ch = h.ch, t = h.t, P = h.pose, C = b.C;
        h.st = 2;
        ch.setRotation(0);
        ch.setPosition(P.x, P.y);
        ch.setLocalZOrder(P.z);
        ch._sx = P.sx; ch._sy = P.sy;
        if (P.hole) {
            P.hole.z = P.z;
            try { HBBoard.nestPose(ch, P.hole); } catch (x) { cc.log('HBAnim pinata nestPose: ' + x); ch.setScale(P.sx, P.sy); }
        } else ch.setScale(P.sx, P.sy);
        t.fly[h.inner ? 1 : 0] = Math.max(0, t.fly[h.inner ? 1 : 0] - 1);
        b._anim = Math.max(0, b._anim - 1);
        var cup = t.cups[h.k], tx = t.node.getPositionX(), ty = t.node.getPositionY();
        cupBounce(t, h.k, ch._nest ? ch._nest.clip : null);
        if (P.hole) HBFx.landPuff(F.low, tx + P.hole.x, ty + P.hole.y + P.hole.h * 0.42, P.hole.w, C, 1, true);
        else HBFx.landPuff(F.low, tx + cup.x, ty + cup.y - cup.h * 0.2, cup.w, C, 1);
        HBSound.play('hop', Math.pow(2, 7 / 12));
        HBSound.play('pinata_collect');
        if (F.t - F.lastVib >= FEEL.vibGap) { F.lastVib = F.t; HBSound.vibrate(FEEL.vib); }
        if (API.trace) API.trace('pinland', h);
        if (b._pinLand) b._pinLand(h, ch);
        if (t.full && !t.fly[0] && !t.fly[1]) trayFly(b, t);
    }
    /** Ổ (sprite ngăn z 1 cùng chỗ cup k; tìm 1 lần / khay) phồng 1,14 rồi về; clip (gà nằm trong ổ) phồng cùng nhịp. */
    function cupBounce(t, k, clip) {
        if (clip && cc.sys.isObjectValid(clip)) {
            clip.stopAllActions();
            clip.setScale(1);
            clip.runAction(cc.sequence(cc.scaleTo(0.05, FEEL.cupK, 2 - FEEL.cupK), cc.scaleTo(0.1, 1, 1)));
        }
        if (!t._cupSp) {
            t._cupSp = [];
            var ch = t.node.getChildren(), j, q, cu, best, bd, d;
            for (q = 0; q < t.cups.length; q++) {
                cu = t.cups[q]; best = null; bd = 1;
                for (j = 0; j < ch.length; j++) {
                    if (ch[j].getLocalZOrder() !== 1 || !ch[j].setTextureRect) continue;
                    d = Math.abs(ch[j].getPositionX() - cu.x) + Math.abs(ch[j].getPositionY() - cu.y);
                    if (d < bd) { bd = d; best = ch[j]; }
                }
                t._cupSp.push(best);
            }
        }
        var s = t._cupSp[k];
        if (!s || !cc.sys.isObjectValid(s)) return;
        if (s._bsx === undefined) { s._bsx = s.getScaleX(); s._bsy = s.getScaleY(); }
        s.stopAllActions();
        s.setScale(s._bsx, s._bsy);
        s.runAction(cc.sequence(cc.scaleTo(0.05, s._bsx * FEEL.cupK, s._bsy * (2 - FEEL.cupK)), cc.scaleTo(0.1, s._bsx, s._bsy)));
    }
    function comboPraise(b, F, x, y) {
        var n = F.combo, j = FEEL.praiseAt.indexOf(n);
        if (j < 0 || (b.level | 0) < FEEL.praiseFrom || !HBText.PRAISE || (b._praiseT || 0) > 0) return;
        b._praiseT = 1.2;
        praise(b, Math.min(j, 2));
        HBSound.play('praise');
    }

    /**
     * Chữ khen Good! / Great! / Amazing! (i = 0 / 1 / 2) - ảnh kit Codex nhóm 'praise' (good / great / amazing), rộng PRAISE.w[i]
     * ở khổ 1080, giữa trên bàn (cùng chỗ HBBoard._praise cũ). Bật to nảy 0 -> 1,15 -> 1 + nghiêng nhẹ, quầng + sao lấp lánh, giữ
     * một nhịp rồi bay lên mờ dần (~0,8 s). Thiếu ảnh thì chữ TTF như cũ. HBBoard._praise (khay đầy theo diện tích) + chuỗi gà dùng chung.
     */
    var PRAISE = { names: ['good', 'great', 'amazing'], w: [540, 590, 640], tilt: [-5, 4, -6], pop: 0.18, back: 0.08, hold: 0.24, out: 0.3 };
    function praise(b, i) {
        var Q = PRAISE, nm = Q.names[i] || Q.names[0], x = 540, y = ((b.topY || 1500) + (b.botY || 500)) / 2 + 200, n, k, a = Q.tilt[i] || 0;
        if (HBArt.has('praise', nm)) {
            n = HBArt.spriteW('praise', nm, Q.w[i]);
            k = n._sx || 1;
        } else {
            n = HBArt.label(HBText.PRAISE[i] || HBText.PRAISE[0], 76);
            k = 1;
        }
        n.setPosition(x, y);
        n.setRotation(a * 1.8);
        n.setScale(0);
        b.stage.addChild(n, 82);
        n.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(Q.pop, k * 1.15).easing(cc.easeBackOut()), cc.rotateTo(Q.pop, a * 0.4)),
            cc.spawn(cc.scaleTo(Q.back, k), cc.rotateTo(Q.back, a)),
            cc.delayTime(Q.hold),
            cc.spawn(cc.moveBy(Q.out, cc.p(0, 70)).easing(cc.easeSineIn()), cc.scaleTo(Q.out, k * 1.04), cc.sequence(cc.delayTime(Q.out * 0.3), cc.fadeOut(Q.out * 0.7))),
            cc.removeSelf(true)));
        // quầng sau chữ + sao lấp lánh quanh mép chữ (hồ sprite riêng trên stage)
        var F = feelState(b), W = Q.w[i], j, lx = x, ly = y, pl = praisePools(b, F)[0];
        var gl = pl.take('fx', 'ring_glow', W * 0.75, lx, ly, 0);
        if (gl) {
            var kg = gl._sx;
            gl.setScale(kg * 0.3, kg * 0.18);
            gl.setOpacity(200);
            gl.runAction(cc.sequence(cc.scaleTo(0.2, kg * 1.15, kg * 0.55).easing(cc.easeOut(2)), cc.spawn(cc.scaleTo(0.3, kg * 1.4, kg * 0.7), cc.fadeOut(0.3)), pl.back(gl)));
        }
        pl = F.pr[1];
        for (j = 0; j < 7; j++) {
            var sp = pl.take('fx', j % 2 ? 'sparkle' : 'star_tiny', b.C * (0.32 + 0.1 * (j % 3)), lx + (j / 6 - 0.5) * W * 0.95, ly + (j % 2 ? 1 : -1) * W * 0.12, 6);
            if (!sp) break;
            var ks = sp._sx;
            sp.setScale(0);
            sp.runAction(cc.sequence(cc.delayTime(0.06 + 0.035 * j), cc.scaleTo(0.12, ks * 1.2).easing(cc.easeBackOut()), cc.rotateBy(0.2, 45),
                cc.spawn(cc.scaleTo(0.18, 0), cc.fadeOut(0.18)), pl.back(sp)));
        }
        return n;
    }
    /** Hồ sprite chữ khen trên stage (tạo 1 lần / bàn, nạp sẵn ở feelTick): quầng z 81 (dưới chữ 82), sao z 83 (trên chữ). */
    function praisePools(b, F) {
        if (!F.pr && b.stage) {
            var h0 = new cc.Node(), h1 = new cc.Node();
            b.stage.addChild(h0, 81);
            b.stage.addChild(h1, 83);
            F.pr = [HBFx.pool(h0, 4), HBFx.pool(h1, 14)];
        }
        return F.pr;
    }

    /** HBBoard._onDone: khay đầy (lõi đã gỡ). Chờ hết gà đang bay / chờ rồi mới loé + bay đi (khay vẫn trôi nốt vào ô). */
    function trayDone(b, t, e) {
        feelState(b);
        t.full = true;
        t.area = e.area | 0;
        if (!t.fly || (!t.fly[0] && !t.fly[1])) trayFly(b, t);
    }
    function trayFly(b, t) {
        if (t.gone) return;
        t.gone = true;
        var F = feelState(b), n = t.node, C = b.C, cx = t.cx * C, cy = -t.cy * C, K = FEEL.fullK, i;
        if (!cc.sys.isObjectValid(n)) return;
        var px = n.getPositionX(), py = n.getPositionY();
        if (b._praise) b._praise(t.area);
        HBSound.play('tray_full');
        // vịt Derby (anh 24/11): khay vịt ĐẦY mới tính - mỗi ổ một vịt bay lên bộ đếm HUD (lệch nhịp, có tiếng), tới nơi +1
        if (t._ducks) {
            var nd = t._ducks, dk;
            t._ducks = 0;
            b.got.ducks += nd;
            for (dk = 0; dk < nd; dk++) {
                var cu = t.cups[dk % t.cups.length];
                if (b._flyDuck) b._flyDuck(cc.p(b.ox + px + cu.x, b.oy + py + cu.y), 0.1 + dk * 0.12);
                else if (b._ctrAdd) b._ctrAdd('duck');
            }
        }
        // gà trong khay vỗ cánh nhún đồng loạt
        var seats = t.seats || [];
        for (i = 0; i < seats.length; i++) {
            var s = seats[i];
            if (!s || !cc.sys.isObjectValid(s)) continue;
            if (s._nest && HBBoard.NEST) {
                var ne = s._nest, fn = (s._kc || 'yellow') + '_' + HBBoard.NEST.frame;
                s.stopAllActions();
                s.setScale(ne.s);
                s.setPosition(ne.x, ne.y);
                if (s._kc) HBArt.frameTo(s, s._kc + '_happy');
                (function (q, f) {
                    q.runAction(cc.sequence(cc.delayTime(0.015 * (i % 4)), cc.jumpBy(0.16, cc.p(0, 0), ne.hole.h * HBBoard.NEST.bob * 3, 1),
                        cc.callFunc(function () { HBArt.frameTo(q, f); })));
                })(s, fn);
                continue;
            }
            if (s._kc) HBArt.frameTo(s, s._kc + '_seat_flap');
            s.runAction(cc.sequence(cc.delayTime(0.015 * (i % 4)), cc.jumpBy(0.16, cc.p(0, 0), C * 0.1, 1)));
        }
        var R = Math.sqrt(t.cups.length) * C * 0.6;
        HBFx.fullBurst(F.high, px + cx, py + cy, R, C);
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        n.setLocalZOrder(26);
        var s2 = 0.3;
        n.runAction(cc.sequence(cc.delayTime(FEEL.fullHold),
            cc.spawn(cc.scaleTo(FEEL.fullPunch, K).easing(cc.easeSineOut()), cc.moveBy(FEEL.fullPunch, cc.p(cx * (1 - K), cy * (1 - K)))),
            cc.spawn(cc.scaleTo(FEEL.fullFly, s2).easing(cc.easeSineIn()), cc.moveBy(FEEL.fullFly, cc.p(cx * (K - s2), cy * (K - s2) + C * 1.1)),
                     cc.sequence(cc.delayTime(FEEL.fullFly * 0.3), cc.fadeOut(FEEL.fullFly * 0.7))),
            cc.removeSelf(true)));
    }

    // ==================================================================================================================
    // BOOSTER (hopbox-feel 23/11 - anh: "dùng item nam châm hút quá nhanh, không kịp theo dõi, làm đẹp và ấn tượng hơn")
    // ==================================================================================================================
    /**
     * Gốc: nam châm bay 0,38 s tất cả cùng lúc (MagnetItemFlyDuration), dụng cụ x3 thời lượng (ToolConsumeAnimationDurationMultiplier).
     * Bản này (số TỰ CHỌN): mỗi lần dùng có nhịp rõ 0,8-1,5 s; KHOÁ KÉO đúng thời lượng đó (toolBusy), lõi đổi ngay lúc chạm
     * (hình đuổi theo, hết hoạt cảnh = khớp lõi), chuồng nhả nghỉ tới hết hoạt cảnh (hàng chờ lõi giữ nguyên, chỉ lùi giờ nhả):
     *  - Magnet: nam châm bung trên mép khay (in) -> rung nạp, gà cùng màu giật mình nhấc lên (charge) -> 2 vòng từ trường + tia
     *    2 mép màn -> hút LẦN LƯỢT gần trước xa sau (cách 0,06-0,08 s), mỗi con bay cong về phía nam châm rồi rơi vào ngăn, vệt
     *    sáng sau lưng -> đáp (bụi + sao + "pop" cao dần + ổ nảy) -> nam châm thu nhỏ xoay biến mất. Khay khoá / băng: chìa / băng
     *    phát theo cùng nhịp (sự kiện lõi giữ lại, phát lúc hút).
     *  - Claw: kẹp sà xuống đầu gà -> khép (tiếng + bụi) -> nhấc gà lên đung đưa -> bay vòng tới trên ngăn -> mở kẹp, gà rơi nảy
     *    -> kẹp rút lên mờ.
     *  - Shrinker: súng bắp bung cạnh ô chạm, mũi chĩa vào ô -> bắn tia + 3 viên sáng (giật) -> ô trúng loé, khay cũ rung rồi co
     *    rút VÀO ô chạm -> khay 1 ô nảy ra (quầng + sao).
     * Gà vào ổ: tư thế cuối = HBBoard.nestPose như nhảy thường (gà bay ở lớp bàn z 71, đáp thì dựng gà ngồi trong khay).
     */
    var TOOL = {
        // anh 24/11 "diễn action kích hoạt chậm hơn chút": bung / nạp / sà / ngắm dài hơn ~1,5x (claw land = down+grip+lift+carry+drop)
        mag: { inT: 0.22, charge: 0.32, gap: [0.06, 0.08], budget: 0.56, fly: 0.4, hold: 0.1, out: 0.2, up: 0.12, keyGap: 0.075 },
        claw: { down: 0.27, grip: 0.16, lift: 0.22, carry: 0.36, drop: 0.14, land: 1.15, away: 0.24, hang: 0.98 },
        shr: { inT: 0.2, aim: 0.18, hit: 0.47, squeeze: 0.24, pop: 0.71, popT: 0.3, end: 1.08 }
    };
    function toolBusy(b) { var F = b._fl; return !!F && F.t < F.toolEnd; }
    /** Thắng -> popup: đủ cho con cuối bật + đáp + khay bay; đang chạy hoạt cảnh booster thì chờ nó xong. */
    function winWait(b) { var F = b._fl; return Math.max(FEEL.winWait, F ? F.toolEnd - F.t + 0.3 : 0); }
    function toolHold(b, F, dur) {
        F.toolEnd = Math.max(F.toolEnd, F.t + dur);
        var k, until = Date.now() + dur * 1000;
        if (b._busy && b.coops) for (k = 0; k < b.coops.length; k++) b._busy[k] = Math.max(b._busy[k] || 0, until);
        b._anim++;
        b.runAction(cc.sequence(cc.delayTime(dur), cc.callFunc(function () { b._anim = Math.max(0, b._anim - 1); })));
    }
    /**
     * Dùng magnet / claw: apply() gọi lõi (HBBoost.*) - trả false thì không có gì xảy ra. Sự kiện 'eat' của lần dùng gắn vào
     * ctx (eat thấy b._tool), chìa / băng (nam châm vào khay khoá / băng) và 'win' giữ lại phát theo nhịp hoạt cảnh.
     */
    function useTool(b, kind, info, apply) {
        var F = feelState(b), ctx = { k: kind, info: info || {}, hops: [], ev: [], win: [], late: [] }, ok = false, k;
        b._tool = ctx;
        try { ok = !!apply(); } finally { if (!ok) b._tool = null; }
        if (!ok) return false;
        var ev = b.B.ev, keep = [];
        for (k = 0; k < ev.length; k++) {
            if (ev[k].t === 'win') ctx.win.push(ev[k]);
            else if (kind === 'magnet' && (ev[k].t === 'key' || ev[k].t === 'ice')) ctx.ev.push(ev[k]);
            else if (ev[k].t === 'colorDone') ctx.late.push(ev[k]);      // "Color Complete!" lúc con cuối ĐÁP, không phải lúc chạm
            else keep.push(ev[k]);
        }
        b.B.ev = keep;
        try { b._drain(); } finally { b._tool = null; }
        var dur = kind === 'magnet' ? magnetShow(b, ctx) : clawShow(b, ctx);
        toolHold(b, F, dur);
        if (ctx.win.length) { for (k = 0; k < ctx.win.length; k++) b.B.ev.push(ctx.win[k]); b._drain(); }
        if (ctx.late.length) {
            var late = ctx.late;
            b.runAction(cc.sequence(cc.delayTime(ctx.landT !== undefined ? ctx.landT : dur), cc.callFunc(function () {
                for (var q = 0; q < late.length; q++) b.B.ev.push(late[q]);
                b._drain();
            })));
        }
        return true;
    }

    /** Nam châm: dựng hoạt cảnh, xếp lịch hút; trả về thời lượng (giây). */
    function magnetShow(b, ctx) {
        var F = b._fl, M = TOOL.mag, C = b.C, B = b.B, i = ctx.info.p, t = b.trays[i], hs = [], k, h;
        for (k = 0; k < ctx.hops.length; k++) if (ctx.hops[k].st === 0) hs.push(ctx.hops[k]);
        if (!t || !cc.sys.isObjectValid(t.node)) { for (k = 0; k < hs.length; k++) hs[k].go = F.t; return 0.4; }
        var cs = B.cells[i], minY = 1e9;
        for (k = 0; k < cs.length; k++) minY = Math.min(minY, cs[k][1]);
        var mx = t.node.getPositionX() + t.cx * C, my = t.node.getPositionY() - minY * C + C * 0.95, Mp = cc.p(mx, my);
        hs.sort(function (a, c) {
            return (a.sx - mx) * (a.sx - mx) + (a.sy - my) * (a.sy - my) - (c.sx - mx) * (c.sx - mx) - (c.sy - my) * (c.sy - my);
        });
        var n = hs.length, gap = n > 1 ? Math.max(M.gap[0], Math.min(M.gap[1], M.budget / (n - 1))) : 0, p0 = M.inT + M.charge;
        for (k = 0; k < n; k++) {
            h = hs[k];
            h.mode = 'mag'; h.M = Mp; h.go = F.t + p0 + k * gap; h.tr = 0; h.tn = 0;
            if (h.cn) chickBrace(h.cn, M.inT + k * 0.012, p0 + k * gap - M.inT, C);
        }
        var nev = ctx.ev.length, lastLand = n ? p0 + (n - 1) * gap + M.fly : p0 + Math.max(0, nev - 1) * M.keyGap + 0.45;
        var dur = lastLand + M.hold + M.out;
        ctx.landT = lastLand;
        // nam châm (kit booster_magnet: chữ U nghiêng, cực lên-phải -> xoay 135° cho cực chĩa xuống khay)
        var mg = HBArt.ui('ic_magnet', C * 1.25), km = mg._sx || 1, a = [], np = Math.max(1, Math.round((lastLand - p0) / 0.12));
        mg.setPosition(mx, my);
        mg.setRotation(135);
        mg.setScale(0);
        b.layer.addChild(mg, 73);
        a.push(cc.scaleTo(M.inT * 0.7, km * 1.18).easing(cc.easeBackOut()), cc.scaleTo(M.inT * 0.3, km),
               cc.callFunc(function () { HBSound.play('magnet'); }));
        for (k = 0; k < 4; k++) a.push(cc.rotateTo(0.025, 144), cc.rotateTo(0.025, 126));
        a.push(cc.rotateTo(0.02, 135));
        for (k = 0; k < np; k++) a.push(cc.scaleTo(0.06, km * 1.07, km * 0.94), cc.scaleTo(0.06, km));
        a.push(cc.delayTime(M.hold), cc.spawn(cc.scaleTo(M.out, 0).easing(cc.easeBackIn()), cc.rotateBy(M.out, -90), cc.fadeOut(M.out)),
               cc.removeSelf(true));
        mg.runAction(cc.sequence(a));
        // quầng sau nam châm: phập phồng theo nhịp hút
        var pl = F.tool, gl = pl.take('fx', 'ring_glow', C * 1.7, mx, my, 0);
        if (gl) {
            var kg = gl._sx, ga = [cc.delayTime(M.inT * 0.4), cc.scaleTo(0.1, kg)], ng = Math.max(1, Math.round((dur - M.out - 0.16) / 0.2));
            gl.setScale(0);
            for (k = 0; k < ng; k++) ga.push(cc.scaleTo(0.1, kg * 1.2), cc.scaleTo(0.1, kg * 0.9));
            ga.push(cc.spawn(cc.scaleTo(M.out, 0), cc.fadeOut(M.out)), pl.back(gl));
            gl.runAction(cc.sequence(ga));
        }
        // lấp lánh lúc nạp + 2 vòng từ trường toả ra lúc bắt đầu hút
        HBFx.flingPool(pl, 'fx', ['sparkle', 'star_tiny'], 6, mx, my, C * 0.9, C * 0.26, 0.36, 2);
        for (k = 0; k < 2; k++) {
            var rg = pl.take('fx', 'ring_glow', C * 1.2, mx, my, 1);
            if (!rg) break;
            var kr = rg._sx;
            rg.setScale(0);
            rg.runAction(cc.sequence(cc.delayTime(p0 - 0.06 + k * 0.14), cc.scaleTo(0.01, kr * 0.4),
                cc.spawn(cc.scaleTo(0.42, kr * 3.4).easing(cc.easeOut(2)), cc.sequence(cc.delayTime(0.16), cc.fadeOut(0.26))), pl.back(rg)));
        }
        if (b._zap) b.runAction(cc.sequence(cc.delayTime(p0 - 0.06), cc.callFunc(function () { b._zap(); })));
        // khay khoá / băng: chìa / băng (giữ lại ở useTool) phát lần lượt lúc hút
        for (k = 0; k < nev; k++) {
            (function (e, dl) {
                b.runAction(cc.sequence(cc.delayTime(dl), cc.callFunc(function () { b.B.ev.push(e); b._drain(); })));
            })(ctx.ev[k], p0 + k * M.keyGap);
        }
        return dur;
    }
    /** Gà bị nam châm nhắm: sau dl giây ngạc nhiên + nhấc lên + run run tới lúc bị hút (hopStart dừng / gỡ). */
    function chickBrace(cn, dl, hold, C) {
        var sh = [], n = Math.max(1, Math.round(hold / 0.08)), k;
        cn.stopAllActions();
        if (cn._body) { cn._body.stopAllActions(); cn._body.setScale(1); }
        for (k = 0; k < n; k++) sh.push(cc.rotateTo(0.04, 7), cc.rotateTo(0.04, -7));
        cn.runAction(cc.sequence(cc.delayTime(dl), cc.callFunc(function () { if (cn._sp && cn._kc) show(cn, 'surprise'); }),
            cc.spawn(cc.moveBy(0.12, cc.p(0, C * TOOL.mag.up)).easing(cc.easeSineOut()), cc.sequence(sh))));
    }
    /** Một khung hút: cong về phía nam châm (điểm kiểm Bézier kéo 80 % về nam châm) rồi rơi vào ngăn, nhanh dần; vệt sáng. */
    function magFly(b, h, dt) {
        var ch = h.ch, t = h.t, P = h.pose, M = h.M, C = b.C, u = Math.min(1, h.el / h.T);
        if (u >= 1) { hopLand(b, h); return; }
        var x2 = t.node.getPositionX() + P.x, y2 = t.node.getPositionY() + P.y;
        var qx = (h.sx + x2) / 2, qy = (h.sy + y2) / 2, cx1 = qx + (M.x - qx) * 0.8, cy1 = qy + (M.y - qy) * 0.8 + C * 0.3;
        var e = 0.3 * u + 0.7 * u * u, a = 1 - e;
        var x = a * a * h.sx + 2 * a * e * cx1 + e * e * x2, y = a * a * h.sy + 2 * a * e * cy1 + e * e * y2;
        var st = Math.sin(Math.PI * u) * 0.22, kx = h.k0 + (P.sx - h.k0) * e, ky = h.k0 + (P.sy - h.k0) * e;
        frameOf(h, u < 0.12 ? 'jump' : 'air');
        ch.setPosition(x, y);
        ch.setScale(kx * (1 - st * 0.45), ky * (1 + st));
        ch.setRotation(h.dir * 16 * Math.sin(Math.PI * u));
        h.tr += dt;
        if (h.tr >= 0.034) {
            h.tr = 0;
            var pl = b._fl.tool, s = pl.take('fx', (h.tn++) % 2 ? 'star_tiny' : 'glow_dot', C * (0.42 - 0.14 * u), x, y + C * 0.35, 1);
            if (s) s.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.26, s._sx * 0.15), cc.fadeOut(0.26)), pl.back(s)));
        }
    }

    /** Kẹp: một con (bé trên bàn hoặc đầu hàng chuồng), bật ngay; trả về thời lượng. */
    function clawShow(b, ctx) {
        var F = b._fl, K = TOOL.claw, C = b.C, h = null, k;
        for (k = 0; k < ctx.hops.length; k++) if (ctx.hops[k].st === 0) { h = ctx.hops[k]; break; }
        if (!h) return 0.3;
        for (k = 0; k < ctx.hops.length; k++) if (ctx.hops[k] !== h && ctx.hops[k].go > F.t) ctx.hops[k].go = F.t;
        h.mode = 'claw'; h.go = F.t;
        if (h.cn) { h.cn.stopAllActions(); if (h.cn._body) h.cn._body.stopAllActions(); }
        var cl = HBArt.ui('ic_claw', C * 1.05);
        cl.setPosition(h.sx, h.sy + C * (K.hang + 2.2));
        cl.setOpacity(0);
        b.layer.addChild(cl, 72);
        h.claw = cl; h.kc = cl._sx || 1;
        ctx.landT = K.land;
        return K.land + K.away + 0.05;
    }
    /** Một khung kẹp: sà xuống -> khép -> nhấc -> mang theo cung -> mở, gà rơi vào ngăn. */
    function clawFly(b, h) {
        var K = TOOL.claw, ch = h.ch, cl = h.claw, t = h.t, P = h.pose, C = b.C, el = h.el, HG = C * K.hang, UP = C * 0.95, AB = C * 1.1;
        if (cl && !cc.sys.isObjectValid(cl)) cl = h.claw = null;
        var a1 = K.down, a2 = a1 + K.grip, a3 = a2 + K.lift, a4 = a3 + K.carry;
        var x2 = t.node.getPositionX() + P.x, y2 = t.node.getPositionY() + P.y;
        var x = h.sx, y = h.sy, rot = 0, kx = h.k0, ky = h.k0, cx = x, cy = y + HG, csx = h.kc, v, e;
        if (el < a1) {
            v = el / K.down; e = 1 - (1 - v) * (1 - v);
            cy = y + HG + C * 2.2 * (1 - e);
            if (cl) cl.setOpacity(Math.min(255, Math.round(255 * v * 3)));
            if (v > 0.55) frameOf(h, 'surprise');
        } else if (el < a2) {
            v = (el - a1) / K.grip;
            if (!h.grip) {
                h.grip = true;
                frameOf(h, 'surprise');
                if (cl) cl.setOpacity(255);
                HBSound.play('claw');
                HBFx.landPuff(b._fl.low, x, y, C * 0.8, C, 0);
            }
            csx = h.kc * (1 - 0.16 * Math.min(1, v * 2.5));
            kx = h.k0 * (1 + 0.08 * Math.sin(Math.PI * v)); ky = h.k0 * (1 - 0.08 * Math.sin(Math.PI * v));
        } else if (el < a3) {
            v = (el - a2) / K.lift; e = 1 - (1 - v) * (1 - v);
            y = h.sy + UP * e;
            frameOf(h, 'air');
            rot = 8 * Math.sin(v * Math.PI * 2);
            cy = y + HG; csx = h.kc * 0.84;
        } else if (el < a4) {
            v = (el - a3) / K.carry; e = v * v * (3 - 2 * v);
            var y1 = h.sy + UP, yb = y2 + AB;
            x = h.sx + (x2 - h.sx) * e; y = y1 + (yb - y1) * e + C * 0.45 * 4 * e * (1 - e);
            rot = -h.dir * 14 * Math.sin(Math.PI * v);
            kx = h.k0 + (P.sx - h.k0) * e * 0.5; ky = h.k0 + (P.sy - h.k0) * e * 0.5;
            cx = x; cy = y + HG; csx = h.kc * 0.84;
        } else {
            v = Math.min(1, (el - a4) / K.drop);
            if (v >= 1) { hopLand(b, h); return; }
            x = x2; y = y2 + AB * (1 - v * v);
            kx = h.k0 + (P.sx - h.k0) * (0.5 + 0.5 * v); ky = h.k0 + (P.sy - h.k0) * (0.5 + 0.5 * v);
            cx = x2; cy = y2 + AB + HG; csx = h.kc * (0.84 + 0.3 * Math.min(1, v * 3));
        }
        ch.setPosition(x, y);
        ch.setScale(kx, ky);
        ch.setRotation(rot);
        if (cl) { cl.setPosition(cx, cy); cl.setScale(csx, h.kc); cl.setRotation(rot * 0.5); }
    }
    function clawAway(b, h) {
        var cl = h.claw, C = b.C, K = TOOL.claw;
        h.claw = null;
        if (!cl || !cc.sys.isObjectValid(cl)) return;
        cl.setRotation(0);
        cl.runAction(cc.sequence(cc.scaleTo(0.05, h.kc * 1.14, h.kc),
            cc.spawn(cc.moveBy(K.away, cc.p(0, C * 1.6)).easing(cc.easeSineIn()), cc.fadeOut(K.away)), cc.removeSelf(true)));
    }

    function angDiff(a, c) { var d = Math.abs(a - c) % 360; return d > 180 ? 360 - d : d; }
    /**
     * Shrinker (HBBoard._useShrink, SAU khi lõi thu khay pi về ô (x, y) và _makeTray dựng khay 1 ô): old = khay cũ (đã thay ở
     * b.trays[pi]). Súng bắp + tia + khay cũ co rút vào ô + khay mới nảy; khoá kéo TOOL.shr.end giây.
     */
    function shrinkFx(b, pi, old, x, y) {
        var F = feelState(b), S = TOOL.shr, C = b.C, nt = b.trays[pi], pl = F.tool;
        var T = cc.p((x + 0.5) * C, -(y + 0.5) * C);
        toolHold(b, F, S.end);
        // súng: bên còn chỗ (ô ở nửa trái -> súng bên phải), cao hơn ô 1,25 ô, mũi chĩa vào ô (kit cũ mũi phải, kit A3 mũi trái)
        var w = b.lv && b.lv.w ? b.lv.w : b.B.w, side = x + 0.5 < w / 2 ? 1 : -1;
        var G = cc.p(T.x + side * C * 2.1, T.y + C * 1.25), g = HBArt.ui('ic_shrinker', C * 1.35), kg = g._sx || 1;
        var m0 = g._ag === 'booster_a3' ? 180 : 0, th = Math.atan2(T.y - G.y, T.x - G.x) * 180 / Math.PI;
        var flip = angDiff(m0, th) > angDiff(180 - m0, th), base = flip ? 180 - m0 : m0, r = base - th;
        while (r > 180) r -= 360;
        while (r < -180) r += 360;
        var ux = Math.cos(th * Math.PI / 180), uy = Math.sin(th * Math.PI / 180), sxg = flip ? -kg : kg;
        var mz = cc.p(G.x + ux * C * 0.6, G.y + uy * C * 0.6), L = Math.sqrt((T.x - mz.x) * (T.x - mz.x) + (T.y - mz.y) * (T.y - mz.y));
        g.setPosition(G.x, G.y);
        g.setRotation(r);
        g.setScale(0);
        b.layer.addChild(g, 73);
        g.runAction(cc.sequence(cc.scaleTo(S.inT * 0.7, sxg * 1.15, kg * 1.15).easing(cc.easeBackOut()), cc.scaleTo(S.inT * 0.3, sxg, kg),
            cc.delayTime(S.aim), cc.callFunc(fire), cc.moveBy(0.05, cc.p(-ux * C * 0.2, -uy * C * 0.2)),
            cc.moveBy(0.12, cc.p(ux * C * 0.2, uy * C * 0.2)).easing(cc.easeSineOut()), cc.delayTime(0.24),
            cc.spawn(cc.scaleTo(0.16, 0), cc.fadeOut(0.16)), cc.removeSelf(true)));
        function fire() {
            HBSound.play('shrink');
            var fl = pl.take('fx', 'sparkle', C * 0.7, mz.x, mz.y, 3), q, bl;
            if (fl) {
                var kf = fl._sx;
                fl.setScale(kf * 0.3);
                fl.runAction(cc.sequence(cc.scaleTo(0.06, kf * 1.2), cc.spawn(cc.scaleTo(0.12, kf * 0.2), cc.fadeOut(0.12)), pl.back(fl)));
            }
            var bm = pl.take('fx', 'glow_dot', C, (mz.x + T.x) / 2, (mz.y + T.y) / 2, 2);
            if (bm) {
                var bx = L / 122 * 1.15, by = C * 0.34 / 113;          // glow_dot 122 x 113 kéo dài thành tia
                bm.setRotation(-th);
                bm.setScale(bx, by * 0.3);
                bm.runAction(cc.sequence(cc.scaleTo(0.04, bx, by * 1.5), cc.scaleTo(0.05, bx, by * 0.8), cc.scaleTo(0.04, bx, by * 1.3),
                    cc.spawn(cc.scaleTo(0.12, bx, by * 0.1), cc.fadeOut(0.12)), pl.back(bm)));
            }
            for (q = 0; q < 3; q++) {
                bl = pl.take('fx', 'glow_dot', C * 0.45, mz.x, mz.y, 3);
                if (!bl) break;
                bl.setOpacity(0);
                bl.runAction(cc.sequence(cc.delayTime(q * 0.035), cc.fadeIn(0.01), cc.moveTo(0.09, T).easing(cc.easeIn(1.6)),
                    cc.spawn(cc.scaleTo(0.08, bl._sx * 1.8), cc.fadeOut(0.08)), pl.back(bl)));
            }
        }
        // trúng: ô loé + sao văng; khay cũ rung rồi co rút vào ô chạm (cùng easing cho scale + move -> điểm T đứng yên)
        var hit = pl.take('fx', 'ring_glow', C * 1.3, T.x, T.y, 4);
        if (hit) {
            var kh = hit._sx;
            hit.setScale(0);
            hit.runAction(cc.sequence(cc.delayTime(S.hit), cc.scaleTo(0.14, kh * 1.3).easing(cc.easeOut(2)),
                cc.spawn(cc.scaleTo(0.2, kh * 1.8), cc.fadeOut(0.2)), pl.back(hit)));
        }
        b.runAction(cc.sequence(cc.delayTime(S.hit), cc.callFunc(function () {
            HBFx.flingPool(pl, 'fx', ['sparkle', 'star_tiny'], 7, T.x, T.y, C * 1.0, C * 0.28, 0.4, 5);
        })));
        if (old && old.node && cc.sys.isObjectValid(old.node)) {
            var on = old.node, p = on.getPosition(), sq = 0.08;
            on.stopAllActions();
            if (on.setCascadeOpacityEnabled) on.setCascadeOpacityEnabled(true);
            on.setLocalZOrder(11);
            on.runAction(cc.sequence(cc.delayTime(S.hit),
                cc.moveBy(0.03, cc.p(C * 0.06, 0)), cc.moveBy(0.05, cc.p(-C * 0.12, 0)), cc.moveBy(0.04, cc.p(C * 0.06, 0)),
                cc.spawn(cc.scaleTo(S.squeeze, sq).easing(cc.easeIn(2.2)),
                    cc.moveTo(S.squeeze, cc.p(T.x + (p.x - T.x) * sq, T.y + (p.y - T.y) * sq)).easing(cc.easeIn(2.2)),
                    cc.sequence(cc.delayTime(S.squeeze * 0.5), cc.fadeOut(S.squeeze * 0.5))),
                cc.removeSelf(true)));
        }
        // khay mới: ẩn tới lúc nảy (popTick đặt cỡ + vị trí quanh tâm ô mỗi khung, SAU khi bàn đặt vị trí khay)
        if (nt && nt.node) { nt.node.setVisible(false); F.pops.push({ t: nt, T: T, t0: F.t + S.pop, d: S.popT, fx: false }); }
    }
    function popTick(b, F) {
        var P = F.pops, i, C = b.C;
        for (i = P.length - 1; i >= 0; i--) {
            var pp = P[i], nn = pp.t.node;
            if (!nn || !cc.sys.isObjectValid(nn) || pp.t.gone) {
                if (nn && cc.sys.isObjectValid(nn)) { nn.setVisible(true); nn.setScale(1); }
                P.splice(i, 1);
                continue;
            }
            if (F.t < pp.t0) { nn.setVisible(false); continue; }
            if (!pp.fx) {
                pp.fx = true;
                nn.setVisible(true);
                var rg = F.tool.take('fx', 'ring_glow', C * 1.2, pp.T.x, pp.T.y, 4);
                if (rg) {
                    var kr = rg._sx;
                    rg.setScale(kr * 0.3);
                    rg.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, kr * 1.6).easing(cc.easeOut(2)), cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.2))),
                        F.tool.back(rg)));
                }
                HBFx.flingPool(F.tool, 'afx', ['star_pop_single'], 6, pp.T.x, pp.T.y, C * 0.8, C * 0.22, 0.34, 5);
                HBSound.play('hop', 1.5);
            }
            var u = Math.min(1, (F.t - pp.t0) / pp.d), q = u - 1, s = 1 + 2.70158 * q * q * q + 1.70158 * q * q;   // easeBackOut
            var bx = nn.getPositionX(), by = nn.getPositionY();
            nn.setScale(s);
            nn.setPosition(bx + (pp.T.x - bx) * (1 - s), by + (pp.T.y - by) * (1 - s));
            if (u >= 1) { nn.setScale(1); P.splice(i, 1); }
        }
    }

    /** Mỗi khung (HBBoard.update, SAU khi đặt vị trí khay): chờ -> bật (so le theo khay) -> bay -> đáp. */
    function feelTick(b, dt) {
        var F = b._fl;
        if (!F) { if (!b.layer) return; F = feelState(b); }
        F.t += dt;
        if (F.warm < 4) {               // tạo sẵn hồ sprite rải 4 khung đầu (không dồn vào khung gà nhảy đầu tiên): đủ 8 con đáp
            F.warm++;                   // dồn (bụi + 3-4 sao / con) và 1 khay đầy (quầng + sao bung + 6 sao + 4 lông) không cấp thêm
            F.low.warm('afx', 'star_pop_single', 9); F.low.warm('afx', 'straw_bit', 3);
            // chữ khen: tấm ảnh nạp sẵn + hồ quầng / sao (khỏi giật / dồn node khung đầu tiên hiện "Good!")
            if (F.warm === 2 && HBArt.has('praise', 'good') && cc.textureCache && cc.textureCache.addImage) {
                try { cc.textureCache.addImage(HBArt.path('praise', 'good')); } catch (x) { cc.log('HBAnim praise warm: ' + x); }
            }
            if (F.warm === 3 && praisePools(b, F)) { F.pr[0].warm('fx', 'ring_glow', 1); F.pr[1].warm('fx', 'sparkle', 7); }
            F.high.warm('afx', 'star_pop_single', 3); F.high.warm('fx', 'feather_white', 2);
        }
        var H = F.hops, i, h, n = 0, cnt = null, B = b.B, D = b.D;
        // 1. gà đang chờ: miệng ngăn tới / khay đi tiếp hoặc lùi / chờ quá lâu -> hẹn bật; nhiều con cùng khay cùng khung thì so le
        //    đều trong staggerMax (con đầu bật NGAY khung này)
        for (i = 0; i < H.length; i++) {
            h = H[i];
            if (h.st !== 0 || h.go >= 0) continue;
            var ok = !h.near;
            if (!ok) {
                h.wait += dt;
                var dx = D.viewX(h.p) + h.lx - h.x, dy = D.viewY(h.p) + h.ly - h.y;
                ok = (Math.abs(dx) <= FEEL.arrive && Math.abs(dy) <= FEEL.arrive) || B.px[h.p] !== h.px0 || B.py[h.p] !== h.py0 ||
                     h.wait >= FEEL.maxWait || !cc.sys.isObjectValid(h.t.node);
            }
            if (ok) { cnt = cnt || {}; h.go = -2 - (cnt[h.p] | 0); cnt[h.p] = (cnt[h.p] | 0) + 1; }
        }
        if (cnt) {
            for (i = 0; i < H.length; i++) {
                h = H[i];
                if (h.go > -2) continue;
                var m = cnt[h.p], q = -2 - h.go;
                h.go = F.t + (m > 1 ? q * Math.min(FEEL.stagger, FEEL.staggerMax / (m - 1)) : 0);
            }
        }
        // 2. bật / bay / đáp
        for (i = 0; i < H.length; i++) {
            h = H[i];
            if (h.st === 0 && h.go >= 0 && F.t + 1e-9 >= h.go) {
                if (!cc.sys.isObjectValid(h.t.node)) { if (h.cn) { h.cn.removeFromParent(true); h.cn = null; } hopAbort(b, h); }
                else { hopStart(b, h, F.t - h.go); hopFly(b, h, 0); }       // khung bật: vẽ ngay tư thế nén (đã tính phần trễ so le)
            } else if (h.st === 1) hopFly(b, h, dt);
            if (h.st !== 2) H[n++] = h;
        }
        H.length = n;
        if (F.pops.length) popTick(b, F);
        // số trên khay: vẽ lại chữ TTF tối đa 1 lần / khay / khung (nuốt / đáp dồn cùng khung gộp lại)
        var T = b.trays;
        for (i = 0; T && i < T.length; i++) if (T[i] && T[i]._sync) { T[i]._sync = 0; if (b._syncTray && cc.sys.isObjectValid(T[i].node)) b._syncTray(i); }
    }

    /**
     * Lấp lánh quanh một cụm (lặp mãi, lệch pha): pts = [[x, y, rộng], ...] toạ độ trong parent. Ảnh kit popup/sparkle_star.
     * Tư thế nghỉ = sao đủ cỡ (ảnh chụp tĩnh thấy đủ lấp lánh); vòng lặp: co + mờ + xoay rồi bung lại.
     */
    function sparkles(parent, pts, z) {
        var T = P.twinkle, out = [], i;
        for (i = 0; i < pts.length; i++) {
            var s = HBArt.spriteW('ui', 'star', pts[i][2]), k = s._sx || 1, t = T.t + (i % 3) * 0.25;
            s.setPosition(pts[i][0], pts[i][1]);
            parent.addChild(s, z || 8);
            s.runAction(cc.repeatForever(cc.sequence(cc.delayTime((i * T.step) % 1.4),
                cc.spawn(cc.scaleTo(t * 0.45, k * T.low), cc.fadeTo(t * 0.45, T.alpha), cc.rotateBy(t * 0.45, T.rot)),
                cc.spawn(cc.scaleTo(t * 0.55, k), cc.fadeTo(t * 0.55, 255), cc.rotateBy(t * 0.55, T.rot)))));
            out.push(s);
        }
        return out;
    }
    /** Giấy màu / lông bay lơ lửng quanh khung: items = [[nhóm, tên, x, y, rộng, góc], ...]. */
    function floaters(parent, items, z) {
        var F = P.floaty, i;
        for (i = 0; i < items.length; i++) {
            var a = items[i], s = HBArt.spriteW(a[0], a[1], a[4]), dy = F.dy + (i % 3) * 4, t = F.t + (i % 4) * 0.3;
            s.setPosition(a[2], a[3]);
            s.setRotation(a[5] || 0);
            parent.addChild(s, z || 8);
            s.runAction(cc.repeatForever(cc.sequence(cc.moveBy(t, cc.p(0, dy)).easing(cc.easeSineInOut()),
                cc.moveBy(t, cc.p(0, -dy)).easing(cc.easeSineInOut()))));
            s.runAction(cc.repeatForever(cc.sequence(cc.rotateBy(t * 1.3, F.rot), cc.rotateBy(t * 1.3, -F.rot))));
        }
    }
    /**
     * Cho một quầng / đĩa sáng ĐÃ dựng (ảnh kit popup/glow_disc ...) thở: phóng + mờ nhẹ rồi về (anh 23/11: "ánh sáng nên có action
     * xoay, lấp lánh", mẫu popup booster). repeatForever ngoài cùng; tư thế nghỉ = cỡ / độ đậm gốc (ảnh chụp tĩnh không đổi).
     */
    function pulse(g, amp, t, lo) {
        var H = P.halo, k = g._sx || g.getScaleX(), a0 = g.getOpacity(), a1 = Math.round(a0 * (lo === undefined ? 0.78 : lo));
        t = t || H.t;
        g.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.scaleTo(t / 2, k * (1 + (amp || H.amp))), cc.fadeTo(t / 2, a1)).easing(cc.easeSineInOut()),
            cc.spawn(cc.scaleTo(t / 2, k), cc.fadeTo(t / 2, a0)).easing(cc.easeSineInOut()))));
        return g;
    }
    /** Lấp lánh vòng quanh (x, y) bán kính r, n đốm (ảnh kit popup/sparkle_star; nhịp như sparkles). */
    function sparkleRing(parent, x, y, r, n, z) {
        var pts = [], i;
        n = n || 6;
        for (i = 0; i < n; i++) {
            var a = i * 2 * Math.PI / n + 0.4;
            pts.push([x + Math.cos(a) * r * (0.85 + (i % 2) * 0.25), y + Math.sin(a) * r * (0.8 + (i % 3) * 0.12), 40 + (i % 3) * 14]);
        }
        return sparkles(parent, pts, z);
    }
    /** Quầng sáng thở chậm (ảnh kit popup/glow_disc). */
    function halo(parent, x, y, w, z) {
        var H = P.halo, g = HBArt.spriteW('fx', 'glow', w), k = g._sx || 1;
        g.setPosition(x, y);
        g.setOpacity(H.alpha);
        parent.addChild(g, z || 0);
        g.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(H.t / 2, k * (1 + H.amp)).easing(cc.easeSineInOut()),
            cc.scaleTo(H.t / 2, k).easing(cc.easeSineInOut()))));
        return g;
    }

    API = { P: P, CHICK_W: CHICK_W, sparkles: sparkles, sparkleRing: sparkleRing, pulse: pulse, floaters: floaters, halo: halo, frame: frame, makeChick: makeChick,
             startIdle: startIdle, tick: tick, flash: flash, surprised: surprised, hopInto: hopInto, land: land, trayFull: trayFull,
             peekUp: peekUp, popIn: popIn, henIdle: henIdle, henCheer: henCheer, henFlag: henFlag, foxIn: foxIn, foxFrown: foxFrown,
             foxWag: foxWag, castIdle: castIdle, fxSeq: fxSeq, fling: fling, breatheBtn: breatheBtn, shine: shine, face: face,
             // cảm giác thu gà (hopbox-feel)
             FEEL: FEEL, eat: eat, pinata: pinata, feelTick: feelTick, trayDone: trayDone, inFlight: inFlight, nestDefault: nestDefault, trace: null,
             // booster (hopbox-feel)
             TOOL: TOOL, useTool: useTool, shrinkFx: shrinkFx, toolBusy: toolBusy, winWait: winWait,
             PRAISE: PRAISE, praise: praise };
    return API;
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBAnim; }
