// FILE: src/jsGames/ManorMysteries/MNHub.js
/**
 * Sảnh mới S1b (mockup gc_s1b_hub.png, duyệt 02/12) - phần thêm vào MNLobby (cùng lớp, 2 màn):
 *  A 'hub'   : đầu sảnh (tranh + Hale riêng lớp + logo) giữa 2 nút tròn SỔ TAY / NHIỆM VỤ, đồng xu hạng cạnh pill khiên, 2 thẻ
 *              VỤ HÔM NAY | SỰ KIỆN, cuộn CHƯƠNG n, nút to HỒ SƠ VỤ ÁN + tấm "đã giải".
 *  B 'files' : HỒ SƠ VỤ ÁN = lưới thẻ cũ (tab, tấm solved) + bảng tên trên đầu + thanh rương sao.
 * Trạng thái hàng thẻ: có sự kiện = 2 thẻ cạnh nhau; hết sự kiện = thẻ VỤ HÔM NAY giãn ngang (9 mảnh); sự kiện xong = thẻ sự
 * kiện đóng dấu HOÀN THÀNH; không có pack vụ ngày = thẻ RƯƠNG SAO thay chỗ (cân 2 bên).
 * Toạ độ sảnh = px mockup A (564 x 998) x KH = 1080 / 564; khối dưới (thẻ -> tấm) dãn theo chiều cao màn (20:9) hoặc ép (tablet,
 * sau khi đầu sảnh đã nâng).
 */
(function () {
    var P = MNLobby.prototype, C = MNArt.C, KH = 1080 / 564;
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238);
    var H0 = 1911;                                   // cao màn mockup A (998 px) theo đv
    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KH / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }

    /** y khối dưới của sảnh (px mockup): phần dư / thiếu chiều cao chia theo trọng số w (0 = đi theo đầu sảnh, 1 = theo đáy). */
    P._hy = function (my, w) {
        var y = my * KH;
        if (y <= 860) return this._my(y);
        var ext = this.TY + this.lift - H0;          // > 0 màn dài: dãn; < 0 sau khi nâng: ép
        return this._my(y) - ext * (w === undefined ? 0 : w);
    };
    P._hx = function (mx) { return this._mx(mx * KH); };

    P._hubBtn = function (img, w, x, y, cb, o) {
        o = o || {};
        o.z = o.z || 60;
        var b = MNUi.btn(this, this.hubN, img, w, o.h || 0, x, y, cb, o);
        b.grp = 'HUB';
        return b;
    };

    P._buildHub = function () {
        var self = this, T = MNText.T;
        // nút tròn 2 bên logo + nhãn
        var side = function (img, mx, label, cb) {
            var b = self._hubBtn(img, 118 * KH, self._hx(mx), self._hy(353), cb, { sound: 'button' });
            MNUi.Fx.popIn(b.node, 0.45);
            var pl = MNPopups._slice3('c_pill_time', 150 * KH, 38 * KH, 90);
            pl.setPosition(self._hx(mx + 6), self._hy(421)); self.hubN.addChild(pl, 61);
            var t = lab(label, 16, C.white, { font: 'round', outline: C.shadow });
            MNArt.fit(t, 132 * KH);
            t.setPosition(self._hx(mx + 6), self._hy(421) + 2); self.hubN.addChild(t, 62);
            MNUi.Fx.popIn(pl, 0.5); MNUi.Fx.popIn(t, 0.5);
            return b;
        };
        side('g_hb_book', 78, T.hubBook, function () { MNBook.casebook(self); });
        this.missBtn = side('g_hb_miss', 486, T.hubMiss, function () { MNMeta.missions(self); });
        this.missBadge = null;
        // đồng xu hạng (đè đầu trái pill khiên): chạm = HỒ SƠ THÁM TỬ
        var hg = this.hudGeo, L = this.LO, px0 = this._mx(hg.x - L.hud[2] * hg.s / 2);
        this.rankBtn = this._hubBtn('g_coin', 70, px0 - 8, this._my(L.hud[1]), function () { MNBook.profile(self); }, { sound: 'button', z: 63 });
        this.rankLb = null;
        // khối dưới: dựng theo trạng thái (gọi lại khi về từ bàn / đổi ngày)
        this.hubLow = new cc.Node();
        this.hubN.addChild(this.hubLow, 50);
        this._hubRefresh(true);
    };

    /** Cập nhật số / trạng thái sảnh (dựng lại khối dưới khi trạng thái đổi). */
    P._hubRefresh = function (intro) {
        var self = this, T = MNText.T;
        if (typeof MNEvent !== 'undefined' && MNEvent.reopen) { MNEvent.reopen = false; this.st.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { MNEvent.open(self); }))); }
        // số hạng
        var rk = MNProgress.rank(), rs = String(rk.idx + 1);
        if (!this.rankLb || this.rankLb._s !== rs) {
            if (this.rankLb) this.rankLb.removeFromParent(true);
            this.rankLb = lab(rs, 20, NAVY);
            this.rankLb._s = rs;
            this.rankLb.setPosition(this.rankBtn.x, this.rankBtn.y + 1);
            this.hubN.addChild(this.rankLb, 64);
        }
        // huy hiệu đỏ nhiệm vụ nhận được
        var ms = MNProgress.missions(), nm = 0;
        for (var i = 0; i < ms.length; i++) if (ms[i].done && !ms[i].claimed) nm++;
        if (this.missBadge) { this.missBadge.removeFromParent(true); this.missBadge = null; }
        if (nm) {
            var bd = new cc.Node(), bs = MNArt.sprite('b_badge2', 42 * KH), bl = lab(String(nm), 15, C.white, { font: 'round' });
            bd.addChild(bs); bd.addChild(bl);
            bd.setPosition(this._hx(525), this._hy(310));
            this.hubN.addChild(bd, 63);
            MNUi.Fx.breathe(bd, 0.08, 1.1, 1.1);
            this.missBadge = bd;
        }
        // khối dưới: chỉ dựng lại khi khoá trạng thái đổi
        var dl = MNProgress.daily(), hasDay = MNLevels.count('daily/' + dl.pack) >= dl.idx, ev = MNProgress.event(), ch = MNProgress.curChapter();
        var chD = MNProgress.chapter(ch), solved = MNSave.totalSolved ? MNSave.totalSolved() : 0, ck = MNProgress.chest();
        var key = [MNText.lang(), hasDay, dl.done, dl.streak, ev ? ev.done + '/' + ev.n : '-', ch, chD.done, solved, ck.have, ck.ready].join('|');
        if (key === this._hubKey) return;
        this._hubKey = key;
        var lo = this.hubLow;
        lo.removeAllChildren(true);
        this.btns = this.btns.filter(function (b) { return b.grp !== 'LOW'; });
        var add = function (n, z) { lo.addChild(n, z || 1); if (intro) MNUi.Fx.popIn(n, 0.55); return n; };
        var btn = function (node, x, y, cb) {
            node.setPosition(x, y);
            node._bs = [node.getScaleX(), node.getScaleY()];          // cỡ gốc TRƯỚC popIn (popIn thu nhỏ lúc đầu)
            var b = { node: node, x: x, y: y, w: MNArt.w(node), h: MNArt.h(node), cb: cb, on: self.mode === 'hub', sound: 'button', grp: 'LOW' };
            add(node, 5);
            self.btns.push(b);
            return b;
        };
        var wy = 0.35;                                // hàng thẻ: 35 % phần dư
        // ---- hàng 2 thẻ (VỤ HÔM NAY | SỰ KIỆN), hết sự kiện = thẻ trái giãn ngang
        var wide = !ev;
        var leftCX = wide ? 283 : 145, leftW = wide ? 530 : 254;
        if (hasDay) this._dayCard(add, btn, leftCX, leftW, wy, dl, wide);
        else this._chestCard(add, btn, leftCX, leftW, wy, ck, wide);
        if (ev) this._eventCard(add, btn, wy, ev);
        // ---- cuộn CHƯƠNG n
        var sy = this._hy(748, 0.6);
        var sc = MNPopups._slice3('g_scroll', 530 * KH, 84 * KH, 100);
        btn(sc, this._hx(283), sy, function () { MNChapter.open(self); });
        var mi = MNArt.sprite('g_mapic', 70 * KH); mi.setPosition(this._hx(100), sy + 12 * KH); add(mi, 6);
        var ct = lab(MNText.fmt(T.chapterN, ch, MNChapter.chName(ch).toUpperCase()), 15, NAVY);
        MNArt.fit(ct, 370 * KH);
        ct.setPosition(this._hx(322), sy + 10 * KH); add(ct, 6);
        var cp = MNPopups._slice3('c_pill_time', 130 * KH, 38 * KH, 90); cp.setPosition(this._hx(288), sy - 27 * KH); add(cp, 6);
        var cpt = lab(chD.done + ' / ' + chD.n, 18, C.white, { font: 'round', outline: C.shadow }); cpt.setPosition(this._hx(288), sy - 27 * KH + 1); add(cpt, 7);
        // ---- nút to HỒ SƠ VỤ ÁN + tấm đã giải + hoa văn
        var by = this._hy(867, 0.85), gb = MNPopups._slice3('c_btn_green', 444 * KH, 110 * KH, 150);
        this.filesBtn = btn(gb, this._hx(280), by, function () { self.setMode('files'); });
        var fd = MNArt.sprite('g_folder', 90 * KH); fd.setPosition(gb.getContentSize().width / 2 - 135 * KH, gb.getContentSize().height / 2); gb.addChild(fd, 3);
        var ft = lab(T.caseFiles, 34, IVORY, { outline: C.shadow });
        MNArt.fit(ft, 250 * KH);
        ft.setPosition(gb.getContentSize().width / 2 + 55 * KH, gb.getContentSize().height / 2 + 2); gb.addChild(ft, 3);
        if (intro) MNUi.Fx.breathe(gb, 0.03, 1.6, 1.6, gb._bs);
        var py = this._hy(930, 0.85), pp = MNPopups._slice3('c_nq_plate', 286 * KH, 50 * KH, 50);
        pp.setPosition(this._hx(282), py); add(pp, 6);
        var all = 0, o = MNData.LEVEL_ORDER;
        for (i = 0; i < o.length; i++) all += MNLevels.count(o[i]);
        var pt = lab(MNText.fmt(T.solvedOf, solved, all), 20, NAVY);
        MNArt.fit(pt, 250 * KH);
        pt.setPosition(this._hx(282), py + 1); add(pt, 7);
        var f1 = MNArt.sprite('t_orn', 85 * KH); f1.setPosition(this._hx(75), this._hy(948, 0.85)); add(f1, 4);
        var f2 = MNArt.sprite('t_orn', 85 * KH); f2.setScaleX(-f2.getScaleX()); f2.setPosition(this._hx(490), this._hy(948, 0.85)); add(f2, 4);
    };

    /** Thẻ VỤ HÔM NAY (tờ: 18..272 x 462..692); wide = giãn ngang cả hàng (hết sự kiện). Chạm thẻ = lịch, PLAY = vào vụ ngày. */
    P._dayCard = function (add, btn, cx, w, wy, dl, wide) {
        var self = this, T = MNText.T, x = this._hx(cx), y = this._hy(577, wy);
        var fr = MNPopups._slice3('g_card_day', w * KH, 230 * KH, 110);      // giãn ngang: giữ 2 đầu hoa văn, thân thẳng kéo dài
        btn(fr, x, y, function () { MNMeta.calendar(self, function () { self.playDaily(); }); }).under = true;
        var tt = lab(T.todayCase, 20, NAVY); MNArt.fit(tt, (w - 50) * KH); tt.setPosition(x, y + 70 * KH); add(tt, 6);
        var X = function (dx) { return x + dx * KH; }, cy = y + (wide ? 14 : 4) * KH;
        var cx0 = wide ? -185 : -55;
        var cal = MNArt.sprite('g_cal', 85 * KH); cal.setPosition(X(cx0), cy); add(cal, 6);
        var dt = lab(MNText.fmt(T.dateShort, T.monShort[dl.m - 1], dl.d), 16, NAVY); MNArt.fit(dt, 64 * KH); dt.setPosition(X(cx0), cy - 8 * KH); add(dt, 7);
        if (dl.done) { var ck = MNArt.sprite('g_check', 38 * KH); ck.setPosition(X(cx0 + 32), cy - 26 * KH); add(ck, 8); }
        var fl = MNArt.sprite('g_flame', 0, 58 * KH); fl.setPosition(X(cx0 + 92), cy); add(fl, 6);
        var sn = lab(String(dl.streak), 30, NAVY); sn.setPosition(X(cx0 + 132), cy + 2 * KH); add(sn, 6);
        var pb = MNPopups._slice3('c_btn_green', (wide ? 150 : 182) * KH, 58 * KH, 150);
        btn(pb, wide ? X(170) : X(5), wide ? cy : y - 66 * KH, function () { self.playDaily(); });
        var tp = MNArt.sprite('g_tx_play'); tp.setScale(Math.min(110 * KH / tp.getContentSize().width, 34 * KH / tp.getContentSize().height));
        tp.setPosition(pb.getContentSize().width / 2, pb.getContentSize().height / 2 + 2); pb.addChild(tp, 3);
        if (!wide) return;
        // giãn (hết sự kiện): chữ chuỗi giữa + hàng 7 ô quà chuỗi (như lịch S2: qua bước = tick, bước kế = thở)
        var sl = lab(dl.streak ? MNText.fmt(T.streakN, dl.streak) : T.streak0, 17, NAVY, { w: 124 * KH, align: 'center' });
        MNArt.fit(sl, 124 * KH, 64 * KH); sl.setPosition(X(35), cy + 2 * KH); add(sl, 6);
        var G = MNProgress.GIFTS, ICON = function (g) { return g.chest ? 'g_chest' : g.s ? 'c_sv_shield' : 'g_bulb'; };
        for (var k = 0; k < G.length; k++) {
            var gx = X(-195 + k * 65), gy = y - 66 * KH, hk = k === 6 ? 46 : 38;
            var ic = MNArt.sprite(ICON(G[k]), 0, hk * KH); ic.setPosition(gx, gy); add(ic, 6);
            if (k < dl.giftStep) { var c2 = MNArt.sprite('g_check', 26 * KH); c2.setPosition(gx + 14 * KH, gy - 12 * KH); add(c2, 7); }
            else if (k === dl.giftStep && !dl.done) MNUi.Fx.breathe(ic, 0.1, 1.2, 0.6, [ic.getScaleX(), ic.getScaleY()]);
        }
    };

    /** Không có pack vụ ngày: thẻ RƯƠNG SAO thay chỗ (cùng khung, rương + sao n / 15, chạm = RƯƠNG SAO). */
    P._chestCard = function (add, btn, cx, w, wy, ck, wide) {
        var self = this, T = MNText.T, x = this._hx(cx), y = this._hy(577, wy);
        var fr = MNPopups._slice3('g_card_day', w * KH, 230 * KH, 110);
        btn(fr, x, y, function () { MNMeta.chest(self, function () { self._hubRefresh(); }); });
        var tt = lab(T.chestTitle, 19, NAVY); MNArt.fit(tt, (w - 56) * KH); tt.setPosition(x, y + 68 * KH); add(tt, 6);
        var cs = MNArt.sprite('g_chest_big', 120 * KH), cb0 = [cs.getScaleX(), cs.getScaleY()]; cs.setPosition(x - (wide ? 120 : 45) * KH, y - 15 * KH); add(cs, 6);
        var st = MNArt.sprite('c_star', 34 * KH); st.setPosition(x + (wide ? 40 : 40) * KH, y - 15 * KH); add(st, 6);
        var n = lab(ck.ready ? '!' : ck.have + '/' + ck.need, 22, NAVY); n.setPosition(x + (wide ? 100 : 82) * KH, y - 15 * KH); add(n, 6);
        if (ck.ready) MNUi.Fx.breathe(cs, 0.06, 1.0, 1.0, cb0);
    };

    /** Thẻ SỰ KIỆN (tờ: 285..548 x 455..688): tranh Codex + chữ, số vụ, còn n ngày; xong = dấu HOÀN THÀNH. */
    P._eventCard = function (add, btn, wy, ev) {
        var self = this, T = MNText.T, x = this._hx(416.5), y = this._hy(571.5, wy);
        var fr = MNArt.sprite('g_card_xmas', 263 * KH);
        btn(fr, x, y, function () { if (typeof MNEvent !== 'undefined') MNEvent.open(self); else MNPopups.toast(self, T.evSoon); });
        var tt = lab(T.evXmas, 20, IVORY, { outline: C.shadow, align: 'center' }); MNArt.fit(tt, 190 * KH, 56 * KH); tt.setPosition(x + 4 * KH, y + 52 * KH); add(tt, 6);      // giữa dải đỏ (dưới tuyết)
        var done = ev.done >= ev.n;
        var cn = lab(Math.min(ev.done, ev.n) + ' / ' + ev.n, 25, NAVY); cn.setPosition(x + 58 * KH, y - 6 * KH); add(cn, 6);
        if (done) {
            var dn = MNArt.sprite('g_done', 170 * KH); dn.setPosition(x + 30 * KH, y - 58 * KH); dn.setRotation(-6); add(dn, 8);
        } else {
            var pl = MNArt.sprite('c_nq_plate', 110 * KH, 72 * KH); pl.setPosition(x + 55 * KH, y - 63 * KH); add(pl, 6);
            var e1 = lab(T.evEndsA, 14, NAVY); MNArt.fit(e1, 94 * KH); e1.setPosition(x + 55 * KH, y - 48 * KH); add(e1, 7);
            var e2 = lab(MNText.fmt(T.evEndsB, ev.left + 1), 21, NAVY); MNArt.fit(e2, 90 * KH); e2.setPosition(x + 55 * KH, y - 72 * KH); add(e2, 7);
        }
    };

    /** Vụ hôm nay (pack tháng levels/daily/YYYYMM.json, vụ = ngày). */
    P.playDaily = function () {
        var dl = MNProgress.daily(), lv = 'daily/' + dl.pack;
        if (MNLevels.count(lv) < dl.idx) { MNPopups.toast(this, MNText.T.evSoon); return; }
        MNSound.play('button');
        this.scene.startCase(lv, dl.idx);
    };

    // ================================================================ màn HỒ SƠ VỤ ÁN (B): đầu màn
    P._buildFilesHead = function () {
        var self = this, T = MNText.T, K2 = 1080 / 566, fy = function (my) { return self.TY - my * K2; }, fx = function (mx) { return self._mx(mx * K2); };
        // bảng tên (tờ: 143..440 x 18..88, hoa văn 2 đầu)
        var pq = MNPopups._slice3('g_plaque', 360 * K2, 72 * K2, 110); pq.setPosition(fx(292), fy(53)); this.fl.addChild(pq, 60);
        var t = lab(T.caseFiles, 28, IVORY, { outline: C.shadow }); MNArt.fit(t, 250 * K2); t.setPosition(fx(292), fy(53) + 2); this.fl.addChild(t, 61);
        // thanh rương sao (tờ: 18..552 x 227..277): sao + n / 15 + thanh 3 lớp + rương (chạm = RƯƠNG SAO)
        var by = fy(250);
        var bg = MNPopups._slice3('c_pill_time', 534 * K2, 50 * K2, 90); bg.setPosition(fx(285), by); this.fl.addChild(bg, 58);
        var st = MNArt.sprite('c_star', 36 * K2); st.setPosition(fx(52), by); this.fl.addChild(st, 60);
        this.chestLb = null; this.chestBar = null;
        var gr = MNArt.sprite('g_bar_gr', 277 * K2, 28 * K2); gr.setPosition(fx(306), by); this.fl.addChild(gr, 59);
        var sp = MNArt.sprite('ld_fill', 273 * K2, 22 * K2), pf = sp;          // ruột vàng kim như tờ (ruột thanh loading)
        if (typeof cc.ProgressTimer === 'function') {
            pf = new cc.ProgressTimer(MNArt.sprite('ld_fill'));
            pf.setType(cc.ProgressTimer.TYPE_BAR); pf.setMidpoint(cc.p(0, 0.5)); pf.setBarChangeRate(cc.p(1, 0));
            pf.setScale(sp.getScaleX(), sp.getScaleY());
        }
        pf.setPosition(fx(306), by); this.fl.addChild(pf, 60);
        this.chestBar = pf.setPercentage ? pf : null;
        var cb = MNUi.btn(this, this.fl, 'g_chest', 80 * K2, 0, fx(500), fy(247), function () { MNMeta.chest(self, function () { self._filesRefresh(); }); }, { z: 61 });
        cb.grp = 'FILES'; cb.on = this.mode === 'files';
        this.chestBtn = cb;
        this._filesRefresh();
    };
    P._filesRefresh = function () {
        var K2 = 1080 / 566, ck = MNProgress.chest();
        if (this.chestLb) this.chestLb.removeFromParent(true);
        this.chestLb = lab(ck.ready ? ck.need + ' / ' + ck.need : ck.have + ' / ' + ck.need, 20, C.white, { font: 'round', outline: C.shadow });
        this.chestLb.setPosition(this._mx(118 * K2), this.TY - 250 * K2 + 1);
        this.fl.addChild(this.chestLb, 61);
        if (this.chestBar) this.chestBar.setPercentage(ck.ready ? 100 : 100 * ck.have / ck.need);
        if (this.chestBtn) {
            this.chestBtn.node.stopActionByTag(9);
            if (ck.ready) { var a = cc.repeatForever(cc.sequence(cc.rotateTo(0.12, 8), cc.rotateTo(0.24, -8), cc.rotateTo(0.12, 0), cc.delayTime(1.2))); a.setTag(9); this.chestBtn.node.runAction(a); }
        }
    };

    /** Đổi màn sảnh <-> HỒ SƠ (giữ tab + vị trí cuộn). */
    P.setMode = function (m) {
        if (m === this.mode) return;
        this.mode = m;
        var hub = m === 'hub';
        this.hubN.setVisible(hub);
        this.fl.setVisible(!hub);
        for (var i = 0; i < this.btns.length; i++) {
            var b = this.btns[i];
            if (b.grp) b.on = hub ? b.grp !== 'FILES' : b.grp === 'FILES';
        }
        var n = hub ? this.hubN : this.fl;
        n.setOpacity && n.setCascadeOpacityEnabled(true);
        n.setOpacity(0); n.runAction(cc.fadeIn(0.18));
        if (hub) this._hubRefresh(); else { this._filesRefresh(); this._virt(); }
        MNSound.play('select');
    };
})();
