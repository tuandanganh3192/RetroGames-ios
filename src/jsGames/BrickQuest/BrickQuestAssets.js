/**
 * BrickQuestAssets — lớp nạp ảnh cho Brick Quest.
 *
 * Mã game chỉ biết VAI TRÒ — "gạch vuông bậc màu 7", "tam giác góc vuông
 * dưới-trái", "viên +1 bóng". File này là chỗ duy nhất biết vai trò đó ứng với
 * frame nào và to bao nhiêu.
 *
 * BỘ ẢNH SPACE (reskin 01/11/2026, anh duyệt 4 mockup). Toàn bộ gạch, bóng,
 * vật phẩm, bệ phóng và mảnh hiệu ứng nằm trong MỘT atlas bq_game.webp/.plist
 * (tools/bq_art.py cắt từ tờ Codex) thay cho 74 file PNG rời: cả bức tường và
 * đàn bóng vẽ chung một texture nên cocos gộp được lượt vẽ.
 *
 *  - Tam giác chỉ có MỘT hướng trong atlas: góc vuông dưới-trái ('bl'). Ba
 *    hướng kia lật sprite (xem _TRI_FLIP). Đồ hoạ pha lê đối xứng ánh sáng đủ
 *    để lật không lộ.
 *
 *  - Ô lưới lúc chạy khoảng 64 đơn vị, phụ thuộc bề ngang màn nên KHÔNG biết
 *    trước. Tỉ lệ co tính lúc chạy từ bề ngang thật của frame chia cho bề ngang
 *    mong muốn; lớp game gọi setBlockWidth() một lần sau khi tính xong cỡ ô.
 *
 *  - Đổi bậc màu của một viên gạch KHÔNG tạo sprite mới: setSquareTier /
 *    setTriTier thay frame tại chỗ (cùng trang atlas nên không mất blend).
 */

var BQAssets = (function () {

    var DIR   = 'res/BrickQuest/';
    var ATLAS = DIR + 'bq_game.webp';
    var PLIST = DIR + 'bq_game.plist';
    var BG    = DIR + 'bq_bg_board.webp';
    var PRE   = 'bq_';

    // Bậc màu chạy 0..10, khớp đúng miền giá trị bqHpColor() trả về.
    var TIERS = 11;

    // Tên dáng tam giác đặt theo GÓC VUÔNG nằm ở đâu — xem BQ_TRI_N trong
    // BrickQuestDefs.js, hai chỗ phải nói cùng một quy ước thì toán va chạm mới
    // khớp cái nhìn thấy. Atlas chỉ có 'bl'; [lật ngang, lật dọc] cho từng hướng.
    var SHAPES = ['bl', 'br', 'tr', 'tl'];
    var _TRI_FLIP = { bl: [false, false], br: [true, false], tl: [false, true], tr: [true, true] };

    var SPECIALS = ['laser_h', 'laser_v', 'bomb', 'steel'];

    // Vật phẩm nhặt được: không nảy bóng, không có máu, vẽ NHỎ hơn ô lưới.
    var ITEMS = ['plus', 'ball3', 'gem', 'bolt'];

    var BALL_TIERS = 5;

    var DEFAULT_BLOCK_TW = 64;

    // Bóng và vật phẩm không ăn theo cỡ ô: chúng phải khớp bán kính va chạm
    // BQ_BALL_R / BQ_PICK_R trong Defs (hằng số tuyệt đối).
    //   BQ_BALL_R = 13 -> đường kính 26. Bóng sao Codex có lõi đặc ~96% bề ngang
    //                     mảnh (bq_art.py in ball_1_core), quầng sáng mỏng ->
    //                     mảnh 30 đơn vị, lõi ~28: chạm gạch đúng lúc mắt thấy.
    //   BQ_PICK_R = 20 -> đường kính 40; quả cầu vật phẩm lõi 95% -> 44.
    var BALL_TW = 30;
    var ITEM_TW = 44;
    // Bệ phóng: vòng cổng dẹt dưới quả bóng chờ, rộng ~2,6 lần quả bóng như mockup.
    var PAD_TW  = 74;

    var _blockTW = DEFAULT_BLOCK_TW;
    var _ready = false;
    var _fresh = false;

    function _frame(name) {
        var f = cc.spriteFrameCache.getSpriteFrame(PRE + name);
        if (!f) cc.log('BQAssets: thieu frame ' + PRE + name);
        return f;
    }

    /**
     * Nạp atlas vào bộ đệm frame. Lần ĐẦU mỗi lần nạp JS (CdnUpdater nạp lại JS
     * sau khi tải bản mới) thì gỡ plist + texture cũ trước: SpriteFrameCache bỏ
     * qua plist đã có, nên atlas mới tải về trong phiên sẽ không bao giờ hiện nếu
     * không gỡ. Những lần sau chỉ nạp lại khi frame đã bị gỡ (rời game).
     */
    function _load() {
        try {
            if (!_fresh) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PLIST);
                cc.textureCache.removeTextureForKey(ATLAS);
                cc.textureCache.removeTextureForKey(BG);
                _fresh = true;
            }
            if (!cc.spriteFrameCache.getSpriteFrame(PRE + 'sq_0')) {
                cc.textureCache.addImage(ATLAS);
                cc.spriteFrameCache.addSpriteFrames(PLIST, ATLAS);
            }
            cc.textureCache.addImage(BG);
        } catch (e) {
            cc.log('BQAssets: nap atlas loi - ' + e);
        }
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

    function _sqName(t)  { return 'sq_' + _tier(t); }
    function _triName(t) { return 'tri_' + _tier(t); }

    /** Sprite của frame `name`, co về bề ngang tw (tw <= 0: giữ cỡ atlas). */
    function _make(name, tw) {
        var f = _frame(name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__bqName = name;
        return sp;
    }

    /**
     * Đổi frame của sprite đã có, giữ nguyên node, vị trí và tỉ lệ. Thoát sớm khi
     * tên không đổi — đây là đường chạy nóng, phần lớn cú chạm không đổi bậc màu.
     * Lật tam giác đặt lại sau setSpriteFrame cho chắc.
     */
    function _swap(sp, name, flip) {
        if (!sp || sp.__bqName === name) return;
        var f = _frame(name);
        if (!f) return;
        sp.setSpriteFrame(f);
        if (flip) { sp.setFlippedX(flip[0]); sp.setFlippedY(flip[1]); }
        sp.__bqName = name;
    }

    function _additive(sp) {
        var tx = sp.getTexture && sp.getTexture();
        var pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    }

    return {

        BG: BG,

        /** Nạp atlas rồi gọi cb (đồng bộ: file đã nằm trên máy). */
        preload: function (cb) {
            _load();
            _ready = true;
            if (cb) cb();
        },

        isReady: function () { return _ready; },

        /** Rời hẳn game: trả texture atlas + nền (BrickQuestGameScene.onExit). */
        unload: function () {
            try {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PLIST);
                cc.textureCache.removeTextureForKey(ATLAS);
                cc.textureCache.removeTextureForKey(BG);
            } catch (e) { cc.log('BQAssets.unload: ' + e); }
            _ready = false;
        },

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
            var sp = _make(_triName(colorIdx), _blockTW);
            var fl = _TRI_FLIP[_shape(shape)];
            sp.setFlippedX(fl[0]);
            sp.setFlippedY(fl[1]);
            return sp;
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
         * tier 1..5 là năm màu bóng sao đang bay (đổi theo lượt); tier 0 là quả
         * bóng nằm chờ trên bệ — cùng hình bóng sao trắng-lam, bệ phóng là một
         * sprite riêng (makePad) nằm dưới nó.
         */
        makeBall: function (tier) {
            var t = Math.round(tier || 0);
            if (t <= 0) t = 1;
            if (t > BALL_TIERS) t = BALL_TIERS;
            return _make('ball_' + t, BALL_TW);
        },

        /** Vòng cổng bệ phóng; on = false là bản tắt đèn (lúc đàn bóng đang bay). */
        makePad: function (on) {
            return _make(on === false ? 'pad_off' : 'pad', PAD_TW);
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

        /**
         * Mảnh hiệu ứng cộng sáng, cỡ atlas (bên gọi tự setScale):
         * trail | beam | fence | ring | spark | glow | flash | shard_0..4.
         * Mảnh vẽ trắng / nhạt nên setColor tô được theo màu gạch.
         */
        makeFx: function (name) {
            var sp = _make(name, 0);
            _additive(sp);
            return sp;
        },

        /** Frame thô (cho node tự dựng sprite, vd. nền khung sân). */
        frame: function (name) { return _frame(name); },

        setSquareTier: function (sp, colorIdx) {
            _swap(sp, _sqName(colorIdx), null);
        },

        setTriTier: function (sp, shape, colorIdx) {
            _swap(sp, _triName(colorIdx), _TRI_FLIP[_shape(shape)]);
        }
    };
})();
