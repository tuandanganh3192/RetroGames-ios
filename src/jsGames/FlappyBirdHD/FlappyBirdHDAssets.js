/**
 * FlappyBirdHDAssets.js — nơi DUY NHẤT biết vai trò nào ứng với khung hình nào.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * MỘT SPRITESHEET, KHÔNG PHẢI 26 FILE RỜI
 *
 * res/FlappyBirdHD chỉ có hai file: fbh_atlas.png và fbh_atlas.plist. Cả 26 ảnh
 * gốc nằm trong đó, sinh ra bằng `python tools/pack_flappybird_atlas.py` (chạy
 * lại được, `--verify` đối chiếu lại được).
 *
 * Vì sao không nạp 26 file rời:
 *   • 26 texture = 26 lần đổi texture mỗi khung hình. Chim + ống + đất + nền +
 *     4-5 chữ số điểm là chừng ấy lệnh vẽ không gộp được. Một sheet thì cả màn
 *     gom về gần như một batch.
 *   • 26 file trên CDN là 26 request HTTP lúc người chơi chạm ô game. Một sheet
 *     25 KB là một request.
 *
 * Hai tấm nền 288x512 VẪN nằm trong sheet chứ không tách ra: chúng chỉ chiếm
 * 0.29 MP, vừa gọn trong sheet 1024x1024 cùng 24 khung còn lại. Nhờ vậy lúc trời
 * chuyển từ ngày sang đêm giữa ván, việc phải làm chỉ là đổi spriteFrame — không
 * có cú nạp file nào chen vào giữa lúc đang chơi.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * LỌC ĐIỂM GẦN (NEAREST), VÀ VÌ SAO PHẢI ĐẶT TAY
 *
 * cocos đặt mặc định GL_LINEAR. Bộ art này bị phóng 1.736 lần, LINEAR ở cỡ đó
 * biến nét viền đen 1 px của bản gốc thành một vệt xám mờ — mất đúng cái làm
 * nên bộ mặt pixel art. NEAREST giữ cạnh sắc.
 *
 * NEAREST an toàn ở đây là nhờ script pack đã đắp VIỀN NỐI 2 px quanh mỗi khung
 * (xem chú thích trong tools/pack_flappybird_atlas.py): kể cả khi phép nhân
 * 1.736 làm GPU lấy trượt ra ngoài mép khung nửa điểm ảnh, thứ nó gặp vẫn là
 * bản sao của chính pixel mép đó, không phải khung bên cạnh.
 *
 * Hằng số lấy từ `gl` (jsb_opengl_constants.js) chứ không phải `cc.NEAREST` —
 * cc.NEAREST KHÔNG tồn tại trong bản dựng này, dùng nó là truyền undefined
 * xuống native và hỏng im lặng.
 */

var FBHAssets = (function () {

    var DIR   = 'res/FlappyBirdHD/';
    var PNG   = DIR + 'fbh_atlas.png';
    var PLIST = DIR + 'fbh_atlas.plist';

    // Tên khung = ĐÚNG tên file gốc. Xem chú thích SOURCES trong script pack:
    // giữ nguyên tên để bảng "26 ảnh dùng ở đâu" đối chiếu được trực tiếp.
    var F = {
        bgDay:    'background-day.png',
        bgNight:  'background-night.png',
        base:     'base.png',
        pipeDay:  'pipe-green.png',
        pipeNight:'pipe-red.png',
        message:  'message.png',
        gameover: 'gameover.png'
    };

    var _ready = false;

    function _nearest(tex) {
        if (!tex || !tex.setTexParameters) return;
        try {
            var N = (typeof gl !== 'undefined' && gl.NEAREST) ? gl.NEAREST : 0x2600;
            var C = (typeof gl !== 'undefined' && gl.CLAMP_TO_EDGE) ? gl.CLAMP_TO_EDGE : 0x812F;
            tex.setTexParameters(N, N, C, C);
        } catch (e) {
            cc.log('FBHAssets: khong dat duoc NEAREST: ' + e);
        }
    }

    return {

        /**
         * Nạp sheet. Gọi được nhiều lần, lần sau không làm gì.
         *
         * Nạp texture TRƯỚC rồi mới addSpriteFrames(plist, png): cần có đối
         * tượng texture trong tay để đặt NEAREST, mà nếu để addSpriteFrames tự
         * nạp thì texture sinh ra bên trong native và không có đường nào với
         * tới. Gọi hai đối số nên native lấy đúng bản vừa nạp trong cache chứ
         * không nạp lần thứ hai.
         */
        preload: function () {
            if (_ready) return;
            var tex = cc.textureCache.addImage(PNG);
            _nearest(tex);
            cc.spriteFrameCache.addSpriteFrames(PLIST, PNG);
            _ready = true;
        },

        ready: function () { return _ready; },

        NAMES: F,

        /** cc.SpriteFrame theo tên khung, null nếu không có. */
        frame: function (name) {
            this.preload();
            var f = cc.spriteFrameCache.getSpriteFrame(name);
            if (!f) cc.log('FBHAssets: khong co khung ' + name);
            return f;
        },

        /** cc.Sprite theo tên khung. Anchor mặc định (0.5, 0.5). */
        make: function (name) {
            var f = this.frame(name);
            return f ? new cc.Sprite(f) : new cc.Sprite();
        },

        /** Ba khung vỗ cánh của một màu chim, theo thứ tự up / mid / down. */
        birdFrames: function (id) {
            return [
                this.frame(id + 'bird-upflap.png'),
                this.frame(id + 'bird-midflap.png'),
                this.frame(id + 'bird-downflap.png')
            ];
        },

        /** Ảnh ống của một màn: 'green' ban ngày, 'red' ban đêm. */
        pipeFrame: function (night) {
            return this.frame(night ? F.pipeNight : F.pipeDay);
        },

        bgFrame: function (night) {
            return this.frame(night ? F.bgNight : F.bgDay);
        },

        // ── BẢNG ĐIỂM DỰNG BẰNG SPRITE SỐ ────────────────────────────
        //
        // Vì sao không dùng ccui.Text / cc.LabelTTF cho điểm: bộ art gốc CÓ SẴN
        // mười chữ số vẽ tay (0.png..9.png), viền đen dày, đọc được trên cả trời
        // sáng lẫn trời tối. Đó là lý do mười file ấy tồn tại. Thay bằng font
        // 8-bit chung của app là chỗ duy nhất trên màn hình nhìn ra ngay là
        // "không thuộc về game này".
        //
        // Chữ số '1' rộng 16, chín chữ còn lại rộng 24 — nên bề ngang phải cộng
        // từng chữ một, không nhân số chữ với một bề rộng chung.

        /** Bề ngang (đơn vị ảnh) của một con số nếu dựng bằng sprite số. */
        numberWidth: function (n) {
            var s = String(Math.max(0, Math.round(n)));
            var w = 0;
            for (var i = 0; i < s.length; i++) {
                var f = this.frame(s.charAt(i) + '.png');
                w += f ? f.getOriginalSize().width : 24;
                if (i) w += 1;   // khe 1 px giữa hai chữ, đúng như bản gốc
            }
            return w;
        },

        /**
         * Node chứa con số, canh giữa quanh gốc toạ độ của chính nó.
         *
         * Con sprite đặt bằng ĐƠN VỊ ẢNH và giữ scale 1: hàm gọi đặt scale cho
         * cả node (fbhPlace), nên mọi thứ bên trong tự lên đúng cỡ. Đừng ai
         * nhân FBH.S vào đây lần nữa — đó là cách nhanh nhất để có một bảng
         * điểm to gấp ba lần con chim.
         */
        makeNumber: function (n) {
            var node = new cc.Node();
            this.setNumber(node, n);
            return node;
        },

        /** Ghi lại con số vào một node đã dựng. Dựng lại từ đầu — mỗi ván chỉ
         *  gọi vài chục lần, không đáng để giữ cache chữ số. */
        setNumber: function (node, n) {
            node.removeAllChildren(true);
            var s = String(Math.max(0, Math.round(n)));
            var total = this.numberWidth(n);
            var x = -total / 2;
            for (var i = 0; i < s.length; i++) {
                var f = this.frame(s.charAt(i) + '.png');
                if (!f) continue;
                var w = f.getOriginalSize().width;
                var sp = new cc.Sprite(f);
                sp.setPosition(x + w / 2, 0);
                node.addChild(sp);
                x += w + 1;
            }
            node.__fbhW = total;
        }
    };
})();
