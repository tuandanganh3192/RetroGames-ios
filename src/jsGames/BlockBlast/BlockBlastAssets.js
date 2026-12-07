/**
 * BlockBlastAssets — nơi DUY NHẤT biết vai trò nào ứng với mảnh art nào.
 *
 * Reskin Pixel arcade (anh duyệt mockup 01/11/2026): toàn bộ art là tờ Codex cắt bằng tools/bb_art.py thành
 *   res/BlockBlast/bb_ui.webp + .plist           khung giao diện dùng chung (logo, nút, thanh thẻ, khay, popup, icon)
 *   res/BlockBlast/bb_blk_<skin>.webp + .plist   8 khối màu + ô trống + khung bàn + ô trắng của từng skin
 *   res/BlockBlast/bb_bg_<skin>.webp             nền trang của từng skin
 * Mọi frame mang tiền tố bb_ (SpriteFrameCache bỏ qua tên đã có: trùng tên với game khác là lấy nhầm mảnh).
 * Cỡ mảnh trong atlas = cỡ mockup x BB_ART_S px / đv, nên sprite đặt scale 1 / BB_ART_S là đúng cỡ mockup.
 *
 * Bàn cờ và mảnh trong khay dựng bằng frame khối của skin đang chọn; bóng mờ / ô báo nổ dùng CHÍNH frame khối màu đó
 * (không tô màu lên ô trắng nữa — skin giấy hay kính tô màu lên ô trắng ra một ô phẳng lạc kiểu). Ô trắng 'white' (suy
 * từ khối vàng của skin, xem tools/bb_art.py derive_white) chỉ còn gánh chớp trắng lúc nổ, mảnh vụn và quầng đặt.
 */

/**
 * bbCol — đổi một ô của BB_PALETTE ([r,g,b] hoặc [r,g,b,a]) thành cc.color.
 *
 * Đây là RANH GIỚI giữa hai thế giới: BlockBlastDefs.js giữ bảng màu ở dạng mảng số vì nó phải chạy được dưới node
 * (bộ mô phỏng cân bằng `eval` thẳng file đó, mà node không có `cc`); từ file này trở đi mới được nói chuyện với cocos.
 */
function bbCol(a) {
    if (!a) return cc.color(255, 255, 255);
    return cc.color(a[0], a[1], a[2], a.length > 3 ? a[3] : 255);
}

/** BB_PALETTE đã đổi sang cc.color, dựng ĐÚNG MỘT LẦN lúc nạp file (không cấp phát cc.color ở chỗ vẽ nóng). */
var BBCol = (function () {
    var out = {}, k;
    for (k in BB_PALETTE) {
        if (BB_PALETTE.hasOwnProperty(k)) out[k] = bbCol(BB_PALETTE[k]);
    }
    return out;
})();

/** Bảng màu chữ / khung. Bộ reskin không nhuộm khung theo skin nữa (khung là mảnh art), nên đây là hằng. */
var BBTheme = {
    text:     BBCol.cream,
    textDim:  BBCol.pBlue,
    textOff:  BBCol.textOff,
    gold:     BBCol.pGold,
    goldSoft: BBCol.goldSoft,
    green:    BBCol.green
};

/** Bảy sắc của sóng xung kích lúc nổ nhiều hàng (số ở BB_RAINBOW_TONE bên Defs). */
var BB_RAINBOW = (function () {
    var out = [];
    for (var i = 0; i < BB_RAINBOW_TONE.length; i++) out.push(bbCol(BB_RAINBOW_TONE[i]));
    return out;
})();

/** Màu ĐẶC của 8 mã màu khối (viền sáng quanh dải sắp nổ, mảnh vụn). */
var BB_BLOCK_RGB = (function () {
    var out = [null];
    for (var i = 1; i < BB_BLOCK_TONE.length; i++) out.push(bbCol(BB_BLOCK_TONE[i]));
    return out;
})();

/** Màu đặc của khối màu i (1..BB_COLORS); ngoài khoảng thì trả về trắng. */
function bbBlockRGB(i) {
    return BB_BLOCK_RGB[Math.round(i)] || BBCol.white;
}

// ══ ATLAS ════════════════════════════════════════════════════════════

var BB_DIR = 'res/BlockBlast/';
var BB_ART_S = 1.8;           // px atlas / đv
var BB_SKIN_IDS = ['pixel', 'paper', 'felt', 'glass'];

/**
 * Cỡ (px atlas) + bề dày viền [trái, trên, phải, dưới] của các mảnh khung Scale9 — in ra bởi tools/bb_art.py, dán lại
 * nguyên văn mỗi lần dựng lại atlas.
 */
var BB_ART = {
    plate: { w: 245, h: 94, win: [10, 9, 11, 12] },
    plate_gold: { w: 317, h: 101, win: [28, 27, 28, 28] },
    btn_play: { w: 685, h: 180, win: [54, 65, 54, 65] },
    btn_resume: { w: 425, h: 126, win: [38, 45, 38, 45] },
    tab: { w: 285, h: 166, win: [15, 15, 18, 20] },
    tab_on: { w: 284, h: 166, win: [17, 15, 18, 20] },
    tray: { w: 853, h: 221, win: [17, 15, 17, 20] },
    tray_gold: { w: 853, h: 221, win: [17, 15, 17, 20] },
    panel: { w: 828, h: 536, win: [24, 26, 23, 24] },
    title: { w: 684, h: 208, win: [62, 75, 62, 75] },
    card: { w: 410, h: 575, win: [63, 67, 64, 69] },
    card_rim: { w: 410, h: 575, win: [63, 67, 64, 69] },
    btn_green: { w: 429, h: 166, win: [50, 60, 50, 60] },
    btn_blue: { w: 420, h: 166, win: [50, 60, 50, 60] },
    btn_red: { w: 424, h: 166, win: [50, 60, 50, 60] },
    btn_gold: { w: 421, h: 166, win: [50, 60, 50, 60] },
    plate_sel: { w: 254, h: 90, win: [27, 32, 27, 32] },
    plate_price: { w: 252, h: 90, win: [12, 12, 12, 13] },
    bar: { w: 416, h: 54, win: [9, 9, 10, 9] },
    bar_fill: { w: 296, h: 32, win: [10, 12, 10, 12] },
    pixel_board: { w: 875, h: 863, win: [96, 96, 96, 96] },
    pixel_b1: { w: 108, h: 105 },
    pixel_slot: { w: 108, h: 103 },
    paper_board: { w: 875, h: 883, win: [53, 51, 54, 56] },
    paper_b1: { w: 108, h: 106 },
    paper_slot: { w: 108, h: 108 },
    felt_board: { w: 875, h: 871, win: [57, 58, 58, 62] },
    felt_b1: { w: 108, h: 106 },
    felt_slot: { w: 108, h: 104 },
    glass_board: { w: 875, h: 813, win: [81, 81, 81, 81] },
    glass_b1: { w: 108, h: 105 },
    glass_slot: { w: 108, h: 104 }
};

var _bbArt = { ui: false, blk: {} };

function _bbDropTex(key) {
    try { if (cc.textureCache.getTextureForKey(key)) cc.textureCache.removeTextureForKey(key); } catch (e) {}
}

function _bbLoadSheet(name) {
    var a = BB_DIR + name + '.webp';
    // Gỡ texture cũ CÙNG KHOÁ trước khi nạp: bản CDN mới đè file cũ thì textureCache vẫn giữ ảnh cũ trong phiên
    // (bài học Minesweeper / Onet).
    _bbDropTex(a);
    cc.textureCache.addImage(a);
    cc.spriteFrameCache.addSpriteFrames(BB_DIR + name + '.plist', a);
}

/**
 * Nạp atlas giao diện + atlas khối của các skin trong `skins` (mảng id; bỏ trống = chỉ giao diện). Nạp dồn: skin đã
 * nạp thì bỏ qua. Sảnh chỉ cần cả bốn skin lúc mở trang SKINS (thẻ xem trước), ván chơi chỉ cần skin đang chọn.
 */
function bbArtUse(skins) {
    try {
        if (!_bbArt.ui) {
            _bbLoadSheet('bb_ui');
            for (var b = 0; b < BB_SKIN_IDS.length; b++) _bbDropTex(BB_DIR + 'bb_bg_' + BB_SKIN_IDS[b] + '.webp');
            _bbArt.ui = true;
        }
        for (var i = 0; skins && i < skins.length; i++) {
            if (_bbArt.blk[skins[i]]) continue;
            _bbLoadSheet('bb_blk_' + skins[i]);
            _bbArt.blk[skins[i]] = true;
        }
    } catch (e) { cc.log('bbArtUse: ' + e); }
}

/** Rời hẳn Block Blast: trả hết texture (BlockBlastGameScene.onExit). */
function bbArtFree() {
    try {
        if (_bbArt.ui) {
            cc.spriteFrameCache.removeSpriteFramesFromFile(BB_DIR + 'bb_ui.plist');
            cc.textureCache.removeTextureForKey(BB_DIR + 'bb_ui.webp');
        }
        for (var i = 0; i < BB_SKIN_IDS.length; i++) {
            var s = BB_SKIN_IDS[i];
            if (_bbArt.blk[s]) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(BB_DIR + 'bb_blk_' + s + '.plist');
                cc.textureCache.removeTextureForKey(BB_DIR + 'bb_blk_' + s + '.webp');
            }
            cc.textureCache.removeTextureForKey(BB_DIR + 'bb_bg_' + s + '.webp');
            cc.textureCache.removeTextureForKey(BB_DIR + 'bb_stack_' + s + '.webp');
        }
        cc.textureCache.removeTextureForKey(BB_DIR + 'bb_bg_lobby_pixel.webp');
    } catch (e) { cc.log('bbArtFree: ' + e); }
    _bbArt = { ui: false, blk: {} };
}

/** Frame mảnh `name` (không kèm tiền tố bb_). */
function bbFrame(name) {
    var f = cc.spriteFrameCache.getSpriteFrame('bb_' + name);
    if (!f) cc.log('BlockBlast: thieu frame ' + name);
    return f;
}

/** Sprite mảnh `name`, cỡ mockup (scale 1 / BB_ART_S). */
function bbSp(name) {
    var f = bbFrame(name);
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    sp.setScale(1 / BB_ART_S);
    return sp;
}

/** Sprite co đều cho rộng w đv. */
function bbSpW(name, w) {
    var sp = bbSp(name), cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(w / cs.width);
    return sp;
}

/** Sprite co đều cho cao h đv. */
function bbSpH(name, h) {
    var sp = bbSp(name), cs = sp.getContentSize();
    if (cs.height > 0) sp.setScale(h / cs.height);
    return sp;
}

/**
 * Khung Scale9 cỡ w x h đv, viền = BB_ART[name].win. `s` = độ dày viền so với cỡ mockup (1 = như mockup). Viền hai bên
 * dài quá cạnh đích thì co cả viền xuống. Trả node có gốc ở TÂM (anchor giữa).
 */
function bbNine(name, w, h, s) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
    var f = bbFrame(name);
    if (!f) return new cc.Node();
    var r = f.getOriginalSize();
    var art = BB_ART[name], cap;
    if (art && art.win) cap = art.win;
    else {
        var cx = Math.floor(r.width * 0.3), cy = Math.floor(r.height * 0.3);
        cap = [cx, cy, cx, cy];
    }
    var k = (s || 1) / BB_ART_S;
    var need = Math.min(w / ((cap[0] + cap[2] + 2) * k), h / ((cap[1] + cap[3] + 2) * k));
    if (need < 1) k *= need;
    if (!S9) {
        var sp = new cc.Sprite(f);
        sp.setScale(w / r.width, h / r.height);
        return sp;
    }
    var n = new S9(f);
    n.setCapInsets(cc.rect(cap[0], cap[1], r.width - cap[0] - cap[2], r.height - cap[1] - cap[3]));
    n.setContentSize(cc.size(w / k, h / k));
    n.setScale(k);
    return n;
}

/**
 * Chỗ đặt ảnh nền từng màn, canh theo CHI TIẾT LỘ RA trên mockup (ba màn mockup vẽ nền mỗi màn một bố cục, ảnh nền gen
 * lại không thể trùng cả ba cùng lúc): `s` = đv trên mỗi px của ảnh nền 720 px, `top` = mép trên ảnh so với mép trên
 * vùng nội dung (đv, âm = nhô lên trên).
 *   game  — neo theo BÀN CHƠI (`row` / `gap`): hàng ảnh `row` (chân dãy nhà, ngay trên đèn cầu, px ảnh 720) nằm `gap`
 *           đv trên mép trên bàn -> dãy nhà ngồi ngay sau HUD, cây cầu khuất sau bàn như mockup màn 2; bàn lên xuống
 *           theo cỡ màn thì nền đi theo,
 *   lobby — dãy nhà to choán từ đỉnh logo (~187 đv) xuống chân bệ khối (~575 đv), cầu khuất sau chồng khối (mockup
 *           màn 1): zoom 2,35, ảnh lệch trái `cx` đv để khoảng trời có mặt trời nằm giữa màn như mockup,
 *   skins — dãy nhà nhỏ từ ~187 đv xuống ~320 đv, cầu ngay trên hàng thẻ đầu (mockup màn 3).
 *   lobby_pixel — sảnh skin pixel có ẢNH RIÊNG `file` (bb_bg_lobby_pixel, Codex vẽ theo bố cục mockup màn 1): đỉnh
 *           nhà ảnh hàng 190 -> 187 đv, mặt cầu hàng 565 -> 575 đv, mặt trời x 373 -> 275 đv.
 *   lobby — sảnh 3 skin mua (ảnh nền chung): dò tự động khớp nhất mockup.
 * `cx` = tâm ảnh lệch so với tâm màn (đv); ảnh không bao giờ hở mép trái / phải (kẹp lại). Tra `<kind>_<skin>` trước
 * rồi mới tới `<kind>`.
 */
var BB_BG_FIT = { game: { s: 1.0, row: 392, gap: 4 }, lobby: { s: 1.274, top: -20.1 },
                  lobby_pixel: { file: 'lobby_pixel', s: 1.035, top: -9.7, cx: 11.5 },
                  skins: { s: 0.82, top: -2, cx: -45 } };

/**
 * Màu trơn phủ nửa dưới màn: mockup để vùng nút / khay / thanh thẻ trên nền navy trơn (lấy mẫu 22,36,73), không thấy
 * mặt nước của ảnh nền. Skin mua lấy màu đáy ảnh nền của chính nó (đã kéo tối) cho cùng không khí.
 */
var BB_BG_FILL = { pixel: [22, 36, 73], paper: [36, 64, 44], felt: [70, 44, 34], glass: [40, 31, 44] };

/**
 * Nền trang của skin `skin` cho màn `kind` (game / lobby / skins): ảnh đặt theo BB_BG_FIT tính từ `topY` (mép trên vùng
 * nội dung, cocos; màn neo theo bàn thì từ `anchorY`), rồi phủ màu BB_BG_FILL từ `fillY` (cocos) xuống đáy, chuyển mềm qua `band` đv phía trên fillY.
 * Màn cao hơn ảnh thì ảnh co theo cạnh thiếu (không bao giờ hở mép). Trả node (gốc 0,0).
 */
function bbBgPlate(W, H, topY, skin, kind, fillY, band, anchorY) {
    skin = skin || 'pixel';
    var node = new cc.Node();
    var fit = BB_BG_FIT[kind + '_' + skin] || BB_BG_FIT[kind] || BB_BG_FIT.lobby;
    var sp = new cc.Sprite(BB_DIR + 'bb_bg_' + (fit.file || skin) + '.webp');
    var cs = sp.getContentSize();
    var k = fit.s * (W / 500) * (cs.width > 0 ? 720 / cs.width : 1);
    var top = (fit.row !== undefined && anchorY !== undefined) ?
        anchorY + (fit.row * fit.s + fit.gap) * (W / 500) : topY - fit.top;
    // đáy ảnh phải chạm tới lớp phủ màu (hoặc đáy màn khi không phủ): hở thì co ảnh to ra theo
    var floor = (fillY !== undefined && fillY !== null) ? Math.max(0, fillY) : 0;
    if (cs.height > 0 && top - cs.height * k > floor) k = (top - floor) / cs.height;
    if (cs.width > 0 && cs.width * k < W) k = W / cs.width;
    sp.setScale(k);
    sp.setAnchorPoint(cc.p(0.5, 1));
    var half = cs.width * k / 2;
    sp.setPosition(Math.max(W - half, Math.min(half, W / 2 + (fit.cx || 0) * (W / 500))), top);
    node.addChild(sp, 0);
    if (fillY !== undefined && fillY !== null) {
        var c = BB_BG_FILL[skin] || BB_BG_FILL.pixel, n = 8, bh = (band || 60) / n, i;
        var y0 = Math.max(0, Math.min(H, fillY));
        if (y0 > 0) node.addChild(new cc.LayerColor(cc.color(c[0], c[1], c[2], 255), W, y0), 1);
        for (i = 0; i < n; i++) {
            var l = new cc.LayerColor(cc.color(c[0], c[1], c[2], Math.round(255 * (n - i - 0.5) / n)), W, bh);
            l.setPosition(0, y0 + i * bh);
            node.addChild(l, 1);
        }
    }
    return node;
}

/**
 * Cỡ chữ trong code là "cỡ danh nghĩa": chữ hoa / chữ số cao 0,7 cỡ (số đo mockup chia 0,7 ra cỡ). Jersey 20 (UPM
 * 1292) chữ hoa cao 760 = 0,588 em nên cỡ thật nhân 0,7 / 0,588 = 1,19.
 */
var BB_FONT_K = 1.19;

/**
 * Chữ pixel (Jersey 20). `out` = bề dày viền (0 = không viền), màu viền mặc định BBCol.ink.
 *
 * Neo dọc 0,5: hộp dòng của Jersey chạy từ -266 tới 1026 (UPM 1292), tâm hộp ở 380 trên chân chữ, trùng tâm chữ hoa /
 * chữ số (cao 760) nên setPosition thẳng vào TÂM CHỮ HOA như số đo trên mockup. enableOutline bọc try: bản JSB nào
 * thiếu thì còn chữ trơn.
 */
function bbTxt(str, size, col, out, outCol) {
    var l = new ccui.Text('' + str, BB_FONT, Math.max(6, Math.round(size * BB_FONT_K)));
    l.setAnchorPoint(cc.p(0.5, 0.5));
    l.setColor(col || BBCol.cream);
    if (out) {
        try { l.enableOutline(outCol || BBCol.ink, out); } catch (e) {}
    }
    return l;
}

/** Đổi chữ rồi co (setScale) cho lọt bề ngang maxW; `base` = scale gốc của nhãn (mặc định 1). */
function bbSetFit(lbl, str, maxW, base) {
    lbl.setString('' + str);
    var w = lbl.getContentSize().width, b = base || 1;
    lbl.setScale(w * b > maxW ? maxW / w : b);
}

/** Cỡ chữ lớn nhất (dò xuống từ size) để chuỗi lọt maxW. ccui.Text rời (không gắn cây) chỉ để đo. */
function bbFitSize(str, maxW, size, minSize) {
    var s = Math.round(size), lo = minSize || 10;
    while (s > lo) {
        var t = new ccui.Text('' + str, BB_FONT, Math.round(s * BB_FONT_K));
        if (t.getContentSize().width <= maxW) break;
        s--;
    }
    return s;
}

/** Icon trên nút phóng riêng: TV xem video (anh chọn 01/11) có râu ăng-ten chiếm ~1/4 chiều cao nên thân TV trông nhỏ. */
var BB_ICON_K = { ic_video: 1.25 };

/** Màu viền chữ hợp với mặt nút: xanh lá / xanh dương / đỏ / vàng. */
var BB_BTN_OUT = { btn_play: 'outGreen', btn_green: 'outGreen', btn_resume: 'outBlue', btn_blue: 'outBlue',
                   btn_red: 'outRed', btn_gold: 'outGold', plate_sel: 'outGreen' };

/**
 * Nút pixel: mặt Scale9 `face` (btn_green / btn_blue / btn_red / btn_gold / btn_play / btn_resume) cỡ w x h + chữ kem
 * viền cùng tông. `icon` (ic_video / ic_x / ic_check) = icon trắng đứng TRƯỚC chữ. Chữ nhiều dòng ('\n') dựng mỗi dòng
 * một ccui.Text. Trả node gốc ở tâm nút.
 */
function bbButton(face, w, h, text, size, icon) {
    var node = new cc.Node();
    node.addChild(bbNine(face, w, h), 0);
    var outCol = BBCol[BB_BTN_OUT[face] || 'ink'];
    var lines = ('' + text).split('\n'), lh = size * 0.98, i;
    var maxW = w - h * 0.42;
    var ic = null, icW = 0, gap = 0;
    if (icon) {
        // nút có icon (WATCH / GIVE UP / x2): icon nhỏ, lề hẹp để chữ còn ~0,85 cỡ chứ không co còn một nửa
        ic = bbSpH(icon, h * 0.32 * (BB_ICON_K[icon] || 1));
        icW = ic.getContentSize().width * ic.getScale();
        gap = h * 0.07;
        maxW = w - h * 0.28 - icW - gap;
    }
    var widest = 0, labels = [];
    for (i = 0; i < lines.length; i++) {
        var t = bbTxt(lines[i], size, BBCol.cream, Math.max(2, Math.round(size * 0.09)), outCol);
        bbSetFit(t, lines[i], maxW);
        widest = Math.max(widest, t.getContentSize().width * t.getScale());
        labels.push(t);
    }
    var x0 = ic ? -(icW + gap + widest) / 2 : 0;
    if (ic) {
        ic.setPosition(x0 + icW / 2, 0);
        node.addChild(ic, 1);
    }
    for (i = 0; i < labels.length; i++) {
        labels[i].setPosition(ic ? x0 + icW + gap + widest / 2 : 0, (lines.length - 1) * lh / 2 - i * lh);
        node.addChild(labels[i], 1);
    }
    return node;
}

// ══ BBAssets: khối, ô, xu của skin đang chọn ══════════════════════════

var BBAssets = (function () {

    var DEFAULT_CELL = 48;
    var _cell = DEFAULT_CELL;
    var _skin = 'pixel';

    function _color(i) {
        i = Math.round(i || 1);
        if (i < 1) i = 1;
        if (i > BB_COLORS) i = ((i - 1) % BB_COLORS) + 1;
        return i;
    }

    function _known(id) {
        for (var i = 0; i < BB_SKIN_IDS.length; i++) if (BB_SKIN_IDS[i] === id) return id;
        return 'pixel';
    }

    return {

        /** Nạp atlas giao diện + khối của skin đang chọn (đọc BBProfile mỗi lần: đổi skin ở sảnh là ăn ngay). */
        preload: function (cb) {
            _skin = _known(typeof BBProfile !== 'undefined' ? BBProfile.selected() : 'pixel');
            bbArtUse([_skin]);
            if (cb) cb();
        },

        skin: function () { return _skin; },

        /** Khai báo cỡ một ô lưới lúc chạy. Gọi TRƯỚC mọi makeBlock. */
        setCell: function (px) { _cell = (px > 0) ? px : DEFAULT_CELL; },

        /** Tên frame (không tiền tố) của khối màu `color` thuộc skin `skin` (bỏ trống = skin đang chọn). */
        blockName: function (color, skin) { return (skin || _skin) + '_b' + _color(color); },

        /** Frame khối màu — cho bể bóng mờ / ô báo nổ đổi màu bằng setSpriteFrame (cùng atlas nên không mất blend). */
        blockFrame: function (color) { return bbFrame(this.blockName(color)); },

        /** Khối màu 1..8 đúng cỡ một ô lưới. */
        makeBlock: function (color) { return bbSpW(this.blockName(color), _cell); },

        /** Khối màu ở cỡ tuỳ ý (mảnh trong khay, sảnh). `skin` bỏ trống = skin đang chọn. */
        makeBlockAt: function (color, tw, skin) { return bbSpW(this.blockName(color, skin), tw); },

        /** Ô TRẮNG cùng dáng khối của skin: setColor ra màu bất kỳ (chớp nổ, mảnh vụn, quầng đặt). */
        makeCell: function (tw) { return bbSpW(_skin + '_white', tw > 0 ? tw : _cell); },

        /** Ô trống của lưới. */
        makeSlot: function (tw, skin) { return bbSpW((skin || _skin) + '_slot', tw > 0 ? tw : _cell); },

        /** Khung bàn (Scale9) cỡ w x h đv, viền dày `s` lần cỡ gốc. Gốc ở tâm. */
        makeBoard: function (w, h, s, skin) { return bbNine((skin || _skin) + '_board', w, h, s); },

        makeCoin: function (tw) { return bbSpW('coin', tw > 0 ? tw : 18); },
        makeCrown: function (tw) { return bbSpW('crown', tw); },

        /** Bề ngang gốc (px atlas) của frame khối — tính scale cho setSpriteFrame. */
        blockPx: function () { var a = BB_ART[_skin + '_b1']; return a ? a.w : 108; }
    };
})();

// ══ POPUP PIXEL ══════════════════════════════════════════════════════

/**
 * Hộp thoại kiểu mockup GAME OVER: khung navy viền vàng (panel), biển đỏ (title) vắt ngang phần trên, các dòng chữ,
 * hàng nút cùng cỡ. Thay popup chung của Popups.js (popup chung chỉ đổi được màu, không khoác được khung pixel).
 *
 * opt = {
 *   title,
 *   body: [ { text: 'A\nB', size, col } ],
 *   buttons: [ [ { text, face, icon, cb, main }, ... ] ],   // một hàng, nút cùng cỡ; main = nút chính (thở + vệt sáng)
 *   deaf: giây,         // cửa sổ điếc đầu tiên (popup bật ra ngay dưới ngón tay đang kéo dở)
 *   pop: false,         // không bung lúc mở (mặc định bung, xem BB_FX_UI)
 *   twinkle: true,      // lấp lánh nhẹ quanh biển tiêu đề + bốn góc khung suốt lúc popup mở
 *   onOutside: cb
 * }
 * Cỡ chữ / khung / nút lấy theo BB_PM (đo trên mockup GAME OVER). Trả { node, rects, close() }. Nút ăn lúc NHẢ tay.
 * Mở (anh 05/11 "mở popup chưa wow"): phủ tối dần, cả khối bung; rồi biển tiêu đề đóng dấu giật nấc, từng dòng chữ và
 * từng nút bung lần lượt (BB_FX_UI.item*). Vùng chạm nút tính theo chỗ / cỡ cuối nên bấm được ngay cả khi nút chưa hiện.
 * close() rút khung + nhạt phủ rồi mới gỡ (BB_FX_UI.outT); trong lúc rút popup vẫn nuốt chạm, không nhận nút nữa.
 */
function bbDialog(layer, opt) {
    var W = layer._W, H = layer._H, i, j;
    var P = BB_PM, F = BB_FX_UI;
    var node = new cc.Node();
    layer.addChild(node, 200);
    var scrim = new cc.LayerColor(BBCol.scrim, W, H);
    node.addChild(scrim, 0);
    scrim.setOpacity(0);
    scrim.runAction(cc.fadeTo(F.scrimT, BBCol.scrim.a));

    var pw = Math.min(P.w, W - 16), k = pw / P.w;
    var body = opt.body || [], rows = opt.buttons || [];
    var TOP = (P.title.dy + P.title.h / 2 + 34) * k, BOT = 44 * k, BH = 0, heights = [];
    for (i = 0; i < body.length; i++) {
        var hh = ('' + body[i].text).split('\n').length * (body[i].size || 40) * k * 1.25 + 10 * k;
        heights.push(hh);
        BH += hh;
    }
    var bh = P.btn.h * k;
    if (rows.length) BH += rows.length * bh + (rows.length - 1) * 16 * k + 26 * k;
    var ph = TOP + BH + BOT;
    var cx = W / 2, cy = Math.min(H * 0.5, H - ph / 2 - 40);
    var px = cx - pw / 2, py = cy - ph / 2;

    var root = new cc.Node();
    root.setPosition(cx, cy);
    node.addChild(root, 1);
    root.addChild(bbNine('panel', pw, ph), 0);
    // biển + chữ tiêu đề chung một khối con (gốc ở tâm biển) để đóng dấu cùng nhau
    var ty = ph / 2 - P.title.dy * k, tn = new cc.Node();
    tn.setPosition(0, ty);
    root.addChild(tn, 2);
    tn.addChild(bbNine('title', P.title.w * k, P.title.h * k), 0);
    var tt = bbTxt(opt.title, P.title.txt * k, BBCol.cream, Math.max(2, Math.round(5 * k)), BBCol.outRed);
    bbSetFit(tt, opt.title, (P.title.w - 50) * k);
    tn.addChild(tt, 1);
    var items = [];         // thứ tự hiện so le sau cú bung: từng dòng chữ rồi từng nút

    var y = ph / 2 - TOP;
    for (i = 0; i < body.length; i++) {
        var it = body[i], s = (it.size || 40) * k, ls = ('' + it.text).split('\n'), lh = s * 1.25;
        var mid = y - heights[i] / 2;
        for (j = 0; j < ls.length; j++) {
            var t = bbTxt(ls[j], s, it.col || BBCol.cream, Math.max(2, Math.round(s * 0.08)), BBCol.ink);
            bbSetFit(t, ls[j], pw - 70 * k);
            t.setPosition(0, mid + (ls.length - 1) * lh / 2 - j * lh);
            root.addChild(t, 2);
            items.push({ n: t });
        }
        y -= heights[i];
    }

    var rects = [];
    if (rows.length) y -= 26 * k;
    for (i = 0; i < rows.length; i++) {
        if (i) y -= 16 * k;
        var row = rows[i], n = row.length, gap = 15 * k;
        var bw = Math.min(P.btn.w * k * (n === 1 ? 1.5 : 1), (pw - 50 * k - gap * (n - 1)) / n);
        var size = P.btn.txt * k;
        for (j = 0; j < n; j++) {
            var lines = ('' + row[j].text).split('\n');
            if (lines.length > 1) size = Math.min(size, P.btn.txt2 * k);
        }
        var bx = -((n * bw + (n - 1) * gap) / 2) + bw / 2, by = y - bh / 2;
        for (j = 0; j < n; j++, bx += bw + gap) {
            var holder = bbButton(row[j].face || 'btn_green', bw, bh, row[j].text, size, row[j].icon);
            holder.setPosition(bx, by);
            root.addChild(holder, 2);
            // sc = cỡ CUỐI của nút (1): bấm trúng lúc nút còn đang bung thì nhả tay trả về đúng cỡ này, không kẹt cỡ dở
            rects.push({ x: cx + bx - bw / 2, y: cy + by - bh / 2, w: bw, h: bh, holder: holder, cb: row[j].cb, sc: 1 });
            items.push({ n: holder, main: !!row[j].main, w: bw, h: bh });
        }
        y -= bh;
    }

    if (opt.pop !== false) {
        root.setScale(F.popK0);
        root.runAction(cc.scaleTo(F.popT, 1).easing(cc.easeBackOut()));
        bbStampIn(tn, F.itemAt * 0.6, F.stampSteps, F.stampHold);
        for (i = 0; i < items.length; i++) {
            var done = bbPopIn(items[i].n, F.itemAt + i * F.itemGap);
            if (items[i].main) {
                bbBreatheLater(items[i].n, done, 1);
                bbShine(items[i].n, items[i].w, items[i].h, done + 0.2);
            }
        }
    } else {
        for (i = 0; i < items.length; i++) {
            if (items[i].main) { bbBreathe(items[i].n, 1); bbShine(items[i].n, items[i].w, items[i].h, 0.6); }
        }
    }
    if (opt.twinkle) {
        // lấp lánh nhẹ: dải biển tiêu đề + bốn góc khung (hạt gốc toạ độ của root, gỡ theo popup)
        var tw = P.title.w * k, th = P.title.h * k, c = 26 * k;
        bbSparkleZone(root, [[-tw / 2, ty - th / 2, tw, th], [-tw / 2, ty - th / 2, tw, th],
                             [-pw / 2 - c / 2, ph / 2 - c / 2, c, c], [pw / 2 - c / 2, ph / 2 - c / 2, c, c],
                             [-pw / 2 - c / 2, -ph / 2 - c / 2, c, c], [pw / 2 - c / 2, -ph / 2 - c / 2, c, c]],
                      6, F.popT, F.twkGap * 0.8, F.twkSize * k);
    }
    return bbDialogTouch(node, rects, { x: px, y: py, w: pw, h: ph }, opt, function () {
        node.stopAllActions();
        scrim.stopAllActions();
        root.stopAllActions();
        scrim.runAction(cc.fadeTo(F.outT, 0));
        root.runAction(cc.scaleTo(F.outT, F.outK).easing(cc.easeSineIn()));
        node.runAction(cc.sequence(cc.delayTime(F.outT), cc.removeSelf()));
    });
}

/**
 * Bộ nghe chạm của popup: nuốt mọi chạm, nút ăn lúc NHẢ tay trên đúng nút (trượt ra là huỷ), cửa sổ điếc `opt.deaf`
 * giây đầu, chạm ngoài khung gọi opt.onOutside. Trả api { node, rects, close() } — cb của nút nhận api.
 * `outFx` (tuỳ chọn) thay cho việc gỡ node ngay lúc close: hoạt cảnh đóng tự gỡ node khi xong.
 */
function bbDialogTouch(node, rects, box, opt, outFx) {
    var closed = false, down = -1;
    var deafUntil = Date.now() + Math.round((opt.deaf || 0) * 1000);
    function hit(p) {
        for (var q = rects.length - 1; q >= 0; q--) {
            var r = rects[q];
            if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return q;
        }
        return -1;
    }
    function press(q) {
        if (down >= 0) rects[down].holder.setScale(rects[down].sc || 1);
        down = q;
        if (q >= 0) {
            rects[q].sc = rects[q].sc || rects[q].holder.getScale();
            rects[q].holder.setScale(rects[q].sc * 0.95);
        }
    }
    var api = {
        node: node,
        rects: rects,
        close: function () {
            if (closed) return;
            closed = true;
            if (outFx) outFx();
            else node.removeFromParent(true);
        }
    };
    cc.eventManager.addListener({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch) {
            if (closed) return true;
            if (Date.now() < deafUntil) return true;
            press(hit(touch.getLocation()));
            return true;
        },
        onTouchMoved: function (touch) {
            if (down >= 0 && hit(touch.getLocation()) !== down) press(-1);
        },
        onTouchEnded: function (touch) {
            if (closed) return;
            var p = touch.getLocation(), q = down;
            press(-1);
            if (q >= 0 && hit(p) === q) {
                if (rects[q].cb) rects[q].cb(api);
                return;
            }
            if (opt.onOutside && (p.x < box.x || p.x > box.x + box.w || p.y < box.y || p.y > box.y + box.h)) {
                opt.onOutside(api);
            }
        },
        onTouchCancelled: function () { press(-1); }
    }, node);
    return api;
}

/**
 * Popup hồi sinh (thay _showRevivePopup): cùng chốt điếc 0,5 s; KHÔNG pause director — setTimeout canh giờ quảng cáo
 * của CasualAds treo trên scheduler, pause là kẹt. Chạm ngoài hộp không tính là bỏ cuộc (đã có nút GIVE UP).
 */
function bbRevivePopup(layer, onYes, onNo) {
    var answered = false;
    return bbDialog(layer, {
        title: 'CONTINUE?',
        body: [{ text: 'WATCH A VIDEO\nTO REVIVE', size: 40 }],
        deaf: 0.5,
        twinkle: true,
        buttons: [[
            { text: 'WATCH', face: 'btn_green', icon: 'ic_video', main: true, cb: function (d) {
                if (answered) return; answered = true; d.close(); onYes();
            } },
            { text: 'GIVE UP', face: 'btn_red', icon: 'ic_x', cb: function (d) {
                if (answered) return; answered = true; d.close(); onNo();
            } }
        ]]
    });
}

/**
 * Popup rời game của sảnh (thay _showExitPopup). YES về danh sách game; NO (nút chính: thở + vệt sáng) / chạm ngoài
 * hộp / back cứng lần hai thì đóng.
 *
 * KHÔNG dừng director nữa (anh 05/11 "popup chưa wow"): popup này chỉ mở ở SẢNH (trong ván BACK về thẳng sảnh), sảnh
 * không có gì phải dừng, mà director dừng thì mọi action đứng im — lấp lánh / nút thở của chính popup chết theo. Popup
 * vẫn nuốt mọi chạm (bbDialogTouch) nên sảnh phía sau không bấm lọt được. Các lệnh resume giữ lại (vô hại khi không
 * dừng) cho đường YES về cổng game luôn sạch.
 */
function bbLeavePopup(layer) {
    if (layer._bbLeave) { layer._bbLeave.close(); layer._bbLeave = null; cc.director.resume(); return; }
    layer._bbLeave = bbDialog(layer, {
        title: 'LEAVE GAME?',
        body: [{ text: 'BACK TO THE\nGAME LIST', size: 40 }],
        twinkle: true,
        buttons: [[
            { text: 'YES', face: 'btn_blue', cb: function () {
                cc.director.resume();
                GameUtils.backToMainScene();
            } },
            { text: 'NO', face: 'btn_green', main: true, cb: function (d) {
                d.close(); layer._bbLeave = null; cc.director.resume();
            } }
        ]],
        onOutside: function (d) { d.close(); layer._bbLeave = null; cc.director.resume(); }
    });
}

// ── chuyển động nhẹ cho sảnh / popup (BB_FX_UI) ─────────────────────────
// RepeatForever luôn là action NGOÀI CÙNG (JSB: bọc trong Sequence là chết im).

/**
 * Nút / biển mời bấm "thở": phồng breathK quanh cỡ `s` (bỏ trống = cỡ hiện tại) rồi về, mãi mãi. Node phải scale đều
 * hai trục.
 */
function bbBreathe(node, s) {
    var F = BB_FX_UI;
    if (s === undefined) s = node.getScale();
    else node.setScale(s);
    node.runAction(cc.repeatForever(cc.sequence(
        cc.scaleTo(F.breathT, s * F.breathK).easing(cc.easeSineInOut()),
        cc.scaleTo(F.breathT, s).easing(cc.easeSineInOut()))));
}

/**
 * bbBreathe bắt đầu sau `delay` giây — cho nút còn đang bung (bbPopIn) bung xong đã; `s` = cỡ CUỐI của nút.
 * RepeatForever không bọc được trong Sequence (JSB chết im) nên trễ bằng callFunc rồi mới runAction vòng lặp.
 */
function bbBreatheLater(node, delay, s) {
    node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { bbBreathe(node, s); })));
}

// ── lấp lánh / loé / vệt sáng (anh 05/11 "chưa wow") ─────────────────────
// Atlas game KHÔNG có mảnh lấp lánh / quầng / vệt sáng riêng: mọi thứ dưới đây dựng từ mảnh có sẵn — ô trắng của skin
// (<skin>_white, chính mảnh ván chơi dùng cho chớp nổ / mảnh vụn) và bản cộng màu của chính sprite được làm loé.
// Không DrawNode, không ảnh mới.

/** Ô trắng của skin đang chọn kéo về đúng w x h đv, cộng màu (sáng lên nền), tô `col` (bỏ trống = trắng). */
function bbGlint(w, h, col) {
    var f = bbFrame(BBAssets.skin() + '_white');
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    var cs = sp.getContentSize();
    if (cs.width > 0 && cs.height > 0) sp.setScale(w / cs.width, h / cs.height);
    sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    if (col) sp.setColor(col);
    return sp;
}

/** Bậc cỡ giật nấc: steps[i] x `s`, giữ `hold` giây giữa hai bậc; bậc cuối nên là 1 (về đúng cỡ). Trả mảng action. */
function bbStepActs(s, steps, hold) {
    var a = [];
    for (var i = 0; i < steps.length; i++) {
        a.push(cc.scaleTo(0, s * steps[i]));
        if (i < steps.length - 1) a.push(cc.delayTime(hold));
    }
    return a;
}

/**
 * Một hạt lấp lánh pixel tại (x, y) trong `parent`: chữ thập hai vạch ô trắng cộng màu, cỡ `size` đv, hiện sau `delay`
 * giây, phồng / xẹp theo bậc BB_FX_UI.twkSteps rồi tự gỡ. Trả node hạt (để ghép thêm chuyển động bay).
 */
function bbTwinkle(parent, x, y, size, delay, z, col) {
    var F = BB_FX_UI, n = new cc.Node(), t = Math.max(2, size * 0.26), c = col || BBCol.goldSoft;
    n.setPosition(x, y);
    parent.addChild(n, z || 0);
    n.addChild(bbGlint(size, t, c));
    n.addChild(bbGlint(t, size, c));
    n.setVisible(false);
    var seq = [cc.delayTime(delay || 0), cc.show()].concat(bbStepActs(1, F.twkSteps, F.twkHold));
    seq.push(cc.delayTime(F.twkHold), cc.removeSelf());
    n.runAction(cc.sequence(seq));
    return n;
}

/** Thời gian sống của một hạt lấp lánh (không kể delay). */
function bbTwinkleT() { return BB_FX_UI.twkSteps.length * BB_FX_UI.twkHold; }

/** Chùm lấp lánh toả ra từ quanh (x, y): `n` hạt bay ra vòng bán kính r (dọc ry), nảy lệch nhau 0,03 s. */
function bbSparkleBurst(parent, x, y, r, ry, n, z, size, col) {
    var life = bbTwinkleT();
    for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + Math.random() * 0.5, q = 0.8 + Math.random() * 0.35, d = i * 0.03;
        var tw = bbTwinkle(parent, x + Math.cos(a) * r * 0.35, y + Math.sin(a) * ry * 0.35,
                           (size || BB_FX_UI.twkSize) * (0.8 + Math.random() * 0.5), d, z, col);
        tw.runAction(cc.sequence(cc.delayTime(d),
            cc.moveBy(life, cc.p(Math.cos(a) * r * 0.65 * q, Math.sin(a) * ry * 0.65 * q)).easing(cc.easeSineOut())));
    }
}

/**
 * Vùng lấp lánh: sau `delay` giây, cứ `gap` giây nảy một hạt ở chỗ ngẫu nhiên trong một trong các ô `rects`
 * ([x, y, rộng, cao] theo toạ độ của `parent`). Trả node chủ — mọi hạt là con của nó, gỡ node chủ là hết.
 */
function bbSparkleZone(parent, rects, z, delay, gap, size, col) {
    var F = BB_FX_UI, host = new cc.Node();
    parent.addChild(host, z || 0);
    if (!rects || !rects.length) return host;
    var g = gap || F.twkGap, s = size || F.twkSize;
    var one = function () {
        var r = rects[Math.floor(Math.random() * rects.length)];
        bbTwinkle(host, r[0] + Math.random() * r[2], r[1] + Math.random() * r[3], s * (0.7 + Math.random() * 0.5), 0,
                  0, col);
    };
    host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
        host.runAction(cc.repeatForever(cc.sequence(cc.delayTime(g), cc.callFunc(one))));
    })));
    return host;
}

/**
 * Lớp loé của sprite `sp` (frame `name`): bản cộng màu của CHÍNH mảnh đó làm con của nó (theo mọi cú trôi / nhún của
 * sp), trong suốt cho tới khi bbFlash. Trả sprite loé.
 */
function bbFlashOf(sp, name) {
    var f = bbFrame(name);
    var fl = f ? new cc.Sprite(f) : new cc.Sprite();
    var cs = sp.getContentSize();
    fl.setPosition(cs.width / 2, cs.height / 2);
    fl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    fl.setOpacity(0);
    sp.addChild(fl, 1);
    return fl;
}

/** Loé một lần sau `delay`: lên flashOp trong flashIn, tắt trong flashOut. */
function bbFlash(fl, delay) {
    var F = BB_FX_UI;
    fl.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(F.flashIn, F.flashOp), cc.fadeTo(F.flashOut, 0)));
}

/** Loé lặp: cứ `gap` giây một lần, mãi mãi. */
function bbFlashLoop(fl, gap) {
    var F = BB_FX_UI;
    fl.runAction(cc.repeatForever(cc.sequence(cc.delayTime(gap), cc.fadeTo(F.flashIn, F.flashOp),
                                              cc.fadeTo(F.flashOut, 0))));
}

/**
 * Vệt sáng quét ngang qua nút / ô `node` (gốc ở TÂM, cỡ w x h đv): hai vạch ô trắng (dày + mảnh) nghiêng shineRot độ,
 * cộng màu, chạy trong lòng nút. Không có mặt nạ cắt nên vạch chỉ dài 0,58 cạnh ngắn và đường chạy chừa lề 0,3 cạnh
 * ngắn mỗi bên — không bao giờ lấn ra viền. Lần đầu sau `delay` giây, rồi cứ `gap` giây (mặc định shineGap).
 */
function bbShine(node, w, h, delay, gap) {
    var F = BB_FX_UI, s = Math.min(w, h), bar = new cc.Node();
    var t1 = s * 0.16, t2 = s * 0.07, len = s * 0.58, x0 = -w / 2 + s * 0.3, x1 = w / 2 - s * 0.3;
    if (x1 <= x0) return null;
    var a = bbGlint(t1, len), b = bbGlint(t2, len);
    b.setPosition(t1 / 2 + s * 0.07 + t2 / 2, 0);
    bar.addChild(a);
    bar.addChild(b);
    bar.setCascadeOpacityEnabled(true);
    bar.setRotation(F.shineRot);
    bar.setOpacity(0);
    bar.setPosition(x0, 0);
    node.addChild(bar, 5);
    var g = gap || F.shineGap;
    bar.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
        bar.runAction(cc.repeatForever(cc.sequence(
            cc.moveTo(0, cc.p(x0, 0)),
            cc.spawn(cc.moveTo(F.shineT, cc.p(x1, 0)).easing(cc.easeSineInOut()),
                     cc.sequence(cc.fadeTo(F.shineT * 0.25, F.shineOp), cc.delayTime(F.shineT * 0.45),
                                 cc.fadeTo(F.shineT * 0.3, 0))),
            cc.delayTime(g))));
    })));
    return bar;
}

/**
 * Hiện so le: `node` ẩn tới `delay` rồi bung từ itemK0 về ĐÚNG cỡ hiện tại (easeBackOut, quá đà ~1,06 rồi về).
 * Vùng chạm (nếu có) vẫn tính theo chỗ / cỡ cuối. Trả thời điểm bung xong (giây kể từ lúc gọi).
 */
function bbPopIn(node, delay, t) {
    var F = BB_FX_UI, sx = node.getScaleX(), sy = node.getScaleY(), d = t || F.itemT;
    node.setVisible(false);
    node.setScale(sx * F.itemK0, sy * F.itemK0);
    node.runAction(cc.sequence(cc.delayTime(delay), cc.show(), cc.scaleTo(d, sx, sy).easing(cc.easeBackOut())));
    return delay + d;
}

/** Đóng dấu: `node` ẩn tới `delay` rồi hiện TO và giật nấc về cỡ hiện tại theo bậc `steps` (mỗi bậc `hold` giây). */
function bbStampIn(node, delay, steps, hold) {
    var s = node.getScale();
    node.setVisible(false);
    node.runAction(cc.sequence([cc.delayTime(delay), cc.show()].concat(bbStepActs(s, steps, hold))));
    return delay + (steps.length - 1) * hold;
}

/**
 * Số đếm lên giật nấc: nhãn `lbl` hiện `from` ngay, sau `delay` giây đi tới `to` qua tối đa countSteps bậc trong `t`
 * giây (nhanh đầu chậm cuối). `fmt(v)` ra chuỗi (bỏ trống = số trơn); có `maxW` thì co bằng bbSetFit như lúc dựng.
 * Bậc cuối luôn là đúng chuỗi của `to`. Trả thời điểm xong.
 */
function bbCountUp(lbl, from, to, t, delay, fmt, maxW) {
    var F = BB_FX_UI, n = Math.max(1, Math.min(F.countSteps, Math.abs(to - from))), seq = [cc.delayTime(delay)];
    var put = function (v) {
        var s = fmt ? fmt(v) : '' + v;
        if (maxW) bbSetFit(lbl, s, maxW);
        else lbl.setString(s);
    };
    put(from);
    for (var i = 1; i <= n; i++) {
        var k = i / n;
        seq.push(cc.callFunc((function (v) { return function () { put(v); }; })(
            i === n ? to : Math.round(from + (to - from) * (1 - (1 - k) * (1 - k))))));
        if (i < n) seq.push(cc.delayTime(t / n));
    }
    lbl.runAction(cc.sequence(seq));
    return delay + t;
}

/**
 * Lâu lâu nhún (anh 01/11 "khối hình lâu lâu nhún"): chờ `gap` giây rồi nén theo q[0] (ngang) x q[1] (dọc), vươn
 * q[2] x q[3], về cỡ cũ nảy nhẹ; mãi mãi. Nhún quanh anchor của node (chồng khối neo đáy bệ).
 */
function bbSquash(node, q, gap) {
    var sx = node.getScaleX(), sy = node.getScaleY();
    node.runAction(cc.repeatForever(cc.sequence(
        cc.delayTime(gap),
        cc.scaleTo(0.11, sx * q[0], sy * q[1]).easing(cc.easeSineOut()),
        cc.scaleTo(0.15, sx * q[2], sy * q[3]).easing(cc.easeSineOut()),
        cc.scaleTo(0.32, sx, sy).easing(cc.easeBackOut()))));
}

/** Trôi lên dy rồi về chỗ cũ, mỗi chiều t giây, mãi mãi. */
function bbBob(node, dy, t) {
    node.runAction(cc.repeatForever(cc.sequence(
        cc.moveBy(t, cc.p(0, dy)).easing(cc.easeSineInOut()),
        cc.moveBy(t, cc.p(0, -dy)).easing(cc.easeSineInOut()))));
}

/** Xu lật một vòng (bề ngang co gần về 0 rồi bung lại) mỗi coinSpinGap giây. */
function bbCoinSpin(coin) {
    var s = coin.getScale(), F = BB_FX_UI;
    coin.runAction(cc.repeatForever(cc.sequence(
        cc.delayTime(F.coinSpinGap),
        cc.scaleTo(F.coinSpinT, s * 0.08, s).easing(cc.easeSineIn()),
        cc.scaleTo(F.coinSpinT, s, s).easing(cc.easeSineOut()))));
}
