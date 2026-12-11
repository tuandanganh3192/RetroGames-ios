// FILE: src/jsGames/SweetDash/SDTreasure.js
/**
 * Màn TREASURES của Gummy Rush (mã SweetDash) — khuôn mockup runner-work/mock2/g3_treasures.png anh duyệt; toạ độ ĐO bằng script
 * (runner-work/phaseB/S2/measure_s2.py -> bảng SDTreasure.M, px mockup 1536 x 1024, màn mockup x 6..1531 y 55..997).
 *   - Trái: khung kem viền sọc + tấm tiêu đề "TREASURES"; viên "EQUIPPED" + 2 ô đeo tròn (ô 3 khoá tới cấp SDData.SLOT3_LV:
 *     "Lv.10"; món + tấm 5 sao); viên "INVENTORY n/16" + lưới 2 x 5 ô theo mockup m1_treasures anh duyệt 03/12 (khung kit7 bóng
 *     màu ĐỘ HIẾM bạc / lam / tím / vàng cầu vồng + lòng chuyển sắc, icon kho báu, TẤM SAO đỏ cherry 5 sao ở đáy ô — bỏ chữ Lv.)
 *     — có hơn 10 món thì viên trang "1/2" lật trang; viên chú thích "Tên - hiệu ứng" (SDData.treVal theo sao).
 *   - Phải: máy bốc kho báu trên bục (kit k_machine đóng / mở), nút vàng "DRAW TREASURE" (30 ngọc; có vé quà ngày thì dùng vé
 *     trước — icon rương bí ẩn x số vé), nút xanh "FREE DRAW" (video, mỗi 3 h; chưa tới giờ = nút xám) + viên "Ready in ...".
 *   - Chạm thẻ / ô đeo: popup chi tiết (độ hiếm, 5 sao, bản trùng tới sao sau, hiệu ứng hiện tại + sao sau) + EQUIP / REMOVE; đeo
 *     khi 3 ô đầy (hoặc 2 ô) thì chọn ô: các ô nhún, chạm ô = đeo vào đó (SDMeta.equip).
 *   - Bốc (mockup m2_draw anh duyệt 03/12, ~2,4 s — SDTreasure.ANIM): màn tối, máy kéo ra giữa to 1,3x, lắc + vệt sáng khe nắp
 *     + hạt bay, bật nắp + cột sáng màu độ hiếm + kẹo bung, chớp trắng, món bay lên theo cột sáng (xoay nhẹ, to dần, tia sáng xoay
 *     sau — hiếm hơn nhiều lớp tia, huyền thoại rung màn), rồi bay vào thẻ popup kết quả (MỚI / LÊN SAO: sao hiện lần lượt, sao
 *     mới bung / ĐỦ 5 SAO: đổi xu đếm số, xu bay lên thanh trên).
 * Dùng chung cho màn S2 (SDShop / SDMissions): SDTreasure.U (Lay = đổi px mockup -> đv theo cỡ màn, plain9 = khung kem TRƠN 9
 * mảnh, fly = xu / ngọc bay lên thanh trên + đếm số, rewardPop, moneyPop, toast, video). SDTreasure.open(ctl).
 */
var SDTreasure = SDScreen.extend({
    build: function () {
        var self = this, M = SDTreasure.M, U = SDTreasure.U;
        SDUi.need('ui2'); SDUi.need('items'); SDUi.need('tre'); SDUi.need('g1k');
        var L = this.L = new U.Lay(this, M.screen, { w: M.needW, top: M.top, bot: M.bot });
        var k = L.k, g = L.g;
        this.tx = function (s) { return Math.max(SDLobby.MIN_TXT, s * g); };
        this.reg = []; this.txts = [];
        this.page = 0;
        var own0 = SDTreasure.owned(this.P);
        this.sel = own0.length ? own0[0].id : null;          // như mockup: thẻ đầu sáng viền + chú thích tên - hiệu ứng
        // ---- khung trái (neo trái như mockup), khối máy giữa phần còn lại bên phải
        var xl = function (px) { return self.S + (px - M.screen[0]) * k; };
        this.xl = xl;
        var pnR = xl(M.panel[0] + M.panel[2] * 0.5), mid = (pnR + self.W - self.S) * 0.5, mMid = (M.panel[0] + M.panel[2] * 0.5 + M.screen[2]) * 0.5;
        var xr = function (px) { return mid + (px - mMid) * k; };
        this.xr = xr;
        var pn = this.panel(xl(M.panel[0]), L.y(M.panel[1]), M.panel[2] * k, M.panel[3] * k, SDTreasure.T.title,
            { plateW: M.plate[2] * k, plateH: M.plate[3] * k, plateY: (M.plate[1] - (M.panel[1] - M.panel[3] * 0.5)) * k,
              size: this.tx(M.titleSz), crown: SDScreen.crownOf(M, k) });
        this.pn = pn;
        this._reg('khung', pn, pn.sdW, pn.sdH, 'body');
        this._reg('tam tieu de', pn.plate, pn.plate.sdW, pn.plate.sdH, 'top');
        // ---- EQUIPPED + 3 ô
        var eq = U.pill(this.body, SDTreasure.T.equipped, M.eqPill[2] * k, { h: M.eqPill[3] * k, size: this.tx(M.eqSz), z: 3 });
        eq.setPosition(xl(M.eqPill[0]), L.y(M.eqPill[1]));
        this._reg('vien EQUIPPED', eq, eq.sdW, eq.sdH, 'panel');
        this._txt('EQUIPPED', eq.lb, eq);
        this.slots = [];
        this.starH = U.starSize(M.tile[0] * k);             // một cỡ sao cho lưới thẻ + ô đeo
        var sd = Math.min(M.slotD * k * 0.96, SDKit.A['k2.slot'].w);          // không phóng quá cỡ kit (100 đv); hở viên EQUIPPED
        for (var i = 0; i < 3; i++) this.slots.push(this._slot(i, xl(M.slots[i][0]), L.y(M.slots[i][1]), sd));
        // ---- INVENTORY: nền kem sáng TRƠN + viên nhãn + viên trang + lưới thẻ
        var zone = U.plain9(this.body, 'k2.day.big', M.invZone[2] * k, M.invZone[3] * k, { z: 2 });
        zone.setPosition(xl(M.invZone[0]), L.y(M.invZone[1]));
        var inv = U.pill(this.body, SDTreasure.T.inventory + ' 16/16', M.invPill[2] * k, { h: M.invPill[3] * k, size: this.tx(M.invSz), z: 4 });
        inv.setPosition(xl(M.invPill[0]), L.y(M.invPill[1]));
        this.inv = inv;
        this._reg('vien INVENTORY', inv, inv.sdW, inv.sdH, 'panel');
        this._txt('INVENTORY', inv.lb, inv);
        // viên trang (hiện khi > 10 món): cạnh phải viên INVENTORY
        var pw = M.pagePill[2] * k, ph = M.invPill[3] * k * 0.8;
        this.pageBtn = SDUi.btn(this, this.body, null, xl(M.pagePill[0]), L.y(M.invPill[1]), { w: pw, h: ph, hitW: Math.max(pw, 60), hitH: 60, z: 5 }, function () {
            if (self._busy) return;
            self.page = 1 - self.page;
            self._refresh();
        });
        this.pagePill = U.pill(this.pageBtn.n, '2/2', pw, { h: ph, size: this.tx(M.pageSz), z: 1 });
        this.cells = [];
        var tw = M.tile[0] * k, th = M.tile[1] * k;
        for (i = 0; i < 10; i++) this.cells.push(this._cell(i, xl(M.cols[i % 5]), L.y(M.rows[Math.floor(i / 5)]), tw, th));
        var info = SDUi.row(this.body, M.info[2] * k, { h: M.info[3] * k, z: 4 });
        info.setPosition(xl(M.info[0]), L.y(M.info[1]));
        this.info = info;
        this.infoLb = U.lab(info, '', this.tx(M.infoSz), 0, info.sdH * 0.04, {}, 3);
        this._reg('vien chu thich', info, info.sdW, info.sdH, 'panel');
        // ---- máy + bục + nút
        var pd = U.spr(this.body, 'k2.pedestal', xr(M.pedestal[0]), L.y(M.pedestal[1]), { w: M.pedestal[2] * k }, 2);
        this.ped = pd;
        this._reg('buc', pd, M.pedestal[2] * k, M.pedestal[3] * k, 'right');
        this.mcK = M.machine[3] * k / SDUi.contentPx('k2.mc.open').h;
        this.mcX = xr(M.machine[0]); this.mcY = L.y(M.machine[1] + M.machine[3] * 0.5);
        var glow = U.spr(this.body, 'fx.rays', this.mcX, this.mcY + M.machine[3] * k * 0.45, { h: M.machine[3] * k * 1.05 }, 1);
        glow.setOpacity(120);
        glow.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
        this.rays = glow;
        this.mcOpen = this._mc('k2.mc.open');
        this.mcShut = this._mc('k2.mc.closed');
        this.mcShut.setVisible(false);
        this._reg('may', this.mcOpen, SDUi.contentPx('k2.mc.open').w * this.mcK, M.machine[3] * k, 'right', 0);
        // DRAW TREASURE (vàng, 2 dòng: chữ + ngọc 30 / vé)
        var dw = M.draw[2] * k, dh = M.draw[3] * k;
        this.drawBtn = SDUi.kbtn(this, this.body, 'yellow', xr(M.draw[0]), L.y(M.draw[1]), { w: dw, h: dh, text: SDTreasure.T.draw,
            size: this.tx(M.drawSz), tx: (M.drawT[0] - M.draw[0]) * k, ty: (M.draw[1] - M.drawT[1]) * k, z: 6 }, function () { self._draw(false); });
        this.drawIc = U.spr(this.drawBtn.n, 'k2.ic.gem', (M.drawIc[0] - M.draw[0]) * k, (M.draw[1] - M.drawIc[1]) * k, { h: M.drawIc[3] * k }, 4);
        this.drawTk = U.spr(this.drawBtn.n, 'k2.ic.chestQ', (M.drawIc[0] - M.draw[0]) * k, (M.draw[1] - M.drawIc[1]) * k, { h: M.drawIc[3] * k * 1.1 }, 4);
        this.drawN = U.lab(this.drawBtn.n, String(SDData.DRAW_GEMS), this.tx(M.drawNSz), (M.drawN[0] - M.draw[0]) * k, (M.draw[1] - M.drawN[1]) * k,
            { color: SDUi.MAROON, plain: true, ax: 0.5 }, 4);
        this.drawNX = (M.drawN[0] - M.draw[0]) * k;
        this._reg('nut DRAW', this.drawBtn.n, dw, dh, 'right', 0.5, this.drawBtn);
        // mockup: mép trên nút DRAW che vành dưới bục 13 px (nút đứng trước bục) — harness cho phép đúng mức đó
        this.ovOk = { 'buc|nut DRAW': 13 * k + 0.5, 'nut FREE|vien gio': 3 * k + 0.5 };     // viên giờ: mockup chồng 3 px
        this._txt('DRAW TREASURE', this.drawBtn.lb, this.drawBtn.n, dw, M.draw[3] * k);
        // FREE DRAW (xanh / xám khi chưa tới giờ) + viên giờ
        var fw = M.free[2] * k, fh = M.free[3] * k, fo = { w: fw, h: fh, text: SDTreasure.T.free, size: this.tx(M.freeSz), icon: 'k4.ic.camera',
            iconH: M.freeIc[3] * k / SDUi.CAM_W, ix: (M.freeIc[0] - M.free[0]) * k, tx: (M.freeT[0] - M.free[0]) * k, z: 6 };
        this.freeBtn = SDUi.kbtn(this, this.body, 'green', xr(M.free[0]), L.y(M.free[1]), fo, function () { self._draw(true); });
        this.freeOff = SDUi.kbtn(this, this.body, 'grey', xr(M.free[0]), L.y(M.free[1]), fo, function () {
            U.toast(self, SDTreasure.T.wait, self.freeOff.n);
        });
        this._reg('nut FREE', this.freeBtn.n, fw, fh, 'right', 0.5, this.freeBtn);
        this._txt('FREE DRAW', this.freeBtn.lb, this.freeBtn.n, fw);
        var rd = SDUi.row(this.body, M.ready[2] * k, { h: M.ready[3] * k, z: 5 });
        rd.setPosition(xr(M.ready[0]), L.y(M.ready[1]));
        this.ready = rd;
        this.readyLb = U.lab(rd, '', this.tx(M.readySz), 0, rd.sdH * 0.04, {}, 3);
        this._reg('vien gio', rd, rd.sdW, rd.sdH, 'right');
        this._refresh();
        this._tick();
        // hiện lần lượt: khung, ô đeo, thẻ, máy, nút
        var seq = [pn, eq], j;
        for (j = 0; j < 3; j++) seq.push(this.slots[j].n);
        seq.push(inv);
        for (j = 0; j < 10; j++) seq.push(this.cells[j].n);
        seq.push(this.pageBtn.n, info, pd, this.mcOpen, this.drawBtn.n, this.freeBtn.n, this.freeOff.n, rd);
        // 07/12 (anh: "show màn hình nên nhanh hơn"): 24 món bước 0,025 s, bung 0,2 s -> xong ~0,8 s (trước 0,06 / 0,24 -> ~1,7 s)
        U.reveal(this, seq, 0.05, SDTreasure.REVEAL[0], SDTreasure.REVEAL[1]);
        this.reopen = function (ctl) { return new SDTreasure(ctl, {}); };
    },

    // ================================================================== dựng
    /** Đăng ký hộp (harness: chồng lấn trong cùng nhóm, trong màn, nút >= 44 dp). ay = neo dọc của node (0,5 = tâm, 0 = đáy). */
    _reg: function (nm, node, w, h, grp, ay, btn) {
        this.reg.push({ nm: nm, n: node, w: w, h: h, grp: grp, ay: ay === undefined ? 0.5 : ay, b: btn || null });
    },
    /** Chữ phải gọn trong khung (harness textIn): nhãn + node khung (tâm) + bề ngang. */
    _txt: function (nm, lb, box, w) {
        this.txts = this.txts || [];
        this.txts.push({ nm: nm, lb: lb, n: box, w: w || box.sdW });
    },

    _mc: function (key) {
        var sp = this._mcSprite(key, this.mcK);
        sp.setPosition(this.mcX, this.L.y(SDTreasure.M.machine[1] + SDTreasure.M.machine[3] * 0.5));
        this.body.addChild(sp, 3);
        return sp;
    },

    /**
     * Ô đeo i: tròn kem (ô 3 khoá tới cấp SLOT3_LV: ô khoá kit4 — ổ khoá trên, chừa chỗ "Lv.10" dưới); bấm = popup chi tiết / chọn ô.
     * Có món (mockup m1): món nhích lên trên tâm ô, TẤM SAO đỏ cherry 5 sao dưới món (cùng cỡ sao với lưới thẻ).
     */
    _slot: function (i, x, y, d) {
        var self = this, U = SDTreasure.U, Q = SDTreasure.TILE;
        var b = SDUi.btn(this, this.body, null, x, y, { w: d, h: d, z: 4 }, function () { self._tapSlot(i); });
        // ô khoá (07/12, anh: "ổ khoá trong slot khoá nên ở giữa slot tròn"): ô kem trơn như ô khác + ổ khoá khắc chìm (tách từ art
        // k4_tre_lock, tools/sd/pack_g1.py) GIỮA ô, cao LOCK_H x d; "Lv.10" chữ trắng trên tấm đỏ cherry (tấm sao) ở chỗ tấm sao
        var bg = U.spr(b.n, 'k2.slot', 0, 0, { w: d }, 0), lk = U.spr(b.n, 'k11.lock', 0, 0, { h: d * Q.lockH, c: true }, 1);
        var ic = new cc.Sprite();
        b.n.addChild(ic, 2);
        var pw = this.starH * Q.plateW, lp = U.spr(b.n, 'k7.starPlate', 0, d * Q.slotPlateY, { w: pw, c: true }, 2);
        var lv = U.lab(b.n, SDText.T.lv + SDData.SLOT3_LV, this.tx(SDTreasure.M.lockSz), 0, d * Q.slotPlateY, { edge: [146, 1, 7] }, 3);
        SDUi.inkAt(lv, SDText.T.lv + SDData.SLOT3_LV, this.tx(SDTreasure.M.lockSz), 0, d * Q.slotPlateY);
        var st = U.starPlate(b.n, this.starH, 0, 3);
        st.setPosition(0, d * Q.slotPlateY);
        var s = { b: b, n: b.n, bg: bg, lk: lk, lp: lp, ic: ic, lv: lv, d: d, id: null, st: st };
        this._reg('o deo ' + (i + 1), b.n, d, d, 'panel', 0.5, b);
        if (i === 2) this._txt('Lv.10', lv, b.n, pw * 0.86);
        return s;
    },

    /** Ô lưới i (cố định 10 ô): thẻ độ hiếm + icon + huy hiệu sao; nút chạm đăng ký một lần, nội dung dựng lại khi đổi. */
    _cell: function (i, x, y, w, h) {
        var self = this;
        var b = SDUi.btn(this, this.body, null, x, y, { w: w, h: h, z: 5 }, function () { self._tapCell(i); });
        var c = { b: b, n: b.n, w: w, h: h, x: x, y: y, id: null, box: null };
        this._reg('the ' + (i + 1), b.n, w, h, 'panel', 0.5, b);
        return c;
    },

    /** Vẽ lại ô đeo + lưới + chú thích + nút bốc theo hồ sơ. */
    _refresh: function () {
        var P = this.P, T = P.tre, U = SDTreasure.U, M = SDTreasure.M, k = this.L.k, i;
        var n3 = SDMeta.slots(P);
        for (i = 0; i < 3; i++) {
            var s = this.slots[i], id = T.eq[i] && T.own[T.eq[i]] ? T.eq[i] : null, lock = i >= n3;
            s.id = lock ? null : id;
            s.lk.setVisible(lock); s.lp.setVisible(lock); s.lv.setVisible(lock);
            s.ic.setVisible(!!s.id);
            s.st.setVisible(!!s.id);
            if (s.id) {
                U.setIcon(s.ic, 'k2.tre.' + s.id, s.d * SDTreasure.TILE.slotIcoH);
                s.ic.setPositionY(s.d * SDTreasure.TILE.slotIcoY);
                s.st.set(T.own[s.id] | 0);
            }
        }
        var list = SDTreasure.owned(P), pages = list.length > 10 ? 2 : 1;
        if (this.page >= pages) this.page = 0;
        this.pageBtn.n.setVisible(pages > 1);
        if (pages > 1) this.pagePill.lb.setText((this.page + 1) + '/' + pages);
        this.inv.lb.setScale(1);
        this.inv.lb.setText(SDTreasure.T.inventory + ' ' + list.length + '/' + SDData.TREASURES.length);
        SDArt.fit(this.inv.lb, this.inv.sdW - this.inv.sdH * 0.9);
        for (i = 0; i < 10; i++) {
            var c = this.cells[i], row = list[this.page * 10 + i] || null;
            this._fillCell(c, row ? row.id : null);
        }
        this._infoSet(this.sel);
        this._drawBtns();
    },

    _fillCell: function (c, id) {
        var U = SDTreasure.U, P = this.P, k = this.L.k, M = SDTreasure.M;
        if (c.id === id && c.box) { this._badge(c); return; }
        this.txts = this.txts.filter(function (t) { return t.cell !== c; });
        if (c.box) c.box.removeFromParent(true);
        c.id = id;
        var box = new cc.Node();
        if (box.setCascadeOpacityEnabled) box.setCascadeOpacityEnabled(true);
        c.n.addChild(box, 0);
        c.box = box;
        if (!id) {
            U.spr(box, 'k2.boost.off', 0, 0, { w: c.w * 0.94 }, 0).setOpacity(170);
            c.star = null; c.bd = null; c.starSp = null; c.tile = null; c.ico = null;
            return;
        }
        var row = SDData.treasure(id), Q = SDTreasure.TILE;
        c.glow = U.spr(box, 'fx.glow', 0, 0, { h: c.h * SDTreasure.TILE.glow }, 0);         // ô đang chọn: quầng vàng (mockup m1)
        c.glow.setColor(cc.color(255, 214, 70));
        c.glow.setVisible(this.sel === id);
        c.tile = U.tile(box, SDUi.rarOf(row), c.w, c.h, 1);
        // mockup m1 (anh duyệt 03/12): icon to giữa phần trên ô (neo TÂM HỘP NỘI DUNG); TẤM SAO đỏ cherry 5 sao (vàng = sao đã có,
        // nâu tối = chưa) giữa ô theo ngang, đáy tấm cách đáy ô Q.plateB cao ô — mọi ô cùng cỡ tấm / cỡ sao -> cùng hàng thẳng hàng.
        // Sao to hơn mockup (~1,4x, starSize) cho đọc rõ trên máy; bỏ chữ "Lv.N".
        c.ico = U.spr(box, 'k2.tre.' + id, 0, c.h * M.icoY, { h: c.h * M.icoH, c: true }, 2);
        var bd = U.starPlate(box, this.starH, 0, 3);
        bd.setPosition(0, -c.h * 0.5 + c.h * Q.plateB + bd.sdH * 0.5);
        c.bd = bd;
        c.star = null; c.starSp = null;
        this._badge(c);
    },

    _badge: function (c) {
        if (!c.id || !c.bd) return;
        c.bd.set(this.P.tre.own[c.id] | 0);
        if (c.glow) c.glow.setVisible(this.sel === c.id);
    },

    _infoSet: function (id) {
        var T = SDTreasure.T, s;
        if (id && this.P.tre.own[id]) s = SDTreasure.title(id) + ' - ' + SDTreasure.effect(id, this.P.tre.own[id]);
        else s = SDTreasure.owned(this.P).length ? T.tapHint : T.emptyHint;
        if (this._picking) s = T.pick;
        var lb = this.infoLb, room = this.info.sdW - this.info.sdH * 0.9;
        lb.setScale(1);
        lb.setText(s);
        if (lb.textW() > room && id && this.P.tre.own[id] && !this._picking) {
            lb.setText(SDTreasure.effect(id, this.P.tre.own[id]));          // dài quá: chỉ hiệu ứng (giữ cỡ chữ >= 11 dp)
        }
        SDArt.fit(lb, room);
    },

    _drawBtns: function () {
        var P = this.P, tk = P.tre.tickets | 0;
        this.drawIc.setVisible(tk <= 0);
        this.drawTk.setVisible(tk > 0);
        var t = tk > 0 ? 'x' + tk : String(SDData.DRAW_GEMS);
        if (t !== this._drawT) { this._drawT = t; this.drawN.setText(t); }
        var free = SDMeta.freeLeft(P) <= 0;
        this.freeBtn.n.setVisible(free); this.freeOff.n.setVisible(!free);
        this.freeBtn.on = free; this.freeOff.on = !free;
    },

    _tick: function () {
        var P = this.P, sec = SDMeta.freeLeft(P), T = SDTreasure.T;
        var s = sec > 0 ? T.readyIn + ' ' + SDMeta.left(sec) : T.readyNow;
        if (s !== this._readyT) {
            this._readyT = s;
            this.readyLb.setText(s);
            SDArt.fit(this.readyLb, this.ready.sdW - this.ready.sdH * 0.8);
            this._drawBtns();
        }
    },

    onUpdate: function (dt) {
        this.tk2 = (this.tk2 || 0) + dt;
        if (this.tk2 >= 0.5) { this.tk2 = 0; this._tick(); }
        SDTreasure.U.countStep(this, dt);
    },

    // ================================================================== chạm
    _tapCell: function (i) {
        if (this._busy) return;
        var c = this.cells[i];
        if (!c.id) { SDTreasure.U.toast(this, SDTreasure.T.emptyHint, c.n); return; }
        this._cancelPick();
        this.sel = c.id;
        this._refresh();
        this._detail(c.id, -1);
    },

    _tapSlot: function (i) {
        if (this._busy) return;
        var s = this.slots[i];
        if (i >= SDMeta.slots(this.P)) {
            SDTreasure.U.toast(this, SDText.T.locked + SDData.SLOT3_LV, s.n);
            return;
        }
        if (this._picking) {
            var id = this._picking;
            this._cancelPick();
            this._equip(i, id);
            return;
        }
        if (s.id) { this.sel = s.id; this._refresh(); this._detail(s.id, i); }
        else SDTreasure.U.toast(this, SDTreasure.T.tapHint, s.n);
    },

    _equip: function (slot, id) {
        var r = SDMeta.equip(this.P, slot, id);
        if (r !== 'ok') { SDTreasure.U.toast(this, SDTreasure.T.fail, this.slots[slot].n); return; }
        SDSave.flush();
        SDSound.play('power');
        this._refresh();
        var n = this.slots[slot].n, k = n.getScale();
        n.runAction(cc.sequence(cc.scaleTo(0.1, k * 1.15), cc.scaleTo(0.2, k).easing(cc.easeBackOut())));
        if (id) SDTreasure.U.sparkle(this, n, 6);
    },

    /** Chọn ô để đeo `id` (ô đầy): các ô mở nhún, chú thích hướng dẫn; chạm ô = đeo, chạm thẻ / ngoài = huỷ. */
    _startPick: function (id) {
        var n3 = SDMeta.slots(this.P), i, free = -1;
        for (i = 0; i < n3; i++) if (!this.slots[i].id) { free = i; break; }
        if (free >= 0) { this._equip(free, id); return; }
        this._picking = id;
        this._infoSet(id);
        for (i = 0; i < n3; i++) {
            var n = this.slots[i].n, k = n.getScale();
            n.sdK0 = k;
            n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.35, k * 1.07), cc.scaleTo(0.35, k))));
        }
    },
    _cancelPick: function () {
        if (!this._picking) return;
        this._picking = null;
        for (var i = 0; i < 3; i++) {
            var n = this.slots[i].n;
            n.stopAllActions();
            if (n.sdK0) n.setScale(n.sdK0);
        }
        this._infoSet(this.sel);
    },

    /** Popup chi tiết món: thẻ + tên + độ hiếm + 5 sao + bản trùng + hiệu ứng (hiện tại / sao sau) + EQUIP / REMOVE. */
    _detail: function (id, slot) {
        var self = this, P = this.P, U = SDTreasure.U, T = SDTreasure.T, row = SDData.treasure(id), st = P.tre.own[id] | 0;
        var p = new SDUi.Pop(this, 304, { title: SDTreasure.title(id).toUpperCase(), h: 300, titleSize: 22,
            onBack: function () { p.close(); }, close: function () { p.close(); } });
        var rar = SDUi.rarOf(row);
        var cd = U.tile(p.box, rar, 100, 100, 3);
        cd.setPosition(-72, 46);
        U.spr(cd, 'k2.tre.' + id, 0, 4, { h: 70, c: true }, 4);
        var rp = SDUi.rarPill(p.box, rar, 112, { h: 22, size: 14, z: 4 });
        rp.setPosition(56, 82);
        U.stars(p.box, 56, 52, st, 20, 0);
        var dup = P.tre.dup[id] | 0, need = st < SDData.STAR_MAX ? SDData.DUP_NEED[st - 1] : 0;
        p.text(st >= SDData.STAR_MAX ? T.maxStars : T.copies + ' ' + dup + '/' + need, 15, 56, 24, { maxW: 134 });
        p.text(SDTreasure.effect(id, st), 15, 0, -22, { maxW: 272 });
        if (st < SDData.STAR_MAX) p.text(T.next + ' ' + SDTreasure.effect(id, st + 1), 14, 0, -46, { maxW: 272, color: [130, 70, 40] });
        var on = P.tre.eq.indexOf(id), by = -p.h * 0.5 + 44;
        if (on >= 0 && on < SDMeta.slots(P)) {
            p.kbtn('pink', 0, by, { w: 150, h: 44, text: T.remove, size: 20 }, function () {
                p.close();
                self._equip(on, null);
            });
        } else {
            p.kbtn('green', 0, by, { w: 150, h: 44, text: T.equip, size: 20 }, function () {
                p.close();
                self._startPick(id);
            });
        }
        p.open();
        this.detailPop = p;
        return p;
    },

    // ================================================================== bốc
    /** free = nút FREE DRAW (video mỗi 3 h); không thì vé (nếu có) hoặc ngọc. */
    _draw: function (free) {
        if (this._busy) return;
        var self = this, P = this.P, U = SDTreasure.U;
        this._cancelPick();
        if (free) {
            if (SDMeta.freeLeft(P) > 0) { U.toast(this, SDTreasure.T.wait, this.freeBtn.n); return; }
            U.video(this, 'treasure', this.freeBtn.n, function () { self._doDraw('free'); });
            return;
        }
        var how = (P.tre.tickets | 0) > 0 ? 'ticket' : 'gems';
        if (how === 'gems' && (P.gems | 0) < SDData.DRAW_GEMS) { U.moneyPop(this, 'gem', SDData.DRAW_GEMS - (P.gems | 0)); return; }
        this._doDraw(how);
    },

    _doDraw: function (how) {
        var self = this, P = this.P;
        var r = SDMeta.draw(P, how);
        if (!r || typeof r !== 'object') {
            if (r === 'money') SDTreasure.U.moneyPop(this, 'gem', SDData.DRAW_GEMS - (P.gems | 0));
            else SDTreasure.U.toast(this, SDTreasure.T.fail, this.drawBtn.n);
            return null;
        }
        SDSave.flush();
        this.lastDraw = r;
        if (r.coins) SDTreasure.U.hold(this, [{ kind: 'coin', n: r.coins }]);
        this.refreshTop();
        this._drawBtns();
        this._busy = true;
        this._anim(r, function (fly) {
            self._busy = false;
            self.sel = r.id;
            self._refresh();
            self._result(r, fly);
        });
        return r;
    },

    /**
     * Hoạt ảnh rút (mockup m2_draw anh duyệt 03/12, ~2,4 s; số ở SDTreasure.ANIM):
     *   0      FOCUS  màn tối (dưới popup), máy ĐÓNG từ chỗ cũ kéo ra giữa, to 1,3x (0,3 s)
     *   0,3-1  SHAKE  máy lắc trên đế + co giãn; vệt sáng vàng rỉ ở khe nắp (kit7 k7.seam, con của máy -> lắc theo) + hạt bay lên
     *   1,0    POP!   bật nắp (đổi khung máy MỞ, nhún), cột sáng (k7.beam trắng tô màu độ hiếm + lõi trắng) phóng lên, kẹo bung
     *   1,2    FLASH  chớp trắng phủ màn + loé ở miệng máy
     *   1,3-2  REVEAL món bay lên theo cột sáng, xoay nhẹ, to dần; chùm tia (k7.burst) xoay sau món — số lớp tia theo độ hiếm
     *                 (thường 1 .. huyền thoại 4), huyền thoại rung màn
     *   2,0    CARD   mở popup kết quả; done(fly) — popup đưa sprite món đang bay vào ô thẻ (0,38 s), rồi dọn hiệu ứng rút
     */
    _anim: function (r, done) {
        var self = this, U = SDTreasure.U, A = SDTreasure.ANIM, W = this.W, HH = this.HH, Z = SDUi.Z_POP - 40;
        var rar = SDUi.rarOf(SDData.treasure(r.id)), lv = A.lv[rar] || 1, cl = A.col[rar] || A.col.common, col = cc.color(cl[0], cl[1], cl[2]);
        var k0 = this.mcK, k1 = k0 * A.zoom, sc = SDUi.contentPx('k2.mc.closed'), oc = SDUi.contentPx('k2.mc.open');
        SDUi.need('tre');
        var fx = this.drawFx = [];
        var add = function (n, z) { self.addChild(n, Z + (z || 0)); fx.push(n); return n; };
        var at = function (t, fn) { dim.runAction(cc.sequence(cc.delayTime(t), cc.callFunc(fn))); };
        // ---- 0 FOCUS
        var dim = this.drawDim = add(new cc.LayerColor(cc.color(36, 8, 20), W + 4, HH + 4), 0);
        dim.setPosition(-2, -2);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.25, A.dim));
        var p0 = this.body.convertToWorldSpace(this.mcOpen.getPosition());
        this.mcOpen.setVisible(false); this.mcShut.setVisible(false);
        this.rays.setVisible(false);
        var m = this._mcSprite('k2.mc.closed', k0);
        add(m, 3);
        m.setPosition(p0.x, p0.y);
        var mx = W * 0.5, my = HH * 0.5 - oc.h * k1 * A.cy;             // đáy máy: thân máy (mở) cao oc.h x k1, tâm dưới giữa màn
        this.drawM = m;
        m.runAction(cc.spawn(cc.moveTo(0.3, cc.p(mx, my)), cc.scaleTo(0.3, k1)).easing(cc.easeSineOut()));
        SDSound.play('button');
        // ---- 0,3-1,0 SHAKE: lắc quanh đế + co giãn; vệt sáng khe nắp (con của máy: toạ độ px khung, lắc theo)
        var g = SDKit.piece(SDKit.A['k2.mc.closed'].f), fs = SDArt.frameSize(SDArt.frame(SDKit.A['k2.mc.closed'].f));
        // khe sáng: quầng vàng dẹt (fx.glow tô vàng) dưới + 2 lớp vệt (lớp dày mờ làm hào quang, lớp mảnh sắc) — nổi trên vành vàng máy
        var sx0 = (g.bx0 + g.bx1) * 0.5, sy0 = fs.h - g.by1 + sc.h * A.seamY;
        var halo = U.spr(m, 'fx.glow', sx0, sy0, { h: sc.h * 0.26 }, 4), hk = halo.getScale();
        halo.setColor(cc.color(255, 232, 140));
        halo.setScale(hk * 3.2, hk);
        halo.setOpacity(0);
        halo.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.2, 210), cc.fadeTo(0.15, 140), cc.fadeTo(0.15, 230), cc.fadeTo(0.2, 255)));
        var seam = U.spr(m, 'k7.seam', sx0, sy0, { w: sc.w * A.seamW, c: true }, 5), seam2 = U.spr(m, 'k7.seam', sx0, sy0, { w: sc.w * A.seamW, c: true }, 6);
        var skk = seam.getScale(), sk2 = [[skk * 0.6, skk * 2.2, skk * 1.1, skk * 3.2, 215], [skk * 0.6, skk, skk * 1.08, skk * 1.25, 255]];
        [seam, seam2].forEach(function (sm, si) {
            var q = sk2[si];
            sm.setOpacity(0);
            sm.setScale(q[0], q[1]);
            sm.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.15, q[4]), cc.fadeTo(0.12, q[4] * 0.55), cc.fadeTo(0.12, q[4]),
                cc.fadeTo(0.12, q[4] * 0.6), cc.fadeTo(0.19, q[4])));
            sm.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.7, q[2], q[3])));
        });
        var sq = [cc.delayTime(0.3)], i;
        for (i = 0; i < 7; i++) {
            var s1 = i % 2 ? -1 : 1, amp = A.rot * (0.6 + 0.4 * i / 6);
            sq.push(cc.spawn(cc.rotateTo(0.1, s1 * amp), cc.scaleTo(0.1, k1 * (1 + s1 * A.squash), k1 * (1 - s1 * A.squash))));
        }
        sq.push(cc.spawn(cc.rotateTo(0.05, 0), cc.scaleTo(0.05, k1 * 1.06, k1 * 0.9)));          // nén trước khi bật
        m.runAction(cc.sequence(sq));
        for (i = 0; i < 9; i++) {
            (function (j) {
                at(0.32 + j * 0.075, function () {
                    var w = seam.getParent().convertToWorldSpace(seam.getPosition()), tw = SDArt.sprite('fx.twinkle'), tk = tw.sdK * (0.45 + (j % 3) * 0.15);
                    tw.setPosition(w.x + (((j * 37) % 11) / 10 - 0.5) * sc.w * k1 * 0.7, w.y);
                    tw.setScale(tk * 0.4);
                    add(tw, 6);
                    tw.runAction(cc.sequence(cc.spawn(cc.moveBy(0.55, cc.p(((j * 13) % 7 - 3) * 4, 46 + (j % 4) * 14)), cc.scaleTo(0.55, tk), cc.fadeOut(0.55)), cc.hide()));
                });
            })(i);
        }
        // ---- 1,0 POP!
        var mouth = cc.p(mx, my + oc.h * k1 * A.mouthY);
        at(1.0, function () {
            seam.stopAllActions(); seam.setVisible(false); seam2.stopAllActions(); seam2.setVisible(false);
            halo.stopAllActions(); halo.setVisible(false);
            m.stopAllActions();
            m.setRotation(0);
            self._mcFrame(m, 'k2.mc.open');
            m.setScale(k1 * 1.14, k1 * 0.8);
            m.runAction(cc.scaleTo(0.3, k1).easing(cc.easeBackOut()));
            SDSound.play('power');
            var bh = Math.max(HH - mouth.y + 30, oc.h * k1 * 1.4), bc = SDUi.contentPx('k7.beam');
            var beams = [[A.beamW, 255, col], [A.beamW * 0.42, A.core, null]];
            for (var b = 0; b < 2; b++) {
                var bm = SDArt.sprite('k7.beam'), bk = bh / bc.h, bx = oc.w * k1 * beams[b][0] / bc.w;
                bm.setAnchorPoint(0.5, 0.03);
                bm.setPosition(mouth.x, mouth.y - oc.h * k1 * 0.05);
                add(bm, 4);                              // trước thân máy: ánh sáng trào ra từ miệng rương (mockup m2 POP!)
                if (beams[b][2]) bm.setColor(beams[b][2]);
                bm.setOpacity(beams[b][1]);
                bm.setScale(bx * 0.35, bk * 0.05);
                bm.runAction(cc.scaleTo(0.22 + b * 0.03, bx, bk).easing(cc.easeSineOut()));
                if (!b) self.drawBeam = bm;
            }
            // kẹo bung (thạch 5 màu + gấu vàng sd_game) theo cung
            for (var c = 0; c < A.candy; c++) {
                var key = c % 6 === 5 ? 'it.p' : 'it.c' + (c % 5), cd = SDArt.sprite(key), ck = cd.sdK * (0.55 + (c % 3) * 0.12);
                var ang = (c / (A.candy - 1) - 0.5) * 2.5, dist = 90 + (c * 29 % 5) * 22;
                cd.setPosition(mouth.x, mouth.y);
                cd.setScale(ck * 0.3);
                add(cd, 6);
                cd.runAction(cc.sequence(cc.spawn(cc.jumpBy(0.75, cc.p(Math.sin(ang) * dist, -30 - (c % 4) * 18), 80 + (c * 17 % 5) * 26, 1),
                    cc.rotateBy(0.75, (c % 2 ? 1 : -1) * 280), cc.scaleTo(0.2, ck)), cc.fadeOut(0.25), cc.hide()));
            }
            var gl = add(SDArt.sprite('fx.glitter'), 6);
            gl.setPosition(mouth.x, mouth.y + 20);
            var glk = gl.sdK * 1.6;
            gl.setScale(glk * 0.3);
            gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.6, glk * 1.4), cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.3))), cc.hide()));
        });
        // ---- 1,2 FLASH
        at(1.2, function () {
            var fl = add(new cc.LayerColor(cc.color(255, 252, 240), W + 4, HH + 4), 9);
            fl.setPosition(-2, -2);
            fl.setOpacity(0);
            fl.runAction(cc.sequence(cc.fadeTo(0.06, A.flash), cc.fadeOut(0.24), cc.hide()));
            var f2 = add(SDArt.sprite('fx.flash'), 8);
            f2.setPosition(mouth.x, mouth.y + 40);
            var fk = f2.sdK * 3;
            f2.setScale(fk * 0.3);
            f2.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, fk * 1.6), cc.fadeOut(0.35)), cc.hide()));
            SDSound.play('smash');
        });
        // ---- 1,3-2,0 REVEAL: món bay lên theo cột sáng, xoay nhẹ, to dần; chùm tia xoay sau món (lv lớp)
        at(1.3, function () {
            var top = cc.p(mx, Math.min(HH - A.itemH * 0.5 - 22, mouth.y + A.rise));
            self.drawRays = [];
            for (var q = 0; q < lv; q++) {
                var ry = U.spr(self, 'k7.burst', mouth.x, mouth.y, { h: A.burstH * (1 - 0.13 * q), c: true }, Z + 4);
                fx.push(ry);
                var rk = ry.getScale();
                ry.setColor(q === 0 ? cc.color(255, 236, 190) : col);
                ry.setRotation(q * 22.5 / lv);
                ry.setScale(rk * 0.15);
                ry.setOpacity(0);
                ry.runAction(cc.spawn(cc.moveTo(0.55, top).easing(cc.easeSineOut()), cc.scaleTo(0.6, rk).easing(cc.easeBackOut()),
                    cc.fadeTo(0.3, q === 0 ? 235 : 210)));
                ry.runAction(cc.repeatForever(cc.rotateBy(A.spin + q * 2, q % 2 ? -360 : 360)));
                self.drawRays.push(ry);
            }
            var it = U.spr(self, 'k2.tre.' + r.id, mouth.x, mouth.y, { h: A.itemH, c: true }, Z + 7), ik = it.getScale();
            fx.push(it);
            self.drawItem = it;
            it.sdK = ik;
            it.setScale(ik * 0.25);
            it.runAction(cc.spawn(cc.moveTo(0.6, top).easing(cc.easeSineOut()), cc.scaleTo(0.65, ik).easing(cc.easeBackOut())));
            it.runAction(cc.sequence(cc.rotateTo(0.22, -A.tilt), cc.rotateTo(0.26, A.tilt * 0.7), cc.rotateTo(0.22, 0)));
            for (var t = 0; t < 6; t++) {
                var tw = add(SDArt.sprite('fx.twinkle'), 8), tk = tw.sdK * (0.7 + (t % 3) * 0.25), a = t / 6 * 6.283 + 0.4;
                tw.setPosition(top.x + Math.cos(a) * A.itemH * 0.75, top.y + Math.sin(a) * A.itemH * 0.62);
                tw.setOpacity(0);
                tw.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.25 + t * 0.09), cc.spawn(cc.fadeIn(0.18), cc.scaleTo(0.18, tk * 1.2)),
                    cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, tk * 0.5)), cc.delayTime(0.2))));
            }
            if (lv >= 4) {                       // huyền thoại: rung màn
                var sh = [];
                for (var q2 = 0; q2 < 8; q2++) sh.push(cc.moveTo(0.045, cc.p(((q2 * 5) % 3 - 1) * A.shake, ((q2 * 7) % 3 - 1) * A.shake)));
                sh.push(cc.moveTo(0.05, cc.p(0, 0)));
                self.runAction(cc.sequence(sh));
                self.drawShook = true;
            }
            SDSound.play('best');
        });
        // ---- 2,0 CARD
        at(A.card, function () {
            if (self._leaving) return;
            done(self.drawItem);
        });
    },

    /** Sprite máy (khoá kit2), tỉ lệ k: neo ĐÁY hộp nội dung, tâm ngang hộp nội dung (máy đứng trên bục). Chưa gắn cây. */
    _mcSprite: function (key, k) {
        var sp = SDArt.sprite(key);
        sp.setScale(k);
        this._mcFrame(sp, key);
        return sp;
    },
    /** Đổi khung máy (đóng / mở) giữ neo đáy - giữa hộp nội dung. */
    _mcFrame: function (sp, key) {
        var fr = SDArt.frame(SDKit.A[key].f), g = SDKit.piece(SDKit.A[key].f), fs = SDArt.frameSize(fr);
        if (fr) sp.setSpriteFrame(fr);
        if (g) sp.setAnchorPoint((g.bx0 + g.bx1) * 0.5 / fs.w, (fs.h - g.by1) / fs.h);
    },

    /** Dọn hiệu ứng rút (món đã bay vào thẻ / rời màn): mờ dần lớp tối + máy + cột sáng + tia rồi gỡ; máy thật về chỗ (mở). */
    _drawEnd: function () {
        var fx = this.drawFx || [], i;
        this.drawFx = null;
        for (i = 0; i < fx.length; i++) {
            var n = fx[i];
            if (n === this.drawItem) continue;
            n.stopAllActions();
            n.runAction(cc.sequence(cc.fadeOut(0.25), cc.removeSelf()));
        }
        this.drawRays = null; this.drawBeam = null; this.drawM = null;
        this.mcOpen.setVisible(true);
        this.rays.setVisible(true);
    },

    /**
     * Popup kết quả bốc: MỚI / LÊN SAO (sao hiện lần lượt, sao mới bung + lấp lánh) / ĐỦ SAO -> xu (đếm số + bay lên thanh trên).
     * Anh 02/12 "popup new treasure bé, tên đè vào slot, không có ánh sáng chúc mừng": khung to (SDTreasure.RP, ~82 % cao màn),
     * thẻ to ở nửa trên, tên / độ hiếm / sao / hiệu ứng xếp DƯỚI thẻ có khe (không chồng); sau thẻ: tia sáng xoay (fx.rays, màu theo
     * độ hiếm) + quầng sáng thở (fx.glow) + chớp sáng lúc bung (fx.flash) + lấp lánh nháy quanh thẻ (fx.twinkle) + bung hạt.
     * fly (mockup m2 khung 6): sprite món của hoạt ảnh rút đang lơ lửng — bay vào đúng ô thẻ (ANIM.fly s, về cỡ / góc của icon thẻ),
     * tới nơi thì icon thẻ hiện (nhún) + chớp; hiệu ứng rút mờ dần dưới popup (_drawEnd).
     */
    _result: function (r, fly) {
        var self = this, P = this.P, U = SDTreasure.U, T = SDTreasure.T, row = SDData.treasure(r.id), rar = SDUi.rarOf(row);
        var R = SDTreasure.RP, title = r.isNew ? T.isNew : (r.up ? T.starUp : (r.coins ? T.maxed : T.dupT));
        var p = new SDUi.Pop(this, R.w, { title: title, h: R.h, titleSize: 27, onBack: function () { p.close(); } });
        var cy = R.cardY;
        // ánh sáng chúc mừng (trong khối popup, dưới tấm tiêu đề z 3, trên nền khung z 0): vòng tia vàng fx.rays (giữ màu gốc — tô
        // màu độ hiếm lên tia cam ra màu xỉn) xoay, vòng thứ hai nhỏ hơn xoay ngược, quầng thở fx.glow
        // vầng tia LỚN sau cả khung popup (trên lớp tối, dưới khung): nền tối làm tia vàng nổi rõ — tia chỉ lộ quanh mép khung như
        // ánh sáng toả từ sau popup; xoay chậm
        var f0 = p.fit, bx = p.box.getPositionX(), byy = p.box.getPositionY() + cy * f0;
        var bu = U.spr(p.layer, 'fx.rays', bx, byy, { h: R.burst * f0 }, 1), bk = bu.getScale();
        bu.setLocalZOrder(0);                              // lớp tối z 0 (thêm trước) < tia < khối popup z 1
        bu.setOpacity(0);
        bu.setScale(bk * 0.5);
        bu.runAction(cc.sequence(cc.delayTime(0.15), cc.spawn(cc.fadeTo(0.4, 230), cc.scaleTo(0.5, bk).easing(cc.easeBackOut()))));
        bu.runAction(cc.repeatForever(cc.rotateBy(18, 360)));
        var ry = U.spr(p.box, 'fx.rays', 0, cy, { h: R.rays }, 1), rk = ry.getScale();
        ry.setColor(cc.color(255, 178, 60));              // tia trong khung: cam đậm hơn cho nổi trên nền kem
        ry.setOpacity(0);
        ry.setScale(rk * 0.4);
        ry.runAction(cc.sequence(cc.delayTime(0.12), cc.spawn(cc.fadeIn(0.35), cc.scaleTo(0.45, rk).easing(cc.easeBackOut()))));
        ry.runAction(cc.repeatForever(cc.rotateBy(10, 360)));
        var r2 = U.spr(p.box, 'fx.rays', 0, cy, { h: R.rays * 0.8 }, 1);
        r2.setColor(cc.color(255, 196, 80));
        r2.setOpacity(0);
        r2.setRotation(11);
        r2.runAction(cc.sequence(cc.delayTime(0.2), cc.fadeTo(0.4, 235)));
        r2.runAction(cc.repeatForever(cc.rotateBy(16, -360)));
        var gw = U.spr(p.box, 'fx.glow', 0, cy, { h: R.glow }, 2), gk = gw.getScale();
        gw.setOpacity(0);
        gw.runAction(cc.sequence(cc.delayTime(0.15), cc.fadeTo(0.3, 235)));
        gw.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, gk * 1.08), cc.scaleTo(0.8, gk * 0.94))));     // thở: scaleTo tuyệt đối
        // chùm 3 tia vàng hai bên thẻ (kit4, như tim popup OUT OF LIVES mockup g8), đập nhẹ
        var fans = [SDUi.fan('L', R.fanH), SDUi.fan('R', R.fanH)];
        p.add(fans[0], -R.fanX, cy + R.fanY, 4); p.add(fans[1], R.fanX, cy + R.fanY, 4);
        for (var fi = 0; fi < 2; fi++) {
            var fk = fans[fi].sdK;
            fans[fi].setScale(fk * 0.2);
            fans[fi].runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.25, fk).easing(cc.easeBackOut())));
            fans[fi].runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.6), cc.scaleTo(0.4, fk * 1.1), cc.scaleTo(0.4, fk))));
        }
        var cd = U.tile(p.box, rar, R.cardW, R.cardH, 3);
        cd.setPosition(0, cy);
        var ic = U.spr(cd, 'k2.tre.' + r.id, 0, R.cardH * 0.02, { h: R.cardH * 0.74, c: true }, 4), ik = ic.getScale();
        var fl = U.spr(p.box, 'fx.flash', 0, cy, { h: R.cardH }, 6), fk = fl.getScale();
        fl.setScale(fk * 0.3);
        var t0 = fly ? SDTreasure.ANIM.fly : 0.12;
        fl.runAction(cc.sequence(cc.delayTime(t0), cc.spawn(cc.scaleTo(0.35, fk * 2.4), cc.fadeOut(0.35)), cc.hide()));
        if (fly && fly.getParent()) {
            // món đang bay (con của màn) -> nổi trên popup, bay vào chỗ icon thẻ (cỡ / vị trí cuối của khối popup đã bung)
            ic.setVisible(false);
            this._drawEnd();                       // dọn hiệu ứng rút (trừ món đang bay)
            this.drawItem = null;
            fly.stopAllActions();
            fly.setLocalZOrder(SDUi.Z_POP + 200);
            var to = cc.p(p.box.getPositionX(), p.box.getPositionY() + (cy + R.cardH * 0.02) * p.fit);
            var fk2 = R.cardH * 0.74 * p.fit / SDUi.contentPx('k2.tre.' + r.id).h, D = SDTreasure.ANIM.fly;
            this.flyIt = fly;
            fly.runAction(cc.sequence(cc.spawn(cc.moveTo(D, to).easing(cc.easeSineInOut()), cc.scaleTo(D, fk2).easing(cc.easeSineInOut()),
                cc.rotateTo(D, 0)), cc.callFunc(function () {
                    self.flyIt = null;
                    fly.removeFromParent(true);
                    if (p._closed) return;
                    ic.setVisible(true);
                    ic.setScale(ik * 1.25);
                    ic.runAction(cc.scaleTo(0.25, ik).easing(cc.easeBackOut()));
                    SDSound.play('combo');
                })));
        } else {
            if (this.drawFx) this._drawEnd();
            ic.setScale(ik * 0.2);
            ic.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.35, ik).easing(cc.easeBackOut())));
        }
        // lấp lánh nháy quanh thẻ (vị trí cố định, nháy lệch nhịp) — repeatForever ngoài cùng
        for (var t = 0; t < R.tw.length; t++) {
            var q = R.tw[t], tw = U.spr(p.box, 'fx.twinkle', q[0], cy + q[1], { h: q[2] }, 5), tk = tw.getScale();
            tw.setOpacity(0);
            tw.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.3 + t * 0.17), cc.spawn(cc.fadeIn(0.25), cc.scaleTo(0.25, tk * 1.25)),
                cc.spawn(cc.fadeOut(0.35), cc.scaleTo(0.35, tk * 0.6)), cc.delayTime(0.5 + (t % 3) * 0.2))));
        }
        U.sparkle(this, cd, 12, R.cardH * 0.75, true);
        var gl = U.spr(p.box, 'fx.glitter', 0, cy, { h: R.cardH * 1.5 }, 6), glk = gl.getScale();       // bung hạt màu một lần
        gl.setOpacity(0);
        gl.setScale(glk * 0.5);
        gl.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.6, glk * 1.3)), cc.fadeOut(0.5), cc.hide()));
        // chữ dưới thẻ: tên / độ hiếm / sao / hiệu ứng (hoặc xu) — khe cố định, không chồng thẻ
        var nm = p.text(SDTreasure.title(r.id), R.nameSz, 0, R.nameY, { maxW: R.w - 40 });
        var rp = SDUi.rarPill(p.box, rar, 128, { h: 24, size: 15, z: 4 });
        rp.setPosition(0, R.rarY);
        U.stars(p.box, 0, R.starY, r.stars, R.starH, 0.3, r.up ? r.stars - 1 : -1, this);
        if (r.coins) {
            var cl = p.text('+0', 22, 14, R.effY, {});
            U.spr(p.box, 'k2.ic.coin', -32, R.effY, { h: 24 }, 5);
            U.countLabel(this, cl, 0, r.coins, '+', 0.9, 0.5);
        } else {
            p.text(SDTreasure.effect(r.id, r.stars), R.effSz, 0, R.effY, { maxW: R.w - 44 });
        }
        var by = -p.h * 0.5 + R.btnB;
        var n3 = SDMeta.slots(P), freeSlot = -1, i;
        for (i = 0; i < n3; i++) if (!(P.tre.eq[i] && P.tre.own[P.tre.eq[i]])) { freeSlot = i; break; }
        // OK (anh 07/12: "ấn OK nên cho bay về slot"): món trên thẻ bay về đúng chỗ của nó ngoài màn (ô đeo nếu đang đeo, không thì ô
        // lưới đang hiện) rồi ô nhún + lấp lánh; đủ sao -> xu bay lên thanh trên như cũ. Chạm ra ngoài popup = OK.
        var ok = function () {
            if (p._closed) return;
            var at = cd.getParent().convertToWorldSpace(cd.getPosition());
            var from = ic.getParent().convertToWorldSpace(ic.getPosition()), ws = 1;
            for (var nn = ic; nn; nn = nn.getParent()) ws *= nn.getScale();
            var shown = ic.isVisible();
            p.close();
            if (r.coins) U.fly(self, 'coin', r.coins, at);
            else if (shown) self._flyHome(r.id, from, ws);
        };
        p.tapOut = ok;
        if (r.isNew && freeSlot >= 0) {
            p.kbtn('yellow', -76, by, { w: 136, h: 48, text: T.equip, size: 20 }, function () { p.close(); self._equip(freeSlot, r.id); });
            p.kbtn('green', 76, by, { w: 136, h: 48, text: 'OK', size: 21 }, ok);
        } else {
            p.kbtn('green', 0, by, { w: 168, h: 48, text: 'OK', size: 21 }, ok);
        }
        SDSound.play(r.isNew || r.up ? 'best' : 'coin');
        p.open();
        this.resultPop = p;
        this.resultFx = { burst: bu, rays: ry, rays2: r2, glow: gw, fans: fans, card: cd, name: nm, rar: rp, icon: ic };
        return p;
    }
});

/** Chỗ món `id` ngoài màn: ô đeo đang đeo nó, không thì ô lưới đang hiện có nó -> { node ô, icon (sprite đích), r cỡ ô } | null. */
SDTreasure.prototype._homeOf = function (id) {
    var i;
    for (i = 0; i < this.slots.length; i++) if (this.slots[i].id === id && this.slots[i].ic.isVisible()) return { n: this.slots[i].n, ic: this.slots[i].ic, r: this.slots[i].d };
    for (i = 0; i < this.cells.length; i++) if (this.cells[i].id === id && this.cells[i].ico) return { n: this.cells[i].n, ic: this.cells[i].ico, r: this.cells[i].h };
    return null;
};
/** Món bay từ popup kết quả (from: điểm màn, ws: thu thế giới) về chỗ nó (SDTreasure.FLY s, cung lên nhẹ, nhỏ dần về cỡ icon ô);
 *  icon ô ẩn tới khi món tới rồi nhún + lấp lánh. Không có chỗ (trang lưới khác) thì thôi. */
SDTreasure.prototype._flyHome = function (id, from, ws) {
    var h = this._homeOf(id), self = this, D = SDTreasure.FLY;
    if (!h) return;
    var to = h.ic.getParent().convertToWorldSpace(h.ic.getPosition()), wt = 1;
    for (var nn = h.ic; nn; nn = nn.getParent()) wt *= nn.getScale();
    // neo tâm hộp nội dung như icon ô / icon thẻ popup (U.spr c:true)
    var sp = SDTreasure.U.spr(this, 'k2.tre.' + id, from.x, from.y, { c: true }, SDUi.Z_POP + 300), ik = h.ic.getScale();
    sp.setScale(ws);
    this.flyHome = sp;
    h.ic.setVisible(false);
    sp.runAction(cc.sequence(cc.spawn(cc.jumpTo(D, to, 40, 1), cc.scaleTo(D, wt).easing(cc.easeSineIn())),
        cc.callFunc(function () {
            sp.removeFromParent(true);
            self.flyHome = null;
            h.ic.setVisible(true);
            h.ic.setScale(ik * 1.3);
            h.ic.runAction(cc.scaleTo(0.25, ik).easing(cc.easeBackOut()));
            var k0 = h.n.getScale();
            h.n.runAction(cc.sequence(cc.scaleTo(0.08, k0 * 1.08), cc.scaleTo(0.18, k0).easing(cc.easeBackOut())));
            SDTreasure.U.sparkle(self, h.n, 10, h.r * 0.6, false);
            SDSound.play('candy');
        })));
};
SDTreasure.FLY = 0.5;

SDTreasure.open = function (ctl) { ctl._swap(function () { return new SDTreasure(ctl, {}); }, 'treasures'); };

/** Kho báu đã có, sắp: độ hiếm cao trước, rồi sao nhiều trước, rồi thứ tự bảng. */
SDTreasure.owned = function (P) {
    var RK = { legendary: 0, epic: 1, rare: 2, common: 3 }, out = [], i;
    for (i = 0; i < SDData.TREASURES.length; i++) {
        var t = SDData.TREASURES[i];
        if (P.tre.own[t.id]) out.push({ id: t.id, r: RK[t.rar], s: P.tre.own[t.id], i: i });
    }
    out.sort(function (a, b) { return a.r - b.r || b.s - a.s || a.i - b.i; });
    return out;
};

/** "MAGIC FEATHER" -> "Magic Feather". */
SDTreasure.title = function (id) {
    var t = SDData.treasure(id), w = (t ? t.name : id).toLowerCase().split(' '), i;
    for (i = 0; i < w.length; i++) if (w[i]) w[i] = w[i].charAt(0).toUpperCase() + w[i].substring(1);
    return w.join(' ');
};

/** Chữ hiệu ứng ở `stars` sao (SDData.treVal): "+0.5 s FEVER, +6% score". */
SDTreasure.effect = function (id, stars) {
    var t = SDData.treasure(id), out = [], i;
    if (!t) return '';
    for (i = 0; i < t.e.length; i++) {
        var f = SDTreasure.EFX[t.e[i][0]], v = SDData.treVal(t.e[i][1], stars || 1);
        if (!f) continue;
        if (f[2] === 'p') v *= 100;
        var r = Math.round(v * 10) / 10, s = r % 1 === 0 ? String(r) : r.toFixed(1);
        out.push(f[0] + s + f[1]);
    }
    return out.join(', ');
};
// loại hiệu ứng -> [dấu, đuôi, 'p' = phần trăm | 's' giây | 'n' số]
SDTreasure.EFX = {
    fvT: ['+', ' s FEVER', 's'], heartK: ['+', '% heart energy', 'p'], hpAdd: ['+', ' max energy', 'n'], coinP: ['+', '% coins', 'p'],
    magT: ['+', ' s magnet', 's'], drainK: ['-', '% energy drain', 'p'], invT: ['+', ' s shield after hit', 's'],
    dashT: ['+', ' s rocket dash', 's'], candyP: ['+', '% score', 'p'], giantT: ['+', ' s giant', 's']
};

// ô kho báu + tấm sao (mockup m1_treasures anh duyệt 03/12, đo tools: runner-work/rl-b/meas/m1tiles.py / m1slots.py — px mockup):
// ô 136 x 135, tấm sao rộng 103 (75,7 % ô), cao 25, đáy tấm cách đáy ô 15 (11,1 % cao ô), sao 13 px (9,6 % rộng ô) cách 18,5 px.
// Sao mockup chỉ ~6 dp trên máy -> starSize: sao = 13,9 % rộng ô (1,45x mockup), tối thiểu 9,5 đv, tấm nở theo (tấm = 6,05 x sao,
// <= 85 % rộng ô = trong vành; sao đầu / cuối chừa 0,4 sao tới mép tấm). Ô đeo (Hough m1: tâm 223,393 r 91 / tâm 423,399 r 93): tấm sao tâm dưới tâm ô 0,35 x đường kính,
// món tâm trên +0,06 d cao 0,6 d. plateW / gap = bội của cao sao (tấm art 753 x 174: lòng tối ~ 75 % cao tấm).
SDTreasure.REVEAL = [0.025, 0.2];
SDTreasure.TILE = { lockH: 0.34, plateB: 0.111, starK: 0.139, starMin: 9.5, starMax: 0.14, plateW: 6.05, gap: 1.06, glow: 1.75,
                    slotPlateY: -0.35, slotIcoY: 0.06, slotIcoH: 0.6 };

// popup kết quả bốc (đv quanh tâm khung): khung w x h; thẻ tâm cardY; tia / quầng cao; tên / độ hiếm / sao / hiệu ứng y; nút cách đáy
// (03/12: thẻ = ô kit7 như mockup m2 khung 6 — vuông 140 x 140 theo tỉ lệ art)
SDTreasure.RP = {
    w: 340, h: 412, cardY: 82, cardW: 140, cardH: 140, rays: 262, burst: 640, glow: 230, fanH: 44, fanX: 104, fanY: 6,
    nameY: -12, nameSz: 25, rarY: -44, starY: -76, starH: 26, effY: -107, effSz: 16, btnB: 46,
    tw: [[-94, 46, 22], [96, 24, 18], [-86, -42, 15], [90, -48, 20], [-74, -66, 12], [76, 64, 14]]
};
// hoạt ảnh rút (mockup m2_draw): zoom máy 1,3x; tâm thân máy dưới giữa màn cy x cao máy; lắc ±rot độ, co giãn squash; vệt khe nắp
// (máy đóng: khe vàng giữa vòm + thân ở 47,5 % cao hộp nội dung, rộng 88 %); miệng máy mở (gốc cột sáng) ở mouthY cao máy; cột sáng
// rộng beamW x rộng máy, lõi trắng opacity core; kẹo bung candy viên; chớp trắng flash; món cao itemH bay lên rise đv, nghiêng tilt độ;
// tia cao burstH, quay spin s / vòng; lớp tia theo độ hiếm lv; màu cột sáng / tia col; rung màn shake đv (huyền thoại); popup ở card s
SDTreasure.ANIM = {
    zoom: 1.3, cy: 0.38, dim: 170, rot: 5, squash: 0.04, seamY: 0.475, seamW: 0.88, mouthY: 0.46, beamW: 0.55, core: 210,
    candy: 14, flash: 225, itemH: 118, rise: 160, tilt: 9, burstH: 330, spin: 9, card: 2.0, fly: 0.38, shake: 6,
    lv: { starter: 1, common: 1, rare: 2, epic: 3, legendary: 4 },
    col: { starter: [215, 228, 240], common: [215, 228, 240], rare: [80, 178, 255], epic: [196, 96, 255], legendary: [255, 204, 60] }
};
SDTreasure.T = {
    title: 'TREASURES', equipped: 'EQUIPPED', inventory: 'INVENTORY', draw: 'DRAW TREASURE', free: 'FREE DRAW', readyIn: 'Ready in',
    readyNow: 'Free every 3h', wait: 'Free draw not ready yet', tapHint: 'Tap a treasure to see it', emptyHint: 'Draw treasures to fill your bag!',
    pick: 'Tap a slot to equip', equip: 'EQUIP', remove: 'REMOVE', copies: 'Copies', maxStars: 'MAX STARS', next: 'Next:',
    isNew: 'NEW TREASURE!', starUp: 'STAR UP!', maxed: 'MAX STARS!', dupT: 'DUPLICATE', fail: 'Try again'
};

// px mockup g3_treasures (1536 x 1024): [tâm x, tâm y, rộng, cao]; cỡ chữ = đv ở g = 1 (đo chiều cao chữ hoa, measure_s2.py)
SDTreasure.M = {
    screen: [6, 55, 1531, 997], top: 172, bot: 988, needW: 1385,
    // 03/12: panel / plate đo điểm ảnh (mép ngoài viền khung; mép trên bị tấm che -> ước theo góc bo, = 232), plate = cả tấm
    panel: [459.5, 609, 845, 754], plate: [479.5, 214.65, 667, 98.7], titleSz: 35.6,
    // 07/12 vương miện k5 trong tấm (đo điểm ảnh mockup g3, runner-work/rl-g/g1/meas_plates.py): tâm x trái / phải, tâm y, cao nội dung
    crown: [238, 729, 215, 53],
    eqPill: [463.5, 296, 293, 48], eqSz: 21.0, slots: [[249, 416], [461.5, 416], [674, 416]], slotD: 196, lockSz: 16.2,
    invZone: [460, 745, 796, 424], invPill: [464.5, 555, 319, 48], invSz: 22.2, pagePill: [722, 555, 92], pageSz: 16,
    cols: [160.5, 313.5, 466.5, 619.5, 772.5], rows: [664, 813.5], tile: [142, 134],
    icoY: 0.12, icoH: 0.6,                         // ô (mockup m1 03/12): icon tâm +12 % cao ô, cao 60 % (đáy icon sát đỉnh tấm sao)
    info: [463.5, 921.5, 572, 46], infoSz: 15.6,
    pedestal: [1162, 616, 492, 112], machine: [1175, 408.5, 394, 407],
    // DRAW (anh 02/12 "chữ trên nút hơi cao"): mockup đặt dòng 1 sát mép trên mặt nút (cách viền 23 px / 139, dòng 2 ngọc chạm gờ đáy)
    // -> hạ dòng 1 xuống 5 px, ngọc nhỏ lại 51 -> 42 px: cụm 2 dòng cân giữa MẶT nút (vàng, trừ gờ đáy) — đo tools/meas_btn.py
    draw: [1163, 721, 456, 124], drawT: [1167, 693.5], drawSz: 24.6, drawN: [1191.5, 738], drawNSz: 26.4, drawIc: [1124, 739, 48, 42],
    free: [1160, 848.5, 422, 97], freeT: [1205.5, 841.5], freeSz: 23.1, freeIc: [1035.5, 841.5, 57, 35],
    ready: [1161, 917.5, 264, 48], readySz: 17.1
};

// ====================================================================== tiện ích dùng chung màn S2 (SDShop, SDMissions)
SDTreasure.U = (function () {
    /**
     * Đổi px mockup -> đv màn: g = thu khi màn hẹp (bề ngang o.w px) hoặc thấp (o.top..o.bot px phải nằm giữa đáy thanh trên và
     * mép dưới); y(py) = theo đỉnh màn mockup, dời xuống nếu khối chạm thanh trên. k = đv / px (đã nhân g).
     */
    function Lay(scr, sc, o) {
        var K = 500 / (sc[3] - sc[1]), barB = scr._barB();
        var gW = (scr.W - 2 * scr.S - 16) / (o.w * K), gH = (barB - 6 - 2) / ((o.bot - o.top) * K);
        var g = Math.min(1, gW, gH);
        this.K = K; this.g = g; this.k = K * g; this.sc = sc; this.HH = scr.HH;
        // khối (o.top .. o.bot px) giữa dải trống [2, đáy thanh trên - 6]: g = 1 gần như trùng mockup, màn thu (4:3) không hở đáy
        var H = (o.bot - o.top) * this.k, hi = barB - 6, lo = 2;
        var yTop = Math.min(hi, (hi + lo) * 0.5 + H * 0.5);
        this.dy = scr.HH - (o.top - sc[1]) * this.k - yTop;
    }
    Lay.prototype.y = function (py) { return this.HH - (py - this.sc[1]) * this.k - this.dy; };

    /** Sprite khoá `key` cỡ o.w / o.h (đv, theo hộp nội dung) tâm (x, y); o.c = neo đúng TÂM HỘP NỘI DUNG (không theo tâm khung có lề lệch). */
    function spr(par, key, x, y, o, z) {
        var sp = SDArt.sprite(key), c = SDUi.contentPx(key), s = o && o.w ? o.w / c.w : (o && o.h ? o.h / c.h : sp.getScale());
        sp.setScale(s); sp.sdK = s;
        if (o && o.c) {
            var d = SDKit.A[key], g = d ? SDKit.piece(d.f) : null, fs = d ? SDArt.frameSize(SDArt.frame(d.f)) : null;
            if (g && fs && fs.w > 0 && fs.h > 0) sp.setAnchorPoint((g.bx0 + g.bx1) * 0.5 / fs.w, 1 - (g.by0 + g.by1) * 0.5 / fs.h);
        }
        sp.setPosition(x, y);
        par.addChild(sp, z || 1);
        return sp;
    }
    /** Đổi khung sprite sang khoá `key`, cao h (đv). */
    function setIcon(sp, key, h) {
        var d = SDKit.A[key], fr = d ? SDArt.frame(d.f) : null;
        if (!fr) return;
        sp.setSpriteFrame(fr);
        sp.setAnchorPoint(0.5, 0.5);
        sp.setScale(h / SDUi.contentPx(key).h);
    }
    /** Nhãn Asap; o.color nâu đỏ trên kem: { color: SDUi.MAROON, plain: true }. Mặc định nâu đỏ trơn. */
    function lab(par, text, size, x, y, o, z) {
        o = o || {};
        if (!o.color && !o.edge) { o.color = SDUi.MAROON; o.plain = true; }
        var l = SDArt.label(text, size, o);
        l.setPosition(x, y);
        par.addChild(l, z || 3);
        return l;
    }

    /**
     * Khung kem TRƠN ghép 9 mảnh cắt từ một khung kit (setTextureRect trên khung atlas, không xoay / không cắt lề): 4 góc giữ
     * nguyên (o.cap px khung), 4 cạnh + lòng kéo giãn (khung trơn: kéo không loang). w x h = cỡ nội dung (đv). Trả node tâm
     * .sdW .sdH. (Luật studio: 9-slice chỉ cho khung TRƠN — viền sọc dùng SDUi.panel.)
     */
    function plain9(par, key, w, h, o) {
        o = o || {};
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        par.addChild(node, o.z || 1);
        node.sdW = w; node.sdH = h;
        var d = SDKit.A[key], fr = d ? SDArt.frame(d.f) : null, g = d ? SDKit.piece(d.f) : null;
        if (!fr) return node;
        var r = fr.getRect(), bx0 = g ? g.bx0 : 0, by0 = g ? g.by0 : 0, cw = g ? g.bx1 - g.bx0 : r.width, ch = g ? g.by1 - g.by0 : r.height;
        var k = (o.k || 1) / SDKit.PXU, c = Math.min(o.cap || 34, Math.floor(cw / 2) - 2, Math.floor(ch / 2) - 2);
        k = Math.min(k, w / (2 * c + 2), h / (2 * c + 2));
        var xs = [0, c, cw - c, cw], ys = [0, c, ch - c, ch];
        var W2 = [c * k, w - 2 * c * k, c * k], H2 = [c * k, h - 2 * c * k, c * k], X = [-w * 0.5, -w * 0.5 + c * k, w * 0.5 - c * k];
        var Y = [h * 0.5, h * 0.5 - c * k, -h * 0.5 + c * k], i, j;
        for (j = 0; j < 3; j++) {
            for (i = 0; i < 3; i++) {
                var sp = new cc.Sprite(fr), sw = xs[i + 1] - xs[i], sh = ys[j + 1] - ys[j];
                sp.setTextureRect(cc.rect(r.x + bx0 + xs[i], r.y + by0 + ys[j], sw, sh));
                sp.setAnchorPoint(0, 1);
                var ov = (i === 1 ? 0.6 : 0), ovy = (j === 1 ? 0.6 : 0);          // dải giữa chồng 0,3 đv mỗi mép: không lộ khe
                sp.setScale((W2[i] + ov) / sw, (H2[j] + ovy) / sh);
                sp.setPosition(X[i] - ov * 0.5, Y[j] + ovy * 0.5);
                node.addChild(sp, i === 1 && j === 1 ? 0 : 1);
            }
        }
        return node;
    }

    /** Bề ngang chữ `s` cỡ `size` (đv, font thật) — nhãn tạm không gắn cây (đo xong bỏ, không giữ qua khung). */
    function textW(s, size) { return SDArt.label(s, size, { plain: true }).textW(); }
    /** Viên nhãn (SDUi.pillLabel) rộng tối thiểu minW, đủ chỗ cho chữ ở đúng cỡ o.size (không thu chữ dưới cỡ đó). */
    function pill(par, text, minW, o) {
        var h = o.h || 17;
        return SDUi.pillLabel(par, text, Math.max(minW, textW(text, o.size || 16) + h * 0.9 + 4), o);
    }

    /** Khung ô kho báu kit7 theo ĐỘ HIẾM (mockup m1): node tâm (0, 0), hình phủ đúng w x h (đv, hộp nội dung; art gần vuông ->
     *  giãn lệch <= 6 %). Trả node .sp .sdW .sdH .rar (con thêm vào node không bị giãn). */
    function tile(par, rar, w, h, z) {
        SDUi.need('tre');
        var key = SDKit.A['k7.tile.' + rar] ? 'k7.tile.' + rar : 'k7.tile.common';
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        par.addChild(node, z || 1);
        var sp = spr(node, key, 0, 0, { w: w, c: true }, 0);
        sp.setScale(sp.sdK, h / SDUi.contentPx(key).h);
        node.sp = sp; node.sdW = w; node.sdH = h; node.rar = rar;
        return node;
    }
    /** Cỡ sao (đv) cho ô rộng tw: SDTreasure.TILE (to hơn mockup cho rõ, tấm vẫn trong vành ô). */
    function starSize(tw) {
        var Q = SDTreasure.TILE;
        return Math.min(tw * Q.starMax, Math.max(tw * Q.starK, Q.starMin));
    }
    /** TẤM SAO đỏ cherry + 5 sao (mockup m1): sao cao sh (đv); set(n) = n sao đầu sáng (vàng), còn lại tắt (nâu tối) — mỗi chỗ
     *  dựng sẵn cả sao sáng lẫn tắt, đổi = bật / tắt (không đổi khung). Trả node tâm tấm .sdW .sdH .on[] .off[] .n. */
    function starPlate(par, sh, n, z) {
        SDUi.need('tre');
        var Q = SDTreasure.TILE, node = new cc.Node(), i;
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        par.addChild(node, z || 3);
        var pw = sh * Q.plateW, pc = SDUi.contentPx('k7.starPlate');
        node.plate = spr(node, 'k7.starPlate', 0, 0, { w: pw, c: true }, 0);
        node.on = []; node.off = [];
        for (i = 0; i < SDData.STAR_MAX; i++) {
            var x = (i - (SDData.STAR_MAX - 1) * 0.5) * sh * Q.gap;
            node.off.push(spr(node, 'k7.starOff', x, 0, { h: sh, c: true }, 1));
            node.on.push(spr(node, 'k7.starOn', x, 0, { h: sh, c: true }, 2));
        }
        node.sdW = pw; node.sdH = pw * pc.h / pc.w; node.sh = sh;
        node.set = function (k) {
            node.n = k;
            for (var j = 0; j < node.on.length; j++) { node.on[j].setVisible(j < k); node.off[j].setVisible(j >= k); }
        };
        node.set(n || 0);
        return node;
    }

    /** scr.reveal chỉ cho node ĐANG hiện (node ẩn theo trạng thái — nút xám / viên trang — không bị reveal bật lại). */
    function reveal(scr, nodes, t0, step, dur) {
        var out = [];
        for (var i = 0; i < nodes.length; i++) if (nodes[i] && nodes[i].isVisible()) out.push(nodes[i]);
        scr.reveal(out, t0, step, dur);
    }

    /** Chữ bay báo nhanh gần node (1,3 s), cỡ >= MIN_TXT. */
    function toast(scr, text, near) {
        var p = near ? near.getParent().convertToWorldSpace(near.getPosition()) : cc.p(scr.W * 0.5, scr.HH * 0.5);
        var l = SDArt.label(text, Math.max(SDLobby.MIN_TXT, 16), {});
        var hw = l.textW() * 0.5 + 10;
        l.setPosition(Math.max(scr.S + hw, Math.min(scr.W - scr.S - hw, p.x)), Math.max(30, p.y - 34));
        scr.addChild(l, 900);
        l.runAction(cc.sequence(cc.moveBy(0.25, cc.p(0, 10)), cc.delayTime(0.9), cc.fadeOut(0.3), cc.removeSelf()));
        scr.lastToast = text;
        return l;
    }

    /** Lấp lánh quanh node (atlas hiệu ứng có sẵn): n hạt bung ra rồi tắt. onPop = gắn lên popup trên cùng (z cao). */
    function sparkle(scr, node, n, r, onPop) {
        var p = node.getParent().convertToWorldSpace(node.getPosition()), R = r || 40, z = onPop ? SDUi.Z_POP + 200 : 60;
        for (var i = 0; i < n; i++) {
            var s = SDArt.sprite('fx.twinkle'), a = i / n * 6.283, k = s.sdK;
            s.setPosition(p.x + Math.cos(a) * R * 0.4, p.y + Math.sin(a) * R * 0.4);
            s.setScale(k * 0.3);
            scr.addChild(s, z);
            s.runAction(cc.sequence(cc.delayTime(i * 0.02), cc.spawn(cc.moveBy(0.5, cc.p(Math.cos(a) * R, Math.sin(a) * R)), cc.scaleTo(0.5, k * 1.1), cc.fadeOut(0.5)), cc.removeSelf()));
        }
    }

    /** Hàng sao: tổng 5, `on` sao sáng (sao chưa có tối màu), hiện lần lượt (bước `step` s; 0 = hiện ngay); sao số `pop` bung + lấp lánh. */
    function stars(par, x, y, on, h, step, pop, scr) {
        var gap = h * 1.08, x0 = x - gap * 2, out = [];
        for (var i = 0; i < SDData.STAR_MAX; i++) {
            var s = spr(par, 'k2.ic.star', x0 + gap * i, y, { h: h }, 5), k = s.getScale();
            if (i >= on) { s.setColor(cc.color(120, 96, 80)); s.setOpacity(150); }
            if (step) {
                s.setVisible(false);
                s.setScale(k * 0.3);
                var big = i === pop ? 1.5 : 1;
                s.runAction(cc.sequence(cc.delayTime(0.25 + i * step), cc.show(), cc.scaleTo(0.18, k * big), cc.scaleTo(0.15, k)));
                if (i === pop && scr) {
                    (function (st) {
                        st.runAction(cc.sequence(cc.delayTime(0.45 + i * step), cc.callFunc(function () { sparkle(scr, st, 8, 36, true); SDSound.play('combo'); })));
                    })(s);
                }
            }
            out.push(s);
        }
        return out;
    }

    /** Nhãn đếm số from -> to trong d giây (sau trễ t0), tiền tố pre. */
    function countLabel(scr, lb, from, to, pre, d, t0) {
        var n = 12, i;
        for (i = 1; i <= n; i++) {
            (function (v) {
                lb.runAction(cc.sequence(cc.delayTime((t0 || 0) + d * v / n), cc.callFunc(function () { lb.setText(pre + SDText.num(Math.round(from + (to - from) * v / n))); })));
            })(i);
        }
    }

    /** Đếm số xu / ngọc ở thanh trên (scr.cnt) — gọi mỗi khung từ onUpdate sau refreshTop. */
    function countStep(scr, dt) {
        var c = scr.cnt;
        if (!c) return;
        c.t += dt;
        var p = Math.max(0, Math.min(1, c.t / c.d));
        p = 1 - (1 - p) * (1 - p);
        if (c.coin) scr.coins.num.set(Math.round(c.coin[0] + (c.coin[1] - c.coin[0]) * p));
        if (c.gem) scr.gems.num.set(Math.round(c.gem[0] + (c.gem[1] - c.gem[0]) * p));
        if (c.t >= c.d) scr.cnt = null;
    }

    /**
     * Xu / ngọc bay từ điểm (đv màn) lên icon COINS / GEMS thanh trên (tối đa 8 hạt, cung bay lệch), tới nơi thì viên nhún + số
     * đếm từ giá trị cũ (P - n) lên P. kind 'coin' | 'gem'.
     */
    function fly(scr, kind, n, from, done) {
        var P = scr.P, cur = kind === 'gem' ? scr.gems : scr.coins, key = kind === 'gem' ? 'ui.gem' : 'ui.coin';
        var to = cur.icon.getParent().convertToWorldSpace(cur.icon.getPosition()), cnt = Math.max(3, Math.min(8, Math.round(n / 50) + 3)), i;
        var val = kind === 'gem' ? P.gems : P.coins, c = scr.cnt;
        if (!c || c.t < -1e8) {                     // chưa đếm: bắt đầu (giữ phần đang GIỮ của loại kia tới lượt nó bay)
            c = scr.cnt = { t: -0.55 - cnt * 0.05, d: 0.6, coin: c && c.coin, gem: c && c.gem };
        }
        c[kind] = [Math.max(0, val - n), val];
        for (i = 0; i < cnt; i++) {
            var s = SDArt.sprite(key), k = s.sdK * 1.1, ang = (i / cnt - 0.5) * 2.4;
            s.setPosition(from.x, from.y);
            s.setScale(k * 0.4);
            scr.addChild(s, SDUi.Z_POP + 300);
            s.runAction(cc.sequence(cc.delayTime(i * 0.05), cc.spawn(cc.moveBy(0.22, cc.p(Math.sin(ang) * 46, 30 + Math.cos(ang) * 16)), cc.scaleTo(0.22, k)),
                cc.moveTo(0.38, cc.p(to.x, to.y)).easing(cc.easeIn(2)), cc.removeSelf()));
        }
        var pill = cur.n, pk = pill.getScale();
        pill.runAction(cc.sequence(cc.delayTime(0.6 + cnt * 0.05), cc.callFunc(function () {
            SDSound.play('coin');
            if (done) done();
        }), cc.scaleTo(0.08, pk * 1.12), cc.scaleTo(0.18, pk).easing(cc.easeBackOut())));
    }

    /** Popup thưởng: title + các dòng [{ kind 'coin'|'gem'|'tk', n }] (icon + số đếm lên lần lượt) + OK -> xu / ngọc bay lên. */
    /**
     * Popup NHẬN THƯỞNG (xem quảng cáo / mở rương / thành tích) — 07/12 (anh: "đơn giản và xấu, làm lại cho đẹp"): theo mockup Codex
     * runner-work/rl-g/mock/mock_reward.png (số đo px mockup SDTreasure.RW, tâm khung RW.c): tia vàng xoay sau ĐỐNG xu / ngọc to bung
     * nảy, lấp lánh nháy quanh, viên kem từng dòng thưởng (icon + "+N" đếm lên), nút xanh COLLECT; đóng (COLLECT / X / chạm ngoài /
     * BACK) -> xu / ngọc bay lên thanh trên. Món chờ lượt ẩn hẳn.
     */
    function rewardPop(scr, title, rows, done) {
        var R = SDTreasure.RW, q = R.q, X = function (px) { return (px - R.c[0]) * q; }, Y = function (py) { return (R.c[1] - py) * q; };
        var closed = false, pos = [], ok;
        var p = new SDUi.Pop(scr, R.f[0] * q, { title: title, h: R.f[1] * q, titleSize: R.titleSz, dx: (R.c[0] - R.sc[0]) * q, dy: 10 - (R.c[1] - R.sc[1]) * q,
            plate: { w: R.plate[0] * q, h: R.plate[1] * q, top: R.plate[2] * q, kind: 'reward' }, closeAt: [R.x[0] * q, R.x[1] * q, R.x[2] * q],
            onBack: function () { ok(); }, tapOut: function () { ok(); }, close: function () { ok(); } });
        var kind0 = rows.length && rows[0].kind === 'gem' ? 'gem' : 'coin', kinds = {};
        for (var k0 = 0; k0 < rows.length; k0++) kinds[rows[k0].kind] = 1;
        SDUi.need('g3k'); SDUi.need('g2k');
        // G3 08/12 (anh: "ánh sáng phía sau xấu hơn"; phiên chính: "mockup có TIA NẮNG toả + vệt sáng chéo, quầng trắng ôm đống"): lớp sáng
        // Codex tách từ CHÍNH mock_reward (lượt D): nền tia nắng + lõi trắng g3.rwBg (rwLight), quầng ôm đống g3.rwHalo (rwHalo), vệt cong
        // g3.rwStreak sau xu bay (coinTrail, R.trail); sao lấp lánh R.tw
        var ry = rwLight(p.box, R, X, Y, q);
        // đống xu / ngọc to: bung nảy
        // nhiều dòng thưởng (rương: xu + ngọc): đống thu 0,72 + nhích lên, các viên chia đều khoảng đáy đống .. đỉnh nút (không chạm)
        // đống: xu = đống xu mặt gấu mockup (g3.coinPile), ngọc = đống ngọc (g3.gemPile); thưởng CẢ xu lẫn ngọc -> đống xu + ngọc (anh: "khi có 2
        // quà thì trên icon có biểu tượng cả 2")
        var pileKey = kinds.coin && kinds.gem ? 'g3.comboPile' : (kind0 === 'gem' ? 'g3.gemPile' : 'g3.coinPile');
        var n = rows.length, pkK = n > 1 ? R.pile2 : 1, pileH = R.pile[2] * q * pkK, pileY = Y(R.pile[1]) + (n > 1 ? R.pile[2] * q * R.pile2Up : 0);
        var pile = spr(p.box, pileKey, X(R.pile[0]), pileY, { h: pileH, c: true }, 3), pk = pile.getScale();
        pile.sdKey = pileKey;
        pile.setVisible(false);
        pile.runAction(cc.sequence(cc.delayTime(0.18), cc.callFunc(function () { pile.setVisible(true); pile.setScale(pk * 0.3); sparkle(scr, pile, 10, pileH * 0.7, true); }),
            cc.scaleTo(0.32, pk).easing(cc.easeBackOut())));
        // quầng trắng ôm sát đống (mockup) — hiện khi đống nảy xong. Đống xu: g3.rwHalo (lượt D, theo dáng đống xu mockup); G4 08/12 (anh
        // "khi có 2 quà ..." + phiên chính: rương 2 quà chưa có quầng): đống xu + ngọc / đống ngọc có quầng riêng ĐÚNG dáng (lượt Codex E)
        var halo = pileKey === 'g3.coinPile' ? rwHalo(p.box, R, pile, pileKey, q, 0.4) :
            pileHalo(p.box, R, pile, pileKey === 'g3.comboPile' ? 'g4.haloCombo' : 'g4.haloGem', 0.4);
        // lấp lánh nháy quanh đống (mockup: 6 chỗ)
        sparkles(p.box, R.tw, X, Y, q * R.sparkK, 0.35, 4);
        // vệt sáng chéo + xu vút lên mép phải (mockup); thưởng chỉ ngọc thì viên ngọc bay
        var trail = coinTrail(p.box, kinds.coin ? 'k2.ic.coin' : 'k2.ic.gem', R.trail, X, Y, q, 0.15, 2);
        // viên kem từng dòng thưởng: icon trái + "+N" (đếm lên); nhiều dòng thì xếp dọc quanh chỗ viên mockup, thu cao cho vừa
        var ICON = { coin: 'k2.ic.coin', gem: 'k2.ic.gem', tk: 'k2.ic.chestQ' }, i, sk = 1, gap = 0, top = 0;
        if (n > 1) {
            top = pileY - pileH * 0.5 - 3;
            gap = (top - (Y(R.btn[1]) + R.btn[3] * q * 0.5 + 3)) / n;
            sk = Math.min(0.74, gap * 0.86 / (R.pill[3] * q));
        }
        var ph = R.pill[3] * q * sk;
        for (i = 0; i < n; i++) {
            var r = rows[i], y = n > 1 ? top - gap * (i + 0.5) : Y(R.pill[1]);
            var pl = SDUi.row(p.box, R.pill[2] * q, { h: ph, z: 4 });
            pl.setPosition(X(R.pill[0]), y);
            var ic = spr(p.box, ICON[r.kind] || 'k2.ic.coin', X(R.pillIc[0]), y, { h: R.pillIc[1] * q * sk, c: true }, 5);
            var l = p.text('+0', R.numSz * sk, X(R.num[0]), y, { plain: true, z: 5 });
            countLabel(scr, l, 0, r.n, '+', 0.6, 0.35 + i * 0.2);
            var all = [pl, ic, l];
            for (var a2 = 0; a2 < all.length; a2++) {
                (function (nd, dl) {
                    var k0 = nd.getScale();
                    nd.setVisible(false);
                    nd.runAction(cc.sequence(cc.delayTime(dl), cc.callFunc(function () { nd.setVisible(true); nd.setScale(k0 * 0.6); }), cc.scaleTo(0.22, k0).easing(cc.easeBackOut())));
                })(all[a2], 0.3 + i * 0.12);
            }
            pos.push(ic);
        }
        hold(scr, rows);
        ok = function () {
            if (closed) return;
            closed = true;
            var pts = [];
            for (var j = 0; j < rows.length; j++) pts.push(pos[j].getParent().convertToWorldSpace(pos[j].getPosition()));
            p.close();
            for (j = 0; j < rows.length; j++) if (rows[j].kind === 'coin' || rows[j].kind === 'gem') fly(scr, rows[j].kind, rows[j].n, pts[j]);
            if (done) done();
        };
        p.collect = p.kbtn('green', X(R.btn[0]), Y(R.btn[1]), { w: R.btn[2] * q, h: R.btn[3] * q, text: SDTreasure.T2.collect, size: R.btnSz }, ok);
        SDSound.play('best');
        p.open();
        scr.rewardP = p;
        p.sd = { rays: ry, halo: halo, pile: pile, pills: pos, pileKey: pileKey, trail: trail };
        return p;
    }

    /**
     * Quầng sau đống (G3 08/12): tia vàng g3.glowNe (R.rays [tâm x, tâm y, đường kính] px mockup, mờ R.glowOp) bung rồi xoay rất chậm +
     * lõi sáng R.bloomKey (cỡ R.bloom[0] x quầng, mờ R.bloom[1]) quay ngược, thở nhẹ. Trả sprite tia (.bloom = lõi).
     */
    function glow2(par, R, X, Y, q) {
        var ry = spr(par, 'g3.glowNe', X(R.rays[0]), Y(R.rays[1]), { h: R.rays[2] * q, c: true }, 1), rk = ry.getScale();
        ry.setOpacity(0); ry.setScale(rk * 0.5);
        ry.runAction(cc.sequence(cc.delayTime(0.1), cc.spawn(cc.fadeTo(0.35, R.glowOp), cc.scaleTo(0.4, rk).easing(cc.easeBackOut()))));
        ry.runAction(cc.repeatForever(cc.rotateBy(40, 360)));
        var bl = spr(par, R.bloomKey, X(R.rays[0]), Y(R.rays[1]), { h: R.rays[2] * q * R.bloom[0], c: true }, 2), bk = bl.getScale();
        bl.setOpacity(0); bl.setRotation(9);
        bl.runAction(cc.sequence(cc.delayTime(0.15), cc.fadeTo(0.3, R.bloom[1]), cc.callFunc(function () {
            bl.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, bk * 1.05), cc.scaleTo(1.1, bk * 0.97))));
        })));
        bl.runAction(cc.repeatForever(cc.rotateBy(52, -360)));
        ry.bloom = bl;
        return ry;
    }

    /**
     * Vệt sáng chéo (mockup NHẬN THƯỞNG: 1 đồng xu vút từ sau đống lên mép phải khung, kéo vệt sáng trắng): lặp — xu `key` bay
     * T.from -> T.to (px mockup) T.t giây đều, lớn dần, hiện 15 % đầu / mờ 15 % cuối; vệt = fx.glow kéo dài dọc hướng bay (trắng giữa, vàng mép) gắn sau xu,
     * nghỉ T.wait rồi bay lại. T = { from: [x, y], to: [x, y], h: cao xu, len: dài vệt, w: dày vệt, t, wait }.
     */
    function coinTrail(par, key, T, X, Y, q, t0, z) {
        SDUi.need('g3k');
        var nd = new cc.Node();
        par.addChild(nd, z);
        var x0 = X(T.from[0]), y0 = Y(T.from[1]), x1 = X(T.to[0]), y1 = Y(T.to[1]);
        // vệt CONG Codex g3.rwStreak (tách từ mock_reward, lượt D): đặt đúng chỗ mockup so với xu ở điểm cuối T.to (GEN m = tâm / cỡ px mockup)
        var M = SDKit.piece(SDKit.A['g3.rwStreak'].f).m;
        var tr = spr(nd, 'g3.rwStreak', (M[0] - T.to[0]) * q, (T.to[1] - M[1]) * q, { w: M[2] * q, c: true }, 0);
        var co = spr(nd, key, 0, 0, { h: T.h * q, c: true }, 1), ck = co.getScale();
        nd.setVisible(false);
        // mờ chạy trên TỪNG sprite (không dựa cascade của node rỗng)
        function fade(sp) {
            sp.stopAllActions(); sp.setOpacity(0);
            sp.runAction(cc.sequence(cc.fadeIn(T.t * 0.15), cc.delayTime(T.t * 0.7), cc.fadeOut(T.t * 0.15)));
        }
        // vòng lặp = repeatForever NGOÀI CÙNG (luật JSB; không stopAllActions node mình trong callFunc của chính nó)
        nd.runAction(cc.sequence(cc.delayTime(t0), cc.callFunc(function () {
            nd.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                // G4 08/12 (phiên chính: "vệt cong mảnh hơn mockup"): CHỈ xu lớn dần 0,55 -> 1; vệt giữ đúng cỡ mockup suốt đường bay
                // (trước cả node thu 0,55 -> vệt mảnh / ngắn gần hết lúc bay)
                nd.setPosition(x0, y0); nd.setVisible(true);
                fade(co); fade(tr);         // fade() dừng mọi action của sprite -> chạy TRƯỚC nhịp lớn dần
                co.setScale(ck * 0.55); co.runAction(cc.scaleTo(T.t, ck));
            }), cc.moveTo(T.t, cc.p(x1, y1)), cc.callFunc(function () { nd.setVisible(false); }), cc.delayTime(T.wait))));
        })));
        nd.coin = co; nd.trail = tr;
        return nd;
    }

    /**
     * Nền sáng popup thưởng (G3 08/12 lượt D): g3.rwBg = tia nắng + lõi trắng + vàng rực Codex tách từ chính mock_reward, đặt đúng tâm / cỡ
     * mockup (GEN m), mờ R.bgOp; bung rồi thở nhẹ + lắc xoay chậm ±R.bgRock độ (tia toả "xoay chậm" mà khuôn bầu dục không lệch).
     */
    function rwLight(par, R, X, Y, q) {
        SDUi.need('g3k');
        var M = SDKit.piece(SDKit.A['g3.rwBg'].f).m;
        var bg = spr(par, 'g3.rwBg', X(M[0]), Y(M[1]), { w: M[2] * q, c: true }, 1), bk = bg.getScale();
        bg.setOpacity(0); bg.setScale(bk * 0.6);
        bg.runAction(cc.sequence(cc.delayTime(0.1), cc.spawn(cc.fadeTo(0.35, R.bgOp), cc.scaleTo(0.4, bk).easing(cc.easeBackOut())), cc.callFunc(function () {
            bg.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.rotateTo(3, R.bgRock), cc.scaleTo(3, bk * 1.03)),
                cc.spawn(cc.rotateTo(3, -R.bgRock), cc.scaleTo(3, bk * 0.98)))));
        })));
        return bg;
    }

    /**
     * Quầng trắng ôm dáng đống (g3.rwHalo, lượt D) sau đống `pile`: quầng vẽ theo đống xu mockup (R.pile, khuôn g3.coinPile) -> khớp theo
     * HỘP nội dung đống thật (rộng / cao riêng; đống thu nhỏ khi nhiều dòng thưởng).
     */
    function rwHalo(par, R, pile, pileKey, q, t0) {
        var M = SDKit.piece(SDKit.A['g3.rwHalo'].f).m, cp = SDUi.contentPx('g3.coinPile'), pc = SDUi.contentPx(pileKey);
        var mW = R.pile[2] * cp.w / cp.h, mH = R.pile[2];                         // hộp đống xu mockup (px mockup)
        var pW = pc.w * pile.sdK, pH = pc.h * pile.sdK;                           // hộp đống thật (đv)
        var kx = pW / (mW * q), ky = pH / (mH * q), hc = SDUi.contentPx('g3.rwHalo');
        var ho = spr(par, 'g3.rwHalo', pile.getPositionX() + (M[0] - R.pile[0]) * q * kx, pile.getPositionY() + (R.pile[1] - M[1]) * q * ky, { c: true }, 2);
        var hx = M[2] * q * kx / hc.w, hy = M[3] * q * ky / hc.h;
        ho.setScale(hx, hy);
        ho.setOpacity(0);
        ho.runAction(cc.sequence(cc.delayTime(t0), cc.fadeTo(0.25, R.haloOp), cc.callFunc(function () {
            ho.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.2, hx * 1.03, hy * 1.03), cc.scaleTo(1.2, hx * 0.99, hy * 0.99))));
        })));
        return ho;
    }

    /**
     * Quầng trắng ôm đống xu + ngọc / đống ngọc (G4 08/12, lượt Codex E: vẽ theo CHÍNH art đống, cùng px art) sau đống `pile`: cùng hệ số
     * thu với đống, tâm lệch GEN o (px art đống, y lên) so tâm hộp nội dung đống; rộng = R.haloW x rộng đống (quầng đống xu mockup g3.rwHalo
     * rộng 402,9 / đống 360 px mockup = 1,12 — quầng Codex E ôm sát hơn: 1,05 / 1,11 -> phóng cho cùng độ sáng vành 2..10 px ngoài đống:
     * 1,15 -> sáng vành 2 quà 212 (trước 189), 1 quà 211 (G4 halom.py)); bung + thở như rwHalo.
     */
    function pileHalo(par, R, pile, key, t0) {
        var o = SDKit.piece(SDKit.A[key].f).o || [0, 0], k0 = pile.sdK;
        var k = k0 * Math.max(1, R.haloW * SDUi.contentPx(pile.sdKey).w / SDUi.contentPx(key).w);
        var ho = spr(par, key, pile.getPositionX() + o[0] * k0, pile.getPositionY() + o[1] * k0, { c: true }, 2);
        ho.setScale(k); ho.sdK = k;
        ho.setOpacity(0);
        ho.runAction(cc.sequence(cc.delayTime(t0), cc.fadeTo(0.25, R.haloOp), cc.callFunc(function () {
            ho.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.2, k * 1.03), cc.scaleTo(1.2, k * 0.99))));
        })));
        return ho;
    }

    /**
     * Sao lấp lánh 4 cánh (art Codex g3.spark vẽ lại sao mockup) LUÔN hiện ở L = [[x, y, cao] px mockup] (X / Y đổi px -> đv), bung lần lượt
     * từ t0 rồi nhấp nháy nhẹ lệch pha (co 0,88 - 1,1, mờ 215 - 255). G3 08/12: trước fx.twinkle mờ 0 phần lớn thời gian -> gần như không thấy.
     */
    function sparkles(par, L, X, Y, q, t0, z) {
        SDUi.need('g3k');
        var out = [];
        for (var i = 0; i < L.length; i++) {
            var tq = L[i], tw = spr(par, 'g3.spark', X(tq[0]), Y(tq[1]), { h: tq[2] * q, c: true }, z), tk = tw.getScale();
            var d0 = (i % 4) * 0.23 + (i % 3) * 0.11, per = 0.9 + (i % 3) * 0.18;
            tw.setOpacity(0); tw.setScale(tk * 0.3);
            tw.runAction(cc.sequence(cc.delayTime(t0 + i * 0.05), cc.spawn(cc.fadeIn(0.2), cc.scaleTo(0.25, tk).easing(cc.easeBackOut())),
                cc.delayTime(d0), cc.callFunc((function (sp, k, T) {
                    return function () {
                        sp.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(T * 0.5, k * 0.88), cc.fadeTo(T * 0.5, 215)),
                            cc.spawn(cc.scaleTo(T * 0.5, k * 1.1), cc.fadeTo(T * 0.5, 255)))));
                    };
                })(tw, tk, per))));
            out.push(tw);
        }
        return out;
    }

    /** Giữ số xu / ngọc thanh trên ở giá trị CŨ (trước thưởng) tới khi fly() đếm lên — thưởng đã cộng vào hồ sơ trước popup. */
    function hold(scr, rows) {
        var c = { t: -1e9, d: 1 }, P = scr.P, any = false;
        for (var i = 0; i < rows.length; i++) {
            if (rows[i].kind === 'coin') { c.coin = [P.coins - rows[i].n, P.coins - rows[i].n]; any = true; }
            if (rows[i].kind === 'gem') { c.gem = [P.gems - rows[i].n, P.gems - rows[i].n]; any = true; }
        }
        if (any) scr.cnt = c;
    }

    /**
     * Thiếu xu / ngọc (07/12, anh: "popup bé, title lệch, bị nút X đè — làm lại đẹp như mockup"): mockup Codex
     * runner-work/rl-g/mock/mock_noenough.png (px mockup SDTreasure.NE): khung to, tấm tiêu đề trong khung (X ở góc, không đè chữ),
     * tia vàng sau ĐỐNG ngọc / xu bung nảy, dòng "You need N" + icon (N = phần còn thiếu), dòng gợi ý, 2 nút: hồng NO THANKS (đóng) + xanh
     * GO TO SHOP (icon xe đẩy) mở cửa hàng đúng tab. kind 'coin' | 'gem'; need = số còn thiếu (không có thì bỏ dòng "You need").
     */
    function moneyPop(scr, kind, need) {
        var T = SDTreasure.T2, gem = kind === 'gem', R = SDTreasure.NE, q = R.q;
        var X = function (px) { return (px - R.c[0]) * q; }, Y = function (py) { return (R.c[1] - py) * q; };
        SDUi.need('g1k');
        var p = new SDUi.Pop(scr, R.f[0] * q, { title: gem ? T.noGems : T.noCoins, h: R.f[1] * q, titleSize: R.titleSz, dx: (R.c[0] - R.sc[0]) * q, dy: 10 - (R.c[1] - R.sc[1]) * q,
            plate: { w: R.plate[0] * q, h: R.plate[1] * q, top: R.plate[2] * q, kind: 'noenough' }, closeAt: [R.x[0] * q, R.x[1] * q, R.x[2] * q],
            onBack: function () { p.close(); }, close: function () { p.close(); } });
        // G3 08/12 (anh: "ánh sáng đằng sau gem chưa nổi như bản gốc"): quầng tia vàng = art Codex vẽ lại đúng quầng mockup (g3.glowNe, mờ
        // R.glowOp) xoay rất chậm + lõi trắng ngà (R.bloomKey, R.bloom [cỡ x quầng, mờ]) quay ngược thở nhẹ — màu từng vòng quanh đống đo
        // khớp mockup (g3/glowm.py); đống ngọc / xu Codex vẽ lại theo mockup
        SDUi.need('g3k'); SDUi.need('g2k');
        var ry = glow2(p.box, R, X, Y, q);
        var pile = spr(p.box, gem ? 'g3.gemPile' : 'g3.coinPile', X(R.pile[0]), Y(R.pile[1]), { h: R.pile[2] * q, c: true }, 3), pk = pile.getScale();
        pile.setVisible(false);
        pile.runAction(cc.sequence(cc.delayTime(0.16), cc.callFunc(function () { pile.setVisible(true); pile.setScale(pk * 0.3); }),
            cc.scaleTo(0.3, pk).easing(cc.easeBackOut())));
        var line = null, lic = null;
        if (need > 0) {
            // "You need N" + icon: cả cụm giữa khung (mockup: chữ 548..880, icon tâm 935)
            var str = T.youNeed + ' ' + SDText.num(need), ik = gem ? 'k2.ic.gem' : 'k2.ic.coin', icp = SDUi.contentPx(ik);
            line = p.text(str, R.needSz, 0, Y(R.need[1]), { plain: true, z: 5 });
            var lw = line.textW() * line.getScale(), iw = R.needIc[1] * q * icp.w / icp.h, gp = R.needGap * q, x0 = -(lw + gp + iw) * 0.5;
            SDUi.inkAt(line, str, R.needSz, x0 + lw * 0.5, Y(R.need[1]));
            lic = spr(p.box, ik, x0 + lw + gp + iw * 0.5, Y(R.needIc[0]), { h: R.needIc[1] * q, c: true }, 5);
        }
        var sub = p.text(gem ? T.getGemsSub : T.getCoinsSub, R.subSz, 0, Y(R.sub), { maxW: R.f[0] * q * 0.86, z: 5 });
        p.noBtn = p.kbtn('pink', X(R.btnL[0]), Y(R.btnL[1]), { w: R.btnL[2] * q, h: R.btnL[3] * q, text: T.noThanks, size: R.btnSz }, function () { p.close(); });
        p.shopBtn = p.kbtn('green', X(R.btnR[0]), Y(R.btnR[1]), { w: R.btnR[2] * q, h: R.btnR[3] * q, text: T.goShop, size: R.btnSz, icon: 'k11.ic.cart', iconH: R.btnR[3] * q * 0.48 }, function () {
            p.close();
            if (typeof SDShop === 'undefined') return;
            if (scr instanceof SDShop) scr._tab(gem ? 'gems' : 'coins');          // đang ở cửa hàng: đổi tab tại chỗ
            else SDShop.open(scr, gem ? 'gems' : 'coins');
        });
        p.open();
        scr.moneyP = p;
        p.sd = { rays: ry, pile: pile, line: line, icon: lic, sub: sub };
        return p;
    }

    /** Xem video thưởng rồi fn(); không có video -> chữ báo. */
    function video(scr, reason, near, fn) {
        SDAds.rewarded(reason, function (ok) {
            if (scr._leaving) return;
            if (ok) fn();
            else toast(scr, SDText.T.noVideo, near);
        });
    }

    return { Lay: Lay, spr: spr, tile: tile, starSize: starSize, starPlate: starPlate, textW: textW, pill: pill, reveal: reveal, setIcon: setIcon, lab: lab, plain9: plain9, toast: toast, sparkle: sparkle, stars: stars,
             countLabel: countLabel, countStep: countStep, fly: fly, hold: hold, rewardPop: rewardPop, moneyPop: moneyPop, video: video, sparkles: sparkles };
})();
SDTreasure.T2 = {
    noGems: 'NOT ENOUGH GEMS', noCoins: 'NOT ENOUGH COINS', getGems: 'GET GEMS', getCoins: 'GET COINS',
    getGemsSub: 'Get more gems in the shop!', getCoinsSub: 'Get more coins in the shop!', youNeed: 'You need', noThanks: 'NO THANKS',
    goShop: 'GO TO SHOP', collect: 'COLLECT'
};
// popup THIẾU NGỌC / XU (mockup Codex runner-work/rl-g/mock/mock_noenough.png 1536 x 1024; G3 08/12: VÙNG MÀN = y 70..926 (dải xám
// trên / dưới) = 500 đv -> q = 500 / 856, sc tâm màn mockup; khối đặt theo tâm khung c so sc (trước q = 500 / 1024: popup nhỏ 0,84 x); đo lưới
// runner-work/rl-g/g1/v_ne_grid.png): khung f [rộng, cao] tâm c; tấm [rộng, cao, tâm dưới mép trên]; X [cách mép phải, cách mép trên,
// rộng]; tia / đống [tâm x, tâm y, cao]; need = dòng "You need" [-, tâm y], needIc [tâm y, cao]; sub tâm y; nút [tâm x, tâm y, rộng, cao]
SDTreasure.NE = {
    q: 500 / 856, sc: [768, 498], c: [760, 530], f: [776, 584], plate: [692, 95, 66.3], titleSz: 29.9, x: [23, 10, 92],
    rays: [765, 455, 540], glowOp: 110, bloomKey: 'g2.glow', bloom: [0.9, 255], pile: [765, 460, 170], need: [0, 576], needSz: 34.7, needIc: [578, 60], needGap: 14, sub: 635, subSz: 21.5,
    btnL: [579, 730, 322, 89], btnR: [927, 730, 345, 89], btnSz: 27.5
};
// popup NHẬN THƯỞNG (mockup Codex runner-work/rl-g/mock/mock_reward.png; lưới runner-work/rl-g/g1/v_rw_grid.png): như NE; pill = viên
// kem [tâm x, tâm y, rộng, cao], pillIc = [tâm x icon, cao], num = [tâm x chữ +N], tw = lấp lánh [x, y, cao] (x sparkK); bgOp / bgRock = mờ / lắc (độ) nền sáng g3.rwBg, haloOp = mờ quầng ôm đống,
// trail = xu bay + vệt cong (coinTrail: from / to px mockup, h cao xu, t giây bay, wait nghỉ)
// pile2 / pile2Up = đống thu / nhích lên (x cao đống) khi nhiều dòng thưởng
// G4 08/12: tấm tiêu đề NE / RW đo lại CẢ TẤM bằng điểm ảnh (viền tối ngoài .. viền tối ngoài, cột tránh chữ / sao, như G3 đo Cài đặt
// 224..318): NE 256,5..352 (95 px, tâm 66,3 dưới mép trên khung 238), RW 271..366 (95 px, tâm 63,5 dưới 255) — RW trước 85 (thấp hơn
// mockup 10 px = 1,65 % cao khung: G1 đo nhầm thân đỏ + 1 viền), NE trước 94 / 67
SDTreasure.RW = {
    q: 500 / 856, sc: [768, 498], c: [760, 557.5], f: [590, 605], plate: [530, 95, 63.5], titleSz: 35.9, x: [25, 15, 80],
    bgOp: 225, bgRock: 4, haloOp: 255, haloW: 1.1,
    trail: { from: [880, 455], to: [1025, 402], h: 82, t: 0.75, wait: 1.7 }, pile: [760, 500, 205], pile2: 0.72, pile2Up: 0.14, pill: [760, 663, 376, 97], pillIc: [670, 75], num: [807], numSz: 37.1,
    btn: [759, 774, 388, 92], btnSz: 34.7,
    tw: [[555, 475, 60], [615, 415, 34], [920, 415, 56], [965, 495, 30], [550, 590, 30], [970, 585, 32]], sparkK: 1.15
};
