/**
 * BlockBlastAssets — nơi DUY NHẤT biết vai trò nào ứng với file ảnh nào.
 *
 * Cùng lý do tồn tại như BQAssets/GWAssets: 21 file PNG trong res/BlockBlast là
 * hàng trích từ một game thương mại (xem tools/extract_blockblast_art.py để biết
 * từng file lấy từ đâu). Có ngày phải thay bằng đồ tự vẽ. Nếu lớp game gọi thẳng
 * 'res/BlockBlast/bb_block_5.png' thì hôm đó phải đục lại cả game.
 *
 * Ba chỗ về tỉ lệ, cả ba đều đã suýt sai:
 *
 *  - Ảnh khối gốc 106x106, đúng bằng BƯỚC LƯỚI trên tấm nền gốc. Cỡ ô lúc chạy
 *    thì 36..56 px tuỳ máy và chỉ biết sau khi bbLayout() chạy xong, nên tỉ lệ
 *    co tính lúc chạy từ bề rộng THẬT của texture, không đóng cứng hằng số.
 *
 *  - Tấm nền 884x884 nhưng lưới bên trong chỉ chiếm 844 px (viền 20 px mỗi
 *    bên). Nên tấm nền phải vẽ TO HƠN lưới, đúng hệ số BB_PLATE_R. Lấy tấm nền
 *    co về bằng 8*cell là lưới ảnh lệch dần khỏi lưới toán, tới cột 8 lệch nửa
 *    ô — mắt thấy ngay là khối "không nằm trong ô".
 *
 *  - Ô lưới KHÔNG có texture riêng. bb_cell chính là texture khối GỐC của bản
 *    gốc (nó tô màu bằng shader lúc chạy), nên một file trắng gánh cả ba việc
 *    cần "hình vuông đặc đổi được màu": bóng mờ báo chỗ đặt, chớp trắng lúc nổ,
 *    và ô nền. Xem makeCell.
 */

/**
 * bbCol — đổi một ô của BB_PALETTE ([r,g,b] hoặc [r,g,b,a]) thành cc.color.
 *
 * Đây là RANH GIỚI giữa hai thế giới: BlockBlastDefs.js giữ bảng màu ở dạng
 * mảng số vì nó phải chạy được dưới node (bộ mô phỏng cân bằng `eval` thẳng file
 * đó, mà node không có `cc`); từ file này trở đi mới được nói chuyện với cocos.
 */
function bbCol(a) {
    if (!a) return cc.color(255, 255, 255);
    return cc.color(a[0], a[1], a[2], a.length > 3 ? a[3] : 255);
}

/**
 * BBCol — BB_PALETTE đã đổi sang cc.color, dựng ĐÚNG MỘT LẦN lúc nạp file.
 *
 * Dựng sẵn chứ không gọi bbCol() tại chỗ vẽ, vì mấy chỗ vẽ nóng nhất của game
 * (hàng booster vẽ lại sau mỗi lần đổi ví, sảnh dựng lại sau mỗi cú bấm) đi qua
 * hàng chục màu một lượt — cấp phát một cc.color cho mỗi nét là đúng cái kiểu
 * rác đã từng làm hỏng bộ nhớ SpiderMonkey giữa trận.
 *
 * KHÔNG có màu nào được gõ thẳng ngoài file BlockBlastDefs.js nữa. Muốn đổi
 * tông thì sửa BB_PALETTE, không sửa ở đây.
 */
var BBCol = (function () {
    var out = {}, k;
    for (k in BB_PALETTE) {
        if (BB_PALETTE.hasOwnProperty(k)) out[k] = bbCol(BB_PALETTE[k]);
    }
    return out;
})();

/**
 * BBTheme — phần bảng màu BỊ NHUỘM theo skin đang chọn.
 *
 * Khác BBCol ở chỗ: BBCol là hằng, còn mấy trường dưới đây bị bbApplyTheme ghi
 * đè mỗi lần dựng màn (mua skin AURORA là cả sảnh lẫn bàn cờ chuyển xanh ngọc).
 * Giá trị khởi tạo là tông CLASSIC lấy thẳng từ BB_PALETTE.
 */
var BBTheme = {
    bg:       BBCol.bg,          // nền trang
    bgDeep:   BBCol.deep,        // đáy trang, cho nền có chiều sâu
    panel:    BBCol.panel,       // hộp nổi lúc bình thường
    panelLit: BBCol.panelLit,    // hộp nổi lúc bật/đủ tiền
    panelOff: BBCol.panelOff,    // hộp của thứ không mua nổi
    edge:     BBCol.edge,
    edgeHot:  BBCol.edgeHot,
    text:     BBCol.text,
    textDim:  BBCol.textDim,
    textOff:  BBCol.textOff,
    gold:     BBCol.gold,
    goldSoft: BBCol.goldSoft,
    green:    BBCol.green,
    slot:     BBCol.slot         // ô khay rỗng
};

/**
 * Bảy sắc cầu vồng của sóng xung kích lúc nổ nhiều hàng (thấy trong IMG_0146).
 * Số nằm ở BB_RAINBOW_TONE bên Defs; đây chỉ là bản đã đổi sang cc.color.
 */
var BB_RAINBOW = (function () {
    var out = [];
    for (var i = 0; i < BB_RAINBOW_TONE.length; i++) out.push(bbCol(BB_RAINBOW_TONE[i]));
    return out;
})();

/**
 * Màu ĐẶC tương ứng 8 texture khối bb_block_1..8 (số ở BB_BLOCK_TONE bên Defs).
 *
 * Cần bảng riêng vì ô preview làm bằng bb_cell (texture TRẮNG): setColor trên
 * nền trắng ra đúng màu này. Tô thẳng lên texture khối đã có màu thì hai màu
 * nhân nhau, đỏ tô xanh ra nâu bùn — đó là lý do không tái dùng khối làm
 * preview.
 */
var BB_BLOCK_RGB = (function () {
    var out = [null];
    for (var i = 1; i < BB_BLOCK_TONE.length; i++) out.push(bbCol(BB_BLOCK_TONE[i]));
    return out;
})();

/** Màu đặc của khối màu i (1..BB_COLORS); ngoài khoảng thì trả về trắng. */
function bbBlockRGB(i) {
    return BB_BLOCK_RGB[Math.round(i)] || BBCol.white;
}

/**
 * Tông phòng của skin đang chọn: {bg, deep, plate}.
 *
 * BBProfile giữ ba tông này ở dạng MẢNG SỐ vì file đó còn phải chạy dưới node
 * (bộ mô phỏng cân bằng) mà node không có cc — chỗ đổi sang cc.color là đây.
 * Cả sảnh lẫn ván chơi đều gọi hàm này nên hai màn không thể lệch tông nhau.
 */
function bbSkinTheme(def) {
    def = def || (typeof BBProfile !== 'undefined'
                  ? BBProfile.skinDef(BBProfile.selected()) : null) || {};
    var c = function (a, fb) {
        return (a && a.length === 3) ? cc.color(a[0], a[1], a[2]) : fb;
    };
    // Fallback lấy từ BBCol (bảng HẰNG) chứ không đọc BBTheme.bg: bbApplyTheme
    // ghi đè lên BBTheme, nên lấy fallback từ đó là mỗi lần đổi skin lại fallback
    // về chính skin trước — trôi màu dần chứ không quay được về CLASSIC.
    return {
        bg:    c(def.bg,    BBCol.bg),
        deep:  c(def.deep,  BBCol.deep),
        plate: c(def.plate, BBCol.plate)
    };
}

/**
 * Nhuộm luôn bảng màu khung (BBTheme) theo tông phòng đang chọn.
 *
 * Mua skin AURORA xong nền chuyển sang xanh ngọc nhưng mọi hộp nhiệm vụ/skin
 * vẫn là xanh navy của CLASSIC — hai tông chửi nhau, nhìn ra "vá màu" chứ
 * không ra đổi phòng. Sửa bằng cách viết ĐÈ mấy trường khung của BBTheme:
 * chúng được đọc tại lúc vẽ chứ không bị bắt giữ ở đâu, nên gọi hàm này ngay
 * đầu mỗi lần dựng màn là cả sảnh lẫn ván chơi đổi theo, không phải sờ tới
 * ba chục chỗ gọi.
 *
 * Chỉ đụng vào tông KHUNG. Chữ, vàng, xanh lá giữ nguyên vì đó là ngữ nghĩa
 * (nhận được / không đủ tiền), đổi theo skin là mất luôn tín hiệu.
 */
function bbApplyTheme(th) {
    var mix = function (a, b, t, alpha) {
        return cc.color(Math.round(a.r + (b.r - a.r) * t),
                        Math.round(a.g + (b.g - a.g) * t),
                        Math.round(a.b + (b.b - a.b) * t), alpha);
    };
    var white = BBCol.white, black = BBCol.black;
    BBTheme.bg       = th.bg;
    BBTheme.bgDeep   = th.deep;
    BBTheme.panel    = mix(th.deep, black, 0.22, 235);
    BBTheme.panelLit = mix(th.bg, white, 0.20, 240);
    BBTheme.panelOff = mix(th.deep, BBCol.ash, 0.55, 220);
    BBTheme.edge     = mix(th.bg, white, 0.55, 215);
    BBTheme.textDim  = mix(th.bg, white, 0.72);
    BBTheme.slot     = mix(th.deep, black, 0.10, 190);
}

/**
 * Dải nền trang, 14 vạch từ bg xuống deep.
 *
 * Gom vào một chỗ vì sảnh và ván chơi phải vẽ nền GIỐNG HỆT nhau: bản trước
 * sảnh đen còn bàn cờ xanh, mỗi lần bấm PLAY màn hình nhảy tông một cái, đọc ra
 * như hai game khác nhau dán vào nhau.
 */
function bbDrawPageBg(dn, W, H, th) {
    var bands = 14;
    for (var b = 0; b < bands; b++) {
        var t  = b / (bands - 1);
        var y0 = H * (1 - (b + 1) / bands), y1 = H * (1 - b / bands);
        dn.drawSolidRect(cc.p(0, y0), cc.p(W, y1), cc.color(
            Math.round(th.bg.r + (th.deep.r - th.bg.r) * t),
            Math.round(th.bg.g + (th.deep.g - th.bg.g) * t),
            Math.round(th.bg.b + (th.deep.b - th.bg.b) * t)));
    }
}

var BBAssets = (function () {

    var DIR    = 'res/BlockBlast/';
    var PREFIX = 'bb_';

    var GEMS = 6;          // bb_gem_1..6
    var ICONS = ['swap', 'hammer', 'undo'];

    // Bề ngang gốc của từng loại ảnh — dùng để tính tỉ lệ co mà không phải mở
    // file. Giữ ở đây chứ không rải trong lớp game, vì thay bộ art là sửa đúng
    // một chỗ này.
    var NATIVE_BLOCK = 106;

    var DEFAULT_CELL = 48;
    var _cell = DEFAULT_CELL;
    var _ready = false;

    function _path(name) { return DIR + PREFIX + name + '.png'; }

    function _color(i) {
        i = Math.round(i || 1);
        if (i < 1) i = 1;
        if (i > BB_COLORS) i = ((i - 1) % BB_COLORS) + 1;
        return i;
    }

    function _allPaths() {
        var out = [], i;
        for (i = 1; i <= BB_COLORS; i++) out.push(_path('block_' + i));
        for (i = 1; i <= GEMS; i++) out.push(_path('gem_' + i));
        for (i = 0; i < ICONS.length; i++) out.push(_path('ico_' + ICONS[i]));
        out.push(_path('cell'));
        out.push(_path('board'));
        out.push(_path('crown'));
        out.push(_path('combo'));
        out.push(_path('coin'));
        return out;
    }

    /** Dựng sprite rồi co về bề ngang tw. tw <= 0 giữ nguyên cỡ gốc. */
    function _make(name, tw) {
        var sp = new cc.Sprite(_path(name));
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__bbName = name;
        return sp;
    }

    return {

        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_allPaths(), function () {
                _ready = true;
                if (cb) cb();
            });
        },

        /**
         * Khai báo cỡ một ô lưới lúc chạy. Gọi TRƯỚC mọi makeBlock, nếu không
         * cả bàn cờ vẽ theo cỡ mặc định và lệch khỏi lưới toán.
         */
        setCell: function (px) { _cell = (px > 0) ? px : DEFAULT_CELL; },

        /** Khối màu 1..8, đúng cỡ một ô lưới. */
        makeBlock: function (color) { return _make('block_' + _color(color), _cell); },

        /** Khối màu ở cỡ tuỳ ý — dùng vẽ mảnh trong khay (ô khay nhỏ hơn ô lưới). */
        makeBlockAt: function (color, tw) { return _make('block_' + _color(color), tw); },

        /**
         * Ô vuông trắng đặc. Đây chính là texture khối GỐC của bản gốc (nó tô
         * màu bằng shader). Ở đây nó gánh ba việc, và cả ba đều cần một hình
         * vuông đặc đổi được màu/độ mờ: bóng mờ báo trước chỗ sẽ đặt, chớp
         * trắng lúc nổ, và ô nhấn sáng của búa.
         *
         * Quan trọng: đây là cc.Sprite thường, nên setOpacity CHẠY THẬT. Bẫy
         * JSB "setOpacity không tin được" chỉ dính ccui.Scale9Sprite / DrawNode
         * / ccui.Text — đó là lý do bóng mờ ở đây làm bằng sprite chứ không
         * bằng DrawNode.
         */
        makeCell: function (tw) { return _make('cell', tw > 0 ? tw : _cell); },

        /** Tấm nền bàn cờ. px là bề rộng TẤM (= cell * BB_PLATE_R), không phải bề rộng lưới. */
        makePlate: function (px) { return _make('board', px); },

        makeCrown: function (tw) { return _make('crown', tw); },
        makeCombo: function (tw) { return _make('combo', tw); },

        /**
         * Đồng xu.
         *
         * Đây là ảnh DUY NHẤT trong res/BlockBlast không lấy từ Block Blast: bản
         * gốc KHÔNG có kinh tế coin (đã tìm hết cây decoded, không có texture
         * xu nào), coin là phần mình thêm cho khớp ba game casual kia. Nên xu
         * mượn từ Galaxiga (res/GalaxyWing/ui_coin.png) — vẫn là art gốc của một
         * game thật, và giống hệt đồng xu người chơi đã thấy ở Galaxy Shooter,
         * nên ví tiền đọc ra là cùng một thứ.
         *
         * Phải là cc.Sprite (không phải drawDot) vì xu bay về ví cần fadeOut —
         * mà setOpacity trên DrawNode thì không chạy trên JSB.
         */
        makeCoin: function (tw) { return _make('coin', tw > 0 ? tw : 18); },

        /** Đá quý skin, 1..6. Chỉ makeSkinGem gọi tới. */
        makeGem: function (i, tw) {
            i = Math.round(i || 1);
            if (i < 1) i = 1;
            if (i > GEMS) i = ((i - 1) % GEMS) + 1;
            return _make('gem_' + i, tw);
        },

        /**
         * Viên đá cho một khối màu `color` theo skin đang chọn.
         * gem = 0 -> null (skin CLASSIC), -1 -> theo màu, 1..6 -> ghim.
         */
        makeSkinGem: function (gem, color, tw) {
            if (!gem) return null;
            var idx = (gem < 0) ? (((_color(color) - 1) % GEMS) + 1) : gem;
            return this.makeGem(idx, tw);
        },

        /** Icon booster: 'swap' | 'hammer' | 'undo'. Ảnh trắng nên tint được. */
        makeIcon: function (name, tw) {
            for (var i = 0; i < ICONS.length; i++) {
                if (ICONS[i] === name) return _make('ico_' + name, tw);
            }
            cc.log('BBAssets: khong co icon ' + name);
            return _make('ico_' + ICONS[0], tw);
        },

        /** Bề ngang gốc của ảnh khối — chỗ khác cần tính tỉ lệ thì hỏi ở đây, đừng đoán. */
        nativeBlock: function () { return NATIVE_BLOCK; }
    };
})();
