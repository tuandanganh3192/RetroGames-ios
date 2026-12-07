// FILE: src/jsGames/AtticStash/ASArt.js
/**
 * Hình + chữ + bố cục của Attic Stash. Art là ảnh rời WebP, chưa đóng atlas (luật studio: đẩy CDN phải tối ưu dung lượng):
 *   res/AtticStash/bg/shelf_01.webp (tường kho 1024 x 1536, bản 2) + shelf_01_t / _b / _l / _r.webp (dải nền nối dài, chỉ
 *   nạp khi lộ — tools/as/as2_bgext.py) + lớp phủ trước shelf_01_<id>.webp + nắng shelf_01_sun.webp (cộng sáng) — mọi chỗ
 *   đặt theo bg/shelf_01.json; items/<tên>.webp (35 món, items.json), ui/<tên>.webp (kit đầu
 *   tools/as/cut_kit.py + bộ Codex 20/11 tools/as/import_art.py), fx/<tên>.webp (hiệu ứng). Nguồn PNG không mất ở
 *   E:/workspace/scratch-mh/attic-stash/src_png, nén lại bằng tools/as/pack_webp.py (không nén chồng WebP).
 * Bố cục LAYOUT = bố cục chuẩn của tools/as/gen_scene.py render() (ảnh xem trước màn), khung thiết kế 1080 x 1920, y XUỐNG.
 * Stage của mỗi màn: K = rộng NHÌN THẤY / 1080 -> stage rộng 1080, cao HH tuỳ máy; ba khối (HUD neo đỉnh, cảnh phóng đều,
 * khay neo đáy) đặt theo ASLayout — mọi cỡ màn (16:9, máy dài 20:9, tablet 3:4, máy gập gần vuông).
 *
 * Chữ: Baloo 2 ExtraBold (res/AtticStash/fonts, chép từ Sky Sand), ccui.Text + viền của chính font; dựng ở cỡ x Q rồi thu
 * 1/Q (Q = K x cc.view scale, kẹp 1..3) — luật "chữ TTF mờ: vẽ cỡ x Q" của studio, cấm setScale > 1 lên chữ.
 */
var ASArt = (function () {
    var ROOT = 'res/AtticStash/';
    var FONT = ROOT + 'fonts/Baloo2-ExtraBold.ttf';
    // bố cục thiết kế (y xuống): HUD hàng 1 top_y, thanh tiến độ bar_y (PHA 2 thay kệ hộp shelf_y), khay tray_y, booster
    // boost_y; khối đáy neo 1772 (ASLayout.ANCHOR). = tools/as/render2.py LAY (ảnh xem trước) — đổi một bên phải đổi bên kia
    var L = { top_y: 78, shelf_y: 222, bar_y: 214, scene_top: 300, scene_bot: 1395, tray_y: 1497, boost_y: 1686, boost_w: 160,
              banner_h: 160 };
    var NAVY = [22, 38, 92], BROWN = [92, 42, 12];
    var Q = 1, _used = {};
    function uiFile(name) { return 'ui/' + name + '.webp'; }

    function setStageScale(k) {
        var vs = (cc.view && cc.view.getScaleX) ? cc.view.getScaleX() : 1;
        Q = Math.max(1, Math.min(3, k * vs));
    }

    function path(rel) {
        var p = ROOT + rel;
        if (!_used[p]) {
            _used[p] = 1;
            // 23/11: ảnh thiếu trên máy (tải dở / sai hoa thường) -> báo PostHog một lần (ASDiag ở ASController)
            try {
                if (typeof jsb !== 'undefined' && jsb.fileUtils && !jsb.fileUtils.isFileExist(p) && typeof ASDiag !== 'undefined')
                    ASDiag.once('as_missing', p);
            } catch (e) { /* bỏ qua */ }
        }
        return p;
    }

    /** Sprite của res/AtticStash/<rel>; sc = tỉ lệ. node._sx / _sy = tỉ lệ gốc (nhún nhân lại). */
    function sprite(rel, sc) {
        var n = new cc.Sprite(path(rel));
        n._sx = n._sy = sc || 1;
        if (sc) n.setScale(sc);
        return n;
    }

    /** Mảnh UI ui/<name>.webp phóng cho bề ngang = w (giữ tỉ lệ); w bỏ trống = cỡ gốc. */
    function ui(name, w) {
        var n = sprite(uiFile(name));
        if (w) {
            var cs = n.getContentSize(), s = w / Math.max(1, cs.width);
            n._sx = n._sy = s;
            n.setScale(s);
        }
        return n;
    }

    /** Mảnh UI kéo giãn đúng w x h (dải nền band_*: vân gỗ / nền xanh trơn, kéo không lộ). */
    function band(name, w, h) {
        var n = sprite(uiFile(name)), cs = n.getContentSize();
        n._sx = w / Math.max(1, cs.width);
        n._sy = h / Math.max(1, cs.height);
        n.setScale(n._sx, n._sy);
        return n;
    }

    /** Sprite món `name` (items/<name>.webp), cạnh dài = side (px stage). */
    function item(name, side) {
        var n = sprite('items/' + name + '.webp'), cs = n.getContentSize();
        if (side) {
            var s = side / Math.max(1, Math.max(cs.width, cs.height));
            n._sx = n._sy = s;
            n.setScale(s);
        }
        return n;
    }

    /**
     * Khung 9-slice từ một ảnh (ui/<name>.webp) cỡ w x h, gốc ở tâm; cap = lề không giãn (px ảnh). Dùng cho khung popup TẠM
     * (tray_slot làm thẻ kem) tới khi Codex vẽ khung popup thật. Lòng giãn rộng (không phải dải hẹp -> tránh bẫy "Scale9
     * thu gọn loang trên GPU"). Thiếu Scale9Sprite thì kéo giãn thường.
     */
    function nine(name, w, h, cap) {
        var file = path(uiFile(name));
        if (typeof ccui === 'undefined' || !ccui.Scale9Sprite) return band(name, w, h);
        // mẫu PocketSortAssets._nine (chạy trên máy): Scale9 từ file, KHÔNG thu nhỏ lòng (khung nhỏ hơn ảnh -> co cả node)
        var n = new ccui.Scale9Sprite(file), s = n.getContentSize();
        if (!(s.width > 0) || !(s.height > 0)) return band(name, w, h);
        cap = Math.min(cap || 60, s.width * 0.45, s.height * 0.45);
        n.setCapInsets(cc.rect(cap, cap, Math.max(1, s.width - 2 * cap), Math.max(1, s.height - 2 * cap)));
        var k = Math.min(1, w / s.width, h / s.height);
        n.setContentSize(cc.size(Math.round(w / k), Math.round(h / k)));
        n.setAnchorPoint(cc.p(0.5, 0.5));
        n.setScale(k);
        n._sx = n._sy = k;
        return n;
    }

    /**
     * Tấm kem viền gỗ cỡ w x h gốc ở tâm (thẻ tray_slot + viền tray_frame, cả hai 9-slice) — khung popup và nút PHỤ TẠM
     * (TRY AGAIN / NEXT / LEAVE) tới khi Codex vẽ nút. Trả cc.Node rỗng cỡ 0 (con canh tâm), n._sx = 1.
     */
    function plate(w, h) {
        var n = new cc.Node(), pad = Math.min(24, h * 0.12);
        n.addChild(nine('tray_slot', w - pad, h - pad, 70), 0);
        n.addChild(nine('tray_frame', w, h, 70), 1);
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        n._sx = n._sy = 1;
        return n;
    }

    /** Hiệu ứng fx/<name>.webp rộng w (px stage, giữ tỉ lệ). */
    function fx(name, w) {
        var n = sprite('fx/' + name + '.webp');
        if (w) {
            var cs = n.getContentSize(), s = w / Math.max(1, cs.width);
            n._sx = n._sy = s;
            n.setScale(s);
        }
        return n;
    }

    /**
     * Nút viên thuốc (btn_primary xanh / btn_secondary cam) cỡ w x h: 9-slice giãn NGANG (cap = nửa cao: đầu tròn giữ
     * nguyên, thân giữa phẳng). Cao thấp hơn ảnh thì cả node thu k (không thu lòng Scale9 — bẫy loang GPU).
     */
    function btn(kind, w, h) { return nine('btn_' + kind, w, h, 80); }

    /** Khung popup cam + ruột kem (popup_panel 726 x 521): 9-slice cap 100 (viền 57 + bo góc), giữa = ruột kem phẳng. */
    function panel(w, h) { return nine('popup_panel', w, h, 100); }

    /**
     * Mảnh nền `part` của cảnh `bg` (JSON bg/<tên>.json) trong hệ toạ độ CẢNH (gốc dưới-trái, cao 1920, y = 1920 - y thiết
     * kế): 'c' tranh giữa (px ảnh 0..1024 x 0..1536 -> thiết kế ox + x K, oy + y K), dải nối 't' trên / 'b' dưới (rộng như
     * tranh giữa) / 'l' trái / 'r' phải (cao như tranh giữa), mỗi dải bg.ext.m px ảnh. Phóng ĐỀU K, không kéo giãn.
     */
    function bgPart(bg, part) {
        var file = part === 'c' ? bg.img : bg.ext[part], n = new cc.Sprite(path('bg/' + file)), K = bg.k;
        var top = 1920 - bg.oy, x0 = bg.ox || 0, H = bg.src[1] * K, W = bg.src[0] * K;
        n.setScale(K);
        if (part === 'c') { n.setAnchorPoint(0, 1); n.setPosition(x0, top); }
        else if (part === 't') { n.setAnchorPoint(0, 0); n.setPosition(x0, top); }
        else if (part === 'b') { n.setAnchorPoint(0, 1); n.setPosition(x0, top - H); }
        else if (part === 'l') { n.setAnchorPoint(1, 1); n.setPosition(x0, top); }
        else { n.setAnchorPoint(0, 1); n.setPosition(x0 + W, top); }
        return n;
    }

    /** Lớp phủ trước o (bg.overlays[]: gờ kệ / khung hộc / vách thùng) đặt đúng rect thiết kế [x, y, w, h] trong hệ cảnh. */
    function overlay(o) {
        var n = new cc.Sprite(path('bg/' + o.img)), cs = n.getContentSize();
        n.setAnchorPoint(0, 1);
        n.setScale(o.rect[2] / Math.max(1, cs.width), o.rect[3] / Math.max(1, cs.height));
        n.setPosition(o.rect[0], 1920 - o.rect[1]);
        return n;
    }

    /** Hoà CỘNG (sáng thêm) — texture nhân sẵn alpha (PNG / WebP JSB) thì ONE, không thì SRC_ALPHA (như ALArt.additive). */
    function additive(s) {
        if (!s.setBlendFunc) return;
        var tx = s.getTexture && s.getTexture(), pm = !(tx && tx.hasPremultipliedAlpha && !tx.hasPremultipliedAlpha());
        s.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    }

    /** Nắng (bg.sun: ảnh cỡ tranh giữa, CỘNG sáng, alpha) đặt như tranh giữa. */
    function sun(bg) {
        var n = bgPart({ img: bg.sun.img, k: bg.k, oy: bg.oy, ox: bg.ox, src: bg.src }, 'c');
        additive(n);
        n.setOpacity(Math.round(255 * (bg.sun.alpha || 0.5)));
        return n;
    }

    /*
     * Bóng PHẲNG theo màu tô (setColor), giữ alpha của ảnh — viền sáng gợi ý quanh món (bản sao phóng nhẹ, nằm ngay dưới món).
     * Shader như BMArt.flat (BattleMatch, chạy ổn trên máy); thiếu GLProgram (harness) / lỗi -> trả false để chỗ gọi thay cách khác.
     */
    var FVSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
               '#ifdef GL_ES\nvarying lowp vec4 v_fragmentColor;\nvarying mediump vec2 v_texCoord;\n' +
               '#else\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n#endif\n' +
               'void main() {\n    gl_Position = CC_PMatrix * a_position;\n    v_fragmentColor = a_color;\n' +
               '    v_texCoord = a_texCoord;\n}\n';
    function flatFsh(pma) {
        return '#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n' +
               'void main() {\n    float a = texture2D(CC_Texture0, v_texCoord).a * v_fragmentColor.a;\n' +
               (pma ? '    gl_FragColor = vec4(v_fragmentColor.rgb * a, a);\n' : '    gl_FragColor = vec4(v_fragmentColor.rgb, a);\n') +
               '}\n';
    }
    var _fprog = {};
    if (typeof cc !== 'undefined' && cc.eventManager && cc.eventManager.addCustomListener && !cc._asFlatLost) {
        cc._asFlatLost = true;     // mất context GL (Android dựng lại renderer): program cũ chết -> dựng lại lần sau
        cc.eventManager.addCustomListener('event_renderer_recreated', function () { if (typeof ASArt !== 'undefined') ASArt._lost(); });
    }
    function flat(s) {
        if (!s || !s.setGLProgramState || typeof cc.GLProgram === 'undefined' || !cc.GLProgram.createWithByteArrays ||
            !cc.GLProgramState) return false;
        try {
            var tex = s.getTexture && s.getTexture(), pma = !(tex && tex.hasPremultipliedAlpha && !tex.hasPremultipliedAlpha());
            var key = pma ? 'p' : 's';
            if (!_fprog[key]) {
                _fprog[key] = cc.GLProgram.createWithByteArrays(FVSH, flatFsh(pma));
                _fprog[key].retain();
            }
            s.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgram(_fprog[key]));
            return true;
        } catch (e) { cc.log('ASArt.flat: ' + e); return false; }
    }

    /** Nền PHỦ KÍN khung w x h (stage, gốc dưới-trái) kiểu cover (phóng ĐỀU, cắt phần thừa) — tranh giữa tường kho; sảnh lót. */
    function cover(w, h, dim) {
        var n = new cc.Sprite(path('bg/shelf_01.webp'));
        var cs = n.getContentSize(), k = Math.max(w / Math.max(1, cs.width), h / Math.max(1, cs.height));
        n.setScale(k);
        n.setPosition(w * 0.5, h * 0.5);
        if (dim) n.setColor(cc.color(dim, dim, dim));
        return n;
    }

    // ------------------------------------------------------------------ chữ
    function ttf(str, px) {
        if (typeof ccui !== 'undefined' && ccui.Text) return new ccui.Text(str, FONT, px);
        return new cc.LabelTTF(str, FONT, px);
    }

    function textColor(l, c) {
        if (l.setTextColor) l.setTextColor(cc.color(c[0], c[1], c[2], 255));
        else l.setColor(cc.color(c[0], c[1], c[2]));
    }

    function outline(l, c, w) {
        try {
            if (l.enableOutline) l.enableOutline(cc.color(c[0], c[1], c[2], 255), w);
            else if (l.enableStroke) l.enableStroke(cc.color(c[0], c[1], c[2]), w);
        } catch (e) { /* bản JSB thiếu thì chữ trơn + bóng */ }
    }

    /**
     * Nhãn cỡ `size` (px stage): chữ trắng VIỀN tối (o.edge, mặc định navy) + bóng lệch xuống. o.color [r,g,b] ruột;
     * o.shadow false = bỏ bóng + viền (chữ tối trên nền kem); o.ax / o.ay neo. Trả node; node.setText(s), node.textW().
     */
    function label(str, size, o) {
        o = o || {};
        var c = o.color || [255, 255, 255], edge = o.edge || NAVY, plain = o.shadow === false;
        var ow = plain ? 0 : Math.max(1, Math.round(size * Q * 0.07));
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        function make() {
            var l = ttf(String(str), Math.round(size * Q));
            if (ow) outline(l, edge, ow);
            l.setScale(1 / Q);
            l.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
            return l;
        }
        var main = make();
        textColor(main, c);
        var back = null;
        if (!plain) {
            back = make();
            textColor(back, edge);
            back.setPosition(0, -Math.max(2, size * 0.07));
            node.addChild(back, 0);
        }
        node.addChild(main, 1);
        node.setText = function (s) {
            main.setString(String(s));
            if (back) back.setString(String(s));
        };
        node.textW = function () { return main.getContentSize().width / Q; };
        node.setTextColor = function (col) { textColor(main, col); };
        return node;
    }

    /** Thu nhãn cho vừa bề ngang w (chỉ thu, không phóng). */
    function fit(lb, w) {
        var tw = lb.textW ? lb.textW() : 0;
        if (tw > w && tw > 0) lb.setScale(w / tw);
        return lb;
    }

    /** Rời scene: nhả mọi texture đã dùng. */
    function unload() {
        for (var k in _used) {
            if (!_used.hasOwnProperty(k)) continue;
            try { cc.textureCache.removeTextureForKey(k); } catch (e) { /* bỏ qua */ }
        }
        _used = {};
    }

    return { ROOT: ROOT, FONT: FONT, L: L, NAVY: NAVY, BROWN: BROWN,
             setStageScale: setStageScale, sprite: sprite, ui: ui, band: band, item: item, nine: nine, plate: plate,
             fx: fx, btn: btn, panel: panel,
             bgPart: bgPart, overlay: overlay, sun: sun, additive: additive, flat: flat, cover: cover, label: label, fit: fit,
             unload: unload, _lost: function () { _fprog = {}; } };
})();
