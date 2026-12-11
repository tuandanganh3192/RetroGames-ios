// FILE: src/jsGames/HopBox/HBPopMeta.js
/**
 * Popup meta đợt 2 của Chick Carton (màn 11-21 + màn thử), logic ở HBMeta / thứ tự ở HBFlow, khung popup HBUi.Pop:
 *   eventIntro  : Welcome sự kiện thu thập (ảnh gốc 26: tranh chủ đề + câu + Let's Go + đồng hồ kỳ), 4 chủ đề xoay theo kỳ
 *   collect     : "Collection Reward" sau thắng (ảnh 29 / 46): Congratulations + thưởng đếm số + Claim / Extra Bonus (QC x2)
 *   derbyIntro  : Welcome Duckling Derby (ảnh 30) + howTo 4 bước (ảnh 31)
 *   derbyBoard  : bảng xếp hạng (ảnh 33 / 52 / 63): đấu trường + cúp giải + 5 dòng quanh hạng mình; LÊN hạng thì dòng mình
 *                 trượt lên vượt các dòng khác
 *   derbyEnd    : chốt kỳ đua (hạng, thưởng + QC x2) -> lên giải (Move Up a League)
 *   luckySpin   : Lucky Spin (ảnh 47 / 48 / 64): bánh 8 ô trên cối xay gió, kim cố định đỉnh, quay chậm dần, thưởng bay
 *   achievement : achievement đủ bộ (ảnh 06 / 25 / 42): huy hiệu loại + chữ số vàng ghép theo luật achv_layout.json, tia xoay
 *   piggy       : heo đất bản QC (ảnh 74 / 112): heo + thanh 5 mốc 100..1000, Save More (QC +20), đập heo nhận xu
 *   streakRescue: "Save your streak" (QC giữ chuỗi) khi chuỗi đứt
 *   tryEarly / trialComplete : màn thử "Try It Early" (ảnh 56-59)
 *   levelShow(board) -> {event, derby, trialIntro}: hàm cho các bước HBFlow.beforeLevel (bàn gộp vào _beforeLevel)
 * Nhân vật luôn động (gà mẹ HBAnim.henIdle / henCheer / henFlag, vịt khung anim 'duck'); popup hiện so le + lấp lánh + đếm số.
 * Chạm: popup không gắn listener (màn đang mở chuyển chạm qua HBUi.route). Mọi chuỗi hiển thị ASCII (HBText).
 * QC thưởng: file này bọc HBAds.rewarded MỘT lần để đếm số lần xem đủ (P.ads.rv, Extra Bonus kết màn cần >= 3) - HBAds giữ nguyên.
 */
var HBPopMeta = (function () {
    var DARK = [12, 8, 4], NAVY = [22, 30, 78];
    var GOLD = [255, 206, 60], GOLD_E = [140, 60, 0], PURPLE_E = [70, 20, 110];
    var TITLE_EV = { corn: 'title_corn_craze', berry: 'title_berry_rush', bow: 'title_bow_parade', seed: 'title_seed_spree' };
    var CUPS = ['bronze', 'silver', 'gold', 'crystal', 'rainbow'];
    var LEAGUE_TT = ['bronze', 'silver', 'gold', 'diamond', 'rainbow'];      // khoá chữ cong ttext/league_<..> (HBText.LEAGUES)
    var BASKET = ['gold', 'silver', 'bronze'];
    // achievement: ảnh huy hiệu + dải sáng bảng kem (plate_rect px ảnh kit, kit/meta/achv_so/achv_layout.json)
    var ACH_ART = { total: 'achv_main_clear', daily: 'achv_milestone', rescued: 'achv_chick_saver', speed: 'achv_speed',
                    days: 'achv_sunny_day', hard: 'achv_tough_level' };
    var ACH_PLATE = { total: [134, 376, 322, 401], daily: [128, 376, 315, 401], rescued: [127, 367, 308, 390],
                      speed: [131, 376, 312, 401], days: [125, 367, 309, 392], hard: [124, 367, 310, 391] };
    // Lucky Spin: tâm 8 ô (độ, ngược chiều kim đồng hồ từ hướng đông) theo thứ tự HBMeta.SPIN.slot (chiều kim đồng hồ từ đỉnh),
    // giữa 2 nan art.json["meta"].spin_wheel_8.spokes_deg_ccw_from_east = [1, 45, 89, 133, 179, 225, 271, 316]
    var SPIN_A = [111, 67, 23, 338.5, 293.5, 248, 202, 156];

    // ---------------------------------------------------------------- QC thưởng: đếm lần xem đủ
    if (typeof HBAds !== 'undefined' && HBAds.rewarded && !HBAds._hbCount) {
        var _rw = HBAds.rewarded;
        HBAds.rewarded = function (reason, cb) {
            return _rw.call(HBAds, reason, function (ok) {
                if (ok) { try { var P = HBSave.get(); P.ads.rv = (P.ads.rv | 0) + 1; HBSave.flush(); } catch (e) { /* hồ sơ chưa nạp */ } }
                if (cb) cb(ok);
            });
        };
        HBAds._hbCount = true;
    }

    // ---------------------------------------------------------------- dụng cụ
    function once(f) { var d = false; return function () { if (d) return; d = true; if (f) f.apply(null, arguments); }; }
    function fr(f) { return cc.callFunc(f); }
    function P_() { return HBSave.get(); }
    /** Popup nền tối toàn màn (không khung): nội dung dựng trong box cao `span` (co cho vừa máy thấp). */
    function dark(owner, span, o) {
        o = o || {};
        var p = new HBUi.Pop(owner, 0, 0, { panel: false, closable: !!o.closable, dim: o.dim === undefined ? 228 : o.dim,
                                            dimColor: o.dimColor || DARK, onBack: o.onBack || null, z: o.z || 0 });
        p.fitTo(span, 30);                         // bàn có banner: Pop.open -> clearBanner dời / co nếu nút rơi vào dải banner
        return p;
    }
    /** Tâm phần mực của ảnh (g, n) dựng thành `node` so với tâm node (face nếu có, không thì hộp alpha), px hiển thị y lên. */
    function inkOff(g, n, node) {
        var it = HBArt.info(g, n);
        if (!it) return { x: 0, y: 0, w: 0, h: 0 };
        if (it.face) return HBArt.faceOff(g, n, node);
        var b = it.bbox || [0, 0, it.w, it.h], sx = node._sx || 1, sy = node._sy || 1;
        return { x: ((b[0] + b[2]) / 2 - it.w / 2) * sx, y: (it.h / 2 - (b[1] + b[3]) / 2) * sy, w: (b[2] - b[0]) * sx, h: (b[3] - b[1]) * sy };
    }
    /** Tâm hộp alpha ảnh (g, n) dựng thành node so với tâm node (ảnh chữ tiêu đề: face loang màu chỉ bắt một nửa chữ). */
    function boxOff(g, n, node) {
        var it = HBArt.info(g, n);
        if (!it) return { x: 0, y: 0 };
        var b = it.bbox || [0, 0, it.w, it.h], sx = node._sx || 1, sy = node._sy || 1;
        return { x: ((b[0] + b[2]) / 2 - it.w / 2) * sx, y: (it.h / 2 - (b[1] + b[3]) / 2) * sy };
    }
    /** Ảnh chữ tiêu đề kit (g, n) rộng w, tâm hộp alpha tại (x, y). Thiếu ảnh -> nhãn vàng viền nâu. */
    function titleArt(p, g, n, w, x, y, z, str) {
        if (!HBArt.has(g, n)) return p.text(str || '', 84, x, y, { color: GOLD, edge: GOLD_E, w: w });
        var s = HBArt.spriteW(g, n, w), o = boxOff(g, n, s);
        s.setPosition(x - o.x, y - o.y);
        p.box.addChild(s, z || 6);
        return s;
    }
    /** Ruy băng xanh + ẢNH chữ tiêu đề nhóm bất kỳ (HBUi.Pop.title chỉ tra nhóm 'ui'): chữ vừa MẶT ruy băng, tâm chữ = tâm mặt. */
    function ribbon(p, g, img, str, o) {
        o = o || {};
        var rw = o.w || Math.min(900, p.w * 1.06), rib = HBArt.ui('ribbon', rw), it = HBArt.info('ui', 'ribbon');
        var rh = it ? it.h * rib._sy : 180, y = p.h * 0.5 + (o.dy === undefined ? 10 : o.dy), lb;
        rib.setPosition(0, y);
        rib._mk = 'pop.ribbon';
        p.box.addChild(rib, 5);
        var fc = HBArt.faceOff('ui', 'ribbon', rib);
        // chữ CONG Codex vẽ theo mặt ruy băng (ttext/X cho ảnh chữ title_X; luật tiêu đề trên nền cong 23/11)
        var tk = o.tt || (img ? String(img).replace(/^title_/, '') : null), tt = tk ? HBArt.ribbonText(tk, rib, 'ui', 'ribbon') : null;
        if (tt !== null && tk) {
            p.rib = rib; p.ribLabel = tt || null;
            if (tt) { tt._mk = 'pop.ribbon/t'; p.box.addChild(tt, 6); }
            return tt || rib;
        }
        if (img && HBArt.has(g, img)) {
            var ti = HBArt.info(g, img), fw = fc.w > 0 ? fc.w : rw * 0.7, fh = fc.h > 0 ? fc.h : rh * 0.5;
            var tb = ti.bbox || [0, 0, ti.w, ti.h], k = Math.min(fw * (o.iw || 0.86) / (tb[2] - tb[0]), fh * 0.62 / (tb[3] - tb[1]));
            lb = HBArt.spriteW(g, img, ti.w * k);
            var tf = boxOff(g, img, lb);
            lb.setPosition(fc.x - tf.x, y + fc.y - tf.y);
        } else {
            lb = HBArt.label(str, HBArt.capSize(Math.max(30, (fc.h || rh * 0.5) * 0.34)), { edge: HBArt.GREEN_D, w: (fc.w || rw * 0.62) * 0.9 });
            lb.setPosition(fc.x, y + fc.y);
        }
        lb._mk = 'pop.ribbon/t';
        p.box.addChild(lb, 6);
        p.rib = rib; p.ribLabel = lb;
        return lb;
    }
    /** Tia xoay chậm + quầng sau một cụm. */
    function rays(p, x, y, w, t, z) {
        if (HBArt.has('fx', 'rays')) {
            var r = p.art('fx', 'rays', w, x, y, z || 1);
            r._noStagger = true;
            r.runAction(cc.repeatForever(cc.rotateBy(t || 8, 360)));
        }
        var hl = new cc.Node();
        hl._noStagger = true;
        p.add(hl, 0, 0, (z || 1) - 1);
        HBAnim.halo(hl, x, y, w * 0.8, 0);
    }
    /** Lấp lánh quanh (x, y) bán kính r. */
    function twinkle(p, x, y, r, n, z) {
        var pts = [], i, nd = new cc.Node();
        nd._noStagger = true;
        p.add(nd, 0, 0, z || 9);
        for (i = 0; i < (n || 6); i++) {
            var a = i * 2 * Math.PI / (n || 6) + 0.4;
            pts.push([x + Math.cos(a) * r * (0.85 + (i % 2) * 0.25), y + Math.sin(a) * r * (0.8 + (i % 3) * 0.12), 40 + (i % 3) * 14]);
        }
        HBAnim.sparkles(nd, pts, 0);
    }
    /** Gà mẹ khung `name` động: popIn rồi thở / mừng / cầm cờ. */
    function hen(p, name, w, x, y, z, mode) {
        var h = p.hen(name, w, x, y, z || 5);
        HBAnim.popIn(h, 0.2);
        if (mode === 'cheer') HBAnim.henCheer(h, 0.5);
        else if (mode === 'flag') h.runAction(cc.sequence(cc.delayTime(0.5), fr(function () { HBAnim.henFlag(h); })));
        else HBAnim.henIdle(h, 0.5);
        return h;
    }
    /** Vịt con khung anim (kit duck) rộng wd, chân tại (x, y): chớp mắt + nhảy mừng lặp, lệch pha delay. */
    function duck(parent, wd, x, y, z, delay) {
        var it = HBArt.info('duck', 'stand'), m = HBArt.animMeta('duck'), ks = m && it ? wd * m.scale / it.w : 0.4;
        var d = HBArt.actor('duck', 'stand', ks);
        d.setPosition(x, y);
        d._noStagger = true;
        parent.addChild(d, z || 5);
        var sx = d._sx || 1, sy = d._sy || 1;
        d.setScale(sx * 0.5, sy * 0.5);
        d.runAction(cc.sequence(cc.delayTime(0.2 + (delay || 0) * 0.3), HBFx.waitShow(d), cc.scaleTo(0.24, sx * 1.06, sy * 0.94).easing(cc.easeBackOut()),
            cc.scaleTo(0.1, sx, sy)));
        d.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.9 + (delay || 0)),
            fr(function () { HBArt.frameTo(d, 'blink'); }), cc.delayTime(0.14), fr(function () { HBArt.frameTo(d, 'stand'); }),
            cc.delayTime(0.7), fr(function () { HBArt.frameTo(d, 'jump'); }), cc.jumpBy(0.42, cc.p(0, 0), 24, 1),
            fr(function () { HBArt.frameTo(d, 'happy'); }), cc.delayTime(0.55), fr(function () { HBArt.frameTo(d, 'stand'); }))));
        return d;
    }
    /** Đồng hồ kỳ (v8, kit đợt 7): viên trống lobby/timer_tag_blank + đồng hồ rời hud/icon_clock, số đo m_lobby_v2 khổ 1080
     *  (đo điểm ảnh 23/11: viên 395..683 x 281..351 = 288 x 70, đồng hồ cao 50, khe đồng hồ - chữ 22, chữ hoa 31 Baloo teal) nhân
     *  sc; CỤM đồng hồ + chữ giữa MẶT viên (HBArt.clockPill), tâm hộp alpha viên tại (x, y). Trả {node, lb}; lb.setText canh lại. */
    function timerTag(parent, x, y, sc, str, z, mk) {
        var r = HBArt.clockPill(parent, 'lobby', x, y, 288 * sc, 70 * sc, str,
            { cap: 31 * sc, clock: 50 * sc, gap: 22 * sc, lo: { plain: true, font: HBArt.FONT_T(), color: [5, 81, 79] }, z: z || 7,
              mk: mk });
        return { node: r.bg, lb: r.lb, pill: r };
    }
    function left(ms) { return HBMeta.fmtLeft(ms); }
    /** Thở đều SAU khi popup bung xong (tránh chồng scaleTo với hiện so le của HBUi.Pop.open). */
    function breatheLater(n, amp, per, d) { n.runAction(cc.sequence(cc.delayTime(d || 0.6), fr(function () { HBFx.breathe(n, amp, per); }))); }
    /** Màn chính `level` (không DDA) - để lấy huy hiệu phần tử theo nội dung màn (HBMeta.mechTag). */
    function lvOf(level) { var r = HBLevels.get(level, null); return r ? r.lv : null; }

    // ---------------------------------------------------------------- thưởng
    function rList(r) {
        var a = [], i, k;
        if (!r) return a;
        if (r.coin) a.push(['ui', 'coin', r.coin]);
        for (i = 0; i < HBMeta.BOOSTERS.length; i++) { k = HBMeta.BOOSTERS[i]; if (r[k]) a.push(['ui', 'ic_' + k, r[k]]); }
        return a;
    }
    /** Hàng thưởng giữa (x, y): icon rộng w + "xN" chân phải icon. Trả [{ic, lb, n}]. */
    function rRow(parent, r, x, y, w, gap, z) {
        var a = rList(r), out = [], i, x0 = x - ((a.length - 1) * (w + gap)) / 2;
        for (i = 0; i < a.length; i++) {
            var cx = x0 + i * (w + gap), ic = HBArt.spriteW(a[i][0], a[i][1], w);
            ic.setPosition(cx, y);
            parent.addChild(ic, z || 5);
            var lb = HBArt.label('x' + a[i][2], w * 0.36, {});
            lb.setPosition(cx + w * 0.2, y - w * 0.44);
            parent.addChild(lb, (z || 5) + 1);
            out.push({ ic: ic, lb: lb, n: a[i][2] });
        }
        return out;
    }
    /** Nhãn thưởng (popup/tag_reward, nhiều món: tag_reward_wide) cao h tại (x, y): icon + "xN" mỗi món, cụm giữa MẶT nhãn. */
    function sticker(parent, r, x, y, h, z, pre, L) {
        var a = rList(r), nm = a.length > 1 ? 'tag_reward_wide' : 'tag_reward', it = HBArt.info('popup', nm), node = new cc.Node(), i;
        node.setPosition(x, y);
        parent.addChild(node, z || 9);
        node._sx = node._sy = 1;
        if (!it) return node;
        // L (tuỳ chọn, 1 món): {w: rộng ẢNH hiển thị (giãn thân 9-slice, góc giữ tỉ lệ k), coin: [dx, dy, rộng], text: [dx, dy, cao chữ
        // hoa]} - toạ độ so tâm hộp alpha (đo mockup), chữ to cạnh xu như mockup B heo đất thay cho "x20" nhỏ góc dưới
        var k = h / it.h, nw = L && L.w && it.nine ? L.w - it.w * k : 0;
        var s = nw ? HBArt.nine('popup', nm, L.w, h, 0, k) : HBArt.spriteW('popup', nm, it.w * k);
        node.addChild(s, 0);
        // vùng trong viền cam = hộp alpha thu 80 % ngang / 62 % dọc (face loang màu của kit chỉ bắt dải tia giữa)
        var b = it.bbox || [0, 0, it.w, it.h], cx = ((b[0] + b[2]) / 2 - it.w / 2) * k, cy = (it.h / 2 - (b[1] + b[3]) / 2) * k;
        var inW = (b[2] - b[0]) * 0.8 * k + nw, inH = (b[3] - b[1]) * 0.62 * k;
        var iw = Math.min(inH * 0.95, inW / (a.length * 1.5)), step = inW / a.length, x0 = cx - (a.length - 1) * step / 2;
        if (L && L.coin && a.length === 1) {
            var ic1 = HBArt.spriteW(a[0][0], a[0][1], L.coin[2]);
            ic1.setPosition(cx + L.coin[0], cy + L.coin[1]);
            node.addChild(ic1, 1);
            var lb1 = HBArt.label((pre || 'x') + a[0][2], HBArt.capSize(L.text[2]), {});
            lb1.setPosition(cx + L.text[0], cy + L.text[1]);
            node.addChild(lb1, 2);
            a = [];
        }
        for (i = 0; i < a.length; i++) {
            var ic = HBArt.spriteW(a[i][0], a[i][1], iw);
            ic.setPosition(x0 + i * step - iw * 0.2, cy + iw * 0.08);
            node.addChild(ic, 1);
            var lb = HBArt.label((pre || 'x') + a[i][2], iw * 0.46, {});
            lb.setPosition(x0 + i * step + iw * 0.36, cy - iw * 0.26);
            node.addChild(lb, 2);
        }
        node.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.5, 4).easing(cc.easeSineInOut()), cc.rotateTo(0.5, -4).easing(cc.easeSineInOut()))));
        return node;
    }
    /** Thưởng bay: xu bay lên ví (đỉnh màn), booster bay lên rồi tan. from = toạ độ stage. */
    function flyReward(owner, from, r) {
        if (!r) return;
        if (r.coin) HBFx.flyCoins(owner.stage, from.x, from.y, 540, (owner.TY || owner.HH) - 80, Math.min(10, 3 + Math.round(r.coin / 15)),
                                  function () { HBSound.play('coin'); }, null, 1200);
        var k = 0, i;
        for (i = 0; i < HBMeta.BOOSTERS.length; i++) {
            var b = HBMeta.BOOSTERS[i];
            if (!r[b]) continue;
            var ic = HBArt.ui('ic_' + b, 150);
            ic.setPosition(from.x + (k++) * 130 - 60, from.y);
            owner.stage.addChild(ic, 1200);
            ic.runAction(cc.sequence(cc.spawn(cc.moveBy(0.7, cc.p(0, 260)).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.35), cc.fadeOut(0.35))),
                cc.removeSelf(true)));
        }
    }
    /** Biểu tượng phần tử (cùng luật HBPopups.elIcon). */
    function elIcon(k, w) { return HBPopups.elIcon ? HBPopups.elIcon(k, w) : HBArt.ui('el_' + k, w); }

    // ================================================================ sự kiện thu thập
    /** Welcome sự kiện (ảnh 26): khung + ruy băng chữ tên sự kiện, tranh chủ đề, câu luật, Let's Go, đồng hồ kỳ. */
    function eventIntro(owner, s, next) {
        var P = P_(), th = (s && s.theme) || HBMeta.eventTheme(P), T = HBText.EV[th] || HBText.EV.corn, done = once(next);
        P.ev.seen = true;
        HBSave.flush();
        var p = new HBUi.Pop(owner, 880, 1160, { onClose: done });
        ribbon(p, 'popup', TITLE_EV[th], T[0]);
        p.closeBtn();
        var pic = p.art('event', th + '_intro_picture', 780, 0, 196, 3);
        if (pic._missing) p.art('event', 'corn_intro_picture', 780, 0, 196, 3);
        twinkle(p, 0, 200, 400, 6, 9);
        p.text(T[1], 46, 0, -110, { plain: true, wrap: 720 });
        hen(p, 'flag_a', 250, -340, -360, 8, 'flag');
        // TEST_MAY_V6 ⚪5: Let's Go GIỮA khung như ảnh gốc 26 (trước +30 chừa chỗ gà mẹ cầm cờ -> lệch 25 px máy)
        var b = p.button('green', 440, 0, -350, HBText.LETS_GO, function () { p.closeFx(); }, { mk: 'pop.ev_go' });
        b.node.runAction(cc.sequence(cc.delayTime(0.6), fr(function () { HBFx.breathe(b.node, 0.04, 1.3); })));
        timerTag(p.box, 0, -580, 1.25, left(HBMeta.eventLeft(P, HBSave.now())), 8, 'pop.ev_timer');
        p.open();
        return p;
    }

    /** "Collection Reward" (ảnh 29 / 46) - thưởng ĐÃ cộng ở HBMeta.eventAdd; Extra Bonus (QC) cộng thêm 1 lần (x2). */
    function collect(owner, s, next) {
        var P = P_(), done = once(next), r = s.reward || {}, busy = false;
        var p = new HBUi.Pop(owner, 860, 1100, { closable: false });          // cao 1100: 2 nút xếp trên dưới
        // anh 24/11 "slot title ngắn nên text congrats ríu lại": ruy băng DÀI vẽ liền chữ (Codex popup/title_ribbon_congrats)
        if (HBArt.has('popup', 'title_ribbon_congrats')) {
            // to 1060 + HẠ: đáy dải ruy băng giữa (ảnh 1100 px: đáy dải ở 148 / 246, thấp hơn tâm 25 px) nằm dưới mép trong viền
            // khung ~45 px -> không lộ viền ngang khung dưới ruy băng (anh 24/11)
            var rb = p.art('popup', 'title_ribbon_congrats', 1060, 0, p.h * 0.5 - 24, 5);
            rb._mk = 'pop.ribbon';
            p.rib = rb;
        } else ribbon(p, 'popup', 'title_congratulations', HBText.CONGRATS);
        // xu + quầng tia CÙNG tâm, số "xN" giữa ngay dưới xu (anh: "coin và ánh sáng bị lệch")
        var a = rList(r), w = a.length > 1 ? 200 : 260, cx = -50, cy = 255;
        rays(p, cx, cy, 640, 8, 2);
        var row = rRow(p.box, r, cx, cy, w, 40, 5), i;
        for (i = 0; i < row.length; i++) row[i].lb.setPosition(row[i].ic.getPositionX(), cy - w * 0.6);
        for (i = 0; i < row.length; i++) HBFx.countUp(row[i].lb, 0, row[i].n, 0.5, function (v) { return 'x' + v; }, 0.45);
        twinkle(p, cx, cy, 230, 6, 9);
        hen(p, 'cheer', 250, 300, 155, 6, 'cheer');
        p.text(s.grand ? HBText.GRAND_PRIZE : HBText.COLLECT_REWARD, 46, 0, -25, { plain: true, wrap: 760 });
        var from = function () { return p.toStage(cx, cy); };
        // 2 nút họ cỡ m_win (soát phạm vi B 23/11): hộp alpha cao 145 như CONTINUE m_win, góc 9-slice không giãn dọc (nút xanh
        // 1,228 x 145 / 197; nút cam ảnh nguồn cao alpha ~162 -> 0,895). Anh 24/11: 2 nút CÙNG cỡ, chữ CÙNG cỡ, nằm cạnh nhau thì
        // tràn khung -> xếp TRÊN DƯỚI: Extra Bonus (QC, nhãn thưởng góc) trên, CLAIM dưới, cùng 480 x 145, chữ hoa cùng cap
        var BW = 540, BH = 160, BCAP = 43;                     // anh 24/11 "cho 2 button to thêm 1 chút" (480 x 145 -> 540 x 160)
        p.button('green', BW, 0, -405, HBText.CLAIM, function () {
            if (busy) return;
            busy = true;
            flyReward(owner, from(), r);
            p.closeFx(done);
        }, { mk: 'pop.ev_claim', fit: [BW, BH, 0.904], cap: BCAP });
        var xb = p.button('orange', BW, 0, -215, HBText.EXTRA_BONUS, function (b) {
            if (busy) return;
            busy = true;
            b.on = false;
            HBAds.rewarded('collect_x2', function (ok) {
                if (!ok) { busy = false; b.on = true; return; }
                HBMeta.grant(P, r);
                HBSave.flush();
                for (var j = 0; j < row.length; j++) HBFx.countUp(row[j].lb, row[j].n, row[j].n * 2, 0.4, function (v) { return 'x' + v; }, 0);
                flyReward(owner, from(), { coin: (r.coin | 0) * 2, magnet: (r.magnet | 0) * 2, claw: (r.claw | 0) * 2, shrinker: (r.shrinker | 0) * 2 });
                p.layer.runAction(cc.sequence(cc.delayTime(0.9), fr(function () { p.closeFx(done); })));
            });
        }, { video: true, h: 150, mk: 'pop.ev_extra', fit: [BW, BH, 0.895], cap: BCAP, fillW: 0.95, gap: 12 });
        sticker(p.box, r, BW / 2 - 20, -215 + 68, 100, 9);
        xb.node.runAction(cc.sequence(cc.delayTime(0.6), fr(function () { HBFx.breathe(xb.node, 0.035, 1.3); })));
        p.open();
        HBFx.burst(p.box, cx, cy, { n: 14, names: ['sparkle', 'star'], r: 360, size: 56, z: 8 });
        HBSound.play('gift');
        return p;
    }

    // ================================================================ Duckling Derby
    /** Welcome Derby (ảnh 30): đấu trường + 2 vịt con động, câu luật, PLAY, đồng hồ kỳ; lần đầu -> How to Play. */
    function derbyIntro(owner, s, next) {
        var P = P_(), done = once(next), howto = !!(s && s.howto);
        P.cup.seen = true;
        HBSave.flush();
        var p = new HBUi.Pop(owner, 880, 1160, { onClose: function () { if (howto) howTo(owner, done); else done(); } });
        ribbon(p, 'popup', 'title_duckling_derby', HBText.DERBY);
        p.closeBtn();
        p.art('event', 'derby_arena_picture', 800, 0, 200, 3);
        duck(p.box, 170, -270, 40, 6, 0);
        duck(p.box, 150, 280, 40, 6, 0.7);
        twinkle(p, 0, 230, 380, 6, 9);
        p.text(HBText.DERBY_WELCOME, 46, 0, -120, { plain: true, wrap: 740 });
        var b = p.button('green', 440, 0, -350, HBText.PLAY, function () { p.closeFx(); }, { mk: 'pop.derby_play' });
        b.node.runAction(cc.sequence(cc.delayTime(0.6), fr(function () { HBFx.breathe(b.node, 0.04, 1.3); })));
        timerTag(p.box, 0, -580, 1.25, left(HBMeta.derbyLeft(P, HBSave.now())), 8, 'pop.derby_timer');
        p.open();
        return p;
    }
    /** How to Play (ảnh 31): 4 bước zigzag + mũi tên nảy, chạm để tiếp. */
    function howTo(owner, next) {
        var P = P_(), q = dark(owner, 1820, { dim: 236 }), i;
        P.cup.howto = true;
        HBSave.flush();
        titleArt(q, 'popup', 'title_how_to_play', 760, 0, 800, 6, HBText.HOW_TO_PLAY);
        var at = [[-210, 480], [210, 180], [-210, -120], [210, -420]];
        for (i = 0; i < 4; i++) {
            var pic = q.art('event', 'derby_howto_' + (HBText.HOWTO_PIC ? HBText.HOWTO_PIC[i] : i + 1), 350, at[i][0], at[i][1], 4);
            HBFx.bob(pic, 6, 2.2, i * 0.3);
            q.text(HBText.HOWTO[i], 44, at[i][0], at[i][1] - 205, { w: 400 });
            if (i < 3) {
                var dx = at[i + 1][0] - at[i][0], dy = at[i + 1][1] - at[i][1];
                var ar = q.art('ui', 'arrow_bounce', 90, at[i][0] + dx * 0.5, at[i][1] + dy * 0.5 + 40, 5);
                ar.setRotation(-Math.atan2(dx, -dy) * 180 / Math.PI);
            }
        }
        q.text(HBText.TAP_CONTINUE, 46, 0, -800, {});
        q.tapAnywhere(function () { q.closeFx(next); });
        q.open();
        return q;
    }
    function botName(id) { var B = HBText.BOTS; return B[((id | 0) % B.length + B.length) % B.length]; }
    function av(n) { return 'av_avatar_' + (n < 10 ? '0' : '') + n; }
    /** Một dòng bảng (event/derby_row, dòng mình derby_row_me xanh): hạng / huy chương, avatar, tên, vịt + điểm, giỏ thưởng top 10. */
    function derbyRow(parent, r, rank, w, h, x, y, z, P) {
        var node = new cc.Node(), nm = r.me ? 'derby_row_me' : 'derby_row';
        node.setPosition(x, y);
        node._sx = node._sy = 1;
        parent.addChild(node, z);
        var bg = HBArt.nine('event', nm, w, h, 70);
                node.addChild(bg, 0);
        var f = HBArt.faceOff('event', nm, bg), L = f.x - f.w / 2, R = f.x + f.w / 2, cy = f.y, out = { node: node };
        var tc = r.me ? HBArt.WHITE : [96, 46, 14], te = r.me ? HBArt.GREEN_D : null, k = h / 156;   // số đo gốc theo dòng cao 156
        function lab(str, size, xx, ax) {
            var o = te ? { edge: te, ax: ax } : { plain: true, font: HBArt.FONT_T(), color: tc, ax: ax };
            var l = HBArt.label(str, size, o);
            l.setPosition(xx, cy);
            node.addChild(l, 3);
            return l;
        }
        if (rank <= 3) {
            var md = HBArt.spriteW('event', 'derby_medal_' + rank, h * 0.62);
            md.setPosition(L + 52 * k, cy);
            node.addChild(md, 2);
            out.medal = md;
        }
        out.rank = lab(String(rank), 48 * k, L + 52 * k);
        if (rank <= 3) out.rank.setVisible(false);
        var ring = HBArt.spriteW('event', 'derby_avatar_ring', h * 0.8);
        ring.setPosition(L + 150 * k, cy);
        node.addChild(ring, 1);
        var a = HBArt.spriteW('event', av(r.av || 1), h * 0.8 * 0.7);     // trong mặt kem của vòng (face 36..200 / 236)
        a.setPosition(L + 150 * k, cy);
        node.addChild(a, 2);
        // dòng mình tên "You" (anh 24/11), không hiện mã Player1234
        lab(r.me ? HBText.YOU : botName(r.id), 46 * k, L + 220 * k, 0);
        var dk = HBArt.spriteW('duck', 'stand', h * 0.5);
        dk.setPosition(R - 215 * k, cy + 2 * k);
        node.addChild(dk, 2);
        out.score = lab(String(r.score), 46 * k, R - 150 * k);
        if (rank <= 10) {
            var bk = HBArt.spriteW('event', 'derby_basket_' + (rank <= 3 ? BASKET[rank - 1] : 'locked'), h * 0.56);
            bk.setPosition(R - 52 * k, cy + 4 * k);
            node.addChild(bk, 2);
        }
        return out;
    }
    /**
     * Bảng xếp hạng (ảnh 33 / 52 / 63). o: {from, to, add} sau thắng (lên hạng: dòng mình trượt lên, điểm đếm, mũi tên xanh)
     * hoặc {lobby: true} (mở từ nút cúp sảnh). Hiện 5 dòng quanh hạng mình (không ScrollView: bẫy nuốt chạm JSB).
     */
    function derbyBoard(owner, o, next) {
        o = o || {};
        var P = P_(), now = HBSave.now(), lg = HBMeta.league(P), done = once(next), i, j;
        HBMeta.derbyTick(P, now);
        var rows = HBMeta.derbyTable(P), me = 0;
        for (i = 0; i < rows.length; i++) if (rows[i].me) me = i;
        P.cup.rank = me + 1;
        HBSave.flush();
        var q = dark(owner, 1960, { dim: 255, dimColor: NAVY, closable: !!o.lobby, onBack: function () { q.closeFx(done); } });
        var top = 920;
        q.art('event', 'derby_arena_picture', 1060, 0, top - 240, 2);
        var cup = q.art('event', 'derby_cup_' + CUPS[lg - 1], 170, 340, top - 260, 4);
        HBFx.bob(cup, 6, 2.0, 0.2);
        var rib = q.art('event', 'derby_league_ribbon', 460, 0, top - 470, 5);
        rib._mk = 'pop.derby_league';
        // tên giải: chữ CONG Codex theo mặt ruy băng tím (ttext/league_<giải>, ruy băng cỡ cố định); chưa đóng gói bộ chữ thì chữ rời
        var rl = HBArt.ribbonText('league_' + LEAGUE_TT[lg - 1], rib, 'event', 'derby_league_ribbon');
        if (rl === null) {
            rl = HBArt.label(HBText.LEAGUES[lg - 1], 40, { edge: PURPLE_E, w: 300, mk: 'pop.derby_league/t' });
            HBArt.onFace(rl, 'event', 'derby_league_ribbon', rib);
        }
        if (rl) { rl._mk = 'pop.derby_league/t'; q.box.addChild(rl, 6); }
        timerTag(q.box, 0, top - 620, 1.1, left(HBMeta.derbyLeft(P, now)), 6, 'pop.derby_timer');
        // dòng TO, xếp SÁT nhau (anh 24/11): khe 4 px; đỉnh dòng 1 dưới thẻ giờ (đáy ~270). Lần 2 (anh 24/11 "vẽ slot to ra hơn
        // chút"): 980 x 156 -> 1010 x 190 (nội dung dòng theo tỉ lệ), chữ + CONTINUE dời xuống, khung co 1960
        var W = 1010, H = 190, Y0 = 170, DY = 194, w0 = Math.max(0, Math.min(rows.length - 5, me - 2)), slots = [];
        for (j = 0; j < 5; j++) slots.push(Y0 - j * DY);
        var jMe = me - w0, up = !o.lobby && o.from > o.to, jFrom = up ? Math.min(5, jMe + (o.from - o.to)) : jMe, built = [];
        for (j = 0; j < 5; j++) {
            var rr = rows[w0 + j], rk = w0 + j + 1, y = slots[j], y0 = y;
            if (up && j > jMe && j <= jFrom) y0 = slots[j - 1];
            if (up && j === jMe) y0 = slots[Math.min(jFrom, 4)];      // hạng cũ ngoài 5 dòng: đứng ô CUỐI (không chừa ô trống)
            var row = derbyRow(q.box, rr, rk, W, H, 0, y0, rr.me ? 8 : 6, P);
            row.node._noStagger = true;
            row.y = y;
            built.push(row);
        }
        var meRow = built[jMe];
        if (up) {
            // nhịp lên hạng (anh 24/11): GIỮ ở hạng cũ (dòng mình sáng nhấp + điểm đếm lên) -> NHẤC dòng (phóng 1,05) trượt lên hạng
            // mới, các dòng kia trượt xuống nhường chỗ, số hạng đếm theo -> ĐÁP: hạ về cỡ thường + nảy, loé sáng sau dòng, vòng sáng,
            // bung sao, tiếng 'rank'
            var from = o.from, sc0 = Math.max(0, rows[me].score - (o.add | 0)), T0 = 0.45, HOLD = 0.95, MV = 0.75;
            var T1 = T0 + HOLD, T2 = T1 + 0.12 + MV;
            meRow.rank.setText(String(from));
            meRow.rank.setVisible(true);
            if (meRow.medal) meRow.medal.setVisible(false);
            meRow.score.setText(String(sc0));
            for (j = 0; j < built.length; j++) {
                (function (rw, jj) {
                    if (jj === jMe || rw.node.getPositionY() === rw.y) return;
                    rw.node.runAction(cc.sequence(cc.delayTime(T1 + 0.12), cc.moveTo(MV, cc.p(0, rw.y)).easing(cc.easeSineInOut())));
                })(built[j], j);
            }
            var ua = HBArt.spriteW('event', 'rank_up', 60);
            ua.setPosition(-W / 2 + 40, 0);
            meRow.node.addChild(ua, 6);
            ua.setOpacity(0);
            ua.runAction(cc.sequence(cc.delayTime(T1), cc.fadeIn(0.15), cc.moveBy(MV, cc.p(0, 34)), cc.fadeOut(0.3)));
            // loé sáng ngang sau dòng mình lúc đáp (đĩa sáng kit popup/glow_disc dẹt theo dòng; dưới dòng mình, trên dòng khác)
            var gl = HBArt.has('popup', 'glow_disc') ? HBArt.spriteW('popup', 'glow_disc', W * 1.25) : null;
            if (gl) {
                var gk = gl._sx || 1;
                gl.setScaleY(gk * H * 2.2 / Math.max(1, gl.getContentSize().height * gk));
                gl.setPosition(0, meRow.y);
                gl.setOpacity(0);
                q.box.addChild(gl, 7);
                gl.runAction(cc.sequence(cc.delayTime(T2), cc.fadeTo(0.12, 230), cc.delayTime(0.15), cc.fadeOut(0.55)));
            }
            meRow.node.runAction(cc.sequence(cc.delayTime(T0), fr(function () {
                HBFx.countUp(meRow.score, sc0, rows[me].score, 0.45, function (v) { return String(v); }, 0.1);
            }), cc.scaleTo(0.18, 1.035).easing(cc.easeSineOut()), cc.scaleTo(0.22, 1).easing(cc.easeSineIn()),
            cc.delayTime(HOLD - 0.4), cc.scaleTo(0.12, 1.05).easing(cc.easeSineOut()), fr(function () {
                HBFx.countUp(meRow.rank, from, me + 1, MV * 0.9, function (v) { return String(v); }, 0);
            }), cc.moveTo(MV, cc.p(0, meRow.y)).easing(cc.easeSineInOut()), fr(function () {
                if (meRow.medal) { meRow.medal.setVisible(true); meRow.rank.setVisible(false); HBFx.popIn(meRow.medal, 0, 0.3); }
                meRow.node.setScale(1);
                HBFx.punch(meRow.node, 1.07);
                HBFx.ring(q.box, -W / 2 + 150, meRow.y, 240, 12);
                HBFx.burst(q.box, 0, meRow.y, { n: 16, names: ['sparkle', 'star'], r: 360, size: 52, z: 12 });
                HBSound.play('rank');
            })));
        } else HBFx.breathe(meRow.node, 0.012, 1.6);
        var top10 = me + 1 <= 10;
        q.text(top10 || lg >= 5 ? HBText.DERBY_HOLD : HBText.DERBY_UP, 40, 0, -760, { wrap: 880 });
        var b = q.button('green', 440, 0, -905, HBText.CONTINUE, function () { q.closeFx(done); }, { mk: 'pop.derby_continue' });
        b.node.runAction(cc.sequence(cc.delayTime(up ? 2.5 : 1.2), fr(function () { HBFx.breathe(b.node, 0.04, 1.3); })));
        q.open();
        return q;
    }
    /** Chốt kỳ đua đã hết (TrySettleRank): hạng + thưởng (đã cộng) + QC x2 -> Move Up a League nếu lên giải. */
    function derbyEnd(owner, next) {
        var P = P_(), res = HBMeta.derbySettle(P, HBSave.now()), done = once(next), busy = false;
        HBSave.flush();
        if (!res) { done(); return null; }
        if (owner.refresh) owner.refresh();
        var after = function () { if (res.up) moveUp(owner, res, done); else done(); };
        var q = dark(owner, 1700, { dim: 236 });
        titleArt(q, 'popup', 'title_derby_ended', 820, 0, 690, 6, HBText.DERBY_ENDED);
        rays(q, 0, 340, 760, 10, 2);
        twinkle(q, 0, 340, 300, 6, 9);                    // ánh sáng như popup booster (anh 23/11): tia xoay + quầng thở + lấp lánh
        var cup = q.art('event', 'derby_cup_' + CUPS[res.league - 1], 300, 0, 350, 4);
        HBFx.bob(cup, 8, 2.0, 0.3);
        if (res.rank <= 3) q.art('event', 'derby_medal_' + res.rank, 130, 170, 230, 5);
        q.text(HBText.fmt(HBText.DERBY_RANK, res.rank), 62, 0, 80, { color: GOLD, edge: GOLD_E });
        if (!res.up) {
            q.text(HBText.fmt(res.down ? HBText.DERBY_DOWN : HBText.DERBY_STAY, HBText.LEAGUES[res.to - 1]), 42, 0, 0, { wrap: 860 });
        }
        if (res.reward) {
            var row = rRow(q.box, res.reward, 0, -190, 150, 60, 5), k;
            for (k = 0; k < row.length; k++) HBFx.countUp(row[k].lb, 0, row[k].n, 0.5, function (v) { return 'x' + v; }, 0.45);
            q.button('green', 330, -185, -460, HBText.CLAIM, function () {
                if (busy) return;
                busy = true;
                flyReward(owner, q.toStage(0, -190), res.reward);
                q.closeFx(after);
            }, { mk: 'pop.derby_claim' });
            q.button('orange', 360, 185, -460, HBText.CLAIM_X2, function (b) {
                if (busy) return;
                busy = true;
                b.on = false;
                HBAds.rewarded('derby_x2', function (ok) {
                    if (!ok) { busy = false; b.on = true; return; }
                    HBMeta.grant(P, res.reward);
                    HBSave.flush();
                    for (var j = 0; j < row.length; j++) HBFx.countUp(row[j].lb, row[j].n, row[j].n * 2, 0.4, function (v) { return 'x' + v; }, 0);
                    flyReward(owner, q.toStage(0, -190), res.reward);
                    q.layer.runAction(cc.sequence(cc.delayTime(0.9), fr(function () { q.closeFx(after); })));
                });
            }, { video: true, h: 150, mk: 'pop.derby_x2' });
        } else {
            q.text(HBText.DERBY_NO_PRIZE, 42, 0, -190, { wrap: 860, color: GOLD, edge: GOLD_E });
            q.button('green', 440, 0, -460, HBText.CONTINUE, function () { q.closeFx(after); }, { mk: 'pop.derby_continue' });
        }
        q.open();
        HBSound.play('win');
        return q;
    }
    function moveUp(owner, res, next) {
        var q = dark(owner, 1600, { dim: 236 });
        titleArt(q, 'popup', 'title_move_up_a_league', 900, 0, 620, 6, HBText.DERBY_MOVE_UP);
        rays(q, 120, 260, 720, 9, 2);
        twinkle(q, 120, 260, 290, 6, 9);
        var c0 = q.art('event', 'derby_cup_' + CUPS[res.league - 1], 170, -270, 220, 4);
        c0.setOpacity(170);
        var ar = q.art('event', 'rank_up', 90, -90, 230, 5);
        ar.setRotation(90);
        HBFx.bob(ar, 8, 1.0, 0.2);
        var c1 = q.art('event', 'derby_cup_' + CUPS[res.to - 1], 320, 120, 260, 4);
        HBFx.punch(c1, 1.2);
        HBFx.bob(c1, 8, 2.0, 0.6);
        q.text(HBText.fmt(HBText.DERBY_NEXT, HBText.LEAGUES[res.to - 1]), 50, 0, -40, { color: GOLD, edge: GOLD_E, wrap: 880 });
        q.button('green', 440, 0, -300, HBText.CONTINUE, function () { q.closeFx(next); }, { mk: 'pop.derby_up' });
        q.open();
        HBFx.confetti(q.layer, 1080, owner.HH, 30, 3);
        return q;
    }

    // ================================================================ Lucky Spin
    /**
     * Lucky Spin (ảnh 47 / 48 / 64): ví xu, X, chữ tiêu đề, bánh 8 ô gắn trên tháp cối xay (meta/spin_*), kim đỏ cố định đỉnh,
     * dòng lượt còn, nút SPIN (lượt đầu trong ngày miễn phí, sau xem QC) + nhãn "+10 xu". Quay: rotateBy chậm dần 4,2 s.
     */
    function luckySpin(owner, s, next) {
        var P = P_(), done = once(next), spinning = false, i;
        HBMeta.touchDay(P, HBSave.now());
        var q = dark(owner, 1840, { dim: 238, onBack: function () { if (!spinning) q.closeFx(done); } });
        // ví xu (hud_coin_pill, cùng tỉ lệ sảnh x0,8)
        var cp = HBArt.atBox(HBArt.nineBox('ui', 'pill_coin', 294, 98, 0.52, 60), -330, 850);
        cp._mk = 'pop.spin_coin';
        q.add(cp, undefined, undefined, 8);
        var coinLb = HBArt.label(HBText.num(P.coins), HBArt.capSize(38), { w: 160, edge: [44, 7, 3], mk: 'pop.spin_coin/t' });
        var cfr = HBArt.faceRest(cp, 'ui', 'pill_coin');           // chữ giữa rãnh tối sau xu nướng sẵn (như ví sảnh)
        coinLb.setPosition(cfr ? cfr.x : -312, cfr ? cfr.y : 848);
        q.box.addChild(coinLb, 9);
        var xb = q.button('close', 120, 440, 850, '', function () { if (!spinning) q.closeFx(done); });
        titleArt(q, 'popup', 'title_lucky_spin', 720, 0, 720, 7, HBText.LUCKY_SPIN);
        var CY = 120, WW = 760;
        var tw = q.art('meta', 'spin_windmill_tower', 340, 0, -300, 2);
        tw._noStagger = true;
        hen(q, 'cheer', 260, -350, -400, 6, 'idle');
        var wheel = new cc.Node();
        wheel.setPosition(0, CY);
        wheel._noStagger = true;
        q.box.addChild(wheel, 4);
        var wi = HBArt.info('meta', 'spin_wheel_8'), ws = HBArt.spriteW('meta', 'spin_wheel_8', WW), wk = wi ? WW / wi.w : 1;
        var M8 = (HBArt.manifest().meta || {}).spin_wheel_8 || { center: [448, 459], radius_outer: 437 };
        if (wi) ws.setPosition((wi.w / 2 - M8.center[0]) * wk, (M8.center[1] - wi.h / 2) * wk);   // tâm bánh = tâm node
        wheel.addChild(ws, 0);
        var R = M8.radius_outer * wk, labs = [], icons = [];
        for (i = 0; i < 8; i++) {
            var a = SPIN_A[i] * Math.PI / 180, sl = HBMeta.SPIN.slot[i], st = P.spin.st[i] || 1, cell = new cc.Node();
            cell.setRotation(90 - SPIN_A[i]);
            cell.setPosition(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62);
            wheel.addChild(cell, 2);
            var ig = sl[0] === 'coin' ? ['ui', 'coin'] : (sl[0] === 'box' ? ['meta', 'gift_box_small'] : ['ui', 'ic_' + sl[0]]);
            var ic = HBArt.spriteW(ig[0], ig[1], R * 0.32);
            ic.setPosition(0, R * 0.06);
            cell.addChild(ic, 0);
            var lb = HBArt.label(sl[0] === 'box' ? 'x1' : 'x' + sl[1][Math.min(3, st) - 1], R * 0.12, {});
            lb.setPosition(0, -R * 0.2);
            cell.addChild(lb, 1);
            labs.push(lb); icons.push(cell);
        }
        wheel.setRotation(SPIN_A[0] - 90);
        var hub = HBArt.spriteW('meta', 'spin_hub', R * 0.42);
        hub.setPosition(0, CY);
        q.box.addChild(hub, 6);
        var pi = HBArt.info('meta', 'spin_pointer'), pw = 110, ph = pi ? pi.h * pw / pi.w : 150;
        var ptr = q.art('meta', 'spin_pointer', pw, 0, CY + R * 0.93 + ph * 0.42, 7);
        var info = q.text('', 44, 0, -580, { w: 860 });
        var btn = null, tag = null;
        function state() {
            var now = HBSave.now(), lf = HBMeta.spinLeft(P, now), free = HBMeta.spinFree(P, now);
            info.setText(lf <= 0 ? HBText.SPIN_DONE : (free ? HBText.SPIN_FREE : (lf === 1 ? HBText.SPIN_ONE : HBText.fmt(HBText.SPIN_LEFT, lf))));
            if (btn) { btn.on = false; btn.node.removeFromParent(true); q.buttons.splice(q.buttons.indexOf(btn), 1); btn = null; }
            if (tag) { tag.removeFromParent(true); tag = null; }
            if (lf > 0) {
                btn = q.button('green', 480, 0, -735, HBText.SPIN, spin, { video: !free, mk: 'pop.spin_btn' });
                (function (n) { n.runAction(cc.sequence(cc.delayTime(0.6), fr(function () { HBFx.breathe(n, 0.04, 1.2); }))); })(btn.node);
                if (!free) tag = sticker(q.box, { coin: HBMeta.SPIN.bonus }, 235, -652, 100, 10);
            }
        }
        function land(r) {
            spinning = false;
            xb.on = true;
            var cell = icons[r.slot], st2 = P.spin.st[r.slot], sl = HBMeta.SPIN.slot[r.slot];
            if (sl[0] !== 'box') labs[r.slot].setText('x' + sl[1][Math.min(3, st2) - 1]);
            HBFx.punch(cell, 1.25);
            var from = q.toStage(0, CY + R * 0.62);
            flyReward(owner, from, r.reward);
            HBFx.burst(q.box, 0, CY + R * 0.62, { n: 12, names: ['sparkle', 'star'], r: 220, size: 48, z: 12 });
            HBFx.countUp(coinLb, P.coins - (r.reward.coin | 0) - r.bonus, P.coins, 0.6, null, 0.3);
            if (owner.refresh) owner.refresh();
            HBSound.play('gift');
            state();
        }
        function spin(b) {
            if (spinning) return;
            var now = HBSave.now(), free = HBMeta.spinFree(P, now);
            var go = function () {
                var r = HBMeta.spinDo(P, HBSave.now());
                HBSave.flush();
                if (!r) { spinning = false; xb.on = true; state(); return; }
                var cur = wheel.getRotation(), target = SPIN_A[r.slot] - 90;
                var delta = ((target - cur) % 360 + 360) % 360 + 360 * 5;
                wheel.runAction(cc.sequence(cc.rotateBy(4.2, delta).easing(cc.easeOut(3)), fr(function () { land(r); })));
                ptr.runAction(cc.sequence(cc.delayTime(3.6), cc.rotateTo(0.1, -10), cc.rotateTo(0.2, 0).easing(cc.easeBackOut())));
                HBSound.play('spin');
            };
            spinning = true;
            xb.on = false;
            b.on = false;
            if (free) { go(); return; }
            HBAds.rewarded('spin', function (ok) { if (ok) go(); else { spinning = false; xb.on = true; b.on = true; } });
        }
        state();
        twinkle(q, 0, CY, R + 40, 8, 9);
        q.open();
        HBFx.confetti(q.layer, 1080, owner.HH, 24, 3);
        return q;
    }

    // ================================================================ achievement đủ bộ
    /** Huy hiệu loại k rộng w + số n ghép bằng chữ số vàng kit (luật achv_layout.json). Trả node. */
    function achBadge(parent, k, n, w, x, y, z) {
        var nm = ACH_ART[k] || ACH_ART.daily, it = HBArt.info('meta', nm), node = new cc.Node(), i;
        node.setPosition(x, y);
        node._sx = node._sy = 1;
        parent.addChild(node, z || 4);
        node.addChild(HBArt.spriteW('meta', nm, w), 0);
        if (!it) return node;
        var kk = w / it.w, dh = 0.2 * it.h * kk, pr = ACH_PLATE[k] || ACH_PLATE.daily, s = String(n), parts = [], tw = 0;
        for (i = 0; i < s.length; i++) {
            var dn = 'achv_digit_' + s.charAt(i), di = HBArt.info('meta', dn);
            if (!di) continue;
            var db = di.bbox || [0, 0, di.w, di.h], kd = dh / (db[3] - db[1]);
            parts.push({ n: dn, k: kd, w: (db[2] - db[0]) * kd });
            tw += (db[2] - db[0]) * kd;
        }
        var gap = -0.06 * dh;
        tw += gap * Math.max(0, parts.length - 1);
        var pw = (pr[2] - pr[0]) * kk, sh = tw > 1.22 * pw ? 1.22 * pw / tw : 1;
        var cx = ((pr[0] + pr[2]) / 2 - it.w / 2) * kk, cy = (it.h / 2 - (pr[1] + pr[3]) / 2) * kk - 0.08 * dh * sh, x0 = cx - tw * sh / 2;
        for (i = 0; i < parts.length; i++) {
            var d = HBArt.sprite('meta', parts[i].n, parts[i].k * sh);
            HBArt.atBBox(d, x0 + parts[i].w * sh / 2, cy, 'meta', parts[i].n);
            node.addChild(d, 1);
            x0 += (parts[i].w + gap) * sh;
        }
        return node;
    }
    /** Achievement (không thưởng): nền tối, ACHIEVEMENT + "UNLOCKED i/n", tia achv_rays xoay, huy hiệu + số, tên + câu. */
    function achievement(board, s, next) {
        var q = dark(board, 1500, { dim: 228 }), k = s.k, n = s.n, A = (k === 'hard' && n === 1) ? HBText.ACH2.hard1 : (HBText.ACH2[k] || ['', '']);
        titleArt(q, 'popup', 'title_achievement', 780, 0, 610, 6, HBText.ACH_TITLE);
        q.text(HBText.fmt(HBText.ACH_UNLOCKED_N, (s.i || 1) + '/' + (s.of || 1)), 60, 0, 492, {});
        var r = q.art('meta', 'achv_rays', 920, 0, 130, 1);
        r._noStagger = true;
        r.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
        var hl = new cc.Node();
        hl._noStagger = true;
        q.add(hl, 0, 0, 0);
        HBAnim.halo(hl, 0, 130, 700, 0);
        var b = achBadge(q.box, k, n, 470, 0, 130, 4);
        b.runAction(cc.sequence(cc.delayTime(0.5), fr(function () { HBFx.breathe(b, 0.03, 1.6); })));
        twinkle(q, 0, 130, 300, 7, 9);
        q.text(A[0], 56, 0, -230, { w: 960 });
        q.text(HBText.fmt(A[1], n), 44, 0, -310, { color: GOLD, edge: [90, 30, 0], wrap: 900, ay: 1 });
        q.text(HBText.TAP_CONTINUE, 46, 0, -560, {});
        q.open();
        HBSound.play('ach');
        HBFx.burst(q.box, 0, 130, { n: 14, names: ['sparkle', 'star'], r: 380, size: 60, z: 8 });
        q.tapAnywhere(function () { q.closeFx(next); });
        return q;
    }

    // ================================================================ heo đất
    // thẻ quà GẮN MỐC (anh 26/11 "nên biểu diễn mốc và quà liên kết nhau hơn"; "ghép chuẩn vào đấy" = mockup Codex kit/gen/pig3/
    // mock_B.png, đo hopbox-tmp/pig/v3/meas3.py trên mockup quy 1080 x 2024 -> toạ độ popup y lên, tâm màn): mỗi mốc MỘT thẻ quà
    // cắm cọc gỗ xuống thanh, 5 cọc CÁCH ĐỀU (không theo tỉ lệ số xu), số xu cần đạt ghi dưới thanh cùng cột.
    // PIG_CARD: hộp THẺ (viền ngoài, bỏ quầng / cọc; hàng / cột phủ >= 60 %) px ảnh kit pig_tag_<st> - đo như mockup
    var PIG_CARD = { ready: [32, 32, 400, 396], locked: [9, 7, 397, 360], done: [11, 7, 395, 367] };
    var PIG_COL = { x0: 2, dx: 198.5 };                  // cọc mốc i tại x0 + (i - 2) * dx (mockup: cọc 145 / 344 / 540 / 737 / 943)
    // thẻ: rộng ảnh theo hộp PIG_CARD (đo bản dựng ra 178 như mockup 59..236), giãn dọc PIG_CSY cho cao 171 như mockup (1073..1244, ảnh
    // kit thấp hơn mockup 4 %), tâm thẻ y PIG_CY
    var PIG_CW = 182.6, PIG_CSY = 1.044, PIG_CY = -146;
    /** Ảnh thẻ trạng thái st ('done' / 'ready'; 'locked' dùng ảnh 'done') rộng hộp PIG_CW, giãn dọc PIG_CSY, tâm hộp thẻ tại (0, 0). */
    function pigCard(st, i) {
        var nm = 'pig_tag_' + (st === 'locked' ? 'done' : st), C = PIG_CARD[st === 'locked' ? 'done' : st];
        if (!HBArt.has('piggy', nm)) return null;
        var it = HBArt.info('piggy', nm), k = PIG_CW / (C[2] - C[0]), ky = k * PIG_CSY;
        var sp = HBArt.spriteW('piggy', nm, it.w * k);
        sp._sy = sp._sx * PIG_CSY;
        sp.setScale(sp._sx, sp._sy);
        sp.setPosition((it.w / 2 - (C[0] + C[2]) / 2) * k, ((C[1] + C[3]) / 2 - it.h / 2) * ky);
        sp._mk = 'pop.pig_tag' + i;
        sp._chh = (C[3] - C[1]) * ky;
        return sp;
    }
    /**
     * Thẻ quà mốc i tâm thẻ (x, PIG_CY), cọc dưới thẻ (đè viền trên thanh): st 'done' (thẻ + quà TỐI đi, tích xanh GIỮA thẻ - như
     * Login Rewards, anh 26/11 "tick đập vào giữa ô, không để ở góc") / 'ready' (viền vàng sáng, nhún, chạm để nhận) / 'locked'
     * (CÙNG thẻ kem như mockup B, xu xám + chữ xám); mốc cần QC chưa nhận: huy hiệu video góc.
     * Trả {node, x, y, w, h, i, st, sp, ic, lb, vb} (vùng chạm = thẻ).
     */
    function pigTag(q, i, x, st, tier, next, dl) {
        var sp = pigCard(st, i);
        if (!sp) return null;
        var ch = new cc.Node(), cw = PIG_CW, chh = sp._chh;
        ch._sx = ch._sy = 1;
        if (ch.setCascadeOpacityEnabled) ch.setCascadeOpacityEnabled(true);
        q.add(ch, x, PIG_CY, 5);                                  // TRÊN thanh (z 4): đầu cọc tròn đè viền trên thanh như mockup (đáy cọc 1291)
        ch.addChild(sp, 0);
        // xu + "+N" theo mockup (thẻ 1: xu 113..181 x 1096..1164, chữ hoa 33,5 px đỉnh 1179; tâm thẻ 147,5 / 1163)
        var grey = st === 'locked' && HBArt.has('piggy', 'pig_coin_grey');
        var ic = grey ? HBArt.spriteW('piggy', 'pig_coin_grey', PIG_COIN_W) : HBArt.ui('coin', PIG_COIN_W);
        ic.setPosition(grey ? PIG_COIN_DX[1] : PIG_COIN_DX[0], PIG_COIN_DY);
        ch.addChild(ic, 1);
        var lb = HBArt.label('+' + tier[1], HBArt.capSize(PIG_TXT_CAP), { plain: true, font: HBArt.FONT_T(),
                                                                          color: st === 'locked' ? [78, 78, 77] : HBArt.TEAL, mk: 'pop.pig_tag' + i + '/t' });
        lb.setPosition(PIG_TXT_DX, PIG_TXT_DY);
        ch.addChild(lb, 1);
        var t = { node: ch, x: x, y: PIG_CY, w: cw + 20, h: chh + 20, i: i, st: st, sp: sp, ic: ic, lb: lb, vb: null };
        if (st === 'done') pigDone(t, false);
        else if (tier[2] && HBArt.has('badge', 'video')) {
            var vb = HBArt.spriteW('badge', 'video', PIG_BADGE[3]);
            vb.setPosition(PIG_BADGE[0], PIG_BADGE[1]);
            ch.addChild(vb, 2);
            t.vb = vb;
        }
        if (next) ch.runAction(cc.sequence(cc.delayTime((dl || 0) + 0.2), cc.callFunc(function () { HBFx.breathe(ch, 0.06, 1.0); })));
        return t;
    }
    /**
     * Thẻ t thành ĐÃ NHẬN: ảnh thẻ sáng -> thẻ thường, thẻ tối PIG_GOT.card + xu / chữ tối PIG_GOT.ic (cascade color, như Login
     * dimReward), bỏ huy hiệu video góc, tích xanh badge/check GIỮA thẻ. stamp: tích "đập" xuống (to 2,4x + mờ -> nện, nảy nhẹ).
     */
    function pigDone(t, stamp) {
        var ch = t.node, j;
        if (t.st === 'ready') {
            var sp = pigCard('done', t.i);
            if (sp) { t.sp.removeFromParent(true); ch.addChild(sp, 0); t.sp = sp; }
        }
        t.st = 'done';
        if (t.vb) { t.vb.removeFromParent(true); t.vb = null; }
        var dim = [[t.sp, PIG_GOT.card], [t.ic, PIG_GOT.ic], [t.lb, PIG_GOT.ic]];
        for (j = 0; j < dim.length; j++) {
            var n = dim[j][0], v = dim[j][1];
            if (!n) continue;
            if (n.setCascadeColorEnabled) n.setCascadeColorEnabled(true);
            n.setColor(cc.color(v, v, v));
        }
        // anh 26/11 "dùng tick nhỏ có nền tròn như cũ" + "để giữa slot": huy hiệu badge/check nhỏ GIỮA thẻ (PIG_GOT.check)
        if (!HBArt.has('badge', 'check')) return;
        var cb = HBArt.spriteW('badge', 'check', PIG_GOT.check[2]), k0 = cb._sx || 1;
        cb.setPosition(PIG_GOT.check[0], PIG_GOT.check[1]);
        cb._mk = 'pop.pig_check' + t.i;
        ch.addChild(cb, 3);
        t.check = cb;
        if (stamp) {
            cb.setScale(k0 * 2.4);
            cb.setOpacity(0);
            cb.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, k0).easing(cc.easeBackOut())));
        }
    }
    // thẻ đã nhận: thẻ tối 175, xu + chữ tối 150 (cùng Login GOT_CARD / GOT_DIM); tích [dx, dy, rộng ảnh] so tâm thẻ (giữa thẻ)
    var PIG_GOT = { card: 175, ic: 150, check: [0, 0, 96] };
    var PIG_COIN_W = 77.4, PIG_COIN_DX = [1.5, -1], PIG_COIN_DY = 25.3, PIG_TXT_CAP = 34, PIG_TXT_DX = 1.5, PIG_TXT_DY = -37, PIG_BADGE = [59, 81, 70, 63];
    // bố cục popup heo theo mockup B (px popup, y lên, tâm màn; nguồn số đo ở đầu piggy())
    var PIG_Y = 412, PIG_W = 404, PIG_TITLE = [826, -2, 759.5], PIG_TOP = 830;   // PIG_TOP: đỉnh viền chữ tiêu đề (hồng 818)
    var PIG_PILL = { w: 618, h: 130, s: 0.7, x: -1.5, y: 127, coin: [-238.5, 124, 75], cap: 37, tx: 41.5, ty: 131, tw: 452 };
    var PIG_RULE = [30.2, 21.5], PIG_LAB = [25, -400];
    var PIG_BAR = { x: -1.5, y: -320.5, k: 1.136 };
    // nút (anh 26/11): GET +N = nút XANH DƯƠNG (khác CONTINUE xanh lá / Save More cam) + xu sau số; CONTINUE = nút PHỤ nhỏ (~68 %);
    // tâm nút chính cách nhau dy (mockup Save More -> CONTINUE 200), nút chính -> CONTINUE nhỏ: nửa cao + khe cgap + nửa cao nhỏ
    var PIG_BTN = { y0: -588, dy: 200, ow: 618, oh: 183, ocap: 48, ody: 0, gw: 600, gh: 180, gcap: 54.5, gdy: -2, iw: 82, gap: 22,
                    coin: { w: 66, gap: 12, dy: 2 }, cw: 384, ch: 124, ccap: 37, cgap: 30, st: [247, 91, 117] };
    /** Tâm y các nút heo theo danh sách loại ('get' / 'more' / 'cont'), từ PIG_BTN.y0 xuống. */
    function pigBtnYs(L) {
        var ys = [], j, y = PIG_BTN.y0, hOf = function (t) { return t === 'cont' ? PIG_BTN.ch : (t === 'more' ? PIG_BTN.oh : PIG_BTN.gh); };
        for (j = 0; j < L.length; j++) {
            if (j > 0) y -= L[j] === 'cont' ? hOf(L[j - 1]) / 2 + PIG_BTN.cgap + PIG_BTN.ch / 2 : PIG_BTN.dy;
            ys.push(y + (L[j] === 'more' ? PIG_BTN.ody : PIG_BTN.gdy));
        }
        return ys;
    }
    // viên "+20" góc nút Save More (mockup: đỏ 703..871 x 1470..1557, xu 713..773 x 1474..1531, chữ hoa 27 px tâm 818 / 1509)
    var PIG_ST = { w: 193, coin: [-42.5, 1, 57], text: [31, 4, 27] };
    /**
     * Heo đất (ảnh 74 / 112): heo (đầy khi có mốc nhận được), thanh 0..1000 + 5 cọc mốc 100/300/500/700/1000, số xu trong heo,
     * nút BREAK (mốc 1 miễn phí, 2-5 xem QC) / Save More (QC +20, 1 lần mỗi lần kết màn) / Continue. s: {before, after,
     * crossed} sau thắng hoặc {lobby: true}.
     */
    function piggy(owner, s, next) {
        s = s || {};
        var P = P_(), now = HBSave.now(), G = P.piggy, done = once(next), T = HBMeta.PIG.tiers, FIN = HBMeta.piggyFinal(), i, busy = false;
        G.seen = true;
        HBSave.flush();
        var q = dark(owner, 1800, { dim: 232, onBack: function () { if (!busy) q.closeFx(done); } });
        var c = HBMeta.piggyClaimable(P, now), before = s.before === undefined ? G.prog : s.before, after = s.after === undefined ? G.prog : s.after;
        // khổ màn (tính TRƯỚC khi dựng: xu bay xuất phát từ mép trên màn theo vị trí box): nội dung từ đỉnh tiêu đề (PIG_TOP) tới đáy
        // nút cuối; vừa màn thì giữ đúng chỗ mockup (dời 0); tràn đáy (3 nút: GET + Save More + CONTINUE) thì dời cả box lên vừa
        // đủ, tràn cả hai đầu thì co đều - đỉnh cách mép trên (sau vùng tai thỏ) >= 40 px, đáy >= 30 px
        var BL = (c ? ['get'] : []).concat(HBMeta.piggyExtraCan(P, now) ? ['more'] : [], ['cont']), BY0 = pigBtnYs(BL);
        var HH = owner.HH, bot = BY0[BY0.length - 1] - PIG_BTN.ch / 2 - 12;
        var sTop = HBArt.safeTop ? (HBArt.safeTop(HH) || 0) : 0, f = Math.min(1, (HH - 70 - sTop) / (PIG_TOP - bot));
        q._dy = Math.max(0, Math.min(Math.max(0, -(HH / 2 - 30) - bot * f), HH / 2 - sTop - 40 - PIG_TOP * f));
        q.fitTo(1, 0);
        q.fit = f;
        q.box.setScale(f);
        q._span = 2 * PIG_TOP;                               // clearBanner: đỉnh box = PIG_TOP
        // cỡ + chỗ theo mockup B (meas3.py: mockup quy 1080 x 2024, popup y = 1012 - Y): tiêu đề hồng 140..936 x 194..308, heo hồng
        // 350..730 x 425..725 (tâm 437), viên Saved 233..844 x 821..944, luật trắng 164..917 x 971.., thanh 50..1027 x 1281..1384,
        // nút cam 255..825 x 1540..1660, xanh 284..795 x 1737..1864 (bước nút 200)
        var PY = PIG_Y;
        titleArt(q, 'piggy', 'title_piggy_bank', PIG_TITLE[0], PIG_TITLE[1], PIG_TITLE[2], 6, HBText.PIGGY);
        rays(q, 0, PY, 720, 12, 2);
        twinkle(q, 0, PY, 290, 6, 4);       // dưới viên Saved (z 5) - lấp lánh không đè chữ
        // anh 24/11 "xu chưa bay đúng lỗ lợn": KHE BỎ XU đo pixel ảnh ĐÃ ĐÓNG GÓI (hb2_piggy.webp theo art.json, hopbox-tmp/pigfx/
        // slot2.py): khe tối trong vòng vàng trên lưng, [tâm x, mép trong MÔI TRƯỚC] px ảnh gốc trên-trái = piggy_bank (207, 50)
        // (khe 156..258 x 39..55), piggy_bank_full (217, 100) (khe 159..275, xu chồng che nửa phải). Heo neo CHÂN trong nút pigW
        // (nhún) -> nảy squash giữ chân; MÔI TRƯỚC = mảnh cắt CHÍNH ảnh heo (HBArt.part, từ mép môi xuống 84 px, rộng 88 px quanh
        // tâm khe, alpha đặc) đè lên xu, cùng neo / cùng nảy với heo -> xu chui xuống khe mất đúng miệng, không xuyên thân heo.
        // pigW z 7 (trên chữ tiêu đề z 6, không chồng hình nào) để xu bay qua tiêu đề vẫn ở trên.
        var PN = c ? 'piggy_bank_full' : 'piggy_bank', PI = HBArt.info('piggy', PN), SLOT = c ? [217, 100] : [207, 50];
        var pigW = new cc.Node();
        q.add(pigW, 0, PY, 7);
        var pig = HBArt.spriteW('piggy', PN, PIG_W), pk = pig._sx || 1, pw = PI ? PI.w : 0, ph = PI ? PI.h : 0, lip = null;
        if (pig.setAnchorPoint) pig.setAnchorPoint(0.5, 0);
        pig.setPosition(0, -ph * pk / 2);
        pigW.addChild(pig, 0);
        if (PI) {
            var lx0 = SLOT[0] - 44, ly0 = SLOT[1], lx1 = SLOT[0] + 44, ly1 = SLOT[1] + 84;
            lip = HBArt.part('piggy', PN, lx0, ly0, lx1, ly1);
            lip.setAnchorPoint((pw / 2 - lx0) / (lx1 - lx0), (ly1 - ph) / (ly1 - ly0));   // neo = chân heo -> nảy trùng heo
            lip._sx = lip._sy = pk;
            lip.setScale(pk);
            lip.setPosition(0, -ph * pk / 2);
            lip.setVisible(false);                          // chỉ hiện lúc xu đang chui khe (ngoài lúc đó heo là 1 ảnh liền)
            pigW.addChild(lip, 2);
        }
        var slotX = (SLOT[0] - pw / 2) * pk, slotY = (ph / 2 - SLOT[1]) * pk;   // miệng khe trong pigW (y lên)
        HBFx.bob(pigW, 8, 2.2, 0.3);
        // nảy heo + môi cùng lúc (tag 78): đồng thường nén nhẹ, đồng cuối nén sâu - vươn - bật về
        var squashPig = function (big) {
            var ns = lip ? [pig, lip] : [pig], j;
            for (j = 0; j < ns.length; j++) {
                if (ns[j].stopActionByTag) ns[j].stopActionByTag(78);
                var sa = big ? cc.sequence(cc.scaleTo(0.07, pk * 1.15, pk * 0.84), cc.scaleTo(0.1, pk * 0.95, pk * 1.08),
                                           cc.scaleTo(0.2, pk).easing(cc.easeBackOut()))
                             : cc.sequence(cc.scaleTo(0.04, pk * 1.06, pk * 0.94), cc.scaleTo(0.08, pk).easing(cc.easeBackOut()));   // xong trong CG: đồng sau tới miệng khe lúc heo đã về dáng
                if (sa.setTag) sa.setTag(78);
                ns[j].runAction(sa);
            }
        };
        // anh 25/11-26/11 (popup heo khó hiểu): viên dưới heo "Saved 620 / 1000" (xu ĐÃ TÍCH / mốc cuối) + MỘT dòng luật sát dưới;
        // quà gắn từng mốc (pigTag); nút "GET +200" khớp thẻ quà đang sáng
        var tl = null, nx = function (v) { return HBText.fmt(HBText.PIGGY_SAVED, v) + ' / ' + FIN; };
        if (HBArt.has('piggy', 'piggy_number_tag')) {
            var V = PIG_PILL, tg = HBArt.atBox(HBArt.nineBox('piggy', 'piggy_number_tag', V.w, V.h, V.s, 70), V.x, V.y);
            tg._mk = 'pop.pig_tag';
            q.add(tg, undefined, undefined, 5);
            var tc = HBArt.ui('coin', V.coin[2]);
            tc.setPosition(V.coin[0], V.coin[1]);
            q.add(tc, undefined, undefined, 6);
            // chữ giữa phần mặt bên phải xu (mockup: mực 358..805, chữ hoa 38 px); "Saved 1000 / 1000" dài hơn -> co theo V.tw
            tl = HBArt.label(nx(before), HBArt.capSize(V.cap), { plain: true, font: HBArt.FONT_T(), color: HBArt.TEAL, w: V.tw, mk: 'pop.pig_tag/t' });
            tl.setPosition(V.tx, V.ty);
            q.box.addChild(tl, 6);
        }
        q.text(HBText.PIGGY_RULE, HBArt.capSize(PIG_RULE[0]), 0, PIG_RULE[1], {});
        // nhịp xu (cả chuỗi ~1-1,3 s): bay T0 + i * CG, bay CF, chui khe CS -> chạm khe lần đầu H1, đồng cuối H1 + (NC - 1) * CG
        var NC = after - before >= 20 ? 6 : 4, CG = 0.12, T0 = 0.45, CF = 0.46, CS = 0.12, H1 = T0 + CF + CS, HL = H1 + (NC - 1) * CG;
        // thanh 3 lớp (anh 24/11: rãnh + ruột cc.ProgressTimer mặt cắt thẳng + viền rỗng đè; CẤM scale ruột) - cả thanh co / giãn
        // ĐỀU theo mockup B (PIG_BAR.k). Ruột tăng TỪNG ĐOẠN (anh 26/11): 0 xu = rỗng, đúng mốc i thì mép ruột chạm đúng cọc i
        // (5 cọc cách đều), giữa hai mốc nội suy tuyến tính, đủ mốc cuối (1000) = đầy kín rãnh
        var BY = PIG_BAR.y, colX = function (j) { return PIG_COL.x0 + (j - 2) * PIG_COL.dx; };
        var b3 = HBArt.bar3('pig', 0);
        if (b3) {
            var BK = PIG_BAR.k, gL = PIG_BAR.x + (b3._d.gx - b3._d.gw / 2) * BK, gW = b3._d.gw * BK;
            var xOf = function (v) {
                if (v <= 0) return gL;
                if (v >= FIN) return gL + gW;
                var j, v0 = 0, xa = gL;
                for (j = 0; j < T.length; j++) {
                    if (v <= T[j][0]) return xa + (colX(j) - xa) * (v - v0) / Math.max(1, T[j][0] - v0);
                    v0 = T[j][0]; xa = colX(j);
                }
                return gL + gW;
            };
            var pc = function (v) { return Math.max(0, Math.min(100, (xOf(v) - gL) / gW * 100)); };
            b3.setScale(BK);
            b3._sx = b3._sy = BK;
            b3._pt.setPercentage(pc(before));
            b3._noStagger = true;
            q.add(b3, PIG_BAR.x, BY, 4);
            b3._pt.runAction(cc.sequence(cc.delayTime(H1), cc.progressFromTo(HL - H1 + 0.12, pc(before), pc(after)).easing(cc.easeSineOut())));
        } else {
            var BW = 939, fw = BW - 20;
            q.add(HBArt.nine('ui', 'bar_track', BW + 40, 104, 60), PIG_BAR.x, BY, 4);
            var grow = new cc.Node();
            grow.setPosition(PIG_BAR.x - BW / 2 + 10, BY);
            var fill = HBArt.nine('ui', 'bar_fill', fw, 60, 40);
            fill.setPosition(fw / 2, 0);
            grow.addChild(fill, 0);
            grow._noStagger = true;
            q.add(grow, undefined, undefined, 5);
            grow.setScaleX(Math.max(0.03, before / FIN));
            grow.runAction(cc.sequence(cc.delayTime(H1), cc.scaleTo(HL - H1 + 0.12, Math.max(0.03, after / FIN), 1).easing(cc.easeSineOut())));
        }
        var tagOf = [];
        for (i = 0; i < T.length; i++) {
            var mx = colX(i), on = after >= T[i][0], got = i < G.got, isNext = c && c.i === i;
            var tgi = pigTag(q, i, mx, got ? 'done' : (on ? 'ready' : 'locked'), T[i], isNext, HL);
            if (tgi && on && !got && before < T[i][0]) {
                (function (pn) { pn.runAction(cc.sequence(cc.delayTime(HL + 0.1), fr(function () { HBFx.punch(pn, 1.2); }))); })(tgi.node);
            }
            tagOf[i] = tgi;
            q.text(String(T[i][0]), HBArt.capSize(PIG_LAB[0]), mx, PIG_LAB[1], {});
        }
        if (after > before && PI && HBArt.has('ui', 'coin')) {
            // xu (ui/coin) rơi từ mép trên màn, trái / phải xen kẽ: vòng xuống bên hông -> vắt qua đỉnh -> rơi THẲNG vào khe, vừa bay
            // vừa thu nhỏ + lật (con cn co scaleX) + xoay về thẳng; tới miệng khe (đáy xu chạm mép môi) thì chui xuống dưới mảnh môi
            // (lật nghiêng, nhỏ lại) rồi ẩn. Mỗi đồng chạm khe: heo nảy, loé + lấp lánh ở khe, số trên thẻ tăng, tiếng xu; đồng cuối
            // nảy to + bung sao + vòng sáng.
            var CW = 73, CR = CW * 226 / 246 / 2;           // coin_big: hộp alpha 226 / 246 -> bán kính mặt xu hiển thị
            var topY = (owner.HH - q.box.getPositionY()) / Math.max(0.01, q.fit) - PY + 90;   // trên mép màn, toạ độ pigW
            var tlx = tl ? tl.getScaleX() : 1, tly = tl ? tl.getScaleY() : 1;
            var coinIn = function (i) {
                if (!pigW.isVisible()) return;                  // đã đập heo giữa chừng
                var last = i === NC - 1;
                HBSound.play('coin');
                squashPig(last);
                if (tl) {
                    tl.setText(nx(before + Math.round((after - before) * (i + 1) / NC)));
                    if (tl.stopActionByTag) tl.stopActionByTag(79);
                    var pa = cc.sequence(cc.scaleTo(0.06, tlx * 1.16, tly * 1.16), cc.scaleTo(0.12, tlx, tly).easing(cc.easeBackOut()));
                    if (pa.setTag) pa.setTag(79);
                    tl.runAction(pa);
                }
                var gl = HBFx.particle(pigW, 'glow_dot', slotX, slotY + 4, 3, last ? 250 : 170);   // loé dẹt theo miệng khe
                if (gl) {
                    var gk = gl._sx;
                    gl.setScale(gk * 0.5, gk * 0.22);
                    gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.24, gk * 1.25, gk * 0.5).easing(cc.easeOut(2)),
                        cc.sequence(cc.delayTime(0.08), cc.fadeOut(0.16))), cc.removeSelf(true)));
                }
                HBFx.burst(pigW, slotX, slotY + 10, last ? { n: 12, names: ['star', 'sparkle'], r: 300, size: 62, z: 4, fall: -40 }
                                                       : { n: 3, names: ['sparkle'], r: 95, size: 40, z: 4, fall: -40 });
                if (last) HBFx.ring(pigW, slotX, slotY + 10, 300, 4);
            };
            var mkCoin = function (i) {
                var side = i % 2 ? 1 : -1, h = new cc.Node(), cn = HBArt.ui('coin', CW), ck = cn._sx || 1;
                var c1 = cc.p(side * 360, slotY + 300), c2 = cc.p(slotX, slotY + 420), E = cc.p(slotX, slotY + CR - 2);
                h.addChild(cn, 0);
                h.setPosition(side * (300 + (i * 53) % 90), topY);
                h.setScale(1.45);
                h.setRotation(side * -35);
                pigW.addChild(h, 1);                            // dưới mảnh môi (z 2), trên heo
                h.runAction(cc.sequence(cc.delayTime(T0 + i * CG), HBFx.waitShow(h),
                    cc.spawn(cc.bezierTo(CF, [c1, c2, E]).easing(cc.easeSineIn()), cc.scaleTo(CF, 1), cc.rotateTo(CF, 0)),
                    fr(function () { h.setVisible(false); sinkCoin(i); }), cc.removeSelf(true)));
                cn.runAction(cc.sequence(cc.delayTime(T0 + i * CG), cc.scaleTo(CF * 0.25, ck * 0.18, ck), cc.scaleTo(CF * 0.25, ck, ck),
                    cc.scaleTo(CF * 0.25, ck * 0.18, ck), cc.scaleTo(CF * 0.25, ck, ck)));
            };
            // tới miệng khe: xu CHUI là con của chính ảnh heo (vẽ trong cây heo, dưới mảnh môi z 2 của pigW) -> heo đang nảy vì đồng
            // trước thì xu nảy theo, mép cắt luôn trùng miệng khe; lật nghiêng (scaleX 0,6) + nhỏ lại khi chui
            var sinkCoin = function (i) {
                if (!pigW.isVisible()) return;
                var s = HBArt.ui('coin', CW), sk = (s._sx || 1) / pk;
                s.setScale(sk);
                s.setPosition(SLOT[0], ph - SLOT[1] + (CR - 2) / pk);
                pig.addChild(s, 1);
                s.runAction(cc.sequence(cc.spawn(cc.moveBy(CS, cc.p(0, -(2 * CR + 8) / pk)).easing(cc.easeIn(2)), cc.scaleTo(CS, sk * 0.6, sk * 0.86)),
                    fr(function () { s.setVisible(false); coinIn(i); }), cc.removeSelf(true)));
            };
            for (i = 0; i < NC; i++) mkCoin(i);
            if (lip) lip.runAction(cc.sequence(cc.delayTime(T0), fr(function () { lip.setVisible(true); }), cc.delayTime(HL - T0 + 0.05),
                fr(function () { lip.setVisible(false); })));
        }
        // nút theo pigBtnYs (GET xanh dương trên cùng nếu có mốc nhận được, Save More, CONTINUE nhỏ)
        var k = 0, gb = null, tapB = null, sm = null, smTag = null, cont = null;
        var getO = function (c1) { return { video: c1.ad, mk: 'pop.pig_break', h: PIG_BTN.gh, cap: PIG_BTN.gcap, iw: PIG_BTN.iw, gap: PIG_BTN.gap,
                                            coin: PIG_BTN.coin }; };
        // anh 26/11 "bấm nhận thấy gui như tạo lại, nên cho action nút tick đập vào slot vừa nhận và slot đó tối đi": NHẬN TẠI CHỖ
        // (không đóng / dựng lại popup, heo giữ nguyên): thẻ nhún -> tích đập GIỮA thẻ + thẻ tối (pigDone), xu bay từ thẻ về ô xu
        // (số xu đếm lên khi tới), heo nảy. Xong: còn mốc nhận được thì nút GET đổi số / QC sang mốc kế (thẻ kế bắt đầu nhún),
        // hết thì nút GET thu mất, các nút dưới trượt lên. Khoá chạm (busy) suốt lúc chạy.
        var afterClaim = function () {
            var c2 = HBMeta.piggyClaimable(P, HBSave.now());
            if (c2 && gb) {
                c = c2;
                q.relabel(gb, HBText.fmt(HBText.PIGGY_GET, c2.coin), getO(c2));
                HBFx.punch(gb.node, 1.08);
                var nt = tagOf[c2.i];
                if (nt) {
                    HBFx.breathe(nt.node, 0.06, 1.0);
                    if (tapB) { tapB.node = nt.node; tapB.x = nt.x; tapB.y = nt.y; tapB.w = nt.w; tapB.h = nt.h; tapB.on = true; }
                } else if (tapB) tapB.on = false;
                gb.on = true;
                busy = false;
                return;
            }
            // hết mốc: GET thu nhỏ + mờ rồi ẩn; Save More (+ viên +20) / CONTINUE trượt lên chỗ mới
            c = null;
            if (tapB) tapB.on = false;
            if (gb) {
                gb.on = false;
                var gn = gb.node;
                if (gn.setCascadeOpacityEnabled) gn.setCascadeOpacityEnabled(true);
                gn.stopAllActions();
                gn.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, 0.3).easing(cc.easeBackIn()), cc.fadeOut(0.22)),
                    fr(function () { gn.setVisible(false); })));
            }
            var L = (sm ? ['more'] : []).concat(['cont']), ys2 = pigBtnYs(L), bs = (sm ? [sm] : []).concat([cont]), j;
            for (j = 0; j < bs.length; j++) {
                var bj = bs[j], dy = ys2[j] - bj.y;
                bj.y = ys2[j];
                bj.node.runAction(cc.sequence(cc.delayTime(0.12), cc.moveTo(0.3, cc.p(bj.x, ys2[j])).easing(cc.easeSineOut())));
                if (bj === sm && smTag) smTag.runAction(cc.sequence(cc.delayTime(0.12), cc.moveBy(0.3, cc.p(0, dy)).easing(cc.easeSineOut())));
            }
            q.box.runAction(cc.sequence(cc.delayTime(0.45), fr(function () { busy = false; })));
        };
        var claimNow = function () {
            var c0 = P.coins, got = HBMeta.piggyClaim(P, HBSave.now());
            HBSave.flush();
            if (owner.refresh) owner.refresh();
            if (!got) { busy = false; return; }
            if (owner.coinLabel) {                           // số xu sảnh đứng số cũ, đếm lên khi xu bay tới (như Login)
                owner.coinLabel.stopAllActions();
                HBFx.countUp(owner.coinLabel, c0, P.coins, 0.45, null, 0.72);
            }
            HBSound.play('gift');
            var t = tagOf[got.i];
            if (t) {
                var tn = t.node;
                tn.stopAllActions();
                tn.setScale(1);
                tn.runAction(cc.sequence(cc.scaleTo(0.12, 1.16).easing(cc.easeSineOut()), cc.scaleTo(0.16, 1).easing(cc.easeSineIn())));
                q.box.runAction(cc.sequence(cc.delayTime(0.22), fr(function () { pigDone(t, true); })));
                flyReward(owner, q.toStage(t.x, t.y), { coin: got.coin });
            } else flyReward(owner, q.toStage(0, PY), { coin: got.coin });
            // anh 26/11 "sao mất action lợn vỡ ra" -> heo VỠ TẠI CHỖ (piggy_bank_broken + sao + vòng sáng), còn quà thì ~0,9 s sau
            // liền lại (bung từ nhỏ + nảy); nhận mốc CUỐI (hết quà) thì vỡ to và giữ heo vỡ. Không đóng / dựng lại popup.
            var allGot = G.got >= T.length, br = HBArt.has('piggy', 'piggy_bank_broken') ? q.art('piggy', 'piggy_bank_broken', PIG_W * 1.2, 0, PY - 20, 7) : null;
            if (br) {
                br.setVisible(false);
                br._noStagger = true;
            }
            q.box.runAction(cc.sequence(cc.delayTime(0.12), fr(function () {
                if (!br) { squashPig(true); return; }
                pigW.setVisible(false);
                br.setVisible(true);
                HBFx.punch(br, allGot ? 1.22 : 1.15);
                HBSound.play('coin');
                HBFx.burst(q.box, 0, PY, { n: allGot ? 18 : 12, names: ['sparkle', 'star'], r: allGot ? 420 : 340, size: 60, z: 12 });
                HBFx.ring(q.box, 0, PY, allGot ? 420 : 320, 11);
            })));
            if (br && !allGot) {
                q.box.runAction(cc.sequence(cc.delayTime(1.0), fr(function () {
                    if (br.setCascadeOpacityEnabled) br.setCascadeOpacityEnabled(true);
                    var bk = br._sx || br.getScale();
                    br.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.14, bk * 0.7).easing(cc.easeSineIn()), cc.fadeOut(0.14)), cc.removeSelf(true)));
                    pigW.setVisible(true);
                    pigW.setScale(0.55);
                    pigW.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                    HBFx.burst(pigW, 0, 0, { n: 6, names: ['sparkle'], r: 220, size: 46, z: 4, fall: -40 });
                })));
            }
            q.box.runAction(cc.sequence(cc.delayTime(br && !allGot ? 1.3 : 0.75), fr(function () { afterClaim(); })));
        };
        if (c) {
            var breakIt = function () {
                if (busy || !c) return;
                busy = true;
                gb.on = false;
                if (!c.ad) { claimNow(); return; }
                HBAds.rewarded('piggy_' + c.i, function (ok) { if (ok) claimNow(); else { busy = false; gb.on = true; } });
            };
            gb = q.button('blue', PIG_BTN.gw, 0, BY0[k++], HBText.fmt(HBText.PIGGY_GET, c.coin), function () { breakIt(); }, getO(c));
            // chạm thẻ quà đang sáng = như nút GET (khoá cả hai khi đang chạy)
            var tb = tagOf[c.i];
            if (tb) {
                tapB = { node: tb.node, x: tb.x, y: tb.y, w: tb.w, h: tb.h, on: true, sound: 'button',
                         cb: function () { if (!busy) breakIt(); } };
                q.buttons.push(tapB);
            }
        }
        if (HBMeta.piggyExtraCan(P, now)) {
            sm = q.button('orange', PIG_BTN.ow, 0, BY0[k++], HBText.PIGGY_SAVE_MORE, function (b) {
                if (busy) return;
                busy = true;
                b.on = false;
                HBAds.rewarded('piggy_more', function (ok) {
                    busy = false;
                    if (!ok) { b.on = true; return; }
                    var r = HBMeta.piggyExtra(P, HBSave.now());
                    HBSave.flush();
                    q.closeFx(function () { piggy(owner, { before: r ? r.before : G.prog, after: r ? r.after : G.prog, lobby: s.lobby }, done); });
                });
            }, { video: true, mk: 'pop.pig_more', h: PIG_BTN.oh, cap: PIG_BTN.ocap, iw: PIG_BTN.iw, gap: PIG_BTN.gap });
            smTag = sticker(q.box, { coin: HBMeta.PIG.extra }, PIG_BTN.st[0], sm.y + PIG_BTN.st[1], PIG_BTN.st[2], 10, '+', PIG_ST);
        }
        // CONTINUE = nút PHỤ (anh 26/11 "button continue bé hơn"): xanh lá nhỏ ~68 %
        cont = q.button('green', PIG_BTN.cw, 0, BY0[k++], HBText.CONTINUE, function () { if (!busy) q.closeFx(done); },
                        { mk: 'pop.pig_continue', h: PIG_BTN.ch, cap: PIG_BTN.ccap });
        q.open();
        return q;
    }

    // ================================================================ cứu streak
    /**
     * "Save your streak" (DailyStreakProtect): tranh mặt trời buồn + huy hiệu nắng vỡ có số ngày, Save Streak (QC) / No, thanks.
     * inWin: bước 'rescue' sau thắng -> sau khi chọn thì tính chuỗi của lần thắng này + popup streak như thường.
     */
    function streakRescue(owner, s, next, inWin) {
        var P = P_(), done = once(next), busy = false;
        HBMeta.streakOffered(P);
        HBSave.flush();
        function after() {
            var w = inWin ? HBMeta.streakWin(P, HBSave.now()) : null;
            HBSave.flush();
            if (owner.refresh) owner.refresh();
            if (w && HBPopups.streak) HBPopups.streak(owner, { cur: w.cur, reward: w.reward, start: w.start }, done);
            else done();
        }
        var q = dark(owner, 1700, { dim: 236, onBack: function () { if (busy) return; HBMeta.streakDrop(P); q.closeFx(after); } });
        titleArt(q, 'popup', 'title_save_your_streak', 880, 0, 700, 6, HBText.SAVE_STREAK);
        var sad = q.art('meta', 'streak_sad', 860, 0, 330, 3);
        HBFx.bob(sad, 6, 2.4, 0.2);
        var md = q.art('popup', 'broken_sun_medal', 240, 0, -10, 5);
        md._mk = 'pop.rescue_medal';
        var ml = HBArt.label(String(s.cur || P.streak.cur), 92, { color: GOLD, edge: GOLD_E, mk: 'pop.rescue_medal/t' });
        HBArt.onFace(ml, 'popup', 'broken_sun_medal', md);
        q.box.addChild(ml, 6);
        breatheLater(md, 0.03, 1.6);
        q.text(HBText.fmt(HBText.SAVE_STREAK_BODY, s.cur || P.streak.cur), 44, 0, -230, { wrap: 860 });
        var sb = q.button('green', 520, 0, -420, HBText.SAVE_STREAK_BTN, function (b) {
            if (busy) return;
            busy = true;
            b.on = false;
            HBAds.rewarded('streak_save', function (ok) {
                if (!ok) { busy = false; b.on = true; return; }
                HBMeta.streakSave(P, HBSave.now());
                HBSave.flush();
                HBFx.burst(q.box, 0, -10, { n: 12, names: ['sparkle', 'star'], r: 260, size: 50, z: 12 });
                q.layer.runAction(cc.sequence(cc.delayTime(0.6), fr(function () { q.closeFx(after); })));
            });
        }, { video: true, mk: 'pop.rescue_save' });
        breatheLater(sb.node, 0.04, 1.3);
        q.button('cream', 400, 0, -590, HBText.NO_THANKS, function () {
            if (busy) return;
            busy = true;
            HBMeta.streakDrop(P);
            q.closeFx(after);
        }, { h: 116, mk: 'pop.rescue_no' });
        q.open();
        return q;
    }

    // ================================================================ màn thử
    /** Popup "Try It Early!" mở từ nút trên trang thắng: biểu tượng phần tử trong khung sáng + NEW, câu, PLAY -> màn thử 1. */
    function tryEarly(board, offer) {
        var p = new HBUi.Pop(board, 860, 980, {}), k = offer.k, E = HBText.EL[k] || [k, ''];
        ribbon(p, 'popup', 'title_try_it_early', HBText.TRY_EARLY_TITLE);
        p.closeBtn();
        // anh 24/11 "chữ double tray và hướng dẫn to hơn, ánh sáng chỗ chữ D tránh đè": khối icon nâng 15, lấp lánh đặt tay
        // quanh NỬA TRÊN khung (thấp nhất y 85 > đỉnh chữ tên), né huy hiệu NEW
        var IY = 185;
        rays(p, 0, IY, 600, 8, 2);
        var tw = new cc.Node();
        tw._noStagger = true;
        p.add(tw, 0, 0, 9);
        HBAnim.sparkles(tw, [[-222, IY + 95, 46], [-200, IY - 75, 38], [222, IY - 45, 44], [-70, IY + 205, 34], [250, IY + 60, 32]], 0);
        p.art('popup', 'icon_frame', 330, 0, IY, 4);
        // khay dẹt (Double / Arrow Tray, không khung) rộng 250 cho đầy mặt khung; icon vuông giữ 200
        var en = HBPopups.elName ? HBPopups.elName(k) : null, inf = en ? HBArt.info(en[0], en[1]) : null;
        var ic = elIcon(k, inf && inf.w / inf.h > 1.4 ? 250 : 200);
        if (ic) { ic.setPosition(0, IY + 5); p.add(ic, undefined, undefined, 5); breatheLater(ic, 0.04, 1.4); }
        var nw = p.art('popup', 'tag_new', 120, 140, IY + 130, 6);
        nw.setRotation(12);
        // tên phần tử to, cam như Well Done (anh 24/11 "ko rõ là try cái gì") + câu mời dưới
        p.text(E[0], 74, 0, -20, { color: [232, 92, 40], edge: [110, 40, 10] });
        p.text(HBText.fmt(HBText.TRY_EARLY_BODY, E[0]), 48, 0, -140, { plain: true, wrap: 720 });
        hen(p, 'point', 250, -330, -330, 8, 'idle');
        // TEST_MAY_V6 ⚪5: PLAY GIỮA khung (trước +40 chừa chỗ gà mẹ chỉ tay -> lệch 33 px máy); gà không đè nút: xem hen ở trên
        var b = p.button('green', 420, 0, -320, HBText.PLAY, function () {
            p.closeFx(function () { board.scene.startTrial(offer, board.level); });
        }, { mk: 'pop.trial_play', fit: [420, 145, 0.904] });         // họ cỡ nút m_win (CONTINUE 145, soát phạm vi B 23/11)
        breatheLater(b.node, 0.04, 1.3);
        p.open();
        return p;
    }
    /**
     * Trial Complete (ảnh 59): biểu tượng phần tử trong khung sáng, bảng gà con "Just N levels until you unlock <tên>!",
     * nút LEVEL N (màn chính đang tới) + huy hiệu phần tử màn đó. board = màn thử vừa thắng (opt.trialLeft, opt.trial).
     */
    /**
     * Bố cục Trial Complete (px khung 1080, y lên, tâm màn): cân như tờ demo popup_dot4 #6 (soát phạm vi B 23/11, đo luật màu
     * mock_cmp/b_measure.py): chữ tiêu đề rộng mực 828 tâm y 395, bảng gà con kem 628 x 250 tâm y 1240, nút xanh tâm y 1459 (y
     * xuống) -> khối tiêu đề..nút 1170 px như demo (bản cũ 1256, cao hơn 159 px). Nút: họ nút m_win (CONTINUE 145 px hộp alpha,
     * góc theo nút xanh CLAIM m_win 1,228 x 145 / 197). title [rộng ảnh, y], icon [khung, y, icon], rays, sign [rộng, y],
     * btn [[alpha w, h, góc], x, y].
     */
    // anh 24/11: icon phần tử trên TO hơn (khung 348 -> 372, icon 212 -> 272), chữ bảng to hơn (42 -> 50); icon + tia NÂNG lên
    // không chạm đầu gà con (đáy khung 362 - 169 = 193 > ngọn lá ~160), tiêu đề nâng 30 cho khỏi chạm khung
    // anh 26/11 "button lệch so với khung bên trên, căn thẳng hàng và giữa màn hình": nút LEVEL tâm x 0 như tiêu đề / icon / bảng
    // (trước 48 để chừa huy hiệu); huy hiệu phần tử màn tới (nếu có) ĐÈ mép trái nút như huy hiệu sảnh đè PLAY, không đẩy nút
    var TRIAL_L = { title: [862, 592], icon: [372, 362, 272], rays: 720, sign: [739, -138], btn: [[551, 145, 0.904], 0, -502], cap: 50, badge: -285 };
    function trialComplete(board, next) {
        var P = P_(), o = board.opt || {}, k = o.trial, n = o.trialLeft | 0, E = HBText.EL[k] || [k, ''], T = TRIAL_L;
        var q = dark(board, 1700, { dim: 238, onBack: function () { go(); } });
        function go() { q.closeFx(function () { if (next) next(); board.scene.startLevel(P.level); }); }
        titleArt(q, 'popup', 'title_trial_complete', T.title[0], 0, T.title[1], 6, HBText.TRIAL_DONE);
        rays(q, 0, T.icon[1], T.rays, 9, 2);
        var fr0 = q.art('popup', 'icon_frame', T.icon[0], 0, T.icon[1], 4), ff = HBArt.faceOff('popup', 'icon_frame', fr0);
        var ic = elIcon(k, T.icon[2]), en = HBPopups.elName ? HBPopups.elName(k) : null;
        if (ic) {
            // tâm HỘP ALPHA icon = tâm MẶT khung (lòng tròn), không theo tâm ảnh có lề
            if (en) HBArt.atBBox(ic, ff.x, T.icon[1] + ff.y, en[0], en[1]); else ic.setPosition(0, T.icon[1]);
            q.add(ic, undefined, undefined, 5); breatheLater(ic, 0.04, 1.4);
        }
        var sg = q.art('meta', 'trial_sign_chicks', T.sign[0], 0, T.sign[1], 4);
        sg._mk = 'pop.trial_sign';
        var str = (n === 1 ? HBText.TRIAL_LEFT1 : HBText.fmt(HBText.TRIAL_LEFT, n)) + ' ' + E[0] + '!';
        var f = HBArt.faceOff('meta', 'trial_sign_chicks', sg);
        var tl = HBArt.label(str, T.cap, { plain: true, wrap: f.w * 0.88, mk: 'pop.trial_sign/t' });
        HBArt.onFace(tl, 'meta', 'trial_sign_chicks', sg);
        q.box.addChild(tl, 5);
        twinkle(q, 0, T.icon[1] - 20, 215, 6, 9);                 // lấp lánh quanh icon (không rơi vào chữ bảng)
        var tag = HBMeta.mechTag(lvOf(P.level));
        if (tag && elIcon(tag, 10)) {
            var bd = new cc.Node();
            bd.setPosition(T.badge, T.btn[2]);
            q.add(bd, undefined, undefined, 8);                 // TRÊN nút (nút z 7) - anh 26/11 "tag bị dưới button"
            var ef = HBArt.ui('elem_frame', 190), efc = HBArt.faceOff('ui', 'elem_frame', ef), tn = HBPopups.elName ? HBPopups.elName(tag) : null;
            bd.addChild(ef, 0);
            var bi = elIcon(tag, 120);
            // icon nhỏ GIỮA ô tròn (anh 24/11): tâm hộp alpha icon = tâm mặt khung element_badge
            if (tn) HBArt.atBBox(bi, efc.x, efc.y, tn[0], tn[1]); else bi.setPosition(efc.x, efc.y);
            bd.addChild(bi, 1);
        }
        var b = q.button('green', T.btn[0][0], T.btn[1], T.btn[2], HBText.LEVEL + ' ' + P.level, function () { go(); },
                         { fit: T.btn[0], mk: 'pop.trial_level' });
        breatheLater(b.node, 0.04, 1.3);
        q.open();
        HBSound.play('win');
        return q;
    }

    // ================================================================ cho bàn: bước khi vào màn
    /** Hàm hiển thị các bước HBFlow.beforeLevel của đợt 2 (bàn gộp vào map _beforeLevel). */
    function levelShow(board) {
        return {
            event: function (s, next) { eventIntro(board, s, next); },
            derby: function (s, next) { derbyIntro(board, s, next); },
            trialIntro: function (s, next) { HBPopups.elementIntro(board, s.k, next); }
        };
    }

    return { eventIntro: eventIntro, collect: collect, derbyIntro: derbyIntro, howTo: howTo, derbyBoard: derbyBoard,
             derbyEnd: derbyEnd, luckySpin: luckySpin, achBadge: achBadge, achievement: achievement, piggy: piggy,
             streakRescue: streakRescue, tryEarly: tryEarly, trialComplete: trialComplete, levelShow: levelShow, sticker: sticker,
             rewardRow: rRow, flyReward: flyReward, timerTag: timerTag, ribbon: ribbon, titleArt: titleArt, duck: duck };
})();
