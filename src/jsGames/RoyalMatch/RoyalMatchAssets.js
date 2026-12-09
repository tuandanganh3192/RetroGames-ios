/**
 * RoyalMatchAssets.js — nơi DUY NHẤT biết vai trò nào ứng với ảnh nào.
 *
 * Cùng lý do tồn tại như L7Assets/BBAssets: mọi ảnh trong res/RoyalMatch là hàng
 * rút từ bundle Unity của bản gốc (tools/extract_royalmatch_art.py ghi rõ từng
 * file lấy từ sprite nào). Lớp game gọi 'res/RoyalMatch/rm_btn_blue.png' thẳng
 * thì hôm phải thay art là đục lại cả game.
 *
 * ══ KHÔNG CÓ MỘT NÉT VẼ TAY NÀO TRONG FILE NÀY ══
 *
 * Luật của dự án: art phải là art gốc, ngoại lệ duy nhất đã duyệt là 2 icon Onet.
 * Nên ở đây không có DrawNode nào dựng hình thay sprite. Thiếu hình thì đường đi
 * là quay lại tools/extract_royalmatch_art.py rút thêm, không phải vẽ bù.
 *
 * DrawNode chỉ xuất hiện đúng một chỗ trong cả game (nền mờ sau popup ở
 * GameLayer) và đó là một hình chữ nhật màu đặc, không phải hình vẽ thay art.
 *
 * ══ HAI ĐƯỜNG NẠP, VÀ VÌ SAO ══
 *
 *  1. `rm_atlas.png` + `.plist` — 111 khung: viên màu, vật cản, icon. Chúng vẽ
 *     cùng lúc hàng trăm cái mỗi khung hình nên gom một texture để gộp draw call.
 *     Lấy bằng frame().
 *
 *  2. File rời — nền phòng, dải gradient, khung nút. Thứ bị KÉO GIÃN hoặc quá to
 *     để nhét vào sheet (kéo giãn trong atlas là bộ lọc GL liếm cả pixel hàng
 *     xóm). Lấy bằng loose() hoặc scale9().
 *
 * ══ CÁI BẪY ĐÃ TRẢ GIÁ MỘT LẦN: ẢNH GỐC CHỈ CÓ MỘT NỬA ══
 *
 * Bản gốc lưu nút/khung đối xứng dưới dạng NỬA TRÁI rồi trong Unity đặt hai
 * Image cạnh nhau, cái phải bật flipX. Bản rút art đầu tiên chép thẳng nửa đó ra,
 * nên rm_btn_blue.png là NỬA cái nút — dựng giao diện bằng nó thì mọi nút trong
 * game đều bị xẻ dọc.
 *
 * Nay tools/extract_royalmatch_art.py ghép sẵn hai nửa (xem MIRROR_HALF trong đó),
 * nên file trong res/RoyalMatch ĐÃ là ảnh hoàn chỉnh. File này không phải lật gì
 * cả. Ghi lại đây vì nhìn con số 93x187 trong git cũ rất dễ tưởng là ảnh đủ.
 *
 * ══ VÌ SAO scale9() DÙNG ccui.Scale9Sprite MÀ KHÔNG setScale ══
 *
 * Nút trong game này là hình BO GÓC. Kéo giãn thường thì góc bo méo theo, một
 * nút dài trông như bị bóp. Scale9 giữ nguyên bốn góc và chỉ kéo phần giữa.
 *
 * Nhưng Scale9Sprite trên JSB có tật: setColor/setOpacity không đáng tin (đã ghi
 * ở L7Assets). Nên KHÔNG chỗ nào trong game này tô màu lại một Scale9Sprite —
 * cần nút màu khác thì lấy đúng file màu đó (bản gốc cho sẵn xanh/đỏ/lục/cam/xám).
 *
 * ══ ẢNH TRẮNG TRƠN LÀ MẶT NẠ, KHÔNG PHẢI HÌNH ══
 *
 * Cắt rm_cell / rm_border_fill ra khỏi atlas rồi mở lên xem thì cả hai là hình
 * TRẮNG TINH (rm_cell là một cái đĩa bo tròn 36x36, rm_border_fill là ô vuông
 * đặc 17x17). Bản gốc không bao giờ vẽ chúng trắng: đó là mặt nạ để Unity nhuộm
 * màu theo tông từng khu. Vẽ thẳng ra là được đúng cái "slot trắng sau ô" mà
 * người chơi kêu. Nên cell()/panel() ở dưới BẮT BUỘC đi kèm setColor/setOpacity.
 *
 * Cả hai là cc.Sprite thường (không phải Scale9Sprite) nên setColor chạy thật
 * trên JSB — đây chính là lý do chúng không được đi qua scale9().
 */

/* global RM_T, RM_G, RM_GOAL_ART, RM_COLOR_POTION, RM_BOOSTERS, rmColorBoxOf,
          RM_FONT */

var RMAssets = (function () {

    var DIR = 'res/RoyalMatch/';

    var ATLAS_PNG   = DIR + 'rm_atlas.png';
    var ATLAS_PLIST = DIR + 'rm_atlas.plist';

    /**
     * File rời. Ghi rõ ra đây chứ không quét thư mục: preload phải biết TRƯỚC
     * danh sách để cc.loader.load gọi lại đúng một lần khi xong.
     */
    var LOOSE = [
        'rm_bg_room', 'rm_top_bg', 'rm_top_info', 'rm_bottom_bg',
        'rm_goal_panel', 'rm_goal_banner', 'rm_node_bg',
        'rm_booster_bg', 'rm_booster_btn', 'rm_booster_frame',
        'rm_btn_blue', 'rm_btn_green', 'rm_btn_grey', 'rm_btn_orange', 'rm_btn_red',
        'rm_btn_frame', 'rm_border_side', 'rm_red_line', 'rm_gear', 'rm_quit_btn',
        // Bốn booster của bản gốc + chân dung vua + dấu tích + hai hạt hiệu ứng.
        // Tất cả rút từ datapack.unity3d (xem báo cáo); để RỜI chứ không nhét vào
        // atlas vì mỗi khung hình chỉ vẽ 5-6 cái, mà ảnh thì 200 điểm.
        'rm_hammer', 'rm_arrow', 'rm_cannon', 'rm_jester',
        'rm_king', 'rm_king_head', 'rm_team', 'rm_check', 'rm_flash', 'rm_ray'
    ];

    /**
     * Bán kính bo góc ĐO ĐƯỢC của từng ảnh nút/panel, tính bằng điểm ảnh gốc.
     *
     * Đo bằng cách quét kênh alpha: đi từ mép trên xuống, đếm xem hàng đầu tiên
     * có alpha > 128 lùi vào bao nhiêu cột so với hàng thẳng nhất. Không đoán mò
     * theo công thức "1/3 cạnh ngắn" như bản trước, vì mấy ảnh này cao gấp đôi
     * bề ngang nên mọi công thức theo cạnh ngắn đều lệch.
     *
     * Cách đo: hàng trên cùng còn alpha có bề rộng đúng bằng `w - 2r`, nên
     * r = (w - bề rộng hàng đó) / 2. Số đo thật:
     *
     *   rm_btn_green  156x241, hàng đầu rộng 76  -> r 40
     *   rm_btn_orange 156x241, hàng đầu rộng 76  -> r 40
     *   rm_btn_grey   144x239, hàng đầu rộng 62  -> r 41
     *   rm_quit_btn   138x288, hàng đầu rộng 62  -> r 38
     *   rm_goal_panel 108x379, hàng đầu rộng 38  -> r 35
     *
     * Mấy ảnh HÌNH TRÒN (rm_btn_red/blue 186x187, rm_booster_bg/btn 186x187,
     * rm_booster_frame 218x217, rm_node_bg 228x230) KHÔNG có mặt ở đây và cũng
     * không được đi qua scale9(): hình tròn mà 9-slice là thành viên con nhộng.
     * Chúng dùng loose(name, d) để thu đều.
     *
     * Thiếu tên trong bảng thì scale9() rơi về 1/4 cạnh ngắn — sai ít hơn 1/3.
     */
    var RADIUS = {
        rm_btn_green:   40,
        rm_btn_orange:  40,
        rm_btn_grey:    41,
        rm_quit_btn:    38,
        rm_goal_panel:  35,
        rm_goal_banner: 40
    };

    /**
     * ══ ĐỘ VÕNG CỦA DẢI RUY-BĂNG rm_goal_banner ══
     *
     * rm_goal_banner là file RỜI (res/RoyalMatch/rm_goal_banner.png, 390x141),
     * không nằm trong atlas. Quét alpha từng cột thì mép trên của dải KHÔNG
     * thẳng: nó cao nhất ở giữa ảnh (cột 192) rồi tụt dần ra hai đầu.
     *
     *   cách tâm (điểm ảnh):  0   30   50   70   90  110  130  150  170  190
     *   tụt xuống (điểm ảnh): 0    1  1.5    3    5  7.5 10.5 14.5   21 31.5
     *
     * Tức hai đầu dải võng xuống hơn 31 điểm — gần một phần tư chiều cao của
     * chính nó. Đối xứng qua tâm nên bảng chỉ ghi một nửa.
     */
    var BANNER_SAG = [[0, 0], [30, 1], [50, 1.5], [70, 3], [90, 5],
                      [110, 7.5], [130, 10.5], [150, 14.5], [170, 21], [190, 31.5]];

    /** Tra bảng trên, nội suy tuyến tính. `u` tính bằng điểm ảnh GỐC. */
    function _bannerSag(u) {
        u = Math.abs(u);
        var t = BANNER_SAG, n = t.length, i, p, q;
        if (u >= t[n - 1][0]) {
            // Ra ngoài mép ảnh (dải bị kéo rộng hơn ảnh gốc): nối thẳng theo độ
            // dốc đoạn cuối. Để phẳng ở đây là chữ ngoài cùng lại hở ra.
            p = t[n - 2];
            q = t[n - 1];
            return q[1] + (u - q[0]) * (q[1] - p[1]) / (q[0] - p[0]);
        }
        for (i = 1; i < n; i++) {
            if (u <= t[i][0]) {
                p = t[i - 1];
                q = t[i];
                return p[1] + (u - p[0]) * (q[1] - p[1]) / (q[0] - p[0]);
            }
        }
        return 0;
    }

    /**
     * Năm viên màu. Bản gốc KHÔNG dùng hình tròn màu trơn mà dùng năm ĐỒ VẬT
     * hoàng gia — khiên (xanh dương), lá (xanh lá), sách (đỏ), vương miện (vàng),
     * ngọc (hồng). Chỉ số khớp RM_T.BLUE..PINK = 1..5, nên tra thẳng bằng màu.
     *
     * Phần tử 0 để trống: màu 0 là "không màu" trong mô hình, không có art.
     */
    var ITEM = [null, 'rm_item_blue', 'rm_item_green', 'rm_item_red',
                'rm_item_yellow', 'rm_item_pink'];
    var ITEM_SHADOW = [null, 'rm_shadow_blue', 'rm_shadow_green', 'rm_shadow_red',
                       'rm_shadow_yellow', 'rm_shadow_pink'];

    // Tên màu dùng để ghép tên khung của thùng-màu và bình thuốc có màu.
    var COLOR_NAME = [null, 'blue', 'green', 'red', 'yellow', 'pink'];

    /** Vật đặc biệt: khoá `sp` của mô hình -> khung trong atlas. */
    var SPECIAL = {
        rh:   'rm_rocket_h',
        rv:   'rm_rocket_v',
        tnt:  'rm_tnt',
        ball: 'rm_lightball',
        prop: 'rm_propeller'
    };
    var SPECIAL_SHADOW = {
        rh: 'rm_rocket_shadow', rv: 'rm_rocket_shadow',
        tnt: 'rm_tnt_shadow', ball: 'rm_lightball_shadow',
        prop: 'rm_propeller_shadow'
    };

    /**
     * Vật cản: tên trong RMBoard.OB -> danh sách khung theo MÁU CÒN LẠI.
     *
     * Quy ước: phần tử [0] là SẮP VỠ (còn một nhát), phần tử cuối là chắc nhất.
     * Chỗ gọi tra bằng `hp - 1` (xem obstacle()), tức ăn một nhát thì tụt một
     * khung — yếu dần, đúng chiều mắt người đọc.
     *
     * TRA THEO MÁU CÒN LẠI CHỨ KHÔNG PHẢI SỐ NHÁT ĐÃ ĂN. Bản cũ tra bằng
     * `maxHp - hp` nên chạy NGƯỢC: thùng gỗ đầy máu ra cái thùng trơn rồi càng
     * đánh càng mọc thêm ván. Và nó không thể đúng được, vì thùng gỗ có maxHp
     * chạy 1..4 tuỳ ô (RoyalMatchBoard.js: `b.hp = b.maxHp = t - RM_T.BOX1+1`):
     * Box1 phải ra thùng TRƠN còn Box4 ra thùng đóng đinh, mà cả hai đều đang
     * "chưa ăn nhát nào" — chỉ máu còn lại mới phân biệt được.
     *
     * Vì thế danh sách xếp YẾU TRƯỚC. Đối chiếu tận ảnh trong atlas
     * (scratchpad/rmsheet.py) chứ không đoán theo tên:
     *   rm_box_0 thùng trơn có vương miện, _1 một ván, _2 ba ván, _3 ván + nẹp
     *     + bốn đinh  -> đã yếu-trước sẵn.
     *   rm_vase_0 bình nứt, _1 bình lành -> đã yếu-trước sẵn.
     *   rm_owl_0 tượng cú còn nguyên, _1 sứt mẻ, _2 khối đá trơn -> ngược, nên
     *     ở đây phải viết đảo lại.
     *   rm_cbox_<màu>_0 hộp trơn, _1 một ván, _2 hai ván -> đã yếu-trước sẵn.
     *
     * Con số khung khớp đúng hp trong bảng OB:
     *   safe hp 5 -> 5 khung, owl hp 3 -> 3, cbox hp tối đa 3 -> 3, vase hp 2 -> 2.
     *   (cbox trong 200 màn hiện có toàn loại 1 ván, nên chỉ thấy khung _0.)
     * Cái nào ít khung hơn hp thì obstacle() tự kẹp về khung cuối, không ném lỗi
     * — nhưng lúc đó người chơi không thấy gì đổi, nên phải đeo thêm huy hiệu
     * đếm nhát (xem HP_BADGE).
     */
    var OBST = {
        box:   ['rm_box_0', 'rm_box_1', 'rm_box_2', 'rm_box_3'],
        vase:  ['rm_vase_0', 'rm_vase_1'],
        egg:   ['rm_egg'],
        owl:   ['rm_owl_2', 'rm_owl_1', 'rm_owl_0'],
        mail:  ['rm_mail'],
        coin:  ['rm_coin'],
        piggy: ['rm_piggy'],
        bird:  ['rm_bird_base'],
        bush:  ['rm_bush'],
        /*
         * Tủ két KHÔNG đi qua obstacle(). rm_safe_0..4 không phải năm mức hỏng
         * mà là năm LỚP LẮP: 0 thân (nửa trái), 1 cánh có khung vàng, 2 và 3 hai
         * kiểu mặt số, 4 tay quay chữ X có hồng ngọc. Cứ coi là mức hỏng thì máu
         * đầy chỉ vẽ rm_safe_0 — ra một khối tím trơn không hiểu là cái gì.
         * Đối chiếu rm_goal_safe (96x96) thấy rõ: thân + cánh + tay quay.
         * Giữ đủ năm tên ở đây chỉ để ALL_FRAMES tự đăng ký; ghép ở _bigSpec().
         */
        safe:  ['rm_safe_0', 'rm_safe_1', 'rm_safe_2', 'rm_safe_3', 'rm_safe_4'],
        log:     ['rm_log'],
        crusher: ['rm_crusher']
    };

    /**
     * Bóng đổ dưới vật cản. Chỉ vật RƠI mới có — vật đứng yên thì bản gốc không vẽ.
     *
     * KHÚC GỖ KHÔNG CÓ TÊN Ở ĐÂY dù rm_log_shadow có trong atlas. Gỗ đứng yên
     * (OB.log fall:false) và các ô gỗ nằm SÁT nhau thành một thanh dài, nên vẽ
     * một cái bóng rộng cả ô dưới TỪNG ô là ra một dãy vạch tối lặp lại, cắt
     * thanh gỗ thành từng khúc rời — đúng kiểu "UI chắp vá" anh thấy.
     */
    var OBST_SHADOW = {
        box: 'rm_box_shadow', vase: 'rm_vase_shadow', egg: 'rm_egg_shadow',
        mail: 'rm_mail_shadow', piggy: 'rm_piggy_shadow', bird: 'rm_bird_shadow'
    };

    /*
     * Luật đeo huy hiệu đếm nhát KHÔNG còn là một bảng gõ tay nữa — xem
     * _artKey() và needsBadge() ở dưới. Bảng cũ { mail, piggy, bush } dán số
     * lên cả những ô mà nhát tới đã tự nói ra rồi.
     */

    var _ready = false;
    var _frames = null;     // {tên khung: true} — biết khung nào có thật

    function _loosePath(n) { return DIR + n + '.png'; }

    /** Tên khung trong plist có đuôi .png; chỗ gọi thì không muốn nhớ điều đó. */
    function _fname(n) {
        return (n.slice(-4) === '.png') ? n : n + '.png';
    }

    function _indexFrames() {
        _frames = {};
        var cache = cc.spriteFrameCache;
        for (var i = 0; i < ALL_FRAMES.length; i++) {
            if (cache.getSpriteFrame(ALL_FRAMES[i])) _frames[ALL_FRAMES[i]] = true;
        }
    }

    /**
     * 16 hạt hiệu ứng rút thêm từ bản gốc (xem RMAssets.fx / RMAssets.chunk).
     * Để riêng một mảng cho hàm fx() dựng tên bằng tiền tố rm_fx_ + khoá ngắn,
     * và cũng để khối khai báo dưới đây chỉ cần một dòng.
     */
    var FX_NAMES = ['rm_fx_burst', 'rm_fx_puff', 'rm_fx_flare', 'rm_fx_ring',
        'rm_fx_ring2', 'rm_fx_smoke', 'rm_fx_sparkle', 'rm_fx_spark',
        'rm_fx_star5', 'rm_fx_swirl', 'rm_fx_streak', 'rm_fx_cone', 'rm_fx_dot',
        'rm_fx_chunk1', 'rm_fx_chunk2', 'rm_fx_chunk3'];

    /**
     * Danh sách khung để dò. Dựng từ chính các bảng ở trên cộng mấy khung lẻ,
     * nên thêm một dòng vào OBST là nó tự có mặt, không phải sửa hai chỗ.
     */
    var ALL_FRAMES = (function () {
        var out = [], k, i, c;
        function push(n) { if (n) out.push(_fname(n)); }
        for (i = 1; i < ITEM.length; i++) { push(ITEM[i]); push(ITEM_SHADOW[i]); }
        for (k in SPECIAL) { push(SPECIAL[k]); push(SPECIAL_SHADOW[k]); }
        for (k in OBST) for (i = 0; i < OBST[k].length; i++) push(OBST[k][i]);
        for (k in OBST_SHADOW) push(OBST_SHADOW[k]);
        for (c = 1; c <= 5; c++) {
            for (i = 0; i <= 2; i++) push('rm_cbox_' + COLOR_NAME[c] + '_' + i);
            push('rm_potion_liq_' + COLOR_NAME[c]);
        }
        ['rm_cell', 'rm_border_fill', 'rm_border_outer', 'rm_border_inner',
         'rm_grass_light', 'rm_grass_light2', 'rm_grass_dark', 'rm_grass_dark2',
         'rm_honey_solo', 'rm_honey_fill', 'rm_honey_side', 'rm_honey_corner',
         'rm_curtain_top', 'rm_curtain_mid', 'rm_curtain_bot',
         'rm_curtain_etop', 'rm_curtain_emid', 'rm_curtain_ebot', 'rm_curtain_knob',
         'rm_goal_cupboard', 'rm_goal_potion', 'rm_goal_safe', 'rm_goal_colorbox',
         'rm_cupboard_frame', 'rm_cupboard_inner', 'rm_cupboard_door',
         'rm_cupboard_shelf', 'rm_cupboard_plate',
         'rm_potion_base', 'rm_potion_glass', 'rm_potion_ring',
         'rm_bird_belly', 'rm_bird_beak', 'rm_bird_eyes', 'rm_bird_egg',
         'rm_bird_egg_back', 'rm_bird_pupil_r', 'rm_bird_pupil_l',
         'rm_bird_lid_top', 'rm_bird_lid_bot', 'rm_bird_lash',
         'rm_bird_arm', 'rm_bird_foot',
         'rm_log_bracket', 'rm_log_stud', 'rm_log_gauge', 'rm_goal_log',
         'rm_rocket_v_top', 'rm_rocket_v_bot', 'rm_rocket_h_left', 'rm_rocket_h_right',
         'rm_propeller_blade',
         'rm_icon_coin', 'rm_icon_heart', 'rm_icon_star', 'rm_icon_lock',
         'rm_star', 'rm_star_shadow', 'rm_plus'].forEach(push);
        /*
         * ══ KHUNG HIỆU ỨNG PHẢI KHAI Ở ĐÂY, KHÔNG CÓ ĐƯỜNG TẮT ══
         *
         * frame() chặn bằng has() mà has() chỉ tra _frames — bảng dựng từ đúng
         * cái mảng này. Nghĩa là: khung có nằm trong atlas cũng KHÔNG dùng được
         * nếu quên khai tên ở đây, và cái sai đó hoàn toàn CÂM — frame() trả
         * null, mọi hàm hiệu ứng lặng lẽ return, vụ nổ mất sạch mà log không hé
         * một chữ. Đã dính đúng một lần lúc thêm bộ rm_fx_ (v46).
         */
        FX_NAMES.forEach(push);
        return out;
    })();

    function _hasFrame(n) {
        n = _fname(n);
        return !!(_frames && _frames[n]);
    }

    /** Cỡ GỐC của một khung (px art), null nếu không có. Để tính tỉ lệ tay. */
    function _frameSize(n) {
        if (!_hasFrame(n)) return null;
        var f = cc.spriteFrameCache.getSpriteFrame(_fname(n));
        return f ? f.getOriginalSize() : null;
    }

    /*
     * ══ Ảnh NỬA TRÁI ══
     *
     * Bản gốc tiết kiệm atlas bằng cách chỉ vẽ một nửa những vật đối xứng dọc.
     * Đã đo bằng tay: soi gương xong ra vật vuông vắn, đúng khuôn hai ô.
     *   rm_cupboard_frame 142x297 -> 284x297 (khung tủ tím, đỉnh có hồng ngọc)
     *   rm_cupboard_inner 125x239 -> 250x239 (lòng tủ)
     *   rm_cupboard_door  140x247 -> 280x247 (cánh đôi, hai tay nắm)
     *   rm_potion_base    141x282 -> 282x282 (tủ gỗ cam hai tầng)
     *   rm_safe_0         141x278 -> 282x278 (thân két tím)
     * Mấy ảnh còn lại là ảnh ĐỦ, soi gương là sai: rm_bush, rm_potion_glass,
     * rm_safe_1..4, rm_cupboard_shelf, rm_cupboard_plate, rm_potion_liq_*.
     *
     * frame() co ảnh theo BỀ NGANG và không soi gương, nên khung tủ nửa trái vẽ
     * ở bề ngang gần hai ô thì cao thành BỐN ô và chỉ thấy nửa vật — đúng cái
     * "item to 3, 4 ô sai UI" trong ảnh anh gửi.
     */
    var HALF_ART = {
        'rm_cupboard_frame.png': 1, 'rm_cupboard_inner.png': 1,
        'rm_cupboard_door.png': 1, 'rm_potion_base.png': 1,
        'rm_safe_0.png': 1
    };

    /**
     * Một mảnh của vật 2x2, neo GIỮA đúng gốc toạ độ của chính nó.
     *
     * `kx`/`ky` là hệ số co CUỐI CÙNG (đã nhân sẵn k của cả vật). Tách hai chiều
     * vì mặt nước trong bình phải kéo cao lên mới ra khối nước.
     */
    function _part(name, kx, ky) {
        var fn = _fname(name);
        if (!_hasFrame(fn)) return null;

        if (!HALF_ART[fn]) {
            var sp = new cc.Sprite('#' + fn);
            sp.setScale(kx, ky);
            return sp;
        }
        // Cùng neo mép PHẢI ở x=0 nên hai nửa khớp nhau, không hở không đè.
        // Lối này đã chạy thật ở plus() bên dưới — JSB không có setFlippedX.
        var box = new cc.Node();
        var a = new cc.Sprite('#' + fn);
        var b = new cc.Sprite('#' + fn);
        var s = a.getContentSize();
        a.setAnchorPoint(1, 0.5); a.setPosition(0, 0); a.setScale(kx, ky);
        b.setAnchorPoint(1, 0.5); b.setPosition(0, 0); b.setScale(-kx, ky);
        box.addChild(a); box.addChild(b);
        box.setContentSize(cc.size(s.width * 2 * kx, s.height * ky));
        box.setCascadeOpacityEnabled(true);
        return box;
    }

    /**
     * Một mảnh NƯỚC trong bình thuốc.
     *
     * Ảnh rm_potion_liq_* là canvas 92x20 nhưng MỰC chỉ nằm ở x 2..88 (rộng
     * 87, tâm 45) và y 2..17 (cao 16, tâm 9.5) — lệch so với tâm canvas (46,
     * 10). Nếu tính vị trí theo cỡ canvas thì nước đặt đâu cũng lệch, nên hàm
     * này nhận thứ mình thật sự quan tâm — mép TRÊN, mép DƯỚI và bề ngang của
     * phần MỰC, toạ độ hộp 282 với +y hướng lên — rồi tự quy ra [tên, dx, dy,
     * sx, sy] cho _bigSpec.
     */
    function _liquid(name, top, bot, wide) {
        var sx = wide / 87, sy = (top - bot) / 16;
        return [name, sx, (top + bot) / 2 - 0.5 * sy, sx, sy];
    }

    /**
     * Kẹp một sprite vật cản cho CAO không quá một ô.
     *
     * frame() co ảnh theo BỀ NGANG. Với ảnh vuông thì vừa khít, nhưng bộ art
     * này có mấy khung cao hơn rộng: rm_vase_0/1 108x117 (cao hơn 8%), rm_piggy
     * 108x113 (4,6%). Co theo bề ngang xong đặt vào tâm ô là phần thừa chia đôi
     * thò lên trên và thò xuống dưới — nhìn ra "vật không khớp ô", và ở hàng
     * sát mép bàn thì nó còn liếm ra ngoài khung. Đúng chỗ chủ dự án chỉ:
     * "1 số loại vẫn lệch lạc không khớp ô".
     *
     * Ở đây co thêm cho CẠNH DÀI bằng một ô. Vật hơi bé lại vài phần trăm —
     * đổi lại nó nằm gọn trong ô, và mắt nhận ra "bé hơn tí" khó hơn nhiều so
     * với "tràn khỏi lưới".
     *
     * Ảnh THẤP hơn rộng (rm_mail 108x78) thì để nguyên: nó vốn đã nằm trong ô,
     * kéo cao lên là méo hình.
     */
    function _fitTall(sp, tw) {
        if (!sp || !(tw > 0)) return sp;
        var sz = sp.getContentSize();
        if (sz.height > sz.width && sz.height > 0) sp.setScale(tw / sz.height);
        return sp;
    }

    /**
     * Bảng ghép vật 2x2. Một mảnh là [tên, dx, dy, sx, sy]:
     *   dx/dy  lệch so với TÂM hộp thiết kế, đơn vị PIXEL ẢNH GỐC, +y hướng LÊN
     *   sx/sy  phóng thêm so với cỡ gốc (thiếu thì 1; thiếu sy thì lấy sx)
     * Thứ tự mảng là thứ tự lớp: mảnh sau nằm trên mảnh trước.
     *
     * `box` là chiều DÀI HƠN của vật sau khi soi gương. Chỗ gọi lấy k = tw / box
     * nên vật luôn nằm gọn trong hai ô, không tràn lên hàng trên — khác hẳn cách
     * cũ là mảnh nào cũng tự co về đúng bề ngang tw rồi chồng chung một tâm
     * (cái đĩa 98px bị bơm to bằng cả cái tủ, cái kệ 208x32 bị bóp lại).
     */
    function _bigSpec(name, hp, maxHp, color) {
        var mx = maxHp || 1, h = hp || 1, dmg = mx - h, p;

        if (name === 'cupboard') {
            /*
             * Cửa sổ trong khung tủ (quét alpha bản đã soi gương 284x297): mở từ
             * hàng 48 tới 277, cột 21 tới 262 -> 242x230, tâm cửa sổ THẤP hơn tâm
             * ảnh 14px. Nên ruột, kệ và cánh đều dời xuống 14.
             */
            p = [['rm_cupboard_inner', 0, -14],
                 ['rm_cupboard_shelf', 0, -20]];
            /*
             * ══ SỐ ĐĨA TRÊN KỆ = SỐ BÁT CÒN TRONG TỦ ══ (#500)
             *
             *   máu 2, còn 10 bát -> HAI chồng đĩa, kệ đầy
             *   máu 1, còn  5 bát -> MỘT chồng, kệ vơi đi trông thấy
             *
             * Bản cũ chỉ vẽ đĩa ở đúng máu 2, nên nhát thứ hai để lại một cái
             * tủ RỖNG mà vẫn bắt đánh thêm nhát nữa mới ăn điểm — đúng chỗ anh
             * kêu khó hiểu. Giờ nhát cuối vừa vỡ nốt chồng đĩa vừa tan cái tủ,
             * không còn trạng thái "tủ rỗng" nào phải đập.
             *
             * Hai chồng đặt lệch tâm 58: cửa sổ trong khung rộng 242 (đo ở chú
             * thích trên), đĩa gốc rộng 98 nên mép ngoài rơi vào 58+49 = 107,
             * còn cách thành tủ 14 điểm — không cấn khung.
             */
            if (dmg > 0 && h >= 2) {
                p.push(['rm_cupboard_plate', -58, 48]);
                p.push(['rm_cupboard_plate',  58, 48]);
            } else if (dmg > 0 && h >= 1) {
                p.push(['rm_cupboard_plate', 0, 48]);
            }
            p.push(['rm_cupboard_frame', 0, 0]);
            // Cánh còn đóng thì che hết ruột; ăn một nhát là cánh bật ra.
            if (dmg <= 0) p.push(['rm_cupboard_door', 0, -14]);
            return { box: 297, parts: p };
        }

        if (name === 'potion') {
            /*
             * Lòng tủ cam (đo cạnh sáng trên bản đã soi gương 282x282): dọc
             * 24..245, ngang 24..258, tâm lòng cao hơn tâm tủ 6.5px. Nhưng lòng
             * tủ KHÔNG rỗng suốt: hàng 166 là mép trên tấm ván MẶT TRƯỚC, từ đó
             * xuống là ván che, không phải chỗ nhìn xuyên qua được.
             *
             * Ảnh bình 106x129 mà mực chỉ tới hàng 83, 46 hàng dưới trống trơn.
             * Chỗ trống đó CỐ Ý: lấy kb = 221/129 thì đáy mực rơi đúng hàng 166,
             * tức đáy bình cắt phẳng nấp sau ván mặt trước — nên bình mới không
             * cần vẽ đáy. Đừng "sửa" kb theo chiều cao mực (83): làm thế bình
             * phình to thò xuống dưới ván, hỏng đúng cái mẹo của bản gốc.
             */
            var kb = 221 / 129;                 // 129 = chiều cao CANVAS ảnh bình
            var LIP = -25;                      // hàng 166 quy về toạ độ tâm hộp
            p = [['rm_potion_base', 0, 0]];
            var liq = 'rm_potion_liq_' + (COLOR_NAME[color] || 'blue');
            if (_hasFrame(liq)) {
                /*
                 * Ảnh nước gốc chỉ là MẶT nước (92x20). Bụng bình trong suốt nên
                 * dán y nguyên chỉ ra một vệt màu mỏng dính. Kéo thành KHỐI nước
                 * đứng trên mép ván, rồi chồng thêm một mặt nước mỏng ở mực trên
                 * cho ra đường ranh — đây là mảnh DUY NHẤT mang màu, mà bình có
                 * màu thì phải ăn bộ ĐÚNG MÀU mới hạ được, nhìn không rõ màu là
                 * không chơi được.
                 *
                 * Đáy khối nước phải dừng ở LIP. Bản cũ kéo tới -48 nên phần
                 * dưới bị vẽ ĐÈ LÊN ván mặt trước: đọc ra thành vũng màu loang
                 * trên mặt tủ chứ không ra nước trong bình.
                 *
                 * Bề ngang phải bám THÀNH BÌNH ở đúng cao độ mặt nước, vì bụng
                 * bình phình ở giữa rồi thóp lại lên vai. Quét alpha ảnh bình
                 * (scratchpad/potprev2.py) ra bề rộng lòng bình quy về hộp 282:
                 *   mặt nước y=+4  -> lòng ~172   y=+30 -> ~153   y=+56 -> ~112
                 * Nên mực càng cao thì đĩa mặt nước càng phải HẸP lại.
                 *
                 * Mực đầy cũ để +30: trên máy thật bình đọc ra mới non nửa,
                 * thành một thấu kính xanh lơ lửng giữa bụng bình chứ không ra
                 * "bình thuốc đầy" (chụp tận mắt ở scratchpad/L65_a.jpg, so bảng
                 * bốn phương án ở scratchpad/potprev2.jpg). Kéo mực đầy lên +56
                 * là chạm vai bình, đọc ngay ra bình đầy; nhát cuối tụt về +4
                 * thì hụt hẳn một khúc, hai trạng thái tách bạch rõ.
                 *
                 * Nội suy theo máu để bình máu 3 trở lên cũng có mực trung gian.
                 */
                var f = (mx > 1) ? (h - 1) / (mx - 1) : 1;   // 0 = sắp vỡ
                var top = 4 + 52 * f;
                p.push(_liquid(liq, top, LIP, 150 - 2 * f));
                p.push(_liquid(liq, top + 4, top - 8, 146 - 42 * f));
            }
            p.push(['rm_potion_glass', 0, 6.5, kb, kb]);
            return { box: 282, parts: p };
        }

        if (name === 'safe') {
            /*
             * Két có hp 5 — NĂM nhát, nên phải có NĂM hình khác nhau. Bản cũ chỉ
             * có ba (đủ tay quay / mất tay quay / trống), tức hai nhát giữa đánh
             * xong màn hình y nguyên: người chơi tưởng nhát đó trượt.
             *
             * Trong atlas không có khung hỏng nào để thêm, nhưng có bốn mảnh rời
             * dùng được: rm_safe_1 cánh khung vàng, rm_safe_2 mặt số kèm ngàm
             * chữ X SẪM (chỗ tay quay gãy để lại), rm_safe_3 mặt số trơn tâm cam,
             * rm_safe_4 tay quay chữ X vàng có hồng ngọc. Tháo dần bốn thứ đó là
             * ra đủ năm bước, mà không phải tự vẽ mảnh nào:
             *
             *   hp5  mặt số + tay quay vàng, thẳng      (còn mới)
             *   hp4  y thế nhưng tay quay VẶN LỆCH 38 độ (đã bị cạy một nhát)
             *   hp3  tay quay gãy, còn ngàm chữ X sẫm
             *   hp2  ngàm rụng nốt, trơ mặt số
             *   hp1  mặt số rơi ra, còn mỗi cánh
             *
             * Xoay là mảnh THỨ SÁU của spec (xem vòng lặp bên big2x2).
             */
            p = [['rm_safe_0', 0, 0], ['rm_safe_1', 0, 0]];
            if (h >= 4) {
                p.push(['rm_safe_3', 0, 0, 0.5]);
                p.push(['rm_safe_4', 0, 0, 0.62, 0.62, h >= mx ? 0 : 38]);
            } else if (h === 3) {
                p.push(['rm_safe_2', 0, 0, 0.5]);
            } else if (h === 2) {
                p.push(['rm_safe_3', 0, 0, 0.5]);
            }
            return { box: 282, parts: p };
        }

        if (name === 'bush') {
            // rm_bush 142x142 là ảnh ĐỦ và vuông sẵn, chỉ việc phóng ra hai ô.
            return { box: 142, parts: [['rm_bush', 0, 0]] };
        }

        return null;
    }

    /**
     * "Ở mức máu này thì vật cản TRÔNG như thế nào" — rút gọn thành một chuỗi.
     *
     * Chỉ dùng để SO SÁNH hai mức máu với nhau, nên không cần đẹp, chỉ cần: hai
     * mức vẽ ra khác nhau thì chuỗi phải khác nhau, mà giống nhau thì chuỗi
     * phải trùng. Đi đúng những nhánh mà obstacle()/big2x2()/bird() đi.
     */
    function _artKey(name, hp, maxHp, color) {
        var h = hp || 1;

        if (name === 'cbox') {
            return 'cbox' + Math.max(0, Math.min(2, h - 1));
        }
        if (name === 'bird') {
            // Vỏ trứng còn hay đã nứt — đó là toàn bộ khác biệt của con chim.
            return 'bird' + (((maxHp || 2) - h) > 0 ? 1 : 0);
        }
        var spec = _bigSpec(name, h, maxHp, color);
        if (spec) return name + JSON.stringify(spec.parts);

        var list = OBST[name];
        if (!list) return name;
        return list[Math.max(0, Math.min(list.length - 1, h - 1))];
    }

    /**
     * ══ KHI NÀO MỚI ĐƯỢC DÁN SỐ LÊN GÓC Ô ══
     *
     * Luật của bàn: phá một nhát thì phải THẤY có gì đó đổi. Con số ở góc chỉ
     * là đồ vá cho những chỗ KHÔNG thấy gì đổi — dán bừa lên chỗ khác là làm
     * bẩn bàn, và chủ dự án đã chỉ đúng ba ca:
     *
     *   • Hòm thư: mười nhát, mười lần y một khung -> PHẢI có số.
     *   • Con lợn: (theo lời anh) một nhát là vỡ -> nhát tới xoá luôn cả vật,
     *     thấy rõ mồn một, không cần số.
     *   • Lợn nằm dưới cỏ: nhát đầu ăn mất lớp cỏ. Cỏ biến mất CHÍNH LÀ cái
     *     "thấy đổi" rồi, nên trong lúc còn cỏ thì đừng dán số.
     *
     * Ba ca đó gộp lại thành đúng ba điều kiện dưới đây, và vì luật tính chứ
     * không tra bảng nên sau này thêm được khung hỏng mới cho loại nào là số ở
     * loại đó TỰ biến mất, không phải nhớ về đây xoá tên.
     *
     * @param covered ô đang còn cỏ / mật ong / rèm phủ lên hay không.
     */
    function _needsBadge(name, hp, maxHp, color, covered) {
        var h = hp || 0;
        // 0) Máy cưa và khúc gỗ KHÔNG đếm nhát bằng hp của chính ô.
        //    RoyalMatchBoard.js:985 chặn hai loại này trước khi tới `it.hp--`,
        //    nhát ăn đi thẳng vào _feedLog() để xẻ một khúc của cây gỗ. Nên hp
        //    của bệ máy là số canh gác (99, "không phá được"), không phải số
        //    nhát còn lại — dán nó lên góc ô là in ra một con "99" vô nghĩa
        //    cạnh cái máy, đúng cái vừa thấy trên máy thật ở màn 190.
        if (name === 'crusher' || name === 'log') return false;
        // 1) Nhát tới là xoá sổ luôn vật -> thay đổi rõ nhất có thể.
        if (h <= 1) return false;
        // 2) Lớp phủ sẽ tan trong nhát tới -> đã có cái để nhìn.
        if (covered) return false;
        // 3) Còn khung hỏng để đổi -> để hình tự kể, đừng chèn chữ số.
        return _artKey(name, h, maxHp, color) === _artKey(name, h - 1, maxHp, color);
    }

    return {

        /**
         * Nạp atlas + file rời. `cb` chạy MỘT lần khi xong.
         *
         * Nạp plist TRƯỚC rồi mới đánh chỉ mục khung: getSpriteFrame trả null nếu
         * hỏi trước lúc plist vào cache, và lúc đó has() sẽ nói dối là "không có"
         * cho cả 111 khung.
         */
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            var paths = [ATLAS_PNG];
            for (var i = 0; i < LOOSE.length; i++) paths.push(_loosePath(LOOSE[i]));

            cc.loader.load(paths, function () {
                try {
                    cc.spriteFrameCache.addSpriteFrames(ATLAS_PLIST, ATLAS_PNG);
                } catch (ex) {
                    cc.log('RM: nap atlas hong - ' + ex);
                }
                _indexFrames();
                _ready = true;
                cc.log('RM: art san sang, ' + ALL_FRAMES.length + ' khung khai bao');
                if (cb) cb();
            });
        },

        ready: function () { return _ready; },

        /** Khung này có thật trong atlas không. Hỏi trước khi dựng bố cục. */
        has: function (name) { return _hasFrame(name); },

        /**
         * Sprite từ một khung của atlas, co về bề ngang `tw` (0 = giữ cỡ gốc).
         *
         * Trả null nếu không có khung đó. Chỗ gọi PHẢI kiểm null — trả về một
         * hình sai vai trò còn tệ hơn không trả gì.
         */
        frame: function (name, tw) {
            var n = _fname(name);
            if (!this.has(n)) return null;
            var sp = new cc.Sprite('#' + n);
            if (tw > 0) {
                var w = sp.getContentSize().width;
                if (w > 0) sp.setScale(tw / w);
            }
            return sp;
        },

        /** Sprite từ một file rời. `tw` như frame(). */
        loose: function (name, tw) {
            var sp = new cc.Sprite(_loosePath(name));
            if (tw > 0) {
                var w = sp.getContentSize().width;
                if (w > 0) sp.setScale(tw / w);
            }
            return sp;
        },

        /**
         * Ảnh rời dựng thành Scale9 rồi đặt đúng cỡ. Dùng cho nút và panel.
         *
         * ══ VÌ SAO KHÔNG KÉO GIÃN THEO TRỤC DỌC, MỘT LẦN NỮA ══
         *
         * Bộ art này KHÔNG có nút nằm ngang nào. Tất cả đều là hình ĐỨNG:
         * rm_btn_green/orange 156x241 (bán kính bo góc ĐO ĐƯỢC 40), rm_btn_grey
         * 144x239 (r 41), rm_quit_btn 138x288 (r 38), rm_goal_panel 108x379
         * (r 35). Lý do là bản gốc lưu nút dưới dạng nửa trái rồi ghép đôi, và
         * nửa đó vốn là ảnh đứng. Bảng RADIUS ở đầu file ghi cách đo.
         *
         * Bản trước lấy viền = min(cạnh ngắn / 3, 45% cạnh ngắn ĐÍCH). Nút PLAY
         * 210x62 ra viền 27, trong khi bo góc thật là 40: phần cung từ 27 tới 40
         * rơi vào dải GIỮA, mà dải giữa của một ảnh cao 241 bị nén xuống còn 8
         * điểm. Kết quả là bo góc gãy một nhát ở giữa chừng và dải chuyển màu
         * (sáng trên → tối dưới, trải đều 241 điểm) bị dồn thành một vệt đen.
         * Đó đúng là "shape xấu" mà chủ dự án thấy.
         *
         * Cách ở đây: KHÔNG kéo giãn dọc một tí nào. Đặt chiều cao nội dung đúng
         * bằng chiều cao ẢNH GỐC (nên dải giữa theo trục dọc dài đúng như ảnh),
         * chỉ 9-slice theo trục NGANG, rồi setScale cả khối theo hệ số h/srcH.
         * Bo góc vì thế luôn tròn đều — nó chỉ nhỏ đi theo tỉ lệ, đúng như bản
         * gốc thu ảnh xuống bằng pixelsPerUnitMultiplier của Unity.
         *
         * `r` (tuỳ chọn) ghi đè bán kính; không truyền thì tra bảng RADIUS.
         */
        scale9: function (name, w, h, r) {
            var sp = new ccui.Scale9Sprite(_loosePath(name));
            var s = sp.getContentSize();
            sp.__rm9 = {
                w: s.width, h: s.height,
                r: (typeof r === 'number') ? r
                   : (RADIUS[name] || Math.floor(Math.min(s.width, s.height) / 4))
            };
            return this.resize9(sp, w, h);
        },

        /**
         * Đổi cỡ một Scale9 do scale9() dựng. Bố cục PHẢI gọi hàm này chứ không
         * gọi thẳng setContentSize: setContentSize bỏ qua hệ số thu ở trên nên
         * cái nút sẽ nhảy về đúng kiểu méo cũ.
         */
        resize9: function (sp, w, h) {
            var m = sp.__rm9;
            if (!m) { sp.setContentSize(cc.size(w, h)); return sp; }

            // Hệ số thu lấy theo CHIỀU CAO đích. Bề ngang thì kéo trong không
            // gian ẢNH (innerW), nên phần bị kéo là dải giữa chứ không phải góc.
            var k = h / m.h;
            var innerW = w / k;
            if (innerW < m.w) {
                // Đích tương đối cao hơn ảnh gốc — hiếm, nhưng nếu xảy ra thì
                // thu theo bề ngang cho khỏi ra chiều rộng nhỏ hơn ảnh (dải giữa
                // âm). Cao hơn đích một chút còn hơn méo.
                innerW = m.w;
                k = w / m.w;
            }

            var r = m.r;
            var rMax = Math.floor(Math.min(m.w, innerW, m.h) * 0.45);
            if (r > rMax) r = rMax;
            if (r > 0) {
                sp.setCapInsets(cc.rect(r, r, m.w - r * 2, m.h - r * 2));
            }
            sp.setContentSize(cc.size(Math.round(innerW), m.h));
            sp.setScale(k);
            return sp;
        },

        /**
         * Độ VÕNG của dải ruy-băng tại điểm cách tâm dải `sx` điểm MÀN HÌNH.
         * Trả về số điểm phải dịch chữ (âm = xuống). `w`, `h` là cỡ đã truyền
         * cho scale9('rm_goal_banner', w, h).
         *
         * Phải đi NGƯỢC 9-slice ngang mới tra bảng đúng: bốn góc giữ nguyên cỡ
         * ảnh, chỉ dải giữa bị kéo, nên một điểm trên màn không tỉ lệ thẳng với
         * cột ảnh của nó.
         */
        bannerArcY: function (sx, w, h) {
            var SRC_W = 390, SRC_H = 141, CAP = RADIUS.rm_goal_banner;
            var k = h / SRC_H;
            if (!(k > 0)) return 0;
            var innerW = w / k;
            if (innerW < SRC_W) { innerW = SRC_W; k = w / SRC_W; }

            var cx = Math.abs(sx) / k;               // về không gian ảnh
            var midDst = innerW / 2 - CAP;           // nửa dải giữa SAU khi kéo
            var midSrc = SRC_W / 2 - CAP;            // nửa dải giữa của ảnh gốc
            var u = (midDst > 0 && cx <= midDst) ? cx * midSrc / midDst
                                                 : midSrc + (cx - midDst);
            return -_bannerSag(u) * k;
        },

        /**
         * ══ TIÊU ĐỀ POPUP PHẢI CONG THEO DẢI RUY-BĂNG ══
         *
         * rm_goal_banner KHÔNG phải một thanh ngang — xem bảng đo ở BANNER_SAG.
         * Chữ vẽ thẳng thì hai đầu câu đâm ra khỏi lòng dải xanh và đè lên vệt
         * vàng-cam viền. Đúng lời chủ dự án: "title các popup text vẫn đè do
         * text thẳng, phần trống bên dưới cong".
         *
         * Thu nhỏ chữ KHÔNG chữa được: chữ bé thì cả câu chui vào giữa dải, còn
         * hai khoảng cong hai bên vẫn hở trống y nguyên.
         *
         * Nên bẻ chữ: mỗi ký tự một label, đặt lên đúng đường cong đo được và
         * XOAY theo tiếp tuyến, để cả câu nằm song song với dải.
         *
         * Một label một ký tự thì mất kerning của phông. Tiêu đề ở đây toàn chữ
         * HOA và ngắn ("LEVEL 199 CLEAR", "LEAVE LEVEL?") nên khoảng hở giữa các
         * chữ gần như không đổi; đổi lại không phải dựng phông bitmap cong.
         */
        arcTitle: function (font, size, color, ribW, ribH) {
            var n = new cc.Node();
            // Node trung gian KHÔNG bật cascade là chặn đứng đường mờ dần của
            // cha: thẻ đầu ván fadeIn/fadeOut cả khối mà từng ký tự ở đây vẫn
            // đục 255, chữ loé lên trên tấm bảng đang trong suốt.
            n.setCascadeOpacityEnabled(true);
            n.__rmArc = {
                font: font, size: size,
                color: color || cc.color(255, 240, 200),
                w: ribW, h: ribH, str: null, max: 0
            };
            return n;
        },

        /** Đổi chữ của một node do arcTitle() dựng. `maxW` = bề ngang tối đa. */
        setArcTitle: function (node, text, maxW) {
            var a = node && node.__rmArc;
            if (!a) return;
            text = (text === null || text === undefined) ? '' : String(text);
            if (a.str === text && a.max === maxW) return;
            a.str = text;
            a.max = maxW;

            // node PHẲNG do chính hàm này dựng, không phải scene — quét sạch con
            // ở đây là an toàn.
            node.removeAllChildren(true);
            if (!text) return;

            var space = a.size * 0.30, parts = [], widths = [], total = 0;
            var i, ch, lbl, w;
            for (i = 0; i < text.length; i++) {
                ch = text.charAt(i);
                if (ch === ' ') { parts.push(null); widths.push(space); total += space; continue; }
                lbl = new cc.LabelTTF(ch, a.font, a.size);
                lbl.setColor(a.color);
                w = lbl.getContentSize().width;
                // Ký tự đo ra 0 (phông thiếu glyph) mà cho bề ngang 0 là cả câu
                // dồn cục vào một chỗ. Lấy tạm bề ngang dấu cách.
                if (!(w > 1)) w = space;
                parts.push(lbl);
                widths.push(w);
                total += w;
            }
            if (!(total > 0)) return;

            var f = (maxW > 0 && total > maxW) ? maxW / total : 1;
            var x = -total * f / 2, d = 3, mid, y0, y1;
            for (i = 0; i < parts.length; i++) {
                w = widths[i] * f;
                lbl = parts[i];
                if (lbl) {
                    mid = x + w / 2;
                    // Tiếp tuyến bằng sai phân hai bên: khỏi phải đạo hàm giải
                    // tích một cái bảng đo.
                    y0 = this.bannerArcY(mid - d, a.w, a.h);
                    y1 = this.bannerArcY(mid + d, a.w, a.h);
                    lbl.setScale(f);
                    lbl.setPosition(mid, this.bannerArcY(mid, a.w, a.h));
                    // cc xoay THEO CHIỀU KIM ĐỒNG HỒ còn trục y hướng LÊN: đoạn
                    // dốc xuống bên phải (y1 < y0) phải ra góc DƯƠNG.
                    lbl.setRotation(-Math.atan2(y1 - y0, 2 * d) * 180 / Math.PI);
                    node.addChild(lbl);
                }
                x += w;
            }
        },

        /**
         * Tấm bảng 9-slice ĐÚNG NGHĨA (giãn cả hai chiều), kèm hệ số thu `k`.
         *
         * Khác scale9() ở chỗ nào và VÌ SAO CẦN CẢ HAI: scale9() cố ý KHÔNG giãn
         * dọc, hợp với cái nút cao 241 điểm ép xuống 62 (giãn dọc là dồn nát dải
         * chuyển màu). Nhưng tấm Target/Moves thì ngược: ảnh gốc rm_goal_panel là
         * 108x379 — một tấm ĐỨNG rất hẹp — còn chỗ cần là tấm NẰM 152x112. Không
         * giãn dọc thì hệ số thu k = 112/379 = 0.30, viền xanh 25 điểm co còn 7,
         * ra một cái khung chỉ mành treo chuông; bản gốc viền dày 12.
         *
         * Nên ở đây giãn cả hai chiều nhưng vẫn chừa `k` để chỗ gọi chọn ĐỘ DÀY
         * VIỀN: viền hiện ra = 25 * k. k = 0.48 cho ra 12, đúng bản gốc.
         *
         * Góc bo vẫn nguyên vẹn: cap inset giữ nguyên khối 4 góc, chỉ dải giữa bị
         * kéo, và dải giữa của tấm này là màu phẳng.
         */
        plate9: function (name, w, h, k, r) {
            var sp = new ccui.Scale9Sprite(_loosePath(name));
            var s = sp.getContentSize();
            k = k || 1;
            var iw = w / k, ih = h / k;
            var rr = (typeof r === 'number') ? r
                     : (RADIUS[name] || Math.floor(Math.min(s.width, s.height) / 4));
            var rMax = Math.floor(Math.min(s.width, s.height, iw, ih) * 0.45);
            if (rr > rMax) rr = rMax;
            if (rr > 0) sp.setCapInsets(cc.rect(rr, rr, s.width - rr * 2, s.height - rr * 2));
            sp.setContentSize(cc.size(Math.round(iw), Math.round(ih)));
            sp.setScale(k);
            sp.__rm9 = { w: s.width, h: s.height, r: rr };
            return sp;
        },

        // ── viên trên bàn cờ ────────────────────────────────────────────

        /** Viên màu 1..5, bề ngang `tw`. */
        item: function (color, tw) { return this.frame(ITEM[color], tw); },
        itemShadow: function (color, tw) { return this.frame(ITEM_SHADOW[color], tw); },

        /** Vật đặc biệt: 'rh' | 'rv' | 'tnt' | 'ball' | 'prop'. */
        special: function (sp, tw) { return this.frame(SPECIAL[sp], tw); },
        specialShadow: function (sp, tw) { return this.frame(SPECIAL_SHADOW[sp], tw); },

        /**
         * Vật cản. `name` là khoá trong RMBoard.OB, `hp`/`maxHp` là máu hiện tại.
         *
         * Khung chọn theo MÁU CÒN LẠI (hp - 1) — xem chú thích dài ở bảng OBST.
         * Hòm thư hp 10 mà chỉ một khung thì kẹp về khung cuối chứ không ném lỗi;
         * bù lại nó có huy hiệu đếm nhát (hpBadge).
         *
         * `color` chỉ dùng cho thùng-màu (cbox); mấy loại kia bỏ qua.
         *
         * Chỉ dùng cho vật MỘT Ô. Vật 2x2 đi đường big2x2(), ở đó đã co theo
         * cạnh dài rồi nên không cần kẹp gì thêm.
         */
        obstacle: function (name, hp, maxHp, tw, color) {
            var sp;
            if (name === 'cbox') {
                var cn = COLOR_NAME[color] || 'blue';
                var st = Math.max(0, Math.min(2, (hp || 1) - 1));
                sp = this.frame('rm_cbox_' + cn + '_' + st, tw);
            } else {
                var list = OBST[name];
                if (!list) return null;
                var i = Math.max(0, Math.min(list.length - 1, (hp || 1) - 1));
                sp = this.frame(list[i], tw);
            }
            return _fitTall(sp, tw);
        },

        /**
         * Huy hiệu "còn mấy nhát" cho những ô mà nhát tới KHÔNG đổi hình gì
         * (xem _needsBadge). Trả null cho mọi ca khác — chỗ gọi cứ hỏi thẳng,
         * không phải tự lọc.
         *
         * Trả về cc.Node BỌC NGOÀI chứ không phải con của sprite vật cản: sprite
         * đó đã bị frame() phóng theo tw rồi, treo chữ vào nó là chữ ăn luôn hệ
         * số phóng, mỗi cỡ ô ra một cỡ chữ khác nhau.
         *
         * Đặt ở góc DƯỚI-PHẢI: góc trên hay đụng lớp cỏ/mật ong, còn nửa dưới ô
         * thì phần lớn vật cản đều để trống chân.
         */
        hpBadge: function (name, hp, maxHp, tw, color, covered) {
            var h = hp || 0;
            if (!_needsBadge(name, h, maxHp, color, covered)) return null;

            var n = new cc.Node();
            var r = tw * 0.19;
            var cx = tw * 0.31, cy = -tw * 0.31;

            /*
             * drawDot chứ không phải drawCircle: drawCircle nhận BẢY tham số,
             * nhét màu vào ô thứ sáu là ra NaN rồi ném lỗi câm giữa hàm dựng.
             * Vẽ MỘT lần lúc dựng node, không đụng lại mỗi khung hình.
             */
            var g = new cc.DrawNode();
            g.drawDot(cc.p(cx, cy), r, cc.color(255, 255, 255, 235));
            g.drawDot(cc.p(cx, cy), r * 0.82, cc.color(58, 44, 96, 240));
            n.addChild(g, 0);

            var lb = new cc.LabelTTF(String(h), RM_FONT, Math.round(tw * 0.26));
            lb.setColor(cc.color(255, 232, 150));
            lb.setPosition(cx, cy);
            n.addChild(lb, 1);
            return n;
        },

        obstacleShadow: function (name, tw) {
            return OBST_SHADOW[name] ? this.frame(OBST_SHADOW[name], tw) : null;
        },

        /**
         * Vật cản 2x2 dựng bằng NHIỀU mảnh (tủ, bình thuốc, két). Trả cc.Node
         * neo giữa: mọi mảnh xoay quanh gốc toạ độ của node, y như vật 1x1 nên
         * chỗ gọi không phải xử lý riêng.
         *
         * Bố cục đọc từ _bigSpec() — xem chú thích dài ở đó. `tw` là bề ngang
         * đích (thường = 2 ô x 0.96); vật khớp theo chiều DÀI HƠN nên không bao
         * giờ tràn ra khỏi hai ô.
         *
         * `color` cho bình thuốc có màu (RM_COLOR_POTION); 0 = bình không màu.
         */
        big2x2: function (name, hp, maxHp, tw, color) {
            var n = new cc.Node();
            var spec = _bigSpec(name, hp, maxHp, color);

            if (!spec) {
                /*
                 * Không có bảng ghép thì vẫn phải VỪA khuôn hai ô: khớp theo
                 * chiều dài hơn, chứ frame() chỉ khớp bề ngang nên ảnh cao hơn
                 * rộng là tràn lên hàng trên.
                 */
                var one = this.obstacle(name, hp, maxHp, 0, color);
                if (one) {
                    var s = one.getContentSize();
                    var m = Math.max(s.width, s.height);
                    if (m > 0 && tw > 0) one.setScale(tw / m);
                    n.addChild(one);
                }
                n.setContentSize(cc.size(tw, tw));
                return n;
            }

            var k = tw / spec.box;
            spec.parts.forEach(function (p, i) {
                var sx = p[3] || 1;
                var sy = p[4] || sx;
                var sp = _part(p[0], k * sx, k * sy);
                if (!sp) return;
                sp.setPosition(p[1] * k, p[2] * k);
                if (p[5]) sp.setRotation(p[5]);   // mảnh thứ 6: xoay, xem két
                n.addChild(sp, i);
            });

            /*
             * ══ CON SỐ BÁT CÒN LẠI TRONG TỦ ══ (#500)
             *
             * "chứa 10 bát nhưng ko thể hiện đc chứa 10 bát, nên thêm số lượng
             * bát khi tủ mở."
             *
             * KHÔNG đi qua hpBadge: hpBadge đếm số NHÁT còn phải đánh và cố ý
             * im lặng khi hình có đổi giữa hai nhát (xem _needsBadge). Ở đây
             * hình CÓ đổi (hai chồng đĩa -> một chồng) mà con số vẫn phải hiện,
             * vì thứ người chơi cần biết là "còn mấy cái bát", không phải "còn
             * mấy nhát". Hai con số khác nghĩa nên không dán chồng nhau.
             *
             * Chỉ hiện khi cánh ĐÃ MỞ (hp < maxHp): tủ còn đóng thì chưa ai
             * nhìn thấy cái bát nào, in số lên cánh là lộ trước.
             *
             * Đặt dưới kệ, trong lòng tủ — chỗ duy nhất còn trống ở cả hai
             * trạng thái đĩa, và không đụng huy hiệu góc dưới-phải của ô.
             */
            if (name === 'cupboard' && hp > 0 && hp < (maxHp || 0)) {
                var left = rmBowlsLeft(hp, maxHp);
                var by = -tw * 0.19, br = tw * 0.115;

                // drawDot, KHÔNG drawCircle: drawCircle nhận BẢY tham số, nhét
                // màu vào ô thứ sáu là ra NaN rồi ném lỗi câm giữa hàm dựng.
                var bg = new cc.DrawNode();
                bg.drawDot(cc.p(-br * 0.7, by), br, cc.color(38, 24, 66, 232));
                bg.drawDot(cc.p(br * 0.7, by), br, cc.color(38, 24, 66, 232));
                bg.drawRect(cc.p(-br * 0.7, by - br), cc.p(br * 0.7, by + br),
                            cc.color(38, 24, 66, 232), 0, cc.color(38, 24, 66, 232));
                n.addChild(bg, 90);

                var nb = new cc.LabelTTF(String(left), RM_FONT,
                                         Math.round(tw * 0.155));
                nb.setColor(cc.color(255, 232, 150));
                nb.setPosition(0, by);
                n.addChild(nb, 91);
            }

            n.setContentSize(cc.size(tw, tw));
            return n;
        },

        /**
         * Chim: ghép 12 mảnh theo ĐÚNG bố cục prefab BirdItemView của bản gốc.
         *
         * Bản cũ ghép bốn mảnh bằng frame(p, tw) — mảnh nào cũng bị co cho BỀ
         * NGANG bằng cả ô rồi chồng chung một tâm. Kết quả: cái bụng 62px bị bơm
         * to 1.74 lần, và rm_bird_eyes (ảnh goz_aki = hai lòng TRẮNG mắt, vẽ sau
         * cùng) bị bơm 1.15 lần nên trùm kín mặt. Trên máy đọc ra "cục đỏ có bọt
         * trắng", xếp bốn con một cột thì đúng như ảnh anh gửi.
         *
         * Cách làm đúng: mọi mảnh chim giữ PIXEL GỐC trong atlas (xem chú thích
         * ở tools/extract_royalmatch_art.py), rồi ở đây dùng MỘT hệ số chung
         * k = tw / 140 — 140 là m_PixelsToUnits của bản gốc, tức một ô = 140 px.
         * Toạ độ dưới đây là transform trong prefab nhân 140, +y hướng LÊN.
         *
         * `hp`/`maxHp`: chim máu 2. Còn nguyên thì đứng trong vỏ trứng; ăn một
         * nhát là vỏ trứng vỡ mất, thấy cả thân — nhìn là biết còn một nhát nữa.
         *
         * KHÔNG vẽ mí mắt (ust/alt_kapak) và lông mi: đó là khung NHẮM MẮT của
         * animation chớp mắt, vẽ đè vào là con chim ngủ, mất hẳn con mắt.
         */
        bird: function (tw, hp, maxHp) {
            var n = new cc.Node();
            var k = tw / 140;
            var cracked = (maxHp || 2) - (hp || maxHp || 2) > 0;

            // [tên, dx, dy, soi gương ngang]
            var parts = [
                ['rm_bird_egg_back',   0,    -9.8,  0],
                ['rm_bird_foot',     -21,   -57.4,  0],
                ['rm_bird_foot',      21,   -56.0,  1],
                ['rm_bird_base',       0,     9.8,  0],
                ['rm_bird_eyes',       0,    25.2,  0],
                ['rm_bird_belly',      0,   -35.0,  0],
                ['rm_bird_arm',      -58.8, -16.8,  0],
                ['rm_bird_arm',       58.8, -16.8,  1],
                ['rm_bird_pupil_r',    7.0,  23.8,  0],
                ['rm_bird_pupil_l',   -5.6,  25.2,  0],
                ['rm_bird_beak',       0,     4.2,  0]
            ];
            if (!cracked) parts.push(['rm_bird_egg', 0, -29.4, 0]);

            parts.forEach(function (p, i) {
                var fn = _fname(p[0]);
                if (!_hasFrame(fn)) return;
                var sp = new cc.Sprite('#' + fn);
                sp.setScale(p[3] ? -k : k, k);
                sp.setPosition(p[1] * k, p[2] * k);
                n.addChild(sp, i);
            });
            n.setCascadeOpacityEnabled(true);
            n.setContentSize(cc.size(tw, tw));
            return n;
        },

        /**
         * Một ô THÂN GỖ.
         *
         * Log_Mid là mặt cắt một khúc gỗ nằm NGANG (vân sáng chạy ngang giữa
         * thân). Vẽ y nguyên cho cột gỗ dựng đứng thì mỗi ô là một khúc rời,
         * cả cột thành cái thang có vạch — đã dựng ảnh mô phỏng ra nhìn tận
         * mắt (scratchpad/crushprev.jpg) trước khi sửa. Xoay 90 độ là cả cột
         * liền thành một thanh.
         *
         * `dir` lấy thẳng từ id tile (36-39) và đã đối chiếu với trục thật của
         * từng thanh: 595/595 ô gỗ trong 200 màn khớp, nên tin được.
         *
         * Vẽ ĐỦ bề rộng ô (không co 0.94 như vật cản thường) để hai ô gỗ kề
         * nhau khít lại, không hở khe.
         *
         * MỖI Ô MỘT ĐINH TÁN. Log_Mid là dải chuyển màu trơn, không vân không
         * mối, nên xếp bốn năm ô liền là ra một TẤM CAM ĐẶC — phóng to xem tận
         * mắt (scratchpad/logprev.jpg, hàng A) thì đúng là bức tường cam, không
         * đọc ra nổi thanh gỗ dài mấy khúc, tức không đọc ra phải ăn mấy nhát.
         * Đó chính là chỗ "UI chắp vá, không hiểu chơi kiểu gì" anh nói.
         *
         * Đinh tán KHÔNG phải hình tự vẽ: nó là Spike_Base trong LogItemAtlas
         * của bản gốc, và icon mục tiêu Goalicon vẽ sẵn khúc gỗ có HAI cái đinh
         * y như vậy — nên đây là dựng lại bản gốc, không phải thêm thắt. Bản
         * gốc còn có nhịp LogSpikeRotateHorizontal/Vertical, vậy đinh quay theo
         * trục thanh gỗ; ở đây quay 90 độ cho thanh dựng đứng.
         *
         * Tỉ-lệ k*0.6 lấy bằng mặt đồng hồ của bệ máy: đo trên Goalicon thì
         * đinh rộng cỡ 0.3 bề ngang khúc gỗ, k*0.6 ra đúng khoảng đó.
         */
        log: function (tw, dir) {
            var sp = this.frame('rm_log', tw);
            if (!sp) return null;
            var vert = (dir === 'u' || dir === 'd');
            var k = tw / 140;

            // HAI CÂY SONG SONG KỀ NHAU PHẢI HỞ RA. Màn 194 có bốn cột gỗ
            // dựng, cột 0-1 kề nhau và cột 3-4 kề nhau; vẽ đủ bề rộng ô thì
            // hai cột dính liền thành MỘT tấm cam, chụp máy thật xem tận mắt
            // (scratchpad/L194_log.jpg) không đọc ra là hai cây. Nên chỉ giữ
            // đủ bề rộng theo TRỤC cây (để các khúc trong cùng cây liền mạch),
            // còn chiều VUÔNG GÓC thì co lại cho lộ nền ô ra làm khe.
            // 0.86 đo bằng mắt trên bảng so sánh scratchpad/logprev2.jpg.
            //
            // Ảnh gốc LogShadow lót dưới: nó cao 126 trên 108 bề ngang, tức
            // dôi ra đúng hai đầu VUÔNG GÓC — bản gốc dùng nó viền tối quanh
            // thân gỗ, ở đây nó lấp luôn khe giữa hai cột thành vệt tối.
            // Xoay cùng thân nên trục dôi luôn nằm ngang trục cây.
            var NARROW = 0.86;
            sp.setScaleY(sp.getScaleY() * NARROW);
            if (vert) sp.setRotation(90);

            var n = new cc.Node();
            /**
             * ══ BÓNG ĐỔ PHẢI DỪNG Ở MÉP Ô, KHÔNG ĐƯỢC LIẾM SANG Ô BÊN ══
             *
             * frame() co ảnh theo BỀ NGANG. rm_log_shadow là 108x126, nên co
             * xong nó cao 1,167 ô — dôi 0,083 ô ra MỖI đầu vuông góc với thân
             * gỗ. Viên nằm ô kề bên chỉ rộng 0,94 ô, tức mép viên chỉ cách
             * ranh ô 0,03 ô: phần dôi kia ăn đứt 0,05 ô đáy viên. Trên máy ra
             * đúng cái ảnh chủ dự án gửi — dầm gỗ "cắn" mất chân mấy viên hàng
             * trên và hàng dưới, nhìn như cả dầm bị đặt lệch xuống.
             *
             * Ép chiều vuông góc còn 0,96 ô: vẫn thừa 0,10 ô so với thân gỗ đã
             * co 0,86 nên khe giữa hai cây song song vẫn được lấp thành vệt
             * tối (đó là lý do NARROW tồn tại), mà không bao giờ vượt ranh ô.
             * Chiều DỌC THÂN giữ đúng 1 ô để các khúc trong cùng một cây nối
             * liền mạch, không hiện vạch cắt giữa hai ô.
             */
            var sh = this.frame('rm_log_shadow', tw);
            if (sh) {
                var shh = sh.getContentSize().height;
                if (shh > 0) sh.setScaleY(tw * 0.96 / shh);
                if (vert) sh.setRotation(90);
                n.addChild(sh, -1);
            }
            n.addChild(sp, 0);

            var st = _part('rm_log_stud', k * 0.6, k * 0.6);
            if (st) {
                if (vert) st.setRotation(90);
                n.addChild(st, 1);
            }
            n.setCascadeOpacityEnabled(true);
            n.setContentSize(cc.size(tw, tw));
            return n;
        },

        /**
         * Bệ MÁY CƯA (tile 49) — đầu máy nằm ở một đầu thanh gỗ.
         *
         * Cơ chế đọc ra từ chính file màn (xem scratchpad/logmap.js): mỗi hàng
         * hoặc cột có một bệ ở MỘT ĐẦU, phần còn lại là thân gỗ 36-39 mà hướng
         * chỉ về bệ của nó. Màn 143 còn đảo đầu so le từng hàng một.
         *
         * Bản cũ vẽ bệ bằng rm_crusher — mà đó là icon mục tiêu của máy NGHIỀN
         * ĐÁ (Items-IceCrusher-ice_goal), sai hẳn họ. Trên bàn nó ra một cục
         * tròn vô nghĩa nằm cạnh bức tường gỗ cam, không ai đoán được là máy,
         * cũng không biết máy quay về hướng nào — đúng cái "không hiểu chơi kiểu
         * gì" anh nói.
         *
         * Bản gốc dựng bệ bằng ke L kim loại trong SpriteAtlas LogItemAtlas.
         * Đã phóng to xem tận mắt: bốn cái Machine_*_Corner là CÙNG một hình L
         * (góc dưới-trái, một tay chạy sang phải, một tay chạy lên trên), nên ở
         * đây chỉ lấy MỘT khung rồi soi gương dọc: hai chữ L úp vào nhau thành
         * dấu ngoặc "[" hở về phía thanh gỗ.
         *
         * `dir` là hướng TỪ BỆ NHÌN RA GỖ ('l'/'r'/'u'/'d'), do _load() bên
         * RoyalMatchBoard dò ô gỗ kề bên mà đặt. Hình gốc hở sang PHẢI nên góc
         * quay đo từ đó; cc.setRotation dương là chiều kim đồng hồ.
         *
         * Mặt đồng hồ KHÔNG nằm trong node quay: quay theo là có hướng nó lộn
         * ngược đầu.
         */
        crusher: function (tw, dir, left) {
            var n = new cc.Node();
            var k = tw / 140;

            if (_hasFrame('rm_log_bracket')) {
                var arm = new cc.Node();
                arm.setRotation({ r: 0, u: -90, l: 180, d: 90 }[dir || 'r'] || 0);
                [1, -1].forEach(function (my, i) {
                    var sp = new cc.Sprite('#rm_log_bracket.png');
                    sp.setScale(k, k * my);
                    arm.addChild(sp, i);
                });
                n.addChild(arm, 0);
            }
            // Mặt đồng hồ để k*0.6 thì trên máy thật nó chỉ còn bằng nửa ô,
            // cả bệ đọc ra một cục xám có chấm cam — chụp xem tận mắt ở
            // scratchpad/L194_log.jpg. Counter gốc rộng 122 trên khổ ô 140,
            // tức k*1.0 vẫn nằm gọn trong ô; lấy 0.85 cho vòng cam nổi hẳn
            // lên mà hai tay ke L vẫn thò ra hai bên (so bằng mắt ở
            // scratchpad/logprev2.jpg, cột 3 và 4).
            var g = _part('rm_log_gauge', k * 0.85, k * 0.85);
            if (g) n.addChild(g, 1);

            /*
             * ══ MẶT ĐỒNG HỒ PHẢI CÓ SỐ, KHÔNG THÌ NÓ LÀ CÁI VÒNG TRỐNG ══
             *
             * `Counter` của bản gốc tên đúng nghĩa là đồng hồ ĐẾM: giữa nó là
             * một đĩa kem trống để in số lên. Vẽ trơn thì cả cột máy đọc ra dãy
             * ô tròn cùng một kiểu, không nói được cây gỗ còn mấy khúc — mà
             * chính cái "còn mấy khúc" mới là thứ người chơi cần biết để chọn
             * đánh máy nào trước.
             *
             * Số này KHÁC huy hiệu góc ô (hpBadge): hpBadge đếm nhát ăn vào
             * chính ô đó, còn đây đếm số ô gỗ CÒN LẠI của cây mà máy đang ngậm
             * — nên bệ máy vẫn bị _needsBadge loại, không dán hai con số chồng
             * nhau lên một ô.
             *
             * Cỡ chữ theo mặt đồng hồ: đĩa kem chiếm cỡ 0,42 bề ngang Counter,
             * Counter vẽ ở 0,85k nên 0,26 ô là vừa hai chữ số mà không chạm
             * vành cam.
             */
            var lv = (left == null) ? 0 : (left | 0);
            if (lv > 0) {
                var lb = new cc.LabelTTF(String(lv), RM_FONT, Math.round(tw * 0.26));
                lb.setColor(cc.color(96, 56, 24));
                n.addChild(lb, 2);
            } else {
                /*
                 * ══ MÁY XẺ XONG THÌ PHẢI ĐỌC RA "XONG" ══
                 *
                 * Bắt tận tay ở màn 190 trên BlueStacks: xẻ hết 8 trong 9 cây,
                 * cả cột máy còn lại tám cái VÒNG VÀNG RỖNG - mặt đồng hồ vẫn
                 * vẽ nhưng không có số nào in lên. Nhìn ra đúng một widget hỏng
                 * giữa bàn, và người chơi không phân biệt nổi máy nào còn gỗ
                 * (chỉ máy trên cùng còn số 3) với máy nào đã xong.
                 *
                 * Bệ máy không phá được nên nó nằm đó tới hết màn - không thể
                 * chỉ xoá node đi. Nên đóng dấu tick lên mặt đồng hồ, đúng cách
                 * ô mục tiêu trên HUD báo "đủ rồi", rồi hạ sáng cả bệ xuống cho
                 * nó chìm hẳn so với máy còn đang ngậm gỗ.
                 */
                var kids = n.getChildren();
                for (var ci = 0; ci < kids.length; ci++) {
                    // Ke L nằm trong node xoay nên phải bật cascade mới ngấm
                    // xuống hai sprite con; mặt đồng hồ thì tô thẳng.
                    kids[ci].setCascadeColorEnabled(true);
                    kids[ci].setColor(cc.color(146, 146, 146));
                }
                // Dấu tick giữ nguyên màu gốc: thêm SAU vòng tô xám ở trên.
                var tk = this.check(Math.round(tw * 0.34));
                if (tk) n.addChild(tk, 2);
            }

            n.setCascadeOpacityEnabled(true);
            n.setContentSize(cc.size(tw, tw));
            return n;
        },

        // ── phủ lên ô ───────────────────────────────────────────────────

        /** Cỏ: mức 1 (sáng) hoặc 2 (tối). Hai biến thể mỗi mức, chọn theo ô cho đỡ lặp. */
        grass: function (level, variant, tw) {
            var base = (level >= 2) ? 'rm_grass_dark' : 'rm_grass_light';
            return this.frame(base + (variant ? '2' : ''), tw);
        },

        honey: function (tw) { return this.frame('rm_honey_solo', tw); },

        /**
         * Rèm phủ một ô, ghép từ BỐN MẢNH NỬA Ô.
         *
         * ══ MIẾNG LÁT LÀ NỬA Ô, KHÔNG PHẢI MỘT Ô ══
         *
         * Cả bundle gốc quy ước 1 ô = 140 px (m_PixelsToUnits). Ba mảnh `tile_*`
         * chỉ rộng 70 => mỗi mảnh phủ ĐÚNG NỬA Ô. Bản cũ trải mỗi mảnh hết một
         * ô, tức phóng to gấp đôi: sợi vải thành tấm bản to sụ, thanh treo vàng
         * dày như cây xà ngang, cả băng rèm dọc ra một BỨC TƯỜNG XANH phẳng lì —
         * đúng cái ảnh màn 199 chủ dự án gửi kèm chữ "rất xấu".
         *
         *   tile_top02 70x74   thanh treo + 4 dòng lề trên
         *   tile_mid   70x70    lưới trơn
         *   tile_bot   70x108   lưới + diềm vàng (70) rồi 38 dòng bóng đổ mềm
         *   end_top02  77x74 | end_mid 77x70 | end_bot 79x108
         *                       mép BÊN của tấm rèm: 70 phần sợi + phần viền
         *                       tròn xoắn lại, thò ra ngoài
         *   top_button 24x24    núm vàng bịt hai đầu thanh treo
         *
         * Mảnh `end_*` có viền MỜ DẦN. Dán hai mảnh đối xứng lưng nhau là lộ nền
         * phía sau thành một vệt màu giữa ô — nên luôn lót `tile_*` ĐẶC xuống
         * trước rồi mới dán `end_*` đè lên.
         *
         * Chiều dọc vẫn ghim theo MÉP chứ không theo tâm:
         *   'top' để 4 dòng lề thò lên trên, phần hình lấp kín nửa ô.
         *   'bot' để 38 dòng bóng đổ rơi xuống dưới, đúng ý art.
         *
         * `up/dn/lf/rt` = ô kề bên CÓ rèm không (để biết đâu là mép ngoài).
         * `hp >= 2` (rèm hai lớp) thì nhuộm tối 0,78 cho ra cảm giác vải dày —
         * màn 194 có nửa bàn hp1 nửa bàn hp2, không nhuộm thì y hệt nhau.
         */
        curtain: function (tw, up, dn, lf, rt, hp) {
            if (!_hasFrame('rm_curtain_mid')) return null;
            var H = tw * 0.5;                 // nửa ô = đúng một miếng lát
            var k = H / 70;                   // 70 px art -> nửa ô
            var tint = (hp >= 2) ? cc.color(199, 199, 199) : null;
            var n = new cc.Node();
            n.setContentSize(cc.size(tw, tw));
            var self = this;

            var put = function (name, part, mirror, bx, by, ox) {
                var s = self.frame(name, 0);
                if (!s) return;
                s.setScale(mirror ? -k : k, k);
                var oy = 0;
                var over = s.getContentSize().height * k - H;
                if (over > 0.5) {
                    if (part === 'top') oy = over / 2;
                    else if (part === 'bot') oy = -over / 2;
                }
                if (tint) s.setColor(tint);
                s.setPosition(bx + ox, by + oy);
                n.addChild(s);
            };

            var hr, hc, topm, botm, lfm, rtm, part, bx, by, ew, sz;
            for (hr = 0; hr < 2; hr++) {
                for (hc = 0; hc < 2; hc++) {
                    topm = (hr === 0 && !up);
                    botm = (hr === 1 && !dn);
                    lfm = (hc === 0 && !lf);
                    rtm = (hc === 1 && !rt);
                    part = topm ? 'top' : (botm ? 'bot' : 'mid');
                    bx = (hc === 0) ? -H / 2 : H / 2;
                    by = (hr === 0) ? H / 2 : -H / 2;
                    put('rm_curtain_' + part, part, false, bx, by, 0);
                    if (lfm || rtm) {
                        sz = _frameSize('rm_curtain_e' + part);
                        ew = (sz ? sz.width : 77) * k;
                        // Mép trong ăn khớp biên nửa ô, phần bụng phình RA NGOÀI.
                        put('rm_curtain_e' + part, part, lfm, bx, by,
                            (ew - H) / 2 * (lfm ? -1 : 1));
                    }
                }
            }
            if (!up) {                        // núm vàng bịt hai đầu thanh treo
                if (!lf) put('rm_curtain_knob', 'mid', false, -0.82 * H, 0.84 * H, 0);
                if (!rt) put('rm_curtain_knob', 'mid', false, 0.82 * H, 0.84 * H, 0);
            }
            return n;
        },

        /**
         * Ô lưới. `dark` = ô tối của thế cờ ca-rô (bản gốc kẻ ca-rô hai tông).
         *
         * rm_cell là ĐĨA TRẮNG TINH 36x36 — mặt nạ, không phải hình hoàn chỉnh
         * (xem đầu file). Vẽ trần ra là được đúng cái "slot trắng sau ô" mà chủ
         * dự án kêu. Nên ở đây luôn nhuộm về tông xanh đêm của mặt bàn rồi hạ độ
         * đục: ô hiện ra như một vệt lõm trên nền gỗ, đúng kiểu bản gốc.
         *
         * setColor chạy thật vì đây là cc.Sprite thường, không phải Scale9Sprite.
         */
        cell: function (tw, dark) {
            var sp = this.frame('rm_cell', tw);
            if (!sp) return null;
            sp.setColor(cc.color(8, 26, 56));
            sp.setOpacity(dark ? 104 : 72);
            return sp;
        },

        // ── mảnh dựng bố cục ────────────────────────────────────────────

        /**
         * Khối màu đặc, dựng từ mặt nạ trắng rm_border_fill (17x17).
         *
         * Kéo giãn phi tỉ lệ ở đây KHÔNG sao: ảnh là một ô vuông trắng phẳng lì,
         * không có bo góc để mà méo, không có gradient để mà dồn. Đây là ngoại lệ
         * duy nhất của luật "đừng kéo phi tỉ lệ" ghi ở trên.
         */
        panel: function (w, h, color, opacity) {
            var sp = this.frame('rm_border_fill', 0);
            if (!sp) return null;
            var s = sp.getContentSize();
            if (s.width > 0)  sp.setScaleX(w / s.width);
            if (s.height > 0) sp.setScaleY(h / s.height);
            sp.setColor(color || cc.color(9, 28, 58));
            sp.setOpacity((typeof opacity === 'number') ? opacity : 178);
            return sp;
        },

        /**
         * Nẹp vàng viền bàn cờ. rm_border_side là lát cắt NGANG rộng đúng 1 điểm:
         * 8 điểm bóng đổ ở trên rồi 12 điểm vàng. Rộng 1 điểm nên kéo theo trục
         * ngang là chép nguyên si, không mất tí chi tiết nào.
         *
         * `flip` lật ngược để dùng làm nẹp dưới (bóng đổ hắt xuống).
         */
        goldStrip: function (w, thick, flip) {
            var sp = new cc.Sprite(_loosePath('rm_border_side'));
            var s = sp.getContentSize();
            if (s.width > 0)  sp.setScaleX(w / s.width);
            if (s.height > 0) sp.setScaleY(((thick || 10) / s.height) * (flip ? -1 : 1));
            return sp;
        },

        /**
         * Hạt tròn đỏ nối các chặng trên bản đồ.
         *
         * rm_red_line 25x13 là NỬA DƯỚI của viên tròn (mép trên phẳng, mép dưới
         * cong) — đúng cái bẫy "ảnh gốc chỉ có một nửa" ghi ở đầu file, và lần
         * này extract chưa ghép giúp. Nên ghép tại đây: một nửa xuôi, một nửa
         * setScaleY âm, hai mép phẳng dán vào nhau ở y=0.
         *
         * Trả cc.Node neo giữa, cao gấp đôi bề dày ảnh.
         */
        pathDot: function (tw) {
            var n = new cc.Node();
            var a = new cc.Sprite(_loosePath('rm_red_line'));
            var b = new cc.Sprite(_loosePath('rm_red_line'));
            var s = a.getContentSize();
            var k = (tw > 0 && s.width > 0) ? tw / s.width : 1;
            a.setAnchorPoint(0.5, 1); a.setPosition(0, 0); a.setScale(k, k);
            b.setAnchorPoint(0.5, 1); b.setPosition(0, 0); b.setScale(k, -k);
            n.addChild(a); n.addChild(b);
            n.setContentSize(cc.size(s.width * k, s.height * 2 * k));
            // Bật đổ độ đục xuống con: chỗ gọi setOpacity trên cái node ghép này
            // (đoạn đường tới chặng chưa mở) chứ không biết bên trong có hai mảnh.
            n.setCascadeOpacityEnabled(true);
            return n;
        },

        /**
         * Mảnh nền XANH ĐẶC của thanh dưới sảnh, cắt từ CỘT TRÁI rm_bottom_bg.
         *
         * rm_bottom_bg (238x237) là khối xanh bị KHOÉT một lỗ tròn ở mép trên —
         * chỗ nút PLAY tròn lọt vào. Cái lỗ đó nằm trong khoảng x 12..225, nên
         * cột x = 0 là xanh đặc suốt từ trên xuống dưới. Cắt đúng một điểm rồi
         * kéo ngang là được dải nền cùng MỘT tông với miếng khoét, không có
         * đường nối nào nhìn thấy.
         *
         * Đây là cách duy nhất dựng thanh dưới mà không 9-slice cái ảnh có lỗ —
         * 9-slice nó là kéo cái lỗ thành một vệt rách suốt bề ngang màn hình.
         */
        bottomFill: function (w, h) {
            var sp = new cc.Sprite(_loosePath('rm_bottom_bg'), cc.rect(0, 0, 1, 237));
            sp.setAnchorPoint(0, 0);
            sp.setScaleX(w);            // ảnh rộng đúng 1 điểm
            sp.setScaleY(h / 237);
            return sp;
        },

        /**
         * Dải nền thanh trên / thanh dưới.
         *
         * rm_top_bg là một CỘT rộng 1 điểm, cao 556: 527 điểm gradient xanh (đậm
         * trên → nhạt dưới), rồi 16 điểm nẹp vàng cam, rồi bóng đổ mờ dần. Kéo
         * ngang là chép nguyên si.
         *
         * Không thu cả cột theo tỉ lệ, vì thanh cao 104 thì nẹp vàng 16 điểm co
         * còn 3 — mất hẳn. Thay vào đó cắt làm hai mảnh (cc.Sprite nhận rect cắt
         * texture): thân kéo theo chiều cao thanh, nẹp giữ bề dày cố định.
         *
         * Gốc toạ độ node = MÉP DƯỚI, giữa. Nẹp vàng nằm ngay dưới mép đó, tức
         * đây là thanh TRÊN. Muốn thanh DƯỚI thì `flip` = true (lật cả node, nẹp
         * vàng nhảy lên và gốc toạ độ thành mép TRÊN).
         */
        bar: function (w, h, flip) {
            var n = new cc.Node();
            var path = _loosePath('rm_top_bg');

            var body = new cc.Sprite(path, cc.rect(0, 0, 1, 527));
            body.setAnchorPoint(0.5, 0);
            body.setPosition(0, 0);
            body.setScaleX(w);
            body.setScaleY(h / 527);

            var trim = new cc.Sprite(path, cc.rect(0, 527, 1, 29));
            trim.setAnchorPoint(0.5, 1);
            trim.setPosition(0, 0);
            trim.setScaleX(w);
            trim.setScaleY(11 / 29);

            n.addChild(body, 0);
            n.addChild(trim, 1);
            n.setContentSize(cc.size(w, h));
            if (flip) n.setScaleY(-1);
            return n;
        },

        // ── icon ────────────────────────────────────────────────────────

        /**
         * Icon cho một MỤC TIÊU. Tra qua RM_GOAL_ART (RoyalMatchDefs) chứ không
         * tự đoán từ tên: bốn mục tiêu 2x2 có icon RIÊNG, nhét ảnh trên lưới vào
         * ô mục tiêu bé tí thì không đọc ra cái gì.
         */
        goalIcon: function (goalType, tw) {
            // Chim không có icon mục tiêu riêng trong bundle. rm_bird_base một
            // mình là cái thân đỏ KHÔNG MẮT — nhìn ra hòn đá. Ghép cả con.
            if (goalType === RM_G.BIRD) return this.bird(tw);
            var n = RM_GOAL_ART[goalType];
            return n ? this.frame(n, tw) : null;
        },

        coin:  function (tw) { return this.frame('rm_icon_coin', tw); },
        heart: function (tw) { return this.frame('rm_icon_heart', tw); },
        star:  function (tw) { return this.frame('rm_icon_star', tw); },
        lock:  function (tw) { return this.frame('rm_icon_lock', tw); },
        /**
         * Nút CỘNG tròn — ghép từ hai nửa soi gương.
         *
         * rm_plus 38x75 KHÔNG phải cả cái nút: nó là NỬA TRÁI, đúng cái bẫy
         * "ảnh gốc chỉ lưu một nửa" đã dính ở rm_red_line (xem pathDot). Vẽ
         * thẳng cái frame ra là được nửa vòng tròn với nửa dấu cộng, nằm lệch
         * hẳn sang một bên huy hiệu — đúng thứ nhìn thấy trên máy.
         *
         * Ghép ở đây: nửa xuôi neo mép PHẢI tại x=0, nửa lật ngang neo cũng
         * mép phải tại x=0. Hai mép phẳng dán vào nhau, ra vòng tròn liền.
         * `tw` là bề ngang CẢ nút, nên mỗi nửa lấy tw/2.
         */
        plus: function (tw) {
            if (!this.has('rm_plus')) return null;
            var n = new cc.Node();
            var a = new cc.Sprite('#rm_plus.png');
            var b = new cc.Sprite('#rm_plus.png');
            var s = a.getContentSize();
            var k = (tw > 0 && s.width > 0) ? (tw / 2) / s.width : 1;
            a.setAnchorPoint(1, 0.5); a.setPosition(0, 0); a.setScale(k, k);
            b.setAnchorPoint(1, 0.5); b.setPosition(0, 0); b.setScale(-k, k);
            n.addChild(a); n.addChild(b);
            n.setContentSize(cc.size(s.width * 2 * k, s.height * k));
            n.setCascadeOpacityEnabled(true);
            return n;
        },
        bigStar: function (tw) { return this.frame('rm_star', tw); },

        /**
         * Icon booster — ẢNH THẬT của bốn booster gốc, không mượn hình bàn cờ nữa.
         *
         * Tra qua RM_BOOSTERS.art chứ không viết if/else theo id: thêm một booster
         * là thêm một dòng ở Defs, không phải sửa hai chỗ.
         */
        boosterIcon: function (id, tw) {
            for (var i = 0; i < RM_BOOSTERS.length; i++) {
                if (RM_BOOSTERS[i].id === id) return this.loose(RM_BOOSTERS[i].art, tw);
            }
            return null;
        },

        /**
         * Chân dung vua — bản NỬA NGƯỜI, dùng ở sảnh.
         *
         * Cắt ra từ ảnh dàn nhân vật gốc của bản gốc (TeamCharacters trong bộ
         * textasset), ô (42,0)-(390,424). Không thể lấy nguyên người: con chó
         * ngồi đè chân phải ông vua từ dòng 424 trở xuống, muốn có chân thì
         * phải VẼ THÊM. Nên dừng ngay dưới thắt lưng, mép phải 390 để giữ trọn
         * vạt áo choàng vàng (bản trước cắt ở 339 nên vạt áo bị xén thành khối
         * vuông), và tan dần 30 dòng cuối để chỗ cắt không thành vạch thẳng.
         */
        king: function (tw) { return this.loose('rm_king', tw); },

        /**
         * Cả DÀN nhân vật — vua, quản gia và con chó — dùng làm hình chính ở sảnh.
         *
         * Chủ dự án: "thay ông vua lobby bằng ảnh nhiều người hơn, tìm trong game
         * gốc". Ảnh gốc nằm ở `textassets-other/TeamCharacters` trong bản Royal
         * Match đã bung: một file PNG bị Unity cất dưới dạng TextAsset nên MẤT
         * ĐUÔI — `find *.png` không ra, phải đọc 8 byte đầu mới thấy chữ ký PNG.
         * (Chính nó cũng là nguồn của rm_king: bản cũ chỉ cắt riêng ông vua ra.)
         *
         * Giữ nguyên khung 670x842 của bản gốc, chỉ thu về bề ngang 560 cho nhẹ
         * file — KHÔNG cắt cúp gì, vì ba nhân vật xếp chéo nhau, cắt cạnh nào
         * cũng mất một cái đầu hoặc mất chân con chó.
         */
        team: function (tw) { return this.loose('rm_team', tw); },

        /**
         * Chân dung vua bản CHỈ ĐẦU, dùng giữa thanh trên lúc đang chơi.
         *
         * Thanh trên chỉ cao 138 điểm: nhét ảnh nửa người vào đó thì hoặc thò
         * ra ngoài, hoặc phải thu nhỏ tới mức cái mặt còn chưa đầy 40 điểm. Nên
         * cắt riêng phần đầu + vương miện, cùng một ảnh gốc.
         */
        kingHead: function (tw) { return this.loose('rm_king_head', tw); },

        /** Dấu tích XANH của bản gốc, thay số khi một mục tiêu xong. */
        check: function (tw) { return this.loose('rm_check', tw); },

        /**
         * Hạt sáng tròn mềm (rm_flash) và vệt sáng (rm_ray) — hai mảnh dựng mọi
         * hiệu ứng nổ. Cả hai là ảnh TRẮNG nên setColor nhuộm được sang bất cứ
         * tông nào; đều là cc.Sprite thường nên setColor/setOpacity chạy thật.
         *
         * ══ HAI ẢNH NÀY PHẢI VẼ CỘNG SÁNG, KHÔNG PHẢI ALPHA THƯỜNG ══
         *
         * Đây là chỗ làm cho "bom nổ chỉ thấy mất ô": rm_ray (140x40) có kênh
         * alpha ĐẶC 255 TOÀN BỘ — vệt sáng nằm trên nền ĐEN. Vẽ kiểu alpha
         * thường là dán nguyên hình chữ nhật đen lên bàn cờ, nên mỗi tia trông
         * ra một cái gạch mảnh có viền tối chứ không ra tia lửa. Còn rm_flash là
         * quầng gradient alpha rất thấp: phóng lên 5 ô thì loãng thành vệt xám
         * không ai nhìn thấy.
         *
         * Cả hai là texture kiểu ADDITIVE của bản gốc. Đặt blend (SRC_ALPHA,
         * ONE): nền đen cộng vào bằng 0 nên biến mất, còn phần sáng thì CỘNG
         * THÊM ánh sáng lên bàn cờ — đúng cảm giác nổ. setColor/setOpacity vẫn
         * chạy bình thường vì chúng nhân vào màu đỉnh trước khi blend.
         */
        flash: function (tw, color) {
            var sp = this.loose('rm_flash', tw);
            if (sp) {
                if (color) sp.setColor(color);
                sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            }
            return sp;
        },

        ray: function (len, color, thick) {
            var sp = this.loose('rm_ray', 0);
            var s = sp.getContentSize();
            if (s.width > 0) sp.setScaleX(len / s.width);
            // Bề DÀY phải đặt riêng. Ảnh gốc là 140x40; để nguyên scaleY = 1 thì
            // một tia dài 54 điểm vẫn dày 40 — ra cái cục chứ không ra tia.
            // Không truyền thì lấy 1/9 chiều dài, tỉ lệ dễ nhìn cho mọi cỡ.
            if (s.height > 0) sp.setScaleY((thick || len / 9) / s.height);
            if (color) sp.setColor(color);
            sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            // Neo ở MÉP TRÁI: chỗ gọi đặt gốc tia vào tâm vụ nổ rồi xoay, không
            // phải tính bù nửa chiều dài mỗi lần.
            sp.setAnchorPoint(0, 0.5);
            return sp;
        },

        /**
         * ══ BỘ HẠT HIỆU ỨNG RÚT THÊM TỪ BẢN GỐC (rm_fx_*) ══
         *
         * Trước đợt này cả game chỉ có HAI mảnh để dựng mọi vụ nổ: rm_flash
         * (quầng tròn) và rm_ray (vệt thẳng). Vì thế bom, tên lửa, chong chóng,
         * quả cầu nổ ra na ná nhau — chủ dự án nói "bản gốc chơi rất đã, dùng
         * item nổ ầm ầm", ý là mỗi item phải có DẤU RIÊNG.
         *
         * Bundle gốc có 843 sprite hạt; tools/extract_royalmatch_art.py rút 16
         * cái vào atlas dưới tên rm_fx_*. Xem khối chú thích ở file đó để biết
         * vì sao chọn đúng 16 cái này.
         *
         * Chia làm hai nhóm, KHÁC NHAU Ở CÁCH VẼ:
         *
         *   fx()    — 13 ảnh ÁNH SÁNG, nền ĐEN đặc, phải vẽ CỘNG SÁNG y như
         *             rm_flash/rm_ray (lý do đã ghi ở flash()). Nhuộm được.
         *   chunk() — 3 mảnh vụn HÌNH KHỐI, có alpha thật, vẽ ALPHA THƯỜNG.
         *             Vẽ cộng sáng thì mảnh vụn hoá ra trong suốt lờ mờ, mất
         *             hẳn cảm giác "có vật chất văng ra".
         *
         * Tên hợp lệ của fx(): burst puff flare ring ring2 smoke sparkle spark
         * star5 swirl streak cone dot. Của chunk(): 1 2 3.
         */
        fx: function (name, tw, color) {
            var sp = this.frame('rm_fx_' + name, tw);
            // Thiếu khung thì LÙI VỀ rm_flash chứ không trả null. Nơi gọi đều
            // viết kiểu `var s = fx(...); if (!s) return;` nên một cái tên gõ
            // sai là tắt nguyên vụ nổ mà chẳng ai biết. Quầng tròn xấu hơn thật,
            // nhưng vẫn còn hiệu ứng để mà nhìn ra là có gì đó sai.
            if (!sp) return this.flash(tw, color);
            if (color) sp.setColor(color);
            sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            return sp;
        },

        chunk: function (n, tw, color) {
            var sp = this.frame('rm_fx_chunk' + n, tw);
            if (sp && color) sp.setColor(color);
            return sp;
        },

        /**
         * Mảnh vụn bay ra khi một ô vỡ. Là chính mặt nạ rm_cell (đĩa bo tròn
         * trắng) thu nhỏ rồi nhuộm theo màu của thứ vừa vỡ — đúng cách bản gốc
         * làm: mảnh cỏ thì xanh lá, viên ngọc thì hồng.
         */
        debris: function (tw, color) {
            var sp = this.frame('rm_cell', tw);
            if (!sp) return null;
            sp.setColor(color || cc.color(255, 255, 255));
            return sp;
        }
    };
})();
