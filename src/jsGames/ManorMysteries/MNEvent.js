// FILE: src/jsGames/ManorMysteries/MNEvent.js
/**
 * Giữ chân S6 (mockup gc_s6_christmas.png, duyệt 02/12): [8] sự kiện GIÁNG SINH Ở DINH THỰ - màn toàn cỡ: tranh đầu sảnh + Hale,
 * bảng tên Noel, khung tuyết (Codex g_ev_panel) với đường 10 vụ (xong = tick vàng, đang chơi = sáng, khoá = ổ khoá), quà ở vụ 5 / 10,
 * hàng 10 đồ trang trí sưu tầm (mỗi vụ giải 1 món, chưa có = bóng xám), viên "Còn n ngày n giờ", nút CHƠI phủ tuyết.
 * Vụ sự kiện: lv 'event/xmas2026' (pack levels/event/xmas2026.json), bàn khoác skin Noel (MNArt.skin = 'xmas').
 * Toạ độ = px màn mockup trái (568 x 986, y xuống) x KE = 1080 / 568, neo TY (dưới tai thỏ); khối dưới (đồ trang trí -> CHƠI) neo đáy.
 *
 *   MNEvent.open(owner);  MNEvent.LV;  MNEvent.next() -> idx vụ kế | 0;  MNEvent.GIFT[idx]
 */
var MNEvent = (function () {
    var C = MNArt.C, KE = 1080 / 568, LV = 'event/xmas2026';
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238);
    var GIFT = { 5: { s: 3, h: 1 }, 10: { s: 5, h: 3 } };
    // nút vụ nằm trên đường tuyết của g_ev_panel (đo trên ảnh: hàng v 362 / 565 / 790 -> tờ y 359 / 460 / 571); hàng 1-3 / 4-6 / 7-10
    var NODE = [[154, 359], [284, 359], [415, 359], [415, 460], [284, 460], [154, 460], [111, 571], [212, 571], [314, 571], [415, 571]];
    var ORN = ['g_orn1', 'g_orn2', 'g_orn3', 'g_orn4', 'g_orn5', 'g_orn6', 'g_orn7', 'g_orn8', 'g_orn9', 'g_orn10'];

    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KE / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }
    function count() { return MNLevels.count(LV); }
    /** Vụ sự kiện đầu chưa giải (0 = xong hết / hết sự kiện). */
    function next() {
        var ev = MNProgress.event();
        if (!ev) return 0;
        for (var i = 1; i <= Math.min(ev.n, count()); i++) if (!ev.solved(i)) return i;
        return 0;
    }

    /** Mở màn sự kiện (ảnh Noel nạp lười cùng nhóm 'chapter', có viên "Đang tải" nếu chậm). */
    function open(owner) {
        if (!MNProgress.event()) { MNPopups.toast(owner, MNText.T.evOver); return; }
        MNChapter.ready(owner, function () { screen(owner); });
    }

    function screen(owner) {
        var T = MNText.T, ev = MNProgress.event();
        if (!ev) return null;
        var W = owner.W, TY = owner.TY, H = owner.H, cx = W / 2, ox = (W - 1080) / 2, B0 = owner.B || 0;
        var X = function (mx) { return ox + mx * KE; }, Y = function (my) { return TY - my * KE; };
        // màn dài hơn tờ (986 -> 1875 đv): phần dư chia 35 % trên (tranh đầu lộ thêm) / 30 % giữa khung - tấm / 35 % dưới nút CHƠI
        var ext = Math.max(0, TY - B0 - 986 * KE), YB = function (my) { return Y(my) - ext * 0.65; }, YM = function (my) { return Y(my) - ext * 0.35; };
        var p = new MNUi.Pop(owner, W, H, { panel: false, dim: 255 });
        p.box.setPosition(0, 0); p.fit = 1; p.box.setScale(1); p.box.setCascadeOpacityEnabled(true);
        p.open = function () { owner.pops.push(p); p.dim.runAction(cc.fadeTo(0.2, p.dimTo)); p.box.setOpacity(0); p.box.runAction(cc.fadeIn(0.22)); MNSound.play('popup'); return p; };
        p.closeFx = function (after) {
            if (p.closed || p._closing) return;
            p._closing = true;
            p.box.runAction(cc.fadeOut(0.18)); p.dim.runAction(cc.fadeOut(0.2));
            p.layer.runAction(cc.sequence(cc.delayTime(0.21), cc.callFunc(function () { p.close(); if (after) after(); })));
        };
        // nền: nỉ + tranh đầu sảnh (trên) + Hale ló sau bảng tên
        var felt = MNArt.sprite('bg_felt'), fs = felt.getContentSize(), fk = Math.max(W / fs.width, H / fs.height);
        felt.setScale(fk); felt.setPosition(cx, H / 2); p.box.addChild(felt, 0);
        var head = MNArt.sprite('t_head_hub', Math.max(W, 1080)); head.setAnchorPoint(0.5, 1); head.setPosition(cx, TY + 40); p.box.addChild(head, 1);
        var hl = p.art('hale_h1', 0, cx + 10 * KE, YM(95), 2); hl.setScale(150 * KE / hl.getContentSize().height);
        // HUD: BACK | khiên | bánh răng (như sảnh)
        var L = MNLobby.prototype.LO;
        p.button('b_back', L.back[2], ox + L.back[0], TY - L.back[1], '', function () { p.closeFx(); }, { sound: 'button', z: 40 });
        var hs = 0.68, hx = L.back[0] + L.back[2] / 2 + 12 + L.hud[2] * hs / 2;
        p.art('t_hud_pill', L.hud[2] * hs, ox + hx, TY - L.hud[1], 40);
        var cl = MNArt.label(MNText.num(MNSave.get().shields), Math.round(L.hudTx[2] * hs), C.white, { font: 'round', outline: C.shadow });
        cl.setAnchorPoint(0, 0.5); p.add(cl, ox + hx + (L.hudTx[0] - L.hud[0]) * hs, TY - L.hudTx[1], 41);
        p.button('t_gear', L.gear[2], ox + L.gear[0], TY - L.gear[1], '', function () { MNPopups.settings(owner, false); }, { sound: 'button', z: 40 });
        // khung tuyết + đường (tờ: 20..548 x 180..660, ép dọc 0,9) + bảng tên đè trên
        p.art('g_ev_panel', 528 * KE, X(284), YM(420), 3, 480 * KE);
        var tt = p.art('g_ev_title', 465 * KE, X(288), YM(236), 6);
        tt.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.4, tt.getScaleX() * 1.02, tt.getScaleY() * 1.02).easing(cc.easeSineInOut()),
            cc.scaleTo(1.4, tt.getScaleX(), tt.getScaleY()).easing(cc.easeSineInOut()))));
        // 10 nút vụ
        var nx = next(), n = Math.min(ev.n, count()), hit = [];
        for (var i = 1; i <= n; i++) {
            var q = NODE[i - 1], x = X(q[0]), y = YM(q[1]), done = ev.solved(i), cur = i === nx;
            var img = done ? 'g_nd_done' : cur ? 'g_nd_cur' : 'g_nd_lock', d = cur ? 86 : 70;
            var nd = p.art(img, d * KE, x, y, 7);
            if (cur) nd.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, nd.getScaleX() * 1.06), cc.scaleTo(0.8, nd.getScaleX()))));
            var nl = lab(String(i), cur ? 22 : 17, IVORY, { outline: C.shadow });
            p.add(nl, x, y + (cur ? 0 : 11) * KE, 8);
            if (GIFT[i]) {
                var gf = p.art('g_gift', 36 * KE, x + 34 * KE, y - 24 * KE, 9);
                if (done) { gf.setOpacity(150); p.art('g_check', 22 * KE, x + 44 * KE, y - 34 * KE, 10); }
                else gf.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.15, 8), cc.rotateTo(0.3, -8), cc.rotateTo(0.15, 0), cc.delayTime(1.4))));
            }
            hit.push({ i: i, x: x, y: y, r: 40 * KE, done: done, cur: cur });
        }
        // đồ trang trí sưu tầm (tờ: tấm 50..530 x 655..775, tuyết trên, 10 món y 725 bước 46)
        p.add(MNPopups._slice3('c_nq_plate', 480 * KE, 118 * KE, 50), X(290), YB(714), 5);
        p.art('g_snow', 470 * KE, X(290), YB(652), 6, 30 * KE);          // tuyết mỏng trên mép tấm (như tờ)
        var ot = lab(MNText.fmt(T.evOrn, ev.done, ev.n), 17, NAVY); MNArt.fit(ot, 300 * KE);
        p.add(ot, X(290), YB(680), 7);
        for (var k = 0; k < 10; k++) {
            var o = p.art(ORN[k], 0, X(78 + k * 46), YB(728), 7);
            o.setScale(46 * KE / o.getContentSize().height);
            if (!ev.solved(k + 1)) { o.setColor(cc.color(70, 66, 62)); o.setOpacity(200); }
        }
        // còn n ngày n giờ (tờ: viên 150..420 x 797..842, đồng hồ 183)
        p.add(MNPopups._slice3('c_pill_time', 270 * KE, 46 * KE, 90), X(285), YB(819), 5);
        p.art('g_watch', 0, X(183), YB(819), 6).setScale(30 * KE / MNArt.sprite('g_watch').getContentSize().height);
        var hrs = Math.floor(MNProgress.msToNextDay() / 3600000);
        var tl = lab(MNText.fmt(T.evLeft, ev.left, hrs), 16, IVORY, { outline: C.shadow }); MNArt.fit(tl, 200 * KE);
        p.add(tl, X(300), YB(819) + 1, 6);
        var f1 = p.art('t_orn', 55 * KE, X(100), YB(819), 5); f1.setScaleX(-f1.getScaleX());
        p.art('t_orn', 55 * KE, X(470), YB(819), 5);
        // CHƠI (tờ: 80..480 x 865..955) + tuyết + nhựa ruồi
        var by = YB(910), gb = MNPopups._slice3('c_btn_green', 400 * KE, 90 * KE, 150);
        MNPopups._nodeBtn(p, gb, X(280), by, function () { play(); });
        var tp = MNArt.sprite('g_tx_play'); tp.setScale(Math.min(170 * KE / tp.getContentSize().width, 50 * KE / tp.getContentSize().height));
        tp.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 2); gb.addChild(tp, 3);
        p.art('g_snow2', 330 * KE, X(280), by + 44 * KE, 12, 30 * KE);
        var h1 = p.art('g_holly', 70 * KE, X(68), by - 12 * KE, 12); h1.setScaleX(-h1.getScaleX());
        p.art('g_holly', 70 * KE, X(492), by - 12 * KE, 12);
        if (nx) MNUi.Fx.breathe(gb, 0.03, 1.6, 0.4, [gb.getScaleX(), gb.getScaleY()]);
        var play = function (i) {
            i = i || nx;
            if (!i) { MNPopups.toast(owner, T.evAll); return; }
            p.closeFx(function () { if (owner.scene) owner.scene.startCase(LV, i); });
        };
        var down = null;
        p.onTouch = function (phase, x, y) {      // nút (BACK / bánh răng / CHƠI) tự xử; chạm nút vụ: xong / đang chơi = vào vụ, khoá = nhắc
            for (var b = 0; b < p.buttons.length; b++) {
                var bb = p.buttons[b];
                if (phase === 'began' && Math.abs(x - bb.x) < bb.w / 2 && Math.abs(y - bb.y) < bb.h / 2) { down = { btn: true }; return false; }
            }
            if (down && down.btn) { if (phase === 'ended') down = null; return false; }
            if (phase === 'began') { down = { x: x, y: y }; return true; }
            if (phase !== 'ended' || !down) return true;
            var d = down; down = null;
            for (var j = 0; j < hit.length; j++) {
                var h = hit[j];
                if (Math.abs(x - h.x) < h.r && Math.abs(y - h.y) < h.r && Math.abs(d.x - h.x) < h.r && Math.abs(d.y - h.y) < h.r) {
                    if (h.cur || h.done) { MNSound.play('button'); play(h.i); }
                    else { MNSound.play('wrong'); MNPopups.toast(owner, MNText.fmt(T.evLocked, h.i - 1)); }
                    return true;
                }
            }
            return true;
        };
        p.onBack = function () { p.closeFx(); };
        p.open();
        p._hit = hit; p._play = play;
        return p;
    }

    /** Skin Noel trên bàn (mockup phải): tuyết phủ mép trên khung, 2 dây thông đèn dọc hai cạnh, nơ đỏ 2 góc trên. */
    function boardSkin(V, cx, cy, Fw) {
        var top = cy + Fw / 2;
        var sb = MNArt.sprite('g_snowbar', Fw * 1.0); sb.setPosition(cx, top - Fw * 0.012); V.addChild(sb, 16);
        for (var s = -1; s <= 1; s += 2) {
            var g = MNArt.sprite('g_garland', 0, Fw * 0.52); g.setPosition(cx + s * Fw * 0.5, cy + Fw * 0.16); V.addChild(g, 16);      // tâm trên mép ngoài khung: không che ô
            var bw = MNArt.sprite('g_bow', Fw * 0.09); bw.setPosition(cx + s * Fw * 0.46, top - Fw * 0.03); V.addChild(bw, 17);
        }
    }

    /**
     * Sau CASE SOLVED của vụ sự kiện (1,8 s, sau LÊN HẠNG nếu có): khung Noel - bảng tên sự kiện, tia xoay sau đồ trang trí vừa nhận,
     * "NHẬN ĐỒ TRANG TRÍ! n / 10", quà vụ 5 / 10 (+khiên +gợi ý, đã cộng lúc giải), nút NHẬN.
     */
    function reward(owner, r) {      // đv popup = đv màn 1080 (cỡ chữ ghi theo px tờ x2: lab nhân KE nên chia lại)
        var T = MNText.T, ev = MNProgress.event(), k = r.evOrn, g = r.evGift;
        var p = new MNUi.Pop(owner, 820, g ? 980 : 820, { closable: false });
        var top = (g ? 980 : 820) / 2;
        p.art('g_ev_title', 640, 0, top - 10, 9);
        var rays = p.art('c_rays', 520, 0, top - 330, 2); rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        var o = p.art(ORN[(k - 1) % 10], 0, 0, top - 330, 5); o.setScale(230 / o.getContentSize().height);
        MNUi.Fx.popIn(o, 0.15, undefined, 1.4);
        var t1 = lab(T.evGot, 26 / KE * 2, NAVY); MNArt.fit(t1, 600); p.add(t1, 0, top - 520, 6);
        var t2 = lab(MNText.fmt(T.evGotN, ev ? ev.done : k, ev ? ev.n : 10), 18 / KE * 2, NAVY, { font: 'round' }); MNArt.fit(t2, 640); p.add(t2, 0, top - 600, 6);
        if (g) {
            p.art('g_rwplate', 560, 0, top - 720, 4);
            p.art('c_sv_shield', 0, -150, top - 720, 6).setScale(84 / MNArt.sprite('c_sv_shield').getContentSize().height);
            p.add(lab('+' + (g.s || 0), 30 / KE * 2, NAVY), -70, top - 720, 6);
            p.art('g_bulb', 0, 90, top - 720, 6).setScale(84 / MNArt.sprite('g_bulb').getContentSize().height);
            p.add(lab('+' + (g.h || 0), 30 / KE * 2, NAVY), 170, top - 720, 6);
        }
        var gb = MNPopups._slice3('c_btn_green', 400, 110, 150);
        MNPopups._nodeBtn(p, gb, 0, -top + 90, function () {
            MNSound.play('coin');
            if (owner.coinLb && owner.coinLb._lb) owner.coinLb._lb.setString(MNText.num(MNSave.get().shields));
            p.closeFx();
        });
        var cl = lab(T.evClaim, 28 / KE * 2, IVORY, { outline: C.shadow }); MNArt.fit(cl, 300);
        cl.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 2); gb.addChild(cl, 3);
        MNSound.play('win');
        p.open();
        return p;
    }

    return { open: open, screen: screen, next: next, boardSkin: boardSkin, reward: reward, LV: LV, GIFT: GIFT, ORN: ORN, KE: KE, reopen: false };
})();
