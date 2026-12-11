// FILE: src/jsGames/SweetDash/SDTreasure.js
/**
 * Màn TREASURES của Gummy Rush (mã SweetDash) — khuôn mockup runner-work/mock2/g3_treasures.png anh duyệt; toạ độ ĐO bằng script
 * (runner-work/phaseB/S2/measure_s2.py -> bảng SDTreasure.M, px mockup 1536 x 1024, màn mockup x 6..1531 y 55..997).
 *   - Trái: khung kem viền sọc + tấm tiêu đề "TREASURES"; viên "EQUIPPED" + 2 ô đeo tròn (ô 3 khoá tới cấp SDData.SLOT3_LV:
 *     "Lv.10"); viên "INVENTORY n/16" + lưới 2 x 5 thẻ theo ĐỘ HIẾM (khung thẻ màu độ hiếm, icon kho báu, huy hiệu sao "Lv.N" =
 *     số sao) — có hơn 10 món thì viên trang "1/2" lật trang; viên chú thích "Tên - hiệu ứng" (SDData.treVal theo sao).
 *   - Phải: máy bốc kho báu trên bục (kit k_machine đóng / mở), nút vàng "DRAW TREASURE" (30 ngọc; có vé quà ngày thì dùng vé
 *     trước — icon rương bí ẩn x số vé), nút xanh "FREE DRAW" (video, mỗi 3 h; chưa tới giờ = nút xám) + viên "Ready in ...".
 *   - Chạm thẻ / ô đeo: popup chi tiết (độ hiếm, 5 sao, bản trùng tới sao sau, hiệu ứng hiện tại + sao sau) + EQUIP / REMOVE; đeo
 *     khi 3 ô đầy (hoặc 2 ô) thì chọn ô: các ô nhún, chạm ô = đeo vào đó (SDMeta.equip).
 *   - Bốc (wow): máy đóng lại, rung, bật nắp + chớp sáng + tia quay + lấp lánh, món bay lên phóng to, popup kết quả (MỚI / LÊN
 *     SAO: sao hiện lần lượt, sao mới bung / ĐỦ 5 SAO: đổi xu đếm số, xu bay lên thanh trên).
 * Dùng chung cho màn S2 (SDShop / SDMissions): SDTreasure.U (Lay = đổi px mockup -> đv theo cỡ màn, plain9 = khung kem TRƠN 9
 * mảnh, fly = xu / ngọc bay lên thanh trên + đếm số, rewardPop, moneyPop, toast, video). SDTreasure.open(ctl).
 */
var SDTreasure = SDScreen.extend({
    build: function () {
        var self = this, M = SDTreasure.M, U = SDTreasure.U;
        SDUi.need('ui2'); SDUi.need('items');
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
              size: this.tx(M.titleSz) });
        this.pn = pn;
        this._reg('khung', pn, pn.sdW, pn.sdH, 'body');
        this._reg('tam tieu de', pn.plate, pn.plate.sdW, pn.plate.sdH, 'top');
        // ---- EQUIPPED + 3 ô
        var eq = U.pill(this.body, SDTreasure.T.equipped, M.eqPill[2] * k, { h: M.eqPill[3] * k, size: this.tx(M.eqSz), z: 3 });
        eq.setPosition(xl(M.eqPill[0]), L.y(M.eqPill[1]));
        this._reg('vien EQUIPPED', eq, eq.sdW, eq.sdH, 'panel');
        this._txt('EQUIPPED', eq.lb, eq);
        this.slots = [];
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
        U.reveal(this, seq, 0.08);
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
        var sp = SDArt.sprite(key), g = SDKit.piece(SDKit.A[key].f), fs = SDArt.frameSize(SDArt.frame(SDKit.A[key].f));
        sp.setScale(this.mcK);
        // neo đáy hộp nội dung (máy đứng trên bục); tâm ngang hộp nội dung
        if (g) sp.setAnchorPoint((g.bx0 + g.bx1) * 0.5 / fs.w, (fs.h - g.by1) / fs.h);
        sp.setPosition(this.mcX, this.L.y(SDTreasure.M.machine[1] + SDTreasure.M.machine[3] * 0.5));
        this.body.addChild(sp, 3);
        return sp;
    },

    /** Ô đeo i: tròn kem (ô 3 khoá tới cấp SLOT3_LV: ô khoá kit4 — ổ khoá trên, chừa chỗ "Lv.10" dưới); bấm = popup chi tiết / chọn ô. */
    _slot: function (i, x, y, d) {
        var self = this, U = SDTreasure.U;
        var b = SDUi.btn(this, this.body, null, x, y, { w: d, h: d, z: 4 }, function () { self._tapSlot(i); });
        var bg = U.spr(b.n, 'k2.slot', 0, 0, { w: d }, 0), lk = U.spr(b.n, 'k4.tre.lock', 0, 0, { w: d }, 0);
        var ic = new cc.Sprite();
        b.n.addChild(ic, 2);
        var lv = U.lab(b.n, SDText.T.lv + SDData.SLOT3_LV, this.tx(SDTreasure.M.lockSz), 0, -d * 0.3, { color: [86, 9, 5], plain: true }, 3);
        var s = { b: b, n: b.n, bg: bg, lk: lk, ic: ic, lv: lv, d: d, id: null };
        this._reg('o deo ' + (i + 1), b.n, d, d, 'panel', 0.5, b);
        if (i === 2) this._txt('Lv.10', lv, b.n, d * 0.7);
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
            s.bg.setVisible(!lock); s.lk.setVisible(lock); s.lv.setVisible(lock);
            s.ic.setVisible(!!s.id);
            if (s.id) U.setIcon(s.ic, 'k2.tre.' + s.id, s.d * 0.7);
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
            c.star = null;
            return;
        }
        var row = SDData.treasure(id);
        c.glow = U.spr(box, 'fx.glow', 0, 0, { h: c.h * 1.45 }, 0);
        c.glow.setVisible(this.sel === id);
        SDUi.card(box, SDUi.rarOf(row), c.w, c.h, { k: 0.55, z: 1 });
        U.spr(box, 'k2.tre.' + id, 0, c.h * 0.06, { h: c.h * 0.7 }, 2);
        var bh = M.badge[3] * k, tw = U.textW('Lv.5', this.tx(M.badgeSz)), bw = Math.max(M.badge[2] * k, bh * 1.15 + tw + bh * 0.35);
        var bd = SDUi.hslice(box, 'pillCream', bw, { h: bh, z: 3 });
        bd.setPosition(Math.min(M.badge[0] * k, c.w * 0.5 - bw * 0.5 - 1), -M.badge[1] * k);
        U.spr(bd, 'k2.ic.star', -bw * 0.5 + bh * 0.55, 0, { h: bh * 1.05 }, 2);
        var tx0 = -bw * 0.5 + bh * 1.1, tx1 = bw * 0.5 - bh * 0.3;
        c.star = U.lab(bd, '', this.tx(M.badgeSz), (tx0 + tx1) * 0.5, bh * 0.04, { color: SDUi.MAROON, plain: true }, 3);
        c.badgeW = tx1 - tx0;
        this.txts.push({ nm: 'sao the', lb: c.star, n: bd, x0: tx0, x1: tx1, cell: c });
        this._badge(c);
    },

    _badge: function (c) {
        if (!c.id || !c.star) return;
        c.star.setText(SDText.T.lv + (this.P.tre.own[c.id] | 0));
        SDArt.fit(c.star, c.badgeW);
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
        var cd = SDUi.card(p.box, rar, 96, 104, { k: 0.6, z: 3 });
        cd.setPosition(-72, 46);
        U.spr(cd, 'k2.tre.' + id, 0, 4, { h: 74 }, 4);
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
        if (how === 'gems' && (P.gems | 0) < SDData.DRAW_GEMS) { U.moneyPop(this, 'gem'); return; }
        this._doDraw(how);
    },

    _doDraw: function (how) {
        var self = this, P = this.P;
        var r = SDMeta.draw(P, how);
        if (!r || typeof r !== 'object') {
            if (r === 'money') SDTreasure.U.moneyPop(this, 'gem');
            else SDTreasure.U.toast(this, SDTreasure.T.fail, this.drawBtn.n);
            return null;
        }
        SDSave.flush();
        this.lastDraw = r;
        if (r.coins) SDTreasure.U.hold(this, [{ kind: 'coin', n: r.coins }]);
        this.refreshTop();
        this._drawBtns();
        this._busy = true;
        this._anim(r, function () {
            self._busy = false;
            self.sel = r.id;
            self._refresh();
            self._result(r);
        });
        return r;
    },

    /** Máy: đóng + rung 0,55 s -> bật nắp, chớp, tia, lấp lánh -> món bay lên phóng to -> xong (1,6 s). */
    _anim: function (r, done) {
        var self = this, U = SDTreasure.U, sh = this.mcShut, op = this.mcOpen, k = this.mcK, x = this.mcX, y = this.mcY;
        var M = SDTreasure.M, mh = M.machine[3] * this.L.k;
        op.setVisible(false); sh.setVisible(true);
        sh.stopAllActions();
        sh.setPosition(x, op.getPositionY());
        SDSound.play('button');
        var dx = 4 * this.L.g;
        sh.runAction(cc.sequence(cc.moveBy(0.05, cc.p(dx, 0)), cc.moveBy(0.1, cc.p(-2 * dx, 0)), cc.moveBy(0.1, cc.p(2 * dx, 0)),
            cc.moveBy(0.1, cc.p(-2 * dx, 0)), cc.moveBy(0.1, cc.p(2 * dx, 0)), cc.moveBy(0.05, cc.p(-dx, 0)), cc.callFunc(function () {
                sh.setVisible(false); op.setVisible(true);
                op.setScale(k * 0.92);
                op.runAction(cc.scaleTo(0.25, k).easing(cc.easeBackOut()));
                SDSound.play('power');
                var fl = U.spr(self, 'fx.flash', x, y + mh * 0.2, { h: mh * 0.8 }, 40);
                fl.setScale(fl.getScale() * 0.3);
                fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, fl.getScale() * 4), cc.fadeOut(0.3)), cc.removeSelf()));
                self.rays.setOpacity(230);
                self.rays.runAction(cc.sequence(cc.delayTime(0.9), cc.fadeTo(0.5, 120)));
                U.sparkle(self, op, 10, mh * 0.5);
                var it = U.spr(self, 'k2.tre.' + r.id, x, y + mh * 0.25, { h: mh * 0.3 }, 41), ik = it.getScale();
                it.setScale(ik * 0.3);
                var gl = U.spr(self, 'fx.glow', x, y + mh * 0.25, { h: mh * 0.6 }, 40);
                gl.setOpacity(0);
                gl.runAction(cc.sequence(cc.fadeTo(0.2, 220), cc.delayTime(0.55), cc.fadeOut(0.2), cc.removeSelf()));
                gl.runAction(cc.moveBy(0.45, cc.p(0, mh * 0.45)));
                it.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, cc.p(0, mh * 0.45)), cc.scaleTo(0.45, ik * 1.25).easing(cc.easeBackOut())),
                    cc.delayTime(0.3), cc.spawn(cc.scaleTo(0.2, ik * 0.4), cc.fadeOut(0.2)), cc.removeSelf()));
            }), cc.delayTime(0.95), cc.callFunc(done)));
    },

    /** Popup kết quả bốc: MỚI / LÊN SAO (sao hiện lần lượt, sao mới bung + lấp lánh) / ĐỦ SAO -> xu (đếm số + bay lên thanh trên). */
    _result: function (r) {
        var self = this, P = this.P, U = SDTreasure.U, T = SDTreasure.T, row = SDData.treasure(r.id), rar = SDUi.rarOf(row);
        var title = r.isNew ? T.isNew : (r.up ? T.starUp : (r.coins ? T.maxed : T.dupT));
        var p = new SDUi.Pop(this, 280, { title: title, h: 316, titleSize: 24, onBack: function () { p.close(); } });
        var cd = SDUi.card(p.box, rar, 104, 112, { k: 0.6, z: 3 });
        cd.setPosition(0, 56);
        var ic = U.spr(cd, 'k2.tre.' + r.id, 0, 4, { h: 80 }, 4), ik = ic.getScale();
        ic.setScale(ik * 0.2);
        ic.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.35, ik).easing(cc.easeBackOut())));
        U.sparkle(this, cd, 8, 60, true);
        p.text(SDTreasure.title(r.id), 20, 0, 0, { maxW: 250 });
        var rp = SDUi.rarPill(p.box, rar, 110, { h: 21, size: 14, z: 4 });
        rp.setPosition(0, -24);
        U.stars(p.box, 0, -50, r.stars, 21, 0.35, r.up ? r.stars - 1 : -1, this);
        var by = -p.h * 0.5 + 40;
        if (r.coins) {
            var cl = p.text('+0', 20, 12, -78, {});
            U.spr(p.box, 'k2.ic.coin', -30, -78, { h: 22 }, 5);
            U.countLabel(this, cl, 0, r.coins, '+', 0.9, 0.5);
        } else {
            p.text(SDTreasure.effect(r.id, r.stars), 14, 0, -78, { maxW: 250 });
        }
        var n3 = SDMeta.slots(P), freeSlot = -1, i;
        for (i = 0; i < n3; i++) if (!(P.tre.eq[i] && P.tre.own[P.tre.eq[i]])) { freeSlot = i; break; }
        var ok = function () {
            var at = cd.getParent().convertToWorldSpace(cd.getPosition());
            p.close();
            if (r.coins) U.fly(self, 'coin', r.coins, at);
        };
        if (r.isNew && freeSlot >= 0) {
            p.kbtn('yellow', -66, by, { w: 118, h: 44, text: T.equip, size: 19 }, function () { p.close(); self._equip(freeSlot, r.id); });
            p.kbtn('green', 66, by, { w: 118, h: 44, text: 'OK', size: 20 }, ok);
        } else {
            p.kbtn('green', 0, by, { w: 150, h: 44, text: 'OK', size: 20 }, ok);
        }
        SDSound.play(r.isNew || r.up ? 'best' : 'coin');
        p.open();
        this.resultPop = p;
        return p;
    }
});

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

SDTreasure.T = {
    title: 'TREASURES', equipped: 'EQUIPPED', inventory: 'INVENTORY', draw: 'DRAW TREASURE', free: 'FREE DRAW', readyIn: 'Ready in',
    readyNow: 'Free every 3h', wait: 'Free draw not ready yet', tapHint: 'Tap a treasure to see it', emptyHint: 'Draw treasures to fill your bag!',
    pick: 'Tap a slot to equip', equip: 'EQUIP', remove: 'REMOVE', copies: 'Copies', maxStars: 'MAX STARS', next: 'Next:',
    isNew: 'NEW TREASURE!', starUp: 'STAR UP!', maxed: 'MAX STARS!', dupT: 'DUPLICATE', fail: 'Try again'
};

// px mockup g3_treasures (1536 x 1024): [tâm x, tâm y, rộng, cao]; cỡ chữ = đv ở g = 1 (đo chiều cao chữ hoa, measure_s2.py)
SDTreasure.M = {
    screen: [6, 55, 1531, 997], top: 172, bot: 988, needW: 1385,
    panel: [459.5, 606, 845, 764], plate: [479.5, 217, 667, 86], titleSz: 35.6,
    eqPill: [463.5, 296, 293, 48], eqSz: 21.0, slots: [[249, 416], [461.5, 416], [674, 416]], slotD: 196, lockSz: 16.2,
    invZone: [460, 745, 796, 424], invPill: [464.5, 555, 319, 48], invSz: 22.2, pagePill: [722, 555, 92], pageSz: 16,
    cols: [160.5, 313.5, 466.5, 619.5, 772.5], rows: [664, 813.5], tile: [142, 134], badge: [25.5, 46, 72, 36], badgeSz: 12.5,
    info: [463.5, 921.5, 572, 46], infoSz: 15.6,
    pedestal: [1162, 616, 492, 112], machine: [1175, 408.5, 394, 407],
    draw: [1163, 721, 456, 124], drawT: [1167, 688.5], drawSz: 24.6, drawN: [1191.5, 737], drawNSz: 26.4, drawIc: [1121, 738.5, 58, 51],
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
        var K = 500 / (sc[3] - sc[1]), barB = scr._tY(74);
        var gW = (scr.W - 2 * scr.S - 16) / (o.w * K), gH = (barB - 6 - 2) / ((o.bot - o.top) * K);
        var g = Math.min(1, gW, gH);
        this.K = K; this.g = g; this.k = K * g; this.sc = sc; this.HH = scr.HH;
        // khối (o.top .. o.bot px) giữa dải trống [2, đáy thanh trên - 6]: g = 1 gần như trùng mockup, màn thu (4:3) không hở đáy
        var H = (o.bot - o.top) * this.k, hi = barB - 6, lo = 2;
        var yTop = Math.min(hi, (hi + lo) * 0.5 + H * 0.5);
        this.dy = scr.HH - (o.top - sc[1]) * this.k - yTop;
    }
    Lay.prototype.y = function (py) { return this.HH - (py - this.sc[1]) * this.k - this.dy; };

    /** Sprite khoá `key` cỡ o.w / o.h (đv, theo hộp nội dung) tâm (x, y). */
    function spr(par, key, x, y, o, z) {
        var sp = SDArt.sprite(key), c = SDUi.contentPx(key), s = o && o.w ? o.w / c.w : (o && o.h ? o.h / c.h : sp.getScale());
        sp.setScale(s); sp.sdK = s;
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

    /** scr.reveal chỉ cho node ĐANG hiện (node ẩn theo trạng thái — nút xám / viên trang — không bị reveal bật lại). */
    function reveal(scr, nodes, t0) {
        var out = [];
        for (var i = 0; i < nodes.length; i++) if (nodes[i] && nodes[i].isVisible()) out.push(nodes[i]);
        scr.reveal(out, t0);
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
    function rewardPop(scr, title, rows, done) {
        var p = new SDUi.Pop(scr, 270, { title: title, h: 236, titleSize: 24, onBack: function () { ok(); } });
        var ICON = { coin: 'k2.ic.coin', gem: 'k2.ic.gem', tk: 'k2.ic.chestQ' }, i, y0 = (rows.length - 1) * 22 + 6;
        var pos = [];
        for (i = 0; i < rows.length; i++) {
            var y = y0 - i * 44, r = rows[i];
            var ic = spr(p.box, ICON[r.kind] || 'k2.ic.coin', -46, y, { h: 34 }, 5);
            var l = p.text('+0', 26, 22, y, {});
            countLabel(scr, l, 0, r.n, '+', 0.6, 0.2 + i * 0.2);
            ic.setVisible(false);
            ic.runAction(cc.sequence(cc.delayTime(0.15 + i * 0.2), cc.show(), cc.scaleTo(0.12, ic.getScale() * 1.3), cc.scaleTo(0.15, ic.getScale())));
            pos.push(ic);
            sparkle(scr, ic, 6, 30, true);
        }
        var closed = false;
        hold(scr, rows);
        var ok = function () {
            if (closed) return;
            closed = true;
            var pts = [];
            for (var j = 0; j < rows.length; j++) pts.push(pos[j].getParent().convertToWorldSpace(pos[j].getPosition()));
            p.close();
            for (j = 0; j < rows.length; j++) if (rows[j].kind === 'coin' || rows[j].kind === 'gem') fly(scr, rows[j].kind, rows[j].n, pts[j]);
            if (done) done();
        };
        p.kbtn('green', 0, -p.h * 0.5 + 40, { w: 140, h: 44, text: 'OK', size: 21 }, ok);
        SDSound.play('best');
        p.open();
        scr.rewardP = p;
        return p;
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

    /** Thiếu xu / ngọc: popup + nút mở cửa hàng đúng tab (SDShop.open). kind 'coin' | 'gem'. */
    function moneyPop(scr, kind) {
        var T = SDTreasure.T2, gem = kind === 'gem';
        var p = new SDUi.Pop(scr, 250, { title: gem ? T.noGems : T.noCoins, h: 226, titleSize: 22,
            onBack: function () { p.close(); }, close: function () { p.close(); } });
        spr(p.box, gem ? 'k2.ic.gems' : 'k2.ic.coins', 0, 28, { h: 62 }, 5);
        p.text(gem ? T.getGemsSub : T.getCoinsSub, 15, 0, -18, { maxW: 220 });
        p.kbtn('green', 0, -p.h * 0.5 + 40, { w: 160, h: 44, text: gem ? T.getGems : T.getCoins, size: 19 }, function () {
            p.close();
            if (typeof SDShop === 'undefined') return;
            if (scr instanceof SDShop) scr._tab(gem ? 'gems' : 'coins');          // đang ở cửa hàng: đổi tab tại chỗ
            else SDShop.open(scr, gem ? 'gems' : 'coins');
        });
        p.open();
        scr.moneyP = p;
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

    return { Lay: Lay, spr: spr, textW: textW, pill: pill, reveal: reveal, setIcon: setIcon, lab: lab, plain9: plain9, toast: toast, sparkle: sparkle, stars: stars,
             countLabel: countLabel, countStep: countStep, fly: fly, hold: hold, rewardPop: rewardPop, moneyPop: moneyPop, video: video };
})();
SDTreasure.T2 = {
    noGems: 'NOT ENOUGH GEMS', noCoins: 'NOT ENOUGH COINS', getGems: 'GET GEMS', getCoins: 'GET COINS',
    getGemsSub: 'Get more gems in the shop', getCoinsSub: 'Get more coins in the shop'
};
