// FILE: src/jsGames/SweetDash/SDMissions.js
/**
 * Màn MISSIONS của Gummy Rush (mã SweetDash) — khuôn mockup runner-work/mock2/g5_missions.png anh duyệt; toạ độ ĐO bằng script
 * (runner-work/phaseB/S2/measure_s2.py -> bảng SDMissions.M, px mockup, màn mockup x 5..1530 y 75..963).
 *   - Khung kem viền sọc + tấm tiêu đề "MISSIONS"; tab DAILY / ACHIEVEMENTS; viên "Resets in Xh Ym" (tới 00:00 giờ máy).
 *   - DAILY: hộp "Daily progress / N / 10 points" + thanh 3 lớp hồng sọc (0..tổng điểm 5 nhiệm vụ) + 3 rương gỗ / bạc / vàng ở mốc
 *     3 / 6 / 9 (SDData.CHESTS): đủ điểm = rương nhún + quầng, chạm = SDMeta.claimChest -> popup thưởng (đếm số) -> xu / ngọc bay
 *     lên thanh trên; đã nhận = dấu tích. 5 hàng nhiệm vụ (SDMeta.missions: chữ SDData.MISSIONS[].text thay {n}, thanh tiến độ
 *     xanh + "x / y", điểm sao, GO xám (về sảnh chơi) / dấu tích khi xong — nhiệm vụ cộng điểm tự động cuối ván).
 *   - ACHIEVEMENTS: 7 hàng (SDMeta.achList: chữ SDData.ACH[].text thay {n} bậc kế, thanh, thưởng xu + ngọc bậc kế, CLAIM xanh ->
 *     SDMeta.claimAch -> popup thưởng / GO xám / dấu tích hết bậc).
 *   - Trang trí trái: hero + thú đang dùng ló sau mép khung (như mockup Gummy + cupcake) — màn hẹp không đủ chỗ thì ẩn.
 * API: SDMissions.open(owner, tab 'daily' | 'ach'); SDMissions.count(P) = số rương + thành tích nhận được (chấm đỏ nút MISSIONS
 * sảnh: SDMissions.badge(nút, cỡ) — viên đỏ chữ trắng số đếm).
 */
var SDMissions = SDScreen.extend({
    build: function () {
        var self = this, M = SDMissions.M, U = SDTreasure.U, T = SDMissions.T;
        SDUi.need('ui2'); SDUi.need('items');
        var L = this.L = new U.Lay(this, M.screen, { w: M.panel[2] + 20, top: M.top, bot: M.bot });
        var k = L.k, g = L.g;
        this.tx = function (s) { return Math.max(SDLobby.MIN_TXT, s * g); };
        this.reg = []; this.txts = []; this.rowBtns = []; this.rows = [];
        // tâm khung: lệch phải như mockup (chừa chỗ hero ló), màn hẹp thì kéo vào cho khung trong màn
        var half = M.panel[2] * k * 0.5, cx = this.W * 0.5 + (M.panel[0] - (M.screen[0] + M.screen[2]) * 0.5) * k;
        cx = Math.max(this.S + 4 + half, Math.min(this.W - this.S - 4 - half, cx));
        var X = function (px) { return cx + (px - M.panel[0]) * k; };
        this.X = X;
        var pn = this.panel(cx, L.y(M.panel[1]), M.panel[2] * k, M.panel[3] * k, T.title,
            { plateW: M.plate[2] * k, plateH: M.plate[3] * k, plateY: (M.plate[1] - (M.panel[1] - M.panel[3] * 0.5)) * k, size: this.tx(M.titleSz), crown: SDScreen.crownOf(M, k) });
        pn.plate.setPositionX((M.plate[0] - M.panel[0]) * k);
        this.pn = pn;
        this._reg('khung', pn, pn.sdW, pn.sdH, 'body');
        this._reg('tam tieu de', pn.plate, pn.plate.sdW, pn.plate.sdH, 'top');
        // tab + viên giờ
        this.tabs = [];
        var ids = ['daily', 'ach'], i;
        for (i = 0; i < 2; i++) {
            (function (n) {
                var tm = M.tabs[n];
                var t = SDUi.tab(self, self.body, X(tm[0]), L.y(tm[1]), tm[2] * k, T.tabs[n], false, function () { self._tab(ids[n]); },
                    { h: tm[3] * k, size: self.tx(tm[4]), z: 4 });
                t.id = ids[n];
                self.tabs.push(t);
                self._reg('tab ' + T.tabs[n], t.b.n, tm[2] * k, tm[3] * k, 'panel', 0.5, t.b);
                self._txt('tab ' + T.tabs[n], t.b.lb, t.b.n, tm[2] * k);
            })(i);
        }
        var rs = U.pill(this.body, T.resets + ' 23h 59m', M.reset[2] * k, { h: M.reset[3] * k, size: this.tx(M.resetSz), z: 4 });
        rs.setPosition(X(M.reset[0]), L.y(M.reset[1]));
        this.resetPill = rs;
        this._reg('vien gio', rs, rs.sdW, rs.sdH, 'panel');
        this._txt('Resets', rs.lb, rs);
        // Gummy (kit4) ló sau mép trái khung + thú đang dùng bay trên đầu (trang trí như mockup g5)
        this._deco(cx - half);
        this._tab(this.o.tab || 'daily', true);
        this._clock();
        var seq = [pn, this.tabs[0].b.n, this.tabs[1].b.n, rs];
        for (i = 0; i < this.rows.length; i++) seq.push(this.rows[i]);
        U.reveal(this, seq, 0.08);
        this.reopen = function (ctl) { return new SDMissions(ctl, { tab: self.cur }); };
    },

    _reg: SDTreasure.prototype._reg,
    _txt: SDTreasure.prototype._txt,

    onUpdate: function (dt) {
        this.tk2 = (this.tk2 || 0) + dt;
        if (this.tk2 >= 1) { this.tk2 = 0; this._clock(); }
        SDTreasure.U.countStep(this, dt);
    },

    /** "Resets in 6h 12m" — tới 00:00 giờ máy (nhiệm vụ ngày theo SDMeta.dayId). */
    _clock: function () {
        var t = SDMeta.now(), d = new Date(t), nx = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
        var s = SDMissions.T.resets + ' ' + SDMeta.left(Math.max(60, (nx - t) / 1000));
        if (s !== this._clk) {
            this._clk = s;
            this.resetPill.lb.setScale(1);
            this.resetPill.lb.setText(s);
            SDArt.fit(this.resetPill.lb, this.resetPill.sdW - this.resetPill.sdH * 0.9);
        }
        this.resetPill.setVisible(this.cur === 'daily');
    },

    _deco: function (panelL) {
        var M = SDMissions.M, L = this.L, k = L.k, P = this.P;
        var PT = SDParts.use(P.hero, P.pet, true).PT;         // nạp trang thú (giữ trang sảnh hero đang dùng; chưa tải -> mặc định)
        // Gummy ló (kit4, mockup g5): cạnh phải THẲNG nấp sau viền sọc khung (mép phải M.peek[0] px), đỉnh mũ M.peek[1], cao M.peek[2]
        var pl0 = M.panel[0] - M.panel[2] * 0.5, xr = panelL + (M.peek[0] - pl0) * k, ph0 = M.peek[2] * k;
        var pk = ph0 / SDUi.contentPx('k4.gummy.peek').h, pw = SDUi.contentPx('k4.gummy.peek').w * pk;
        if (xr - pw * 0.6 < this.S + 4) return;               // màn hẹp: không đủ chỗ ló -> ẩn
        var sp = SDArt.sprite('k4.gummy.peek'), g = SDKit.piece(SDKit.A['k4.gummy.peek'].f), fs = SDArt.frameSize(SDArt.frame(SDKit.A['k4.gummy.peek'].f));
        // neo = góc dưới phải NỘI DUNG (thở theo chiều cao, cạnh thẳng đứng yên sau viền khung)
        if (g) sp.setAnchorPoint(g.bx1 / fs.w, (fs.h - g.by1) / fs.h);
        sp.setScale(pk);
        sp.setPosition(xr, L.y(M.peek[1] + M.peek[2]));
        this.body.addChild(sp, 0);
        this.hero = sp;
        sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, pk, pk * 1.025), cc.scaleTo(1.1, pk, pk))));
        if (PT) {
            // thú bay trên mũ Gummy: cao THÂN M.pet[2] px mockup (ong bánh nhỏ g5 ~100 px cả cánh = thân 93)
            var pt = new cc.Sprite(), ph = M.pet[2] * k;
            SDSkins.setFrame(pt, PT.show.f[0]);
            pt.setScale(ph / Math.max(1, PT.ch));
            var px = panelL + (M.pet[0] - M.panel[0] + M.panel[2] * 0.5) * k;
            pt.setPosition(Math.max(this.S + ph * 0.5, px), L.y(M.pet[1]));
            this.body.addChild(pt, 0);
            this.pet = pt;
            pt.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.8, cc.p(0, 5)), cc.moveBy(0.8, cc.p(0, -5)))));
        }
    },

    /** Đổi tab: dựng lại phần thân (gỡ nút cũ khỏi danh sách chạm). */
    _tab: function (id, first) {
        var i;
        if (this._busy) return;
        for (i = 0; i < 2; i++) this.tabs[i].set(this.tabs[i].id === id);
        this.cur = id;
        for (i = 0; i < this.rowBtns.length; i++) { var j = this.btns.indexOf(this.rowBtns[i]); if (j >= 0) this.btns.splice(j, 1); }
        this.rowBtns = [];
        this.achBtns = {};
        for (i = 0; i < this.rows.length; i++) this.rows[i].removeFromParent(true);
        this.rows = [];
        this.chests = [];
        this.reg = this.reg.filter(function (r) { return r.grp !== 'row' && r.grp !== 'prog' && r.grp !== 'rowbtn'; });
        this.txts = this.txts.filter(function (t) { return !t.row; });
        if (id === 'daily') this._daily(); else this._ach();
        if (this.resetPill) this.resetPill.setVisible(id === 'daily');
        if (!first) SDTreasure.U.reveal(this, this.rows.slice(), 0.02);
    },

    _rowNode: function (x, y, z) {
        var n = new cc.Node();
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        n.setPosition(x, y);
        this.body.addChild(n, z || 3);
        this.rows.push(n);
        return n;
    },

    // ================================================================== DAILY
    _daily: function () {
        var self = this, P = this.P, M = SDMissions.M, U = SDTreasure.U, T = SDMissions.T, L = this.L, k = L.k, X = this.X, i;
        var Ms = SDMeta.missions(P), tot = 0;
        for (i = 0; i < Ms.list.length; i++) tot += Ms.list[i].d;
        this.tot = tot;
        // hộp tiến độ
        var pr = this._rowNode(X(M.prog[0]), L.y(M.prog[1]), 3);
        U.plain9(pr, 'k2.day.big', M.prog[2] * k, M.prog[3] * k, { z: 0, cap: 30 });
        this._reg('hop tien do', pr, M.prog[2] * k, M.prog[3] * k, 'row');
        var lx = (M.progTx - M.prog[0]) * k;
        var t1 = U.lab(pr, T.daily, this.tx(M.progSz1), lx, (M.prog[1] - M.progT1) * k, { color: SDUi.MAROON, plain: true, ax: 0 }, 2);
        var t2 = U.lab(pr, Math.min(Ms.pts, tot) + ' / ' + tot + ' ' + T.points, this.tx(M.progSz2), lx, (M.prog[1] - M.progT2) * k,
            { color: SDUi.MAROON, plain: true, ax: 0 }, 2);
        this.progLb = t2;
        var bx0 = (M.bar[0] - M.prog[0]) * k, bw = M.bar[2] * k;
        this.txts.push({ nm: 'Daily progress', lb: t1, n: pr, x0: lx, x1: bx0 - bw * 0.5 - 4, row: 1 }, { nm: 'diem', lb: t2, n: pr, x0: lx, x1: bx0 - bw * 0.5 - 4, row: 1 });
        var bar = SDUi.kbar(pr, bx0, (M.prog[1] - M.bar[1]) * k, bw, 'pink', { h: M.bar[3] * k, z: 2, light: true });
        bar.setPct(Math.min(1, Ms.pts / tot) * 100);
        this.bar = bar;
        var KEYS = ['k2.ic.chestWood', 'k2.ic.chestSilver', 'k2.ic.chestGold'];
        for (i = 0; i < SDData.CHESTS.length && i < 3; i++) {
            (function (n) {
                var C = SDData.CHESTS[n], fx = bx0 - bw * 0.5 + bw * C.at / tot, cy = (M.prog[1] - M.chestY) * k;
                var mk = U.pill(pr, String(C.at), M.mark[0] * k, { h: M.mark[1] * k, size: self.tx(M.markSz), z: 4 });
                mk.setPosition(fx, (M.prog[1] - M.bar[1]) * k);
                var can = Ms.pts >= C.at && !Ms.chest[n], got = !!Ms.chest[n];
                var b = SDUi.btn(self, pr, null, fx, cy, { w: M.chestH * k * 1.4, h: M.chestH * k, hitW: 60, hitH: 56, z: 5 }, function () { self._chest(n); });
                var gl = U.spr(b.n, 'fx.glow', 0, 0, { h: M.chestH * k * 2.2 }, 0);
                gl.setVisible(can);
                var cs = U.spr(b.n, KEYS[n], 0, 0, { h: M.chestH * k }, 1);
                if (can) {
                    var ck0 = cs.getScale();
                    cs.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.4, ck0 * 1.12), cc.scaleTo(0.4, ck0))));
                    gl.runAction(cc.repeatForever(cc.rotateBy(4, 360)));
                }
                if (got) U.spr(b.n, 'k2.ic.check', M.chestH * k * 0.3, -M.chestH * k * 0.18, { h: M.chestH * k * 0.62 }, 2);
                self.rowBtns.push(b);
                self.chests.push({ b: b, can: can, got: got, mk: mk });
                self._reg('ruong ' + (n + 1), b.n, M.chestH * k * 1.4, M.chestH * k, 'prog', 0.5, b);
            })(i);
        }
        for (i = 0; i < Ms.list.length && i < 5; i++) this._mrow(i, Ms.list[i], M.rowY[i]);
    },

    /** Hàng nhiệm vụ ngày: icon, chữ, thanh + "x / y", điểm (sao), GO xám / dấu tích. */
    _mrow: function (i, m, py) {
        var self = this, M = SDMissions.M, T = SDMissions.T, U = SDTreasure.U, L = this.L, k = L.k, X = this.X;
        var def = SDMissions.def(m.k), text = def ? def.text.replace('{n}', SDText.num(m.goal)) : m.k;
        var r = this._row(i, py, M.rowH, SDMissions.ICON[m.k] || 'k2.ic.star', text, Math.min(m.prog, m.goal), m.goal);
        U.spr(r.n, 'k2.ic.star', (M.rew[0] - M.row[0]) * k, 0, { h: M.rew[1] * k }, 2);
        var pl = U.lab(r.n, '+' + m.d, this.tx(M.rewSz), (M.rewTx - M.row[0]) * k, r.h * 0.04, { color: SDUi.MAROON, plain: true, ax: 0 }, 2);
        this.txts.push({ nm: 'diem hang ' + (i + 1), lb: pl, n: r.n, x0: (M.rewTx - M.row[0]) * k - 2, x1: (M.div[1] - M.row[0]) * k - 4, row: 1 });
        if (m.done) this._check(r);
        else this._rbtn(r, i, 'grey', T.go, function () { self.ctl.toLobby(); });
    },

    _check: function (r) {
        var M = SDMissions.M, k = this.L.k;
        SDTreasure.U.spr(r.n, 'k2.ic.check', (M.btn[0] - M.row[0]) * k, 0, { h: M.check * k }, 3);
    },

    _rbtn: function (r, i, color, text, cb) {
        var M = SDMissions.M, k = this.L.k, self = this;
        var b = SDUi.kbtn(this, r.n, color, (M.btn[0] - M.row[0]) * k, 0, { w: M.btn[1] * k, h: M.btn[2] * k, text: text, size: this.tx(M.btnSz), z: 4 },
            function () { if (!self._busy) cb(); });
        this.rowBtns.push(b);
        this._reg('nut hang ' + (i + 1), b.n, M.btn[1] * k, M.btn[2] * k, 'rowbtn', 0.5, b);
        this.txts.push({ nm: 'nut hang ' + (i + 1), lb: b.lb, n: b.n, w: M.btn[1] * k, row: 1 });
        r.b = b;
        return b;
    },

    /** Hàng chung (nhiệm vụ / thành tích): viên kem, icon, chữ (thu / 2 dòng cho vừa, >= 11 dp), thanh 3 lớp xanh + "x/y". */
    _row: function (i, py, hpx, icon, text, val, goal) {
        var M = SDMissions.M, U = SDTreasure.U, L = this.L, k = L.k, X = this.X;
        var n = this._rowNode(X(M.row[0]), L.y(py), 3), h = hpx * k, w = M.row[2] * k;
        SDUi.row(n, w, { h: h, z: 0 });
        this._reg('hang ' + (i + 1), n, w, h, 'row');
        U.spr(n, icon, (M.icon[0] - M.row[0]) * k, 0, { h: Math.min(M.icon[1] * k, h * 0.86) }, 1);
        var x0 = (M.text - M.row[0]) * k, x1 = (M.rbar[0] - M.rbar[2] * 0.5 - M.row[0]) * k - 6;
        var lb = this._fitText(n, text, this.tx(M.textSz), x0, x1, h);
        this.txts.push({ nm: 'chu hang ' + (i + 1), lb: lb, n: n, x0: x0, x1: x1, row: 1 });
        var bx = (M.rbar[0] - M.row[0]) * k, bw = M.rbar[2] * k;
        // 07/12 (anh: "ô nhỏ, chữ nâu chìm trên nền nâu"): như mockup g5 — rãnh KEM sáng (kbar light), số "x/y" đỏ sẫm VIỀN TRẮNG cỡ
        // mockup (mực chữ số 21 px mockup -> barSz 16,9), lề phải 15 px mockup
        var bar = SDUi.kbar(n, bx, 0, bw, 'green', { h: Math.min(M.rbar[3] * k, h * 0.5), z: 1, light: true, pct: goal ? Math.min(100, val / goal * 100) : 100 });
        var bt = U.lab(n, SDText.num(val) + '/' + SDText.num(goal), this.tx(M.barSz), bx + bw * 0.5 - M.barIn * k, h * 0.03,
            { color: SDUi.MAROON, edge: [255, 251, 242], ax: 1 }, 3);
        SDArt.fit(bt, bw - 2 * M.barIn * k);
        this.txts.push({ nm: 'so hang ' + (i + 1), lb: bt, n: n, x0: bx - bw * 0.5, x1: bx + bw * 0.5, row: 1 });
        // 2 vạch ngăn cột kit4 (thanh | thưởng | nút — mockup g5: x 1014 / 1164,5, cao 52 / 74 hàng)
        var dv = [], di;
        for (di = 0; di < 2; di++) dv.push(U.spr(n, 'k4.fx.divider', (M.div[di] - M.row[0]) * k, 0, { h: h * M.div[2] / M.rowH }, 1));
        return { n: n, h: h, w: w, bar: bar, lb: lb, div: dv };
    },

    /** Chữ trái x0 .. x1: cỡ s, dài quá thì thu (không dưới MIN_TXT), vẫn dài thì 2 dòng. */
    _fitText: function (par, text, s, x0, x1, h) {
        var U = SDTreasure.U, room = x1 - x0, lb = U.lab(par, text, s, x0, h * 0.03, { color: SDUi.MAROON, plain: true, ax: 0 }, 2);
        var w = lb.textW();
        if (w <= room) return lb;
        var s2 = s * room / w;
        if (s2 >= SDLobby.MIN_TXT) { lb.setScale(room / w); return lb; }
        // 2 dòng: cắt ở dấu cách gần giữa
        var ws = text.split(' '), best = 1, bd = 1e9, i, a, b;
        for (i = 1; i < ws.length; i++) {
            a = ws.slice(0, i).join(' '); b = ws.slice(i).join(' ');
            var d = Math.abs(a.length - b.length);
            if (d < bd) { bd = d; best = i; }
        }
        lb.setText(ws.slice(0, best).join(' ') + '\n' + ws.slice(best).join(' '));
        var s3 = Math.min(s, Math.max(SDLobby.MIN_TXT, h * 0.36));
        lb.setScale(s3 / s);
        if (lb.textW() * s3 / s > room) lb.setScale(room / lb.textW());
        return lb;
    },

    _chest: function (n) {
        var P = this.P, U = SDTreasure.U, c = this.chests[n], self = this;
        if (!c) return;
        if (c.got) { U.toast(this, SDMissions.T.claimed, c.b.n); return; }
        var r = SDMeta.claimChest(P, n);
        if (r === 'limit') { U.toast(this, SDMissions.T.need + ' ' + SDData.CHESTS[n].at + ' ' + SDMissions.T.points, c.b.n); return; }
        if (!r || typeof r !== 'object') return;
        SDSave.flush();
        U.sparkle(this, c.b.n, 10, 50);
        var rows = [];
        if (r.coins) rows.push({ kind: 'coin', n: r.coins });
        if (r.gems) rows.push({ kind: 'gem', n: r.gems });
        U.rewardPop(this, SDMissions.T.chest, rows, function () { self._tab(self.cur); });
    },

    // ================================================================== ACHIEVEMENTS
    _ach: function () {
        var self = this, P = this.P, M = SDMissions.M, T = SDMissions.T, U = SDTreasure.U, L = this.L, k = L.k, list = SDMeta.achList(P), i;
        for (i = 0; i < list.length && i < 7; i++) {
            (function (n, a) {
                var def = SDMissions.adef(a.k), max = !a.goal, goal = max ? def.tiers[def.tiers.length - 1] : a.goal;
                var text = def ? def.text.replace('{n}', SDText.num(goal)) : a.k;
                var r = self._row(n, M.achY0 + n * M.achStep, M.achH, SDMissions.ICON[a.k] || 'k2.ic.star', text, Math.min(a.value, goal), goal);
                // thưởng bậc kế: xu + ngọc (2 dòng)
                var pay = SDData.ACH_PAY[Math.min(a.tier, SDData.ACH_PAY.length - 1)], rx = (M.rew[0] - M.row[0]) * k, tx = (M.rewTx - M.row[0]) * k;
                var dy = r.h * 0.24, ih = Math.min(M.rew[1] * k * 0.75, r.h * 0.42);
                if (!max) {
                    U.spr(r.n, 'k2.ic.coin', rx, dy, { h: ih }, 2);
                    var c1 = U.lab(r.n, SDText.num(pay.coins), self.tx(M.achRewSz), tx, dy + r.h * 0.02, { color: SDUi.MAROON, plain: true, ax: 0 }, 2);
                    U.spr(r.n, 'k2.ic.gem', rx, -dy, { h: ih }, 2);
                    var c2 = U.lab(r.n, SDText.num(pay.gems), self.tx(M.achRewSz), tx, -dy + r.h * 0.02, { color: SDUi.MAROON, plain: true, ax: 0 }, 2);
                    var xr = (M.div[1] - M.row[0]) * k - 4;
                    self.txts.push({ nm: 'xu thanh tich ' + (n + 1), lb: c1, n: r.n, x0: tx - 2, x1: xr, row: 1 }, { nm: 'ngoc thanh tich ' + (n + 1), lb: c2, n: r.n, x0: tx - 2, x1: xr, row: 1 });
                }
                if (max) self._check(r);
                else if (a.ready) {
                    var b = self._rbtn(r, n, 'green', T.claim, function () { self._claim(a.k, b); });
                    self.achBtns[a.k] = b;
                    b.n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, 1.06), cc.scaleTo(0.45, 1))));
                } else self._rbtn(r, n, 'grey', T.go, function () { self.ctl.toLobby(); });
            })(i, list[i]);
        }
    },

    _claim: function (key, b) {
        var self = this, r = SDMeta.claimAch(this.P, key), U = SDTreasure.U;
        if (!r || typeof r !== 'object') { U.toast(this, SDTreasure.T.fail, b.n); return; }
        SDSave.flush();
        U.sparkle(this, b.n, 8, 40);
        U.rewardPop(this, SDMissions.T.done, [{ kind: 'coin', n: r.coins }, { kind: 'gem', n: r.gems }], function () { self._tab(self.cur); });
    }
});

/** Mở màn nhiệm vụ (tab 'daily' | 'ach') từ màn `owner` (BACK quay lại owner.reopen nếu có, không thì sảnh). */
SDMissions.open = function (owner, tab) {
    var ctl = owner.ctl, back = owner.reopen || null;
    ctl._swap(function () {
        return new SDMissions(ctl, { tab: tab || 'daily', onBack: back ? function () { ctl._swap(function () { return back(ctl); }, 'back'); } : null });
    }, 'missions');
};

/** Dòng SDData.MISSIONS / ACH theo khoá. */
SDMissions.def = function (k) { for (var i = 0; i < SDData.MISSIONS.length; i++) if (SDData.MISSIONS[i].k === k) return SDData.MISSIONS[i]; return null; };
SDMissions.adef = function (k) { for (var i = 0; i < SDData.ACH.length; i++) if (SDData.ACH[i].k === k) return SDData.ACH[i]; return null; };

/** Số món nhận được ngay (rương đủ điểm chưa nhận + thành tích đủ bậc) — chấm đỏ nút MISSIONS sảnh. */
SDMissions.count = function (P) {
    var n = 0, i, Ms = SDMeta.missions(P), A = SDMeta.achList(P);
    for (i = 0; i < SDData.CHESTS.length; i++) if (Ms.pts >= SDData.CHESTS[i].at && !Ms.chest[i]) n++;
    for (i = 0; i < A.length; i++) if (A[i].ready) n++;
    return n;
};

/**
 * Chấm đỏ có số ở góc trên phải nút `b` (bản ghi SDUi.btn: .w / .h = cỡ nút) — như mockup sảnh: tâm cách mép phải 13 % rộng,
 * mép trên 10 % cao, đường kính 30 % rộng. Chấm đỏ viền trắng kit4 (k4.ic.dot) + số trắng; 0 = ẩn. Trả node (.setN(v)).
 */
SDMissions.badge = function (b, n) {
    var d = Math.max(24, b.w * 0.3), node = new cc.Node();
    if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
    b.n.addChild(node, 8);
    var dot = SDArt.sprite('k4.ic.dot');
    dot.setScale(d / SDUi.contentPx('k4.ic.dot').h);
    node.addChild(dot, 0);
    node.dot = dot; node.sdW = d; node.sdH = d;
    var lb = SDArt.label('0', Math.max(SDLobby.MIN_TXT, d * 0.6), {});
    lb.setPosition(0, d * 0.04);
    node.addChild(lb, 4);
    node.lb = lb;
    node.setPosition(b.w * 0.5 - b.w * 0.13, b.h * 0.5 - b.h * 0.1);
    node.sdN = -1;
    node.setN = function (v) {
        if (v === node.sdN) return;
        node.sdN = v;
        node.setVisible(v > 0);
        if (v > 0) lb.setText(String(Math.min(9, v)));
    };
    node.setN(n || 0);
    return node;
};

// nhiệm vụ / thành tích -> icon (kit k_icons; kẹo = icon kẹo HUD, chữ FEVER = ô chữ F)
SDMissions.ICON = {
    runs: 'k2.ic.bear', meters: 'k2.ic.shoe', candies: 'hud.jelly', coins: 'k2.ic.coin', fevers: 'it.L0', score: 'k2.ic.star',
    best: 'k2.ic.crown', smash: 'k2.ic.rocket', jumps: 'k2.ic.jump2', skill: 'k2.ic.bolt', pet: 'k2.ic.bee', heroes: 'k2.ic.heart'
};

SDMissions.T = {
    title: 'MISSIONS', tabs: ['DAILY', 'ACHIEVEMENTS'], resets: 'Resets in', daily: 'Daily progress', points: 'points', go: 'GO',
    claim: 'CLAIM', claimed: 'Already opened', need: 'Need', chest: 'CHEST OPENED!', done: 'ACHIEVEMENT!'
};

// px mockup g5_missions (1536 x 1024): [tâm x, tâm y, rộng, cao]; cỡ chữ = đv ở g = 1 (measure_s2.py)
SDMissions.M = {
    screen: [5, 75, 1530, 963], top: 190, bot: 952,
    // 03/12: panel / plate đo điểm ảnh (mép ngoài viền sọc 231..943; thân tấm 184,2..288,3)
    panel: [809, 587, 1154, 712], plate: [801.5, 236.25, 613, 104.1], titleSz: 44.2,
    // 07/12 vương miện k5 trong tấm (đo điểm ảnh mockup g5): tâm x trái / phải, tâm y, cao nội dung
    crown: [563, 1037.5, 232.75, 49.2],
    tabs: [[620, 330.5, 248, 60, 20.6], [903, 331, 300, 60, 18.6]], reset: [1217, 334.5, 248, 46], resetSz: 14.4,
    prog: [806.5, 433, 1075, 128], progTx: 301, progT1: 404, progT2: 440.5, progSz1: 16.3, progSz2: 18.7,
    bar: [896.5, 464, 797, 32], chestY: 412, chestH: 68, mark: [56, 40], markSz: 15,
    row: [807.5, 0, 1075], rowY: [546.5, 625, 703, 781.5, 860], rowH: 74,
    icon: [338.5, 64], text: 397, textSz: 17.7,
    rbar: [857, 0, 270, 31], barSz: 16.9, barIn: 15,
    rew: [1060, 40], rewTx: 1093, rewSz: 17.1, achRewSz: 14, btn: [1257.5, 149, 55], btnSz: 18, check: 51,
    achY0: 410, achStep: 76, achH: 68,
    pet: [160, 382, 93], peek: [254, 430, 340],     // thú: tâm + cao thân; peek: mép phải (nấp sau viền), đỉnh, cao Gummy ló
    div: [1014, 1164.5, 52]                                              // vạch ngăn cột: x vạch 1 / 2, cao (px mockup)
};
