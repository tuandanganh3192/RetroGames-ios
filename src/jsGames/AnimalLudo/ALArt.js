// FILE: src/jsGames/AnimalLudo/ALArt.js
/**
 * ALArt — đồ hoạ ANIMAL LUDO, cắt từ mockup ZPS anh chọn (tools/al/board.py + art.py + stable.py) và ảnh gen Codex
 * anh duyệt 30/10 (tools/al/gen_art.py):
 *   bg_board.jpg      bàn đảo nổi 1536 x 1024 (hệ toạ độ của ALData); bg_desert / frost / volcano / shadow cùng 56 ô
 *   map_bg.jpg        bản đồ 5 đảo (ô màn đúng ALMap.NODES)
 *   stable_bg.jpg     màn ANIMAL STABLE 1536 x 1024 (đã xoá phần động)
 *   al_ui.plist       bảng HUD panel_l / panel_r, băng lượt, COMBO, thẻ boss, thẻ phép, xúc xắc die_1..6, nút DICE,
 *                     vòng hồi chiêu ring_fill / ring_track, ô đặc biệt tile_*, chữ KICK!, nút tối btn_plate
 *   al_pieces.plist   quân pc_<thú>_<LV>_<phe> (6 thú x 3 cấp phe đỏ; rùa xanh lá, đại bàng vàng cho boss; sói xanh
 *                     dương), biểu tượng nội tại ic_<thú>
 *   al_stable.plist   nút xanh, nút quay lại, sao, mũi tên chọn, phần đầy thanh bar_*, khoá, xu, kim cương, mảnh
 *   al_bosses.plist   thẻ boss_<id> (khung 224 x 255; thẻ sói mới thay thẻ mockup, bản cũ đổi tên boss_wolf_mock), xúc xắc
 *                     nhìn nghiêng dice_skin_1..5, xúc xắc lăn mỗi cấp: mặt dk_<cấp>_<1..6> + khung lăn dk_<cấp>_t<1..5>
 *   al_anim.plist     quân trên bàn KHÔNG bệ, 4 khung nhảy pa_<thú>_<LV>_<0..3> (đứng / lấy đà / trên không / tiếp đất) của 6
 *                     thú người chơi; al_isle_<đảo>.plist cùng kiểu cho boss đảo đó + trùm pa_<id>_king_<0..3> — chỉ nạp
 *                     đảo đang đánh (loadIsle). Khung một con chung khổ, chân ở 10% đáy khổ (neo 0.5, 0.1)
 *   al_tiles.plist    ô đặc biệt bàn 36 vẽ lại tl_safe / tl_portal / tl_spikes / tl_sand (ALData TILE_ART; bàn 56 vẫn tile_*)
 * Atlas đều lũy thừa 2: thu nhỏ dùng mipmap, phóng to lọc điểm (pixel art giữ cạnh sắc ở chuồng thú phóng 1,6 lần).
 * Bài học JSB: addSpriteFrames truyền đủ plist + png và gỡ bản cũ trước (atlas đổi qua CDN); SpriteFrame lấy một lần rồi
 * giữ; nhãn chữ dựng <= 60 px rồi scale, dòng dài dựng nhỏ lại cho bề ngang <= ~300 px.
 */
var ALArt = (function () {
    var ROOT = 'res/AnimalLudo/';
    var FONT = 'res/fonts/font_ui.ttf', CAP_LIFT = 0.071;
    // chữ thân (tooltip, hướng dẫn, chiêu boss, mô tả): Nunito Black viết thường theo câu (anh 30/10: Paytone hoa toàn bộ "nhìn rất
    // dài và khó đọc"); font portal bản dọc đã kèm. Nâng dọc theo hhea Nunito, chữ thường nên thấp hơn tâm chữ hoa một chút.
    var BODY = 'res/fonts/font_nunito.ttf', BODY_LIFT = 0.02;
    // al_fx (hiệu ứng Codex 31/10: vệt sáng fxg_*, chữ fx_kick, mảng nổ, bong bóng thoại, thẻ card_dash mới) nạp ĐẦU: trùng tên
    // khung thì SpriteFrameCache giữ khung nạp trước
    var PAGES = ['al_fx', 'al_res', 'al_ui', 'al_pieces', 'al_stable', 'al_bosses', 'al_anim', 'al_tiles'];
    // hình gốc quay mặt sang trái (còn lại quay phải / nhìn thẳng); quân lật theo hướng đi
    var FACE_LEFT = { phoenix: 1, rhino: 1, bear: 1 };
    var JPGS = ['bg_board.jpg', 'bg_desert.jpg', 'bg_frost.jpg', 'bg_volcano.jpg', 'bg_shadow.jpg', 'map_bg.jpg', 'stable_bg.jpg',
        'ui_panel.png', 'lobby_bg.jpg', 'hud_meadow.png', 'hud_desert.png', 'hud_frost.png', 'hud_volcano.png', 'hud_shadow.png',
        'al_logo.png'];
    // ảnh đã nén WebP (anh 31/10 "mỗi khi đẩy lên cdn phải tối ưu"; tools/al/art.py WEBP_PAGES + save_webp, webp.py): code giữ tên
    // logic .png / .jpg, path() đổi đuôi. Thêm / bớt tên ở đây thì sửa theo bên tool
    // 10/11: trang quân / boss / thú / al_res (lượng tử hoá 256 màu) là WebP KHÔNG MẤT (tools/al/art.py save_webp_lossless)
    var WEBP = { al_fx: 1, al_ui: 1, al_stable: 1, al_tiles: 1, ui_panel: 1, stable_bg: 1, bg_board: 1, bg_desert: 1, bg_frost: 1,
        bg_volcano: 1, bg_shadow: 1, map_bg: 1, lobby_bg: 1, al_logo: 1, hud_meadow: 1, hud_desert: 1, hud_frost: 1, hud_volcano: 1,
        hud_shadow: 1, al_anim: 1, al_bosses: 1, al_pieces: 1, al_res: 1, al_isle_meadow: 1, al_isle_desert: 1, al_isle_frost: 1,
        al_isle_volcano: 1, al_isle_shadow: 1 };
    var _pages = {}, _frames = {}, _missing = {}, _isle = '';

    /** Đường dẫn file ảnh theo tên logic (bg_board.jpg, al_ui.png...): ảnh đã nén WebP thì đuôi .webp. */
    function path(file) {
        var i = file.lastIndexOf('.'), base = i < 0 ? file : file.substring(0, i);
        return ROOT + (WEBP[base] ? base + '.webp' : file);
    }

    function exists(path) {
        try { if (cc.sys.isNative) return jsb.fileUtils.isFileExist(path); } catch (e) { /* web */ }
        return true;
    }

    function _smooth(tex) {
        try {
            if (!tex) return;
            if (!tex.hasMipmaps || !tex.hasMipmaps()) tex.generateMipmap();
            tex.setTexParameters(gl.LINEAR_MIPMAP_LINEAR, gl.NEAREST, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
        } catch (e) {
            try { tex.setAliasTexParameters(); } catch (e2) { /* web cũ */ }
        }
    }

    function _loadPage(name) {
        if (_pages[name]) return true;
        // old: bản .png trước khi trang chuyển WebP (phiên đã mở Ludo trước khi CDN đổi) -> gỡ khung theo plist như texture cũ
        var pl = ROOT + name + '.plist', png = path(name + '.png'), old = ROOT + name + '.png';
        if (!exists(pl)) return false;
        try {
            if (cc.textureCache.getTextureForKey(png) || (old !== png && cc.textureCache.getTextureForKey(old))) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                cc.textureCache.removeTextureForKey(png);
                if (old !== png) cc.textureCache.removeTextureForKey(old);
            }
            var tex = cc.textureCache.addImage(png);
            _smooth(tex);
            cc.spriteFrameCache.addSpriteFrames(pl, png);
            _pages[name] = 1;
            return true;
        } catch (e) { cc.log('ALArt.page ' + name + ': ' + e); }
        return false;
    }

    // khung chuyển từ al_ui sang al_fx (31/10): bản cũ có thể còn trong cache (phiên đã mở Ludo trước khi CDN đổi atlas; gỡ theo
    // plist mới không còn tên này) -> gỡ theo tên trước khi nạp, kẻo al_fx bị SpriteFrameCache bỏ qua vì trùng tên
    var MOVED = ['card_dash', 'fx_kick'];

    // khung al_res vẽ lại thay khung cắt lỗi CÙNG TÊN của al_ui / al_stable (31/10, gen_art fixes): nạp al_res trước là thắng, nhưng
    // khi JS nạp lại trong phiên (CdnUpdater) al_ui / al_stable còn texture nên _loadPage gỡ theo plist của chúng -> xoá luôn bản
    // al_res rồi nạp bản lỗi -> gỡ các tên này và nạp lại al_res sau cùng (addSpriteFrames chỉ thêm tên còn thiếu)
    var FIXED = ['dice_btn', 'card_shield', 'card_empty', 'sel_arrow', 'btn_green', 'bar_y', 'bar_g', 'bar_r', 'bar_p', 'star',
        'combo_bar', 'combo_seg', 'ring_track'];

    function preload() {
        var m;
        if (!_pages.al_fx) {
            for (m = 0; m < MOVED.length; m++) {
                try { cc.spriteFrameCache.removeSpriteFrameByName(MOVED[m]); } catch (e) { /* harness / web cũ */ }
            }
        }
        for (var i = 0; i < PAGES.length; i++) _loadPage(PAGES[i]);
        if (_pages.al_res) {
            try {
                for (m = 0; m < FIXED.length; m++) cc.spriteFrameCache.removeSpriteFrameByName(FIXED[m]);
                cc.spriteFrameCache.addSpriteFrames(ROOT + 'al_res.plist', path('al_res.png'));
            } catch (e) { cc.log('ALArt.fixed: ' + e); }
        }
        _frames = {};
    }

    function _dropPage(name) {
        if (!_pages[name]) return;
        try {
            cc.spriteFrameCache.removeSpriteFramesFromFile(ROOT + name + '.plist');
            cc.textureCache.removeTextureForKey(path(name + '.png'));
        } catch (e) { cc.log('ALArt.drop ' + name + ': ' + e); }
        delete _pages[name];
    }

    /** Atlas khung nhảy boss của đảo id: nạp đảo sắp đánh, gỡ đảo trước (mỗi trang 2048 x 1024). */
    function loadIsle(id) {
        if (_isle && _isle !== id) _dropPage('al_isle_' + _isle);
        _isle = id;
        _loadPage('al_isle_' + id);
        _frames = {};
    }

    function unload() {
        try {
            for (var k in _pages) if (_pages.hasOwnProperty(k)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(ROOT + k + '.plist');
                cc.textureCache.removeTextureForKey(path(k + '.png'));
            }
            for (var j = 0; j < JPGS.length; j++) cc.textureCache.removeTextureForKey(path(JPGS[j]));
        } catch (e) { cc.log('ALArt.unload: ' + e); }
        _pages = {}; _frames = {}; _isle = '';
    }

    function frame(name) {
        var f = _frames[name];
        if (f === undefined) {
            f = cc.spriteFrameCache.getSpriteFrame(name) || null;
            if (!f && !_missing[name]) { _missing[name] = 1; cc.log('ALArt: thieu frame ' + name); }
            _frames[name] = f;
        }
        return f;
    }

    /** Sprite từ atlas; thiếu frame thì một khối màu nhỏ (không để null làm sập chỗ gọi). */
    function sprite(name) {
        var f = frame(name);
        if (f) return new cc.Sprite(f);
        var s = new cc.Sprite();
        s.setTextureRect(cc.rect(0, 0, 8, 8));
        s.setColor(cc.color(255, 0, 255));
        return s;
    }

    function has(name) { return !!frame(name); }

    /** Quân thú a cấp lv phe team; trùm đảo (ALData.BOSS[a].king) một hình dạng trùm 'pc_<a>_boss_<phe>'. */
    function pieceName(a, lv, team) {
        var b = ALData.BOSS[a];
        if (b && b.king) return 'pc_' + a + '_boss_' + team;
        return 'pc_' + a + '_' + Math.max(1, Math.min(3, lv)) + '_' + team;
    }

    /** 4 khung nhảy của thú a cấp lv (trùm đảo: king), [đứng, lấy đà, trên không, tiếp đất]; atlas cũ thiếu khung thì null. */
    function anim(a, lv, king) {
        var pre = 'pa_' + a + '_' + (king ? 'king' : Math.max(1, Math.min(3, lv | 0))) + '_', out = [];
        for (var k = 0; k < 4; k++) {
            var f = frame(pre + k);
            if (!f) return null;
            out.push(f);
        }
        return out;
    }

    function faceLeft(a) { return !!FACE_LEFT[a]; }

    /** Khung xúc xắc lăn cấp lv: v = 1..6 mặt, 't1'..'t5' đang lộn; atlas cũ thì null. */
    function roll(lv, v) {
        var i = Math.max(1, Math.min(ALData.DICE.length, lv || 1));
        return has('dk_' + i + '_1') ? frame('dk_' + i + '_' + v) : null;
    }

    /** Viên xúc xắc cấp lv (1..5) nhìn nghiêng: { name, tint } — hình riêng dice_skin_<lv>, atlas cũ thì die_6 nhuộm màu cấp. */
    function dice(lv) {
        var D = ALData.DICE, i = Math.max(1, Math.min(D.length, lv || 1)), n = 'dice_skin_' + i;
        return has(n) ? { name: n, tint: null } : { name: 'die_6', tint: D[i - 1].tint };
    }

    /** Đổi sprite sang viên xúc xắc cấp lv rồi co vừa w x h. */
    function setDice(sp, lv, w, h) {
        var d = dice(lv), f = frame(d.name);
        if (f) sp.setSpriteFrame(f);
        sp.setColor(d.tint ? cc.color(d.tint[0], d.tint[1], d.tint[2]) : cc.color(255, 255, 255));
        if (w) fit(sp, w, h || w);
        return sp;
    }

    function diceSprite(lv, w, h) {
        return setDice(sprite(dice(lv).name), lv, w, h);
    }

    // khung 2 cột HUD theo đảo (anh 30/10: "2 cột thông tin cũng cùng theme đảo"): hud_<đảo>.png 1024 x 1024 (khổ lũy thừa 2 để
    // mipmap, HUD co ~0,5 lần), cột trái ở HUD_L, cột phải ở HUD_R ([x, y, w, h] gốc trên trái, tools/al/gen_art.py hud).
    // Đảo chưa có ảnh -> null, ALHud dùng panel_l / panel_r cũ của al_ui.
    var HUD_L = [0, 0, 268, 980], HUD_R = [300, 0, 272, 950];
    function hud(id) {
        var png = path('hud_' + id + '.png');
        if (!id || !exists(png)) return null;
        var tex = cc.textureCache.getTextureForKey(png);
        if (!tex) {
            try { tex = cc.textureCache.addImage(png); _smooth(tex); } catch (e) { cc.log('ALArt.hud ' + id + ': ' + e); return null; }
        }
        return tex ? { tex: tex, L: HUD_L, R: HUD_R } : null;
    }

    function image(file) {
        var sp = new cc.Sprite(path(file));
        return sp;
    }

    /** Co node vừa hộp w x h (giữ tỉ lệ), trả hệ số. */
    function fit(node, w, h, maxK) {
        var cs = node.getContentSize(), k = Math.min(w / Math.max(1, cs.width), h / Math.max(1, cs.height));
        if (maxK && k > maxK) k = maxK;
        node.setScale(k);
        return k;
    }

    // cỡ dựng = cỡ chữ x tỉ lệ màn thiết kế -> điểm ảnh máy (FIXED_HEIGHT 500: máy 1080 dọc ~2,16), chữ ra đúng 1 : 1, không
    // phóng mờ (anh 30/10: "nhiều text rất nhòe và mờ" — trước đây dòng dài bị hạ cỡ dựng cho bề ngang <= 300 px, câu 43 ký tự
    // chỉ còn font 11 px rồi phóng hơn 3 lần). Dòng dài giờ cắt đoạn (chunks); trần 160 px dưới mức 300 px của bẫy tràn atlas.
    var _dev = 0;
    function builtFor(size) {
        if (!_dev) {
            try { _dev = cc.view.getScaleY(); } catch (e) { _dev = 2; }
            _dev = Math.max(1.5, Math.min(3, _dev || 2));
        }
        return Math.max(12, Math.min(160, Math.ceil(size * _dev)));
    }

    /**
     * Viết thường theo câu: hạ hết, hoa chữ đầu chuỗi / sau . ! ?; giữ LV1..LV3, CD. Chuỗi đã có chữ thường thì giữ nguyên
     * (dòng ngắt từ ALUi.wrap(sentence(đoạn)) — dòng sau không được hoa đầu dòng).
     */
    function sentence(s) {
        if (/[a-z]/.test(String(s))) return String(s);
        var t = String(s).toLowerCase().replace(/\blv(\d)/g, 'LV$1').replace(/\bcd\b/g, 'CD');
        return t.replace(/(^|[.!?]\s+)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
    }

    // bề ngang dựng tối đa MỖI ĐOẠN (ước 0,62 em / ký tự): một LabelTTF rộng ~590 px từng làm SIGSEGV (băng lượt "STORM
    // EAGLE'S TURN"). Dòng dài không hạ cỡ font nữa (mờ) mà cắt thành nhiều đoạn đặt nối nhau, mỗi đoạn <= CHUNK_W.
    // Đoạn không mang dấu cách ở mép (font hệ thống có thể bỏ dấu cách đầu / cuối ảnh chữ): [chữ, số dấu cách đứng trước].
    var CHUNK_W = 300;
    function chunks(s, bt) {
        var n = Math.max(1, Math.floor(CHUNK_W / (bt * 0.62))), out = [], cur = '', gap = 0, sp = 0;
        var tok = String(s).split(/( +)/);
        for (var i = 0; i < tok.length; i++) {
            var w = tok[i];
            if (!w) continue;
            if (w.charAt(0) === ' ') { sp += w.length; continue; }
            if (cur && cur.length + sp + w.length <= n) {
                cur += new Array(sp + 1).join(' ') + w;
                sp = 0;
                continue;
            }
            if (cur) out.push([cur, gap]);
            gap = sp;
            sp = 0;
            while (w.length > n) {                 // từ dài hơn một đoạn: cắt theo ký tự, nối liền không dấu cách
                out.push([w.slice(0, n), gap]);
                w = w.slice(n);
                gap = 0;
            }
            cur = w;
        }
        if (cur || !out.length) out.push([cur, gap]);
        return out;
    }

    // bề ngang một dấu cách ở cỡ dựng bt (đo một lần mỗi font / cỡ: 'i i' - 'ii')
    var _space = {};
    function spaceW(font, bt) {
        var key = font + '|' + bt;
        if (_space[key] === undefined) {
            var w = 0;
            try { w = new cc.LabelTTF('i i', font, bt).getContentSize().width - new cc.LabelTTF('ii', font, bt).getContentSize().width; } catch (e) { w = 0; }
            _space[key] = w > 0 ? w : bt * 0.26;
        }
        return _space[key];
    }

    /**
     * Nhãn chữ có viền tối (8 bản lệch quanh + bản chính; o.lite = 4 bản chéo). o = { color, stroke, ax, ay, sw, lite,
     * body }. body = chữ thân Nunito viết thường theo câu (sentence). Điểm đặt = tâm chữ hoa. Trả node có setString(s) /
     * setTextColor / textWidth() / fitWidth(w).
     * Dòng dài cắt thành nhiều LabelTTF nối nhau (chunks / CHUNK_W), cỡ dựng theo điểm ảnh máy (builtFor).
     */
    function label(str, size, o) {
        o = o || {};
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setCascadeColorEnabled(false);
        var sc = o.stroke || [24, 14, 10], c = o.color || [255, 255, 255];
        node._font = o.body ? BODY : FONT;
        node._sc = cc.color(sc[0], sc[1], sc[2]);
        node._col = cc.color(c[0], c[1], c[2]);
        node._offs = (o.sw === 0) ? [] : o.lite ? [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]
            : [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]];
        node._ax = o.ax === undefined ? 0.5 : o.ax;
        node._ay = o.ay === undefined ? 0.5 : o.ay;
        node._swk = o.sw === undefined ? 0.09 : o.sw;
        node._size = size;
        node._body = !!o.body;
        node._lift = o.body ? BODY_LIFT : CAP_LIFT;
        node._parts = [];
        node._mains = [];
        node._gaps = [];
        /** Dựng lại các đoạn (mỗi đoạn: các bản viền + bản chính). */
        node._build = function (list, bt) {
            for (var q = 0; q < this._parts.length; q++) this._parts[q].removeFromParent(true);
            this._parts = [];
            this._mains = [];
            this._gaps = [];
            for (var i = 0; i < list.length; i++) {
                this._gaps.push(list[i][1]);
                for (var j = 0; j < this._offs.length; j++) {
                    var b = new cc.LabelTTF(list[i][0], this._font, bt);
                    b.setColor(this._sc);
                    b.setAnchorPoint(0, this._ay);
                    this.addChild(b, 0);
                    this._parts.push(b);
                }
                var m = new cc.LabelTTF(list[i][0], this._font, bt);
                m.setColor(this._col);
                m.setAnchorPoint(0, this._ay);
                this.addChild(m, 1);
                this._parts.push(m);
                this._mains.push(m);
            }
            this._layout(bt);
        };
        /** Đặt các đoạn nối nhau theo bề ngang đo thật; viền lệch quanh bản chính; neo ngang _ax trên cả dòng. */
        node._layout = function (bt) {
            this._built = bt;
            var sw = this._swk * bt, lift = this._lift * bt, per = this._offs.length + 1, W = this._tw(), x = -this._ax * W;
            var gw = spaceW(this._font, bt);
            for (var i = 0; i < this._mains.length; i++) {
                if (i) x += gw * this._gaps[i];
                for (var j = 0; j < this._offs.length; j++) {
                    this._parts[i * per + j].setPosition(x + this._offs[j][0] * sw, this._offs[j][1] * sw - sw * 0.5 + lift);
                }
                this._mains[i].setPosition(x, lift);
                x += this._mains[i].getContentSize().width;
            }
            this._k = this._size / bt;
            this.setScale(this._k);
        };
        node._tw = function () {
            var w = 0, gw = this._built ? spaceW(this._font, this._built) : 0;
            for (var i = 0; i < this._mains.length; i++) w += this._mains[i].getContentSize().width + (i ? gw * this._gaps[i] : 0);
            return w;
        };
        node.setString = function (s) {
            s = this._body ? sentence(s) : String(s);
            if (s === this._str) return;
            this._str = s;
            var bt = builtFor(this._size), list = chunks(s, bt), per = this._offs.length + 1;
            if (list.length !== this._mains.length || bt !== this._built) { this._build(list, bt); return; }
            // cùng số đoạn: đổi chữ tại chỗ, không tạo node mới (số trên HUD đổi liên tục)
            for (var i = 0; i < list.length; i++) {
                this._gaps[i] = list[i][1];
                for (var j = 0; j < per; j++) this._parts[i * per + j].setString(list[i][0]);
            }
            this._layout(bt);
        };
        node.setTextColor = function (rgb) {
            this._col = cc.color(rgb[0], rgb[1], rgb[2]);
            for (var i = 0; i < this._mains.length; i++) this._mains[i].setColor(this._col);
        };
        // không đặt tên `width`: cc.Node JSB có accessor width trên prototype
        node.textWidth = function () { return this._tw() * this.getScale(); };
        /** Co chữ cho vừa bề ngang w (đơn vị node cha). */
        node.fitWidth = function (w) {
            var tw = this._tw() * this._k;
            this.setScale(tw > w ? this._k * w / tw : this._k);
        };
        node.setString(str);
        return node;
    }

    /** Khối màu: LayerColor neo góc dưới trái. */
    function block(rgb, w, h, a) {
        var l = new cc.LayerColor(cc.color(rgb[0], rgb[1], rgb[2], a === undefined ? 255 : a), w, h);
        l.ignoreAnchorPointForPosition(false);
        l.setAnchorPoint(0, 0);
        return l;
    }

    function additive(s) {
        var tx = s.getTexture && s.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        s.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    }

    return {
        ROOT: ROOT, FONT: FONT, BODY: BODY, path: path, sentence: sentence, preload: preload, unload: unload, frame: frame, sprite: sprite, has: has,
        pieceName: pieceName, image: image, fit: fit, label: label, block: block, additive: additive, exists: exists,
        dice: dice, setDice: setDice, diceSprite: diceSprite, loadIsle: loadIsle, anim: anim, faceLeft: faceLeft, roll: roll, hud: hud
    };
})();
