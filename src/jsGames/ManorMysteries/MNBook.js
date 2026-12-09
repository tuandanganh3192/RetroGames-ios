// FILE: src/jsGames/ManorMysteries/MNBook.js
/**
 * Giữ chân S4 (mockup gc_s4_casebook_rank.png, duyệt 02/12): [3] HỒ SƠ VỤ ÁN (sổ da, 2 tab VỤ ÁN / NGHI PHẠM), [4] HỒ SƠ THÁM
 * TỬ (huy chương hạng, thanh XP 3 lớp, hạng kế, 12 huy hiệu - chạm xem tên), [4] LÊN HẠNG (Hale + huy chương + quà, NHẬN x2).
 * Toạ độ = px tờ mockup (1024 x 1536), K = 900 / 482 (sổ / khung 482 px tờ -> 900 đv), gốc = tâm sổ / khung. Mảnh: kit Codex
 * gc4a (sổ, bảng tên, nút X, tab, thẻ vụ, huy chương, băng Next, tấm quà) + gc4b (13 huy hiệu, bóng người ?, thẻ đỏ, ruy băng
 * LÊN HẠNG) + mảnh sẵn (chân dung tròn b_av_*, tranh sơ đồ t_plan_*, khung g_frame2, nút, khiên, sao).
 * Sổ có nhiều trang: VỤ ÁN 9 thẻ / trang, viên dưới sổ chạm = đổi mức; NGHI PHẠM 12 / trang; vuốt ngang = lật trang.
 *
 *   MNBook.casebook(owner);  MNBook.profile(owner);  MNBook.rankUp(owner, {from, to, gift})
 */
var MNBook = (function () {
    var C = MNArt.C, K = 900 / 482;
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238), BROWN = cc.color(70, 44, 24);
    var CAP_B = 0.74;
    var FR = { w: 974, h: 1463, x0: 6, x1: 967, yt: 90, yb: 1445 };          // khung g_frame2 (như MNMeta)
    var BADGE_ART = { first: 'g_bd_first', solve10: 'g_bd_solve10', solve50: 'g_bd_solve50', solve150: 'g_bd_solve150',
                      nohint10: 'g_bd_nohint10', perfect10: 'g_bd_perfect10', expert5: 'g_bd_expert5', streak7: 'g_bd_streak7',
                      streak30: 'g_bd_streak30', daily10: 'g_bd_daily10', stars100: 'g_bd_stars100', xmas: 'g_bd_xmas' };

    function sys(x0, x1, yT, yB) {
        var cx = (x0 + x1) / 2, cy = (yT + yB) / 2;
        return { M: function (mx) { return (mx - cx) * K; }, N: function (my) { return (cy - my) * K; }, x0: x0, x1: x1, yT: yT, yB: yB };
    }
    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * K / CAP_B, col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }
    function outClose(p, half, top, bot) {
        var down = null;
        p.onTouch = function (phase, x, y) {
            var out = Math.abs(x) > half || y > top || y < bot;
            if (phase === 'began') { down = out; return out; }
            if (down && phase === 'ended' && out) { down = null; p.closeFx(); return true; }
            return !!down;
        };
    }
    function xBtn(p, x, y, dPx) {
        var b = p.button('g_xbtn', dPx * K, x, y, '', function () { p.closeFx(); }, { sound: 'button', z: 12 });
        b.w = Math.max(b.w, 150); b.h = Math.max(b.h, 150);
        return b;
    }
    /** Bảng tên xanh + chữ trắng ngà (tờ: chữ Merriweather Black, viền tối). */
    function plaque(p, str, x, y, wPx, capPx, maxW) {
        // bảng giãn ngang giữ 2 đầu hoa văn (lòng xanh đủ rộng cho chữ dài như tờ)
        p.add(MNPopups._slice3('g_plaque', wPx * K, 62 * K, 110), x, y, 9);
        var t = lab(str, capPx, IVORY, { outline: C.shadow });
        MNArt.fit(t, maxW * K);
        p.add(t, x, y + 1, 10);
    }
    function rankName(i, full) { var T = MNText.T; return (full ? T.rankFull : T.rankUp)[MNProgress.RANKS[i].id]; }

    // ================================================================ [3] HỒ SƠ VỤ ÁN
    function casebook(owner, tab0) {
        var T = MNText.T, S = sys(15, 497, 85, 675), M = S.M, N = S.N;
        var TABS = ['cases', 'suspects'], st = { tab: tab0 || TABS[0], lv: 0, page: 0 };
        var p = new MNUi.Pop(owner, 940, (720 - 40) * K, { panel: false });
        // sổ: giãn dọc giữ 2 mép (góc kim loại không méo)
        p.add(MNPopups._slice3('g_book', 482 * K, 590 * K, 90, true), M(256), N(380), 1);
        plaque(p, T.casebook, M(257), N(80), 360, 27, 236);
        xBtn(p, M(461), N(82), 52);
        var layer = new cc.Node();
        p.add(layer, 0, 0, 5);
        var tabs = [];
        var pill = p.art('c_dots_frame', 350 * K, M(257), N(698), 6);
        var pillLb = null;
        var lvs = MNData.LEVEL_ORDER;
        // nhãn dựng lại mỗi lần (fit đo theo cỡ lúc dựng - setString không cập nhật cỡ khung nhãn)
        function setPill(s) {
            if (pillLb) pillLb.removeFromParent(true);
            pillLb = lab(s, 20, IVORY, { outline: C.shadow });
            MNArt.fit(pillLb, 178 * K);
            p.add(pillLb, M(257), N(698), 7);
        }
        function drawTabs() {
            for (var i = 0; i < tabs.length; i++) tabs[i].removeFromParent(true);
            tabs = [];
            var defs = [['cases', T.tabCases, 163, 143, 170], ['suspects', T.tabSuspects, 354, 146, 172]];
            for (var k = 0; k < 2; k++) {
                var on = defs[k][0] === st.tab, tb = MNArt.sprite(on ? 'g_tab_on' : 'g_tab_off', defs[k][4] * K);
                tb.setPosition(M(defs[k][2]), N(defs[k][3]));
                p.box.addChild(tb, 4); tabs.push(tb);
                var tl = lab(defs[k][1], 18, on ? IVORY : BROWN, on ? { outline: C.shadow } : {});
                MNArt.fit(tl, defs[k][4] * K * 0.8);
                tl.setPosition(M(defs[k][2]), N(defs[k][3]) + 1);
                p.box.addChild(tl, 5); tabs.push(tl);
            }
        }
        function draw() {
            layer.removeAllChildren(true);
            drawTabs();
            if (st.tab === 'cases') drawCases(); else drawSuspects();
        }
        // ---- VỤ ÁN: lưới 3 x 3 thẻ (tờ: tâm cột 120,5 / 256,5 / 392, hàng 259,5 + 150 r, thẻ 118 px)
        function drawCases() {
            var lv = lvs[st.lv], book = MNProgress.casebook(lv), pages = Math.ceil(book.length / 9);
            st.page = Math.max(0, Math.min(pages - 1, st.page));
            var solved = 0;
            for (var i = 0; i < book.length; i++) if (book[i].solved) solved++;
            setPill(MNText.fmt(T.cbPill, T.lvName[lv], solved, book.length));
            var CX = [120.5, 256.5, 392], CW = 118, CH = 118 * 304 / 236;
            for (var k = 0; k < 9; k++) {
                var it = book[st.page * 9 + k];
                if (!it) break;
                var x = M(CX[k % 3]), y = N(259.5 + Math.floor(k / 3) * 150), open = it.solved || MNSave.isOpen(lv, it.idx);
                var card = MNArt.sprite(open ? 'g_card' : 'g_card_lock', CW * K);
                card.setPosition(x, y);
                layer.addChild(card, 1);
                var wy = y + CH * K * (0.5 - 0.37);           // ô ảnh: tâm 37 % từ đỉnh thẻ, 86 % x 58,5 % thẻ
                if (open) {
                    var info = MNLevels.info ? MNLevels.info(lv, it.idx) : null, pic = MNLobby.prototype._plan.call(MNLobby.prototype, info);
                    var ph = MNArt.sprite(pic), cs = ph.getContentSize(), kk = Math.min(CW * K * 0.86 / cs.width, CH * K * 0.585 / cs.height);
                    ph.setScale(kk);
                    ph.setPosition(x, wy);
                    layer.addChild(ph, 2);
                    var tt = lab(MNText.title(it.title), 13, NAVY, { w: CW * K * 0.98 });
                    MNArt.fit(tt, CW * K * 0.98, 38 * K);
                    tt.setPosition(x, y - CH * K * 0.27);
                    layer.addChild(tt, 3);
                    if (it.solved) {
                        var sp = MNArt.sprite('c_stamp', 70 * K);
                        sp.setPosition(x + 26 * K, wy + 20 * K);
                        sp.setRotation(-10);
                        layer.addChild(sp, 4);
                    }
                }
                for (var s = 0; s < 3; s++) {
                    var got = it.solved && s < (it.stars || 1);
                    var sv = MNArt.sprite(got ? 'c_star' : 'c_star_e', 20 * K);
                    if (!open) sv.setColor(cc.color(150, 146, 140));
                    sv.setPosition(x + (s - 1) * 25 * K, y - CH * K * 0.41);
                    layer.addChild(sv, 3);
                }
            }
        }
        // ---- NGHI PHẠM: 4 cột (tâm 615,5 / 716,5 / 818 / 918,5 - 512), hàng 233 + 150 r; lật mặt khi đã là thủ phạm ít nhất 1 vụ
        function drawSuspects() {
            var all = [], guilty = MNProgress.suspects(), L;
            for (L in MNData.CAST) if (L !== 'V') MNData.CAST[L].forEach(function (c, i) { all.push({ L: L, i: i, name: c.name }); });
            var pages = Math.ceil(all.length / 12), shown = 0;
            st.page = Math.max(0, Math.min(pages - 1, st.page));
            for (var q = 0; q < all.length; q++) if (guilty[all[q].name]) shown++;
            setPill(MNText.fmt(T.spPill, shown, all.length));
            var CX = [103.5, 204.5, 306, 406.5];
            for (var k = 0; k < 12; k++) {
                var it = all[st.page * 12 + k];
                if (!it) break;
                var x = M(CX[k % 4]), y = N(233 + Math.floor(k / 4) * 150), n = guilty[it.name] || 0;
                var ava = MNArt.avatar({ L: it.L, i: it.i, name: it.name }), av = MNArt.sprite(n ? ava : 'g_sil', n ? 96 * K : 84 * K);
                av.setPosition(x, y);
                layer.addChild(av, 2);
                if (!n) { var rg = MNArt.sprite('c_nq_ring', 98 * K); rg.setPosition(x, y); layer.addChild(rg, 3); }      // chưa lật mặt: vòng vàng
                // tên 2 từ quá rộng -> 2 dòng cỡ thường, tấm tên cao hơn (giãn thân dọc, giữ viền) - mép trên tấm giữ nguyên
                var who = n ? MNText.who(it.name) : '?', nm = lab(who, 14, NAVY), two = false;
                if (nm.getContentSize().width * nm.getScaleX() > 84 * K && who.indexOf(' ') > 0) {
                    two = true;
                    nm = lab(who.replace(' ', '\n'), 12.5, NAVY, { align: 'center' });
                }
                MNArt.fit(nm, 84 * K, (two ? 42 : 30) * K);
                var ph = two ? 50 : 34, py = y - (45 + ph / 2) * K;
                var pl = MNPopups._slice3('c_nq_plate', 92 * K, ph * K, 40, true);
                pl.setPosition(x, py);
                layer.addChild(pl, 2);
                nm.setPosition(x, py);
                layer.addChild(nm, 3);
                if (n > 1) {
                    // thẻ THỦ PHẠM nằm trên mép trên tấm tên, không đè chữ
                    var tg = MNPopups._slice3('g_redtag', 88 * K, 22 * K, 40);
                    tg.setPosition(x + 1.5 * K, y - 36 * K);
                    layer.addChild(tg, 4);
                    var gl = lab(MNText.fmt(T.guiltyN, n), 10, IVORY, { font: 'round' });
                    MNArt.fit(gl, 80 * K);
                    gl.setPosition(x + 1.5 * K, y - 36 * K);
                    layer.addChild(gl, 5);
                }
            }
        }
        // chạm tab / viên mức; vuốt ngang lật trang
        var half = 482 * K / 2, top = N(52), bot = N(724), down = null;
        var hitBtn = function (x, y) {
            for (var i = 0; i < p.buttons.length; i++) { var b = p.buttons[i]; if (Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2) return true; }
            return false;
        };
        p.onTouch = function (phase, x, y) {
            if (phase === 'began') { down = { x: x, y: y, btn: hitBtn(x, y), out: Math.abs(x) > half || y > top || y < bot }; return !down.btn; }
            if (down && down.btn) { if (phase === 'ended') down = null; return false; }
            if (phase !== 'ended' || !down) return true;
            var d = down; down = null;
            if (d.out && (Math.abs(x) > half || y > top || y < bot)) { p.closeFx(); return true; }
            if (Math.abs(x - d.x) > 90 && Math.abs(x - d.x) > Math.abs(y - d.y)) { st.page += x < d.x ? 1 : -1; MNSound.play('select'); draw(); return true; }
            if (Math.abs(y - N(145)) < 30 * K) {
                var tb = TABS[x < M(258) ? 0 : 1];
                if (tb !== st.tab) { st.tab = tb; st.page = 0; MNSound.play('select'); draw(); }
                return true;
            }
            if (st.tab === 'cases' && Math.abs(y - N(698)) < 30 * K && Math.abs(x - M(257)) < 175 * K) {
                st.lv = (st.lv + 1) % lvs.length; st.page = 0; MNSound.play('select'); draw();
            }
            return true;
        };
        draw();
        p.place(N(48), N(725));
        p.open();
        p._st = st; p._draw = draw;
        return p;
    }

    // ================================================================ [4] HỒ SƠ THÁM TỬ
    function frame(p, S) {
        var sx = (S.x1 - S.x0) * K / (FR.x1 - FR.x0), sy = (S.yB - S.yT) * K / (FR.yb - FR.yt);
        p.art('g_frame2', FR.w * sx, S.M(S.x0) + (FR.w / 2 - FR.x0) * sx, S.N(S.yT) - (FR.h / 2 - FR.yt) * sy, 1, FR.h * sy);
    }
    /** Huy chương hạng: vòng đường kính dPx tâm (x, y); băng tên rộng ribW px tâm (x, ry) - g_nextban đè băng nhỏ có sẵn của kit
     *  (kit g_medal: vòng 329 / 341 bề ngang, tâm vòng 170 / 334 từ đỉnh). */
    function medal(p, x, y, dPx, ribW, ry, name, capPx) {
        var w = dPx * 341 / 329;
        p.art('g_medal', w * K, x, y + (170 - 167) * w / 341 * K, 5);
        p.art('g_nextban', ribW * K, x, ry, 6);
        var t = lab(name, capPx, NAVY);
        MNArt.fit(t, ribW * K * 0.7);
        p.add(t, x, ry + 1, 7);
    }
    /** Sao lấp lánh nhấp nháy lệch nhịp (kit Codex g_spark1..3). */
    var SPARK = ['g_spark1', 'g_spark2', 'g_spark3'];
    function sparkles(p, list) {
        for (var i = 0; i < list.length; i++) {
            var s = list[i], sp = p.art(SPARK[s[3] - 1], s[2] * K, s[0], s[1], 8), k = sp.getScale(), d = 0.9 + (i % 3) * 0.25;
            sp.setScale(k * 0.4);
            sp.runAction(cc.sequence(cc.delayTime(i * 0.23), cc.callFunc(function (n, kk, dd) {
                return function () {
                    n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(dd, kk * 1.1), cc.scaleTo(dd, kk * 0.35))));
                    n.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(dd, 255), cc.fadeTo(dd, 90))));
                };
            }(sp, k, d))));
        }
    }
    function profile(owner) {
        var T = MNText.T, S = sys(19, 491, 826, 1500), M = S.M, N = S.N, rk = MNProgress.rank();
        var p = new MNUi.Pop(owner, 940, 720 * K, { panel: false });
        frame(p, S);
        plaque(p, T.profile, M(255), N(857), 405, 20, 296);
        xBtn(p, M(468), N(848), 40);
        var rays = p.art('c_rays', 330 * K, M(255), N(960), 3);
        rays.setOpacity(200);
        rays.runAction(cc.repeatForever(cc.rotateBy(30, 360)));
        medal(p, M(255), N(960), 200, 250, N(1028), rankName(rk.idx, true), 22);
        var o1 = p.art('t_orn', 60 * K, M(85), N(1015), 5); o1.setScaleX(-o1.getScaleX());
        p.art('t_orn', 60 * K, M(425), N(1015), 5);
        // thanh XP: rãnh < ruột (ProgressTimer) + chữ
        var f = rk.next ? (rk.xp - rk.from) / Math.max(1, rk.to - rk.from) : 1;
        MNMeta._bar(p, M(255.5), N(1101), 375, 40, f, rk.next ? MNText.fmt(T.xpN, MNText.num(rk.xp), MNText.num(rk.to)) : MNText.fmt(T.xpMax, MNText.num(rk.xp)), 17);
        p.art('g_nextban', 322 * K, M(257), N(1152), 5);
        var nx = lab(rk.next ? MNText.fmt(T.nextRank, rankName(rk.idx + 1, false)) : T.topRank, 15, NAVY);
        MNArt.fit(nx, 270 * K);
        p.add(nx, M(257), N(1152), 6);
        // huy hiệu 4 x 3 (tờ 3 x 3, bước 140 / 108; 12 huy hiệu -> 4 cột bước 105)
        var bl = MNProgress.badges(), tip = null;
        for (var i = 0; i < bl.length; i++) (function (b, k) {
            var x = M(97.5 + (k % 4) * 105), y = N(1232 + Math.floor(k / 4) * 108);
            var art = b.got && MNArt.has(BADGE_ART[b.id]) ? BADGE_ART[b.id] : 'g_bd_lock';
            var bb = p.button(art, 96 * K, x, y, '', function () {
                if (tip) tip.removeFromParent(true);
                tip = new cc.Node();
                var tp = MNArt.sprite('c_nq_plate', 125 * K, 26 * K), tl = lab(T.badge[b.id], 9, NAVY);
                MNArt.fit(tl, 118 * K);
                tip.addChild(tp); tip.addChild(tl);
                tip.setPosition(x, y - 40 * K);
                p.box.addChild(tip, 20);
                tip.runAction(cc.sequence(cc.delayTime(2.2), cc.fadeOut(0.2), cc.removeSelf()));
            }, { sound: 'select' });
            if (!b.got) bb.node.setOpacity(235);
        })(bl[i], i);
        outClose(p, (S.x1 - S.x0) * K / 2, N(820), N(1505));
        p.place(N(820), N(1505));
        p.open();
        return p;
    }

    // ================================================================ [4] LÊN HẠNG
    function rankUp(owner, r) {
        var T = MNText.T, S = sys(528, 1004, 829, 1500), M = S.M, N = S.N, g = r.gift || MNProgress.RANK_GIFT;
        var p = new MNUi.Pop(owner, 940, 720 * K, { panel: false });
        frame(p, S);
        var rays = p.art('c_rays', 460 * K, M(762), N(1040), 2);
        rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        p.art('hale_h1', 240 * K, M(762), N(968), 4);
        p.art('g_rib_rank', 420 * K, M(765), N(872), 9);
        xBtn(p, M(977), N(848), 50);
        // tờ: huy chương tâm (760, 1094) ruy băng 630..890, chữ hạng cao ~28 px; tấm quà 578..955 x 1222..1310
        var lf = p.art('g_laurel_l', 108 * K, M(634), N(1112), 4), rt = p.art('g_laurel_r', 108 * K, M(894), N(1112), 4);
        lf.setRotation(-34); rt.setRotation(34);
        medal(p, M(764), N(1125), 158, 262, N(1178), rankName(r.to, true), 27);
        sparkles(p, [[M(612), N(1000), 46, 1], [M(577), N(1062), 30, 2], [M(632), N(944), 22, 3], [M(893), N(1004), 44, 1],
                     [M(868), N(952), 24, 3], [M(822), N(906), 22, 2], [M(912), N(1062), 26, 3]]);
        p.art('g_rwplate', 377 * K, M(766), N(1259), 4);
        p.art('c_sv_shield', 63 * K * 234 / 274, M(647), N(1263), 6);
        p.add(lab('+' + g.s, 30, NAVY), M(712), N(1261), 6);
        p.art('g_bulb', 63 * K * 137 / 201, M(817), N(1263), 6);
        p.add(lab('+' + g.h, 30, NAVY), M(882), N(1261), 6);
        var done = function (x2) {
            if (x2) MNProgress.give(g);
            MNSound.play('coin');
            if (owner.coinLb && owner.coinLb._lb) owner.coinLb._lb.setString(MNText.num(MNSave.get().shields));
            if (owner._badge) owner._badge();
            p.closeFx();
        };
        // nút như rương sao S2 (cỡ slice = cỡ nhìn thấy): vàng 584..945 x 1324..1400, chữ 722..905, phim 635..705; xanh 605..925
        var btn = function (img, cap, w, h, x, y, txt, tw, dx, cb) {
            var n = MNPopups._slice3(img, w * K, h * K, cap), b = MNPopups._nodeBtn(p, n, M(x), N(y), cb);
            var t = MNArt.sprite(txt); t.setScale(tw * K / t.getContentSize().width);
            t.setPosition(w * K / 2 + dx * K, h * K / 2 + 1); n.addChild(t, 3);
            return n;
        };
        var gb = btn('c_sv_btn_gold', 125, 361, 72, 765, 1354, 'c_tx_claim', 183, 48, function () {
            MNAds.rewarded('rankx2', function (ok) { if (ok) done(true); else MNPopups.toast(owner, T.noVideo); });
        });
        var vd = MNArt.sprite('c_nq_video', 70 * K); vd.setPosition(gb.getContentSize().width / 2 - 95 * K, gb.getContentSize().height / 2); gb.addChild(vd, 4);
        btn('c_btn_green', 150, 320, 65, 765, 1441, 'g_tx_claim', 138, 0, function () { done(false); });
        p.closable = false;          // quà đã cộng lúc lên hạng: đóng bằng nút (NHẬN / NHẬN x2 / X), chạm ngoài không đóng
        p.place(N(800), N(1505));
        p.open();
        MNSound.play('win');
        return p;
    }

    return { casebook: casebook, profile: profile, rankUp: rankUp, K: K };
})();
