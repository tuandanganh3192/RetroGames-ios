/**
 * Lines7Assets — nơi DUY NHẤT biết vai trò nào ứng với file ảnh nào.
 *
 * Cùng lý do tồn tại như BBAssets/BQAssets/GWAssets: mọi PNG trong res/Lines7 là
 * hàng trích từ một app thương mại (tools/extract_lines7_art.py ghi rõ từng file
 * lấy từ đâu). Có ngày phải thay bằng đồ tự vẽ. Nếu lớp game gọi thẳng
 * 'res/Lines7/l7_undo.png' thì hôm đó phải đục lại cả game.
 *
 * ══ BỘ ART NÀY MỎNG, VÀ ĐÓ LÀ SỰ THẬT VỀ BẢN GỐC CHỨ KHÔNG PHẢI LÀM THIẾU ══
 *
 * 7x7 Remake không có lấy MỘT file ảnh nào của game: assets/ chỉ có dexopt, cả
 * cây giải nén còn đúng 4 file ảnh và cả 4 đều là icon hệ thống Android/Google,
 * res/layout/ trống vì app viết bằng Jetpack Compose, và hai file dex chiếm
 * 6,4/6,5 MB của cả gói. Bàn cờ với viên bóng vẽ bằng Compose Canvas, màu nằm
 * dưới dạng hằng số trong dex.
 *
 * Nên thứ DUY NHẤT lấy ra được dưới dạng ảnh là 11 vector XML trong res/drawable.
 * Chúng là art thật của bản gốc. Phần còn lại — màu bóng, màu nền, độ bo góc, khe
 * ô, nhịp hoạt ảnh — không nằm ở đây mà nằm trong Lines7Defs.js, mỗi hằng số có
 * ghi lớp và dòng đã lấy ra.
 *
 * ══ HAI CÁI BẪY ĐÃ TRÁNH SẴN ══
 *
 * 1. ICON GỐC LÀ ICON TỐI. Bảy cái nét đen (#000000) và ba cái xám (#5f6368) —
 *    bản gốc đặt chúng trên nền SÁNG (#F0F0F0). Lớp vẽ của clone đang nền tối,
 *    đặt thẳng lên là gần như vô hình. Nên makeIcon nhận màu và tô lại; nó là
 *    cc.Sprite thường nên setColor CHẠY THẬT (bẫy JSB "setColor/setOpacity không
 *    tin được" chỉ dính ccui.Scale9Sprite / DrawNode / ccui.Text).
 *
 *    Tô màu chỉ đúng khi ảnh gốc là ĐEN hoặc TRẮNG thuần: setColor nhân từng kênh.
 *    Ảnh xám #5f6368 nhân với trắng ra lại #5f6368 chứ không sáng lên. Nên
 *    makeIcon dựng sprite rồi nhân màu, và ai cần trắng tinh thì phải biết ba
 *    icon xám (back/close/arrow_right/undo) sẽ ra tối hơn yêu cầu — đó là lý do
 *    ICON_GRAY tồn tại, để chỗ gọi tra được mà bù.
 *
 * 2. LOGO ĐÃ BỊ CẮT LỀ, CÁC ICON KHÁC THÌ KHÔNG. ic_launcher_foreground khai
 *    108x108 nhưng hình chỉ nằm trong ô 32x40 ở giữa (vùng an toàn bắt buộc của
 *    adaptive icon). Script trích đã cắt lề cho riêng nó. Nghĩa là logo lấp đầy
 *    khung ảnh, còn 10 icon kia vẫn còn lề riêng của bộ Material — đừng canh hai
 *    loại này bằng cùng một cỡ.
 */

var L7Assets = (function () {

    var DIR    = 'res/Lines7/';
    var PREFIX = 'l7_';

    // Mọi PNG đều xuất ở 128 px (xem SIZE trong tools/extract_lines7_art.py).
    // Giữ ở đây để chỗ nào cần tính tỉ lệ thì hỏi, đừng đoán.
    var NATIVE = 128;

    /**
     * Vai trò -> tên file. Vai trò lấy đúng theo cách bản gốc dùng, đọc được từ
     * h9/c.java: ic_thumbs_up gắn R.string.rate, ic_grid gắn
     * R.string.more_apps_by_developer, ic_mail gắn R.string.feedback.
     */
    var ICONS = {
        back:     'back',        // nút lùi / về sảnh
        close:    'close',       // nút đóng popup
        coffee:   'coffee',      // ủng hộ tác giả — nay kiêm mặt đồng xu, xem makeCoin
        grid:     'grid',        // game khác
        info:     'info',        // hướng dẫn chơi
        chevron:  'arrow_right', // mũi tên cuối một dòng bấm được
        mail:     'mail',        // góp ý
        sound:    'sound',       // bật/tắt tiếng
        rate:     'thumbs_up',   // đánh giá
        undo:     'undo',        // hoàn tác (nét xám gốc)
        /**
         * Bản TRẮNG của đúng cái mũi tên undo gốc — không phải hình vẽ mới, chỉ là
         * l7_undo.png bị ép mọi kênh RGB về 255 và giữ nguyên alpha.
         *
         * Sinh ra vì bẫy số 1 ở đầu file: setColor NHÂN từng kênh, nên nét xám
         * #5f6368 không bao giờ sáng lên được. Nút booster trong ván đổi nền theo
         * ba trạng thái (xanh / hổ phách khi nạp / xám khi thiếu tiền) nên icon
         * phải tô được thành BẤT KỲ màu nào — chỉ ảnh trắng làm được điều đó
         * (trắng × màu = màu). Ảnh xám chỉ tô được ra thứ tối hơn xám.
         */
        undoLight: 'undo_w'
    };

    // Bốn icon vẽ bằng nét XÁM #5f6368, bảy cái còn lại nét ĐEN. Quan trọng vì
    // setColor là phép NHÂN: tô trắng lên ảnh xám vẫn ra xám.
    var ICON_GRAY = { back: 1, close: 1, chevron: 1, undo: 1 };

    var _ready = false;

    function _path(name) { return DIR + PREFIX + name + '.png'; }

    function _allPaths() {
        var out = [], k;
        for (k in ICONS) { if (ICONS.hasOwnProperty(k)) out.push(_path(ICONS[k])); }
        out.push(_path('logo'));
        return out;
    }

    /** Dựng sprite rồi co về bề ngang tw. tw <= 0 giữ nguyên cỡ gốc. */
    function _make(name, tw) {
        var sp = new cc.Sprite(_path(name));
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__l7Name = name;
        return sp;
    }

    /**
     * Thanh dày nối hai điểm — dùng thay cho drawSegment vì bốn đỉnh tự tính thì
     * biết chắc hình ra sao, còn drawSegment mỗi bản JSB bo đầu một kiểu.
     *
     * drawPoly chứ KHÔNG drawSolidPoly: JSB không có drawSolidPoly, gọi vào là ném
     * lỗi im trong bản release và icon biến mất. Bề rộng viền để 0 nên chỉ còn ruột.
     * Hình quạt tam giác của drawPoly chỉ tô đúng đa giác lồi — thanh này là hình
     * bình hành nên an toàn.
     */
    function _bar(dn, x1, y1, x2, y2, w, col) {
        var dx = x2 - x1, dy = y2 - y1;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len < 0.001) return;
        var nx = -dy / len * w * 0.5, ny = dx / len * w * 0.5;
        dn.drawPoly([cc.p(x1 + nx, y1 + ny), cc.p(x2 + nx, y2 + ny),
                     cc.p(x2 - nx, y2 - ny), cc.p(x1 - nx, y1 - ny)], col, 0, col);
    }

    function _rect(dn, x, y, w, h, col) {
        dn.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                    col, 0, col);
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
         * Icon giao diện. `id` là một khoá của ICONS ('undo', 'sound', 'info'...).
         * `rgb` là mảng [r,g,b] tuỳ chọn để tô lại — bỏ trống thì giữ màu gốc.
         *
         * Trả null nếu không có icon nào cho vai trò đó. Chỗ gọi PHẢI kiểm null:
         * bản gốc chỉ có 11 hình, nên phần lớn nút của clone không có icon thật và
         * phải tự xoay xở bằng chữ. Trả về một icon sai vai trò còn tệ hơn không
         * trả gì — nó đưa vào game một hình mà bản gốc chưa từng dùng ở đó.
         */
        makeIcon: function (id, tw, rgb) {
            if (!ICONS.hasOwnProperty(id)) return null;
            var sp = _make(ICONS[id], tw);
            if (rgb) sp.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
            return sp;
        },

        /** Có icon thật cho vai trò này không — hỏi trước khi dựng bố cục nút. */
        hasIcon: function (id) { return ICONS.hasOwnProperty(id); },

        /**
         * Nét của icon này là xám #5f6368 (true) hay đen (false).
         * Cần biết vì setColor nhân màu: muốn icon xám sáng trắng thì phải tô một
         * màu SÁNG HƠN trắng, mà không có màu nào như thế — phải đổi ảnh nguồn.
         */
        isGray: function (id) { return !!ICON_GRAY[id]; },

        /**
         * Logo "7" của bản gốc — chữ số 7 ghép từ năm mảnh, và năm mảnh đó tô
         * bằng ĐÚNG năm màu bóng của game. Đây là bằng chứng độc lập thứ hai cho
         * bảng màu trong Lines7Defs.js: hai chỗ khác nhau trong cùng một APK
         * (j9/j.java và ic_launcher_foreground.xml) cho cùng năm mã màu.
         *
         * KHÔNG tô lại logo — nó là ảnh nhiều màu, setColor sẽ nhân bẹp cả năm.
         */
        makeLogo: function (tw) { return _make('logo', tw); },

        /** Icon booster. Chỉ 'undo' có hình thật trong bản gốc; hai cái kia trả null. */
        makeBooster: function (id, tw, rgb) {
            return (id === 'undo') ? this.makeIcon('undo', tw, rgb) : null;
        },

        /**
         * ĐỒNG XU — icon đơn vị tiền tệ dùng chung cho cả sảnh lẫn trong ván.
         *
         * Trước đây tiền tệ là một Ô VUÔNG hổ phách trơn, tức là trông y hệt viên
         * bóng màu vàng trên bàn cờ; người chơi nhìn con số cạnh nó mới đoán ra đấy
         * là tiền. Nay là đĩa tròn hổ phách + tách cà phê của bản gốc dập nổi lên,
         * nên nó vừa tròn (khác hẳn mọi thứ hình vuông trong game) vừa có nghĩa.
         *
         * Chọn l7_coffee.png vì đây là ART GỐC THẬT, và trong app gốc chính nó là
         * nút "ủng hộ tác giả" — tức bản thân bản gốc đã dùng hình này làm biểu
         * tượng tiền. Cả res/ của các game khác đều có đồng xu nhưng là xu 3D bóng
         * bẩy (BlockBlast/PocketSort) hay viên ngọc đỏ (BrickQuest), lạc hẳn khỏi
         * kiểu phẳng Metro của Lines7 — chi tiết chỗ tìm ghi trong báo cáo.
         *
         * Tách cà phê là ảnh ĐEN thuần nên KHÔNG tô lại: đen trên hổ phách đọc rõ ở
         * mọi skin, mà setColor có nhân kiểu gì thì đen vẫn hoàn đen.
         *
         * `d` là ĐƯỜNG KÍNH. Trả về cc.Node có neo giữa, thả vào đâu cũng được.
         */
        makeCoin: function (d) {
            var n  = new cc.Node();
            var dn = new cc.DrawNode();
            var r  = d * 0.5;
            dn.drawDot(cc.p(0, 0), r,
                       cc.color(L7_TILE[3][0], L7_TILE[3][1], L7_TILE[3][2]));
            // Ruột sáng lệch lên trên, chừa lại một vành #E0AB56 sẫm hơn làm viền.
            // Cần cái viền đó vì đồng xu có lúc nằm ngay trên nền hổ phách (ô ngày
            // đã nhận của trang điểm danh) và sẽ tan vào nền nếu thiếu.
            dn.drawDot(cc.p(0, r * 0.05), r * 0.88, cc.color(255, 214, 102));
            n.addChild(dn, 0);
            var sp = _make(ICONS.coffee, d * 0.62);
            n.addChild(sp, 1);
            n.setContentSize(cc.size(d, d));
            return n;
        },

        /**
         * BỐN ICON BOOSTER, vẽ vào DrawNode có sẵn của chỗ gọi (#302).
         *
         * Ở đây chứ không phải trong Lines7Lobby.js vì giờ CẢ HAI nơi cần chúng:
         * trang HOW TO PLAY của sảnh và bốn nút dưới bàn cờ. Hai bản vẽ riêng thì
         * sớm muộn cũng lệch nhau, mà người chơi học icon ở trang hướng dẫn rồi đi
         * tìm đúng cái icon đó ở thanh nút — lệch một cái là hỏng cả bài học.
         *
         * MỌI NÉT ĐỀU MỘT MÀU `rgb` (chỉ khác độ mờ). Cố ý: nút trong ván đổi nền
         * ba trạng thái, icon nhiều màu sẽ có trạng thái tiệp nền. Một màu thì chỗ
         * gọi chỉ việc truyền màu chữ của nút vào là icon luôn tương phản đúng.
         *
         * `host` là node để gắn sprite (chỉ 'undo' cần, ba cái kia vẽ hết bằng nét).
         * Trả về true nếu vẽ được — sai id thì trả false chứ không vẽ bừa.
         */
        drawBoosterIcon: function (dn, host, id, cx, cy, r, rgb) {
            var ink = cc.color(rgb[0], rgb[1], rgb[2]);
            var dim = cc.color(rgb[0], rgb[1], rgb[2], 95);

            if (id === 'recolor') {
                // Ô vuông bị cắt chéo: nửa đậm là màu mới, nửa mờ là màu cũ.
                dn.drawPoly([cc.p(cx - r, cy - r), cc.p(cx + r, cy - r),
                             cc.p(cx - r, cy + r)], ink, 0, ink);
                dn.drawPoly([cc.p(cx + r, cy - r), cc.p(cx + r, cy + r),
                             cc.p(cx - r, cy + r)], dim, 0, dim);
                return true;
            }

            if (id === 'phase') {
                // Bức tường có khe + mũi tên xuyên qua khe.
                var wb = r * 0.30;
                _rect(dn, cx - wb * 0.5, cy + r * 0.30, wb, r * 0.70, dim);
                _rect(dn, cx - wb * 0.5, cy - r, wb, r * 0.70, dim);
                _bar(dn, cx - r, cy, cx + r * 0.30, cy, r * 0.30, ink);
                dn.drawPoly([cc.p(cx + r * 0.22, cy - r * 0.46),
                             cc.p(cx + r, cy),
                             cc.p(cx + r * 0.22, cy + r * 0.46)], ink, 0, ink);
                return true;
            }

            if (id === 'remove') {
                // Viên bóng (ô vuông mờ) bị gạch chéo hai nét.
                _rect(dn, cx - r, cy - r, r * 2, r * 2, dim);
                _bar(dn, cx - r * 0.62, cy - r * 0.62, cx + r * 0.62, cy + r * 0.62,
                     r * 0.30, ink);
                _bar(dn, cx - r * 0.62, cy + r * 0.62, cx + r * 0.62, cy - r * 0.62,
                     r * 0.30, ink);
                return true;
            }

            if (id === 'undo') {
                // Mũi tên gốc, bản trắng, tô lại thành `rgb`. Xem chú thích undoLight.
                if (!host) return false;
                var sp = this.makeIcon('undoLight', r * 2.1, rgb);
                if (!sp) return false;
                sp.setPosition(cx, cy);
                host.addChild(sp, 5);
                return true;
            }

            return false;
        },

        /** Bề ngang gốc của mọi PNG ở đây. Cần tỉ lệ thì hỏi, đừng đóng cứng số. */
        native: function () { return NATIVE; }
    };
})();
