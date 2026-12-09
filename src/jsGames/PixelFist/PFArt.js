// FILE: src/jsGames/PixelFist/PFArt.js
/**
 * PFArt — đồ hoạ PixelFist. Art pixel 16-bit (ZPS, 29/10) ghép bằng tools/pf/art.py thành:
 *   pf_ui.plist/webp           nút điều khiển ui_*, chân dung pt_<võ sĩ>, đạn px_<anim đạn>, tia fx_*
 *   pf_<võ sĩ>.plist/webp      16 tư thế '<võ sĩ>_<tư thế>', canvas mỗi khung có điểm trụ ở giữa đáy -> neo (0.5, 0)
 *   stage_<sàn>.webp           nền sàn 1536 x 510 (cả sàn, chân võ sĩ trên dải sàn dưới)
 *   pf_anims.json              { '<võ sĩ>': { '<hoạt cảnh>': [[tên khung...], fps, lặp 0/1, khung ra đòn đầu, khung hồi đầu] } }
 * Thiếu art thì frame() / anim() trả null và PFView vẽ hình tạm (khối màu dựng một lần, không vẽ lại mỗi khung).
 * Atlas võ sĩ tải theo trận (need), bộ không dùng nữa thì gỡ — không giữ cả 9 bộ trong bộ nhớ. Texture để lọc điểm
 * (setAliasTexParameters): pixel art phóng lên vẫn sắc cạnh.
 *
 * Bài học JSB đã dính ở các game trước: addSpriteFrames truyền đủ plist + png và gỡ bản cũ trước (atlas đổi qua CDN);
 * SpriteFrame lấy một lần rồi giữ trong bảng; nhãn chữ dựng <= 60 px rồi scale.
 */
var PFArt = (function () {
    var ROOT = 'res/PixelFist/';
    var FONT = 'res/fonts/font_ui.ttf', CAP_LIFT = 0.071;
    // màu hình tạm từng võ sĩ: [áo, da / tóc, đai / điểm nhấn]
    var TEMP = {
        tetsu: [[236, 236, 228], [70, 40, 30], [200, 40, 40]],
        feng: [[40, 120, 200], [30, 30, 40], [240, 200, 60]],
        tank: [[200, 40, 50], [140, 90, 60], [240, 240, 240]],
        batu: [[60, 140, 90], [150, 100, 60], [230, 180, 60]],
        kanya: [[230, 90, 140], [40, 30, 30], [250, 230, 120]],
        bram: [[60, 60, 70], [220, 170, 130], [230, 60, 60]],
        zeca: [[250, 200, 40], [120, 70, 40], [40, 160, 80]],
        saya: [[80, 50, 120], [20, 20, 30], [200, 40, 60]],
        aurum: [[220, 180, 60], [250, 240, 220], [120, 30, 160]]
    };
    var _pages = {}, _frames = {}, _anims = {}, _table = null, _missing = {};

    function _alias(tex) {
        try { if (tex && tex.setAliasTexParameters) tex.setAliasTexParameters(); } catch (e) { /* web cũ */ }
    }

    /** pf_ui (nút, chân dung, khung, tia) hay bị THU NHỎ (nút 170 px vẽ còn 50–80 px ở bảng chiêu): lọc điểm khi thu là
     *  bỏ cách quãng điểm ảnh -> viền răng cưa (anh báo 29/10). Thu nhỏ dùng mipmap, phóng to vẫn lọc điểm cho nét pixel.
     *  Trang 1024 x 1024 (luỹ thừa 2, art.py đệm 6 px quanh khung để mức mip thấp không lem sang khung bên cạnh). */
    function _smooth(tex) {
        try {
            if (!tex) return;
            if (!tex.hasMipmaps || !tex.hasMipmaps()) tex.generateMipmap();
            tex.setTexParameters(gl.LINEAR_MIPMAP_LINEAR, gl.NEAREST, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
        } catch (e) { _alias(tex); }
    }

    function exists(path) {
        try { if (cc.sys.isNative) return jsb.fileUtils.isFileExist(path); } catch (e) { /* web */ }
        return false;
    }

    function _loadPage(name) {
        if (_pages[name]) return true;
        var pl = ROOT + name + '.plist', png = ROOT + name + '.webp';
        if (!exists(pl)) return false;
        try {
            if (cc.textureCache.getTextureForKey(png)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                cc.textureCache.removeTextureForKey(png);
            }
            var tex = cc.textureCache.addImage(png);
            if (name === 'pf_ui') _smooth(tex); else _alias(tex);
            cc.spriteFrameCache.addSpriteFrames(pl, png);
            _pages[name] = 1;
            return true;
        } catch (e) { cc.log('PFArt.page ' + name + ': ' + e); }
        return false;
    }

    function _loadTable() {
        if (_table) return _table;
        _table = {};
        try {
            if (exists(ROOT + 'pf_anims.json')) _table = JSON.parse(jsb.fileUtils.getStringFromFile(ROOT + 'pf_anims.json')) || {};
        } catch (e) { cc.log('PFArt.anims: ' + e); _table = {}; }
        return _table;
    }

    /** Màn hình chung (menu, HUD): trang pf_ui. */
    function preload() {
        _loadPage('pf_ui');
        _loadTable();
    }

    function _dropPage(name) {
        try {
            cc.spriteFrameCache.removeSpriteFramesFromFile(ROOT + name + '.plist');
            cc.textureCache.removeTextureForKey(ROOT + name + '.webp');
        } catch (e) { cc.log('PFArt.drop ' + name + ': ' + e); }
        delete _pages[name];
    }

    /** Trước trận / màn VS: atlas hai võ sĩ (trùng thì một); gỡ bộ võ sĩ khác đang giữ (sprite đang dùng vẫn giữ texture). */
    function need(a, b) {
        var want = {}, changed = false;
        want['pf_' + a] = 1;
        if (b) want['pf_' + b] = 1;
        for (var k in _pages) {
            if (_pages.hasOwnProperty(k) && k !== 'pf_ui' && !want[k]) { _dropPage(k); changed = true; }
        }
        for (k in want) {
            if (want.hasOwnProperty(k) && !_pages[k] && _loadPage(k)) changed = true;
        }
        if (changed) { _frames = {}; _anims = {}; }   // bỏ cả kết quả null nhớ từ lúc trang chưa nạp
    }

    function unload() {
        try {
            for (var k in _pages) if (_pages.hasOwnProperty(k)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(ROOT + k + '.plist');
                cc.textureCache.removeTextureForKey(ROOT + k + '.webp');
            }
        } catch (e) { cc.log('PFArt.unload: ' + e); }
        _pages = {}; _frames = {}; _anims = {};
    }

    function frame(name) {
        var f = _frames[name];
        if (f === undefined) {
            f = cc.spriteFrameCache.getSpriteFrame(name) || null;
            if (!f && !_missing[name] && _pages.pf_ui) { _missing[name] = 1; cc.log('PFArt: thieu frame ' + name); }
            _frames[name] = f;
        }
        return f;
    }

    function sprite(name) {
        var f = frame(name);
        return f ? new cc.Sprite(f) : null;
    }

    /** Hoạt cảnh `name` của võ sĩ `ch`: { frames: [SpriteFrame], fps, loop, split } hoặc null (thiếu art). Dựng một lần. */
    function anim(ch, name) {
        var key = ch + '_' + name, a = _anims[key];
        if (a !== undefined) return a;
        a = null;
        var t = _loadTable()[ch], row = t && t[name];
        if (row && _pages['pf_' + ch]) {
            var fr = [], names = row[0];
            for (var i = 0; i < names.length; i++) {
                var f = frame(names[i]);
                if (f) fr.push(f);
            }
            if (fr.length) a = { frames: fr, fps: row[1] || 12, loop: !!row[2], split: row[3] && row[4] ? [row[3], row[4]] : null };
        }
        _anims[key] = a;
        return a;
    }

    function image(file) {
        if (!exists(ROOT + file)) return null;
        var sp = new cc.Sprite(ROOT + file);
        _alias(sp.getTexture());
        return sp;
    }

    function release(file) {
        try { cc.textureCache.removeTextureForKey(ROOT + file); } catch (e) { cc.log('PFArt.release: ' + e); }
    }

    function temp(ch) { return TEMP[ch] || TEMP.tetsu; }

    /**
     * Nhãn chữ có viền tối (8 bản lệch quanh + bản chính; o.lite = 4 bản chéo). o = { color, stroke, ax, ay, sw, lite }.
     * Điểm đặt = tâm chữ hoa. Trả node có setString(s) (bỏ qua nếu không đổi) / setTextColor / textWidth().
     */
    function label(str, size, o) {
        o = o || {};
        // dựng ở 4 cỡ cố định rồi scale (mỗi cỡ chữ là một trang atlas font); dòng dài thì dựng nhỏ lại cho bề ngang
        // <= ~300 px — nhãn rộng quá 512 px tràn trang font, SIGSEGV
        var built = size <= 13 ? 24 : size <= 20 ? 36 : size <= 27 ? 48 : 60, len = String(str).length;
        if (len * built * 0.62 > 300) built = Math.max(12, Math.floor(300 / (len * 0.62)));
        var k = size / built;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setCascadeColorEnabled(false);
        var sw = (o.sw === undefined ? 0.08 : o.sw) * built, lift = CAP_LIFT * built;
        var sc = o.stroke || [16, 10, 24];
        var parts = [];
        if (sw > 0) {
            var offs = o.lite ? [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]
                : [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]];
            for (var i = 0; i < offs.length; i++) {
                var b = new cc.LabelTTF(String(str), FONT, built);
                b.setColor(cc.color(sc[0], sc[1], sc[2]));
                b.setPosition(offs[i][0] * sw, offs[i][1] * sw - sw * 0.4 + lift);
                node.addChild(b, 0);
                parts.push(b);
            }
        }
        var main = new cc.LabelTTF(String(str), FONT, built);
        var c = o.color || [255, 255, 255];
        main.setColor(cc.color(c[0], c[1], c[2]));
        main.setPosition(0, lift);
        node.addChild(main, 1);
        parts.push(main);
        node.setScale(k);
        var ax = o.ax === undefined ? 0.5 : o.ax, ay = o.ay === undefined ? 0.5 : o.ay;
        for (var j = 0; j < parts.length; j++) parts[j].setAnchorPoint(ax, ay);
        node._parts = parts;
        node._main = main;
        node._str = String(str);
        node._k = k;
        node.setString = function (s) {
            s = String(s);
            if (s === this._str) return;
            this._str = s;
            for (var q = 0; q < this._parts.length; q++) this._parts[q].setString(s);
        };
        node.setTextColor = function (rgb) { this._main.setColor(cc.color(rgb[0], rgb[1], rgb[2])); };
        // không đặt tên `width`: cc.Node JSB có accessor width trên prototype
        node.textWidth = function () { return this._main.getContentSize().width * this.getScale(); };
        return node;
    }

    /** Khối màu (hình tạm / thanh máu): LayerColor neo góc dưới trái. */
    function block(rgb, w, h, a) {
        var l = new cc.LayerColor(cc.color(rgb[0], rgb[1], rgb[2], a === undefined ? 255 : a), w, h);
        l.ignoreAnchorPointForPosition(false);
        l.setAnchorPoint(0, 0);
        return l;
    }

    return {
        ROOT: ROOT, FONT: FONT,
        preload: preload, need: need, unload: unload, frame: frame, sprite: sprite, anim: anim, image: image,
        release: release, temp: temp, label: label, block: block, exists: exists
    };
})();
