// FILE: src/jsGames/ManorMysteries/MNCheat.js
/**
 * Cheat Manor Mysteries - CHỈ gói test (MN_CHEAT_PKGS, so với NativeUtils.getPackageNameJS như HBCheat); gói store không thấy.
 * Nút cam "CHEAT" (mảnh Codex t_cheat) dưới pill khiên ở sảnh / dưới nút BACK trong bàn -> popup (khung panel của kit):
 *   - Gợi ý miễn phí không giới hạn (bật / tắt, lưu MNSave.cheat.hint: không trừ lượt, không quảng cáo)
 *   - trong bàn: HIỆN LỜI GIẢI (đặt sẵn mọi người), GIẢI LUÔN (đặt + nộp -> CASE SOLVED như thật)
 *   - +10 KHIÊN, MỞ KHOÁ TẤT CẢ (MNSave.cheat.all), RESET TIẾN ĐỘ (hỏi lại; giữ ngôn ngữ)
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
            // số lượt gợi ý của vụ (anh 01/12): +5 / về 0 (thử trạng thái ▶ AD); badge nút gợi ý cập nhật ngay
            rows.push([T.chHint5, 'btn_dark', function () {
                owner.hBonus = (owner.hBonus || 0) + 5;
                log('hint +5 -> ' + owner.hintsLeft());
                if (owner._badge) owner._badge();
                p.closeFx(function () { MNPopups.toast(owner, T.chDone); });
            }]);
            rows.push([T.chHint0, 'btn_dark', function () {
                owner.hBonus = owner.hCase - MNSave.FREE_HINTS;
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
            log('reset');
            p.closeFx(function () { if (owner.scene) owner.scene.toLobby(); });
        }, { size: 38, h: 100 });
        p.button('btn_dark', 300, 170, -150, T.chNo, function () { p.closeFx(); }, { size: 38, h: 100 });
        p.open();
        return p;
    }

    return { on: on, button: button, popup: popup, solveBoard: solveBoard, confirmReset: confirmReset, _force: undefined };
})();
