// FILE: src/jsGames/ManorMysteries/MNStoryUI.js
/**
 * Màn cốt truyện (mockup A / B / C anh duyệt 12/12, kit Codex st_* - tools/mn/cut_story_kit.py). Chữ ở MNStory (EN + VI, *từ khoá*).
 *   tracker(owner, c, cb)  BẢNG CHƯƠNG sau mỗi vụ đã giải (mockup C trái): Hale + bóng thoại theo tiến độ, đường 9 ô vụ (SOLVED /
 *                          NEXT), ô vụ chốt = tranh chương + khoá + phần thưởng "mảnh di chúc n/15", thanh n / N, nút VỤ TIẾP.
 *   strip(B, c, top)       dải tiến độ chương dưới HUD trong bàn (mockup C phải): CHAPTER n, 10 chấm (xong / đang chơi / vụ chốt), k / N.
 *   finale(owner, c, cb)   chốt chương: thủ phạm vụ chốt khai + MẢNH DI CHÚC (chương thắng) | THƯ TRÊU + bóng kẻ gian + DẤU VẾT MỚI
 *                          -> LÀ AI? (đoán) / ĐỂ SAU (chương thua, mockup A). Chương 15: lời thú tội -> màn kết (lộ mặt, hành trình
 *                          đoán, danh hiệu).
 *   guess(owner, c, cb)    đoán kẻ chủ mưu (mockup B phải): dấu vết đã có, nghi phạm đã gặp + "người chưa lộ mặt", hồ sơ người đang chọn.
 *   evidence(owner)        BẢNG CHỨNG CỨ (mockup B trái): DI CHÚC 15 ô + bảng gỗ bần dấu vết + nghi phạm; chạm để đọc.
 */
var MNStoryUI = (function () {
    var C = MNArt.C, NAVY = cc.color(22, 30, 56), INK = cc.color(12, 18, 44);
    var ICON = ['st_ic_oil', 'st_ic_glove', 'st_ic_quill', 'st_ic_sched', 'st_ic_key'];     // theo chỉ số dấu vết MNStory.clue

    function S() { return MNStory.T(); }
    function fmt() { return MNText.fmt.apply(null, arguments); }
    function plain(s) { return String(s).replace(/\*/g, ''); }
    /** Chữ có *từ khoá* đỏ rượu (Merriweather Black), neo giữa. */
    function rich(str, sz, col, maxW, center) {
        var ro = { font: 'black', bfont: 'black', bcol: C.burgundy, keep: true, center: !!center }, ls = String(str).split('\n');
        if (ls.length === 1) {
            var r = MNArt.rich(str, sz, col || NAVY, maxW || 1e5, 1.2, ro);
            r.setAnchorPoint(0.5, 0.5);
            r.setCascadeOpacityEnabled(true);
            return r;
        }
        // \n = xuống dòng sẵn (MNArt.rich không tự hiểu): mỗi dòng một khối, xếp chồng, canh giữa / trái
        var nd = new cc.Node(), parts = [], w = 0, h = 0, i;
        nd.setCascadeOpacityEnabled(true);
        for (i = 0; i < ls.length; i++) { var q = MNArt.rich(ls[i], sz, col || NAVY, maxW || 1e5, 1.2, ro); parts.push(q); w = Math.max(w, q.getContentSize().width); h += q.getContentSize().height; }
        var y = h;
        for (i = 0; i < parts.length; i++) {
            var cs = parts[i].getContentSize();
            parts[i].setAnchorPoint(center ? 0.5 : 0, 1); parts[i].setPosition(center ? w / 2 : 0, y); y -= cs.height;
            nd.addChild(parts[i]);
        }
        nd.setContentSize(cc.size(w, h));
        nd.setAnchorPoint(0.5, 0.5);
        nd._fs = sz;
        return nd;
    }
    /** Tâm nét chữ so tâm node rich (đv, + = nét cao hơn tâm node): đo trên ảnh render (tools/mn story_ink) ~ +0,06 cỡ mỗi dòng. */
    /** Chữ VIẾT TAY (Dancing Script) cho di chúc / thư như mockup comic: một màu mực (mockup không tô màu; nhãn rich đo sai độ rộng
     *  font này -> hở chữ), xuống dòng theo maxW, canh giữa. */
    function hand(str, sz, col, maxW, step) {
        if (!step) {
            var r = MNArt.label(plain(str), sz, col || INK, { font: 'hand', w: maxW, align: 'center' });
            r._fs = sz; r._inkK = 0.02;
            return r;
        }
        // anh 14/12 "các dòng nên sát nhau hơn": tự xuống dòng ở dấu cách, xếp dòng cách nhau step x cỡ chữ (dòng LabelTTF font tay rất thưa)
        var ws = plain(str).split(' '), ls = [], cur = '';
        var wOf = function (t) { return MNArt.label(t, sz, col || INK, { font: 'hand' }).getContentSize().width; };
        for (var i = 0; i < ws.length; i++) {
            var t = cur ? cur + ' ' + ws[i] : ws[i];
            if (cur && wOf(t) > maxW) { ls.push(cur); cur = ws[i]; } else cur = t;
        }
        if (cur) ls.push(cur);
        if (ls.length > 1 && ls[ls.length - 1].indexOf(' ') < 0) {      // dòng cuối 1 chữ: kéo bớt 1 chữ dòng trên xuống
            var pv = ls[ls.length - 2].split(' ');
            if (pv.length > 2) { ls[ls.length - 1] = pv.pop() + ' ' + ls[ls.length - 1]; ls[ls.length - 2] = pv.join(' '); }
        }
        var n = new cc.Node(), labs = ls.map(function (q) { return MNArt.label(q, sz, col || INK, { font: 'hand' }); });
        var W = 0, lh = sz * step, H0 = labs[0].getContentSize().height, H = lh * (labs.length - 1) + H0;
        labs.forEach(function (q) { W = Math.max(W, q.getContentSize().width); });
        n.setAnchorPoint(0.5, 0.5);
        n.setContentSize(cc.size(W, H));
        n.setCascadeOpacityEnabled(true);
        labs.forEach(function (q, j) { q.setPosition(W / 2, H - H0 / 2 - j * lh); n.addChild(q); });
        n._fs = sz; n._inkK = 0.02;
        return n;
    }
    // chữ tay trên giấy: cỡ lớn nhất (bước 2) mà khối chữ dòng khít (1,08) vừa w x h; dòng xuống ở chính bề rộng w
    function handFit(str, sz0, w, h) {
        var r = null;
        for (var sz = sz0; sz >= 24; sz -= 2) { r = hand(str, sz, INK, w, 1.08); if (r.getContentSize().height <= h) break; }
        MNArt.fit(r, w, h);
        return r;
    }
    function inkDy(r) { return (r._inkK || 0.06) * (r._fs || 0) * (r.getScaleY ? r.getScaleY() : 1); }
    /** Tên trên dải giấy polaroid (tâm dải = cy): tên dài có dấu cách xuống 2 dòng khít như mockup; cỡ chung vừa w x h. */
    function polaName(p, str, x, cy, w, h, rot, z) {
        str = String(str).toUpperCase();
        var ls = [str];      // anh 13/12: tên 1 dòng như mockup (không xuống dòng)
        var labs = ls.map(function (t) { return MNArt.label(t, 40, TTL, { font: 'black', thick: 0.9 }); }), k = 1;      // tên dài: nét Bold hẹp hơn Black + ép ngang -> chữ to, gọn 1 dòng
        var lh = h / ls.length;
        var kh = 1e9, kw = 1e9;
        labs.forEach(function (q) { kw = Math.min(kw, w * 0.98 / MNArt.w(q)); kh = Math.min(kh, lh * 0.6 / (q._fs * 0.74)); });      // mockup: nét chữ ~60 % cao dải giấy
        k = Math.min(kw, kh); var ky = Math.max(k, Math.min(kh, kw / 0.75));      // tên dài (COLONEL CRANE): ép ngang tới 75 %, giữ cao chữ
        var a = rot * Math.PI / 180;
        labs.forEach(function (q, i) {
            q.setScale(q.getScaleX() * k, q.getScaleY() * ky);
            var dy = ls.length > 1 ? (i ? -1 : 1) * lh * 0.5 : 0, ox = dy * Math.sin(a), oy = dy * Math.cos(a);
            q.setRotation(rot);
            p.add(q, x + ox, cy + oy - MNPopups.capDy('black', q._fs * q.getScaleY()), z || 6);
        });
        return labs;
    }
    function charOf(name) {
        var K = MNData.CAST;
        for (var L in K) if (K.hasOwnProperty(L)) for (var i = 0; i < K[L].length; i++) if (K[L][i].name === name) return { L: L, name: name };
        return null;
    }
    /** Thủ phạm vụ chốt (vụ cuối) của chương c: { L, name } | null. */
    function culprit(c) {
        var ch = MNProgress.chapter(c), k = ch.cases[ch.cases.length - 1], P = k ? MNLevels.info(k.lv, k.idx) : null;
        return P && P.chars && P.chars[P.murderer] ? P.chars[P.murderer] : null;
    }
    function keyTitle(c) { return MNText.title(MNStory.KEY_TITLE[(c - 1) % 15]); }

    // ---------------------------------------------------------------- mảnh dựng chung
    /** Tấm giấy viền vàng st_parch kéo dọc (giữ 2 đầu hoa văn), tâm (0, y). */
    function panel(p, W, H, y, name) {
        var cap = 118;
        return p.add(MNPopups._slice3(name || 'st_parch', W, H, cap, true, cap), 0, y, 1);
    }
    /** 9 mảnh (giữ 4 góc + độ dày viền, giãn cạnh / lòng): ảnh name, cỡ W x H đv, cap = px góc trong ảnh, k = tỉ lệ góc. */
    var TTL = cc.color(8, 30, 36), BDK = cc.color(236, 232, 228);      // màu chữ tiêu đề bảng (chấm mockup), nhuộm tối cork
    /** Ngắt 2 dòng ở dấu cách giữa câu (mockup: I SUSPECT / THIS ONE). */
    function half2(str) { var w = String(str).split(' '); if (w.length < 2) return str; var h = Math.ceil(w.length / 2); return w.slice(0, h).join(' ') + '\n' + w.slice(h).join(' '); }
    /** Điểm nối dây trên mép ô ảnh (x, y, w, h) hướng về thẻ giữa (tx, ty): ô ở trên / dưới -> mép đáy / đỉnh, ô ngang -> mép cạnh. */
    function edgeTo(x, y, w, h, tx, ty) {
        var dx = tx - x, dy = ty - y;
        if (Math.abs(dy) > h * 0.5) return { x: x + Math.max(-w * 0.3, Math.min(w * 0.3, dx * 0.35)), y: y + (dy > 0 ? 1 : -1) * h * 0.46 };
        return { x: x + (dx > 0 ? 1 : -1) * w * 0.46, y: y };
    }
    /** Chữ rich ngắt dòng ĐỀU (không để dòng cuối 1 chữ): đo 1 dòng, chia đều số dòng cần. */
    function richBal(str, sz, col, maxW, slack) {
        var one = rich(str, sz, col, 1e5, true), w1 = MNArt.w(one);
        if (w1 <= maxW) return one;
        var n = Math.ceil(w1 / maxW);
        return rich(str, sz, col, Math.min(maxW, w1 / n + sz * (slack || 1.2)), true);
    }
    function nine(name, W, H, cap, k) {
        var n = new cc.Node(), sz = MNArt.sprite(name).getContentSize(), sw = sz.width, sh = sz.height, c = cap * k;
        n.setContentSize(cc.size(W, H)); n.setAnchorPoint(0.5, 0.5); n.setCascadeOpacityEnabled(true); n._bs = [1, 1];
        var mw = sw - 2 * cap, mh = sh - 2 * cap, ix = [0, cap, sw - cap], iw = [cap, mw, cap], iy = [0, cap, sh - cap], ih = [cap, mh, cap];
        var ox = [c / 2, W / 2, W - c / 2], oy = [H - c / 2, H / 2, c / 2], kx = [k, (W - 2 * c + 2) / mw, k], ky = [k, (H - 2 * c + 2) / mh, k];
        for (var r = 0; r < 3; r++) for (var q = 0; q < 3; q++) {
            var sp = MNArt.sprite(name);
            sp.setTextureRect(cc.rect(ix[q], iy[r], iw[q], ih[r]));
            sp.setScale(kx[q], ky[r]); sp.setPosition(ox[q], oy[r]);
            n.addChild(sp, q === 1 || r === 1 ? 0 : 1);
        }
        return n;
    }
    /** Ruy băng đỏ c_nq_rib + tiêu đề kem giữa lòng (như popup xác nhận). */
    /**
     * Chữ cong theo cung y = -k x² (tâm chữ tại gốc, hai đầu võng xuống): mỗi ký tự một nhãn (giữ viền), đặt nối nhau theo bề rộng đo,
     * xoay theo tiếp tuyến; cả cụm thu cho vừa maxW x maxH. Trả node (._fs cỡ chữ, ._k tỉ lệ thu).
     */
    function arcLabel(str, sz, col, o, maxW, maxH, k) {
        var n = new cc.Node(), cs = [], W = 0, H = 0, sp = sz * 0.3;
        n.setCascadeOpacityEnabled(true);
        for (var i = 0; i < str.length; i++) {
            var ch = str.charAt(i);
            if (ch === ' ') { cs.push({ w: sp }); W += sp; continue; }
            var l = MNArt.label(ch, sz, col, o), lw = l.getContentSize().width * l.getScaleX();
            cs.push({ l: l, w: lw }); W += lw; H = Math.max(H, l.getContentSize().height * l.getScaleY());
        }
        var q = Math.min(1, maxW / Math.max(1, W), maxH / Math.max(1, H)), x = -W * q / 2;
        cs.forEach(function (c) {
            var w = c.w * q, cx = x + w / 2;
            if (c.l) {
                c.l.setScale(c.l.getScaleX() * q);
                c.l.setPosition(cx, -k * cx * cx);
                c.l.setRotation(Math.atan(2 * k * cx) * 180 / Math.PI);
                n.addChild(c.l);
            }
            x += w;
        });
        n.setContentSize(cc.size(W * q, H * q));
        n._fs = sz; n._k = q; n._font = o.font;
        return n;
    }
    function ribbon(p, str, y, w) {
        var rib = new cc.Node(), rs = MNArt.sprite('c_nq_rib', w || 720);
        rib.setCascadeOpacityEnabled(true);
        rib.addChild(rs, 0);
        var tl = MNArt.label(plain(str), 60, C.cream, { font: 'black', outline: cc.color(96, 12, 18) });
        MNArt.fit(tl, MNArt.w(rs) * 0.66, 74);
        tl.setPosition(0, MNPopups.slotLabelY(tl, tl._fs, tl._font, 'c_nq_rib', MNArt.w(rs), MNArt.h(rs), 0, 0));
        rib.addChild(tl, 1);
        tl._title = true; rs._titlePlaque = { name: 'c_nq_rib', w: MNArt.w(rs), h: MNArt.h(rs), cap: 0, sprite: true };
        p.add(rib, 0, y, 9);
        rib._t = tl;
        return rib;
    }
    /** Hale ló (trái) + bóng thoại tt_bubble (đuôi trái-dưới trỏ Hale) chữ rich; trả { hale, bub, text }. */
    function haleSay(p, str, y, bw) {
        bw = bw || 600;
        var bh = bw * 491 / 1126, bx = 150, hx = bx - bw / 2 - 120;
        var hl = p.art('hale_peek', 250, hx, y - 20, 3);
        var bub = p.art('tt_bubble', bw, bx, y + 10, 3);
        // thân bóng (không đuôi): x 4..97 %, y 3..80 % ảnh tính từ trên
        var tx = rich(str, 38, NAVY, bw * 0.8, false);
        MNArt.fit(tx, bw * 0.84, bh * 0.62);
        p.add(tx, bx + bw * 0.015, y + 10 + bh * (0.5 - 0.415), 4);
        return { hale: hl, bub: bub, text: tx };
    }
    function btn(p, img, w, x, y, str, cb) {
        var b = p.button(img, w, x, y, str, cb, { sound: 'button', size: 54, textW: w * 0.74, h: 118 });
        return b;
    }
    function stamp(n, delay) {
        var s = n.getScale();
        n.setScale(s * 2.2); n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.2, s).easing(cc.easeIn(2))),
            cc.callFunc(function () { MNSound.play('mark'); MNUi.Fx.squash(n); })));
    }
    /** Chạm trong popup: list [{x, y, w, h, cb}] (toạ độ hộp). */
    function taps(p, list, fx) {
        var down = -1;
        var hit = function (x, y) {
            for (var i = 0; i < list.length; i++) { var q = list[i]; if (Math.abs(x - q.x) <= q.w / 2 && Math.abs(y - q.y) <= q.h / 2) return i; }
            return -1;
        };
        p.onTouch = function (phase, x, y) {
            if (phase === 'began') { down = hit(x, y); return down >= 0; }
            if (phase === 'ended' && down >= 0) { var i = hit(x, y), d = down; down = -1; if (i === d) { if (fx) tapFx(p, list[i]); list[i].cb(); } return true; }
            return down >= 0;
        };
        p._taps = list;
    }
    // anh 14/12 "có action nhẹ khi click vào phần nào đó": quầng vàng mềm loé lên rồi tắt đúng ô vừa chạm (khung / ảnh / chữ là các nút
    // rời nhau nên không nghiêng riêng khung - lệch chữ)
    function tapFx(p, q) {
        var g = MNArt.sprite('eb_wglow2', q.w * 1.35, q.h * 1.35);
        g.setBlendFunc(cc.SRC_ALPHA, cc.ONE); g.setOpacity(0); g.setPosition(q.x, q.y);
        p.box.addChild(g, 3);
        g.runAction(cc.sequence(cc.fadeTo(0.08, 230), cc.fadeOut(0.35), cc.callFunc(function () { g.removeFromParent(true); })));
    }

    // ---------------------------------------------------------------- [1] BẢNG CHƯƠNG (mockup C trái - GHÉP ĐÚNG TỜ, anh 12/12)
    /**
     * Tờ manor-art/story/mk/mockC.png, màn trái x 167..766 / y 12..1006 (600 x 995 px, mtrk_600.png). Mọi khối = hộp đo trên tờ
     * [x0, x1, y0, y1] (px màn tờ, y xuống), quy về đv hộp popup: K = 1,8 (màn tờ 600 px = 1080 đv), gốc = tâm khung (277, 497).
     * Mảnh = kit Codex tách thẳng từ tờ (manor-art/story/kt, tools/mn/cut_story_kit.py kt): st2_panel (khung xanh viền vàng + chóp),
     * st2_rib + st2_plq (ruy băng + tấm tên), st2_bub (bóng thoại), st2_sheet (giấy rách), st2_tile / _ok / _cur (ô vụ thường / đã phá
     * viền xanh / đang tới sáng), st2_next, st2_solved, st2_step (1 cặp dấu chân, rải theo đường cong đo trên tờ), st2_key (khung vụ
     * chốt), st2_pframe (khung tranh vòm), st2_badge + st2_letter (nhãn thưởng), st2_lock, st2_bar + st2_fill (thanh), st2_btn (nút).
     * Hale: hale_peek (đã có), khớp theo chiều cao tờ. Chữ: cỡ = cao chữ hoa đo trên tờ (Merriweather Black chữ hoa 0,74 cỡ).
     * Bóng thoại = câu cổ vũ (anh 12/12: không nhắc mảnh di chúc). o.browse (bản đồ): chạm ô = chơi vụ đó, VỤ TIẾP | ĐÓNG, rương sao.
     */
    var MT = {
        K: 1.8, CX: 277, CY: 497,
        panel: [22, 532, 45, 949], rib: [48, 506, 40, 160], ribTx: [270, 95, 30], plq: [145, 418, 128, 170], plqTx: [277, 150, 17],
        hale: [46, 218, 152, 338], bub: [226, 512, 180, 314], bubTx: [0, 0, 18, 236],
        sheet: [50, 506, 320, 780],
        tileX: [143, 282, 417], tileY: [375, 461, 544], tile: [82, 74], numDy: -9, numCap: 28,
        solved: [143, 386, 73, -8], next: [285, 395, 80],
        // đường dấu chân (px tờ): mỗi đoạn = danh sách điểm, rải cặp chân mỗi ~15 px
        path: [[[195, 384], [240, 382]], [[325, 382], [375, 380]], [[458, 392], [476, 412], [474, 438], [458, 456]],
               [[378, 462], [325, 462]], [[240, 462], [188, 462]], [[106, 470], [84, 492], [86, 520], [100, 540]],
               [[185, 545], [240, 545]], [[325, 545], [378, 545]], [[458, 552], [476, 572], [470, 598]]],
        stepW: 40,
        key: [80, 475, 589, 783], pframe: [87, 256, 596, 774], pic: [100, 243, 612, 765], lock: [187, 711, 24],
        keyN: [355, 617, 26], keyDiv: [355, 640, 130], keyT: [358, 671, 20, 178],
        badge: [259, 459, 702, 764], letter: [297, 734, 62], badgeTx: [389, 733, 13, 108, 50],
        bar: [66, 490, 796, 830], barTx: [281, 813, 14],
        btn: [111, 445, 847, 914], btnTx: [278, 880, 30]
    };
    function tracker(owner, c, cb, o) {
        o = o || {};
        var ST = S(), T = MNText.T, ch = MNProgress.chapter(c), n = ch.n, m = Math.max(0, n - 1), done = ch.done, BR = !!o.browse, K = MT.K;
        var p = new MNUi.Pop(owner, 960, 1700, { panel: false, closable: false, dim: 150 });
        var X = function (sx) { return (sx - MT.CX) * K; }, Y = function (sy) { return (MT.CY - sy) * K; };
        // ảnh vào đúng hộp tờ [x0, x1, y0, y1] (co theo cả 2 chiều - mảnh Codex tách từ chính tờ nên tỉ lệ gần đúng)
        var box = function (name, b, z) {
            var s = MNArt.sprite(name), cs = s.getContentSize();
            s.setScale((b[1] - b[0]) * K / cs.width, (b[3] - b[2]) * K / cs.height);
            return p.add(s, X((b[0] + b[1]) / 2), Y((b[2] + b[3]) / 2), z);
        };
        // khung có đầu hoa văn: kéo 3 mảnh dọc (giữ chóp + góc, chỉ giãn thân) vào đúng hộp tờ
        var boxV = function (name, b, z, c1, c2) {
            return p.add(MNPopups._slice3(name, (b[1] - b[0]) * K, (b[3] - b[2]) * K, c1, true, c2), X((b[0] + b[1]) / 2), Y((b[2] + b[3]) / 2), z);
        };
        var cap = function (str, capPx, col, o2) {            // nhãn theo cao chữ hoa đo trên tờ
            o2 = o2 || {};
            return MNArt.label(str, capPx * K / 0.74, col, { font: o2.font || 'black', outline: o2.outline, w: o2.w, align: o2.align });
        };
        boxV('st2_panel', MT.panel, 1, 150, 110);
        box('st2_rib', MT.rib, 8);
        var rt = cap(fmt(T.chapterNo, c), MT.ribTx[2], cc.color(255, 236, 180), { outline: cc.color(96, 12, 18) });
        MNArt.fit(rt, (MT.rib[1] - MT.rib[0]) * K * 0.62, 0);
        p.add(rt, X(MT.ribTx[0]), Y(MT.ribTx[1]), 9);
        var pq = box('st2_plq', MT.plq, 9);
        var sub = cap(MNChapter.chName(c), MT.plqTx[2], NAVY);
        MNArt.fit(sub, (MT.plq[1] - MT.plq[0]) * K * 0.84, 0);
        p.add(sub, X(MT.plqTx[0]), Y(MT.plqTx[1]), 10);
        // Hale (cao = hộp tờ) + bóng thoại
        var hl = MNArt.sprite('hale_peek'), hs0 = (MT.hale[3] - MT.hale[2]) * K / hl.getContentSize().height;
        hl.setScale(hs0);
        p.add(hl, X((MT.hale[0] + MT.hale[1]) / 2), Y((MT.hale[2] + MT.hale[3]) / 2), 3);
        box('st2_bub', MT.bub, 4);
        var mids = ST.trkMid, line = ch.complete ? (MNProgress.chapChest(c).ready ? ST.trkChest : ST.trkDone) : done === 0 ? ST.trkZero : done === 1 ? ST.trkFirst : done >= m ? ST.trkKey : mids[done % mids.length];
        var bt = rich(line, MT.bubTx[2] * K / 0.74, NAVY, MT.bubTx[3] * K, true), bw0 = MT.bub[1] - MT.bub[0], bh0 = MT.bub[3] - MT.bub[2];
        MNArt.fit(bt, MT.bubTx[3] * K, (188 - 29) / 221 * bh0 * K * 0.78);
        p.add(bt, X(MT.bub[0] + bw0 * (42 + 421) / 2 / 458), Y(MT.bub[2] + bh0 * (29 + 188) / 2 / 221) - inkDy(bt), 5);
        MNUi.Fx.tell(bt, 0.35, 40);      // anh 14/12 (feeling): lời Hale kể dần
        // giấy rách (đè chân Hale như tờ)
        var sheet = boxV('st2_sheet', MT.sheet, 4, 60, 60);
        // dấu chân theo đường cong tờ: rải đều theo chiều dài, xoay theo hướng đi
        var steps = function (pts) {
            var segs = [], L = 0, i;
            for (i = 0; i + 1 < pts.length; i++) { var d = Math.sqrt(Math.pow(pts[i + 1][0] - pts[i][0], 2) + Math.pow(pts[i + 1][1] - pts[i][1], 2)); segs.push(d); L += d; }
            var nS = Math.max(2, Math.round(L / 24));
            for (var k = 0; k < nS; k++) {
                var t = (k + 0.5) / nS * L, j = 0;
                while (j < segs.length - 1 && t > segs[j]) { t -= segs[j]; j++; }
                var a = pts[j], b = pts[j + 1], f = t / segs[j], x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
                var st = MNArt.sprite('st2_step', MT.stepW * K);
                st.setRotation(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
                p.add(st, X(x), Y(y), 5);
            }
        };
        var nRows = Math.ceil(m / 3);
        for (var pi = 0; pi < MT.path.length; pi++) if (pi < 3 * nRows) steps(MT.path[pi]);
        // ô vụ
        var nxt = -1, i;
        for (i = 0; i < ch.cases.length; i++) if (!MNSave.isSolved(ch.cases[i].lv, ch.cases[i].idx)) { nxt = i; break; }
        var just = -1;
        for (i = 0; i < n; i++) if (owner.lv === ch.cases[i].lv && owner.idx === ch.cases[i].idx) just = i;      // n: cả vụ chốt (thanh 9 -> 10)
        var pos = [], tiles = [];
        for (i = 0; i < m; i++) {
            var r = Math.floor(i / 3), k2 = i % 3, col = r % 2 ? 2 - k2 : k2, sx = MT.tileX[col], sy = MT.tileY[Math.min(2, r)] + (r > 2 ? (r - 2) * 84 : 0);
            pos.push({ x: X(sx), y: Y(sy), sx: sx, sy: sy });
            var cs = ch.cases[i], sv = MNSave.isSolved(cs.lv, cs.idx), cur = i === nxt;
            var tb = [sx - MT.tile[0] / 2, sx + MT.tile[0] / 2, sy - MT.tile[1] / 2, sy + MT.tile[1] / 2];
            // ô sáng: ảnh 331 x 306 có quầng tia, phần ô ở x 50..275 / y 67..241 -> hộp ảnh suy từ hộp ô
            var gx = MT.tile[0] / 193, gy = MT.tile[1] / 153;
            var tt = box(cur ? 'st2_tile_cur' : sv ? 'st2_tile_ok' : 'st2_tile', cur ? [tb[0] - 66 * gx, tb[0] + 265 * gx, tb[2] - 81 * gy, tb[2] + 225 * gy] : tb, 6);
            if (cur && !BR) MNUi.Fx.breathe(tt, 0.03, 1.2, 0.8);
            tiles.push(tt);
            var nl = cap(String(i + 1), MT.numCap, NAVY);
            p.add(nl, X(sx), Y(sv || cur ? sy + MT.numDy : sy) - MNPopups.capDy('black', nl._fs * nl.getScaleY()), 7);
            if (sv) {
                var sp = MNArt.sprite('st2_solved', MT.solved[2] * K);
                sp.setRotation(-MT.solved[3]);
                p.add(sp, X(sx + MT.solved[0] - MT.tileX[0]), Y(sy + MT.solved[1] - MT.tileY[0]), 8);
                if (i === just) stamp(sp, 0.35);
            }
            if (cur) { var tg = p.add(MNArt.sprite(r % 2 ? 'st2_next_l' : 'st2_next', MT.next[2] * K), X(sx + (r % 2 ? -1 : 1) * (MT.next[0] - MT.tileX[1])), Y(sy + MT.next[1] - MT.tileY[0]), 8); MNUi.Fx.popIn(tg, just >= 0 ? 0.75 : 0.2); }      // hàng 2, 4.. đi phải -> trái: mũi tên quay trái (anh 12/12)
        }
        // tấm vụ chốt
        var kdone = n > 0 && MNSave.isSolved(ch.cases[n - 1].lv, ch.cases[n - 1].idx), kcur = nxt === n - 1;
        var fr = boxV('st2_key', MT.key, 6, 70, 70);
        if (kcur) MNUi.Fx.breathe(fr, 0.015, 1.2, 0.5);
        var pic = MNArt.sprite(MNChapter.pic(c)), pcs = pic.getContentSize(), pw = (MT.pic[1] - MT.pic[0]) * K, ph = (MT.pic[3] - MT.pic[2]) * K;
        // tranh chương cắt GIỮA theo tỉ lệ cửa sổ vòm (không méo)
        var cw = Math.min(pcs.width, pcs.height * pw / ph), chh = cw * ph / pw;
        pic.setTextureRect(cc.rect((pcs.width - cw) / 2, (pcs.height - chh) / 2, cw, chh));
        pic.setScale(pw / cw);
        p.add(pic, X((MT.pic[0] + MT.pic[1]) / 2), Y((MT.pic[2] + MT.pic[3]) / 2), 7);
        if (!kdone) pic.setColor(cc.color(170, 160, 150));
        box('st2_pframe', MT.pframe, 8);
        if (!kdone) p.add(MNArt.sprite('st2_lock', MT.lock[2] * K), X(MT.lock[0]), Y(MT.lock[1]), 9);
        p.add(cap(String(n), MT.keyN[2], NAVY), X(MT.keyN[0]), Y(MT.keyN[1]), 8);
        p.add(MNArt.sprite('c_sv_divider', MT.keyDiv[2] * K), X(MT.keyDiv[0]), Y(MT.keyDiv[1]), 8);
        var kts = keyTitle(c).toUpperCase(), kt = cap(kts, MT.keyT[2], C.burgundy);
        if (MNArt.w(kt) > MT.keyT[3] * K * 1.15) kt = cap(kts, MT.keyT[2], C.burgundy, { w: MT.keyT[3] * K, align: 'center' });
        MNArt.fit(kt, MT.keyT[3] * K, 54 * K);
        p.add(kt, X(MT.keyT[0]), Y(MT.keyT[1]), 8);
        box('st2_badge', MT.badge, 8);
        p.add(MNArt.sprite('st2_letter', MT.letter[2] * K), X(MT.letter[0]), Y(MT.letter[1]), 9);
        var rwStr = !ch.complete ? fmt(ST.rewardS, c) : MNStory.won(c) ? fmt(ST.rewardGotS, c) : fmt(ST.rewardLostS, c);
        var rw = rich(rwStr, MT.badgeTx[2] * K / 0.74, NAVY, 300 * K, true);
        MNArt.fit(rw, MT.badgeTx[3] * K, MT.badgeTx[4] * K);
        p.add(rw, X(MT.badgeTx[0]), Y(MT.badgeTx[1]) - inkDy(rw), 10);
        // thanh n / N ngắn lại chừa rương chương bên phải (anh 15/12: rương hiện cả lúc đang chơi chương, không chỉ khi xem từ bản đồ)
        var bb = [MT.bar[0], MT.bar[1] - 56, MT.bar[2], MT.bar[3]];
        box('st2_bar', bb, 6);
        // anh 15/12 "thanh xanh vẫn lệch nhẹ, soi kĩ": khớp theo ĐO PIXEL (trước đặt hệ số theo mắt). st2_bar 656 x 72: lòng rãnh
        // (trong vạch nâu) x 31..623, y 17..53 -> tâm (327, 35), tâm ảnh (328, 36). st2_fill 600 x 53: phần xanh (alpha > 128)
        // x 4..596, y 3..49 -> rộng 593 / cao 47, tâm (300, 26) cao hơn tâm ảnh 0,5 px. Xanh phủ đúng lòng rãnh.
        var bW = bb[1] - bb[0], bH = bb[3] - bb[2], sx = bW * K / 656, sy = bH * K / 72;
        var gx = X((bb[0] + bb[1]) / 2) - 1 * sx, gy = Y((bb[2] + bb[3]) / 2) + 1 * sy;
        // đo render 15/12: đáy hở 2 đv (mép xanh viền tối bán trong) -> cao thêm, hạ tâm 1 đv; anh 15/12 "phía trên vẫn hở" (máy
        // khác cỡ, ảnh nội suy): xanh đè hẳn lên vạch nâu trên / dưới thêm 1,5 đv mỗi phía cho mọi độ phân giải
        var fW = 593 * sx * 600 / 593, fH = (37 * sy + 5) * 53 / 47;
        var fl = MNPopups.bar3('st2_fill', fW, fH);
        fl.setPercentage(100 * Math.max(0, done - (just >= 0 ? 1 : 0)) / Math.max(1, n));
        p.add(fl, gx, gy - 0.5 * fH / 53 - 1, 7);
        if (just >= 0) p.layer.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
            var t0 = Date.now(), a0 = fl.getPercentage(), b0 = 100 * done / Math.max(1, n), U = cc.Node.extend({ update: function () {
                var e = Math.min(1, (Date.now() - t0) / 450);
                fl.setPercentage(a0 + (b0 - a0) * e);
                if (e >= 1) this.unscheduleUpdate();
            } });
            var u = new U(); p.box.addChild(u); u.scheduleUpdate();
        })));
        var bx = (X(bb[0]) + X(bb[1])) / 2;
        // anh 12/12 "text đen nhìn khó": chữ sáng viền tối - chưa đầy kem trắng viền nâu sẫm, đầy vàng kim viền xanh sẫm
        var bfull = done >= n;
        p.add(cap(done + ' / ' + n, MT.barTx[2], bfull ? cc.color(255, 226, 110) : cc.color(255, 250, 235), { outline: bfull ? cc.color(16, 60, 22) : cc.color(52, 30, 14) }), bx, Y(MT.barTx[1]), 8);
        // nút
        var play = function (ii) {
            var q = ch.cases[ii];
            if (!q) return;
            if (!MNSave.isOpen(q.lv, q.idx)) { MNSound.play('wrong'); MNPopups.toast(owner, fmt(T.chLocked, MNChapter.chName(MNProgress.curChapter()))); return; }
            MNSound.play('button');
            p.closeFx(function () { if (owner.scene && owner.scene.startCase) owner.scene.startCase(q.lv, q.idx); });
        };
        // anh 15/12: xong chương (sau vụ chốt) mà rương chương chưa mở -> nút MỞ RƯƠNG (mở xong thành TIẾP TỤC sang cảnh chốt)
        var CKW = !BR && ch.complete && MNProgress.chapChest(c).ready;
        var goLb = BR && ch.complete ? ST.close : CKW ? T.chestOpen : !BR && ch.complete ? ST.cont : done >= m ? ST.keyCase : T.nextCase;
        var gn = MNArt.sprite('st2_btn'), gcs = gn.getContentSize(), gw = (MT.btn[1] - MT.btn[0]) * K, gh = (MT.btn[3] - MT.btn[2]) * K;
        var gnode = new cc.Node();
        gnode.setContentSize(cc.size(gw, gh)); gnode.setAnchorPoint(0.5, 0.5); gnode.setCascadeOpacityEnabled(true); gnode._bs = [1, 1];
        gn.setScale(gw / gcs.width, gh / gcs.height); gn.setPosition(gw / 2, gh / 2); gnode.addChild(gn, 0);
        var gl = cap(goLb, MT.btnTx[2], cc.color(255, 248, 225), { outline: cc.color(20, 70, 20) });
        MNArt.fit(gl, gw * 0.8, 0);
        gl.setPosition(gw / 2, gh / 2 + 2); gnode.addChild(gl, 2); gl._str = goLb;
        var go = MNPopups._nodeBtn(p, gnode, X((MT.btn[0] + MT.btn[1]) / 2), Y((MT.btn[2] + MT.btn[3]) / 2), function () {
            if (CKW && MNProgress.chapChest(c).ready) { openChest(); return; }
            if (!BR) { p.closeFx(cb); return; }
            if (ch.complete || nxt < 0) p.closeFx(); else play(nxt);
        }, 9);
        MNUi.Fx.breathe(gnode, 0.03, 1.4, 1.0, [1, 1]);
        // RƯƠNG CHƯƠNG (anh 12/12 "rương vào sát thanh"; 14/12 rương CỦA CHƯƠNG NÀY, mở khi xong chương; 15/12 "rương rất bé - to ra,
        // đè một chút vào cuối thanh; đang chơi chương (vụ 4/10) cũng không thấy"): rộng 140 đv, đè 28 đv lên đầu phải thanh, tâm cao
        // hơn tâm thanh 6 đv (không chạm nút dưới). Số vụ đã phá trùng chữ "n / N" trên thanh -> bỏ nhãn số dưới rương; đã nhận = tick
        // vàng; đủ: lắc + tia sáng xoay + lấp lánh
        var chest = null, CHW = 140, chx = X(bb[1]) + CHW / 2 - 28, chy = Y((MT.bar[2] + MT.bar[3]) / 2) + 6;
        var ck = MNProgress.chapChest(c), ray = null, tk = null;
        var openChest = function () { MNMeta.chest(owner, function () { if (owner._mapChestSync) owner._mapChestSync(); if (!p.closed) chestLook(); }, c); };
        var chestLook = function () {
            ck = MNProgress.chapChest(c);
            if (ck.claimed && CKW && gl._str !== ST.cont) {      // đã mở: nút MỞ RƯƠNG -> TIẾP TỤC
                gl.removeFromParent(true);
                gl = cap(ST.cont, MT.btnTx[2], cc.color(255, 248, 225), { outline: cc.color(20, 70, 20) });
                MNArt.fit(gl, gw * 0.8, 0);
                gl.setPosition(gw / 2, gh / 2 + 2); gnode.addChild(gl, 2); gl._str = ST.cont;
            }
            if (ck.claimed) {      // anh 15/12 "mở xong rương: icon tối hơn chút, tick đặt giữa"
                chest.node.stopAllActions(); chest.node.setRotation(0);
                var dk = function (n) { if (n.setColor) n.setColor(cc.color(120, 112, 104)); (n.getChildren ? n.getChildren() : []).forEach(dk); };
                dk(chest.node);
                if (ray) { ray.removeFromParent(true); ray = null; }
                if (!tk) tk = p.art('g_tick_gold', 64, chx, chy, 11);
            }
        };
        if (ck.ready) {
            ray = p.art('c_rays', 270, chx, chy, 8);
            if (ray.setBlendFunc) ray.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            ray.setOpacity(170);
            ray.runAction(cc.repeatForever(cc.rotateBy(8, 360)));
            ray.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 110), cc.fadeTo(0.8, 190))));
        }
        chest = p.button('g_chest', CHW, chx, chy, '', openChest, { sound: 'button', z: 9 });
        chestLook();
        if (ck.ready) chest.node.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            chest.node.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.12, 8), cc.rotateTo(0.24, -8), cc.rotateTo(0.12, 0), cc.delayTime(1.2))));
            var sp = cc.repeatForever(cc.sequence(cc.callFunc(function () { if (ray) MNUi.Fx.sparkle(p.box, chx, chy, 80, 4, 10, 0); }), cc.delayTime(1.6)));
            p.layer.runAction(sp);
        })));
        if (BR) {
            var tl = [];
            for (i = 0; i < m; i++) (function (ii) { tl.push({ x: pos[ii].x, y: pos[ii].y, w: MT.tile[0] * K + 20, h: MT.tile[1] * K + 20, cb: function () { play(ii); } }); })(i);
            tl.push({ x: X((MT.key[0] + MT.key[1]) / 2), y: Y((MT.key[2] + MT.key[3]) / 2), w: (MT.key[1] - MT.key[0]) * K, h: (MT.key[3] - MT.key[2]) * K, cb: function () { play(n - 1); } });
            taps(p, tl);
            p.onBack = function () { p.closeFx(); };
        } else {
            // sau vụ: chạm ô NEXT (cả số trong ô) = như nút VỤ TIẾP (anh 12/12); ô kế là vụ chốt -> chạm tấm vụ chốt
            if (nxt >= 0 && nxt < m) taps(p, [{ x: pos[nxt].x, y: pos[nxt].y, w: MT.tile[0] * K + 24, h: MT.tile[1] * K + 24, cb: function () { MNSound.play('button'); p.closeFx(cb); } }]);
            else if (nxt === n - 1) taps(p, [{ x: X((MT.key[0] + MT.key[1]) / 2), y: Y((MT.key[2] + MT.key[3]) / 2), w: (MT.key[1] - MT.key[0]) * K, h: (MT.key[3] - MT.key[2]) * K, cb: function () { MNSound.play('button'); p.closeFx(cb); } }]);
            p.onBack = function () { p.closeFx(function () { if (owner.toLobby) owner.toLobby(false); else if (cb) cb(); }); };
        }
        p.place(Y(MT.rib[2]), Y(MT.panel[3]));
        p.open();
        p._parts = { tiles: tiles, pos: pos, hale: hl, go: go, key: fr, bar: fl, browse: BR, chest: chest, play: play, nxt: nxt, sheet: sheet, plaque: pq, MT: MT,
                     goLabel: function () { return gl._str; } };
        return p;
    }

    // ---------------------------------------------------------------- [2] DẢI TIẾN ĐỘ TRONG BÀN (mockup C phải)
    var STRIP_H = 74;
    /** Dựng dải dưới HUD (tâm y), rộng W đv; trả node. B = bàn (lv, idx). */
    function strip(B, parent, x, y, W) {
        var c = MNProgress.chapterOf(B.lv, B.idx), ch = MNProgress.chapter(c), n = ch.n, nd = new cc.Node();
        nd.setCascadeOpacityEnabled(true);
        var fr = MNPopups._slice3('st_strip', W, STRIP_H, 120);
        nd.addChild(fr, 0);
        var cl = MNArt.label(fmt(MNText.T.chapterNo, c), 30, C.cream, { font: 'black', outline: C.shadow });
        MNArt.fit(cl, 190, 40);
        cl.setPosition(-W / 2 + 58 + MNArt.w(cl) / 2, 1);
        nd.addChild(cl, 2);
        var cnt = MNArt.label(ch.done + '/' + n, 30, C.cream, { font: 'round', outline: C.shadow });
        MNArt.fit(cnt, 90, 40);
        cnt.setPosition(W / 2 - 58 - MNArt.w(cnt) / 2, 1);
        nd.addChild(cnt, 2);
        var x0 = -W / 2 + 58 + MNArt.w(cl) + 32, x1 = W / 2 - 58 - MNArt.w(cnt) - 32, pitch = (x1 - x0) / Math.max(1, n - 1 + 0.4), dots = [];
        for (var i = 0; i < n; i++) {
            var cs = ch.cases[i], sv = MNSave.isSolved(cs.lv, cs.idx), cur = cs.lv === B.lv && cs.idx === B.idx, key = i === n - 1;
            var name = key ? 'st_dot_key' : cur ? 'st_dot_cur' : sv ? 'st_dot_done' : 'st_dot';
            var d = MNArt.sprite(name, key ? 52 : cur ? 54 : 38);
            d.setPosition(x0 + (i + (key ? 0.4 : 0)) * pitch, 0);
            nd.addChild(d, cur ? 3 : 1);
            if (key && cur) { var g = MNArt.sprite('st_dot_cur', 64); g.setPosition(d.getPosition()); nd.addChild(g, 0); }
            dots.push(d);
        }
        nd.setPosition(x, y);
        parent.addChild(nd, 19);
        nd._dots = dots; nd._c = c;
        return nd;
    }
    function inChapter(B) { return B && !B.tutLv && !B.daily && !B.event; }

    // ---------------------------------------------------------------- [3] CHỐT CHƯƠNG (mockup A)
    function finale(owner, c, cb, fo) {
        // fo.preview (cheat XEM TRUYỆN 15 CHƯƠNG, anh 14/12): chỉ xem - không ghi đã xem / đoán / hướng dẫn, nút nào cũng sang chương kế
        var PV = !!(fo && fo.preview);
        // anh 15/12 "kết thúc case cuối chương cuối, comic ô đầu nhân vật đã thú nhận là kẻ ẩn danh, sau đó lại có đoạn thám tử lột trần
        // kẻ ẩn danh": chương 15 KHÔNG có trang comic - màn kết (MNEpilogue: Hale chặn Người Bí Ẩn -> 5 dấu vết -> Gilbert lộ mặt ->
        // hồi tưởng -> di chúc đủ) chính là cảnh chốt chương 15; comic cũ lộ trước thủ phạm + di chúc rồi màn kết diễn lại
        if (c === 15) {
            if (!PV) MNStory.seen(c);
            // anh 15/12 "cheat xem truyện không thấy comic lật mặt": máy test chưa tải nhóm c15 (tranh màn kết) -> ending() bỏ qua thẳng trang
            // hồ sơ. Xem trước (cheat) thì tải c15 trước rồi mới chiếu màn kết
            if (PV && typeof MNEvent !== 'undefined' && MNEvent.ensurePart && MNEvent.hasPart && !MNEvent.hasPart('c15')) MNEvent.ensurePart(owner, 'c15', function () { ending(owner, cb); });
            else ending(owner, cb);
            return null;
        }
        var ST = S(), T = MNText.T, won = MNStory.won(c), last = !PV && (c >= MNProgress.chapters() || c === 15);
        // anh 12/12 (mockup comicA / comicB duyệt, "ghép thật giống mockup", "tranh comic dùng hết, đừng thay người bằng avatar"):
        // TRANG COMIC = cm_page (khung vàng ngoài + vạch chia 4 ô liền một tấm, Codex tách từ mockup, 652 x 805 px) phủ lên tranh từng ô:
        // ô 1 = tranh kẻ khai riêng từng người (cm_c_<tên>), ô 2 / 3 = tranh chung (thư | bóng hắn chạy; Hale cầm mảnh | Hale cầm thư),
        // ô 4 = nỉ xanh + mảnh giấy + nút. Hộp mọi món = px của cm_page đo từ mockup (mA.png / mB.png: px màn x 1,027 - 15, y x 0,958 - 135).
        var p = new MNUi.Pop(owner, 1040, 1560, { panel: false, closable: false, dim: 185 });
        var PW = 1000, k = PW / 652, PT = 560;      // cỡ trang (đv), tỉ lệ px trang -> đv, mép trên trang
        var X = function (px) { return (px - 326) * k; }, Y = function (py) { return PT - py * k; };
        var BOX = function (bx) { return { x: (X(bx[0]) + X(bx[1])) / 2, y: (Y(bx[2]) + Y(bx[3])) / 2, w: (bx[1] - bx[0]) * k, h: (bx[3] - bx[2]) * k }; };
        var CELL = [[29, 618, 29, 252], [29, 276, 271, 506], [296, 618, 271, 506], [29, 618, 526, 779]];
        var who = culprit(c);
        if (!PV) MNStory.seen(c);
        if (won) MNSound.play2('fanfare', 'win'); else { MNSound.play('wrong'); MNSound.play('sting'); }
        var next = function () {
            if (last && c === 15) { ending(owner, cb); return; }
            if (cb) cb();
        };
        var STEPS = [[], [], [], []], READ = [0, 0, 0], si = 0;
        var hid = function (n) { n.setVisible(false); STEPS[si].push(n); return n; };
        var read = function (str) { READ[si] = Math.max(READ[si], Math.min(4.2, 1.3 + plain(str).length * 0.05)); };
        // nền nỉ ô 4 + khung trang + băng tên
        var c4 = BOX(CELL[3]);
        p.add(MNPopups._slice3('c_panel', c4.w + 30, c4.h + 30, 100, true, 109), c4.x, c4.y, 1);
        p.add(MNArt.sprite('cm_page', PW), 0, PT - 805 * k / 2, 8);
        var rib = p.art('cm_rib', 880, 0, PT + 74, 9);      // anh 14/12: ruy băng cao thêm, không đè khung truyện
        // anh 15/12 "tiêu đề CHAPTER x SOLVED / TOO LATE thêm viền và bo cong theo dải ruy băng": viền đỏ sẫm dày (ow 2,4); chữ xếp TỪNG KÝ
        // TỰ trên cung parabol theo mặt đỏ cm_rib (đo: đường giữa mặt đỏ võng xuống ~ 8,5 px ảnh ở ±180 px từ tâm -> k ~ 2,3e-4 / đv
        // khi ruy băng rộng 880), mỗi chữ xoay theo tiếp tuyến cung
        var rt = arcLabel(plain(won ? fmt(ST.comicTitle, c) : ST.tooLate), 70, C.cream, { font: 'black', outline: cc.color(128, 4, 14), ow: 2.4 }, 640, 84, 2.3e-4);      // anh 15/12: viền ĐỎ ĐẬM hơn đỏ ruy băng (~ 220, 10, 20), không ra đen
        p.add(rt, 0, PT + 68 - MNPopups.capDy('black', rt._fs * rt._k), 10);
        // tranh lấp kín ô (ảnh đã cắt đúng tỉ lệ ô)
        var pic = function (name, cell) {
            var bx = BOX(CELL[cell]), sp = MNArt.sprite(name), cs = sp.getContentSize();
            sp.setScale((bx.w + 4) / cs.width, (bx.h + 4) / cs.height);
            sp._pic = true;
            // anh 14/12: ô chưa tới lượt không được trong suốt (nhìn xuyên xuống bàn chơi) -> lót chính tranh đó tô tối, tranh thật hiện đè lên;
            // anh 15/12 "ảnh sau nhìn mờ mờ, cho tối luôn" rồi "đen hẳn làm mép khung hở (bóng trong khung nâu lộ trên nền đen) - tối như cũ
            // nhưng tối hơn, gần như khó nhìn ra hình": tô tối ~3,8 lần bản 14/12 (38, 30, 22)
            var bk = MNArt.sprite(name);
            bk.setScale(sp.getScaleX(), sp.getScaleY());
            bk.setColor(cc.color(10, 8, 6));
            p.add(bk, bx.x, bx.y, 2);
            return hid(p.add(sp, bx.x, bx.y, 3));
        };
        // bóng thoại: ảnh bóng kéo vừa hộp đo; chữ giữa THÂN bóng (bỏ phần đuôi: cm_bub_l đuôi trái 11 %, cm_bub_s đuôi dưới 22 %)
        var say = function (str, img, bxp, sz) {
            var bx = BOX(bxp), sp = MNArt.sprite(img), cs = sp.getContentSize();
            sp.setScale(bx.w / cs.width, bx.h / cs.height);
            hid(p.add(sp, bx.x, bx.y, 11));
            var L = img === 'cm_bub_l', tx0 = L ? bx.x + bx.w * 0.055 : bx.x, ty0 = L ? bx.y : bx.y + bx.h * 0.09;
            var tw = bx.w * (L ? 0.58 : 0.76), th = bx.h * (L ? 0.72 : 0.6);      // anh 14/12 "text hay đè ra box": chừa lề trong bóng      // mockup: chữ lấp gần kín thân bóng (cm_bub_l: thân lệch phải vì đuôi trái)
            // anh 14/12 "chỗ chữ quá nhỏ lọt thỏm, chỗ quá to tràn khung": thử nhiều bề rộng ngắt dòng, lấy cách cho chữ TO NHẤT mà vẫn
            // vừa lòng bóng tw x th (không phóng quá cỡ gốc)
            var t = null, bk = -1;
            [0.75, 0.85, 0.95, 1.05, 1.15, 1.3, 1.5, 1.75].forEach(function (f) {
                var q = rich(str, sz, NAVY, tw * f, true), cs = q.getContentSize(), k = Math.min(1, tw / cs.width, th / cs.height);
                if (k > bk + 1e-3) { bk = k; t = q; }
            });
            t.setScale(bk);
            hid(p.add(t, tx0, ty0 - inkDy(t), 12));
            t._txt = true;
            read(str);
            return t;
        };
        var cname = who ? 'cm_c_' + String(who.name).replace(/[^A-Za-z]/g, '') : '';
        if (who && MNArt.has(cname)) pic(cname, 0);
        else pic('cm_c_Doyle', 0);
        var s1 = say(ST.confess[(c - 1) % 15], 'cm_bub_l', [292, 612, 40, 222], 46), s2, s3;
        si = 1;
        if (won) {
            pic('cm_p_letter', 1);
            var sg0 = MNArt.label(plain(ST.sign), 58, NAVY, { font: 'hand' });
            MNArt.fit(sg0, 180 * k, 50 * k);
            sg0.setRotation(-12);
            var sgb = BOX([67, 241, 421, 474]);
            hid(p.add(sg0, sgb.x, sgb.y, 6));
            s2 = say(ST.comicWho, 'cm_bub_s', [33, 257, 275, 348], 40);
            si = 2;
            pic('cm_p_hale', 2);
            s3 = say(c < 15 ? fmt(ST.comicHale, c, ST.place[c % 15]) : fmt(ST.comicLast, c), 'cm_bub_s', [424, 616, 274, 400], 40);
            si = 3;
            var fb = BOX([36, 611, 532, 696]);
            var fr = hid(p.art('cm_scrap', fb.w, fb.x, fb.y, 4, fb.h));
            fr.setRotation(-1.5);
            var ft = handFit(ST.frag[(c - 1) % 15], 60, fb.w * 0.74, fb.h * 0.62);      // chữ trong mép giấy rách (không chạm mép)
            hid(p.add(ft, fb.x, fb.y - inkDy(ft), 5));
            var gbx = BOX([129, 524, 696, 778]);
            var go = p.button('c_btn_green', gbx.w, gbx.x, gbx.y, ST.cont, function () {
                p.closeFx(function () {
                    // lần đầu có mảnh di chúc: mở bảng chứng cứ kèm hướng dẫn rồi mới đi tiếp
                    if (!PV && !MNStory.flag('evTut')) { MNStory.flag('evTut', 1); evidence(owner, { tut: true, after: next }); } else next();
                });
            }, { sound: 'button', size: 66, textW: gbx.w * 0.74, h: gbx.h });
            hid(go.node); go.on = false;
            var fl1 = BOX([47, 124, 715, 765]), fl2 = BOX([530, 607, 715, 765]);
            hid(p.art('cm_flr_l', fl1.w, fl1.x, fl1.y, 9)); hid(p.art('cm_flr_r', fl2.w, fl2.x, fl2.y, 9));
            MNUi.Fx.breathe(go.node, 0.03, 1.4, 0);
            p._parts = { frag: fr, text: ft, go: go, say: [s1, s2, s3], btns: [go] };
        } else {
            pic('cm_p_thief', 1);
            s2 = say(ST.comicFirst, 'cm_bub_s', [33, 257, 275, 348], 40);
            si = 2;
            pic('cm_p_hale_letter', 2);
            s3 = say(ST.comicLeft, 'cm_bub_s', [424, 616, 274, 400], 40);
            si = 3;
            // thư trêu (giấy rách trái) + giấy note DẤU VẾT MỚI (phải) + LÀ AI? / Để sau
            var lb = BOX([18, 482, 532, 694]);      // anh 15/12 "để dài ra": giấy thư rộng hơn (436 -> 456), giấy DẤU VẾT MỚI hẹp lại      // anh 14/12: thư to hơn, giấy DẤU VẾT MỚI nhỏ lại
            var lt = hid(p.art('cm_scrap', lb.w, lb.x, lb.y, 4, lb.h));
            lt.setRotation(-2);
            // anh 14/12: chữ to hơn, chữ ký sát ngay dưới dòng cuối (canh phải theo khối chữ), cả khối giữa mặt giấy - không chạm mép rách
            var sg = MNArt.label(plain(ST.sign), 52, NAVY, { font: 'hand' });
            MNArt.fit(sg, lb.w * 0.36, 36);
            sg.setRotation(-4);
            // anh 15/12 (4 lần): "nội dung kịch trần" / "chữ ký sát nội dung" / "chữ ký đè vệt xé - chỉnh kĩ" / "chữ to thêm như thư 'Còn một
            // mảnh'". Đo cm_scrap (521 x 180): mặt giấy SẠCH (trong mép xé, mọi cột 10..90 % ngang) = y 42..138 -> dải 53 % cao, tâm = tâm ảnh.
            // Tìm cỡ LỚN NHẤT (72 xuống) mà một trong 2 cách vừa: A chữ dùng TRỌN dải + chữ ký nối cuối dòng chót còn chỗ (thư tay: "...nguyện
            // đi. - Người Bí Ẩn"); B chữ ký dòng riêng dưới khối chữ, canh phải, khe 0,55 cao nét ký. Cả khối luôn gọn trong dải
            var band = lb.h * 96 / 180, gH0 = MNArt.h(sg) * 0.62, gk0 = 1, gH = gH0, gap = gH * 0.55, TW = lb.w * 0.83, sw = MNArt.w(sg), sgap = sw * 0.08;
            // anh 15/12 "để dài ra cho chữ trong 2 dòng": ưu tiên cỡ lớn nhất mà chữ chỉ 2 dòng (dòng dài, thư đọc liền); không được mới cho 3 dòng
            var tt = null, inl = false, lastL = null;
            for (var mL = 2; mL <= 9 && !tt; mL += 7) for (var hs = 72; hs >= 30; hs -= 2) {
                var r = hand(ST.taunt[c], hs, INK, TW, 1.08), rh = r.getContentSize().height, ks = r.getChildren ? r.getChildren() : [];
                var ll = ks.length ? ks[ks.length - 1] : null;
                if (ks.length > mL) continue;
                if (rh <= band && ll && ks.length > 1 && ll.getContentSize().width + sgap + sw <= TW) { tt = r; inl = true; lastL = ll; break; }
                if (rh + gap + gH <= band) { tt = r; break; }
            }
            if (!tt) { tt = handFit(ST.taunt[c], 24, TW, band - gap - gH); }
            var tH = MNArt.h(tt), tW = MNArt.w(tt), top, tk = tt.getScale();
            if (inl) {
                hid(p.add(tt, lb.x - lb.w * 0.023, lb.y - inkDy(tt), 5));
                // dòng chót + chữ ký thành 1 cặp canh giữa khối: dòng chót dịch trái nửa (khe + chữ ký), chữ ký ngay sau đuôi dòng, hạ nhẹ
                var lp = lastL.getPosition(), cs0 = tt.getContentSize(), sh = (sgap + sw) / 2;
                var lcx = lb.x - lb.w * 0.023 + (lp.x - cs0.width / 2) * tk, lcy = lb.y - inkDy(tt) + (lp.y - cs0.height / 2) * tk;
                lastL.setPositionX(lp.x - sh / tk);
                hid(p.add(sg, lcx - sh + lastL.getContentSize().width * tk / 2 + sgap + sw / 2, lcy - lastL.getContentSize().height * tk * 0.28, 5));      // anh: chữ ký hạ thấp hơn đường chữ
            } else {
                // anh 15/12 "chữ ký to ra": dải còn dư sau khối chữ thì phóng chữ ký (tới 1,5 lần), vẫn gọn trong dải giấy sạch
                var gk = Math.max(1, Math.min(1.5, (band - tH - gap) / gH));
                if (gk > 1) { sg.setScale(sg.getScale() * gk); gH *= gk; gk0 = gk; }
                top = lb.y + (tH + gap + gH) / 2;
                hid(p.add(tt, lb.x - lb.w * 0.01, top - tH / 2 - inkDy(tt), 5));
                hid(p.add(sg, lb.x - lb.w * 0.01 + tW / 2 - MNArt.w(sg) / 2, top - tH - gap - gH / 2, 5));
            }
            p._tauntInl = inl;
            p._tauntBox = { tt: tt, sg: sg, band: [lb.y - band / 2, lb.y + band / 2] };
            // anh 15/12 "giữ nguyên nội dung, chỉ chữ ký to ra, hơi thấp xuống, dịch phải cho cách nội dung": nội dung y như trên; chữ ký đặt lại
            // riêng - to 1,5 lần cỡ gốc, mép phải = mép phải giấy sạch (x 465 / 521), đáy nét = đáy giấy sạch (y 139 / 180; mép xé thấp nhất
            // cột 260..480 là 138-140), không đè dòng chữ cuối (thiếu chỗ thì thu chữ ký lại, không đụng nội dung)
            (function () {
                if (inl && lastL) {      // chữ ký đã nối cuối dòng: trả dòng chót về giữa, khối chữ (cỡ giữ nguyên) dời lên sát đỉnh dải giấy sạch
                    lastL.setPositionX(tt.getContentSize().width / 2);
                    tt.setPositionY(lb.y + band / 2 - MNArt.h(tt) / 2 - inkDy(tt));
                }
                var sBot = lb.y - lb.h * (144 - 90) / 180, sRx = lb.x - lb.w / 2 + lb.w * 465 / 521;
                var s1 = sg.getScale() / (gk0 || 1), minGap = gH0 * 0.35, tk2 = tt.getScale(), tcs = tt.getContentSize();
                // dòng chữ (hộp trên màn): chữ ký chỉ phải tránh dòng nào CHỒNG ngang với nó (dòng chót ngắn thì chữ ký được nhô lên cạnh)
                var lines = (tt.getChildren ? tt.getChildren() : []).map(function (q) {
                    var qp = q.getPosition(), qs = q.getContentSize(), cx = tt.getPositionX() + (qp.x - tcs.width / 2) * tk2, cy = tt.getPositionY() + (qp.y - tcs.height / 2) * tk2;
                    return { x0: cx - qs.width * tk2 / 2, x1: cx + qs.width * tk2 / 2, y0: cy - qs.height * tk2 * 0.36 };
                });
                if (!lines.length) lines = [{ x0: -1e9, x1: 1e9, y0: tt.getPositionY() - MNArt.h(tt) / 2 }];
                // anh 15/12 "size chữ ký các tờ đều nhau, nhỏ hơn nội dung 1 size": chữ ký cỡ CỐ ĐỊNH 34 (nội dung chọn 36..48 theo độ dài thư,
                // đo cả 5 thư), không co giãn theo chỗ trống; chỉ thiếu chỗ (đè dòng chữ) mới thu nhỏ
                for (var k = 1; k >= 0.7; k -= 0.05) {
                    sg.setScale(34 / 52 * k);      // nhãn chữ ký dựng ở cỡ 52 -> tỉ lệ 34 / 52 = cỡ 34
                    var sw2 = MNArt.w(sg), gh = MNArt.h(sg) * 0.62, sx0 = sRx - sw2, sTop = sBot + gh, okk = true;
                    lines.forEach(function (L) { if (L.x1 > sx0 - 8 && L.y0 - minGap < sTop) okk = false; });
                    if (okk) break;
                }
                sg.setPosition(sRx - MNArt.w(sg) / 2, sBot + MNArt.h(sg) * 0.62 / 2);
            })();
            var nb = BOX([490, 616, 546, 680]), ci = MNStory.CLUE_OF[c];
            var cd = hid(p.art('eb_note', nb.w, nb.x, nb.y, 4, nb.h));
            cd.setRotation(3);
            hid(p.art('eb_pin', 46, nb.x, nb.y + nb.h * 0.44, 6));
            var nh = MNArt.label(ST.newClue, 44, C.burgundy, { font: 'black' });
            MNArt.fit(nh, nb.w * 0.7, 40);      // mặt giấy note hẹp hơn ảnh (mép cong + bóng)
            hid(p.add(nh, nb.x, nb.y + nb.h * 0.22, 5));
            hid(p.art(ICON[ci], nb.h * 0.32, nb.x, nb.y - nb.h * 0.04, 5));
            var ct = MNArt.label(ST.clueName[ci], 42, NAVY, { font: 'black' });
            MNArt.fit(ct, nb.w * 0.7, 38);
            hid(p.add(ct, nb.x, nb.y - nb.h * 0.3, 5));
            var wbx = BOX([129, 524, 696, 778]);
            var wh = p.button('c_btn_green', wbx.w, wbx.x, wbx.y, ST.who, function () { p.closeFx(function () { if (PV) next(); else guess(owner, c, next); }); }, { sound: 'button', size: 66, textW: wbx.w * 0.74, h: wbx.h });
            var lbl = MNArt.label(ST.guessLater, 40, C.cream, { font: 'black', outline: C.shadow });
            MNArt.fit(lbl, 320, 56);
            var lt2 = MNPopups._nodeBtn(p, lbl, 0, Y(805) - 52, function () { p.closeFx(next); }, 9);
            hid(wh.node); hid(lt2.node); wh.on = false; lt2.on = false;
            var fl3 = BOX([47, 124, 712, 762]), fl4 = BOX([530, 607, 712, 762]);
            hid(p.art('cm_flr_l', fl3.w, fl3.x, fl3.y, 9)); hid(p.art('cm_flr_r', fl4.w, fl4.x, fl4.y, 9));
            MNUi.Fx.breathe(wh.node, 0.03, 1.4, 0);
            p._parts = { letter: lt, text: tt, card: cd, later: lt2, who: wh, say: [s1, s2, s3], btns: [wh, lt2] };
        }
        // diễn từng khung: tự sang khung kế sau READ giây, chạm = sang ngay; bước cuối bật nút
        var cur = -1, lastS = STEPS.length - 1, tells = [];
        var play = function () {
            if (cur >= lastS) return;
            cur++;
            var ns = STEPS[cur];
            // anh 14/12 (feeling): tranh ô hiện như máy quay dừng lại (mờ -> rõ, phóng 6 % lùi về), bóng thoại bung, chữ KỂ dần
            for (var k = 0; k < ns.length; k++) {
                var nd = ns[k];
                nd.setVisible(true);
                if (nd._pic) {
                    var sx = nd.getScaleX(), sy = nd.getScaleY();
                    nd.setOpacity(0); nd.setScale(sx * 1.06, sy * 1.06);
                    nd.runAction(cc.spawn(cc.fadeIn(0.35), cc.scaleTo(0.9, sx, sy).easing(cc.easeSineOut())));
                } else if (nd._txt) { tells.push(nd); MNUi.Fx.tell(nd, 0.3, 36); }
                else MNUi.Fx.popIn(nd, k * 0.04);
            }
            MNSound.play2('page', 'select', 1 + 0.05 * cur);
            if (cur === lastS && won) MNSound.play('chime');      // mảnh di chúc hiện
            p.layer.stopActionByTag(431);
            if (cur < lastS) { var a = cc.sequence(cc.delayTime(READ[cur]), cc.callFunc(play)); a.setTag(431); p.layer.runAction(a); }
            else for (k = 0; k < p._parts.btns.length; k++) p._parts.btns[k].on = true;
        };
        p.onTouch = function (phase, x, y) {
            // cheat XEM TRUYỆN (anh 15/12): chạm NGOÀI trang = tắt hẳn, không sang chương kế
            if (PV && phase === 'began' && (Math.abs(x) > PW / 2 + 20 || y > PT + 150 || y < PT - 805 * k - 20)) { p.closeFx(); return true; }
            var on = tells.filter(function (q) { return MNUi.Fx.telling(q); });
            if (on.length) { if (phase === 'began') on.forEach(function (q) { MNUi.Fx.tellDone(q); }); return true; }      // chạm khi đang kể = hiện hết chữ
            if (cur < lastS) { if (phase === 'began') play(); return true; }
            return false;
        };
        p._parts.play = play; p._parts.step = function () { return cur; };
        play();
        p.onBack = function () { p.closeFx(next); };
        p.centerVis();
        p.open();
        return p;
    }

    // ---------------------------------------------------------------- [4] ĐOÁN KẺ CHỦ MƯU (mockup B phải)
    function guess(owner, c, cb) {
        var ST = S(), list = MNStory.board(), sel = -1, locked = MNStory.guessOf(c) !== null;
        // mockup mkGu (anh 13/12 "kêu Codex vẽ lại cho đủ rồi ghép theo"): bảng ghim lưới 3 x 3 - 8 polaroid quanh thẻ Người Bí Ẩn giữa,
        // 5 giấy note dấu vết hàng trên, Hale + bóng thoại viền mảnh dưới bảng, nút ĐỂ SAU (chưa chọn: rộng giữa) | TÔI NGHI NGƯỜI NÀY.
        // Hộp đo trên tờ trái (576 x 768 px bản thu) -> đv: X = (px - 288) x 1,875, Y = (383 - py) x 1,875.
        var K = 1.875, X = function (px) { return (px - 288) * K; }, Y = function (py) { return (383 - py) * K; };
        var p = new MNUi.Pop(owner, 1060, 1400, { panel: false, closable: false, dim: 200 });
        var bd0 = nine('eb4_board', 542 * K, 478 * K, 56, 0.8); p.add(bd0, X(289), Y(301), 1);      // Codex vẽ lại + chỉnh màu theo lõi bần mockup (167, 75, 11)
        p.art('eb_lamp', 80 * K, X(52), Y(30), 2);
        p.art('eb3_plaque', 372 * K, X(287), Y(43), 8, 54 * K);      // anh 13/12: bảng tên Codex vẽ lại đậm như mockup
        var qt = MNArt.label(plain(ST.guessQ).toUpperCase(), 64, cc.color(30, 11, 1), { font: 'black' });      // màu chấm mockup màn đoán      // mockup: WHO IS THE STRANGER? viết hoa, 1 màu
        MNArt.fit(qt, 300 * K, 44 * K);      // mockup: chữ to x 130..445, trong 2 đầu hoa văn
        p.add(qt, X(287), Y(43) - MNPopups.capDy('black', qt._fs * qt.getScaleY()), 9);
        var cl = MNStory.clues(), NX = [117, 206, 290, 378, 464];
        for (var q = 0; q < 5; q++) {
            var nx = X(NX[q]), ny = Y(105), has = q < cl.length, NW = 75 * K;
            var nt = p.art('eb2_note', NW, nx, ny, 4, 60 * K);
            nt.setRotation([-2, 1, -1, 2, -1][q]);
            if (has) {
                p.art(ICON[cl[q]], NW * 0.3, nx, ny + 8 * K, 5);
                var cn = MNArt.label(ST.clueName[cl[q]], 40, TTL, { font: 'black' }); MNArt.fit(cn, NW * 0.86, 20 * K);
                p.add(cn, nx, ny - 14 * K - MNPopups.capDy('black', cn._fs * cn.getScaleY()), 5);
            } else p.art('eb_lock2', NW * 0.3, nx, ny - 2 * K, 5);
            p.art('eb_pin2', 16 * K, nx, ny + 28 * K, 6);
        }
        var WX = X(290), WY = Y(335), WW = 118 * K;
        p.art('eb2_wanted', WW, WX, WY, 5);
        p.art('eb_pin2', 17 * K, WX, WY + WW * 0.6, 7);
        var string = function (x0, y0, x1, y1) {
            // anh 13/12 lần 2: chỉ đỏ dày NẰM TRÊN ảnh (z 6, dưới tên 7), bắt đầu từ mép thẻ giữa, đầu kia cắm ghim nhìn thẳng eb_pin2
            // điểm đầu = giao tia tâm thẻ -> đích với mép thẻ; trúng mép trên / dưới thì trượt dọc mép về phía đích (2 dây trên tách nhau)
            // anh 13/12 lần 4: dây nằm DƯỚI mọi ảnh / thẻ (z 3), đi từ tâm thẻ giữa (khuất dưới thẻ) tới mép ô đích như mockup
            var dx = x1 - x0, dy = y1 - y0;
            var sp = MNArt.sprite('eb_str3'), cs = sp.getContentSize(), len = Math.sqrt(dx * dx + dy * dy);
            sp.setScale(len / cs.width, 15 * K / 1.875 / cs.height);      // dày như mockup
            sp.setRotation(-Math.atan2(dy, dx) * 180 / Math.PI);
            p.add(sp, (x0 + x1) / 2, (y0 + y1) / 2, 3);
        };
        // 8 polaroid lưới 3 x 3 (rộng 122 px tờ); ảnh giữa ô ảnh, tên giữa dải giấy (đo eb_polaroid)
        var SP = [[130, 205], [290, 200], [448, 208], [117, 330], [458, 333], [130, 458], [290, 465], [452, 460]], ROT = [-3, 1, 3, -2, 2, -2, 1, 3];
        var HK = 0.84, PW = 118 * K, PH = PW * 325 / 295 * HK,      /* tỉ lệ thật eb2_pola */ n = Math.min(list.length, SP.length), cells = [], tl = [];      // anh 13/12: không đè nhau như mockup
        for (var i = 0; i < n; i++) {
            var x = X(SP[i][0]), y = Y(SP[i][1]), nm = list[i], ch = nm ? charOf(nm) : null, rot = ROT[i];
            // anh 13/12: Codex vẽ quầng theo KHUÔN đúng hình tờ (eb_selglow 1024 x 1024: khuôn = tờ thấy được 286 x 317 px eb2_pola
            // phóng 2,5, cao x 0,84 như màn này, giữa canvas) -> phóng cùng tỉ lệ tờ, đặt tâm tờ, xoay theo tờ
            var gl = p.art('eb_selglow', 1024 * PW / 295 / 2.5, x, y, 6, 1024 * PH / 325 / (0.84 * 2.5));      // TRÊN tờ, dưới tên
            gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            gl.setVisible(false); gl.setRotation(rot);
            var pr = polaroid(p, ch, x, y, PW, rot, 4, HK), na = pr.nameAt();
            PH = pr.PH;
            polaName(p, nm ? MNText.who(nm) : ST.unknown, na.x, na.y, PW * 0.84, PH * PO.nh, rot, 7);
            p.art('eb_pin2', 17 * K, x, y + PH * 0.47, 7);
            string(WX, WY, x, y);      // anh 13/12: mỗi tờ chỉ 1 ghim trên đỉnh, dây chạy vào tâm tờ, khuất dưới tờ
            var ck = p.art('eb_check2', 40 * K, x + PW * 0.43, y + PH * 0.43, 9);      // mockup: huy hiệu tích đỏ viền trắng, nổi ở góc trên phải
            ck.setVisible(false);
            cells.push({ x: x, y: y, glow: { setVisible: (function (g, c2) { return function (v) { g.setVisible(v); c2.setVisible(v); if (v) { g.stopAllActions(); g.setOpacity(0); g.runAction(cc.fadeTo(0.2, 255)); } /* hiện mờ dần, không đổi cỡ */ }; })(gl, ck) } });
            (function (ii, x0, y0) { tl.push({ x: x0, y: y0, w: PW, h: PH, cb: function () { pick(ii); } }); })(i, x, y);
        }
        // Hale (x 25..190, y 520..690) + bóng thoại viền mảnh (x 190..555, y 545..665)
        p.art('hale_peek', 182 * K, X(105), Y(612), 6);      // đo lại mockup: Hale x 17..194, y 521..698
        var bb = bubble(p, 326 * K, X(357), Y(612), 6, 122 * K), note = null;      // mockup: bóng x 194..519, y 552..672 -> chữ 3 dòng      // tờ: x 190..555, y 545..665
        var setNote = function (str) {
            if (note) note.removeFromParent(true);
            note = richBal(plain(str), 76, TTL, bb.tw * 1.9);      // anh 14/12 "xuống dòng nhiều quá": ngắt theo bề rộng ở cỡ chữ thật (46/76), dòng đều      // ngắt dòng rộng rồi fit -> 3 dòng to như mockup      // mockup: chữ to đậm 1 màu
            MNArt.fit(note, bb.tw, bb.th * 1.32);      // hộp rich tính cả giãn dòng: cho cao hơn thân bóng đo
            if (note.getScale() > 46 / 76) note.setScale(46 / 76);      // anh 14/12 "ít chữ thì size to quá": chữ không to hơn cỡ câu 3 dòng mặc định
            p.add(note, bb.cx, bb.cy - bb.th * 0.07, 7);      // hộp rich có khoảng trên dòng đầu: hạ cho chữ vào giữa thân bóng
        };
        setNote(ST.pickHint);
        var later, ok, BY = Y(712);
        BY = Y(728); var flL = p.art('eb_flr_l', 40 * K, X(20), BY, 7), flR = p.art('eb_flr_r', 40 * K, X(558), BY, 7);      // anh 13/12: 2 nút to như mockup (đo: ĐỂ SAU x 35..240, NGHI x 280..528, y 692..766)
        // chưa chọn: ĐỂ SAU rộng giữa (x 100..470); chọn rồi: ĐỂ SAU (x 44..244) | TÔI NGHI NGƯỜI NÀY (x 279..514, 2 dòng)
        // 2 nút ĐỂ SAU dựng sẵn (rộng giữa / hẹp trái) - bật một cái, không co ngang (méo chữ)
        var lw, ln;
        var use = function (b) {
            // anh 14/12 "trang trí 2 bên nút lỗi vị trí", 15/12 "chưa sát vào nút": đo px ảnh - mép nút thật btn_dark x 3..679 / 683,
            // eb_btn_d 4..1011 / 1016, eb_btn_g ..1187 / 1192; hoa văn eb_flr_l đầu nhọn x 219 / 224, eb_flr_r 4 / 222 (rộng 40 px tờ)
            // -> tâm hoa văn = mép nút -/+ 19,1 / 19,3 px tờ, lấn 1 px cho chạm hẳn. Nút rộng x 101,6..467,8 | cặp nút 33,8..528,9
            flL.setPositionX(b === lw ? X(83.5) : X(15.7)); flR.setPositionX(b === lw ? X(486.1) : X(547.2));
            lw.on = b === lw; lw.node.setVisible(b === lw); ln.on = b === ln; ln.node.setVisible(b === ln); later = b; if (p._parts) p._parts.later = b; };
        var wide = function () { use(lw); }, narrow = function () { use(ln); };
        function pick(i) {
            if (locked) return;
            sel = i;
            for (var j = 0; j < cells.length; j++) cells[j].glow.setVisible(j === i);
            MNSound.play('select');
            setNote(list[i] ? ST.note[list[i]] || plain(MNText.who(list[i])) : ST.unknownNote);
            if (!ok.on) { ok.on = true; ok.node.setVisible(true); MNUi.Fx.popIn(ok.node, 0); narrow(); }
        }
        var done = function () { p.closeFx(cb); };
        lw = p.button('btn_dark', 370 * K, X(285), BY, locked ? ST.cont : ST.guessLater, done, { sound: 'button', size: 60, textW: 290 * K, h: 66 * K });
        ln = p.button('eb_btn_d', 210 * K, X(138), BY, ST.guessLater, done, { sound: 'button', size: 50, textW: 172 * K, h: 64 * K, ow: 1.8 });      // anh 13/12: nút đúng tỉ lệ mockup (Codex tách)
        later = lw; use(lw);
        ok = p.button('eb_btn_g', 252 * K, X(404), BY, half2(ST.guessPick), function () {
            if (sel < 0 || locked) return;
            locked = true;
            MNStory.guess(c, list[sel]);
            setNote(ST.guessReply[(c * 7) % ST.guessReply.length]);
            MNUi.Fx.popIn(note, 0);
            ok.on = false; ok.node.setVisible(false);
            wide();
            MNUi.relabel(later, ST.cont, { size: 60, textW: 290 * K });      // anh 14/12: chữ TIẾP TỤC to như ĐỂ SAU
        }, { sound: 'button', size: 62, textW: 165 * K, h: 80 * K, ow: 1.8 });
        ok.on = false; ok.node.setVisible(false);
        if (locked) { var g0 = list.indexOf(MNStory.guessOf(c)); if (g0 >= 0) cells[g0].glow.setVisible(true); }
        taps(p, tl);
        p.onBack = done;
        p.centerVis();
        p.open();
        p._parts = { cells: cells, list: list, ok: ok, later: later, pick: pick };
        return p;
    }

    // ---------------------------------------------------------------- [5] BẢNG CHỨNG CỨ (mockup mkEv 13/12)
    /**
     * Bóng thoại viền mảnh (eb_bub, Codex tách từ mockup 13/12; thiếu thì tt_bubble). BUB = thân bóng đo trên ảnh:
     * [tâm x lệch, tâm y lệch] theo tỉ lệ rộng / cao ảnh (dương = phải / lên), [rộng thân, cao thân] theo tỉ lệ.
     */
    var BUB = { eb_bub2: { dx: 0.012, dy: 0.02, w: 0.86, h: 0.64 }, eb_bub: { dx: 0, dy: 0.015, w: 0.86, h: 0.68 }, tt_bubble: { dx: 0, dy: 0.038, w: 0.8, h: 0.62 } };      // eb_bub đo: thân y 4..530 / 550 (đuôi dưới trái tới 545)
    /**
     * Bộ bảng ghim 2 (Codex tách từ mockup mkEv 13/12, màu đậm như mockup): eb2_board (khung gỗ dày 6,5 %), eb2_pola (khung polaroid, ô ảnh
     * TRONG SUỐT: rộng 0,863 / cao 0,697, tâm cao hơn tâm khung 0,074 cao; dải tên tâm thấp hơn 0,372 cao), eb2_wanted (chỗ chữ tâm thấp
     * hơn 0,375 cao), eb2_plaque, eb2_note. Ảnh trong polaroid: pp_<mã> (Codex vẽ từng người kiểu ảnh mockup), thiếu thì chân dung vuông.
     */
    var PO = { w: 0.863, h: 0.697, dy: 0.074, ny: -0.372, nh: 0.16, WN: -0.375 };
    function polaroid(p, ch, x, y, PW, rot, z, hk) {
        // hk < 1: khung thấp hơn (màn đoán: mockup polaroid gần vuông, cao / rộng ~0,97) - ảnh xén phần dưới, không bóp méo
        var po = p.art('eb2_pola', PW, x, y, (z || 4) + 1), a = rot * Math.PI / 180;
        if (hk && hk !== 1) po.setScaleY(po.getScaleY() * hk);
        var PH = MNArt.h(po);
        po.setRotation(rot);
        var code = ch ? MNArt.square(ch).replace(/^b_p_/, '') : '', nm = ch && MNArt.has('pp_' + code) ? 'pp_' + code : ch ? MNArt.square(ch) : 'g_sil';
        var ph = MNArt.sprite(nm), pcs = ph.getContentSize(), pw = PW * PO.w, phh = PH * PO.h, ch2 = pcs.width * phh / pw;
        if (ch2 < pcs.height) { ph.setTextureRect(cc.rect(0, 0, pcs.width, ch2)); pcs = cc.size(pcs.width, ch2); }
        ph.setScale(pw / pcs.width, phh / pcs.height);
        p.add(ph, x + PH * PO.dy * Math.sin(a), y + PH * PO.dy * Math.cos(a), z || 4);      // Cocos xoay thuận kim: (0, d) -> (d sin, d cos)
        ph.setRotation(rot);
        return { frame: po, photo: ph, PH: PH, nameAt: function () { return { x: x + PH * PO.ny * Math.sin(a), y: y + PH * PO.ny * Math.cos(a) }; } };
    }
    function bubble(p, w, x, y, z, h0) {
        // h0: cao hộp đo trên mockup (bóng mockup dẹt hơn ảnh) -> kéo dọc đúng hộp; thân / chữ theo tỉ lệ đo của ảnh
        var nm = MNArt.has('eb_bub2') ? 'eb_bub2' : 'tt_bubble', sp = p.art(nm, w, x, y, z, h0), cs = sp.getContentSize(), h = h0 || w * cs.height / cs.width, g = BUB[nm];
        return { sp: sp, cx: x + g.dx * w, cy: y + g.dy * h, tw: g.w * w, th: g.h * h };
    }
    function evidence(owner, o) {
        // mockup mkEv (anh 13/12 "số món nhiều hơn mockup thì kêu Codex vẽ lại cho đủ rồi ghép theo"): mọi hộp đo trên tờ trái
        // (576 x 768 px bản thu) -> đv: X = (px - 288) x 1,875, Y = (369 - py) x 1,875.
        o = o || {};
        var ST = S(), have = MNStory.frags(), cl = MNStory.clues(), K = 1.875;
        var X = function (px) { return (px - 288) * K; }, Y = function (py) { return (369 - py) * K; };
        var p = new MNUi.Pop(owner, 1060, 1400, { panel: false, dim: 200 });
        var done = false;
        // anh 14/12: mở BUNG RA từ thẻ BẢNG CHỨNG CỨ ở sảnh (o.from) và đóng THU VỀ đúng thẻ đó
        var fromAt = function () {
            if (!o.from || !o.from.getParent || !o.from.getParent()) return null;
            try { var cs = o.from.getContentSize(); return p.layer.convertToNodeSpace(o.from.convertToWorldSpace(cc.p(cs.width / 2, cs.height / 2))); } catch (e) { return null; }
        };
        var fin = function () {
            if (done) return; done = true;
            var to = fromAt();
            if (!to || p._closing || p.closed) { p.closeFx(o.after); return; }
            p._closing = true;
            p.box.stopAllActions();
            p.box.runAction(cc.spawn(cc.scaleTo(0.26, p.fit * 0.14).easing(cc.easeSineIn()), cc.moveTo(0.26, to).easing(cc.easeSineIn())));
            p.dim.runAction(cc.fadeOut(0.26));
            p.layer.runAction(cc.sequence(cc.delayTime(0.27), cc.callFunc(function () {
                p.close(); if (o.from && o.from.getParent()) MNUi.Fx.squash(o.from); if (o.after) o.after();
            })));
        };
        var bd1 = nine('eb4_board', 545 * K, 537 * K, 56, 0.8); p.add(bd1, X(287.5), Y(346.5), 1);
        p.art('eb_lamp', 80 * K, X(95), Y(48), 2);
        var pq = p.art('eb3_plaque', 352 * K, X(293), Y(64), 8, 58 * K);
        var pt = MNArt.label(ST.boardTitle, 64, TTL, { font: 'black' });
        MNArt.fit(pt, 282 * K, 44 * K);      // anh 13/12: màu chấm từ mockup (nâu đen 69,26,4), không đè 2 đầu bảng tên      // mockup: chữ đậm cao ~55 % bảng tên
        p.add(pt, X(293), Y(64) - MNPopups.capDy('black', pt._fs * pt.getScaleY()), 9);
        var pin = function (x, y, z) { return p.art('eb_pin2', 17 * K, x, y, z || 7); };
        var tl = [], note = null, NX = X(288), NY = Y(678), G = { will: [], clue: [], who: [], wpos: [] };
        var plq = p.add(MNPopups._slice3('c_plaque', 465 * K, 80 * K, 90), NX, NY, 6);
        var setNote = function (str) {
            if (note) note.removeFromParent(true);
            // anh 13/12: ngắt dòng đều, không để dòng dưới 1 chữ. Anh 15/12 "chữ nhỏ và xuống dòng sớm quá": chữ 46 (trước 38), dòng rộng tới
            // 440 / 465 bảng, dư 3 chữ khi chia đều (trước 1,2 - từ cuối hay rớt thành dòng thứ 3)
            note = richBal(str, 46, NAVY, 440 * K, 3);
            MNArt.fit(note, 440 * K, 66 * K);
            p.add(note, NX, NY, 7);
        };
        // mảnh di chúc: hàng 8 (y 124) + hàng 7 (y 175), ô 55 x 42 px tờ, cách 62,3
        for (var i = 1; i <= 15; i++) {
            var r = i <= 8 ? 0 : 1, k = r ? i - 9 : i - 1, x = X((r ? 95 : 75) + k * 62.3), y = Y(r ? 175 : 124), got = have.indexOf(i) >= 0;
            var stolen = !got && !MNStory.won(i) && MNProgress.chapter(i).complete;
            var sl = p.art(got || stolen ? 'eb_scrap3' : 'eb_slot2', 55 * K, x, y, 4, 44 * K);      // mockup: mảnh nhặt / bị lấy = giấy xé, chưa có = giấy viền nét đứt (Codex tách)
            sl.setRotation(((i * 37) % 7) - 3);
            if (got || stolen) G.will.push(pin(x, y + 22 * K, 6));
            var nl = MNArt.label(stolen ? 'X' : got ? String(i) : '?', got || stolen ? 110 : 40, got || stolen ? C.burgundy : NAVY, { font: 'black' });      // fit chỉ thu nhỏ: số / X đỏ vẽ cỡ to
            MNArt.fit(nl, 44 * K, (got || stolen ? 40 : 24) * K);      // số / X đỏ to như mockup
            p.add(nl, x, y - MNPopups.capDy('black', nl._fs * nl.getScaleY()), 5);
            G.will.push(sl, nl); G.wpos.push([x, y]);
            (function (c, g, s, x0, y0) {
                tl.push({ x: x0, y: y0, w: 60 * K, h: 48 * K, cb: function () {
                    MNSound.play('select');
                    setNote(g ? ST.frag[c - 1] : s ? fmt(ST.stolenNote, c) : fmt(ST.lockedNote, c));
                } });
            })(i, got, stolen, x, y);
        }
        // thẻ Người Bí Ẩn (x 230..348, y 343..497)
        var WX = X(289), WY = Y(420), WW = 118 * K;
        // anh 13/12 lần 3 "khung vàng chưa tinh tế như mẫu": Codex tách từ mockup thẻ giấy viền vàng MẢNH (eb_wcard, dải tên từ 75,5 %
        // cao) + quầng sáng mềm toả rộng không vạch (eb_wglow2, vẽ trên nền đen -> cộng sáng); bóng người + ? cắt từ eb2_wanted (eb_wsil)
        var wc = p.art('eb_wcard', WW, WX, WY, 5), WH = MNArt.h(wc);
        var wg = p.art('eb_wglow2', WW * 1.5, WX, WY, 4, WH * 1.42);      // anh 13/12: quầng dịu, ôm sát thẻ như mockup
        // anh 15/12 "viền thẻ Người Bí Ẩn chưa sáng": quầng đậm hơn (trước 90..135) + viền vàng của thẻ nháy sáng theo nhịp quầng
        wg.setBlendFunc(cc.SRC_ALPHA, cc.ONE); wg.setOpacity(230);
        wg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.0, 170), cc.fadeTo(1.0, 255))));
        var wr = p.art('eb_wcard', WW, WX, WY, 5);
        wr.setBlendFunc(cc.SRC_ALPHA, cc.ONE); wr.setOpacity(0);
        wr.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.0, 70), cc.fadeTo(1.0, 0))));
        var sTop = WY + WH * 0.5 - WH * 0.075, sBot = WY + WH * 0.5 - WH * 0.755, sh = (sTop - sBot);
        var ws = p.art('eb_wsil', sh * 230 / 247, WX, (sTop + sBot) / 2, 6);
        // anh 15/12 "3 phẩy vàng đẩy lên tránh đè dây": giữa dây tới Hugo (ngang, ~ +0,06 cao) và dây tới Đại tá Crane (~ +0,41 cao)
        var wk = p.art('eb_spark', WW * 0.26, WX + WW * 0.66, WY + WH * 0.25, 6);
        G.who.push(wg, wr, ws, wk);
        // nhãn 2 dòng như mockup: THE / STRANGER ? (vi: NGƯỜI / BÍ ẨN ?), giữa dải tên (75,5 % .. 96 % cao thẻ)
        var vs = (MNText.lang() === 'en' ? 'The ' : '') + plain(ST.villain) + ' ?', sp0 = vs.indexOf(' ');
        var wl = [vs.slice(0, sp0), vs.slice(sp0 + 1)].map(function (t) { return MNArt.label(t.toUpperCase(), 40, C.burgundy, { font: 'black' }); });
        var stH = WH * 0.205, stC = WY + WH * 0.5 - WH * 0.858, kq = 1;
        wl.forEach(function (q) { kq = Math.min(kq, WW * 0.84 / MNArt.w(q), stH * 0.36 / (q._fs * 0.74)); });
        wl.forEach(function (q, i) {
            q.setScale(q.getScale() * kq);
            p.add(q, WX, stC + (i ? -1 : 1) * stH * 0.235 - MNPopups.capDy('black', q._fs * q.getScaleY()), 6);
        });
        var wn = wl[1];
        G.who.push(wl[0]);
        G.who.push(wn, pin(WX, WY + WW * 0.6, 7));
        tl.push({ x: WX, y: WY, w: WW, h: WW * 1.3, cb: function () { MNSound.play('select'); setNote(fmt(ST.guessQ) + ' ' + ST.boardHint2); } });
        var string = function (x0, y0, x1, y1) {
            // anh 13/12 lần 2: chỉ đỏ dày NẰM TRÊN ảnh (z 6, dưới tên 7), bắt đầu từ mép thẻ giữa, đầu kia cắm ghim nhìn thẳng eb_pin2
            // điểm đầu = giao tia tâm thẻ -> đích với mép thẻ; trúng mép trên / dưới thì trượt dọc mép về phía đích (2 dây trên tách nhau)
            // anh 13/12 lần 4: dây nằm DƯỚI mọi ảnh / thẻ (z 3), đi từ tâm thẻ giữa (khuất dưới thẻ) tới mép ô đích như mockup
            var dx = x1 - x0, dy = y1 - y0;
            var sp = MNArt.sprite('eb_str3'), cs = sp.getContentSize(), len = Math.sqrt(dx * dx + dy * dy);
            sp.setScale(len / cs.width, 15 * K / 1.875 / cs.height);      // dày như mockup
            sp.setRotation(-Math.atan2(dy, dx) * 180 / Math.PI);
            p.add(sp, (x0 + x1) / 2, (y0 + y1) / 2, 3);
        };
        // nghi phạm: 7 polaroid đúng chỗ tờ (rộng 103 px tờ); ảnh chân dung giữa ô ảnh, tên giữa dải giấy (đo eb_polaroid)
        var sus = MNStory.board().filter(function (q) { return !!q; });
        var SP = [[98, 272], [227, 268], [348, 270], [478, 272], [107, 400], [467, 400], [100, 528]], PW = 103 * K, PH = PW * 247 / 208;
        for (i = 0; i < sus.length && i < SP.length; i++) {
            var sx = X(SP[i][0]), sy = Y(SP[i][1]), chr = charOf(sus[i]), rot = [-3, 2, -2, 3, 2, -3, -2][i];
            var pr = polaroid(p, chr, sx, sy, PW, rot, 4), po = pr.frame, na = pr.nameAt();
            PH = pr.PH;
            G.who.push(pr.photo); G.who.push.apply(G.who, polaName(p, MNText.who(sus[i]), na.x, na.y, PW * 0.84, PH * PO.nh, rot, 7));
            G.who.push(pin(sx, sy + PH * 0.47, 7));
            string(WX, WY, sx, sy);      // anh 13/12: 1 ghim trên đỉnh, dây khuất dưới tờ
            G.who.push(po);
            (function (nm, x0, y0) { tl.push({ x: x0, y: y0, w: PW, h: PH, cb: function () { MNSound.play('select'); setNote(ST.note[nm] || nm); } }); })(sus[i], sx, sy);
        }
        if (!sus.length) { var none = rich(ST.noSuspect, 34, C.cream, 760, true); p.add(none, 0, Y(300), 5); }
        // dấu vết: 5 giấy note hàng dưới bên phải (y 545, ô 72 x 65 px tờ)
        var CX = [210, 286, 362, 433, 503];
        for (i = 0; i < 5; i++) {
            var cx = X(CX[i]), cy = Y(545), has = cl.indexOf(i) >= 0, NW = 72 * K;
            var cd = p.art('eb2_note', NW, cx, cy, 5, 65 * K);
            cd.setRotation([-2, 2, -1, 2, -2][i]);
            if (has) G.clue.push(p.art(ICON[i], NW * 0.36, cx, cy + 10 * K, 6));
            else G.clue.push(p.art('eb_lock2', NW * 0.3, cx, cy + 10 * K, 6));      // ổ khoá nâu sẫm như mockup
            var qn = MNArt.label(has ? ST.clueName[i] : ST.clueOne + ' ?', 40, TTL, { font: 'black' });      // mockup: chữ đậm sẫm to
            MNArt.fit(qn, NW * 0.9, 21 * K);
            p.add(qn, cx, cy - 15 * K - MNPopups.capDy('black', qn._fs * qn.getScaleY()), 6);
            G.clue.push(qn, pin(cx, cy + 30 * K, 7));
            string(WX, WY, cx, cy + 30 * K);
            G.clue.push(cd);
            (function (ii, hh, x0, y0) { tl.push({ x: x0, y: y0, w: NW, h: 65 * K, cb: function () { MNSound.play('select'); setNote(hh ? ST.clue[ii] : ST.clueLocked); } }); })(i, has, cx, cy);
        }
        setNote(ST.boardHint);
        // anh 14/12: nút X góc trên PHẢI (thay BACK trái), chạm ra ngoài bảng cũng đóng (không trong lúc hướng dẫn)
        var xb = MNUi.btn(owner, p.box, 'g_xbtn', 46 * K, 0, X(554), Y(74), fin, { list: p.buttons, z: 12 });
        taps(p, tl, true);
        var tIn = p.onTouch, outD = false;
        p.onTouch = function (phase, x, y) {
            var out = x < X(12) || x > X(564) || y > Y(30) || y < Y(722);
            if (phase === 'began') { outD = out && !o.tut; if (outD) return true; }
            else if (outD) { if (phase === 'ended') { outD = false; if (out) fin(); } return true; }
            return tIn(phase, x, y);
        };
        p.onBack = fin;
        p._parts = { close: xb, wanted: wc, plaque: pq, groups: G, note: plq };
        if (o.tut) tour(p, G, wc, fin, plq, X, Y, K);
        p.centerVis();
        p.open();
        var fa = fromAt();
        if (fa) {
            var c0 = p.box.getPosition();
            p.box.stopAllActions(); p.box.setPosition(fa); p.box.setScale(p.fit * 0.14);
            p.box.runAction(cc.spawn(cc.moveTo(0.3, c0).easing(cc.easeSineOut()), cc.scaleTo(0.3, p.fit).easing(cc.easeBackOut())));
        }
        MNSound.play2('pin', 'mark');      // anh 14/12: tiếng ghim bần khi mở bảng
        return p;
    }
    /**
     * Hướng dẫn bảng chứng cứ lần đầu (3 bước, mockup mkEv phải): món đang nói sáng, phần còn lại mờ; Hale ló góc dưới trái + bóng
     * thoại viền mảnh, dải chấm "● ○ ○  1/3" + nút NEXT (bước cuối: ĐÃ HIỂU). Tấm ghi chú dưới bảng ẩn trong lúc hướng dẫn.
     */
    function tour(p, G, wc, fin, plq, X, Y, K) {
        var ST = S(), T = MNText.T, step = 0;
        plq.setVisible(false);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), 1400, 2000);
        dim.setOpacity(120); dim.setPosition(-700, -1000);
        dim._ghost = true;      // không tính vào khung bao (centerVis) - không thì popup co nhỏ
        p.box.addChild(dim, 15);
        var STEPS = [
            { txt: ST.tour1, nodes: G.will, at: function () { return { x: X(300), y: Y(206) }; } },      // anh 14/12: tay chỉ mép dưới KHUNG vùng mảnh (không chỉ tờ cuối)
            { txt: ST.tour2, nodes: G.clue, at: function () { return { x: X(505), y: Y(560) }; } },
            { txt: ST.tour3, nodes: [wc].concat(G.who), at: function () { return { x: X(330), y: Y(440) }; } }
        ];
        // anh 13/12: tay chỉ + 3 vệt chạm, bóng thoại, nút NEXT + 2 hoa văn: Codex tách đúng từ mockup (ebkit9); Hale to như mockup
        // (đo lưới tut_grid: Hale x 0..150, y 570..745; bóng x 150..542, y 588..665; NEXT x 195..417, y 693..742)
        var lifted = [], wgl = [], hand = new cc.Node(), HW = 58 * K;
        var hs = MNArt.sprite('tt_hand2', HW); hs.setPosition(HW * 0.45, -MNArt.h(hs) * 0.46); hand.addChild(hs, 2);      // đầu ngón = gốc node
        var tp = MNArt.sprite('tt_tap', HW * 0.5); tp.setPosition(HW * 0.6, HW * 0.22); hand.addChild(tp, 1);
        p.box.addChild(hand, 42);
        p.art('hale_peek', 172 * K, X(76), Y(678), 41);      // anh 13/12: cả khối thám tử thấp xuống 14 px tờ, không đè bảng
        var bb = bubble(p, 398 * K, X(347), Y(640), 40, 80 * K), tx = null;
        // dải chấm trang + "1/3" (tờ: chấm x 255..315, y 677; chữ x 345)
        var dots = [];
        for (var d = 0; d < 3; d++) dots.push(p.art('eb_dot_off', 16 * K, X(262 + d * 22), Y(688), 40));      // anh 14/12: chấm cao lên, cách nút
        var pg = null;
        p.art('eb_flr_l', 46 * K, X(172), Y(729), 40); p.art('eb_flr_r', 46 * K, X(441), Y(729), 40);
        var nb = p.button('eb_btn_next', 224 * K, X(306), Y(729), T.next, function () { show(step + 1); }, { sound: 'button', size: 60, textW: 150 * K, h: 54 * K, z: 40, ow: 2 });
        p._tour = { next: nb, hand: hand, step: function () { return step; } };
        function show(i) {
            if (i >= STEPS.length) { fin(); return; }
            step = i;
            var k;
            for (k = 0; k < lifted.length; k++) lifted[k].n.setLocalZOrder(lifted[k].z);
            lifted = [];
            var st = STEPS[i];
            for (k = 0; k < st.nodes.length; k++) { var z0 = st.nodes[k].getLocalZOrder(); lifted.push({ n: st.nodes[k], z: z0 }); st.nodes[k].setLocalZOrder(20 + z0); }
            for (k = 0; k < 3; k++) {
                var on = k === i, dn = MNArt.sprite(on ? 'eb_dot_on' : 'eb_dot_off', 16 * K);
                dn.setPosition(dots[k].getPosition()); p.box.addChild(dn, 40); dots[k].removeFromParent(true); dots[k] = dn;
            }
            if (pg) pg.removeFromParent(true);
            pg = MNArt.label((i + 1) + '/3', 30, C.cream, { font: 'black', outline: C.shadow });
            p.add(pg, X(345), Y(688) - MNPopups.capDy('black', pg._fs * pg.getScaleY()), 40);
            // mockup bước 1: từng mảnh di chúc sáng vàng (quầng mềm eb_wglow2 cộng sáng sau mỗi ô)
            for (k = 0; k < wgl.length; k++) wgl[k].removeFromParent(true);
            wgl = [];
            if (i === 0) G.wpos.forEach(function (q) {
                var g = MNArt.sprite('eb_wglow2', 76 * K, 64 * K); g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);      // quầng mềm ôm từng ô (mockup)
                g.setPosition(q[0], q[1]); p.box.addChild(g, 19); wgl.push(g);
                g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 140), cc.fadeTo(0.8, 220))));
            });
            // anh 14/12 "có khoanh vùng": khung sáng vàng ôm cả vùng 15 mảnh (Codex vẽ theo khuôn chữ nhật bo x 40..546, y 94..205 tờ)
            if (i === 0) {
                var rg = MNArt.sprite('eb_regglow', 598 * K, 199.4 * K); rg.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                rg.setPosition(X(293), Y(149.5)); p.box.addChild(rg, 19); wgl.push(rg);
                rg.setOpacity(0); rg.runAction(cc.sequence(cc.fadeTo(0.3, 255), cc.callFunc(function () {
                    rg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 170), cc.fadeTo(0.7, 255))));
                })));
            }
            if (tx) tx.removeFromParent(true);
            tx = rich(st.txt, 40, NAVY, bb.tw * 1.2, true);      // ngắt rộng: 2 dòng chữ to thay 3 dòng chữ nhỏ (bước 3)
            MNArt.fit(tx, bb.tw, bb.th);
            p.add(tx, bb.cx, bb.cy, 41);
            var a = st.at();
            hand.stopAllActions(); hand.setPosition(a.x + 6, a.y - 6);
            hand.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.4, cc.p(10, -10)), cc.moveBy(0.4, cc.p(-10, 10)))));
            // bước cuối: NEXT -> ĐÃ HIỂU, cùng kiểu chữ nút (anh 14/12 "text trong button bé": trước fit theo cao 34 -> chữ 2 dấu co nhỏ)
            if (i === STEPS.length - 1) MNUi.relabel(nb, ST.gotIt, { size: 60, textW: 150 * K, ow: 2 });
            MNUi.Fx.popIn(bb.sp, 0); MNUi.Fx.popIn(tx, 0.05);
        }
        show(0);
    }

    // ---------------------------------------------------------------- [6] MÀN KẾT (chương 15)
    /** anh 15/12: hết chương 15 = truyện tranh lộ mặt (MNEpilogue, lớp phủ trên bàn) -> trang hồ sơ (record) -> cb. */
    function ending(owner, cb) {
        var sc = owner.scene;
        if (!sc || typeof MNEpilogue === 'undefined') { record(owner, cb); return; }
        // tranh ep1..7 ở nhóm tải chương 15 (c15): người chơi tới đây đã có; thiếu (gói lỗi) thì vào thẳng trang hồ sơ, không treo
        if (typeof MNEvent !== 'undefined' && MNEvent.hasPart && !MNEvent.hasPart('c15')) { record(owner, cb); return; }
        var E = null;
        try { E = new MNEpilogue(sc, cb); } catch (e) { MNDiag.error('epilogue', e); }
        if (!E) { record(owner, cb); return; }
        sc._epi = E;
        sc.addChild(E, 90);
    }
    /**
     * Trang hồ sơ cuối = TẬP HỒ SƠ VỤ ÁN (anh 15/12 "popup khép lại vụ án nên thiết kế như tờ hồ sơ", duyệt mockup
     * manor-art/epi/D/end_dossier.png 1080 x 1920): tập hồ sơ mở d_folder (Codex tách rỗng), tab "HỒ SƠ SỐ 15", tên Người Bí Ẩn,
     * polaroid Gilbert + dấu THỦ PHẠM, 3 mục THỦ PHẠM / ĐỘNG CƠ / KẾT CỤC, băng LƯỢT ĐOÁN CỦA BẠN + dòng giải thích, 5 dòng chương
     * (chip | ảnh tròn | tên | dấu mực X / – / ✓), điểm "n / 5 ĐÚNG", huy chương danh hiệu, dấu to ĐÃ KHÉP HỒ SƠ, TIẾP TỤC giữa.
     * Toạ độ = px mockup (DM): M(x, y) -> đv popup (tâm màn 540, 960).
     */
    var DM = {
        // d_folder (Codex tách rỗng, kéo vừa hộp tập hồ sơ mockup) đo lại theo chính tấm: tab y 79, vạch tiêu đề 263, băng 799, khung
        // danh sách 896..1378, 5 dòng tâm 953 / 1053 / 1143 / 1233 / 1328, mép giấy dưới 1711
        folder: [532, 882, 1066, 1726],
        tab: [757, 79, 400], title: [570, 204, 660], pola: [285, 500, 400, -3], guilty: [330, 652, 270, -10],
        tags: [[518, 300], [518, 425], [518, 594]], vals: [[518, 352], [518, 502], [518, 643]], valW: 470,
        band: [535, 777, 560], sub: [540, 862, 860],      // anh 15/12 "nâng biển YOUR GUESSES, dòng Each time chật": băng + dây + ghim trong d_folder dời lên 17 px ảnh (~ 22 px tờ)
        rows: [953, 1053, 1143, 1233, 1328], chip: [200, 170, 56], av: [370, 112], name: [465, 380], mark: [905, 62],
        score: [672, 1425, 520], medal: [222, 1565, 300], closed: [690, 1585, 560, -12], btn: [540, 1830, 600], flr: [172, 908]
    };
    function record(owner, cb) {
        var ST = S(), fr = MNStory.firstRight(), ti = MNStory.titleOf(fr), MA = MNStory.MASTER;
        var p = new MNUi.Pop(owner, 1060, 1880, { panel: false, closable: false, dim: 205, extraTop: 0 });      // Pop.fit tự thu khi màn thấp
        var M = function (x, y) { return { x: x - 540, y: 960 - y }; };
        var lab = function (str, sz, col, w, h, font, x, y, z, ax) {
            var l = MNArt.label(str, sz, col, { font: font || 'black' });
            MNArt.fit(l, w, h || sz * 1.3);
            if (ax === 0) l.setAnchorPoint(0, 0.5);
            var q = M(x, y);
            p.add(l, q.x, q.y - MNPopups.capDy(font || 'black', l._fs * l.getScaleY()), z || 6);
            return l;
        };
        var INK = cc.color(40, 30, 22), RED = cc.color(150, 22, 26);
        // tập hồ sơ
        var f = DM.folder, fq = M(f[0], f[1]);
        p.art('d_folder', f[2], fq.x, fq.y, 2, f[3]);
        lab(fmt(ST.caseNo, 15), 50, INK, DM.tab[2] * 0.84, 54, 'black', DM.tab[0], DM.tab[1]);
        // anh 15/12 "chữ THE STRANGER lệch, tràn ra ngoài": mockup end_dossier đo nét chữ x 232..909, y 159..222 (chữ hoa ~ 60, tâm 570, 190);
        // bản cũ cỡ 100 / cao 104 trên máy thật to hơn mockup, trồi qua mép giấy trên -> cỡ 80, trần 660 x 84, tâm y 194
        lab(plain(ST.fileTitle).toUpperCase(), 80, cc.color(22, 52, 36), DM.title[2], 84, 'black', DM.title[0], DM.title[1]);
        // polaroid + dấu THỦ PHẠM
        var pq = M(DM.pola[0], DM.pola[1]);
        polaroid(p, charOf(MA), pq.x, pq.y, DM.pola[2], DM.pola[3], 4);
        var sg = new cc.Node(), ss = MNArt.sprite('k_stamp', DM.guilty[2]);
        sg.setCascadeOpacityEnabled(true);
        sg.addChild(ss, 0);
        var sl = MNArt.label(plain(MNText.T.epi.stamp), 64, cc.color(196, 26, 30), { font: 'black' });
        MNArt.fit(sl, DM.guilty[2] * 0.8, MNArt.h(ss) * 0.6);
        sl.setPosition(0, -MNPopups.capDy('black', sl._fs * sl.getScaleY()));
        sg.addChild(sl, 1);
        sg.setRotation(DM.guilty[3]);
        var gq = M(DM.guilty[0], DM.guilty[1]);
        p.add(sg, gq.x, gq.y, 8);
        stamp(sg, 0.5);
        // 3 mục: nhãn trên thẻ kem + giá trị chữ đánh máy
        var FT = [ST.fCulprit, ST.fMotive, ST.fOutcome], FV = [ST.vCulprit, ST.vMotive, ST.vOutcome];
        for (var i = 0; i < 3; i++) {
            var tg = MNArt.label(plain(FT[i]), 34, INK, { font: 'black' });
            MNArt.fit(tg, 300, 40);
            var tw = MNArt.w(tg) + 34, tq = M(DM.tags[i][0], DM.tags[i][1]);
            p.add(MNPopups._slice3('c_plaque', tw, 52, 90), tq.x + tw / 2, tq.y, 5);
            tg.setAnchorPoint(0, 0.5);
            p.add(tg, tq.x + 17, tq.y - MNPopups.capDy('black', tg._fs * tg.getScaleY()), 6);
            var vv = rich(FV[i], 42, INK, DM.valW, false), vq = M(DM.vals[i][0], DM.vals[i][1]);
            MNArt.fit(vv, DM.valW, 96);
            vv.setAnchorPoint(0, 0.5);
            p.add(vv, vq.x, vq.y, 6);
        }
        // băng LƯỢT ĐOÁN + giải thích
        lab(plain(ST.journey).toUpperCase(), 46, INK, DM.band[2] * 0.8, 56, 'black', DM.band[0], DM.band[1]);
        var js = rich(ST.journeySub, 30, INK, DM.sub[2], true), jq = M(DM.sub[0], DM.sub[1]);
        MNArt.fit(js, DM.sub[2], 44);
        p.add(js, jq.x, jq.y, 6);
        // 5 dòng chương
        var right = 0;
        for (i = 0; i < MNStory.LOST.length && i < DM.rows.length; i++) {
            var c = MNStory.LOST[i], gs = MNStory.guessOf(c), y = DM.rows[i], ok = gs === MA, ch = gs ? charOf(gs) : null;
            if (ok) right++;
            var cq = M(DM.chip[0], y);
            p.add(MNPopups._slice3('c_plaque', DM.chip[1], DM.chip[2], 90), cq.x, cq.y, 5);
            lab(fmt(ST.chipCh, c), 36, INK, DM.chip[1] * 0.78, 38, 'black', DM.chip[0], y);
            var aq = M(DM.av[0], y);
            if (ch) p.art(MNArt.square(ch).replace(/^b_p_/, 'b_av_'), DM.av[1], aq.x, aq.y, 5);
            else { var av = p.art(gs === null ? 'g_sil' : 'c_qmark1', 0, aq.x, aq.y, 5, DM.av[1] * 0.8); if (gs === null) av.setColor(cc.color(150, 150, 150)); }
            lab(gs === null ? plain(ST.noGuess) : gs ? MNText.who(gs) : plain(ST.unknown), 40, gs === null ? cc.color(110, 100, 90) : INK,
                DM.name[1], 48, 'black', DM.name[0], y, 6, 0);
            var mq = M(DM.mark[0], y);
            p.art(gs === null ? 'd_dash' : ok ? 'd_ok' : 'd_x', DM.mark[1], mq.x, mq.y, 6);
        }
        // điểm + huy chương + dấu ĐÃ KHÉP HỒ SƠ
        lab(fmt(ST.score, right), 62, RED, DM.score[2], 62, 'black', DM.score[0], DM.score[1]);
        var mdq = M(DM.medal[0], DM.medal[1]);
        p.art('d_medal', DM.medal[2], mdq.x, mdq.y, 6);
        var mt = rich(half2(ST.titles[ti].toUpperCase()), 48, cc.color(70, 40, 10), 1e4, true);
        MNArt.fit(mt, DM.medal[2] * 0.68, DM.medal[2] * 0.4);
        p.add(mt, mdq.x, mdq.y + DM.medal[2] * 0.14, 7);
        var cn = new cc.Node(), cs = MNArt.sprite('k_stamp', DM.closed[2]);
        cn.setCascadeOpacityEnabled(true);
        cn.addChild(cs, 0);
        var cl = MNArt.label(plain(ST.endTitle).toUpperCase(), 90, cc.color(196, 26, 30), { font: 'black' });
        MNArt.fit(cl, DM.closed[2] * 0.86, MNArt.h(cs) * 0.64);
        cl.setPosition(0, -MNPopups.capDy('black', cl._fs * cl.getScaleY()));
        cn.addChild(cl, 1);
        cn.setRotation(DM.closed[3]);
        var cq2 = M(DM.closed[0], DM.closed[1]);
        p.add(cn, cq2.x, cq2.y, 8);
        stamp(cn, 1.1);
        // TIẾP TỤC giữa + hoa văn 2 bên
        var bq = M(DM.btn[0], DM.btn[1]);
        var go = btn(p, 'c_btn_green', DM.btn[2], bq.x, bq.y, ST.cont, function () { p.closeFx(cb); });
        p.art('cm_flr_l', 110, DM.flr[0] - 540, bq.y, 4); p.art('cm_flr_r', 110, DM.flr[1] - 540, bq.y, 4);
        MNUi.Fx.breathe(go.node, 0.03, 1.4, 0);
        p.onBack = function () { p.closeFx(cb); };
        p.centerVis();
        p.open();
        p._parts = { go: go, score: right };
        return p;
    }

    /** Xong vụ trong chương (bàn gọi trước khi sang vụ kế): chương vừa xong + chưa xem cảnh chốt -> finale; còn vụ -> bảng chương. */
    function afterCase(B, cb) {
        if (!inChapter(B)) return false;
        var c = MNProgress.chapterOf(B.lv, B.idx), ch = MNProgress.chapter(c);
        if (ch.complete) {
            if (MNStory.pending() !== c) return false;
            // anh 15/12: xong vụ chốt -> bảng chương (thanh 9 -> 10, rương + MỞ RƯƠNG) trước, mở rương xong mới sang cảnh chốt
            if (MNProgress.chapChest(c).ready) tracker(B, c, function () { finale(B, c, cb); });
            else finale(B, c, cb);
            return true;
        }
        tracker(B, c, cb);
        return true;
    }

    return { tracker: tracker, strip: strip, STRIP_H: STRIP_H, inChapter: inChapter, finale: finale, guess: guess, evidence: evidence, ending: ending, record: record,
             afterCase: afterCase, culprit: culprit };
})();
