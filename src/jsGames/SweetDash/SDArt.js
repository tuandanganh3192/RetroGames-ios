// FILE: src/jsGames/SweetDash/SDArt.js
/**
 * Nạp + dựng hình Gummy Rush (mã SweetDash) theo bảng SDKit (code game KHÔNG gọi đường dẫn ảnh trực tiếp).
 *   SDArt.loadPage('hero');  SDArt.sprite('it.c');  SDArt.frame('m_run1');  SDArt.heroFrame(sp, 'm_run1')  SDArt.label('PLAY', 30, { edge: [..] })
 *   SDArt.scaleOf('ob.r') -> tỉ lệ khung -> cỡ hiển thị;  SDArt.safeSide() -> lề tai thỏ hai bên (đv, khung ngang)
 * Bẫy JSB áp vào đây: addSpriteFrames truyền đủ plist + ảnh và gỡ bản cũ trước (atlas đổi qua CDN); SpriteFrame tra một lần
 * rồi giữ; chữ TTF vẽ ở cỡ x Q rồi thu 1/Q (Q = cc.view.getScaleY, màn 1080 cao phóng khung 500 lên ~2,16 lần: chữ không mờ);
 * không đặt trường trùng thuộc tính native (tag / name / color ...) lên node — dùng tiền tố sd.
 */
var SDArt = (function () {
    var Q = 1, _frames = {}, _missing = {}, _loaded = {};
    var EDGE = [94, 9, 5];             // viền chữ mặc định: nâu đỏ đậm (đo viền chữ trắng thanh trên / HUD mockup 11)

    function setQ() {
        var s = 1;
        try { s = cc.view && cc.view.getScaleY ? cc.view.getScaleY() : 1; } catch (e) { s = 1; }
        Q = Math.max(1, Math.min(3, s || 1));
        return Q;
    }

    /** Nạp một trang atlas (gỡ bản cũ trước: atlas đổi qua CDN thì bản trong cache là bản cũ). */
    function loadPage(id) {
        if (_loaded[id]) return true;
        var pg = SDKit.PAGES[id];
        if (!pg) return false;
        try {
            if (cc.textureCache.getTextureForKey && cc.textureCache.getTextureForKey(pg.img)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pg.plist);
                cc.textureCache.removeTextureForKey(pg.img);
            }
            var tex = cc.textureCache.addImage(pg.img);
            cc.spriteFrameCache.addSpriteFrames(pg.plist, tex || pg.img);
            _loaded[id] = true;
            _frames = {};
            return true;
        } catch (e) {
            if (typeof SDDiag !== 'undefined') SDDiag.error('loadPage ' + id, e);
            return false;
        }
    }

    /** Gỡ một trang atlas (đổi hero / thú: trang skin cũ). Sprite đang hiện giữ texture riêng nên không vỡ; bộ đệm khung xoá
     *  hết (khung trang đã gỡ không còn hợp lệ). */
    function unloadPage(id) {
        if (!_loaded[id]) return;
        var pg = SDKit.PAGES[id];
        try {
            cc.spriteFrameCache.removeSpriteFramesFromFile(pg.plist);
            cc.textureCache.removeTextureForKey(pg.img);
        } catch (e) { /* bỏ qua */ }
        delete _loaded[id];
        _frames = {};
    }

    function loadFile(path) {
        try { cc.textureCache.addImage(path); return true; } catch (e) { return false; }
    }

    function frame(name) {
        var f = _frames[name];
        if (f === undefined) {
            f = cc.spriteFrameCache.getSpriteFrame(name) || null;
            if (!f && !_missing[name]) {
                _missing[name] = 1;
                cc.log('SDArt: thieu khung ' + name);
                if (typeof SDDiag !== 'undefined') SDDiag.once('sd_missing', name);
            }
            _frames[name] = f;
        }
        return f;
    }

    function def(key) {
        var d = SDKit.A[key];
        if (!d) { cc.log('SDArt: khoa la ' + key); return null; }
        return d;
    }

    function frameSize(fr) {
        var r = fr && fr.getOriginalSize ? fr.getOriginalSize() : (fr && fr.getRect ? fr.getRect() : null);
        return r ? { w: r.width, h: r.height } : { w: 1, h: 1 };
    }

    /**
     * Tỉ lệ khung (px ảnh) -> cỡ hiển thị của khoá (đv thiết kế). Cỡ h / w trong SDKit là cỡ NỘI DUNG (hình thật, không kể lề
     * trong suốt quanh khung) — đúng số đo mockup; có hộp nội dung (GEN.piece) thì chia theo hộp đó, không thì theo cả khung.
     */
    function scaleOf(key) {
        var d = def(key);
        if (!d) return 1;
        if (d.k) return d.k;
        var g = SDKit.piece(d.f), fr, s;
        if (d.h) {
            if (g && g.by1 > g.by0) return d.h / (g.by1 - g.by0);
            fr = frame(d.f); s = frameSize(fr);
            return d.h / Math.max(1, s.h);
        }
        if (d.w) {
            if (g && g.bx1 > g.bx0) return d.w / (g.bx1 - g.bx0);
            fr = frame(d.f); s = frameSize(fr);
            return d.w / Math.max(1, s.w);
        }
        return 1;
    }

    /** Sprite theo khoá bảng SDKit, đã phóng đúng cỡ + neo. sp.sdK = tỉ lệ (con của sp đo theo px khung, chia sdK). */
    function sprite(key) {
        var d = def(key), fr = d ? frame(d.f) : null;
        var sp = fr ? new cc.Sprite(fr) : new cc.Sprite();
        var k = d ? scaleOf(key) : 1;
        sp.setScale(k);
        sp.sdK = k;
        if (d) sp.setAnchorPoint(d.ax === undefined ? 0.5 : d.ax, d.ay === undefined ? 0.5 : d.ay);
        return sp;
    }

    /** Sprite theo tên khung trần (nhân vật / ô đất). */
    function spriteF(name) {
        var fr = frame(name);
        return fr ? new cc.Sprite(fr) : new cc.Sprite();
    }

    /** Nhân vật: đặt khung + neo chân của khung đó (bảng GEN). Trả false nếu khung thiếu. */
    function heroFrame(sp, name) {
        var fr = frame(name);
        if (!fr) return false;
        sp.setSpriteFrame(fr);
        var a = SDKit.anchor(name);
        sp.setAnchorPoint(a[0], a[1]);
        return true;
    }

    /** Nền phủ kín w x h (cover, phóng đều), gốc dưới-trái. */
    function cover(fileKey, w, h) {
        var n = new cc.Sprite(SDKit.FILES[fileKey]);
        var cs = n.getContentSize(), k = Math.max(w / Math.max(1, cs.width), h / Math.max(1, cs.height));
        n.setScale(k);
        n.setPosition(w * 0.5, h * 0.5);
        return n;
    }

    // ------------------------------------------------------------------ chữ
    function ttf(str, px) {
        if (typeof ccui !== 'undefined' && ccui.Text) return new ccui.Text(str, SDKit.FONT, px);
        return new cc.LabelTTF(str, SDKit.FONT, px);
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
     * Nhãn cỡ `size` (đv): chữ trắng viền đậm + bóng lệch xuống. o.color [r,g,b]; o.edge [r,g,b] viền; o.plain = chữ trơn
     * (không viền / bóng); o.ax / o.ay neo. Trả node (bật cascade opacity); node.setText(s), node.textW().
     */
    function label(str, size, o) {
        o = o || {};
        var c = o.color || [255, 255, 255], edge = o.edge || EDGE, plain = !!o.plain;
        var ow = plain ? 0 : Math.max(1, Math.round(size * Q * 0.09));
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        var make = function () {
            var l = ttf(String(str), Math.round(size * Q));
            if (ow) outline(l, edge, ow);
            l.setScale(1 / Q);
            l.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
            return l;
        };
        var main = make(), back = null;
        textColor(main, c);
        if (!plain) {
            back = make();
            textColor(back, edge);
            back.setPosition(0, -Math.max(1.5, size * 0.08));
            node.addChild(back, 0);
        }
        node.addChild(main, 1);
        node.sdMain = main;
        node.setText = function (s) {
            main.setString(String(s));
            if (back) back.setString(String(s));
        };
        node.textW = function () { return main.getContentSize().width / Q; };
        node.inkW = function () { return (main.getContentSize().width + 2 * ow) / Q; };      // + viền hai bên
        node.setTextColor = function (col) { textColor(main, col); };
        return node;
    }

    /** Thu nhãn cho vừa bề ngang w (chỉ thu). */
    function fit(lb, w) {
        var tw = lb.textW ? lb.textW() : 0;
        if (tw > w && tw > 0) lb.setScale(w / tw);
        return lb;
    }

    /**
     * Lề tai thỏ / lỗ camera hai bên khung NGANG (đv). Chưa có hàm Java đọc inset (CẤM gọi hàm APK chưa có): ước theo luật
     * studio — Android >= 15 bị ép tràn viền, cạnh dài >= 2100 px -> round(dài x 0,042 - 18) px. SDArt._safe (harness) ép giá trị.
     */
    function safeSide() {
        if (SDArt._safe !== undefined) return SDArt._safe;
        try {
            if (!cc.sys || cc.sys.os !== cc.sys.OS_ANDROID) return 0;
            var av = parseInt(cc.sys.osVersion, 10) || 0, fs = cc.view.getFrameSize(), longPx = Math.max(fs.width, fs.height);
            if (av < 15 || longPx < 2100) return 0;
            var sx = cc.view.getScaleX ? cc.view.getScaleX() : 1;
            return Math.round((longPx * 0.042 - 18) / Math.max(0.01, sx));
        } catch (e) { return 0; }
    }

    function unload() {
        for (var id in _loaded) {
            if (!_loaded.hasOwnProperty(id)) continue;
            try {
                cc.spriteFrameCache.removeSpriteFramesFromFile(SDKit.PAGES[id].plist);
                cc.textureCache.removeTextureForKey(SDKit.PAGES[id].img);
            } catch (e) { /* bỏ qua */ }
        }
        try {
            for (var f in SDKit.FILES) if (SDKit.FILES.hasOwnProperty(f)) cc.textureCache.removeTextureForKey(SDKit.FILES[f]);
        } catch (e2) { /* bỏ qua */ }
        _loaded = {};
        _frames = {};
    }

    return { setQ: setQ, q: function () { return Q; }, loadPage: loadPage, unloadPage: unloadPage, loadFile: loadFile, loaded: function (id) { return !!_loaded[id]; },
             frame: frame, frameSize: frameSize, scaleOf: scaleOf, sprite: sprite, spriteF: spriteF, heroFrame: heroFrame, cover: cover, label: label, fit: fit,
             safeSide: safeSide, unload: unload, EDGE: EDGE, _missing: _missing };
})();
