// FILE: src/jsGames/ManorMysteries/MNMeta.js
/**
 * Popup giữ chân S2 (mockup gc_s2_popups.png, duyệt 02/12): [1] VỤ HÔM NAY (lịch tháng + chuỗi ngày + quà 7 bước),
 * [5] NHIỆM VỤ NGÀY, [2] RƯƠNG SAO. Toạ độ = px tờ mockup (1024 x 1536, đo bằng lưới manor-art/t6/grid.py), quy về đv hộp:
 * K = 900 / 483 (khung vàng 483 px tờ -> 900 đv), gốc = tâm khung từng popup. Mảnh: kit Codex gc1 / gc2a-f (khung có vương miện,
 * ruy băng chữ EN / VI, giấy lịch, tấm nhiệm vụ, thanh 3 lớp, dấu sáp, rương mở) + mảnh sẵn của game (nút, khiên, bóng đèn).
 * Dữ liệu: MNProgress (daily / calendar / missions / chest). Chạm ngoài khung / phím back = đóng.
 *
 *   MNMeta.calendar(owner, onPlay);  MNMeta.missions(owner);  MNMeta.chest(owner, onDone)
 */
var MNMeta = (function () {
    var C = MNArt.C, K = 900 / 483;
    var NAVY = cc.color(22, 30, 56), CREAM = cc.color(250, 243, 226), IVORY = cc.color(253, 249, 238);
    // khung g_frame2 (Codex gc2d): mép ngoài x 6..967, thanh trên y 90, thanh dưới y 1445 trong ảnh 974 x 1463
    var FR = { w: 974, h: 1463, x0: 6, x1: 967, yt: 90, yb: 1445 };
    var CAP_B = 0.74, CAP_R = 0.71;      // chiều cao chữ hoa / cỡ: Merriweather Black, Nunito ExtraBold

    /** Hệ toạ độ 1 popup: M(x tờ) / N(y tờ) -> đv hộp; khung [x0, x1] x [yTop thanh trên, yBot thanh dưới] của tờ. */
    function sys(x0, x1, yT, yB) {
        var cx = (x0 + x1) / 2, cy = (yT + yB) / 2;
        return { M: function (mx) { return (mx - cx) * K; }, N: function (my) { return (cy - my) * K; }, x0: x0, x1: x1, yT: yT, yB: yB };
    }
    function frame(p, S) {
        var sx = (S.x1 - S.x0) * K / (FR.x1 - FR.x0), sy = (S.yB - S.yT) * K / (FR.yb - FR.yt);
        var x = S.M(S.x0) + (FR.w / 2 - FR.x0) * sx, y = S.N(S.yT) - (FR.h / 2 - FR.yt) * sy;
        p.art('g_frame2', FR.w * sx, x, y, 1, FR.h * sy);
        return { top: S.N(S.yT) + (FR.yt) * sy, bot: S.N(S.yB) - (FR.h - FR.yb) * sy, half: (S.x1 - S.x0) * K / 2 };
    }
    /** Nhãn Merriweather Black theo chiều cao chữ hoa trên tờ (px tờ). */
    function lab(str, capPx, col, o) {
        o = o || {};
        var f = o.font || 'black', sz = capPx * K / (f === 'round' ? CAP_R : CAP_B);
        return MNArt.label(str, sz, col, { font: f, outline: o.outline, shadow: o.shadow, w: o.w, align: o.align });
    }
    /** Chữ ảnh (Codex) theo bề ngang trên tờ. */
    function tx(par, name, wPx, x, y, z) {
        var sp = MNArt.sprite(name);
        sp.setScale(wPx * K / sp.getContentSize().width);
        sp.setPosition(x, y);
        par.addChild(sp, z === undefined ? 9 : z);
        return sp;
    }
    function orn(p, x, y, wPx, flip, z) {
        var o = p.art('t_orn', wPx * K, x, y, z || 5);
        if (flip) o.setScaleX(-o.getScaleX());
        return o;
    }
    /** Nhận quà xong: số khiên trên HUD sảnh (coinLb) / bàn cập nhật ngay. */
    function hud(owner) {
        if (owner._coinSet) owner._coinSet();
        if (owner._badge) owner._badge();
        if (owner._missBadge) owner._missBadge();          // số đỏ nút NHIỆM VỤ giảm ngay khi NHẬN (máy 07/12)
    }
    /** Đóng khi chạm ngoài khung / back. */
    function outClose(p, fb) {
        var down = null;
        p.onTouch = function (phase, x, y) {
            var out = Math.abs(x) > fb.half || y > fb.top || y < fb.bot;
            if (phase === 'began') { down = out; return out; }
            if (down && phase === 'ended' && out) { down = null; p.closeFx(); return true; }
            return !!down;
        };
    }
    /** Nút ảnh slice3 (nút xanh / vàng giãn ngang giữ 2 đầu) + chữ ảnh. */
    function sbtn(p, img, cap, wPx, hPx, x, y, txt, txtW, cb, dx) {
        var n = MNPopups._slice3(img, wPx * K, hPx * K, cap);
        var b = MNPopups._nodeBtn(p, n, x, y, cb);
        if (txt) tx(n, txt, txtW, wPx * K / 2 + (dx || 0) * K, hPx * K / 2 + 1, 3);
        return b;
    }
    function giftIcon(par, g, x, y, hPx, z) {
        if (g.chest) return par.art('g_chest', hPx * K * 170 / 142, x, y, z);
        if (g.s) return par.art('c_sv_shield', hPx * K * 234 / 274, x, y, z);
        return par.art('g_bulb', hPx * K * 0.648, x, y, z);          // bóng đèn không tia (kit S4) - cao 0,95 ô
    }

    // ================================================================ [1] VỤ HÔM NAY
    function calendar(owner, onPlay) {
        // anh 03/12 chốt phương án B (tờ manor-art/today0312/tm1.png, cột giữa): khung cao hơn, DECEMBER + lưới hạ xuống có chỗ thở,
        // quà 7 ngày trên thanh vàng mảnh (nút xanh tick = đã nhận, nút vàng sáng nhấp nháy = hôm nay, nút xám + khoá = ngày sau),
        // chữ DAY n dưới thanh, tấm kem 1 câu chỉ dẫn. Toạ độ đo bằng script trên tờ B (khung ngoài x 522..1018, y 78..982) rồi đổi
        // sang hệ tờ cũ: x = 13 + (x B - 522) * 0,9738, y = 55 + (y B - 78) * 0,9738 (bề ngang khung giữ 483 như cũ).
        var T = MNText.T, S = sys(13, 496, 55, 935.3), M = S.M, N = S.N;
        var cal = MNProgress.calendar(), dl = MNProgress.daily();
        var p = new MNUi.Pop(owner, 940, (S.yB - S.yT) * K + 120, { panel: false });
        var fb = frame(p, S);
        p.art('g_rib_today', 418 * K, M(255.5), N(103), 9);
        p.art('g_calpaper', 434 * K, M(255.5), N(347.1), 3, 354.5 * K);          // tờ B: giấy 548..994 x 196..560
        p.add(lab(T.months[cal.m - 1], 25.3, NAVY), M(259.4), N(205.9), 6);      // chữ hoa 220..246
        orn(p, M(112.3), N(206), 39, true); orn(p, M(398), N(206), 39, false);
        // lưới 7 cột x 5 hàng đều (tờ B: ô 55 x 48, bước ngang 61 / dọc 52, cột 1 tâm 590; vùng lưới 274..544 -> khối 5 hàng canh
        // giữa vùng; số cao 22 px tờ B = 21,4). Ngày đã giải (anh 03/12 chọn kiểu a trên tờ sv1.png, bỏ tem sáp đỏ che số): ô nền xanh
        // lục đậm g_daytile_ok, số trắng giữa ô, tick vàng g_tick_gold nhỏ ở góc trên phải KHÔNG đè số (tờ sv1: tick ~0,36 bề ô,
        // đẩy ra sát góc vì số 2 chữ số rộng hơn). Hôm nay = viền vàng b_glow nhấp nháy, cả khi hôm nay đã giải (xanh + viền).
        var TW = 53.6, TH = 46.7, PX = 59.4, PY = 50.6, X0 = 79.2, yc = 245.9 + (262.9 - 4 * PY - TH) / 2;
        var okArt = MNArt.has('g_daytile_ok') && MNArt.has('g_tick_gold');
        p._today = null; p._solved = [];
        for (var r = 0; r < 5; r++) {
            var y = N(yc + TH / 2 + r * PY);
            for (var c = 0; c < 7; c++) {
                var x = M(X0 + c * PX), dd = cal.days[r * 7 + c], ok = dd && dd.done && okArt;
                p.art(ok ? 'g_daytile_ok' : 'g_daytile', TW * K, x, y, 4, TH * K);
                if (!dd) continue;
                if (dd.today) {
                    var tg = p.art('b_glow', TW * K * 1.34, x, y, 5, TH * K + TW * K * 0.34);
                    tg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 120).easing(cc.easeSineInOut()), cc.fadeTo(0.7, 255).easing(cc.easeSineInOut()))));
                    p._today = tg;
                }
                var nb = p.add(lab(String(dd.d), 21.4, ok ? IVORY : NAVY), x, y, 6);
                if (ok) p._solved.push({ num: nb, tick: p.art('g_tick_gold', 16.5 * K, x + 19.5 * K, y + 18.5 * K, 7) });
                else if (dd.done) p.art('g_check', 17 * K, x + (TW / 2 - 9) * K, y + (TH / 2 - 8) * K, 7);
            }
        }
        // chuỗi ngày: lửa + chữ 1 cụm canh giữa (tờ B: lửa 627..672, chữ hoa 595..622 = 26,3 tờ, cụm tâm 773,5)
        var sl = lab(dl.streak > 0 ? MNText.fmt(T.streakN, dl.streak) : T.streak0, 26.3, IVORY, { outline: C.shadow });
        sl.setAnchorPoint(0, 0.5);
        // soát 07/12: "1 DAY STREAK" chạm mũi hoa văn phải (cụm rộng hơn khe giữa 2 hoa văn) -> cụm lửa + chữ cách mũi hoa văn
        // >= 14 đv mỗi bên (hoa văn t_orn không lề trong ảnh, tâm M(84) / M(427), rộng 48,7 tờ), chữ dài (chuỗi 2 chữ số, VI) tự nhỏ
        // cụm canh giữa 2 mũi hoa văn (tâm M(255,5); tờ đặt 258 - lệch 4,7 đv làm khe 2 bên không đều)
        var halfMax = (M(427) - M(84) - 48.7 * K) / 2 - 14;
        MNArt.fit(sl, Math.min(236 * K, 2 * halfMax - 59 * K));
        var gx = M(255.5) - (59 * K + MNArt.w(sl)) / 2;
        p.art('g_flame', 44 * K, gx + 22 * K, N(571.6), 6);
        p.add(sl, gx + 59 * K, N(571.6), 6);
        orn(p, M(84), N(573), 48.7, true); orn(p, M(427), N(573), 48.7, false);
        // quà 7 bước trên thanh vàng (tờ B: quà tâm y 675, thanh y 717 x 558..984, nút đường kính 25 tâm x 581 + 63,17 k,
        // DAY n chữ hoa 741..752). Đã nhận: k < bước; hôm nay chưa giải: bước hiện tại sáng; còn lại mờ + khoá.
        var claimed = dl.done && dl.giftStep === 0 ? 7 : dl.giftStep, todayK = dl.done ? -1 : dl.giftStep;
        var yI = N(636.4), yR = N(677.3), NK = 24.3 / 113;           // nút kit: vòng ngoài 113 px ảnh = 24,3 tờ
        p.add(MNPopups._slice3('g_st_rail', 418 * K, 48 * 4.6 / 17 * K, 50), M(255.5), yR, 4);
        var ST_ART = { done: ['g_st_done', 123], today: ['g_st_today', 218], lock: ['g_st_lock', 125] };     // [ảnh, bề ngang ảnh px]
        p._streak = [];
        for (var k = 0; k < 7; k++) {
            var nx = M(70.45 + k * 61.51), st = 'lock';
            if (k < claimed) st = 'done'; else if (k === todayK) st = 'today';
            var gi = giftIcon(p, MNProgress.GIFTS[k], nx, yI + (k === 6 ? -1.5 * K : 0), k === 6 ? 41.5 : (MNProgress.GIFTS[k].s ? 44.8 : 44.1), 5);
            var nart = ST_ART[st], nd = p.art(nart[0], nart[1] * NK * K, nx, yR, st === 'today' ? 6 : 5);
            if (st === 'today') {
                var gl = p.art('c_rays', 64 * K, nx, yI, 4);        // quầng vàng sau quà hôm nay (tờ B: bóng đèn sáng 646..711)
                gl.setColor(cc.color(255, 205, 90)); gl.setOpacity(140);
                gl.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 230).easing(cc.easeSineInOut()), cc.fadeTo(0.7, 110).easing(cc.easeSineInOut()))));
                MNUi.Fx.breathe(nd, 0.12, 1.4, 0);
                MNUi.Fx.breathe(gi, 0.06, 1.4, 0);
            } else if (st === 'lock') {
                gi.setColor(cc.color(95, 92, 88)); gi.setOpacity(175);
                p.art('t_lock', 16.5 * K, nx + 17 * K, yI - 18 * K, 7);       // tờ B: khoá 970..987 x 682..705
            }
            var dlb = lab(MNText.fmt(T.dayN, k + 1), 11.7, st === 'lock' ? cc.color(200, 194, 180) : IVORY, { outline: C.shadow });
            MNArt.fit(dlb, 54 * K);
            p.add(dlb, nx, N(706), 6);
            p._streak.push({ st: st, icon: gi, node: nd, label: dlb });
        }
        // tấm kem chỉ dẫn (tờ B: tấm 551..989 x 777..847, 2 dòng tâm y 799,5 / 820,5, rộng chữ 359 -> chữ hoa 12,2 tờ, đo lại bằng tools/mn/today_cmp.py)
        p.add(MNPopups._slice3('c_plaque', 426.5 * K, 68 * K, 80), M(254.5), N(769.8), 4);
        var hl = lab(T.calHow.join('\n'), 12.2, NAVY);           // 1 nhãn 2 dòng (khoảng dòng của font), tâm giữa 2 dòng tờ 767,9
        MNArt.fit(hl, 390 * K, 54 * K);
        p.add(hl, M(254.5), N(767.9), 6);
        // CHƠI (tờ B: nút 620..920 x 870..950, hoa văn 2 bên tâm x 585 / 953)
        sbtn(p, 'c_btn_green', 150, 292, 78, M(254.5), N(865.2), 'g_tx_play', 150, function () {
            p.closeFx(function () { if (onPlay) onPlay(); });
        });
        orn(p, M(74.3), N(865.2), 54, true); orn(p, M(432.7), N(865.2), 54, false);
        outClose(p, fb);
        p.place(fb.top, fb.bot); p.centerVis();          // anh 03/12: khối THẬT giữa vùng an toàn (cũ + 40 đv đỉnh -> thấp 37 đv)
        p.open();
        return p;
    }

    // ================================================================ [5] NHIỆM VỤ NGÀY
    var MICON = { solve2: 'g_m_mag', solve3: 'g_m_mag', easy2: 'g_m_mag', medium1: 'g_m_mag', hard1: 'g_m_mag', daily1: 'g_m_mag',
                  nohint1: 'g_m_nohint', perfect1: 'g_m_nohint', x20: 'g_m_x' };
    function rewardRow(p, r, x, y, hPx, numCap, st2, k2) {
        var out = [], items = [];
        if (r.s) items.push(['c_sv_shield', r.s, 234 / 274]);
        if (r.h) items.push(['g_bulb', r.h, 0.648]);
        var step = items.length > 1 ? (st2 || 46) : 0, k = items.length > 1 ? (k2 || 0.72) : 1;
        for (var i = 0; i < items.length; i++) {
            var dx = (i - (items.length - 1) / 2) * step * 2;
            out.push(p.art(items[i][0], hPx * k * K * items[i][2], x + (dx - 22 * k) * K, y, 6));
            var nl = lab('+' + items[i][1], numCap * k, NAVY);
            out.push(p.add(nl, x + (dx + 23 * k) * K, y, 6));
        }
        return out;
    }
    /** Mọi node lá (sprite / LabelTTF) dưới n (gồm n nếu là lá). */
    function leaves(n, out) {
        out = out || [];
        var ks = n.getChildren ? n.getChildren() : [];
        if (!ks.length) out.push(n);
        for (var i = 0; i < ks.length; i++) leaves(ks[i], out);
        return out;
    }
    /** Quà đã nhận: xám + mờ ~40 % (t = 0: đặt ngay; > 0: chuyển dần). */
    var GOT_COL = [118, 118, 118], GOT_OP = 150;
    function dimGot(nodes, t) {
        for (var i = 0; i < nodes.length; i++) {
            var ls = leaves(nodes[i]);
            for (var j = 0; j < ls.length; j++) {
                if (!t) { ls[j].setColor(cc.color(GOT_COL[0], GOT_COL[1], GOT_COL[2])); ls[j].setOpacity(GOT_OP); }
                else { ls[j].runAction(cc.spawn(cc.tintTo(t, GOT_COL[0], GOT_COL[1], GOT_COL[2]), cc.fadeTo(t, GOT_OP))); }
            }
        }
    }
    /** Toạ độ tâm node n trong node đích dst (cùng cây; không xoay). */
    function posIn(n, dst) {
        // gốc toạ độ cha (thế giới) + vị trí n + lệch từ điểm neo tới tâm (theo cỡ thật = cỡ x scale tích luỹ)
        var par = n.getParent(), cs = n.getContentSize(), ap = n.getAnchorPoint ? n.getAnchorPoint() : { x: 0.5, y: 0.5 };
        var p0 = par.convertToWorldSpace(cc.p(0, 0)), p1 = par.convertToWorldSpace(cc.p(1, 1)), kx = p1.x - p0.x, ky = p1.y - p0.y;
        var w = cc.p(p0.x + (n.getPositionX() + (0.5 - ap.x) * cs.width * n.getScaleX()) * kx, p0.y + (n.getPositionY() + (0.5 - ap.y) * cs.height * n.getScaleY()) * ky);
        var o = dst.convertToWorldSpace(cc.p(0, 0)), u = dst.convertToWorldSpace(cc.p(1, 1));
        return cc.p((w.x - o.x) / Math.max(1e-6, u.x - o.x), (w.y - o.y) / Math.max(1e-6, u.y - o.y));
    }
    /**
     * NHẬN nhiệm vụ tại chỗ (anh 07/12 "có cảm giác gui đóng đi bật lại, nên là quà bật ra, bay về slot, dấu tick đập vào (vẫn còn hình
     * quà bên dưới tối đi)"): popup đứng yên, chỉ hàng đó đổi -
     *   0,00 nút NHẬN thu biến;  0,05 quà nảy to + lấp lánh;  0,35 bản sao quà bay cong lên viên HUD (khiên -> viên khiên; gợi ý: sảnh
     *   không có viên gợi ý -> bay lên giữa hàng HUD, nổ "+n");  0,95 viên nảy + đếm số;  0,45 quà gốc tối dần + trượt về giữa ô;
     *   0,75 dấu tick đập từ 2x xuống + rung nhẹ.  HUD sau lớp tối: bản sao viên khiên đặt TRÊN lớp tối tới khi đếm xong rồi mờ đi.
     */
    function claimFx(owner, p, gifts, r, cx, cy, sh0) {
        var L = p.layer, hud0 = owner.hud, now = MNSave.get().shields, T0 = 0.35, FLY = 0.6;
        // quà nảy + lấp lánh
        for (var i = 0; i < gifts.length; i++) {
            var g = gifts[i], b0 = [g.getScaleX(), g.getScaleY()];
            g.runAction(cc.sequence(cc.delayTime(0.05), cc.scaleTo(0.14, b0[0] * 1.35, b0[1] * 1.35).easing(cc.easeBackOut()), cc.scaleTo(0.16, b0[0], b0[1])));
        }
        MNUi.Fx.sparkle(p.box, cx, cy + 28 * K, 70, 6, 24, 0.05);
        // viên khiên tạm TRÊN lớp tối (hud sảnh); số cũ -> đếm lên khi quà tới
        var clone = null, dst = null;
        if (hud0 && hud0.sh && r.s) {
            clone = p._shClone;
            if (!clone) {
                var H = MNLobby.HUD;
                clone = MNPopups._slice3('c_pill_time', H.PW, H.PH, 90);
                var q = posIn(hud0.sh, L);
                clone.setPosition(q.x, q.y);
                L.addChild(clone, 5);
                MNLobby.hudFill(clone, 'c_sv_shield', MNText.num(sh0));
                p._shClone = clone;
            }
            clone.stopAllActions();
            clone.setOpacity(255);
            var ls0 = leaves(clone); for (var z = 0; z < ls0.length; z++) { ls0[z].stopAllActions(); ls0[z].setOpacity(255); }
            dst = clone._ic ? posIn(clone._ic, L) : clone.getPosition();
        }
        var hudY = hud0 && hud0.sh ? posIn(hud0.sh, L).y : owner.TY - 120;
        var items = [];
        if (r.s) items.push(['c_sv_shield', r.s, 234 / 274]);
        if (r.h) items.push(['g_bulb', r.h, 0.648]);
        for (var k = 0; k < items.length; k++) (function (it, k) {
            var src = gifts[k * 2] ? posIn(gifts[k * 2], L) : posIn(p.box, L);
            var to = it[0] === 'c_sv_shield' && dst ? dst : cc.p(owner.W / 2, hudY - 6);
            var fl = MNArt.sprite(it[0], 0, 64), s1 = fl.getScaleX();
            fl.setPosition(src.x, src.y); fl.setVisible(false);
            L.addChild(fl, 6);
            var mid = cc.p((src.x + to.x) / 2 + (k ? -160 : 160), Math.max(src.y, to.y) + 160);
            fl.runAction(cc.sequence(cc.delayTime(T0 + k * 0.12), cc.callFunc(function () { fl.setVisible(true); }),
                cc.spawn(cc.bezierTo(FLY, [cc.p(src.x, src.y + 120), mid, to]).easing(cc.easeSineIn()), cc.scaleTo(FLY, s1 * 0.78)),
                cc.callFunc(function () {
                    MNSound.play('coin');
                    if (it[0] === 'c_sv_shield' && clone) {
                        var cb = clone._bs || [1, 1];
                        clone.runAction(cc.sequence(cc.scaleTo(0.09, cb[0] * 1.16, cb[1] * 1.16), cc.scaleTo(0.2, cb[0], cb[1]).easing(cc.easeBackOut())));
                        if (clone._lab) MNUi.Fx.countUp(clone, clone._lab, sh0, now, 0.5, MNText.num, 0);
                        MNUi.Fx.sparkle(L, to.x, to.y, 60, 5, 7, 0);
                    } else {
                        // sảnh không có viên gợi ý: nổ "+n" ngay dưới hàng HUD rồi bay lên mờ đi
                        var pn = new cc.Node(), ic = MNArt.sprite('g_bulb', 0, 58), nl = lab('+' + it[1], 30, CREAM, { outline: C.shadow });
                        ic.setPosition(-30, 0); nl.setPosition(30, 0);
                        pn.addChild(ic); pn.addChild(nl);
                        pn.setPosition(to.x, to.y); L.addChild(pn, 7);
                        MNUi.Fx.popIn(pn, 0, 1, 0.4);
                        MNUi.Fx.sparkle(L, to.x, to.y, 60, 5, 7, 0);
                        var lf = leaves(pn);
                        for (var j = 0; j < lf.length; j++) lf[j].runAction(cc.sequence(cc.delayTime(0.6), cc.fadeOut(0.35)));
                        pn.runAction(cc.sequence(cc.delayTime(0.25), cc.moveBy(0.7, cc.p(0, 40)), cc.removeSelf()));
                    }
                }), cc.removeSelf()));
        })(items[k], k);
        // viên tạm mờ đi khi đếm xong (mờ từng lá: chữ viền không đọng)
        if (clone) {
            var tEnd = T0 + FLY + 0.95;
            clone.runAction(cc.sequence(cc.delayTime(tEnd), cc.callFunc(function () {
                var lf = leaves(clone);
                for (var j = 0; j < lf.length; j++) lf[j].runAction(cc.fadeOut(0.3));
            }), cc.delayTime(0.32), cc.callFunc(function () { if (p._shClone === clone) p._shClone = null; }), cc.removeSelf()));
        }
    }
    function missions(owner) {
        var T = MNText.T, S = sys(525, 1011, 57, 740), M = S.M, N = S.N, list = MNProgress.missions();
        var p = new MNUi.Pop(owner, 1000, (S.yB - S.yT) * K + 120, { panel: false });
        var fb = frame(p, S);
        p.art('g_rib_miss', 440 * K, M(771), N(105), 9);
        // anh 02/12 "Ghép lại gui mission cho chuẩn": toạ độ đo lại trên tờ gc_s2 (lưới 20 px tờ, scratch miss_grid): tấm x 546..992,
        // viền vàng trong ~7 px tờ -> mọi thứ (vòng icon, nút NHẬN, quà) nằm TRONG mặt kem 554..985, không chờm viền như bản cũ.
        var RY = [253.5, 399.5, 545.5];
        for (var i = 0; i < list.length; i++) (function (it, ry, idx) {
            var claim = it.done && !it.claimed;
            p.art('g_mplate', 445 * K, M(769.5), N(ry), 3, 127 * K);
            if (!claim) {
                // tờ hàng 1-2: vòng icon tâm 600 d 90, chữ từ 655 (2 dòng trên), thanh 655..836 tâm y +28,5, vạch 852,5, quà tâm 920
                p.art(MICON[it.id] || 'g_m_mag', 88 * K, M(600), N(ry), 5);
                var tl = lab(MNText.mission(it), 17, NAVY, { w: 183 * K, align: 'left' });
                tl.setAnchorPoint(0, 0.5);
                MNArt.fit(tl, 183 * K, 58 * K);
                p.add(tl, M(655), N(ry - 20), 6);
                bar(p, M(745.5), N(ry + 28.5), 181, 27, it.n / it.g, it.n + '/' + it.g);
                p.art('c_set_div', 25 * 0.24 * K, M(852.5), N(ry), 5, 86 * K);
                var rw = rewardRow(p, it.r, M(920), N(ry - 2), 56, 24, 33, 0.66);      // 2 quà: gọn trong 860..983 (giữa vạch và viền)
                if (it.claimed) { dimGot(rw, 0); p.art('g_check', 46 * K, M(920), N(ry), 8); }     // đã nhận: quà tối + tick đè (anh 07/12)
            } else {
                // tờ hàng 3 (việc xong chưa nhận): vòng icon tâm 599 d 84, chữ 1 dòng từ 648, thanh 648..790, vạch 806; bên phải: quà trên
                // (tâm y -28), nút NHẬN vàng dưới (150 x 50, tâm 898) - cả cụm trong mặt kem, không chạm viền phải
                p.art(MICON[it.id] || 'g_m_mag', 84 * K, M(599), N(ry), 5);
                // chữ: từ mép trong tấm (ry - 56) tới đỉnh thanh (ry + 11) -> 2 dòng cỡ 16 vừa (VI "Phá 1 vụ / hoàn hảo" không bị co 3 dòng)
                var t2 = lab(MNText.mission(it), 16, NAVY, { w: 148 * K, align: 'left' });
                t2.setAnchorPoint(0, 0.5);
                MNArt.fit(t2, 148 * K, 58 * K);
                p.add(t2, M(648), N(ry - 21), 6);
                bar(p, M(719), N(ry + 24), 142, 26, 1, it.g + '/' + it.g);
                p.art('c_set_div', 25 * 0.24 * K, M(806), N(ry), 5, 96 * K);
                var gifts = rewardRow(p, it.r, M(898), N(ry - 28), 44, 21);
                var b = sbtn(p, 'g_btn_gold', 60, 150, 50, M(898), N(ry + 24), 'g_tx_claimw', 92, function () {
                    if (!b.on) return;
                    var sh0 = MNSave.get().shields, got = MNProgress.claimMission(idx);
                    if (!got) return;
                    b.on = false;
                    MNSound.play('coin');
                    // nút thu biến; quà nảy + bay về HUD; quà gốc tối + trượt về giữa ô; tick đập vào (popup đứng yên)
                    var bs = b.node._bs || [b.node.getScaleX(), b.node.getScaleY()];
                    b.node.stopAllActions();
                    b.node.runAction(cc.sequence(cc.scaleTo(0.15, bs[0] * 0.01, bs[1] * 0.01).easing(cc.easeBackIn()), cc.callFunc(function () { b.node.setVisible(false); })));
                    claimFx(owner, p, gifts, it.r, M(898), N(ry), sh0);
                    hud(owner);                       // HUD thật (dưới lớp tối) + số đỏ NHIỆM VỤ đổi ngay; viên tạm trên lớp tối đếm số
                    for (var gi = 0; gi < gifts.length; gi++) gifts[gi].runAction(cc.sequence(cc.delayTime(0.45), cc.moveBy(0.25, cc.p(0, -26 * K))));
                    for (gi = 0; gi < gifts.length; gi++) { var lf = leaves(gifts[gi]); for (var lj = 0; lj < lf.length; lj++) { lf[lj].setColor(cc.color(255, 255, 255)); lf[lj].setOpacity(255); lf[lj].runAction(cc.sequence(cc.delayTime(0.45), cc.spawn(cc.tintTo(0.25, GOT_COL[0], GOT_COL[1], GOT_COL[2]), cc.fadeTo(0.25, GOT_OP)))); } }
                    var ck = p.art('g_check', 46 * K, M(898), N(ry - 2), 8), cks = ck.getScaleX();
                    ck.setVisible(false); ck.setScale(cks * 2);
                    ck.runAction(cc.sequence(cc.delayTime(0.75), cc.callFunc(function () { ck.setVisible(true); MNSound.play('place'); }),
                        cc.scaleTo(0.22, cks).easing(cc.easeBackOut()),
                        cc.moveBy(0.04, cc.p(-5, 0)), cc.moveBy(0.06, cc.p(10, 0)), cc.moveBy(0.05, cc.p(-7, 0)), cc.moveBy(0.04, cc.p(2, 0))));
                    p._claimAnim = { idx: idx, check: ck, gifts: gifts, btn: b };
                });
                b.sound = 'button';
            }
        })(list[i], RY[i], i);
        // nút X đỏ tròn góc trên phải khung (anh 02/12 "có dấu x đỏ tắt ở góc"; như CÀI ĐẶT) - ngoài đầu phải ruy băng, vùng chạm >= 48 dp
        var bx = p.button('c_cross', 60 * K, M(1003), N(64), '', function () { p.closeFx(); }, { sound: 'button', z: 12 });
        bx.w = Math.max(bx.w, 150); bx.h = Math.max(bx.h, 150);
        p.xBtn = bx;
        // giờ ra việc mới: nhãn dựng lại mỗi phút đổi (fit đo cỡ lúc dựng)
        var ft = null, ftS = '';
        var tick = function () {
            var s = Math.ceil(MNProgress.msToNextDay() / 1000), h = Math.floor(s / 3600), mi = Math.floor(s / 60) % 60;
            var str = MNText.fmt(T.newMissions, h + ':' + (mi < 10 ? '0' : '') + mi);
            if (str === ftS) return;
            ftS = str;
            if (ft) ft.removeFromParent(true);
            ft = lab(str, 19, CREAM, { outline: C.shadow });
            MNArt.fit(ft, 278 * K);
            p.add(ft, M(769), N(688), 6);
        };
        tick();
        p.box.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
        orn(p, M(594), N(688), 46, true); orn(p, M(940), N(688), 46, false);
        outClose(p, fb);
        p.place(fb.top, fb.bot); p.centerVis();          // anh 03/12: khối THẬT giữa vùng an toàn (cũ + 40 đv đỉnh -> thấp 37 đv)
        p.open();
        return p;
    }
    /** Thanh 3 lớp: rãnh g_bar_gr < ruột g_bar_fill (cc.ProgressTimer BAR, không scale ruột) + số "n/g". */
    function bar(p, x, y, wPx, hPx, f, str, capPx) {
        p.add(MNPopups.pill('g_bar_gr', wPx * K, hPx * K), x, y, 5);      // rãnh slice3: 2 đầu không méo
        var n = MNPopups.bar3('g_bar_fill', (wPx - 4) * K, (hPx - 6) * K);       // ruột 3 đoạn: đầu bo không méo (07/12)
        n.setPercentage(Math.max(0, Math.min(1, f)) * 100);
        p.add(n, x, y + MNPopups.barFillY(hPx * K), 6);               // đồng tâm với phần thấy của rãnh
        var lb = lab(str, capPx || 15, CREAM, { outline: C.shadow });
        p.add(lb, x, y, 7);
    }

    // ================================================================ [2] RƯƠNG SAO
    function chest(owner, onDone) {
        var T = MNText.T, S = sys(14, 496, 824, 1502), M = S.M, N = S.N, ch = MNProgress.chest(), ready = ch.ready > 0;
        var p = new MNUi.Pop(owner, 940, (S.yB - S.yT) * K + 120, { panel: false });
        var fb = frame(p, S);
        p.art('g_rib_chest', 420 * K, M(257), N(870), 9);
        // tờ: quầng tia vàng toả sau rương + vật phẩm (c_rays của CASE SOLVED), thở nhẹ; chưa đủ sao thì mờ
        var rays = p.art('c_rays', 520 * K, M(252), N(1040), 2);
        rays.setOpacity(ready ? 230 : 90);
        var r0 = rays.getScale();
        rays.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.4, r0 * 1.06).easing(cc.easeSineInOut()), cc.scaleTo(1.4, r0).easing(cc.easeSineInOut()))));
        rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        p.art('g_chest_big', 328 * K, M(252), N(1074), 4);
        var g = ch.gift;
        p.art('c_sv_shield', 78 * K * 234 / 274, M(205), N(1033), 6);
        p.add(lab('+' + g.s, 30, CREAM, { font: 'round', outline: C.shadow }), M(226), N(1075), 7);
        p.art('g_bulb', 78 * K * 0.648, M(322), N(1030), 6);
        p.add(lab('+' + g.h, 30, CREAM, { font: 'round', outline: C.shadow }), M(352), N(1072), 7);
        var have = ready ? ch.need : ch.have;
        p.art('c_star', 54 * K, M(186), N(1257), 6);
        var sl = lab(MNText.fmt(T.chestN, have, ch.need), 30, CREAM, { outline: C.shadow });
        sl.setAnchorPoint(0, 0.5);
        p.add(sl, M(222), N(1257), 6);
        var done = function (x2) {
            var r = MNProgress.claimChest(x2);
            if (!r) return;
            MNSound.play('coin');
            MNUi.Fx.sparkle(p.box, M(252), N(1050), 300, 10, 30, 0.4);
            hud(owner);
            p.closeFx(function () { if (onDone) onDone(r); });
        };
        if (ready) {
            var bx = sbtn(p, 'c_sv_btn_gold', 125, 418, 90, M(256), N(1350), 'c_tx_claim', 217, function () {
                MNAds.rewarded('chest', function (ok) { if (ok) done(true); else MNPopups.toast(owner, T.noVideo); });
            }, 45);
            var vd = MNArt.sprite('c_nq_video', 64 * K);
            vd.setPosition(bx.node.getContentSize().width / 2 + (143 - 256) * K, bx.node.getContentSize().height / 2);
            bx.node.addChild(vd, 4);
            sbtn(p, 'c_btn_green', 150, 255, 62, M(257), N(1450), 'g_tx_claim', 130, function () { done(false); });
        } else {
            var more = lab(MNText.fmt(T.chestMore, ch.need - have), 22, CREAM, { font: 'bold', outline: C.shadow });
            MNArt.fit(more, 400 * K);
            p.add(more, M(256), N(1350), 6);
        }
        outClose(p, fb);
        p.place(fb.top, fb.bot); p.centerVis();          // anh 03/12: khối THẬT giữa vùng an toàn (cũ + 40 đv đỉnh -> thấp 37 đv)
        p.open();
        return p;
    }

    return { calendar: calendar, missions: missions, chest: chest, hud: hud, _GOT: GOT_OP, K: K, _bar: function (p, x, y, w, h, f, s, c) { var k0 = K; return bar(p, x, y, w * MNBook.K / k0, h * MNBook.K / k0, f, s, c * MNBook.K / k0); } };
})();
