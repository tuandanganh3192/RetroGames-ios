// FILE: src/jsGames/SweetDash/SDReady.js
/**
 * Màn READY (trước ván) của Gummy Rush (mã SweetDash) — khuôn mockup runner-work/mock2/g6_ready.png anh duyệt, toạ độ ĐO bằng script
 * (runner-work/phaseB/S1/measure_s1.py -> SDReady.M, px mockup):
 *   - Trái: bục sọc + hero đang dùng + thú đang dùng (SDHeroes.Stage, dáng thật SDSkins) + ô kho báu đang đeo trước bục (chạm = màn
 *     TREASURES, BACK quay lại READY) + nút xanh CHANGE (màn HEROES, BACK quay lại READY).
 *   - Phải: khung kem + tấm tiêu đề "READY" + viên "BOOSTS" + 4 thẻ boost (HEAD START / BIG ENERGY / MAGNET START: chạm bật / tắt,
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
        var L = this.L = new U.Lay(this, M);
        this.sel = {};
        var keep = this.o.sel || {};
        for (i = 0; i < SDData.BOOSTS.length; i++) if (keep[SDData.BOOSTS[i].id] && !P.ready[SDData.BOOSTS[i].id]) this.sel[SDData.BOOSTS[i].id] = 1;
        this.rndGot = this.o.rndGot || null;
        // ---- trái: bục + hero + thú + ô kho báu + CHANGE
        this.stage = new SDHeroes.Stage(this, this.body, { x: L.X(M.feet[0]), y: L.Y(M.feet[1]), h: SDHeroes.stageH(L, M.heroH), petH: SDHeroes.petBaseH(L, M.heroH),
            ped: 'k2.pedestal', pedX: L.X(M.ped[0]), pedY: L.Y(M.ped[1]), pedW: L.s(M.ped[2]), z: 2, petAt: M.petAt });
        this.stage.set(P.hero, P.pet);
        this._slots();
        this.change = SDUi.kbtn(this, this.body, 'green', L.X(M.change[0]), L.Y(M.change[1]), { w: L.w(M.change[2]), h: L.h(M.change[3]),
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
        this.life = SDUi.hslice(this.body, 'pillCream', L.w(M.life[2]), { h: L.h(M.life[3]), z: 4 });
        this.life.setPosition(L.X(M.life[0]), L.Y(M.life[1]));
        var lh = this.life.sdH, lic = U.spr(this.life, 'k2.ic.heart', 0, 0, { h: lh * 0.82 }, 4);
        var llb = U.lab(this.life, T.life, L.t(M.lifeSz), 0, lh * 0.04, {}, 4);
        var lw = SDUi.contentPx('k2.ic.heart').w * lic.getScale(), gap = L.s(10), lx0 = -(lw + gap + llb.textW()) * 0.5;
        lic.setPositionX(lx0 + lw * 0.5);
        llb.setPositionX(lx0 + lw + gap + llb.textW() * 0.5);
        this.lifeLb = llb;
        this.start = SDUi.kbtn(this, this.body, 'yellowBig', L.X(M.start[0]), L.Y(M.start[1]), { w: L.w(M.start[2]), h: L.h(M.start[3]),
            text: T.start, size: L.t(M.startSz), z: 6, sound: 'start' }, function () { self._start(); });
        this._refresh();
        this.reopen = function (ctl) { return new SDReady(ctl, { sel: self.sel, rndGot: self.rndGot }); };
        var seq = [pn, this.boostsP];
        for (i = 0; i < 4; i++) seq.push(this.cards[i].n);
        seq.push(this.total, this.life, this.start.n, this.change.n);
        for (i = 0; i < this.slots.length; i++) seq.push(this.slots[i].n);
        this.reveal(seq, 0.06);
        this.stage.intro(0.25);
        // START nhún nhẹ mãi (repeatForever ngoài cùng) sau khi bung
        var sn = this.start.n;
        sn.runAction(cc.sequence(cc.delayTime(1.4), cc.callFunc(function () {
            var k = sn.getScale();
            sn.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, k * 1.05), cc.scaleTo(0.55, k))));
        })));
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
            var b = SDUi.btn(this, this.body, 'k2.slot', L.X(xs[i]), L.Y(M.slotY), { w: w, z: 5, hitH: Math.max(w, 54), hitW: Math.max(w, 54) }, function () {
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
        if (this.totalCost() + B.price > P.coins) { this.lastTap = 'money'; SDHeroes.toShop(this, 'coins'); return; }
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

/** Mở READY từ `owner` (sảnh PLAY). */
SDReady.open = function (owner) {
    var ctl = owner.ctl;
    ctl._swap(function () { return new SDReady(ctl, {}); }, 'ready');
};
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

// px mockup g6_ready (1536 x 1024; màn [6, 64, 1530, 960]): [tâm x, tâm y, rộng, cao]; cỡ chữ = đv ở g = 1 (measure_s1.py)
SDReady.M = {
    sc: [6, 64, 1530, 960], box: [25, 1480], top: 190, bot: 941,
    feet: [222, 703], heroH: 510, ped: [265.5, 752, 471], petAt: [0.64, 0.92],     // thú cao ngang đầu hero (mockup g6: cạnh mũ)
    slotX: [194, 344], slot3X: [150, 265.5, 381], slotY: 770, slotW: 128, slot3W: 104,
    change: [263, 880, 240, 78], changeSz: 23.0,
    panel: [977, 552.5, 906, 565], plateRed: [928.5, 239, 449, 114],      // viên đỏ tấm READY (mặt nạ đỏ mockup — chỉ để so)
    plateBox: [928.5, 247, 124],                                           // tấm kit4: tâm x viên đỏ, tâm y + cao cả mảnh (185..309)
    boostsP: [940.5, 340, 333, 58], boostsSz: 28.2,
    cardX: [660.5, 869.5, 1078.5, 1288.5], cardY: 545.5, card: [195, 305], onPad: 12,
    icY: 65, icH: 100, nameY: [140, 172], nameSz: 20.5, sub: [150, 32], subY: 212, subSz: 14.2,
    price: [176, 46], priceY: 265, priceSz: 20.5, ck: [14, 10, 44],
    total: [958.5, 750.5, 373, 61], totalSz: 21.9,
    life: [980, 901, 210, 66], lifeSz: 20.5,
    start: [1295, 893, 356, 96], startSz: 43.2
};
