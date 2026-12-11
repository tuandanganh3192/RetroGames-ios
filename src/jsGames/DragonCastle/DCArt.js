// FILE: src/jsGames/DragonCastle/DCArt.js
/**
 * DCArt — do hoa Bomb Knight: Dragon Castle. Ba trang atlas sinh bang tools/dc/art.py tu bo art da duyet
 * (scratch-mh/dyna2d): dc_sprites (nhan vat / quai / boss / bom / lua / vat pham, o = 80 px), dc_tiles (t_<theme>_<o>),
 * dc_ui (ui_<nut>). Anh rieng: side_<theme>.webp (tam canh trai | phai), title_bg.webp, map_wide.webp, logo.webp,
 * story/<intro|ending>_<1..4>.webp (tranh phim mo dau / ket, tools/dc/story.py). 10/11: het PNG / JPG, toan bo WebP (atlas +
 * logo khong mat, anh nen tu nguon) - doi lai thi sua tools/dc/art.py + story.py, khong doi tay o day.
 *
 * Khung nhan vat cat sat nhung giu sourceSize + offset (cung canvas trong mot bo) nen diem neo (0.5, 0) = chan, khong
 * nhay giua cac khung. Bai hoc JSB: addSpriteFrames truyen du plist + png va go ban cu truoc (atlas doi qua CDN);
 * SpriteFrame lay mot lan roi giu trong bang; nhan chu dung <= 60 px roi scale.
 */
var DCArt = (function () {
    var ROOT = 'res/DragonCastle/';
    var PAGES = ['dc_sprites', 'dc_tiles', 'dc_ui', 'dc_vbtn'];
    var IMAGES = ['title_bg.webp', 'map_wide.webp', 'logo.webp'];
    var THEMES = ['r1_wall', 'r2_rocky', 'r3_river', 'r4_forest', 'r5_cave', 'r6_castle1', 'r7_machine', 'r8_dragonhall'];
    // Paytone One (OFL, res/fonts/font_ui.ttf): chu hoa cao 0,69 em, de doc hon font pixel cu (chu hoa chi 0,5 em, nhin
    // nho va lech duoi). CAP_LIFT: tam chu hoa nam duoi tam khung LabelTTF 0,071 em (hhea 2280 / -580, cap 1408 / 2048)
    var FONT = 'res/fonts/font_ui.ttf', CAP_LIFT = 0.071;
    var _ready = false, _frames = {}, _missing = {};

    function allImages() {
        var l = IMAGES.slice();
        for (var i = 0; i < THEMES.length; i++) l.push('side_' + THEMES[i] + '.webp');
        for (var n = 1; n <= 4; n++) { l.push('story/intro_' + n + '.webp'); l.push('story/ending_' + n + '.webp'); }
        return l;
    }

    function preload() {
        if (_ready) return;
        for (var i = 0; i < PAGES.length; i++) {
            var pl = ROOT + PAGES[i] + '.plist', tex = ROOT + PAGES[i] + '.webp';
            if (cc.textureCache.getTextureForKey(tex)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                cc.textureCache.removeTextureForKey(tex);
            }
            cc.textureCache.addImage(tex);
            cc.spriteFrameCache.addSpriteFrames(pl, tex);
        }
        var imgs = allImages();
        for (var j = 0; j < imgs.length; j++) {
            if (cc.textureCache.getTextureForKey(ROOT + imgs[j])) cc.textureCache.removeTextureForKey(ROOT + imgs[j]);
        }
        _frames = {};
        _ready = true;
    }

    function unload() {
        try {
            for (var i = 0; i < PAGES.length; i++) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(ROOT + PAGES[i] + '.plist');
                cc.textureCache.removeTextureForKey(ROOT + PAGES[i] + '.webp');
            }
            var imgs = allImages();
            for (var j = 0; j < imgs.length; j++) cc.textureCache.removeTextureForKey(ROOT + imgs[j]);
        } catch (e) { cc.log('DCArt.unload: ' + e); }
        _frames = {};
        _ready = false;
    }

    function frame(name) {
        var f = _frames[name];
        if (f === undefined) {
            f = cc.spriteFrameCache.getSpriteFrame(name) || null;
            if (!f && !_missing[name]) { _missing[name] = 1; cc.log('DCArt: thieu frame ' + name); }
            _frames[name] = f;
        }
        return f;
    }

    function has(name) { return !!frame(name); }

    function sprite(name) {
        var f = frame(name);
        return f ? new cc.Sprite(f) : new cc.Sprite();
    }

    /** Anh rieng (jpg/png ngoai atlas). */
    function image(file) {
        return new cc.Sprite(ROOT + file);
    }

    function texture(file) {
        return cc.textureCache.addImage(ROOT + file);
    }

    /** Bo anh rieng khoi cache khi man hinh dung no da roi di (sprite con giu thi texture van song toi khi sprite go). */
    function release(file) {
        try { cc.textureCache.removeTextureForKey(ROOT + file); } catch (e) { cc.log('DCArt.release: ' + e); }
    }

    /**
     * Nhan chu co vien toi (8 ban toi lech quanh + ban chinh; o.lite = 4 ban cheo, cho chu nho dung nhieu nhan cung luc).
     * o = { color, stroke, ax, ay, sw, lite }. Diem dat = tam chu hoa
     * (da bu CAP_LIFT) nen dat vao giua mot o / ruy bang la chu nam giua. Tra ve node co setString(s) / setTextColor.
     */
    function label(str, size, o) {
        o = o || {};
        // dung chu o 4 co co dinh roi scale: moi co chu la mot trang atlas font rieng trong cocos
        var built = size <= 13 ? 24 : size <= 20 ? 36 : size <= 27 ? 48 : 60, k = size / built;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var sw = (o.sw === undefined ? 0.08 : o.sw) * built, lift = CAP_LIFT * built;
        var sc = o.stroke || [24, 12, 20];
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
        node.setString = function (s) {
            s = String(s);
            if (s === this._str) return;
            this._str = s;
            for (var q = 0; q < this._parts.length; q++) this._parts[q].setString(s);
        };
        node.setTextColor = function (rgb) { this._main.setColor(cc.color(rgb[0], rgb[1], rgb[2])); };
        // khong dat ten `width`: cc.Node trong JSB co accessor width tren prototype, gan ham vao la goi setter
        node.textWidth = function () { return this._main.getContentSize().width * this.getScale(); };
        return node;
    }

    return {
        ROOT: ROOT, THEMES: THEMES, TILE: 80, FONT: FONT,
        preload: preload, unload: unload, frame: frame, has: has, sprite: sprite, image: image, texture: texture,
        release: release, label: label
    };
})();
