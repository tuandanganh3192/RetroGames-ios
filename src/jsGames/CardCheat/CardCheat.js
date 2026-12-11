// FILE: src/jsGames/CardCheat/CardCheat.js
/**
 * CHEAT O SANH CHUNG MOI GAME BAI (anh 03/11/2026: "Tat ca game bai them nut cheat o sanh, cheat tuan thu rule chi
 * mo o app test").
 * ---------------------------------------------------------------------------------------------------------------
 * - Chi hien khi `TgKit.cheatOn()` (goi com.app.test / com.app.test.portrait - TgKit.CHEAT_PKGS). Ban clone / store
 *   dung chung phan game tren CDN khong bao gio thay.
 * - Theme sanh chi goi `CardCheat.lobbyButton(lobby, x, y)`; bang cheat dung hop chung TonkUi.panel + TgKit.button
 *   (ban test, khong can dep theo theme).
 * - Moi thu sua thang ho so CardProfile cua game dang dung (`lobby.cfg.game`), ghi xuong may ngay roi `_sync` sanh.
 * - File nay GIONG HET nhau tren moi nhanh reskin game bai (CdnUpdater nap moi duong dan mot lan moi phien app).
 *
 * Bang cheat:
 *   COINS      -500 / +500 / +5000 / SET 0
 *   DAILY      nhan lai hom nay (giu chuoi) / ngay mai la DAY 7
 *   FREE COINS dat lai luot video sanh hom nay
 *   MISSIONS   xong het (cho CLAIM) / lam lai tu dau
 *   BANKRUPT   vi = 0 + mo lai popup ho tro pha san hom nay
 */
var CardCheat = (function () {

    function on() {
        try { return typeof TgKit !== 'undefined' && !!TgKit.cheatOn && TgKit.cheatOn(); } catch (e) { return false; }
    }

    function gameOf(lobby) { return (lobby && lobby.cfg && lobby.cfg.game) || undefined; }

    function save(lobby, keys) {
        var g = gameOf(lobby), i;
        keys = keys || [g];
        for (i = 0; i < keys.length; i++) { try { CardProfile.touch(keys[i]); } catch (e) {} }
        try { CardProfile.flush(); } catch (e) {}
        try { if (lobby._sync) lobby._sync(); } catch (e) {}
    }

    /** Nut CHEAT do nho o (x, y) cua sanh; khong phai app test thi khong lam gi, tra null. */
    function lobbyButton(lobby, x, y, z) {
        if (!on()) return null;
        var b = TgKit.button(lobby, 'CHEAT', 92, 34, function () { open(lobby); }, lobby,
                             { skin: 'orange', size: 15 });
        b.setPosition(x, y);
        if (z !== undefined && b.setLocalZOrder) b.setLocalZOrder(z);
        return b;
    }

    /** Bang CHEAT cua sanh. */
    function open(lobby) {
        if (!on() || lobby._cardCheatOpen) return;
        lobby._cardCheatOpen = true;
        var g = gameOf(lobby), W = lobby.W, H = lobby.H;
        var pw = Math.min(W - 16, 640), ph = Math.min(H - 12, 400);
        var panel = TonkUi.panel(lobby, pw, ph);
        var node = panel.node, px = panel.x, py = panel.y;
        var close = function () {
            lobby._cardCheatOpen = false;
            if (node.getParent()) node.removeFromParent(true);
        };
        node._onBack = close;

        var tt = TonkUi.text('CHEAT (TEST APP ONLY)', 24, { color: cc.color(255, 214, 92) });
        tt.setPosition(px + pw / 2, py + ph - 28);
        node.addChild(tt, 2);
        var info = TonkUi.text('', 15, { color: cc.color(230, 230, 230), ax: 0 });
        info.setPosition(px + 22, py + ph - 62);
        node.addChild(info, 2);
        var syncInfo = function () {
            var c = 0, d = null, ads = 0;
            try { c = CardProfile.coins(g); d = CardProfile.checkinInfo(g); ads = CardProfile.lobbyAdUsed(g); } catch (e) {}
            info.setString('COINS ' + c + '   DAILY streak ' + (d ? d.streak : '?') +
                           (CardProfile.canCheckin(g) ? ' (can claim)' : ' (claimed)') + '   VIDEO used ' + ads);
        };
        var toast = function (s) { if (lobby.toast) lobby.toast(s); };

        var rowY = py + ph - 104, rowH = 50, lx = px + 22, bx0 = px + 190;
        var row = function (label, btns) {
            var lb = TonkUi.text(label, 17, { color: cc.color(255, 255, 255), ax: 0 });
            lb.setPosition(lx, rowY);
            node.addChild(lb, 2);
            var x = bx0, i;
            for (i = 0; i < btns.length; i++) {
                (function (bd) {
                    var w = bd.w || 104;
                    var b = TgKit.button(lobby, bd.t, w, 36, function () { bd.cb(); syncInfo(); }, node,
                                         { skin: bd.skin || 'blue', size: 14 });
                    b.setPosition(x + w / 2, rowY);
                    x += w + 10;
                })(btns[i]);
            }
            rowY -= rowH;
        };

        row('COINS', [
            { t: '-500', skin: 'purple', w: 80, cb: function () { CardProfile.addCoins(-Math.min(500, CardProfile.coins(g)), g); save(lobby); } },
            { t: '+500', skin: 'green', w: 80, cb: function () { CardProfile.addCoins(500, g); save(lobby); } },
            { t: '+5000', skin: 'green', w: 90, cb: function () { CardProfile.addCoins(5000, g); save(lobby); } },
            { t: 'SET 0', skin: 'purple', w: 90, cb: function () { CardProfile.data(g).coins = 0; save(lobby); } }
        ]);
        row('DAILY', [
            { t: 'CLAIM AGAIN', w: 140, cb: function () {
                var ci = CardProfile.data(g).checkin;
                ci.day = CardProfile.today() - 1;
                save(lobby); toast('DAILY: CLAIM AGAIN');
            } },
            { t: 'NEXT = DAY 7', w: 150, cb: function () {
                var ci = CardProfile.data(g).checkin;
                ci.streak = 6; ci.day = CardProfile.today() - 1;
                save(lobby); toast('DAILY: NEXT CLAIM IS DAY 7');
            } }
        ]);
        row('FREE COINS', [
            { t: 'RESET VIDEOS', w: 150, cb: function () {
                var p = CardProfile.data(g);
                p.lobbyAdDay = 0; p.lobbyAdCount = 0;
                save(lobby); toast('FREE COINS: RESET');
            } }
        ]);
        row('MISSIONS', [
            { t: 'ALL DONE', skin: 'green', w: 120, cb: function () {
                var l = CardProfile.missions(), i;
                for (i = 0; i < l.length; i++) { l[i].got = l[i].need; l[i].claimed = false; }
                save(lobby, [g, '_missions']); toast('MISSIONS: READY TO CLAIM');
            } },
            { t: 'RESET', w: 100, cb: function () {
                var l = CardProfile.missions(), i;
                for (i = 0; i < l.length; i++) { l[i].got = 0; l[i].claimed = false; }
                save(lobby, [g, '_missions']); toast('MISSIONS: RESET');
            } }
        ]);
        row('BANKRUPT', [
            { t: 'COINS 0 + OPEN', skin: 'purple', w: 170, cb: function () {
                var p = CardProfile.data(g);
                p.coins = 0; p.supportDay = 0;
                save(lobby);
                close();
                if (lobby._supportPopup) lobby._supportPopup();
            } }
        ]);

        var bc = TgKit.button(lobby, 'CLOSE', 150, 40, close, node, { skin: 'yellow', size: 17 });
        bc.setPosition(px + pw / 2, py + 34);
        syncInfo();
    }

    return { on: on, lobbyButton: lobbyButton, open: open };
})();
