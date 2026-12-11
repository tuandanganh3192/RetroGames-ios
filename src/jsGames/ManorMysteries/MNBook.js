// FILE: src/jsGames/ManorMysteries/MNBook.js
/**
 * Giữ chân S4 (mockup gc_s4_casebook_rank.png, duyệt 02/12): [3] HỒ SƠ VỤ ÁN (sổ da, 2 tab VỤ ÁN / NGHI PHẠM), [4] HỒ SƠ THÁM
 * TỬ (huy chương hạng, thanh XP 3 lớp, hạng kế, 12 huy hiệu - chạm xem tên), [4] LÊN HẠNG (Hale + huy chương + quà, NHẬN x2).
 * [3] dựng lại 03/12 (anh chê máy thật: sổ chưa full ngang, tab lơ lửng, thẻ lòi khỏi trang, tên đè tranh): sổ full ngang 1 : 1
 * (KC = 995 / 481), mảnh Codex riêng g_cb_book / g_cb_tab_on / _off / g_cb_card, thẻ / người cắt trong khuôn lòng tờ lót - chi
 * tiết ở đầu khối [3]. [4]: toạ độ = px tờ mockup (1024 x 1536), K = 900 / 482 (khung 482 px tờ -> 900 đv), gốc = tâm khung;
 * mảnh kit Codex gc4a (bảng tên, nút X, huy chương, băng Next, tấm quà) + gc4b (13 huy hiệu, bóng người ?, thẻ đỏ, ruy băng
 * LÊN HẠNG) + mảnh sẵn (chân dung tròn b_av_*, tranh sơ đồ t_plan_*, khung g_frame2, nút, khiên, sao).
 * Sổ có nhiều trang: VỤ ÁN 9 thẻ / trang, viên dưới sổ chạm = đổi mức; NGHI PHẠM 12 / trang; vuốt ngang = lật trang.
 *
 *   MNBook.casebook(owner);  MNBook.profile(owner);  MNBook.rankUp(owner, {from, to, gift})
 */
var MNBook = (function () {
    var C = MNArt.C, K = 900 / 482;
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238);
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
        var pq = p.add(MNPopups._slice3('g_plaque', wPx * K, 62 * K, 110), x, y, 9);
        var t = lab(str, capPx, IVORY, { outline: C.shadow });
        MNArt.fit(t, maxW * K);
        // anh 03/12 "title đặt đúng vào giữa slot": tâm chữ hoa = tâm lòng xanh trên đúng khoảng chữ (như CASEBOOK)
        p.add(t, x, MNPopups.slotLabelY(t, t._fs, t._font, 'g_plaque', wPx * K, 62 * K, 110, y), 10);
        t._title = true; pq._titlePlaque = { name: 'g_plaque', w: wPx * K, h: 62 * K, cap: 110 };
    }
    function rankName(i, full) { var T = MNText.T; return (full ? T.rankFull : T.rankUp)[MNProgress.RANKS[i].id]; }

    // ================================================================ [3] HỒ SƠ VỤ ÁN (sổ full ngang - anh chê máy thật 02/12)
    var KC = 995 / 481;
    /*
     * Toạ độ = px ô CASES / SUSPECTS của tờ (ô 512 x 768), KC = 995 / 481 đv / px tờ: bìa da của ảnh Codex g_cb_book rộng 995 px
     * = 481 px tờ -> trên máy 1080 px ngang sổ vẽ đúng 1 : 1 (không phóng ảnh), lề 2 bên như tờ. Gốc = tâm bìa da (255,5 ; 381).
     * Mảnh Codex (t6/kit_cb1 + kit_cb2, cắt t6/cut_cb.py): g_cb_book (bìa + trang + tờ lót + ruy băng), g_cb_tab_on / _off, g_cb_card.
     * Lớp: nửa sổ trên mép tờ lót z1 < tab z2 < nửa sổ dưới z3 -> chân tab chìm SAU tờ lót như tab thật. Thẻ / người nằm trong
     * ClippingNode khuôn lòng tờ lót (drawPoly, bo góc) - lật trang trượt ngang trong khuôn, không thẻ nào ra ngoài trang.
     * Thẻ: tranh -> tên (titleFit: <= 2 dòng, thu chữ / "…") -> sao, tách bằng số; thẻ khoá vẫn có tên. Chữ xanh navy trên kem.
     * Kiểm: tools/mn/scene-test.js casebookTests (CBONLY=1 chạy riêng); so tờ: manor-art/t6/so_cb.py (mockup | dựng | chồng 50 %).
     */
    // g_cb_book 1006 x 1219: tâm bìa da (x 6..1001, y 7..1212); cắt lớp hàng 170; dải thân phẳng 400..1000 (da 2 bên + chồng trang
    // + tờ lót trơn, thẳng) giãn thêm 42 đv (7 %): ngang giữ 1 : 1 (995 px = 481 px tờ, nhỏ hơn ô tờ 1,9 %), dọc cho tờ lót cao bằng tờ
    // (tờ: tờ lót 168..636 -> 986 đv tính từ mép trên - đo t6/so_cb.py)
    var BA = { cx: 503.5, cy: 609.5, cut: 170, b0: 400, b1: 1000, ext: 42 };
    var SH = { l: 42.6, r: 466.5, t: 169.8, b: 630.7 + 42 / KC };    // tờ lót (px tờ): mép trên = ảnh hàng 172 (thẳng), đáy 1125, trái 63, phải 940
    var CD = { l: 2, r: 416, t: 27, b: 486, wl: 27, wr: 391, wt: 71, wb: 289, iw: 418, ih: 488 };   // g_cb_card: thân, cửa sổ ảnh
    var TB = { iw: 620, ih: 180, t: 2, b: 178, w: 616, capT: 80, capB: 30 };                       // g_cb_tab_*: viền ngoài 2..618 x 2..178
    // tờ (đo t6/so_cb.py): tab chọn đỉnh 118,5 / không chọn 128,5; VỤ ÁN chọn 78..248, không chọn 68..243; NGHI PHẠM chọn 262..441, không 266..441
    // [không chọn, chọn]
    var TABD = { cases: [{ cx: 156, w: 175 }, { cx: 163, w: 170 }], suspects: [{ cx: 354, w: 175 }, { cx: 351.5, w: 178 }] };
    var TNAVY = cc.color(12, 24, 66);
    function X(mx) { return (mx - 255.5) * KC; }
    function Y(my) { return (381 - my) * KC; }
    function labC(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KC / CAP_B, col, { font: o.font || 'black', outline: o.outline, align: o.align });
    }
    // bề rộng chữ Merriweather Black (px tờ) ở cỡ chữ hoa cap - bảng advance MNFontW (không dựng nhãn để đo)
    function tw(str, cap) {
        var t = typeof MNFontW !== 'undefined' ? MNFontW.black : null, w = 0;
        for (var i = 0; i < str.length; i++) { var a = t ? t[str.charAt(i)] : undefined; w += a === undefined ? 0.62 : a; }
        return w * cap / CAP_B;
    }
    // chữ có dấu trên (tiếng Việt) cao hơn chữ hoa ~0,3 cap; phần thò dưới (g, y, p) ~0,22 cap
    var ACC = /[̀-ͯÀ-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýĂăĨĩŨũƠơƯưẠ-ỹ]/;
    function cut1(s, cap, w) {
        while (s.length > 1 && tw(s + '…', cap) > w) s = s.slice(0, -1).replace(/\s+$/, '');
        return s + '…';
    }
    /** Tên vụ trong vùng w x h (px tờ): 1 dòng nếu vừa ở cỡ gốc, không thì 2 dòng chia cân nhất; co cho vừa, quá nhỏ thì cắt "…".
     *  Trả { lines, cap, pitch, acc, dsc } - khối mực = acc + cap + (n - 1) pitch + dsc (theo cap). */
    function titleFit(str, w, h) {
        var base = 12.5, vi = ACC.test(str), acc = vi ? 0.3 : 0.08, dsc = 0.22, pk = vi ? 1.5 : 1.36, words = String(str).split(' ');
        var hk1 = acc + 1 + dsc, hk2 = hk1 + pk, minC = base * 0.72, r = { acc: acc, dsc: dsc };
        if (tw(str, base) <= w && base * hk1 <= h) { r.lines = [str]; r.cap = base; r.pitch = 0; return r; }
        var best = null;
        for (var k = 1; k < words.length; k++) {
            var a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), m = Math.max(tw(a, 1), tw(b, 1));
            if (!best || m < best.m) best = { a: a, b: b, m: m };
        }
        if (!best) {        // một từ: 1 dòng, co cho vừa (quá nhỏ thì cắt)
            r.cap = Math.max(minC, Math.min(base, w / tw(str, 1), h / hk1));
            r.lines = [tw(str, r.cap) > w ? cut1(str, r.cap, w) : str]; r.pitch = 0;
            return r;
        }
        var cap = Math.min(base, w / best.m, h / hk2), l1 = best.a, l2 = best.b;
        if (cap < minC) {
            // nhỏ quá: giữ cỡ tối thiểu, dồn từ vào dòng 1 cho đầy rồi cắt dòng 2 bằng "…"
            cap = minC; l1 = words[0];
            var i = 1;
            while (i < words.length && tw(l1 + ' ' + words[i], cap) <= w) { l1 += ' ' + words[i]; i++; }
            if (tw(l1, cap) > w) l1 = cut1(l1, cap, w);
            l2 = words.slice(i).join(' ');
            if (tw(l2, cap) > w) l2 = cut1(l2, cap, w);
        }
        r.lines = l2 ? [l1, l2] : [l1]; r.cap = cap; r.pitch = cap * pk;
        return r;
    }
    /** Mảnh ảnh name cắt hàng [y0, y1) (px ảnh), ngang tỉ lệ 1, dọc ky; đỉnh mảnh ở toạ độ đv yTop (gốc = tâm bìa da). */
    function rows(name, y0, y1, w, yTop, ky) {
        var sp = MNArt.sprite(name);
        sp.setTextureRect(cc.rect(0, y0, w, y1 - y0));
        sp.setScale(1, ky || 1);
        sp.setPosition(w / 2 - BA.cx, yTop - (y1 - y0) * (ky || 1) / 2);
        return sp;
    }
    /** Sổ 4 mảnh: trên mép tờ lót (z1, dưới tab) / mép tờ lót .. thân / thân phẳng giãn ext đv / đáy (z3, đè chân tab). */
    function bookArt(p) {
        var y = BA.cy, kb = (BA.b1 - BA.b0 + BA.ext) / (BA.b1 - BA.b0);
        p.box.addChild(rows('g_cb_book', 0, BA.cut, 1006, y, 1), 1);
        p.box.addChild(rows('g_cb_book', BA.cut, BA.b0, 1006, y - BA.cut, 1), 3);
        // dải giãn lấn 1 px mỗi đầu (không hở vệt nối)
        p.box.addChild(rows('g_cb_book', BA.b0, BA.b1, 1006, y - BA.b0 + 1, (BA.b1 - BA.b0 + BA.ext + 2) / (BA.b1 - BA.b0)), 3);
        p.box.addChild(rows('g_cb_book', BA.b1, 1219, 1006, y - BA.b1 - BA.ext, 1), 3);
        return kb;
    }
    /**
     * Viên mức 3 mảnh từ c_dots_frame (683 x 131), cùng tỉ lệ k: trái = hoa văn + đầu bo (cột 0..198), phải 486..683 giữ nguyên
     * (mối hoa văn - vành y như ảnh gốc), thân giữa giãn ngang. Mặt xanh ảnh cao 80 hàng -> k = 33 / 80 cho mặt xanh tờ 33 px
     * (tờ: viên 126..387 x 677..724, mặt xanh 131..380 x 684..717; hoa văn tờ nhỏ hơn ảnh gốc ~ 10 px mỗi bên - giữ ảnh gốc,
     * không thu riêng hoa văn: thu riêng thì cuống / vành lệch nhau, lòi vệt cắt).
     */
    function pillArt(p, cx, cy, z) {
        var k = 33 / 80, W = 261 + 4 * k, cap = 70, n = new cc.Node();
        var pc = function (rx, rw, sx, x, zz) {
            var sp = MNArt.sprite('c_dots_frame');
            sp.setTextureRect(cc.rect(rx, 0, rw, 131));
            sp.setScale(sx * KC, k * KC);
            sp.setPosition(x * KC, 0);
            n.addChild(sp, zz);
        };
        var L = 128 + cap, R = 556 - cap, mid = (W - 2 * cap * k) / (R - L);
        pc(0, L, k, -W / 2 + cap * k - L * k / 2, 1);
        pc(L, R - L, mid * 1.004, 0, 0);
        pc(R, 683 - R, k, W / 2 - cap * k + (683 - R) * k / 2, 1);
        n.setPosition(X(cx), Y(cy));
        p.box.addChild(n, z);
        n._pillH = 120 * k * KC;
        return n;
    }
    /** Đặt popup giữa vùng đặt (dưới hàng HUD .. trên đáy an toàn, MNUi.Pop.place), co nếu thiếu chỗ, không phóng. */
    function placeBook(p, owner, top, bot) {
        return p.place(top, bot);          // anh 03/12: không phóng quá cỡ gốc (máy bảng cũng 1 : 1)
    }

    function casebook(owner, tab0) {
        var T = MNText.T, TABS = ['cases', 'suspects'], st = { tab: tab0 || TABS[0], lv: 0, page: 0 };
        var p = new MNUi.Pop(owner, 1000, (750 - 50) * KC, { panel: false });
        var geo = { sheet: { x0: X(SH.l), x1: X(SH.r), y0: Y(SH.b), y1: Y(SH.t) }, book: { x0: X(15), x1: X(496), y0: Y(672.5 + BA.ext / KC), y1: Y(90) } };
        // sổ: trên mép tờ lót (z1) / từ mép tờ lót xuống (z3, đè chân tab)
        bookArt(p);
        // bảng tên (tờ: thân 127..385 x 55..113, hoa văn 73..437) + nút X (tâm 461,5 ; 83,5, vòng 55 px)
        // anh 03/12 "title đặt đúng vào giữa slot": tâm chữ hoa (mực thật, hhea) = tâm lòng xanh đo theo cột trên đúng khoảng chữ
        var PQ = { w: 364 * KC, h: 140 * 0.518 * KC };
        var pq = MNPopups._slice3('g_plaque', PQ.w, PQ.h, 110);
        p.add(pq, X(255), Y(83.5), 9);
        var pt = labC(T.casebook, 23.5, IVORY, { outline: C.shadow });
        MNArt.fit(pt, 228 * KC);
        p.add(pt, X(255), MNPopups.slotLabelY(pt, 23.5 * KC / CAP_B, 'black', 'g_plaque', PQ.w, PQ.h, 110, Y(83.5)), 10);
        pt._title = true; pq._titlePlaque = { name: 'g_plaque', w: PQ.w, h: PQ.h, cap: 110 };
        var xb = p.button('g_xbtn', 57.7 * KC, X(461.5), Y(83.5), '', function () { p.closeFx(); }, { sound: 'button', z: 12 });
        xb.w = Math.max(xb.w, 150); xb.h = Math.max(xb.h, 150);
        var head = [pq, pt, xb.node].filter(function (q) { return !!q; });
        // viên mức (tờ: tâm 256,5 ; 700,5 ngay dưới đáy sổ) - sổ đã giãn 20 px tờ -> viền trên viên cách đáy sổ / ruy băng 3 px
        var PILL = { cx: 256.5, cy: 722 };
        var pillN = pillArt(p, PILL.cx, PILL.cy, 6);
        geo.pill = { x0: X(PILL.cx - 131 - 128 * 33 / 80), x1: X(PILL.cx + 131 + 127 * 33 / 80), y0: Y(PILL.cy + 24.75), y1: Y(PILL.cy - 24.75) };
        var pillLb = null;
        function setPill(s) {           // dựng lại nhãn (fit đo theo cỡ lúc dựng)
            if (pillLb) pillLb.removeFromParent(true);
            pillLb = labC(s, 17.5, IVORY, { outline: C.shadow });
            MNArt.fit(pillLb, 205 * KC);
            p.add(pillLb, X(PILL.cx), Y(PILL.cy - 1) - 0.05 * 17.5 * KC, 7);
        }
        // lòng tờ lót: khuôn cắt bo góc 6 px tờ
        var cx0 = X(SH.l) + 3, cx1 = X(SH.r) - 3, cy0 = Y(SH.b) + 3, cy1 = Y(SH.t) - 1, rr = 6 * KC, clip = null;
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            var stn = new cc.DrawNode(), pts = [], cs = [[cx1 - rr, cy1 - rr, 0], [cx0 + rr, cy1 - rr, 90], [cx0 + rr, cy0 + rr, 180], [cx1 - rr, cy0 + rr, 270]];
            for (var ci = 0; ci < 4; ci++) for (var a = 0; a <= 90; a += 15) {
                var ang = (cs[ci][2] + a) * Math.PI / 180;
                pts.push(cc.p(cs[ci][0] + Math.cos(ang) * rr, cs[ci][1] + Math.sin(ang) * rr));
            }
            stn.drawPoly(pts, cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
            clip = new cc.ClippingNode(stn);
            clip._clipRect = [cx0, cy0, cx1, cy1];
            p.box.addChild(clip, 4);
        } else { clip = new cc.Node(); p.box.addChild(clip, 4); }
        geo.clip = { x0: cx0, x1: cx1, y0: cy0, y1: cy1 };
        p._cb = geo;
        var tabs = [];
        var lvs = MNData.LEVEL_ORDER;
        function drawTabs() {
            for (var i = 0; i < tabs.length; i++) tabs[i].removeFromParent(true);
            tabs = []; geo.tabs = [];
            for (var k = 0; k < 2; k++) {
                var id = TABS[k], on = id === st.tab, d = TABD[id][on ? 1 : 0], top = on ? 118.5 : 128.5, q = d.w * KC / TB.w;
                // tab = slice3 dọc (giữ 2 góc bo trên + viền đáy), đáy chìm 5 px tờ dưới mép tờ lót
                var vTop = Y(top), vBot = Y(SH.t + 5), H = vTop - vBot + (TB.t + TB.ih - TB.b) * q;
                var tb = MNPopups._slice3(on ? 'g_cb_tab_on' : 'g_cb_tab_off', TB.iw * q, H, TB.capT, true, TB.capB);
                tb.setPosition(X(d.cx), vTop + TB.t * q - H / 2);
                tb._k = k;
                p.box.addChild(tb, 2); tabs.push(tb);
                var tcap = on ? 18 : 16.5, tl = labC(id === 'cases' ? T.tabCases : T.tabSuspects, tcap, on ? IVORY : TNAVY, on ? { outline: C.shadow } : {});
                MNArt.fit(tl, d.w * KC * 0.8);
                tl.setPosition(X(d.cx), Y((top + 3 + SH.t) / 2) - 0.05 * tcap * KC);
                tl._k = k;
                p.box.addChild(tl, 5); tabs.push(tl);
                geo.tabs.push({ id: id, on: on, x0: X(d.cx - d.w / 2), x1: X(d.cx + d.w / 2), y1: vTop, y0: vBot });
            }
        }
        var page = null;
        function newPage() {
            var n = new cc.Node();
            clip.addChild(n, 1);
            return n;
        }
        function draw() {
            if (page) page.removeFromParent(true);
            page = newPage();
            drawTabs();
            if (st.tab === 'cases') drawCases(page); else drawSuspects(page);
        }
        /**
         * Đổi tab = lật trang nhẹ (anh 03/12): trang cũ khép ngang về gáy (0,12 s), trang mới mở ra (0,16 s); tab đổi ngay.
         * Trang cũ gỡ ngay khi khép xong; chạm tiếp lúc đang lật vẫn đúng (page luôn là trang mới).
         */
        function tabFlip() {
            var old = page;
            page = newPage();
            drawTabs();
            if (st.tab === 'cases') drawCases(page); else drawSuspects(page);
            page.setScaleX(0.02);
            page.setVisible(false);
            var nw = page;
            if (old) old.runAction(cc.sequence(cc.scaleTo(0.12, 0.02, 1).easing(cc.easeSineIn()), cc.removeSelf()));
            nw.runAction(cc.sequence(cc.delayTime(old ? 0.12 : 0), cc.callFunc(function () { nw.setVisible(true); }), cc.scaleTo(0.16, 1, 1).easing(cc.easeSineOut())));
            p._flipT = (old ? 0.12 : 0) + 0.16;
        }
        /**
         * Mở sổ như mở sách (anh 03/12 "nên có hiệu ứng xuất hiện phần tử như mở trang"), ~0,78 s: sổ bung ngang từ gáy (bìa mở,
         * 0,26 s nảy nhẹ) -> bảng tên + X nảy (0,16 s) -> 2 tab trượt lên lần lượt -> thẻ hiện TỪNG HÀNG (trượt lên + rõ dần,
         * nảy nhẹ, hàng cách 50 ms) -> viên mức dưới cùng hiện sau cùng. Bấm X / chạm ngoài giữa chừng: closeFx dừng hộp,
         * hiệu ứng con chạy tiếp vô hại rồi gỡ cùng lớp.
         */
        function openFx() {
            var f = p.fit, bx = p.box, i, T0 = 0.26;
            bx.stopAllActions();
            bx.setScale(f * 0.12, f * 0.94);
            bx.runAction(cc.scaleTo(T0, f, f).easing(cc.easeBackOut()));
            var pop = function (n, d, dur) {
                var sx = n.getScaleX(), sy = n.getScaleY();
                n.setScale(sx * 0.4, sy * 0.4); n.setVisible(false);
                n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { n.setVisible(true); }), cc.scaleTo(dur, sx, sy).easing(cc.easeBackOut())));
            };
            var rise = function (n, d, dy, dur) {
                var x = n.getPositionX(), y = n.getPositionY(), op = n.getOpacity();
                n.setPosition(x, y - dy); n.setOpacity(0);
                n.runAction(cc.sequence(cc.delayTime(d), cc.spawn(cc.moveTo(dur, cc.p(x, y)).easing(cc.easeBackOut()), cc.fadeTo(dur * 0.7, op))));
            };
            for (i = 0; i < head.length; i++) pop(head[i], 0.16, 0.18);
            for (i = 0; i < tabs.length; i++) rise(tabs[i], T0 + (tabs[i]._k || 0) * 0.05, 30, 0.18);
            // thẻ theo hàng: hàng = dải y của thẻ (geo.cards / geo.people), mọi node con của trang thuộc hàng chứa tâm nó
            var G = (st.tab === 'cases' ? geo.cards : geo.people) || [], rowsY = [];
            for (i = 0; i < G.length; i++) {
                var gy0 = G[i].y0, gy1 = G[i].y1, r;
                for (r = 0; r < rowsY.length; r++) if (Math.abs(rowsY[r][1] - gy1) < 4) break;
                if (r === rowsY.length) rowsY.push([gy0, gy1]);
                else { rowsY[r][0] = Math.min(rowsY[r][0], gy0); rowsY[r][1] = Math.max(rowsY[r][1], gy1); }
            }
            rowsY.sort(function (a, b) { return b[1] - a[1]; });
            var kids = page.getChildren(), tR = T0 + 0.1, nR = Math.max(1, rowsY.length);
            for (i = 0; i < kids.length; i++) {
                var ky = kids[i].getPositionY(), row = nR - 1;
                for (var q = 0; q < rowsY.length; q++) if (ky >= rowsY[q][0] - 30 && ky <= rowsY[q][1] + 30) { row = q; break; }
                rise(kids[i], tR + row * 0.05, 26, 0.2);
            }
            var tP = tR + (nR - 1) * 0.05 + 0.16;
            pop(pillN, tP, 0.16);
            if (pillLb) pop(pillLb, tP + 0.03, 0.16);
            p._openT = tP + 0.03 + 0.16;           // ~0,78 s (harness đo)
        }
        /** Lật trang: trang mới trượt vào từ phía vuốt, trang cũ trượt ra (cả 2 trong khuôn lòng trang). */
        function flip(dir) {
            var n0 = st.page;
            st.page += dir;
            var pages = st.tab === 'cases' ? Math.ceil(MNLevels.count(lvs[st.lv]) / 9) : Math.ceil(suspectList().length / 12);
            st.page = Math.max(0, Math.min(pages - 1, st.page));
            if (st.page === n0) return false;
            var old = page, dx = (cx1 - cx0 + 40) * dir;
            page = newPage();
            if (st.tab === 'cases') drawCases(page); else drawSuspects(page);
            page.setPositionX(dx);
            page.runAction(cc.moveTo(0.24, cc.p(0, 0)).easing(cc.easeSineOut()));
            if (old) old.runAction(cc.sequence(cc.moveTo(0.24, cc.p(-dx, 0)).easing(cc.easeSineOut()), cc.removeSelf()));
            MNSound.play('select');
            return true;
        }
        // ---- VỤ ÁN: lưới 3 x 3 thẻ trong tờ lót (cột cách 135,5 px tờ quanh tâm tờ lót; thẻ 124 x 142,8; lề trên 15, khe 12, dưới ~14)
        // thẻ g_cb_card 5 lát dọc: kẹp + đỉnh cửa sổ 0..110 / giữa cửa sổ 110..260 giãn WX hàng (giấy 2 bên + vạch khung thẳng đứng,
        // lòng tối bị tranh phủ) / đáy cửa sổ 260..300 / vùng chữ trơn 300..430 giãn phần còn lại / đáy có góc cuộn 430..488
        // (tờ: tranh cao ~76 % bề ngang tranh - giãn cửa sổ cho tranh gần tỉ lệ tờ và ít bị cắt)
        var CW = 124, cs_ = CW / (CD.r - CD.l), CH0 = (CD.b - CD.t) * cs_, SCX = (SH.l + SH.r) / 2;
        var CH = (SH.b - SH.t - 15 - 14 - 24) / 3, CX_ = (CH - CH0) / cs_, WX = 12, TX = CX_ - WX;   // số hàng ảnh thêm: cửa sổ / vùng chữ
        function cardArt(mx, top) {
            var n = new cc.Node(), q = cs_ * KC, W = CD.iw * q, H = (CD.ih + CX_) * q;
            n.setContentSize(cc.size(W, H));
            n.setAnchorPoint(0.5, 0.5);
            n.setCascadeOpacityEnabled(true);
            var pc = function (y0, y1, ky, yTop, z) {         // yTop: đỉnh lát tính từ đỉnh ảnh (hàng ảnh, đã cộng phần giãn)
                var sp = MNArt.sprite('g_cb_card');
                sp.setTextureRect(cc.rect(0, y0, CD.iw, y1 - y0));
                sp.setScale(q, q * ky);
                sp.setPosition(W / 2, H - yTop * q - (y1 - y0) * ky * q / 2);
                n.addChild(sp, z);
            };
            // dải giãn lấn 1 hàng mỗi đầu, nằm dưới lát phẳng (không hở vệt nối)
            pc(0, 110, 1, 0, 1);
            pc(110, 260, (150 + WX + 2) / 150, 110 - 1, 0);
            pc(260, 300, 1, 260 + WX, 1);
            pc(300, 430, (130 + TX + 2) / 130, 300 + WX - 1, 0);
            pc(430, CD.ih, 1, 430 + CX_, 1);
            // tâm khung ảnh (cả phần giãn) tại: ngang mx, dọc đỉnh thân (hàng CD.t) = top
            n.setPosition(X(mx - CW / 2 + (CD.iw / 2 - CD.l) * cs_), Y(top + ((CD.ih + CX_) / 2 - CD.t) * cs_));
            return n;
        }
        function drawCases(host) {
            var lv = lvs[st.lv], book = MNProgress.casebook(lv), pages = Math.ceil(book.length / 9);
            st.page = Math.max(0, Math.min(pages - 1, st.page));
            var solved = 0;
            for (var i = 0; i < book.length; i++) if (book[i].solved) solved++;
            setPill(MNText.fmt(T.cbPill, T.lvName[lv], solved, book.length));
            geo.cards = [];
            for (var k = 0; k < 9; k++) {
                var it = book[st.page * 9 + k];
                if (!it) break;
                var mx = SCX + (k % 3 - 1) * 135.5, top = SH.t + 15 + Math.floor(k / 3) * (CH + 12), open = it.solved || MNSave.isOpen(lv, it.idx);
                var g = { idx: it.idx, x0: X(mx - CW / 2), x1: X(mx + CW / 2), y1: Y(top), y0: Y(top + CH), clipTop: Y(top - (CD.t - 2) * cs_) };
                host.addChild(cardArt(mx, top), 1);
                // tranh sơ đồ phủ kín cửa sổ (cắt trên / dưới cho đúng tỉ lệ cửa sổ, lùi 0,8 px tờ khỏi mép bo)
                var wl = mx - CW / 2 + (CD.wl - CD.l) * cs_ + 0.8, wr = mx - CW / 2 + (CD.wr - CD.l) * cs_ - 0.8;
                var wt = top + (CD.wt - CD.t) * cs_ + 0.8, wb = top + (CD.wb - CD.t + WX) * cs_ - 0.8;
                var info = MNLevels.info ? MNLevels.info(lv, it.idx) : null, pic = MNLobby.prototype._plan.call(MNLobby.prototype, info);
                var ph = MNArt.sprite(open ? pic : pic.replace('t_plan_', 't_plang_')), pcs = ph.getContentSize();
                var sk = (wr - wl) * KC / pcs.width, vh = (wb - wt) * KC / sk;
                if (vh < pcs.height) ph.setTextureRect(cc.rect(0, (pcs.height - vh) / 2, pcs.width, vh));
                ph.setScale(sk);
                ph.setPosition(X((wl + wr) / 2), Y((wt + wb) / 2));
                host.addChild(ph, 2);
                g.pic = { x0: X(wl), x1: X(wr), y0: Y(wb), y1: Y(wt) };
                if (!open) {
                    var lk = MNArt.sprite('t_lock', 28 * KC);
                    lk.setPosition(X((wl + wr) / 2), Y((wt + wb) / 2));
                    host.addChild(lk, 3);
                }
                if (it.solved) {
                    var sp = MNArt.sprite('c_stamp', 70 * KC);
                    sp.setPosition(X(mx + 26), Y(top + 26));
                    sp.setRotation(-10);
                    host.addChild(sp, 4);
                }
                // sao: 16 px tờ, bước 24, tâm cách đáy thẻ 14
                var sy = top + CH - 14;
                for (var s = 0; s < 3; s++) {
                    var got = it.solved && s < (it.stars || 1);
                    var sv = MNArt.sprite(got ? 'c_star' : 'c_star_e', 16 * KC);
                    if (!open) sv.setColor(cc.color(150, 146, 140));
                    sv.setPosition(X(mx + (s - 1) * 24), Y(sy));
                    host.addChild(sv, 3);
                }
                g.stars = { x0: X(mx - 32), x1: X(mx + 32), y0: Y(sy + 8), y1: Y(sy - 8) };
                // tên vụ (cả thẻ khoá - đều hàng): vùng giữa đáy tranh và đỉnh hàng sao, rộng 106 px tờ
                var zt = wb + 3.2, zb = sy - 8 - 2.6, F = titleFit(MNText.title(it.title), 106, zb - zt);
                var bh = F.cap * (F.acc + 1 + F.dsc) + (F.lines.length - 1) * F.pitch, by = zt + (zb - zt - bh) / 2;
                g.title = [];
                for (var li = 0; li < F.lines.length; li++) {
                    var cyc = by + F.acc * F.cap + F.cap / 2 + li * F.pitch;
                    var tl = labC(F.lines[li], F.cap, TNAVY);
                    MNArt.fit(tl, 106 * KC);
                    tl.setPosition(X(mx), Y(cyc) - 0.05 * F.cap * KC);
                    if (!open) tl.setOpacity(190);
                    host.addChild(tl, 3);
                    g.title.push({ t: F.lines[li], cap: F.cap * KC, acc: F.acc, dsc: F.dsc, x0: X(mx) - MNArt.w(tl) / 2, x1: X(mx) + MNArt.w(tl) / 2,
                                   y1: Y(cyc - F.cap / 2 - F.acc * F.cap), y0: Y(cyc + F.cap / 2 + F.dsc * F.cap) });
                }
                geo.cards.push(g);
            }
        }
        // ---- NGHI PHẠM: 4 cột (tâm 103,5 / 204,5 / 306 / 406,5), hàng 235 + 151 r (tờ: 234 / 386 / 535); vòng 101 px tờ (tờ ~101,
        //      vòng sát nhau; ảnh vòng 210 px >= 209 đv hiển thị); lật mặt khi đã là thủ phạm ít nhất 1 vụ
        function suspectList() {
            var all = [], L;
            for (L in MNData.CAST) if (L !== 'V') MNData.CAST[L].forEach(function (c, i) { all.push({ L: L, i: i, name: c.name }); });
            return all;
        }
        function drawSuspects(host) {
            var all = suspectList(), guilty = MNProgress.suspects();
            var pages = Math.ceil(all.length / 12), shown = 0;
            st.page = Math.max(0, Math.min(pages - 1, st.page));
            for (var q = 0; q < all.length; q++) if (guilty[all[q].name]) shown++;
            setPill(MNText.fmt(T.spPill, shown, all.length));
            var CX = [103.5, 204.5, 306, 406.5];
            geo.people = [];
            for (var k = 0; k < 12; k++) {
                var it = all[st.page * 12 + k];
                if (!it) break;
                var mx = CX[k % 4], my = 235 + Math.floor(k / 4) * 151, x = X(mx), y = Y(my), n = guilty[it.name] || 0;
                var ava = MNArt.avatar({ L: it.L, i: it.i, name: it.name }), av = MNArt.sprite(n ? ava : 'g_sil', n ? 99 * KC : 87 * KC);
                av.setPosition(x, y);
                host.addChild(av, 2);
                if (!n) { var rg = MNArt.sprite('c_nq_ring', 101 * KC); rg.setPosition(x, y); host.addChild(rg, 3); }      // chưa lật mặt: vòng vàng
                // tên 2 từ quá rộng -> 2 dòng, tấm tên cao hơn (giãn thân dọc, giữ viền) - mép trên tấm giữ nguyên
                var who = n ? MNText.who(it.name) : '?', nm = labC(who, 14, TNAVY), two = false;
                if (nm.getContentSize().width > 84 * KC && who.indexOf(' ') > 0) {
                    two = true;
                    nm = labC(who.replace(' ', '\n'), 12, TNAVY, { align: 'center' });
                }
                MNArt.fit(nm, 84 * KC, (two ? 38 : 28) * KC);
                var ph = two ? 44 : 34, py = y - (46.5 + ph / 2) * KC;
                var pl = MNPopups._slice3('c_nq_plate', 92 * KC, ph * KC, 40, true);
                pl.setPosition(x, py);
                host.addChild(pl, 2);
                nm.setPosition(x, py);
                host.addChild(nm, 3);
                geo.people.push({ x0: x - 50.5 * KC, x1: x + 50.5 * KC, y1: y + 50.5 * KC, y0: py - ph * KC / 2 });
                if (n > 1) {
                    // thẻ THỦ PHẠM nằm trên mép trên tấm tên, không đè chữ
                    var tg = MNPopups._slice3('g_redtag', 88 * KC, 22 * KC, 40);
                    tg.setPosition(x + 1.5 * KC, y - 37.5 * KC);
                    host.addChild(tg, 4);
                    var gl = labC(MNText.fmt(T.guiltyN, n), 10, IVORY, { font: 'round' });
                    MNArt.fit(gl, 80 * KC);
                    gl.setPosition(x + 1.5 * KC, y - 37.5 * KC);
                    host.addChild(gl, 5);
                }
            }
        }
        // chạm tab / viên mức; vuốt ngang lật trang; chạm ngoài sổ = đóng
        var half = X(496) + 4, top = Y(50), bot = Y(750), down = null;
        var hitBtn = function (x, y) {
            for (var i = 0; i < p.buttons.length; i++) { var b = p.buttons[i]; if (Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2) return true; }
            return false;
        };
        var outside = function (x, y) { return Math.abs(x) > half || y > top || y < bot; };
        p.onTouch = function (phase, x, y) {
            if (phase === 'began') { down = { x: x, y: y, btn: hitBtn(x, y), out: outside(x, y) }; return !down.btn; }
            if (down && down.btn) { if (phase === 'ended') down = null; return false; }
            if (phase !== 'ended' || !down) return true;
            var d = down; down = null;
            if (d.out && outside(x, y)) { p.closeFx(); return true; }
            if (Math.abs(x - d.x) > 90 && Math.abs(x - d.x) > Math.abs(y - d.y)) { flip(x < d.x ? 1 : -1); return true; }
            for (var k = 0; k < geo.tabs.length; k++) {
                var t = geo.tabs[k];
                if (x > t.x0 && x < t.x1 && y > t.y0 && y < t.y1 + 10) {
                    if (t.id !== st.tab) { st.tab = t.id; st.page = 0; MNSound.play('select'); tabFlip(); }
                    return true;
                }
            }
            if (st.tab === 'cases' && x > geo.pill.x0 && x < geo.pill.x1 && y > geo.pill.y0 - 10 && y < geo.pill.y1 + 10) {
                st.lv = (st.lv + 1) % lvs.length; st.page = 0; MNSound.play('select'); draw();
            }
            return true;
        };
        draw();
        var vb = p.visBounds();         // anh 03/12: khối thật (sổ + biển trang dưới) giữa vùng an toàn
        placeBook(p, owner, vb ? vb.top : Y(50), vb ? vb.bot : Y(750));
        p.open();
        openFx();
        p._st = st; p._draw = draw; p._flip = flip; p._tabFlip = tabFlip;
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
        // soát 07/12: chữ ghi XP TỔNG / mốc hạng kế ("1,240 / 2,500 XP") mà ruột tính theo đoạn trong hạng (40 / 1300 = 3 %) ->
        // thanh gần rỗng, đọc như sai số. Ruột = cùng tỉ lệ với chữ (như tờ gc_s4: 1,240 / 2,000 ruột ~62 %)
        var f = rk.next ? rk.xp / Math.max(1, rk.to) : 1;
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
        p.place(N(820), N(1505)); p.centerVis();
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
            if (owner._coinSet) owner._coinSet();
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
        p.onBack = function () { done(false); };      // soát 07/12: Back Android trước đây không làm gì (kẹt) -> Back = NHẬN
        p.place(N(800), N(1505)); p.centerVis();
        p.open();
        MNSound.play('win');
        return p;
    }

    return { casebook: casebook, profile: profile, rankUp: rankUp, K: K };
})();
