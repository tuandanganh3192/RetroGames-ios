// FILE: src/jsGames/PipoRun/PRArt.js
/**
 * PRArt — đồ hoạ Super Pipo Run: hai trang atlas (pr_sprites: Pipo, quái, vật phẩm, công chúa; pr_tiles: ô cảnh 64x64)
 * + nền xa bg_* (ngày / đêm = nền mockup tách 3 lớp thị sai). Sinh bằng tools/pipo/art.py (cắt từ tờ art đã duyệt + ô cảnh vẽ bằng code).
 *
 * Quy ước kích thước: atlas vẽ 4 px cho mỗi px NES (ô 16 px = 64 px). Mọi thứ trong thế giới đặt theo px NES rồi node
 * thế giới phóng K, nên sprite luôn setScale(0.25).
 *
 * Bài học JSB áp vào đây: addSpriteFrames truyền đủ plist + png và gỡ bản cũ trước (atlas đổi qua CDN); SpriteFrame lấy
 * một lần rồi giữ trong bảng (không tra cache mỗi khung); nhãn chữ dựng <= 120 px rồi scale.
 */
var PRArt = (function () {
    var ROOT = 'res/PipoRun/';
    // pr_mobs (tools/pipo2/mobs.py): tán cây / mây / thân cây liền mảnh cho 1-3 + icon video
    // pr_v9 (tools/pipo2/v9art.py, 12/11): cờ đầu boss + cột, đạn lửa / FX va chạm / kỹ năng quái, nút BACK + popup thoát
    // pr_end (v9art.py, 13/11): pháo hoa 3 màu + tên lửa, hoa giấy — hiệu ứng qua màn
    var PAGES = [ROOT + 'pr_sprites', ROOT + 'pr_tiles', ROOT + 'pr_ui', ROOT + 'pr_mobs', ROOT + 'pr_v9', ROOT + 'pr_end'];
    // nền ngày / đêm = nền mockup tách 3 lớp thị sai (đồi .jpg, mây, bụi gần); hầm / lâu đài / nước 1 lớp
    // lớp nền đồi: [ảnh, hàng đáy ảnh trong toạ độ mockup 1536 x 1024 (viền cỏ ở hàng 682), thị sai ngang, thị sai dọc
    // (theo camera nâng), mây trôi px NES / khung]. Ghép 3 lớp ở cùng gốc = y hệt nền mockup.
    var MOCK_GY = 682;
    var LAYERS = {
        day: [['day', 1024, 0.25, 0.6, 0], ['day_cloud', 304, 0.12, 0.4, 0.06], ['day_near', 682, 0.5, 1, 0]]
    };
    // WebP tu 31/10 (toi uu dung luong): atlas + lop nen trong suot lossless, nen dac q95; ngay / dem van jpg
    // nen xa cu: chi con 3 lop ngay (sanh) + nuoc; dem / hang / lau dai da thay bang nen theme v9 bg9_<k> (giai doan 2)
    var BGS = ['day.jpg', 'day_cloud.webp', 'day_near.webp', 'water.webp'];
    var FONT = 'res/fonts/font_8bit.ttf';
    var _ready = false, _frames = {}, _missing = {};

    function preload() {
        if (_ready) return;
        for (var i = 0; i < PAGES.length; i++) {
            var pl = PAGES[i] + '.plist', png = PAGES[i] + '.webp';
            if (cc.textureCache.getTextureForKey(png)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                cc.textureCache.removeTextureForKey(png);
            }
            cc.textureCache.addImage(png);
            cc.spriteFrameCache.addSpriteFrames(pl, png);
        }
        for (var b = 0; b < BGS.length; b++) {
            var k = ROOT + 'bg_' + BGS[b];
            if (cc.textureCache.getTextureForKey(k)) cc.textureCache.removeTextureForKey(k);
        }
        _frames = {};
        _ready = true;
    }

    function unload() {
        try {
            for (var i = 0; i < PAGES.length; i++) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PAGES[i] + '.plist');
                cc.textureCache.removeTextureForKey(PAGES[i] + '.webp');
            }
            for (var b = 0; b < BGS.length; b++) cc.textureCache.removeTextureForKey(ROOT + 'bg_' + BGS[b]);
            while (_skins.length) _dropSkin(_skins.shift());
        } catch (e) { cc.log('PRArt.unload: ' + e); }
        _frames = {};
        _ready = false;
    }

    // ------------------------------------------------------------ theme cảnh v9 (giai đoạn 2, 13/11)
    // Mỗi theme một trang pr_t9_<k> (ô 64 px + đồ trang trí) + nền bg9_<k>; màn chỉ nạp theme của khu đang chơi. Giữ tối đa
    // SKIN_KEEP trang (khu chính + hang thưởng + vườn xu đổi qua lại không nạp lại); tên khung t9_<k>_* không trùng nhau
    // nên gỡ trang cũ không đụng khung theme khác. Gỡ khỏi cache KHÔNG làm sprite đang dùng mất ảnh (sprite giữ tham chiếu).
    var SKIN_KEEP = 3, _skins = [];
    function _skinPage(k) { return ROOT + 'pr_t9_' + k; }
    function useSkin(k) {
        if (!k) return;
        var i = _skins.indexOf(k);
        if (i >= 0) { _skins.splice(i, 1); _skins.push(k); return; }
        var pg = _skinPage(k);
        try {
            if (!jsb.fileUtils.isFileExist(pg + '.plist')) { cc.log('PRArt: thieu trang theme ' + k); return; }
        } catch (e) { }
        cc.textureCache.addImage(pg + '.webp');
        cc.spriteFrameCache.addSpriteFrames(pg + '.plist', pg + '.webp');
        _skins.push(k);
        while (_skins.length > SKIN_KEEP) _dropSkin(_skins.shift());
        _frames = {}; _missing = {};
    }
    function _dropSkin(k) {
        try {
            cc.spriteFrameCache.removeSpriteFramesFromFile(_skinPage(k) + '.plist');
            cc.textureCache.removeTextureForKey(_skinPage(k) + '.webp');
            cc.textureCache.removeTextureForKey(skinBg(k));
        } catch (e) { cc.log('PRArt.dropSkin: ' + e); }
    }
    function skinBg(k) { return ROOT + 'bg9_' + k + (k.charAt(0) === 'o' ? '.jpg' : '.webp'); }

    function frame(name) {
        var f = _frames[name];
        if (f === undefined) {
            f = cc.spriteFrameCache.getSpriteFrame(name) || null;
            if (!f && !_missing[name]) { _missing[name] = 1; cc.log('PRArt: thieu frame ' + name); }
            _frames[name] = f;
        }
        return f;
    }

    function sprite(name) {
        var f = frame(name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        return sp;
    }

    /** Nhãn chữ font pixel. o = { color: [r,g,b], ax, ay, shadow: true }. */
    function label(str, size, o) {
        o = o || {};
        var built = Math.min(size, 60), k = size / built;
        var main = new cc.LabelTTF(String(str), FONT, built);
        var c = o.color || [255, 255, 255];
        main.setColor(cc.color(c[0], c[1], c[2]));
        var node = main;
        if (o.shadow) {
            node = new cc.Node();
            var back = new cc.LabelTTF(String(str), FONT, built);
            back.setColor(cc.color(0, 0, 0));
            back.setOpacity(170);
            back.setAnchorPoint(0, 0);
            back.setPosition(built * 0.08, -built * 0.08);
            main.setAnchorPoint(0, 0);
            node.addChild(back, 0);
            node.addChild(main, 1);
            node.setContentSize(main.getContentSize());
            node.setString = function (s) {
                main.setString(String(s)); back.setString(String(s)); node.setContentSize(main.getContentSize());
            };
            node.setTextColor = function (r, g, b) { main.setColor(cc.color(r, g, b)); };
        }
        node.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
        if (k !== 1) node.setScale(k);
        return node;
    }

    /**
     * Ô đất cỏ cắt từ mảng đất mockup 12 x 6 ô (t_gr_<cột>_<hàng>, hàng 0 có cỏ). d = độ sâu dưới mặt đất chuẩn (hàng 11):
     * 0 cỏ, 1..5 đúng thứ tự mockup; sâu hơn / nền đất nâng cao thì lặp hàng 2..5.
     */
    // tên dựng sẵn: ghép chuỗi ở đây là ~550 chuỗi rác mỗi khung (2 hàng đất + 10 hàng dải điều khiển x ~46 cột) —
    // rác dồn dập kiểu đó làm SIGSEGV GLThread trên SpiderMonkey arm64 (cùng họ lỗi 2048 / Meowdoku)
    var GT = [];
    for (var gc = 0; gc < 12; gc++) for (var gd = 0; gd < 6; gd++) GT.push('t_gr_' + gc + '_' + gd);
    function groundTile(c, d) {
        if (d < 0 || d > 5) d = 2 + (((d - 2) % 4) + 4) % 4;
        return GT[(((c % 12) + 12) % 12) * 6 + d];
    }

    var POWERUP = ['it_grow', 'it_fire', 'it_star', 'it_1up'];

    /**
     * Dòng chữ HUD kiểu mockup (Press Start 2P đậm, viền xanh than) ghép từ frame 'g_XX' trong atlas — không dựng texture
     * chữ mỗi lần đổi số. size = cao chữ (đơn vị thiết kế), ax = neo ngang 0 / 0.5 / 1.
     */
    var GLYPH_PX = 26, GLYPH_ADV = 26;
    var Text = cc.Node.extend({
        ctor: function (size, ax) {
            this._super();
            this._k = size / GLYPH_PX;
            this._ax = ax === undefined ? 0.5 : ax;
            this._sp = [];
            this._str = null;
        },
        setString: function (str) {
            str = String(str);
            if (str === this._str) return;
            this._str = str;
            var n = str.length, adv = GLYPH_ADV * this._k, x0 = -this._ax * n * adv + adv / 2, i;
            for (i = 0; i < n; i++) {
                var sp = this._sp[i];
                if (!sp) {
                    sp = new cc.Sprite();
                    sp.setScale(this._k);
                    if (this._tint) sp.setColor(this._tint);
                    sp._g = '';
                    this.addChild(sp);
                    this._sp.push(sp);
                }
                var ch = str.charAt(i), name = ch === ' ' ? '' : 'g_' + ('0' + str.charCodeAt(i).toString(16)).slice(-2);
                var f = name ? frame(name) : null;
                if (!f) { sp.setVisible(false); sp._g = ''; continue; }
                if (sp._g !== name) { sp.setSpriteFrame(f); sp._g = name; }
                sp.setPosition(x0 + i * adv, 0);
                sp.setVisible(true);
            }
            for (; i < this._sp.length; i++) this._sp[i].setVisible(false);
        },
        textWidth: function () { return (this._str ? this._str.length : 0) * GLYPH_ADV * this._k; },
        /** Nhuộm màu chữ (nhân vào mặt chữ trắng). Không đặt tên setColor: trùng accessor JSB của cc.Node. */
        tint: function (r, g, b) {
            this._tint = cc.color(r, g, b);
            for (var i = 0; i < this._sp.length; i++) this._sp[i].setColor(this._tint);
        }
    });

    return {
        ROOT: ROOT, FONT: FONT, preload: preload, unload: unload, frame: frame, sprite: sprite, label: label,
        useSkin: useSkin, skinBg: skinBg,
        groundTile: groundTile, POWERUP: POWERUP, Text: Text, LAYERS: LAYERS, MOCK_GY: MOCK_GY,
        bg: function (name) { return ROOT + 'bg_' + name + (name === 'day' || name === 'night' ? '.jpg' : '.webp'); }
    };
})();
