// FILE: src/jsGames/HopBox/HBArt.js
/**
 * Hình + chữ của Chick Carton. Art là ảnh WebP rời trong res/HopBox/art/<nhóm>/<tên>.webp, danh mục + cỡ + metadata ở
 * res/HopBox/art/art.json (đóng gói lại bằng tools/hopbox_ui/build_art.py từ kit Codex E:/workspace/scratch-mh/fluffydrop/kit).
 * Món chưa có trong danh mục (kit đang vẽ dần) -> trả node rỗng + log 1 lần, game vẫn chạy (không tự vẽ thay bằng code).
 *
 * Stage: rộng 1080 = bề ngang NHÌN THẤY (K = rộng thấy / 1080), cao HH tuỳ máy, y LÊN, gốc dưới-trái vùng thấy.
 * Chữ: font TTF của game (res/HopBox/fonts), dựng ở cỡ x Q rồi thu 1/Q (Q = K x cc.view scale, kẹp 1..3) — luật "chữ TTF mờ:
 * vẽ cỡ x Q", cấm setScale > 1 lên chữ.
 *
 * Màu lõi (HBTune.COLORS: white red yellow purple orange lightblue pink darkgreen blue brown) -> tên màu kit (KC).
 * Khay (hố) dựng autotile như kit/tools/tray_demo.py: mỗi ô 4 mảnh góc phần tư cắt từ atlas tray_<màu> (7 kiểu × 4 góc, lề
 * đùn pad px) + ngăn cup_<màu> mỗi ô (khung ngăn theo cup_rect: mép ngoài RIM, vách giữa DIV). Bàn dựng như board_demo.py.
 */
var HBArt = (function () {
    var ROOT = 'res/HopBox/';
    var KC = ['white', 'red', 'yellow', 'purple', 'orange', 'turquoise', 'pink', 'green', 'blue', 'brown'];
    // font đo từ mockup (tools/hopbox_ui/pick_font.py): chữ trắng viền tối = Baloo 2 ExtraBold, chữ trơn teal = Fredoka 700
    var FONT = ROOT + 'fonts/Fredoka-C700.ttf', FONT_T = ROOT + 'fonts/Baloo2-ExtraBold.ttf', FALLBACK = 'res/fonts/font_nunito.ttf';
    // căn chữ theo MỰC thật (bảng đo bằng fontTools, tools/hopbox_ui/font_metrics.json): cocos đặt hộp dòng = ascender -
    // descender (hhea, không lineGap) và bề ngang = tổng bước chữ, nên tâm hộp lệch tâm mực:
    //   capK = dời dọc / cỡ (y lên) để tâm chữ hoa (glyph 'H' thật, gồm phần tràn dưới chân) vào điểm đặt;
    //   l / r = lề trái / phải mực của ký tự ASCII 32..126 (/1000 em) -> dời ngang để tâm mực (ký tự đầu..cuối) vào điểm đặt
    var INK = {
        'Baloo2-ExtraBold.ttf': { capK: -0.0275, l: [0,53,25,30,44,29,36,25,42,3,20,30,-10,30,22,3,35,10,35,25,31,45,35,20,31,32,32,3,30,32,30,24,49,23,65,35,65,65,65,35,65,65,21,65,65,52,65,35,65,35,65,40,18,62,17,25,23,5,34,46,10,5,35,0,16,28,54,31,31,31,54,30,54,48,-7,54,57,52,52,31,52,31,52,40,54,52,20,23,25,20,34,24,65,27,18], r: [0,53,28,30,40,29,24,28,2,41,25,30,24,30,22,3,35,68,35,35,15,22,32,10,25,35,26,34,30,32,31,35,40,17,34,28,35,38,22,50,65,65,62,17,25,46,65,35,24,0,28,30,20,62,23,31,21,12,30,5,14,60,35,0,50,52,31,33,54,30,10,53,53,48,53,28,57,53,53,31,31,54,15,30,27,52,24,25,20,24,24,27,65,24,16] },
        'Fredoka-C700.ttf': { capK: -0.0125, l: [0,36,25,25,25,25,25,25,25,25,24,25,34,14,35,25,25,24,25,25,25,24,25,35,25,25,35,25,25,25,24,24,25,14,65,35,45,45,55,35,45,45,25,45,45,35,35,35,45,35,45,15,25,45,25,35,45,23,37,25,25,25,25,25,45,14,35,15,15,15,10,20,35,35,-82,40,35,35,35,20,35,15,35,20,10,25,13,14,14,25,15,25,25,25,25], r: [0,46,35,35,25,25,25,35,35,35,24,25,34,14,35,34,25,35,25,25,35,25,25,25,25,25,38,35,24,25,25,35,25,15,34,35,35,25,20,48,45,45,55,25,25,35,35,35,25,25,24,15,25,45,25,35,44,23,31,35,25,35,25,35,44,30,15,15,40,15,10,35,30,35,35,19,15,25,30,20,15,35,15,20,10,35,14,14,13,15,15,35,25,35,25] },
        'font_nunito.ttf': { capK: -0.0235, l: [0,38,45,47,29,29,51,45,97,52,25,47,38,54,38,-5,31,75,43,33,23,50,38,30,25,28,38,38,48,47,38,9,46,17,64,46,64,64,64,46,64,64,-15,64,64,66,64,46,64,46,64,43,-3,59,17,40,44,23,36,102,-5,8,64,11,98,30,52,29,29,29,1,29,52,42,-56,52,52,54,52,29,52,29,52,30,-11,49,18,21,47,16,33,27,69,8,63], r: [0,38,43,47,15,29,45,44,52,98,26,47,37,53,38,-5,31,14,32,45,5,27,28,30,25,38,38,37,38,47,48,5,45,15,40,34,45,43,14,59,64,64,63,38,14,66,65,45,22,45,50,26,-3,59,16,38,43,21,11,8,-5,103,64,11,100,49,29,12,51,25,-23,52,49,42,43,30,1,51,49,30,29,51,5,21,-2,52,15,21,44,15,13,8,69,27,63] }
    };
    // màu chữ đo trên mockup: viền chữ trắng (nâu HUD #340e02, xanh nút #033905, nâu thanh #491703), chữ trơn teal #074b3f
    // chữ trên nền kem: teal #17505d (kit 21/11, không dùng nâu đen)
    var BROWN = [52, 14, 2], TEAL = [23, 80, 93], GREEN_D = [3, 57, 5], WHITE = [255, 255, 255], BAR_EDGE = [73, 23, 3];
    // màu đĩa huy hiệu số khay (kit badge2, trung vị giữa đĩa) theo thứ tự KC
    var TRAY_RGB = [[243, 232, 211], [241, 61, 63], [253, 200, 11], [169, 93, 238], [253, 130, 14], [38, 214, 205],
                    [253, 99, 165], [142, 211, 37], [43, 125, 252], [188, 119, 63]];
    var Q = 1, _used = {}, _man = null, _miss = {};

    function manifest() {
        if (_man) return _man;
        var t = '';
        try {
            var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
            if (HBArt.readText) t = HBArt.readText(ROOT + 'art/art.json');
            else if (fu && (!fu.isFileExist || fu.isFileExist(ROOT + 'art/art.json'))) t = fu.getStringFromFile(ROOT + 'art/art.json');
        } catch (e) { t = ''; }
        try { _man = t ? JSON.parse(t) : null; } catch (e2) { _man = null; }
        if (!_man) _man = { groups: {} };
        if (!_man.groups) _man.groups = {};
        try {   // font game chưa có trong gói -> font chung của portal, không để JSB rơi về font hệ thống
            var fu2 = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
            if (fu2 && fu2.isFileExist && !fu2.isFileExist(FONT)) FONT = FALLBACK;
            if (fu2 && fu2.isFileExist && !fu2.isFileExist(FONT_T)) FONT_T = FONT;
        } catch (e3) { /* bỏ qua */ }
        return _man;
    }

    /**
     * Vùng an toàn trên (tai thỏ / camera đục lỗ) theo đơn vị sân khấu (rộng 1080) - anh 25/11 "đã tính trường hợp tai thỏ chưa".
     * App target SDK 36: từ Android 15 cửa sổ bị ép tràn viền (cutout DEFAULT = ALWAYS) -> lỗ camera đè lên HUD trên cùng; Android
     * <= 14: cửa sổ fullscreen bị chừa vùng tai thỏ (letterbox) -> 0. Android >= 15 + màn dài (HH >= 2100 ~ từ 19,5:9) -> ước
     * 4,2 % cao - 18 (vd 1080 x 2400: 83; mép HUD trên ~ 108, dưới đáy lỗ camera ~ 3-4,5 % cao).
     * CẤM gọi jsb.reflection tới hàm Java APK chưa có (đo 25/11 trên Rvc64: "Failed to find method id" rồi treo màn đen cả app).
     * HBArt._safeTop (harness) ép giá trị.
     * iOS dọc (08/12): Dynamic Island / tai thỏ lấy từ GameUtils.safeTopDesign() (đơn vị cc.winSize, đo từ mép trên vùng nhìn
     * thấy; portal cũ chưa có -> 0) đổi sang sân khấu: x HH / visibleSize.height (HH = visibleSize.height / K ở mọi chỗ gọi).
     * Android giữ nguyên công thức cũ.
     */
    function safeTop(HH) {
        if (typeof HBArt !== 'undefined' && HBArt._safeTop !== undefined) return HBArt._safeTop;
        var ios = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (ios > 0) {
            var vz = cc.director && cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
            return Math.round(ios * HH / vz.height);
        }
        if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_ANDROID) return 0;
        var av = parseInt(cc.sys.osVersion, 10) || 0;
        return av >= 15 && HH >= 2100 ? Math.round(HH * 0.042 - 18) : 0;
    }

    function setStageScale(k) {
        var vs = (cc.view && cc.view.getScaleX) ? cc.view.getScaleX() : 1;
        Q = Math.max(1, Math.min(3, k * vs));
    }

    /**
     * Tên logic UI (nhóm ui / fx / badge của lớp hiển thị) -> tên thật trong kit (nhóm hud / popup / lobby / booster / guide).
     * Kit Codex đặt tên theo thư mục của nó; bảng này cho code gọi một tên ổn định, kit đổi tên chỉ sửa ở đây.
     */
    var ALIAS = {
        'ui/btn_back': 'hud/btn_back', 'ui/btn_settings': 'hud/btn_settings', 'ui/btn_restart': 'hud/btn_restart',
        'ui/pill_level': 'hud/hud_level_pill', 'ui/pill_level_hard': 'hud/hud_level_pill_hard',
        'ui/pill_level_superhard': 'hud/hud_level_pill_superhard', 'ui/pill_coin': 'hud/hud_coin_pill',
        'ui/tab_hard': 'hud/hud_tab_hard_blank', 'ui/tab_superhard': 'hud/hud_tab_superhard_blank',
        'ui/shelf': 'booster/booster_shelf', 'ui/crate': 'booster/booster_crate', 'ui/slot': 'booster/booster_slot', 'ui/slot_on': 'booster/booster_slot_selected',
        'ui/ic_magnet': 'booster/booster_magnet', 'ui/ic_claw': 'booster/booster_claw', 'ui/ic_shrinker': 'booster/booster_shrinker',
        'ui/ic_lock': 'booster/booster_lock', 'ui/plaque': 'booster/booster_level_plate', 'ui/coin_small': 'booster/coin_small',
        'ui/panel': 'popup/popup_panel', 'ui/ribbon': 'popup/popup_ribbon', 'ui/btn_green': 'popup/btn_pill_green',
        'ui/btn_cream': 'popup/btn_pill_cream', 'ui/btn_orange': 'popup/btn_pill_orange', 'ui/btn_blue': 'popup/btn_pill_blue', 'ui/btn_close': 'popup/btn_close',
        'ui/btn_grey': 'lobby/btn_level_grey', 'ui/coin': 'popup/coin_big', 'ui/pill_reward': 'popup/reward_pill',
        'ui/bar_track': 'popup/progress_track', 'ui/bar_fill': 'lobby/event_fill', 'ui/chest': 'popup/chest_closed',
        'ui/chest_open': 'popup/chest_open', 'ui/glow': 'popup/glow_disc', 'ui/star': 'popup/sparkle_star',
        'ui/title_level_complete': 'popup/title_level_complete', 'ui/title_well_done': 'popup/title_well_done',
        'ui/title_item_unlocked': 'popup/title_item_unlocked', 'ui/title_help_me': 'popup/title_help_me',
        'ui/logo': 'lobby/logo_chick_carton', 'ui/fb_spin': 'lobby/btn_spin_windmill', 'ui/fb_login': 'lobby/btn_login_calendar',
        'ui/fb_gift': 'lobby/btn_gift', 'ui/fb_cup': 'lobby/btn_rank_trophy', 'ui/pill_streak': 'lobby/streak_pill_sun',
        'ui/btn_play': 'lobby/btn_level_green', 'ui/btn_play_hard': 'lobby/btn_level_red', 'ui/btn_play_super': 'lobby/btn_level_purple',
        'ui/elem_frame': 'lobby/element_badge', 'ui/el_arrow': 'element/icon_elem_arrow_tray|lobby/icon_arrow_tray', 'ui/el_elevator': 'lobby/icon_elevator',
        'ui/el_layer': 'element/icon_elem_layer_tray|lobby/icon_layer_tray',
        'ui/tag_small': 'lobby/tag_small', 'ui/timer_tag': 'lobby/timer_tag_blank',
        'ui/coin_lobby': 'lobby/coin_small_lobby', 'ui/dot_alert': 'lobby/dot_alert',
        // khung kem chung: toast / ô lịch / dòng quà dùng lại khung kem có viền gỗ của kit (9-slice)
        'ui/toast': 'lobby/tag_wide',
        // Login 7 (Farm Calendar) / Daily Gift (Morning Basket) / Daily Streak / tiêu đề chữ kit
        'ui/cal_cell': 'meta/login_card', 'ui/cal_cell7': 'meta/login_card_day7', 'ui/cal_on': 'meta/login_card_today',
        'ui/cal_done': 'meta/login_card_claimed', 'ui/cal_tag': 'meta/login_day_tag', 'ui/login_header': 'meta/login_header_board',
        'ui/login_basket': 'meta/login_booster_basket', 'ui/coin_stack': 'meta/coin_stack',
        'ui/gift_row': 'meta/gift_row', 'ui/gift_row_on': 'meta/gift_row_highlight', 'ui/gift_row_done': 'meta/gift_row_claimed',
        'ui/gift_header': 'meta/gift_header_basket', 'ui/gift_box': 'meta/gift_box_small', 'ui/gift_divider': 'meta/gift_divider',
        'ui/ic_lock_gold': 'meta/icon_lock_gold',
        'ui/sun_face': 'meta/streak_sun_mascot', 'ui/streak_day_on': 'meta/streak_day_done', 'ui/streak_day_off': 'meta/streak_day_empty',
        'ui/streak_day_today': 'meta/streak_day_today', 'ui/streak_gift': 'meta/streak_day_reward', 'ui/streak_bubble': 'meta/streak_bubble',
        'ui/streak_strip': 'meta/streak_strip',
        'ui/title_achievement': 'popup/title_achievement', 'ui/title_daily_gift': 'popup/title_daily_gift',
        'ui/title_daily_streak': 'popup/title_daily_streak', 'ui/title_login_rewards': 'popup/title_login_rewards',
        'ui/title_unlocked': 'popup/title_unlocked', 'ui/title_level_complete_2line': 'popup/title_level_complete_2line',
        'ui/title_no_timer': 'popup/title_no_timer', 'ui/title_how_to_play': 'popup/title_how_to_play',
        'fx/rays': 'popup/sunburst', 'fx/hand': 'guide/hand_point', 'fx/hand_press': 'guide/hand_press', 'fx/ring': 'fx/ring_glow',
        'fx/glow': 'popup/glow_disc', 'fx/poof': 'fx/smoke_puff', 'fx/tap_ring': 'guide/tap_ring', 'fx/star': 'popup/sparkle_star',
        'bg/bg_lobby': 'lobby/lobby_bg', 'bg/bg_game': 'lobby/lobby_bg', 'ui/cast': 'lobby/cast_picnic_group',
        'fx/zap': 'fx/zap_magnet_v',
        'ui/ach_daily': 'meta/achv_milestone', 'ui/ach_total': 'meta/achv_milestone', 'ui/ach_rescued': 'meta/achv_chick_saver',
        'ui/ach_days': 'meta/achv_sunny_day', 'ui/ach_hard': 'meta/achv_tough_level', 'ui/ach_speed': 'meta/achv_speed',
        'fx/ach_rays': 'meta/achv_rays',
        'ui/bubble': 'guide/bubble_tail_top', 'ui/bubble_bl': 'guide/bubble_tail_bl', 'ui/arrow_bounce': 'guide/arrow_bounce'
    };
    /**
     * THEME: bộ hình bàn / nền / HUD đổi theo chế độ chơi, CÙNG tên frame, khác thư mục nhóm. Tra theme trước, thiếu thì rơi
     * về nhóm gốc. main = A1 (trang trại ban ngày). journey = A3 (đêm đèn lồng, đợt Journey): build_art đóng gói kit A3 vào
     * nhóm "j_board" / "j_bg" / "j_hud" / "j_booster" (+ "board_j" trong art.json cho bảng mảnh bàn) — KHÔNG sửa code dựng bàn.
     */
    var THEMES = {
        main: {},
        // Journey "Lantern Trail" A3 (kit journey_a3 / board_a3 / booster_a3, pack_more.py): nút HUD sơn mài (jl), nền đêm hội (jbg),
        // bàn + kệ A3; tên ảnh giống bản A1 nên HBBoard dựng chung, chỉ đổi nhóm
        journey: { board: 'board_a3', boardv: 'boardv_a3', bg: 'jbg', hud: 'jl', booster: 'booster_a3', boardMeta: 'board_a3' }
    };
    var _theme = THEMES.main, _themeName = 'main';
    function setTheme(name) { _theme = THEMES[name] || THEMES.main; _themeName = THEMES[name] ? name : 'main'; }
    function theme() { return _themeName; }
    function themed(m, g, n) {
        var tg = _theme[g], gr = tg ? m.groups[tg] : null;
        return gr && gr[n] ? gr[n] : null;
    }
    function info(g, n) {
        var m = manifest(), gr = m.groups[g], t = themed(m, g, n);
        if (t) return t;
        if (gr && gr[n]) return gr[n];
        var a = ALIAS[g + '/' + n], i;
        if (!a && g === 'badge' && n.indexOf('badge_') === 0) a = 'badge/' + n.substring(6);
        if (!a) return null;
        a = String(a).split('|');                   // nhiều tên thay thế: lấy tên đầu tiên có trong kit
        for (i = 0; i < a.length; i++) {
            var sl = a[i].indexOf('/'), g2 = a[i].substring(0, sl), n2 = a[i].substring(sl + 1);
            t = themed(m, g2, n2);
            if (t) return t;
            gr = m.groups[g2];
            if (gr && gr[n2]) return gr[n2];
        }
        return null;
    }
    function has(g, n) { return !!info(g, n); }
    function path(g, n) {
        var it = info(g, n);
        if (!it) {
            if (!_miss[g + '/' + n]) { _miss[g + '/' + n] = 1; cc.log('HBArt: thieu ' + g + '/' + n); }
            return null;
        }
        var p = ROOT + (it.a || it.f);
        _used[p] = 1;
        return p;
    }
    /** Hình chữ nhật (px tấm) của vùng (x, y, w, h) trong ảnh món: món nằm trong atlas (it.r) thì cộng gốc ô. */
    function rectOf(g, n, x, y, w, h) {
        var it = info(g, n), r = it && it.r;
        return r ? cc.rect(r[0] + x, r[1] + y, w, h) : cc.rect(x, y, w, h);
    }

    /** Sprite nhóm g tên n; sc tỉ lệ. Thiếu art -> cc.Node rỗng (cỡ 0). node._sx/_sy = tỉ lệ gốc (nhún nhân lại). */
    function sprite(g, n, sc) {
        var p = path(g, n), s, it = p ? info(g, n) : null;
        if (!p) { s = new cc.Node(); s._missing = true; }
        else if (it.r) {
            s = new cc.Sprite(p, cc.rect(it.r[0], it.r[1], it.r[2], it.r[3]));
            s._ap = p;
            if (animMeta(g)) { s._ag = g; s._an = n; }          // khung anim: frameTo đổi khung được cả khi dựng bằng spriteW
        }
        else s = new cc.Sprite(p);
        s._sx = s._sy = sc || 1;
        if (sc) s.setScale(sc);
        return s;
    }
    /**
     * Khung CON [x0, x1) x [y0, y1) px ảnh (g, n) (ảnh rời hoặc trong tấm atlas): tách ảnh chữ kit thành nhiều dòng theo khe từ
     * (art.json gaps) mà không vẽ lại chữ. _sx = _sy = 1.
     */
    function part(g, n, x0, y0, x1, y1) {
        var p = path(g, n), it = p ? info(g, n) : null, s;
        if (!p) { s = new cc.Node(); s._missing = true; return s; }
        var ox = it.r ? it.r[0] : 0, oy = it.r ? it.r[1] : 0;
        s = new cc.Sprite(p, cc.rect(ox + x0, oy + y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)));
        s._ap = p;
        s._sx = s._sy = 1;
        return s;
    }
    /** Sprite rộng w (giữ tỉ lệ). */
    function spriteW(g, n, w) {
        var it = info(g, n), s = sprite(g, n);
        if (it && w) { var k = w / Math.max(1, it.w); s._sx = s._sy = k; s.setScale(k); }
        return s;
    }
    /** Sprite cao h (giữ tỉ lệ). */
    function spriteH(g, n, h) {
        var it = info(g, n), s = sprite(g, n);
        if (it && h) { var k = h / Math.max(1, it.h); s._sx = s._sy = k; s.setScale(k); }
        return s;
    }
    function ui(n, w) { return spriteW('ui', n, w); }
    /** Sprite có HỘP ALPHA rộng aw (giữ tỉ lệ; aw <= 0 thì theo cao alpha ah) - khớp hộp đo mockup không tính lề trong suốt kit. */
    function spriteA(g, n, aw, ah) {
        var it = info(g, n), b = it && it.bbox, s = sprite(g, n);
        if (!it) return s;
        var k = aw > 0 ? aw / Math.max(1, b ? b[2] - b[0] : it.w) : ah / Math.max(1, b ? b[3] - b[1] : it.h);
        s._sx = s._sy = k; s.setScale(k);
        return s;
    }
    /**
     * Thanh ngang NHIỀU ĐOẠN giãn riêng (9-slice ngang từng đoạn, không giãn dọc): segs = [{x0, x1, w, l, r}] - đoạn ảnh px ĐÃ
     * ĐÓNG GÓI [x0, x1), rộng hiển thị w, lề không giãn l / r (px ảnh); k = tỉ lệ dọc (px hiển thị / px ảnh). Dùng khi mockup kéo
     * ô chữ và rãnh khác tỉ lệ kit (thanh giờ Journey: ô giờ rộng hơn, rãnh dài hơn). Gốc node = tâm cả thanh (hộp ẢNH).
     * node._segX[i] = mép trái đoạn i so với mép trái thanh (px hiển thị); node._cw / _ch = cỡ hiển thị.
     */
    function nineSeg(g, n, segs, k) {
        var it = info(g, n), p = path(g, n), node = new cc.Node(), x = 0, i, tot = 0;
        node._segX = []; node._sx = node._sy = 1;
        if (!it || !p) { node._missing = true; return node; }
        for (i = 0; i < segs.length; i++) tot += segs[i].w;
        var H = it.h, r0 = it.r || [0, 0, it.w, it.h];
        for (i = 0; i < segs.length; i++) {
            var sg = segs[i], sw = sg.x1 - sg.x0, rc = cc.rect(r0[0] + sg.x0, r0[1], sw, H), sp;
            if (typeof ccui !== 'undefined' && ccui.Scale9Sprite) {
                sp = new ccui.Scale9Sprite(p, rc);
                sp.setCapInsets(cc.rect(sg.l, 0, Math.max(1, sw - sg.l - sg.r), H));
                // anh 25/11 (soi thanh giờ Journey): làm tròn bề ngang + mép ảnh lọc tuyến tính -> khe 1 px lộ nền giữa 2 đoạn ->
                // đoạn không phải cuối dài thêm 1,5 px nguồn chồng lên đoạn sau (đoạn sau vẽ đè, z cao hơn)
                var ex = i < segs.length - 1 ? 1.5 : 0;
                sp.setContentSize(cc.size(Math.max(sg.l + sg.r + 1, Math.ceil(sg.w / k + ex)), H));
                sp.setScale(k);
            } else {
                sp = new cc.Sprite(p, rc);
                sp.setScale((sg.w + (i < segs.length - 1 ? 1.5 * k : 0)) / sw, k);
            }
            sp.setAnchorPoint(0, 0.5);
            sp.setPosition(x - tot / 2, 0);
            node.addChild(sp, i);
            node._segX.push(x);
            x += sg.w;
        }
        node._cw = tot; node._ch = H * k;
        return node;
    }

    // ------------------------------------------------------------------ khung anim (tools/hopbox_ui/pack_more.py)
    /** art.json["anim"][g] = {scale (đích/nguồn), crop [x0,y0,x1,y1] px nguồn, foot px nguồn, anchor cocos, canvas px đích}. */
    function animMeta(g) { var m = manifest().anim; return (m && m[g]) || null; }
    /**
     * Sprite khung anim nhóm g (chick / hen / fox / duck) tên n: neo CHÂN (anchor art.json), cỡ theo px NGUỒN kit (ks = px hiển
     * thị / px nguồn, gà: C * 0,92 / 296 như khung cũ). Mọi khung cùng hộp cắt -> frameTo đổi khung không trượt.
     */
    function actor(g, n, ks) {
        var m = animMeta(g), s = sprite(g, n), k = m ? ks / m.scale : ks;
        s._sx = s._sy = k;
        s.setScale(k);
        if (m && s.setAnchorPoint && !s._missing) s.setAnchorPoint(m.anchor[0], m.anchor[1]);
        s._ag = g; s._an = n; s._ks = ks;
        return s;
    }
    /** Đổi khung (cùng nhóm) - setTexture khi khác tấm + setTextureRect. Thiếu khung thì giữ nguyên. */
    function frameTo(s, n) {
        if (s && s._ag === 'duck') n = duckName(n);
        if (!s || !s._ag || s._an === n || s._missing || !s.setTextureRect) return s;
        var it = info(s._ag, n);
        if (!it || !it.r) return s;
        var p = ROOT + it.a;
        if (s._ap !== p) { s.setTexture(p); s._ap = p; _used[p] = 1; }
        s.setTextureRect(cc.rect(it.r[0], it.r[1], it.r[2], it.r[3]));
        s._an = n;
        return s;
    }
    function hasFrame(g, n) { return !!info(g, n); }
    /** Tâm hộp alpha của sprite (theo khung đang hiện) so với điểm neo, px CHA (y lên). */
    function bboxOff(s, g, n) {
        if ((g || s._ag) === 'duck') { g = 'duck'; n = duckName(n || s._an); }
        var it = info(g || s._ag, n || s._an), b = it && it.bbox, ap = s.getAnchorPoint ? s.getAnchorPoint() : { x: 0.5, y: 0.5 };
        if (!b) return { x: 0, y: 0, w: 0, h: 0 };
        var sx = s._sx || 1, sy = s._sy || 1;
        return { x: ((b[0] + b[2]) / 2 - ap.x * it.w) * sx, y: (it.h - (b[1] + b[3]) / 2 - ap.y * it.h) * sy,
                 w: (b[2] - b[0]) * sx, h: (b[3] - b[1]) * sy };
    }
    /** Đặt sprite sao cho TÂM HỘP ALPHA ở (x, y) (khớp hộp mockup, không phụ thuộc lề canvas). */
    function atBBox(s, x, y, g, n) { var o = bboxOff(s, g, n); s.setPosition(x - o.x, y - o.y); return s; }
    /** Hộp alpha khung (g, n) theo px NGUỒN kit (canvas nguồn, gốc trên-trái). */
    function bboxSrc(g, n) {
        var it = info(g, n), m = animMeta(g), b = it && it.bbox;
        if (!b) return null;
        if (!m) return b.slice(0);
        var kx = (m.crop[2] - m.crop[0]) / it.w, ky = (m.crop[3] - m.crop[1]) / it.h;
        return [m.crop[0] + b[0] * kx, m.crop[1] + b[1] * ky, m.crop[0] + b[2] * kx, m.crop[1] + b[3] * ky];
    }
    /** Đổi toạ độ px NGUỒN kit (canvas nguồn) -> px nội bộ sprite (gốc dưới-trái content, y lên) để gắn con. */
    function srcToLocal(g, n, x, y) {
        var it = info(g, n), m = animMeta(g);
        if (!it || !m) return cc.p(x, y);
        var kx = it.w / (m.crop[2] - m.crop[0]), ky = it.h / (m.crop[3] - m.crop[1]);
        return cc.p((x - m.crop[0]) * kx, it.h - (y - m.crop[1]) * ky);
    }
    /** Gà con khung anim: ks = px hiển thị / px nguồn kit. */
    function chickA(color, state, ks) {
        if (_duck >= 0 && color === _duck && animMeta('duck')) return actor('duck', duckName(state || 'stand'), ks * DUCK_K);
        return actor('chick', kc(color) + '_' + (state || 'stand'), ks);
    }
    // ---- Duckling Derby: bé màu derbyColor hoá VỊT CON (kit event/anim/derby_duckling_*, 8 khung). Bảng đặt lúc dựng màn
    // (setDuck(màu) / setDuck(-1)); chickA / frameTo / bboxOff tự đổi tên khung gà -> khung vịt (gà 'seat' = vịt 'sit' ...).
    // Vịt kit vẽ to hơn gà 1,5 lần theo px nguồn (thân 415 / 277 px) -> DUCK_K giữ cùng cỡ thân trên bàn.
    var _duck = -1, DUCK_K = 277 / 415;
    var DUCK_F = { seat: 'sit', seat_flap: 'sit_flap', doze: 'blink', tilt: 'stand', surprise: 'stand', wave: 'happy', cheer: 'happy' };
    function setDuck(c) { _duck = c === undefined || c === null ? -1 : c; }
    function isDuck(c) { return _duck >= 0 && c === _duck && !!animMeta('duck'); }
    /** Tên khung gà ('duck_seat' / 'seat' ...) -> tên khung vịt có thật (thiếu thì 'stand'). */
    function duckName(n) {
        var f = n && n.indexOf('duck_') === 0 ? n.substr(5) : n;
        f = DUCK_F[f] || f;
        return info('duck', f) ? f : 'stand';
    }
    /** Khoá tên khung của bé màu c: 'duck' khi bé hoá vịt, không thì màu kit ('yellow' ...). Tên khung = khoá + '_' + trạng thái. */
    function ckc(c) { return isDuck(c) ? 'duck' : kc(c); }
    /**
     * Tâm MẶT NỀN của ảnh (g, n) đã dựng thành `node` (spriteW / band / nine) so với tâm node, px hiển thị, y lên: mặt phẳng
     * phía trên gờ dưới / bóng đổ / đuôi ruy băng (it.face = [x0, y0, x1, y1) px ảnh, tools/hopbox_ui/pack_atlas.py đo bằng
     * loang màu từ giữa). Chữ đặt ở tâm này (luật "chữ giữa mặt nền, không theo tâm khung ảnh"). Không có số đo -> tâm ảnh.
     */
    function faceOff(g, n, node) {
        var it = info(g, n), f = it && it.face, W, H;
        if (!f || !node) return { x: 0, y: 0, w: 0, h: 0 };
        W = it.w; H = it.h;
        if (node._nineK) {
            var k = node._nineK, l = f[0] * k, r = (W - f[2]) * k, t = f[1] * k, b = (H - f[3]) * k;
            return { x: (l - r) / 2, y: (b - t) / 2, w: node._cw - l - r, h: node._ch - t - b };
        }
        var sx = node._sx || 1, sy = node._sy || 1;
        return { x: ((f[0] + f[2]) / 2 - W / 2) * sx, y: (H / 2 - (f[1] + f[3]) / 2) * sy, w: (f[2] - f[0]) * sx, h: (f[3] - f[1]) * sy };
    }
    /** Đặt nhãn `lb` vào giữa mặt nền của ảnh (g, n) `bg` (cùng cha, bg neo giữa); dx / dy dời thêm (px hiển thị). */
    /**
     * Chữ tiêu đề Codex vẽ CHỈ CHỮ uốn theo mặt ruy băng kit dùng chung (anh chốt 23/11; nhóm ảnh 'ttext' từ kit/title_text, số đo
     * kit/title_text/title_text.json gộp vào art.json lúc đóng gói: tdx, tdy = tâm chữ lệch tâm ẢNH ruy băng (px ảnh ruy băng
     * nguồn, y xuống), tk = px ảnh chữ / px ảnh ruy băng, rib = ruy băng vẽ theo). Sprite chữ đặt lên ruy băng `rib` (ảnh g0/n0,
     * cùng cha, neo giữa, đã đặt chỗ + tỉ lệ): tâm = tâm ruy băng + (tdx, -tdy) x tỉ lệ ruy băng, cỡ = tỉ lệ ruy băng / tk - KHÔNG
     * co giãn ruy băng theo chữ.
     * Trả: sprite (chưa gắn) | false = bộ chữ đã đóng gói mà thiếu khoá này (để TRỐNG, đã log "thieu ttext/<khoá>"; không chữ TTF
     * thay) | null = chưa đóng gói bộ chữ (bản cũ: chữ rời như trước).
     */
    /**
     * Thanh tiến độ 3 LỚP (anh 24/11: thanh piggy / trang thắng "ghép lệch, lõi bên trong cũng có viền nên thành 2 viền"; luật
     * progress-bar-mat-cat-thang): rãnh gỗ (z 0) < ruột xanh cc.ProgressTimer TYPE_BAR mặt cắt thẳng (z 1) < viền RỖNG đè (z 2).
     * Ảnh kit/bar3/<u>_{rim,groove,fill} (gen/mk_bar_hb.py, x2 khổ hiển thị). BAR3[u]: viền w x h (px hiển thị khung 1080), tâm
     * rãnh lệch tâm viền (gx, gy y lên), rãnh / ruột gw x gh. Trả node (gốc = tâm viền) có ._pt (ProgressTimer, %), hoặc null
     * nếu chưa đóng gói nhóm bar3 (bản cũ dùng rãnh + ruột 9-slice).
     */
    // win: rãnh khớp RÃNH mockup m_win (đo điểm ảnh pix_blocks bar.groove 161..728 x 1227..1304) - 24/11
    var BAR3 = { win: { w: 618, h: 114.6, gx: 0, gy: -0.5, gw: 574, gh: 75.5 },
        pig: { w: 860, h: 92, gx: 0, gy: -0.25, gw: 825, gh: 60.5 } };
    function bar3(u, pct) {
        var d = BAR3[u];
        if (!d || !has('bar3', u + '_rim') || !has('bar3', u + '_fill') || !has('bar3', u + '_groove')) return null;
        var nd = new cc.Node(), gr = spriteW('bar3', u + '_groove', d.gw);
        gr.setPosition(d.gx, d.gy);
        nd.addChild(gr, 0);
        var fi = info('bar3', u + '_fill'), pt = new cc.ProgressTimer(sprite('bar3', u + '_fill'));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScale(d.gw / Math.max(1, fi.w));
        pt.setPosition(d.gx, d.gy);
        pt.setPercentage(Math.max(0, Math.min(100, (pct || 0) * 100)));
        nd.addChild(pt, 1);
        nd.addChild(spriteW('bar3', u + '_rim', d.w), 2);
        nd._pt = pt; nd._d = d;
        return nd;
    }
    function ribbonText(key, rib, g0, n0) {
        var m = manifest();
        if (!(m && m.groups && m.groups.ttext)) return null;
        var t = info('ttext', key), a = info(g0, n0);
        if (!t || !t.tk || !a || !rib) { if (!t) path('ttext', key); else cc.log('HBArt: thieu so dat chu ttext/' + key); return false; }
        var S = (rib._sx || rib.getScaleX()) * (a.s || 1);           // px hiển thị / px ảnh ruy băng NGUỒN (kit)
        var sp = spriteW('ttext', key, t.w / (t.s || 1) * S / (t.tk || 1));
        sp.setPosition(rib.getPositionX() + (t.tdx || 0) * S, rib.getPositionY() - (t.tdy || 0) * S);
        return sp;
    }
    function onFace(lb, g, n, bg, dx, dy) {
        var f = faceOff(g, n, bg);
        lb.setPosition(bg.getPositionX() + f.x + (dx || 0), bg.getPositionY() + f.y + (dy || 0));
        return lb;
    }
    /** Kéo giãn đúng w x h. */
    function band(g, n, w, h) {
        var it = info(g, n), s = sprite(g, n);
        if (it) { s._sx = w / Math.max(1, it.w); s._sy = h / Math.max(1, it.h); s.setScale(s._sx, s._sy); }
        return s;
    }
    /**
     * 9-slice từ một ảnh, cỡ w x h gốc ở tâm; cap = lề không giãn (px ảnh). Không thu lòng nhỏ hơn ảnh gốc (bẫy "Scale9 thu
     * gọn loang trên GPU"): khung nhỏ hơn ảnh thì co cả node. Thiếu Scale9Sprite thì kéo giãn thường.
     */
    /** 9-slice cỡ w x h (px hiển thị). kfix: tỉ lệ góc ép theo số đo mockup (mặc định co <= 1 cho vừa). */
    function nine(g, n, w, h, cap, kfix) {
        var p = path(g, n);
        if (!p) { var e = new cc.Node(); e._missing = true; e._sx = e._sy = 1; return e; }
        if (typeof ccui === 'undefined' || !ccui.Scale9Sprite) return band(g, n, w, h);
        var it = info(g, n), s9 = it.r ? new ccui.Scale9Sprite(p, cc.rect(it.r[0], it.r[1], it.r[2], it.r[3])) : new ccui.Scale9Sprite(p);
        var s = s9.getContentSize();
        if (!(s.width > 0) || !(s.height > 0)) return band(g, n, w, h);
        var nn = it.nine;                           // lề 9-slice của kit (nine.json [trên, phải, dưới, trái], px ảnh đã đóng gói)
        var ins;
        if (nn && nn.length === 4 && nn[3] + nn[1] < s.width && nn[0] + nn[2] < s.height) {
            ins = [nn[3], nn[0], nn[1], nn[2]];
        } else {
            cap = Math.min(cap || 60, s.width * 0.45, s.height * 0.45);
            ins = [cap, cap, cap, cap];
        }
        s9.setCapInsets(cc.rect(ins[0], ins[1], Math.max(1, s.width - ins[0] - ins[2]), Math.max(1, s.height - ins[1] - ins[3])));
        s9._ins = ins;                                  // [trái, trên, phải, dưới] px ảnh (vệt sáng HBAnim.shine cắt theo)
        var k = kfix > 0 ? kfix : Math.min(1, w / s.width, h / s.height);
        s9.setContentSize(cc.size(Math.round(w / k), Math.round(h / k)));
        s9.setAnchorPoint(cc.p(0.5, 0.5));
        s9.setScale(k);
        s9._sx = s9._sy = k;
        s9._nineK = k; s9._cw = w; s9._ch = h;
        return s9;
    }

    /**
     * 9-slice khớp HỘP ALPHA đo trên mockup (tools/hopbox_ui/mock_layout.json: box rộng bw x cao bh, tỉ lệ góc s = cỡ ảnh kit
     * mà mockup vẽ). Lề trong suốt của ảnh (bbox art.json) nằm trong góc nên tính bù. node._ao = tâm hộp alpha so với tâm
     * node (px hiển thị, y lên): đặt node tại (tâm hộp mockup - _ao).
     */
    function nineBox(g, n, bw, bh, s, cap) {
        var it = info(g, n);
        if (!it) return nine(g, n, bw, bh, cap);
        var W = it.w, H = it.h, b = it.bbox || [0, 0, W, H];
        var nd = nine(g, n, (bw / s + (W - (b[2] - b[0]))) * s, (bh / s + (H - (b[3] - b[1]))) * s, cap, s);
        nd._ao = { x: s * (b[0] + b[2] - W) / 2, y: -s * (b[1] + b[3] - H) / 2 };
        return nd;
    }
    /** Đặt node (nineBox) sao cho tâm hộp alpha vào (x, y). */
    function atBox(nd, x, y) { var a = nd._ao || { x: 0, y: 0 }; nd.setPosition(x - a.x, y - a.y); return nd; }

    // viên có HÌNH NƯỚNG SẴN LIỀN mép trái mặt (xu viên tiền, mặt trời + đồi viên streak): cột ảnh đầu tiên của PHẦN MẶT CÒN LẠI
    // (rãnh tối / mặt xanh trọn), đo 23/11 trên ảnh đã đóng gói (viên xu: rãnh tối x 179..479, y 52..143 / 196; viên streak: cột
    // xanh trọn đầu tiên 189 / 449). Chữ giữa [cột này .. mép phải mặt] (rà viên icon + chữ TEST_MAY_V6)
    var FACE_LEFT = { 'hud/hud_coin_pill': [179, 52, 479, 143], 'lobby/streak_pill_sun': [189] };
    /**
     * Tâm PHẦN MẶT CÒN LẠI (sau hình nướng liền mép trái) của nền 9-slice `bg` (nineBox của ảnh (g, n), cùng cha với nhãn): trả
     * {x, y} toạ độ cha; dọc = tâm hộp FACE_LEFT (nếu có y) hoặc tâm mặt art.json. null nếu ảnh không có số đo.
     */
    function faceRest(bg, g, n) {
        var it = info(g, n), fl = FACE_LEFT[g + '/' + n] || FACE_LEFT[String(ALIAS[g + '/' + n] || '').split('|')[0]];
        if (!it || !it.face || !fl || !bg || !bg._nineK) return null;
        var sk = bg._nineK, W = it.w, H = it.h, cwI = bg._cw / sk, chI = bg._ch / sk, nn = it.nine || [0, 0, 0, 0];
        var sL = nn[3], sR = nn[1], sT = nn[0], sB = nn[2];
        var mx = function (x) { return x <= sL ? x : (x >= W - sR ? cwI - (W - x) : sL + (x - sL) * (cwI - sL - sR) / Math.max(1, W - sL - sR)); };
        var my = function (y) { return y <= sT ? y : (y >= H - sB ? chI - (H - y) : sT + (y - sT) * (chI - sT - sB) / Math.max(1, H - sT - sB)); };
        var x0 = mx(fl[0]), x1 = mx(fl.length > 2 ? fl[2] : it.face[2]);
        var y0 = my(fl.length > 2 ? fl[1] : it.face[1]), y1 = my(fl.length > 2 ? fl[3] : it.face[3]);
        return { x: bg.getPositionX() + ((x0 + x1) / 2 - cwI / 2) * sk, y: bg.getPositionY() + (chI / 2 - (y0 + y1) / 2) * sk };
    }

    // viên giờ TRỐNG + đồng hồ RỜI (kit đợt 7, CAN_THEM X): kiểu -> [nhóm, tên viên, tên đồng hồ (nhóm hud), dời chữ dọc / cao
    // viên (y lên)]. Dời chữ: chữ hoa đặt ở tâm mặt art.json lệch tâm mặt LOANG đo trên ảnh dựng (do_lech), lệch đổi theo khổ:
    // viên kem 1080 x 1920 chữ thấp 1,2-1,5 px, 1536 x 2048 cao 0,2-0,7 px -> lên 1 / 3 px (cân 2 khổ, |lệch| <= 1,2); viên chàm
    // chữ cao 1,6-1,9 px -> xuống 1,2 % cao viên (đo 23/11)
    var CLOCK_PILL = {
        lobby: ['lobby', 'timer_tag_blank', 'icon_clock', 1 / 210],            // viên kem viền cam: Corn Craze, Derby
        jlobby: ['lobby', 'timer_tag_clock_blank', 'icon_clock_teal', 0],      // viên kem viền gỗ: góc nút JOURNEY sảnh
        jl: ['jl', 'timer_tag_blank', 'icon_clock_gold', -0.012]                // viên chàm viền vàng: bản đồ / giới thiệu Journey
    };
    /**
     * Viên giờ (TEST_MAY_V6 #2 / #3, v8): viên trống 9-slice NGANG đúng hộp alpha mockup (w x h, tâm (x, y)), CỤM đồng hồ rời +
     * chữ GIỮA MẶT viên (ngang: [mép trái cụm .. mép phải cụm] giữa mặt; dọc: chữ hoa và tâm đồng hồ ở tâm mặt).
     * o: { cap (cao chữ hoa), clock (cao hộp alpha đồng hồ, mặc định 0,7 h), gap (khe đồng hồ - chữ, mặc định 0,7 cap),
     *      lo (tuỳ chọn HBArt.label), mk, z }. Chữ dài hơn 90 % mặt (trừ đồng hồ + khe) thì thu.
     * Thêm nền / đồng hồ / chữ vào parent (z, z + 1, z + 1). Trả { bg, clock, lb, layout() }; lb.setText(s) canh lại cụm.
     */
    function clockPill(parent, kind, x, y, w, h, str, o) {
        o = o || {};
        var K = CLOCK_PILL[kind] || CLOCK_PILL.lobby, g = K[0], n = K[1], z = o.z || 5;
        var it = info(g, n), b = (it && it.bbox) || [0, 0, 1, 1], s = h / Math.max(1, b[3] - b[1]);
        var bg = nineBox(g, n, w, h, s, 60);
        atBox(bg, x, y);
        var lo = o.lo || {}, cap = o.cap || h * 0.44;
        var lb = label(str, capSize(cap, !!(lo.plain && !lo.font)), lo);
        var ck = sprite('hud', K[2]), ci = info('hud', K[2]), cb = (ci && ci.bbox) || [0, 0, 1, 1];
        var kc = (o.clock || h * 0.7) / Math.max(1, cb[3] - cb[1]);
        ck.setScale(kc); ck._sx = ck._sy = kc;
        if (o.mk) { bg._mk = o.mk; lb._mk = ck._mk = o.mk + '/t'; }
        parent.addChild(bg, z);
        parent.addChild(ck, z + 1);
        parent.addChild(lb, z + 1);
        var f = faceOff(g, n, bg), fx = bg.getPositionX() + f.x, fy = bg.getPositionY() + f.y;
        var cw = (cb[2] - cb[0]) * kc, gap = o.gap === undefined ? cap * 0.7 : o.gap, sx0 = lb._sx || 1;
        function layout() {
            lb.setScale(sx0); lb._sx = lb._sy = sx0;
            var tw = lb.inkW() * sx0, room = f.w * 0.9 - cw - gap;
            if (tw > room && room > 0) {                 // chuỗi dài: thu chữ cho cụm vừa 90 % mặt
                var k2 = sx0 * room / tw;
                lb.setScale(k2); lb._sx = lb._sy = k2;
                tw = room;
            }
            var x0 = fx - (cw + gap + tw) / 2;
            atBBox(ck, x0 + cw / 2, fy + (o.cy || 0), 'hud', K[2]);
            lb.setPosition(x0 + cw + gap + tw / 2, fy + (o.ty === undefined ? (K[3] || 0) * h : o.ty));
        }
        var set0 = lb.setText;
        lb.setText = function (t) { set0.call(lb, t); layout(); };
        layout();
        return { bg: bg, clock: ck, lb: lb, layout: layout };
    }

    // ------------------------------------------------------------------ chữ
    function ttf(str, px, font) {
        if (typeof ccui !== 'undefined' && ccui.Text) return new ccui.Text(str, font || FONT, px);
        return new cc.LabelTTF(str, font || FONT, px);
    }
    function inkOf(font) { return INK[String(font).split('/').pop()] || null; }
    function capK(font) { var t = inkOf(font); return t ? t.capK : 0; }
    /** Dời ngang (px, cỡ `size`) để tâm mực của chuỗi một dòng vào điểm đặt: -(lề trái ký tự đầu - lề phải ký tự cuối) / 2. */
    function inkDx(font, str, size) {
        var t = inkOf(font), s = String(str);
        if (!t || !s.length || s.indexOf('\n') >= 0) return 0;
        var a = s.charCodeAt(0) - 32, b = s.charCodeAt(s.length - 1) - 32;
        if (a < 0 || a > 94 || b < 0 || b > 94) return 0;
        return -(t.l[a] - t.r[b]) / 2000 * size;
    }
    /** Tổng lề mực hai đầu (px, cỡ `size`): bề ngang mực = bề ngang hộp chữ - inkPad. */
    function inkPad(font, str, size) {
        var t = inkOf(font), s = String(str);
        if (!t || !s.length || s.indexOf('\n') >= 0) return 0;
        var a = s.charCodeAt(0) - 32, b = s.charCodeAt(s.length - 1) - 32;
        if (a < 0 || a > 94 || b < 0 || b > 94) return 0;
        return (t.l[a] + t.r[b]) / 1000 * size;
    }
    // cao chữ hoa / cỡ font (OS/2 sCapHeight / unitsPerEm)
    // chiều cao MỰC chữ hoa 'H' / em (đo glyph thật bằng fontTools, gồm phần tràn dưới chân -8): mockup đo bằng mực điểm ảnh
    var CAPR = { 'Baloo2-ExtraBold.ttf': 0.625, 'Fredoka-C700.ttf': 0.699, 'font_nunito.ttf': 0.723 };
    /** Cỡ font để chữ hoa cao `cap` px (đo mockup) — plain = font chữ trơn (Fredoka), không = font tiêu đề (Baloo). */
    function capSize(cap, plain) {
        manifest();
        var b = String(plain ? FONT : FONT_T).split('/').pop();
        return cap / (CAPR[b] || 0.65);
    }
    function textColor(l, c) {
        if (l.setTextColor) l.setTextColor(cc.color(c[0], c[1], c[2], 255));
        else l.setColor(cc.color(c[0], c[1], c[2]));
    }
    function outline(l, c, w) {
        try {
            if (l.enableOutline) l.enableOutline(cc.color(c[0], c[1], c[2], 255), w);
            else if (l.enableStroke) l.enableStroke(cc.color(c[0], c[1], c[2]), w);
        } catch (e) { /* JSB thiếu thì chữ trơn */ }
    }
    /**
     * Nhãn cỡ `size` (px stage). Mặc định chữ TRẮNG VIỀN NÂU đậm + bóng lệch xuống (chữ trên gỗ / màu, như mockup).
     * o.color ruột, o.edge viền, o.plain = chữ trơn (teal trên nền kem, không viền / bóng), o.ax/o.ay neo, o.w bề ngang tối đa
     * (thu cho vừa). Trả node; node.setText(s), node.textW().
     */
    /**
     * Bẻ dòng theo từ cho vừa maxW (px sân khấu), đo bằng chính font. CÂN DÒNG (anh 24/11 "dòng trên dài tràn mà dòng dưới có mỗi
     * 1 chữ"): giữ số dòng tối thiểu của maxW, rồi tìm bề ngang NHỎ NHẤT vẫn ra đúng số dòng đó -> các dòng dài gần bằng nhau.
     */
    function wrapStr(str, size, maxW, font) {
        var t = ttf('', Math.round(size * Q), font), words = String(str).split(' ');
        function greedy(W) {
            var lines = [], cur = '', i, cand;
            for (i = 0; i < words.length; i++) {
                cand = cur ? cur + ' ' + words[i] : words[i];
                t.setString(cand);
                if (cur && t.getContentSize().width / Q > W) { lines.push(cur); cur = words[i]; }
                else cur = cand;
            }
            if (cur) lines.push(cur);
            return lines;
        }
        var best = greedy(maxW), n = best.length, lo = maxW / Math.max(1, n), hi = maxW, k, L, mid;
        if (n >= 2) {
            for (k = 0; k < 8; k++) {
                mid = (lo + hi) / 2;
                L = greedy(mid);
                if (L.length <= n) { hi = mid; best = L; } else lo = mid;
            }
        }
        return best.join('\n');
    }
    function label(str, size, o) {
        o = o || {};
        manifest();
        var plain = !!o.plain, font = o.font || (plain ? FONT : FONT_T);
        if (o.wrap) str = wrapStr(str, size, o.wrap, font);
        var c = o.color || (plain ? TEAL : WHITE), edge = o.edge || BROWN;
        // viền = 0,118 x cao chữ hoa (đo mockup) ~ 0,071 cỡ font Baloo
        var ow = plain ? 0 : Math.max(1, Math.round(size * Q * (o.ow || 0.071)));
        var dy = (o.ay === undefined || o.ay === 0.5) ? capK(font) * size : 0;   // tâm chữ hoa về đúng điểm đặt
        var cx = (o.ax === undefined || o.ax === 0.5) && !o.wrap;                   // tâm mực ngang về điểm đặt (chữ 1 dòng giữa)
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        function make() {
            var l = ttf(String(str), Math.round(size * Q), font);
            if (ow) outline(l, edge, ow);
            l.setScale(1 / Q);
            l.setAnchorPoint(o.ax === undefined ? 0.5 : o.ax, o.ay === undefined ? 0.5 : o.ay);
            if (o.wrap) {
                if (l.setTextHorizontalAlignment) l.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
                else if (l.setHorizontalAlignment) l.setHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
            }
            return l;
        }
        var main = make(), back = null;
        textColor(main, c);
        var dx = cx ? inkDx(font, str, size) : 0;
        main.setPosition(dx, dy);
        main._main = 1;
        if (!plain && o.shadow !== false) {
            back = make();
            textColor(back, edge);
            back.setPosition(dx, dy - Math.max(2, size * 0.06));
            node.addChild(back, 0);
        }
        node.addChild(main, 1);
        if (o.mk) node._mk = o.mk;
        // bề cao khối chữ (px sân khấu, gồm mọi dòng) + số dòng - để popup xếp theo chữ thật (anh 24/11 "bên dưới bị đè text")
        node.textH = function () { return main.getContentSize().height / Q; };
        node.lineCount = function () { return String(main.getString ? main.getString() : str).split(String.fromCharCode(10)).length; };
        node.setText = function (s) {
            main.setString(String(s));
            if (back) back.setString(String(s));
            node._str = String(s);
            if (cx) {
                var d2 = inkDx(font, s, size);
                main.setPositionX(d2);
                if (back) back.setPositionX(d2);
            }
            if (o.w) fit(node, o.w);
        };
        node.textW = function () { return main.getContentSize().width / Q; };
        node._str = String(str);
        /** Bề ngang MỰC (bỏ lề trái ký tự đầu + lề phải ký tự cuối), chưa nhân tỉ lệ thu. */
        node.inkW = function () { return node.textW() - inkPad(font, node._str, size); };
        node.textH = function () { return main.getContentSize().height / Q; };
        node.setTextColor = function (col) { textColor(main, col); };
        node._sx = node._sy = 1;
        if (o.w) fit(node, o.w);
        return node;
    }
    /** Thu nhãn cho vừa bề ngang w (chỉ thu). */
    function fit(lb, w) {
        var tw = lb.textW ? lb.textW() : 0;
        var k = (tw > w && tw > 0) ? w / tw : 1;
        lb.setScale(k);
        lb._sx = lb._sy = k;
        return lb;
    }

    // ------------------------------------------------------------------ gà, khay, bàn
    function kc(color) { return KC[color] || 'yellow'; }
    function chick(color, state, w) { return spriteW('chick', kc(color) + '_' + (state || 'stand'), w); }

    function trayMeta() {
        var m = manifest().tray || {};
        return { S: m.S || 160, quad: m.quad || 80, cell: m.cell || 84, pad: m.pad === undefined ? 2 : m.pad,
                 rim: m.rim || 26, div: m.div || 11, cupr: m.cupr || 44, cupe: m.cupe || 6, hole: m.hole || HOLE };
    }
    // LỖ khay VUÔNG cố định giữa ô (v8, anh 23/11: lỗ lúc vuông lúc dẹt -> vuông bo góc đều, cùng cỡ, vành giữa các lỗ đều):
    // cạnh lỗ (px nguồn / ô 160) = 132 -> 0,825 ô như mockup m_game (lỗ 80 / bước ô 96 px); vành giữa 2 lỗ kề 28, vành ngoài lộ 14
    // (trên vành kit 26). Ngăn cup_<màu> 150 x 150 co ĐỀU (sx = sy) - bỏ khung ngăn rim / div của kit (ô mép rộng hơn ô giữa).
    // v9 (anh 24/11 "khay xanh mép trái mỏng dính ... bảo codex vẽ mẫu rồi ghép", "làm ko đè vào viền, đều nhau, ko hở"): thân
    // khay = tờ Codex LIỀN MẶT vành mảnh (mép trong vành 15 px / ô 160); ngăn cup_<màu> 136 x 136 = lỗ Codex 124 + gờ 6 đều 4 phía,
    // cắt quanh tâm lỗ THẬT (kit/tools/tray_cut2.py), hiện 130 px -> mép ngăn trùng mép trong vành, vách giữa 2 lỗ 30 = 2 x 15
    var HOLE = 130;
    var TYPES = ['outer', 'hedge', 'hedge_c', 'vedge', 'vedge_c', 'inner', 'full'], QD = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    function qtype(has, c, r, q) {
        var dx = QD[q][0], dy = QD[q][1], v = has(c, r + dy), h = has(c + dx, r), d = has(c + dx, r + dy);
        if (!v && !h) return 0;
        if (!v && h) return d ? 2 : 1;
        if (v && !h) return d ? 4 : 3;
        return d ? 6 : 5;
    }
    /**
     * Khay màu `color` hình `cells` ([[dx,dy]..], y xuống), mỗi ô C px. Gốc node = góc TRÊN-TRÁI ô (0,0); ô (dx,dy) chiếm
     * x [dx C, (dx+1) C], y [-(dy+1) C, -dy C]. Trả node; node.cups[k] = {x, y, w, h, g, n, sc} ô thứ k (thứ tự cells): tâm + cỡ
     * MIỆNG LỖ (= ảnh ngăn đã vẽ, vuông) + nhóm / tên / tỉ lệ ảnh ngăn (khuôn cắt gà nằm trong ổ - HBBoard.nestPose).
     */
    // màu khay (anh 24/11 "tự nghĩ cách sao cho đẹp và tối ưu"): THÂN (mặt đan) + SÂU (lòng lỗ / bóng, tối + lệch sắc như Codex tô:
    // vàng -> hổ phách) - trùng kit/tools/tray3_tint.py TINT / DEEP (ảnh so gen/tray3_tint_demo.jpg)
    var T3C = { yellow: [[255, 198, 26], [196, 104, 0]], orange: [[255, 138, 28], [176, 62, 6]], red: [[232, 38, 46], [128, 8, 28]],
        purple: [[155, 63, 224], [74, 18, 140]], blue: [[47, 107, 255], [18, 40, 160]], turquoise: [[34, 211, 197], [0, 112, 124]],
        green: [[139, 214, 42], [52, 118, 8]], pink: [[255, 111, 176], [190, 44, 112]], brown: [[184, 120, 63], [100, 54, 22]],
        white: [[244, 238, 226], [176, 160, 142]] };
    /**
     * Khay v3 NGUYÊN TẤM (Codex vẽ sẵn, anh 24/11 "ko làm đc thì bảo codex vẽ sẵn đi") - MỘT bộ tấm cho mọi màu, nhuộm trong game:
     * t3sil (bóng khay trắng) nhuộm SÂU < t3base (xám = độ sáng n) CỘNG nhuộm (THÂN - SÂU) < t3hi (điểm sáng trắng) -> màu =
     * SÂU x (1 - n) + THÂN x n (vân đan / lỗ / vành như Codex vẽ). Khoá hình = ô chuẩn hoá "xy_xy.."; hình gương trái-phải dùng chung
     * tấm, lật ngang. Lỗ = TÂM LỖ ĐO trên tấm (it.holes px tấm, gốc lưới ở (it.pad, it.pad), ô it.S). Không có tấm -> null (tray() cảnh báo, chỉ vẽ ngăn).
     */
    function key3(cs) {
        var a = cs.slice().sort(function (p, q) { return (p[0] - q[0]) || (p[1] - q[1]); }), out = [], i;
        for (i = 0; i < a.length; i++) out.push('' + a[i][0] + a[i][1]);
        return out.join('_');
    }
    function trayWhole(color, cells, C, o) {
        var gr = manifest().groups.tray || {}, mx = 1e9, my = 1e9, W = 0, i, nc = [], fc = [], col = T3C[kc(color)];
        if (!cells.length || !col) return null;
        for (i = 0; i < cells.length; i++) { mx = Math.min(mx, cells[i][0]); my = Math.min(my, cells[i][1]); }
        for (i = 0; i < cells.length; i++) { nc.push([cells[i][0] - mx, cells[i][1] - my]); W = Math.max(W, nc[i][0]); }
        for (i = 0; i < nc.length; i++) fc.push([W - nc[i][0], nc[i][1]]);
        var flip = false, key = key3(nc), it = gr['t3base_' + key];
        if (!it) { key = key3(fc); it = gr['t3base_' + key]; flip = true; }
        if (!it || !it.holes || !gr['t3sil_' + key] || !path('tray', 't3base_' + key) || !path('tray', 't3sil_' + key)) return null;
        var node = new cc.Node(), S = it.S || 160, P = it.pad || 0, k = C / S, cn = 'cup_' + kc(color), ci = info('tray', cn);
        var gd = o && o.grow ? o.grow : 0, bw = it.w * k, bh = it.h * k;
        // gốc node = góc trên-trái ô (0, 0) của cells (như bản ghép); tấm: gốc lưới ô (mx, my) ở (P, P) px tấm
        var x0 = (mx * S - P) * k, y0 = -(my * S - P) * k, cx = x0 + bw / 2, cy = y0 - bh / 2;
        // khay NGOÀI khay 2 lớp (o.grow): tấm giãn đều gd mỗi phía quanh tâm (viền màu ngoài lộ quanh khay trong); lột -> trayFit
        var gx = (bw + 2 * gd) / bw, gy = (bh + 2 * gd) / bh, hold = new cc.Node();
        var B = col[0], D = col[1];
        var sil = sprite('tray', 't3sil_' + key);
        sil.setColor(cc.color(D[0], D[1], D[2]));
        hold.addChild(sil, 0);
        var base = sprite('tray', 't3base_' + key), tx = base.getTexture ? base.getTexture() : null;
        var pm = !!(tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha());
        base.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        base.setColor(cc.color(Math.max(0, B[0] - D[0]), Math.max(0, B[1] - D[1]), Math.max(0, B[2] - D[2])));
        hold.addChild(base, 1);
        if (gr['t3hi_' + key] && path('tray', 't3hi_' + key)) hold.addChild(sprite('tray', 't3hi_' + key), 2);
        hold.setPosition(cx, cy);
        hold.setScale((flip ? -k : k) * gx, k * gy);
        node.addChild(hold, 0);
        node.quads = [{ s: hold, sc: k, sx: flip ? -k : k, x: cx, y: cy }];
        node.cups = [];
        node._whole = key;
        // lỗ: ngăn cup_<màu> (gờ 6 + lỗ 124) đúng cỡ px tấm -> khuôn cắt gà + lòng lỗ NEST.cupIn khớp lỗ vẽ trên tấm (không vẽ ngăn)
        // cỡ CHUNG mọi tấm (lỗ Codex đo 124..127, trung vị 126 + gờ 2 x 6 = 138 px tấm) -> mọi lỗ trên bàn cùng cỡ
        var cs = ci ? k * 138 / Math.max(1, ci.w) : k, hw = ci ? ci.w * cs : 138 * k;
        for (i = 0; i < cells.length; i++) {
            var c = nc[i], j, ck = flip ? [W - c[0], c[1]] : c, h = null;
            for (j = 0; j < it.cells.length; j++) if (it.cells[j][0] === ck[0] && it.cells[j][1] === ck[1]) { h = it.holes[j]; break; }
            if (!h) h = [P + (ck[0] + 0.5) * S, P + (ck[1] + 0.5) * S];
            var hx = flip ? it.w - h[0] : h[0];
            node.cups.push({ x: x0 + hx * k, y: y0 - h[1] * k, w: hw, h: hw, g: 'tray', n: cn, sc: cs });
        }
        return node;
    }
    // Hình khay ngoài bộ tấm liền t3 (hb_t3_*): mọi màn (550 màn chính + 80 nút Journey) chỉ dùng hình có t3 - tools/hopbox/sim-test.js
    // HỎNG nếu có màn lạc. Thân khay ghép mảnh tray_<màu> cũ đã gỡ 26/11 -> lỡ gặp: cảnh báo + chỉ vẽ ngăn (gà vẫn vào ô được).
    var _trayMiss = {};
    function tray(color, cells, C, o) {
        var whole = trayWhole(color, cells, C, o);
        if (whole) return whole;
        var M = trayMeta(), node = new cc.Node(), k = C / M.S, i, cn = 'cup_' + kc(color), cp = path('tray', cn);
        var mk = kc(color) + ':' + key3(cells);
        if (!_trayMiss[mk]) { _trayMiss[mk] = 1; cc.log('HBArt: CANH BAO khay ngoai bo t3 (' + mk + ') -> chi ve ngan, thieu than khay'); }
        node.quads = [];
        node.cups = [];
        var ci = cp ? info('tray', cn) : null, cs = ci ? M.hole * k / Math.max(1, ci.w, ci.h) : 1, H2 = M.S / 2;
        for (i = 0; i < cells.length; i++) {
            var cx = (cells[i][0] * M.S + H2) * k, cy = -(cells[i][1] * M.S + H2) * k;
            if (cp) {
                var cu = sprite('tray', cn);
                cu.setScale(cs);
                cu.setPosition(cx, cy);
                node.addChild(cu, 1);
            }
            node.cups.push({ x: cx, y: cy, w: ci ? ci.w * cs : M.hole * k, h: ci ? ci.h * cs : M.hole * k, g: 'tray', n: cn, sc: cs });
        }
        return node;
    }

    /**
     * Quầng sáng dưới khay (kit element/tray_glow + .json: mảnh 140 = góc phần tư 80 + lề 30, cùng 7 kiểu x 4 góc như khay):
     * cùng gốc / toạ độ như tray(); tô màu khay; đặt DƯỚI thân khay (Journey A3 - khay phát sáng như mockup mj_game).
     */
    /** Mảnh khay ngoài (tray o.grow) co về cỡ thường trong t giây (khay 2 lớp lột lớp trong). */
    function trayFit(node, t) {
        for (var i = 0; node.quads && i < node.quads.length; i++) {
            var qd = node.quads[i];
            var qx = qd.sx === undefined ? qd.sc : qd.sx;          // tấm v3 lật ngang: scaleX âm
            if (t > 0) qd.s.runAction(cc.scaleTo(t, qx, qd.sc).easing(cc.easeBackOut()));
            else qd.s.setScale(qx, qd.sc);
            if (qd.x !== undefined) {                       // mảnh bo góc lõm: trượt về điểm góc
                if (t > 0) qd.s.runAction(cc.moveTo(t, cc.p(qd.x, qd.y)).easing(cc.easeBackOut()));
                else qd.s.setPosition(qd.x, qd.y);
            }
        }
    }
    function trayGlow(color, cells, C) {
        var M = trayMeta(), node = new cc.Node(), k = C / M.S, set = {}, i, q, it = info('element', 'tray_glow'), p = path('element', 'tray_glow');
        if (!it || !p) return node;
        var PC = 140, MG = 30, QD2 = 80, H2 = M.S / 2, sc = H2 / QD2 * k, rgb = TRAY_RGB[color] || [255, 255, 255];
        for (i = 0; i < cells.length; i++) set[cells[i][0] + ',' + cells[i][1]] = 1;
        function has(c, r) { return !!set[c + ',' + r]; }
        for (i = 0; i < cells.length; i++) {
            var c = cells[i][0], r = cells[i][1];
            for (q = 0; q < 4; q++) {
                var t = qtype(has, c, r, q), R2 = q % 2 === 1, D2 = q >= 2;
                // anh 24/11 "khay xanh, vàng cắt lỗi còn lem nhem 2 bên": lề quầng 30 px của mảnh chồng lên quầng mảnh kề -> dải sáng
                // gấp đôi, đứt khúc theo mép ô. Cắt lề ở phía có mảnh kề (phía trong ô luôn có; phía ngoài khi ô bên đó thuộc khay)
                var cL = R2 || has(c - 1, r), cR = !R2 || has(c + 1, r), cT = D2 || has(c, r - 1), cB = !D2 || has(c, r + 1);
                var x0 = cL ? MG : 0, y0 = cT ? MG : 0, rw = PC - x0 - (cR ? MG : 0), rh = PC - y0 - (cB ? MG : 0);
                var s = new cc.Sprite(p, rectOf('element', 'tray_glow', t * PC + x0, q * PC + y0, rw, rh));
                s.setAnchorPoint(0, 1);
                s.setScale(sc);
                s.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
                s.setPosition((c * M.S + (q % 2) * H2) * k - (MG - x0) * sc, -(r * M.S + (q >= 2 ? H2 : 0)) * k + (MG - y0) * sc);
                node.addChild(s, 0);
            }
        }
        return node;
    }

    /**
     * Lớp phủ khay / khối đá (đợt 3, kit element/ice_1..3, star_rim, stone): atlas CÙNG bố cục tray_<màu> (7 kiểu x 4 góc, đóng
     * lại mảnh 84 lề đùn 2 px - pack_more kiểu 'trayover'), dựng y như thân khay -> cùng gốc / toạ độ với tray(). Thiếu ảnh: node rỗng.
     */
    function trayOver(n, cells, C) {
        var M = trayMeta(), node = new cc.Node(), k = C / M.S, set = {}, i, q, it = info('element', n), p = it ? path('element', n) : null;
        if (!it || !p) return node;
        var cell = it.cell || 84, pad = it.pad === undefined ? 2 : it.pad, QD2 = it.quad || 80, H2 = M.S / 2;
        for (i = 0; i < cells.length; i++) set[cells[i][0] + ',' + cells[i][1]] = 1;
        function has(c, r) { return !!set[c + ',' + r]; }
        for (i = 0; i < cells.length; i++) {
            var c = cells[i][0], r = cells[i][1];
            for (q = 0; q < 4; q++) {
                var s = new cc.Sprite(p, cc.rect(qtype(has, c, r, q) * cell + pad, q * cell + pad, QD2, QD2));
                s.setAnchorPoint(0, 1);
                s.setScale(H2 / QD2 * k);
                s.setPosition((c * M.S + (q % 2) * H2) * k, -(r * M.S + (q >= 2 ? H2 : 0)) * k);
                node.addChild(s, 0);
            }
        }
        return node;
    }

    function boardMeta() {
        var mm = manifest(), m = (_theme.boardMeta && mm[_theme.boardMeta]) || mm.board || {};
        return { S: m.S || 110, lip: m.lip || 10, pieces: m.pieces || {} };
    }
    /**
     * Bàn: floor = Uint8Array w*h (1 = ô sân), wall = Uint8Array (1 = tường rơm). Gốc node = góc trên-trái ô (0,0), mỗi ô C px.
     * Lớp: sàn (z 0), khung một dải (z 2, mảnh đỉnh boardv - frameV), đầu vách / góc lỗ (z 3), búi góc (z 4), tường (z 5).
     * extra (tuỳ chọn): chỉ số ô NGOÀI sân vẫn đóng khung + lát sàn như sân (hốc chuồng nhả, anh 23/11: chuồng là hốc THUỘC khung
     * bàn như Elevator gốc - khung phình bao quanh ô chuồng liền một mảnh, sàn hốc cùng sàn bàn). Ô extra không có tường, không
     * tính vào 4 góc ngoài cùng của sân; góc ngoài DƯỚI của chính ô extra có búi rơm, góc trên trơn.
     * LỖ TRONG LÒNG BÀN (ô trống bị sân bao kín, không thông ra ngoài - kiểu lỗ 1 ô phổ biến nhất của gốc, 43 lỗ / 23 màn): viền
     * trong MỎNG như gốc (đo ảnh gốc ref_anh/lan8_journey/96: gờ lỗ 36-42 px / ô 167 = 0,22 ô, lòng lỗ còn 0,52-0,55 ô) -
     * cả khung lỗ co đều hv = HOLE_RIM / phần gỗ chìa của cạnh thường (0,38 ô) - xem frameV.
     */
    var HOLE_RIM = 0.22;        // gờ viền lỗ trong lòng bàn (phần ô), đo ảnh gốc - xem board()
    function board(w, h, floor, wall, C, extra, rel) {
        var M = boardMeta(), node = new cc.Node(), k = C / M.S, x, y, ext = {}, ei, j;
        for (ei = 0; extra && ei < extra.length; ei++) ext[extra[ei]] = 1;
        function real(c, r) { return c >= 0 && r >= 0 && c < w && r < h && floor[r * w + c] === 1; }
        function has(c, r) { return real(c, r) || (c >= 0 && r >= 0 && c < w && r < h && ext[r * w + c] === 1); }
        // ô sàn (mảnh S x S, góc trên-trái ô)
        function at(name, c, r, z) {
            var s = sprite('board', name);
            if (s._missing) return;
            s.setAnchorPoint(0, 1);
            // nở 1 px phải / dưới (neo góc trên-trái): ô đặt khít theo số thực -> vài cỡ ô hở vệt nền 1 px giữa 2 ô (soát n3 25/11)
            s.setScale(k * (M.S * k + 1) / (M.S * k));
            s.setPosition(c * M.S * k, -r * M.S * k);
            s._mk = name.indexOf('floor') === 0 ? 'board.floor' : 'board.frame';
            node.addChild(s, z);
        }
        // lỗ trong lòng bàn: ô trống không thông ra ngoài lưới (loang từ viền lưới mở rộng 1 ô qua ô trống)
        var out = {}, st = [], S = M.S, cx, cy, inner = {}, ik;
        function okey(c, r) { return (r + 1) * (w + 2) + (c + 1); }
        function flood() {
            out = {};
            st = [-1, -1];
            out[okey(-1, -1)] = 1;
            while (st.length) {
                cy = st.pop(); cx = st.pop();
                var NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
                for (j = 0; j < 4; j++) {
                    var nx = cx + NB[j][0], ny = cy + NB[j][1];
                    if (nx < -1 || ny < -1 || nx > w || ny > h || out[okey(nx, ny)] || has(nx, ny)) continue;
                    out[okey(nx, ny)] = 1;
                    st.push(nx, ny);
                }
            }
        }
        // CHUỒNG GIỮA SÂN (sau lưng hốc là ô sân thật, vd Journey 38 / 62; anh 25/11 soát: "chỉ có ổ, không khung"): nếu ô chuồng
        // nằm kín trong sân (không thông ra ngoài) -> coi là LỖ khi dựng khung (gờ lỗ mỏng h* bao quanh) nhưng vẫn lát sàn; thông ra
        // ngoài thì giữ như cũ (hốc thuộc khung)
        var D4i = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        for (ik in ext) {
            if (!ext.hasOwnProperty(ik) || !rel || rel[ik] === undefined) continue;
            var ix = ik % w, iy = Math.floor(ik / w), bd = D4i[(rel[ik] + 2) % 4];
            if (real(ix + bd[0], iy + bd[1])) { inner[ik] = 1; delete ext[ik]; }
        }
        flood();
        var back = false;
        for (ik in inner) if (inner.hasOwnProperty(ik) && out[okey(ik % w, Math.floor(ik / w))]) { ext[ik] = 1; delete inner[ik]; back = true; }
        if (back) flood();
        var minx = w, maxx = -1, miny = h, maxy = -1, walls = [];
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (has(x, y) || inner[y * w + x]) {
            if (real(x, y)) {
                if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
                if (wall[y * w + x]) walls.push(x, y);
            }
            at(((x + y) % 2 === 0 ? 'floor_light_' : 'floor_dark_') + ((Math.floor(x / 2) + y) % 2 === 0 ? 'a' : 'b'), x, y, 0);
        }
        function hole(c, r) { return !has(c, r) && !out[okey(c, r)]; }
        // khung: chỉ còn bộ MỘT DẢI (mảnh thanh cạnh / góc cũ edge_* / corner_* đã gỡ khỏi kit + atlas 23/11)
        frameV();
        /**
         * KHUNG MỘT DẢI LIỀN (anh 23/11: "các đoạn uốn cong đang lệch, xấu... đừng có ghép cho có"): mỗi ĐỈNH lưới nhận đúng MỘT
         * mảnh 110x110 tâm tại đỉnh (nhóm boardv / boardv_a3, Codex vẽ cả khung chữ thập liền một dải rồi cắt -
         * fluffydrop/kit/tools/cut_board_bend.py), chọn theo 4 ô quanh đỉnh q = TL1 + TR2 + BL4 + BR8: góc lồi, cạnh thẳng, góc
         * LÕM bo cong thật; các mảnh nối khít mép giữa ô, không mảnh nào đè mảnh nào. 2 ô chéo (q 6 / 9): ghép 4 phần tư cắt từ
         * mảnh góc lồi / lõm cùng bộ. Lỗ trong lòng bàn: mảnh có phần tư trống là lỗ co quanh đỉnh (thẳng: co chiều vuông góc
         * cạnh) -> gờ lỗ HOLE_RIM như gốc. Búi rơm / đèn lồng 4 góc ngoài cùng (+ góc dưới hốc chuồng): lớp phủ tuft_tl / tuft_bl.
         */
        function frameV() {
            var vi = info('boardv', 'v12'), vv = vi && vi.bbox ? 55 - vi.bbox[1] : 42, hv = Math.min(1, HOLE_RIM * S / Math.max(1, vv));
            var QD = [[-1, -1], [0, -1], [-1, 0], [0, 0]], QR = [[0, 0], [55, 0], [0, 55], [55, 55]];
            // mảnh nở 1 px mỗi phía: mép mảnh lấy mẫu ra lề -> vạch nối sáng / tối giữa ô (anh 24/11 soát khay + khung)
            var ov = (110 * k + 2) / (110 * k);
            var DIAG = { 9: ['v1', 'v13', 'v11', 'v8'], 6: ['v14', 'v2', 'v4', 'v7'] }, vx, vy, q, jj;
            var HT = !!info('boardv', 'h7');
            // VÁCH NGĂN hốc chuồng nằm TRONG khuyết viền (anh 23/11: gốc đặt chuồng trái / phải trong khuyết, hai bên có hàng ô thò
            // ra; "chuồng trong khuyết vẫn đọc là hốc: gỗ ngăn giữa chuồng và các ô thò hai bên"): ô extra có hướng nhả rel[ô]
            // (HBBoard._coopDirs, 0 lên 1 phải 2 xuống 3 trái), phía NGOÀI = ngược hướng nhả và giáp ngoài bàn -> mỗi phía vuông góc
            // giáp ô sân THẬT có 1 vách dài 1 ô trên mép chung, mọc từ khung ngoài (đỉnh A: mảnh chữ T vt<l|r|t|b> thay mảnh cạnh
            // thẳng, bo lõm 2 bên) tới đỉnh trong B (đầu vách bo tròn vc<r|l|d|u>), cùng bộ gỗ Codex (board_div). Chỉ khi đỉnh A đúng
            // là cạnh thẳng của khung (chuồng giữa khuyết); phía nhả để trống -> gà đi thẳng vào sân.
            var D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]], TN = ['vtt', 'vtr', 'vtb', 'vtl'], CN = ['vcd', 'vcl', 'vcu', 'vcr'];
            var QS = [12, 5, 3, 10], DV = {}, caps = [], ek;
            for (ek in ext) {
                if (!ext.hasOwnProperty(ek)) continue;
                var ex = ek % w, ey = Math.floor(ek / w), od;
                if (!rel || rel[ek] === undefined) continue;
                od = -1;
                // phía NGOÀI của hốc: sau lưng (ngược hướng nhả) nếu thông ra ngoài bàn; không thì 1 trong 2 bên vuông góc (hốc nằm ở khe
                // mép bàn nhưng nhả DỌC mép, vd Journey 42 / 70 - soát 25/11: hốc trơn không vách)
                for (var oc = 0; oc < 3 && od < 0; oc++) {
                    var cd = (rel[ek] + [2, 1, 3][oc]) % 4;
                    if (!has(ex + D4[cd][0], ey + D4[cd][1]) && out[okey(ex + D4[cd][0], ey + D4[cd][1])]) od = cd;
                }
                if (od < 0) continue;
                for (var pp = 1; pp <= 3; pp += 2) {
                    var sd = (od + pp) % 4;
                    if (sd === rel[ek]) continue;           // phía NHẢ để trống (hốc nhả dọc mép: 1 bên vuông góc là miệng)
                    // bên cạnh là ô sân thật, HOẶC hốc chuồng khác cùng hướng nhả (2 chuồng liền: vách ngăn giữa 2 hốc, anh 25/11)
                    var nk = (ey + D4[sd][1]) * w + ex + D4[sd][0];
                    var nbc = ext[nk] && rel[nk] === rel[ek] && ex + D4[sd][0] >= 0 && ex + D4[sd][0] < w;
                    if ((!real(ex + D4[sd][0], ey + D4[sd][1]) && !nbc) || !info('boardv', TN[od])) continue;
                    // 2 đỉnh của mép chung; A = đỉnh phía ngoài
                    var v1 = sd === 0 ? [ex, ey] : sd === 1 ? [ex + 1, ey] : sd === 2 ? [ex, ey + 1] : [ex, ey];
                    var v2 = sd === 0 ? [ex + 1, ey] : sd === 1 ? [ex + 1, ey + 1] : sd === 2 ? [ex + 1, ey + 1] : [ex, ey + 1];
                    var ax = D4[od][0] ? (D4[od][0] < 0 ? Math.min(v1[0], v2[0]) : Math.max(v1[0], v2[0])) : null;
                    var A = ax !== null ? (v1[0] === ax ? v1 : v2) : ((D4[od][1] < 0) === (v1[1] < v2[1]) ? v1 : v2), B = A === v1 ? v2 : v1;
                    var qa = 0;
                    for (jj = 0; jj < 4; jj++) if (has(A[0] + [-1, 0, -1, 0][jj], A[1] + [-1, -1, 0, 0][jj])) qa |= 1 << jj;
                    if (qa !== QS[od]) continue;            // đỉnh A không phải cạnh thẳng (chuồng sát bậc / góc) -> không vách
                    if (DV[A[0] + ',' + A[1]]) continue;      // 2 chuồng liền cùng sinh 1 vách -> dựng 1 lần
                    // vách chuồng / ô sân nằm TRỌN trong ô chuồng (cạnh vách trùng ranh ô: khay ô bên không đè nửa vách, vách không lấn ô
                    // chơi - soát 25/11): bản 'n' (phía âm: x âm ở vách dọc, y âm ở vách ngang) / 'p'; giữa 2 chuồng liền: bản giữa
                    var vh = od === 0 || od === 2, sfx = nbc ? '' : ((vh ? ex < A[0] : ey < A[1]) ? 'n' : 'p');
                    if (sfx && !info('boardv', TN[od] + sfx)) sfx = '';
                    DV[A[0] + ',' + A[1]] = [TN[od] + sfx, QS[od]];
                    caps.push([B[0], B[1], CN[od] + sfx]);
                }
            }
            for (vy = 0; vy <= h; vy++) for (vx = 0; vx <= w; vx++) {
                q = 0;
                for (jj = 0; jj < 4; jj++) if (has(vx + QD[jj][0], vy + QD[jj][1])) q |= 1 << jj;
                if (q === 0 || q === 15) continue;
                var hl = false, ho = false;
                for (jj = 0; jj < 4; jj++) {
                    if (q & (1 << jj)) continue;
                    if (hole(vx + QD[jj][0], vy + QD[jj][1])) hl = true; else ho = true;
                }
                // đỉnh chỉ giáp lỗ: khung lỗ dựng riêng bên dưới - trừ góc LỒI của sân thò vào lỗ (lỗ chữ L / T / >= 3 ô: 1 ô sân,
                // 3 phần tư lỗ) -> mảnh góc lồi cùng bộ, co đều hv quanh đỉnh như cả khung lỗ
                // bộ có MẢNH LỖ Codex vẽ sẵn từng case (h<q>, Journey 24/11 - anh "nhờ codex vẽ và cắt sẵn những chỗ bo cong"):
                // đỉnh chỉ giáp lỗ -> đúng mảnh h<q> tâm tại đỉnh, không co / ghép dải
                if (HT && hl && !ho) {
                    // mọi phần tư trống là CHUỒNG GIỮA SÂN -> khung mảnh k* (gờ 12 px) cho đồ trong chuồng khỏi đè gờ (25/11)
                    var kh = true;
                    for (jj = 0; jj < 4; jj++) if (!(q & (1 << jj)) && !inner[(vy + QD[jj][1]) * w + vx + QD[jj][0]]) kh = false;
                    var hs = sprite('boardv', (kh && info('boardv', 'k' + q) ? 'k' : 'h') + q);
                    if (!hs._missing) {
                        hs.setAnchorPoint(0.5, 0.5);
                        hs.setScale(k * ov);
                        hs.setPosition(vx * S * k, -vy * S * k);
                        hs._mk = 'board.frame';
                        node.addChild(hs, 2);
                        continue;
                    }
                }
                if (hl && !ho && q !== 1 && q !== 2 && q !== 4 && q !== 8) continue;
                var fx = hl && q !== 12 && q !== 3 ? hv : 1, fy = hl && q !== 10 && q !== 5 ? hv : 1;
                if (DIAG[q] && !info('boardv', 'v' + q)) {         // 2 ô chéo: mảnh Codex vẽ sẵn (v6 / v9) nếu bộ có, không thì ghép 4 phần tư
                    for (jj = 0; jj < 4; jj++) {
                        var ps = part('boardv', DIAG[q][jj], QR[jj][0], QR[jj][1], QR[jj][0] + 55, QR[jj][1] + 55);
                        if (ps._missing) continue;
                        ps.setAnchorPoint(0, 1);
                        ps.setScale(k * fx * ov, k * fy * ov);
                        ps.setPosition((vx * S + (QR[jj][0] - 55) * fx) * k, -(vy * S + (QR[jj][1] - 55) * fy) * k);
                        ps._mk = 'board.frame';
                        node.addChild(ps, 2);
                    }
                    continue;
                }
                var dv = DV[vx + ',' + vy], vs = sprite('boardv', dv && dv[1] === q && !hl ? dv[0] : 'v' + q);
                if (vs._missing) continue;
                vs.setAnchorPoint(0.5, 0.5);
                vs.setScale(k * fx * ov, k * fy * ov);
                vs.setPosition(vx * S * k, -vy * S * k);
                vs._mk = 'board.frame';
                node.addChild(vs, 2);
            }
            // KHUNG LỖ trong lòng bàn (gờ mỏng HOLE_RIM như gốc): cả khung lỗ co ĐỀU hv quanh mép ô (vân, mặt cắt cùng tỉ lệ).
            // Góc lỗ có 2 cạnh giáp sân = phần tư trống (bo cong) của mảnh góc lõm, co hv quanh đỉnh; phần cạnh còn lại = dải
            // thẳng lấy từ mép mảnh thẳng (cột / hàng 0 = đúng mặt cắt đầu cánh mảnh góc) + nửa gương -> 2 đầu dải khớp đầu cánh
            // góc, giữa dải liền theo gương; không dải nào chồng dải nào. (Co cả mảnh lõm thì cánh ngắn lại -> lỗ hình chữ thập.)
            var HS = [[0, -1, 'v3'], [0, 1, 'v12'], [-1, 0, 'v5'], [1, 0, 'v10']];
            var HC = [[-1, -1, 'v7'], [1, -1, 'v11'], [-1, 1, 'v13'], [1, 1, 'v14']];
            function hcor(cx2, cy2, hx, hy) { return has(cx2 + hx, cy2) && has(cx2, cy2 + hy); }
            // đầu dải cạnh lỗ (ô lỗ cx2, cy2; ô sân phía (nx, ny); đầu theo hướng (tx, ty)) có khúc uốn: góc lõm (ô cạnh lỗ là sân)
            // hoặc góc lồi của ô sân thò vào lỗ (ô cạnh lỗ + ô chéo đều trống) -> dải dừng trước hq, mảnh góc phủ phần còn lại
            function hcut(cx2, cy2, nx, ny, tx, ty) {
                return has(cx2 + tx, cy2 + ty) || !has(cx2 + nx + tx, cy2 + ny + ty) ? hq : 0;
            }
            function hstrip(name, horiz, ex2, ey2, a, b) {
                // 2 nửa: từ mỗi đầu lấy mảnh thẳng từ cột 0 (mảnh đối xứng gương -> cột 0 = mép mảnh = đầu cánh mảnh góc), nửa sau
                // lật; ở giữa 2 nửa cùng hiện cột Lr / 2 nên liền. Chồng nhau 1-2 px (làm tròn LÊN) -> không hở khe khi làm tròn.
                // Dải dài <= 1 ô / hv <= 190 px nguồn -> mỗi nửa <= 96 px, trong 1 mảnh 110
                var Lr = b - a, half = Math.min(110, Math.ceil(Lr / hv / 2) + 1), hw = half * hv, mm;
                if (Lr <= 0.5) return;
                for (mm = 0; mm < 2; mm++) {
                    var sp = horiz ? part('boardv', name, 0, 0, half, S) : part('boardv', name, 0, 0, S, half), sg = mm ? -1 : 1;
                    if (sp._missing) return;
                    var mid = mm ? b - hw / 2 : a + hw / 2;
                    sp.setAnchorPoint(0.5, 0.5);
                    if (horiz) { sp.setScale(k * hv * sg, k * hv); sp.setPosition((ex2 * S + mid) * k, -ey2 * S * k); }
                    else { sp.setScale(k * hv, k * hv * sg); sp.setPosition(ex2 * S * k, -(ey2 * S + mid) * k); }
                    sp._mk = 'board.frame';
                    node.addChild(sp, 2);
                }
            }
            var hq = 55 * hv;
            for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
                if (HT || !hole(x, y)) continue;
                if (has(x, y - 1)) hstrip('v3', true, x, y, hcut(x, y, 0, -1, -1, 0), S - hcut(x, y, 0, -1, 1, 0));
                if (has(x, y + 1)) hstrip('v12', true, x, y + 1, hcut(x, y, 0, 1, -1, 0), S - hcut(x, y, 0, 1, 1, 0));
                if (has(x - 1, y)) hstrip('v5', false, x, y, hcut(x, y, -1, 0, 0, -1), S - hcut(x, y, -1, 0, 0, 1));
                if (has(x + 1, y)) hstrip('v10', false, x + 1, y, hcut(x, y, 1, 0, 0, -1), S - hcut(x, y, 1, 0, 0, 1));
                for (jj = 0; jj < 4; jj++) {
                    var hx = HC[jj][0], hy = HC[jj][1];
                    if (!hcor(x, y, hx, hy)) continue;
                    // ô lỗ là phần tư (ngược hướng hx, hy) của đỉnh góc = phần tư trống của mảnh lõm tương ứng
                    var qx = hx < 0 ? 55 : 0, qy = hy < 0 ? 55 : 0;
                    var hp = part('boardv', HC[jj][2], qx, qy, qx + 55, qy + 55);
                    if (hp._missing) continue;
                    var cvx = x + (hx > 0 ? 1 : 0), cvy = y + (hy > 0 ? 1 : 0);
                    hp.setAnchorPoint(0, 1);
                    hp.setScale(k * hv, k * hv);
                    hp.setPosition((cvx * S + (qx - 55) * hv) * k, -(cvy * S + (qy - 55) * hv) * k);
                    hp._mk = 'board.frame';
                    node.addChild(hp, 3);
                }
            }
            for (jj = 0; jj < caps.length; jj++) {
                var cs = sprite('boardv', caps[jj][2]);
                if (cs._missing) continue;
                cs.setAnchorPoint(0.5, 0.5);
                cs.setScale(k * ov);          // cùng hệ số nở ov với mảnh đỉnh / chữ T (khác hệ số -> nấc 1-2 px ở vài cỡ ô)
                cs.setPosition(caps[jj][0] * S * k, -caps[jj][1] * S * k);
                cs._mk = 'board.frame';
                node.addChild(cs, 3);
            }
            // búi góc lồi: ô góc ngoài cùng của sân + 2 góc DƯỚI ô hốc chuồng (như bản cũ), chỉ khi đỉnh đúng là góc lồi (ô chéo trống)
            var TU = [[-1, -1, 'tuft_tl', 1], [1, -1, 'tuft_tl', -1], [-1, 1, 'tuft_bl', 1], [1, 1, 'tuft_bl', -1]];
            for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
                if (!has(x, y)) continue;
                for (jj = 0; jj < 4; jj++) {
                    var ox = TU[jj][0], oy = TU[jj][1];
                    // Journey: chỉ 2 đèn lồng treo ngoài GÓC TRÊN như mockup mj_game_board - góc dưới + góc hốc chuồng không đèn (anh 25/11
                    // soát: hốc đáy chật 2 đèn), cũng không mượn búi rơm bàn thường (thiếu ảnh theme thì info rơi về nhóm gốc)
                    if (_themeName === 'journey' && oy > 0) continue;
                    if (has(x + ox, y) || has(x, y + oy) || has(x + ox, y + oy)) continue;
                    var bg = real(x, y) ? ((ox < 0 ? x === minx : x === maxx) && (oy < 0 ? y === miny : y === maxy)) : (oy > 0 && !!rel && rel[y * w + x] !== undefined);      // ô silo (extra không hướng nhả) không búi
                    // Journey: đèn ở 2 đầu HÀNG TRÊN CÙNG (bàn hàng đầu hẹp hơn thân, vd J14 / 18 / 38: góc ô trái nhất của cả bàn không
                    // nằm ở hàng đầu -> trước đây mất đèn)
                    if (_themeName === 'journey' && oy < 0) {
                        var rl = w, rr = -1;
                        for (var rx = 0; rx < w; rx++) if (real(rx, miny)) { if (rx < rl) rl = rx; rr = rx; }
                        bg = real(x, y) && y === miny && (ox < 0 ? x === rl : x === rr);
                    }
                    if (!bg) continue;
                    var ti = info('boardv', TU[jj][2]);
                    if (!ti) continue;
                    var ts = sprite('boardv', TU[jj][2]), an = oy < 0 ? [76, 76] : [76, 110];      // px đỉnh góc trong ảnh búi (corner_out_tl / _bl cũ)
                    // búi góc HỐC CHUỒNG nhỏ 0,7 (bàn thường 25/11: 2 búi to che 2/3 diềm đỏ, mockup coop_mock2 diềm lộ gần trọn); co quanh đỉnh góc
                    var tf = real(x, y) ? 1 : 0.7;
                    // neo GIỮA ảnh (lật ngang bằng scaleX âm quanh tâm - an toàn mọi bộ dựng), tâm lệch khỏi đỉnh (ti.w / 2 - an) px
                    ts.setAnchorPoint(0.5, 0.5);
                    ts.setScale(k * tf * TU[jj][3], k * tf);
                    ts.setPosition(((x + (ox > 0 ? 1 : 0)) * S + tf * TU[jj][3] * (ti.w / 2 - an[0])) * k,
                        -((y + (oy > 0 ? 1 : 0)) * S + tf * (ti.h / 2 - an[1])) * k);
                    ts._mk = 'board.frame';
                    node.addChild(ts, 4);
                }
            }
        }
        // ô rơm (tường) VẼ SAU khung (anh 23/11: ô rơm sát cạnh bàn bị khung cắt - gờ trong khung đè 10 px, góc ngoài có lòng gỗ
        // phủ kín cả ô góc): kiện rơm co ĐỀU vừa phần ô không bị gờ khung che, giữa phần đó; ô giữa bàn giữ nguyên cỡ ô. Sàn vẫn lót dưới.
        var lip = M.lip || 10, wi;
        for (wi = 0; wi < walls.length; wi += 2) {
            x = walls[wi]; y = walls[wi + 1];
            var wn = (x * 7 + y) % 2 ? 'wall_hay_a' : 'wall_hay_b', ws = sprite('board', wn);
            if (ws._missing) continue;
            var il = has(x - 1, y) ? 0 : lip, ir = has(x + 1, y) ? 0 : lip, it = has(x, y - 1) ? 0 : lip, ib = has(x, y + 1) ? 0 : lip;
            var vw = M.S - il - ir, vh = M.S - it - ib, sc = Math.min(vw, vh) / M.S;
            ws.setAnchorPoint(0.5, 0.5);
            ws.setScale(k * sc);
            ws.setPosition((x * M.S + il + vw / 2) * k, -(y * M.S + it + vh / 2) * k);
            ws._mk = 'board.wall';
            node.addChild(ws, 5);
        }
        node.bounds = { minx: minx, maxx: maxx, miny: miny, maxy: maxy };
        return node;
    }

    /** Rời scene: nhả mọi texture đã dùng. */
    function unload() {
        for (var k in _used) {
            if (!_used.hasOwnProperty(k)) continue;
            try { cc.textureCache.removeTextureForKey(k); } catch (e) { /* bỏ qua */ }
        }
        _used = {};
    }

    return {
        ROOT: ROOT, KC: KC, TRAY_RGB: TRAY_RGB, BROWN: BROWN, TEAL: TEAL, GREEN_D: GREEN_D, WHITE: WHITE, BAR_EDGE: BAR_EDGE, faceOff: faceOff, ribbonText: ribbonText, bar3: bar3, BAR3: BAR3, faceRest: faceRest, FACE_LEFT: FACE_LEFT, onFace: onFace, nineBox: nineBox, atBox: atBox, clockPill: clockPill, CLOCK_PILL: CLOCK_PILL, FONT_T: function () { return FONT_T; }, capSize: capSize,
        manifest: manifest, safeTop: safeTop, setStageScale: setStageScale, info: info, has: has, path: path, rectOf: rectOf, setTheme: setTheme, theme: theme,
        sprite: sprite, part: part, spriteW: spriteW, spriteH: spriteH, spriteA: spriteA, ui: ui, band: band, nine: nine, nineSeg: nineSeg, trayGlow: trayGlow,
        animMeta: animMeta, actor: actor, frameTo: frameTo, hasFrame: hasFrame, bboxOff: bboxOff, atBBox: atBBox, bboxSrc: bboxSrc,
        srcToLocal: srcToLocal, chickA: chickA, setDuck: setDuck, isDuck: isDuck, ckc: ckc, duckName: duckName, DUCK_K: DUCK_K,
        label: label, fit: fit, kc: kc, chick: chick, tray: tray, trayFit: trayFit, trayOver: trayOver, trayMeta: trayMeta, board: board, unload: unload,
        q: function () { return Q; }, readText: null
    };
})();
