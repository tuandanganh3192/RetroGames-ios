// FILE: src/jsGames/SweetDash/SDDaily.js
/**
 * Màn DAILY REWARD (quà 7 ngày) + popup WEEKLY REWARD (thưởng hạng tuần) của Gummy Rush (mã SweetDash).
 * DAILY — khuôn mockup runner-work/mock2/g7_daily.png anh duyệt, toạ độ ĐO bằng script (runner-work/phaseB/S1/measure_s1.py ->
 * SDDaily.M, px mockup):
 *   - Tự mở thay sảnh LẦN ĐẦU MỖI NGÀY vào sảnh còn quà (SDController.toLobby hỏi SDDaily.due: SDMeta.loginState.can + chưa hiện
 *     ngày này trong phiên) — đóng không nhận thì lần mở app sau hiện lại.
 *   - Trái: bục + hero + thú đang dùng (SDHeroes.Stage). Phải: khung kem + tấm tiêu đề "DAILY REWARD" + nút X; 7 thẻ ngày (bảng
 *     SDData.DAILY: xu / ngọc / 1 lượt bốc kho báu; ngày 7 thẻ rộng): đã nhận = thẻ nâu + dấu tích, hôm nay = thẻ vàng + viên đỏ
 *     TODAY (nhún mãi), ngày sau = thẻ kem. Thẻ hiện LẦN LƯỢT + lấp lánh.
 *   - CLAIM (vàng) / CLAIM x2 (xanh, xem video): SDMeta.claimLogin -> thẻ hôm nay lật sang "đã nhận" + dấu tích bung, xu / ngọc bay
 *     lên thanh trên + số đếm, lượt bốc báo chữ; xong tự về sảnh.
 * WEEKLY REWARD — popup g8 (SDUi.Pop) ở sảnh khi hồ sơ có p.wkPay (SDMeta.week chốt hạng tuần cũ): huy hiệu hạng + "LAST WEEK
 *   #N" + ngọc đếm từ 0 + CLAIM -> SDMeta.claimWeek. Dùng: SDDaily.weekPop(lobby).
 */
var SDDaily = SDScreen.extend({
    build: function () {
        var self = this, U = SDHeroes.U, M = SDDaily.M, T = SDDaily.T, P = this.P, i;
        SDUi.need('ui2'); SDUi.need('items');
        var L = this.L = new U.Lay(this, M);
        this.st = SDMeta.loginState(P);
        // ---- trái: bục + hero + thú
        this.stage = new SDHeroes.Stage(this, this.body, { x: L.X(M.feet[0]), y: L.Y(M.feet[1]), h: SDHeroes.stageH(L, M.heroH), petH: SDHeroes.petBaseH(L, M.heroH),
            ped: 'k2.pedestal', pedX: L.X(M.ped[0]), pedY: L.Y(M.ped[1]), pedW: L.s(M.ped[2]), z: 2, petAt: M.petAt });
        this.stage.set(P.hero, P.pet);
        // ---- khung + tiêu đề + X
        var pn = this.panel(L.X(M.panel[0]), L.Y(M.panel[1]), L.w(M.panel[2]), L.h(M.panel[3]), T.title,
            { plateW: L.w(M.plate[2]), plateH: L.h(M.plate[3]), plateY: L.h(M.plate[1] - (M.panel[1] - M.panel[3] * 0.5)), size: L.t(M.titleSz) });
        pn.plate.setPositionX(L.w(M.plate[0] - M.panel[0]));
        this.pn = pn;
        this.xBtn = SDUi.closeBtn(this, this.body, L.X(M.close[0]), L.Y(M.close[1]), function () { self.onBack(); }, L.s(M.close[2]));
        this.xBtn.n.setLocalZOrder(8);
        // ---- 7 thẻ ngày
        this.days = [];
        for (i = 0; i < SDData.DAILY.length; i++) this.days.push(this._day(i));
        // ---- CLAIM / CLAIM x2
        var c1 = M.claim, c2 = M.claim2;
        this.claim = SDUi.kbtn(this, this.body, 'yellowBig', L.X(c1[0]), L.Y(c1[1]), { w: L.w(c1[2]), h: L.h(c1[3]), text: T.claim,
            size: L.t(M.claimSz), z: 6 }, function () { self._claim(false); });
        this.claim2 = SDUi.kbtn(this, this.body, 'greenBig', L.X(c2[0]), L.Y(c2[1]), { w: L.w(c2[2]), h: L.h(c2[3]), text: T.claim2,
            size: L.t(M.claim2Sz), icon: 'k4.ic.camera', iconH: L.h(M.claim2Ic[3] * M.claim2Ic[4]), ix: L.w(M.claim2Ic[0] - c2[0]), z: 6 },
            function () { self._claim(true); });
        if (!this.st.can) { this.claim.n.setVisible(false); this.claim2.n.setVisible(false); this.claim.on = false; this.claim2.on = false; }
        // ---- hiện lần lượt: khung, thẻ ngày (lấp lánh từng thẻ), nút
        this.reveal([pn, this.xBtn.n], 0.04);
        for (i = 0; i < this.days.length; i++) this._showDay(this.days[i], 0.25 + i * 0.09);
        var tail = [];
        if (this.st.can) tail.push(this.claim.n, this.claim2.n);
        this.reveal(tail, 0.25 + this.days.length * 0.09);
        this.stage.intro(0.2);
    },

    /** Thẻ ngày i: khung theo trạng thái (done / today / on), "DAY n", icon quà, số, dấu tích / viên TODAY. */
    _day: function (i) {
        var L = this.L, M = SDDaily.M, U = SDHeroes.U, T = SDDaily.T, st = this.st, R = SDData.DAILY[i], big = i === 6;
        var n = new cc.Node();
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        n.setPosition(L.X(M.dayX[i]), L.Y(M.dayY[i]));
        this.body.addChild(n, 4);
        var sz = big ? M.big : (i < 4 ? M.small : M.small2), w = L.w(sz[0]), h = L.h(sz[1]);
        var state = i < st.idx ? 'done' : (i === st.idx && st.can ? 'today' : 'on');
        var d = { n: n, i: i, w: w, h: h, state: state, big: big, R: R };
        this._frame(d);
        d.dayLb = U.lab(n, T.day + (i + 1), L.t(M.daySz), 0, -L.h(M.dayY0), {}, 4);
        var ic = SDDaily.icon(R), ih = L.s(big ? M.bigIcH : M.icH);
        d.ic = U.spr(n, ic, 0, -L.h(big ? M.bigIcY : M.icY), { h: ih }, 3);
        if (SDUi.contentPx(ic).w * d.ic.getScale() > w - L.s(20)) d.ic.setScale((w - L.s(20)) / SDUi.contentPx(ic).w);
        d.val = U.lab(n, SDDaily.text(R, 1), L.t(big ? M.bigValSz : M.valSz), 0, -L.h(big ? M.bigValY : M.valY), {}, 4);
        SDArt.fit(d.val, w - L.s(18));
        // thẻ rộng ngày 7: số nằm sát đáy -> dấu tích / viên TODAY lên góc trên phải (thẻ nhỏ: dưới số như mockup)
        var tph = L.h(M.todayP[1]), tsz = L.t(M.todaySz), tw = Math.min(w - L.s(10), Math.max(L.w(M.todayP[0]), U.textW(T.today, tsz) + tph * 0.9 + 4));
        d.check = U.spr(n, 'k2.ic.check', big ? w * 0.5 - L.s(42) : 0, big ? h * 0.5 - L.s(40) : -L.h(M.ckY), { h: L.s(M.ckH) }, 5);
        d.check.setVisible(state === 'done');
        d.today = SDUi.pillLabel(n, T.today, tw, { h: tph, size: tsz, red: true, z: 5 });
        d.today.setPosition(big ? w * 0.5 - tw * 0.5 - L.s(14) : 0, big ? h * 0.5 - L.h(34) : -L.h(M.todayY));
        d.today.setVisible(state === 'today');
        if (state === 'done') d.val.setOpacity(200);
        return d;
    },

    /** Khung thẻ theo trạng thái (khung kem trơn cắt 9 mảnh: thẻ kit2 day.on / day.done / day.today; ngày 7 = day.big). */
    _frame: function (d) {
        var L = this.L, M = SDDaily.M, U = SDHeroes.U;
        if (d.bg) d.bg.removeFromParent(true);
        var key = d.state === 'done' ? 'k2.day.done' : (d.state === 'today' ? 'k2.day.today' : (d.big ? 'k2.day.big' : 'k2.day.on'));
        var pad = d.state === 'today' ? L.s(M.todayPad) : 0;
        d.bg = U.plain9(d.n, key, d.w + pad, d.h + pad, { z: 0, cap: 34 });
    },

    /** Thẻ hiện: ẩn tới lượt, bung + 3 hạt lấp lánh; thẻ hôm nay sau đó nhún mãi (repeatForever ngoài cùng). */
    _showDay: function (d, t) {
        var self = this, n = d.n, k = n.getScale();
        n.setVisible(false);
        n.runAction(cc.sequence(cc.delayTime(t), cc.callFunc(function () {
            n.setVisible(true);
            n.setScale(k * 0.5);
            n.runAction(cc.scaleTo(0.26, k).easing(cc.easeBackOut()));
            SDHeroes.U.sparkle(self, n, 3, 34);
            if (d.state === 'today') {
                n.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () {
                    if (d.state !== 'today') return;
                    n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, k * 1.05), cc.scaleTo(0.5, k))));
                })));
            }
        })));
    },

    _claim: function (x2) {
        var self = this, U = SDHeroes.U;
        if (this._busy || !this.st.can) return;
        if (x2) {
            this._busy = true;
            SDAds.rewarded('sd_daily_x2', function (ok) {
                self._busy = false;
                if (self._leaving) return;
                if (!ok) { U.toast(self, SDText.T.noVideo, self.claim2.n); return; }
                self._give(true);
            });
            return;
        }
        this._give(false);
    },

    /** Nhận quà ngày: thẻ lật sang đã nhận + dấu tích bung, quà bay lên thanh trên + số đếm, rồi tự về sảnh. */
    _give: function (x2) {
        var self = this, U = SDHeroes.U, P = this.P, d = this.days[this.st.idx];
        var r = SDMeta.claimLogin(P, x2);
        if (r === 'limit') return;
        this.got = r;
        this._busy = true;
        SDSave.flush();
        SDSound.play('best');
        this.claim.on = false; this.claim2.on = false;
        this.claim.n.runAction(cc.fadeOut(0.2)); this.claim2.n.runAction(cc.fadeOut(0.2));
        this.st = { idx: this.st.idx, can: false };
        // lật thẻ
        var n = d.n, k = 1;
        n.stopAllActions();
        n.setScale(k);
        n.runAction(cc.sequence(cc.scaleTo(0.14, 0.02, k), cc.callFunc(function () {
            d.state = 'done';
            self._frame(d);
            d.today.setVisible(false);
            d.val.setOpacity(200);
            if (x2) d.val.setText(SDDaily.text(d.R, 2));
            SDArt.fit(d.val, d.w - self.L.s(18));
        }), cc.scaleTo(0.18, k, k).easing(cc.easeBackOut()), cc.callFunc(function () {
            var ck = d.check, ckk = ck.getScale();
            ck.setVisible(true);
            ck.setScale(ckk * 0.2);
            ck.runAction(cc.scaleTo(0.3, ckk).easing(cc.easeBackOut()));
            U.sparkle(self, n, 10, 70);
        })));
        var from = n.getParent().convertToWorldSpace(n.getPosition());
        if (r.coins) U.fly(this, 'coin', r.coins, from);
        if (r.gems) U.fly(this, 'gem', r.gems, from);
        if (r.draw) U.toast(this, '+' + r.draw + ' ' + SDDaily.T.draw, n);
        this.runAction(cc.sequence(cc.delayTime(1.9), cc.callFunc(function () { self.onBack(); })));
    },

    onUpdate: function (dt) {
        this.stage.update(dt);
        SDHeroes.U.countStep(this, dt);
    }
});

/** Còn quà hôm nay và chưa hiện màn này hôm nay trong phiên -> toLobby mở DAILY trước. */
SDDaily.due = function (P) { return SDMeta.loginState(P).can && SDDaily._shown !== SDMeta.dayId(); };
SDDaily.mark = function () { SDDaily._shown = SDMeta.dayId(); };
SDDaily._shown = null;

/** Icon quà của dòng DAILY: xu ít / đống xu, ngọc / túi ngọc (>= 15), lượt bốc = rương "?". */
SDDaily.icon = function (R) {
    if (R.draw) return 'k2.ic.chestQ';
    if (R.gems) return R.gems >= 15 ? 'k2.ic.gemBag' : 'k2.ic.gems';
    return R.coins >= 250 ? 'k2.ic.coinPile' : 'k2.ic.coins';
};
/** "100 COINS" / "5 GEMS" / "1 DRAW" (k = 2: quà x2). */
SDDaily.text = function (R, k) {
    var T = SDDaily.T;
    if (R.draw) return (R.draw * k) + ' ' + T.draw;
    if (R.gems) return (R.gems * k) + ' ' + T.gems;
    return SDText.num(R.coins * k) + ' ' + T.coins;
};

/**
 * Popup WEEKLY REWARD (khung g8) trên `owner` (sảnh) khi P.wkPay: huy hiệu hạng (1-3) / "#N", "LAST WEEK", ngọc đếm 0 -> N, CLAIM
 * (vàng) -> SDMeta.claimWeek + ngọc bay lên GEMS. Back = nhận luôn (không mất thưởng). Trả popup hoặc null.
 */
SDDaily.weekPop = function (owner) {
    var P = SDSave.get(), w = P.wkPay, T = SDDaily.T, U = SDHeroes.U;
    if (!w || !(w.gems > 0)) return null;
    var claim = function () {
        if (p._done) return;
        p._done = true;
        var r = SDMeta.claimWeek(P);
        SDSave.flush();
        owner.weekGot = r;
        if (r !== 'none') {
            SDSound.play('best');
            var g = owner.gems, from = gem.getParent().convertToWorldSpace(gem.getPosition()), to = g.icon.getParent().convertToWorldSpace(g.icon.getPosition());
            for (var i = 0; i < 6; i++) {
                var s = SDArt.sprite('ui.gem'), k = s.sdK * 1.1, a = (i / 6 - 0.5) * 2.4;
                s.setPosition(from.x, from.y);
                s.setScale(k * 0.4);
                owner.addChild(s, SDUi.Z_POP + 300);
                s.runAction(cc.sequence(cc.delayTime(i * 0.05), cc.spawn(cc.moveBy(0.22, cc.p(Math.sin(a) * 46, 30 + Math.cos(a) * 16)), cc.scaleTo(0.22, k)),
                    cc.moveTo(0.38, cc.p(to.x, to.y)).easing(cc.easeIn(2)), cc.removeSelf()));
            }
        }
        p.close();
    };
    var p = new SDUi.Pop(owner, 230, { title: T.weekly, h: 300, titleSize: 24, onBack: claim });
    var rk = Math.max(1, Math.min(5, w.rank | 0));
    if (rk <= 3) {
        var bd = SDArt.sprite('ui.rk' + rk);
        bd.setScale(46 / SDUi.contentPx('ui.rk' + rk).h);
        p.add(bd, p.mx(190) - 62, p.my(170));
    }
    p.text(T.lastWeek, 19, p.mx(190) + (rk <= 3 ? 20 : 0), p.my(158), { maxW: p.w - 110 });
    p.text(T.rank + rk, 30, p.mx(190) + (rk <= 3 ? 20 : 0), p.my(196), { maxW: p.w - 110 });
    var gem = SDArt.sprite('k2.ic.gems');
    gem.setScale(64 / SDUi.contentPx('k2.ic.gems').h);
    p.add(gem, p.mx(190), p.my(282));
    var gk = gem.getScale();
    gem.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, gk * 1.06), cc.scaleTo(0.6, gk))));
    var num = p.text('+0', 34, p.mx(190), p.my(362), { plain: false, color: [255, 255, 255], edge: [150, 20, 90] });
    U.countLabel(num, 0, w.gems, '+', '', 0.7, 0.35);
    p.kbtn('yellow', p.mx(193), p.my(440), { w: 168, h: 48, text: T.claim, size: 24 }, claim);
    p.open();
    owner.weekPopUp = p;
    return p;
};

SDDaily.T = {
    title: 'DAILY REWARD', day: 'DAY ', today: 'TODAY', claim: 'CLAIM', claim2: 'CLAIM x2', coins: 'COINS', gems: 'GEMS', draw: 'DRAW',
    weekly: 'WEEKLY REWARD', lastWeek: 'LAST WEEK', rank: 'RANK #'
};

// px mockup g7_daily (1536 x 1024; màn [8, 63, 1528, 964]): [tâm x, tâm y, rộng, cao]; trong thẻ: lệch dọc so tâm thẻ (px, xuống +)
SDDaily.M = {
    sc: [8, 63, 1528, 964], box: [15, 1420], top: 175, bot: 945,
    feet: [185, 775], heroH: 365, ped: [212, 790, 400], petAt: [0.49, 0.96],     // thú sát vai hơn sảnh: khung DAILY gần hero (mockup)
    panel: [925, 568.5, 990, 753], plate: [919.5, 226.5, 585, 103], titleSz: 39.5, close: [1352.5, 253, 80],
    dayX: [589, 809, 1029, 1252.5, 596.5, 830, 1156.5], dayY: [416, 416, 416, 416, 646.5, 646.5, 647],
    small: [200, 210], small2: [213, 209], big: [399, 208], todayPad: 16,
    dayY0: -79, daySz: 19.7, icY: -20, icH: 70, valY: 39, valSz: 17.1, ckY: 80.5, ckH: 40,
    todayP: [138, 37], todayY: 80, todaySz: 16.0,
    bigIcY: -2, bigIcH: 105, bigValY: 74.5, bigValSz: 21.3, bigCkY: 80.5,
    claim: [700, 833, 356, 96], claimSz: 33.7, claim2: [1116.5, 835.5, 413, 109], claim2Sz: 31.8,
    claim2Ic: [995.5, 833, 71, 42, 0.9]     // máy quay trắng (kit4) trên CLAIM x2: tâm + cỡ PHẦN TRẮNG đo mockup + hệ số cao cả mảnh
                                             // (tờ so g7: 1 / CAM_W ra to hơn mockup 24 %, 1,0 còn +12 % — máy quay g7 viền mảnh hơn g8)
};
