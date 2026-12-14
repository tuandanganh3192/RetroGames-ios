// FILE: src/jsGames/SweetDash/SDReady.js
/**
 * Màn READY (trước ván) của Gummy Rush (mã SweetDash) — 07/12 (anh: "giữ nhân vật bên PHẢI như sảnh, nhân vật di chuyển từ chỗ ở sảnh
 * sang chỗ mới có transition mượt, START to hơn; tiêu đề BOOSTS bé"): khuôn mockup Codex runner-work/rl-g/mock/mock_ready2.png (bố
 * cục mới; thẻ / tấm / nút giữ art + phong cách mockup g6 anh duyệt), toạ độ ĐO bằng script (px mockup 1536 x 1024, SDReady.M) — bố
 * cục SDHeroes.U.Lay2: khối TRÁI (khung BOOSTS, x1 life, START) neo trái, khối PHẢI (bục, hero, thú, ô kho báu, CHANGE) neo phải.
 * Mở từ sảnh (PLAY): cụm bục + hero + thú bắt đầu ĐÚNG chỗ + cỡ hero ở sảnh rồi lướt sang chỗ READY (SDReady.MOVE giây).
 *   - Phải: bục sọc + hero đang dùng + thú đang dùng (SDHeroes.Stage, dáng thật SDSkins) + ô kho báu đang đeo trước bục (chạm = màn
 *     TREASURES, BACK quay lại READY) + nút xanh CHANGE (màn HEROES, BACK quay lại READY).
 *   - Trái: khung kem + tấm tiêu đề "READY" + viên "BOOSTS" + 4 thẻ boost (HEAD START / BIG ENERGY / MAGNET START: chạm bật / tắt,
 *     giá SDData.BOOSTS; RANDOM BOOST: xem video -> SDMeta.rndBoost, 1 lần mỗi lần vào màn) + viên TOTAL (tổng giá đang chọn).
 *     Boost đã mua từ trước (SDSave ready, chưa dùng) hiện bật sẵn, viên "READY", không tính tiền.
 *   - Dưới: viên "x1 life" + nút vàng START: hết mạng -> popup hết mạng (ở lại READY); còn mạng -> mua các boost đang chọn
 *     (SDMeta.buyBoost) rồi vào ván (ctl.tryStart; SDPlay lấy boost bằng SDMeta.takeBoosts).
 *   Chọn thêm boost mà tổng giá vượt số xu -> mở SHOP tab COINS (BACK quay lại READY, giữ lựa chọn).
 * Dùng: SDReady.open(owner) (sảnh PLAY).
 */
var SDReady = SDScreen.extend({
    build: function () {
        var self = this, U = SDHeroes.U, M = SDReady.M, T = SDReady.T, P = this.P, i;
        SDUi.need('ui2'); SDUi.need('items');
        var L = this.L = new U.Lay2(this, M);
        this.sel = {};
        var keep = this.o.sel || {};
        for (i = 0; i < SDData.BOOSTS.length; i++) if (keep[SDData.BOOSTS[i].id] && !P.ready[SDData.BOOSTS[i].id]) this.sel[SDData.BOOSTS[i].id] = 1;
        this.rndGot = this.o.rndGot || null;
        // ---- trái: bục + hero + thú + ô kho báu + CHANGE
        // hero đứng TÂM CHÂN giữa mặt trên bục (anh 02/12); thú giữ gốc cũ M.feet (đã soát không lấn khung)
        var pf = SDHeroes.k2Face(L.XR(M.ped[0]), L.Y(M.ped[1]), L.s(M.ped[2]));
        this.stage = new SDHeroes.Stage(this, this.body, { x: pf.x, y: pf.y, stand: true, petX: L.XR(M.feet[0]), petY: L.Y(M.feet[1]),
            h: SDHeroes.stageH(L, M.heroH), petH: SDHeroes.petBaseH(L, M.heroH),
            ped: 'k2.pedestal', pedX: L.XR(M.ped[0]), pedY: L.Y(M.ped[1]), pedW: L.s(M.ped[2]), z: 2, petAt: M.petAt });
        this.stage.set(P.hero, P.pet);
        // màn hẹp (4:3): hero to theo nguồn nên thú bên vai phải có thể lố mép phải màn -> lùi CẢ khối phải (bục, hero, thú, ô, CHANGE)
        this.stageX = -this._rightOver();
        this.stage.node.setPositionX(this.stageX);
        this._slots();
        this.change = SDUi.kbtn(this, this.body, 'green', L.XR(M.change[0]) + this.stageX, L.Y(M.change[1]), { w: L.w(M.change[2]), h: L.h(M.change[3]),
            text: T.change, size: L.t(M.changeSz), z: 6 }, function () { SDHeroes.open(self, 'heroes'); });
        // ---- phải: khung + tấm READY kit4 (chữ + lấp lánh + chùm tia vẽ liền, mockup g6) + viên BOOSTS
        var pn = this.panel(L.X(M.panel[0]), L.Y(M.panel[1]), L.w(M.panel[2]), L.h(M.panel[3]), null);
        pn.plate = this._plate(pn, L, M);
        this.pn = pn;
        this.boostsP = SDUi.pillLabel(this.body, T.boosts, L.w(M.boostsP[2]), { h: L.h(M.boostsP[3]), size: L.t(M.boostsSz), z: 4 });
        this.boostsP.setPosition(L.X(M.boostsP[0]), L.Y(M.boostsP[1]));
        // ---- 4 thẻ boost
        this.cards = [];
        for (i = 0; i < 4; i++) this.cards.push(this._card(i));
        // ---- TOTAL + x1 life + START
        this.total = SDUi.hslice(this.body, 'pillCream', L.w(M.total[2]), { h: L.h(M.total[3]), z: 4 });
        this.total.setPosition(L.X(M.total[0]), L.Y(M.total[1]));
        var th = this.total.sdH;
        this.totIc = U.spr(this.total, 'ui.coin', 0, 0, { h: th * 0.78 }, 4);
        this.totLb = U.lab(this.total, '', L.t(M.totalSz), 0, th * 0.04, {}, 4);
        // màn hẹp: chữ giữ cỡ tối thiểu -> viên giãn cho vừa (icon + khe + chữ + lề 0,45 cao mỗi bên); mép phải cách START >= 6 đv
        var lh0 = L.h(M.life[3]), hc = SDUi.contentPx('k2.ic.heart');
        var lneed = hc.w * lh0 * 0.82 / hc.h + L.s(10) + U.textW(T.life, L.t(M.lifeSz)) + lh0 * 0.9;
        this.life = SDUi.hslice(this.body, 'pillCream', Math.max(L.w(M.life[2]), lneed), { h: lh0, z: 4 });
        this.life.setPosition(L.X(M.life[0]), L.Y(M.life[1]));
        var lh = this.life.sdH, lic = U.spr(this.life, 'k2.ic.heart', 0, 0, { h: lh * 0.82 }, 4);
        var llb = U.lab(this.life, T.life, L.t(M.lifeSz), 0, lh * 0.04, {}, 4);
        var lw = SDUi.contentPx('k2.ic.heart').w * lic.getScale(), gap = L.s(10), lx0 = -(lw + gap + llb.textW()) * 0.5;
        lic.setPositionX(lx0 + lw * 0.5);
        llb.setPositionX(lx0 + lw + gap + llb.textW() * 0.5);
        this.lifeLb = llb;
        // START (G3 08/12, anh: "nút start chưa giống"): art Codex vẽ lại ĐÚNG nút mockup mock_ready2 (viền sọc kẹo mảnh, mặt vàng chanh bóng,
        // chữ START nâu đỏ nổi vẽ liền) + quầng vàng ôm nút + 6 vạch tia hai bên (g3.startFx, cùng tỉ lệ px, lỗ giữa trùng tâm nút) thở nhẹ
        SDUi.need('g3k');
        // 09/12 (anh: "như game của họ khi đổi GUI thì PLAY và START cùng chỗ nhau, user hay bấm liên tục vào bàn luôn"): START đặt ĐÚNG
        // tâm nút PLAY ở sảnh (toạ độ màn lúc bấm, o.play), rộng = PLAY x START_K; không có (mở lại sau SHOP mà thiếu) thì theo mockup
        var pl = this.o.play, stW = pl && pl.w > 0 ? pl.w * SDReady.START_K : L.w(M.start[2]);
        var stP = pl ? this.body.convertToNodeSpace(cc.p(pl.x, pl.y)) : cc.p(L.X(M.start[0]), L.Y(M.start[1]));
        this.start = SDUi.btn(this, this.body, 'g3.start', stP.x, stP.y, { w: stW, z: 6, sound: 'start' }, function () { self._start(); });
        var ssp = this.start.sp, sfd = (SDKit.piece('g3_start_fx') || {}).d || [0, 0];
        ssp.sdW = stW; ssp.sdH = SDUi.contentPx('g3.start').h * ssp.sdK;
        this.start.bg = ssp;
        var sfx = SDArt.sprite('g3.startFx');
        sfx.setScale(ssp.sdK);
        sfx.setPosition(sfd[0] * ssp.sdK, sfd[1] * ssp.sdK);
        this.start.n.addChild(sfx, -1);
        this.start.fx = sfx;
        sfx.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 190), cc.fadeTo(0.55, 255))));
        // G4 08/12 (phiên chính: "so kĩ START với mockup"): mockup có QUẦNG vàng trắng RỘNG ôm cả viên (~35 px mockup) — art lượt F, lỗ
        // giữa trùng viên (GEN d), dưới lớp tia; thở cùng nhịp. Tia + viền sáng mảnh: g3.startFx (lượt E, khớp mockup)
        // quầng mềm lưu NỬA cỡ px trang (pack_g3) -> phóng x2
        var gfd = (SDKit.piece('g4_start_glow') || {}).d || [0, 0], sgl = SDArt.sprite('g4.startGlow');
        sgl.setScale(ssp.sdK * 2);
        sgl.setPosition(gfd[0] * ssp.sdK * 2, gfd[1] * ssp.sdK * 2);
        this.start.n.addChild(sgl, -2);
        this.start.glow = sgl;
        sgl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 215), cc.fadeTo(0.55, 255))));
        // START nhún 1,05 x mãi (dưới) -> chừa thêm nửa phần nở 5 %; G3: vạch tia trái của quầng START (mockup: nằm giữa viên x1 life và
        // nút) không bị viên che -> mép phải viên cách mép trái cụm tia >= 2 đv
        var fxHalf = (SDUi.contentPx('g3.startFx').w * 0.5 - sfd[0]) * ssp.sdK;
        var sL = this.start.n.getPositionX() - Math.max(this.start.bg.sdW * 0.5, fxHalf) * 1.05, lx = Math.min(L.X(M.life[0]), sL - 2 - this.life.sdW * 0.5);
        // màn hẹp + lề an toàn: viên chạm mép trái vùng an toàn (+ 8) -> đẩy cả viên + START sang phải phần thiếu
        var lack = this.S + 8 - (lx - this.life.sdW * 0.5);
        if (lack > 0) { lx += lack; this.start.n.setPositionX(this.start.n.getPositionX() + lack); }
        this.life.setPosition(lx, L.Y(M.life[1]));
        // CHANGE (trước: dưới bục, chỗ START giờ chiếm): hàng dưới, giữa mép phải viên x1 life và mép trái cụm START, ngang tâm viên
        if (pl) {
            var cL = lx + this.life.sdW * 0.5, cR = this.start.n.getPositionX() - Math.max(this.start.bg.sdW * 0.5, fxHalf) * 1.05;
            this.change.n.setPosition((cL + cR) * 0.5, L.Y(M.life[1]));
        }
        this._refresh();
        this.reopen = function (ctl) { return new SDReady(ctl, { sel: self.sel, rndGot: self.rndGot, play: self.o.play }); };
        var seq = [pn, this.boostsP];
        for (i = 0; i < 4; i++) seq.push(this.cards[i].n);
        seq.push(this.total, this.life, this.start.n, this.change.n);
        for (i = 0; i < this.slots.length; i++) seq.push(this.slots[i].n);
        this.reveal(seq, 0.06);
        if (!this._fromLobby(this.o.from)) this.stage.intro(0.25);
        // START nhún nhẹ mãi (repeatForever ngoài cùng) sau khi bung
        var sn = this.start.n;
        sn.runAction(cc.sequence(cc.delayTime(1.4), cc.callFunc(function () {
            var k = sn.getScale();
            sn.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, k * 1.05), cc.scaleTo(0.55, k))));
        })));
    },

    /**
     * Mở từ sảnh (o.from = { x, y: tâm chân hero TOẠ ĐỘ MÀN, h: cao hero màn } lúc bấm PLAY): cụm bục + hero + thú (stage.node) bắt đầu
     * sao cho chân hero trùng chỗ sảnh + cao hero bằng sảnh, rồi lướt (easeSineInOut, SDReady.MOVE giây) về chỗ READY — không ẩn / bung
     * lại hero. Trả true nếu có lướt.
     */
    _fromLobby: function (fr) {
        if (!fr || !(fr.h > 0)) return false;
        var st = this.stage, n = st.node, o = st.o, s = fr.h / o.h;
        if (!(s > 0.2 && s < 5)) return false;
        var lf = this.body.convertToNodeSpace(cc.p(fr.x, fr.y));
        n.setScale(s);
        n.setPosition(lf.x - s * o.x, lf.y - s * o.y);
        this.moveFrom = { x: n.getPositionX(), y: n.getPositionY(), s: s };
        n.runAction(cc.spawn(cc.moveTo(SDReady.MOVE, cc.p(this.stageX, 0)), cc.scaleTo(SDReady.MOVE, 1)).easing(cc.easeSineInOut()));
        return true;
    },

    /** Phần mép phải thú (khung đứng, hộp nội dung) lố quá mép phải vùng an toàn - 6 đv (đv, >= 0). */
    _rightOver: function () {
        var st = this.stage, p = st.pet;
        if (!st.petSkin || !p.getContentSize) return 0;
        var cs = p.getContentSize(), b = st.petF ? SDSkins.box(st.petF) : null, k = Math.abs(p.getScaleX ? p.getScaleX() : p.getScale());
        var right = st.petX + ((b ? b[2] : cs.width) - 0.5 * cs.width) * k;
        return Math.max(0, right - (this.W - this.S - 6));
    },

    /**
     * Tấm READY kit4 trong khung pn, tâm x viên đỏ trùng mockup. Mảnh Codex (viên đỏ 555 x 164 px, tỉ lệ 3,38) CAO hơn viên mockup
     * (449 x 114, tỉ lệ 3,94): rộng bằng mockup thì chạm thanh trên / viên BOOSTS -> cỡ theo CHIỀU CAO chỗ trống giữa thanh trên
     * và viên BOOSTS (M.plateBox: tâm x viên đỏ, tâm y + cao CẢ MẢNH, px mockup; viên đỏ ra 391 px = 87 % mockup).
     * Trả node (tâm mảnh) .sp, sdW x sdH = cả mảnh.
     */
    _plate: function (pn, L, M) {
        var R = M.plateBox, c = SDUi.contentPx('k4.plate.ready');
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        var k = L.h(R[2]) / c.h, sp = SDArt.sprite('k4.plate.ready');
        sp.setScale(k);
        node.addChild(sp, 0);
        node.sp = sp; node.sdW = c.w * k; node.sdH = c.h * k;
        node.setPosition(L.w(R[0] - M.panel[0]), L.h(M.panel[1] - R[1]));
        pn.addChild(node, 5);
        return node;
    },

    /**
     * Kho báu ĐANG ĐEO (ô mở: 2; ô 3 khi cấp >= SDData.SLOT3_LV) trước bục — CHỈ ô có kho báu (mockup g6 không có ô trống: 02/12
     * bỏ vòng trống khi chưa đeo gì). k món: 3 -> chỗ slot3X, 2 -> slotX, 1 -> giữa slotX. Chạm = màn TREASURES.
     */
    _slots: function () {
        var self = this, L = this.L, M = SDReady.M, U = SDHeroes.U, P = this.P, i;
        var n = (P.lv | 0) >= SDData.SLOT3_LV ? 3 : 2, eq = (P.tre && P.tre.eq) || [], ids = [];
        for (i = 0; i < n; i++) if (eq[i] && SDKit.A['k2.tre.' + eq[i]]) ids.push(eq[i]);
        var k = ids.length, xs = k === 3 ? M.slot3X : k === 2 ? M.slotX : [(M.slotX[0] + M.slotX[1]) * 0.5];
        var w = L.s(k === 3 ? M.slot3W : M.slotW);
        this.slots = [];
        for (i = 0; i < k; i++) {
            var b = SDUi.btn(this, this.body, 'k2.slot', L.XR(xs[i]) + this.stageX, L.Y(M.slotY), { w: w, z: 5, hitH: Math.max(w, 54), hitW: Math.max(w, 54) }, function () {
                self._treasures();
            });
            b.ic = U.spr(b.n, 'k2.tre.' + ids[i], 0, 0, { h: w * 0.66 }, 2);
            b.tre = ids[i];
            this.slots.push(b);
        }
    },

    _treasures: function () {
        var self = this, ctl = this.ctl;
        if (typeof SDTreasure === 'undefined') return;
        ctl._swap(function () {
            return new SDTreasure(ctl, { onBack: function () { ctl._swap(function () { return self.reopen(ctl); }, 'back'); } });
        }, 'treasures');
    },

    /** Thẻ boost i (0..2 = SDData.BOOSTS, 3 = RANDOM): khung kem (bật = viền xanh + dấu tích), icon, tên 2 dòng, dòng phụ, viên giá. */
    _card: function (i) {
        var self = this, L = this.L, M = SDReady.M, U = SDHeroes.U, T = SDReady.T;
        var cw = L.w(M.card[0]), ch = L.h(M.card[1]);
        var b = SDUi.btn(this, this.body, null, L.X(M.cardX[i]), L.Y(M.cardY), { w: cw, h: ch, z: 4 }, function () { self._tap(i); });
        var n = b.n, c = { b: b, n: n, i: i, id: i < 3 ? SDData.BOOSTS[i].id : 'random' };
        c.off = U.plain9(n, 'k2.boost.off', cw, ch, { z: 0, cap: 34 });
        c.on = U.plain9(n, 'k2.boost.on', cw + L.s(M.onPad), ch + L.s(M.onPad), { z: 0, cap: 40 });
        var ic = U.spr(n, T.icons[i], 0, ch * 0.5 - L.h(M.icY), { h: L.s(M.icH) }, 2);
        c.ic = ic;
        var nm = T.names[i].split('\n'), sz = L.t(M.nameSz);
        c.names = [];
        for (var j = 0; j < nm.length; j++) {
            var l = U.lab(n, nm[j], sz, 0, ch * 0.5 - L.h(M.nameY[j]), {}, 3);
            SDArt.fit(l, cw - L.s(16));
            c.names.push(l);
        }
        c.sub = null;
        if (i < 3) {
            // viên dòng phụ rộng theo chữ (chữ giữ >= MIN_TXT, không thu), tối đa bề ngang thẻ
            var st = T.subs[i](SDData.BOOSTS[i]), sh = L.h(M.sub[1]), ssz = L.t(M.subSz);
            var need = U.textW(st, ssz) + sh * 0.9 + 4, room = cw - L.s(10);
            if (need <= room) c.sub = SDUi.pillLabel(n, st, Math.max(L.w(M.sub[0]), need), { h: sh, size: ssz, z: 3 });
            else {
                // màn hẹp: chữ trơn (không viên) để giữ cỡ chữ đọc được
                c.sub = new cc.Node();
                c.sub.sdW = room; c.sub.sdH = sh;
                n.addChild(c.sub, 3);
                c.sub.lb = U.lab(c.sub, st, ssz, 0, 0, {}, 1);
            }
        }
        if (c.sub) c.sub.setPosition(0, ch * 0.5 - L.h(M.subY));
        c.check = U.spr(n, 'k2.ic.check', cw * 0.5 - L.s(M.ck[0]), ch * 0.5 - L.s(M.ck[1]), { h: L.s(M.ck[2]) }, 6);
        c.pill = null;
        return c;
    },

    /** Trạng thái thẻ + TOTAL theo lựa chọn / đã có. */
    _refresh: function () {
        var L = this.L, M = SDReady.M, U = SDHeroes.U, T = SDReady.T, P = this.P, i;
        for (i = 0; i < 4; i++) {
            var c = this.cards[i], id = c.id, have = i < 3 ? !!P.ready[id] : !!this.rndGot, on = have || (i < 3 && !!this.sel[id]);
            c.on.setVisible(on); c.off.setVisible(!on);
            c.check.setVisible(on);
            c.state = have ? 'have' : (on ? 'sel' : 'off');
            if (c.pill) c.pill.removeFromParent(true);
            var pw = L.w(M.price[0]), ph = L.h(M.price[1]);
            if (i < 3 && have) c.pill = U.tagPill(c.n, T.have, pw, ph, 'yellow', L.t(M.priceSz));
            else if (i < 3) c.pill = SDUi.pricePill(c.n, 'coin', SDData.BOOSTS[i].price, pw, { h: ph, size: L.t(M.priceSz), z: 5 });
            else if (this.rndGot) c.pill = U.tagPill(c.n, T.rndName[this.rndGot] || T.have, pw, ph, 'yellow', L.t(M.priceSz));
            else c.pill = SDUi.pricePill(c.n, 'video', T.free, pw, { h: ph, size: L.t(M.priceSz), z: 5 });
            c.pill.setPosition(0, L.h(M.card[1]) * 0.5 - L.h(M.priceY));
            if (i === 3) {
                var ok = !this.rndGot && SDReady.rndLeft(P);
                c.ic.setColor(ok || this.rndGot ? cc.color(255, 255, 255) : cc.color(150, 150, 150));
            }
        }
        var tot = this.totalCost();
        var s = T.total + '  ' + SDText.num(tot);
        this.totLb.setText(s);
        var th = this.total.sdH, iw = SDUi.contentPx('ui.coin').w * this.totIc.getScale(), gap = L.s(12), tw = this.totLb.textW();
        var x0 = -(iw + gap + tw) * 0.5;
        this.totIc.setPositionX(x0 + iw * 0.5);
        this.totLb.setPositionX(x0 + iw + gap + tw * 0.5);
        this.totLb.setTextColor(tot > this.P.coins ? [200, 20, 30] : SDUi.MAROON);
    },

    /** Tổng xu các boost đang chọn (chưa có). */
    totalCost: function () {
        var s = 0;
        for (var i = 0; i < SDData.BOOSTS.length; i++) if (this.sel[SDData.BOOSTS[i].id] && !this.P.ready[SDData.BOOSTS[i].id]) s += SDData.BOOSTS[i].price;
        return s;
    },

    _tap: function (i) {
        var self = this, P = this.P, U = SDHeroes.U, T = SDReady.T, c = this.cards[i];
        if (i === 3) {
            if (this.rndGot) { U.toast(this, T.rndName[this.rndGot], c.n); return; }
            if (!SDReady.rndLeft(P)) { U.toast(this, T.allSet, c.n); return; }
            SDAds.rewarded('sd_boost_random', function (ok) {
                if (self._leaving) return;
                if (!ok) { U.toast(self, SDText.T.noVideo, c.n); return; }
                var id = SDMeta.rndBoost(P);
                if (id === 'limit') return;
                self.rndGot = id;
                if (self.sel[id]) delete self.sel[id];
                SDSave.flush();
                SDSound.play('power');
                self._refresh();
                self._pop(c);
                U.toast(self, T.rndName[id], c.n);
            });
            return;
        }
        var id = c.id, B = SDData.BOOSTS[i];
        if (P.ready[id]) { U.toast(this, T.haveTip, c.n); return; }
        if (this.sel[id]) { delete this.sel[id]; SDSound.play('button'); this._refresh(); return; }
        // 07/12 (anh: "không đủ gold nên hiện popup, chọn đến shop hoặc thôi"): popup THIẾU XU (GO TO SHOP / NO THANKS), số còn thiếu
        if (this.totalCost() + B.price > P.coins) { this.lastTap = 'money'; SDTreasure.U.moneyPop(this, 'coin', this.totalCost() + B.price - (P.coins | 0)); return; }
        this.sel[id] = 1;
        this.lastTap = 'ok';
        SDSound.play('candy');
        this._refresh();
        this._pop(c);
    },

    /** Thẻ vừa bật: nhún + lấp lánh. */
    _pop: function (c) {
        var n = c.n, k = n.getScale();
        n.stopAllActions();
        n.setScale(k);
        n.runAction(cc.sequence(cc.scaleTo(0.08, k * 1.08), cc.scaleTo(0.16, k).easing(cc.easeBackOut())));
        SDHeroes.U.sparkle(this, n, 6, 50);
    },

    /** START: hết mạng -> popup hết mạng (ở lại READY); còn -> mua boost đang chọn -> vào ván. */
    _start: function () {
        var P = this.P, i;
        if (this._going) return;
        if (!SDMeta.lives(P).n) { this.ctl.livesPop(this, false); return; }
        if (this.totalCost() > P.coins) { SDHeroes.toShop(this, 'coins'); return; }
        var bought = [];
        for (i = 0; i < SDData.BOOSTS.length; i++) {
            var id = SDData.BOOSTS[i].id;
            if (this.sel[id] && SDMeta.buyBoost(P, id) === 'ok') bought.push(id);
        }
        this.bought = bought;
        this._going = true;
        SDSave.flush();
        this.ctl.tryStart(this);
    },

    onUpdate: function (dt) {
        this.stage.update(dt);
        SDHeroes.U.countStep(this, dt);
    }
});

/** Mở READY từ `owner` (sảnh PLAY): ghi chỗ + cỡ hero sảnh (toạ độ màn) để READY lướt hero từ đó sang chỗ mới. */
SDReady.open = function (owner) {
    var ctl = owner.ctl, fr = null;
    if (owner.stage && owner.skin && owner.g) {
        var w = owner.stage.convertToWorldSpace(cc.p(0, 0)), k = owner.stage.getScale ? owner.stage.getScale() : 1;
        fr = { x: w.x, y: w.y, h: owner.skin.lh * owner.g * k * (owner.heroK || 1) };
    }
    // chỗ + cỡ nút PLAY sảnh (toạ độ màn): START của READY nằm đúng đó
    var pl = null;
    if (owner.play && owner.play.n && owner.playW) {
        var pw = owner.play.n.getParent().convertToWorldSpace(owner.play.n.getPosition());
        pl = { x: pw.x, y: pw.y, w: owner.playW };
    }
    ctl._swap(function () { return new SDReady(ctl, { from: fr, play: pl }); }, 'ready');
};
SDReady.MOVE = 0.5;
SDReady.START_K = 1.06;   // START rộng hơn PLAY sảnh chút (cùng tâm) — vẫn trùng chỗ ngón tay       // giây lướt cụm hero từ chỗ sảnh sang chỗ READY
/** Còn boost ngẫu nhiên nhận được (SDData.RND_BOOSTS chưa có trong hồ sơ). */
SDReady.rndLeft = function (P) {
    for (var i = 0; i < SDData.RND_BOOSTS.length; i++) if (!P.ready[SDData.RND_BOOSTS[i]]) return true;
    return false;
};

SDReady.T = {
    ready: 'READY', boosts: 'BOOSTS', total: 'TOTAL', life: 'x1 life', start: 'START', change: 'CHANGE', free: 'FREE', have: 'READY',
    haveTip: 'Ready for your next run', allSet: 'All boosts ready',
    names: ['HEAD\nSTART', 'BIG\nENERGY', 'MAGNET\nSTART', 'RANDOM\nBOOST'],
    icons: ['k2.ic.rocket', 'k2.ic.heartBolt', 'k2.ic.magnet', 'k2.ic.giftQ'],
    subs: [function (b) { return 'Dash ' + b.m + ' m'; }, function (b) { return '+' + b.hp + ' energy'; }, function (b) { return 'Magnet ' + b.s + ' s'; }],
    rndName: { head: 'HEAD START', energy: 'BIG ENERGY', magnet: 'MAGNET', lucky: 'LUCKY +25%' }
};

// px mockup Codex mock_ready2 (1536 x 1024 = cả màn, 500 đv cao; đo 07/12 bằng script runner-work/rl-g/g1/trans.py + mặt nạ màu): [tâm x,
// tâm y, rộng, cao]; cỡ chữ = đv ở g = 1. Lay2: top / bot = mép trên tấm READY .. đáy START (khối dọc); khối trái X, khối phải XR.
SDReady.M = {
    sc: [0, 0, 1536, 1024], top: 110, bot: 988,
    // bục k2.pedestal: viền sọc 1024..1458 x 604..793 (tâm hình, rộng); thú neo gốc feet (= tâm mặt bục); heroH = trần cao hero (đv
    // 285 như bản g6: cỡ hero do nguồn + cỡ sảnh quyết, như cũ)
    feet: [1240, 678], heroH: 584, ped: [1241, 698.5, 434], petAt: [0.5, 0.9],
    // ô kho báu trên dải sọc trước bục (mockup: tâm 1165 / 1320, y 730, rộng 115); 3 ô giãn theo tỉ lệ cũ
    slotX: [1165, 1320], slot3X: [1122, 1241, 1360], slotY: 730, slotW: 115, slot3W: 106,
    change: [1244, 837.5, 274, 73], changeSz: 23.0,
    // khung = mép ngoài viền sọc 66..978 x 217,5..797; tấm READY: thân đỏ 321..742 x 118..234 -> cả mảnh kit4 (thân đỏ 17,4..136,6 trong
    // hộp 10,3..144,7 px art) cao 130,8, tâm 176,4
    panel: [522, 507.25, 912, 579.5], plateRed: [531.5, 176, 421, 116],
    plateBox: [531.5, 176.4, 130.8],
    // viên BOOSTS to hơn (anh: "tiêu đề BOOSTS bé"): viền 303..759 x 254..334, chữ ~1,38 x cũ
    boostsP: [531, 294, 456, 80], boostsSz: 38.5,
    cardX: [210, 420, 630, 839], cardY: 512, card: [195, 302], onPad: 12,
    icY: 65, icH: 100, nameY: [140, 172], nameSz: 20.5, sub: [150, 32], subY: 212, subSz: 14.2,
    price: [176, 46], priceY: 262, priceSz: 20.5, ck: [14, 10, 44],
    total: [524.5, 724.5, 465, 69], totalSz: 26,
    life: [220.5, 908.5, 249, 89], lifeSz: 26,
    // START to ~1,6 x (anh: "START to hơn"); G3 08/12 đo lại mép NGOÀI viền sọc 380..948 x 814..1004 (tâm 664, 909; chữ 483..856 x 862..948):
    // art g3.start rộng 568 (chữ / rộng nút = mockup 0,657)
    start: [664, 909, 568, 190], startSz: 62
};
