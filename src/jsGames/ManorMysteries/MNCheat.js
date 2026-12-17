// FILE: src/jsGames/ManorMysteries/MNCheat.js
/**
 * Cheat Manor Mysteries - CHỈ gói test (MN_CHEAT_PKGS, so với NativeUtils.getPackageNameJS như HBCheat); gói store không thấy.
 * Nút cam "CHEAT" (mảnh Codex t_cheat) dưới pill khiên ở sảnh / dưới nút BACK trong bàn -> popup (khung panel của kit):
 *   - Gợi ý miễn phí không giới hạn (bật / tắt, lưu MNSave.cheat.hint: không trừ lượt, không quảng cáo)
 *   - trong bàn: HIỆN LỜI GIẢI (đặt sẵn mọi người), GIẢI LUÔN (đặt + nộp -> CASE SOLVED như thật)
 *   - +10 KHIÊN, MỞ KHOÁ TẤT CẢ (MNSave.cheat.all), RESET NHƯ NGƯỜI MỚI (hỏi lại; giữ ngôn ngữ; như cài lại app: truyện mở
 *     đầu -> hướng dẫn, nhóm tải sau coi như chưa tải)
 *   - Ngôn ngữ EN / VI (MNSave.setLang, dựng lại màn đang mở)
 * Dòng log "MNCHEAT ..." cho harness / logcat.
 */
var MN_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];

var MNCheat = (function () {
    function on() {
        if (MNCheat._force !== undefined) return MNCheat._force;
        var pkg = '';
        try { pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : ''; } catch (e) { pkg = ''; }
        return MN_CHEAT_PKGS.indexOf(pkg) >= 0;
    }

    /** Nút cam CHEAT (toạ độ stage), vào owner.btns. */
    function button(owner, parent, x, y, w) {
        if (!on()) return null;
        w = w || 190;
        var b = MNUi.btn(owner, parent, 't_cheat', w, 0, x, y, function () { popup(owner); },
            { z: 45, text: MNText.T.cheat, size: Math.round(w * 0.19), font: 'round', sound: 'select' });
        owner._cheatBtn = b;
        return b;
    }

    function log(s) { cc.log('MNCHEAT ' + s); }

    /** Dựng lại màn đang mở (đổi ngôn ngữ / reset). */
    function reopen(owner) {
        var sc = owner.scene;
        if (!sc) return;
        if (sc._dropLobby) sc._dropLobby();          // sảnh giữ sống còn chữ ngôn ngữ cũ: về sảnh thì dựng lại
        if (owner instanceof MNBoard) { owner._save(); sc.startCase(owner.lv, owner.idx); } else sc.toLobby();
    }

    // tỉ lệ viền ảnh panel (đo trên panel.webp 452x545) + khoảng đệm (đv hộp)
    var FR_T = 0.17, FR_B = 0.094, PAD_T = 12 + 36, PAD_B = 45 + 40;
    function popup(owner) {
        var T = MNText.T, C = MNArt.C, inBoard = typeof MNBoard !== 'undefined' && owner instanceof MNBoard;
        var S = MNSave.get(), p = null;
        var rows = [];
        if (inBoard) {
            rows.push([T.chShow, 'btn_green', function () { p.closeFx(function () { solveBoard(owner, false); }); }]);
            rows.push([T.chWin, 'btn_green', function () { p.closeFx(function () { solveBoard(owner, true); }); }]);
            // anh 12/12 "cheat trong bàn chơi thắng hết 9 ván đầu để đến ván cuối": theo chương của ván đang chơi
            if (typeof MNStoryUI !== 'undefined' && MNStoryUI.inChapter(owner)) rows.push([T.chCh1, 'btn_green', function () {
                p.closeFx(function () { solveChapter(owner, 1, MNProgress.chapterOf(owner.lv, owner.idx)); });
            }]);
            // số lượt gợi ý của vụ (anh 01/12): +5 / về 0 (thử trạng thái ▶ AD); badge nút gợi ý cập nhật ngay
            rows.push([T.chHint5, 'btn_dark', function () {
                owner.hBonus = (owner.hBonus || 0) + 5;
                log('hint +5 -> ' + owner.hintsLeft());
                if (owner._badge) owner._badge();
                p.closeFx(function () { MNPopups.toast(owner, T.chDone); });
            }]);
            rows.push([T.chHint0, 'btn_dark', function () {
                owner.hBonus = owner.hCase - owner.caseFree();
                try { MNProgress.cheatDrainHints(); } catch (e) { }
                if (S.cheat.hint) { S.cheat.hint = false; MNSave.flush(); }      // vô hạn đang bật thì tắt, không thì vẫn '+'
                log('hint = 0');
                if (owner._badge) owner._badge();
                p.closeFx(function () { MNPopups.toast(owner, T.chDone); });
            }]);
        }
        rows.push([T.chShields, 'btn_dark', function () {
            MNSave.addShields(10);
            log('shields ' + MNSave.get().shields);
            p.closeFx(function () { if (!inBoard) reopen(owner); else MNPopups.toast(owner, T.chDone); });
        }]);
        rows.push([T.chUnlock, 'btn_dark', function () {
            S.cheat.all = true;
            MNSave.flush();
            log('unlock all');
            p.closeFx(function () { if (!inBoard) reopen(owner); else MNPopups.toast(owner, T.chDone); });
        }]);
        // anh 03/12 "cheat thêm mở all manor": mở mọi chương trên bản đồ (xem hết các nhà) - UNLOCK ALL CASES chỉ mở vụ, không mở chương.
        // Bản đồ coi chương cuối là "đang chơi", mọi chương trước sáng như đã xong; bỏ hoạt cảnh mở khoá (mapSeen = số chương)
        if (!inBoard) rows.push([T.chChap, 'btn_dark', function () {
            S.cheat.all = true; S.cheat.chAll = true;
            S.mapSeen = MNProgress.chapters();
            MNSave.flush();
            log('unlock all chapters');
            p.closeFx(function () { reopen(owner); });
        }]);
        rows.push([T.chTut, 'btn_dark', function () {
            log('tutorial');
            p.closeFx(function () { MNTutorial.replay(owner.scene); });
        }]);
        // anh 14/12: xem liền tay truyện tranh chốt của cả 15 chương (thắng / thua đúng như kịch bản), không đổi tiến độ
        if (typeof MNStoryUI !== 'undefined') rows.push([T.chComics, 'btn_green', function () {
            log('comics');
            p.closeFx(function () {
                var c = 1, go = function () { if (c <= 15 && !owner._dead) MNStoryUI.finale(owner, c++, go, { preview: true }); };
                go();
            });
        }]);
        // anh 15/12: xem màn kết (truyện lộ mặt + trang hồ sơ) không cần phá đủ 15 chương
        if (typeof MNEpilogue !== 'undefined' && owner.scene) rows.push([T.chEnding, 'btn_green', function () {
            log('ending');
            p.closeFx(function () { MNEvent.ensurePart(owner, 'c15', function () { MNStoryUI.ending(owner, function () {}); }); });
        }]);
        if (owner.scene && owner.scene.replayLoading) rows.push([T.chLoading, 'btn_dark', function () {
            log('loading');
            p.closeFx(function () { owner.scene.replayLoading(); });
        }]);
        rows.push([T.chIntro, 'btn_dark', function () {
            log('intro');
            p.closeFx(function () { MNIntro.replay(owner.scene); });
        }]);
        // bảng con thử tải theo chương + qua chương (12/12)
        if (!inBoard) rows.push([T.chTestCh, 'btn_green', function () { p.closeFx(function () { chapterPopup(owner); }); }]);
        rows.push([T.chReset, 'btn_dark', function () { p.closeFx(function () { confirmReset(owner); }); }]);
        // XP sát ngưỡng hạng kế (thử LÊN HẠNG thật: giải 1 vụ là lên)
        if (!inBoard) rows.push([T.chXp, 'btn_dark', function () {
            var r = MNProgress.rank();
            if (r.next) MNProgress.addXp(r.to - 1 - r.xp);
            p.closeFx(function () { MNPopups.toast(owner, T.chDone); });
        }]);
        // cao khung theo SỐ HÀNG THẬT. Ảnh panel kéo giãn theo h nên viền dày theo tỉ lệ: mép trong trên 13,6 % h (góc ~16,5 %),
        // dưới 9,4 %, hai bên 9,7 % w. Hàng đầu (công tắc cao 72) cách mép trong góc trên >= 12 đv, hàng ngôn ngữ cách mép dưới + 40
        // (Rvc64 03/12: 7 hàng ở khung cố định 215 -> "Unlimited hints" đè viền vàng)
        var nRow = rows.length, h = Math.round((PAD_T + 260 + nRow * 120 + 10 + PAD_B) / (1 - FR_T - FR_B));
        p = new MNUi.Pop(owner, 820, h, {});
        p.art('title_plate', 560, 0, h / 2 - 20, 9, 108);
        p.add(MNArt.label(T.cheat, 50, C.cream, { font: 'black', outline: cc.color(70, 10, 18) }), 0, h / 2 - 18, 10);
        var y = h / 2 - Math.round(FR_T * h + PAD_T);      // dưới mép trong khung panel
        // gợi ý vô hạn: công tắc như popup cài đặt
        p.text(T.chHint, 38, -80, y, C.navy, { font: 'black' });
        // công tắc: gợi ý vô hạn, video thưởng giả (rewarded trả thưởng ngay - thử nút x2 trên CASE SOLVED)
        function toggle(key, ty, after) {
            var sw = p.button(S.cheat[key] ? 'sw_on' : 'sw_off', 140, 245, ty, '', null, { sound: 'select' });
            sw.cb = function () {
                S.cheat[key] = !S.cheat[key];
                MNSave.flush();
                log(key + ' ' + S.cheat[key]);
                var nb = MNArt.sprite(S.cheat[key] ? 'sw_on' : 'sw_off', 150);
                nb.setPosition(sw.x, sw.y);
                p.box.addChild(nb, 8);
                sw.node.removeFromParent(true);
                sw.node = nb;
                nb._bs = [nb.getScaleX(), nb.getScaleY()];
                if (after) after();
            };
        }
        toggle('hint', y, function () { if (inBoard && owner._badge) owner._badge(); });
        y -= 130;
        p.text(T.chRv, 38, -80, y, C.navy, { font: 'black' });
        toggle('rv', y);
        y -= 130;
        for (var i = 0; i < rows.length; i++) p.button(rows[i][1], 560, 0, y - i * 120, rows[i][0], rows[i][2], { size: 36, h: 100 });
        y -= rows.length * 120 + 10;
        // ngôn ngữ: 2 nút, nút đang chọn màu xanh
        p.text(T.chLang, 36, -215, y, C.navy, { font: 'black' });
        var L = MNText.lang();
        p.button(L === 'en' ? 'btn_green' : 'btn_dark', 180, 10, y, 'EN', function () { setLang(owner, p, 'en'); }, { size: 36, h: 90 });
        p.button(L === 'vi' ? 'btn_green' : 'btn_dark', 180, 210, y, 'VI', function () { setLang(owner, p, 'vi'); }, { size: 36, h: 90 });
        p.button('btn_dark', 360, 0, -h / 2 + 95, T.close, function () { p.closeFx(); }, { size: 40 });
        p.open();
        owner._cheatPop = p;
        return p;
    }

    function setLang(owner, p, l) {
        if (MNText.lang() === l) { p.closeFx(); return; }
        MNSave.setLang(l);
        log('lang ' + l);
        p.closeFx(function () { reopen(owner); });
    }

    /**
     * Bảng con TEST CHƯƠNG & TẢI (anh 12/12 "bảng cheat làm sẵn các cheat cần thiết để test"):
     *   - công tắc GIẢ CHƯA TẢI CHƯƠNG (MNEvent.sim.noCh; bật lại = mọi chương về "chưa tải"): bản đồ hiện bản xem trước + sương, sảnh
     *     tải ngầm (giả ~3 s) rồi thay mảnh nét, chạm toà chương chưa tải -> popup "Đang tải Chương n"
     *   - công tắc GIẢ MẤT MẠNG (MNEvent.sim.off): popup tải báo mất mạng + THỬ LẠI, tải ngầm im lặng
     *   - XONG 9 VỤ, VÀO VỤ CHỐT: giải sẵn mọi vụ chương đang chơi trừ vụ cuối rồi mở thẳng vụ đó (vụ 10 = vụ chốt)
     *   - XONG CẢ CHƯƠNG: giải hết -> về sảnh: mở khoá chương sau + lời dẫn (tải nhóm chương nếu thiếu)
     * Công tắc chỉ sống trong phiên chạy (tắt app là về thường), không lưu hồ sơ.
     */
    function chapterPopup(owner) {
        var T = MNText.T, C = MNArt.C, sim = MNEvent.sim, p = null;
        var rows = [
            [T.chCh1, function () { solveChapter(owner, 1); }],
            [T.chCh0, function () { solveChapter(owner, 0); }]
        ];
        var h = Math.round((PAD_T + 260 + 70 + rows.length * 120 + 10 + PAD_B) / (1 - FR_T - FR_B));
        p = new MNUi.Pop(owner, 820, h, {});
        p.art('title_plate', 560, 0, h / 2 - 20, 9, 108);
        p.add(MNArt.label(T.chTestCh, 44, C.cream, { font: 'black', outline: cc.color(70, 10, 18) }), 0, h / 2 - 18, 10);
        var y = h / 2 - Math.round(FR_T * h + PAD_T);
        var sw = function (key, label, ty, after) {
            p.text(label, 36, -80, ty, C.navy, { font: 'black' });
            var b = p.button(sim[key] ? 'sw_on' : 'sw_off', 140, 245, ty, '', null, { sound: 'select' });
            b.cb = function () {
                sim[key] = !sim[key];
                log('sim ' + key + ' ' + sim[key]);
                if (after) after();
                var nb = MNArt.sprite(sim[key] ? 'sw_on' : 'sw_off', 150);
                nb.setPosition(b.x, b.y);
                p.box.addChild(nb, 8);
                b.node.removeFromParent(true);
                b.node = nb;
                nb._bs = [nb.getScaleX(), nb.getScaleY()];
            };
        };
        sw('noCh', T.chSimDl, y, function () { sim.got = {}; MNEvent._resetFail(); });
        y -= 130;
        sw('off', T.chSimOff, y, function () { MNEvent._resetFail(); });
        y -= 130;
        p.text(MNText.fmt(T.chCur, MNProgress.curChapter()), 32, 0, y + 20, C.navy, {});
        y -= 70;
        for (var i = 0; i < rows.length; i++) (function (r) {
            p.button('btn_dark', 600, 0, y - i * 120, r[0], function () { p.closeFx(r[1]); }, { size: 34, h: 100 });
        })(rows[i]);
        p.button('btn_dark', 360, 0, -h / 2 + 95, T.close, function () { p.closeFx(); }, { size: 40 });
        p.open();
        owner._cheatPop = p;
        return p;
    }
    /** Giải sẵn các vụ chưa giải của chương đang chơi, chừa `leave` vụ cuối; xong về sảnh (dựng lại: lời dẫn / mở khoá chương sau). */
    function solveChapter(owner, leave, c0) {
        var S = MNSave.get();
        if (S.cheat.chAll) { S.cheat.chAll = false; MNSave.flush(); }      // MỞ HẾT CHƯƠNG làm chương cuối thành "đang chơi": tắt để tính đúng
        var c = c0 || MNProgress.curChapter(), ch = MNProgress.chapter(c), todo = [];
        for (var i = 0; i < ch.cases.length; i++) if (!MNSave.isSolved(ch.cases[i].lv, ch.cases[i].idx)) todo.push(ch.cases[i]);
        var n = Math.max(0, todo.length - leave);
        for (var k = 0; k < n; k++) { MNSave.solve(todo[k].lv, todo[k].idx, { t: 90, h: 0 }); MNProgress.recordStars(todo[k].lv, todo[k].idx, 3); }
        log('chapter ' + c + ' solved ' + n + ' / con ' + (todo.length - n));
        // anh 12/12 "cheat hoàn thành 9 ván và nhảy sang ván 10 (ván key) luôn": chừa 1 vụ -> mở thẳng vụ còn lại (vụ chốt)
        var rest = leave > 0 && todo.length > n ? todo[n] : null;
        if (rest && owner.scene && owner.scene.startCase) { if (owner.scene._dropLobby) owner.scene._dropLobby(); owner.scene.startCase(rest.lv, rest.idx); }
        else reopen(owner);
    }

    /** Đặt sẵn lời giải; submit = nộp luôn (CASE SOLVED như thật). */
    function solveBoard(B, submit) {
        if (!B || B.done) return;
        B._push();
        for (var i = 0; i < B.N; i++) B.state.pos[i] = B.P.sol[i];
        B.state.x = {};
        B._save();
        B.refresh();
        log((submit ? 'win ' : 'show ') + B.lv + '_' + B.idx);
        if (submit) B.submit();
    }

    function confirmReset(owner) {
        var T = MNText.T, C = MNArt.C, p = new MNUi.Pop(owner, 760, 560, {});
        p.art('title_plate', 560, 0, 260, 9, 108);
        p.add(MNArt.label(T.chReset, 44, C.cream, { font: 'black', outline: cc.color(70, 10, 18) }), 0, 262, 10);
        p.text(T.chResetQ, 38, 0, 70, C.navy, { font: 'black', w: 620 });
        p.button('btn_green', 300, -170, -150, T.chYes, function () {
            MNSave.reset();
            // như cài lại app: các nhóm tải sau (chương 2+, Noel) coi như chưa tải (tải giả ~3 s khi cần), không giả mất mạng
            var sim = MNEvent.sim; sim.noCh = true; sim.off = false; sim.got = {}; MNEvent._resetFail();
            log('reset');
            p.closeFx(function () { if (owner.scene) owner.scene.restartFresh(); });
        }, { size: 38, h: 100 });
        p.button('btn_dark', 300, 170, -150, T.chNo, function () { p.closeFx(); }, { size: 38, h: 100 });
        p.open();
        return p;
    }

    return { on: on, button: button, popup: popup, chapterPopup: chapterPopup, solveChapter: solveChapter, solveBoard: solveBoard, confirmReset: confirmReset, _force: undefined };
})();
