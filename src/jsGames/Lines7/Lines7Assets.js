/**
 * Lines7Assets.js — nơi DUY NHẤT biết vai trò nào ứng với ảnh nào.
 *
 * Bộ MINIMAL MATTE (Lines7_dev, anh duyệt bộ mockup v3 ngày 02/11). Ảnh vẽ bằng Codex (5 tờ nền
 * trong suốt), cắt bằng tools/l7_art.py thành:
 *
 *   l7_ui1.webp + .plist   bóng 5 màu, bóng đổ, quầng chọn, chấm đường, mảnh vỡ, sóng, vệt sáng,
 *                          thẻ, nút, ô điểm danh, kim cương, icon vật phẩm, cúp, logo, popup
 *   l7_quad.png            ô trắng đặc 8x8 — nền bàn cờ, lớp mờ popup, mảng màu phẳng
 *
 * Mảnh ra 2 px / đơn vị thiết kế -> sprite setScale(0,5) (sp / spW / spH lo hộ).
 * Tên khung mang tiền tố l7c_: SpriteFrameCache dùng chung cả app và addSpriteFrames BỎ QUA tên đã có.
 *
 * Thẻ / nút kéo giãn bằng slice9 / slice3H tự cắt bằng setTextureRect trên CHÍNH khung đó (không dùng
 * ccui.Scale9Sprite: dải giữa hẹp loang vệt đen trên GPU thật, xem Stack).
 *
 * Gốc node do slice9 / slice3H trả về ở TÂM khung và KHÔNG setContentSize: cc.Node của JSB neo (0,0),
 * đặt cỡ là node lệch nửa khung so với chỗ ta tính.
 */

var L7_ART_S = 2;               // px atlas / đơn vị thiết kế

var L7Assets = (function () {

    var DIR = 'res/Lines7/';
    // 04/11: mảnh tách thẳng từ mockup (logo, nút popup / DAILY, ô ngày) tràn sang trang 2 (2048 x ~400)
    var PAGES = ['l7_ui1', 'l7_ui2'];
    var QUAD = DIR + 'l7_quad.png';

    // Thứ tự đúng thứ tự màu của luật chơi (L7_TILE): đỏ, lam, lá, vàng, tím.
    var BALL = ['ball_r', 'ball_b', 'ball_g', 'ball_y', 'ball_p'];

    // Màu "đại diện" của từng bóng (mảnh vỡ, vệt sáng, chữ điểm nhuộm theo).
    var BALL_RGB = [[232, 84, 78], [38, 129, 233], [99, 183, 96], [232, 181, 49], [134, 74, 224]];

    // Cạnh nắp (px atlas) khi cắt 9 lát — đo từ bán kính bo góc của từng khung.
    var CAP = {
        card: 64, card_dark: 64, sq: 48, boost: 48, tile: 40, tile_ok: 40, tile_now: 64,
        levelcard: 56, halo: 72, slot: 20
    };
    // 03/11: mảnh PHẲNG tờ kG có lề bóng mờ SH_PAD px mọi phía (tools/l7_art.py) -> slice9 / slice3H nới w, h đúng
    // phần lề để THÂN mảnh vẫn đúng cỡ gọi; nắp góc CAP = lề 20 + bán kính bo (~38 px thẻ, ~24 px ô vuông).
    var PAD = {
        card: 20, card_dark: 20, pill: 20, sq: 20, b_dark: 20, b_green: 20, b_white: 20, b_coral: 20,
        b_mustard: 20, boost: 20, tile: 20, tile_ok: 20
    };

    // 04/11 (tools/l7_art_0411.py in bảng L7_BODY): mảnh 1:1 mockup có lề bóng / quầng KHÁC nhau mỗi phía -> lề THÂN
    // (alpha >= 200) tính bằng px khung: [trái, trên, phải, dưới]. art() / artH() đặt TÂM THÂN ở gốc node.
    var BODY = {
        bt_claim: [5, 3, 5, 12], bt_coral: [5, 3, 5, 11], bt_menu: [3, 3, 3, 3], bt_pa: [9, 3, 10, 17],
        bt_watch: [31, 37, 34, 34], bt_x2: [5, 3, 4, 12], day_now: [20, 21, 19, 23], day_ok: [5, 3, 4, 11],
        i_x2: [4, 3, 4, 7], bt_yes: [6, 3, 6, 13], bt_no: [6, 4, 6, 13], lv_art: [14, 3, 16, 15]
    };

    // icon vật phẩm theo id booster
    var BOOST_ICON = { recolor: 'i_recolor', phase: 'i_phase', remove: 'i_remove', undo: 'i_undo' };

    var _ready = false;
    var _hold = false;

    /** Nạp đồng bộ atlas. Gỡ texture CÙNG KHOÁ trước: bản CDN mới đè file cũ thì textureCache vẫn
     *  giữ ảnh cũ trong phiên (bài học Onet / Minesweeper / Stack). */
    function _load() {
        for (var i = 0; i < PAGES.length; i++) {
            var tex = DIR + PAGES[i] + '.webp', pl = DIR + PAGES[i] + '.plist';
            try {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                if (cc.textureCache.getTextureForKey(tex)) cc.textureCache.removeTextureForKey(tex);
                cc.textureCache.addImage(tex);
                cc.spriteFrameCache.addSpriteFrames(pl, tex);
            } catch (e) { cc.log('L7Assets: nap ' + PAGES[i] + ' loi ' + e); }
        }
        try {
            if (cc.textureCache.getTextureForKey(QUAD)) cc.textureCache.removeTextureForKey(QUAD);
            cc.textureCache.addImage(QUAD);
        } catch (e2) { cc.log('L7Assets: nap quad loi ' + e2); }
        _ready = true;
    }

    function _frame(name) {
        if (!_ready) _load();
        var f = cc.spriteFrameCache.getSpriteFrame('l7c_' + name);
        if (!f) cc.log('L7Assets: thieu khung ' + name);
        return f;
    }

    /** Sprite atlas ở cỡ thiết kế (đã nhân 1 / L7_ART_S). */
    function _sp(name) {
        var f = _frame(name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        sp.setScale(1 / L7_ART_S);
        return sp;
    }

    /** Một mảnh của khung `name`: ô (u, v, w, h) tính bằng px khung, gốc trên-trái như texture. */
    function _piece(name, u, v, w, h) {
        var f = _frame(name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        if (!f) return sp;
        var r = f.getRect();
        if (w < 1) w = 1;
        if (h < 1) h = 1;
        sp.setTextureRect(cc.rect(r.x + u, r.y + v, w, h), false, cc.size(w, h));
        return sp;
    }

    function _box(name) {
        var f = _frame(name);
        if (!f) return { w: 1, h: 1 };
        var r = f.getRect();
        return { w: r.width, h: r.height };
    }

    function _container() {
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setCascadeColorEnabled(true);
        return n;
    }

    return {

        /** Nạp atlas nếu chưa nạp. Gọi được nhiều lần. */
        ensure: function () { if (!_ready) _load(); },

        /** Lần unload() kế tiếp bỏ qua — ván về sảnh bằng một Lines7GameScene mới. */
        hold: function () { _hold = true; },

        /** Gỡ atlas khi rời game (Lines7GameScene.onExit). */
        unload: function () {
            if (_hold) { _hold = false; return; }
            if (!_ready) return;
            for (var i = 0; i < PAGES.length; i++) {
                try {
                    cc.spriteFrameCache.removeSpriteFramesFromFile(DIR + PAGES[i] + '.plist');
                    cc.textureCache.removeTextureForKey(DIR + PAGES[i] + '.webp');
                } catch (e) {}
            }
            try { cc.textureCache.removeTextureForKey(QUAD); } catch (e2) {}
            _ready = false;
        },

        sp: _sp,

        /** Node rỗng đã bật cascade opacity / color (để fade cả cụm). */
        group: _container,

        /** Sprite co đều cho bề ngang w (đơn vị thiết kế). */
        spW: function (name, w) {
            var sp = _sp(name), b = _box(name);
            sp.setScale(w / b.w);
            return sp;
        },

        /** Sprite co đều cho bề cao h. */
        spH: function (name, h) {
            var sp = _sp(name), b = _box(name);
            sp.setScale(h / b.h);
            return sp;
        },

        /** Sprite co đều cho LỌT khung w x h. */
        spFit: function (name, w, h) {
            var sp = _sp(name), b = _box(name);
            sp.setScale(Math.min(w / b.w, h / b.h));
            return sp;
        },

        /** Bề ngang / bề cao (đơn vị thiết kế) của khung ở cỡ gốc (setScale 0,5). */
        size: function (name) {
            var b = _box(name);
            return { w: b.w / L7_ART_S, h: b.h / L7_ART_S };
        },

        /** Bóng màu c (0..4), đường kính d. */
        ball: function (c, d) { return this.spW(BALL[c] || BALL[0], d); },

        ballRGB: function (c) { return BALL_RGB[c] || BALL_RGB[0]; },

        /** Kim cương pha lê — đơn vị tiền tệ — bề ngang d. */
        gem: function (d) { return this.spW('gem', d); },

        /** Icon vật phẩm theo id booster, cạnh dài d. */
        boostIcon: function (id, d) { return this.spFit(BOOST_ICON[id] || 'i_undo', d, d); },

        /**
         * Mảng màu phẳng w x h từ ô trắng 8x8, neo (0,0) — nền bàn cờ, lớp mờ popup.
         * `rgb` mảng [r,g,b], `a` 0..255.
         */
        quad: function (w, h, rgb, a) {
            this.ensure();
            var sp = new cc.Sprite(QUAD);
            sp.setAnchorPoint(cc.p(0, 0));
            sp.setScaleX(w / 8);
            sp.setScaleY(h / 8);
            if (rgb) sp.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
            if (a !== undefined) sp.setOpacity(a);
            return sp;
        },

        /**
         * Khung 9 lát kéo về w x h (đơn vị thiết kế). Nắp góc giữ đúng tỉ lệ ảnh nhân `s` (mặc định 1,
         * tức nắp = CAP px / 2 đơn vị). Dải cạnh + lõi lấy 8 px giữa khung kéo giãn. Gốc ở TÂM.
         * Mảnh giữa đặt KHÍT nắp (04/11 bỏ chờm 0,5 đơn vị: soát BlueStacks thấy vạch sẫm ở bóng mờ dưới nút / thẻ,
         * chỗ chờm vẽ hai lần; cạnh chung cùng một phép biến đổi nên GPU không hở).
         */
        slice9: function (name, w, h, s) {
            var node = _container();
            var b = _box(name);
            if (PAD[name]) {
                var pu = PAD[name] * (s || 1) / L7_ART_S;
                w += 2 * pu; h += 2 * pu;
            }
            var c = CAP[name] || 32;
            if (c * 2 > b.w - 8) c = Math.floor((b.w - 8) / 2);
            if (c * 2 > b.h - 8) c = Math.floor((b.h - 8) / 2);
            var k = (s || 1) / L7_ART_S;                 // px khung -> đơn vị thiết kế cho nắp
            var cw = c * k, ch = c * k;
            if (cw * 2 > w) { cw = w / 2; ch = cw; }
            if (ch * 2 > h) { ch = h / 2; cw = ch; }
            var mx = Math.floor(b.w / 2) - 4, my = Math.floor(b.h / 2) - 4;
            var midW = w - 2 * cw, midH = h - 2 * ch;
            var xs = [-w / 2, -w / 2 + cw, w / 2 - cw];
            var ys = [h / 2, h / 2 - ch, -h / 2 + ch];
            var us = [0, mx, b.w - c], uw = [c, 8, c];
            var vs = [0, my, b.h - c], vh = [c, 8, c];
            var dw = [cw, midW, cw], dh = [ch, midH, ch];
            for (var row = 0; row < 3; row++) {
                for (var col = 0; col < 3; col++) {
                    if (dw[col] <= 0.01 || dh[row] <= 0.01) continue;
                    var p = _piece(name, us[col], vs[row], uw[col], vh[row]);
                    p.setAnchorPoint(cc.p(0, 1));
                    var ow = 0, oh = 0;   // 04/11: bỏ chờm 1 đơn vị - bóng bán trong suốt vẽ hai lần thành vạch sẫm trên máy
                    p.setScaleX((dw[col] + ow) / uw[col]);
                    p.setScaleY((dh[row] + oh) / vh[row]);
                    p.setPosition(xs[col] - ow / 2, ys[row] + oh / 2);
                    node.addChild(p, (col === 1 || row === 1) ? 0 : 1);
                }
            }
            return node;
        },

        /**
         * Mảnh 1:1 mockup (04/11): sprite thường (KHÔNG cắt lát), thân rộng `w` đơn vị (bỏ trống = cỡ gốc = cỡ mockup),
         * điểm neo đặt ở TÂM THÂN (lề bóng / quầng trên dưới không đều nên tâm khung lệch tâm thân).
         */
        art: function (name, w) {
            var sp = _sp(name), b = _box(name), ins = BODY[name] || [0, 0, 0, 0];
            var bw = b.w - ins[0] - ins[2], bh = b.h - ins[1] - ins[3];
            if (w) sp.setScale(w / bw);
            sp.setAnchorPoint(cc.p((ins[0] + bw / 2) / b.w, (ins[3] + bh / 2) / b.h));
            return sp;
        },

        /** Cỡ THÂN (đơn vị thiết kế, cỡ gốc) của mảnh 1:1 mockup — vùng bấm của nút. */
        bodySize: function (name) {
            var b = _box(name), ins = BODY[name] || [0, 0, 0, 0];
            return { w: (b.w - ins[0] - ins[2]) / L7_ART_S, h: (b.h - ins[1] - ins[3]) / L7_ART_S };
        },

        /**
         * Mảnh 1:1 mockup kéo NGANG cho thân rộng `w` (cao giữ cỡ gốc): hai đầu nguyên vẹn (lề + nửa thân cao), dải giữa
         * 8 px kéo ra. Chỉ KÉO RA, không bao giờ thu: w nhỏ hơn cỡ gốc thì trả art() co đều (GPU loang khi thu dải giữa).
         * Gốc ở TÂM THÂN.
         */
        artH: function (name, w) {
            var b = _box(name), ins = BODY[name] || [0, 0, 0, 0];
            var bw = b.w - ins[0] - ins[2], bh = b.h - ins[1] - ins[3];
            var k = 1 / L7_ART_S;
            if (w <= (bw + 0.5) * k) return this.art(name, w);
            var node = _container();
            var cl = Math.floor(ins[0] + bh / 2), cr = Math.floor(ins[2] + bh / 2);
            var oy = ((ins[3] + bh / 2) / b.h - 0.5) * b.h * k;     // tâm thân so với tâm khung (đơn vị)
            var x0 = -w / 2 - ins[0] * k, x1 = w / 2 + ins[2] * k;
            var l = _piece(name, 0, 0, cl, b.h), r = _piece(name, b.w - cr, 0, cr, b.h);
            l.setAnchorPoint(cc.p(0, 0.5)); r.setAnchorPoint(cc.p(1, 0.5));
            l.setScale(k); r.setScale(k);
            l.setPosition(x0, -oy); r.setPosition(x1, -oy);
            var mw = (x1 - cr * k) - (x0 + cl * k);
            var m = _piece(name, Math.floor(b.w / 2) - 4, 0, 8, b.h);
            m.setAnchorPoint(cc.p(0.5, 0.5));
            // KHÔNG chờm (mw + 1): bóng mờ dưới nút bán trong suốt, chỗ chờm vẽ hai lần thành vạch sẫm (soát máy 04/11)
            m.setScale(mw / 8, k);
            m.setPosition((x0 + cl * k + x1 - cr * k) / 2, -oy);
            node.addChild(m, 0);
            node.addChild(l, 1);
            node.addChild(r, 1);
            return node;
        },

        /** Khung 3 lát NGANG (nút, viên thuốc, thanh tiến độ), co đều theo bề cao h. Gốc ở TÂM. */
        slice3H: function (name, w, h) {
            var node = _container();
            var b = _box(name);
            var pad = PAD[name] || 0;
            var k = h / (b.h - 2 * pad);       // thân (trừ lề bóng) cao đúng h
            w += 2 * pad * k;
            var c = Math.floor(b.h / 2);
            if (c * 2 > b.w - 8) c = Math.floor((b.w - 8) / 2);
            var cw = c * k;
            if (cw * 2 > w) cw = w / 2;
            var l = _piece(name, 0, 0, c, b.h), r = _piece(name, b.w - c, 0, c, b.h);
            l.setAnchorPoint(cc.p(0, 0.5)); r.setAnchorPoint(cc.p(1, 0.5));
            l.setScale(cw / c, k); r.setScale(cw / c, k);
            l.setPosition(-w / 2, 0); r.setPosition(w / 2, 0);
            var mw = w - 2 * cw;
            if (mw > 0.01) {
                var m = _piece(name, Math.floor(b.w / 2) - 4, 0, 8, b.h);
                m.setAnchorPoint(cc.p(0.5, 0.5));
                m.setScale(mw / 8, k);          // khít, không chờm (xem slice9)
                m.setPosition(0, 0);
                node.addChild(m, 0);
            }
            node.addChild(l, 1);
            node.addChild(r, 1);
            return node;
        },

        /**
         * Chữ Helvetica đậm (font của mockup), tâm (0,5; 0,5). `rgb` mảng [r,g,b]; `out` bề dày viền
         * (0 = không) và `outRgb` màu viền. Có viền thì màu chữ đặt bằng setTextColor để setColor không
         * nhuộm luôn cả viền.
         *
         * KHÔNG fade chữ bằng setOpacity: ccui.Text trên JSB không ăn opacity (đã thấy trên máy). Muốn
         * chữ biến mất thì co về 0 rồi gỡ.
         */
        txt: function (str, size, rgb, out, outRgb, font) {
            var l = new ccui.Text('' + str, font || (size >= L7_FONT_BIG ? L7_FONT_TITLE : L7_FONT), Math.round(size));
            l.setAnchorPoint(cc.p(0.5, 0.5));
            var c = rgb || L7_INK;
            var c4 = cc.color(c[0], c[1], c[2], 255);
            if (out) {
                var o = outRgb || [255, 255, 255];
                try { l.enableOutline(cc.color(o[0], o[1], o[2], 255), out); } catch (e) {}
                try { l.setTextColor(c4); } catch (e2) { l.setColor(c4); }
            } else {
                l.setColor(c4);
            }
            return l;
        }
    };
})();

// ════════════════════════════════════════════════════════════════
// HOẠT CẢNH SẢNH + POPUP (anh 05/11: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và
// thích thú, làm từng game sống động hơn nhé")
// ════════════════════════════════════════════════════════════════

/**
 * MỌI hằng thời gian của hoạt cảnh sảnh / popup nằm ở bảng này. MINIMAL MATTE nên chuyển động tinh tế: trượt ngắn +
 * co giãn nhẹ + mờ dần (chỉ sprite — ccui.Text trên JSB không ăn opacity), hạt lấp lánh ít và mảnh.
 * Đơn vị: giây; dx / dy = đơn vị thiết kế; K = hệ số scale so với cỡ CUỐI (cỡ cuối = cỡ bố cục đã duyệt, không đổi).
 */
var L7_FX = {
    // ── sảnh: hoạt cảnh vào (mới vào sảnh / đổi trang) ──
    bandAt: 0.04, bandGap: 0.06,  // dải hàng nhô lên lần lượt: dải thứ j bắt đầu ở bandAt + j * bandGap
    bandDy: 36, bandT: 0.38,      // ... nhô từ thấp hơn 36, easeBackOut
    logoDy: 70, logoT: 0.5,       // logo HOME rơi từ cao hơn 70, easeBackOut nảy nhẹ lúc tới chỗ
    flashAt: 0.36, flashT: 0.55,  // lúc logo chạm chỗ: quầng vàng loé + vệt sáng quét qua chữ + tia lấp lánh bung
    fxAt: 0.3, fxT: 0.3,          // vệt bay quanh logo hiện dần
    btnAt: 0.3, btnGap: 0.075,    // nút sảnh bung so le 75 ms
    pop0: 0.6, popK: 1.06, popUp: 0.14, popDown: 0.1,   // nút bung 0,6 -> 1,06 -> 1
    walletAt: 0.1, walletDx: 90, walletT: 0.34,         // ví kim cương trượt vào từ phải (chỉ lúc mới vào sảnh)
    titleDx: -24, titleT: 0.3,    // tên trang trượt vào từ trái
    navDy: -34, navT: 0.34,       // thanh tab đáy trồi lên (chỉ lúc mới vào sảnh)
    barAt: 0.14, barT: 0.5,       // thanh tiến độ nhiệm vụ chạy từ 0 (tính từ lúc thẻ của nó bắt đầu nhô)
    countT: 0.5, countN: 18,      // số đếm lên: 18 nhịp trong 0,5 s, chậm dần cuối
    replayMs: 500,                // banner về trong 0,5 s sau khi vào trang (dựng lại) -> chạy lại hoạt cảnh vào
    // ── sảnh: vòng lặp nhẹ, bắt đầu khi hoạt cảnh vào đã xong ──
    loopAt: 0.9,
    breathK: 1.035, breathT: 0.7, // nút chính thở (chu kỳ 1,4 s); 1,035 vì nút rộng 466 (1,05 tràn lề 17 của màn)
    breathKs: 1.05,               // nút nhỏ (CLAIM nhiệm vụ, NO, x2 ...)
    shineT: 0.6, shineEvery: 3.4, // vệt sáng lướt qua nút chính, mỗi ~4 s một lần
    dotK: 1.3, dotT: 0.22, dotRest: 1.1,  // chấm đỏ DAILY nhịp: phồng 1,3 rồi nghỉ
    twT: 1.6,                     // một nhịp sao lấp lánh (bung + xoay, tắt, nghỉ)
    driftT: 3.2, driftDy: 46,     // hạt bụi vàng trôi lên chậm quanh logo
    todayT: 0.8,                  // ô ngày hôm nay sáng nhịp (nửa chu kỳ)
    // ── popup ──
    dimIn: 0.15, dimA: 178,       // lớp mờ đen ~70 %
    body0: 0.55, bodyK: 1.04, bodyUp: 0.15, bodyDown: 0.08,      // khung + chữ + nút là MỘT khối, bung 0,55 -> 1,04 -> 1
    itemAt: 0.16, itemGap: 0.06, itemUp: 0.16, itemDown: 0.08,   // nội dung chính nảy lên lần lượt (từ 0)
    closeT: 0.12, closeK: 0.85    // đóng: rút nhanh (co 0,85 + mờ) rồi gỡ
};

/**
 * Bộ hoạt cảnh dùng chung sảnh + popup. Quy ước (bẫy JSB):
 *  - gọi trên node ĐÃ đứng ở chỗ / cỡ / độ mờ CUỐI: hàm tự ghi lại rồi dời đi, action kết thúc đúng giá trị cũ;
 *  - cỡ ghi bằng getScaleX / getScaleY (scaleTo nhận số tuyệt đối; X ≠ Y thì scaleTo(t, sx, sy));
 *  - vòng lặp: repeatForever luôn NGOÀI CÙNG, trễ thì sequence(delayTime, callFunc(runAction(repeatForever)))
 *    và action dựng ngay lúc runAction (action tạo sẵn để lâu trên JSB có thể chết câm);
 *  - breathe() đọc cỡ hiện tại làm cỡ gốc: gọi TRƯỚC pop() trên cùng node.
 */
var L7Fx = {

    /** Bung: ẩn tới lượt (d giây), hiện ở `from` x cỡ cuối -> K -> cỡ cuối. */
    pop: function (n, d, from, k, up, down) {
        var F = L7_FX, sx = n.getScaleX(), sy = n.getScaleY();
        if (from === undefined || from === null) from = F.pop0;
        k = k || F.popK; up = up || F.popUp; down = down || F.popDown;
        n.setScale(sx * from, sy * from);
        var a = [];
        if (d > 0) {
            n.setVisible(false);
            a.push(cc.delayTime(d));
            a.push(cc.callFunc(function () { n.setVisible(true); }));
        }
        a.push(cc.scaleTo(up, sx * k, sy * k).easing(cc.easeOut(2)));
        a.push(cc.scaleTo(down, sx, sy).easing(cc.easeSineInOut()));
        n.runAction(cc.sequence(a));
    },

    /** Nội dung popup nảy lên từ 0 (so le). */
    popItem: function (n, d) {
        var F = L7_FX;
        this.pop(n, d, 0, F.popK, F.itemUp, F.itemDown);
    },

    /** Trượt từ (x + dx, y + dy) về chỗ cũ; `back` = easeBackOut (nảy nhẹ), không thì easeOut(3). */
    slide: function (n, d, dx, dy, t, back) {
        var p = n.getPosition(), x = p.x, y = p.y;
        n.setPosition(x + dx, y + dy);
        var mv = cc.moveTo(t, cc.p(x, y)).easing(back ? cc.easeBackOut() : cc.easeOut(3));
        n.runAction(d > 0 ? cc.sequence(cc.delayTime(d), mv) : mv);
    },

    /** Sprite / khối cascade hiện dần từ 0 tới độ mờ hiện tại. */
    fadeIn: function (n, d, t) {
        var o = n.getOpacity();
        n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(d), cc.fadeTo(t, o)));
    },

    /** Trễ d giây rồi chạy repeatForever(mk()) — repeatForever ngoài cùng, action dựng đúng lúc chạy. */
    loop: function (n, d, mk) {
        n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
            n.runAction(cc.repeatForever(mk()));
        })));
    },

    /** Thở: cỡ hiện tại <-> K lần (chu kỳ 2t). Gọi TRƯỚC pop() trên cùng node. */
    breathe: function (n, d, k, t) {
        var sx = n.getScaleX(), sy = n.getScaleY();
        k = k || L7_FX.breathK; t = t || L7_FX.breathT;
        this.loop(n, d, function () {
            return cc.sequence(cc.scaleTo(t, sx * k, sy * k).easing(cc.easeSineInOut()),
                               cc.scaleTo(t, sx, sy).easing(cc.easeSineInOut()));
        });
    },

    /** Độ mờ thở giữa a và b (sprite / khối cascade), nửa chu kỳ t. */
    glowPulse: function (n, d, a, b, t) {
        this.loop(n, d, function () {
            return cc.sequence(cc.fadeTo(t, a).easing(cc.easeSineInOut()), cc.fadeTo(t, b).easing(cc.easeSineInOut()));
        });
    },

    /** Sao lấp lánh tại chỗ: cỡ 0 -> s (xoay) -> 0, nghỉ, lặp. `rest` = nghỉ thêm cho các sao lệch nhịp. */
    twinkle: function (n, d, rest) {
        var s = n.getScaleX(), t = L7_FX.twT;
        n.setScale(0);
        this.loop(n, d, function () {
            return cc.sequence(
                cc.spawn(cc.scaleTo(t * 0.28, s).easing(cc.easeOut(2)), cc.rotateBy(t * 0.28, 45)),
                cc.spawn(cc.scaleTo(t * 0.32, 0).easing(cc.easeIn(2)), cc.rotateBy(t * 0.32, 45)),
                cc.delayTime(t * 0.4 + (rest || 0)));
        });
    },

    /** Hạt bụi trôi lên chậm trong khung (x0, y0, w, h), mờ vào tới `a` rồi mờ ra, chỗ mới mỗi vòng. */
    drift: function (n, d, x0, y0, w, h, a) {
        var F = L7_FX, T = F.driftT, dy = F.driftDy;
        n.setOpacity(0);
        this.loop(n, d, function () {
            return cc.sequence(
                cc.callFunc(function () { n.setPosition(x0 + Math.random() * w, y0 + Math.random() * h); }),
                cc.spawn(cc.moveBy(T, cc.p(0, dy)),
                         cc.sequence(cc.fadeTo(T * 0.3, a), cc.delayTime(T * 0.35), cc.fadeTo(T * 0.35, 0))),
                cc.delayTime(0.5 + (d % 1) * 0.9));
        });
    },

    /**
     * Vệt sáng lướt chéo qua nút (con của cụm nút, gốc = tâm thân nút rộng w cao h): vệt `beam` dựng nghiêng 72°, dài
     * ~0,9 bề cao nút, chạy trong khoảng thân thẳng (trừ hai đầu bo tròn) nên không cần cắt. Vào mờ, ra mờ.
     */
    shine: function (parent, w, h, z, d, every) {
        var F = L7_FX, T = F.shineT;
        var b = L7Assets.sp('beam'), bs = L7Assets.size('beam');
        var k = (h * 0.9 / bs.w) / L7_ART_S;
        b.setScale(k, k * 1.8);
        b.setRotation(-72);
        b.setOpacity(0);
        var x0 = -w / 2 + h * 0.45, x1 = w / 2 - h * 0.45;
        b.setPosition(x0, 0);
        parent.addChild(b, z);
        this.loop(b, d, function () {
            return cc.sequence(
                cc.callFunc(function () { b.setPosition(x0, 0); }),
                cc.spawn(cc.moveTo(T, cc.p(x1, 0)).easing(cc.easeSineInOut()),
                         cc.sequence(cc.fadeTo(T * 0.4, 165), cc.delayTime(T * 0.2), cc.fadeTo(T * 0.4, 0))),
                cc.delayTime(every || F.shineEvery));
        });
        return b;
    },

    /** Số đếm lên from -> to (chậm dần cuối) rồi chốt đúng `to`. `fmt` đổi số ra chữ (mặc định l7Fmt). */
    count: function (lbl, from, to, d, fmt, t, steps) {
        var F = L7_FX, i = 0;
        fmt = fmt || l7Fmt; t = t || F.countT; steps = steps || F.countN;
        lbl.setString(fmt(from));
        lbl.runAction(cc.sequence(cc.delayTime(d),
            cc.repeat(cc.sequence(cc.callFunc(function () {
                i++;
                var e = 1 - Math.pow(1 - Math.min(1, i / steps), 3);
                lbl.setString(fmt(Math.round(from + (to - from) * e)));
            }), cc.delayTime(t / steps)), steps),
            cc.callFunc(function () { lbl.setString(fmt(to)); })));
    },

    /** Mở popup: lớp mờ hiện dần tới dimA, khối thân (cỡ cuối s) bung 0,55 -> 1,04 -> 1. */
    popupIn: function (dim, body, s) {
        var F = L7_FX;
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(F.dimIn, F.dimA));
        body.setScale(s * F.body0);
        body.runAction(cc.sequence(cc.scaleTo(F.bodyUp, s * F.bodyK).easing(cc.easeOut(2)),
                                   cc.scaleTo(F.bodyDown, s).easing(cc.easeSineInOut())));
    },

    /**
     * Đóng popup: khối thân co về 0,85 + mờ, lớp mờ tắt dần, xong thì gỡ cả `root`. `done` chạy ngay trước khi gỡ.
     * Người gọi tự chặn chạm trong lúc rút (gỡ khỏi biến "popup đang mở" trước khi gọi hàm này).
     */
    popupOut: function (root, dim, body, s, done) {
        var F = L7_FX;
        body.stopAllActions();
        body.runAction(cc.spawn(cc.scaleTo(F.closeT, s * F.closeK).easing(cc.easeIn(2)), cc.fadeOut(F.closeT)));
        dim.stopAllActions();
        dim.runAction(cc.fadeOut(F.closeT));
        root.runAction(cc.sequence(cc.delayTime(F.closeT), cc.callFunc(function () {
            if (done) done();
            root.removeFromParent();
        })));
    }
};
