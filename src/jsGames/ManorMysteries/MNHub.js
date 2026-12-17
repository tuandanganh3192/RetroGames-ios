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
        return MNArt.label(str, capPx * KH / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, ow: o.ow, w: o.w, align: o.align });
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
        return this._buildHubB1();      // sảnh B1 (anh duyệt 13/12); sảnh cũ đã gỡ 14/12
    };

    /** Huy hiệu đỏ nhiệm vụ nhận được (góc trên phải nút NHIỆM VỤ). Gọi lại sau khi NHẬN trong popup nhiệm vụ (MNMeta.hud). */
    P._missBadge = function () {
        if (!this.hubN) return;
        var ms = MNProgress.missions(), nm = 0;
        for (var i = 0; i < ms.length; i++) if (ms[i].done && !ms[i].claimed) nm++;
        if (this.missBadge) { this.missBadge.removeFromParent(true); this.missBadge = null; }
        if (nm) {
            // anh 15/12 "số 2 trong icon tròn đỏ lơ lửng cạnh bóng đèn bên phải": toạ độ còn theo sảnh cũ (nút nhiệm vụ bên phải) -> gắn
            // VÀO nút NHIỆM VỤ (cột trái sảnh B1), góc trên phải vòng nút; nút bung / nảy thì huy hiệu theo
            var mb = this.missBtn && this.missBtn.node;
            if (!mb) return;
            var D = mb.getContentSize().width, bw = D * 0.36;
            var bd = new cc.Node(), bs = MNArt.sprite('b_badge2', bw), bl = lab(String(nm), bw * 0.5 / KH, C.white, { font: 'round', outline: cc.color(110, 10, 10), ow: 2 });
            MNArt.fit(bl, bw * 0.7);      // anh 15/12 "số trong icon đỏ to ra": chữ hoa cao 1/2 vòng (trước ~38 %), viền đỏ sẫm
            bl.setPositionY(-MNPopups.capDy('round', bl._fs * bl.getScaleY()));
            bd.addChild(bs); bd.addChild(bl);
            bd.setPosition(D * 0.88, D * 0.88);
            mb.addChild(bd, 5);
            MNUi.Fx.breathe(bd, 0.08, 1.1, 1.1);
            this.missBadge = bd;
        }
    };
    /** Cập nhật số / trạng thái sảnh (dựng lại khối dưới khi trạng thái đổi). */
    P._hubRefresh = function (intro) {
        return this._hubRefreshB1(intro);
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

    // ================================================================ SẢNH B1 (anh chọn 12/12, mockup lobbyB1r trái)
    // 13/12 lần 2 (anh: "ghép giống mockup là điều kiện kiên quyết, ở kích thước giống mockup thì phải 100 % giống"): KHUNG QUY CHIẾU =
    // cửa sổ màn trên mockup lobref.png (x 6..546, y 5..978 px, 540 x 973, tỉ lệ 0,555 ~ 9:16). S = min(W / 540, H / 973), khung căn
    // giữa ngang, NEO ĐÁY; mọi món đặt theo hộp đo trên lobref (lưới 20 px, grid_top / grid_bot) -> X(px), Y(py). Màn dài hơn: phần dư ở
    // trên (trời nối). Không quầng sáng sau nút (mockup không có).
    var LM = {
        logo: [180.5, 383.2, 66.5, 218.7],      // SIFT lb_logo trên lobref (74 điểm): tâm (281,9; 142,6), rộng 202,7
        // đo lại 13/12 (lưới 10 px x4, gLR.png): tâm vòng = đỉnh vòng + D/2; tấm tên = mép vàng ngoài
        side: { book: [88, 353], miss: [88, 482], chest: [465, 353.5], ev: [466, 482] }, D: 104,
        lab: { book: [88.5, 402, 113, 35.5], miss: [89, 531.6, 113, 35.8], chest: [466.5, 403.5, 112, 42], ev: [467.5, 532.5, 114, 43] },
        chestPlate: [465, 368, 68, 26],
        hale: { cx: 270.5, top: 280, w: 189.6 },      // SIFT lb_hale (72 điểm)
        card: { ev: [158, 656], day: [401, 656] }, CW: 233, CH: 158,
        evPic: [152, 629.7, 140, 66.7], dayPic: [417, 626, 130, 80], picCut: 666, dayTxt: [396, 636],      // tranh Codex vẽ lại theo mockup (đáy cắt thẳng, ngồi trên dải giấy)
        newTag: [216, 588, 88, 43], alert: [482, 592, 46],
        cardLab: [679, 701, 17.5],      // tâm nét dòng 1, dòng 2, cao nét
        chap: [278.5, 831, 507, 148], house: [140, 811, 116, 92], chT: [332, 801, 245, 33], chSub: [337, 837, 252, 15],
        dots: [132.5, 24.8, 870.2, 15], prog: [418, 870.2, 50, 12.5]      // tâm rãnh lb_chap2 = 76,5 % cao tranh (hàng 252..299 / 360), rãnh trong 19 px
    };
    MNLobby.LM = LM;
    MNLobby.b1Geo = function (W, H) {
        var S = Math.min(W / 540, H / 973), ox = (W - 540 * S) / 2;
        return { S: S, ox: ox, cx: W / 2, X: function (px) { return ox + (px - 6) * S; }, Y: function (py) { return (978 - py) * S; } };
    };
    /**
     * Màn dài hơn 9:16 (anh 15/12 "hiển thị đẹp và cân đối trên mọi kích thước"): khung bề ngang đã kín nên khối nút giữ cỡ như
     * mockup, phần cao dư E (đv màn) trước đây dồn hết thành dải trời trống giữa logo và cổng. t = E / (1/4 khung) (0 ở 16:9, ~0,9 ở
     * 20:9): logo to thêm tới 30 % và hạ xuống 35 % E (vào giữa dải trời). Hale GIỮ cỡ mockup (anh 15/12: phóng Hale che dinh thự).
     * Màn 16:9 / iPad (t = 0) giữ y hệt mockup.
     */
    MNLobby.b1Tall = function (W, H) {
        var g = MNLobby.b1Geo(W, H), E = Math.max(0, H - 973 * g.S);
        return { E: E, t: Math.min(1, E / (0.25 * 973 * g.S)) };
    };
    MNLobby.b1Logo = function (W, H, TY) {
        // logo giữ khoảng cách tới MÉP TRÊN như mockup (sát dưới HUD), không theo khung neo đáy: màn dài không để logo trôi giữa trời
        var g = MNLobby.b1Geo(W, H), b = LM.logo, cy = (b[2] + b[3]) / 2, tl = MNLobby.b1Tall(W, H), k = 1 + 0.3 * tl.t;
        return { x: g.X((b[0] + b[1]) / 2), y: (TY === undefined ? H : TY) - (cy - 5) * g.S - (b[3] - b[2]) * g.S * (k - 1) / 2 - tl.E * 0.35,
                 w: (b[1] - b[0]) * g.S * k, h: (b[3] - b[2]) * g.S * k };
    };

    P._buildHubB1 = function () {
        var self = this, T = MNText.T, G = MNLobby.b1Geo(this.W, this.H), S = G.S, X = G.X, Y = G.Y;
        this._b1 = G;
        var side = function (ico, key, label, cb) {
            var c = LM.side[key], lb = LM.lab[key], x = X(c[0]), y = Y(c[1]), D = LM.D * S;
            var n = new cc.Node();
            n.setContentSize(cc.size(D, D)); n.setAnchorPoint(0.5, 0.5); n.setCascadeOpacityEnabled(true);
            var d = MNArt.sprite('lb_rbtn', D); d.setPosition(D / 2, D / 2); n.addChild(d, 1);
            var ic = MNArt.sprite(ico, D * 0.74); ic.setPosition(D / 2, D / 2 + 2 * S); n.addChild(ic, 2);
            n.setPosition(x, y); n._bs = [1, 1]; self.hubN.addChild(n, 60);
            var b = { node: n, x: x, y: y, w: D, h: D, cb: cb, on: true, sound: 'button', grp: 'HUB' };
            self.btns.push(b);
            var lw = lb[2] * S, lh = lb[3] * S, pl = MNArt.sprite('lb_rlbl', lw, lh);
            pl.setPosition(X(lb[0]), Y(lb[1])); self.hubN.addChild(pl, 61);
            var t = lines2(self.hubN, label, 15, IVORY, X(lb[0]), Y(lb[1]), lw * 0.8, lh * 0.6, 62);
            MNUi.Fx.popIn(n, 0.45); MNUi.Fx.popIn(pl, 0.5); t.forEach(function (q) { MNUi.Fx.popIn(q, 0.5); });
            b.ico = ic; b.ring = d; b.plate = pl; b.lab = { setVisible: function (v) { t.forEach(function (q) { q.setVisible(v); }); } };
            b._lbStr = label;
            b.setLabel = function (str) {      // đổi chữ nhãn (nút sự kiện: WINTER EVENT <-> EVENT SOON)
                if (str === b._lbStr) return;
                b._lbStr = str;
                t.forEach(function (q) { q.removeFromParent(true); });
                t = lines2(self.hubN, str, 15, IVORY, X(lb[0]), Y(lb[1]), lw * 0.8, lh * 0.6, 62);
            };
            return b;
        };
        side('lb_i_book', 'book', T.hubBook, function () { MNBook.casebook(self); });
        this.missBtn = side('lb_i_miss', 'miss', T.hubMiss, function () { MNMeta.missions(self); });
        this.chestBtn = side('lb_i_chest', 'chest', br2(T.chestTitle), function () { MNMeta.chest(self, function () { self._hubRefresh(); }); });
        this.evBtn = side('lb_i_wreath', 'ev', br2(T.hubEvent), function () {
            if (!MNProgress.event()) { MNPopups.toast(self, MNText.T.evNext); return; }      // ngoài mùa sự kiện: nút "sắp có"
            if (typeof MNEvent !== 'undefined') MNEvent.open(self); else MNPopups.toast(self, T.evSoon);
        });
        // icon riêng lúc chưa có sự kiện (anh 16/12: phong bì niêm sáp kính lúp + đồng hồ cát, Codex vẽ) - cùng chỗ / cỡ icon vòng hoa
        (function (b) {
            var n0 = b.ico.getParent(), ic2 = MNArt.sprite('lb_i_evsoon', n0.getContentSize().width * 0.7);
            ic2.setPosition(b.ico.getPosition()); ic2.setVisible(false); n0.addChild(ic2, 2); b.ico2 = ic2;
        })(this.evBtn);
        this.missBadge = null;
        var rn = this.hud.lv;
        this.rankBtn = { node: rn, x: rn._x, y: rn._y, w: MNLobby.HUD.PW + 16, h: Math.max(110, MNLobby.HUD.PH), cb: function () { MNBook.profile(self); }, on: true, sound: 'button', grp: 'HUB' };
        this.btns.push(this.rankBtn);
        this.hubLow = new cc.Node();
        this.hubN.addChild(this.hubLow, 50);
        this._hubRefresh(true);
    };

    P._hubRefreshB1 = function (intro) {
        var self = this, T = MNText.T, G = this._b1, S = G.S, X = G.X, Y = G.Y;
        this._coinSet();
        if (typeof MNEvent !== 'undefined' && MNEvent.reopen) { MNEvent.reopen = false; this.st.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { MNEvent.open(self); }))); }
        this._missBadge();
        var dl = MNProgress.daily(), hasDay = MNLevels.count('daily/' + dl.pack) >= dl.idx, ev = MNProgress.event(), ch = MNProgress.curChapter();
        var chD = MNProgress.chapter(ch), ck = MNProgress.chest(), nFr = MNStory.frags().length, evNew = nFr > 0 && !MNStory.flag('evSeen');
        var key = [MNText.lang(), hasDay, dl.done, dl.d, ev ? ev.done + '/' + ev.n : '-', ch, chD.done, ck.have, ck.ready, nFr, evNew].join('|');
        if (key === this._hubKey) return;
        this._hubKey = key;
        var lo = this.hubLow;
        this.chapIco = null; this.dayCard = null;
        lo.removeAllChildren(true);
        this.btns = this.btns.filter(function (b) { return b.grp !== 'LOW'; });
        var add = function (n, z) { lo.addChild(n, z || 1); if (intro) MNUi.Fx.popIn(n, 0.55); return n; };
        var btn = function (node, x, y, cb) {
            node.setPosition(x, y);
            node._bs = [node.getScaleX(), node.getScaleY()];
            var b = { node: node, x: x, y: y, w: MNArt.w(node), h: MNArt.h(node), cb: cb, on: self.mode === 'hub', sound: 'button', grp: 'LOW' };
            add(node, 5);
            self.btns.push(b);
            return b;
        };
        var art = function (name, bx, z, par) {      // ảnh kéo đúng hộp đo [cx, cy, w, h] (px mockup)
            var sp = MNArt.sprite(name, bx[2] * S, bx[3] * S); sp.setPosition(X(bx[0]), Y(bx[1])); (par || lo).addChild(sp, z || 6); return sp;
        };
        // tấm đỏ n/15 dưới icon rương (mockup)
        if (this._chestBadge) this._chestBadge.removeFromParent(true);
        var cp = LM.chestPlate, cbd = new cc.Node();
        var bp = MNArt.sprite(MNArt.has('lb_cplate') ? 'lb_cplate' : 'st2_badge', cp[2] * S, cp[3] * S); cbd.addChild(bp);
        var cn = lab(Math.min(ck.have, 15) + '/15', 13, C.white, { outline: C.shadow }); MNArt.fit(cn, cp[2] * S * 0.82, cp[3] * S * 0.8);
        cn.setPositionY(-MNPopups.capDy('black', cn._fs * cn.getScaleY())); cbd.addChild(cn);
        cbd.setPosition(X(cp[0]), Y(cp[1])); this.hubN.addChild(cbd, 63);
        this._chestBadge = cbd;
        if (ck.ready) MNUi.Fx.breathe(this.chestBtn.node, 0.06, 1.1, 0);
        // anh 15/12 "không thấy btn giáng sinh - nhìn mất cân đối": ngoài mùa sự kiện nút KHÔNG ẩn (cột phải còn 1 nút, lệch cột trái 2
        // nút) mà chuyển trạng thái "sắp có": icon riêng lb_i_evsoon thay vòng hoa (anh 16/12, bỏ kiểu nhuộm xám), nhãn EVENT SOON,
        // chạm = báo sự kiện mới sắp ra mắt
        var eb = this.evBtn;
        eb.node.setVisible(true); eb.on = this.mode === 'hub';
        eb.plate.setVisible(true); eb.lab.setVisible(true);
        eb.ico.setVisible(!!ev); eb.ico2.setVisible(!ev);
        eb.setLabel(br2(ev ? T.hubEvent : T.hubEvSoon));
        eb._soon = !ev;
        // ---- 2 thẻ: khung + tranh + nhãn 2 dòng trên dải giấy, đúng hộp mockup
        var card = function (key, pic, picBox, title, cb) {
            var c = LM.card[key], W = LM.CW * S, H = LM.CH * S, n = new cc.Node();
            n.setContentSize(cc.size(W, H)); n.setAnchorPoint(0.5, 0.5); n.setCascadeOpacityEnabled(true);
            var fr = MNArt.sprite('lb_card2', W, H * 1.05); fr.setPosition(W / 2, H / 2 + 2 * S); n.addChild(fr, 1);      // viền vàng của tranh hụt 7 % cao so với hộp đo (mép trên / dưới)
            var pc = MNArt.sprite(pic, picBox[2] * S, picBox[3] * S);
            var ptop = picBox[1] - picBox[3] / 2, fv = (LM.picCut - ptop) / picBox[3];
            if (fv < 1) { var tr = pc.getContentSize(); pc.setTextureRect(cc.rect(0, 0, tr.width, tr.height * fv)); }      // xén đáy tranh ở mép trên dải giấy
            pc.setAnchorPoint(0.5, 1);
            pc.setPosition(W / 2 + (picBox[0] - c[0]) * S, H / 2 - (ptop - c[1]) * S); n.addChild(pc, 2);
            var ls = br2(title).split('\n'), cl = LM.cardLab;
            var qs = ls.map(function (s1) { return lab(s1, cl[2] / S * S, NAVY); }), k = 1;
            qs.forEach(function (q) { k = Math.min(k, W * 0.78 / MNArt.w(q), cl[2] * S / (q._fs * 0.74 * q.getScaleY())); });
            qs.forEach(function (q, i) {
                q.setScale(q.getScaleX() * k, q.getScaleY() * k);
                var py = ls.length > 1 ? cl[i] : (cl[0] + cl[1]) / 2;
                q.setPosition(W / 2, H / 2 - (py - c[1]) * S - MNPopups.capDy('black', q._fs * q.getScaleY())); n.addChild(q, 3);
            });
            var b = btn(n, X(c[0]), Y(c[1]), cb);
            b.pic = pc;
            return b;
        };
        var ST = MNStory.T();
        this.boardCard = card('ev', 'lb_i_ev', LM.evPic, plain2(ST.boardTitle), function () { MNStory.flag('evSeen', 1); self._hubKey = null; MNStoryUI.evidence(self, { from: self.boardCard && self.boardCard.node, after: function () { self._hubRefresh(); } }); });
        if (!hasDay) { this.boardCard.node.setPositionX(G.cx); this.boardCard.x = G.cx; }
        // anh 15/12 "text MỚI không gắn vào nút: về sảnh thấy đứng một mình rồi nút mới hiện": nhãn MỚI / chấm báo là CON của thẻ
        // (bung, lắc, mờ cùng thẻ). onto = đổi toạ độ màn -> toạ độ trong thẻ
        var onto = function (cd, nd, z) {
            var cn = cd.node, cs = cn.getContentSize(), bs = cn._bs || [1, 1], sx = bs[0] || 1, sy = bs[1] || 1;      // cỡ GỐC (thẻ đang bung: scale ~0)
            nd.setPosition((nd.getPositionX() - cn.getPositionX()) / sx + cs.width / 2, (nd.getPositionY() - cn.getPositionY()) / sy + cs.height / 2);
            if (nd.getParent()) nd.removeFromParent(false);
            cn.addChild(nd, z);
            return nd;
        };
        if (evNew) {
            var nt0 = LM.newTag, nw = MNArt.sprite('lb_new', nt0[2] * S, nt0[3] * S);
            nw.setPosition(X(nt0[0]) + (hasDay ? 0 : G.cx - X(LM.card.ev[0])), Y(nt0[1]));
            var nt = lab(T.newTag, 13, C.white, { outline: C.shadow }); MNArt.fit(nt, nt0[2] * S * 0.62, nt0[3] * S * 0.5);
            // anh 15/12 "chữ hơi thấp, chưa vào giữa vùng trống ruy băng": mặt đỏ lb_new (475 x 214) đo tại cột giữa y 29..131 -> tâm cao hơn
            // tâm ảnh 27 px = 12,6 % cao; ngang tâm 239 / 475 (~ tâm ảnh)
            nt.setPosition(nw.getPositionX() + nt0[2] * S * 1.5 / 475, nw.getPositionY() + nt0[3] * S * 27 / 214 - MNPopups.capDy('black', nt._fs * nt.getScaleY()));
            onto(this.boardCard, nw, 9); onto(this.boardCard, nt, 10);
        }
        if (hasDay) {
            var dc = this.dayCard = card('day', 'lb_i_cal', LM.dayPic, T.dailyTitle, function () { MNMeta.calendar(self, function () { self.playDaily(); }); });
            var dn = lab(MNText.fmt(T.dayNo, dl.d), 22, C.burgundy); MNArt.fit(dn, 58 * S, 19 * S / 0.74);      // mockup: chữ serif đậm đỏ sẫm, nghiêng nhẹ
            // anh 15/12: chữ theo dòng kẻ tờ lịch lb_i_cal (đo: kẻ ngang chúc xuống phải 4 px / 190 px = 1,2-1,4°)
            dn.setRotation(1.3); dn.setPosition(X(LM.dayTxt[0]), Y(LM.dayTxt[1]) - MNPopups.capDy('black', dn._fs * dn.getScaleY())); onto(dc, dn, 8);
            if (!dl.done) { var al = MNArt.sprite('lb_alert', LM.alert[2] * S, LM.alert[2] * S); al.setPosition(X(LM.alert[0]), Y(LM.alert[1])); onto(dc, al, 9); MNUi.Fx.breathe(al, 0.1, 1.1, 0.5); }
        }
        this.rowY = Y(LM.card.ev[1]); this.rowH = LM.CH * S; this.frY = this.rowY; this.frH = this.rowH;
        // ---- nút CHAPTERS (mockup R1): khung + toà + CHAPTERS + tên chương + 10 chấm + d/10 - KHÔNG quầng sáng (mockup không có)
        var cb0 = LM.chap, W = cb0[2] * S, H = cb0[3] * S, gb = new cc.Node();
        gb.setContentSize(cc.size(W, H)); gb.setAnchorPoint(0.5, 0.5); gb.setCascadeOpacityEnabled(true);
        var bg = MNArt.sprite('lb_chap2', W, H); bg.setPosition(W / 2, H / 2); gb.addChild(bg, 1);
        this.chapBtn = btn(gb, X(cb0[0]), Y(cb0[1]), function () { MNChapter.open(self); });
        var L = function (px) { return W / 2 + (px - cb0[0]) * S; }, T2 = function (py) { return H / 2 - (py - cb0[1]) * S; };
        // anh 15/12 "icon nhà ở nút chương chưa theo chương hiện tại": toà của chương đang chơi (g_bN, cùng ảnh trên bản đồ - toà bay về
        // khớp icon), vừa khung icon mockup (116 x 92) giữ tỉ lệ, đáy toà ngồi đáy khung
        var hs = LM.house, hn0 = 'g_b' + (((ch - 1) % 15) + 1), ic = MNArt.sprite(hn0), ics = ic.getContentSize(), ik = Math.min(hs[2] * S / ics.width, hs[3] * S / ics.height);
        ic.setScale(ik); ic.setPosition(L(hs[0]), T2(hs[1]) - (hs[3] * S - ics.height * ik) / 2); gb.addChild(ic, 3);
        this.chapIco = ic;
        var t1 = LM.chT, ft = lab(T.chaptersSub, t1[3], IVORY, { outline: C.shadow, ow: 2.4 });      // anh 13/12: viền CHAPTERS dày hơn
        ft.setScale(ft.getScaleX() * Math.min(t1[3] * S / (ft._fs * 0.74 * ft.getScaleY()), t1[2] * S / MNArt.w(ft)));
        ft.setPosition(L(t1[0]), T2(t1[1]) - MNPopups.capDy('black', ft._fs * ft.getScaleY())); gb.addChild(ft, 3);
        var t2 = LM.chSub, sub = lab(MNText.fmt(T.chapterTit, ch, MNChapter.chName(ch)), t2[3], IVORY, { outline: C.shadow });
        sub.setScale(sub.getScaleX() * Math.min(t2[3] * S / (sub._fs * 0.74 * sub.getScaleY()), t2[2] * S / MNArt.w(sub)));
        sub.setPosition(L(t2[0]), T2(t2[1]) - MNPopups.capDy('black', sub._fs * sub.getScaleY())); gb.addChild(sub, 3);
        var dt0 = LM.dots;
        for (var k = 0; k < chD.n; k++) {
            var on = k < chD.done, dnm = on ? (MNArt.has('lb_dot_g') ? 'lb_dot_g' : 'dot_on') : (MNArt.has('lb_dot_e') ? 'lb_dot_e' : 'dot_off');
            var dt = MNArt.sprite(dnm, dt0[3] * S * (on ? 1.2 : 1.0));
            dt.setPosition(L(dt0[0] + k * dt0[1]), T2(dt0[2])); gb.addChild(dt, 3);
        }
        var pg = LM.prog, pn = lab(chD.done + '/' + chD.n, pg[3], IVORY, { outline: C.shadow });
        pn.setScale(pn.getScaleX() * Math.min(pg[3] * S / (pn._fs * 0.74 * pn.getScaleY()), pg[2] * S / MNArt.w(pn)));
        pn.setPosition(L(pg[0]), T2(pg[1]) - MNPopups.capDy('black', pn._fs * pn.getScaleY())); gb.addChild(pn, 3);
        if (intro) MNUi.Fx.breathe(gb, 0.03, 1.6, 1.6, [1, 1]);
        this.chapPlate = { plate: bg, label: sub };
        this._cg = { by: Y(cb0[1]), h: H, top: H / 2, pdy: 0 };
    };
    function plain2(s) { return String(s).replace(/\*/g, ''); }
    /**
     * Nhãn 1-2 dòng (anh 13/12 "text 2 dòng cách nhau xa quá nên tràn ra ngoài slot"): mỗi dòng một nhãn, cùng cỡ vừa w, tổng 2 nét +
     * khe 0,4 nét vừa h; tâm khối nét = (x, cy). Trả mảng nhãn.
     */
    function lines2(par, str, cap, col, x, cy, w, h, z) {
        var ls = String(str).split('\n'), qs = ls.map(function (s1) { return lab(s1, cap, col, { outline: col === IVORY ? C.shadow : undefined }); }), k = 1;
        qs.forEach(function (q) { k = Math.min(k, w / MNArt.w(q)); });
        var c0 = qs[0]._fs * 0.74 * qs[0].getScaleY(), n = ls.length;
        k = Math.min(k, h / (c0 * (n + 0.2 * (n - 1))));
        var c = c0 * k, step = c * 1.2;      // mockup: STAR / CHEST cách dòng 1,2 cao nét
        qs.forEach(function (q, i) {
            q.setScale(q.getScaleX() * k, q.getScaleY() * k);
            var yy = cy + ((n - 1) / 2 - i) * step;
            q.setPosition(x, yy - MNPopups.capDy('black', q._fs * q.getScaleY()));
            par.addChild(q, z);
        });
        return qs;
    }
    /** Nhãn 2 dòng như mockup (STAR / CHEST, EVIDENCE / BOARD): ngắt ở dấu cách đầu (tiếng Việt: sau từ đầu). */
    function br2(s) { s = String(s); var i = s.indexOf(' '); return i > 0 ? s.slice(0, i) + '\n' + s.slice(i + 1) : s; }
})();
