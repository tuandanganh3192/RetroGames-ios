// FILE: src/jsGames/ManorMysteries/MNChapter.js
/**
 * Giữ chân S5 (mockup gc_s5_chapters.png, duyệt 02/12): [7] màn CÁC CHƯƠNG (bản đồ dinh thự, 4 khu: chương trước HOÀN THÀNH,
 * chương đang chơi sáng + Hale + tiến độ, 2 chương sau khoá trong sương; nút TIẾP TỤC) + lời dẫn Hale đầu chương (cuộn giấy tên
 * chương, viên "Hoàn thành: mở ...", Hale + bóng thoại, CHẠM ĐỂ TIẾP TỤC).
 * Toạ độ = px màn mockup (565 x 1000, y xuống) x KS = 1080 / 565, neo TY (dưới tai thỏ). Tranh nền g_map (Codex: vườn + 4 bãi
 * trống); toà nhà g_b1..16 đặt lên 4 bãi trống theo toạ độ tranh (1024 x 1536). Bản đồ co theo chiều cao màn: 20:9 thêm nỉ trên
 * đầu, tablet hai bên.
 *
 *   MNChapter.map(owner);  MNChapter.story(owner, c, onDone);  MNChapter.autoStory(owner)
 */
var MNChapter = (function () {
    var C = MNArt.C, KS = 1080 / 565;
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238);
    // 4 bãi trống trên g_map (px tranh 1024 x 1536): khu trước / đang chơi / 2 khu sau
    var SPOT = [[299, 410], [580, 725], [265, 1100], [751, 1100]];
    // bề rộng toà nhà (đv ở s = 1,2): xong / đang chơi / khoá (tờ: 280 / 330 / 190 px màn)
    var BW = [460, 540, 380];

    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KS / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }
    /** Popup toàn màn: hộp ở gốc màn, không phóng / thu khi mở - đóng (mờ dần). */
    function fullPop(owner, dim) {
        var p = new MNUi.Pop(owner, owner.W, owner.H, { panel: false, dim: dim });
        p.box.setPosition(0, 0);
        p.fit = 1;
        p.box.setScale(1);
        p.box.setCascadeOpacityEnabled(true);
        p.open = function () {
            owner.pops.push(p);
            p.dim.runAction(cc.fadeTo(0.2, p.dimTo));
            p.box.setOpacity(0);
            p.box.runAction(cc.fadeIn(0.22));
            MNSound.play('popup');
            return p;
        };
        p.closeFx = function (after) {
            if (p.closed || p._closing) return;
            p._closing = true;
            p.box.runAction(cc.fadeOut(0.18));
            p.dim.runAction(cc.fadeOut(0.2));
            p.layer.runAction(cc.sequence(cc.delayTime(0.21), cc.callFunc(function () { p.close(); if (after) after(); })));
        };
        return p;
    }
    function chName(c) { return MNText.T.chName[(c - 1) % MNText.T.chName.length]; }
    function art(c) { return 'g_b' + (((c - 1) % 15) + 1); }
    /** Vụ đầu chưa giải của chương c (null = xong hết). */
    function nextCase(c) {
        var ch = MNProgress.chapter(c);
        for (var i = 0; i < ch.cases.length; i++) if (!MNSave.isSolved(ch.cases[i].lv, ch.cases[i].idx)) return ch.cases[i];
        return null;
    }

    // ================================================================ [7] BẢN ĐỒ CÁC CHƯƠNG
    function map(owner) {
        var T = MNText.T, W = owner.W, TY = owner.TY, H = owner.H, cx = W / 2;
        var p = fullPop(owner, 255), n = MNProgress.chapters(), cur = MNProgress.curChapter();
        var Y = function (my) { return TY - my * KS; };
        // tỉ lệ bản đồ: phủ ngang / dọc, trần 1,3; tablet co để 4 khu + nhãn lọt giữa đầu màn và nút
        var s = Math.min(1.3, Math.max(W / 1024, (TY - 69) / 1536), (TY - 615) / 1090);
        var mapTop = Math.min(TY - 69 * s / 1.205, s * 1536);
        var MX = function (x) { return cx + (x - 512) * s; }, MY = function (y) { return mapTop - y * s; };
        var felt = MNArt.sprite('bg_felt'), fs = felt.getContentSize(), fk = Math.max(W / fs.width, H / fs.height);
        felt.setScale(fk); felt.setPosition(cx, H / 2);
        p.box.addChild(felt, 0);
        var mp = MNArt.sprite('g_map');
        mp.setScale(s); mp.setAnchorPoint(0.5, 1); mp.setPosition(cx, mapTop);
        p.box.addChild(mp, 1);
        // dải nỉ đầu màn (tờ: tranh bắt đầu dưới 165 px màn, tấm tên đè mép)
        var fb = Math.min(Y(165), mapTop);
        if (fb < H) {
            var top = (H + fs.height * fk) / 2, ty1 = Math.min(fs.height, (top - fb) / fk);
            var band = MNArt.sprite('bg_felt');
            band.setTextureRect(cc.rect(0, 0, fs.width, ty1));
            band.setScale(fk); band.setAnchorPoint(0.5, 1); band.setPosition(cx, top);
            p.box.addChild(band, 30);
        }
        // đầu màn: BACK | pill khiên | bánh răng (như sảnh), bảng tên DINH THỰ + CÁC CHƯƠNG
        var L = MNLobby.prototype.LO, ox = (W - 1080) / 2;
        var bk = p.button('b_back', L.back[2], ox + L.back[0], TY - L.back[1], '', function () { p.closeFx(); }, { sound: 'button', z: 40 });
        var hs = 0.68, hx = L.back[0] + L.back[2] / 2 + 12 + L.hud[2] * hs / 2;
        p.art('t_hud_pill', L.hud[2] * hs, ox + hx, TY - L.hud[1], 40);
        var cl = MNArt.label(MNText.num(MNSave.get().shields), Math.round(L.hudTx[2] * hs), C.white, { font: 'round', outline: C.shadow });
        cl.setAnchorPoint(0, 0.5);
        p.add(cl, ox + hx + (L.hudTx[0] - L.hud[0]) * hs, TY - L.hudTx[1], 41);
        p.button('t_gear', L.gear[2], ox + L.gear[0], TY - L.gear[1], '', function () { MNPopups.settings(owner, false); }, { sound: 'button', z: 40 });
        p.add(MNPopups._slice3('g_plaque', 441 * KS, 64 * KS, 110), cx, Y(122), 42);
        var tt = lab(T.manor, 30, IVORY, { outline: C.shadow });
        MNArt.fit(tt, 300 * KS);
        p.add(tt, cx, Y(122) + 2, 43);
        p.add(MNPopups._slice3('c_nq_plate', 232 * KS, 42 * KS, 50), cx - 3 * KS, Y(185), 42);
        var o1 = p.art('t_orn', 34 * KS, cx - 140 * KS, Y(186), 42); o1.setScaleX(-o1.getScaleX());
        p.art('t_orn', 34 * KS, cx + 134 * KS, Y(186), 42);
        var st = lab(T.chaptersSub, 20, NAVY);
        MNArt.fit(st, 200 * KS);
        p.add(st, cx - 3 * KS, Y(185), 43);

        var layer = new cc.Node();
        p.box.addChild(layer, 10);
        var hit = [], first = 1;
        function plate(x, y, str, cap) {
            var t = lab(str, cap || 18, NAVY), w = Math.max(190 * KS, t.getContentSize().width * t.getScaleX() + 46 * KS);
            w = Math.min(w, W - 30);
            MNArt.fit(t, w - 40 * KS);
            x = Math.max(w / 2 + 12, Math.min(W - w / 2 - 12, x));
            var pl = MNPopups._slice3('c_nq_plate', w, 42 * KS, 50);
            pl.setPosition(x, y); layer.addChild(pl, 20);
            t.setPosition(x, y + 1); layer.addChild(t, 21);
            return x;
        }
        function draw() {
            layer.removeAllChildren(true);
            hit = [];
            for (var k = 0; k < 4; k++) {
                var c = first + k;
                if (c > n) break;
                var state = c < cur ? 0 : c === cur ? 1 : 2, done = MNProgress.chapter(c).complete;
                if (done) state = 0;
                var bx = MX(SPOT[k][0]), by = MY(SPOT[k][1]), bw = BW[state] * s / 1.2;
                var b = MNArt.sprite(art(c), bw), bh = b.getContentSize().height * b.getScaleY();
                b.setPosition(bx, by + bh * 0.08);
                layer.addChild(b, 5);
                hit.push({ c: c, x: bx, y: by, w: bw, h: bh, state: state });
                var ly = by - bh * 0.42;
                if (state === 1) {
                    // quầng tia vàng sau toà đang chơi (tờ: toà sáng rực), thở + xoay chậm
                    var gl = MNArt.sprite('c_rays', bw * 1.7);
                    gl.setPosition(bx, by + bh * 0.1); gl.setOpacity(200);
                    gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.4, 110), cc.fadeTo(1.4, 190))));
                    gl.runAction(cc.repeatForever(cc.rotateBy(30, 360)));
                    layer.addChild(gl, 4);
                    var hl = MNArt.sprite('hale_h1', 0, 190 * KS * s / 1.2);
                    // Hale đứng bên trái toà (tờ); khu 1 sát mép trái màn -> đứng bên phải, quay vào toà
                    if (k === 0) { hl.setPosition(bx + 182 * KS * s / 1.2, by - 60 * KS * s / 1.2); hl.setScaleX(-hl.getScaleX()); }
                    else hl.setPosition(bx - 182 * KS * s / 1.2, by - 60 * KS * s / 1.2);
                    layer.addChild(hl, 8);
                    var lx = plate(bx + (k === 0 ? 63 : -63) * KS * s / 1.2, ly, chName(c), 19);
                    var ch = MNProgress.chapter(c), pl = MNPopups._slice3('c_pill_time', 125 * KS, 34 * KS, 90);
                    pl.setPosition(lx, ly - 34 * KS); layer.addChild(pl, 20);
                    var pt = lab(ch.done + ' / ' + ch.n, 18, IVORY, { font: 'round', outline: C.shadow });
                    pt.setPosition(lx, ly - 34 * KS); layer.addChild(pt, 21);
                } else if (state === 0) {
                    var x0 = plate(bx, ly, chName(c));
                    var dn = MNArt.sprite('g_done', 165 * KS);
                    dn.setPosition(x0 + 10 * KS, ly - 32 * KS); layer.addChild(dn, 22);
                } else {
                    b.setColor(cc.color(170, 170, 190));
                    var fg = MNArt.sprite('g_fog', bw * 1.7);
                    fg.setPosition(bx, by - bh * 0.3); fg.setOpacity(185);
                    fg.runAction(cc.repeatForever(cc.sequence(cc.moveBy(3.2, cc.p(18, 0)), cc.moveBy(3.2, cc.p(-18, 0)))));
                    layer.addChild(fg, 6);
                    var lk = MNArt.sprite('t_lock', 55 * KS);
                    lk.setPosition(bx + 10 * KS, by - 10 * KS); layer.addChild(lk, 7);
                    plate(bx, ly, chName(c));
                }
            }
        }
        // cửa sổ 4 khu: [cur - 1 .. cur + 2]; vuốt dọc xem các chương khác
        var base = function (c) { return Math.max(1, Math.min(c - 1, n - 3)); };
        first = base(cur);
        draw();
        // TIẾP TỤC: vụ chưa giải đầu tiên của chương đang chơi
        var gb = MNPopups._slice3('c_btn_green', 360 * KS, 80 * KS, 150), byB = (owner.B || 0) + 132;
        MNPopups._nodeBtn(p, gb, cx, byB, function () {
            var nc = nextCase(cur);
            p.closeFx(function () { if (nc && owner.scene && owner.scene.startCase) owner.scene.startCase(nc.lv, nc.idx); });
        });
        var tc = MNArt.sprite('g_tx_cont');
        tc.setScale(Math.min(250 * KS / tc.getContentSize().width, 64 * KS / tc.getContentSize().height));
        tc.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 2); gb.addChild(tc, 3);
        var f1 = p.art('t_orn', 60 * KS, cx - 218 * KS, byB, 12); f1.setScaleX(-f1.getScaleX());
        p.art('t_orn', 60 * KS, cx + 217 * KS, byB, 12);
        var down = null;
        p.onTouch = function (phase, x, y) {
            for (var i = 0; i < p.buttons.length; i++) {
                var bb = p.buttons[i];
                if (phase === 'began' && Math.abs(x - bb.x) < bb.w / 2 && Math.abs(y - bb.y) < bb.h / 2) { down = { btn: true }; return false; }
            }
            if (down && down.btn) { if (phase === 'ended') down = null; return false; }
            if (phase === 'began') { down = { x: x, y: y }; return true; }
            if (phase !== 'ended' || !down) return true;
            var d = down; down = null;
            if (Math.abs(y - d.y) > 90 && Math.abs(y - d.y) > Math.abs(x - d.x)) {
                var f2 = Math.max(1, Math.min(n - 3, first + (y > d.y ? 1 : -1)));
                if (f2 !== first) { first = f2; MNSound.play('select'); draw(); }
                return true;
            }
            for (var k = 0; k < hit.length; k++) {
                var h = hit[k];
                if (Math.abs(x - h.x) < h.w / 2 && Math.abs(y - h.y) < h.h / 2) {
                    if (h.state === 2) { MNSound.play('wrong'); MNPopups.toast(owner, MNText.fmt(T.chLocked, chName(h.c - 1))); }
                    else story(owner, h.c);
                    return true;
                }
            }
            return true;
        };
        p.onBack = function () { p.closeFx(); };
        p.open();
        p._first = function () { return first; };
        p._draw = function (f) { first = f; draw(); };
        return p;
    }

    // ================================================================ lời dẫn Hale đầu chương
    function story(owner, c, onDone) {
        var T = MNText.T, W = owner.W, TY = owner.TY, cx = W / 2, ox = (W - 1080) / 2;
        var p = fullPop(owner, 170), n = MNProgress.chapters();
        var X = function (mx) { return ox + mx * KS; }, Y = function (my) { return TY - my * KS; };
        // cuộn giấy tên chương + viên "Hoàn thành: mở ..."
        p.add(MNPopups._slice3('g_scroll', 535 * KS, 84 * KS, 100), cx, Y(300), 5);
        var t1 = lab(MNText.fmt(T.chapterN, c, chName(c).toUpperCase()), 22, NAVY);
        MNArt.fit(t1, 420 * KS);
        p.add(t1, cx, Y(300) + 2, 6);
        p.art('t_plate', 335 * KS, X(287), Y(370), 5);
        var o1 = p.art('t_orn', 70 * KS, X(75), Y(370), 5); o1.setScaleX(-o1.getScaleX());
        p.art('t_orn', 70 * KS, X(495), Y(370), 5);
        var t2 = lab(c < n ? MNText.fmt(T.chFinish, T.chPlace[c % T.chPlace.length]) : T.chLast, 16, IVORY, { outline: C.shadow });
        MNArt.fit(t2, 300 * KS);
        p.add(t2, X(287), Y(370), 6);
        // Hale + bóng thoại (đuôi chỉ về Hale)
        var hl = p.art('hale_peek', 310 * KS, X(128), Y(748), 7);
        hl.setScale(hl.getScale() * 0.6);
        hl.runAction(cc.scaleTo(0.35, hl.getScale() / 0.6).easing(cc.easeBackOut()));
        var bb = MNPopups._slice3('g_bubble', 376 * KS, 250 * KS, 110, true);
        p.add(bb, X(393), Y(668), 8);
        bb.setScale(0.2);
        bb.runAction(cc.sequence(cc.delayTime(0.2), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
        // cỡ chữ cố định như tờ (câu dài thì viết gọn lại, không co chữ); fit chỉ là chốt an toàn - harness báo nếu phải co
        var t3 = lab(T.chStory[(c - 1) % T.chStory.length], 22.3, NAVY, { w: 272 * KS, align: 'center' });
        MNArt.fit(t3, 280 * KS, 240 * KS);
        p._t3 = t3;
        t3.setPosition(bb.getContentSize().width / 2 + 12 * KS, bb.getContentSize().height / 2 + 4 * KS);
        bb.addChild(t3, 3);
        p.add(MNPopups._slice3('c_nq_plate', 272 * KS, 40 * KS, 50), X(300), Y(833), 8);
        var t4 = lab(T.tapCont, 15, NAVY);
        MNArt.fit(t4, 230 * KS);
        p.add(t4, X(300), Y(833), 9);
        t4.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 110), cc.fadeTo(0.7, 255))));
        MNProgress.seeChapter(c);
        var t0 = Date.now();
        p.onTouch = function (phase) {
            if (phase === 'ended' && Date.now() - t0 > 500) p.closeFx(onDone);
            return true;
        };
        p.onBack = function () { p.closeFx(onDone); };
        p.open();
        return p;
    }

    /** Sảnh: chương đang chơi chưa xem lời dẫn -> nạp ảnh nền rồi mở (không chồng popup khác). */
    function autoStory(owner) {
        if (owner.pops && owner.pops.length) return false;
        var c = MNProgress.curChapter();
        if (MNProgress.chapter(c).seen) return false;
        ready(owner, function () { if (!owner.pops || !owner.pops.length) story(owner, c); }, true);
        return true;
    }
    /** Ảnh nhóm 'chapter' (preload.json) đã trong cache -> cb ngay; chưa -> nạp nền, quá 0,3 s thì hiện viên "Đang tải" giữa màn. */
    function ready(owner, cb, quiet) {
        if (MNArt.preloadCached('chapter')) { cb(); return; }
        var pill = null, done = false;
        if (!quiet) owner.st.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            if (done) return;
            pill = new cc.Node();
            var bg = MNPopups._slice3('c_pill_time', 340, 76, 90), t = MNArt.label(MNText.T.loading + '...', 34, C.white, { font: 'round', outline: C.shadow });
            pill.addChild(bg); pill.addChild(t);
            pill.setPosition(owner.W / 2, ((owner.TY || owner.H) + (owner.B || 0)) / 2);
            owner.st.addChild(pill, 900);
            t.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 255))));
        })));
        MNArt.preload('chapter', { par: 2, host: owner.st, done: function () {
            done = true;
            if (pill) pill.removeFromParent(true);
            cb();
        } });
    }
    function open(owner) { ready(owner, function () { map(owner); }); }

    return { chName: chName, map: map, open: open, story: story, autoStory: autoStory, ready: ready, nextCase: nextCase, KS: KS };
})();
