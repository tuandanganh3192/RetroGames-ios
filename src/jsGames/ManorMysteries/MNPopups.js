// FILE: src/jsGames/ManorMysteries/MNPopups.js
/**
 * Popup Manor Mysteries (mockup s3c CASE SOLVED, s5c NOT QUITE + thẻ gợi ý, s4c HOW TO PLAY đã duyệt 30/11). Toạ độ trong
 * khung popup = toạ độ thiết kế 1080 x 1920 của mockup đổi về tâm khung (y = tâmMockup - yMockup); khung thu `fit` khi màn thấp.
 *
 *   MNPopups.solved(board, {coins: khiên thưởng, first, stars});  MNPopups.wrong(board, ok, res);  MNPopups.hintCard(board, text)
 *   MNPopups.tutorial(owner, onDone);  MNPopups.settings(owner, inBoard);  MNPopups.toast(owner, text)
 */
var MNPopups = (function () {
    var C = MNArt.C;

    /** Hàng chân dung (kết quả, kit t6): chân dung VUÔNG trong khung vàng c_pframe + tag chữ cái góc dưới trái + tên;
     *  marks[i] true / false = dấu đúng / sai góc trên phải (undefined = không). Tâm hàng (cx, y), bước pitch. */
    function portraitRow(parent, P, cx, y, pitch, marks, z) {
        var n = P.chars.length, d = pitch * 0.84, out = [];
        for (var i = 0; i < n; i++) {
            var x = cx + (i - (n - 1) / 2) * pitch, ch = P.chars[i];
            var po = MNArt.sprite(MNArt.square(ch), d * 0.84);
            po.setPosition(x, y - d * 0.03);
            parent.addChild(po, z);
            var fr = MNArt.sprite('c_pframe', d);
            fr.setPosition(x, y);
            parent.addChild(fr, z + 1);
            var tg = MNArt.tag(ch.L, d * 0.34);
            tg.setPosition(x - d * 0.33, y - d * 0.36);
            parent.addChild(tg, z + 2);
            var cn = MNText.who(ch.name), parts = cn.split(' '), str = parts.length > 1 && cn.length > 9 ? parts[0] + '\n' + parts.slice(1).join(' ') : cn;
            var nl = MNArt.label(str, d * 0.2, C.cream, { font: 'round' });
            MNArt.fit(nl, pitch * 0.94, d * 0.46);
            nl.setPosition(x, y - d * 0.7);
            parent.addChild(nl, z + 2);
            var group = [po, fr, tg, nl];
            if (marks && marks[i] !== undefined) {
                var mk = MNArt.sprite(marks[i] ? 'c_tick' : 'c_cross', d * 0.36);
                mk.setPosition(x + d * 0.36, y + d * 0.34);
                parent.addChild(mk, z + 3);
                group.push(mk);
            }
            out.push(group);
        }
        return out;
    }

    function revealRow(groups, delay) {
        for (var i = 0; i < groups.length; i++) for (var k = 0; k < groups[i].length; k++) MNUi.Fx.popIn(groups[i][k], delay + i * 0.08);
    }

    // ---------------------------------------------------------------- CASE SOLVED (PA1 anh chọn 01/12)
    /**
     * Ảnh 3 mảnh (giữ 2 đầu, kéo thân giữa): ngang (vert false) = co theo cao H, 2 đầu cap px; dọc = co theo rộng W, đầu trên cap,
     * đầu dưới cap2. Trả node W x H (anchor giữa, _bs = [1, 1] để chữ ảnh / nhún nút đo đúng). Không vẽ gì thêm - chỉ cắt ảnh có sẵn.
     */
    function slice3(name, W, H, cap, vert, cap2) {
        var n = new cc.Node(), sz = MNArt.sprite(name).getContentSize(), sw = sz.width, sh = sz.height, c2 = cap2 === undefined ? cap : cap2;
        n.setContentSize(cc.size(W, H));
        n.setAnchorPoint(0.5, 0.5);
        n.setCascadeOpacityEnabled(true);
        n._bs = [1, 1];
        var pc = function (rx, ry, rw, rh, x, y, kx, ky, z) {
            var sp = MNArt.sprite(name);
            sp.setTextureRect(cc.rect(rx, ry, rw, rh));
            sp.setScale(kx, ky);
            sp.setPosition(x, y);
            n.addChild(sp, z || 1);      // thân z 0 dưới, 2 đầu z 1 đè lên chỗ lấn
        };
        if (!vert) {
            var k = H / sh, cw = cap * k, mw = W - 2 * cw;
            pc(0, 0, cap, sh, cw / 2, H / 2, k, k);
            pc(cap, 0, sw - 2 * cap, sh, cw + mw / 2, H / 2, (mw + 4) / (sw - 2 * cap), k, -1);     // thân lấn 2 px mỗi đầu: không hở vệt nối
            pc(sw - cap, 0, cap, sh, W - cw / 2, H / 2, k, k);
        } else {
            var q = W / sw, th = cap * q, bh = c2 * q, mh = H - th - bh;
            pc(0, 0, sw, cap, W / 2, H - th / 2, q, q);
            pc(0, cap, sw, sh - cap - c2, W / 2, bh + mh / 2, q, (mh + 4) / (sh - cap - c2), -1);
            pc(0, sh - c2, sw, c2, W / 2, bh / 2, q, q);
        }
        return n;
    }
    /**
     * Quầng sáng 9 mảnh (c_sv_glow / c_sv_halo, Codex vẽ theo PA1 01/12): lòng quầng = vùng trống giữa ảnh (mép 50 % sáng:
     * in = [trái, phải, trên, dưới] px ảnh), rx / ry = phần bo của lòng giữ ở mảnh góc. Bề dày quầng + phần bo giữ tỉ lệ k
     * (đv / px ảnh), các mảnh giữa kéo cho lòng quầng ôm đúng Wi x Hi. Trả node anchor giữa, tâm = tâm lòng quầng.
     */
    function glow9(name, sw, sh, inn, rx, ry, Wi, Hi, k) {
        var n = new cc.Node(), xs = [0, inn[0] + rx, inn[1] - rx, sw], ys = [0, inn[2] + ry, inn[3] - ry, sh];
        var cw = [xs[1] * k, 0, (sw - xs[2]) * k], ch = [ys[1] * k, 0, (sh - ys[2]) * k];
        cw[1] = Math.max(1, Wi - (2 * rx) * k) ; ch[1] = Math.max(1, Hi - (2 * ry) * k);
        var ow = cw[0] + cw[1] + cw[2], oh = ch[0] + ch[1] + ch[2];
        n.setContentSize(cc.size(ow, oh));
        // anchor = tâm lòng quầng (lòng bắt đầu ở inn[0] * k từ trái, inn[2] * k từ trên)
        n.setAnchorPoint((inn[0] * k + Wi / 2) / ow, 1 - (inn[2] * k + Hi / 2) / oh);
        n.setCascadeOpacityEnabled(true);
        for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
            var rw = xs[i + 1] - xs[i], rh = ys[j + 1] - ys[j];
            if (rw <= 0 || rh <= 0) continue;
            var sp = MNArt.sprite(name);
            sp.setTextureRect(cc.rect(xs[i], ys[j], rw, rh));
            sp.setScale((cw[i] + (i === 1 ? 0.6 : 0)) / rw, (ch[j] + (j === 1 ? 0.6 : 0)) / rh);      // giữa lấn 0,3 đv: không hở vệt nối
            sp.setPosition((i ? cw[0] : 0) + (i === 2 ? cw[1] : 0) + cw[i] / 2, oh - ((j ? ch[0] : 0) + (j === 2 ? ch[1] : 0) + ch[j] / 2));
            n.addChild(sp);
        }
        return n;
    }
    var GLOW_IN = [93, 312, 94, 819], HALO_IN = [141, 868, 130, 275];
    /** Nút từ node (3 mảnh) vào hộp popup + danh sách chạm. */
    function nodeBtn(p, node, x, y, cb, z) {
        node.setPosition(x, y);
        p.box.addChild(node, z === undefined ? 8 : z);
        var b = { node: node, x: x, y: y, w: node.getContentSize().width, h: node.getContentSize().height, cb: cb, on: true, sound: 'button' };
        p.buttons.push(b);
        return b;
    }

    /**
     * CASE SOLVED theo PA1 (xem/so/so_case_solved_mockup_2pa.png, cột trái - anh chọn 01/12). Toạ độ = px tờ mockup đo bằng script
     * (manor-art/t6: khung xanh x 102..516, y 276..867), quy về đv hộp: K = 884 / 414, gốc = tâm khung (309, 571,5). Mảnh: kit t6 (con
     * dấu, ruy băng, khung chân dung, GUILTY, tấm kết luận, viên thời gian, nút xanh) + kit PA1 Codex (svkit: nút vàng, nút video tím,
     * tấm PHẦN THƯỞNG, khiên, chữ ảnh EN / VI). Lần giải đầu: tấm thưởng + nút vàng to "CLAIM x2 ▶" + nút xanh nhỏ NEXT CASE.
     * Giải lại / hướng dẫn: như cột REPLAY (không tấm thưởng, chỉ NEXT CASE to). Xem x2 xong: khiên bay vào tấm, +1 -> +2, nút vàng
     * biến mất, NEXT CASE lên chỗ nút vàng to bằng cỡ REPLAY. Không còn ALL CASES (về sảnh = nút ← / phím back).
     */
    function solved(B, o) {
        var P = B.P, T = MNText.T, mur = P.chars[P.murderer], vic = P.chars[P.victim];
        var K = 884 / 414, X = function (sx) { return (sx - 309) * K; }, Y = function (sy) { return (571.5 - sy) * K; };
        var coins = o.coins, showX2 = !!(o.first && !B.tutorial && coins > 0), reward = showX2;
        // REPLAY (cột phải tờ mockup, K riêng 884 / 301): NEXT CASE cách viên thời gian 81,5 px, rộng 250 px; đáy khung dưới nút 62 px
        // giữ chân mục 2 (mockup gc_s3_solved, 02/12): hàng 3 sao + chú thích chèn DƯỚI viên giờ, mọi món dưới dời xuống SH đv
        // (đo tờ S3 theo khung: 1 px tờ = 2,295 đv, hiệu chỉnh bằng vạch trong khung trên ảnh dựng; lần đầu SH 191 = chữ REWARD
        //  cách đáy viên giờ 232 đv như tờ, REPLAY thêm dòng "Best" SH 211 = đỉnh NEXT CASE cách đáy viên 336 đv)
        var SR = !B.tutorial && o.stars ? o.stars : null, RW = !!(o.first && coins > 0), SH = SR ? (RW ? 182.6 : 222.4) : 0;
        var YB = function (sy) { return Y(sy) - SH; };
        var KR = 884 / 301, yPill = Y(548), yNextR = yPill - 81.5 * KR - SH, wNextR = 250 * KR;
        var botY = reward ? YB(867) : yNextR - 62 * KR;
        var p = new MNUi.Pop(B, 900, 1750, { panel: false, closable: false, dim: 130 });
        p.onBack = function () { p.closeFx(function () { B.toLobby(true); }); };
        var rays = p.art('c_rays', 1600, 0, Y(400), 1);      // tia toả ra 2 bên khung như PA1
        rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        // khung xanh: c_panel kéo dọc phần thân (giữ 2 đầu bo + đường chỉ) cho cao như PA1
        var topY = Y(276), pan = slice3('c_panel', 884, topY - botY, 100, true, 109);
        p.add(pan, 0, (topY + botY) / 2, 2);
        // quầng vàng mép khung như PA1: dày ~22 px PA1 (k = 22 K / 93 px ảnh), mờ vừa
        // đáy quầng dừng 120 đv trên đáy khung: góc dưới khung có hoa văn lõm, quầng góc nằm khuất sau khung, chỉ còn quầng 2 bên
        var GK = 22 * K / 93, glw = p.add(glow9('c_sv_glow', 403, 921, GLOW_IN, 50, 50, 884, topY - botY - 120, GK), 0, (topY + botY + 120) / 2, 1);
        glw.setOpacity(170);
        var rib = p.art('c_rib', 445.5 * K, X(308.5), Y(291.5), 9);      // ruy băng PA1 (Codex 01/12, đuôi rủ nhọn như PA1): tỉ lệ + tâm khớp mẫu có mặt nạ trên tờ PA1
        var big = p.art(MNArt.square(mur), 157 * K * 0.848, X(303.5), Y(371.5) - 10.5, 4);
        var frame = p.art('c_pframe', 157 * K, X(303.5), Y(371.5), 5);
        var gu = p.art('c_guilty', 117 * K, X(410.5), Y(418), 7);
        gu.setRotation(-8);
        p.add(slice3('c_plaque', 355 * K, 85.3 * K, 90), X(309.5), Y(482.5), 4);
        // câu kết luận PA1: cả câu navy đậm, 2 dòng giữa tấm
        // PA1: cả câu navy đậm đều; tên người nối bằng khoảng trắng không ngắt (không tách "Lord / Victor" ra 2 dòng)
        var nb = function (n) { return String(n).replace(/ /g, ' '); };
        var t1 = MNArt.label(MNText.fmt(T.verdict, nb(mur.name), nb(vic.name)).replace(/\*/g, ''), 64, C.navy, { font: 'black', w: 700 });
        MNArt.fit(t1, 330 * K, 72 * K);
        p.add(t1, X(309.5), Y(479), 6);
        var tpill = p.add(slice3('c_pill_time', 237 * K, 39.9 * K, 100), X(308.5), yPill, 4);
        var st = p.text(MNText.fmt(T.solvedIn, MNText.clock(B.sec)), 58, X(309.5), Y(546), C.cream, { font: 'round', outline: C.shadow });
        MNArt.fit(st, 185 * K, 36 * K);      // chữ chừa lề ~25 px mỗi bên viên như PA1 (giờ dài 15:27 vẫn trong viên)
        var starN = [];
        if (SR) {
            // đáy viên giờ -> đỉnh phần vàng sao 18,4 đv, sao rộng 160 đv (tâm -75,2 dưới đáy viên), chú thích cao chữ hoa 32 đv tâm
            // -160,6; tâm ngang theo tờ: -219 / +1 / +231 đv. REPLAY: dòng "Best: N stars" tâm -262 (rộng 287 đv)
            // tờ S3 vẽ 2 màn khác tỉ lệ (REPLAY to hơn ~10 %): mỗi trạng thái 1 bộ số đo riêng theo màn của nó (đo máy v92, do_s3.py)
            var Q = RW ? { w: 160, y: 69.2, c: 155.6, cw: 244 } : { w: 171.3, y: 92.9, c: 179, cw: 252.5 };
            var pB = yPill - 39.9 * K / 2, yS = pB - Q.y, yC = pB - Q.c, DXS = [-215.5, 3, 232], CAP = [T.stSolved, T.stNoHint, T.stNoWrong];
            var got = [true, SR.h === 0, SR.w === 0], SW = cc.color(253, 249, 238);      // chữ tờ S3: Merriweather Black trắng ngà + viền tối
            var caps = [], ck = 1;
            for (var si = 0; si < 3; si++) {
                var sp = p.art(got[si] ? 'c_star' : 'c_star_e', Q.w, DXS[si], yS, 5);
                starN.push(sp);
                var cp = MNArt.label(CAP[si], 46, SW, { font: 'black', outline: C.shadow });
                caps.push(cp);
            }
            // cỡ chữ: "No mistakes" rộng 235 đv như tờ (cùng hệ số cho 3 chữ); VI dài hơn thì co để 2 chữ cạnh nhau cách >= 18 đv
            ck = Q.cw / Math.max(1, MNArt.w(caps[2]));
            for (si = 0; si < 2; si++) ck = Math.min(ck, (DXS[si + 1] - DXS[si] - 18) * 2 / Math.max(1, MNArt.w(caps[si]) + MNArt.w(caps[si + 1])));
            for (si = 0; si < 3; si++) { caps[si].setScale(caps[si].getScale() * ck); p.add(caps[si], DXS[si], yC, 6); starN.push(caps[si]); }
            if (!RW) {
                var be = MNArt.label(MNText.fmt(T.stBest, SR.best), 50, SW, { font: 'black', outline: C.shadow });
                be.setScale(be.getScale() * Math.min(312.7 / Math.max(1, MNArt.w(be)), 2));
                p.add(be, 0, pB - 273, 6);
                starN.push(be);
            }
        }
        MNSave.addShields(coins);
        var rwN = [], cl = null, plate = null, shd = null, bx = null;
        if (reward) {
            plate = p.art('c_sv_reward', 311 * K, X(311.5), YB(635), 4, 120.8 * K);
            var rt = new cc.Node();
            rt.setContentSize(cc.size(10, 10)); rt._bs = [1, 1];
            p.add(rt, X(310), YB(596.5), 5);
            txImg(rt, 'c_tx_reward', 19 * K, 0.5 * K, 0, 260 * K);
            rwN.push(p.art('c_sv_divider', 198 * K, X(310), YB(611), 5));      // đường hoa văn dưới chữ REWARD (cắt từ PA1)
            shd = p.art('c_sv_shield', 55 * K * 234 / 226, X(273), YB(638.5), 5);
            cl = MNArt.label('+' + coins, 100, C.navy, { font: 'black' });      // không đếm từ +0 (điều phối 02/12: "+0" mời x2 = lỗi)
            MNArt.fit(cl, 80 * K, 64 * K);
            p.add(cl, X(340.5), YB(641.5), 6);
            rwN = rwN.concat([plate, rt, shd, cl]);
        }
        // NEXT CASE xanh: nhỏ dưới nút vàng (PA1) / to như REPLAY
        var nW = reward ? 243.5 * K : wNextR, nH = nW * 47.5 / 243.5, nY = reward ? YB(824) : yNextR;
        var nn = slice3('c_btn_next', nW, nH, 150);
        var bn = nodeBtn(p, nn, X(308), nY, function () { p.closeFx(function () { B.nextCase(); }); });
        bn.txt = txImg(nn, 'c_tx_nextc', 25 * K * nW / (243.5 * K), (312.5 - 308) * K * nW / (243.5 * K), 1.5 * K * nW / (243.5 * K), nW * 0.76);
        if (showX2) {
            var gn = slice3('c_sv_btn_gold', 402 * K, 83 * K, 125);
            bx = nodeBtn(p, gn, X(309), YB(742.5), function () {
                if (bx.used) return;
                MNAds.rewarded('x2', function (got) {
                    if (!got) { toast(B, T.noVideo); return; }
                    bx.used = true;
                    bx.on = false;
                    MNSave.addShields(coins);
                    // nút vàng thu mất; NEXT CASE lên chỗ nút vàng, to bằng cỡ REPLAY
                    gn.stopAllActions();
                    gn.runAction(cc.sequence(cc.scaleTo(0.2, 0.01).easing(cc.easeBackIn()), cc.callFunc(function () { gn.setVisible(false); })));
                    halo.stopAllActions();
                    halo.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.2, 0.01), cc.fadeOut(0.2)), cc.callFunc(function () { halo.setVisible(false); })));
                    nn.stopAllActions();
                    var ks = wNextR / nW;
                    nn.runAction(cc.spawn(cc.moveTo(0.25, cc.p(X(308), YB(742.5))).easing(cc.easeSineOut()), cc.scaleTo(0.25, ks).easing(cc.easeBackOut())));
                    nn._bs = [ks, ks];
                    bn.x = X(308); bn.y = YB(742.5); bn.w = wNextR; bn.h = nH * ks;
                    // khung thu đáy lên dưới VỤ TIẾP theo tỉ lệ cột REPLAY (tâm nút -> đáy 62 px REPLAY), đổi khung mờ chéo 0,2 s
                    var bot2 = YB(742.5) - 62 * KR, pan2 = slice3('c_panel', 884, topY - bot2, 100, true, 109);
                    p.add(pan2, 0, (topY + bot2) / 2, 2);
                    pan2.setOpacity(0);
                    pan2.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeIn(0.2)));
                    pan.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.2), cc.callFunc(function () { pan.setVisible(false); })));
                    var glw2 = p.add(glow9('c_sv_glow', 403, 921, GLOW_IN, 50, 50, 884, topY - bot2 - 120, GK), 0, (topY + bot2 + 120) / 2, 1);
                    glw2.setOpacity(0);
                    glw2.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.2, 170)));
                    glw.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.2), cc.callFunc(function () { glw.setVisible(false); })));
                    // khiên bay từ nút vào tấm thưởng, số đếm +1 -> +2
                    for (var k = 0; k < 3; k++) {
                        var sh = MNArt.sprite('c_sv_shield', 70);
                        sh.setPosition(X(309) - 100 + k * 100, YB(742.5));
                        sh.setOpacity(0);
                        p.box.addChild(sh, 12);
                        sh.runAction(cc.sequence(cc.delayTime(k * 0.07), cc.fadeIn(0.05),
                            cc.spawn(cc.moveTo(0.25, cc.p(X(274), YB(640))).easing(cc.easeSineIn()), cc.scaleTo(0.25, sh.getScale() * 0.8)),
                            cc.removeSelf()));
                    }
                    MNUi.Fx.countUp(p.layer, cl, coins, coins * 2, 0.3, function (v) { return '+' + v; }, 0.35);
                    p.layer.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { MNSound.play('coin'); MNUi.Fx.squash(shd); })));
                    MNUi.Fx.sparkle(p.box, X(311.5), YB(633.5), 260, 8, 30, 0.35);
                    if (B.onX2) B.onX2();
                });
            });
            bx.txt = txImg(gn, 'c_tx_claim', 40 * K, (290.5 - 309) * K, 2.5 * K, 270 * K);
            // quầng vàng mềm quanh nút (c_sv_halo, Codex theo PA1): lòng viên ôm đúng viền ngoài nút; nằm dưới nút + dưới NEXT CASE
            // (z 7), thở cùng nhịp nút, mất cùng nút sau x2
            // tỉ lệ đều (k = bán kính đầu nút / 72 px) để lòng quầng tròn ôm đúng 2 đầu nút, không hở khe; quầng dày hơn PA1 nên mờ bớt
            var halo = p.add(glow9('c_sv_halo', 1005, 415, HALO_IN, 72, 72, 402 * K, 83 * K, 41.5 * K / 72), X(309), YB(742.5), 7);
            halo.setOpacity(160);
            var vd = MNArt.sprite('c_sv_video', 54 * K * 238 / 230);
            vd.setPosition(gn.getContentSize().width / 2 + (451 - 309) * K, gn.getContentSize().height / 2);
            gn.addChild(vd, 4);
            // 4 sao lấp lánh ở 4 góc nút (vị trí đo trên PA1), nhấp nháy lệch nhịp
            var stars = [[142, 700, 30], [465, 697, 34], [144, 782, 28], [480, 785, 32]];
            for (var si = 0; si < stars.length; si++) {
                var sp = MNArt.sprite('sparkle', stars[si][2] * K);
                sp.setPosition(gn.getContentSize().width / 2 + (stars[si][0] - 309) * K, gn.getContentSize().height / 2 + (742.5 - stars[si][1]) * K);
                gn.addChild(sp, 5);
                var s1 = sp.getScale();
                sp.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.2 + si * 0.35), cc.spawn(cc.scaleTo(0.25, s1 * 0.45), cc.fadeTo(0.25, 120)),
                    cc.spawn(cc.scaleTo(0.25, s1), cc.fadeTo(0.25, 255)), cc.delayTime(0.9 - si * 0.2))));
            }
        }
        // con dấu đỏ + dấu ? vàng (PA1: trái 154 / 204, phải 466 / 206, trái dưới 86 / 460) + pháo giấy
        var stamp = p.art('c_stamp', 318 * K, X(325), Y(122), 10);
        var q1 = p.art('c_qmark1', 34 * K, X(154), Y(204), 3), q2 = p.art('c_qmark2', 36 * K, X(466), Y(206), 3), q3 = p.art('c_qmark1', 28 * K, X(86), Y(460), 1);
        q3.setRotation(-12);
        p.place(Y(122) + MNArt.h(stamp) / 2, botY);
        p.open();
        // hiện lần lượt (mỗi nhịp <= 0,25 s): con dấu, ruy băng, chân dung, GUILTY, chữ, tấm thưởng đếm, nút
        stamp.setOpacity(0);
        stamp.setScale(stamp.getScale() * 1.8);
        var s0 = stamp.getScale() / 1.8;
        // điều phối 02/12: KHÔNG khung hình nào thấy khung rỗng - ruy băng, chân dung, câu, giờ, tấm thưởng, nút có mặt từ khung
        // đầu (bung 0,8 -> 1 cùng khung); chỉ con dấu GUILTY / CASE SOLVED + dấu ? đóng sau (trang trí, khung đã đủ nội dung)
        stamp.runAction(cc.sequence(cc.delayTime(0.04), cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.2, s0).easing(cc.easeBackOut()))));
        var ry = rib.getPositionY();
        rib.setPositionY(ry + 40);
        rib.runAction(cc.moveTo(0.3, cc.p(rib.getPositionX(), ry)).easing(cc.easeBackOut()));
        var core = [big, frame, t1, st].concat(rwN, starN);
        var ru = !B.tutorial && B.progRes && B.progRes.rankUp;
        if (ru) p.layer.runAction(cc.sequence(cc.delayTime(1.8), cc.callFunc(function () { if (!p.closed) MNBook.rankUp(B, ru); })));
        var eo = !B.tutorial && B.progRes && B.progRes.evOrn;      // S6: đồ trang trí sự kiện (sau LÊN HẠNG nếu có)
        if (eo) p.layer.runAction(cc.sequence(cc.delayTime(ru ? 1.9 : 1.8), cc.callFunc(function () { if (!p.closed) MNEvent.reward(B, B.progRes); })));
        for (var r = 0; r < core.length; r++) MNUi.Fx.popIn(core[r], 0, undefined, 0.8);
        MNUi.Fx.popIn(gu, 0.22, undefined, 2.2);
        if (SR) for (var sj = 0; sj < 3; sj++) (function (n, k, on) {
            if (!on) return;
            var s0 = n.getScale();
            n.runAction(cc.sequence(cc.delayTime(0.25 + k * 0.14), cc.callFunc(function () { MNSound.play('coin', 1.2 + 0.15 * k); }),
                cc.scaleTo(0.09, s0 * 1.35).easing(cc.easeSineOut()), cc.scaleTo(0.16, s0).easing(cc.easeBackOut())));
        })(starN[sj], sj, sj === 0 || (sj === 1 ? SR.h === 0 : SR.w === 0));
        MNUi.Fx.popIn(q1, 0.16); MNUi.Fx.popIn(q2, 0.19); MNUi.Fx.popIn(q3, 0.22);
        MNUi.Fx.bob(q1, 14, 2.2, 1.0); MNUi.Fx.bob(q2, 12, 2.6, 1.1); MNUi.Fx.bob(q3, 10, 2.4, 1.2);
        if (cl) {      // số thưởng nảy (không đếm từ 0)
            var ck = cl.getScale();
            cl.runAction(cc.sequence(cc.delayTime(0.4), cc.scaleTo(0.1, ck * 1.3).easing(cc.easeSineOut()), cc.scaleTo(0.18, ck).easing(cc.easeBackOut())));
        }
        if (bx) {
            // nút vàng nổi nhất: bung, thở, lấp lánh định kỳ
            MNUi.Fx.popIn(bx.node, 0, undefined, 0.8);
            MNUi.Fx.breathe(bx.node, 0.045, 1.2, 1.2);
            MNUi.Fx.popIn(halo, 0, undefined, 0.8);
            MNUi.Fx.breathe(halo, 0.045, 1.2, 1.2);
            p.layer.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.6), cc.callFunc(function () {
                if (!bx.used && bx.node.isVisible()) MNUi.Fx.sparkle(p.box, X(309), YB(742.5), 380, 5, 20, 0.5);
            }))));
            MNUi.Fx.popIn(bn.node, 0, undefined, 0.8);
        } else {
            MNUi.Fx.popIn(bn.node, 0, undefined, 0.8);
            MNUi.Fx.breathe(bn.node, 0.04, 1.4, 1.2);
        }
        p.x2 = bx;
        p.core = core.concat([bn.node], bx ? [bx.node] : []);      // harness: có mặt ngay khung đầu
        p.next = bn;
        p.timeTx = [st, tpill];
        MNUi.Fx.sparkle(p.box, 0, Y(371.5), 220, 10, 8, 0.4);
        var cf = [[X(92), Y(240), 300], [X(528), Y(250), 280], [X(70), Y(560), 220], [X(540), Y(520), 240]];
        for (var i = 0; i < cf.length; i++) {
            var c = p.art('c_confetti', cf[i][2], cf[i][0], cf[i][1], 1);
            c.setOpacity(0);
            c.setRotation(i * 37);
            // pháo giấy bay mãi quanh khung như PA1 (rơi chậm, mờ dần, về chỗ cũ rơi lại), lệch nhịp từng chùm
            (function (c, x0, y0, d) {
                c.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () { c.setPosition(x0, y0); c.setOpacity(0); }), cc.delayTime(d),
                    cc.fadeIn(0.25), cc.spawn(cc.moveBy(2.8, cc.p(0, -140)), cc.rotateBy(2.8, 25)), cc.fadeOut(0.5))));
            })(c, cf[i][0], cf[i][1], 0.2 + i * 0.12);
        }
        p.layer.runAction(cc.sequence(cc.delayTime(0.45), cc.callFunc(function () { if (coins) MNSound.play('coin'); })));
        return p;
    }

    // ---------------------------------------------------------------- NOT QUITE (kit t6, cùng kiểu CASE SOLVED)
    /** Chữ ẢNH (anh 01/12, như khay): EN cắt thẳng từ mockup (cut_tx.py), VI Codex vẽ cùng kiểu; [hàng trên, hàng dưới] thân chữ
     *  (bỏ dấu) trong ảnh để 2 thứ tiếng cao thân bằng nhau. capH = cao thân chữ EN (px mockup), (dx, dy) = tâm thân so với tâm nút. */
    var TXCAP = { c_tx_nq: [10, 95], c_tx_nq_vi: [40, 157], c_tx_keep: [4, 45], c_tx_keep_vi: [44, 138], c_tx_hint: [4, 38], c_tx_hint_vi: [30, 109],
                  c_tx_htp: [4, 67], c_tx_htp_vi: [45, 180], c_tx_back: [5, 56], c_tx_back_vi: [6, 93], c_tx_next: [4, 55], c_tx_next_vi: [45, 137],
                  c_tx_start: [6, 101], c_tx_start_vi: [49, 142],
                  c_tx_claim: [4, 44], c_tx_claim_vi: [12, 51], c_tx_nextc: [3, 28], c_tx_nextc_vi: [18, 47], c_tx_reward: [4, 23], c_tx_reward_vi: [17, 45] };
    function txImg(par, name, capH, dx, dy, maxW) {
        var key = MNText.lang() === 'vi' ? name + '_vi' : name;
        var sp = MNArt.sprite(name), cs = sp.getContentSize(), cap = TXCAP[key] || [0, cs.height];
        var k = Math.min(capH / (cap[1] - cap[0]), maxW / cs.width);
        var ns = par._bs || [1, 1], pcs = par.getContentSize();
        sp.setScale(k / ns[0], k / ns[1]);
        sp.setPosition(pcs.width / 2 + dx / ns[0], pcs.height / 2 + (dy + ((cap[0] + cap[1]) / 2 - cs.height / 2) * k) / ns[1]);
        par.addChild(sp, 3);
        return sp;
    }

    /**
     * NOT QUITE theo mockup s5c (meas/s5c_wrong_1080.png, 1080 x 1920 - anh 01/12 "ghép lại GIỐNG HỆT s5c"): kit Codex tách lớp từ
     * s5c (c_nq_*: khung giấy kem viền vàng có hoa văn, ruy băng đỏ rượu, vòng vàng chân dung, bảng tên, nút xanh / vàng, icon
     * video). Toạ độ = px s5c đo bằng script (quét viền vàng / mặt nạ màu / khớp mảnh: manor-art/t6), gốc hộp = (540, 590)
     * = tâm khối Hale..đáy khung. Chân dung tròn = ảnh vuông b_p_* cắt khuôn tròn (ClippingNode drawPoly 40 cạnh, không drawDot).
     */
    function wrong(B, ok, res) {
        var P = B.P, T = MNText.T, YC = 590, n = P.chars.length;
        var X = function (mx) { return mx - 540; }, Y = function (my) { return YC - my; };
        var p = new MNUi.Pop(B, 1040, 1060, { panel: false, dim: 150 });
        var pw = p.art('c_nq_panel', 1069.8, X(539.6), Y(694.5), 1, 896.8);
        var hale = p.art('hale_peek', 440, X(540), Y(261), 2);
        var rib = new cc.Node();
        rib.setCascadeOpacityEnabled(true);
        rib.addChild(MNArt.sprite('c_nq_rib', 853), 0);
        txImg(rib, 'c_tx_nq', 85, 2.5, 1, 600);
        p.add(rib, X(537), Y(443.5), 9);
        // s5c: cả câu đậm (Merriweather Black) navy, 2 dòng căn giữa
        var t = MNArt.label(MNText.fmt(T.wrongSub, ok, n).replace(/\*/g, ''), 50.5, cc.color(12, 18, 44), { font: 'black', w: 740 });
        MNArt.fit(t, 860, 122);
        p.add(t, X(540), Y(587), 5);
        var row = new cc.Node();
        row.setCascadeOpacityEnabled(true);
        p.box.addChild(row, 5);
        var pitch = Math.min(163.2, 980 / n), groups = [];
        for (var i = 0; i < n; i++) {
            var x = X(540) + (i - (n - 1) / 2) * pitch, ch = P.chars[i], k = pitch / 163.2, py = Y(742), g = [];
            var cn = new cc.Node();
            var po = MNArt.sprite(MNArt.square(ch), 140 * k);
            var clip = null;
            if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
                var st = new cc.DrawNode(), pts = [], R = 66 * k;
                for (var a = 0; a < 40; a++) pts.push(cc.p(Math.cos(a / 40 * Math.PI * 2) * R, Math.sin(a / 40 * Math.PI * 2) * R));
                st.drawPoly(pts, cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
                clip = new cc.ClippingNode(st);
                clip._clipCircle = [0, 0, R];
                clip.addChild(po);
                clip.setPosition(x, py);
                row.addChild(clip, 1);
            } else { po.setPosition(x, py); row.addChild(po, 1); }
            var ring = MNArt.sprite('c_nq_ring', 171.6 * k);
            ring.setPosition(x, py);
            row.addChild(ring, 2);
            // nhãn chữ s5c: đĩa kem viền vàng (c_nq_tag ghép từ kit), chữ đen
            var tg = new cc.Node();
            tg.setCascadeOpacityEnabled(true);
            tg.addChild(MNArt.sprite('c_nq_tag', 58 * k), 0);
            var tl = MNArt.label(ch.L, Math.round(44 * k), cc.color(12, 14, 24), { font: 'black' });
            tl.setPosition(0, 1);
            tg.addChild(tl, 1);
            tg.setPosition(x + 1.5 * k, Y(742 + 90 * k));
            row.addChild(tg, 3);
            var pl = MNArt.sprite('c_nq_plate', 150 * k);
            pl.setPosition(x + 2 * k, Y(742 + 145 * k));
            row.addChild(pl, 2);
            var nm = MNText.who(ch.name), sp1 = nm.lastIndexOf(' '), str = sp1 > 0 && nm.length > 8 ? nm.slice(0, sp1) + '\n' + nm.slice(sp1 + 1) : nm;
            var nl = MNArt.label(str, 29, cc.color(12, 18, 44), { font: 'black' });
            MNArt.fit(nl, 128 * k, 56);
            nl.setPosition(x + 2 * k, Y(742 + 145 * k));
            row.addChild(nl, 3);
            g.push(clip || po, ring, tg, pl, nl);
            if (res && res[i] !== undefined) {
                var mk = MNArt.sprite(res[i] ? 'c_tick' : 'c_cross', 54 * k);
                mk.setPosition(x + 53.5 * k, Y(742 + 53 * k));
                row.addChild(mk, 4);
                g.push(mk);
            }
            groups.push(g);
        }
        var bk = p.button('c_nq_btn_g', 476, X(297), Y(1004), '', function () { p.closeFx(); }, { h: 140.8 });
        txImg(bk.node, 'c_tx_keep', 41, 4.5, 4.5, 380);
        var ad = !B.tutorial && B.hintsLeft && B.hintsLeft() <= 0 && !MNSave.get().cheat.hint;
        var bh = p.button('c_nq_btn_y', 495.6, X(788.5), Y(1011.5), '', function () { p.closeFx(function () { B.useHint(); }); },
            { h: 140.8, icon: 'b_bulb2', iconW: 104, iconX: 613 - 788.5, iconY: -4 });
        txImg(bh.node, 'c_tx_hint', 34, ad ? -16 : 20, 10.5, ad ? 245 : 300);
        if (ad) {
            var vd = MNArt.sprite('c_nq_video', 80);
            var ncs = bh.node.getContentSize(), ns = bh.node._bs;
            vd.setScale(vd.getScaleX() / ns[0], vd.getScaleY() / ns[1]);
            vd.setPosition(ncs.width / 2 + (952 - 788.5) / ns[0], ncs.height / 2 + 9 / ns[1]);
            bh.node.addChild(vd, 4);
        }
        p.place(Y(60), Y(1114));
        p.open();
        MNUi.Fx.slideIn(hale, 0.1, 0, -160);
        MNUi.Fx.dropIn(rib, 0.05, 200);
        MNUi.Fx.popIn(t, 0.3);
        revealRow(groups, 0.4);
        MNUi.Fx.popIn(bk.node, 0.9); MNUi.Fx.popIn(bh.node, 1.0);
        MNUi.Fx.breathe(bh.node, 0.035, 1.4, 1.4);
        return p;
    }

    // ---------------------------------------------------------------- dải gợi ý (không chặn bàn; chạm bất kỳ là tắt)
    /**
     * Dải giấy kem mảnh Codex (hint_strip 1431 x 205: bóng đèn + vạch vàng chiếm 23 % trái) đặt ở chỗ KHÔNG che thông tin:
     *   1) thế chỗ ruy băng SUSPECTS (giữa khung bàn và hàng thẻ) khi dải rộng >= 900 vẫn vừa khe;
     *   2) không thì nằm trên khay công cụ (khay chỉ có nút; chạm đâu cũng tắt dải và chạm vẫn tác dụng).
     * Không tối màn. cols = màu các đoạn đậm (tên người theo màu người), info.who = người được nhắc (thẻ không bị che).
     */
    var STRIP_AR = 1431 / 205;
    function hintCard(B, text, cols, info) {
        hideHint(B);
        var n = new cc.Node(), bd = B.band, w = 1040, cy, inBand = false;
        n.setCascadeOpacityEnabled(true);
        if (bd && bd.hi - bd.lo > 0) {
            var wb = Math.min(1040, (bd.hi - bd.lo + 8) * STRIP_AR);
            if (wb >= 900) { w = wb; cy = (bd.hi + bd.lo) / 2; inBand = true; }
        }
        if (!inBand) cy = B.toolY + 3;
        var h = w / STRIP_AR;
        n.setPosition(B.OX + 540, cy);
        B.st.addChild(n, 900);
        n.addChild(MNArt.sprite('hint_strip', w), 0);
        // chữ: từ 25,5 % tới 96 % bề rộng, cao <= 70 % dải; cỡ 30 lùi tới 20 cho vừa (tối đa 3 dòng)
        var tx0 = -w / 2 + w * 0.255, tw = w * 0.705, th = h * 0.7, fs = 30, lb;
        for (;;) {
            lb = MNArt.rich(text, fs, C.navy, tw / 1, 1.12, { keep: true, cols: cols || [] });
            if (lb.getContentSize().height <= th || fs <= 20) break;
            fs -= 1;
        }
        MNArt.fit(lb, tw, th);
        lb.setAnchorPoint(0, 0.5);
        lb.setPosition(tx0, 0);
        n.addChild(lb, 1);
        if (inBand && B.ribN) for (var i = 0; i < B.ribN.length; i++) B.ribN[i].setVisible(false);
        MNUi.Fx.popIn(n, 0, 1, 0.8);
        n.runAction(cc.sequence(cc.delayTime(9), cc.callFunc(function () { hideHint(B); })));
        n._rect = { x0: B.OX + 540 - w / 2, x1: B.OX + 540 + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
        n._fs = fs * lb.getScaleX();
        n._inBand = inBand;
        n._info = info || {};
        n._text = text;
        B._hintOv = n;
        return n;
    }

    /** Tắt dải gợi ý; trả true nếu (x, y) nằm trên dải (để lượt chạm đó chỉ tắt dải). */
    function hideHint(B, x, y) {
        var n = B._hintOv, hit = false;
        B._hintOv = null;
        if (n && n._rect && x !== undefined) hit = x >= n._rect.x0 && x <= n._rect.x1 && y >= n._rect.y0 && y <= n._rect.y1;
        if (n && n.getParent()) n.removeFromParent(true);
        if (B.ribN) for (var i = 0; i < B.ribN.length; i++) B.ribN[i].setVisible(true);
        return hit;
    }

    /** Dải nhắc nhỏ trên bàn (ô bị loại, anh 01/12): giấy hint_strip ở dải giữa bàn và thẻ, chữ rich, tự mờ sau ~2 s. */
    function nudge(B, text) {
        // node tự gỡ (removeSelf) bị nhả trên JSB -> gọi getParent trên nó ném "Invalid Native Object": đánh dấu _gone trước khi gỡ
        if (B._nudge && !B._nudge._gone) { B._nudge._gone = true; B._nudge.removeFromParent(true); }
        var bd = B.band, w = 860, cy = bd && bd.hi - bd.lo > 30 ? (bd.hi + bd.lo) / 2 : B.toolY + 3;
        if (bd && bd.hi - bd.lo > 0) w = Math.min(960, Math.max(700, (bd.hi - bd.lo + 8) * STRIP_AR));
        var n = new cc.Node();
        n.setPosition(B.OX + 540, cy);
        B.st.addChild(n, 905);
        var bgS = MNArt.sprite('hint_strip', w), h = w / STRIP_AR;
        n.addChild(bgS, 0);
        var cols = [];
        var m = text.match(/\*([^*]+)\*/g) || [];
        for (var i = 0; i < m.length; i++) {
            var nm = m[i].slice(1, -1), col = null;
            for (var k = 0; k < B.N; k++) if (MNText.who(B.P.chars[k].name) === nm) col = MNArt.whoCol(B.P.chars[k].L);
            cols.push(col);
        }
        var lb = MNArt.rich(text, 32, C.navy, w * 0.84, 1.2, { cols: cols, keep: true });
        MNArt.fit(lb, w * 0.86, h * 0.7);
        n.addChild(lb, 1);
        B._nudge = n;
        var parts = [bgS].concat(lb.getChildren());
        for (i = 0; i < parts.length; i++) parts[i].runAction(cc.sequence(cc.delayTime(1.9), cc.fadeOut(0.3)));    // không trông cascade
        n.setScale(0.85);
        n.runAction(cc.sequence(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()), cc.delayTime(2.1), cc.callFunc(function () { n._gone = true; }), cc.removeSelf()));
    }

    // ---------------------------------------------------------------- chữ báo nhanh
    function toast(owner, text) {
        if (owner._toast && !owner._toast._gone) { owner._toast._gone = true; owner._toast.removeFromParent(true); }
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setPosition(owner.W / 2, owner.H * 0.52);
        owner.st.addChild(n, 2000);
        var lb = MNArt.label(text, 36, C.cream, { font: 'bold', w: 760 });
        var bg = MNArt.sprite('btn_dark', Math.min(900, lb.getContentSize().width + 120), Math.max(110, lb.getContentSize().height + 60));
        n.addChild(bg, 0);
        n.addChild(lb, 1);
        owner._toast = n;
        MNUi.Fx.popIn(n, 0, 1, 0.7);
        n.runAction(cc.sequence(cc.delayTime(1.7), cc.fadeOut(0.3), cc.callFunc(function () { n._gone = true; }), cc.removeSelf()));
    }

    // ---------------------------------------------------------------- cài đặt
    /**
     * Cài đặt (anh 01/12 "ghép GIỐNG HỆT mockup"; sau đó "bỏ CLOSE xanh, X đỏ tròn ở góc"): mockup v2 Codex
     * xem/so/so_cai_dat_mockup_codex_v2.png (1024 x 1536). Kit Codex tách lớp từ mockup (c_set_*, khung c_set_panel, ruy băng
     * c_rib_set2 + bản VI), nút đóng = c_cross (kit t6). Toạ độ ĐO bằng script (manor-art/t6/match_kit.py khớp mảnh đa tỉ lệ +
     * quét viền vàng), K = 1080 / 1024, gốc = tâm THỊ GIÁC (đỉnh ruy băng 183 .. đáy khung 1208 px mockup) -> popup căn giữa màn.
     * Sảnh không có hàng Tự gạch X: bỏ hàng 3, khung ngắn 1 bước hàng, nút kéo lên theo. Chạm ngoài khung = đóng.
     */
    var SETP = [859, 765, 928, -2];      // khung c_set_panel (ảnh đủ): rộng, tâm y, cao, lệch x - px mockup (viền thấy: 100-920, 353-1208)
    function settings(owner, inBoard) {
        var T = MNText.T, S = MNSave.get().set, K = 1080 / 1024, YC = 695.5;
        var keys = ['sound', 'music'], names = [T.sound, T.music], icons = ['c_set_ic_sound', 'c_set_ic_music'];
        if (inBoard) { keys.push('autoX'); names.push(T.autoX); icons.push('c_set_ic_x'); }
        var M = function (mx) { return (mx - 512) * K; };                  // x mockup -> x hộp
        var STEP = 180 * K, cut = inBoard ? 0 : STEP, top = cut / 2;       // sảnh: khung ngắn 1 hàng, giữ cân giữa
        var N = function (my) { return (YC - my) * K - top; };             // phần trên (ruy băng, các hàng)
        var NB = function (my) { return (YC - my) * K + cut - top; };      // phần dưới các hàng (nút, đáy khung) kéo lên theo
        var H = (1208 - 183) * K - cut;
        var p = new MNUi.Pop(owner, 900, H + 40, { panel: false });
        // khung: đỉnh theo phần trên, đáy theo phần dưới
        var pTop = N(SETP[1] - SETP[2] / 2), pBot = NB(SETP[1] + SETP[2] / 2);
        p.art('c_set_panel', SETP[0] * K, M(512 + SETP[3]), (pTop + pBot) / 2, 1, pTop - pBot);
        p.art('c_rib_set2', 737 * K, M(509.5), N(305.5), 9);
        var RY = [513, 691, 872], IY = [515.5, 694.5, 876.5];
        for (var i = 0; i < keys.length; i++) {
            (function (k, name, ic, ry, iy, ri) {
                p.art('c_set_row', 706 * K, M(512), N(ry), 3);
                p.art(ic, 127 * K, M(264), N(iy), 5);
                p.art('c_set_div', 25 * 0.38 * K, M(348.5), N(iy), 5, 186 * 0.38 * K);
                // chữ hàng: Merriweather Black + nét dày 1 (mực mockup nhiều hơn font ~30 %), màu mực mockup đo trên ảnh;
                // cỡ theo bề ngang chữ từng hàng trên mockup (Sound 176 / Music 177 / Auto X 203 px); VI 60
                var fz = MNText.lang() === 'vi' ? 60 : [57.7, 59.3, 63][ri];
                var lb = MNArt.label(name, fz, cc.color(4, 8, 28), { font: 'black', thick: 1.05 });
                lb.setAnchorPoint(0, 0.5);
                MNArt.fit(lb, (M(722.5) - 214 / 2) - M(375) - 16, 0);
                p.add(lb, M(375), N(iy - 4), 6);
                var b = p.button(S[k] ? 'c_set_sw_on' : 'c_set_sw_off', 203 * K, M(722.5), N(iy), '', null, { sound: 'select' });
                b.cb = function () {
                    S[k] = !S[k];
                    MNSave.flush();
                    var nb = MNArt.sprite(S[k] ? 'c_set_sw_on' : 'c_set_sw_off', 203 * K);
                    nb.setPosition(b.x, b.y);
                    p.box.addChild(nb, 8);
                    b.node.removeFromParent(true);
                    b.node = nb;
                    nb._bs = [nb.getScaleX(), nb.getScaleY()];
                    if (k === 'music') MNSound.music(S.music, inBoard ? 'game' : 'lobby');
                    if (k === 'autoX' && owner.refresh) owner.refresh();
                };
            })(keys[i], names[i], icons[i], RY[i], IY[i], i);
        }
        p.button('c_set_btn', 638 * K, M(501), NB(1071.5), T.howToBtn, function () { p.closeFx(function () { tutorial(owner, null); }); },
            { size: 64, font: 'round', textW: 470 * K, outline: cc.color(20, 70, 30) });
        // X đỏ tròn góc trên phải (đè nửa ra ngoài viền), vùng chạm >= 48 dp: ảnh 134 đơn vị + đệm
        var bx = p.button('c_cross', 127 * K, M(896.5), N(410.5), '', function () { p.closeFx(); }, { sound: 'button', z: 12 });
        bx.w = Math.max(bx.w, 150); bx.h = Math.max(bx.h, 150);
        var half = SETP[0] * K / 2, down = null;
        p.onTouch = function (phase, x, y) {
            var out = Math.abs(x - M(512)) > half || y > N(183) || y < pBot;
            if (phase === 'began') { down = out; return out; }
            if (down && phase === 'ended' && out) { down = null; p.closeFx(); return true; }
            return !!down;
        };
        p.open();
        return p;
    }

    /** Bẻ dòng tham lam theo bề ngang thật của nhãn (cùng font / cỡ). */
    function ruleLines(str, fz, maxW) {
        var words = str.split(' '), out = [], cur = '';
        for (var i = 0; i < words.length; i++) {
            var t = cur ? cur + ' ' + words[i] : words[i];
            if (cur && MNArt.label(t, fz, C.navy, { font: 'black' }).getContentSize().width > maxW) { out.push(cur); cur = words[i]; }
            else cur = t;
        }
        if (cur) out.push(cur);
        return out;
    }

    // ---------------------------------------------------------------- HOW TO PLAY (s4c), 4 trang, lần đầu tự mở
    function tutorial(owner, onDone) {
        var T = MNText.T, page = 0, PAGES = [T.tutA, T.tutB, T.tutC, T.tutD];
        var fit = Math.min(1, owner.TY / 1920, owner.W / 1080);
        var p = new MNUi.Pop(owner, 1080, 1920, { panel: false, dim: 255, closable: false, cy: owner.TY / 2 });
        p.fit = fit; p.box.setScale(fit);
        // màn hướng dẫn phủ kín màn -> không banner (luật portal); mở từ bàn thật thì ẩn, đóng thì gắn lại
        var inBoard = !!(owner._onBanner && !owner.tutorial);
        if (inBoard) { MNAds.detachBanner(owner); MNAds.hideBanner(); }
        var bg = MNArt.sprite('tut_bg');
        var cs = bg.getContentSize(), k = Math.max(owner.W / cs.width, owner.H / cs.height);
        bg.setScale(k);
        bg.setPosition(owner.W / 2, owner.H / 2);
        p.layer.addChild(bg, 0);
        // toạ độ đo trên mockup s4c (meas/s4c_tutorial_1080.png, 1080 x 1920, y xuống; tâm 960) - anh 01/12: ghép GIỐNG mockup:
        // khung xanh viền vàng ôm cả màn, logo trên cùng KHÔNG chạm tấm tiêu đề xanh, bóng thoại chữ gọn giữa mặt, nút to
        var Y = function (yd) { return 960 - yd; };
        var panel = p.art('c_htp_panel', 1000, 0, Y(1035), 1, 1740);
        var logo = p.art('logo', 340, 0, Y(76), 6);
        var rib = new cc.Node();
        rib.setCascadeOpacityEnabled(true);
        var plq = MNArt.sprite('c_htp_plaque', 820);
        rib.addChild(plq, 0);
        // chữ ẢNH tiêu đề: EN cắt từ s4c (tâm 545, 218), VI Codex cùng kiểu
        txImg(rib, 'c_tx_htp', 63, 5, -1, 640);
        p.add(rib, 0, Y(217), 6);
        var demo = p.art('demo_board', 560, 0, Y(555), 5);
        var rows = [];
        var rules = [T.rule1, T.rule2, T.rule3];
        for (var i = 0; i < 3; i++) {
            var ry = Y(933 + i * 185);
            var rr = p.art('rule_row', 920, 0, ry, 5);
            // ô icon cắt thẳng từ s4c (cut_tile.py): tâm / bề ngang đo trên mockup
            var IC = [[209.5, 935.5, 177], [209, 1118, 180], [211, 1298, 180]][i];
            var ic = p.art('ic_rule' + (i + 1), IC[2], IC[0] - 540, Y(IC[1]), 6);
            // s4c: chữ 44 đậm, số "1." đứng riêng ở x 348, thân chữ thụt vào x 400 (dòng 2 thẳng hàng thân chữ dòng 1)
            var mt = /^(\d+\.)\s*(.*)$/.exec(rules[i]) || [null, '', rules[i]];
            // xuống dòng tay để giãn dòng 40 px như mockup (LabelTTF giãn ~1,2 cỡ chữ -> 3 dòng tràn hàng)
            var lt = new cc.Node(), lines = ruleLines(mt[2], 44, 570), fz = 44;
            if (lines.length > 3) { fz = 40; lines = ruleLines(mt[2], fz, 570); }
            lt.setCascadeOpacityEnabled(true);
            var pitch = fz * 0.91, h0 = (lines.length - 1) * pitch;
            for (var li = 0; li < lines.length; li++) {
                var ll = MNArt.label(lines[li], fz, C.navy, { font: 'black' });
                ll.setAnchorPoint(0, 0.5);
                ll.setPosition(0, h0 / 2 - li * pitch);
                lt.addChild(ll);
            }
            p.add(lt, 400 - 540, ry - 6, 6);
            var nl = p.text(mt[1], fz, 0, ry, C.navy, { font: 'black' });
            nl.setAnchorPoint(0, 0.5);
            nl.setPosition(348 - 540, ry - 6 + h0 / 2);
            rows.push([rr, ic, lt, nl]);
        }
        var hale = p.art('hale_full', 330, -335, Y(1600), 7);
        // bóng thoại tt_bubble 600 x 235: mặt kem (đo alpha) x 85..1037, y 20..422 / 1126 x 491 -> mặt 507 x 193, tâm lệch lên 12
        var BW = 600, BH = 235, BX = 165, BY = Y(1520);
        var bub = p.art('tt_bubble', BW, BX, BY, 6, BH);
        var faceW = BW * 952 / 1126, faceH = BH * 402 / 491, faceX = BX - BW * 2 / 1126, faceY = BY + BH * 24.5 / 491;
        var bt = p.text('', 40, faceX, faceY, C.navy, { font: 'black' });
        var dots = [];
        for (i = 0; i < 4; i++) dots.push(null);
        // nút mockup: BACK đỏ / NEXT xanh 406 x 120 tại x 293 / 789, y 1814
        // chữ nút là ẢNH có mũi tên tam giác (EN cắt từ s4c: ◀ BACK tâm 291.5, NEXT ▶ tâm 802.5, y 1812)
        var bb = p.button('c_btn_red', 410, -247, Y(1814), '', function () { if (page > 0) show(page - 1); else done(); });
        txImg(bb.node, 'c_tx_back', 51, 291.5 - 293, 2, 340);
        var bn = p.button('c_btn_green', 410, 249, Y(1814), '', function () { if (page < 3) show(page + 1); else done(); });
        txImg(bn.node, 'c_tx_next', 51, 802.5 - 789, 2, 340);
        var bs = p.button('c_btn_green', 410, 249, Y(1814), '', function () { done(); });
        txImg(bs.node, 'c_tx_start', 51, 802.5 - 789, 2, 340);
        // khung vàng giữ chấm trang (s4c: x 400..770, tâm 585, 1695)
        var dfr = p.art('c_dots_frame', 374, 45, Y(1695), 6);
        function done() {
            MNSave.get().tut = true;
            MNSave.flush();
            p.closeFx(function () {
                if (inBoard && owner.getParent()) MNAds.attachBanner(owner, function (h) { owner._onBanner(h); });
                if (onDone) onDone();
            });
        }
        p.onBack = function () { if (page > 0) show(page - 1); else done(); };
        function show(k) {
            page = k;
            if (bt.getParent()) bt.removeFromParent(true);
            // chữ gọn giữa mặt kem, lề 26 / 18
            // cỡ to nhất (<= 48 như mockup) mà xuống dòng vừa mặt (bọc theo đúng cỡ, không co cả khối chữ nhỏ)
            for (var fz = 56; ; fz -= 3) {
                bt = p.text(PAGES[k], fz, faceX, faceY, C.navy, { font: 'black', w: faceW - 50 });
                if (bt.getContentSize().height <= faceH - 36 || fz <= 30) break;
                bt.removeFromParent(true);
            }
            MNArt.fit(bt, faceW - 50, faceH - 36);
            bt._face = [faceX, faceY, faceW, faceH];
            MNUi.Fx.popIn(bt, 0, undefined, 0.8);
            for (var d = 0; d < 4; d++) {
                if (dots[d] && dots[d].getParent()) dots[d].removeFromParent(true);
                dots[d] = p.art(d === k ? 'dot_on' : 'dot_off', d === k ? 30 : 23, 45.5 + (d - 1.5) * 47, Y(1696), 7);
            }
            bn.node.setVisible(k < 3); bn.on = k < 3;
            bs.node.setVisible(k === 3); bs.on = k === 3;
        }
        p.open();
        MNUi.Fx.popIn(panel, 0, undefined, 0.9);
        MNUi.Fx.dropIn(logo, 0.05, 200);
        MNUi.Fx.popIn(rib, 0.2);
        MNUi.Fx.popIn(demo, 0.3);
        for (i = 0; i < 3; i++) for (var q = 0; q < 4; q++) MNUi.Fx.slideIn(rows[i][q], 0.45 + i * 0.1, i % 2 ? 300 : -300, 0);
        MNUi.Fx.slideIn(hale, 0.75, -300, 0);
        MNUi.Fx.popIn(bub, 0.9);
        MNUi.Fx.popIn(dfr, 0.95);
        MNUi.Fx.popIn(bb.node, 1.0); MNUi.Fx.popIn(bn.node, 1.05);
        MNUi.Fx.breathe(bn.node, 0.035, 1.4, 1.5);
        show(0);
        return p;
    }

    return { _slice3: slice3, _nodeBtn: nodeBtn, solved: solved, wrong: wrong, hintCard: hintCard, hideHint: hideHint, toast: toast, nudge: nudge, settings: settings, tutorial: tutorial,
             portraitRow: portraitRow };
})();
