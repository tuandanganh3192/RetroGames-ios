// FILE: src/jsGames/BrewPop/BPArt.js
/**
 * BPArt — đồ hoạ Brew Pop!: trang atlas WebP (bp_atlas: nguyên liệu / lọ thuốc / thùng / ô khoá / trạm / nút / hiệu ứng;
 * bp_chars0..1: 9 khách x 8 khung animation) + nền màn chơi cắt từ bản Codex vẽ lại mockup 9:16 đã duyệt, 4 dải dời
 * riêng (bp_hud: thanh HUD tím; bp_band: quầy khách; bp_mid: kệ 4 ô + bàn 10 ô + kệ trạm; bp_lanes3 / 4 / 5: băng chuyền
 * 3 / 4 / 5 làn, nền cao; bp_bar: thanh vật phẩm vẽ đè lên thùng) + font Baloo 2 ExtraBold. Toàn bộ dựng bằng
 * tools/bp_art.py từ bộ kit Codex (E:/workspace/scratch-mh/bp-art/kit1, kit3, kit4) — không vẽ hình bằng code.
 *
 * Toạ độ: mọi thứ nằm trong node "stage" scale K, khung tham chiếu 1080 ngang (BPLayout: toạ độ stage của khung bố
 * cục 1080 x 1711, đáy = đáy thanh vật phẩm; HUD neo đỉnh; BPBoard._fit dời từng cụm). Màn thấp hơn 1800 px stage thì K
 * theo chiều cao, stage nằm giữa ngang.
 *
 * Chữ (bài học "chữ TTF mờ"): engine vẽ glyph ở cỡ chữ x CSF (= 1) rồi phóng theo scale node -> nhãn tạo ở cỡ x Q
 * (Q = độ phóng thật của stage ra pixel, kẹp 1..3) rồi setScale(1/Q); cấm setScale > 1 cho chữ.
 */
var BPArt = (function () {
    var ROOT = 'res/BrewPop/';
    // trang atlas bàn chơi (tools/bp_art.py ghi tên vào BPLayout.pages: khách tách 2 trang khi vượt 2048)
    var PAGES = [], LP = (typeof BPLayout !== 'undefined' && BPLayout.pages) || ['bp_atlas', 'bp_chars'];
    // trang KHÁCH theo tiệm (20/11 tiệm 2-3 có bộ khách riêng, tools/bp_custshop.py): không nạp lúc mở game — useShop(id)
    // nạp trang tiệm đang vào bàn, gỡ trang tiệm khác (3 bộ khách cùng nạp = thêm ~60 MB GPU). Khách tiệm 1 = bp_chars<n>.
    var SHOPP = { hut: [] }, SP = (typeof BPLayout !== 'undefined' && BPLayout.shopPages) || {}, _shopOn = null, _shopLoaded = {};
    // trang vỏ GUI theo tiệm (bp_skin_<tiệm><n>, tools/bp_shop2.py -> BPLayout.skinPages): setSkin nạp trang tiệm đó, gỡ tiệm khác
    var SKINP = {}, KP = (typeof BPLayout !== 'undefined' && BPLayout.skinPages) || {};
    for (var kpk in KP) {
        if (!KP.hasOwnProperty(kpk)) continue;
        SKINP[kpk] = [];
        for (var kpi = 0; kpi < KP[kpk].length; kpi++) SKINP[kpk].push(ROOT + KP[kpk][kpi]);
    }
    for (var lp = 0; lp < LP.length; lp++) {
        if (/^bp_chars\d*$/.test(LP[lp])) SHOPP.hut.push(ROOT + LP[lp]);
        else PAGES.push(ROOT + LP[lp]);
    }
    for (var spk in SP) {
        if (!SP.hasOwnProperty(spk)) continue;
        SHOPP[spk] = [];
        for (var spi = 0; spi < SP[spk].length; spi++) SHOPP[spk].push(ROOT + SP[spk][spi]);
    }
    var IMGS = ['bp_hud.webp', 'bp_band.webp', 'bp_mid.webp', 'bp_bar.webp', 'bp_lanes3.webp', 'bp_lanes4.webp',
                'bp_lanes5.webp', 'bp_home_hut.webp', 'bp_map.webp', 'bp_shop.webp', 'bp_shop_sign.webp', 'bp_tut_witch2.webp', 'bp_tut_blink.webp',
                'bp_tut_bubble.webp',
                // tiệm 2-3 (17/11): quầy khách + sân nhà riêng từng tiệm (tools/bp_shop2.py)
                'bp_band_cave.webp', 'bp_band_lava.webp', 'bp_home_cave.webp', 'bp_home_lava.webp',
                // tiệm 2-3 (18/11 anh "map 2 và 3 giống map 1 quá... style phải khác"): nền bàn đổi phong cách, giữ bố
                // cục + cỡ px (kit16 Codex: đá pha lê xanh / đá núi lửa + băng), đĩa quầy chờ riêng
                'bp_mid_cave.webp', 'bp_mid_lava.webp', 'bp_hud_cave.webp', 'bp_hud_lava.webp', 'bp_bar_cave.webp',
                'bp_bar_lava.webp', 'bp_lanes3_cave.webp', 'bp_lanes4_cave.webp', 'bp_lanes5_cave.webp',
                'bp_lanes3_lava.webp', 'bp_lanes4_lava.webp', 'bp_lanes5_lava.webp', 'bp_plate_cave.webp',
                'bp_plate_lava.webp',
                // giá đỡ ốc quế trên đĩa quầy chờ (20/11, BPG.STAND)
                'bp_stand_cone.webp', 'bp_stand_cone_f.webp',
                // dấu tích món đã giao trong bong bóng (24/11, BPG.DONE: tích xanh viền trắng, không vòng tròn)
                'bp_tick.webp',
                // mảnh trước rổ vớt chảo chiên (24/11, BPG.FRYER: món nằm TRONG rổ)
                'bp_basket_f.webp',
                // môi trước phễu máy pha tiệm 2 (24/11, BPG.HOLDF: bột nằm TRONG phễu)
                'bp_maker_lip.webp',
                // bột trong phễu máy pha (24/11 Codex, BPG.HOLDF)
                'bp_maker_powder.webp',
                // môi trước phễu máy xay tiệm 2 (24/11, BPG.STLIP)
                'bp_grinder_lip.webp'];
    /** Ảnh nền theo tiệm: kind 'band' (quầy khách) / 'home' (sân sảnh) / 'mid' / 'hud' / 'bar' / 'lanes<N>' / 'plate';
     *  tiệm không có ảnh riêng -> dflt nếu truyền (kể cả null), không thì ảnh tiệm 1. */
    function shopImg(kind, shop, dflt) {
        var f = 'bp_' + kind + '_' + shop + '.webp';
        if (IMGS.indexOf(f) >= 0) return f;
        if (dflt !== undefined) return dflt;
        return kind === 'home' ? 'bp_home_hut.webp' : 'bp_' + kind + '.webp';
    }
    // trang atlas sảnh + popup (tools/bp_ui.py ghi tên vào BPUiLayout.pages)
    if (typeof BPUiLayout !== 'undefined' && BPUiLayout.pages) {
        for (var pi = 0; pi < BPUiLayout.pages.length; pi++) PAGES.push(ROOT + BPUiLayout.pages[pi]);
    }
    PAGES.push(ROOT + 'bp_extra');                    // trang phụ: đồ trang trí sân + nửa vòng bọt dầu (tools/bp_extra.py)
    PAGES.push(ROOT + 'bp_proc');                     // mảnh hoạt cảnh chế biến từng món + tay chỉ + thanh chế biến (tools/bp_proc.py)
    PAGES.push(ROOT + 'bp_cave');                     // tiệm 2 Desert Oasis (id cave): nguyên liệu / mảnh / lớp món / trạm (tools/bp_shop2.py)
    PAGES.push(ROOT + 'bp_lava');                     // tiệm 3 Frosty Igloo (id lava, đổi tên 20/11)
    var FONT = ROOT + 'fonts/Baloo2-ExtraBold.ttf';
    var TEXT = [249, 240, 220];                       // màu kem của chữ mockup (đo trung bình glyph)
    var _ready = false, _missing = {}, Q = 1;

    function preload() {
        if (_ready) return;
        for (var i = 0; i < PAGES.length; i++) {
            var pl = PAGES[i] + '.plist', png = PAGES[i] + '.webp';
            if (cc.textureCache.getTextureForKey(png)) {           // CDN đổi atlas trong phiên: gỡ frame + texture cũ trước
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                cc.textureCache.removeTextureForKey(png);
            }
            cc.textureCache.addImage(png);
            cc.spriteFrameCache.addSpriteFrames(pl, png);
        }
        for (var j = 0; j < IMGS.length; j++) {
            var k = ROOT + IMGS[j];
            if (cc.textureCache.getTextureForKey(k)) cc.textureCache.removeTextureForKey(k);
        }
        _ready = true;
        if (_skin) swapPages(SKINP, _skin);                     // setSkin trước preload: nạp trang vỏ GUI giờ
    }

    /** Nạp trang khách của tiệm id (thiếu bộ riêng: 'hut'), gỡ trang khách tiệm khác. Gọi trước khi dựng khách. */
    function useShop(id) {
        if (!SHOPP[id] || !SHOPP[id].length) id = 'hut';
        if (_shopOn === id) return id;
        swapPages(SHOPP, id);
        _shopOn = id;
        return id;
    }

    /** Bộ trang theo tiệm (khách / vỏ GUI): gỡ trang các tiệm khác, nạp trang tiệm id (id không có trang: chỉ gỡ). */
    function swapPages(SET, id) {
        var k, i, p, L = SET[id] || [];
        for (k in SET) {
            if (!SET.hasOwnProperty(k) || k === id) continue;
            for (i = 0; i < SET[k].length; i++) {
                p = SET[k][i];
                if (!_shopLoaded[p]) continue;
                cc.spriteFrameCache.removeSpriteFramesFromFile(p + '.plist');
                cc.textureCache.removeTextureForKey(p + '.webp');
                _shopLoaded[p] = false;
            }
        }
        for (i = 0; i < L.length; i++) {
            p = L[i];
            if (_shopLoaded[p]) continue;
            if (cc.textureCache.getTextureForKey(p + '.webp')) cc.textureCache.removeTextureForKey(p + '.webp');
            cc.textureCache.addImage(p + '.webp');
            cc.spriteFrameCache.addSpriteFrames(p + '.plist', p + '.webp');
            _shopLoaded[p] = true;
        }
    }

    function unload() {
        try {
            for (var i = 0; i < PAGES.length; i++) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PAGES[i] + '.plist');
                cc.textureCache.removeTextureForKey(PAGES[i] + '.webp');
            }
            var sets = [SHOPP, SKINP];
            for (var st = 0; st < sets.length; st++) {
                for (var sk in sets[st]) {
                    if (!sets[st].hasOwnProperty(sk)) continue;
                    for (var si = 0; si < sets[st][sk].length; si++) {
                        cc.spriteFrameCache.removeSpriteFramesFromFile(sets[st][sk][si] + '.plist');
                        cc.textureCache.removeTextureForKey(sets[st][sk][si] + '.webp');
                        _shopLoaded[sets[st][sk][si]] = false;
                    }
                }
            }
            _shopOn = null;
            _skin = null;
            _skinBy = null;
            for (var j = 0; j < IMGS.length; j++) cc.textureCache.removeTextureForKey(ROOT + IMGS[j]);
        } catch (e) { cc.log('BPArt.unload: ' + e); }
        _ready = false;
    }

    function has(name) { return !!cc.spriteFrameCache.getSpriteFrame(name); }

    // frame thay thế ở trang bp_extra (tools/bp_extra.py): trang bp_ui giữ nguyên byte frame cũ nên vẽ lại = tên mới.
    // Icon quảng cáo (anh 16/11 "vẽ lại cho đặc trưng hơn, ko có râu trên đầu và chân"): TV cũ -> màn video kit11.
    var SWAP = { ic_vid: 'ad_vid', ic_video: 'ad_vid_m', ui_ic_vcam: 'ad_vid_l', btn_fgem: 'btn_fgem2' };
    // skin theo tiệm (20/11 tiệm 2 sa mạc): bàn chơi đặt skin = id tiệm -> frame '<tên>_<skin>' (trang atlas tiệm, cùng cỡ
    // px) thay frame chung (viên HUD, nút vật phẩm, chảo chiên...); owner: chỉ người đặt mới gỡ (bàn -> bàn: bàn mới đặt
    // trước khi bàn cũ onExit)
    // @@SKINOV-BEGIN (bp-art/uitheme/cut_ui.py sinh, dung sua tay): khung popup -> mảnh phủ [x, y, w, h] (px khung, y xuống)
    var SKINOV = {"f_daily": [[70, 11, 808, 357]], "f_login": [[77, 24, 781, 200]], "f_lv": [[74, 1, 661, 298], [292, 263, 220, 150]], "f_lvsel": [[66, 8, 739, 214]], "f_nc": [[74, 2, 662, 195]], "f_ng": [[63, 1, 670, 195], [328, 287, 150, 88]], "f_pause": [[68, 0, 733, 193]], "f_set": [[68, 0, 673, 194]], "f_upg": [[92, 3, 814, 295]], "f_win": [[0, 0, 972, 239], [439, 793, 90, 99]]};
    // @@SKINOV-END
    var _skin = null, _skinBy = null;
    function setSkin(s, owner) {
        _skin = s || null;
        _skinBy = owner || null;
        if (_skin && _ready) swapPages(SKINP, _skin);          // trang vỏ GUI tiệm đó (tiệm 1: không có -> gỡ trang tiệm khác)
    }
    function clearSkin(owner) { if (!owner || owner === _skinBy) { _skin = null; _skinBy = null; } }
    function real(name) {
        var s = SWAP[name];
        name = s && has(s) ? s : name;
        return _skin && has(name + '_' + _skin) ? name + '_' + _skin : name;
    }

    function sprite(name) {
        name = real(name);
        if (!has(name)) {
            if (!_missing[name]) { _missing[name] = 1; cc.log('BPArt: thieu frame ' + name); }
            return new cc.Sprite();
        }
        var sp = new cc.Sprite('#' + name), ov = _skin && SKINOV[name], i, o, c;
        // khung popup lớn: vỏ tiệm = lớp phủ từng mảnh tím (ruy băng / ngọc) '<tên>__sk<i>_<tiệm>' đặt đúng chỗ trên khung
        // gốc (không nhân đôi cả khung trên trang skin); cascade để mờ / nhuộm theo khung
        for (i = 0; ov && i < ov.length; i++) {
            if (!has(name + '__sk' + i + '_' + _skin)) continue;
            o = ov[i];
            c = new cc.Sprite('#' + name + '__sk' + i + '_' + _skin);
            c.setPosition(o[0] + o[2] / 2, sp.getContentSize().height - o[1] - o[3] / 2);
            sp.addChild(c, 1);
            sp.setCascadeOpacityEnabled(true);
            sp.setCascadeColorEnabled(true);
        }
        return sp;
    }

    function frame(name) { return cc.spriteFrameCache.getSpriteFrame(real(name)); }

    function image(file) { return new cc.Sprite(ROOT + file); }

    /** Cỡ gốc (px stage) của frame theo BPLayout.size; frame trang mới (bp_proc / bp_cave / bp_lava) không có trong bảng
     *  thì lấy cỡ gốc của frame trong atlas. */
    function size(name) {
        var s = BPLayout.size[name];
        if (s) return { w: s[0], h: s[1] };
        var f = frame(name);
        if (f && f.getOriginalSize) { var os = f.getOriginalSize(); return { w: os.width, h: os.height }; }
        return { w: 0, h: 0 };
    }

    /**
     * Vùng an toàn trên (tai thỏ / camera đục lỗ) theo đơn vị stage (rộng 1080), HH = cao cả màn theo stage - anh 26/11 "fix
     * tai thỏ cho cả witch feast". App target SDK 36: từ Android 15 cửa sổ bị ép tràn viền -> lỗ camera đè lên HUD trên cùng;
     * Android <= 14 cửa sổ fullscreen bị chừa vùng tai thỏ -> 0. Android >= 15 + màn dài (HH >= 2100 ~ từ 19,5:9) -> ước
     * 4,2 % cao - 18 (1080 x 2400: 83). CẤM gọi jsb.reflection tới hàm Java APK chưa có (treo màn đen). BPArt._safeTop (harness)
     * ép giá trị.
     * iOS dọc (08/12): Dynamic Island / tai thỏ lấy từ GameUtils.safeTopDesign() (đơn vị cc.winSize, portal cũ chưa có -> 0)
     * đổi sang stage: x HH / winSize.height (HH = winSize.height / K ở mọi chỗ gọi). Android giữ nguyên công thức cũ.
     */
    function safeTop(HH) {
        if (typeof BPArt !== 'undefined' && BPArt._safeTop !== undefined) return BPArt._safeTop;
        var ios = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (ios > 0) return Math.round(ios * HH / cc.winSize.height);
        if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_ANDROID) return 0;
        var av = parseInt(cc.sys.osVersion, 10) || 0;
        return av >= 15 && HH >= 2100 ? Math.round(HH * 0.042 - 18) : 0;
    }

    /** Đặt độ phóng thật của stage ra pixel (gọi khi dựng màn): Q = K x scale khung của view. */
    function setStageScale(k) {
        var vs = (cc.view && cc.view.getScaleX) ? cc.view.getScaleX() : 1;
        Q = Math.max(1, Math.min(3, k * vs));
    }

    /**
     * Nhãn Baloo 2 ExtraBold cỡ `size` (px stage). o.color [r,g,b] (mặc định kem mockup); o.shadow: bóng tím đậm
     * lệch xuống (mặc định có, như chữ mockup); o.ax / o.ay neo. Trả node có setString(); node._w() = bề ngang px stage.
     */
    function label(str, size, o) {
        o = o || {};
        var c = o.color || TEXT;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);                  // JSB chỉ truyền độ mờ qua node bật cascade (anh 24/11 "text hiện trước GUI / số, chữ sound music còn đọng lại khi popup đóng")
        function make() {
            var l = new cc.LabelTTF(String(str), FONT, Math.round(size * Q));
            l.setScale(1 / Q);
            l.setAnchorPoint(0.5, 0.5);
            return l;
        }
        var main = make();
        main.setColor(cc.color(c[0], c[1], c[2]));
        var back = null;
        if (o.shadow !== false) {
            var sh = o.shadow || [0, -Math.max(1.5, size * 0.06), 150];
            back = make();
            back.setColor(cc.color(36, 10, 58));
            back.setOpacity(sh[2]);
            back.setPosition(sh[0], sh[1]);
            node.addChild(back, 0);
        }
        node.addChild(main, 1);
        node._main = main;
        node.setString = function (s) {
            main.setString(String(s));
            if (back) back.setString(String(s));
        };
        node.setTextColor = function (col) { main.setColor(cc.color(col[0], col[1], col[2])); };
        node._w = function () { return main.getContentSize().width / Q; };
        return node;
    }

    /**
     * Nhãn đặt theo bảng chữ đo trên mockup (BPLayout.text[key]): tâm glyph trùng tâm chữ mockup (bù lệch tâm glyph so
     * với hộp nhãn dx / dy). Trả nhãn đã đặt vị trí trong hệ toạ độ của parent ứng với (x, y) cho sẵn.
     */
    function mockLabel(key, str, x, y, o) {
        var T = BPLayout.text[key];
        var l = label(str, T.size, o);
        l.setPosition(x + T.dx, y + T.dy);
        return l;
    }

    return {
        ROOT: ROOT, FONT: FONT, TEXT: TEXT,
        preload: preload, unload: unload, has: has, sprite: sprite, frame: frame, image: image, size: size, shopImg: shopImg,
        setStageScale: setStageScale, safeTop: safeTop, label: label, mockLabel: mockLabel, setSkin: setSkin, clearSkin: clearSkin, useShop: useShop,
        Q: function () { return Q; }
    };
})();
