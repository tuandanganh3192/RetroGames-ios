/**
 * StackAssets.js — nơi DUY NHẤT biết vai trò nào ứng với ảnh nào.
 *
 * Bộ BÁNH NGỌT (Stack_dev, anh duyệt mockup 02/11). Ảnh vẽ bằng Codex, cắt bằng tools/stk_art.py thành:
 *
 *   stk_ui1/2.webp + .plist   mảnh giao diện (logo, thẻ ví, thanh tab, nút, popup, 13 ảnh skin, đế bánh)
 *   stk_cake.webp + .plist    vân bánh: 25 vị, mỗi vị một mặt trên 256x256 (= 3x3 đơn vị thế giới) và một
 *                             dải cạnh 512x76 (= 3 đơn vị dài, cao đúng một tầng)
 *   stk_bg.webp               nền tiệm bánh, một ảnh tĩnh cho cả sảnh lẫn ván
 *
 * Mảnh UI ra 2 px / đơn vị thiết kế -> sprite setScale(0,5) (sp / spW / spH lo hộ).
 * Tên khung mang tiền tố stc_: SpriteFrameCache dùng chung cả app và addSpriteFrames BỎ QUA tên đã có.
 *
 * ── TẦNG BÁNH = BA SPRITE NGHIÊNG (makeSlab / setSlab) ─────────────────────
 *
 * Mặt khối đẳng cự là hình bình hành, nên mỗi mặt là MỘT cc.Sprite đặt anchor (0,0) rồi kéo bằng
 * scale + skew. Trong Node::getNodeToParentTransform (rotation 0) ma trận là T * S * K: một đơn vị trục x
 * địa phương ra (scaleX, scaleY*tanY), một đơn vị trục y ra (scaleX*tanX, scaleY). Mặt có hai cạnh e1
 * (ứng với bề ngang w của ô texture) và e2 (ứng với bề cao h) thì:
 *
 *     scaleX = e1.x / w     scaleY = e2.y / h     tanY = e1.y / (w*scaleY)     tanX = e2.x / (h*scaleX)
 *
 * Khối bị xén thì phần còn lại GIỮ đúng mảng vân nó đang mang: mỗi khối có ux/uz = toạ độ vân (0..3) của
 * góc nhỏ nhất, ô texture cắt bằng setTextureRect theo đó — nên chỗ xén không làm vân nhảy.
 */

var STK_ART_S = 2;              // px atlas / đơn vị thiết kế
var STK_TEX_TOP = 256;          // cạnh ảnh mặt trên (3 đơn vị thế giới)
var STK_TEX_SIDE_W = 512;       // dài dải cạnh (3 đơn vị thế giới)
var STK_TEX_SIDE_H = 76;        // cao dải cạnh (một tầng)

var STKAssets = (function () {

    var DIR = 'res/Stack/';
    var PAGES = ['stk_ui1', 'stk_ui2', 'stk_cake'];
    var BG = DIR + 'stk_bg.webp';
    // PNG lẻ còn dùng: ô trắng đặc (quad) cho lớp mờ. Vòng loé + hạt lấp lánh đã vào atlas (burst, twinkle).
    var PLATES = ['quad'];

    // Tên vai trò cũ -> khung mới, để lớp game/sảnh không phải biết tên khung.
    var ICON = {
        diamond: 'cherry', cherry: 'cherry', crown: 'crown_o', check: 'ok', ok: 'ok', lock: 'lock',
        ad: 'video', video: 'video', store: 'i_slice', home: 'i_home', mission: 'i_clip',
        star: 'i_gift', heart: 'heart', close: 'close', back: 'back'
    };

    var _ready = false;

    function _path(name) { return DIR + 'stk_' + name + '.png'; }

    /** Nạp đồng bộ 3 atlas + nền. Gỡ texture CÙNG KHOÁ trước: bản CDN mới đè file cũ thì textureCache vẫn
     *  giữ ảnh cũ trong phiên (bài học Onet / Minesweeper). */
    function _loadAtlas() {
        for (var i = 0; i < PAGES.length; i++) {
            var tex = DIR + PAGES[i] + '.webp', pl = DIR + PAGES[i] + '.plist';
            try {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                if (cc.textureCache.getTextureForKey(tex)) cc.textureCache.removeTextureForKey(tex);
                cc.textureCache.addImage(tex);
                cc.spriteFrameCache.addSpriteFrames(pl, tex);
            } catch (e) { cc.log('STKAssets: nap ' + PAGES[i] + ' loi ' + e); }
        }
        try {
            if (cc.textureCache.getTextureForKey(BG)) cc.textureCache.removeTextureForKey(BG);
            cc.textureCache.addImage(BG);
        } catch (e2) { cc.log('STKAssets: nap nen loi ' + e2); }
    }

    function _frame(name) {
        var f = cc.spriteFrameCache.getSpriteFrame('stc_' + name);
        if (!f) cc.log('STKAssets: thieu khung ' + name);
        return f;
    }

    /** Sprite atlas ở cỡ thiết kế (đã nhân 1 / STK_ART_S). */
    function _sp(name) {
        var f = _frame(name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        sp.setScale(1 / STK_ART_S);
        return sp;
    }

    function _shade(sp, k) {
        var v = Math.round(255 * k);
        sp.setColor(cc.color(v, v, v));
    }

    /** Đặt một mặt bình hành: gốc O, cạnh e1 theo bề ngang ô texture, e2 theo bề cao. */
    function _face(sp, ox, oy, e1x, e1y, e2x, e2y) {
        var cs = sp.getContentSize();
        var w = cs.width || 1, h = cs.height || 1;
        var sx = e1x / w, sy = e2y / h;
        if (!(sx > 0.0001)) sx = 0.0001;
        if (!(sy > 0.0001)) sy = 0.0001;
        sp.setScaleX(sx);
        sp.setScaleY(sy);
        sp.setSkewY(Math.atan(e1y / (w * sy)) * 180 / Math.PI);
        sp.setSkewX(Math.atan(e2x / (h * sx)) * 180 / Math.PI);
        sp.setPosition(ox, oy);
    }

    /** Ô texture con (toạ độ atlas) của khung `name`, cắt theo u0..u0+uw, v0..v0+vh tính bằng px khung. */
    function _crop(sp, name, u0, v0, uw, vh) {
        var f = _frame(name);
        if (!f) return;
        var r = f.getRect();
        if (uw < 1) uw = 1;
        if (vh < 1) vh = 1;
        if (u0 < 0) u0 = 0;
        if (v0 < 0) v0 = 0;
        if (u0 + uw > r.width) u0 = r.width - uw;
        if (v0 + vh > r.height) v0 = r.height - vh;
        sp.setTexture(f.getTexture());
        sp.setTextureRect(cc.rect(r.x + u0, r.y + v0, uw, vh), false, cc.size(uw, vh));
    }

    return {

        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            var paths = [];
            for (var i = 0; i < PLATES.length; i++) paths.push(_path(PLATES[i]));
            cc.loader.load(paths, function () {
                _loadAtlas();
                _ready = true;
                if (cb) cb();
            });
        },

        ready: function () { return _ready; },

        /** Gỡ atlas khi rời game (StackGameScene.onExit): 3 trang ~34 MB RAM texture. */
        unload: function () {
            if (!_ready) return;
            for (var i = 0; i < PAGES.length; i++) {
                try {
                    cc.spriteFrameCache.removeSpriteFramesFromFile(DIR + PAGES[i] + '.plist');
                    cc.textureCache.removeTextureForKey(DIR + PAGES[i] + '.webp');
                } catch (e) {}
            }
            try { cc.textureCache.removeTextureForKey(BG); } catch (e2) {}
            _ready = false;
        },

        frame: _frame,
        sp: _sp,

        /** Sprite co đều cho bề ngang w (đơn vị thiết kế). */
        spW: function (name, w) {
            var sp = _sp(name), cs = sp.getContentSize();
            if (cs.width > 0) sp.setScale(w / cs.width);
            return sp;
        },

        /** Sprite co đều cho bề cao h. */
        spH: function (name, h) {
            var sp = _sp(name), cs = sp.getContentSize();
            if (cs.height > 0) sp.setScale(h / cs.height);
            return sp;
        },

        /** Sprite co đều cho LỌT khung w x h. */
        spFit: function (name, w, h) {
            var sp = _sp(name), cs = sp.getContentSize();
            if (cs.width > 0 && cs.height > 0) sp.setScale(Math.min(w / cs.width, h / cs.height));
            return sp;
        },

        /**
         * Khung 3 lát DỌC (<name>_t / _m / _b): nắp trên + dải giữa kéo + nắp dưới, co đều theo bề ngang w.
         * Gốc node ở TÂM khung. Dải giữa lấn 1 px vào hai nắp để không hở sợi tóc khi làm tròn.
         */
        slice3V: function (name, w, h) {
            var node = new cc.Node();
            var t = _sp(name + '_t'), m = _sp(name + '_m'), b = _sp(name + '_b');
            var k = w / (t.getContentSize().width || 1);
            var th = t.getContentSize().height * k, bh = b.getContentSize().height * k;
            if (th + bh > h) { var f = h / (th + bh); th *= f; bh *= f; }
            t.setScale(k, th / (t.getContentSize().height || 1));
            b.setScale(k, bh / (b.getContentSize().height || 1));
            t.setAnchorPoint(cc.p(0.5, 1)); t.setPosition(0, h / 2);
            b.setAnchorPoint(cc.p(0.5, 0)); b.setPosition(0, -h / 2);
            var mh = h - th - bh + 2;
            if (mh > 0) {
                m.setScale(k, mh / (m.getContentSize().height || 1));
                m.setAnchorPoint(cc.p(0.5, 0.5));
                m.setPosition(0, (bh - th) / 2);
                node.addChild(m, 0);
            }
            node.addChild(t, 1);
            node.addChild(b, 1);
            return node;
        },

        /** Khung 3 lát NGANG (<name>_l / _m / _r), co đều theo bề cao h. Gốc node ở tâm. */
        slice3H: function (name, w, h) {
            var node = new cc.Node();
            var l = _sp(name + '_l'), m = _sp(name + '_m'), r = _sp(name + '_r');
            var k = h / (l.getContentSize().height || 1);
            var lw = l.getContentSize().width * k, rw = r.getContentSize().width * k;
            if (lw + rw > w) { var f = w / (lw + rw); lw *= f; rw *= f; }
            l.setScale(lw / (l.getContentSize().width || 1), k);
            r.setScale(rw / (r.getContentSize().width || 1), k);
            l.setAnchorPoint(cc.p(0, 0.5)); l.setPosition(-w / 2, 0);
            r.setAnchorPoint(cc.p(1, 0.5)); r.setPosition(w / 2, 0);
            var mw = w - lw - rw + 2;
            if (mw > 0) {
                m.setScale(mw / (m.getContentSize().width || 1), k);
                m.setAnchorPoint(cc.p(0.5, 0.5));
                m.setPosition((lw - rw) / 2, 0);
                node.addChild(m, 0);
            }
            node.addChild(l, 1);
            node.addChild(r, 1);
            return node;
        },

        /**
         * Chữ Fredoka đậm, tâm (0,5; 0,5). `col` mảng [r,g,b] (mặc định nâu STK_INK), `out` bề dày viền
         * (0 = không), `outCol` màu viền (mặc định nâu). Có viền thì màu chữ đặt bằng setTextColor để
         * setColor không nhuộm luôn cả viền; JSB thiếu hàm nào thì rơi về setColor / chữ trơn.
         */
        txt: function (str, size, col, out, outCol) {
            var l = new ccui.Text('' + str, STK_FONT, size);
            l.setAnchorPoint(cc.p(0.5, 0.5));
            var c = col || STK_INK;
            var cc4 = cc.color(c[0], c[1], c[2], 255);
            if (out) {
                var o = outCol || STK_INK;
                try { l.enableOutline(cc.color(o[0], o[1], o[2], 255), out); } catch (e) {}
                try { l.setTextColor(cc4); } catch (e2) { l.setColor(cc4); }
            } else {
                l.setColor(cc4);
            }
            return l;
        },

        /** Nền tiệm bánh phủ kín màn (co theo cạnh thiếu, cắt đều hai bên), tâm giữa màn. */
        makeBg: function (W, H) {
            var sp = new cc.Sprite(BG);
            var cs = sp.getContentSize();
            if (cs.width > 0 && cs.height > 0) sp.setScale(Math.max(W / cs.width, H / cs.height));
            sp.setPosition(W / 2, H / 2);
            return sp;
        },

        /**
         * Một NÉT THẲNG trắng dài `len`, dày `th`, tâm ở giữa nét — nét của vòng sóng lúc đặt khít.
         * cc.Sprite từ stk_quad.png (ô trắng đặc 8x8) để fadeOut chạy thật trên JSB.
         */
        makeBar: function (len, th) {
            var sp = new cc.Sprite(_path('quad'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(len / s.width);
                sp.setScaleY(th / s.height);
            }
            sp.setAnchorPoint(cc.p(0.5, 0.5));
            return sp;
        },

        /** Ô vuông trắng đặc kéo về w x h: lớp mờ, mảng màu. */
        makeQuad: function (w, h) {
            var sp = new cc.Sprite(_path('quad'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) { sp.setScaleX(w / s.width); sp.setScaleY(h / s.height); }
            return sp;
        },

        /** Vòng loé REVIVED (vòng sáng vàng kem + sao + tim hồng, Codex vẽ) co về bề ngang tw. */
        makeRing: function (tw) {
            var sp = _sp('burst'), w = sp.getContentSize().width;
            if (tw > 0 && w > 0) sp.setScale(tw / w);
            return sp;
        },

        /** Hạt lấp lánh 4 cánh vàng kem co về bề ngang tw. */
        makeSparkle: function (tw) {
            var sp = _sp('twinkle'), w = sp.getContentSize().width;
            if (tw > 0 && w > 0) sp.setScale(tw / w);
            return sp;
        },

        /** Icon theo vai trò cũ (diamond = quả anh đào...), co về bề ngang tw. */
        makeIcon: function (name, tw) {
            var key = ICON[name] || name;
            return tw > 0 ? this.spW(key, tw) : _sp(key);
        },

        /** Ảnh skin (khối bánh đẳng cự) co về bề ngang tw. */
        makeSkin: function (id, tw) { return this.spW('th_' + id, tw); },

        // ── TẦNG BÁNH ──────────────────────────────────────────────────

        /** Node một tầng bánh: mặt phải, mặt trái, mặt trên (vẽ theo thứ tự này). Hình đặt bằng setSlab. */
        makeSlab: function () {
            var node = new cc.Node();
            var r = _sp('side_pink'), l = _sp('side_pink'), t = _sp('top_pink');
            r.setAnchorPoint(cc.p(0, 0)); l.setAnchorPoint(cc.p(0, 0)); t.setAnchorPoint(cc.p(0, 0));
            l.setFlippedX(true);
            // Mặt phải tối hơn mặt trái (mockup: hồng trái (253,128,146), phải (225,88,109) ~ 0,85).
            _shade(r, 0.85);
            node.addChild(r, 0);
            node.addChild(l, 1);
            node.addChild(t, 2);
            node.stkR = r; node.stkL = l; node.stkT = t;
            return node;
        },

        /**
         * Dựng hình cho node tầng bánh. Toạ độ tuyệt đối trong _world (tâm màn ngang W/2, mặt trên tầng
         * `level` ở tung độ level * STK_LEVEL_H) — y hệt _drawBlock cũ, nên khối sống vẫn dựng ở cx=cz=0 rồi
         * dời bằng setPosition của node.
         *
         * b = { cx, cz, sx, sz, ux, uz, fl }, `h` cao mặt bên (px thiết kế).
         */
        setSlab: function (node, b, level, h, W) {
            var IX = STK_ISO_X, IY = STK_ISO_Y;
            var cxs = W / 2, y0 = level * STK_LEVEL_H;
            var hx = b.sx / 2, hz = b.sz / 2;
            var Ax = cxs + ((b.cx - hx) - (b.cz - hz)) * IX, Ay = y0 + ((b.cx - hx) + (b.cz - hz)) * IY;
            var e1x = b.sx * IX, e1y = b.sx * IY;          // A -> B (trục x)
            var e2x = -b.sz * IX, e2y = b.sz * IY;         // A -> D (trục z)
            var Dx = Ax + e2x, Dy = Ay + e2y;
            var fl = b.fl || 'pink';
            var ux = b.ux || 0, uz = b.uz || 0;
            var kS = STK_TEX_SIDE_W / 3, kT = STK_TEX_TOP / 3;

            // Mặt bên lấn 1 px LÊN dưới mặt trên: hai sprite chung cạnh tính qua hai phép biến đổi khác nhau
            // có thể hở một sợi tóc; mặt trên vẽ sau nên phần lấn bị che.
            var hh = h + 1;
            _crop(node.stkR, 'side_' + fl, ux * kS, 0, b.sx * kS, STK_TEX_SIDE_H);
            _face(node.stkR, Ax, Ay - h, e1x, e1y, 0, hh);
            // Mặt trái chạy D -> A, tức z GIẢM khi đi sang phải: lật ngang ô texture (setFlippedX ở makeSlab).
            _crop(node.stkL, 'side_' + fl, uz * kS, 0, b.sz * kS, STK_TEX_SIDE_H);
            _face(node.stkL, Dx, Dy - h, -e2x, -e2y, 0, hh);
            // Mặt trên: hàng dưới của ô = z nhỏ nhất (ảnh y đi xuống, node y đi lên).
            _crop(node.stkT, 'top_' + fl, ux * kT, (3 - uz - b.sz) * kT, b.sx * kT, b.sz * kT);
            _face(node.stkT, Ax, Ay, e1x, e1y, e2x, e2y);
        },

        /**
         * ĐẾ BÁNH + 3 TẦNG NỀN (0, -1, -2) — dựng CHUNG cho sảnh và ván để chạm vào chơi không xê một pixel.
         * Thêm vào `parent` (toạ độ thế giới: mặt trên tầng 0 ở y = 0). Trả về mảng { node, level } của 3 tầng.
         */
        buildBase: function (parent, W, skin) {
            var out = [];
            // Đĩa đế rộng 500 đv. Mặt đĩa là elip tâm cách mép trên ảnh 93 đv (đo trên stand.png: nửa trục
            // 250 x 91). Đáy bánh là hình thoi tâm y = -3 tầng, nửa cao 112,5 -> hạ tâm elip thêm 20 để góc
            // trước của bánh chạm đúng mép trước đĩa.
            try {
                var st = this.spW('stand', 500);
                st.setAnchorPoint(cc.p(0.5, 1));
                st.setPosition(W / 2, -3 * STK_LEVEL_H - 20 + 93);
                parent.addChild(st, -1);
            } catch (e) {}
            for (var L = -2; L <= 0; L++) {
                var n = this.makeSlab();
                this.setSlab(n, { cx: 0, cz: 0, sx: STK_BASE, sz: STK_BASE, ux: 0, uz: 0,
                                  fl: stkFlavorAt(skin, L) }, L, STK_LEVEL_H, W);
                parent.addChild(n, 0);
                out.push({ node: n, level: L });
            }
            return out;
        }
    };
})();
