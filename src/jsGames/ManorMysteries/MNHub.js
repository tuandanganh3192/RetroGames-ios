// FILE: src/jsGames/ManorMysteries/MNHub.js
/**
 * Sảnh mới S1b - phần thêm vào MNLobby (cùng lớp, 2 màn):
 *  A 'hub'   : đầu sảnh (tranh + Hale riêng lớp + logo) giữa 2 nút tròn SỔ TAY / NHIỆM VỤ, đồng xu hạng cạnh pill khiên, 2 thẻ
 *              VỤ HÔM NAY | SỰ KIỆN, cuộn CHƯƠNG n, nút to HỒ SƠ VỤ ÁN + tấm "đã giải".
 *  B 'files' : HỒ SƠ VỤ ÁN = lưới thẻ cũ (tab, tấm solved) + bảng tên trên đầu + thanh rương sao.
 * Trạng thái hàng thẻ: có sự kiện = 2 thẻ cạnh nhau; hết sự kiện = thẻ VỤ HÔM NAY giãn ngang; sự kiện xong = thẻ sự kiện đóng dấu
 * HOÀN THÀNH; không có pack vụ ngày = thẻ RƯƠNG SAO thay chỗ. Mọi trạng thái: hàng thẻ cùng cao (anh 02/12).
 * B4 (anh duyệt 2 tờ 02/12): toạ độ / cỡ từng khối đo bằng script trên tờ mk_a2 (16:9, cao 1004 px tờ) và mk_long (~20:9, cao
 * 1260 px tờ) - manor-art/t6 tm_mk.py, tm_mk2.py, sift_mk.py - rồi nội suy theo chiều cao màn (MNLobby.hubGeo): _gy(y a2, y long).
 * px tờ x KH = 1080 / 564 -> đv. Tablet (thấp hơn 16:9): đầu sảnh nâng (liftFor), khối dưới ép theo trọng số như cũ.
 */
(function () {
    var P = MNLobby.prototype, C = MNArt.C, KH = 1080 / 564;
    // navy chữ sảnh = lõi nét chữ trên 2 tờ (tiêu đề thẻ, tên chương, tấm ngày: 5..10, 23..28, 63..71); số vụ sự kiện mực gần đen như tờ
    var NAVY = cc.color(8, 27, 68), IVORY = cc.color(253, 249, 238), INK = cc.color(10, 12, 14);
    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KH / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }

    /** Hình học sảnh: gọi trong ctor MNLobby trước khi dựng (t nội suy, dn dài hơn mk_long, up nâng tablet, sq ép tablet). */
    P._geo = function () { var g = MNLobby.hubGeo(this.TY); this.gt = g.t; this.gdn = g.dn; this.gup = g.up; this.gsq = g.sq; };
    P._l = function (a, b) { return a + (b - a) * this.gt; };
    P._gx = function (a, b) { return this._mx(this._l(a, b) * KH); };
    /** y (px tờ, đỉnh xuống) nội suy tờ a2 -> tờ long, ra stage. w = trọng số ép khối dưới (y > 449) khi màn thấp hơn 16:9. */
    P._gy = function (a, b, w) {
        var y = this._l(a, b);
        return this.TY - (y + this.gdn - this.gup) * KH - (y > 449 ? this.gsq * (w || 0) * KH : 0) - (this._rowDy || 0);
    };

    P._hubBtn = function (img, w, x, y, cb, o) {
        o = o || {};
        o.z = o.z || 60;
        var b = MNUi.btn(this, this.hubN, img, w, o.h || 0, x, y, cb, o);
        b.grp = 'HUB';
        return b;
    };

    /**
     * Khung 2 mảnh (thẻ GIÁNG SINH): mảnh trên neo đỉnh, mảnh dưới neo đáy (40 hàng đầu mờ dần), chồng nhau ở phần TRỜI -> thẻ thấp
     * hơn / cao hơn ảnh không co giãn ảnh (mk_b4.py). gwPx = rộng vàng trong ảnh (px), gw / h = rộng vàng / cao thẻ (đv).
     */
    function split2(top, bot, gwPx, gw, h) {
        var n = new cc.Node(), a = MNArt.sprite(top), b = MNArt.sprite(bot), s = gw / gwPx;
        var aw = a.getContentSize().width, ah = a.getContentSize().height, W = aw * s;
        n.setContentSize(cc.size(W, h)); n.setAnchorPoint(0.5, 0.5); n.setCascadeOpacityEnabled(true); n._bs = [1, 1];
        // mảnh trên chỉ tới hết dải mờ đầu mảnh dưới (+8): dưới đó mảnh dưới đã đặc - không để viền thẳng mảnh trên thò ra ở góc bo đáy
        var vis = Math.min(ah, h / s - b.getContentSize().height + 48);
        if (vis < ah) a.setTextureRect(cc.rect(0, 0, aw, vis));
        a.setAnchorPoint(0.5, 1); a.setScale(s); a.setPosition(W / 2, h); n.addChild(a, 1);
        b.setAnchorPoint(0.5, 0); b.setScale(s); b.setPosition(W / 2, 0); n.addChild(b, 2);
        return n;
    }

    P._buildHub = function () {
        var self = this, T = MNText.T, l = function (a, b) { return self._l(a, b); };
        // nút tròn 2 bên logo + nhãn (tâm / cỡ khớp mẫu trên 2 tờ - tm_mk.py): tờ a2 = tờ A, tờ long thấp xuống ~103 px tờ
        var side = function (img, ra, rl, da, dl, pa, pl, pw, label, cb) {
            var b = self._hubBtn(img, l(da, dl) * KH, self._gx(ra[0], rl[0]), self._gy(ra[1], rl[1]), cb, { sound: 'button' });
            MNUi.Fx.popIn(b.node, 0.45);
            var px = self._gx(pa, pl), py = self._gy(425, 532), w = l(pw[0], pw[1]);
            var pp = MNPopups._slice3('c_pill_time', w * KH, 42 * KH, 90);
            pp.setPosition(px, py); self.hubN.addChild(pp, 61);
            var t = lab(label, 17, C.white, { font: 'round', outline: C.shadow });
            MNArt.fit(t, (w - 22) * KH);
            t.setPosition(px, py + 2); self.hubN.addChild(t, 62);
            MNUi.Fx.popIn(pp, 0.5); MNUi.Fx.popIn(t, 0.5);
            return b;
        };
        side('g_hb_book', [78.5, 354], [73, 456.5], 126, 127.3, 86, 85, [152, 150], T.hubBook, function () { MNBook.casebook(self); });
        this.missBtn = side('g_hb_miss', [489, 352], [492, 455], 121, 123.4, 482.5, 478, [145, 144], T.hubMiss, function () { MNMeta.missions(self); });
        this.missBadge = null;
        // CẤP THÁM TỬ (anh 02/12 "số 1 cạnh icon khiên không hiểu là gì và đè vào icon khiên"): bỏ đồng xu + số hạng đè đầu pill khiên.
        // Thay bằng pill riêng cạnh pill khiên: huy chương kính lúp (đúng hình HỒ SƠ THÁM TỬ) + "LV n" / "CẤP n" - kiểu cấp người chơi
        // quen thuộc; pill khiên chỉ còn khiên = tiền. Chạm = HỒ SƠ THÁM TỬ. Hàng HUD không đủ chỗ (màn thấp: pill khiên dời phải tránh
        // mũ Hale) -> pill cấp xuống dưới, mép phải thẳng bánh răng.
        // 03/12: viên cấp = viên TRÁI của hàng HUD chung (MNLobby.hudRow, cùng cỡ viên khiên); chạm = HỒ SƠ THÁM TỬ
        var rn = this.hud.lv;
        this.rankBtn = { node: rn, x: rn._x, y: rn._y, w: MNLobby.HUD.PW + 16, h: Math.max(110, MNLobby.HUD.PH), cb: function () { MNBook.profile(self); }, on: true, sound: 'button', grp: 'HUB' };
        this.btns.push(this.rankBtn);
        // khối dưới: dựng theo trạng thái (gọi lại khi về từ bàn / đổi ngày)
        this.hubLow = new cc.Node();
        this.hubN.addChild(this.hubLow, 50);
        this._hubRefresh(true);
    };

    /** Huy hiệu đỏ nhiệm vụ nhận được (góc trên phải nút NHIỆM VỤ). Gọi lại sau khi NHẬN trong popup nhiệm vụ (MNMeta.hud). */
    P._missBadge = function () {
        if (!this.hubN) return;
        var ms = MNProgress.missions(), nm = 0;
        for (var i = 0; i < ms.length; i++) if (ms[i].done && !ms[i].claimed) nm++;
        if (this.missBadge) { this.missBadge.removeFromParent(true); this.missBadge = null; }
        if (nm) {
            var bd = new cc.Node(), bs = MNArt.sprite('b_badge2', 42 * KH), bl = lab(String(nm), 15, C.white, { font: 'round' });
            bd.addChild(bs); bd.addChild(bl);
            bd.setPosition(this._gx(525, 528.7), this._gy(312, 414.2));
            this.hubN.addChild(bd, 63);
            MNUi.Fx.breathe(bd, 0.08, 1.1, 1.1);
            this.missBadge = bd;
        }
    };
    /** Cập nhật số / trạng thái sảnh (dựng lại khối dưới khi trạng thái đổi). */
    P._hubRefresh = function (intro) {
        var self = this, T = MNText.T, l = function (a, b) { return self._l(a, b); };
        // cấp thám tử trên pill cấp (chữ tròn trắng viền tối như số khiên; sau huy chương, giữa phần còn lại của pill)
        this._coinSet();
        if (typeof MNEvent !== 'undefined' && MNEvent.reopen) { MNEvent.reopen = false; this.st.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { MNEvent.open(self); }))); }
        this._missBadge();
        // khối dưới: chỉ dựng lại khi khoá trạng thái đổi
        var dl = MNProgress.daily(), hasDay = MNLevels.count('daily/' + dl.pack) >= dl.idx, ev = MNProgress.event(), ch = MNProgress.curChapter();
        var chD = MNProgress.chapter(ch), solved = MNSave.totalSolved ? MNSave.totalSolved() : 0, ck = MNProgress.chest();
        var key = [MNText.lang(), hasDay, dl.done, dl.streak, ev ? ev.done + '/' + ev.n : '-', ch, chD.done, solved, ck.have, ck.ready].join('|');
        if (key === this._hubKey) return;
        this._hubKey = key;
        var lo = this.hubLow;
        this.chapIco = null;                 // toà cũ sắp bị nhả (JSB): bản đồ tắt lúc này thì mờ như cũ, không bay về node chết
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
        // ---- hàng thẻ (tờ a2 y 461..697, long 572..864,5): mọi trạng thái cùng cao, ép 35 % khi màn thấp
        var wy = 0.35, wide = !ev;
        // cân dọc (anh 09/12 "màn hình dài sảnh hơi trống, cân đối lại"): chỗ từ đáy nhãn CASEBOOK / MISSIONS tới đáy màn chia 3 khe
        // bằng nhau (nhãn -> hàng thẻ -> cụm nút CHAPTERS -> đáy). Hàng thẻ chỉ dời XUỐNG (khe trên tờ mockup nhỏ hơn thì giữ như tờ);
        // cụm nút giữa khe còn lại. Chỗ hẹp (tablet ép) thì cụm nút co cho vừa.
        this._rowDy = 0;
        var rowY0 = this._gy(579, 718.25, wy), frH = (l(236, 292.5) + 7) * KH, frTop0 = rowY0 - 1.5 * KH + frH / 2;
        var pillBot = this._gy(425, 532) - 21 * KH, botY = (this.B || 0) + 24 * KH;
        var cg = this._chapGeo(l(1, 1.04)), gap = (pillBot - botY - frH - cg.h) / 3;
        this._rowDy = Math.max(0, gap - (pillBot - frTop0));
        var rowBot = frTop0 - this._rowDy - frH;
        if (rowBot - botY < cg.h + 2 * 14 * KH) cg = this._chapGeo(cg.bsc * Math.max(0.6, (rowBot - botY - 28 * KH) / cg.h));
        cg.by = (rowBot + botY) / 2 + cg.h / 2 - cg.top;
        this._cg = cg;
        this.rowY = this._gy(579, 718.25, wy); this.rowH = l(236, 292.5) * KH;
        // khung thẻ: viền vàng đo (do_b4.py) thấp hơn tờ 7 px tờ, tâm cao 1,5 -> khung cao thêm 7, hạ 1,5 (nội dung giữ toạ độ tờ)
        this.frY = this.rowY - 1.5 * KH; this.frH = this.rowH + 7 * KH;
        var rowDy = this._rowDy;
        this._rowDy = 0;
        var leftCX = wide ? [282.5, 283] : [145, 144], leftW = wide ? [537, 540] : [262, 262];
        // dựng rải dưới màn loading (đo máy 03/12: cả khối trong 1 bước = 91-116 ms, khung giật duy nhất trước chuyển cảnh): mỗi thẻ /
        // cuộn chương / nút HỒ SƠ là một bước riêng khi sảnh đang dựng rải; về sảnh (wake) vẫn dựng liền
        var run = function (fn) { if (intro && self._staged) self.step(fn); else fn(); };
        run(function () {
            self._rowDy = rowDy;          // toạ độ tờ của nội dung thẻ dời theo hàng
            if (hasDay) self._dayCard(add, btn, leftCX, leftW, wy, dl, wide);
            else self._chestCard(add, btn, leftCX, leftW, wy, ck, wide);
            self._rowDy = 0;
        });
        if (ev) run(function () { self._rowDy = rowDy; self._eventCard(add, btn, wy, ev); self._rowDy = 0; });
        // ---- anh 09/12 "bỏ hẳn case file, ở sảnh chỉ còn button chương, dạng button không phải cuốn sách": một nút to CÁC CHƯƠNG
        // (thay cuộn chương + nút HỒ SƠ VỤ ÁN); danh sách vụ xem theo từng chương trong bản đồ (MNChapter.cases)
        run(function () { self._chapterBtn(add, btn, intro, ch, chD); });
    };

    /**
     * Nút CÁC CHƯƠNG (anh 09/12 lần 2 "nhờ codex vẽ lại bản khác đẹp hơn, khu border giữa xanh và vàng đang nhàu nhúm"): ảnh liền
     * Codex g_chapbtn (manor-art/lob0912 chap_btn_b: viên ngọc lục bảo, viền vàng trơn, chỉ vàng trong, gù hoa văn đỉnh + 2 đầu) co
     * ĐỀU (không slice3 - hết nhàu ở mép xanh / vàng). Đo trên ảnh 1200 x 371 px: thân viên x 70..1124, y 62..363 (đỉnh gù y 2),
     * mặt xanh x 103..1094, y 95..329. Toà dinh thự g_chap_ico trên phần trái mặt (ló qua viền trên), chữ CHAPTERS giữa phần mặt còn
     * lại; dưới là tấm c_nq_plate "CHAPTER n: TÊN · d / 10" giắt dưới mép viên. bsc = 1 ứng thân viên rộng 470 px tờ.
     */
    var CB_IMG = { W: 1200, H: 371, BX0: 70, BX1: 1124, BY1: 363, FX0: 103, FX1: 1094, FY0: 95, FY1: 329 };
    P._chapGeo = function (bsc) {
        var s = 470 * bsc * KH / (CB_IMG.BX1 - CB_IMG.BX0), psc = bsc, ph = 56 * psc * KH;
        var top = CB_IMG.H / 2 * s, bodyBot = (CB_IMG.BY1 - CB_IMG.H / 2) * s;           // so với tâm ảnh: đỉnh gù / đáy thân viên
        var pdy = bodyBot - 12 * s + ph / 2;                                              // tâm tấm dưới tâm ảnh (tấm giắt 12 px ảnh)
        return { bsc: bsc, s: s, psc: psc, ph: ph, top: top, pdy: pdy, h: top + pdy + ph / 2 };
    };
    P._chapterBtn = function (add, btn, intro, ch, chD) {
        var self = this, T = MNText.T, g = this._cg || this._chapGeo(1), s = g.s, I = CB_IMG;
        if (g.by === undefined) g.by = this._gy(835, 1045, 0.85);
        var cx = this._gx(281, 280), by = g.by;
        var gb = new cc.Node(), W = I.W * s, H = I.H * s;
        gb.setContentSize(cc.size(W, H)); gb.setAnchorPoint(0.5, 0.5); gb.setCascadeOpacityEnabled(true);
        var bg = MNArt.sprite('g_chapbtn', W); bg.setPosition(W / 2, H / 2); gb.addChild(bg, 1);
        this.chapBtn = btn(gb, cx, by, function () { MNChapter.open(self); });
        var fx = function (px) { return px * s; }, fy = function (py) { return H - py * s; };     // px ảnh (đỉnh xuống) -> node
        var faceCy = fy((I.FY0 + I.FY1) / 2);
        // toà: đáy chạm đáy mặt xanh (+4), ló qua viền trên; mép trái cách mép mặt 10 px ảnh
        var ic = MNArt.sprite('g_chap_ico', 0, 290 * s), iw = MNArt.w(ic);
        ic.setPosition(fx(I.FX0 + 10) + iw / 2, fy(I.FY1 - 4) + 290 * s / 2); gb.addChild(ic, 3);
        this.chapIco = ic;
        var x0 = fx(I.FX0 + 10) + iw + 14 * s, x1 = fx(I.FX1 - 40);
        var ft = lab(T.chaptersSub, 40 * g.bsc, IVORY, { outline: C.shadow });
        MNArt.fit(ft, x1 - x0);
        ft.setPosition((x0 + x1) / 2, faceCy - MNPopups.capDy('black', ft._fs * ft.getScaleY())); gb.addChild(ft, 3);
        if (intro) MNUi.Fx.breathe(gb, 0.03, 1.6, 1.6, [1, 1]);
        var pw = 446 * g.psc * KH, ph = g.ph, py = by - g.pdy, px = this._gx(282, 281.5);
        var pp = MNPopups._slice3('c_nq_plate', pw, ph, 50);
        pp.setPosition(px, py); add(pp, 6);
        var pstr = MNText.fmt(T.chapterN, ch, MNChapter.chName(ch).toUpperCase()) + '  \u00b7  ' + chD.done + ' / ' + chD.n, pt = lab(pstr, 17 * g.psc, NAVY);
        MNArt.fit(pt, pw - 60 * g.psc * KH);
        var ptw = MNArt.w(pt);
        pt.setPosition(px, py + MNPopups.slotMid('c_nq_plate', pw, ph, 50, -ptw / 2, ptw / 2) - MNPopups.capDy('black', pt._fs * pt.getScaleY()));
        add(pt, 7);
        pp._titlePlaque = { name: 'c_nq_plate', w: pw, h: ph, cap: 50 }; pt._title = true; pt._font = 'black'; pt._str = pstr;
        this.chapPlate = { plate: pp, label: pt };
    };

    /** Khung thẻ VỤ HÔM NAY / RƯƠNG SAO (Codex g_h4_day, giãn ngang = g_h4_dayw): rộng vàng gw, cao h (đv) - co dải giữa thân thẳng. */
    P._cardFrame = function (wide, gw, h) {
        var nm = wide ? 'g_h4_dayw' : 'g_h4_day', cs = MNArt.sprite(nm).getContentSize(), gpx = wide ? 1443 : 700;
        var W = gw * cs.width / gpx, q = W / cs.width;
        return MNPopups._slice3(nm, W, Math.max(h, 310 * q), 150, true, 150);
    };

    /** Thẻ VỤ HÔM NAY (tờ a2 14..276 x 461..697; long 13..275 x 572..864,5); wide = cả hàng (hết sự kiện). Chạm thẻ = lịch, PLAY = vào vụ. */
    P._dayCard = function (add, btn, cx, w, wy, dl, wide) {
        var self = this, T = MNText.T, l = function (a, b) { return self._l(a, b); };
        var X = function (a, b) { return self._gx(a, b); }, Y = function (a, b) { return self._gy(a, b, wy); };
        var x = X(cx[0], cx[1]), y = this.rowY, gw = l(w[0], w[1]) * KH, sc = l(1, 1.08);
        var fr = this._cardFrame(wide, gw, this.frH);
        btn(fr, x, this.frY, function () { MNMeta.calendar(self, function () { self.playDaily(); }); }).under = true;
        // mọi toạ độ dưới = đo trên 2 tờ (tm_mk2.py); thẻ giãn: cùng hàng dọc, cột ngang theo tâm thẻ
        var cxm = l(cx[0], cx[1]), D = function (dx) { return self._mx((cxm + dx * sc) * KH); };
        var tt = lab(T.todayCase, l(20, 20.6), NAVY); MNArt.fit(tt, (wide ? 400 : 212) * KH);
        tt.setPosition(wide ? x : X(150, 148), Y(505, 624.5)); add(tt, 6);
        var ru = MNArt.sprite('g_h4_rule', (wide ? l(440, 470) : l(211, 228)) * KH); ru.setPosition(wide ? x : X(146.5, 140), Y(528.5, 654)); add(ru, 6);
        var my = Y(572.5, 709.5);                                     // hàng lịch | vạch | lửa + số
        var cal = MNArt.sprite('g_cal', l(86, 91) * KH); cal.setPosition(wide ? D(-185) : X(88, 85.5), my); add(cal, 6);
        var cpx = cal.getPositionX();
        var dt = lab(MNText.fmt(T.dateShort, T.monShort[dl.m - 1], dl.d), 16 * sc, NAVY); MNArt.fit(dt, 64 * sc * KH); dt.setPosition(cpx, my - 8 * sc * KH); add(dt, 7);
        if (dl.done) { var ck = MNArt.sprite('g_check', 38 * sc * KH); ck.setPosition(cpx + 32 * sc * KH, my - 26 * sc * KH); add(ck, 8); }
        var vd = MNArt.sprite('g_h4_vdiv', 0, l(63, 71) * KH); vd.setPosition(wide ? D(-127) : X(146, 146), Y(576.5, 713.5)); add(vd, 6);
        var fl = MNArt.sprite('g_flame', 0, l(62, 67) * KH); fl.setPosition(wide ? D(-90) : X(183, 184.8), my + 0.5 * KH); add(fl, 6);
        var sn = lab(String(dl.streak), l(34, 36.7), NAVY); sn.setPosition(wide ? D(-48) : X(224, 229), my - 2.5 * KH); add(sn, 6);
        // PLAY: nút xanh + chữ trắng viền tối như tờ (không còn ảnh chữ vàng g_tx_play)
        var pw = wide ? 150 * sc : l(183, 207), ph = l(57, 64);
        var pb = MNPopups._slice3('c_btn_green', pw * KH, ph * KH, 150);
        // anh 03/12 "ấn play nên vào gui today's case để user biết có gui đó": PLAY mở popup VỤ HÔM NAY (lịch + chuỗi), PLAY trong popup mới vào vụ
        btn(pb, wide ? D(178) : X(148.5, 145.5), wide ? my : Y(647.5, 804), function () { MNMeta.calendar(self, function () { self.playDaily(); }); });
        var tp = lab(T.hubPlay, l(27, 30), C.white, { font: 'round', outline: C.shadow }); MNArt.fit(tp, (pw - 34) * KH);
        tp.setPosition(pb.getContentSize().width / 2, pb.getContentSize().height / 2 + 2); pb.addChild(tp, 3);
        if (!wide) return;
        // giãn (hết sự kiện): chữ chuỗi + hàng 7 ô quà chuỗi ở tầng dưới (như lịch S2: qua bước = tick, bước kế = thở)
        var sl = lab(dl.streak ? MNText.fmt(T.streakN, dl.streak) : T.streak0, 17 * sc, NAVY, { w: 124 * sc * KH, align: 'center' });
        MNArt.fit(sl, 124 * sc * KH, 64 * sc * KH); sl.setPosition(D(42), my); add(sl, 6);
        var G = MNProgress.GIFTS, ICON = function (g) { return g.chest ? 'g_chest' : g.s ? 'c_sv_shield' : 'g_bulb'; }, gy = Y(647.5, 804);
        for (var k = 0; k < G.length; k++) {
            var gx = D(-195 + k * 65), hk = (k === 6 ? 46 : 38) * sc;
            var ic = MNArt.sprite(ICON(G[k]), 0, hk * KH); ic.setPosition(gx, gy); add(ic, 6);
            if (k < dl.giftStep) { var c2 = MNArt.sprite('g_check', 26 * sc * KH); c2.setPosition(gx + 14 * sc * KH, gy - 12 * sc * KH); add(c2, 7); }
            else if (k === dl.giftStep && !dl.done) MNUi.Fx.breathe(ic, 0.1, 1.2, 0.6, [ic.getScaleX(), ic.getScaleY()]);
        }
    };

    /** Không có pack vụ ngày: thẻ RƯƠNG SAO thay chỗ (cùng khung, cùng hàng; rương + sao n / 15, chạm = RƯƠNG SAO). */
    P._chestCard = function (add, btn, cx, w, wy, ck, wide) {
        var self = this, T = MNText.T, l = function (a, b) { return self._l(a, b); };
        var x = this._gx(cx[0], cx[1]), y = this.rowY, sc = l(1, 1.08), Y = function (a, b) { return self._gy(a, b, wy); };
        var fr = this._cardFrame(wide, l(w[0], w[1]) * KH, this.frH);
        btn(fr, x, this.frY, function () { MNMeta.chest(self, function () { self._hubRefresh(); }); });
        var tt = lab(T.chestTitle, l(20, 20.6), NAVY); MNArt.fit(tt, (wide ? 400 : 212) * KH); tt.setPosition(x, Y(505, 624.5)); add(tt, 6);
        var ru = MNArt.sprite('g_h4_rule', (wide ? l(440, 470) : l(211, 228)) * KH); ru.setPosition(x, Y(528.5, 654)); add(ru, 6);
        var my = Y(600, 752);
        var cs = MNArt.sprite('g_chest_big', 120 * sc * KH), cb0 = [cs.getScaleX(), cs.getScaleY()]; cs.setPosition(x - (wide ? 120 : 45) * sc * KH, my); add(cs, 6);
        var st = MNArt.sprite('c_star', 34 * sc * KH); st.setPosition(x + 40 * sc * KH, my); add(st, 6);
        var n = lab(ck.ready ? '!' : ck.have + '/' + ck.need, 22 * sc, NAVY); n.setPosition(x + (wide ? 100 : 82) * sc * KH, my); add(n, 6);
        if (ck.ready) MNUi.Fx.breathe(cs, 0.06, 1.0, 1.0, cb0);
    };

    /**
     * Thẻ SỰ KIỆN (tờ a2 284..551, long 286..553; cùng hàng thẻ): khung Codex 2 mảnh (split2) + cụm quà / thông / tuyết đứng trên các
     * lớp dải tuyết (lớp trước neo đáy lòng thẻ, lớp sau xếp lên tới chân cụm quà) + chữ, số vụ, tấm còn n ngày; xong = HOÀN THÀNH.
     */
    P._eventCard = function (add, btn, wy, ev) {
        var self = this, T = MNText.T, l = function (a, b) { return self._l(a, b); };
        var X = function (a, b) { return self._gx(a, b); }, Y = function (a, b) { return self._gy(a, b, wy); };
        var x = X(417.5, 419.5), y = this.frY, h = this.frH, gw = 267 * KH, s = gw / 699;
        var fr = split2('g_h4_xt', 'g_h4_xb', 699, gw, h);
        btn(fr, x, y, function () { if (typeof MNEvent !== 'undefined') MNEvent.open(self); else MNPopups.toast(self, T.evSoon); });
        // lòng thẻ: rộng 628 px ảnh (trời giữa 2 viền), đáy lòng = 43 px ảnh trên đáy thẻ
        var iw = 628 * s, ib = y - h / 2 + 43 * s;
        // cụm quà g_h4_xsc (704 x 381, Codex kit_b4j theo tỉ lệ tờ: hộp đỏ x 63..288 tâm (176, 227,5 px trên đáy ảnh), thông to 2 bên
        // chạm nắp, tuyết sâu, đáy dặc từ 26 px): hộp rộng 78 (a2) .. 82 (long) px tờ, tâm hộp (358, 599,5) .. (360, 741,5) như tờ;
        // phần thò ra ngoài lòng thẻ cắt bằng khung ảnh (thông mép phải khuất sau viền như tờ)
        var ks = l(78, 82) * KH / 226, bx = X(358, 360) - 176 * ks, sy = Y(599.5, 739) - 227.5 * ks;
        var iL = x - iw / 2, iR = x + iw / 2, cl = Math.max(0, (iL - bx) / ks), cr = Math.max(0, (bx + 704 * ks - iR) / ks);
        var sc = MNArt.sprite('g_h4_xsc'); sc.setTextureRect(cc.rect(cl, 0, 704 - cl - cr, 381)); sc.setScale(ks); sc.setAnchorPoint(0, 0);
        sc.setPosition(bx + cl * ks, sy); add(sc, 7);
        // dải tuyết g_h4_xbank (671 x 90 px, alpha hàng 4..86, mép trên lượn: thung sâu nhất hàng 37): lớp trước neo đáy lòng thẻ, đè
        // chân cụm quà; lớp sau (sau cụm quà) xếp từ chân cụm xuống, mỗi lớp lấp kín thung của lớp kế - không lộ trời giữa các lớp
        var kb = iw / 662;
        var bank = function (top, zz, flip) {          // top = đỉnh lượn (alpha hàng 4) trên stage
            var b = MNArt.sprite('g_h4_xbank'); b.setScale(flip ? -kb : kb, kb); b.setAnchorPoint(0.5, 1); b.setPosition(x, top + 4 * kb); add(b, zz);
        };
        var frontTop = ib + 82 * kb, frontV = frontTop - 33 * kb;
        var T1 = sy + 26 * ks + 30 * kb, k = 0;          // thung lớp sau đầu tiên nằm sau phần đặc của cụm quà (đáy mờ 26 px)
        if (sy + 26 * ks > frontV) {
            do { bank(T1, 6, k % 2 === 0); T1 -= 49 * kb; k++; } while (T1 + 49 * kb - 82 * kb > frontV && k < 6);
        }
        bank(frontTop, 8, false);
        // anh 02/12 "text christmas event hơi to đè lên viền nền": chữ nằm TRỌN trong dải đỏ của g_h4_xt (đo màu: dải đỏ giữa 2 chùm
        // nhựa ruồi x 175..555 / 729, dưới tuyết + viền vàng y 72, trên mép sóng y 212 px ảnh) - tâm dải, khối chữ <= 88 % rộng, 85 % cao
        var tt = lab(T.evXmas, l(19, 20), IVORY, { outline: C.shadow, align: 'center' }); MNArt.fit(tt, 380 * 0.88 * s, 140 * 0.85 * s);
        tt.setPosition(x, y + h / 2 - 142 * s); add(tt, 9);
        tt._band = [x, y + h / 2 - 142 * s, 380 * s, 140 * s];
        var done = ev.done >= ev.n;
        var cn = lab(Math.min(ev.done, ev.n) + ' / ' + ev.n, l(23.1, 25.5), INK); cn.setPosition(X(478, 480.5), Y(580.9, 720.3)); add(cn, 9);
        var px = X(473.5, 474), py = Y(639, 799.5);
        if (done) {
            var dn = MNArt.sprite('g_done', l(150, 165) * KH); dn.setPosition(px - 20 * KH, py); dn.setRotation(-6); add(dn, 10);
        } else {
            var pw = l(108, 122), ph = l(70, 78.8), pH = ph / 0.907, pW = pw + 14 * pH / 108;
            var pl = MNPopups._slice3('c_nq_plate', pW * KH, pH * KH, 40); pl.setPosition(px, py); add(pl, 9);
            var e1 = lab(T.evEndsA, l(13.2, 16), NAVY); MNArt.fit(e1, (pw - 18) * KH); e1.setPosition(px, Y(627.9, 788)); add(e1, 10);
            // dòng 2 có chữ thò xuống (VI "30 ngày"): nhỏ 0,82 + nhích lên - đuôi g / y không chạm viền đáy tấm
            var s2 = MNText.fmt(T.evEndsB, ev.left + 1), dsc = /[gjpqy]/.test(s2), c2 = l(21.6, 23) * (dsc ? 0.82 : 1);
            var e2 = lab(s2, c2, NAVY); MNArt.fit(e2, (pw - 24) * KH); e2.setPosition(px, Y(654.8, 818) + (dsc ? 0.3 * c2 * KH : 0)); add(e2, 10);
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
        var gr = MNPopups.pill('g_bar_gr', 277 * K2, 28 * K2); gr.setPosition(fx(306), by); this.fl.addChild(gr, 59);
        var pf = MNPopups.bar3('ld_fill', 273 * K2, 22 * K2);                  // ruột vàng kim như tờ, 3 đoạn: đầu bo không méo (07/12)
        pf.setPosition(fx(306), by + MNPopups.barFillY(28 * K2)); this.fl.addChild(pf, 60);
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
        // giữa MẶT viên nền (c_pill_time 50 px tờ) theo tâm chữ hoa (07/12: cũ +1 đv -> cao 2 đv)
        this.chestLb.setPosition(this._mx(118 * K2), this.TY - 250 * K2 + MNPopups.pillFaceY(50 * K2) - MNPopups.capDy('round', this.chestLb._fs * this.chestLb.getScaleY()));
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
