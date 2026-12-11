// FILE: src/jsGames/SkewerSort/SSArt.js
/**
 * SSArt — đồ hoạ Skewer Sort: hai trang atlas (ss_atlas: món, UI, icon, khay / ô đặc biệt, hiệu ứng sáng fx_*;
 * ss_chars: chủ sạp, khách, lớp mặt quầy) + nền bàn chơi ss_bg.webp + dải sạp / thanh vật phẩm / chân quầy cắt từ
 * mockup + nền sảnh ss_lobby.webp + font. Hai theme (THEMES): Halloween (Hazel, tools/ss_art.py) và Noel (Holly,
 * tools/ss_art_noel.py, anh duyệt mockup 28/10) — cùng tên frame, khác thư mục, chọn bằng setTheme. Theme mở theo lịch
 * (seasonTheme: 1/2 – 15/11 Halloween, còn lại Noel), cheat ở gói test ép được một theme (themeFor + ss_profile.theme).
 *
 * Toạ độ: mọi lớp dựng trong một node "stage" scale K = winW / 1080, cao HH = winH / K (máy dài thì HH > 1920).
 * Kích thước trong file này đều là px của khung 1080 ngang.
 *
 * Bài học JSB của repo áp vào đây:
 *  - addSpriteFrames truyền đủ plist + png; atlas đổi qua CDN thì phải gỡ frame + texture cũ trước (MHArt.preload).
 *  - Scale9Sprite dựng MỘT lần với cỡ cố định, không đổi cỡ mỗi khung (dựng lại mảnh mỗi khung -> SIGSEGV).
 *  - setColor trên Scale9Sprite không tin được: khung màu nào thì vẽ sẵn màu đó trong atlas.
 *  - Nhãn chữ cao quá ~300 px tràn trang font atlas -> dựng nhỏ rồi scale node.
 */
var SSArt = (function () {
    var ROOT = 'res/SkewerSort/';
    /**
     * Hai theme cùng bộ tên frame / tên file, khác thư mục (Halloween: tools/ss_art.py -> res/SkewerSort; Noel:
     * tools/ss_art_noel.py -> res/SkewerSort/noel). L = toạ độ đo trên mockup của theme (1024 x 1536, gốc trên-trái;
     * game đổi ra stage bằng x * MK, HH - y * MK) trừ skirt / barTop là px stage:
     *   pause / level / tier / clock / time / ice / goal: tâm nút / chữ trên biển HUD; fitW: bề ngang tối đa chữ LEVEL;
     *   fill: [x đầu, x cuối, y] ruột thanh tiến độ; counter: mép trên mặt quầy (khách khuất sau); cut: đáy dải sạp
     *   ss_top.webp (lớp band_front neo đáy ở đây); skirt: chân quầy neo mép trên ở HH - skirt; face: tầm mặt khách;
     *   pbar: y thanh giây khách; seat1 / seat2: x tâm khách (px stage) 1 ghế / 2 ghế; av: cỡ tượng 1 ghế / 2 ghế;
     *   bub: [trái, phải] khoảng ngang của cụm bong bóng (px stage); next: [x, y1, y2, y3] 3 ô bảng NEXT; bar: [x1..x4,
     *   y] tâm 4 ô vật phẩm; barTop: mép trên thanh vật phẩm (px stage, đáy vùng bàn); host: chỗ vui / buồn của chủ sạp
     *   (vạc / ca cacao); fizz: [x, y, r, g, b, cỡ, (rải ngang, bay tối thiểu, bay thêm, lệch ngang)] bọt / hơi bốc lên
     *   từ đó; hostArc: [độ, độ] cung sao bắn khi chủ sạp vui (bỏ trống = tròn); lamps + lampColor: đèn chập chờn.
     *   Noel (anh 30/10 "để cô bé rõ mặt, ánh sáng bay che mất mặt"): hơi cacao bốc ở mép phải ca, bay thấp, sao vui
     *   chỉ bắn ngang / xuống — không bay qua mặt Holly.
     * snow: tuyết rơi khắp màn (anh 28/10 "thêm tuyết rơi nhẹ trên màn hình"); embers: đom đóm / tàn lửa trên bàn.
     * ui: giao diện gỗ theo 4 mẫu anh chọn 31/10 (tools/ss_ui_art.py -> trang ss_ui + khung ss_lv_panel / ss_pz_panel):
     *   lv / pz = khung bảng chọn màn / PAUSED: img = cỡ ảnh, ox / oy = góc dưới-trái KHUNG trong ảnh (bánh / dơi thò
     *   ra ngoài), title = tâm chữ tiêu đề tính từ góc đó; wb = ván gỗ của nút: paint = mặt sơn [trái, dưới, phải, trên]
     *   theo tỉ lệ ảnh (game đặt cỡ nút theo mặt sơn như mẫu), cap = bề ngang đầu ván giữ nguyên khi kéo; tileAy = tâm
     *   thân ô (đã qua / đang tới / khoá) theo tỉ lệ cao ảnh; roundIcon = cỡ icon nút tròn gỗ / cỡ nút; color = màu ván
     *   cho từng màu gọi trong code (alt = nút LEVELS ở sảnh, toggle = SOUND / MUSIC đang bật).
     */
    var THEMES = {
        halloween: {
            dir: ROOT, title: ROOT + 'fonts/Creepster-Regular.ttf', snow: false, embers: true, sky: [1, 4, 23], logoTop: 70,
            // giao diện gỗ (anh chọn 31/10: bảng chọn màn mẫu 1, nút / PAUSED mẫu 2) — số do tools/ss_ui_art.py in ra
            ui: { lv: { img: [922, 1293], ox: 0.9, oy: 0.9, title: [460, 1154] },
                  pz: { img: [730, 958], ox: 0, oy: 0, title: [365, 767] },
                  wb: { paint: [0.0299, 0.08, 0.9677, 0.975], cap: 134 }, tileAy: [0.432, 0.426, 0.429], roundIcon: 0.55,
                  color: { green: 'green', orange: 'orange', purple: 'purple', alt: 'purple', toggle: 'purple',
                           gray: 'gray' } },
            L: { pause: [166, 107], level: [318, 92], tier: [318, 136], fitW: 186, clock: [486, 107], time: [604, 110],
                 ice: [526, 70], goal: [852, 90], fill: [724, 913, 140], counter: 551, cut: 606, skirt: 619, face: 380,
                 pbar: 568, seat1: 775, seat2: [615, 810], av: [246, 210], bub: [372, 902], next: [918, 392, 473, 558],
                 bar: [177, 402, 626, 846, 1421], barTop: 236, host: [297, 500], fizz: [297, 512, 140, 255, 90, 0.12],
                 lamps: [[154, 285], [302, 305], [358, 299], [411, 287], [473, 283], [525, 295], [604, 303], [660, 291],
                         [803, 283]], lampColor: [255, 150, 40] }
        },
        noel: {
            dir: ROOT + 'noel/', title: ROOT + 'fonts/MountainsofChristmas-Bold.ttf', snow: true, embers: false,
            sky: [4, 19, 48], logoTop: 40,
            // giao diện gỗ (anh chọn 31/10: bảng chọn màn mẫu B, nút / PAUSED mẫu 3 biển gỗ phủ tuyết)
            ui: { lv: { img: [999, 1474], ox: 32.1, oy: 1, title: [490, 1324] },
                  pz: { img: [805, 915], ox: 0, oy: 0, title: [399.4, 826] },
                  wb: { paint: [0.0159, 0.1143, 0.9832, 0.8048], cap: 161 }, tileAy: [0.474, 0.474, 0.497], roundIcon: 0.48,
                  color: { green: 'green', orange: 'red', purple: 'gold', alt: 'red', toggle: 'brown', gray: 'gray' } },
            // khung popup ghép mảnh (panel) — số đo do tools/ss_art_noel.py in ra, chạy lại tool thì chép lại dòng này
            pn: { b: 58, tl: [311, 296, 56, 101], tr: [402, 284, 57, 101], bl: [96, 181, 0, 0], br: [120, 88, 0, 0],
                  rib: [92, 117] },
            L: { pause: [180, 91], level: [321, 80], tier: [321, 118], fitW: 170, clock: [478, 94], time: [585, 97],
                 ice: [525, 58], goal: [815, 80], fill: [735, 880, 119], counter: 554, cut: 618, skirt: 612, face: 405,
                 pbar: 536, seat1: 770, seat2: [650, 818], av: [262, 205], bub: [372, 902], next: [917, 396, 457, 519],
                 bar: [182, 404, 623, 842, 1403], barTop: 240, host: [343, 500], hostArc: [160, 380],
                 fizz: [380, 484, 255, 255, 255, 0.12, 16, 34, 22, 12],
                 lamps: [[155, 261], [256, 248], [342, 259], [427, 257], [508, 268], [588, 259], [686, 253], [770, 250],
                         [871, 261]], lampColor: [255, 214, 120] }
        }
    };
    var THEME = 'noel', T = THEMES.noel, DIR, PAGES, BG, LOBBY, TOP, BAR, SKIRT, TITLE, LVP, PZP;
    var LOBBY_EXT = 400;            // trời nối thêm trên đầu ảnh sảnh (tools/ss_art.py LOBBY_EXT)
    var LOBBY_FLOOR = 300;          // nền nối thêm dưới đáy ảnh sảnh (tools/ss_art.py LOBBY_FLOOR)
    var FONT = ROOT + 'fonts/LilitaOne-Regular.ttf';
    var CAP = 240;
    var _ready = false, _missing = {};

    function paths() {
        DIR = T.dir;
        PAGES = [DIR + 'ss_atlas', DIR + 'ss_chars', DIR + 'ss_ui'];      // ss_ui: giao diện gỗ (tools/ss_ui_art.py)
        BG = DIR + 'ss_bg.webp';                                 // nền ảnh: WebP (31/10 tối ưu, JPEG cũ nặng hơn ~40 %)
        LOBBY = DIR + 'ss_lobby.webp';
        TOP = DIR + 'ss_top.webp';                               // dải sạp trên + thanh vật phẩm, cắt thẳng từ mockup
        BAR = DIR + 'ss_bar.webp';
        SKIRT = DIR + 'ss_skirt.webp';                           // chân quầy dưới dải sạp (stall_skirt)
        LVP = T.ui ? DIR + 'ss_lv_panel.webp' : null;            // khung bảng chọn màn
        PZP = T.ui ? DIR + 'ss_pz_panel.webp' : null;            // khung PAUSED
        TITLE = T.title;
        api.DIR = DIR; api.TOP = TOP; api.BAR = BAR; api.SKIRT = SKIRT; api.TITLE = TITLE;
        api.theme = THEME; api.T = T; api.L = T.L;
    }

    /**
     * Đổi theme: gỡ frame + texture theme đang nạp TRƯỚC (cùng tên frame — SpriteFrameCache bỏ qua frame trùng tên nên
     * không gỡ là theme mới vẫn hiện hình cũ), đổi đường dẫn + chữ (SSText.applyTheme), lần preload sau nạp theme mới.
     */
    function setTheme(name) {
        if (!THEMES[name]) name = 'noel';
        if (_ready && name !== THEME) unload();
        THEME = name;
        T = THEMES[name];
        paths();
        if (typeof SSText !== 'undefined' && SSText.applyTheme) SSText.applyTheme(name);
    }

    /** Theme theo lịch (anh 28/10): 1/2 – 15/11 Halloween, còn lại (16/11 – 31/1) Noel. d mặc định = ngày giờ của máy. */
    function seasonTheme(d) {
        d = d || new Date();
        var m = d.getMonth() + 1, day = d.getDate();
        return m >= 2 && (m < 11 || (m === 11 && day <= 15)) ? 'halloween' : 'noel';
    }

    /** Theme sẽ mở với lựa chọn trong hồ sơ: 'halloween' / 'noel' = cheat ép cứng, còn lại ('auto') = theo lịch. */
    function themeFor(pick, d) { return THEMES[pick] ? pick : seasonTheme(d); }
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : (typeof cc !== 'undefined' && cc.Scale9Sprite) ? cc.Scale9Sprite : null;

    // 9-slice: [trái, phải, trên, dưới] px của frame
    var INSET = {
        ui_panel: [52, 52, 52, 52], ui_panel_dark: [32, 32, 32, 32],
        ui_btn_orange: [56, 56, 50, 58], ui_btn_green: [56, 56, 50, 58], ui_btn_purple: [56, 56, 50, 58],
        ui_btn_gray: [56, 56, 50, 58], ui_bar_bg: [20, 20, 16, 16]
    };

    function preload() {
        if (_ready) return;
        for (var i = 0; i < PAGES.length; i++) {
            // atlas + chân quầy là WebP lossy q92 (30/10 tối ưu dung lượng: 12,7 MB PNG -> 3,5 MB); engine giải WebP ra
            // alpha nhân sẵn y như PNG nên blend không đổi
            var pl = PAGES[i] + '.plist', png = PAGES[i] + '.webp';
            if (cc.textureCache.getTextureForKey(png)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
                cc.textureCache.removeTextureForKey(png);
            }
            cc.textureCache.addImage(png);
            cc.spriteFrameCache.addSpriteFrames(pl, png);
        }
        [BG, LOBBY, TOP, BAR, SKIRT, LVP, PZP].forEach(function (k) {
            if (k && cc.textureCache.getTextureForKey(k)) cc.textureCache.removeTextureForKey(k);
        });
        _ready = true;
    }

    function unload() {
        try {
            for (var i = 0; i < PAGES.length; i++) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PAGES[i] + '.plist');
                cc.textureCache.removeTextureForKey(PAGES[i] + '.webp');
            }
            [BG, LOBBY, TOP, BAR, SKIRT, LVP, PZP].forEach(function (k) { if (k) cc.textureCache.removeTextureForKey(k); });
        } catch (e) { cc.log('SSArt.unload: ' + e); }
        _ready = false;
    }

    function has(name) { return !!cc.spriteFrameCache.getSpriteFrame(name); }

    function sprite(name) {
        if (!has(name)) {
            if (!_missing[name]) { _missing[name] = 1; cc.log('SSArt: thieu frame ' + name); }
            return new cc.Sprite();
        }
        return new cc.Sprite('#' + name);
    }

    function item(x) { return sprite('item_' + (x < 10 ? '0' : '') + x); }

    /**
     * Hiệu ứng sáng (fx_star, fx_glow, fx_ring, fx_rays, fx_glitter, fx_smoke, fx_ember, fx_swirl, fx_flash). Mặc định
     * cộng sáng ONE, ONE (texture PNG native đã nhân alpha trước nên opacity vẫn làm mờ được); add === false = blend thường
     * (khói). Đặt blend SAU khi có frame — setSpriteFrame sang trang atlas khác là blend về mặc định.
     */
    function fx(name, add) {
        var sp = sprite(name);
        if (add !== false && sp.setBlendFunc) sp.setBlendFunc(cc.ONE, cc.ONE);
        return sp;
    }
    function itemFrame(x) { return cc.spriteFrameCache.getSpriteFrame('item_' + (x < 10 ? '0' : '') + x); }

    /** Khung 9-slice cỡ w x h (dựng một lần). */
    function s9(name, w, h) {
        var ins = INSET[name] || [20, 20, 20, 20];
        if (!_S9 || !has(name)) {
            var sp = sprite(name);
            var cs = sp.getContentSize();
            if (cs.width) sp.setScale(w / cs.width, h / cs.height);
            return sp;
        }
        var f = cc.spriteFrameCache.getSpriteFrame(name), r = f.getOriginalSize();
        var n = new _S9(name);
        if (n.setCapInsets) n.setCapInsets(cc.rect(ins[0], ins[2], Math.max(1, r.width - ins[0] - ins[1]),
                                                     Math.max(1, r.height - ins[2] - ins[3])));
        n.setContentSize(cc.size(w, h));
        return n;
    }

    /**
     * Khung popup. Theme có T.pn (Noel — anh 30/10 chọn mẫu 2: nền kem, viền gậy kẹo, bánh gừng + bánh sao, băng rôn
     * xanh) ghép mảnh vì viền sọc chéo kéo giãn kiểu 9-slice là méo sọc: mỗi cạnh lặp đoạn pn_t / pn_b / pn_l / pn_r
     * (đúng một chu kỳ sọc, co giãn nhẹ cho vừa số đoạn nguyên), 4 góc pn_tl / pn_tr (có bánh, thò ra ngoài viền) /
     * pn_bl / pn_br, ruột kem pn_c. ribW > 0: thêm băng rôn tiêu đề rộng ribW vắt ngang mép trên — nằm TRÊN sọc của mảnh
     * góc (mảnh góc nguyên khối nằm trên thì sọc kẹo cắt vuông mép băng rôn) và DƯỚI hai bánh (pn_tl_d / pn_tr_d vẽ lại
     * riêng bánh + lá); node.rib = { y: tâm dòng chữ, w: bề ngang chữ tối đa, h: cao dải xanh }. Theme không có pn
     * (Halloween) -> 9-slice ui_panel như cũ, node.rib = null. Dựng MỘT lần, không đổi cỡ.
     */
    /**
     * Khung riêng của theme (T.ui): kind 'lv' = bảng chọn màn, 'pz' = PAUSED — ảnh dựng sẵn đúng cỡ game, neo góc dưới-trái
     * KHUNG vào (0, 0) của node w x h. node.plaque = { x, y } tâm chữ tiêu đề (biển gỗ / băng rôn). Theme không có -> null.
     */
    function uiPanel(kind, w, h) {
        var U = T.ui && T.ui[kind], file = kind === 'lv' ? LVP : PZP;
        if (!U || !file) return null;
        var node = new cc.Node();
        node.setContentSize(cc.size(w, h));
        node.setAnchorPoint(0.5, 0.5);
        var bg = new cc.Sprite(file), bs = bg.getContentSize();
        var kx = bs.width ? U.img[0] / bs.width : 1, ky = bs.height ? U.img[1] / bs.height : 1;
        bg.setScale(kx, ky);
        bg.setAnchorPoint(U.ox / U.img[0], U.oy / U.img[1]);
        bg.setPosition(0, 0);
        node.addChild(bg, 0);
        node.plaque = { x: U.title[0], y: U.title[1], w: 300 };
        return node;
    }
    function levelPanel(w, h) { return uiPanel('lv', w, h); }
    function pausePanel(w, h) { return uiPanel('pz', w, h); }

    /**
     * Chữ ghép từ các frame dựng sẵn (chữ / số Lilita One đúng màu viền của mẫu), xếp ngang, tâm ở (0, 0), scale 1.
     * names: tên frame, ' ' = khoảng trống; ov = px chồng giữa hai frame (viền chữ khít như chữ thường). node._w = bề ngang.
     */
    function frameText(names, ov, space) {
        var node = new cc.Node(), parts = [], tot = 0, i;
        for (i = 0; i < names.length; i++) {
            if (names[i] === ' ') { parts.push(null); tot += space || 24; continue; }
            var sp = sprite(names[i]);
            parts.push(sp);
            tot += sp.getContentSize().width;
        }
        tot -= (ov || 0) * Math.max(0, names.length - 1);
        var x = -tot / 2;
        for (i = 0; i < parts.length; i++) {
            if (!parts[i]) { x += (space || 24) - (ov || 0); continue; }
            var wi = parts[i].getContentSize().width;
            parts[i].setPosition(x + wi / 2, 0);
            node.addChild(parts[i]);
            x += wi - (ov || 0);
        }
        node._w = tot;
        return node;
    }

    /** Có bộ nút gỗ của theme (T.ui + frame ván) không. */
    function wood() { return !!(T.ui && has('wb_green')); }

    // icon trắng của bộ nút gỗ thay cho icon cũ cùng nghĩa
    var WICON = { gl_play: 'wi_play', ic_retry: 'wi_retry', ic_home: 'wi_home', gl_list: 'wi_list', ic_sound: 'wi_sound',
                  ic_mute: 'wi_mute', ic_music: 'wi_music', gl_back: 'wi_back' };
    function iconName(name) { return wood() && WICON[name] && has(WICON[name]) ? WICON[name] : name; }

    /**
     * Ván gỗ của nút: mặt sơn đúng w x h (như mẫu đo theo mặt sơn), đầu ván (đinh / mép bo) giữ nguyên tỉ lệ, chỉ kéo
     * phần giữa (Scale9 dựng ở cỡ ảnh gốc rồi scale đều). Trả node đặt sẵn sao cho mặt sơn nằm giữa (w/2, h/2).
     */
    function plank(color, w, h) {
        var U = T.ui, name = 'wb_' + ((U.color && U.color[color]) || color);
        if (!has(name)) name = 'wb_green';
        var f = cc.spriteFrameCache.getSpriteFrame(name), r = f.getOriginalSize(), P = U.wb.paint;
        var k = h / ((P[3] - P[1]) * r.height);                      // scale đều theo bề cao mặt sơn
        var srcW = (w / k) + (P[0] + 1 - P[2]) * r.width;             // bề ngang ảnh (px gốc) cho mặt sơn rộng w
        INSET[name] = [U.wb.cap, U.wb.cap, 1, 1];
        var bg = s9(name, Math.max(srcW, 2 * U.wb.cap + 2), r.height);
        bg.setScale(k);
        bg.setAnchorPoint(0.5, 0.5);
        var full = { w: srcW * k, h: r.height * k };
        // tâm mặt sơn lệch so với tâm ván (tuyết / mép dưới dày) -> dời ván cho mặt sơn vào giữa
        var pcx = (P[0] * r.width * k + (full.w - (1 - P[2]) * r.width * k)) / 2, pcy = (P[1] + P[3]) / 2 * full.h;
        bg.setPosition(w / 2 + (full.w / 2 - pcx), h / 2 + (full.h / 2 - pcy));
        return bg;
    }

    function panel(w, h, ribW, ro) {
        var P = T.pn;
        if (!P || !has('pn_t')) {
            var old = s9('ui_panel', w, h);
            old.rib = null;
            return old;
        }
        var node = new cc.Node();
        node.setContentSize(cc.size(w, h));
        node.setAnchorPoint(0.5, 0.5);
        var B = P.b, tl = P.tl, tr = P.tr, bl = P.bl, br = P.br;
        var c = sprite('pn_c');
        c.setScale((w - 2 * B + 4) / 8, (h - 2 * B + 4) / 8);
        c.setPosition(w / 2, h / 2);
        node.addChild(c, 0);
        edgeRun(node, 'pn_t', tl[0] - tl[2], w - tr[0] + tr[2], h, true, 1);
        edgeRun(node, 'pn_b', bl[0] - bl[2], w - br[0] + br[2], 0, true, 0);
        edgeRun(node, 'pn_l', bl[1] - bl[3], h - tl[1] + tl[3], 0, false, 0);
        edgeRun(node, 'pn_r', br[1] - br[3], h - tr[1] + tr[3], w, false, 1);
        [['pn_tl', 0, 1, -tl[2], h + tl[3]], ['pn_tr', 1, 1, w + tr[2], h + tr[3]],
         ['pn_bl', 0, 0, -bl[2], -bl[3]], ['pn_br', 1, 0, w + br[2], -br[3]]].forEach(function (q) {
            var sp = sprite(q[0]);
            sp.setAnchorPoint(q[1], q[2]);
            sp.setPosition(q[3], q[4]);
            node.addChild(sp, 1);
        });
        node.rib = null;
        if (ribW > 0 && has('pn_rib')) {
            var rb = sprite('pn_rib'), rs = rb.getContentSize(), k = ribW / rs.width;
            rb.setScale(k);
            rb.setAnchorPoint(0.5, 1 - P.rib[0] / rs.height);       // neo ở tâm dòng chữ (thấp hơn tâm dải giữa ~17 px ảnh)
            // dải xanh phủ kín viền trên, lấn vào ruột kem một chút; ro = { x, y } đặt băng rôn chỗ khác (bảng chọn màn)
            var ry = ro && ro.y !== undefined ? ro.y : h - 31, rx = ro && ro.x !== undefined ? ro.x : w / 2;
            rb.setPosition(rx, ry);
            node.addChild(rb, 2);
            // bánh gừng / bánh sao (pn_tl_d / pn_tr_d: chỉ bánh + lá, cắt khỏi sọc) đè lên hai đầu băng rôn
            [['pn_tl_d', 0, -tl[2]], ['pn_tr_d', 1, w + tr[2]]].forEach(function (q) {
                var d = sprite(q[0]);
                d.setAnchorPoint(q[1], 1);
                d.setPosition(q[2], q[0] === 'pn_tl_d' ? h + tl[3] : h + tr[3]);
                node.addChild(d, 3);
            });
            // chữ trải tối đa 20-80 % băng rôn (dải cong: ngoài khoảng đó chữ thẳng chạm viền vàng) và lọt khe giữa hai
            // bánh (bánh gừng thò vào ~205 px từ mép trái, bánh sao ~165 px từ mép phải)
            node.rib = { x: rx, y: ry, w: Math.min(ribW * 0.6, w - 2 * 215), h: P.rib[1] * k };
        }
        return node;
    }

    /** Lặp đoạn viền name từ a tới b (ngang: theo x ở y = at; dọc: theo y ở x = at), side = neo phía mép ngoài. */
    function edgeRun(node, name, a, b, at, horiz, side) {
        var r = cc.spriteFrameCache.getSpriteFrame(name).getOriginalSize();
        var ln = horiz ? r.width : r.height, k = Math.max(1, Math.round((b - a) / ln)), s = (b - a) / (k * ln);
        for (var i = 0; i < k; i++) {
            var sp = sprite(name);
            if (horiz) {
                sp.setAnchorPoint(0, side);
                sp.setPosition(a + i * ln * s, at);
                sp.setScale(s + 1 / ln, 1);                              // chồng 1 px, khỏi hở chỉ giữa hai đoạn
            } else {
                sp.setAnchorPoint(side, 0);
                sp.setPosition(at, a + i * ln * s);
                sp.setScale(1, s + 1 / ln);
            }
            node.addChild(sp, 1);
        }
    }

    /**
     * Vùng an toàn trên theo đơn vị stage (rộng 1080), HH = cao cả màn theo stage (= winSize.height / K). iOS dọc (08/12):
     * Dynamic Island / tai thỏ lấy từ GameUtils.safeTopDesign() (đơn vị cc.winSize; portal cũ chưa có hàm -> 0) đổi sang
     * stage x HH / winSize.height. Android / màn ngang = 0 (giữ nguyên bố cục cũ từng pixel). SSArt._safeTop (harness) ép giá trị.
     */
    function safeTop(HH) {
        if (typeof SSArt !== 'undefined' && SSArt._safeTop !== undefined) return SSArt._safeTop;
        var d = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        return d > 0 ? Math.round(d * HH / cc.winSize.height) : 0;
    }

    /** Nền bàn chơi (phố Hollow Lane đêm, ảnh 1024 x 1536) phủ kín stage, phóng theo bề nào thiếu. */
    function background(HH) {
        var sp = new cc.Sprite(BG);
        var cs = sp.getContentSize();
        var s = Math.max(1080 / (cs.width || 1024), HH / (cs.height || 1536));
        sp.setScale(s);
        sp.setPosition(540, HH / 2);
        return sp;
    }

    /**
     * Nền sảnh: ảnh AI đã có logo + sạp Hazel + khách, phóng theo bề ngang (không cắt mất bảng thực đơn hay khách hai
     * bên). Ảnh có đường lát đá nối thêm dưới đáy (LOBBY_FLOOR): cảnh chính được ĐẨY LÊN node.lift để nút PLAY / LEVELS
     * không đè dàn khách và trên đầu bớt trống (anh 27/10) — đẩy tối đa hết phần đường nối, nhưng chừa mép trên logo
     * >= 150 dưới đỉnh màn (nút back / xu). Máy dài hơn ảnh thì phần trên tô màu trời. Trả node; node.imgH = cao ảnh trong
     * stage (tính từ đáy cảnh chính), node.lift = đáy cảnh chính. ST (tuỳ chọn, iOS tai thỏ = safeTop): nút back / xu hạ ST
     * nên mép trên logo chừa 150 dưới HH - ST; trời vẫn tô kín tới HH.
     */
    function lobbyBackground(HH, ST) {
        var node = new cc.Node();
        var sp = new cc.Sprite(LOBBY);
        var cs = sp.getContentSize(), s = 1080 / (cs.width || 1024), fl = LOBBY_FLOOR * s;
        var h = (cs.height || 2236) * s - fl;               // cao từ đáy cảnh chính tới đỉnh trời
        var logoTop = h - LOBBY_EXT * s - T.logoTop * s;     // mép trên logo (cả que xiên) trong ảnh gốc
        var lift = Math.max(0, Math.min(fl, HH - (ST || 0) - 150 - logoTop));
        sp.setAnchorPoint(0.5, 0);
        sp.setScale(s);
        sp.setPosition(540, lift - fl);
        node.addChild(sp, 1);
        if (HH > lift + h - 2) {
            var sky = sprite('ui_white');
            sky.setAnchorPoint(0.5, 0);
            sky.setScale(1090 / 8, (HH - lift - h + 8) / 8);
            sky.setPosition(540, lift + h - 4);
            sky.setColor(cc.color(T.sky[0], T.sky[1], T.sky[2]));      // đúng màu hàng trên cùng của ss_lobby.webp
            node.addChild(sky, 0);
        }
        node.imgH = h;
        node.lift = lift;
        node.ext = LOBBY_EXT * s;
        return node;
    }

    /**
     * Nhãn chữ. o = { font: 'title' | (mặc định Lilita), color: [r,g,b], shadow: true | [dx, dy, alpha], w: bề rộng
     * xuống dòng, align: 'left' | 'center' | 'right', ax, ay: neo }.
     */
    function label(str, size, o) {
        o = o || {};
        var font = o.font === 'title' ? TITLE : FONT;
        var built = Math.min(size, CAP), k = size / built;
        var hal = o.align === 'left' ? cc.TEXT_ALIGNMENT_LEFT : o.align === 'right' ? cc.TEXT_ALIGNMENT_RIGHT
                : cc.TEXT_ALIGNMENT_CENTER;
        function make() {
            var l = o.w ? new cc.LabelTTF(String(str), font, built, cc.size(o.w / k, 0), hal)
                        : new cc.LabelTTF(String(str), font, built);
            return l;
        }
        var main = make();
        var c = o.color || [255, 255, 255];
        main.setColor(cc.color(c[0], c[1], c[2]));
        var node = main;
        if (o.shadow) {
            var sh = o.shadow === true ? [0, -4, 140] : o.shadow;
            node = new cc.Node();
            var back = make();
            back.setColor(cc.color(20, 6, 34));
            back.setOpacity(sh[2]);
            back.setPosition(sh[0] / k, sh[1] / k);
            node.addChild(back, 0);
            node.addChild(main, 1);
            node._main = main;
            node._back = back;
            node.setContentSize(main.getContentSize());
            back.setAnchorPoint(0, 0);
            main.setAnchorPoint(0, 0);
            node.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
            node.setString = function (s) {
                main.setString(String(s)); back.setString(String(s)); node.setContentSize(main.getContentSize());
            };
        } else {
            node.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
        }
        if (k !== 1) node.setScale(k);
        return node;
    }

    /** Đổi chữ của nhãn (có bóng hay không đều được). */
    function setText(l, s) {
        if (!l) return;
        if (l._lastText === s) return;
        l._lastText = s;
        l.setString(String(s));
    }

    function tint(node, c) { node.setColor(cc.color(c[0], c[1], c[2])); }

    /**
     * Nút bấm: khung 9-slice màu + nhãn / icon. Trả node có .setEnabled(b), .setText(s); cb(node) khi nhả tay trong nút.
     * Bắt chạm bằng listener riêng của nút (ưu tiên theo cây node: popup nằm trên thì nhận trước).
     * opt.wood: ván gỗ của theme (plank, mẫu anh chọn 31/10) thay khung bóng — w x h là MẶT SƠN; opt.textFrames = chữ
     * dựng sẵn (frameText), opt.gap = khe icon - chữ, opt.iconH = cao ảnh icon (thay iconSize = cạnh dài; mẫu đo icon
     * theo bề cao), opt.iconX / opt.textX = tâm icon / chữ cố định so với tâm nút (PAUSED mẫu: icon một cột bên trái, chữ
     * căn giữa phần còn lại) thay cho cụm icon + chữ căn giữa, opt.dy = dời cả hai theo dọc. Nút gỗ có
     * .setFrames(names, color) / .setIcon(name) (bật - tắt).
     */
    function button(color, w, h, text, size, cb, opt) {
        opt = opt || {};
        var node = new cc.Node();
        node.setContentSize(cc.size(w, h));
        node.setAnchorPoint(0.5, 0.5);
        var isWood = !!opt.wood && wood();
        var bg = isWood ? plank(color, w, h) : s9('ui_btn_' + color, w, h);
        if (!isWood) bg.setPosition(w / 2, h / 2);
        node.addChild(bg, 0);
        var lab = null, icon = null;
        if (opt.icon) {
            icon = sprite(isWood ? iconName(opt.icon) : opt.icon);
            var is = opt.iconSize || h * 0.6, ics = icon.getContentSize();
            icon.setScale(isWood && opt.iconH ? opt.iconH / Math.max(1, ics.height)
                                              : is / Math.max(1, Math.max(ics.width, ics.height)));
            node.addChild(icon, 1);
        }
        // opt.textFrames: chữ dựng sẵn (frameText) thay nhãn LabelTTF — nút PAUSED / sảnh theo mẫu gỗ
        if (opt.textFrames && isWood) {
            lab = frameText(opt.textFrames, opt.ov || 0, opt.space);
            node.addChild(lab, 2);
        } else if (text) {
            lab = label(text, size || 56, { shadow: [0, -4, 120] });
            node.addChild(lab, 2);
        }
        // icon trái + chữ, hoặc một trong hai ở giữa
        function layout() {
            var cy = h / 2 + (isWood ? (opt.dy || 0) : 4);
            if (icon && lab && isWood && opt.iconX !== undefined) {
                icon.setPosition(w / 2 + opt.iconX, cy);
                lab.setPosition(w / 2 + opt.textX, cy);
            } else if (icon && lab) {
                var lw = lab._w !== undefined ? lab._w : lab.getContentSize().width * lab.getScale();
                var iw = isWood ? icon.getContentSize().width * icon.getScale() : (opt.iconSize || h * 0.6);
                var gap = opt.gap || 14;
                var x0 = w / 2 - (lw + iw + gap) / 2;
                icon.setPosition(x0 + iw / 2, cy);
                lab.setPosition(x0 + iw + gap + lw / 2, cy);
            } else if (icon) icon.setPosition(w / 2, cy);
            else if (lab) lab.setPosition(w / 2, cy);
        }
        layout();
        node._enabled = true;
        node._icon = icon;
        node._bg = bg;
        node._label = lab;
        node.setEnabled = function (b) {
            node._enabled = !!b;
            node.setCascadeOpacityEnabled(true);
            node.setOpacity(b ? 255 : 150);
        };
        node.setText = function (s) { if (lab && !lab._w) setText(lab, s); };
        // đổi chữ dựng sẵn + màu ván (SOUND / MUSIC bật - tắt): dựng lại nhãn (+ ván), xếp lại icon + chữ giữa nút
        node.setFrames = function (names, col) {
            if (!isWood || !lab || lab._w === undefined) return;
            lab.removeFromParent(true);
            lab = frameText(names, opt.ov || 0, opt.space);
            node.addChild(lab, 2);
            node._label = lab;
            layout();
            if (col) {
                node._bg.removeFromParent(true);
                node._bg = plank(col, w, h);
                node.addChild(node._bg, 0);
            }
        };
        node.setIcon = function (name) {
            var f = icon && cc.spriteFrameCache.getSpriteFrame(isWood ? iconName(name) : name);
            if (f) icon.setSpriteFrame(f);
        };
        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (!node.isVisible() || !node._enabled || !visibleUp(node)) return false;
                var p = node.convertToNodeSpace(t.getLocation());
                if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) return false;
                node.stopActionByTag(77);
                var a = cc.scaleTo(0.06, (node._baseScale || 1) * 0.93);
                a.setTag(77);
                node.runAction(a);
                return true;
            },
            onTouchEnded: function (t) {
                var b = cc.scaleTo(0.08, node._baseScale || 1);
                b.setTag(77);
                node.runAction(b);
                var p = node.convertToNodeSpace(t.getLocation());
                if (p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) return;
                if (typeof SSSound !== 'undefined') SSSound.play('click');
                if (cb) cb(node);
            },
            onTouchCancelled: function () { node.runAction(cc.scaleTo(0.08, node._baseScale || 1)); }
        });
        cc.eventManager.addListener(listener, node);
        return node;
    }

    /** Nút tròn icon (pause / back / âm thanh...). opt.wood: nút tròn gỗ của theme (sảnh, mẫu anh chọn 31/10). */
    function roundButton(glyphOrIcon, size, cb, opt) {
        var node = new cc.Node();
        node.setContentSize(cc.size(size, size));
        node.setAnchorPoint(0.5, 0.5);
        var isWood = !!(opt && opt.wood) && wood() && has('wb_round');
        var bg = sprite(isWood ? 'wb_round' : 'ui_round');
        // nút tròn gỗ (mẫu gỗ anh chọn 31/10): ảnh vừa bề ngang size; Noel có mũ tuyết thò lên trên
        bg.setScale(isWood ? size / Math.max(1, bg.getContentSize().width) : size / 140);
        bg.setPosition(size / 2, size / 2 + (isWood ? (bg.getContentSize().height * bg.getScale() - size) / 2 : 0));
        node.addChild(bg);
        var ic = sprite(isWood ? iconName(glyphOrIcon) : glyphOrIcon);
        var cs = ic.getContentSize();
        ic.setScale(size * (isWood ? T.ui.roundIcon : 0.5) / Math.max(1, Math.max(cs.width, cs.height)));
        ic.setPosition(size / 2, size / 2 + 2);
        node.addChild(ic, 1);
        node._icon = ic;
        node.setIcon = function (name) {
            var f = cc.spriteFrameCache.getSpriteFrame(isWood ? iconName(name) : name);
            if (f) ic.setSpriteFrame(f);
        };
        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (!node.isVisible() || !visibleUp(node)) return false;
                var p = node.convertToNodeSpace(t.getLocation());
                if (p.x < -10 || p.y < -10 || p.x > size + 10 || p.y > size + 10) return false;
                node.runAction(cc.scaleTo(0.06, 0.92));
                return true;
            },
            onTouchEnded: function () {
                node.runAction(cc.scaleTo(0.08, 1));
                if (typeof SSSound !== 'undefined') SSSound.play('click');
                if (cb) cb(node);
            },
            onTouchCancelled: function () { node.runAction(cc.scaleTo(0.08, 1)); }
        });
        cc.eventManager.addListener(listener, node);
        return node;
    }

    /** Nút là một hình có sẵn trong atlas (nút pause cắt từ biển HUD của mockup): nhún khi bấm, vùng chạm tròn size. */
    function imageButton(name, size, cb) {
        var node = new cc.Node();
        node.setContentSize(cc.size(size, size));
        node.setAnchorPoint(0.5, 0.5);
        var sp = sprite(name);
        sp.setPosition(size / 2, size / 2);
        node.addChild(sp);
        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (!node.isVisible() || !visibleUp(node)) return false;
                var p = node.convertToNodeSpace(t.getLocation());
                if (p.x < -10 || p.y < -10 || p.x > size + 10 || p.y > size + 10) return false;
                node.runAction(cc.scaleTo(0.06, 0.9));
                return true;
            },
            onTouchEnded: function () {
                node.runAction(cc.scaleTo(0.08, 1));
                if (typeof SSSound !== 'undefined') SSSound.play('click');
                if (cb) cb(node);
            },
            onTouchCancelled: function () { node.runAction(cc.scaleTo(0.08, 1)); }
        });
        cc.eventManager.addListener(listener, node);
        return node;
    }

    /** Node và mọi cha đều đang hiện (nút trong lớp đã ẩn không được nhận chạm). */
    function visibleUp(n) {
        for (var p = n; p; p = p.getParent()) if (!p.isVisible()) return false;
        return true;
    }

    /** Lớp chặn chạm toàn màn (dưới popup): nuốt mọi chạm, onTap khi chạm vào nền. */
    function blocker(node, onTap) {
        var l = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return node.isVisible() && visibleUp(node); },
            onTouchEnded: function () { if (onTap) onTap(); }
        });
        cc.eventManager.addListener(l, node);
        return l;
    }

    /**
     * Tuyết rơi nhẹ khắp màn (theme Noel — anh 28/10 "thêm tuyết rơi nhẹ trên màn hình"): n bông fx_flake dựng MỘT lần,
     * mỗi bông lặp mãi: đặt lại trên đỉnh ở x ngẫu nhiên, rơi xuống đáy trong 8–13 s, lắc ngang trên node con. Lượt đầu
     * bắt đầu ở độ cao ngẫu nhiên để vừa vào đã có tuyết khắp màn. RepeatForever luôn nằm ngoài cùng.
     */
    function snow(parent, HH, z, n) {
        var layer = new cc.Node();
        parent.addChild(layer, z);
        n = n || 34;
        for (var i = 0; i < n; i++) flake(layer, HH);
        return layer;
    }

    function flake(layer, HH) {
        var holder = new cc.Node(), f = sprite('fx_flake');
        layer.addChild(holder);
        holder.addChild(f);
        var s = 0.14 + Math.random() * 0.22, T = 8 + Math.random() * 5, drift = (Math.random() - 0.5) * 140;
        f.setScale(s);
        f.setOpacity(110 + Math.random() * 120);
        var sw = 10 + Math.random() * 18, st = 1.2 + Math.random() * 1.2;
        f.runAction(cc.repeatForever(cc.sequence(cc.moveBy(st, sw, 0).easing(cc.easeSineInOut()),
                                                 cc.moveBy(st, -sw, 0).easing(cc.easeSineInOut()))));
        var y0 = Math.random() * (HH + 40);
        holder.setPosition(Math.random() * 1080, y0);
        holder.runAction(cc.sequence(cc.moveBy(T * (y0 + 40) / (HH + 80), drift * (y0 + 40) / (HH + 80), -(y0 + 40)),
            cc.callFunc(function () {
                holder.runAction(cc.repeatForever(cc.sequence(
                    cc.callFunc(function () { holder.setPosition(Math.random() * 1080, HH + 40); }),
                    cc.moveBy(T, drift, -(HH + 80)))));
            })));
    }

    /** Thanh tiến độ: nền 9-slice cố định + ruột sprite trắng nhuộm màu, đổi bằng scaleX (không dựng lại gì). */
    function bar(w, h) {
        var node = new cc.Node();
        node.setContentSize(cc.size(w, h));
        node.setAnchorPoint(0.5, 0.5);
        var bg = s9('ui_bar_bg', w, h);
        bg.setPosition(w / 2, h / 2);
        node.addChild(bg);
        var fill = sprite('ui_white');
        fill.setAnchorPoint(0, 0.5);
        var pad = Math.max(4, Math.round(h * 0.18));
        fill.setPosition(pad, h / 2);
        fill.setScale((w - 2 * pad) / 8, (h - 2 * pad) / 8);
        node.addChild(fill, 1);
        node._fill = fill;
        node._fw = (w - 2 * pad) / 8;
        node._last = -1;
        node.setValue = function (v, col) {
            v = Math.max(0, Math.min(1, v));
            if (Math.abs(v - node._last) > 0.002) { fill.setScaleX(node._fw * v); node._last = v; }
            if (col && col !== node._col) { node._col = col; fill.setColor(cc.color(col[0], col[1], col[2])); }
        };
        return node;
    }

    var api = {
        FONT: FONT, THEMES: THEMES, setTheme: setTheme, seasonTheme: seasonTheme, themeFor: themeFor, preload: preload,
        unload: unload, has: has, sprite: sprite, item: item, fx: fx, imageButton: imageButton,
        itemFrame: itemFrame, s9: s9, panel: panel, levelPanel: levelPanel, pausePanel: pausePanel, frameText: frameText,
        wood: wood, safeTop: safeTop, background: background, lobbyBackground: lobbyBackground, label: label,
        setText: setText, tint: tint,
        button: button, roundButton: roundButton, blocker: blocker, bar: bar, visibleUp: visibleUp, snow: snow
    };
    paths();
    return api;
})();
