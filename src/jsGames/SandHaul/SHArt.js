// FILE: src/jsGames/SandHaul/SHArt.js
/**
 * SHArt — MỘT FILE nối hình + vị trí của Sky Sand: Airport Jam. Mọi chỗ vẽ gọi theo TÊN khung atlas (FRAMES của
 * res/SandHaul/art/*.plist, bỏ đuôi .png) và TÊN vị trí (POS / TEXT bên dưới), không gọi thẳng tên file.
 *
 * Art (agent art Codex, 12/11): 9 trang atlas WebP + plist (khoá `<tên>.png`, không xoay, không cắt mép) trong
 * res/SandHaul/art/ + 2 nền bg_play.webp (1080 x 1620, có dải giãn cho khung 1920) / bg_home2.webp (sảnh B2a 16/11, 1080 x 1570). Số đo lấy từ
 * tools/sandhaul/art/manifest.json:
 *   - POS = khối SINH MÁY (tools/sandhaul/art_pos.py): [khung, x tâm, y tâm, tỉ lệ, neo (, rộng, cao)] ở khung mockup
 *     1080 x 1620, y XUỐNG; tỉ lệ = vừa khít hộp đo trên mockup (như compose.py của agent art);
 *   - GEO = hình học trong khung (lòng billboard, làn / cua / nhánh đường lăn, 5 đèn chỗ, miệng thùng máy bay, dải nền);
 *   - TEXT = chữ do code viết (mục frame null của manifest), cỡ / tâm đo trên mực chữ mockup bằng CHÍNH font
 *     (tools/sandhaul/fit_text.py).
 * Neo: 'T' đỉnh màn; 'G' đỉnh + phần billboard cao thêm (grow, 106 px ở 1080 x 1920; máy thấp hơn 1920 thì co billboard
 * trước, KHÔNG co sân đỗ); 'B' đáy (khung 1920 = +300, máy cao hơn thì dời xuống); 'C' giữa khung 1620 (popup).
 *
 * Nạp trang theo nhóm (anh dặn 12/11): 'play' (sh_planes / sh_planes9 / sh_board / sh_hud / sh_fx) ở suốt lúc chơi; 'pop' (sh_popup /
 * sh_buttons / sh_illu) và 'home' (sh_home) nạp khi cần (need); rời scene thì nhả hết (unload). Trang luỹ thừa 2 ->
 * mipmap (hình thu nhỏ 0,5-0,8 lần không răng cưa). Trước khi nạp gỡ khung cùng tên (bản cũ trong phiên khi CDN đổi).
 * Chữ (bài học "chữ TTF mờ"): nhãn vẽ cỡ x Q rồi setScale(1 / Q); cấm setScale > 1 cho chữ.
 */
var SHArt = (function () {
    var ROOT = 'res/SandHaul/', ART = ROOT + 'art/';
    var FONT = ROOT + 'fonts/Baloo2-ExtraBold.ttf';
    var GROUPS = {
        // sh_planes = máy bay đường lăn taxi_* + grain_heap; máy bay sân đỗ apron9 + arrow9 = các trang GEO.pages9 (vòng 6
        // 13/11: khung u / d / ur / dr rút ngắn -> 3 cỡ vừa MỘT trang sh_planes9 2048 x 2048, nối vào sau khối ART-POS)
        play: ['sh_planes', 'sh_board', 'sh_hud', 'sh_fx'],
        home: ['sh_home', 'sh_hud', 'sh_fx'],
        pop: ['sh_popup', 'sh_buttons', 'sh_illu', 'sh_rib2'],  // sh_rib2: ruy băng 15/11 (LEVEL COMPLETE đỏ, SELECT LEVEL, CHEAT MENU)
        // vòng tut (15/11): NPC hướng dẫn + bóng thoại / tay chỉ / gợn chạm / khung soi (trang sh_npc 2048 x 1024, GEO.pagesTut)
        // -> need('tut') khi mở hướng dẫn / chỉ dẫn đạo cụ, drop('tut') khi xong (không nằm trong nhóm play: ~10 MiB GPU)
        tut: [],
        // vòng fx1511 (16/11): bộ PHÁO HOA popup LEVEL COMPLETE (trang sh_fw 2048 x 1024, GEO.pagesFw / GEO.fw) -> need('fw')
        // lúc mở popup thắng, drop('fw') khi đóng (không gộp vào 'pop': 'pop' không bao giờ nhả -> +8 MiB GPU cả phiên)
        fw: []
    };
    var IMAGES = ['bg_play.webp', 'bg_home2.webp'];     // bg_home2: nền sảnh B2a 16/11 (bg_home cũ đã bỏ)
    var SIZES = ['s', 'm', 'l'];
    var Q = 1, _pages = {}, _frames = {}, _missing = {};

    // <ART-POS>
    // SINH MAY tu tools/sandhaul/art/manifest.json (tools/sandhaul/art_pos.py) — khong sua tay
    var POS = {
        // play
        hud_back: ["btn_back", 86.0, 65.4, 0.9611, "T"], hud_coin: ["hud_coin_counter", 923.9, 62.2, 0.9547, "T"],
        bb_frame: ["billboard_frame", 505.2, 357.1, 0.9952, "T"],
        slot_panel: ["slot_panel", 128.7, 546.3, 0.9344, "G"], track: ["track_loop", 539.5, 676.6, 0.9959, "G"],
        boost_hammer: ["booster_hammer", 245.7, 1494.5, 0.5784, "B"],
        boost_wand: ["booster_wand", 532.6, 1494.5, 0.5674, "B"],
        boost_rainbow: ["booster_fan", 816.3, 1495.0, 0.5667, "B"],
        badge_hammer: ["badge_red", 320.6, 1418.6, 0.6378, "B"],
        badge_wand: ["badge_red", 604.3, 1418.6, 0.6378, "B"],
        badge_rainbow: ["badge_red", 894.4, 1420.7, 0.6378, "B"],
        pill_gold: ["pill_gold", 985.1, 421.9, 0.7028, "G"], pill_white: ["pill_white", 299.5, 526.3, 0.8038, "G"],
        hud_panel: ["hud_panel", 539.9, 66.7, 0.9091, "T"], hud_pfill: ["hud_pfill", 539.6, 94.2, 0.9091, "T"],
        // win
        win_panel: ["popup_panel", 535.3, 858.0, 1, "C", 821.6, 1009.3],
        win_bb: ["billboard_frame", 536.3, 632.8, 0.5821, "C"], win_leg0: ["bb_leg", 308.0, 786.8, 0.8443, "C"],
        win_leg1: ["bb_leg", 764.6, 786.8, 0.8443, "C"], win_rib: ["rib_complete", 534.7, 341.7, 0.9867, "C"],
        win_fly: ["illu_flyplane", 497.3, 448.8, 0.9703, "C"], win_coins: ["illu_coins", 411.3, 900.7, 0.9855, "C"],
        win_claim: ["btn_claim", 535.3, 1087.9, 0.9775, "C"],
        win_continue: ["btn_continue", 537.4, 1267.7, 0.9689, "C"],
        // revive
        rev_panel: ["popup_panel", 537.9, 892.3, 1, "C", 959.8, 947.1],
        rev_illu: ["illu_revive", 537.4, 718.2, 0.9903, "C"], rev_rib: ["rib_runway", 533.7, 439.3, 0.9839, "C"],
        rev_free: ["btn_free", 330.1, 1151.7, 0.9743, "C"], rev_coin: ["btn_coin", 765.7, 1150.7, 0.9743, "C"],
        rev_giveup: ["txt_giveup", 538.4, 1289.4, 0.9317, "C"],
        // fail
        fail_panel: ["popup_panel", 540.5, 873.8, 1, "C", 870.1, 1195.0],
        fail_bb: ["billboard_frame", 536.8, 490.4, 0.7016, "C"], fail_leg0: ["bb_leg", 308.0, 706.6, 0.9043, "C"],
        fail_leg1: ["bb_leg", 766.8, 706.6, 0.9043, "C"], fail_rib: ["rib_failed", 537.4, 234.1, 0.9803, "C"],
        fail_cloud: ["illu_raincloud", 504.7, 703.5, 0.6864, "C"],
        fail_plane: ["illu_sadplane", 532.6, 841.1, 0.9818, "C"],
        fail_retry: ["btn_tryagain", 539.5, 1155.9, 0.9782, "C"],
        fail_home: ["btn_home", 538.9, 1326.8, 0.9783, "C"],
        // booster
        boost_panel: ["popup_panel", 537.9, 871.2, 1, "C", 875.4, 1147.5],
        boost_rays: ["fx_rays", 567.9, 553.4, 0.9912, "C"],
        boost_icon: ["booster_hammer", 520.5, 557.4, 1.0139, "C"],
        boost_badge: ["badge_red", 644.4, 621.2, 0.9556, "C"], boost_rib: ["rib_booster", 541.6, 293.7, 0.9824, "C"],
        boost_illu: ["illu_booster", 541.1, 823.2, 0.9851, "C"], boost_ok: ["btn_gotit", 534.7, 1288.8, 0.9782, "C"],
        // settings
        set_panel: ["popup_panel", 530.0, 905.4, 1, "C", 891.2, 941.8],
        set_row0: ["set_row", 535.3, 680.8, 0.9526, "C"], set_row1: ["set_row", 535.3, 879.6, 0.9577, "C"],
        set_row2: ["set_row", 535.3, 1076.3, 0.9311, "C"], set_rib: ["rib_settings", 537.9, 456.2, 0.9818, "C"],
        set_close: ["btn_close", 926.5, 456.2, 0.9667, "C"], set_ico_music: ["ico_music", 254.7, 675.5, 0.9773, "C"],
        set_ico_sound: ["ico_sound", 255.2, 876.4, 0.9725, "C"],
        set_ico_vibrate: ["ico_vibrate", 254.7, 1078.4, 0.9773, "C"],
        set_txt_music: ["txt_music", 474.1, 673.4, 0.9246, "C"],
        set_txt_sound: ["txt_sound", 483.6, 875.4, 0.9415, "C"],
        set_txt_vibrate: ["txt_vibrate", 497.3, 1075.8, 0.9415, "C"],
        set_tog_music: ["toggle_on", 781.0, 675.5, 0.9626, "C"],
        set_tog_sound: ["toggle_on", 781.0, 873.8, 0.9626, "C"],
        set_tog_vibrate: ["toggle_off", 781.0, 1078.9, 0.9413, "C"],
        set_privacy: ["btn_privacy", 535.8, 1256.7, 0.9611, "C"],
        // noboost
        more_panel: ["popup_panel", 540.5, 873.8, 1, "C", 743.6, 783.6],
        more_rib: ["rib_getmore", 536.3, 472.0, 0.9824, "C"], more_close: ["btn_close", 852.7, 544.2, 0.8152, "C"],
        more_icon: ["booster_wand", 526.3, 714.0, 0.9688, "C"],
        more_plus: ["badge_wand_plus1", 637.0, 834.8, 0.9331, "C"],
        more_free: ["btn_free_wide", 537.9, 1140.1, 0.9766, "C"],
        // home
        home_back: ["btn_back", 77.0, 64.3, 0.915, "T"], home_coin: ["hud_coin_counter", 796.3, 65.9, 0.7884, "T"],
        home_gear: ["btn_gear", 1010.4, 67.0, 0.9694, "T"], home_logo: ["logo", 540.0, 417.1, 1.0, "T"],
        home_play: ["btn_play", 533.7, 1341.0, 0.9804, "B"],
        home_plane1: ["home_plane_1", 158.2, 1526.1, 0.9638, "B"],
        home_plane2: ["home_plane_2", 350.2, 1525.6, 0.9711, "B"],
        home_plane3: ["home_plane_3", 538.9, 1525.6, 0.9711, "B"],
        home_plane4: ["home_plane_4", 730.4, 1526.1, 0.9653, "B"],
        home_plane5: ["home_plane_5", 925.0, 1526.1, 0.9492, "B"],
        home_check1: ["badge_check", 189.8, 1550.4, 0.9327, "B"],
        home_check2: ["badge_check", 379.7, 1550.4, 0.9327, "B"],
        home_check3: ["badge_check", 570.6, 1550.4, 0.9327, "B"],
        home_lock5: ["badge_lock", 925.0, 1540.9, 0.9582, "B"], home_levels: ["btn_levels", 539.3, 1524.7, 1.0, "B"],
        // levels
        lvl_panel: ["popup_panel", 539.5, 840.1, 1, "C", 806.8, 992.5],
        lvl_rib: ["rib_blank", 539.2, 364.6, 1.0, "C"], lvl_close: ["btn_close", 874.1, 395.1, 0.7955, "C"],
        lvl_tile_done: ["lv_tile_done", 287.1, 526.6, 1.0, "C"],
        lvl_tile_cur: ["lv_tile_cur", 795.7, 832.5, 1.0, "C"],
        lvl_tile_lock: ["lv_tile_lock", 286.6, 981.6, 1.0, "C"], lvl_prev: ["lv_arrow_l", 402.7, 1256.3, 1.0, "C"],
        lvl_next: ["lv_arrow_r", 676.6, 1256.0, 1.0, "C"], lvl_dot_on: ["lv_dot_on", 515.7, 1254.6, 1.0, "C"],
        lvl_dot_off: ["lv_dot_off", 562.1, 1254.6, 1.0, "C"]
    };
    var GEO = {"apron9":{"apron9_l_d_blue":[138,200,68.5,99.5,196.0,134.0,68.5,102.0,0.747,180,0.728],"apron9_l_d_green":[137,200,68.0,99.5,196.0,133.0,68.0,102.0,0.747,180,0.728],"apron9_l_d_orange":[138,200,68.5,99.5,196.0,134.0,68.5,102.0,0.747,180,0.728],"apron9_l_d_pink":[137,200,68.0,99.5,196.0,133.0,68.0,102.0,0.747,180,0.728],"apron9_l_d_purple":[139,200,69.0,99.5,196.0,135.0,69.0,102.0,0.747,180,0.728],"apron9_l_d_red":[137,200,68.0,99.5,196.0,133.0,68.0,102.0,0.747,180,0.728],"apron9_l_d_teal":[139,200,69.0,99.5,196.0,135.0,69.0,102.0,0.747,180,0.728],"apron9_l_d_white":[138,200,68.5,99.5,196.0,134.0,68.5,102.0,0.747,180,0.728],"apron9_l_d_yellow":[139,200,69.0,99.5,196.0,135.0,69.0,102.0,0.747,180,0.728],"apron9_l_dr_blue":[209,213,106.3,119.3,246.4,131.1,107.1,116.3,0.779,135,0.824],"apron9_l_dr_green":[210,213,107.0,119.0,245.7,131.1,107.8,116.0,0.779,135,0.824],"apron9_l_dr_orange":[206,214,105.8,119.3,244.2,130.4,106.6,116.3,0.779,135,0.824],"apron9_l_dr_pink":[211,214,108.0,120.0,245.7,129.7,108.8,117.0,0.779,135,0.824],"apron9_l_dr_purple":[211,212,107.8,118.8,246.4,131.1,108.6,115.8,0.779,135,0.824],"apron9_l_dr_red":[209,215,106.8,120.8,245.0,132.5,107.6,117.8,0.779,135,0.824],"apron9_l_dr_teal":[210,212,107.3,118.3,246.4,129.7,108.1,115.3,0.779,135,0.824],"apron9_l_dr_white":[211,213,108.5,119.5,245.7,129.7,109.3,116.5,0.779,135,0.824],"apron9_l_dr_yellow":[208,214,105.5,119.5,245.7,131.1,106.3,116.5,0.779,135,0.824],"apron9_l_r_blue":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_green":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_orange":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_pink":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_purple":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_red":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_teal":[294,110,146.5,54.5,290.0,106.0,145.9,49.8,0.645,90,0.873],"apron9_l_r_white":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_r_yellow":[294,109,146.5,54.0,290.0,105.0,145.9,49.3,0.645,90,0.873],"apron9_l_u_blue":[129,200,64.0,99.5,196.0,125.0,64.0,90.1,0.696,0,0.728],"apron9_l_u_green":[128,200,63.5,99.5,196.0,124.0,63.5,90.1,0.696,0,0.728],"apron9_l_u_orange":[129,200,64.0,99.5,196.0,125.0,64.0,90.1,0.696,0,0.728],"apron9_l_u_pink":[128,200,63.5,99.5,196.0,124.0,63.5,90.1,0.696,0,0.728],"apron9_l_u_purple":[129,200,64.0,99.5,196.0,125.0,64.0,90.1,0.696,0,0.728],"apron9_l_u_red":[128,200,63.5,99.5,196.0,124.0,63.5,90.1,0.696,0,0.728],"apron9_l_u_teal":[129,200,64.0,99.5,196.0,125.0,64.0,90.1,0.696,0,0.728],"apron9_l_u_white":[129,200,64.0,99.5,196.0,125.0,64.0,90.1,0.696,0,0.728],"apron9_l_u_yellow":[129,200,64.0,99.5,196.0,125.0,64.0,90.1,0.696,0,0.728],"apron9_l_ur_blue":[196,197,109.3,104.3,244.2,143.1,121.4,88.1,0.841,45,0.821],"apron9_l_ur_green":[197,197,109.8,103.8,244.2,143.1,121.9,87.6,0.841,45,0.821],"apron9_l_ur_orange":[197,197,109.8,103.8,244.2,143.1,121.9,87.6,0.841,45,0.821],"apron9_l_ur_pink":[197,198,109.5,104.0,245.0,143.1,121.6,87.8,0.841,45,0.821],"apron9_l_ur_purple":[196,198,109.3,104.3,244.2,143.1,121.4,88.1,0.841,45,0.821],"apron9_l_ur_red":[197,197,110.3,104.3,244.2,143.1,122.4,88.1,0.841,45,0.821],"apron9_l_ur_teal":[197,199,110.0,104.5,245.0,143.1,122.1,88.3,0.841,45,0.821],"apron9_l_ur_white":[198,197,110.0,103.0,244.2,142.4,122.1,86.8,0.841,45,0.821],"apron9_l_ur_yellow":[196,197,109.5,104.5,244.2,142.4,121.6,88.3,0.841,45,0.821],"apron9_m_d_blue":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_green":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_orange":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_pink":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_purple":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_red":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_teal":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_d_white":[136,159,67.5,79.0,155.0,132.0,67.5,80.2,0.735,180,0.576],"apron9_m_d_yellow":[135,159,67.0,79.0,155.0,131.0,67.0,80.2,0.735,180,0.576],"apron9_m_dr_blue":[171,170,81.5,96.0,195.5,129.0,88.4,99.3,0.758,135,0.655],"apron9_m_dr_green":[171,171,81.3,97.3,195.5,129.7,88.2,100.6,0.758,135,0.655],"apron9_m_dr_orange":[170,171,81.3,97.3,195.5,129.7,88.2,100.6,0.758,135,0.655],"apron9_m_dr_pink":[170,171,81.8,97.3,194.7,131.8,88.7,100.6,0.758,135,0.655],"apron9_m_dr_purple":[169,171,81.0,97.0,194.7,129.7,87.9,100.3,0.758,135,0.655],"apron9_m_dr_red":[170,170,81.3,96.8,194.7,129.0,88.2,100.1,0.758,135,0.655],"apron9_m_dr_teal":[170,172,81.0,98.0,194.7,131.1,87.9,101.3,0.758,135,0.655],"apron9_m_dr_white":[170,172,81.0,98.0,194.7,131.1,87.9,101.3,0.758,135,0.655],"apron9_m_dr_yellow":[170,171,80.8,97.3,194.7,129.0,87.7,100.6,0.758,135,0.655],"apron9_m_r_blue":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_green":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_orange":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_pink":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_purple":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_red":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_teal":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_r_white":[234,119,116.5,59.0,230.0,115.0,113.3,53.8,0.712,90,0.692],"apron9_m_r_yellow":[234,120,116.5,59.5,230.0,116.0,113.3,54.3,0.712,90,0.692],"apron9_m_u_blue":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_green":[133,159,66.0,79.0,155.0,129.0,66.0,77.2,0.73,0,0.576],"apron9_m_u_orange":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_pink":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_purple":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_red":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_teal":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_white":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_u_yellow":[134,159,66.5,79.0,155.0,130.0,66.5,77.2,0.73,0,0.576],"apron9_m_ur_blue":[153,161,81.0,82.5,194.0,134.6,76.4,83.3,0.795,45,0.653],"apron9_m_ur_green":[153,160,80.5,81.5,193.3,133.9,75.9,82.3,0.795,45,0.653],"apron9_m_ur_orange":[153,160,80.5,82.0,194.0,134.6,75.9,82.8,0.795,45,0.653],"apron9_m_ur_pink":[153,161,80.5,82.5,193.3,135.4,75.9,83.3,0.795,45,0.653],"apron9_m_ur_purple":[154,161,81.3,81.8,194.0,135.4,76.7,82.6,0.795,45,0.653],"apron9_m_ur_red":[154,161,81.2,82.8,194.0,135.4,76.6,83.6,0.795,45,0.653],"apron9_m_ur_teal":[153,160,80.8,81.8,193.3,134.6,76.2,82.6,0.795,45,0.653],"apron9_m_ur_white":[153,161,80.5,82.5,193.3,135.4,75.9,83.3,0.795,45,0.653],"apron9_m_ur_yellow":[153,161,80.5,82.5,193.3,135.4,75.9,83.3,0.795,45,0.653],"apron9_s_d_blue":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_green":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_orange":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_pink":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_purple":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_red":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_teal":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_white":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_d_yellow":[110,115,54.5,57.0,111.0,106.0,54.5,50.2,0.595,180,0.413],"apron9_s_dr_blue":[128,132,58.0,75.0,139.6,111.3,53.9,67.7,0.667,135,0.469],"apron9_s_dr_green":[127,131,57.0,74.0,138.2,112.7,52.9,66.7,0.667,135,0.469],"apron9_s_dr_orange":[128,132,57.8,74.8,138.9,112.7,53.7,67.5,0.667,135,0.469],"apron9_s_dr_pink":[128,132,57.8,74.8,138.9,114.1,53.7,67.5,0.667,135,0.469],"apron9_s_dr_purple":[128,132,57.5,74.5,138.2,112.7,53.4,67.2,0.667,135,0.469],"apron9_s_dr_red":[128,133,57.8,75.3,139.6,113.4,53.7,68.0,0.667,135,0.469],"apron9_s_dr_teal":[127,131,57.5,74.5,138.2,112.7,53.4,67.2,0.667,135,0.469],"apron9_s_dr_white":[128,133,58.0,75.5,140.3,113.4,53.9,68.2,0.667,135,0.469],"apron9_s_dr_yellow":[127,132,57.5,75.0,138.9,112.0,53.4,67.7,0.667,135,0.469],"apron9_s_r_blue":[169,96,84.0,47.5,165.0,92.0,96.9,43.4,0.565,90,0.496],"apron9_s_r_green":[169,96,84.0,47.5,165.0,92.0,96.9,43.4,0.565,90,0.496],"apron9_s_r_orange":[169,95,84.0,47.0,165.0,91.0,96.9,42.9,0.565,90,0.496],"apron9_s_r_pink":[169,97,84.0,48.0,165.0,93.0,96.9,43.9,0.565,90,0.496],"apron9_s_r_purple":[169,95,84.0,47.0,165.0,91.0,96.9,42.9,0.565,90,0.496],"apron9_s_r_red":[169,96,84.0,47.5,165.0,92.0,96.9,43.4,0.565,90,0.496],"apron9_s_r_teal":[169,96,84.0,47.5,165.0,92.0,96.9,43.4,0.565,90,0.496],"apron9_s_r_white":[169,96,84.0,47.5,165.0,92.0,96.9,43.4,0.565,90,0.496],"apron9_s_r_yellow":[169,96,84.0,47.5,165.0,92.0,96.9,43.4,0.565,90,0.496],"apron9_s_u_blue":[105,115,52.0,57.0,111.0,101.0,52.0,54.5,0.567,0,0.413],"apron9_s_u_green":[105,115,52.0,57.0,111.0,101.0,52.0,54.5,0.567,0,0.413],"apron9_s_u_orange":[106,115,52.5,57.0,111.0,102.0,52.5,54.5,0.567,0,0.413],"apron9_s_u_pink":[105,115,52.0,57.0,111.0,101.0,52.0,54.5,0.567,0,0.413],"apron9_s_u_purple":[105,115,52.0,57.0,111.0,101.0,52.0,54.5,0.567,0,0.413],"apron9_s_u_red":[105,115,52.0,57.0,111.0,101.0,52.0,54.5,0.567,0,0.413],"apron9_s_u_teal":[105,115,52.0,57.0,111.0,101.0,52.0,54.5,0.567,0,0.413],"apron9_s_u_white":[106,115,52.5,57.0,111.0,102.0,52.5,54.5,0.567,0,0.413],"apron9_s_u_yellow":[106,115,52.5,57.0,111.0,102.0,52.5,54.5,0.567,0,0.413],"apron9_s_ur_blue":[116,119,62.5,59.0,138.9,99.3,66.2,52.5,0.588,45,0.467],"apron9_s_ur_green":[116,119,62.5,59.5,139.6,100.0,66.2,53.0,0.588,45,0.467],"apron9_s_ur_orange":[116,119,62.5,59.5,139.6,100.0,66.2,53.0,0.588,45,0.467],"apron9_s_ur_pink":[116,119,62.0,59.0,139.6,100.0,65.7,52.5,0.588,45,0.467],"apron9_s_ur_purple":[116,119,62.5,59.5,139.6,100.0,66.2,53.0,0.588,45,0.467],"apron9_s_ur_red":[116,119,62.8,59.3,138.9,100.0,66.5,52.8,0.588,45,0.467],"apron9_s_ur_teal":[116,119,62.5,59.0,138.9,99.3,66.2,52.5,0.588,45,0.467],"apron9_s_ur_white":[116,119,62.5,59.5,139.6,100.0,66.2,53.0,0.588,45,0.467],"apron9_s_ur_yellow":[116,119,62.5,59.5,139.6,100.0,66.2,53.0,0.588,45,0.467]},"bb_hole":[44,48,753,392],"bb_legs":{"foot":[248.0,240],"h":218.0,"k":0.9091,"posts":[41.0,453.0],"size":[497,244]},"bb_pic":[44,42.2,753,396.8],"bb_size":[799,442],"bg_home":{},"bg_play":{"A_top":[0,700],"B_fill_tarmac":[700,740],"C_mid":[700,1155],"D_fill_apron":[1155,1231],"E_bottom":[1155,1620],"apron_rect_1080":[14,760,1062,1351]},"branch0":[824.0,96.5],"branch1":[952.0,17.0],"branch_deg":-45.0,"coin_rect":[1,1,92,93],"colors":{"blue":"0172f4","green":"48cc06","orange":"f96e04","pink":"f953b1","purple":"9f3df4","red":"ee332d","teal":"02cfcf","white":"dce1e8","yellow":"f3bb02"},"curves":{"l":[103.1,162.0,61.8],"r":[956.2,161.8,62.1]},"fw":{"burst":{"fw_gold":[302,306,0.4868,0.4771,139.7],"fw_peony_blue":[306,299,0.5065,0.4916,140.0],"fw_peony_green":[306,297,0.5065,0.4916,140.1],"fw_peony_pink":[306,296,0.5065,0.4932,140.0],"fw_peony_purple":[303,296,0.5083,0.4899,140.0],"fw_peony_red":[305,296,0.5049,0.4932,140.0],"fw_peony_yellow":[305,298,0.5082,0.4933,140.1],"fw_rainbow":[291,291,0.4983,0.4811,140.1],"fw_ring_blue":[299,299,0.5017,0.4916,140.1],"fw_ring_green":[300,300,0.5,0.4933,139.9],"fw_ring_pink":[299,299,0.4983,0.4883,140.1],"fw_ring_purple":[299,299,0.5017,0.4916,140.1],"fw_ring_red":[299,299,0.5017,0.4916,140.1],"fw_ring_yellow":[299,299,0.5017,0.4916,140.0],"fw_stars":[284,279,0.493,0.4624,139.9]},"confetti":{"fw_conf_blue":[62,81],"fw_conf_green":[63,81],"fw_conf_pink":[62,82],"fw_conf_purple":[61,81],"fw_conf_red":[61,81],"fw_conf_yellow":[58,80],"fw_curl_orange":[59,103],"fw_curl_teal":[63,107],"fw_dot_yellow":[52,52],"fw_star_gold":[81,77]},"peony":["fw_peony_blue","fw_peony_green","fw_peony_pink","fw_peony_purple","fw_peony_red","fw_peony_yellow"],"ring":["fw_ring_blue","fw_ring_green","fw_ring_pink","fw_ring_purple","fw_ring_red","fw_ring_yellow"],"spark":{"fw_orb":[77,76],"fw_star_pink":[99,94],"fw_twinkle_gold":[115,116],"fw_twinkle_white":[128,129]},"special":["fw_gold","fw_rainbow","fw_stars"],"trail":{"fw_trail_gold":[75,340,0.48,0.8941],"fw_trail_white":[78,345,0.4872,0.887]}},"grow":106,"hud2":{"cap":14,"groove":[34.4,83.7,474.9,116.7],"pad":2,"s":0.9091,"size":[510,140],"text":[255.1,44.9]},"hud_badge":0.65,"hud_boost":0.57,"lane_down":226.8,"lane_up":96.5,"lights":[[34.0,30.5],[66.5,30.5],[99.0,30.5],[131.5,30.5],[164.0,30.5]],"lobby":{"bg":{"apron":[0,1172,1080,1486],"bands":{"fill":[1504,1564],"scene":[0,1494],"sky":[0,24]},"lights_bot":[[23.7,1148.6],[159.0,1148.3],[307.8,1148.4],[455.2,1148.4],[597.5,1148.3],[738.4,1148.3],[889.2,1148.2],[1052.5,1148.5]],"lights_top":[[38.6,908.8],[152.5,909.1],[272.7,908.6],[395.4,908.2],[518.2,908.4],[640.1,908.8],[760.2,908.2],[890.6,908.4],[1040.1,908.7]],"plain_from":1489,"rw_lines":[894.5,927.0,1028.0,1144.0],"size":[1080,1594]},"fx":{"lob_glow":[133,133],"lob_shadow":[611,103],"lob_trail":[765,94]},"tk":{"tk_blue":{"edge":{},"size":[502,326],"wells":[[151.5,251,274,37],[369.0,250,273,38]]},"tk_green":{"edge":{},"size":[501,326],"wells":[[152.0,253,274,36],[368.0,252,274,36]]},"tk_orange":{"edge":{},"size":[501,327],"wells":[[150.0,254,275,34],[368.0,253,275,36]]},"tk_pink":{"edge":{},"size":[502,327],"wells":[[151.5,251,274,37],[369.0,251,274,38]]},"tk_purple":{"edge":{},"size":[501,326],"wells":[[151.5,251,274,37],[369.5,250,274,37]]},"tk_red":{"edge":{},"size":[501,326],"wells":[[151.5,255,274,33],[367.5,252,273,35]]},"tk_teal":{"edge":{},"size":[502,327],"wells":[[152.0,251,274,38],[369.5,251,274,37]]},"tk_yellow":{"edge":{},"size":[501,326],"wells":[[151.0,253,275,36],[367.5,252,274,39]]}},"tk_colors":["red","orange","yellow","green","blue","purple","pink","teal"]},"lv":{"c0":[286.7,528.5],"cols":4,"dot":46.4,"num":[1.8,-3.4,89.1],"num_cur":[1.3,-0.8,89.1],"off":{"cur":[0.1,-0.4],"done":[-0.3,-0.3],"lock":[-0.3,-0.7]},"per":20,"rim":[154,136],"rows":5,"step":[169.4,150.8],"title":[539.5,335.2,77.4]},"map4":{"apron":[58.0,991.0,1024.0,1664.0],"connector":{"w":55.0,"x":540.5,"y0":888.0,"y1":949.0},"counter":[540.0,780.5,250,81],"counter_text":[571.9,775.8,46.2],"fork":{"liftoff":[970.7,441.6],"pts":[[870.8,700.5],[881.5,699.8],[892.1,697.7],[902.2,694.2],[911.9,689.5],[920.8,683.5],[928.9,676.4],[936.0,668.4],[941.9,659.4],[946.7,649.8],[950.2,639.6],[952.2,629.1],[952.6,626.4],[970.7,441.6]],"runway_top_y":425.0,"runway_w":80.7,"runway_x":949.2},"hold_y":935.5,"loop":{"bot_y":861.0,"curve_l":[137.06,779.42,79.34],"curve_r":[942.25,779.12,79.85],"lane_w":52.5,"top_y":700.5},"pages":["sh_map4"],"pieces":{"map4_counter":{"box":[415.0,740.0,665.0,821.0],"size":[250,81]},"map4_loop":{"box":[12.0,545.0,1069.0,912.0],"size":[1057,367]},"map4_ring_bot":{"box":[-2.0,1556.0,1082.0,1730.0],"size":[1084,174]},"map4_ring_mid":{"box":[-2.0,1106.0,1082.0,1256.0],"size":[1084,150],"tile":{"count_1920":3,"period":150,"start_y":1106}},"map4_ring_top":{"box":[-2.0,908.0,1082.0,1106.0],"size":[1084,198]},"map4_runway":{"box":[906.0,407.0,1022.0,545.0],"size":[116,138]}},"ring":{"bot_y":1686.0,"corner_r":33.5,"lane_w":43.0,"left_x":36.5,"right_x":1045.5,"top_y":970.0}},"nine":{"popup_panel":[110,110,110,110],"tut_bubble":[55,55,55,69],"tut_focus":[70,70,70,70]},"pages9":["sh_planes9"],"pagesFw":["sh_fw"],"pagesLobby":["sh_lobby"],"pagesT9":["sh_taxi9"],"pagesTut":["sh_npc"],"panel_cap":110,"road_w":[50.0,53.0],"shadow10":{"ap":[6,10,153],"f":{"shadow10_l_d":[161,221,80.0,109.5],"shadow10_l_dr":[227,232,114.5,127.5],"shadow10_l_r":[317,133,155.5,61.5],"shadow10_l_u":[144,217,72.0,105.5],"shadow10_l_ur":[216,217,119.3,113.3],"shadow10_m_d":[143,174,71.0,87.0],"shadow10_m_dr":[187,188,88.8,106.3],"shadow10_m_r":[256,140,126.5,65.5],"shadow10_m_u":[145,178,71.5,84.0],"shadow10_m_ur":[166,173,87.2,88.8],"shadow10_s_d":[115,126,56.5,62.0],"shadow10_s_dr":[134,141,60.0,79.0],"shadow10_s_r":[180,109,89.0,51.5],"shadow10_s_u":[115,129,57.0,60.0],"shadow10_s_ur":[125,133,66.5,67.5],"shadow10_t_d":[144,160,72.0,155.0],"shadow10_t_dr":[189,160,94.5,153.0],"shadow10_t_r":[235,142,116.5,134.0],"shadow10_t_u":[140,160,70.0,152.0],"shadow10_t_ur":[186,154,93.5,148.0]},"pages":["sh_shadow10"],"tx":[5,10,128]},"taxi9":{"cen":{"d":[-0.0,70.8],"dr":[-2.3,65.9],"r":[-4.2,65.7],"u":[0.1,72.4],"ur":[0.3,70.0]},"fx":{"bonk":["fx9_bonk_1","fx9_bonk_2","fx9_bonk_3","fx9_bonk_4"],"dust":["fx9_dust_1","fx9_dust_2","fx9_dust_3","fx9_dust_4"],"skid":["fx9_skid_1","fx9_skid_2"],"streak":["fx9_streak_1","fx9_streak_2","fx9_streak_3"]},"o":{"d":[136,149,0.5,-10.3,1.0,85.5,1.0,76.8,0.297,-90.0,145.0,[-31.4,18.9,0.5,-4.1,32.4,18.9],40],"dr":[175,147,-9.6,-1.9,4.5,89.0,4.5,75.2,0.475,-29.4,189.5,[-41.7,33.2,22.5,-2.8],64],"r":[219,126,5.6,4.0,0.0,98.0,0.0,90.8,0.482,0.0,215.0,[-40.8,18.3,52.0,18.3],65],"u":[134,149,0.5,43.7,1.0,79.0,1.0,73.0,0.267,90.0,145.0,[-27.2,29.9,28.2,29.9],36],"ur":[169,139,21.6,17.1,3.5,93.5,3.5,83.0,0.326,29.2,190.6,[-7.2,18.2,50.3,50.2],44]},"sq":{"d":[0.38,1.144,-0.0],"dr":[0.643,1.102,-28.3],"r":[1.0,0.92,-0.0],"u":[0.38,1.144,-0.0],"ur":[0.649,1.101,28.6]},"ss":[0.68,0.817,1.0],"va":{"d":101.4,"dr":122.4,"r":132.1,"u":101.2,"ur":118.4},"wheel":[0.4844,31],"xu":{"drf|d":0.165,"dr|r":0.097,"d|dr":0.165,"rf|drf":0.097,"r|ur":0.175,"urf|rf":0.175,"ur|u":0.176,"u|urf":0.178}},"track_size":[1060,278],"tub":{"taxi_l":[102.5,17],"taxi_m":[98.0,12],"taxi_s":[77.8,12]},"turn_cx":[103.1,956.2],"turn_r":62.0,"tut":{"bubble":{"body":[4,4,384,222],"pad":[40,28],"size":[388,240]},"bubble1":{"body":[4,4,624,273],"size":[631,293],"text":[51,61,579,203],"tip":[12,267]},"bubble2":{"body":[4,4,675,274],"size":[681,286],"text":[100,63,630,216],"tip":[4,150]},"focus":{"line":[14,13,285,269],"size":[298,283]},"hand":{"size":[162,192],"tip":[24.5,4]},"npc":{"f":{"npc_blink":[345,346,0.4905,0.0095],"npc_cheer":[345,346,0.4905,0.0095],"npc_explain":[345,346,0.4928,0.0095],"npc_idle":[344,345,0.4908,0.0066],"npc_point_d":[345,347,0.4916,0.0113],"npc_point_r":[346,348,0.5003,0.0108],"npc_point_u":[345,381,0.4916,0.0091],"npc_wave":[345,347,0.4905,0.0113]},"h":340.0},"ring":{"line":[14,15,273,276],"size":[285,291]},"ripple":{"line":[15,13,218,221],"size":[232,236]},"tail":{"size":[108,101],"tip":[34.1,87],"top":[53.5,4]},"tail_l":{"side":[100,48.5],"size":[104,108],"tip":[4,58.5]}}};
    // </ART-POS>

    GROUPS.play = GROUPS.play.concat(GEO.pages9 || [], GEO.pagesT9 || []);   // + sh_taxi9 (máy bay đường lăn 5 hướng, 13/11)
    if (GEO.map4) GROUPS.play = GROUPS.play.concat(GEO.map4.pages);           // + sh_map4 (bản đồ phương án C, 13/11 khuya)
    if (GEO.shadow10) GROUPS.play = GROUPS.play.concat(GEO.shadow10.pages);   // + sh_shadow10 (bóng đổ máy bay kẹo, vòng 10)
    GROUPS.home = GROUPS.home.concat(GEO.pagesT9 || []);                     // sảnh: máy bay bãi kẹt (taxi9) + bụi / sao bonk
    // sảnh B2a (16/11): máy bay cất cánh to + bóng / đèn / vệt gió (sh_lobby) + bóng đổ máy bay bãi kẹt (sh_shadow10, 1 MiB)
    GROUPS.home = GROUPS.home.concat(GEO.pagesLobby || [], GEO.shadow10 ? GEO.shadow10.pages : []);
    GROUPS.tut = GROUPS.tut.concat(GEO.pagesTut || []);                      // NPC hướng dẫn + bộ chỉ dẫn (vòng tut 15/11)
    GROUPS.fw = GROUPS.fw.concat(GEO.pagesFw || []);                         // pháo hoa popup thắng (vòng fx1511 16/11)

    // vị trí thêm (không có trong mockup): nút cheat của gói test, popup cheat
    var EXTRA = {
        cheat_play: ['btn_blue_blank', 82, 1878, 0.3, 'T'], cheat_home: ['btn_blue_blank', 100, 178, 0.32, 'T'],
        cheat_panel: ['popup_panel', 540, 810, 1, 'C', 860, 1000]
    };

    // chữ do code viết: [x tâm, y tâm, cỡ, neo (, khoảng dòng)] — cùng hệ toạ độ POS. Số đo fit_text.py (12/11); LEVEL / ví /
    // số đạo cụ đo lại 13/11 trên mockup v4 (tâm + cao MỰC = mockup, text_align.py --mock).
    var TEXT = {
        hud_level: [541.5, 43, 52, 'T'], hud_coin: [971.5, 64.2, 44, 'T'], hint: [540, 600, 40, 'T'], toast: [540, 1150, 46, 'T'],
        pill: [0, 0, 30, 'R'], badge: [1.4, -0.9, 49, 'R'], slot_more: [0, 0, 34, 'R'], lock: [0, 0, 34, 'R'],
        home_level: [652, 1343, 119, 'B'], home_coin: [836, 67.9, 44, 'T'],
        win_coins: [684, 906, 142, 'C'],
        rev_body: [543, 1006, 54, 'C'], rev_cost: [825, 1149, 98, 'C'],
        fail_body: [539, 1007, 82, 'C'],
        boost_count: [646.5, 622.5, 108, 'C'], boost_desc: [541, 1012, 76, 'C', 67],
        more_body: [541, 943, 56, 'C', 60.5], more_cost: [0, 0, 98, 'R']
    };

    // ------------------------------------------------------------------ nạp / nhả
    function exists(f) {
        try { if (cc.sys.isNative && typeof jsb !== 'undefined') return jsb.fileUtils.isFileExist(f); } catch (e) { /* web */ }
        return true;
    }

    function smooth(tex) {
        try {
            if (!tex) return;
            if (!tex.hasMipmaps || !tex.hasMipmaps()) tex.generateMipmap();
            tex.setTexParameters(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
        } catch (e) { /* web / harness */ }
    }

    function loadPage(name) {
        if (_pages[name]) return true;
        var pl = ART + name + '.plist', tx = ART + name + '.webp';
        if (!exists(pl)) { cc.log('SHArt: thieu ' + pl); return false; }
        try {
            // gỡ bản cũ cùng tên (phiên đã mở game trước khi CDN đổi atlas) — addSpriteFrames bỏ qua tên đã có
            cc.spriteFrameCache.removeSpriteFramesFromFile(pl);
            if (cc.textureCache.getTextureForKey(tx)) cc.textureCache.removeTextureForKey(tx);
            var tex = cc.textureCache.addImage(tx);
            smooth(tex);
            cc.spriteFrameCache.addSpriteFrames(pl, tx);
            _pages[name] = 1;
            _frames = {};
            return true;
        } catch (e) { cc.log('SHArt.page ' + name + ': ' + e); }
        return false;
    }

    function dropPage(name) {
        if (!_pages[name]) return;
        try {
            cc.spriteFrameCache.removeSpriteFramesFromFile(ART + name + '.plist');
            cc.textureCache.removeTextureForKey(ART + name + '.webp');
        } catch (e) { cc.log('SHArt.drop ' + name + ': ' + e); }
        delete _pages[name];
        _frames = {};
    }

    /** Nạp các trang của nhóm 'play' | 'home' | 'pop' (đã nạp thì thôi). */
    function need(group) {
        var g = GROUPS[group] || [];
        for (var i = 0; i < g.length; i++) loadPage(g[i]);
    }

    /** Nhả trang của nhóm (giữ trang nhóm khác cần: keep = ['play']). */
    function drop(group, keep) {
        var g = GROUPS[group] || [], hold = {}, i, j;
        for (i = 0; keep && i < keep.length; i++) for (j = 0; j < (GROUPS[keep[i]] || []).length; j++) hold[GROUPS[keep[i]][j]] = 1;
        for (i = 0; i < g.length; i++) if (!hold[g[i]]) dropPage(g[i]);
    }

    function preload() { need('play'); }

    /** Rời scene: nhả mọi trang + ảnh nền. */
    function unload() {
        for (var k in _pages) if (_pages.hasOwnProperty(k)) dropPage(k);
        try { for (var i = 0; i < IMAGES.length; i++) cc.textureCache.removeTextureForKey(ART + IMAGES[i]); } catch (e) { cc.log('SHArt.unload: ' + e); }
        _pages = {};
        _frames = {};
    }

    // ------------------------------------------------------------------ khung / sprite
    function frame(name) {
        var f = _frames[name];
        if (f === undefined) {
            f = cc.spriteFrameCache.getSpriteFrame(name + '.png') || null;
            if (!f && !_missing[name]) { _missing[name] = 1; cc.log('SHArt: thieu khung ' + name); }
            _frames[name] = f;
        }
        return f;
    }

    function has(name) {
        if (_frames[name]) return true;
        return !!cc.spriteFrameCache.getSpriteFrame(name + '.png');
    }

    /** Sprite của khung `name` (thiếu khung -> node rỗng, có log). node._sx / _sy = tỉ lệ đã đặt (nhún nhân lại). */
    function sprite(name, sc) {
        var f = frame(name), n = f ? new cc.Sprite(f) : new cc.Node();
        n._sx = n._sy = sc || 1;
        if (sc) n.setScale(sc);
        return n;
    }

    /** Sprite giữ h hàng DƯỚI CÙNG của khung `name` (mảnh lặp dọc cắt ngắn ở đầu trên) — khung không xoay. */
    function sliceBottom(name, h) {
        var f = frame(name);
        if (!f) return new cc.Node();
        if (f.isRotated && f.isRotated()) return new cc.Sprite(f);
        var r = f.getRect(), hh = Math.max(1, Math.min(r.height, h));
        return new cc.Sprite(f.getTexture(), cc.rect(r.x, r.y + r.height - hh, r.width, hh));
    }

    /** Sprite cắt cột [x, x + w) (px khung) của khung `name` — khung KHÔNG xoay trong atlas (xoay thì trả cả khung). */
    function slice(name, x, w) {
        var f = frame(name);
        if (!f) return new cc.Node();
        if (f.isRotated && f.isRotated()) return new cc.Sprite(f);
        var r = f.getRect();
        return new cc.Sprite(f.getTexture(), cc.rect(r.x + x, r.y, w, r.height));
    }

    /** Ảnh rời (nền 1080 x 1620) cắt hàng y0..y1 (gốc trên). */
    function strip(file, y0, y1) {
        return new cc.Sprite(ART + file, cc.rect(0, y0, 1080, Math.max(1, y1 - y0)));
    }

    /**
     * Khung 9-slice cỡ w x h, gốc ở tâm. Viền cap theo khung: GEO.nine[tên] = [trái, trên, phải, dưới] (popup_panel 110,
     * tut_bubble 58 / 75 dưới gồm bóng đổ, tut_focus 70); khung khác lấy GEO.panel_cap.
     */
    function nine(name, w, h) {
        var f = frame(name);
        if (!f) return new cc.Node();
        var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
        var r = f.getOriginalSize ? f.getOriginalSize() : f.getRect(), c0 = GEO.panel_cap || 110;
        var C = (GEO.nine && GEO.nine[name]) || [c0, c0, c0, c0];
        if (!S9) { var sp = new cc.Sprite(f); sp.setScale(w / r.width, h / r.height); return sp; }
        var n = new S9(f);
        n.setCapInsets(cc.rect(C[0], C[1], r.width - C[0] - C[2], r.height - C[1] - C[3]));
        n.setContentSize(cc.size(w, h));
        n._sx = n._sy = 1;
        return n;
    }

    /**
     * Đồng xu đơn: khung `coin` của sh_hud (Codex vẽ lại đúng đồng xu ô ví trên mockup, 12/11); thiếu khung (art cũ) thì cắt
     * ô đồng xu bên trái hud_coin_counter. n._k = hệ số để setScale(s * n._k) ra cùng cỡ đồng xu của ô ví (92 px).
     */
    function coin() {
        var f = frame('coin'), n;
        if (f) {
            n = new cc.Sprite(f);
            n._k = 92 / Math.max(1, f.getRect().width);
        } else {
            var fc = frame('hud_coin_counter');
            if (!fc) return new cc.Node();
            var r = fc.getRect(), C = GEO.coin_rect || [4, 3, 89, 89];
            n = new cc.Sprite(fc.getTexture(), cc.rect(r.x + C[0], r.y + C[1], C[2], C[3]));
            n._k = 1;
        }
        n._sx = n._sy = 1;
        return n;
    }

    /** Tên khung máy bay đường lăn: view 'taxi' (máy bay sân đỗ = 'apron9_<cỡ>_<hướng>_<màu>', SHBoard._view9). */
    function planeFrame(view, size, color) { return view + '_' + SIZES[size] + '_' + color; }

    /** Màu máy bay (manifest.plane_colors) -> [r, g, b]. */
    function color(name) {
        var h = (GEO.colors || {})[name];
        if (!h) return [200, 200, 200];
        var v = parseInt(h, 16);
        return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    }

    function colorNames() {
        var out = [];
        for (var k in GEO.colors) if (GEO.colors.hasOwnProperty(k)) out.push(k);
        return out;
    }

    // ------------------------------------------------------------------ vị trí
    /**
     * Vùng an toàn trên (tai thỏ / camera đục lỗ) theo đơn vị stage (rộng 1080), SH = cao CẢ màn theo stage - anh 26/11 "fix tai
     * thỏ cho cả jamplane". App target SDK 36: từ Android 15 cửa sổ bị ép tràn viền -> lỗ camera đè lên HUD trên cùng; Android
     * <= 14 cửa sổ fullscreen bị chừa vùng tai thỏ -> 0. Android >= 15 + màn dài (SH >= 2100 ~ từ 19,5:9) -> ước 4,2 % cao - 18
     * (1080 x 2400: 83). CẤM gọi jsb.reflection tới hàm Java APK chưa có (treo màn đen). SHArt._safeTop (harness) ép giá trị.
     * iOS dọc (08/12): Dynamic Island / tai thỏ lấy từ GameUtils.safeTopDesign() (đơn vị cc.winSize, portal cũ chưa có -> 0)
     * đổi sang stage: x SH / winSize.height (SH = winSize.height / K ở mọi chỗ gọi). Android giữ nguyên công thức cũ.
     */
    function safeTop(SH) {
        if (typeof SHArt !== 'undefined' && SHArt._safeTop !== undefined) return SHArt._safeTop;
        var ios = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (ios > 0) return Math.round(ios * SH / cc.winSize.height);
        if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_ANDROID) return 0;
        var av = parseInt(cc.sys.osVersion, 10) || 0;
        return av >= 15 && SH >= 2100 ? Math.round(SH * 0.042 - 18) : 0;
    }

    function setStageScale(k) {
        var vs = (cc.view && cc.view.getScaleX) ? cc.view.getScaleX() : 1;
        Q = Math.max(1, Math.min(3, k * vs));
    }

    /** Phần billboard cao thêm ở stage cao HH: 106 px khi HH >= 1920, máy thấp hơn co billboard trước (tối thiểu 0). */
    function grow(HH) {
        var g = GEO.grow || 106;
        return Math.max(0, Math.min(g, g - (1920 - HH)));
    }

    /**
     * Vòng cua rộng (13/11): khung track_loop cao hơn bản cũ -> mép dưới vòng lấn viền vàng sân đỗ vẽ sẵn trong bg_play.
     * Trả số px (khung mockup) đẩy dải nền từ C trở xuống + hộp sân đỗ xuống để giữ đúng khe cũ 17,5 px giữa đáy vòng và
     * mép trên viền sân đỗ (bản cũ: đáy vòng 742,5, viền 760). 0 với art cũ.
     */
    function loopGrow() {
        var T = POS.track, A = GEO.bg_play && GEO.bg_play.apron_rect_1080;
        if (!T || !A || !GEO.track_size) return 0;
        return Math.max(0, Math.round(T[2] + GEO.track_size[1] * T[3] * 0.5 + LOOP_CLEAR - A[1]));
    }
    var LOOP_CLEAR = 17.5;

    /** y XUỐNG (khung mockup 1080 x 1620 + neo) -> y cocos (lên) của stage cao HH. */
    function sy(y, anchor, HH) {
        if (anchor === 'B') return HH - (y + (HH - 1620));
        if (anchor === 'C') return HH - (y + (HH - 1620) * 0.5);
        if (anchor === 'G') return HH - (y + grow(HH));
        return HH - y;
    }

    /** y XUỐNG trên stage (khung + neo) — để tính hình học (SHSim dùng y xuống). */
    function yd(y, anchor, HH) { return HH - sy(y, anchor, HH); }

    function pos(key) { return POS[key] || EXTRA[key]; }

    /** Sprite theo POS[key] (khung + tỉ lệ + chỗ) vào parent; 9-slice thì dựng đúng cỡ. */
    function put(parent, key, z, HH) {
        var P = pos(key);
        if (!P) { cc.log('SHArt: thieu POS ' + key); return new cc.Node(); }
        var n = P[5] ? nine(P[0], P[5], P[6]) : sprite(P[0], P[3]);
        n.setPosition(P[1], sy(P[2], P[4], HH));
        parent.addChild(n, z || 0);
        return n;
    }

    /** Hộp chạm / cỡ hiện của POS[key] trên stage HH: {x, y (cocos), w, h, s}. */
    function at(key, HH) {
        var P = pos(key), f = P ? frame(P[0]) : null, r = f ? (f.getOriginalSize ? f.getOriginalSize() : f.getRect()) : null;
        var w = P && P[5] ? P[5] : (r ? r.width * P[3] : 0), h = P && P[5] ? P[6] : (r ? r.height * P[3] : 0);
        return { x: P ? P[1] : 0, y: P ? sy(P[2], P[4], HH) : 0, w: w, h: h, s: P ? P[3] : 1 };
    }

    /** Toạ độ POS[key] tương đối tâm POS[panel] (y lên) — đặt con trong popup. */
    function rel(key, panel) {
        var A = pos(key), B = pos(panel);
        return { x: A[1] - B[1], y: -(A[2] - B[2]) };
    }

    function relText(key, panel) {
        var A = TEXT[key], B = pos(panel);
        return { x: A[0] - B[1], y: -(A[1] - B[2]) };
    }

    // ------------------------------------------------------------------ chữ
    var OUTLINE_K = 0.06;          // bề dày viền navy / cỡ chữ (mockup: viền ~3 px ở chữ CONTINUE ~50 px, ~5 px ở +50 ~85 px)

    /** Chữ TTF: ccui.Text (Label kiểu TTF -> viền FreeType thật của font qua enableOutline), thiếu thì cc.LabelTTF. */
    function ttf(str, px) {
        if (typeof ccui !== 'undefined' && ccui.Text) return new ccui.Text(str, FONT, px);
        return new cc.LabelTTF(str, FONT, px);
    }

    /** Màu ruột chữ: setTextColor (không nhân vào màu viền như setColor của node) nếu có. */
    function textColor(l, c) {
        if (l.setTextColor) l.setTextColor(cc.color(c[0], c[1], c[2], 255));
        else l.setColor(cc.color(c[0], c[1], c[2]));
    }

    /** Viền của chính font (TTF outline, px theo cỡ đã nhân Q); bản JSB thiếu thì bỏ qua -> chữ trơn + bóng. */
    function outline(l, c, w) {
        try {
            if (l.enableOutline) l.enableOutline(cc.color(c[0], c[1], c[2], 255), w);
            else if (l.enableStroke) l.enableStroke(cc.color(c[0], c[1], c[2]), w);
        } catch (e) {}
    }

    /**
     * Nhãn Baloo 2 ExtraBold cỡ `size` (px stage), trắng VIỀN xanh navy (viền của font, dày OUTLINE_K x cỡ — chữ mockup) +
     * bóng navy lệch xuống. Dựng ở cỡ x Q rồi thu 1/Q (không setScale > 1 lên chữ), KHÔNG giãn ngang. o.color [r,g,b];
     * o.shadow false = bỏ bóng và viền (nhãn tối trên nền sáng, như số % trên viên trắng); o.outline true / false ép viền;
     * o.ax / o.ay neo. Trả node; node.setText(s), node.textW() = bề ngang px stage.
     */
    function label(str, size, o) {
        o = o || {};
        var c = o.color || [255, 255, 255], navy = o.shadowColor || [16, 32, 92];
        var ow = (o.outline === undefined ? o.shadow !== false : !!o.outline) ? Math.max(1, Math.round(size * Q * OUTLINE_K)) : 0;
        var node = new cc.Node();
        // nhãn = node bọc 2 chữ (bóng + chính): phải truyền độ mờ xuống, không thì popup bung / rút (fadeIn / fadeOut khung) để chữ
        // đậm lơ lửng trên bàn (máy 5555, v29 15/11: "Add 1 more slot ..." + "900" còn hiện khi khung RUNWAY FULL đã mờ)
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        function make() {
            var l = ttf(String(str), Math.round(size * Q));
            if (ow) outline(l, navy, ow);
            l.setScale(1 / Q);
            l.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
            if (o.align !== undefined) {
                if (l.setTextHorizontalAlignment) l.setTextHorizontalAlignment(o.align);
                else if (l.setHorizontalAlignment) l.setHorizontalAlignment(o.align);
            }
            return l;
        }
        var main = make();
        textColor(main, c);
        var back = null;
        if (o.shadow !== false) {
            back = make();
            textColor(back, navy);
            back.setPosition(0, -Math.max(2, size * 0.07));
            node.addChild(back, 0);
        }
        node.addChild(main, 1);
        node.setText = function (s) {
            main.setString(String(s));
            if (back) back.setString(String(s));
        };
        node.textW = function () { return main.getContentSize().width / Q; };
        node.setTextColor = function (col) { textColor(main, col); };
        return node;
    }

    /** Nhãn theo TEXT[key] trong parent (toạ độ stage HH). */
    function text(parent, key, str, z, HH, o) {
        var T = TEXT[key];
        var l = label(str, T[2], o);
        l.setPosition(T[0], sy(T[1], T[3], HH));
        parent.addChild(l, z || 0);
        return l;
    }

    /** Nhãn con trong popup (toạ độ tương đối tâm POS[panel]); nhiều dòng ('\n') thì mỗi dòng một nhãn, cách TEXT[key][4]. */
    function popText(box, key, panel, str, z, o) {
        var T = TEXT[key], r = relText(key, panel), parts = String(str).split('\n');
        if (parts.length === 1 || !T[4]) {
            var l = label(str, T[2], o);
            l.setPosition(r.x, r.y);
            box.addChild(l, z || 0);
            return l;
        }
        var g = new cc.Node();
        if (g.setCascadeOpacityEnabled) g.setCascadeOpacityEnabled(true);     // nhóm nhiều dòng cũng mờ theo khung popup
        for (var i = 0; i < parts.length; i++) {
            var li = label(parts[i], T[2], o);
            li.setPosition(0, -i * T[4]);
            g.addChild(li, 0);
        }
        g.setPosition(r.x, r.y);
        box.addChild(g, z || 0);
        return g;
    }

    return {
        ROOT: ROOT, ART: ART, FONT: FONT, POS: POS, GEO: GEO, TEXT: TEXT, EXTRA: EXTRA, GROUPS: GROUPS,
        preload: preload, need: need, drop: drop, unload: unload, frame: frame, has: has, sprite: sprite, slice: slice, sliceBottom: sliceBottom, strip: strip,
        nine: nine, coin: coin, planeFrame: planeFrame, color: color, colorNames: colorNames,
        put: put, at: at, pos: pos, rel: rel, sy: sy, yd: yd, grow: grow, loopGrow: loopGrow, label: label, text: text, popText: popText,
        setStageScale: setStageScale, safeTop: safeTop, Q: function () { return Q; }
    };
})();
