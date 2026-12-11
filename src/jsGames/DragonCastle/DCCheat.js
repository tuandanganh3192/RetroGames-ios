// FILE: src/jsGames/DragonCastle/DCCheat.js
/**
 * DCCheat — bang cheat cho anh test, CHI hien o goi test (DC_CHEAT_PKGS, nhu Skewer Sort / Monster Catch: chuoi goi lay
 * tu NativeUtils.getPackageNameJS nuong cung trong JS, nen ban app khac dung chung phan game CDN khong bao gio thay).
 *  - nhay toi man bat ki (bang 8 Round x 8 man; man boss chu do);
 *  - bat tu: boc ham sim `sim/state/player`.killPlayer luc chay (moi cho giet nguoi choi trong sim deu goi qua
 *    `(0, player_1.killPlayer)` nen boc o day la chan het: bom, quai, boss, lua boss, het gio) — KHONG sua DCSim.js;
 *  - them vat pham vao nguoi: qua `sim/systems/items`.applyItem nen dung tran / hieu ung nhu nhat that (BOMB UP toi
 *    bombMax, FIRE UP toi fireMax, Fire Suit 60 s...). Chi co trong man choi (tam dung -> SETTINGS -> CHEAT).
 * Trang thai bat tu luu ho so (cheatGod) va hien chu INVINCIBLE tren HUD.
 */
var DC_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var DCCheat = (function () {
    var installed = false, origKill = null;
    var ITEMS = [
        ['bomb-up', 'BOMB +1'], ['fire-up', 'FIRE +1'], ['speed', 'SPEED'], ['remote', 'REMOTE'],
        ['bomb-pass', 'BOMB PASS'], ['wall-pass', 'WALL PASS'], ['fire-suit', 'FIRE SUIT'], ['1up', '1 UP']
    ];

    function on() {
        var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
        return DC_CHEAT_PKGS.indexOf(pkg) >= 0;
    }

    function god() { return on() && !!DCSave.get().cheatGod; }

    /** Boc killPlayer mot lan (goi o DCPlay ctor). Ngoai goi test thi khong boc gi. */
    function install() {
        if (installed || !on()) return;
        installed = true;
        var mod = DCSim.require('sim/state/player');
        origKill = mod.killPlayer;
        mod.killPlayer = function (world, player, cause) {
            if (world && world.mode === 'story' && DCSave.get().cheatGod) return;
            return origKill.apply(this, arguments);
        };
    }

    /** Them mot vat pham cho nguoi choi dang song (dung luat sim). Tra ve false neu khong co ai. */
    function give(world, kind) {
        var p = world && world.players[0];
        if (!p || !p.alive) return false;
        DCSim.require('sim/systems/items').applyItem(world, p.id, kind);
        // su kien sim day ra ngoai buoc mo phong se bi xoa o buoc sau: bao am thanh ao lua truc tiep
        if (kind === 'fire-suit') DCSound.onEvents(world, [{ type: 'FireSuitStart', playerId: p.id }]);
        return true;
    }

    /**
     * Bang cheat (lop phu rieng). o = { stageId: man dang choi (to mau vang), world: the gioi dang choi hoac null (o tieu
     * de: an phan vat pham), onStage(id), onClose() }. Tra ve lop phu (co .close()).
     */
    function open(parent, W, H, o) {
        var ov = new DCUi.Overlay(W, H, 242);
        parent.addChild(ov, 50);
        var close = function () { if (ov.getParent()) ov.removeFromParent(true); if (o.onClose) o.onClose(); };
        ov.close = close;
        var t = DCArt.label('CHEAT', 32, { color: [255, 226, 90] });
        t.setPosition(W / 2, H - 26);
        ov.addChild(t, 1);
        // iOS ngang: nut BACK + luoi man + cot phai lui vao trong le tai tho + goc bo (DCUi.safeX; Android 0 = y nhu cu)
        var SX = DCUi.safeX();
        ov.add(DCUi.iconButton('ui_btn_back', 46, close), W - 34 - SX, H - 30);
        // --- bang man: 8 hang (Round) x 8 cot (man); x-8 la man boss (do), man dang choi vang
        var cw = Math.min(52, W * 0.56 / 8), rh = Math.min(42, (H - 120) / 8), gx = SX + Math.max(16, W * 0.03) + cw / 2;
        var gl = DCArt.label('GO TO STAGE', 16, { color: [200, 210, 235], ax: 0 });
        gl.setPosition(gx - cw / 2 + 4, H - 64);
        ov.addChild(gl, 1);
        for (var r = 1; r <= 8; r++) {
            for (var s = 1; s <= 8; s++) {
                var id = r + '-' + s;
                var cur = id === o.stageId;
                var cell = new cc.Node();
                var lb = DCArt.label(id, cur ? 19 : 16, { sw: 0, color: cur ? [255, 226, 90] : s === 8 ? [255, 130, 110] : [235, 238, 250] });
                cell.addChild(lb);
                cell._w = cw - 2; cell._h = rh - 2;
                cell._cb = (function (sid) { return function () { o.onStage(sid); }; })(id);
                ov.add(cell, gx + (s - 1) * cw, H - 92 - (r - 1) * rh);
            }
        }
        // --- cot phai: bat tu + vat pham
        var right = gx - cw / 2 + 8 * cw, xr = (right + W - SX) / 2;
        var gd = !!DCSave.get().cheatGod;
        var godBtn = DCUi.roundButton('ui_ico_heart', 54, gd ? 'INVINCIBLE: ON' : 'INVINCIBLE: OFF', function () {
            var q = DCSave.get();
            q.cheatGod = !q.cheatGod;
            DCSave.flush();
            godBtn.setText(q.cheatGod ? 'INVINCIBLE: ON' : 'INVINCIBLE: OFF');
            godBtn.setDim(!q.cheatGod);
        }, { size: 15, color: [255, 236, 170] });
        godBtn.setDim(!gd);
        ov.add(godBtn, xr, H - 92);
        if (o.world) {
            var status = DCArt.label('TAP TO ADD', 14, { color: [200, 210, 235] });
            var iw = Math.min(62, (W - SX - right - 16) / 4), iy = H * 0.5;
            for (var i = 0; i < ITEMS.length; i++) {
                var k = ITEMS[i][0], name = ITEMS[i][1];
                var ib = DCUi.roundButton('it_' + k, Math.min(40, iw - 14), name, (function (kind, nm) {
                    return function () {
                        status.setString(give(o.world, kind) ? '+ ' + nm : 'NO PLAYER ALIVE');
                    };
                })(k, name), { size: 11 });
                // man hep: ten dai (BOMB PASS / WALL PASS) dinh nhau -> thu chu cho vua o, vung cham khong lan sang o ben
                DCUi.fit(ib._label, iw - 6);
                ib._w = iw - 2;
                ov.add(ib, xr + ((i % 4) - 1.5) * iw, iy - Math.floor(i / 4) * 74);
            }
            var mx = DCUi.roundButton('ui_ico_star', 40, 'MAX BOMB + FIRE', function () {
                for (var n = 0; n < 12; n++) { give(o.world, 'bomb-up'); give(o.world, 'fire-up'); }
                status.setString('+ MAX BOMB / FIRE');
            }, { size: 13 });
            ov.add(mx, xr, H * 0.5 - 168);
            status.setPosition(xr, iy + 46);
            ov.addChild(status, 2);
        } else {
            var hint = DCArt.label('ITEMS: IN GAME > PAUSE > SETTINGS > CHEAT', 12, { color: [200, 210, 235] });
            hint.setPosition(xr, H * 0.46);
            DCUi.fit(hint, W - SX - right - 20);
            ov.addChild(hint, 2);
        }
        return ov;
    }

    return { on: on, god: god, install: install, give: give, open: open, ITEMS: ITEMS };
})();
