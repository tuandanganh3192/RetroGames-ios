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
        if (owner.coinLb && owner.coinLb._lb) owner.coinLb._lb.setString(MNText.num(MNSave.get().shields));
        if (owner._badge) owner._badge();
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
        var T = MNText.T, S = sys(13, 496, 55, 740), M = S.M, N = S.N;
        var cal = MNProgress.calendar(), dl = MNProgress.daily();
        var p = new MNUi.Pop(owner, 940, (S.yB - S.yT) * K + 120, { panel: false });
        var fb = frame(p, S);
        p.art('g_rib_today', 418 * K, M(255.5), N(103), 9);
        p.art('g_calpaper', 434 * K, M(257.5), N(314), 3, 324 * K);
        p.add(lab(T.months[cal.m - 1], 27, NAVY), M(259), N(176), 6);
        orn(p, M(117), N(177), 40, true); orn(p, M(399), N(177), 40, false);
        // lưới 7 cột (tờ: x tâm 80 + 59,33 c, ô rộng 55). Hàng có dấu sáp cao 65 (số trên, dấu dưới - như hàng đầu tờ), hàng
        // thường 46, khe 3; tổng quá vùng lưới 200..461 thì co đều các hàng
        var TW = 55, PX = 59.33, X0 = 80, RH = [], tot = 12;
        for (var r = 0; r < 5; r++) {
            var sealed = false;
            for (var c = 0; c < 7; c++) { var q = cal.days[r * 7 + c]; if (q && q.done) sealed = true; }
            RH.push(sealed ? 65 : 46); tot += RH[r];
        }
        var rk = Math.min(1, 261 / tot), yc = 200;
        for (r = 0; r < 5; r++) {
            var h = RH[r] * rk, y = N(yc + h / 2), top = yc;
            for (c = 0; c < 7; c++) {
                var x = M(X0 + c * PX), dd = cal.days[r * 7 + c];
                p.art('g_daytile', TW * K, x, y, 4, h * K);
                if (!dd) continue;
                if (dd.today) p.art('b_glow', TW * K * 1.34, x, y, 5, h * K + TW * K * 0.34);
                var nb = lab(String(dd.d), 20, NAVY);
                if (dd.done) {             // tờ: số tâm 16 px dưới mép ô, dấu sáp 56 x 36 tâm 45 px dưới mép; ngày khác giữa ô
                    p.add(nb, x, N(top + 16 * rk), 6);
                    p.art('g_seal2', 56 * K * rk, x, N(top + 45 * rk), 7);
                } else p.add(nb, x, y, 6);
            }
            yc += h + 3 * rk;
        }
        // chuỗi ngày
        // lửa + chữ thành 1 cụm canh giữa (tờ: lửa 126,5..165,5, chữ 183..395); chữ dài (VI) co cho vừa giữa 2 hoa văn
        // chữ như hàng sao S3: Merriweather Black trắng ngà + viền tối, cỡ theo chữ hoa tờ (23 px); dài thì co vừa giữa 2 hoa văn
        var sl = lab(dl.streak > 0 ? MNText.fmt(T.streakN, dl.streak) : T.streak0, 23, IVORY, { outline: C.shadow });
        sl.setAnchorPoint(0, 0.5);
        MNArt.fit(sl, 236 * K);
        var gx = M(260.75) - (56.5 * K + MNArt.w(sl)) / 2;      // cụm = lửa 39 + khe 17,5 + chữ; tâm cụm tờ 260,75
        p.art('g_flame', 39 * K, gx + 19.5 * K, N(505), 6);
        p.add(sl, gx + 56.5 * K, N(505), 6);
        orn(p, M(85), N(507), 46, true); orn(p, M(428), N(507), 46, false);
        // quà 7 bước: ô kem dọc, DAY n, quà, tick cho bước đã nhận trong vòng hiện tại
        var GX = [64, 126.2, 188.4, 250.6, 312.8, 375, 442.5], GW = [60, 60, 60, 60, 60, 60, 73];
        for (var k = 0; k < 7; k++) {
            var gx = M(GX[k]), gy = N(588.5);
            p.add(MNPopups._slice3('g_daytile', GW[k] * K, 93 * K, 34, true), gx, gy, 4);
            var dlb = lab(MNText.fmt(T.dayN, k + 1), 11, NAVY);
            MNArt.fit(dlb, GW[k] * K * 0.82);
            p.add(dlb, gx, N(556), 6);
            giftIcon(p, MNProgress.GIFTS[k], gx, N(594), k === 6 ? 48 : 42, 5);
            if (k < dl.giftStep) p.art('g_check', 30 * K, gx + 6 * K, N(617), 7);
        }
        sbtn(p, 'c_btn_green', 150, 264, 65, M(256), N(690), 'g_tx_play', 135, function () {
            p.closeFx(function () { if (onPlay) onPlay(); });
        });
        orn(p, M(82), N(690), 56, true); orn(p, M(428), N(690), 56, false);
        outClose(p, fb);
        p.place(fb.top + 40 * K, fb.bot);
        p.open();
        return p;
    }

    // ================================================================ [5] NHIỆM VỤ NGÀY
    var MICON = { solve2: 'g_m_mag', solve3: 'g_m_mag', easy2: 'g_m_mag', medium1: 'g_m_mag', hard1: 'g_m_mag', daily1: 'g_m_mag',
                  nohint1: 'g_m_nohint', perfect1: 'g_m_nohint', x20: 'g_m_x' };
    function rewardRow(p, r, x, y, hPx, numCap) {
        var out = [], items = [];
        if (r.s) items.push(['c_sv_shield', r.s, 234 / 274]);
        if (r.h) items.push(['g_bulb', r.h, 0.648]);
        var step = items.length > 1 ? 46 : 0, k = items.length > 1 ? 0.72 : 1;
        for (var i = 0; i < items.length; i++) {
            var dx = (i - (items.length - 1) / 2) * step * 2;
            out.push(p.art(items[i][0], hPx * k * K * items[i][2], x + (dx - 22 * k) * K, y, 6));
            var nl = lab('+' + items[i][1], numCap * k, NAVY);
            out.push(p.add(nl, x + (dx + 23 * k) * K, y, 6));
        }
        return out;
    }
    function missions(owner) {
        var T = MNText.T, S = sys(525, 1011, 57, 740), M = S.M, N = S.N, list = MNProgress.missions();
        var p = new MNUi.Pop(owner, 940, (S.yB - S.yT) * K + 120, { panel: false });
        var fb = frame(p, S);
        p.art('g_rib_miss', 440 * K, M(771), N(105), 9);
        var RY = [253.5, 399.5, 545.5];
        for (var i = 0; i < list.length; i++) (function (it, ry, idx) {
            var claim = it.done && !it.claimed;
            p.art('g_mplate', 445 * K, M(769.5), N(ry), 3, 127 * K);
            if (!claim) {
                p.art(MICON[it.id] || 'g_m_mag', 89 * K, M(587.5), N(ry), 5);
                var tl = lab(MNText.mission(it), 17, NAVY, { w: 205 * K, align: 'left' });
                tl.setAnchorPoint(0, 0.5);
                MNArt.fit(tl, 205 * K, 60 * K);              // tối đa 2 dòng trên thanh (tờ: 2 dòng y -48..+4 quanh tâm chữ)
                p.add(tl, M(643), N(ry - 22), 6);
                bar(p, M(739.5), N(ry + 29.5), 193, 26, it.n / it.g, it.n + '/' + it.g);
                p.art('c_set_div', 25 * 0.38 * K, M(853), N(ry), 5, 88 * K);
                if (it.claimed) p.art('g_check', 46 * K, M(915), N(ry), 6);
                else rewardRow(p, it.r, M(915), N(ry - 3), 60, 24);
            } else {
                // việc xong chưa nhận (tờ hàng 3): chữ 1 dòng, thanh ngắn, quà nhỏ trên nút NHẬN vàng
                p.art(MICON[it.id] || 'g_m_mag', 85 * K, M(582), N(ry - 3), 5);
                var t2 = lab(MNText.mission(it), 17, NAVY, { w: 165 * K, align: 'left' });
                t2.setAnchorPoint(0, 0.5);
                MNArt.fit(t2, 165 * K, 46 * K);
                p.add(t2, M(631), N(ry - 31), 6);
                bar(p, M(714.5), N(ry + 21), 165, 28, 1, it.g + '/' + it.g);
                p.art('c_set_div', 25 * 0.38 * K, M(804), N(ry - 1.5), 5, 103 * K);
                var rw = rewardRow(p, it.r, it.r.s && it.r.h ? M(905) : M(859), N(ry - 30), 50, 22);
                var b = sbtn(p, 'g_btn_gold', 60, 135, 56, M(922), N(ry + 25), 'g_tx_claimw', 92, function () {
                    var got = MNProgress.claimMission(idx);
                    if (!got) return;
                    MNSound.play('coin');
                    MNUi.Fx.sparkle(p.box, M(922), N(ry + 25), 160, 6, 24, 0.3);
                    hud(owner);
                    p.closeFx(function () { missions(owner); });
                });
                b.sound = 'button';
            }
        })(list[i], RY[i], i);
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
        p.place(fb.top + 40 * K, fb.bot);
        p.open();
        return p;
    }
    /** Thanh 3 lớp: rãnh g_bar_gr < ruột g_bar_fill (cc.ProgressTimer BAR, không scale ruột) + số "n/g". */
    function bar(p, x, y, wPx, hPx, f, str, capPx) {
        p.art('g_bar_gr', wPx * K, x, y, 5, hPx * K);
        var sp = MNArt.sprite('g_bar_fill', (wPx - 4) * K, (hPx - 6) * K), n = sp;
        if (typeof cc.ProgressTimer === 'function') {
            n = new cc.ProgressTimer(MNArt.sprite('g_bar_fill'));
            n.setType(cc.ProgressTimer.TYPE_BAR);
            n.setMidpoint(cc.p(0, 0.5));
            n.setBarChangeRate(cc.p(1, 0));
            n.setPercentage(Math.max(0, Math.min(1, f)) * 100);
            n.setScale(sp.getScaleX(), sp.getScaleY());
        } else if (f < 1) sp.setScaleX(sp.getScaleX() * Math.max(0.001, f));
        p.add(n, x, y, 6);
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
        p.place(fb.top + 40 * K, fb.bot);
        p.open();
        return p;
    }

    return { calendar: calendar, missions: missions, chest: chest, K: K, _bar: function (p, x, y, w, h, f, s, c) { var k0 = K; return bar(p, x, y, w * MNBook.K / k0, h * MNBook.K / k0, f, s, c * MNBook.K / k0); } };
})();
