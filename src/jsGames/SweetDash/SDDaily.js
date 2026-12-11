// FILE: src/jsGames/SweetDash/SDDaily.js
/**
 * POPUP DAILY REWARD (quà 7 ngày) + popup WEEKLY REWARD (thưởng hạng tuần) của Gummy Rush (mã SweetDash), cả hai trên SẢNH.
 * DAILY — anh 02/12: "nhận quà hàng ngày nên là popup cho nhẹ nhàng, ko vào gui riêng ... ghép popup giống mockup": POPUP (SDUi.Pop:
 * sảnh mờ phía sau, giữ chạm, phím back = đóng) với nội dung = phần khung DAILY REWARD của mockup runner-work/mock2/g7_daily.png
 * (KHÔNG hero / bục bên trái). Toạ độ / cỡ ĐO bằng script (runner-work/phaseB/S1/measure_s1.py + runner-work/rl-s1 -> SDDaily.M, px
 * mockup), đổi sang đv khối popup = px x 500 / 901 quanh tâm khung (rồi cả khối thu fit cho dưới thanh trên):
 *   - Khung kem viền sọc (SDUi.panel như các màn) + tấm tiêu đề đỏ trơn "DAILY REWARD" chữ trắng viền đỏ sẫm, chùm giọt vàng hai đầu
 *     (kit plate2 + k6.fx.drops như PETS — mockup g7 không vương miện) + nút X đỏ góc trên phải.
 *   - 7 thẻ ngày (bảng SDData.DAILY: xu / ngọc / 1 lượt bốc kho báu; ngày 7 thẻ rộng): đã nhận = thẻ nâu + dấu tích, hôm nay = thẻ
 *     vàng + viên đỏ TODAY (nhún mãi), ngày sau = thẻ kem. CLAIM (vàng) / CLAIM x2 (xanh, xem video).
 *   - Hiện: popup bung (SDUi.Pop.open) -> thẻ ngày bung LẦN LƯỢT + lấp lánh -> 2 nút bung.
 *   - CLAIM / CLAIM x2: SDMeta.claimLogin -> thẻ hôm nay lật sang "đã nhận" + dấu tích ĐẬP VÀO (SDDaily._stamp), xu / ngọc bay lên thanh trên sảnh + số
 *     đếm, lượt bốc báo chữ; xong tự đóng về sảnh. X / back = đóng không nhận (lần mở app sau hiện lại).
 *   - Mở: SDController.toLobby hỏi SDDaily.due (còn quà + chưa hiện ngày này trong phiên) -> new SDLobby(ctl, { daily: true }) -> sảnh
 *     bung xong (0,8 s) gọi SDDaily.pop(lobby). Đóng xong mà còn thưởng tuần (p.wkPay) thì popup WEEKLY tiếp.
 * WEEKLY REWARD — popup g8 (SDUi.Pop) ở sảnh khi hồ sơ có p.wkPay (SDMeta.week chốt hạng tuần cũ): huy hiệu hạng + "LAST WEEK
 *   #N" + ngọc đếm từ 0 + CLAIM -> SDMeta.claimWeek. Dùng: SDDaily.weekPop(lobby).
 */
var SDDaily = {};

/**
 * Popup DAILY REWARD trên `owner` (sảnh: có thanh trên coins / gems, pops, btns). Trả đối tượng d: { p (SDUi.Pop), plate, xBtn, days,
 * claim, claim2, st, got } — p.dailyOf = d. Đóng (X / back / nhận xong) -> owner.dailyPop = null; còn p.wkPay -> SDDaily.weekPop.
 */
SDDaily.pop = function (owner) {
    var M = SDDaily.M, T = SDDaily.T, U = SDHeroes.U, P = SDSave.get(), i;
    var K = 500 / (M.sc[3] - M.sc[1]);
    var X = function (px) { return (px - M.panel[0]) * K; }, Y = function (py) { return (M.panel[1] - py) * K; }, s = function (px) { return px * K; };
    var d = { owner: owner, st: SDMeta.loginState(P), K: K, days: [] };
    var close = function () {
        if (d.p._closed) return;
        d.p.close();
        if (owner.dailyPop === d) owner.dailyPop = null;
        if (d.topZ !== undefined && owner.top && !owner.top._dead) { owner.top.setLocalZOrder(d.topZ); d.topZ = undefined; }
        // thưởng tuần đang chờ (sảnh bỏ qua lúc DAILY mở): hiện tiếp sau khi đóng
        if (P.wkPay && owner.runAction && !owner._leaving) owner.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () {
            if (!(owner.pops && owner.pops.length) && P.wkPay) SDDaily.weekPop(owner);
        })));
    };
    d.close = close;
    // khối popup: khung g7 + tấm tiêu đề nhô trên mép khung (M.plate trên M.panel) -> topX
    var topX = ((M.panel[1] - M.plate[1]) + M.plate[3] * 0.5 - M.panel[3] * 0.5) * K + 4;
    var p = new SDUi.Pop(owner, s(M.panel[2]), { h: s(M.panel[3]), topX: Math.max(6, topX), onBack: function () { if (!d._busy) close(); } });
    d.p = p; p.dailyOf = d;
    var t = function (sz) { return Math.max(SDLobby.MIN_TXT / p.fit, sz); };      // chữ >= 11 dp sau khi cả khối thu fit
    d.t = t;
    // ---- tấm tiêu đề: tấm đỏ trơn + giọt vàng hai đầu + chữ trắng viền đỏ sẫm (đo g7)
    var pl = new cc.Node();
    if (pl.setCascadeOpacityEnabled) pl.setCascadeOpacityEnabled(true);
    p.add(pl, X(M.plate[0]), Y(M.plate[1]), 5);
    var plate = SDUi.hslice(pl, 'plate2', s(M.plate[2]), { h: s(M.plate[3]), z: 0 });
    for (i = 0; i < 2; i++) U.spr(pl, i ? 'k6.fx.dropsR' : 'k6.fx.dropsL', X(M.fan[i]) - X(M.plate[0]), Y(M.fan[2]) - Y(M.plate[1]), { h: s(M.fan[3]) }, 1);
    var tl = SDArt.label(T.title, t(M.titleSz), { edge: [105, 1, 10] });
    SDArt.fit(tl, plate.sdW - plate.sdH * 0.9);
    SDUi.inkAt(tl, T.title, t(M.titleSz), 0, SDUi.faceDy('plate2', plate.sdH));      // 07/12: tâm mực chữ hoa giữa MẶT đỏ tấm (đo điểm ảnh art)
    pl.addChild(tl, 3);
    pl.sdW = plate.sdW; pl.sdH = plate.sdH; pl.lb = tl;
    p.plate = pl; d.plate = pl;
    // ---- X
    var hit = 54 / p.fit + 1;                 // vùng chạm >= 44 dp sau khi khối thu fit
    d.xBtn = p.btn('k2.btn.close', X(M.close[0]), Y(M.close[1]), { w: s(M.close[2]), z: 8, hitW: 60 / p.fit, hitH: 60 / p.fit }, function () { if (!d._busy) close(); });
    p.closeBtn = d.xBtn;
    p.tapOut = function () { if (!d._busy) close(); };          // chạm ra ngoài = X (anh 07/12)
    // ---- 7 thẻ ngày
    for (i = 0; i < SDData.DAILY.length; i++) d.days.push(SDDaily._day(d, p, i, X, Y, s));
    // ---- CLAIM / CLAIM x2 (anh 03/12 "text claim không ở giữa và thẳng nhau"): hai nút cùng tâm dọc + cùng cao; chữ giữa MẶT nút
    //      đo điểm ảnh (o.face; CLAIM x2 = giữa phần mặt sau máy quay), cùng cỡ -> cùng đường chân
    var c1 = M.claim, c2 = M.claim2, bsz = t(M.btnSz);
    // G4 08/12 (soát theo anh 08/12 "nút 2 border nặng nề"): mockup g7 CLAIM = viên vàng -> cam MỘT viền nâu đỏ, chữ TRẮNG viền nâu đỏ
    // (đo: mặt trung vị 253,191,17 — btnYellow 253,207,4 gần hơn btnGold 252,167,2; viền nút nâu đỏ 103,3,4 như mockup; viền chữ 112,7,4);
    // CLAIM x2 = viên xanh MỘT viền -> 'yellow' chữ trắng + 'green' (art một viền) thay yellowBig / greenBig viền sọc
    d.claim = p.kbtn('yellow', X(c1[0]), Y(c1[1]), { w: s(c1[2]), h: s(c1[3]), hitH: Math.max(s(c1[3]), hit), text: T.claim, size: bsz, tc: [255, 255, 255], te: [112, 7, 4], face: true, z: 6 }, function () { SDDaily._claim(d, false); });
    d.claim2 = p.kbtn('green', X(c2[0]), Y(c2[1]), { w: s(c2[2]), h: s(c2[3]), hitH: Math.max(s(c2[3]), hit), text: T.claim2, size: bsz, icon: 'k4.ic.camera',
        iconH: s(M.claim2Ic[3] * M.claim2Ic[4]), ix: X(M.claim2Ic[0]) - X(c2[0]), face: true, z: 6 }, function () { SDDaily._claim(d, true); });
    var ls = Math.min(d.claim.lb.getScale(), d.claim2.lb.getScale());       // một chữ phải thu cho vừa -> thu cả hai như nhau
    d.claim.lb.setScale(ls); d.claim2.lb.setScale(ls);
    p.open();
    // ---- hiện lần lượt: (khối bung ở open) thẻ ngày lần lượt + lấp lánh, rồi 2 nút; chưa tới lượt thì ẩn hẳn
    var t0 = 0.22;
    for (i = 0; i < d.days.length; i++) SDDaily._showDay(d, d.days[i], t0 + i * 0.08);
    var tail = t0 + d.days.length * 0.08 + 0.05, bs = [d.claim, d.claim2];
    for (i = 0; i < 2; i++) {
        var b = bs[i], n = b.n, k = n.getScale() / 0.6;          // open() vừa đặt 0,6 x cỡ thật
        n.stopAllActions();
        n.setScale(k);
        if (!d.st.can) { n.setVisible(false); b.on = false; continue; }
        n.setVisible(false);
        n.setScale(k * 0.6);
        n.runAction(cc.sequence(cc.delayTime(tail + i * 0.07), cc.show(), cc.scaleTo(0.24, k).easing(cc.easeBackOut())));
    }
    owner.dailyPop = d;
    return d;
};

/** Thẻ ngày i: khung theo trạng thái (done / today / on), "DAY n", icon quà, số, dấu tích / viên TODAY (toạ độ khối popup). */
SDDaily._day = function (d, p, i, X, Y, s) {
    var M = SDDaily.M, U = SDHeroes.U, T = SDDaily.T, st = d.st, R = SDData.DAILY[i], big = i === 6, t = d.t;
    var n = new cc.Node();
    if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
    p.add(n, X(M.dayX[i]), Y(M.dayY[i]), 4);
    var sz = big ? M.big : (i < 4 ? M.small : M.small2), w = s(sz[0]), h = s(sz[1]);
    var state = i < st.idx ? 'done' : (i === st.idx && st.can ? 'today' : 'on');
    var c = { n: n, i: i, w: w, h: h, state: state, big: big, R: R };
    SDDaily._frame(d, c);
    c.dayLb = U.lab(n, T.day + (i + 1), t(M.daySz), 0, -s(M.dayY0), {}, 4);
    var ic = SDDaily.icon(R), ih = s(big ? M.bigIcH : M.icH);
    c.ic = U.spr(n, ic, 0, -s(big ? M.bigIcY : M.icY), { h: ih }, 3);
    if (SDUi.contentPx(ic).w * c.ic.getScale() > w - s(20)) c.ic.setScale((w - s(20)) / SDUi.contentPx(ic).w);
    c.val = U.lab(n, SDDaily.text(R, 1), t(big ? M.bigValSz : M.valSz), 0, -s(big ? M.bigValY : M.valY), {}, 4);
    SDArt.fit(c.val, w - s(18));
    // thẻ rộng ngày 7: số nằm sát đáy -> dấu tích / viên TODAY lên góc trên phải (thẻ nhỏ: dưới số như mockup)
    var tph = s(M.todayP[1]), tsz = t(M.todaySz), tw = Math.min(w - s(10), Math.max(s(M.todayP[0]), U.textW(T.today, tsz) + tph * 0.9 + 4));
    c.check = U.spr(n, 'k2.ic.check', big ? w * 0.5 - s(42) : 0, big ? h * 0.5 - s(40) : -s(M.ckY), { h: s(M.ckH) }, 5);
    c.check.setVisible(state === 'done');
    c.ckK = c.check.getScale();
    c.today = SDUi.pillLabel(n, T.today, tw, { h: tph, size: tsz, red: true, z: 5 });
    c.today.setPosition(big ? w * 0.5 - tw * 0.5 - s(14) : 0, big ? h * 0.5 - s(34) : -s(M.todayY));
    c.today.setVisible(state === 'today');
    if (state === 'done') c.val.setOpacity(200);
    return c;
};

/** Khung thẻ theo trạng thái (khung kem trơn cắt 9 mảnh: thẻ kit2 day.on / day.done / day.today; ngày 7 = day.big). */
SDDaily._frame = function (d, c) {
    var M = SDDaily.M, U = SDHeroes.U;
    if (c.bg) c.bg.removeFromParent(true);
    var key = c.state === 'done' ? 'k2.day.done' : (c.state === 'today' ? 'k2.day.today' : (c.big ? 'k2.day.big' : 'k2.day.on'));
    var pad = c.state === 'today' ? M.todayPad * d.K : 0;
    c.bg = U.plain9(c.n, key, c.w + pad, c.h + pad, { z: 0, cap: 34 });
};

/** Thẻ hiện: ẩn tới lượt, bung + 3 hạt lấp lánh; thẻ hôm nay sau đó nhún mãi (repeatForever ngoài cùng, scaleTo tuyệt đối). */
SDDaily._showDay = function (d, c, t) {
    var n = c.n, k = n.getScale();
    n.setVisible(false);
    n.runAction(cc.sequence(cc.delayTime(t), cc.callFunc(function () {
        if (d.p._closed) return;
        n.setVisible(true);
        n.setScale(k * 0.5);
        n.runAction(cc.scaleTo(0.26, k).easing(cc.easeBackOut()));
        SDHeroes.U.sparkle(d.owner, n, 3, 34, true);
        if (c.state === 'today') {
            n.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () {
                if (c.state !== 'today' || d.p._closed) return;
                n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, k * 1.05), cc.scaleTo(0.5, k))));
            })));
        }
    })));
};

SDDaily._claim = function (d, x2) {
    var U = SDHeroes.U;
    if (d._busy || !d.st.can || d.p._closed) return;
    if (x2) {
        d._busy = true;
        SDAds.rewarded('sd_daily_x2', function (ok) {
            d._busy = false;
            if (d.p._closed) return;
            if (!ok) { U.toast(d.owner, SDText.T.noVideo, d.claim2.n, SDUi.Z_POP + 400); return; }
            SDDaily._give(d, true);
        });
        return;
    }
    SDDaily._give(d, false);
};

/**
 * Nhận quà ngày (anh 03/12 "nhận quà nhớ có action tiền bay và dấu tick đập vào"): thẻ lật sang đã nhận -> dấu tích ĐẬP VÀO như đóng
 * dấu (SDDaily._stamp: hiện to 2,2x mờ, lao xuống đúng cỡ 0,15 s easeIn, nảy nhẹ; thẻ rung + nhún theo cú đập, loé + lấp lánh +
 * tiếng smash) -> đúng lúc đập: xu / ngọc bay từ thẻ lên thanh trên sảnh (nhiều đồng, SDDaily.FLY) + số đếm; thanh trên nổi trên lớp
 * tối của popup trong lúc nhận (thấy rõ đồng bay vào + số chạy). Xong tự đóng popup.
 */
SDDaily._give = function (d, x2) {
    var U = SDHeroes.U, P = SDSave.get(), owner = d.owner, c = d.days[d.st.idx];
    var r = SDMeta.claimLogin(P, x2);
    if (r === 'limit') return;
    d.got = r;
    d._busy = true;
    SDSave.flush();
    SDSound.play('best');
    d.claim.on = false; d.claim2.on = false;
    d.claim.n.runAction(cc.fadeOut(0.2)); d.claim2.n.runAction(cc.fadeOut(0.2));
    d.st = { idx: d.st.idx, can: false };
    // thanh trên sảnh (xu / ngọc) nổi trên lớp tối popup tới khi đóng; số giữ giá trị CŨ tới lúc đồng bay (sảnh tự đặt số = hồ sơ khi
    // không có lượt đếm -> nhảy lên rồi tụt về lúc bắt đầu đếm): lượt đếm "chờ" t rất âm, U.fly kéo t về -0,55 lúc dấu tích đập
    if (owner.top && owner.top.setLocalZOrder) { d.topZ = owner.top.getLocalZOrder(); owner.top.setLocalZOrder(SDUi.Z_POP + 5); }
    if ((r.coins || r.gems) && owner.coins && owner.gems) {
        var c0 = P.coins - (r.coins || 0), g0 = P.gems - (r.gems || 0);
        owner.cnt = { t: -60, d: 0.7, coin: [c0, c0], gem: [g0, g0] };
    }
    // lật thẻ rồi đóng dấu
    var n = c.n, k = 1;
    n.stopAllActions();
    n.setVisible(true);
    n.setScale(k);
    n.runAction(cc.sequence(cc.scaleTo(0.14, 0.02, k), cc.callFunc(function () {
        c.state = 'done';
        SDDaily._frame(d, c);
        c.today.setVisible(false);
        c.val.setOpacity(200);
        if (x2) c.val.setText(SDDaily.text(c.R, 2));
        SDArt.fit(c.val, c.w - 18 * d.K);
    }), cc.scaleTo(0.18, k, k).easing(cc.easeBackOut()), cc.callFunc(function () {
        if (d.p._closed) return;
        SDDaily._stamp(d, c, function () {
            var from = n.getParent().convertToWorldSpace(n.getPosition());
            if (owner.cnt && owner.cnt.d) owner.cnt.t = 1;                 // hết "chờ": U.fly đặt lại -0,55 (đếm khi đồng tới thanh)
            if (r.coins) U.fly(owner, 'coin', r.coins, from, SDDaily.FLY.coin);
            if (r.gems) U.fly(owner, 'gem', r.gems, from, SDDaily.FLY.gem);
            if (r.draw) U.toast(owner, '+' + r.draw + ' ' + SDDaily.T.draw, n, SDUi.Z_POP + 400);
        });
    })));
    owner.runAction(cc.sequence(cc.delayTime(2.5), cc.callFunc(function () { d._busy = false; d.close(); })));
};
/** Đồng bay khi nhận DAILY (U.fly o): nhiều + to + bung rộng hơn mặc định (3-8 đồng, 1,1x, 46 đv) — quà ngày là khoảnh khắc chính. */
SDDaily.FLY = { coin: { cnt: 12, k: 1.35, spread: 64 }, gem: { cnt: 9, k: 1.35, spread: 64 } };
/** Đóng dấu tích: hiện to k0 x, mờ op0 -> lao xuống đúng cỡ trong `down` giây (easeIn) -> bẹp `squash` giây -> bật lại `back` giây. */
SDDaily.STAMP = { k0: 2.2, op0: 70, down: 0.15, squash: 0.05, back: 0.16 };

/** Dấu tích đập vào thẻ c như đóng dấu; lúc chạm: thẻ rung + nhún, loé sáng + lấp lánh + tiếng, rồi onHit(). */
SDDaily._stamp = function (d, c, onHit) {
    var U = SDHeroes.U, S = SDDaily.STAMP, ck = c.check, k = c.ckK || ck.getScale(), n = c.n, px = n.getPositionX(), py = n.getPositionY();
    ck.stopAllActions();
    ck.setVisible(true);
    ck.setOpacity(S.op0);
    ck.setScale(k * S.k0);
    var hit = function () {
        if (d.p._closed) return;
        d.stamped = true;
        SDSound.play('smash');
        // thẻ: nhún theo cú đập (bẹp xuống rồi bật lại) + rung ngắn, trả đúng chỗ cũ
        n.runAction(cc.sequence(cc.scaleTo(0.05, 1.07, 0.9), cc.scaleTo(0.2, 1, 1).easing(cc.easeBackOut())));
        n.runAction(cc.sequence(cc.moveTo(0.035, cc.p(px + 4, py - 3)), cc.moveTo(0.035, cc.p(px - 4, py + 1)), cc.moveTo(0.035, cc.p(px + 2, py)),
            cc.moveTo(0.035, cc.p(px, py))));
        // loé sáng dưới dấu + lấp lánh quanh thẻ
        var fl = SDArt.sprite('fx.flash'), fk = fl.sdK * 0.9;
        fl.setPosition(ck.getPosition());
        fl.setScale(fk * 0.3);
        n.addChild(fl, 4);
        fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.28, fk), cc.fadeOut(0.28)), cc.removeSelf()));
        U.sparkle(d.owner, ck, 10, 64, true);
        if (onHit) onHit();
    };
    ck.runAction(cc.sequence(cc.spawn(cc.scaleTo(S.down, k).easing(cc.easeIn(2.6)), cc.fadeIn(S.down)), cc.callFunc(hit),
        cc.scaleTo(S.squash, k * 1.16, k * 0.84), cc.scaleTo(S.back, k).easing(cc.easeBackOut())));
};

/** Còn quà hôm nay và chưa hiện popup này hôm nay trong phiên -> toLobby mở sảnh kèm popup DAILY. */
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
    var rk = Math.max(1, Math.min(SDMeta.CFG.RANK_N, w.rank | 0));      // giải 25 người: hạng 6-10 cũng có thưởng (SDMeta.rankGems)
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

// px mockup g7_daily (1536 x 1024; màn [8, 63, 1528, 964]): [tâm x, tâm y, rộng, cao]; trong thẻ: lệch dọc so tâm thẻ (px, xuống +).
// 03/12 (anh "title daily login bị cao, title rất hay ghép sai"): ĐO LẠI bằng điểm ảnh (runner-work/daily2/measure.py) — panel = mép
// NGOÀI viền sọc thấy được (trước [925, 568.5, 990, 753] dư 21 px trên đầu -> mép khung dựng ra cao hơn mockup, tấm tiêu đề như
// lún vào khung, vùng đầu popup cao); plate = thân tấm cong TB 10..90 % bề ngang (165,1..273,5 — runner-work/daily2/mock_plates.py,
// cùng cách đo mọi màn), harness platePlace kiểm tâm tấm so mép trên khung lệch <= 1 % cao khung; title = tâm dải chữ hoa (190..238).
// claim / claim2: mép viền nâu mặt nút [518..882] / [906..1324], cùng tâm dọc 834,5 + cùng cao; btnSz = cỡ chung 2 chữ (chữ hoa
// mockup CLAIM 42 / CLAIM x2 40 px -> 41 px).
// Popup: chỉ phần khung (panel) + tấm tiêu đề; fan = giọt vàng hai đầu tấm [x trái, x phải, y, cao hình k6.fx.drops] (đo 02/12: cụm
// vàng 63 x 72 px tâm 587,5 / 1247 y 212 -> hình kit cao 1,41 x cụm vàng, tâm hình thấp hơn 6 px như PETS g2); title = tâm chữ.
SDDaily.M = {
    sc: [8, 63, 1528, 964],
    panel: [923, 575, 974, 724], plate: [919.5, 219.3, 585, 108.4], titleSz: 39.5, close: [1352.5, 253, 80],
    fan: [588, 1247.5, 218, 101], title: [919.5, 214.5],
    dayX: [589, 809, 1029, 1252.5, 596.5, 830, 1156.5], dayY: [416, 416, 416, 416, 646.5, 646.5, 647],
    small: [200, 210], small2: [213, 209], big: [399, 208], todayPad: 16,
    dayY0: -79, daySz: 19.7, icY: -20, icH: 78 /* 02/12: 70 ra icon nhỏ hơn mockup ~10-25 % (kit có lề) */, valY: 39, valSz: 17.1, ckY: 80.5, ckH: 40,
    todayP: [138, 37], todayY: 80, todaySz: 16.0,
    bigIcY: -2, bigIcH: 105, bigValY: 74.5, bigValSz: 21.3, bigCkY: 80.5,
    claim: [700, 834.5, 360, 109], claim2: [1115, 834.5, 413, 109], btnSz: 31.6,
    claim2Ic: [995.5, 833, 71, 42, 0.9]     // máy quay trắng (kit4) trên CLAIM x2: tâm + cỡ PHẦN TRẮNG đo mockup + hệ số cao cả mảnh
                                             // (tờ so g7: 1 / CAM_W ra to hơn mockup 24 %, 1,0 còn +12 % — máy quay g7 viền mảnh hơn g8)
};
