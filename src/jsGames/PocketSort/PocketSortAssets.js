/**
 * PocketSortAssets.js — lớp nạp ảnh cho Coin Merge.
 *
 * ══ RESKIN BABY DRAGON BANQUET (03/11/2026) ═════════════════════════════════════════
 *
 * Anh chốt chủ đề 30 "BABY DRAGON BANQUET" (tiệc rồng đỏ-vàng, đồng = ngọc rồng, NPC rồng
 * con) và duyệt bộ 9 mockup: "Ok hết nhé". Toàn bộ 41 ảnh trích từ bản gốc Pocket Sort (bàn
 * gỗ nâu, vịt đội mũ chóp) đã thay bằng bộ ảnh Codex vẽ theo mockup, nền trong suốt, nằm
 * trong res/PocketSort/bd/ (WebP). Nguồn + script cắt: scratch-mh/cm-reskin-art (kit/, cut/).
 *
 * Mã game vẫn chỉ biết VAI TRÒ ("coin bậc 7", "ô", "nút xanh"); file này là chỗ DUY NHẤT
 * biết vai trò nào ứng với file nào.
 *
 * TỈ LỆ CO — hai cái bẫy cũ vẫn giữ nguyên cách tránh:
 *   1. Không đóng cứng hệ số scale: _make() lấy bề ngang THẬT của texture chia cho bề
 *      ngang mong muốn (đường kính coin do psLayout2 tính lúc chạy).
 *   2. Đổi bậc một coin trên bàn KHÔNG tạo sprite mới: _swap() thay texture tại chỗ và
 *      setTextureRect lại bằng tay.
 */

var PSAssets = (function () {

    var DIR = 'res/PocketSort/bd/';

    var COIN_TIERS = 14;

    var _coinTW = 64;    // đường kính coin mong muốn, GameLayer đặt lúc chạy
    var _ready  = false;

    // Mọi ảnh của chủ đề. Thêm ảnh mới thì thêm tên vào đây (preload nạp hết một lượt lúc
    // vào game — tạo sprite giữa ván từ ảnh chưa nạp là một cú đọc đĩa đúng lúc đang chơi).
    var NAMES = [
        'bg', 'board', 'slot', 'buy', 'rent', 'slot_glow', 'lock', 'plus', 'hourglass',
        'gem', 'gem_pill', 'goal_card', 'done', 'gear', 'tile',
        'ico_rewind', 'ico_swap', 'ico_magnet', 'badge_red', 'badge_green', 'price', 'toast',
        'drop', 'drop_red',
        'pop_panel', 'pop_crest', 'pop_ribbon', 'pop_close', 'pop_row', 'tog_on', 'tog_off',
        'ico_sound', 'ico_vibrate', 'gem_bowl',
        'btn_green', 'btn_gold', 'btn_cream', 'btn_red', 'ico_video', 'lvl_ribbon',
        'gem_pile', 'lantern', 'firecracker', 'gem_big',
        'fx_burst', 'fx_glow', 'fx_spark', 'fx_ring', 'fx_coin', 'fx_fire',
        'cf_1', 'cf_2', 'cf_3', 'cf_4', 'cf_5', 'jackpot', 'perfect',
        'npc_calm', 'npc_blink', 'npc_laugh', 'npc_wow',
        'npc_cheer', 'npc_hug', 'npc_sad', 'npc_gear', 'npc_badge',
        'tut_bubble', 'hand',
        // 04/11: băng LEVEL đỏ (b04), băng tiêu đề đỏ (b06), icon máy quay nâu / trắng / phim.
        'lvl_ribbon_red', 'pop_title_red', 'ico_cam_dark', 'ico_cam_white', 'ico_movie',
        // 04/11 lượt trang trí: rồng giơ hai tay + tia toả (JACKPOT b03), xoáy vàng + ánh nổ vàng (cú
        // gộp b03), mây kem (b08), gem lẻ + sao (b06), dải hoa giấy xoắn (b04).
        'npc_cheer2', 'npc_rays', 'fx_swirl', 'fx_goldburst',
        'deco_cloud', 'gem_loose_a', 'gem_loose_b', 'sparkle_star',
        'cf_r1', 'cf_r2', 'cf_r3', 'cf_r4',
        'tip_body', 'tip_tail',
        // 04/11 lượt "chơi thật đã": rồng toàn thân vẫy tay (thân / tay / mắt nhắm, cut_wave.py), chấm trang
        // + viên TAP của cảnh chào, chữ COMBO, huy hiệu NEW!, vệt sáng quét đồng, bốn chùm bụi vàng.
        'npc_wave_body', 'npc_wave_arm', 'npc_wave_blink', 'dot_on', 'dot_off', 'tap_pill',
        'combo', 'new_badge', 'fx_glint', 'dust_1', 'dust_2', 'dust_3', 'dust_4',
        // 04/11 lượt 2: 14 ảnh số dập nổi cùng chất đồng, một atlas (rect ở PS2_NUM_R bên GameLayer).
        'num_atlas',
        // 05/11: nút thoát nhanh mép trái dải đáy (Codex vẽ theo nút bánh răng 'gear').
        'btn_exit',
        // 05/11: bong bóng chat của rồng (thay 'bubble' cỡ cố định), 9-slice theo câu — xem CHAT bên Dragon.
        'chat'
    ];

    function _path(name) { return DIR + name + '.webp'; }

    function _tier(t) {
        t = Math.round(t || 1);
        if (t < 1) t = 1;
        if (t > COIN_TIERS) t = COIN_TIERS;
        return t;
    }

    function _allPaths() {
        var out = [], i;
        for (i = 0; i < NAMES.length; i++) out.push(_path(NAMES[i]));
        for (i = 1; i <= COIN_TIERS; i++) out.push(_path('coin_' + i));
        return out;
    }

    /** Dựng sprite và co về bề ngang mong muốn. tw <= 0 = giữ nguyên cỡ ảnh. */
    function _make(name, tw) {
        var sp = new cc.Sprite(_path(name));
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__psName = name;
        return sp;
    }

    /**
     * Đồng xu trên bàn = NÚT BỌC cỡ đúng, không phải sprite trần: scale-co nằm ở CON,
     * scale-hiệu-ứng (nhấc 1,03, gộp 0,15, bung 1,25) nằm ở CHA, hai thứ không tranh
     * nhau một ô nhớ. Đổi bậc chỉ thay texture đứa con.
     */
    function _makeCoinNode(name, tw) {
        var n  = new cc.Node();
        var sp = new cc.Sprite(_path(name));
        var s  = sp.getContentSize();
        if (tw > 0 && s.width > 0) sp.setScale(tw / s.width);
        sp.__psName = name;
        n.addChild(sp);
        n.setContentSize(cc.size(s.width * sp.getScaleX(), s.height * sp.getScaleY()));
        n.setCascadeOpacityEnabled(true);
        n.__psSprite = sp;
        n.__psTW     = tw;
        return n;
    }

    function _swapCoinNode(n, name, tw) {
        if (!n) return;
        var sp = n.__psSprite || n;
        _swap(sp, name, tw > 0 ? tw : n.__psTW);
    }

    function _swap(sp, name, tw) {
        if (!sp || sp.__psName === name) return;
        var tex = cc.textureCache.addImage(_path(name));
        if (!tex) return;
        sp.setTexture(tex);
        var w = tex.getPixelsWide(), h = tex.getPixelsHigh();
        sp.setTextureRect(cc.rect(0, 0, w, h));
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__psName = name;
    }

    /**
     * Scale9 KHÔNG BAO GIỜ THU NHỎ LÒNG ẢNH (scale9-thu-gon-loang-tren-gpu): khung đích nhỏ
     * hơn ảnh thì co CẢ NODE xuống hệ số k và cho content to ra 1/k lần, nên dải giữa chỉ
     * có kéo dài chứ không bị ép. cap = [trái, dưới, phải, trên] tính bằng px ẢNH.
     * kMax (tuỳ chọn): trần hệ số co — góc + vành hiện ra đúng kMax đv / px ảnh (mockup vẽ góc
     * mây + vành nhỏ hơn ảnh gốc co vừa khung). Chỉ co NHỎ thêm, dải giữa vẫn chỉ kéo dài.
     */
    function _nine(name, w, h, cap, kMax) {
        var sp = new ccui.Scale9Sprite(_path(name));
        var s = sp.getContentSize();
        if (!(s.width > 0) || !(s.height > 0)) return sp;
        var l = cap[0], b = cap[1], r = cap[2], t = cap[3];
        sp.setCapInsets(cc.rect(l, t, Math.max(1, s.width - l - r), Math.max(1, s.height - t - b)));
        var k = Math.min(1, w / s.width, h / s.height);
        if (kMax > 0 && kMax < k) k = kMax;
        sp.setContentSize(cc.size(Math.round(w / k), Math.round(h / k)));
        sp.setAnchorPoint(cc.p(0.5, 0.5));
        sp.setScale(k);
        sp.__psName = name;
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

        isReady: function () { return _ready; },

        path: _path,

        /** Gọi TRƯỚC mọi makeCoin. Đường kính coin lấy từ psLayout2().coinD. */
        setCoinWidth: function (px) { _coinTW = (px > 0) ? px : 64; },
        coinWidth: function () { return _coinTW; },

        /**
         * Nền sảnh tiệc: ảnh 1024x1536 mà 864 px giữa = khung 9:16 của mockup. PHỦ KÍN màn
         * (cover), căn giữa ngang, bám ĐÁY — màn dài hơn 9:16 thì phần thừa là trần đèn lồng.
         */
        makeBackground: function (W, H) {
            var sp = new cc.Sprite(_path('bg'));
            var s = sp.getContentSize();
            var k = Math.max(H / Math.max(1, s.height), W / Math.max(1, s.width * 864 / 1024));
            sp.setScale(k);
            sp.setAnchorPoint(cc.p(0.5, 0));
            sp.setPosition(W / 2, 0);
            return sp;
        },

        /** id ∈ 'rewind' | 'swap' | 'magnet' — khớp PS_BOOSTERS[].id. */
        makeBooster: function (id, tw) { return _make('ico_' + id, tw); },

        makeClose: function (tw) { return _make('pop_close', tw > 0 ? tw : 40); },

        /** Bàn tay chỉ dẫn (găng trắng, đầu ngón ở góc TRÊN-TRÁI ảnh). */
        makeFinger: function (tw) { return _make('hand', tw > 0 ? tw : 44); },

        /** Đồng ngọc rồng bậc 1..14 (cùng một ảnh cho bàn chơi, thẻ mục tiêu, đồng bay). */
        makeCoin3d: function (tier, tw) {
            return _makeCoinNode('coin_' + _tier(tier), tw > 0 ? tw : _coinTW);
        },

        setCoin3d: function (sp, tier, tw) {
            _swapCoinNode(sp, 'coin_' + _tier(tier), tw > 0 ? tw : _coinTW);
        },

        coinName: function (tier) { return 'coin_' + _tier(tier); },

        /** Ảnh bất kỳ trong NAMES, co về bề ngang tw. tw<=0 = giữ cỡ gốc. */
        make: function (name, tw) { return _make(name, tw); },

        /** Đổi ảnh tại chỗ, không tạo sprite mới. */
        swap: function (sp, name, tw) { _swap(sp, name, tw); },

        /** Ảnh co theo CHIỀU CAO thay vì bề ngang — dùng cho ảnh cao hơn rộng. */
        makeH: function (name, th) {
            var sp = new cc.Sprite(_path(name));
            var h = sp.getContentSize().height;
            if (th > 0 && h > 0) sp.setScale(th / h);
            sp.__psName = name;
            return sp;
        },

        /** Ảnh vừa khít hộp w x h, kéo hai chiều — chỉ cho ảnh mà tỉ lệ đã gần đúng hộp. */
        makeStretch: function (name, w, h) {
            var sp = new cc.Sprite(_path(name));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(w / s.width);
                sp.setScaleY(h / s.height);
            }
            sp.__psName = name;
            return sp;
        },

        /** 9-slice hai chiều, cap đều (px ảnh). */
        slice9: function (name, w, h, cap) { return _nine(name, w, h, [cap, cap, cap, cap]); },

        /** 9-slice cap riêng từng cạnh [trái, dưới, phải, trên] (px ảnh). */
        nine: function (name, w, h, cap, kMax) { return _nine(name, w, h, cap, kMax); },

        /**
         * Nút / viên thuốc NẰM NGANG: thu đều theo chiều cao đích rồi chỉ kéo dải giữa
         * theo chiều ngang (cap = bề rộng MỘT đầu, px ảnh). Nút đích hẹp hơn hai đầu cộng
         * lại thì thu theo bề ngang chứ không để dải giữa âm.
         */
        button9: function (name, w, h, cap) {
            var sp = new ccui.Scale9Sprite(_path(name));
            var s  = sp.getContentSize();
            if (!(s.width > 0) || !(s.height > 0)) return sp;
            var k = h / s.height;
            var innerW = w / k;
            if (!(cap > 0)) cap = Math.floor(s.height * 0.5);
            if (cap > Math.floor(s.width * 0.48)) cap = Math.floor(s.width * 0.48);
            if (innerW < cap * 2 + 2) { innerW = cap * 2 + 2; k = w / innerW; }
            sp.setCapInsets(cc.rect(cap, 2, s.width - cap * 2, s.height - 4));
            sp.setContentSize(cc.size(Math.round(innerW), s.height));
            sp.setAnchorPoint(cc.p(0.5, 0.5));
            sp.setScale(k);
            sp.__psName = name;
            return sp;
        }
    };
})();
