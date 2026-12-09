/**
 * BrickQuestAssets — lớp nạp ảnh cho Brick Quest.
 *
 * Lý do file này tồn tại giống hệt GalaxyWingAssets: 67 file PNG trong
 * res/BrickQuest/ là hàng trích từ một game thương mại, chỉ để dựng bản chơi
 * được trong lúc phát triển. Có ngày phải thay bằng đồ tự vẽ. Nếu mã game gọi
 * thẳng "res/BrickQuest/bq_tri_bl_7.png" thì hôm đó phải đục lại cả game.
 *
 * Nên: mã game chỉ biết VAI TRÒ — "gạch vuông bậc màu 7", "tam giác góc vuông
 * dưới-trái", "viên +1 bóng". File này là chỗ duy nhất biết vai trò đó ứng với
 * file nào và to bao nhiêu.
 *
 * Hai điểm về tỉ lệ, cả hai đều là chỗ dễ sai:
 *
 *  - Ảnh gốc là 80×80 nhưng ô lưới lúc chạy chỉ khoảng 64 px, và con số đó phụ
 *    thuộc bề ngang màn hình nên KHÔNG biết trước được. Vì vậy tỉ lệ co tính
 *    lúc chạy từ bề ngang THẬT của texture chia cho bề ngang MONG MUỐN, chứ
 *    không đóng cứng một hằng số. Lớp game gọi setBlockWidth() một lần sau khi
 *    đã tính xong cỡ ô; bộ đồ hoạ mới cỡ khác cũng vẫn ra đúng cỡ.
 *
 *  - Đổi bậc màu của một viên gạch KHÔNG được tạo sprite mới. Một ván có tới
 *    ~70 viên và mỗi cú chạm bóng là một lần đổi bậc; tạo lại sprite mỗi lần
 *    nghĩa là vài trăm lần cấp phát + addChild mỗi lượt, đủ để máy cũ tụt
 *    frame ngay giữa lúc đàn bóng đang bay. setSquareTier/setTriTier thay
 *    texture tại chỗ trên đúng sprite cũ.
 */

var BQAssets = (function () {

    var DIR    = 'res/BrickQuest/';
    var PREFIX = 'bq_';

    // Bậc màu chạy 0..10, khớp đúng miền giá trị bqHpColor() trả về.
    var TIERS = 11;

    // Tên dáng tam giác đặt theo GÓC VUÔNG nằm ở đâu — xem BQ_TRI_N trong
    // BrickQuestDefs.js, hai chỗ phải nói cùng một quy ước thì toán va chạm mới
    // khớp cái nhìn thấy.
    var SHAPES = ['bl', 'br', 'tr', 'tl'];

    var SPECIALS = ['laser_h', 'laser_v', 'bomb', 'steel'];

    // Vật phẩm nhặt được. Khác SPECIALS ở chỗ chúng không phải gạch: không nảy
    // bóng, không có máu, và vẽ NHỎ hơn ô lưới (xem ITEM_TW) để mắt tách được
    // ngay "cái này ăn được" khỏi "cái này phải đập".
    var ITEMS = ['plus', 'ball3', 'gem', 'bolt'];

    // Năm màu bóng + một ảnh bóng "đã về đáy" (bq_ball_out) dùng làm bệ phóng.
    var BALL_TIERS = 5;

    /**
     * Bề ngang mong muốn, đơn vị màn chơi.
     *
     * `block` để 0 lúc khởi động và được setBlockWidth() điền vào: cỡ ô chỉ biết
     * sau khi lớp game đọc được bề ngang màn hình. Trước lúc đó mà lỡ gọi make
     * thì rơi về DEFAULT_BLOCK_TW cho khỏi ra sprite to 80 px đè lên nhau.
     */
    var DEFAULT_BLOCK_TW = 64;
    var _blockTW = DEFAULT_BLOCK_TW;

    // Bóng và vật phẩm không ăn theo cỡ ô: chúng phải khớp bán kính va chạm
    // BQ_BALL_R / BQ_PICK_R trong Defs, mà hai số đó là hằng số tuyệt đối.
    // Cộng thêm vài pixel vì ảnh gốc có quầng sáng viền trong suốt.
    //
    // HAI SỐ NÀY BUỘC PHẢI ĐI CÙNG BQ_BALL_R / BQ_PICK_R. Lệch nhau thì hình và
    // vùng va chạm nằm hai chỗ: bóng nảy trước khi chạm gạch, hoặc bóng đi
    // xuyên giữa viên vật phẩm mà không ăn được — cả hai đều là kiểu lỗi người
    // chơi nhìn thấy rõ nhưng không đoán nổi nguyên nhân.
    //   BQ_BALL_R = 13 -> đường kính 26, cộng ~6 px quầng sáng  = 32
    //   BQ_PICK_R = 20 -> đường kính 40, cộng ~6 px quầng sáng  = 46
    var BALL_TW = 32;
    var ITEM_TW = 46;   // dùng chung cho cả bốn vật phẩm, khớp BQ_PICK_R = 20

    var _ready = false;

    function _path(name) {
        return DIR + PREFIX + name + '.png';
    }

    function _tier(t) {
        t = Math.round(t || 0);
        if (t < 0) t = 0;
        if (t > TIERS - 1) t = TIERS - 1;
        return t;
    }

    function _shape(s) {
        for (var i = 0; i < SHAPES.length; i++) if (SHAPES[i] === s) return s;
        return SHAPES[0];
    }

    function _sqName(t)          { return 'sq_' + _tier(t); }
    function _triName(shape, t)  { return 'tri_' + _shape(shape) + '_' + _tier(t); }

    function _allPaths() {
        var out = [], i, s;
        for (i = 0; i < TIERS; i++) out.push(_path(_sqName(i)));
        for (s = 0; s < SHAPES.length; s++) {
            for (i = 0; i < TIERS; i++) out.push(_path(_triName(SHAPES[s], i)));
        }
        for (i = 0; i < SPECIALS.length; i++) out.push(_path(SPECIALS[i]));
        for (i = 0; i < ITEMS.length; i++) out.push(_path(ITEMS[i]));
        for (i = 1; i <= BALL_TIERS; i++) out.push(_path('ball_' + i));
        out.push(_path('ball_out'));
        return out;
    }

    /**
     * Dựng sprite và co về bề ngang mong muốn.
     *
     * Tỉ lệ lấy từ getContentSize() của chính sprite vừa dựng chứ không từ một
     * bảng kích thước: bảng số và ảnh sẽ lệch nhau ngay lần thay đồ hoạ đầu tiên,
     * và lúc đó vùng va chạm vẫn tính theo cỡ ô còn hình thì to nhỏ tuỳ ý.
     * tw <= 0 nghĩa là giữ nguyên cỡ gốc, bên gọi tự lo (vạch chết co ngang riêng).
     */
    function _make(name, tw) {
        var sp = new cc.Sprite(_path(name));
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__bqName = name;
        return sp;
    }

    /**
     * Thay texture của một sprite đã có, giữ nguyên node và vị trí.
     *
     * Phải setTextureRect lại bằng tay: setTexture() không tự cập nhật khung cắt,
     * nên nếu ảnh mới khác cỡ ảnh cũ thì sprite vẫn vẽ theo rect cũ, ra hình bị
     * xén hoặc kéo giãn. Thoát sớm khi tên không đổi vì đây là đường chạy nóng —
     * phần lớn cú chạm bóng không làm đổi bậc màu.
     */
    function _swap(sp, name, tw) {
        if (!sp || sp.__bqName === name) return;
        var tex = cc.textureCache.addImage(_path(name));
        if (!tex) return;
        sp.setTexture(tex);
        var w = tex.getPixelsWide(), h = tex.getPixelsHigh();
        sp.setTextureRect(cc.rect(0, 0, w, h));
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__bqName = name;
    }

    return {

        /** Nạp toàn bộ ảnh rồi gọi cb. Gọi lại lần nữa thì trả về ngay. */
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_allPaths(), function () {
                _ready = true;
                if (cb) cb();
            });
        },

        isReady: function () { return _ready; },

        /**
         * Khai báo bề ngang một ô lưới lúc chạy. Gọi TRƯỚC mọi makeSquare/makeTri,
         * nếu không cả bức tường vẽ theo cỡ mặc định và lệch khỏi lưới va chạm.
         */
        setBlockWidth: function (px) {
            _blockTW = (px > 0) ? px : DEFAULT_BLOCK_TW;
        },

        blockWidth: function () { return _blockTW; },

        makeSquare: function (colorIdx) {
            return _make(_sqName(colorIdx), _blockTW);
        },

        makeTri: function (shape, colorIdx) {
            return _make(_triName(shape, colorIdx), _blockTW);
        },

        /** kind ∈ 'laser_h' | 'laser_v' | 'bomb' | 'steel'. */
        makeSpecial: function (kind) {
            for (var i = 0; i < SPECIALS.length; i++) {
                if (SPECIALS[i] === kind) return _make(kind, _blockTW);
            }
            cc.log('BQAssets: khong co gach dac biet ' + kind);
            return _make(SPECIALS[0], _blockTW);
        },

        /**
         * tier 1..5 là năm màu bóng đang bay; tier 0 trả về ảnh "bóng đã về đáy",
         * dùng vẽ bệ phóng — nhìn khác bóng đang bay nên người chơi không nhầm
         * cái bệ đứng yên với một quả bị kẹt.
         */
        makeBall: function (tier) {
            var t = Math.round(tier || 0);
            if (t <= 0) return _make('ball_out', BALL_TW);
            if (t > BALL_TIERS) t = BALL_TIERS;
            return _make('ball_' + t, BALL_TW);
        },

        /** kind ∈ BQ_ITEM_KINDS ('plus' | 'ball3' | 'gem' | 'bolt'). */
        makeItem: function (kind) {
            for (var i = 0; i < ITEMS.length; i++) {
                if (ITEMS[i] === kind) return _make(kind, ITEM_TW);
            }
            cc.log('BQAssets: khong co vat pham ' + kind);
            return _make(ITEMS[0], ITEM_TW);
        },

        isItem: function (kind) {
            for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i] === kind) return true;
            return false;
        },

        // Vạch chết KHÔNG còn là sprite. bq_cutline.png là một mẩu nâu đặc, kéo
        // giãn hết bề ngang sân thì thành một thanh gỗ liền khối nằm ngay trên bệ
        // phóng, mắt đọc ra cái sàn thứ hai chứ không phải mức thua. Giờ lớp game
        // tự vẽ nét đứt đỏ — xem _drawCutline bên BrickQuestGameLayer. File ảnh
        // vẫn nằm trong res/BrickQuest, chưa xoá.

        setSquareTier: function (sp, colorIdx) {
            _swap(sp, _sqName(colorIdx), _blockTW);
        },

        setTriTier: function (sp, shape, colorIdx) {
            _swap(sp, _triName(shape, colorIdx), _blockTW);
        }
    };
})();
