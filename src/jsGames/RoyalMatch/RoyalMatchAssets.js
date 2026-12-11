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

    // WebP tu reskin FARM MATCH (01/11/2026): 3,3 MB PNG -> ~0,7 MB. Ten khung
    // trong plist van duoi .png (chi la ten), tools/km_art.py pack ghi ra.
    var ATLAS_PNG   = DIR + 'rm_atlas.webp';
    var ATLAS_PLIST = DIR + 'rm_atlas.plist';

    /**
     * File rời. Ghi rõ ra đây chứ không quét thư mục: preload phải biết TRƯỚC
     * danh sách để cc.loader.load gọi lại đúng một lần khi xong.
     */
    var LOOSE = [
        // Kiểu 2 (02/11) đã GỠ: rm_bg_room (nền phòng), rm_top_info, rm_goal_banner,
        // rm_node_bg, rm_booster_bg/_btn/_frame — HUD / kệ / nền mới thay hết.
        'rm_top_bg', 'rm_bottom_bg', 'rm_goal_panel',
        'rm_btn_blue', 'rm_btn_green', 'rm_btn_grey', 'rm_btn_orange', 'rm_btn_red',
        'rm_btn_frame', 'rm_border_side', 'rm_red_line', 'rm_gear', 'rm_quit_btn',
        // Bốn booster của bản gốc + chân dung vua + dấu tích + hai hạt hiệu ứng.
        // Tất cả rút từ datapack.unity3d (xem báo cáo); để RỜI chứ không nhét vào
        // atlas vì mỗi khung hình chỉ vẽ 5-6 cái, mà ảnh thì 200 điểm.
        'rm_hammer', 'rm_arrow', 'rm_cannon', 'rm_jester',
        // rm_king / rm_team (vua nửa người, dàn nhân vật) chỉ sảnh cũ dùng — sảnh mẫu C
        // thay bằng ông nông dân + chó nên đã GỠ khỏi gói (bớt 85 KB CDN).
        'rm_king_head', 'rm_check', 'rm_flash', 'rm_ray',
        // Bộ popup FARM MATCH (RMPop cuối file).
        'rm_pop_panel', 'rm_pop_sign', 'rm_pop_btn_green', 'rm_pop_btn_orange',
        'rm_pop_btn_red', 'rm_pop_ring', 'rm_pop_coins', 'rm_pop_video', 'rm_pop_x',
        'rm_pop_gp_cheer', 'rm_pop_gp_sad', 'rm_pop_gp_thumb', 'rm_pop_dog_happy',
        'rm_pop_dog_sad',
        // thẻ TARGET đầu ván (tools/km_target.py)
        'rm_pop_tgt_gp', 'rm_pop_tgt_gphand', 'rm_pop_tgt_slot', 'rm_pop_tgt_moves',
        // bàn chơi kiểu 2 (tools/km_board.py)
        'rm_b2_bg', 'rm_b2_frame', 'rm_b2_cell_a', 'rm_b2_cell_b', 'rm_b2_shelf', 'rm_b2_btn',
        'rm_b2_exit', 'rm_b2_badge', 'rm_b2_sign_t', 'rm_b2_sign_m', 'rm_b2_pill', 'rm_b2_portrait', 'rm_b2_portrait_wink', 'rm_b2_thumb', 'rm_b2_hand',
        // tờ hiệu ứng (chữ khen + hạt): MỘT texture, cắt theo RM_FX2 (tools/km_fx.py)
        'rm_b2_fx',
        // 03/11: biểu tượng FARMTASTIC + lòng tủ chuồng khi mở (đầy / vơi) + biển số bánh (tools/km_fx2.py)
        'rm_b2_farmtastic', 'rm_b2_cup_full', 'rm_b2_cup_half', 'rm_b2_cup_tag',
        // 03/11 mục 44: tủ bình mứt một hốc có nhãn quả + ổ khoá vàng của két (tools/km_fx3.py)
        'rm_b2_potion', 'rm_b2_lock', 'rm_b2_jars', 'rm_b2_mixfruit',
        // 03/11 tối: dây buộc rèm 2 / 3 lớp (tools/km_fx3.py ropes)
        'rm_b2_rope2', 'rm_b2_rope3',
        // bảng chọn màn kiểu 2 (tools/km_levels.py)
        'rm_map_bg', 'rm_map_crate', 'rm_map_crate_on', 'rm_map_lock', 'rm_map_tick',
        'rm_map_bar_top', 'rm_map_bar_bot', 'rm_map_close',
        // iOS tai thỏ: mái rơm + dây hoa trên thanh sảnh / bảng chọn màn (notchDecor)
        'rm_notch_decor',
        // Sảnh mẫu C (RoyalMatchLobby.js): nền hiên nhà + mảnh rời để làm chuyển động.
        'rm_lobby_bg', 'rm_lobby_chair', 'rm_lobby_dog', 'rm_lobby_tail',
        'rm_lobby_title', 'rm_lobby_play', 'rm_lobby_tray', 'rm_lobby_shadow_chair',
        'rm_lobby_shadow_dog', 'rm_lobby_steam1', 'rm_lobby_steam2', 'rm_lobby_bubble'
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

    function _loosePath(n) { return DIR + n + '.webp'; }

    /** Tên khung trong plist có đuôi .png; chỗ gọi thì không muốn nhớ điều đó. */
    function _fname(n) {
        return (n.slice(-4) === '.png') ? n : n + '.png';
    }

    /** Bề ngang để khung `name` nằm gọn trong hộp vuông tw (khung cao hơn rộng thì co theo chiều cao). */
    function _boxW(name, tw) {
        var f = cc.spriteFrameCache.getSpriteFrame(_fname(name));
        var s = f ? f.getOriginalSize() : null;
        return (s && s.height > s.width) ? tw * s.width / s.height : tw;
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
            /*
             * 03/11 anh: "khi mở thể hiện chưa ổn, lúc hiện 1 bánh, lúc hiện 2, mà lại 2 ngăn
             * trên dưới khó hiểu, slot hiện số cũng xấu". Giờ: cánh mở là thấy LÒNG TỦ Codex
             * (vách ván + rơm) với MỘT tháp bánh — 6 cái khi còn 10, 3 cái khi còn 5 — không
             * còn kệ hai tầng; số bánh in trên biển gỗ kem ở chân tủ (big2x2). Ảnh rời, cỡ
             * theo đơn vị hộp 297: cửa sổ 242x230 tâm (0,-14), chừa 4 điểm mỗi bên nấp sau khung.
             */
            if (dmg > 0) {
                return { box: 297, parts: [[h >= 2 ? 'rm_b2_cup_full' : 'rm_b2_cup_half', 0, -14, 250, 236],
                                           ['rm_cupboard_frame', 0, 0]] };
            }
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
             * TỦ BÌNH MỨT (03/11). Tủ Codex rm_b2_potion (ảnh rời 320x320 phủ cả hộp 282): MỘT
             * hốc trên, gờ kệ (mặt sàn hàng ~178..196/320, mép trước hàng 196), ngăn dưới
             * đóng kín có NHÃN tròn kem tâm (-2,-80) đường kính 80 — trước đó tủ hai ngăn
             * (bình đứng kệ giữa, ngăn dưới trống trơn, đúng cái lỗi tủ chuồng).
             *
             * Bình: anh "bình nước và nước bên trong trông giả, bình ko đứng trên bục mà lơ
             * lửng". Bản cũ ghép bình thuỷ tinh trong của bản gốc + mảnh mặt nước kéo giãn
             * thành khối, đáy bình CẮT PHẲNG nấp sau ván trước — sang tủ mới không còn ván
             * che nên trơ ra cái bình không đáy lơ lửng. Giờ bình VẼ TRỌN (Codex jars.png ->
             * tờ rm_b2_jars, bảng RM_JARS): thuỷ tinh dày, mứt thật có miếng quả, đế + bóng
             * đổ; đáy đặt lên MẶT gờ (y -30), ngang 120. Đầy khi còn 2 nhát, vơi ở nhát cuối.
             *
             * Màu: bình có needColor (chỉ màn 108+) mứt đúng màu quả + nhãn là quả đó; bình
             * KHÔNG màu (27/33 màn có bình, quả nào cạnh cũng rút) là mứt CẦU VỒNG như icon
             * Target + nhãn chùm năm quả (rm_b2_mixfruit).
             */
            var jn = (color ? (COLOR_NAME[color] || 'blue') : 'rainbow') + (h > 1 ? '' : '_low');
            var jr = RM_JARS[jn], JW = 120, FLOOR = -30;
            p = [['rm_b2_potion', 0, 0, 282, 282]];
            if (jr) {
                var jh = JW * jr[3] / jr[2];
                p.push(['jar:' + jn, 0, FLOOR + jh / 2, JW, jh]);
            }
            return { box: 282, parts: p,
                     emblem: color ? { color: color, x: -2, y: -80, w: 56 }
                                   : { loose: 'rm_b2_mixfruit', x: -2, y: -80, w: 64 } };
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
            /*
             * 03/11 (mục 44): năm bước tháo dần ở trên quá TINH VI — trên máy, tay quay
             * vặn lệch hay mất ngàm nhìn không ra là vừa trúng một nhát. Giờ két giữ
             * nguyên dáng còn mới (cánh + mặt số + tay quay táo) và đeo ĐÚNG `h` ổ khoá
             * vàng (Codex rm_b2_lock) — 4 góc khung + giữa đáy; mỗi nhát nổ bật một ổ,
             * ổ cuối là giữa đáy. Đếm được bằng mắt, không cần số.
             */
            p = [['rm_safe_0', 0, 0], ['rm_safe_1', 0, 0],
                 ['rm_safe_3', 0, 0, 0.5], ['rm_safe_4', 0, 0, 0.62, 0.62]];
            var LOCKS = [[0, -100], [-104, 100], [104, 100], [-104, -100], [104, -100]];
            for (var q = 0; q < Math.min(h, LOCKS.length); q++) {
                p.push(['rm_b2_lock', LOCKS[q][0], LOCKS[q][1], 46, 60]);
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
                lbl = rmTTF(ch, a.size, null, undefined, undefined, a.font);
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
        /**
         * Quả nằm GỌN trong hộp vuông tw x tw. frame() co theo bề NGANG, mà quả Codex của
         * FARM MATCH có quả cao hơn rộng (táo 104x116 vì cuống + lá): co ngang là táo cao
         * hơn ô, chờm lên quả ô trên. Bóng co CÙNG tỉ lệ với quả (đo trên khung quả).
         */
        item: function (color, tw) { return this.frame(ITEM[color], _boxW(ITEM[color], tw)); },
        itemShadow: function (color, tw) { return this.frame(ITEM_SHADOW[color], _boxW(ITEM[color], tw)); },

        /** Vật đặc biệt: 'rh' | 'rv' | 'tnt' | 'ball' | 'prop'. */
        special: function (sp, tw) { return this.frame(SPECIAL[sp], tw); },
        /**
         * Bóng dưới vật đặc biệt. Hai hoả tiễn DÙNG CHUNG rm_rocket_shadow — hình bóng
         * NẰM NGANG — nên hoả tiễn dọc phải xoay bóng 90°. Không xoay thì hai đầu bóng
         * ngang lòi ra hai bên thân dọc thành một mảng đen (anh bắt được trên máy 03/11).
         */
        specialShadow: function (sp, tw) {
            var s = this.frame(SPECIAL_SHADOW[sp], tw);
            if (s && sp === 'rv') s.setRotation(90);
            return s;
        },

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
             * FARM MATCH: huy hiệu ĐỎ VIỀN VÀNG của kệ booster (rm_b2_badge, Codex) thay đĩa
             * tím than vẽ bằng DrawNode của bản cũ — cả bàn một bộ UI nông trại.
             */
            var bd = this.loose('rm_b2_badge', r * 2.3);
            if (bd) { bd.setPosition(cx, cy); n.addChild(bd, 0); }

            var lb = rmTTF(String(h), Math.round(tw * 0.24));
            lb.setColor(cc.color(255, 255, 255));
            lb.setPosition(cx, cy + 1);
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
                var sp;
                if (p[0].indexOf('jar:') === 0) {
                    // Bình mứt vẽ trọn: ô con của tờ rm_b2_jars (bảng RM_JARS), p[3] x p[4] đơn vị hộp.
                    var jr0 = RM_JARS[p[0].substr(4)];
                    sp = new cc.Sprite(_loosePath('rm_b2_jars'), cc.rect(jr0[0], jr0[1], jr0[2], jr0[3]));
                    sp.setScale(k * p[3] / jr0[2], k * p[4] / jr0[3]);
                } else if (p[0].indexOf('rm_b2_') === 0) {
                    // Ảnh RỜI (lòng tủ FARM MATCH): p[3] x p[4] là bề ngang x cao đích, đơn vị hộp.
                    sp = new cc.Sprite(_loosePath(p[0]));
                    var cs0 = sp.getContentSize();
                    sp.setScale(k * p[3] / cs0.width, k * p[4] / cs0.height);
                } else {
                    var sx = p[3] || 1;
                    var sy = p[4] || sx;
                    sp = _part(p[0], k * sx, k * sy);
                }
                if (!sp) return;
                sp.setPosition(p[1] * k, p[2] * k);
                if (p[5]) sp.setRotation(p[5]);   // mảnh thứ 6: xoay, xem két
                n.addChild(sp, i);
            });
            // Quả cần ăn in lên nhãn (tủ bình mứt): bình nào cũng đọc ra ngay "ăn táo cạnh nó".
            if (spec.emblem) {
                var em = null;
                if (spec.emblem.loose) {
                    em = new cc.Sprite(_loosePath(spec.emblem.loose));
                    em.setScale(spec.emblem.w * k / em.getContentSize().width);
                } else if (spec.emblem.color) {
                    em = this.item(spec.emblem.color, spec.emblem.w * k);
                }
                if (em) {
                    em.setPosition(spec.emblem.x * k, spec.emblem.y * k);
                    n.addChild(em, 50);
                }
            }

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
             * 03/11: in trên BIỂN GỖ ở chân tủ (đè thanh khung dưới), dưới tháp
             * bánh, không đụng huy hiệu góc dưới-phải của ô.
             */
            if (name === 'cupboard' && hp > 0 && hp < (maxHp || 0)) {
                var left = rmBowlsLeft(hp, maxHp);
                // 03/11: biển gỗ kem (Codex) ở chân tủ, chữ nâu khắc như số trên biển Target —
                // thay viên thuốc tím than vẽ bằng DrawNode (anh: "slot hiện số cũng xấu").
                var kk = tw / 297;
                // 03/11 tối (anh: "số dưới ô tủ bánh cho đúng vào trung tâm slot"): biển cũ rộng
                // 118 tâm -128 thò QUÁ mép dưới ô (hàng dưới đè mất nửa biển, số trông tụt xuống).
                // Giờ rộng 104 (cao 53,6), mép dưới cách mép ô 2 điểm; số đặt đúng TÂM VÙNG KEM
                // của ảnh biển (lệch tâm ảnh -1,5 / +1 px trên khổ 132 -> -1,2 / +0,8 hộp).
                var tag = new cc.Sprite(_loosePath('rm_b2_cup_tag'));
                var ty = -120 * kk;
                tag.setScale(104 * kk / tag.getContentSize().width);
                tag.setPosition(0, ty);
                n.addChild(tag, 90);
                var nb = rmTTF(String(left), Math.round(tw * 0.13));
                nb.setColor(cc.color(70, 34, 10));
                nb.setPosition(-1.2 * kk, ty + 0.8 * kk);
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
            // FARM MATCH: ảnh gỗ mới có gờ SÁNG ở mép trên, mép dưới tối. Xoay -90
            // (ngược kim) để cây dựng đứng có gờ sáng bên TRÁI — cùng hướng sáng
            // trên-trái với mọi thứ khác trên bàn; xoay 90 thì sáng bên phải.
            if (vert) sp.setRotation(-90);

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
                var lb = rmTTF(String(lv), Math.round(tw * 0.26));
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
            /*
             * 03/11 tối (anh: rèm 2 lớp và 3 lớp trông y hệt — chỉ nhuộm tối từ 2 lớp): đếm
             * lớp bằng DÂY THỪNG buộc trên mỗi ô (Codex rope.png): 2 lớp một dây ngang có nút,
             * 3 lớp hai dây chéo chữ X. Dây chạy mép-tới-mép nên ô kề nhau nối liền. Mỗi nhát
             * bóc một lớp thì ô dựng lại (khoá lớp phủ đổi) -> bớt một dây.
             */
            if (hp >= 2) {
                var rope = new cc.Sprite(_loosePath(hp >= 3 ? 'rm_b2_rope3' : 'rm_b2_rope2'));
                rope.setScale(tw / rope.getContentSize().width);
                n.addChild(rope, 50);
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
            // FARM MATCH kiểu 2: ô là tấm GỖ vuông (rm_b2_cell_a sáng / _b sẫm, ca-rô)
            // như mockup anh chọn 02/11 — không còn đĩa trắng rm_cell ("Bỏ slot trắng
            // sau mấy quả đi"). Ô bị chặn vẫn không có tấm: lộ lòng ván khung bàn.
            return this.loose(dark ? 'rm_b2_cell_b' : 'rm_b2_cell_a', tw);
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

        /**
         * Dải MÁI RƠM + DÂY HOA phủ vùng tai thỏ / Dynamic Island phía trên thanh xanh (sảnh + bảng chọn màn, chỉ iOS dọc
         * st > 0; anh 09/12 "làm gì đó trang trí như hoa, cỏ... để không có cảm giác ghép thêm 1 tấm gỗ", chốt phương án B).
         * rm_notch_decor 1024x268 (Codex nền trong suốt, scratch-mh/fm-notch): mái rơm đặc kín từ đỉnh ảnh xuống hàng 203,
         * dưới đó là mép tua rơm + dây lá / hướng dương / cúc rủ. Gốc toạ độ = HÀNG 203 (RM_NOTCH_AY) — đặt trùng MÉP TRÊN
         * thanh: mái phủ kín vùng st (ảnh rộng w thì cao 268 * w / 1024, đủ st tới ~99 dv ở w = 500), mép tua đè nhẹ đỉnh
         * thanh. Chữ / nút của thanh phải nằm z CAO hơn dải.
         */
        notchDecor: function (w) {
            var sp = new cc.Sprite(_loosePath('rm_notch_decor'));
            sp.setAnchorPoint(cc.p(0.5, RM_NOTCH_AY));
            var cw = sp.getContentSize().width;
            if (cw > 0) sp.setScale(w / cw);
            return sp;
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
         * Chân dung vua bản CHỈ ĐẦU, dùng giữa thanh trên lúc đang chơi.
         *
         * Thanh trên chỉ cao 138 điểm: nhét ảnh nửa người vào đó thì hoặc thò
         * ra ngoài, hoặc phải thu nhỏ tới mức cái mặt còn chưa đầy 40 điểm. Nên
         * cắt riêng phần đầu + vương miện, cùng một ảnh gốc.
         */
        kingHead: function (tw) { return this.loose('rm_king_head', tw); },

        /**
         * Một mảnh của tờ hiệu ứng rm_b2_fx (Codex, tools/km_fx.py): chữ khen w_* và
         * hạt splat / drop / sparkle / glow / ring / puff / straw / leaf / petal /
         * conf0..2 / coin / beam. size > 0 là bề NGANG; byH = true thì size là bề CAO
         * (chữ khen dài ngắn khác nhau nhưng phải cao bằng nhau). Hạt hàng trắng
         * (splat, drop, sparkle, glow, ring, puff, beam) nhuộm bằng setColor.
         */
        fx2: function (name, size, byH) {
            var r = RM_FX2[name];
            if (!r) return null;
            var sp = new cc.Sprite(_loosePath('rm_b2_fx'), cc.rect(r[0], r[1], r[2], r[3]));
            if (size > 0) sp.setScale(size / (byH ? r[3] : r[2]));
            return sp;
        },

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


/* ══ POPUP FARM MATCH ══ (01/11/2026, anh: "Các popup bảo codex vẽ mới hết cho đẹp nhé")
 *
 * MỘT bộ hộp cho mọi popup của game: thẻ mục tiêu đầu màn, hộp trong ván (thắng /
 * hết nước / rời màn / mua / thiếu xu / hết quảng cáo), hộp mua ở sảnh, và hai hộp
 * thay cho Popups.js (LEAVE GAME? / CONTINUE?) — popup chung chỉ đổi được màu.
 *
 * Mảnh do Codex vẽ nền trong suốt theo 4 mockup km-reskin-art/gen/km_pop1..4.png
 * (tools/km_art.py pops): khung gỗ mật ong + giấy kem (rm_pop_panel, plate9), biển
 * gỗ xanh có lá + hướng dương (rm_pop_sign, KHÔNG kéo giãn: biển cong, kéo là méo),
 * nút viên thuốc viền gỗ ba màu (rm_pop_btn_*), ông nông dân / chó ló đầu theo tâm
 * trạng hộp (rm_pop_gp_* / rm_pop_dog_*).
 *
 * Toạ độ TUYỆT ĐỐI theo layer (cx, cy = giữa màn) như hộp cũ: node cha (_popBox)
 * dời cả hộp được mà không phải tính lại gì, và hit() đo theo chỗ đứng cuối.
 */

/* global RMAssets, RM_FONT, GameUtils, RM_WOW */

var RM_POP_PANEL_K = 0.32;   // khung 568x519 px -> viền gỗ ~15 đv như mockup
var RM_POP_SIGN_PAD = 40;    // biển rộng hơn hộp: chùm lá thò ra hai bên

/**
 * Thẻ TARGET đầu ván (RoyalMatchGameLayer._showIntro), đơn vị thiết kế, gốc = tâm khung,
 * y tính từ mép trên (top +) hoặc mép dưới (-top +) khung. Đo trên mockup km_target.png
 * (1024 px = 500 đv) bằng ảnh ghép thử; mảnh cắt ở tools/km_target.py.
 *  w/h: khung (một-hai mục tiêu; ba-bốn thì rộng thêm 40 mỗi mục tiêu)
 *  gp: ông (x từ mép trái khung, y đáy mảnh so với mép trên, ax = bàn tay = trục đung đưa)
 *  slot: d / d2 đường kính đĩa (một / nhiều mục tiêu), tâm hàng đĩa = giữa dải trống
 *        chữ TARGET -> bảng số lượt; icon/num theo đường kính đĩa
 *  moves: bảng số lượt, thân gỗ căn giữa khung (x: lùi ảnh vì chùm lá bên trái; tx/tw: tâm + bề rộng vùng chữ theo bề ngang
 *         bảng — phần kem bên phải chiếc ủng)
 *  lift: hạ tâm khung dưới giữa màn để cả cụm (cả ông nhô trên) nằm giữa
 */
/**
 * Bàn chơi FARM MATCH kiểu 2 (anh chọn 02/11, mockup ref_board_opt2), mảnh cắt ở
 * tools/km_board.py — mọi tỉ lệ dưới đây đo trên chính ảnh đã cắt:
 *  frame: rm_b2_frame 420x396, viền xanh + nẹp mật ong tới px 28 -> k = pad/28; r =
 *         cạnh 9-slice (px ảnh); pad = bề dày viền trên màn (đv)
 *  panel: rm_b2_panel (cao/rộng hw), dải xanh tâm ở head (từ đáy), lòng kem cream
 *         [đáy, đỉnh] (từ đáy), bề ngang kem creamW
 *  ring:  rm_b2_portrait (đĩa + ông + vành ghép sẵn), vòng = cả bề ngang, tâm vòng ay
 *  pill:  rm_b2_pill 313x64, cạnh 9-slice r = nửa cao
 *  shelf: rm_b2_shelf rộng W+8, cao/rộng hw; lòng ván band [đáy, đỉnh] (từ đáy); ngăn
 *         booster left [x0, x1], ngăn EXIT exit [x0, x1] (theo bề ngang kệ)
 */
/** Hàng gốc của rm_notch_decor (mép mái rơm, 203,3 / 268 tính từ đỉnh) đổi ra neo tính từ ĐÁY ảnh — xem notchDecor. */
var RM_NOTCH_AY = (268 - 203.3) / 268;

var RM_B2 = {
    frame: { pad: 11, src: 28, r: 40 },
    panel: { w: 134, hw: 0.834, head: 0.846, cream: [0.059, 0.745], creamW: 0.81, x: 90 },
    ring: { d: 116, ay: 0.4576, up: 4 },
    // Phương án 1 (anh 02/11 "1 nhé"): BIỂN GỖ TREO DÂY + VÒNG BÁNH XE BÒ — tools/km_hud1.py đo trên
    // mockup gen/hud_pa1.png (1024 px = 500 dv), cả cụm THU 0,937 lần cho lọt dải trên (cọc vòng -> đáy viên LEVEL).
    //   sign_*: w rộng ảnh (dv), hw cao/rộng ảnh, x tâm, y tâm TẤM GỖ (dv tính từ ĐỈNH màn), ay neo = tâm
    //           tấm gỗ, head tâm dải chữ, cream / creamX ô kem (phân số, y tính từ đáy ảnh)
    //           iw = rộng ảnh gốc (px) — dây nối lên trần iOS cắt 18 hàng đầu theo đó
    //   ring:   d rộng ảnh chân dung ghép sẵn, x / y tâm vòng, ay neo tâm vòng;  pill: y tâm viên LEVEL
    hud: {"sign_t": {"w": 138.1, "hw": 1.0208, "iw": 249, "x": 104.9, "y": 84.2, "ay": 0.3808, "head": 0.6134,
                     "cream": [0.0683, 0.4709], "creamX": [0.1261, 0.8947]},
          "sign_m": {"w": 139.6, "hw": 1.016, "iw": 251, "x": 395.9, "y": 84.8, "ay": 0.3798, "head": 0.6152,
                     "cream": [0.0644, 0.4735], "creamX": [0.1265, 0.8735]},
          "ring": {"d": 153.4, "x": 249.1, "y": 70.2, "ay": 0.456}, "pill": {"y": 133.7, "h": 26.5}},
    pill: { h: 30, src: 64, r: 32, padX: 18 },
    shelf: { hw: 0.29, band: [0.0861, 0.764], left: [0.049, 0.775], exit: [0.80, 0.949] },
    btn: { d: 74, icon: 46, badge: 27, label: 12 }
};

/** Ô chữ nhật từng mảnh trong rm_b2_fx.webp (px) — sinh bởi tools/km_fx.py. */
// Bình mứt vẽ trọn (Codex jars.png, tools/km_fx3.py): ô 110x159 canh ĐÁY, tên = COLOR_NAME / 'rainbow' (+ '_low' = vơi).
var RM_JARS = {"rainbow": [2, 2, 110, 159],
    "blue": [116, 2, 110, 159],
    "green": [230, 2, 110, 159],
    "red": [344, 2, 110, 159],
    "yellow": [458, 2, 110, 159],
    "pink": [572, 2, 110, 159],
    "rainbow_low": [2, 165, 110, 159],
    "blue_low": [116, 165, 110, 159],
    "green_low": [230, 165, 110, 159],
    "red_low": [344, 165, 110, 159],
    "yellow_low": [458, 165, 110, 159],
    "pink_low": [572, 165, 110, 159]};

var RM_FX2 = {"beam": [244, 450, 384, 94],
    "coin": [685, 450, 64, 52],
    "conf0": [862, 450, 23, 40],
    "conf1": [893, 450, 37, 40],
    "conf2": [938, 450, 40, 37],
    "drop": [810, 450, 44, 44],
    "glow": [204, 4, 128, 126],
    "leaf": [636, 450, 41, 56],
    "petal": [757, 450, 45, 48],
    "puff": [4, 450, 128, 106],
    "ring": [4, 4, 192, 182],
    "sparkle": [140, 450, 96, 96],
    "splat": [887, 322, 128, 109],
    "straw": [767, 322, 112, 111],
    "w_amazing": [4, 322, 377, 120],
    "w_fantastic": [389, 322, 370, 120],
    "w_good": [340, 4, 368, 120],
    "w_great": [4, 194, 350, 120],
    "w_sweet": [362, 194, 376, 120]};

var RM_TGT = {
    w: 381, h: 337, lift: 87,
    sign: { w: 340, x: 6, y: 8, font: 44 },
    label: { y: -64, font: 24, fontB: 18 },
    gp: { w: 236, x: -12, y: 15, ax: 0.33, sway: 2.2 },
    slot: { d: 156, d2: 130, icon: 0.54, iconY: 0.10, num: 0.19, numY: -0.30 },
    moves: { w: 300, x: -19, y: 49, font: 25, tx: 0.65, ty: 2, tw: 0.56 }
};
var RM_POP_INK = cc.color(96, 62, 24);
var RM_POP_EDGE = {
    green:  cc.color(22, 86, 14),
    orange: cc.color(150, 72, 0),
    red:    cc.color(120, 18, 14)
};

/** Chữ viền (8 bản viền + 1 bản ruột), cùng cách _mkOutline / rmOutlineText. */
function rmPopText(text, size, fill, edge, th) {
    var host = new cc.Node();
    var offs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    var subs = [], i, l;
    th = th || 2;
    for (i = 0; i < offs.length; i++) {
        l = rmTTF(text, size);
        l.setColor(edge);
        l.setPosition(offs[i][0] * th, offs[i][1] * th);
        host.addChild(l, 0);
        subs.push(l);
    }
    l = rmTTF(text, size);
    l.setColor(fill);
    host.addChild(l, 1);
    subs.push(l);
    host.__subs = subs;
    host.setCascadeOpacityEnabled(true);
    return host;
}

/** Đổi chữ (+ màu viền nếu có), co cho vừa maxW. Trả bề ngang đang hiện. */
function rmPopSetText(host, s, maxW, edge) {
    var n = host.__subs.length, i, w;
    for (i = 0; i < n; i++) {
        host.__subs[i].setString(s);
        if (edge && i < n - 1) host.__subs[i].setColor(edge);
    }
    host.setScale(1);
    w = host.__subs[n - 1].getContentSize().width;
    if (maxW > 0 && w > maxW) host.setScale(maxW / w);
    return w * host.getScale();
}

// ── bộ hoạt cảnh "wow" dùng chung (anh 05/11) — nhịp ở RM_WOW (RoyalMatchDefs.js) ──

/**
 * Bung một node TẠI CHỖ: chờ `delay` giây ở cỡ 0 (vô hình), rồi base x RM_WOW.pop[0]
 * -> quá đà pop[1] -> base. Chỉ đổi CỠ, không đổi chỗ: vùng chạm đo theo chỗ đứng nên
 * bấm trúng được cả lúc còn đang bung. `then` (tuỳ chọn) chạy khi bung xong — chỗ bật
 * vòng lặp thở (cc.repeatForever phải đứng NGOÀI CÙNG, không nhét vào sequence này).
 *
 * Ai stopAllActions giữa chừng thì PHẢI setScale lại cỡ thật, không thì node kẹt ở
 * cỡ 0 (_doBuy của sảnh, _denyTile / _pickNode của bảng màn, RMPop._still đã làm).
 */
function rmPopIn(node, delay, base, then) {
    var P = RM_WOW.pop;
    base = base || 1;
    node.stopAllActions();
    var acts = [];
    if (delay > 0) {
        node.setScale(0);
        acts.push(cc.delayTime(delay));
    }
    acts.push(cc.callFunc(function () { node.setScale(base * P[0]); }));
    acts.push(cc.scaleTo(P[2], base * P[1]).easing(cc.easeSineOut()));
    acts.push(cc.scaleTo(P[3], base).easing(cc.easeSineInOut()));
    if (then) acts.push(cc.callFunc(then));
    node.runAction(cc.sequence(acts));
}

/**
 * Một ngôi sao loé tại (x, y) rồi tự gỡ: phồng ra, xoay, tắt. Mảnh 'sparkle' của tờ
 * rm_b2_fx (Codex), vẽ CỘNG SÁNG — alpha thường chìm mất trên gỗ cam / giấy kem.
 * Dựng + gắn + chạy ngay trong cùng khung (node rời / action tạo sẵn bị JSB nhả).
 */
function rmSparkle(parent, x, y, size, delay, z, col) {
    var st = RMAssets.fx2('sparkle', size);
    if (!st) return null;
    var s = st.getScale();
    st.setColor(col || cc.color(255, 246, 200));
    st.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    st.setPosition(x, y);
    st.setRotation(Math.random() * 90);
    st.setScale(0);
    parent.addChild(st, z || 0);
    st.runAction(cc.sequence(cc.delayTime(delay || 0),
        cc.spawn(cc.sequence(cc.scaleTo(0.14, s).easing(cc.easeSineOut()),
                             cc.scaleTo(0.30, 0).easing(cc.easeSineIn())),
                 cc.rotateBy(0.44, 120)),
        cc.removeSelf()));
    return st;
}

/** Chùm `n` sao toả ra quanh (x, y) rồi tắt — lúc phần thưởng / hình giữa hộp vừa nảy xong. */
function rmSparkleBurst(parent, x, y, n, dist, size, delay, z) {
    for (var i = 0; i < n; i++) {
        var st = RMAssets.fx2('sparkle', size * (0.7 + Math.random() * 0.5));
        if (!st) return;
        var s = st.getScale();
        var a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        var d = dist * (0.7 + Math.random() * 0.5);
        st.setColor(cc.color(255, 246, 200));
        st.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        st.setPosition(x, y);
        st.setScale(0);
        parent.addChild(st, z || 0);
        st.runAction(cc.sequence(cc.delayTime(delay || 0), cc.scaleTo(0.06, s),
            cc.spawn(cc.moveBy(0.42, cc.p(Math.cos(a) * d, Math.sin(a) * d)).easing(cc.easeOut(2.2)),
                     cc.rotateBy(0.42, 140),
                     cc.sequence(cc.delayTime(0.16), cc.scaleTo(0.26, 0))),
            cc.removeSelf()));
    }
}

/**
 * Ngôi sao lấp lánh ĐỨNG MỘT CHỖ, loé lại mỗi `every` giây (lần đầu sau `first`).
 * Vòng lặp bật từ callFunc: repeatForever phải là action ngoài cùng của node.
 */
function rmTwinkle(parent, x, y, size, first, every, z) {
    var st = RMAssets.fx2('sparkle', size);
    if (!st) return null;
    var s = st.getScale();
    st.setColor(cc.color(255, 248, 214));
    st.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    st.setPosition(x, y);
    st.setScale(0);
    parent.addChild(st, z || 0);
    st.runAction(cc.sequence(cc.delayTime(first), cc.callFunc(function (n) {
        n.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.sequence(cc.scaleTo(0.18, s).easing(cc.easeSineOut()),
                                 cc.scaleTo(0.32, 0).easing(cc.easeSineIn())),
                     cc.rotateBy(0.5, 90)),
            cc.delayTime(every))));
    })));
    return st;
}

/**
 * o: { w, mid (tâm hộp so với cy), row (hai nút nằm ngang), btnW, mainH, altH }
 *
 * Chiều cao hộp KHÔNG cố định: set() đo nội dung (hình giữa, dòng chữ, một hay
 * hai nút) rồi mới dựng khung, như mockup — hộp ít chữ mà cao 360 thì trống hoác.
 */
function RMPop(W, H, o) {
    o = o || {};
    this.cx = W / 2;
    this.cy = H / 2;
    this.w = o.w || 330;
    this.mid = (typeof o.mid === 'number') ? o.mid : -20;
    this.row = !!o.row;

    var cx = this.cx;
    var n = this.node = new cc.Node();
    n.setCascadeOpacityEnabled(true);
    // Cỡ = cả màn để con đặt theo toạ độ màn như cũ; set() dời NEO về tâm hộp nên
    // pop() phóng to từ giữa hộp chứ không từ góc dưới trái màn.
    this.H = H;
    n.setContentSize(cc.size(W, H));

    // Mọi lớp con đều bật đổ độ đục: close() mờ CẢ khối, node trung gian nào không
    // bật là chặn đường mờ, phần dưới nó vẫn đục 255 trong lúc hộp đang rút.
    // Lớp sau hộp: nhân vật núp sau biển tên (ông giơ tay mừng).
    this.back = new cc.Node();
    this.back.setCascadeOpacityEnabled(true);
    n.addChild(this.back, 0);

    // Khung dựng trong set() (cao theo nội dung).
    this.panel = null;

    // Lớp đè góc hộp (chó ngồi buồn ở góc dưới).
    this.front = new cc.Node();
    this.front.setCascadeOpacityEnabled(true);
    n.addChild(this.front, 2);

    // Biển: 650x205 px, bảng xanh nằm ở hàng 52..141 (tâm cao hơn tâm ảnh 6 px)
    // và cột 81..535 (lệch trái 17 px: bông hướng dương chiếm đầu phải).
    var sw = this.w + RM_POP_SIGN_PAD;
    this.ss = sw / 650;
    this.sign = RMAssets.loose('rm_pop_sign', sw);
    n.addChild(this.sign, 3);
    this.titleX = cx - 17 * this.ss / 2;
    this.titleW = 454 * this.ss - 26;

    // Lớp trên biển: nhân vật tì tay lên mép biển (ông buồn / ông giơ ngón cái,
    // chó mừng tì hai chân).
    this.top = new cc.Node();
    this.top.setCascadeOpacityEnabled(true);
    n.addChild(this.top, 4);

    // Quầng sáng sau dòng tiêu đề (LEAVE GAME? / LEAVE LEVEL?): trên biển, dưới chữ.
    this.halo = new cc.Node();
    this.halo.setCascadeOpacityEnabled(true);
    n.addChild(this.halo, 4);

    this.title = rmPopText('', 26, cc.color(255, 255, 255), cc.color(24, 74, 16), 2);
    n.addChild(this.title, 5);

    // Cụm hình giữa hộp (vòng booster / đống xu): set() đặt node ở TÂM hình, con ở
    // (0, 0) — enter() bung cả cụm quanh tâm của nó chứ không quanh góc màn.
    this.art = new cc.Node();
    this.art.setCascadeOpacityEnabled(true);
    n.addChild(this.art, 5);

    // Sao lấp lánh / chùm sao trên cùng; set() / close() quét sạch.
    this.fx = new cc.Node();
    this.fx.setCascadeOpacityEnabled(true);
    n.addChild(this.fx, 7);

    this.sub = rmTTF('',  20, cc.size(this.w - 56, 0),
                               cc.TEXT_ALIGNMENT_CENTER);
    this.sub.setColor(RM_POP_INK);
    n.addChild(this.sub, 5);
    this.subCoin = RMAssets.coin(32);
    if (this.subCoin) {
        this.subCoin.setVisible(false);
        this._coinS = this.subCoin.getScale();
        n.addChild(this.subCoin, 5);
    }

    this.chars = [];          // nhân vật set() vừa dựng: { kind, sp } — enter() cho trồi lên
    this.deco = '';
    this.coinRow = false;
    this.artIcon = null;

    this.mainH = o.mainH || 62;
    this.altH = this.row ? this.mainH : (o.altH || 56);
    var bw = this.row ? Math.min(150, (this.w - 70) / 2) : (o.btnW || 206);
    this.main = this._btn(bw, this.mainH, 22);
    this.alt = this._btn(bw, this.altH, 20);
}

RMPop.prototype._btn = function (w, h, size) {
    var b = { node: new cc.Node(), faces: {}, w: w, h: h };
    var F = ['green', 'orange', 'red'], i;
    for (i = 0; i < F.length; i++) {
        // plate9 chứ không scale9: scale9 không cho lòng hẹp hơn ảnh gốc (386 px)
        // nên nút đôi 130 đv bị bóp thấp đi; plate9 co được cả phần giữa.
        var f = RMAssets.plate9('rm_pop_btn_' + F[i], w, h, h / 112, 52);
        f.setCascadeOpacityEnabled(true);
        f.setVisible(false);
        b.node.addChild(f, 0);
        b.faces[F[i]] = f;
    }
    var white = cc.color(255, 255, 255);
    b.lbl = rmPopText('', size, white, RM_POP_EDGE.green, 2);
    b.node.addChild(b.lbl, 2);
    b.video = RMAssets.loose('rm_pop_video', 28);
    b.node.addChild(b.video, 2);
    b.cross = RMAssets.loose('rm_pop_x', 20);
    b.node.addChild(b.cross, 2);
    b.coin = RMAssets.coin(24);
    if (b.coin) b.node.addChild(b.coin, 2);
    b.cost = rmPopText('', size, white, RM_POP_EDGE.green, 2);
    b.node.addChild(b.cost, 2);
    b.node.setCascadeOpacityEnabled(true);
    this.node.addChild(b.node, 6);
    return b;
};

RMPop.prototype._setBtn = function (b, text, face, icon, cost, x, y) {
    var k, GAP = 7;
    b.node.setPosition(x, y);
    for (k in b.faces) b.faces[k].setVisible(k === face);
    var edge = RM_POP_EDGE[face] || RM_POP_EDGE.green;
    var ic = icon === 'video' ? b.video : (icon === 'x' ? b.cross : null);
    b.video.setVisible(ic === b.video);
    b.cross.setVisible(ic === b.cross);
    var icW = ic ? ic.getContentSize().width * ic.getScale() : 0;
    var hasCost = cost > 0;
    if (b.coin) b.coin.setVisible(hasCost);
    b.cost.setVisible(hasCost);
    var costW = hasCost ? rmPopSetText(b.cost, String(cost), 0, edge) : 0;
    var extra = (ic ? icW + GAP : 0) + (hasCost ? GAP + 24 + 4 + costW : 0);
    var lw = rmPopSetText(b.lbl, text, b.w - 34 - extra, edge);
    var xx = -(lw + extra) / 2;
    if (ic) { ic.setPosition(xx + icW / 2, 2); xx += icW + GAP; }
    b.lbl.setPosition(xx + lw / 2, 3);
    xx += lw;
    if (hasCost) {
        xx += GAP;
        if (b.coin) b.coin.setPosition(xx + 12, 2);
        xx += 24 + 4;
        b.cost.setPosition(xx + costW / 2, 3);
    }
};

/** Thêm một nhân vật neo ĐÁY vào lớp `layer` (rộng `tw` đv). */
RMPop.prototype._char = function (layer, name, tw, x, y) {
    var sp = RMAssets.loose(name, tw);
    sp.setAnchorPoint(cc.p(0.5, 0));
    sp.setPosition(x, y);
    layer.addChild(sp);
    return sp;
};

/**
 * sp: { title, sub, main, alt, mainFace ('green'), altFace ('orange'),
 *       mainIcon / altIcon ('video' | 'x'), cost (xu đính sau nhãn nút chính),
 *       art ('coins' | id booster), deco ('win' | 'lose' | 'leave' | 'exit') }
 */
/**
 * Hộp bật ra (anh 02/11: "Tất cả popup cần có action xuất hiện"; 05/11 "wow"): CẢ
 * KHỐI (khung + biển + chữ + nút là con của this.node) bung quanh tâm hộp 0,55 ->
 * 1,04 -> 1 trong ~0,23 s, rồi enter() cho nội dung hiện so le. Gọi SAU set() —
 * set() mới biết tâm hộp ở đâu.
 */
RMPop.prototype.pop = function () {
    var n = this.node, B = RM_WOW.boxPop;
    n.stopAllActions();
    n.setOpacity(255);
    n.setScale(B[0]);
    n.runAction(cc.sequence(cc.scaleTo(B[2], B[1]).easing(cc.easeSineOut()),
                            cc.scaleTo(B[3], 1).easing(cc.easeSineInOut())));
    this.enter(RM_WOW.inAt);
};

/**
 * Nội dung hiện LẦN LƯỢT sau khi khối đã mở (mốc t0 giây): tiêu đề nảy, hình giữa hộp
 * nảy + chùm sao, dòng chữ mờ vào ("+N COINS" đếm lên, đồng xu nảy), nút chính rồi nút
 * phụ bung, nút chính THỞ; nhân vật trồi lên rồi nhún theo tâm trạng; LEAVE GAME? /
 * LEAVE LEVEL? có quầng sáng sau tiêu đề + sao lấp lánh quanh hộp.
 *
 * Chỉ đổi CỠ / độ đục của nút (không dời chỗ) nên hit() đúng ngay từ khung đầu. Trong
 * ván hộp BAY từ trên xuống (_popBox, #503) thay cho pop(), nên GameLayer gọi thẳng hàm
 * này. Mọi vòng lặp dừng ở _still() (set() / close()).
 */
RMPop.prototype.enter = function (t0) {
    var F = RM_WOW, g = F.inGap, t = t0, self = this, cx = this.cx;
    rmPopIn(this.title, t, this.title.getScale());
    t += g;
    if (this.art.getChildrenCount() > 0) {
        var ap = this.art.getPosition();
        rmPopIn(this.art, t, 1, function () {
            rmSparkleBurst(self.fx, ap.x, ap.y, 6, 62, 30, 0, 0);
            self._artLoop();
        });
        t += g;
    }
    this.sub.setOpacity(0);
    this.sub.runAction(cc.sequence(cc.delayTime(t), cc.fadeIn(0.16)));
    if (this.coinRow) {
        // "+N COINS": đồng xu nảy + loé, con số đếm từ +0 lên +N.
        var m = /^\+(\d+)(\s+COINS?)$/i.exec(this.coinText), total = parseInt(m[1], 10), tail = m[2];
        var steps = [cc.delayTime(t)], k, N = F.coinN;
        this.sub.setString('+0' + tail);
        for (k = 1; k <= N; k++) {
            steps.push(cc.delayTime(F.coinT / N));
            steps.push(cc.callFunc((function (n, v) {
                return function () { n.setString('+' + v + tail); };
            })(this.sub, Math.round(total * k / N))));
        }
        this.sub.runAction(cc.sequence(steps));
        if (this.subCoin) {
            var cp = this.subCoin.getPosition();
            rmPopIn(this.subCoin, t, this._coinS, function () {
                rmSparkleBurst(self.fx, cp.x, cp.y, 5, 40, 22, 0, 0);
            });
        }
    }
    t += g;
    rmPopIn(this.main.node, t, 1, function () { self._breathe(self.main.node); });
    if (this.alt.node.isVisible()) rmPopIn(this.alt.node, t + g, 1);

    // Nhân vật trồi lên từ sau mép (mờ vào + nảy) rồi nhún theo tâm trạng.
    for (var i = 0; i < this.chars.length; i++) this._charIn(this.chars[i], t0 + i * g);

    // LEAVE GAME? (sảnh) / LEAVE LEVEL? (trong ván): cho hộp "có hồn" — quầng ấm
    // thở sau dòng tiêu đề + sao lấp lánh lệch nhịp quanh hộp.
    if (this.deco === 'exit' || this.deco === 'leave') {
        var gl = RMAssets.fx2('glow', this.titleW * 0.9);
        if (gl) {
            var gs = gl.getScale();
            gl.setColor(cc.color(255, 236, 160));
            gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            gl.setPosition(this.titleX, this.title.getPositionY());
            gl.setScale(gs, gs * 0.45);
            gl.setOpacity(0);
            this.halo.addChild(gl);
            gl.runAction(cc.sequence(cc.delayTime(t0), cc.fadeTo(0.3, 150), cc.callFunc(function (n) {
                n.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.9, 70).easing(cc.easeSineInOut()),
                    cc.fadeTo(0.9, 150).easing(cc.easeSineInOut()))));
            })));
        }
        var w2 = this.w / 2, sy = this.signY - 30;
        var spots = [[-w2 - 6, sy + 10], [w2 + 10, sy + 34], [-w2 + 14, this.B + 30],
                     [w2 - 10, this.B + 46], [-70, sy + 40]];
        for (var j = 0; j < spots.length; j++) {
            rmTwinkle(this.fx, cx + spots[j][0], spots[j][1], 26 + (j % 2) * 8,
                      t0 + 0.25 + j * 0.37, 1.5 + j * 0.31, 0);
        }
    }
};

/** Nút chính thở 1 <-> 1,05 tới khi hộp đóng (_still dừng). */
RMPop.prototype._breathe = function (node) {
    var T = RM_WOW.btnBreathe;
    node.runAction(cc.repeatForever(cc.sequence(
        cc.scaleTo(T, 1.05).easing(cc.easeSineInOut()),
        cc.scaleTo(T, 1.0).easing(cc.easeSineInOut()))));
};

/** Hình giữa hộp sau khi nảy: icon booster lắc nhẹ; đống xu thì sao loé thưa trên mặt xu. */
RMPop.prototype._artLoop = function () {
    var ic = this.artIcon;
    if (ic) {
        var s = ic.getScale();
        ic.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.rotateTo(0.5, 6).easing(cc.easeSineInOut()), cc.scaleTo(0.5, s * 1.05).easing(cc.easeSineInOut())),
            cc.spawn(cc.rotateTo(0.5, -6).easing(cc.easeSineInOut()), cc.scaleTo(0.5, s).easing(cc.easeSineInOut())))));
    }
    var ap = this.art.getPosition();
    rmTwinkle(this.fx, ap.x - 30, ap.y + 22, 24, 0.5, 1.7, 0);
    rmTwinkle(this.fx, ap.x + 34, ap.y - 12, 20, 1.3, 2.1, 0);
};

/**
 * Nhân vật trồi lên: dưới chỗ cuối 26 đv + trong suốt -> về đúng chỗ (easeBackOut) +
 * hiện ra, rồi nhún. Node nhân vật do set() dựng MỚI mỗi lần và không ai khác đặt lại
 * chỗ, nên moveTo ở đây không đụng bẫy moveTo cộng dồn (stackable).
 */
RMPop.prototype._charIn = function (c, at) {
    var sp = c.sp, x = sp.getPositionX(), y = sp.getPositionY(), s = sp.getScale(), kind = c.kind;
    sp.setPosition(x, y - 26);
    sp.setOpacity(0);
    // Nhịp nhún dựng NGAY trong callFunc lúc chạy: action tạo sẵn để qua vài khung mới
    // runAction thì JSB đã nhả (chết câm, bẫy hơi cà phê 01/11).
    var mk = function () {
        var sine = function (a) { return a.easing(cc.easeSineInOut()); };
        if (kind === 'cheer') {            // ông giơ tay mừng: nhảy cẫng từng chặp
            return cc.sequence(cc.moveBy(0.2, cc.p(0, 9)).easing(cc.easeSineOut()),
                               cc.moveBy(0.2, cc.p(0, -9)).easing(cc.easeSineIn()), cc.delayTime(0.45));
        }
        if (kind === 'happy') {            // chó mừng: lắc lư nhanh rồi nghỉ
            return cc.sequence(cc.rotateTo(0.14, 6), cc.rotateTo(0.14, -6), cc.rotateTo(0.14, 4),
                               sine(cc.rotateTo(0.16, 0)), cc.delayTime(0.8));
        }
        if (kind === 'sadDog') {           // chó buồn: thở dài (phồng dọc quanh đáy)
            return cc.sequence(sine(cc.scaleTo(1.1, s, s * 1.035)), sine(cc.scaleTo(1.2, s, s)));
        }
        var A = kind === 'thumb' ? 3 : 2;  // ông ló đầu (buồn / giơ ngón cái): đung đưa chậm
        return cc.sequence(sine(cc.rotateTo(0.95, A)), sine(cc.rotateTo(0.95, -A)));
    };
    sp.runAction(cc.sequence(cc.delayTime(at),
        cc.spawn(cc.moveTo(0.3, cc.p(x, y)).easing(cc.easeBackOut()), cc.fadeIn(0.15)),
        cc.callFunc(function (n) { n.runAction(cc.repeatForever(mk())); })));
};

/**
 * Dừng MỌI hoạt cảnh của nội dung và trả về cỡ / độ đục thật — trước khi dựng lại
 * (set) và sau khi rút xong (close). Hộp sảnh dựng sẵn một lần rồi ẩn: vòng lặp thở /
 * lấp lánh mà không dừng thì cứ chạy ngầm trong node ẩn tới hết phiên.
 */
RMPop.prototype._still = function () {
    var ns = [this.title, this.art, this.sub, this.main.node, this.alt.node], i, j, L;
    for (i = 0; i < ns.length; i++) ns[i].stopAllActions();
    this.art.setScale(1);
    this.sub.setOpacity(255);
    this.main.node.setScale(1);
    this.alt.node.setScale(1);
    if (this.artIcon) this.artIcon.stopAllActions();
    if (this.subCoin) { this.subCoin.stopAllActions(); this.subCoin.setScale(this._coinS); }
    L = [this.back, this.front, this.top];
    for (i = 0; i < L.length; i++) {
        var ks = L[i].getChildren();
        for (j = 0; j < ks.length; j++) ks[j].stopAllActions();
    }
    this.fx.removeAllChildren(true);
    this.halo.removeAllChildren(true);
};

/**
 * Đóng: cả khối rút về 0,85 + mờ trong RM_WOW.closeT rồi mới gọi `cb` (chỗ gọi ẩn /
 * gỡ hộp). Chỗ gọi tự chặn chạm trong lúc rút (cờ đóng), và callFunc của node đã bị gỡ
 * thì không chạy nên `cb` không đụng vào node chết.
 */
RMPop.prototype.close = function (cb) {
    var n = this.node, self = this;
    n.stopAllActions();
    n.runAction(cc.sequence(
        cc.spawn(cc.scaleTo(RM_WOW.closeT, 0.85).easing(cc.easeSineIn()), cc.fadeOut(RM_WOW.closeT)),
        cc.callFunc(function () { self._still(); if (cb) cb(); })));
};

/** Tấm tối sau hộp mờ dần vào. LayerColor chứ không DrawNode: DrawNode không fade được trên JSB. */
function rmPopDim(parent, W, H, a) {
    var dim = new cc.LayerColor(cc.color(0, 0, 0, a), W, H);
    dim.setOpacity(0);
    parent.addChild(dim, 0);
    dim.runAction(cc.fadeTo(RM_WOW.dimT, a));
    return dim;
}

RMPop.prototype.set = function (sp) {
    var cx = this.cx, ss = this.ss;
    // Dừng hoạt cảnh của lần mở trước TRƯỚC khi đặt cỡ / chỗ mới: scaleTo đang chạy
    // trên tiêu đề sẽ đè lên cỡ vừa co cho vừa biển.
    this._still();
    this.deco = sp.deco || '';
    rmPopSetText(this.title, sp.title || '', this.titleW);

    // ── đo nội dung -> chiều cao hộp ──
    var s = sp.sub || '';
    var fs = s.length <= 12 ? 30 : (s.length <= 18 ? 24 : 20);
    this.sub.setString(s);
    this.sub.setFontSize(fs);
    var subH = Math.max(Math.round(fs * 1.3), this.sub.getContentSize().height);
    var ART = 100, showAlt = !!sp.alt;
    var btnBlock = (this.row || !showAlt) ? this.mainH : this.altH + 12 + this.mainH;
    var SIGN_IN = 40;                 // biển đè xuống lòng hộp (mép dưới khung biển)
    var h = SIGN_IN + 6 + (sp.art ? ART + 6 : 4) + subH + 18 + btnBlock + 14 + 19;
    if (h < 200) h = 200;
    var T = this.cy + this.mid + h / 2, B = T - h;
    this.T = T;
    this.B = B;
    this.h = h;
    // Neo node ở tâm hộp; gốc toạ độ của con vẫn là góc dưới trái màn (vị trí -
    // neo x cỡ = 0) nên mọi setPosition bên dưới giữ nguyên toạ độ màn.
    this.node.setAnchorPoint(cc.p(0.5, (T + B) / 2 / this.H));
    this.node.setPosition(cx, (T + B) / 2);
    if (this.panel) this.panel.removeFromParent(true);
    this.panel = RMAssets.plate9('rm_pop_panel', this.w, h, RM_POP_PANEL_K, 64);
    this.panel.setPosition(cx, T - h / 2);
    this.node.addChild(this.panel, 1);
    // Biển: 650x205 px, bảng xanh hàng 52..141 (tâm cao hơn tâm ảnh 6 px), cột
    // 81..535 (lệch trái 17 px: bông hướng dương chiếm đầu phải). Mép dưới
    // khung biển ở hàng 166 — nội dung giữa hộp bắt đầu dưới mức đó.
    this.signY = T - 2;
    this.sign.setPosition(cx, this.signY);
    this.title.setPosition(this.titleX, this.signY + 6 * ss + 1);
    this.signBot = this.signY - (166 - 102.5) * ss;

    // ── nút ──
    // Hộp thua: chó ngồi buồn trong lòng hộp bên trái (mockup), hai nút dịch phải.
    var shift = (sp.deco === 'lose' && !this.row) ? 40 : 0;
    var cream = B + 19, mainX = cx + shift, altX = cx + shift, mainY, altY;
    if (this.row) {
        mainY = altY = cream + 14 + this.mainH / 2;
        if (showAlt) {
            mainX = cx - this.main.w / 2 - 8;
            altX = cx + this.alt.w / 2 + 8;
        }
    } else {
        altY = cream + 14 + this.altH / 2;
        mainY = showAlt ? altY + this.altH / 2 + 12 + this.mainH / 2 : cream + 14 + this.mainH / 2;
    }
    this._setBtn(this.main, sp.main || '', sp.mainFace || 'green', sp.mainIcon,
                 sp.cost || 0, mainX, mainY);
    this._setBtn(this.alt, sp.alt || '', sp.altFace || 'orange', sp.altIcon, 0, altX, altY);
    this.alt.node.setVisible(showAlt);

    // ── hình giữa hộp + dòng chữ ──
    this.art.removeAllChildren(true);
    this.artIcon = null;
    var top = this.signBot - 2, bot = mainY + this.mainH / 2 + 6, subY;
    if (sp.art) {
        var A = ART, artY = top - 4 - A / 2;
        // Node cụm đặt ở TÂM hình, con ở (0, 0): enter() bung cả cụm quanh tâm.
        this.art.setPosition(cx, artY);
        if (sp.art === 'coins') {
            var pile = RMAssets.loose('rm_pop_coins', 120);
            this.art.addChild(pile);
        } else {
            var ring = RMAssets.loose('rm_pop_ring', A);
            this.art.addChild(ring, 0);
            var ico = RMAssets.boosterIcon(sp.art, 70);
            if (ico) { ico.setPosition(0, 1); this.art.addChild(ico, 1); }
            this.artIcon = ico;
        }
        top = artY - A / 2;
    }
    subY = Math.round((top + bot) / 2);
    this.coinRow = false;
    this.coinText = s;
    this.sub.setHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
    this.sub.setPosition(cx, subY);
    if (this.subCoin) {
        var coinRow = /^\+\d+\s+COINS?$/i.test(s);
        this.subCoin.setVisible(coinRow);
        if (coinRow) {
            // Nhãn rộng cố định (w - 56): đo bề chữ thật bằng nhãn trần.
            // Cụm [xu][chữ] canh giữa hộp, như mockup "+50 COINS".
            var tw = rmTTF(s, fs).getContentSize().width;
            var left = cx - (32 + 10 + tw) / 2;
            this.subCoin.setPosition(left + 16, subY);
            // Chữ canh TRÁI trong khung nhãn (05/11): enter() đếm "+0" -> "+N COINS",
            // chữ dài ra về bên phải, mép trái đứng yên sát đồng xu. Chỗ chữ khi đã
            // đếm xong y như bản canh giữa cũ (mép trái left + 42).
            this.sub.setHorizontalAlignment(cc.TEXT_ALIGNMENT_LEFT);
            this.sub.setPosition(left + 42 + (this.w - 56) / 2, subY);
            this.coinRow = true;
        }
    }

    // ── nhân vật theo tâm trạng ── (kind: nhịp nhún riêng ở _charIn)
    this.back.removeAllChildren(true);
    this.front.removeAllChildren(true);
    this.top.removeAllChildren(true);
    this.chars = [];
    var edgeY = this.signY + (102.5 - 40) * (this.w + RM_POP_SIGN_PAD) / 650;  // mép trên biển
    if (sp.deco === 'win') {
        this.chars.push({ kind: 'cheer', sp: this._char(this.back, 'rm_pop_gp_cheer', 196, cx - this.w * 0.22, edgeY - 44) });
        this.chars.push({ kind: 'happy', sp: this._char(this.top, 'rm_pop_dog_happy', 132, cx + this.w * 0.27, edgeY - 14) });
    } else if (sp.deco === 'leave') {
        this.chars.push({ kind: 'sad', sp: this._char(this.top, 'rm_pop_gp_sad', 150, cx, edgeY - 12) });
    } else if (sp.deco === 'exit') {
        this.chars.push({ kind: 'thumb', sp: this._char(this.top, 'rm_pop_gp_thumb', 156, cx, edgeY - 12) });
    } else if (sp.deco === 'lose') {
        this.chars.push({ kind: 'sadDog', sp: this._char(this.front, 'rm_pop_dog_sad', 84, cx - this.w / 2 + 58, B + 20) });
    }
};

/** 'main' | 'alt' | null theo chỗ đứng CUỐI của nút (hộp ở (0,0)). */
RMPop.prototype.hit = function (loc) {
    if (this._in(loc, this.main)) return 'main';
    if (this.alt.node.isVisible() && this._in(loc, this.alt)) return 'alt';
    return null;
};

RMPop.prototype._in = function (loc, b) {
    var p = b.node.getPosition();
    return Math.abs(loc.x - p.x) <= b.w / 2 + 6 && Math.abs(loc.y - p.y) <= b.h / 2 + 6;
};

/** Chạm có nằm trong thân hộp (cả biển tên) không. */
RMPop.prototype.inside = function (loc) {
    return Math.abs(loc.x - this.cx) <= this.w / 2 && loc.y >= this.B && loc.y <= this.T + 40;
};

/**
 * LEAVE GAME? của sảnh — thay _showExitPopup (Popups.js) để cùng bộ hộp nông trại.
 * YES về danh sách game, NO / chạm ngoài hộp thì đóng. Gọi lần hai khi đang mở (back
 * cứng) = đóng.
 *
 * ══ KHÔNG DỪNG DIRECTOR NỮA (05/11) ══
 *
 * Bản chung (và bản này tới 04/11) gọi cc.director.pause() sau khi hộp bật xong. Hộp
 * này CHỈ mở ở sảnh (MENU / back) — sảnh không có ván nào đang chạy để mà dừng, còn
 * pause thì đóng băng mọi action: sao lấp lánh, quầng sáng thở, ông giơ ngón cái đung
 * đưa (anh 05/11: "LEAVE GAME? thêm ánh sáng lấp lánh cho có hồn") đứng chết sau 0,34
 * s. Nên bỏ pause; chạm vẫn bị NUỐT hết (listener swallow + stopPropagation), ông kể
 * chuyện ở sảnh tự hoãn khi thấy layer._rmLeave.
 */
function rmLeavePopup(layer) {
    if (layer._rmLeave) {
        var open = layer._rmLeave;
        layer._rmLeave = null;
        if (open.__close) open.__close();
        else layer.removeChild(open);
        return;
    }
    var W = layer._W, H = layer._H;
    var popup = layer._rmLeave = new cc.Node();
    layer.addChild(popup, 200);

    var dim = rmPopDim(popup, W, H, 180);

    var pop = new RMPop(W, H, { w: 330, mid: 0, row: true });
    pop.set({ title: 'LEAVE GAME?', sub: 'BACK TO THE GAME LIST',
              main: 'YES', mainFace: 'red', alt: 'NO', altFace: 'green', deco: 'exit' });
    popup.addChild(pop.node, 1);
    pop.pop();

    // Đóng = rút hộp + tấm tối mờ đi rồi mới gỡ; đang rút thì nuốt chạm, không hỏi lại.
    var closing = false;
    function close() {
        if (closing) return;
        closing = true;
        if (layer._rmLeave === popup) layer._rmLeave = null;
        dim.stopAllActions();
        dim.runAction(cc.fadeTo(RM_WOW.closeT, 0));
        pop.close(function () { layer.removeChild(popup); });
    }
    popup.__close = close;
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            if (event && event.stopPropagation) event.stopPropagation();
            if (closing) return true;
            var loc = touch.getLocation(), h = pop.hit(loc);
            if (h === 'main') {
                closing = true;
                // Không còn pause nào của hộp này; resume để phòng ai khác đã dừng.
                cc.director.resume();
                GameUtils.backToMainScene();
            } else if (h === 'alt' || !pop.inside(loc)) {
                close();
            }
            return true;
        }
    }), popup);
}

/**
 * CONTINUE? — thay _showRevivePopup (Popups.js). Giữ y hành vi bản chung: điếc
 * 0,5 s đầu (cú chạm đang dở lúc thua không lọt vào nút), KHÔNG pause director
 * (setTimeout canh quảng cáo của CasualAds treo trên scheduler), chỉ hai nút đóng
 * được hộp, mỗi hộp trả lời đúng một lần. 05/11: trả lời xong hộp RÚT đi (0,12 s)
 * rồi mới gỡ — câu trả lời chạy NGAY (hộp OUT OF MOVES rơi xuống sau lưng hộp đang rút).
 */
function rmRevivePopup(layer, onYes, onNo) {
    var W = layer._W, H = layer._H;
    var popup = new cc.Node();
    layer.addChild(popup, 200);

    var dim = rmPopDim(popup, W, H, 180);

    var pop = new RMPop(W, H, { w: 340, mid: 0, row: true });
    pop.set({ title: 'CONTINUE?', sub: 'WATCH A VIDEO TO REVIVE',
              main: 'WATCH', mainIcon: 'video', alt: 'GIVE UP', altFace: 'red', altIcon: 'x' });
    popup.addChild(pop.node, 1);
    pop.pop();

    var answered = false, deafUntil = Date.now() + 500;
    function answer(cb) {
        if (answered) return;
        answered = true;
        dim.stopAllActions();
        dim.runAction(cc.fadeTo(RM_WOW.closeT, 0));
        pop.close(function () { layer.removeChild(popup); });
        cb();
    }
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            if (event && event.stopPropagation) event.stopPropagation();
            if (answered || Date.now() < deafUntil) return true;
            var h = pop.hit(touch.getLocation());
            if (h === 'main') answer(onYes);
            else if (h === 'alt') answer(onNo);
            return true;
        }
    }), popup);
}
