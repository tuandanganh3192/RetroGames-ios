// FILE: src/jsGames/SkewerSort/SSLobby.js
/**
 * Sảnh Skewer Sort: nền AI (logo + sạp chủ sạp + hàng khách) neo đáy, nút chơi màn đang tới, bảng chọn màn, xu,
 * bật/tắt âm thanh, thoát về app. Dựng lại mỗi lần quay ra (đọc xu / màn mới nhất lúc dựng). Theme mở theo lịch
 * (SSArt.seasonTheme); theme Noel có tuyết rơi trên nền (SSArt.snow). Gói test có nút CHEAT (+vàng, chọn theme).
 *
 * Toạ độ nút tính từ ĐÁY ảnh nền (ảnh neo đáy, phóng theo bề ngang — tools/ss_art.py lobby_bg): khoảng trống dưới
 * hàng khách là chỗ mockup anh duyệt đặt nút LEVEL / LEVELS.
 */
// Nút cheat cho anh test (28/10, như Monster Hunter / Battle Match): CHỈ hiện ở gói test. Chuỗi gói lấy từ
// NativeUtils.getPackageNameJS (nướng cứng trong JS), nên bản app khác không bao giờ thấy dù dùng chung phần game trên CDN.
var SS_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var SS_CHEAT_GOLD = 10000;
/**
 * Nút sảnh gỗ theo mẫu anh chọn 31/10 (Halloween mẫu 2 ván sơn đóng đinh, Noel mẫu 3 biển gỗ phủ tuyết): số đo trên mẫu
 * đổi ra px game (bề ngang 1080), toạ độ tính từ đáy màn. play / levels = [rộng, cao MẶT SƠN, y tâm mặt sơn, cao
 * icon, khe icon - chữ, dời dọc icon + chữ], round = [cỡ, x nút trái (nút phải đối xứng), y], space = khoảng trắng
 * giữa LEVEL và số màn, btnScale = thu cả nút LEVEL N + LEVELS quanh tâm (anh 31/10 "btn play và level cho hơi nhỏ
 * lại"; tâm giữ đúng chỗ mẫu).
 * Cả cụm phải nằm dưới chân hàng khách (lobbyBackground.lift + 310): thiếu chỗ thì hạ cụm (đáy còn >= 40) rồi thu
 * nhỏ đều quanh đáy — giữ nguyên bố cục của mẫu.
 */
var SS_LOBBY_UI = {
    halloween: { play: [755, 180, 464, 124, 40, -6], levels: [592, 166, 248, 91, 46, -4], round: [174, 136, 152],
                 space: 26, btnScale: 0.9 },
    noel: { play: [675, 172, 498, 130, 58, 2], levels: [503, 129, 281, 100, 46, 4], round: [180, 140, 265], space: 24,
            btnScale: 0.9 }
};
var SSLobby = cc.Layer.extend({
    ctor: function (scene) {
        this._super();
        var self = this;
        this.scene = scene;
        var ws = cc.director.getWinSize();
        this.K = ws.width / 1080;
        this.HH = ws.height / this.K;
        var HH = this.HH;
        // ST: vùng an toàn trên (iOS dọc: Dynamic Island / tai thỏ, SSArt.safeTop; Android = 0) - nút back / CHEAT / ô xu đo từ
        // TY = HH - ST, nền + tuyết vẫn phủ trọn HH
        this.ST = SSArt.safeTop(HH);
        var TY = HH - this.ST;
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.addChild(this.stage);
        this._popups = [];
        var st = this.stage, pr = SSSave.get(), bg = SSArt.lobbyBackground(HH, this.ST);
        st.addChild(bg, 0);

        var lvl = pr.level, UI = SSArt.wood() && SS_LOBBY_UI[SSArt.theme];
        if (UI) this._woodButtons(UI, bg.lift, lvl);
        else this._glossButtons(lvl);

        // xu
        var cb = SSArt.s9('ui_panel_dark', 250, 96);
        cb.setPosition(920, TY - 80);
        st.addChild(cb, 10);
        var ci = SSUi.icon('ic_coin', 70);
        ci.setPosition(840, TY - 80);
        st.addChild(ci, 11);
        var cl = SSArt.label(String(pr.coins), 52, { color: [255, 220, 90], ax: 0 });
        cl.setPosition(890, TY - 80);
        st.addChild(cl, 11);
        this.coinLab = cl;

        // App "một game" trên iOS: không được rời game -> không dựng nút back (về danh sách game) (anh 11/12)
        if (!(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame())) {
            var back = SSArt.roundButton('gl_back', 110, function () { scene.exitGame(); }, { wood: true });
            back.setPosition(80, TY - 80);
            st.addChild(back, 10);
        }
        if (SSLobby.cheatOn()) {
            this._cheatBtn = SSArt.button('orange', 190, 96, SSText.UI.cheat, 44, function () { self._openCheat(); },
                                          { wood: true });
            this._cheatBtn.setPosition(250, TY - 80);
            st.addChild(this._cheatBtn, 10);
        }
        if (SSArt.T.snow) SSArt.snow(st, HH, 5);
        if (scene._themeToast) { scene._themeToast = false; SSUi.toast(this, SSText.UI.theme); }

        SSSound.music(true, 'lobby');
    },

    /**
     * Nút sảnh gỗ (SS_LOBBY_UI): LEVEL N / LEVELS / hai nút tròn âm thanh - nhạc trong một node cụm, hạ / thu nhỏ đều
     * cho lọt dưới chân hàng khách. Chữ dựng sẵn bt_level + bt_d0..9 / bt_levels (tools/ss_ui_art.py).
     */
    _woodButtons: function (U, lift, lvl) {
        var self = this, scene = this.scene, pr = SSSave.get(), P = SSArt.T.ui.wb.paint, ph = P[3] - P[1];
        var S = U.btnScale || 1;
        function top(b) { return b[2] + S * (b[1] / 2 + b[1] * (1 - P[3]) / ph); }    // mép trên ván (cả tuyết)
        function foot(b) { return b[2] - S * (b[1] / 2 + b[1] * P[1] / ph); }        // mép dưới ván
        var hi = Math.max(top(U.play) + S * U.play[1] * 0.04, top(U.levels), U.round[2] + U.round[0] * 0.6);
        var lo = Math.min(foot(U.levels), U.round[2] - U.round[0] / 2), room = lift + 310, d = 0, k = 1;
        if (hi > room) {
            d = Math.max(0, Math.min(hi - room, lo - 40));
            if (hi - d > room) k = (room - 40) / (hi - d - 40);
        }
        var grp = new cc.Node();
        grp.setPosition(540, 40);
        grp.setScale(k);
        this.stage.addChild(grp, 10);
        this._btnGroup = grp;
        function at(n, x, y) { n.setPosition(x - 540, y - d - 40); grp.addChild(n); return n; }
        // nút ván bọc trong node thu S (nút LEVEL N tự nhún scaleTo 1 <-> 1,04 nên không setScale thẳng lên nút)
        function small(b) { var w = new cc.Node(); w.setScale(S); w.addChild(b); return w; }
        var digits = String(lvl).split('').map(function (c) { return 'bt_d' + c; });
        var play = SSArt.button('green', U.play[0], U.play[1], SSText.UI.level + ' ' + lvl, 80, function () {
            scene.startLevel(lvl);
        }, { wood: true, textFrames: ['bt_level', ' '].concat(digits), space: U.space, ov: 4, icon: 'gl_play',
             iconH: U.play[3], gap: U.play[4], dy: U.play[5] });
        at(small(play), 540, U.play[2]);
        play.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, 1.04), cc.scaleTo(0.6, 1))));
        at(small(SSArt.button('alt', U.levels[0], U.levels[1], SSText.UI.levels, 54, function () {
            SSUi.levels(self, function (n) { scene.startLevel(n); });
        }, { wood: true, textFrames: ['bt_levels'], icon: 'gl_list', iconH: U.levels[3], gap: U.levels[4],
             dy: U.levels[5] })), 540, U.levels[2]);
        var snd = at(SSArt.roundButton(pr.sfx ? 'ic_sound' : 'ic_mute', U.round[0], function () {
            pr.sfx = !pr.sfx; SSSave.flush(); snd.setIcon(pr.sfx ? 'ic_sound' : 'ic_mute');
        }, { wood: true }), U.round[1], U.round[2]);
        var mus = at(SSArt.roundButton('ic_music', U.round[0], function () {
            pr.music = !pr.music; SSSave.flush();
            mus._icon.setOpacity(pr.music ? 255 : 90);
            SSSound.music(pr.music, 'lobby');
        }, { wood: true }), 1080 - U.round[1], U.round[2]);
        mus._icon.setOpacity(pr.music ? 255 : 90);
    },

    /** Nút sảnh khung bóng cũ (theme không có bộ gỗ). */
    _glossButtons: function (lvl) {
        var self = this, scene = this.scene, st = this.stage, pr = SSSave.get();
        var play = SSArt.button('green', 600, 170, SSText.UI.level + ' ' + lvl, 80, function () { scene.startLevel(lvl); },
                                { icon: 'gl_play', iconSize: 76 });
        play.setPosition(540, 300);
        st.addChild(play, 10);
        play.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, 1.04), cc.scaleTo(0.6, 1))));
        var lv = SSArt.button('purple', 440, 116, SSText.UI.levels, 54, function () {
            SSUi.levels(self, function (n) { scene.startLevel(n); });
        }, { icon: 'gl_list', iconSize: 52 });
        lv.setPosition(540, 140);
        st.addChild(lv, 10);

        var snd = SSArt.roundButton(pr.sfx ? 'ic_sound' : 'ic_mute', 100, function () {
            pr.sfx = !pr.sfx; SSSave.flush(); snd.setIcon(pr.sfx ? 'ic_sound' : 'ic_mute');
        });
        snd.setPosition(80, 90);
        st.addChild(snd, 10);
        var mus = SSArt.roundButton('ic_music', 100, function () {
            pr.music = !pr.music; SSSave.flush();
            mus._icon.setOpacity(pr.music ? 255 : 90);
            SSSound.music(pr.music, 'lobby');
        });
        mus._icon.setOpacity(pr.music ? 255 : 90);
        mus.setPosition(1000, 90);
        st.addChild(mus, 10);
    },

    /** Bảng cheat: +SS_CHEAT_GOLD vàng, chọn theme theo lịch / Halloween / Noel. */
    _openCheat: function () {
        if (this._popups.length) return;
        var self = this, scene = this.scene;
        SSUi.cheat(this, {
            goldN: SS_CHEAT_GOLD,
            gold: function () { self._cheatGold(); },
            theme: function (pick) { scene.switchTheme(pick); }
        });
    },

    _cheatGold: function () {
        var pr = SSSave.get();
        pr.coins += SS_CHEAT_GOLD;
        SSSave.flush();
        SSArt.setText(this.coinLab, String(pr.coins));
        SSUi.toast(this, '+' + SS_CHEAT_GOLD + ' ' + SSText.UI.gold, { icon: 'ic_coin', y: this.HH * 0.8 });
    },

    onBack: function () {
        if (this._popups.length) {
            var top = this._popups[this._popups.length - 1];
            if (top.back) top.back();
            return;
        }
        this.scene.exitGame();
    }
});

/** Gói test có nút cheat (NativeUtils.getPackageNameJS). */
SSLobby.cheatOn = function () {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
    return SS_CHEAT_PKGS.indexOf(pkg) >= 0;
};
