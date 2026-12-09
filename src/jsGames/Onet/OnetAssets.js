/**
 * OnetAssets — nơi DUY NHẤT biết vai trò nào ứng với file ảnh nào.
 *
 * Cùng lý do tồn tại như BBAssets/BQAssets: 88 file PNG gốc trong res/Onet là hàng
 * trích từ APK com.onet.plus (xem tools/extract_onet_art.py để biết từng file
 * lấy từ đâu, và chạy `python tools/extract_onet_art.py --verify` để kiểm lại).
 * Có ngày phải thay bằng đồ tự vẽ. Nếu lớp game gọi thẳng
 * 'res/Onet/on_icon_2_07.png' thì hôm đó phải đục lại cả game.
 *
 * Ba điều về bộ ảnh này, cả ba đều đã suýt làm hỏng việc:
 *
 *  - Ảnh con vật gốc 128x128, nhưng ô lúc chạy chỉ 31..64 đơn vị tuỳ màn và tuỳ
 *    tỉ lệ máy, và chỉ biết sau khi onLayout() chạy. Nên tỉ lệ co tính LÚC CHẠY
 *    từ bề rộng THẬT của texture (xem _make), không đóng cứng hằng số nào.
 *
 *  - ═══ GIỜ CÓ HAI BỘ ICON, NGƯỜI CHƠI TỰ CHỌN ═══
 *    Bản trước của file này CHỈ lấy bộ 2 và ghi rõ "bộ 1 là sprite Pokémon,
 *    không lấy". Quyết định đó đã bị đảo ngược theo yêu cầu của chủ dự án ("có
 *    bộ pokemon không, có thì dùng nhé"). Nên res/Onet giờ có đủ 36 ảnh của cả
 *    hai bộ, và SET đổi được lúc chạy qua setSet() — sảnh đọc lựa chọn từ
 *    ONProfile.iconSet().
 *    Bản gốc thì ghim cứng bộ 2 (GameActivity.java:180 đặt G = 2) và chỉ mở bộ 1
 *    qua menu cheat ẩn. Ở đây nó là một tính năng bình thường.
 *
 *  - ═══ LINH VẬT MÀN CHỜ ĐÃ QUAY LẠI ═══
 *    Bản trước của chú thích này ghi "img_start.png ... vẫn bỏ ... sảnh mới không
 *    có chỗ cho một linh vật to". Quyết định đó ĐÃ BỊ ĐẢO NGƯỢC theo yêu cầu mới
 *    của chủ dự án ("lấy resource từ bản gốc ... tận dụng hết những gì resource
 *    gốc có"), và hoá ra chỗ vẫn có: sảnh được dựng lại bám theo start_view.xml,
 *    nơi bản gốc đặt cột nút bên TRÁI và linh vật bên PHẢI. Nửa phải của màn ngang
 *    trước đây bỏ trống — giờ là chỗ của nó.
 *    File nằm ở res/Onet/on_hero.png (chép từ drawable/img_start.png) và khai
 *    trong UI[] như mọi ảnh khác, để nó được nạp trước cùng một lượt.
 *    Dải con vật heroIcons() VẪN GIỮ, đặt ngay dưới linh vật: nó làm việc mà linh
 *    vật không làm được, là cho thấy BỘ ẢNH ĐANG CHỌN trông ra sao.
 *
 * Ô bàn cờ KHÔNG có texture. border_icon_1_4.xml của bản gốc là <shape>, không
 * phải bitmap — xem chú thích màu trong OnetDefs.js. Ô vẽ bằng cc.DrawNode.
 */

var ONAssets = (function () {

    var DIR    = 'res/Onet/';
    var PREFIX = 'on_';

    // Hai bộ ảnh, mỗi bộ đủ 36 con. Nhãn để hiển thị nằm luôn ở đây vì đây là
    // nơi duy nhất biết bộ nào là bộ nào — sảnh chỉ việc đọc setList().
    // Nhãn thuần ASCII: font bundle không có glyph nào khác.
    var SETS = [
        { id: 1, label: 'POKEMON' },
        { id: 2, label: 'ANIMALS' }
    ];
    var SET = 2;            // mặc định = bộ bản gốc dùng thật (GameActivity:180)
    var ICON_N = 36;        // đúng ON_TYPES

    // Bề ngang gốc của ảnh con vật. Giữ ở đây chứ không rải trong lớp game: thay
    // bộ art là sửa đúng một chỗ này.
    var NATIVE_ICON = 128;

    // Ảnh UI, tên trong repo -> ý nghĩa. Tên ĐẶT THEO CÁI ẢNH VẼ GÌ, không theo
    // tên file gốc: bản gốc đặt nhầm play.png thành hai vạch tạm dừng và
    // pause.png thành hình tam giác (xác nhận bằng layout/game_view.xml, nơi
    // imageViewPause lại lấy @drawable/play). Đã soi mắt cả hai ảnh.
    //
    // ═══ MỘT NGOẠI LỆ ĐÃ BIẾT: BỐN ẢNH ÂM THANH ═══
    // Quy tắc trên KHÔNG áp được cho bốn tên music_on/music_off/sfx_on/sfx_off —
    // chúng bị đặt ngược nhau và đã lỡ lên CDN:
    //     music_on / music_off -> cái LOA (và loa gạch chéo)
    //     sfx_on   / sfx_off   -> NỐT NHẠC
    // Đổi tên bây giờ là mọi bản clone đang chạy phải tải lại toàn bộ blob, nên
    // giữ nguyên tên và ghi lại ở đây. Nơi gọi phải biết mà chọn cho đúng —
    // bảng tạm dừng của màn chơi lấy 'music_on' để ra cái loa (xem _setPause
    // trong OnetGameLayer.js).
    //
    // HAI TÊN CUỐI KHÔNG PHẢI HÀNG TRÍCH TỪ APK, mà là ảnh tự vẽ thêm (dựng bằng
    // PIL, 128x128 cho khớp cỡ gốc). Ghi rõ ở đây để sau này không ai đi tìm
    // chúng trong tools/extract_onet_art.py:
    //   - ic_timer: đồng hồ cát cho nút "+30s". Bản gốc không có ảnh nào mang
    //     nghĩa thời gian; nút này từng mượn on_save.png, mà đó là cái ĐĨA MỀM
    //     (biểu tượng LƯU) nên người chơi đọc sai hẳn nghĩa nút.
    //   - ic_lock: ổ khoá cho màn chưa mở ở sảnh.
    // on_save.png vẫn giữ trong danh sách: nó là ảnh gốc, còn dùng được chỗ khác.
    //
    // 'hero' là drawable/img_start.png của bản gốc — linh vật đứng ở sảnh. Nó
    // không phải nút nên nằm cuối danh sách, nhưng vẫn khai ở đây chứ không nạp
    // riêng: có tên trong UI[] thì preload() gánh luôn, còn gọi thẳng
    // new cc.Sprite('res/Onet/on_hero.png') là JSB nạp đồng bộ 36 KB ngay trong
    // khung hình dựng sảnh.
    var UI = [
        'btn_play', 'btn_pause', 'btn_replay', 'btn_exit', 'btn_hint',
        'music_on', 'music_off', 'sfx_on', 'sfx_off',
        'level', 'score', 'gift', 'save',
        'ic_close', 'ic_check', 'ic_settings',
        'ic_timer', 'ic_lock',
        'hero'
    ];

    var DEFAULT_CELL = 44;
    var _cell = DEFAULT_CELL;
    var _ready = false;

    function _path(name) { return DIR + PREFIX + name + '.png'; }

    /** 1..36, quay vòng. Loại quân trong lưới là 1-based nên không trừ đi đâu cả. */
    function _type(i) {
        i = Math.round(i || 1);
        if (i < 1) i = 1;
        if (i > ICON_N) i = ((i - 1) % ICON_N) + 1;
        return i;
    }

    /** Tên file có ĐỆM SỐ 0: on_icon_2_07.png, không phải _7. Trích ra thế nào thì gọi thế ấy. */
    function _iconName(i, set) {
        var n = _type(i);
        return 'icon_' + (set || SET) + '_' + (n < 10 ? '0' + n : '' + n);
    }

    /**
     * Nạp trước CẢ HAI bộ, không chỉ bộ đang chọn.
     *
     * 36 ảnh thừa là ~180 KB texture — rẻ. Nạp lười thì lúc người chơi bấm đổi
     * bộ ở sảnh, JSB phải nạp đồng bộ 36 file ngay trong khung hình đó và cả sảnh
     * đứng hình một nhịp. Cái đó người chơi đọc thành "app lag", không đọc thành
     * "đang tải".
     */
    function _allPaths() {
        var out = [], i, s;
        for (s = 0; s < SETS.length; s++) {
            for (i = 1; i <= ICON_N; i++) out.push(_path(_iconName(i, SETS[s].id)));
        }
        for (i = 0; i < UI.length; i++) out.push(_path(UI[i]));
        return out;
    }

    /** Dựng sprite rồi co về bề ngang tw. tw <= 0 giữ nguyên cỡ gốc. */
    function _make(name, tw) {
        var sp = new cc.Sprite(_path(name));
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__onName = name;
        return sp;
    }

    return {

        /**
         * Nạp trước 90 ảnh (36 x 2 bộ con vật + 18 ảnh UI).
         *
         * Phải nạp TRƯỚC khi dựng bàn: 144 ô dựng sprite cùng lúc, nếu texture
         * chưa có thì JSB nạp đồng bộ từng file ngay trong khung hình đó và
         * người chơi thấy một cú khựng dài lúc vào màn.
         */
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_allPaths(), function () {
                _ready = true;
                if (cb) cb();
            });
        },

        ready: function () { return _ready; },

        /**
         * Đổi bộ con vật đang dùng. Số lạ thì lờ đi thay vì ném lỗi: giá trị này
         * đến từ localStorage, mà localStorage của bản cũ hoặc của người nghịch
         * console có thể chứa bất cứ thứ gì. Ném lỗi ở đây là chết cả sảnh.
         */
        setSet: function (n) {
            for (var i = 0; i < SETS.length; i++) {
                if (SETS[i].id === n) { SET = n; return true; }
            }
            return false;
        },

        set: function () { return SET; },

        /** Danh sách bộ cho sảnh dựng nút chọn. Trả bản sao để sảnh không sửa được. */
        setList: function () {
            var out = [];
            for (var i = 0; i < SETS.length; i++) {
                out.push({ id: SETS[i].id, label: SETS[i].label });
            }
            return out;
        },


        /**
         * Khai báo cỡ một ô lưới lúc chạy. Gọi TRƯỚC mọi makeTile, nếu không cả
         * bàn vẽ theo cỡ mặc định và lệch khỏi lưới toán.
         */
        setCell: function (px) { _cell = (px > 0) ? px : DEFAULT_CELL; },

        cell: function () { return _cell; },

        /**
         * Ảnh con vật loại 1..36, co về ON_ICON_R lần cỡ ô.
         *
         * Vì sao 0,86 chứ không 1,0: ảnh gốc tràn sát mép khung 128x128, dán đầy
         * ô thì hai con cạnh nhau dính liền thành một mảng màu, mắt không tách
         * được ô. Bản gốc né chuyện này bằng padding của ImageView
         * (game_imageView_size trong values-large/dimens.xml lớn hơn ảnh). Vùng
         * CHẠM thì vẫn trọn ô — xem onCellAt trong OnetDefs.js.
         */
        makeTile: function (type) {
            return _make(_iconName(type), Math.floor(_cell * ON_ICON_R));
        },

        /** Con vật ở cỡ tuỳ ý — sảnh và popup dùng, nơi không có lưới. */
        makeTileAt: function (type, tw) { return _make(_iconName(type), tw); },

        /**
         * Con vật của MỘT BỘ CỤ THỂ, bất kể đang chọn bộ nào.
         * Chỉ popup chọn bộ cần cái này: nó phải hiện cả hai bộ cạnh nhau để
         * người chơi so, mà makeTileAt thì luôn vẽ theo bộ hiện tại.
         */
        makeTileOfSet: function (set, type, tw) { return _make(_iconName(type, set), tw); },

        /** Ảnh UI theo tên trong UI[]. Tên lạ thì kêu rồi trả nút thoát cho dễ thấy. */
        makeUI: function (name, tw) {
            for (var i = 0; i < UI.length; i++) {
                if (UI[i] === name) return _make(name, tw);
            }
            cc.log('ONAssets: khong co anh UI ' + name);
            return _make('btn_exit', tw);
        },

        /** Có ảnh UI tên này không — lớp gọi tự né thay vì ăn ảnh thay thế. */
        hasUI: function (name) {
            for (var i = 0; i < UI.length; i++) if (UI[i] === name) return true;
            return false;
        },

        /**
         * Vài con vật làm trang trí cho sảnh, chọn TẤT ĐỊNH theo seed.
         *
         * Tất định chứ không ngẫu nhiên: sảnh dựng lại mỗi lần thoát màn chơi, để
         * ngẫu nhiên thì mỗi lần quay về lại thấy một bộ khác, đọc thành "giao
         * diện nhấp nháy". Thuật toán là bước nhảy nguyên tố cùng nhau với 36 nên
         * không bao giờ trùng con.
         */
        heroIcons: function (n, seed) {
            var out = [], step = 7, cur = ((seed || 3) % ICON_N) + 1, i;
            n = Math.min(n || 4, ICON_N);
            for (i = 0; i < n; i++) {
                out.push(cur);
                cur = ((cur - 1 + step) % ICON_N) + 1;
            }
            return out;
        },

        /** Bề ngang gốc của ảnh con vật — chỗ khác cần tính tỉ lệ thì hỏi ở đây, đừng đoán. */
        nativeIcon: function () { return NATIVE_ICON; },

        /** Số loại icon có thật trên đĩa. Lớp logic dùng ON_TYPES; đây để đối chiếu. */
        iconCount: function () { return ICON_N; }
    };
})();
