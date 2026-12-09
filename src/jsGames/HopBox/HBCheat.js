// FILE: src/jsGames/HopBox/HBCheat.js
/**
 * Cheat Chick Carton — CHỈ gói test (com.app.test / com.app.test.portrait), như SHCheat. Một nút "CHEAT" nhỏ dưới nút BACK
 * (sảnh + màn chơi; bên phải dưới cài đặt là chỗ chừa cho nút QC booster đợt 2). Popup:
 *   sảnh : nhảy màn (-10 / -1 / +1 / +10, GO), +10.000 xu, mở + 5 mỗi booster, đầy heo đất (anh 25/11), sang ngày mới,
 *          mở hết nút Journey (anh 26/11), xoá hồ sơ, "Feature unlock info" (anh 27/11).
 *   màn  : THẮNG NGAY (chạy luồng sau thắng như thật), BOT tự chơi (bật / tắt), +5 booster, "Feature unlock info", nhảy màn.
 * "Feature unlock info" (anh 27/11): bảng CUỘN mọi tính năng có mốc mở (level + thời điểm + đã mở chưa theo hồ sơ), số đọc thẳng
 * từ biến cấu hình lúc chạy (unlockInfo) -> đổi config / KV là bảng đổi theo.
 * Phím adb (gói test, onKeyReleased): DPAD_RIGHT thắng ngay, DPAD_UP bật / tắt bot, DPAD_DOWN +5 booster.
 * Dòng log "HBCHEAT ..." để harness / logcat đọc.
 */
var HB_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];

var HBCheat = (function () {
    var COINS = 10000, BOOST = 5;

    function on() {
        if (HBCheat._force !== undefined) return HBCheat._force;
        var pkg = '';
        try { pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : ''; } catch (e) { pkg = ''; }
        return HB_CHEAT_PKGS.indexOf(pkg) >= 0;
    }

    function boostAll() {
        var P = HBSave.get(), i;
        for (i = 0; i < HBMeta.BOOSTERS.length; i++) {
            var k = HBMeta.BOOSTERS[i];
            // v8: chưa tới màn mở thì popup "Item Unlocked" + hướng dẫn vẫn hiện ở màn mở (trước đây đánh dấu đã xem -> anh không
            // bao giờ thấy popup khi đã bấm +5)
            if (!P.unlocked[k]) HBFlow.boosterEarly(P, k, false);
            P.unlocked[k] = true;
            P.boost[k] = (P.boost[k] | 0) + BOOST;
        }
        HBSave.flush();
        cc.log('HBCHEAT boost +' + BOOST);
    }

    /**
     * Nhảy màn: mở + tặng booster theo mốc như cũ, NHƯNG popup "Item Unlocked" (+ bay về ô + hướng dẫn lần đầu) vẫn chờ hiện ở màn
     * vào kế tiếp (v8: trước đây mở lặng lẽ -> nhảy qua màn 8 / 12 / 16 bằng cheat thì không bao giờ thấy popup).
     */
    function cheatUnlock(P, lv) {
        var nu = HBMeta.unlockBoosters(P, lv), i;
        for (i = 0; i < nu.length; i++) HBFlow.boosterEarly(P, nu[i], true);
    }

    /** Nút nhỏ dưới BACK (toạ độ stage). */
    function button(owner, x, y, cb, w, h) {
        var n = new cc.Node();
        w = w || 170; h = h || 74;
        n.addChild(HBArt.nine('ui', 'tag_small', w, h, 30), 0);
        var lb = HBArt.label('CHEAT', 34 * h / 74, { plain: true, color: [200, 40, 40], w: w - 30 });
        lb.setPosition(0, 2);
        n.addChild(lb, 1);
        n.setPosition(x, y);
        n._sx = n._sy = 1;
        owner.stage.addChild(n, 45);
        var b = { node: n, x: x, y: y, w: w + 20, h: h + 20, on: true, cb: cb };
        owner.btns.push(b);
        return b;
    }

    function cheer(p, b, str) {
        // anh 26/11 "text bay bị dưới button": chữ nảy GIỮA chính nút vừa bấm (trên mọi nút, z 50), nhích lên ít rồi tan - không
        // bay sang khe / nút trên
        var t = HBArt.label(str, 64, { color: [255, 230, 90], edge: [110, 50, 0] });
        t.setPosition(b.x, b.y + 6);
        p.box.addChild(t, 50);
        var k = t._sx || 1;
        t.setScale(k * 0.4);
        t.runAction(cc.sequence(cc.scaleTo(0.14, k * 1.2).easing(cc.easeBackOut()), cc.scaleTo(0.08, k),
            cc.spawn(cc.moveBy(0.6, cc.p(0, 40)), cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.3))), cc.removeSelf(true)));
    }

    /** Hàng nhảy màn trong popup p ở y; go(lv) khi bấm GO. */
    function levelRow(p, y, start, go) {
        var lv = Math.max(1, start | 0), lb = p.text(HBText.LEVEL + ' ' + lv, 54, 0, y + 90, {});
        function set(v) { lv = Math.max(1, v); lb.setText(HBText.LEVEL + ' ' + lv); }
        var steps = [[-10, -330], [-1, -165], [1, 165], [10, 330]], i;
        for (i = 0; i < steps.length; i++) {
            (function (d, x) {
                p.button(d < 0 ? 'cream' : 'green', 150, x, y, (d > 0 ? '+' : '') + d, function () { set(lv + d); }, { h: 104, size: 44 });
            })(steps[i][0], steps[i][1]);
        }
        p.button('green', 240, 0, y - 130, 'GO', function () { go(lv); }, { h: 110, size: 50 });
    }

    function lobbyButton(lobby) {
        if (!on()) return;
        // phải nút BACK, cùng hàng HUD (anh 24/11) - HBLobby.L.cheat [x, y xuống, rộng, cao]
        var u = lobby.u, C = lobby.L.cheat || [252, 88, 140, 64];
        button(lobby, C[0] * u, (lobby.TY || lobby.HH) - C[1] * u, function () { lobbyPopup(lobby); }, C[2] * u, C[3] * u);
    }

    /**
     * Heo đất đầy (anh 25/11 "thêm cheat hoàn thành piggy bank"): chưa có kỳ / kỳ đã đóng / hết giờ -> mở kỳ 7 ngày mới, xu trong
     * heo = mốc cuối (1000) -> cả 5 mốc nhận được (nhận lần lượt như thật). Heo chưa mở (màn < F.piggy) -> false.
     */
    function fillPiggy() {
        var P = HBSave.get(), now = HBSave.now();
        if (!HBMeta.piggyOpen(P)) return false;
        if (!HBMeta.piggyOn(P, now)) HBMeta.piggyNew(P, now);
        P.piggy.prog = HBMeta.piggyFinal();
        HBSave.flush();
        cc.log('HBCHEAT piggy full');
        return true;
    }

    /**
     * Mở hết Journey (anh 26/11 "thêm cheat mở all journey"): chưa tới mốc mở (P.level < HBJMeta.cfg().open = 28) thì nhảy màn
     * chính lên mốc đó (mở + tặng booster theo mốc như nút GO); đợt hiện tại reached = số nút của đợt -> mọi nút chưa qua đều
     * 'current' (vào chơi được), nút đã qua giữ sao. Trả số nút.
     */
    function openJourney() {
        var P = HBSave.get(), lv = HBJMeta.cfg().open || 28;
        if (!HBJMeta.open(P)) {
            P.level = lv;
            cheatUnlock(P, lv);
        }
        var J = HBJMeta.ensure(P), n = HBJMeta.count(P);
        J.reached = Math.max(J.reached | 0, n);
        HBSave.flush();
        cc.log('HBCHEAT journey all ' + n + ' level ' + P.level);
        return n;
    }

    /**
     * Popup cheat sảnh. anh 27/11 thêm "Feature unlock info": bản 1 cột (900 x 1490, nút cao 150 xếp sát nhau) chật -> lưới 2 cột
     * (LP): nhảy màn trên cùng, 6 nút 2 x 3 (nút kem "Reset profile" cuối cột phải), nút cam "Feature unlock info" rộng
     * dưới cùng. Toạ độ trong box theo đỉnh khung T = H / 2; khe giữa các nút >= 26 px (harness lb25 đo chồng).
     */
    // ruy băng tiêu đề nhô ~182 trên đỉnh khung (HBUi.Pop chỉ tính h + 140): co theo h + 350 để máy thấp (4:3) vẫn trọn ruy băng
    var FIT_PAD = 350;
    var LP = { W: 960, H: 1200, lvRow: 290, bw: 420, bh: 124, bx: 215, row0: 590, dy: 150, cap: 30, info: [640, 130, 1060] };
    function lobbyPopup(lobby) {
        var P = HBSave.get(), p = new HBUi.Pop(lobby, LP.W, LP.H, {}), T = LP.H / 2;
        p.fitTo(LP.H + FIT_PAD, 6);
        p.title('CHEAT', { size: 70 });
        p.closeBtn();
        levelRow(p, T - LP.lvRow, P.level, function (lv) {
            P.level = lv;
            cheatUnlock(P, lv);
            HBSave.flush();
            cc.log('HBCHEAT level ' + lv);
            p.closeFx(function () { lobby.refresh(); });
        });
        // nút lưới: cùng cao chữ hoa (o.cap) cho cả 6 nút, chữ dài thì co theo mặt nút như cũ
        function gb(kind, col, row, str, cb) {
            return p.button(kind, LP.bw, col * LP.bx, T - LP.row0 - row * LP.dy, str, cb, { h: LP.bh, cap: LP.cap, fillW: 0.9, mk: 'cheat.' + str });
        }
        var bc = gb('green', -1, 0, '+10,000 coins', function () { HBSave.addCoins(COINS); HBSave.flush(); lobby.refresh(); cheer(p, bc, '+10,000'); });
        var bb = gb('green', 1, 0, '+5 boosters', function () { boostAll(); cheer(p, bb, '+5'); });
        var bp = gb('green', -1, 1, 'Fill Piggy Bank', function () {
            if (fillPiggy()) { lobby.refresh(); cheer(p, bp, 'FULL!'); }
            else cheer(p, bp, HBText.LEVEL + ' ' + HBMeta.F.piggy + '+');
        });
        // anh 26/11 "thêm cheat nhảy sang ngày mới để tôi test qua ngày": giờ game +24 h (HBSave.timeOff), dựng lại sảnh -> chạy lại
        // luồng vào sảnh (Login / Daily Gift / streak / sự kiện như sáng hôm sau)
        var dOff = Math.round(HBSave.timeOff() / 86400000);
        gb('green', 1, 1, 'Next day' + (dOff ? ' (+' + dOff + ')' : ''), function () {
            HBSave.setTimeOff(HBSave.timeOff() + 86400000);
            HBSave.flush();
            cc.log('HBCHEAT next day +' + Math.round(HBSave.timeOff() / 86400000));
            p.closeFx(function () { lobby.scene.toLobby(); });
        });
        var bj = gb('green', -1, 2, 'Open all Journey', function () {
            var n = openJourney();
            cheer(p, bj, n + ' OPEN!');
            // chữ nảy xong mới đóng: dựng lại sảnh (nút JOURNEY hiện nếu vừa nhảy lên màn 28)
            p.box.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () {
                p.closeFx(function () { lobby.scene.toLobby(); });
            })));
        });
        gb('cream', 1, 2, 'Reset profile', function () {
            HBSave.reset();
            cc.log('HBCHEAT reset');
            p.closeFx(function () { lobby.scene.toLobby(); });
        });
        p.button('orange', LP.info[0], 0, T - LP.info[2], 'Feature unlock info', function () { infoPopup(lobby); },
                 { h: LP.info[1], cap: LP.cap + 2, mk: 'cheat.info' });
        p.open();
        return p;
    }

    function gameButton(board) {
        if (!on() || board.opt.trial) return;
        var u = board.u;
        button(board, board.L.back[0] * u + 40, (board.TY || board.HH) - 210 * u, function () { gamePopup(board); });
    }

    /** Popup cheat trong màn: 3 nút xanh + nút cam "Feature unlock info" (anh 27/11) cao 130 cách 150, hàng nhảy màn dưới cùng. */
    var GP = { W: 900, H: 1200, bw: 560, bh: 130, y0: 220, dy: 150, lvRow: 920 };
    function gamePopup(board) {
        var p = new HBUi.Pop(board, GP.W, GP.H, {}), T = GP.H / 2, o = { h: GP.bh };
        p.fitTo(GP.H + FIT_PAD, 6);
        function y(i) { return T - GP.y0 - i * GP.dy; }
        p.title('CHEAT', { size: 70 });
        p.closeBtn();
        p.button('green', GP.bw, 0, y(0), 'WIN NOW', function () { p.closeFx(function () { winNow(board); }); }, o);
        p.button(board._bot ? 'cream' : 'green', GP.bw, 0, y(1), board._bot ? 'BOT: OFF' : 'BOT: ON', function () {
            p.closeFx(function () { toggleBot(board); });
        }, o);
        var bb = p.button('green', GP.bw, 0, y(2), '+5 boosters', function () {
            boostAll(); board._syncSlots(); cheer(p, bb, '+5');
        }, o);
        p.button('orange', GP.bw, 0, y(3), 'Feature unlock info', function () { infoPopup(board); }, { h: GP.bh, mk: 'cheat.info' });
        levelRow(p, T - GP.lvRow, board.level + 1, function (lv) {
            var P = HBSave.get();
            P.level = lv;
            cheatUnlock(P, lv);
            HBSave.flush();
            cc.log('HBCHEAT level ' + lv);
            p.closeFx(function () { board.scene.startLevel(lv); });
        });
        p.open();
        return p;
    }

    /** Thắng ngay: bỏ phần còn lại của bàn, chạy đúng luồng sau thắng (thưởng, rương, QC, popup). */
    function winNow(board) {
        if (board.state === 'won' || board.state === 'intro') return;
        cc.log('HBCHEAT win ' + board.level);
        board._bot = null;
        board.state = 'won';
        board._endDrag();
        HBGuide.clear(board);
        board._win();
    }

    /** Bot tự chơi (HBBot greedy): mỗi 0,22 s một bước lưới, qua lõi như ngón tay (sự kiện -> hoạt cảnh y như thật). */
    function toggleBot(board) {
        if (board._bot) { board._bot = null; board.unschedule(botTick); cc.log('HBCHEAT bot off'); return; }
        if (typeof HBBot === 'undefined') return;
        board._bot = HBBot.create(board.B, 'greedy', 7);
        board.schedule(botTick, 0.22);
        cc.log('HBCHEAT bot on');
    }
    function botTick() {
        var board = this, B = board.B;
        if (!board._bot || board.state !== 'play' || board.pops.length) return;
        if (B.pending.length || board._anim > 0 || board.D.isDragging()) return;
        board._drain();
        var m = board._bot.next();
        if (!m) { board._bot = null; board.unschedule(botTick); cc.log('HBCHEAT bot stuck'); return; }
        if (B.tryStep(m.p, m.dx, m.dy)) { board.D.snap && board.D.snap(m.p); board.think = 0; }
        board._drain();
    }

    // ================================================================ Feature unlock info (anh 27/11)
    function titleCase(s) {
        return String(s).toLowerCase().replace(/(^|\s)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
    }
    /**
     * Mọi tính năng có mốc mở (anh 27/11 "liệt kê đầy đủ level, thời điểm unlock"). Số đọc THẲNG từ biến cấu hình lúc chạy:
     * HBMeta.F / ELEMENTS / PIN / EV / CUP / SPIN / PIG / EB / SPEED_FROM, HBTune.boost / rules / dda, HBAds.cfg() (config KV của
     * gói), HBJMeta.cfg() (res/HopBox/levels/journey.json), HBBoard.L.rvb / mh, bảng màn (Hard / Super Hard đầu, pinata đầu, vòng
     * lặp) -> đổi config là bảng đổi theo; chỗ còn là hằng số trong code (màn 5 câu mở màn / 6 lời khen...) ghi tên hàm ở `s`.
     * Quy ước mốc của HBMeta: k 'reach' = có khi màn ĐANG TỚI P.level >= lv (tức vừa thắng lv - 1); 'win' = chạy ở kết màn lv
     * (thắng màn lv); 'play' = khi vào / trong màn lv. need = điều kiện thêm chưa đạt (vd "RV 1/3": số QC thưởng đã xem trọn đời).
     * Trả [{h: nhóm, rows: [{n, lv, k, t (thời điểm), s (nguồn), need}]}], mỗi nhóm sắp theo lv. Không đổi hồ sơ (không gọi eventOn /
     * derbyOn - hai hàm đó tự mở kỳ).
     */
    function unlockInfo(P) {
        P = P || HBSave.get();
        var F = HBMeta.F, TU = HBTune, RU = TU.rules, BO = TU.boost, A = {}, JC = {}, BL = {}, i, n, k, L, lv, o;
        try { A = HBAds.cfg() || {}; } catch (e) { A = {}; }
        try { if (typeof HBJMeta !== 'undefined') JC = HBJMeta.cfg() || {}; } catch (e2) { JC = {}; }
        if (typeof HBBoard !== 'undefined' && HBBoard.prototype && HBBoard.prototype.L) BL = HBBoard.prototype.L;
        var RVB = BL.rvb || { level: 17, after: 30, time: 10, limit: 3, magnet: 80 }, MH = BL.mh || { level: 17, rv: 3, idle: 10 };
        var EV = HBMeta.EV, CUP = HBMeta.CUP, SP = HBMeta.SPIN, PG = HBMeta.PIG, EB = HBMeta.EB, PIN = HBMeta.PIN, EL = HBMeta.ELEMENTS;
        var rv = P.ads ? (P.ads.rv | 0) : 0, nLv = HBLevels.count ? HBLevels.count() : 0;
        function lvAt(m) { try { var r = HBLevels.get(m, null); return r ? r.lv : null; } catch (e3) { return null; } }
        function elN(key) { return HBText.EL && HBText.EL[key] ? HBText.EL[key][0] : key; }
        function boN(key) { return HBText.BO && HBText.BO[key] ? HBText.BO[key][0] : key; }
        function needRv(want) { return rv < want ? 'RV ' + rv + '/' + want : ''; }
        // màn Hard / Super Hard ĐẦU TIÊN theo bảng màn (lv.diff 1 / 2)
        var hard1 = 0, shard1 = 0;
        for (n = 1; n <= nLv && (!hard1 || !shard1); n++) {
            lv = lvAt(n);
            if (!lv) continue;
            if ((lv.diff | 0) === 1 && !hard1) hard1 = n;
            if ((lv.diff | 0) === 2 && !shard1) shard1 = n;
        }
        // pinata đầu tiên (HBMeta.pinataWin + pinNextOk): đếm từ lượt thắng khi màn tới > PIN.from, màn đầu qua lọc (không Hard /
        // Super Hard, không màn giới thiệu phần tử)
        var pin1 = 0;
        for (n = PIN.from + 1; n <= Math.min(nLv, PIN.from + 80) && !pin1; n++) { lv = lvAt(n); if (lv && !((lv.diff | 0) > 0) && !lv.intro) pin1 = n; }
        if (!pin1) pin1 = PIN.from + 1;
        // rương (HBMeta.chestAt): màn thắng có rương đầu tiên / thứ hai, rương đầu có nút QC x2 (màn tới >= F.chestVideo)
        var ch1 = 1, ch2, chV;
        while (ch1 < 1000 && !HBMeta.chestAt(ch1)) ch1++;
        ch2 = ch1 + 1;
        while (ch2 < 2000 && !HBMeta.chestAt(ch2)) ch2++;
        chV = ch1;
        while (chV < 2000 && !(HBMeta.chestAt(chV) && chV + 1 >= F.chestVideo)) chV++;
        // cửa sổ Try It Early từng phần tử (HBMeta.trialOffer): [màn thắng đầu, màn thắng cuối]
        var win = {}, wOrder = [], lastS = EL[EL.length - 1][1];
        for (L = F.trial; L <= lastS; L++) {
            o = HBMeta.trialOffer(L);
            if (!o) continue;
            if (!win[o.k]) { win[o.k] = [L, L]; wOrder.push(o.k); } else win[o.k][1] = L;
        }
        var th = [];
        for (i = 0; i < EV.themes.length; i++) th.push(HBText.EV && HBText.EV[EV.themes[i]] ? titleCase(HBText.EV[EV.themes[i]][0]) : EV.themes[i]);
        var jOpen = JC.open || 28, jDays = JC.cycleDays || 7, jN = JC.perCycle || 80;
        var interL = A.interStartLevel || 5, banL = A.bannerStartLevel || 14, gap = A.interGapSec === undefined ? 60 : A.interGapSec;
        var meta = [], boost = [], elem = [], ads = [], lvl = [];
        function R(a, name, l, kind, t, s, need) { a.push({ n: name, lv: Math.max(1, l | 0), k: kind, t: t, s: s, need: need || '' }); }

        R(meta, 'Level Complete page', F.levelComplete, 'win', 'Win page after Lv ' + F.levelComplete + '+ (Lv 1-' + (F.levelComplete - 1) +
          ' slide straight to the next level).', 'HBMeta.F.levelComplete');
        R(meta, '+' + RU.levelCoins + ' coins per win', F.coins, 'win', 'Every win from Lv ' + F.coins + ': +' + RU.levelCoins +
          ' coins; CLAIM x3 (ad) on the win page.', 'HBMeta.F.coins');
        R(meta, 'Achievements', F.levelComplete, 'win', 'Checked on the win page from Lv ' + F.levelComplete +
          ': levels, chicks, days played, hard levels, wins in one day.', 'HBMeta.onWin (res.page)');
        R(meta, 'Achievement: Speed Solver', HBMeta.SPEED_FROM, 'win', 'Once: win a main level from Lv ' + HBMeta.SPEED_FROM + ' in ' +
          HBMeta.SPEED_SEC + ' s or less.', 'HBMeta.SPEED_FROM');
        R(meta, 'Farm Calendar (Login 7)', F.login7, 'reach', 'After winning Lv ' + (F.login7 - 1) + ': pops on the next lobby visit, then the ' +
          '1st lobby visit each day (' + HBMeta.LOGIN.length + '-day rewards). Lobby button.', 'HBMeta.F.login7');
        R(meta, 'Level chest', ch1, 'win', 'Opens on winning Lv ' + ch1 + ', ' + ch2 + ', ' + (ch2 + ch2 - ch1) +
          '... (chest bar x/10 on the win page).', 'HBMeta.chestAt');
        R(meta, 'Chest x2 (ad)', chV, 'win', 'Chest gets a x2 ad button from the Lv ' + chV + ' chest (next level >= ' + F.chestVideo + ').',
          'HBMeta.F.chestVideo');
        R(meta, 'Morning Basket (Daily Gift)', F.gift, 'reach', 'After winning Lv ' + (F.gift - 1) + ': opens in the win flow (1st time each ' +
          'day) + lobby button. ' + HBMeta.GIFT.length + ' gifts/day (1 free, rest ads), resets 0h.', 'HBMeta.F.gift');
        R(meta, 'Daily Streak', F.streak, 'reach', 'From winning Lv ' + (F.streak - 1) + ': the 1st win each day adds +1 (14-day cycle). ' +
          'Broken streak -> Save Streak (ad).', 'HBMeta.F.streak');
        R(meta, th[0] + ' (collect event)', F.collect, 'reach', 'Opens on reaching Lv ' + F.collect + ', Welcome when entering it (or lobby). ' +
          EV.days + '-day rounds back to back: ' + th.join(' > ') + '.', 'HBMeta.F.collect');
        R(meta, 'Duckling Derby (league)', F.cup, 'reach', 'Season starts on reaching Lv ' + F.cup + ': Welcome + How to Play on entering. ' +
          CUP.hours + ' h seasons, ' + CUP.rows + ' players, ' + HBText.LEAGUES.length + ' leagues.', 'HBMeta.F.cup');
        R(meta, 'Lucky Spin', F.spin, 'reach', 'After winning Lv ' + (F.spin - 1) + ': opens by itself once (win page); lobby SPIN. ' + SP.max +
          ' spins/day (1 free + ' + SP.ad + ' ads).', 'HBMeta.F.spin');
        R(meta, 'Try It Early (trial)', F.trial, 'win', 'Popup after winning Lv ' + F.trial + '+ inside an element window' +
          (wOrder.length ? ' (first: Lv ' + win[wOrder[0]][0] + '-' + win[wOrder[0]][1] + ' -> ' + elN(wOrder[0]) + ')' : '') +
          '; asks again after 3 wins.', 'HBMeta.F.trial');
        R(meta, 'Piggy Bank', F.piggy, 'reach', PG.days + '-day round starts when you win Lv ' + (F.piggy - 1) + ' (+' + PG.gold +
          ' coins per win into the piggy); lobby button; next round after ' + PG.cd + ' wins.', 'HBMeta.F.piggy');
        R(meta, 'Lantern Trail (Journey)', jOpen, 'reach', 'After winning Lv ' + (jOpen - 1) + ': CONTINUE opens the Journey map (intro + ' +
          'guide); lobby JOURNEY button. ' + jDays + '-day rounds, ' + jN + ' nodes.', 'journey.json open');
        R(meta, 'Pinata', pin1, 'play', 'Counting starts after winning Lv ' + PIN.from + '; a Pinata every ' + PIN.stage + ' wins (main + ' +
          'Journey) on the next level unless Hard / Super Hard / intro. First: Lv ' + pin1 + '.', 'HBMeta.PIN');

        for (i = 0; i < HBMeta.BOOSTERS.length; i++) {
            k = HBMeta.BOOSTERS[i];
            R(boost, boN(k), BO[k].unlock, 'play', 'On entering Lv ' + BO[k].unlock + ': Item Unlocked popup + first-use tutorial, +' +
              BO[k].grant + ' free. Refill: ' + BO[k].price + ' coins or 1 ad.', 'HBTune.boost.' + k);
        }
        R(boost, 'Shrinker on Stone', RU.shrinkStoneLevel, 'play', 'Shrinker can shrink Stone trays from Lv ' + RU.shrinkStoneLevel + '.',
          'HBTune.rules.shrinkStoneLevel');
        R(boost, 'Help me! (stuck)', 1, 'play', 'No moves left: the first time FREE x' + RU.deadFirstMagnets + ' magnets, later x1 per ad ' +
          '(or RESTART).', 'HBTune.rules.deadFirstMagnets');

        for (i = 0; i < EL.length; i++) {
            k = EL[i][0]; L = EL[i][1];
            R(elem, elN(k), L, 'play', 'Intro level ' + L + ': popup when entering, then in later levels.' +
              (win[k] ? ' Try It Early after winning Lv ' + win[k][0] + '-' + win[k][1] + ' (plays ' + L + ', ' + (L + 1) + ').' : ''),
              'HBMeta.ELEMENTS');
        }

        R(ads, 'Interstitial', interL, 'win', 'After winning Lv ' + interL + '+, before LEVEL COMPLETE; >= ' + gap +
          ' s apart. KV hopbox.interStartLevel.', 'HBAds.cfg().interStartLevel');
        R(ads, 'Ad notice screen', interL, 'win', 'Before the 1st interstitial each day, max ' + (A.noticeLife || 5) + ' times ever.',
          'HBAds.cfg().noticeLife');
        R(ads, 'Banner (bottom)', banL, 'play', 'In levels from Lv ' + banL + ' (never in the lobby). KV hopbox.bannerStartLevel.',
          'HBAds.cfg().bannerStartLevel');
        R(ads, 'CLAIM x3 coins (ad)', F.coins, 'win', 'Win page button from Lv ' + F.coins + ' (level coins x3).', 'HBPopups.levelComplete');
        R(ads, 'Ad bubble (free booster)', RVB.level, 'play', 'In a level after ' + RVB.after + ' s with no chick placed; stays ' + RVB.time +
          ' s, max ' + RVB.limit + ' per play (' + RVB.magnet + '% Magnet).', 'HBBoard.L.rvb');
        R(ads, 'Ad hammer cell', MH.level, 'play', 'Main levels, after ' + MH.idle + ' s idle; needs ' + MH.rv + '+ rewarded ads ever.',
          'HBBoard.L.mh', needRv(MH.rv));
        R(ads, 'Extra Bonus (ad)', F.extraBonus, 'win', 'Win page time bonus from Lv ' + F.extraBonus + '; needs ' + EB.ads +
          '+ rewarded ads ever.', 'HBMeta.F.extraBonus', needRv(EB.ads));

        R(lvl, 'Drag tutorial', 1, 'play', 'Lv 1: a hand drags the first tray until you touch.', 'HBFlow.beforeLevel (tut_drag)');
        R(lvl, '50% + Color Complete', RU.halfwayFromLevel, 'play', "'50% - nice!' at half the chicks and 'Color Complete!' per color, from Lv " +
          RU.halfwayFromLevel + '.', 'HBTune.rules.halfwayFromLevel');
        R(lvl, 'Start tips', 5, 'play', 'Toast when entering Hard levels (Lv 5+), every 100th level and on replay.', 'HBFlow.startTip');
        R(lvl, 'Praise (Good / Great / Amazing)', 6, 'play', 'Big moves get praise from Lv 6 (cooldown ' + RU.motivateCooldown + ' s).',
          'HBBoard._praise');
        if (hard1) R(lvl, 'Hard level', hard1, 'play', 'Hard intro + red tab when entering (Lv 5+, once per level). First Hard: Lv ' +
                     hard1 + '.', 'levels json diff 1');
        if (shard1) R(lvl, 'Super Hard level', shard1, 'play', 'Super Hard intro + purple tab. First Super Hard: Lv ' + shard1 + '.',
                      'levels json diff 2');
        R(lvl, 'Dynamic difficulty (DDA)', TU.dda.start, 'play', 'From Lv ' + TU.dda.start + ': ' + TU.dda.easier + ' tough levels in a row ' +
          '-> easier levels, ' + TU.dda.harder + ' good ones -> back to normal.', 'HBTune.dda.start');
        if (nLv) R(lvl, 'Level loop', nLv + 1, 'play', 'After Lv ' + nLv + ' levels repeat from Lv ' + RU.loopStart + ' (intro levels skipped).',
                   'HBLevels.count');

        var S = [['META FEATURES', meta], ['BOOSTERS', boost], ['BOARD ELEMENTS', elem], ['ADS', ads], ['LEVELS & TIPS', lvl]], out = [];
        for (i = 0; i < S.length; i++) {
            var a = S[i][1];
            for (n = 0; n < a.length; n++) a[n]._i = n;
            a.sort(function (x, y) { return (x.lv - y.lv) || (x._i - y._i); });
            out.push({ h: S[i][0], rows: a });
        }
        return out;
    }

    /**
     * Popup "Feature unlock info": bảng cuộn dọc (anh 27/11 "danh sách dài thì cuộn được"). KHÔNG ScrollView (bẫy JSB nuốt chạm) và
     * KHÔNG listener riêng: chạm đi qua HBUi.route của màn chủ như mọi popup; Pop.touch bọc thêm pha 'moved' (kéo > 14 px = cuộn, nhả
     * nút đang giữ; nhả tay không bấm). Cắt theo khung nhìn bằng ClippingNode khuôn SPRITE (lòng kem đặc của ui/panel, alphaThreshold
     * 0,5 - cấm DrawNode làm khuôn), dòng ngoài khung ẩn (setVisible) cho nhẹ JSB. Quán tính: repeatForever ngoài cùng trên p.layer.
     * Mỗi dòng: "Lv N" | tên | trạng thái theo hồ sơ (OPEN / NEXT WIN / LOCKED / "RV 1/3") + dòng chữ nhỏ thời điểm mở; nhóm có dải
     * kem tiêu đề. Chữ teal trên nền kem (cấm nâu đen), HBArt.label vẽ cỡ x Q.
     */
    var IP = { W: 980, side: 85, top: 238, bot: 46, lvW: 132, stW: 168, cap: 24, lvCap: 24, stCap: 19, sub: 18, line: 30, head: 62, drag: 14 };
    var C_SUB = [38, 92, 104], C_ON = [34, 128, 30], C_WAIT = [204, 96, 0], C_OFF = [112, 122, 130];
    function infoPopup(owner) {
        // cao khung theo màn: ruy băng (nhô ~172 trên đỉnh khung) dưới tai thỏ, đáy cách mép >= 10 (1920: 1560, 2400: 2000)
        var P = HBSave.get(), W = IP.W, H = Math.max(900, Math.min(2000, owner.HH - 360 - 2 * (owner.ST || 0))), T = H / 2;
        var p = new HBUi.Pop(owner, W, H, {}), secs = unlockInfo(P), cs = HBArt.capSize, FT = HBArt.FONT_T(), TL = HBArt.TEAL;
        p.fitTo(H + FIT_PAD, 6);
        p.title('UNLOCK INFO', { size: 64 });
        p.closeBtn();
        var VW = W - 2 * IP.side, VX = -VW / 2, vTop = T - IP.top, vBot = -T + IP.bot, VH = vTop - vBot, cy = (vTop + vBot) / 2;
        p.text(HBText.LEVEL + ' ' + P.level + ' now - OPEN = reached - drag to scroll', cs(20, true), 0, T - 202, { plain: true, color: TL, w: VW, mk: 'info.sub' });
        // khung nhìn: ClippingNode khuôn sprite chữ nhật (lòng kem đặc 200..427 x 300..641 của popup_panel, alpha 255)
        var st = HBArt.part('ui', 'panel', 200, 300, 427, 641), clip;
        if (st._missing || typeof cc.ClippingNode !== 'function') clip = new cc.Node();
        else {
            st.setScale(VW / 227, VH / 341);
            clip = new cc.ClippingNode(st);
            clip.setAlphaThreshold(0.5);
        }
        clip.setCascadeOpacityEnabled(true);
        p.add(clip, 0, cy, 5);
        var list = new cc.Node();
        list.setCascadeOpacityEnabled(true);
        clip.addChild(list, 0);
        function lab(par, str, size, o, x, y) { var l = HBArt.label(str, size, o); l.setPosition(x, y); par.addChild(l, 2); return l; }
        // bẻ dòng chữ nhỏ theo bề ngang đo bằng chính font (đo từng từ một lần; chừa 6 % cho kerning / font máy rộng hơn tổng bước chữ)
        var subSz = cs(IP.sub, true), meas = HBArt.label('', subSz, { plain: true, ax: 0 }), wW = {}, spW;
        function ww(s) { if (wW[s] === undefined) { meas.setText(s); wW[s] = meas.textW(); } return wW[s]; }
        spW = ww('a a') - 2 * ww('a');
        function wrap(str, w) {
            var words = String(str).split(' '), out = [], cur = '', cw = 0, j, x;
            for (j = 0; j < words.length; j++) {
                x = ww(words[j]);
                if (cur && cw + spW + x > w * 0.94) { out.push(cur); cur = words[j]; cw = x; }
                else { cw = cur ? cw + spW + x : x; cur = cur ? cur + ' ' + words[j] : words[j]; }
            }
            if (cur) out.push(cur);
            return out;
        }
        var items = [], y = -6, nRows = 0, i, j, q;
        for (i = 0; i < secs.length; i++) {
            var hn = new cc.Node();
            hn.setCascadeOpacityEnabled(true);
            hn.setPosition(0, y - IP.head / 2);
            list.addChild(hn, 1);
            hn.addChild(HBArt.nine('ui', 'toast', VW, IP.head, 50), 0);
            lab(hn, secs[i].h + ' (' + secs[i].rows.length + ')', cs(24), { plain: true, font: FT, color: TL, mk: 'info.head' }, 0, 0);
            items.push({ n: hn, top: y, bot: y - IP.head });
            y -= IP.head + 8;
            for (j = 0; j < secs[i].rows.length; j++) {
                var r = secs[i].rows[j], rn = new cc.Node(), on = P.level >= r.lv, nx = on && r.k === 'win' && P.level === r.lv;
                var sS = !on ? 'LOCKED' : (r.need || (nx ? 'NEXT WIN' : 'OPEN')), sC = !on ? C_OFF : (r.need || nx ? C_WAIT : C_ON);
                rn.setCascadeOpacityEnabled(true);
                rn.setPosition(0, y);
                list.addChild(rn, 1);
                lab(rn, 'Lv ' + r.lv, cs(IP.lvCap), { plain: true, font: FT, color: TL, ax: 0, w: IP.lvW - 14, mk: 'info.lv' }, VX + 2, -26);
                lab(rn, r.n, cs(IP.cap, true), { plain: true, color: TL, ax: 0, w: VW - IP.lvW - IP.stW, mk: 'info.name' }, VX + IP.lvW, -26);
                lab(rn, sS, cs(IP.stCap, true), { plain: true, color: sC, ax: 1, w: IP.stW - 16, mk: 'info.state' }, -VX - 2, -26);
                var ls = wrap(r.t, VW - IP.lvW);
                for (q = 0; q < ls.length; q++) lab(rn, ls[q], subSz, { plain: true, color: C_SUB, ax: 0, mk: 'info.when' }, VX + IP.lvW, -62 - q * IP.line);
                var rh = 48 + ls.length * IP.line + 14;
                items.push({ n: rn, top: y, bot: y - rh, row: r });
                y -= rh;
                nRows++;
            }
            y -= 10;
        }
        var CH = -y, maxS = Math.max(0, CH - VH), sc = 0, vel = 0, drag = null, thumb = null, tL = 0, TR = VH - 16;
        if (maxS > 0) {
            // thanh cuộn: rãnh kem (ui/toast) + con chạy cam (ui/btn_orange) - viên ngang xoay 90 độ cho đầu tròn
            var track = HBArt.nine('ui', 'toast', TR, 18, 50);
            track.setRotation(90);
            p.add(track, -VX + 18, cy, 6);
            tL = Math.max(90, TR * VH / CH);
            thumb = HBArt.nine('ui', 'btn_orange', tL, 14, 50);
            thumb.setRotation(90);
            p.add(thumb, -VX + 18, cy, 7);
        }
        function setScroll(s) {
            sc = Math.max(0, Math.min(maxS, s));
            list.setPositionY(VH / 2 + sc);
            for (var m = 0; m < items.length; m++) {
                var it = items[m], vis = it.bot + sc < 0 && it.top + sc > -VH;
                if (it.n.isVisible() !== vis) it.n.setVisible(vis);
            }
            if (thumb) thumb.setPositionY(cy + (TR - tL) / 2 - (maxS > 0 ? sc / maxS : 0) * (TR - tL));
        }
        setScroll(0);
        var base = p.touch;
        p.touch = function (phase, x, yy) {
            if (this.closed || this._closing) return true;
            var ly = (yy - this.box.getPositionY()) / this.fit, d;
            if (phase === 'began') {
                vel = 0;
                drag = { y0: ly, s0: sc, ly: ly, t: Date.now(), moved: 0 };
                return base.call(this, phase, x, yy);
            }
            if (phase === 'moved') {
                if (!drag || !this._got) return true;
                drag.moved = Math.max(drag.moved, Math.abs(ly - drag.y0));
                if (drag.moved > IP.drag) {
                    if (this._down) { this._down.node.runAction(cc.scaleTo(0.1, 1)); this._down = null; }
                    var now = Date.now(), dt = Math.max(1, now - drag.t);
                    vel = (ly - drag.ly) / dt * 1000;
                    drag.ly = ly; drag.t = now;
                    setScroll(drag.s0 + (ly - drag.y0));
                }
                return true;
            }
            d = drag;
            drag = null;
            if (d && d.moved > IP.drag) {
                this._got = false;
                if (Date.now() - d.t > 120) vel = 0;
                return true;
            }
            vel = 0;
            return base.call(this, phase, x, yy);
        };
        p.open();
        if (maxS > 0) {
            p.layer.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1 / 60), cc.callFunc(function () {
                if (drag || Math.abs(vel) < 30) { if (!drag) vel = 0; return; }
                setScroll(sc + vel / 60);
                vel *= 0.93;
                if (sc <= 0 || sc >= maxS) vel = 0;
            }))));
        }
        p._info = { setScroll: setScroll, scroll: function () { return sc; }, max: maxS, VH: VH, CH: CH, items: items, rows: nRows,
                    view: [VX, vBot, -VX, vTop], secs: secs };
        cc.log('HBCHEAT info ' + nRows + ' rows, level ' + P.level);
        return p;
    }

    /** Phím adb của gói test (trả true nếu đã dùng phím). */
    function key(code, content) {
        if (!on() || !cc.KEY || !content || !content.B) return false;
        if (code === cc.KEY.dpadRight) { winNow(content); return true; }
        if (code === cc.KEY.dpadUp) { toggleBot(content); return true; }
        if (code === cc.KEY.dpadDown) { boostAll(); content._syncSlots(); return true; }
        return false;
    }

    return { unlockInfo: unlockInfo, infoPopup: infoPopup, gamePopup: gamePopup, LP: LP, GP: GP, IP: IP,
             fillPiggy: fillPiggy, openJourney: openJourney, lobbyPopup: lobbyPopup, on: on, COINS: COINS, BOOST: BOOST, lobbyButton: lobbyButton, gameButton: gameButton, winNow: winNow,
             toggleBot: toggleBot, boostAll: boostAll, key: key };
})();
