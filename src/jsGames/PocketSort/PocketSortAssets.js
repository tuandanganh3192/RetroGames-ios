/**
 * PocketSortAssets.js — lớp nạp ảnh cho Coin Sort.
 *
 * Cùng lý do tồn tại như BQAssets/GalaxyWingAssets: 41 file PNG trong res/PocketSort/
 * là hàng trích từ một game thương mại để dựng bản chơi được. Mã game chỉ biết VAI TRÒ
 * ("coin bậc 7", "đế ô", "nút xanh"), file này là chỗ DUY NHẤT biết vai trò nào ứng với
 * file nào. Thay bộ đồ hoạ sau này chỉ phải sửa ở đây.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TỈ LỆ CO — hai cái bẫy đã tránh
 *
 * 1. KHÔNG đóng cứng hệ số scale. Ảnh coin gốc 64x68 px nhưng đường kính coin lúc chạy
 *    do psLayout() tính ra (68..71 px tuỳ chiều cao màn), và con số đó chỉ biết lúc
 *    chạy. Nên _make() lấy bề ngang THẬT của texture chia cho bề ngang MONG MUỐN.
 *
 * 2. Đổi bậc một coin đang nằm trên bàn KHÔNG được tạo sprite mới. Một ván có 130 coin
 *    và mỗi nước đi lật/đổi vài viên; tạo lại sprite mỗi lần là hàng nghìn lần cấp phát
 *    + addChild trong một ván. _swap() thay texture tại chỗ, và phải setTextureRect lại
 *    bằng tay vì setTexture() không tự cập nhật khung cắt.
 *
 * ps_bg.png là dải dọc 32x512: bản gốc dùng nó kéo ngang hết màn làm nền chuyển sắc.
 * makeBackground() làm đúng vậy — đó là lý do nó chỉ nặng 963 byte thay vì một tấm nền
 * full màn hình vài trăm KB, một thứ rất đáng giữ với game tải qua CDN.
 */

var PSAssets = (function () {

    var DIR = 'res/PocketSort/';

    // Bậc coin 1..14 (UiIcons_Coin1..Coin14 trong bundle sharedui). 38 màn thật chỉ
    // dùng tới bậc 13, nhưng chép đủ 14 vì file thứ 14 chỉ 3,9 KB và thiếu nó thì
    // bảng màn nào lỡ có bậc 14 sẽ ra sprite rỗng — im lặng, khó truy.
    var COIN_TIERS = 14;

    // Ảnh KHÔNG ăn theo cỡ ô, tự có cỡ riêng do bố cục HUD quyết định.
    var UI_ICON_TW = 30;

    var _coinTW = 64;    // đường kính coin mong muốn, GameLayer đặt lúc chạy
    var _ready  = false;

    var NAMES = [
        'bg', 'slot', 'slot_done', 'slot_locked', 'coin_hidden', 'coin_ui',
        'panel', 'panel_dark', 'plate', 'hud', 'bar_bg', 'bar_fg',
        'btn_green', 'btn_red', 'btn_yellow', 'btn_close',
        'heart', 'timer', 'moves', 'star', 'medal', 'lock', 'finger',
        'boost_rewind', 'boost_swap', 'boost_magnet',

        // Bộ thứ hai, trích cho màn chơi chính (xem ảnh gốc IMG_0150..0154).
        // Bàn gỗ và rãnh ô:
        'table', 'board', 'grooves',
        'slot_green', 'slot_orange', 'slot_lock', 'lock_small', 'hourglass',
        // Thanh HUD và thanh đáy:
        'gem', 'cart', 'gear', 'car', 'calendar', 'chest', 'badge_red',
        // ('btn_wood' đã gỡ: file ps_btn_wood.png trùng từng byte với
        //  ButtonSmallGrayBLocked và không chỗ nào gọi tới. Nó nằm trong res dưới một
        //  cái tên sai — cùng bệnh với ps_slot.png/ps_grooves.png. Ảnh đó giờ mang đúng
        //  tên là 'btn_small_off', dùng cho viên OFF trong bảng cài đặt.)
        'plate_blue', 'plate_violet', 'btn_green_wide', 'btn_small_green',
        'ico_shuffle', 'ico_undo', 'ico_hammer', 'ico_reverse', 'ico_hand',
        // Hộp thoại cài đặt:
        'popup_head', 'popup_body', 'ico_vibrate', 'ico_music', 'ico_sound',
        // Ảnh GỐC thay cho năm chỗ trước đây tự vẽ bằng DrawNode:
        //   coins_dbl  = CoinsDblIcon      -> cụm hai đồng trên nút DROP
        //   goal_card  = GoalCardBack2     -> tấm nền ô mục tiêu
        //   gear_back  = SettingsButtonBack-> đĩa be sau bánh răng
        //   badge_green= CounterGreen      -> huy hiệu tròn xanh "+" ở góc ô booster
        //   pill       = PlateBackHudProgress -> viên thuốc kem ở hàng kim cương
        //   row        = PaperColorBeige   -> nền một dòng trong bảng cài đặt
        //   btn_small_off = ButtonSmallGrayBLocked -> viên OFF (cặp với btn_small_green)
        // Chủ dự án: "tìm resource từ game gốc đi... ko phải ghép như mày".
        'coins_dbl', 'goal_card', 'gear_back', 'badge_green', 'pill',
        'row', 'btn_small_off',
        // Hiệu ứng gộp + tutorial:
        'sparkle', 'glow', 'burst', 'vfx_star', 'ring', 'confetti',
        'duck', 'duck_full', 'bubble'
    ];

    function _path(name) { return DIR + 'ps_' + name + '.png'; }

    function _tier(t) {
        t = Math.round(t || 1);
        if (t < 1) t = 1;
        if (t > COIN_TIERS) t = COIN_TIERS;
        return t;
    }

    function _allPaths() {
        var out = [], i;
        for (i = 0; i < NAMES.length; i++) out.push(_path(NAMES[i]));
        for (i = 1; i <= COIN_TIERS; i++) {
            out.push(_path('coin_' + i));
            out.push(_path('coin3d_' + i));
        }
        return out;
    }

    /**
     * Dựng sprite và co về bề ngang mong muốn.
     * tw <= 0 = giữ nguyên cỡ gốc (bên gọi tự co, ví dụ nền kéo ngang cả màn).
     */
    function _make(name, tw) {
        var sp = new cc.Sprite(_path(name));
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.__psName = name;
        return sp;
    }

    /**
     * Đồng xu trên bàn = NÚT BỌC cỡ đúng, không phải sprite trần.
     *
     * ══ VÌ SAO PHẢI BỌC MỘT TẦNG ═══════════════════════════════════════════════
     *
     * Sprite trần chỉ co được bằng setScale(coinD / 122). Nhưng khắp lớp game có hơn
     * chục chỗ coi scale của coin là HIỆU ỨNG chứ không phải cỡ: _place() đặt lại
     * setScale(1) sau mỗi lần xếp chỗ, chọn ô thì thở scaleTo(1.11)/scaleTo(1.04),
     * gộp thì co scaleTo(0.15) rồi viên bậc mới bung 0.01 -> 1.25 -> 1. Mỗi chỗ đó
     * ghi đè luôn cái scale co, nên từ khung hình đầu tiên coin đã nhảy về cỡ ảnh gốc
     * 122 px.
     *
     * Đo trên máy (900x1600, thiết kế 500 rộng): coin ra 211 px thay vì 117 px — to
     * gấp 1,8 lần, tràn khỏi rãnh và thò hẳn ra ngoài mép bàn. Đó chính là "đồng xu
     * to, lệch, rất xấu" chủ dự án bắt được, và nó là LỖI chứ không phải số chỉnh sai.
     *
     * Bọc một tầng thì scale-co nằm ở CON, scale-hiệu-ứng nằm ở CHA: hai thứ thôi
     * tranh nhau một ô nhớ, và "scale 1" ở lớp game từ nay đúng nghĩa "cỡ chuẩn".
     * Đổi bậc vẫn không tạo sprite mới — _swap() chạy trên đứa con.
     */
    function _makeCoinNode(name, tw) {
        var n  = new cc.Node();
        var sp = new cc.Sprite(_path(name));
        var s  = sp.getContentSize();
        if (tw > 0 && s.width > 0) sp.setScale(tw / s.width);
        sp.__psName = name;
        n.addChild(sp);
        // Nút cha giữ anchor mặc định (0,0) và con nằm ở (0,0): mọi chỗ trong game đều
        // đặt coin theo TÂM, nên gốc nút trùng tâm ảnh là khớp sẵn. Đụng vào anchor của
        // cha là lệch cả bàn.
        n.setContentSize(cc.size(s.width * sp.getScaleX(), s.height * sp.getScaleY()));
        n.__psSprite = sp;
        n.__psTW     = tw;
        return n;
    }

    /** Bậc mới cho một coin đã bọc. Không tạo sprite mới, chỉ thay texture đứa con. */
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

    return {

        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_allPaths(), function () {
                _ready = true;
                if (cb) cb();
            });
        },

        isReady: function () { return _ready; },

        /** Gọi TRƯỚC mọi makeCoin. Đường kính coin lấy từ psLayout().coinD. */
        setCoinWidth: function (px) { _coinTW = (px > 0) ? px : 64; },
        coinWidth: function () { return _coinTW; },

        /**
         * coin = MÃ COIN (không phải bậc): psIsHidden() quyết định ảnh úp hay ảnh bậc.
         * Nhận thẳng mã để lớp game không phải nhớ tách bit — chỗ nào quên tách là chỗ
         * đó lộ bậc của coin úp ra màn hình.
         */
        makeCoin: function (coin) {
            if (psIsHidden(coin)) return _make('coin_hidden', _coinTW);
            return _make('coin_' + _tier(psTier(coin)), _coinTW);
        },

        setCoin: function (sp, coin) {
            if (psIsHidden(coin)) _swap(sp, 'coin_hidden', _coinTW);
            else _swap(sp, 'coin_' + _tier(psTier(coin)), _coinTW);
        },

        /** Đế ô. state ∈ PS_SLOT_LOCKED | PS_SLOT_OPEN | PS_SLOT_DONE. */
        makeSlot: function (state, tw) {
            if (state === PS_SLOT_LOCKED) return _make('slot_locked', tw);
            if (state === PS_SLOT_DONE)   return _make('slot_done', tw);
            return _make('slot', tw);
        },

        /**
         * Nền: dải dọc 32x512 kéo ngang hết bề mặt. setScaleX/Y riêng nên tỉ lệ ảnh bị
         * phá — cố ý, đây là dải chuyển sắc, kéo ngang không nhìn ra méo.
         */
        makeBackground: function (W, H) {
            var sp = new cc.Sprite(_path('bg'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(W / s.width);
                sp.setScaleY(H / s.height);
            }
            sp.setAnchorPoint(cc.p(0, 0));
            sp.setPosition(0, 0);
            return sp;
        },

        /** icon ∈ 'heart' | 'timer' | 'moves' | 'star' | 'medal' | 'lock' | 'coin_ui'. */
        makeIcon: function (icon, tw) {
            return _make(icon, tw > 0 ? tw : UI_ICON_TW);
        },

        /** id ∈ 'rewind' | 'swap' | 'magnet' — khớp PS_BOOSTERS[].id. */
        makeBooster: function (id, tw) {
            return _make('boost_' + id, tw);
        },

        /**
         * Nút bấm. Ảnh nút gốc 142x156 là khối bo góc ĐẶC nên co ngang/dọc tự do được;
         * KHÔNG dùng ccui.Scale9Sprite vì trên JSB setOpacity trên Scale9Sprite không
         * đáng tin, mà nút thì cần trạng thái mờ lúc không đủ tiền.
         * color ∈ 'green' | 'red' | 'yellow'.
         */
        makeButton: function (color, w, h) {
            var sp = new cc.Sprite(_path('btn_' + color));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(w / s.width);
                sp.setScaleY(h / s.height);
            }
            return sp;
        },

        /**
         * Tấm nền hộp thoại. ps_panel là khối bo góc ĐẶC (không phải khung có cửa sổ
         * trong suốt giữa) nên kéo giãn được — đúng bài học từ Galaxiga: khung có lỗ
         * mà kéo giãn là rách.
         */
        makePanel: function (w, h, dark) {
            var sp = new cc.Sprite(_path(dark ? 'panel_dark' : 'panel'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(w / s.width);
                sp.setScaleY(h / s.height);
            }
            return sp;
        },

        /**
         * Tấm nền hộp thoại, 9-slice CẢ HAI CHIỀU — bản đúng của makePanel.
         *
         * makePanel kéo giãn thô: ps_panel là 238x260, ép ra 440x430 nghĩa là ngang
         * nhân 1,85 mà dọc chỉ 1,65 — vành cam dày ra không đều, cạnh trên trông mập
         * hơn cạnh bên. Ảnh này là khối bo góc ĐẶC có vành, tức đúng loại 9-slice sinh
         * ra để phục vụ: bốn góc giữ nguyên, bốn cạnh chỉ kéo theo một phương, ruột kem
         * phẳng nên kéo hai phương không ai thấy.
         *
         * cap 46 đo trên ảnh: vành cam + bóng ngoài hết 30 px, thêm khoảng bo trong cho
         * đủ cung tròn. Đây là chỗ CỐ ĐỊNH (không có setOpacity) nên không dính cái bẫy
         * Scale9Sprite ghi ở makeButton.
         */
        slice9: function (name, w, h, cap) {
            var sp = new ccui.Scale9Sprite(_path(name));
            var s = sp.getContentSize();
            if (!(s.width > 0) || !(s.height > 0)) return sp;
            var mx = Math.floor(Math.min(s.width, s.height) * 0.45);
            if (!(cap > 0) || cap > mx) cap = mx;
            sp.setCapInsets(cc.rect(cap, cap, s.width - cap * 2, s.height - cap * 2));
            sp.setContentSize(cc.size(Math.round(w), Math.round(h)));
            sp.setAnchorPoint(cc.p(0.5, 0.5));
            sp.__psName = name;
            return sp;
        },

        panel9: function (w, h) { return this.slice9('panel', w, h, 46); },

        makeClose: function (tw) { return _make('btn_close', tw > 0 ? tw : 40); },

        /** Bảng nhỏ dưới ô để in số coin còn lại. */
        makePlate: function (tw) { return _make('plate', tw > 0 ? tw : 40); },

        makeHudBox: function (w, h) {
            var sp = new cc.Sprite(_path('hud'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(w / s.width);
                sp.setScaleY(h / s.height);
            }
            return sp;
        },

        /** Ngón tay chỉ dẫn cho màn 1. */
        makeFinger: function (tw) { return _make('finger', tw > 0 ? tw : 44); },

        // ── Bộ thứ hai: màn chơi chính ───────────────────────────────────

        /**
         * Coin NHÌN NGHIÊNG, bậc 1..14. Ảnh 122x104 (rộng hơn cao), khuôn lấy từ
         * `tutorials/SmallCoin1.png` của bản gốc rồi nhuộm 14 bậc — xem
         * tools/extract_pocketsort_coins.py.
         *
         * KHÁC ps_coin_* (nhìn thẳng, 74x78) ở chỗ thấy được VÀNH KHÍA dày. Chính cái
         * vành đó làm nên chồng coin: mười viên chồng lên nhau chỉ hở vành thì vẫn đếm
         * được mấy viên, còn ảnh nhìn thẳng xếp chồng ra một mảng màu phẳng. Viên nằm
         * thấp nhất trên màn hở trọn mặt tròn có in số — đúng như ảnh gốc anh gửi.
         *
         * KHÔNG lấy từ UiIcons_G_Coin* như chú thích cũ ghi nhầm: bộ đó là icon HUD,
         * nhìn thẳng. Bản gốc dựng coin trong màn bằng mesh 3D + matcap nên bundle
         * gameplay không hề có sprite nghiêng nào để trích.
         */
        makeCoin3d: function (tier, tw) {
            return _makeCoinNode('coin3d_' + _tier(tier), tw > 0 ? tw : _coinTW);
        },

        setCoin3d: function (sp, tier, tw) {
            _swapCoinNode(sp, 'coin3d_' + _tier(tier), tw > 0 ? tw : _coinTW);
        },

        /** Ảnh bất kỳ trong NAMES, co về bề ngang tw. tw<=0 = giữ cỡ gốc. */
        make: function (name, tw) { return _make(name, tw); },

        /** Đổi ảnh tại chỗ, không tạo sprite mới. */
        swap: function (sp, name, tw) { _swap(sp, name, tw); },

        /**
         * Vân gỗ lát kín một khung w x h.
         *
         * ps_table / ps_board là ô vân gỗ 512x512 LẶP ĐƯỢC. Kéo giãn một tấm 512 ra
         * cả màn thì vân gỗ nhoè thành vệt; đặt chế độ lặp rồi cho khung cắt to hơn
         * texture thì vân giữ nguyên mật độ ở mọi cỡ màn. Đó là lý do hai file này
         * chỉ ~40 KB mà phủ được cả nền.
         */
        makeWood: function (name, w, h) {
            var tex = cc.textureCache.addImage(_path(name));
            var sp;
            if (tex) {
                if (tex.setTexParameters) {
                    tex.setTexParameters(cc.LINEAR, cc.LINEAR, cc.REPEAT, cc.REPEAT);
                }
                sp = new cc.Sprite(tex, cc.rect(0, 0, w, h));
            } else {
                sp = new cc.Sprite(_path(name));
                var s = sp.getContentSize();
                if (s.width > 0 && s.height > 0) {
                    sp.setScaleX(w / s.width);
                    sp.setScaleY(h / s.height);
                }
            }
            sp.__psName = name;
            return sp;
        },

        /** Ảnh co theo CHIỀU CAO thay vì bề ngang — dùng cho icon cao hơn rộng. */
        makeH: function (name, th) {
            var sp = new cc.Sprite(_path(name));
            var h = sp.getContentSize().height;
            if (th > 0 && h > 0) sp.setScale(th / h);
            sp.__psName = name;
            return sp;
        },

        /**
         * Nút NẰM NGANG dựng từ ảnh nút VUÔNG gốc, kéo bằng 9-slice.
         *
         * Nút gốc của Pocket Sort (ButtonBrGreen / ButtonBrRed, 142x156) gần vuông,
         * còn chỗ cần là một viên thuốc dài. Ba cách làm hỏng đã loại:
         *
         *   • setScaleX riêng  -> vòng viền be dày ra theo chiều ngang, mỏng theo
         *                         chiều dọc: đúng cái "méo xẹo" chủ dự án bắt được.
         *   • tự vẽ DrawNode   -> bản cũ làm thế, ellipse lồng ellipse, không bao giờ
         *                         ra được cái bo góc + gờ nổi của ảnh gốc.
         *   • 9-slice cả 2 chiều-> dải chuyển sắc dọc của mặt nút bị dồn nát.
         *
         * Nên: 9-slice CHỈ THEO CHIỀU NGANG rồi thu đều cả tấm về đúng chiều cao
         * đích. Góc và viền giữ nguyên tỉ lệ, chỉ dải giữa bị kéo — mà dải giữa của
         * hai ảnh này phẳng theo phương ngang (đo được: cột 62..78 lệch < 16/255).
         *
         * `cap` là bề rộng MỘT đầu tính trên ảnh gốc; 68 chừa lại đúng dải phẳng.
         */
        button9: function (name, w, h, cap) {
            var sp = new ccui.Scale9Sprite(_path(name));
            var s  = sp.getContentSize();
            if (!(s.width > 0) || !(s.height > 0)) return sp;

            var k = h / s.height;              // thu đều theo chiều cao đích
            var innerW = w / k;                // bề ngang cần, đo trong không gian ẢNH
            if (!(cap > 0)) cap = Math.floor(s.width * 0.48);
            if (cap > Math.floor(s.width * 0.48)) cap = Math.floor(s.width * 0.48);

            // Nút đích hẹp hơn cả hai đầu cộng lại: thà thu theo bề ngang (nút thấp
            // hơn ô dành cho nó) còn hơn để dải giữa âm rồi ra hình rách.
            if (innerW < cap * 2 + 2) { innerW = cap * 2 + 2; k = w / innerW; }

            sp.setCapInsets(cc.rect(cap, 2, s.width - cap * 2, s.height - 4));
            sp.setContentSize(cc.size(Math.round(innerW), s.height));
            sp.setAnchorPoint(cc.p(0.5, 0.5));   // đặt rõ: setScale phải thu quanh TÂM
            sp.setScale(k);
            sp.__psName = name;
            return sp;
        },

        /** Ảnh kéo giãn tự do hai chiều. Chỉ dùng cho khối bo góc ĐẶC. */
        makeStretch: function (name, w, h) {
            var sp = new cc.Sprite(_path(name));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(w / s.width);
                sp.setScaleY(h / s.height);
            }
            sp.__psName = name;
            return sp;
        }
    };
})();
