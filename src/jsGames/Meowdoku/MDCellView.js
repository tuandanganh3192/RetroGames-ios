// FILE: src/jsGames/Meowdoku/MDCellView.js
/**
 * MDCellView — script của ô bàn chơi (scene 'cell' = assets/prefab/cell.tscn, gốc CellView2), port của
 * scripts/module/gameplay/view/cell_view.gd. Nạp sau MDBoardInput (CellState), MDLayout, MDAnim, MDTween, MDUI, MDSound,
 * MDSpine.
 *
 * Đối tượng script: node.sobj = new CellView(node) (MDLayout.script). Hàm giữ tên gốc: change_state(params),
 * get_state(), is_cat_visual_revealed(), set_region_color(c), set_corner_radius_compensated(scale, size), play_hint(),
 * play_hide_hint(), play_found_blink(anim), play_cry_loop(), play_frustrated_once(), revive_to_idle(),
 * force_play_appear(...), reveal_hidden_cat(...), play_named_anim(anim), play_wrong_pos_reaction(anim), play_grid_glow*(),
 * stop_grid_glow(), set_dim_alpha(a, animated), configure_pattern(tex, color), set_pattern_mode(on, keep),
 * apply_cross_art_variant(...), set_cat_costume(id), release_cat_spine() ... (xem từng hàm, kèm dòng gốc).
 * params của change_state giữ khoá Dictionary gốc: state, play_anim, show_cat_visual, appear_anim, disappear_anim,
 * cat_spine_anim, play_sound_with_custom_anim, meow_kind, apply_eliminate_effect (cell_view.gd:1507-1525).
 * Màu = [r, g, b, a] (0..1).
 *
 * A/B nhóm control đóng băng: eliminate_effect = 5 NEW_ART (clip "_G5" + nét X G5, eliminate_effect_config.gd:53-55),
 * game_grid_ui = 0 (không single line: nảy BgPanel bật, góc cell 10 px nhìn thấy, viền ngoài 30), levelwin_anim = 0,
 * win_red_mark = 0, meow_feedback = 0 (MEOW_NONE), mark_sound = 0 (MARK_X), grid_blast = 0, dc_costume = 0 (skin "0").
 *
 * Khác bản gốc (có chủ đích, kết quả nhìn như nhau):
 *   - Mèo Spine: gốc vẽ SpineSprite trong lớp CatBatchLayer (con BoardView, z 3) rồi mỗi khung chép global_transform /
 *     visible / modulate từ CatIcon (_sync_cat_proxy, cell_view.gd:644-725) để ghép lô. Ở đây SpineSprite là con trực
 *     tiếp của CatIcon (z 0 -> z hiệu dụng 3 như gốc) nên transform / ẩn hiện / modulate tự kế thừa; chỉ giữ phần "tắt
 *     tiếng" 2 khung lúc dựng (_begin_cat_reveal_mute) và áp clip chờ. Thứ tự vẽ giữa các mèo chồng nhau = thứ tự ô
 *     (gốc = thứ tự tạo spine).
 *   - frame_pre_draw: clip chờ (_request_cat_spine) áp ngay khi spine đã có (gốc áp ở frame_pre_draw cùng khung).
 *   - Track hình học nét X (fulfill) bị tắt bằng bản sao Animation không có track đó gắn vào lib của player (gốc
 *     track_set_enabled trên tài nguyên Animation dùng chung, cell_view.gd:1860-1878): trạng thái bật / tắt giữ ở cấp
 *     module (_geomOff) như tài nguyên dùng chung, mỗi player đồng bộ trước khi play.
 *   - material nền ô: gốc gán ShaderMaterial dùng chung theo khoá góc (cell_view.gd:187-196); ở đây đặt tham số
 *     size_px / corner_radius lên chính node nền (MDLayout.setShaderParam, MDShader vẽ).
 *   - StyleBox ô đỏ (RedRecttangle2): đổi bán kính góc chỉ khi MDStyleData có khoá "R,R,R,R|0,0,0,0|5"; thiếu thì giữ 10.
 *   - Ảnh hoa văn (pattern_icon/*.png) chỉ gán khi Pattern hiện (tránh log thiếu ảnh khi chế độ hoa văn tắt).
 */
var MDCellView = (function () {
    var CS = MDBoardInput.CellState;
    var EMPTY = 0, CAT = 1, MARK = 2, ERROR = 3, DRAFT_CROSS = 4, DRAFT_CAT = 5, LOCKED_MARK = 6;

    // ------------------------------------------------------------------ hằng gốc
    // CostumeSkin.SKELETON_RES = ui_cat_icon.tres -> maomi_fuor.skel (costume_skin.gd:28). PANDOKU 06/11: spine mèo trên ô đã
    // bỏ (CatFx, xem mục hiệu ứng mèo) và file đã xoá khỏi res — giữ tên cho MDBoardView.prewarm_cat_spines (không ai gọi)
    var CAT_SKEL = 'assets/effect/spine/ui_cat_icon/maomi_fuor';
    var TEX_CROSS_CONTROL = 'assets/sprites/game/icon_mark_white_2.png';      // cell_view.gd:9
    var TEX_CROSS_FULFILL = 'assets/sprites/game/icon_mark_white_G5_2.png';   // :10
    var TEX_DRAFT_CONTROL = 'assets/sprites/game/icon_mark_white_3.png';      // :11
    var TEX_DRAFT_FULFILL = 'assets/sprites/game/icon_mark_white_G5_3.png';   // :12
    var TEX_AUTOX_CONTROL = 'assets/sprites/game/icon_mark_white.png';        // :13
    var TEX_AUTOX_FULFILL = 'assets/sprites/game/icon_mark_white_G5.png';     // :14
    var _FULFILL_STROKE_NP1_POS = [11.0, 26.25];       // :23
    var _FULFILL_STROKE_NP2_POS = [73.0, 11.0];        // :24
    var _FULFILL_STROKE_SIZE = [46.0, 178.0];          // :25
    var _HINT_ALPHA_MIN = 50.0 / 255.0;                // :61
    var _HINT_HALF_CYCLE = 0.65;                       // :62
    var _HINT_FADE_OUT = 0.12;                         // :63
    var _CAT_ICON_BASE_SCALE = [0.35, 0.35];           // :78
    var WRONG_PANDA_TINT = [1.0, 0.36, 0.36, 0.72];    // PANDOKU: gấu ở ô bấm sai (play_wrong_pos_reaction)
    var _WIN_ENLARGE_RATIO = 1.25, _WIN_ENLARGE_DUR = 0.5, _WIN_SHRINK_AT = 0.95, _WIN_SHRINK_DUR = 0.3;   // :112-115
    var _DIM_TWEEN_SEC = 0.1;                          // :156
    var _RED_CROSS_BASE_COLOR = [0.99215686, 0.41568628, 0.18039216, 1.0];   // :161
    var _RED_CROSS_DIM_TARGET = [1.0, 1.0, 1.0, 1.0];  // :165
    var _BG_SIZE_PX = [95.0, 95.0];                    // :176
    var DESIGN_CELL_VISUAL_PX = 97.55;                 // :217
    var DESIGN_CORNER_VISUAL_PX = 3.0;                 // :218 (PANDOKU D: ô gần vuông như mockup, gốc 10)
    var DESIGN_OUTER_CORNER_VISUAL_PX = 3.0;           // :222 (PANDOKU D, gốc 14)
    var CORNER_TL = 1, CORNER_TR = 2, CORNER_BR = 4, CORNER_BL = 8;   // :224-227
    var _DOUBLE_TAP_MARK_GRACE_MS = 1000;              // :237
    var _IDLE_INTERVAL = 5.0;                          // :243
    var CROSS_OUT_APPEAR_DURATION = 0.49;              // :244
    var _WIN_RED_MARK_TO_WHITE_ANIM = 'WinRedMarkToWhite';   // :245
    var BATCH_LAYER_NAME = 'CatBatchLayer';            // :293
    var CAT_LAYER_Z_INDEX = 3;                         // :299
    var _CAT_REVEAL_MUTE_FRAMES = 2;                   // :384
    // :410-424
    var _CAT_SPINE_CLIP_BY_ANIM = { CatIconAppear: 'Appear', CatIconIdle: 'idle', CatIconCry: 'cry',
        CatIconFrustrated: 'frustrated', CatIconAngry: 'anger1', CatIconAngry2: 'anger2', PreCat2: 'Appear',
        CatIconGreet: 'greet' };
    var _CAT_SPINE_LOOP_ANIMS = ['CatIconCry'];        // :426
    var CELL_FACE_NATIVE_PX = 100.0;                   // :1416
    var _MOUSE_MARK_ANIMS = ['MouseAppear1', 'MouseAppear2', 'MouseAppear3'];   // :1784
    var _AUTO_X_FILL_STROKE_ANIM = 'AutoXFillMode2';   // :1785
    var _FULFILL_STROKE_TRACK_RESTORE_CLIPS = ['CrossOutDisAppear', 'CrossOutAppear', 'CrossOutAppear_2', 'ErrorAppear',
        _AUTO_X_FILL_STROKE_ANIM, 'MouseAppear1', 'MouseAppear2', 'MouseAppear3', _WIN_RED_MARK_TO_WHITE_ANIM];   // :1789-1799
    var _MAPPABLE_BASES = ['CrossOutAppear', 'CrossOutAppear_2', 'ErrorAppear'];   // :1768-1772
    var _GEOM_PREFIXES = ['Crosses/CrossOut/NinePatchRect2:', 'Crosses/CrossOut/NinePatchRect:',
        'Crosses/RedCross/NinePatchRect2:', 'Crosses/RedCross/NinePatchRect:'];   // :1844-1849
    var _HALO_PULSE_DELAY = 0.05;                      // :2082
    var _HALO_SCALE_FROM = [0.5, 0.5], _HALO_SCALE_TO = [3.75, 3.75], _HALO_DURATION = 0.5;   // :2148-2150
    // MisplaceReactionConfig (misplace_reaction_config.gd:24-25)
    var TARGET_REACTION_ANIM_NAME = 'CatIconAngry', CONFLICT_REACTION_ANIM_NAME = 'CatIconAngry2';
    // A/B control
    var USE_FULFILL_ART = true;      // eliminate_effect 5: use_new_art() (eliminate_effect_config.gd:53-55)
    var ELIM_SUFFIX = '_G5';         // _map_eliminate_effect_anim: không squeeze, không cross_big, new art (cell_view.gd:1757-1765)
    var SINGLE_LINE = false;         // game_grid_ui = 0 (game_grid_ui_config.gd:27, :29-30)
    var GRID_BG_CORNER = 4;          // PANDOKU D: góc ô ngoài cùng nằm dưới khung tre (gốc 30). LAYOUT_BY_GROUP[0].bg_corner (game_grid_ui_config.gd:48), dùng ở cell_view.gd:1224
    var LEVELWIN_ENLARGED = false;   // levelwin_anim = 0 (levelwin_anim_config.gd:15)
    var MEOW_NONE = -1;              // meow_feedback_config.gd:23 (meow_feedback = 0: không có tiếng meo)
    var DEFAULT_COSTUME_ID = 1;      // costume_catalog.gd:26
    // CostumeCatalog.skin_for (costume_catalog.gd:102-137)
    var _SPINE_SKIN_BY_ASSET_INDEX = { 1: '4', 2: '5', 3: '3', 4: '11', 5: '2', 6: '10', 7: '8', 8: '14', 9: '7',
        10: '6', 11: '1', 12: '9', 13: '12', 14: '13' };
    var TRIAL_COSTUME_IDS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];   // costume_catalog.gd:32

    var _now = function () { return Date.now(); };
    var debug_gold_flash_bug = false;                  // static var :68

    // ------------------------------------------------------------------ tiện ích
    function roundG(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }      // round() Godot: nửa xa 0
    function isEqualApprox(a, b) {                     // Math::is_equal_approx (CMP_EPSILON 1e-5)
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }
    function hasPrefix(s, p) { return String(s).indexOf(p) === 0; }
    function hasSuffix(s, p) { s = String(s); return s.length >= p.length && s.substring(s.length - p.length) === p; }
    function kill(tw) { if (tw && tw.isValid()) tw.kill(); }
    function lerpColor(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; }
    function real(n) { return n && n.lazy ? n.real : n; }
    /** preload("res://...png") -> tài nguyên {$} trong bảng R của scene ô (dùng chung mọi ô). */
    function texRes(node, path) { return MDLayout.texRes(node, path); }
    /** Khoá MDStyleData của StyleBoxFlat như MDLayout.styleNode: "góc tl,tr,br,bl|viền l,t,r,b|bóng" (làm tròn). */
    function sbfKey(sb) {
        function g(k) { return Math.round(typeof sb[k] === 'number' ? sb[k] : 0); }
        return [g('corner_radius_top_left'), g('corner_radius_top_right'), g('corner_radius_bottom_right'),
            g('corner_radius_bottom_left')].join(',') + '|' + [g('border_width_left'), g('border_width_top'),
            g('border_width_right'), g('border_width_bottom')].join(',') + '|' + g('shadow_size');
    }

    // Animation không có track hình học nét X (fulfill) — dùng chung mọi ô; trạng thái tắt theo tên clip (_geomOff)
    var _geomOff = {};
    function isGeomTrack(path) {
        for (var i = 0; i < _GEOM_PREFIXES.length; i++) {
            var pre = _GEOM_PREFIXES[i];
            if (hasPrefix(path, pre)) {
                var prop = path.substring(pre.length);
                return hasPrefix(prop, 'size:') || hasPrefix(prop, 'position:') || prop === 'size';
            }
        }
        return false;
    }
    /** PANDOKU lag: mọi track value / bezier của animation a đều có trong R (RESET) — nhớ theo cặp (a, R). */
    function resetCovers(a, R) {
        if (!a || !R) return false;
        if (a === R) return true;
        if (a._mdRCfor === R) return a._mdRC;
        var have = R._mdPaths, i, t;
        if (!have) {
            have = {};
            for (i = 0; i < R.tracks.length; i++) {
                t = R.tracks[i];
                if (t.type === 'value' || t.type === 'bezier') have[t.path] = true;
            }
            R._mdPaths = have;
        }
        var ok = true;
        for (i = 0; i < a.tracks.length && ok; i++) {
            t = a.tracks[i];
            if ((t.type === 'value' || t.type === 'bezier') && !have.hasOwnProperty(t.path)) ok = false;
        }
        a._mdRCfor = R;
        a._mdRC = ok;
        return ok;
    }
    function noGeomOf(orig) {
        if (orig._mdNoGeom) return orig._mdNoGeom;
        var c = {}, k;
        for (k in orig) if (orig.hasOwnProperty(k) && k !== '_mdNoGeom' && k !== '_mdRCfor' && k !== '_mdRC' && k !== '_mdPaths') c[k] = orig[k];
        c.tracks = orig.tracks.filter(function (t) { return !isGeomTrack(t.path || ''); });
        c._mdOrig = orig;
        orig._mdNoGeom = c;
        return c;
    }

    // ------------------------------------------------------------------ hiệu ứng mèo (thay Spine mèo) / trang phục
    /*
     * PANDOKU (anh 06/11 chọn bỏ spine mèo trên ô): gốc mỗi gấu có SpineSprite maomi_fuor (504 xương) dưới CatIcon. Pandoku
     * đã xoá trắng thân mèo (ảnh tĩnh PandaHead) nên spine chỉ còn vẽ 3 sao lấp lánh (clip Appear) và mặt mèo khóc đè lên mặt
     * gấu (clip cry: mắt nhắm, mõm mèo mũi hồng, nước mắt bắn ngang trán) mà vẫn tính đủ 504 xương mỗi gấu (giật lúc thắng).
     * Thay bằng node nhẹ 'CatFx' cuối CatIcon (vẫn nằm ở _cat_spine để các nhánh gốc giữ nguyên):
     *   - sao: ảnh zy_xx gốc (panda_fx_star) chạy theo bảng khung nướng từ clip Appear (tools/md_cat_fx_bake.js, 60 khung / s,
     *     toạ độ Godot của CatIcon, lệch đỉnh < 0,01 đv so với spine) — y hình cũ;
     *   - khóc: PandaHead đổi sang ảnh gấu khóc (panda_piece_cry, Codex, cùng khung 142 x 131 với panda_piece) + 2 giọt nước
     *     mắt (ảnh cry_1 gốc dựng đứng, panda_fx_tear) nhỏ xuống từ đáy dòng lệ, lặp; clip khác / trả ô thì về ảnh thường.
     * Clip khác (idle, greet, frustrated, anger...) với skin mặc định không vẽ gì -> chỉ tắt hiệu ứng đang chạy. Trang phục
     * (dc_costume = 0) và tim (found_cat_animation = 0) Pandoku không bật.
     */
    var CAT_FX_CLIPS = { Appear: 1, Appear_heart: 1, Appear_heart_2: 1, anger1: 1, anger2: 1, cry: 1, frustrated: 1, greet: 1,
        idle: 1, sad: 1, shakehead: 1, surprise: 1 };     // tên animation của maomi_fuor.skel
    /** cell_view.gd:1012-1018 (clip có trong spine mèo gốc). */
    function hasCatSpineClip(clip) { return CAT_FX_CLIPS.hasOwnProperty(clip); }
    var FX_STAR_TEX = 'assets/sprites/game/panda_fx_star.webp';            // vùng nén zy_xx 116 x 117
    var FX_TEAR_TEX = 'assets/sprites/game/panda_fx_tear.webp';            // cry_1 dựng đứng (đuôi trên, đầu tròn dưới)
    var FX_CRY_HEAD_TEX = 'assets/sprites/game/panda_piece_cry.webp';      // gấu khóc, khung như panda_piece.png
    var FX_HEAD_PX = [142, 131];                       // khung ảnh panda_piece / panda_piece_cry (px)
    var FX_TEAR_PX = [25, 56];                         // ảnh giọt (px)
    var FX_TEAR_FROM = [[31.0, 103.0], [110.7, 103.0]];   // đáy dòng lệ trái / phải trên ảnh gấu khóc (px)
    // giọt: cỡ (scale Godot), rơi (px ảnh đầu), chu kỳ (s, giọt phải trễ nửa chu kỳ), phần chu kỳ lớn dần / bắt đầu mờ,
    // phần cao giọt chồng lên dòng lệ, giãn dọc lúc rơi
    var FX_TEAR = { scale: 0.5, fall: 16.0, period: 1.1, grow: 0.15, fade: 0.7, overlap: 0.25, stretch: 0.2 };
    // tools/md_cat_fx_bake.js: clip Appear 60 khung / s, khung = [x, y, góc rad, sx, sy, alpha] (Sprite2D centered), 0 = ẩn;
    // s = khung đầu của sao
    var FX_STARS = { dur: 1.3333, stars: [
        { s: 25, f: [[130.51,-101.41,0,0.125,0.125,0.5],[130.76,-101.47,0,0.25,0.25,1],[131.01,-101.53,0,0.375,0.375,1],[131.26,-101.6,0,0.5,0.5,1],[131.51,-101.66,0,0.625,0.625,1],[131.76,-101.72,0,0.75,0.75,1],[132.01,-101.78,0,0.875,0.875,1],[132.26,-101.85,0,1,1,1],[132.51,-101.91,0,1.125,1.125,1],[132.76,-101.97,0,1.25,1.25,1],[133.01,-102.03,0,1.375,1.375,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.26,-102.1,0,1.5,1.5,1],[133.18,-102.08,0,1.4591,1.4617,1],[132.86,-102,0,1.2998,1.313,1],[131.94,-101.79,0,0.8428,0.8865,0.5],[130.26,-101.4,0,0,0.1,0]] },
        { s: 33, f: [[114.23,-67.77,0,0.0375,0.0375,0.5],[114.31,-67.79,0,0.075,0.075,1],[114.38,-67.81,0,0.1125,0.1125,1],[114.46,-67.83,0,0.15,0.15,1],[114.53,-67.85,0,0.1875,0.1875,1],[114.61,-67.87,0,0.225,0.225,1],[114.68,-67.89,0,0.2625,0.2625,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.76,-67.9,0,0.3,0.3,1],[114.61,-67.88,0,0.225,0.25,0.75],[114.46,-67.85,0,0.15,0.2,0.5],[114.31,-67.83,0,0.075,0.15,0.25],[114.16,-67.8,0,0,0.1,0]] },
        { s: 25, f: [[106.5,-125.49,0,0.0356,0.0356,0.5],[106.58,-125.5,0,0.0712,0.0712,1],[106.65,-125.52,0,0.1067,0.1067,0.958],[106.72,-125.54,0,0.1423,0.1423,0.917],[106.79,-125.56,0,0.1779,0.1779,0.875],[106.86,-125.57,0,0.2135,0.2135,0.833],[106.93,-125.59,0,0.2491,0.2491,0.792],[107,-125.61,0,0.2847,0.2847,0.75],[107.07,-125.63,0,0.3203,0.3202,0.708],[107.14,-125.65,0,0.3558,0.3558,0.667],[107.22,-125.66,0,0.3914,0.3914,0.625],[107.29,-125.68,0,0.427,0.427,0.583],[107.29,-125.68,0,0.427,0.427,0.542],[107.29,-125.68,0,0.427,0.427,0.5],[107.29,-125.68,0,0.427,0.427,0.458],[107.29,-125.68,0,0.427,0.427,0.417],[107.2,-125.66,0,0.3843,0.3843,0.375],[107.12,-125.64,0,0.3416,0.3416,0.333],[107.03,-125.62,0,0.2989,0.2989,0.292],[106.95,-125.6,0,0.2562,0.2562,0.25],[106.86,-125.57,0,0.2135,0.2135,0.208],[106.77,-125.55,0,0.1708,0.1708,0.167],[106.69,-125.53,0,0.1281,0.1281,0.125],[106.6,-125.51,0,0.0854,0.0854,0.083],[106.52,-125.49,0,0.0427,0.0427,0.042],[106.43,-125.47,0,0,0,0]] }
    ] };
    var FX_STARS_END = Math.ceil(FX_STARS.dur * 60);   // khung cuối clip (sau đó sao ẩn hết)
    /** Node Godot dựng bằng code dưới parent (gắn, z, transform, _ready). tex: ảnh của Sprite2D. */
    function fxNode(parent, name, type, tex) {
        var P = tex ? { texture: { $: 0 }, visible: false } : {};
        var n = new MDLayout.Node({ n: name, t: type, p: P }, { R: tex ? [{ k: 'tex', path: tex }] : [] }, null);
        parent.gAdd(n);
        n.applyZ();
        n._applyXf();
        n.layoutTree();
        MDLayout.runReady(n);
        return n;
    }
    /** CatFx dưới CatIcon (sau PandaHead -> vẽ trên đầu gấu như spine cũ) + 3 sao ẩn; nước mắt dựng lúc khóc lần đầu. */
    function newCatFx(icon) {
        var fx = fxNode(icon, 'CatFx', 'Node2D');
        var st = fx._fxStars = { node: fxNode(fx, 'Stars', 'Node2D'), sp: [], t: 0, on: false };
        for (var i = 0; i < FX_STARS.stars.length; i++) st.sp.push(fxNode(st.node, 'Star' + i, 'Sprite2D', FX_STAR_TEX));
        return fx;
    }
    function lerp(a, b, u) { return a + (b - a) * u; }
    function fxStarsTick(st, dt) {
        st.t += dt;
        var f = st.t * 60, f0 = Math.floor(f), u = f - f0, done = f0 >= FX_STARS_END;
        for (var i = 0; i < st.sp.length; i++) {
            var sp = st.sp[i], d = FX_STARS.stars[i], k = f0 - d.s, a = !done && k >= 0 && k < d.f.length ? d.f[k] : 0;
            if (!a) {
                if (sp._fxOn) { sp._fxOn = false; sp.setVisibleG(false); }
                continue;
            }
            var b = k + 1 < d.f.length && d.f[k + 1] ? d.f[k + 1] : a;
            if (!sp._fxOn) { sp._fxOn = true; sp.setVisibleG(true); }
            sp.setPos(lerp(a[0], b[0], u), lerp(a[1], b[1], u));
            sp.setRotG(lerp(a[2], b[2], u));
            sp.setScaleG(lerp(a[3], b[3], u), lerp(a[4], b[4], u));
            sp.setModulate([1, 1, 1, lerp(a[5], b[5], u)]);
        }
        if (done) fxStarsStop(st);
    }
    function fxStarsStop(st) {
        if (!st) return;
        st.on = false;
        st.node.setProcess(null);
        for (var i = 0; i < st.sp.length; i++) if (st.sp[i]._fxOn) { st.sp[i]._fxOn = false; st.sp[i].setVisibleG(false); }
    }
    /** Clip Appear: chạy sao từ đầu (đang chạy thì làm lại, như set_animation). */
    function fxStarsPlay(st) {
        st.t = 0;
        st.on = true;
        st.node.setProcess(function (dt) { fxStarsTick(st, dt); });
    }
    function fxTearsTick(tr, dt) {
        var T = FX_TEAR;
        tr.t += dt;
        for (var i = 0; i < 2; i++) {
            var sp = tr.sp[i], ph = tr.t / T.period - i * 0.5;
            if (ph < 0) continue;
            ph -= Math.floor(ph);
            var sc = 1, dy = 0, al = 1, v = 0;
            if (ph < T.grow) sc = ph / T.grow;
            else {
                v = (ph - T.grow) / (1 - T.grow);
                dy = v * v * T.fall;
                if (v > T.fade) al = 1 - (v - T.fade) / (1 - T.fade);
            }
            var s = T.scale * sc, sy = s * (1 + T.stretch * v);
            if (!sp._fxOn) { sp._fxOn = true; sp.setVisibleG(true); }
            sp.setPos(tr.from[i][0], tr.from[i][1] + dy * tr.k + FX_TEAR_PX[1] * sy * (0.5 - T.overlap));
            sp.setScaleG(s, sy);
            sp.setModulate([1, 1, 1, al]);
        }
    }
    /** Mặt khóc của gấu (clip cry) bật / tắt: đổi ảnh PandaHead + giọt nước mắt lặp. */
    function fxCry(cell, fx, on) {
        if (!!fx._fxCry === on) return;
        var icon = real(cell._cat_icon), head = icon && !icon.lazy ? icon.find('PandaHead') : null;
        if (head && head.lazy) head = head.need();
        if (on && !head) return;                       // ô không có đầu gấu: không có chỗ đặt mặt khóc
        fx._fxCry = on;
        var tr = fx._fxTears, i;
        if (on) {
            if (head._fxTex0 === undefined) head._fxTex0 = head.P.texture;
            head.setProp('texture', texRes(head, FX_CRY_HEAD_TEX));
            if (!tr) {
                tr = fx._fxTears = { node: fxNode(fx, 'Tears', 'Node2D'), sp: [], t: 0, from: [], k: 1 };
                for (i = 0; i < 2; i++) tr.sp.push(fxNode(tr.node, 'Tear' + i, 'Sprite2D', FX_TEAR_TEX));
            }
            // đáy dòng lệ theo vị trí / cỡ hiện tại của PandaHead (Sprite2D centered)
            tr.k = head.gsy;
            tr.from = FX_TEAR_FROM.map(function (p) {
                return [head.gx + (p[0] - FX_HEAD_PX[0] / 2) * head.gsx, head.gy + (p[1] - FX_HEAD_PX[1] / 2) * head.gsy];
            });
            tr.t = 0;
            tr.node.setProcess(function (dt) { fxTearsTick(tr, dt); });
            return;
        }
        if (head && head._fxTex0 !== undefined) head.setProp('texture', head._fxTex0);
        if (tr) {
            tr.node.setProcess(null);
            for (i = 0; i < tr.sp.length; i++) if (tr.sp[i]._fxOn) { tr.sp[i]._fxOn = false; tr.sp[i].setVisibleG(false); }
        }
    }
    /** CostumeCatalog.skin_for (costume_catalog.gd:132-137) */
    function skinFor(id) {
        if (id === DEFAULT_COSTUME_ID) return '0';
        if (TRIAL_COSTUME_IDS.indexOf(id) < 0) return 'default';
        var s = _SPINE_SKIN_BY_ASSET_INDEX[id - 1];
        return s === undefined ? 'default' : s;
    }
    /** CostumeSkin.apply (costume_skin.gd:32-47) */
    function applyCostume(spine, costume_id) {
        if (!spine || spine._gdead || !spine.get_skeleton) return;
        var skeleton = spine.get_skeleton();
        if (!skeleton) return;
        var data = spine.get_skeleton_data_res();
        if (!data) return;
        var name = skinFor(costume_id);
        var skin = name ? data.find_skin(name) : null;
        skeleton.set_skin(skin);
        skeleton.set_slots_to_setup_pose();
        spine.update_skeleton(0.0);
    }

    // ------------------------------------------------------------------ CellView
    function CellView(node) {
        this.node = node;
        var P = node.P;
        this._region_color = P._region_color && P._region_color.c ? P._region_color.c.slice() : [1, 1, 1, 1];   // :136
        this._state = EMPTY;
        this._cat_visual_revealed = false;
        this._dim_alpha = 1.0;
        this._dim_target_alpha = 1.0;
        this._dim_tween = null;
        this._use_hard_bg = false;
        this._pattern_tex = null;           // đường dẫn ảnh hoa văn (Texture2D gốc)
        this._pattern_on = false;
        this._pattern_keep = false;
        this._pattern_base_color = [1, 1, 1, 1];
        this._round_corners_mask = 0;
        this._last_container_scale = 1.0;
        this._last_board_size = 0;
        this._ever_marked_x = false;
        this._ever_errored = false;
        this._mark_entered_time_ms = -1;
        this._ever_marked_x_snapshot = false;
        this._idle_timer = null;            // Timer 5 s lặp (:250, :439-444) = MDUI.after(5, fn, 5)
        this._cat_cry_loop = false;
        this._custom_appear_clip = '';
        this._cat_spine = null;
        this._cat_proxy = null;
        this._cat_batching_suspended = false;
        this._cat_batch_resume_streak = 0;
        this._cat_batch_win_hold = false;
        this._cat_hide_prepared = false;
        this._cat_reveal_mute_frames = 0;
        this._cat_reveal_muted = false;
        this._pending_spine_clip = '';
        this._pending_spine_loop = false;
        this._pending_spine_seek_end = false;
        this._pending_spine_dirty = false;
        this._cat_costume_id = DEFAULT_COSTUME_ID;
        this._hint_tween = null;
        this._frame_tween = null;
        this._preview_tween = null;
        this._win_scale_tween = null;
        this._halo_tween = null;
        this._idle_frozen = false;
        this._grid_glow_loop = '';
        this._grid_glow_loop_hooked = false;
        this._grid_glow_2_hooked = false;
        this._stroke_region_baseline = null;
        this._stroke_region_captured = false;
        this._blast_fx_by_tier = {};
        this._bg_key = '';
        this._red_key = '';
    }
    CellView.prototype = {
        _isCellView: true,

        /** cell_view.gd:431-462 */
        _ready: function () {
            var n = this.node, self = this;
            this._bg = n.find('BgPanel/BgPanel');
            this._glow = n.find('Glows/Glow');
            this._glow2 = n.find('Glows/Glow2');
            this._glow4 = n.find('Glows/Glow4');
            this._anim_node = n.find('AnimationPlayer');
            this._anim = this._anim_node.anim();
            this._cross = n.find('Crosses/CrossOut');
            this._cross_np1 = n.find('Crosses/CrossOut/NinePatchRect');
            this._cross_np2 = n.find('Crosses/CrossOut/NinePatchRect2');
            this._red_cross = n.find('Crosses/RedCross');
            this._red_cross_np1 = n.find('Crosses/RedCross/NinePatchRect');
            this._red_cross_np2 = n.find('Crosses/RedCross/NinePatchRect2');
            this._draft_cross_sprite = n.find('Crosses/PromptCrossOut/White');
            this._auto_x_fill_cross_sprite = n.find('Crosses/AutoXFillMode/White');
            this._hint_light = n.find('Frames/HighLight');
            this._cat_icon = n.find('CatIcon');
            this._collect_node = n.find('CollectPlayer');
            this._glow_node = n.find('GlowPlayer');
            this._collect_player = this._collect_node ? this._collect_node.anim() : null;
            this._glow_player = this._glow_node ? this._glow_node.anim() : null;
            this._cat_prompt = n.find('CatPrompt');
            this._prompt_frame = n.find('Frames/PromptFrame');
            this._prompt_cross_out = n.find('Crosses/PromptCrossOut');
            this._pattern = n.find('BgPanel/Pattern');
            this._red_rect = n.find('BgPanel/BgRed/RedRecttangle2');
            this._mouse = n.find('Mouse');
            this.set_corner_radius_compensated(1.0);
            this._update_bg();
            // _idle_timer tạo lúc start (MDUI.after); _on_anim_started (:445, :2368-2372) chỉ in log bản debug — bỏ
            this._anim_node.on('animation_finished', function (name) { self._on_anim_finished(name); });
            // _set_children_mouse_ignore(self) (:448): hook dựng node bên dưới (mouseIgnoreHook)
            this._cat_proxy = this._cat_icon;                    // :460
            this._reset_to_empty_baseline();
        },

        // ---------------------------------------------------------------- AnimationPlayer
        /** play() qua lib đã đồng bộ track hình học (thay track_set_enabled trên tài nguyên dùng chung). */
        _play: function (name) {
            this._lib_sync(name);
            this._anim.play(name);
        },
        _lib_sync: function (name) {
            var off = _geomOff[name];
            if (off === undefined) return;
            var p = this._anim, cur = p.lib[name];
            if (!cur) return;
            var orig = cur._mdOrig || cur;
            var want = off ? noGeomOf(orig) : orig;
            if (cur === want) return;
            p.lib[name] = want;
            if (p._cache) delete p._cache[name];
            if (p.cur === cur) { p.cur = want; p._lastKey = {}; }
        },
        /**
         * PANDOKU lag: stop() + play('RESET') liền nhau — stop() áp trạng thái đầu của animation đang gán rồi RESET (68 track)
         * áp đè ngay: animation đang gán chỉ có track RESET cũng có (hoặc chính RESET) thì stop(true) (vị trí về đầu như cũ,
         * bỏ lần áp thừa); còn lại stop() như cũ.
         */
        _stop_play_reset: function () {
            var p = this._anim;
            if (resetCovers(p.cur, p.lib.RESET)) p.stop(true); else p.stop();
            this._play('RESET');
        },
        /** AnimationPlayer.advance(dt): MDAnim áp ngay lúc play nên advance(0) không cần làm gì. */
        _advance: function (dt) {
            if (dt > 0 && this._anim.isPlaying()) this._anim.update(dt);
        },
        _current_animation: function () { return this._anim.isPlaying() ? this._anim.name : ''; },

        // ---------------------------------------------------------------- Spine mèo
        /**
         * cell_view.gd:535-640 — gốc: tạo (hoặc lấy từ pool của BoardView) SpineSprite mèo dưới CatIcon. PANDOKU 06/11: node
         * hiệu ứng CatFx (xem mục hiệu ứng mèo) dựng một lần mỗi ô, giữ lại dưới CatIcon khi trả ô (release_cat_spine).
         */
        _ensure_cat_spine: function () {
            if (this._cat_spine && !this._cat_spine._gdead) return true;
            if (!this._cat_proxy) return false;
            var icon = this._cat_icon.lazy ? this._cat_icon.need() : this._cat_icon;
            if (!icon) return false;
            var spine = this._cat_fx_node;
            if (!spine || spine._gdead || spine.gParent !== icon) spine = this._cat_fx_node = newCatFx(icon);
            spine.setProp('scale', [1, 1]);
            this._cat_spine = spine;
            this._cat_batching_suspended = false;                 // :595-597
            this._cat_batch_resume_streak = 0;
            this._cat_hide_prepared = false;
            this._begin_cat_reveal_mute();                        // :603
            if (this._cat_batch_win_hold) this._suspend_cat_batching_for_transform();
            applyCostume(spine, this._cat_costume_id);            // :610
            this._apply_cat_spine_now('idle', false, false);      // :614
            var self = this;
            spine.setProcess(function () { self._sync_cat_proxy(); });   // frame_pre_draw (:632-635)
            this._sync_cat_proxy();                               // :639
            return true;
        },
        /** cell_view.gd:644-725 — phần còn lại sau khi bỏ chép transform: đếm khung tắt tiếng + áp clip chờ. */
        _sync_cat_proxy: function () {
            var sp = this._cat_spine;
            if (!sp || sp._gdead) return;
            if (this._cat_reveal_mute_frames > 0) {
                this._cat_reveal_mute_frames -= 1;
                this._cat_reveal_muted = true;
                sp.setProp('scale', [0, 0]);
            } else if (this._cat_reveal_muted) {
                this._cat_reveal_muted = false;
                sp.setProp('scale', [1, 1]);
            }
            this._flush_pending_cat_spine();
            if (!this._cat_reveal_muted && this._cat_reveal_mute_frames === 0) sp.setProcess(null);
        },
        /** cell_view.gd:732-736 (ghép lô Spine — không có ở bản clone) */
        _suspend_cat_batching_for_transform: function () { this._cat_batching_suspended = true; },
        /** cell_view.gd:746-750 */
        hold_cat_batching_off_for_win: function () {
            this._cat_batch_win_hold = true;
            this._cat_batch_resume_streak = 0;
            if (this._cat_spine) this._suspend_cat_batching_for_transform();
        },
        /** cell_view.gd:776-781 */
        prepare_cat_for_hide: function () {
            if (!this._cat_spine) return;
            this._cat_hide_prepared = true;
            this._cat_batch_resume_streak = 0;
            this._suspend_cat_batching_for_transform();
        },
        /** cell_view.gd:807-811 */
        _set_cat_modulate: function (color) {
            if (this._cat_proxy) this._cat_proxy.setProp('modulate', { c: color.slice() });
            if (this._cat_icon && this._cat_icon !== this._cat_proxy) this._cat_icon.setProp('modulate', { c: color.slice() });
        },
        /** cell_view.gd:816-823 */
        _cat_xform_target: function () { return this._cat_proxy || this._cat_icon; },
        _set_cat_scale: function (v) {
            var t = this._cat_xform_target();
            if (t) t.setProp('scale', v.slice());
        },
        /** cell_view.gd:841-842 */
        has_cat_spine: function () { return !!(this._cat_spine && !this._cat_spine._gdead); },
        /**
         * PANDOKU lag (05/11, anh: "double click hiện gấu mới ... vẫn bị giật, có thể load trước"): đo BlueStacks mỗi lần
         * đặt gấu _ensure_cat_spine 23-40 ms (mở CatIcon lười + gắn Spine phụ kiện + skin + idle) + mở lười 3 emitter hạt
         * EffectCatIconAppear2 ~11 ms. Trang game gọi cho các ô thuộc lời giải sau hoạt cảnh vào bàn (mỗi lượt một ô): làm
         * trước đúng hai việc đó khi ô còn trống — CatIcon ẩn (visible false, alpha 0) nên không lộ gì; lúc đặt gấu
         * _ensure_cat_spine thấy spine có sẵn. Emitter chỉ mở node (không attach: attach theo emitting mặc định có thể phát
         * ngầm). Trả true nếu đã làm việc.
         */
        prewarm_cat: function () {
            if (this.node._gdead || this._state === CAT) return false;
            var did = false, fx = this.node.find('EffectCatIconAppear2');
            if (fx && fx.lazy) { fx = fx.need(); did = true; }
            if (fx && !fx.lazy) {
                for (var i = 0; i < fx.gChildren.length; i++) if (fx.gChildren[i].lazy) { fx.gChildren[i].need(); did = true; }
            }
            if (!this.has_cat_spine() && this._ensure_cat_spine()) did = true;
            return did;
        },
        /** cell_view.gd:853-880 — gốc: trả spine về pool của BoardView hoặc huỷ; PANDOKU 06/11: tắt hiệu ứng CatFx. */
        release_cat_spine: function () {
            var spine = this._cat_spine;
            this._cat_spine = null;
            this._pending_spine_dirty = false;
            this._cat_hide_prepared = false;
            this._cat_batching_suspended = false;
            this._cat_batch_resume_streak = 0;
            this._cat_reveal_mute_frames = 0;
            this._cat_reveal_muted = false;
            this._cat_batch_win_hold = false;
            if (!spine || spine._gdead) return;
            spine.setProcess(null);
            // PANDOKU 06/11: CatFx nằm lại dưới CatIcon cho lần sau (_ensure_cat_spine) — chỉ tắt sao / mặt khóc
            fxStarsStop(spine._fxStars);
            fxCry(this, spine, false);
        },
        /** cell_view.gd:891-895 */
        _drive_cat_spine: function (clip, seek_end) {
            var spine_clip = _CAT_SPINE_CLIP_BY_ANIM[clip];
            if (!spine_clip) return;
            this._request_cat_spine(spine_clip, _CAT_SPINE_LOOP_ANIMS.indexOf(clip) >= 0, !!seek_end);
        },
        /** cell_view.gd:911-915 */
        _drive_cat_spine_with_override: function (default_clip, spine_override) {
            if (spine_override && hasCatSpineClip(spine_override)) {
                this._request_cat_spine(spine_override, false, false);
                return;
            }
            this._drive_cat_spine(default_clip);
        },
        /** cell_view.gd:919-920 */
        _reset_cat_spine_idle: function () { this._request_cat_spine('idle', false, false); },
        /** cell_view.gd:940-947 (+ frame_pre_draw: áp ngay khi spine đã có) */
        _request_cat_spine: function (spine_clip, loop, seek_end) {
            this._pending_spine_clip = spine_clip;
            this._pending_spine_loop = loop;
            this._pending_spine_seek_end = seek_end;
            this._pending_spine_dirty = true;
            if (this._state === CAT && this.node.isVisibleInTree() && !this.has_cat_spine()) this._ensure_cat_spine();
            if (this.has_cat_spine()) this._flush_pending_cat_spine();
        },
        /** cell_view.gd:954-958 */
        _flush_pending_cat_spine: function () {
            if (!this._pending_spine_dirty) return;
            this._pending_spine_dirty = false;
            this._apply_cat_spine_now(this._pending_spine_clip, this._pending_spine_loop, this._pending_spine_seek_end);
        },
        /** cell_view.gd:961-978 */
        _apply_cat_spine_now: function (spine_clip, loop, seek_end) {
            var spine = this._cat_spine;
            if (!spine || spine._gdead) return;
            if (!hasCatSpineClip(spine_clip)) return;
            spine._fxClip = spine_clip;                           // clip / lặp đang áp (test đọc)
            spine._fxLoop = !!loop;
            // PANDOKU 06/11: clip spine mèo -> CatFx (cry = mặt khóc lặp; Appear* = sao, tua tới cuối thì sao đã tắt)
            fxCry(this, spine, spine_clip === 'cry');
            if (hasPrefix(spine_clip, 'Appear') && !seek_end) fxStarsPlay(spine._fxStars);
            else fxStarsStop(spine._fxStars);
        },
        /** cell_view.gd:995-1002 */
        _begin_cat_reveal_mute: function () {
            this._cat_reveal_mute_frames = _CAT_REVEAL_MUTE_FRAMES;
            if (!this._cat_spine) return;
            this._cat_reveal_muted = true;
            this._cat_spine.setProp('scale', [0, 0]);
            this._cat_batch_resume_streak = 0;
            this._suspend_cat_batching_for_transform();
        },
        /** cell_view.gd:1033-1037 */
        set_cat_costume: function (costume_id) {
            this._cat_costume_id = costume_id;
            if (!this.has_cat_spine()) return;
            applyCostume(this._cat_spine, costume_id);
        },
        /**
         * PANDOKU lag (06/11, anh: "kéo 1 hàng x ... vẫn giật"): đo BlueStacks ô bị X lần đầu mở lười NinePatchRect /
         * NinePatchRect2 / Glow (3-11 ms mỗi node) ngay trong lúc kéo. Dựng trước mọi node mà clip X / gỡ X / X sai đụng tới
         * (chỉ mở node — thuộc tính giữ nguyên, node ẩn vẫn ẩn). Trả true nếu đã làm việc.
         */
        prewarm_cross: function () {
            if (this.node._gdead || this._md_cross_warm) return false;
            var ap = this.node.find('AnimationPlayer');
            if (ap && ap.lazy) ap = ap.need();
            var p = ap && ap.anim ? ap.anim() : null, root = p ? p.root() : null;
            if (!root) { this._md_cross_warm = true; return false; }
            // PANDOKU lag (16/11): mỗi lượt dựng MỘT node (dựng cả ô 7 node = 60-130 ms JS thông dịch một khung -> giật đều
            // sau khi vào màn); chỉ node của nét X (CrossOut NinePatch + 2 quầng Glows) — ErrorAppear (khung / X đỏ, tim vỡ) hiếm
            // gặp, để dựng lười lúc đặt sai. Hết node lười mới đánh dấu xong.
            var names = ['CrossOutAppear' + ELIM_SUFFIX, 'CrossOutAppear_2' + ELIM_SUFFIX, 'CrossOutDisAppear'], seen = {};
            for (var i = 0; i < names.length; i++) {
                var a = p.get(names[i]);
                if (!a) continue;
                for (var j = 0; j < a.tracks.length; j++) {
                    var path = a.tracks[j].path || '', cl = path.indexOf(':'), np = cl >= 0 ? path.substring(0, cl) : path;
                    if (seen[np]) continue;
                    seen[np] = 1;
                    var n = root.find(np || '.');
                    if (n && n.lazy && n.need()) return true;
                }
            }
            this._md_cross_warm = true;
            return false;
        },
        /** Spine mèo hiện tại (cell_view.gd:102-103: get_cat_icon trả _cat_spine). */
        get_cat_icon: function () { return this._cat_spine; },
        /** cell_view.gd:108-109 */
        get_appear_particles: function () { return this.node.find('EffectCatIconAppear2'); },

        // ---------------------------------------------------------------- trạng thái nền
        /** cell_view.gd:1044-1139 — đưa ô về trống (mọi hiệu ứng, tween, timer). */
        _reset_to_empty_baseline: function () {
            kill(this._hint_tween); this._hint_tween = null;
            kill(this._frame_tween); this._frame_tween = null;
            kill(this._preview_tween); this._preview_tween = null;
            this._cat_batch_win_hold = false;
            this._cat_batching_suspended = false;
            this._cat_batch_resume_streak = 0;
            this._cat_hide_prepared = false;
            this.reset_grid_blast();
            this._idle_stop();
            this._stop_play_reset();
            this._advance(0.0);
            this._reset_cat_spine_idle();
            if (this._mouse) this._mouse.setProp('visible', false);
            this.reset_collect_glow();
            this._glow.setProp('visible', false);
            this._glow2.setProp('visible', false);
            if (LEVELWIN_ENLARGED) {                              // :1091-1094 (levelwin_anim = 0: bỏ)
                kill(this._win_scale_tween);
                this._set_cat_scale(_CAT_ICON_BASE_SCALE);
            }
            this._cross.setProp('visible', false);
            this._hint_light.setProp('visible', false);
            this._prompt_frame.setProp('visible', false);
            this._prompt_frame.setProp('modulate:a', 1.0);
            this._cat_prompt.setProp('modulate', { c: [1, 1, 1, 1] });
            this._cat_prompt.setProp('scale', [1, 1]);
            this._bg.setProp('modulate:a', 1.0);
            this._kill_dim_tween();
            this._dim_alpha = 1.0;
            this._dim_target_alpha = 1.0;
            this._apply_dim_visuals();
            this._apply_draft_visual(EMPTY);
            this._state = EMPTY;
            this._cat_cry_loop = false;
            this._custom_appear_clip = '';
            this.reset_clap_tracking();
            this.node.find('Glows').setProp('visible', false);
            if (!debug_gold_flash_bug) {                          // :1134-1139
                var cg = this.node.find('Glows/CatGlow');
                if (cg) {
                    cg.setProp('emitting', false);
                    var rc = real(cg);                            // chưa từng phát (chỗ giữ lười) thì không có gì để xoá
                    if (rc && rc.particles && rc.particles.restart) rc.particles.restart();
                    cg.setProp('emitting', false);
                }
            }
        },
        /** cell_view.gd:1145-1168 — game_grid_ui = 0: track nảy BgPanel:scale giữ bật như .tscn, không làm gì. */
        _apply_bounce_for_anim: function (anim_name) {
            if (!SINGLE_LINE) return;
        },
        /** cell_view.gd:183-184 */
        set_use_hard_bg: function (value) { this._use_hard_bg = value; },
        /** Tham số ShaderMaterial nền (cell_view.gd:187-196): size_px + corner_radius (Vector4 tl, tr, br, bl). */
        _set_bg_material: function (tl, tr, br, bl) {
            // shader cứng (cell_bg_round_hard.gdshader, :175) chỉ dùng ở single line — không có ở nhóm control
            var key = tl + ',' + tr + ',' + br + ',' + bl;
            if (this._bg_key === key) return;
            this._bg_key = key;
            MDLayout.setShaderParam(this._bg, 'size_px', _BG_SIZE_PX.slice());
            MDLayout.setShaderParam(this._bg, 'corner_radius', { t: 'Vector4', v: [tl, tr, br, bl] });
        },
        /** cell_view.gd:1177-1180 */
        set_corner_radius: function (rad) {
            if (!this._bg) return;
            this._set_bg_material(rad, rad, rad, rad);
        },
        /** cell_view.gd:1183-1199 */
        _apply_corner_radius: function (base_rad, outer_rad) {
            if (!this._bg) return;
            var m = this._round_corners_mask;
            var c_tl = (m & CORNER_TL) ? outer_rad : base_rad;
            var c_tr = (m & CORNER_TR) ? outer_rad : base_rad;
            var c_br = (m & CORNER_BR) ? outer_rad : base_rad;
            var c_bl = (m & CORNER_BL) ? outer_rad : base_rad;
            this._set_bg_material(c_tl, c_tr, c_br, c_bl);
            if (this._red_rect) this._set_red_rect_radius([c_tl, c_tr, c_br, c_bl]);
        },
        /** StyleBoxFlat "panel" của RedRecttangle2 (resource_local_to_scene): bán kính 4 góc (cell_view.gd:1193-1199). */
        _set_red_rect_radius: function (rads) {
            var key = rads.join(',');
            if (this._red_key === key || this._red_miss === key) return;    // PANDOKU lag: thiếu khoá đã biết -> thôi
            var rr = this._red_rect, cur = rr.get('theme_override_styles/panel');
            var sb = cur ? rr.res(cur) : null;
            if (!sb || sb.k !== 'sbf') return;
            var probe = {}, k;
            for (k in sb) if (sb.hasOwnProperty(k)) probe[k] = sb[k];
            probe.corner_radius_top_left = rads[0];
            probe.corner_radius_top_right = rads[1];
            probe.corner_radius_bottom_right = rads[2];
            probe.corner_radius_bottom_left = rads[3];
            // mặt nạ StyleBox nướng sẵn (MDStyleData) chỉ có bán kính của .tscn (10): thiếu khoá thì giữ góc đang có
            // (vẽ thiếu khoá = log "thieu stylebox" + không vẽ gì)
            if (typeof MDStyleData === 'undefined' || !MDStyleData[sbfKey(probe)]) { this._red_miss = key; return; }
            this._red_key = key;
            rr.setProp('theme_override_styles/panel:corner_radius_top_left', rads[0]);
            rr.setProp('theme_override_styles/panel:corner_radius_top_right', rads[1]);
            rr.setProp('theme_override_styles/panel:corner_radius_bottom_right', rads[2]);
            rr.setProp('theme_override_styles/panel:corner_radius_bottom_left', rads[3]);
        },
        /** cell_view.gd:1203-1205 */
        set_round_corners: function (mask) {
            this._round_corners_mask = mask;
            this.set_corner_radius_compensated(this._last_container_scale, this._last_board_size);
        },
        /** cell_view.gd:1210-1226 — bán kính góc bù theo scale của BoardView để nhìn thấy đúng 10 px. */
        set_corner_radius_compensated: function (container_scale, board_size) {
            if (board_size === undefined) board_size = 0;
            if (!this._bg || container_scale <= 0.0) return;
            this._last_container_scale = container_scale;
            this._last_board_size = board_size;
            var rad = Math.max(1, roundG(DESIGN_CORNER_VISUAL_PX / container_scale));
            // game_grid_ui = 0: không different_corners / single_line / reduce_spacing (:1219-1222)
            var outer_visual_px = GRID_BG_CORNER;                 // :1224
            var outer_rad = Math.max(1, roundG(outer_visual_px / container_scale));
            this._apply_corner_radius(rad, outer_rad);
        },
        /** cell_view.gd:1228-1233 */
        set_region_color: function (color) {
            this._region_color = color.slice();
            this._update_bg();
        },
        get_region_color: function () { return this._region_color.slice(); },
        /** cell_view.gd:1249-1267 — grid_blast = 0: blast_tier luôn 0 (board_view.gd:1285-1291), không bao giờ gọi. */
        play_grid_blast: function (tier) {},
        /** cell_view.gd:1339-1345 */
        reset_grid_blast: function () {},

        // ---------------------------------------------------------------- mờ vùng (cat_found_grid)
        /** cell_view.gd:1359-1371 */
        set_dim_alpha: function (alpha, animated) {
            alpha = Math.max(0.0, Math.min(1.0, alpha));
            if (isEqualApprox(this._dim_target_alpha, alpha)) return;
            this._dim_target_alpha = alpha;
            this._kill_dim_tween();
            if (!animated) {
                this._dim_alpha = alpha;
                this._apply_dim_visuals();
                return;
            }
            var self = this;
            this._dim_tween = MDTween.create(this.node);
            this._dim_tween.tweenMethod(function (a) { self._apply_dim_alpha_frame(a); }, this._dim_alpha, alpha, _DIM_TWEEN_SEC)
                .setTrans(MDTween.TRANS.LINEAR);
        },
        /** cell_view.gd:1374-1376 */
        _apply_dim_alpha_frame: function (a) {
            this._dim_alpha = a;
            this._apply_dim_visuals();
        },
        /** cell_view.gd:1383-1386 */
        _apply_dim_visuals: function () {
            this._update_bg();
            this._update_pattern_color();
            this._update_red_cross_dim();
        },
        /** cell_view.gd:1402-1407 */
        _update_red_cross_dim: function () {
            var shown = lerpColor(_RED_CROSS_BASE_COLOR, _RED_CROSS_DIM_TARGET, 1.0 - this._dim_alpha);
            if (this._red_cross_np1) this._red_cross_np1.setProp('modulate', { c: shown.slice() });
            if (this._red_cross_np2) this._red_cross_np2.setProp('modulate', { c: shown.slice() });
        },
        /** cell_view.gd:1409-1412 */
        _kill_dim_tween: function () { kill(this._dim_tween); this._dim_tween = null; },
        /** cell_view.gd:1430-1450 */
        apply_cell_face_px: function (px) {
            var half = px * 0.5;
            if (this._bg) {
                this._bg.setProp('offset_left', -half);
                this._bg.setProp('offset_top', -half);
                this._bg.setProp('offset_right', half);
                this._bg.setProp('offset_bottom', half);
            }
            var red_root = this.node.find('BgPanel/BgRed');
            if (red_root) {
                var inset = (CELL_FACE_NATIVE_PX - px) * 0.5;
                red_root.setProp('offset_left', inset);
                red_root.setProp('offset_top', inset);
                red_root.setProp('offset_right', inset + px);
                red_root.setProp('offset_bottom', inset + px);
            }
            if (this._red_rect) {
                this._red_rect.setProp('offset_left', 0.0);
                this._red_rect.setProp('offset_top', 0.0);
                this._red_rect.setProp('offset_right', px);
                this._red_rect.setProp('offset_bottom', px);
            }
        },

        // ---------------------------------------------------------------- hoa văn (chế độ mù màu)
        /** cell_view.gd:1457-1463 — texture = đường dẫn ảnh pattern_icon (board_view.gd:116-129). */
        configure_pattern: function (texture, color) {
            this._pattern_tex = texture || null;
            this._pattern_base_color = color.slice();
            if (this._pattern) this._update_pattern_color();
            this._refresh_pattern_visibility();
        },
        /** cell_view.gd:1466-1469 */
        _update_pattern_color: function () {
            if (!this._pattern) return;
            var b = this._pattern_base_color;
            this._pattern.setProp('modulate', { c: [b[0], b[1], b[2], b[3] * this._dim_alpha] });
        },
        /** cell_view.gd:1472-1475 */
        set_pattern_mode: function (on, keep_on_filled) {
            this._pattern_on = !!on;
            this._pattern_keep = !!keep_on_filled;
            this._refresh_pattern_visibility();
        },
        get_pattern_tex: function () { return this._pattern_tex; },
        get_pattern_color: function () { return this._pattern_base_color.slice(); },
        is_pattern_on: function () { return this._pattern_on; },
        /** cell_view.gd:1491-1496 (ảnh gán lúc hiện, xem đầu file) */
        _refresh_pattern_visibility: function () {
            if (!this._pattern) return;
            var show_it = this._pattern_on && !!this._pattern_tex && (this._state === EMPTY || this._pattern_keep);
            if (show_it) {
                var cur = this._pattern.get('texture'), r = cur ? this._pattern.res(cur) : null;
                if (!r || r.path !== this._pattern_tex) this._pattern.setProp('texture', texRes(this.node, this._pattern_tex));
            }
            this._pattern.setProp('visible', show_it);
        },

        // ---------------------------------------------------------------- đổi trạng thái
        /** cell_view.gd:1507-1675 */
        change_state: function (params) {
            function g(k, dv) { return params && params.hasOwnProperty(k) && params[k] !== undefined ? params[k] : dv; }
            var state = g('state', this._state);
            var is_play_anim = g('play_anim', true);
            var show_cat_visual = g('show_cat_visual', true);
            var appear_anim = g('appear_anim', '');
            var disappear_anim = g('disappear_anim', '');
            var cat_spine_anim = g('cat_spine_anim', '');
            var play_sound_with_custom_anim = g('play_sound_with_custom_anim', false);
            var meow_kind = g('meow_kind', MEOW_NONE);
            var apply_eliminate_effect = g('apply_eliminate_effect', true);
            if (this._state === state) return;
            if (this._state === LOCKED_MARK) return;
            var prev_state = this._state;
            this._cat_visual_revealed = state === CAT && show_cat_visual;
            // ô nháp: chỉ đổi hình nháp (:1536-1540)
            if (CS.is_draft(state) || (CS.is_draft(prev_state) && state === EMPTY)) {
                this._state = state;
                this._apply_draft_visual(state);
                this._refresh_pattern_visibility();
                return;
            }
            if (CS.is_draft(prev_state)) this._apply_draft_visual(EMPTY);
            this._state = state;
            this._refresh_pattern_visibility();
            // theo dõi "từng đánh X" cho vỗ tay (:1554-1567)
            if (state === MARK) {
                this._mark_entered_time_ms = _now();
                this._ever_marked_x_snapshot = this._ever_marked_x;
                this._ever_marked_x = true;
            } else {
                if (prev_state === MARK && this._mark_entered_time_ms >= 0) {
                    if (state === CAT) {
                        var mark_dur_ms = _now() - this._mark_entered_time_ms;
                        if (mark_dur_ms < _DOUBLE_TAP_MARK_GRACE_MS) this._ever_marked_x = this._ever_marked_x_snapshot;
                    }
                    this._mark_entered_time_ms = -1;
                }
                if (state === ERROR) {
                    this._ever_marked_x = true;
                    this._ever_errored = true;
                }
            }
            if (is_play_anim && (play_sound_with_custom_anim || (appear_anim === '' && disappear_anim === ''))) {
                this._emit_state_sound(prev_state, state, meow_kind);
            }
            kill(this._preview_tween); this._preview_tween = null;
            this._stop_play_reset();
            this._advance(0.0);
            if (this._mouse) this._mouse.setProp('visible', false);
            if (state === CAT) {
                this._ensure_cat_spine();                         // :1600
                this._cat_cry_loop = false;
                this._cross.setProp('visible', false);
                if (!show_cat_visual) {
                    this._set_particles_visible(false);
                    return;
                }
                this._set_particles_visible(is_play_anim);
                if (is_play_anim) {
                    var cat_anim = appear_anim !== '' ? appear_anim : 'CatIconAppear';
                    if (!this._anim.has(cat_anim)) cat_anim = 'CatIconAppear';
                    this._custom_appear_clip = cat_anim !== 'CatIconAppear' ? cat_anim : '';
                    this._apply_bounce_for_anim(cat_anim);
                    this._play(cat_anim);
                    this._drive_cat_spine_with_override(cat_anim, cat_spine_anim);
                    if (this._cat_icon && !this._anim_fades_cat_icon(cat_anim)) this._cat_icon.setProp('modulate', { c: [1, 1, 1, 1] });
                } else {
                    this._play('CatIconIdle');
                    this._advance(this._anim.length('CatIconIdle'));
                    this._drive_cat_spine('CatIconIdle', true);
                    this._set_cat_modulate([1, 1, 1, 1]);
                }
                if (!this._idle_frozen) this._idle_start();
                return;
            }
            this._idle_stop();
            this._cat_cry_loop = false;
            var anim_name = this._get_anim_name(prev_state, state);
            if (appear_anim !== '') anim_name = appear_anim;
            if (disappear_anim !== '' && prev_state === MARK && state === EMPTY) anim_name = disappear_anim;
            if (appear_anim === '') anim_name = this._map_eliminate_effect_anim(anim_name, apply_eliminate_effect);
            this._cross.setProp('visible', anim_name === 'CrossOutDisAppear' || hasPrefix(anim_name, 'CrossOutAppear'));
            if (anim_name === '') return;
            this._apply_bounce_for_anim(anim_name);
            this._apply_fulfill_cross_stroke_track_override(anim_name);
            this._play(anim_name);
            this._advance(0.0);
            if (this._needs_fulfill_stroke_geometry_code(anim_name)) this._apply_fulfill_cross_stroke_geometry();
            if (!is_play_anim) {
                this._advance(this._anim.length(anim_name));
                if (this._needs_fulfill_stroke_geometry_code(anim_name)) this._apply_fulfill_cross_stroke_layout();
            }
        },
        /** cell_view.gd:1678-1679 */
        get_state: function () { return this._state; },
        /** cell_view.gd:1682-1683 */
        is_cat_visual_revealed: function () { return this._state === CAT && this._cat_visual_revealed; },
        /** cell_view.gd:1687-1691 */
        reset_clap_tracking: function () {
            this._ever_marked_x = false;
            this._ever_errored = false;
            this._mark_entered_time_ms = -1;
            this._ever_marked_x_snapshot = false;
        },
        has_ever_marked_x: function () { return this._ever_marked_x; },     // :1693-1694
        has_ever_errored: function () { return this._ever_errored; },       // :1696-1697
        /** cell_view.gd:1702-1713 */
        _emit_state_sound: function (prev_state, state, meow_kind) {
            if (state === CAT) {
                MDSound.play('MARK_CAT');
                // SoundManager.play(meow_kind) (:1705): PANDOKU meow_feedback = 3 -> meow_cresc_n (BoardView._resolve_meow_kind)
                if (meow_kind !== undefined && meow_kind !== MEOW_NONE && typeof meow_kind === 'string') MDSound.play(meow_kind);
            } else if (state === ERROR) {
                MDSound.play('MARK_WRONG');
            } else if (state === MARK && prev_state === EMPTY) {
                MDSound.play('MARK_X');                           // mark_sound = 0 -> MARK_X (mark_sound_config.gd:34-39)
            } else if (state === EMPTY && prev_state === MARK) {
                MDSound.play('UNMARK_X');
            }
        },
        /** cell_view.gd:1717-1721 — method track của MouseAppear1/2 (chuột đặt X). */
        _on_mouse_mark_landed: function () {
            if (this._state !== MARK) return;
            this._emit_state_sound(EMPTY, MARK);
            var h = this._host();
            if (h && typeof h.play_at === 'function') h.play_at('CELL_MARK');   // VibrateManager.play_at(Pos.CELL_MARK)
        },
        /** cell_view.gd:1731-1732 — method track của MouseAppear3. */
        _on_mouse_appear3_anger: function () { this._request_cat_spine('anger2', false, false); },
        /** cell_view.gd:1735-1745 */
        _get_anim_name: function (prev, target) {
            switch (target) {
                case EMPTY: return prev === MARK ? 'CrossOutDisAppear' : '';
                case MARK: return 'CrossOutAppear';
                case ERROR: return 'ErrorAppear';
            }
            return '';
        },
        /** cell_view.gd:1749-1778 — eliminate_effect 5: CrossOutAppear / CrossOutAppear_2 / ErrorAppear -> "_G5". */
        _map_eliminate_effect_anim: function (anim_name, apply_effect) {
            if (!apply_effect || anim_name === '') return anim_name;
            if (_MAPPABLE_BASES.indexOf(anim_name) < 0) return anim_name;
            var mapped = anim_name + ELIM_SUFFIX;
            return this._anim.has(mapped) ? mapped : anim_name;
        },
        /** cell_view.gd:1780-1782 */
        _is_cross_stroke_anim: function (anim_name) {
            return hasPrefix(anim_name, 'CrossOutAppear') || hasPrefix(anim_name, 'ErrorAppear');
        },
        /** cell_view.gd:1805-1817 */
        _is_fulfill_stroke_geometry_clip: function (anim_name) {
            if (this._is_fulfill_cross_stroke_variant_clip(anim_name)) return false;
            var s = String(anim_name);
            if (hasPrefix(s, 'CrossOutAppear') || hasPrefix(s, 'ErrorAppear')) return true;
            if (s === 'CrossOutDisAppear') return true;
            if (s === _AUTO_X_FILL_STROKE_ANIM) return true;
            if (s === _WIN_RED_MARK_TO_WHITE_ANIM) return true;
            return _MOUSE_MARK_ANIMS.indexOf(s) >= 0;
        },
        /** cell_view.gd:1820-1821 */
        _needs_fulfill_stroke_geometry_code: function (anim_name) {
            return this._use_fulfill_cross_art() && this._is_fulfill_stroke_geometry_clip(anim_name);
        },
        /** cell_view.gd:1823-1830 */
        _should_apply_fulfill_layout_on_anim_finished: function (anim_name) {
            if (!this._use_fulfill_cross_art()) return false;
            if (this._is_cross_stroke_anim(anim_name)) return true;
            if (anim_name === _AUTO_X_FILL_STROKE_ANIM) return true;
            return anim_name === 'MouseAppear1' || anim_name === 'MouseAppear2';
        },
        /** cell_view.gd:1832-1836 */
        _use_fulfill_cross_art: function () { return USE_FULFILL_ART; },
        /** cell_view.gd:1839-1841 */
        _is_fulfill_cross_stroke_variant_clip: function (anim_name) {
            return hasSuffix(anim_name, '_G5') || hasSuffix(anim_name, '_G6');
        },
        /** cell_view.gd:1843-1856 */
        _is_fulfill_stroke_geometry_track: function (track_path) { return isGeomTrack(track_path); },
        /** cell_view.gd:1860-1878 — bật / tắt track hình học của clip (trạng thái dùng chung mọi ô). */
        _apply_fulfill_cross_stroke_track_override: function (anim_name) {
            if (!this._is_fulfill_stroke_geometry_clip(anim_name)) return;
            if (!this._anim.has(anim_name)) return;
            var want_enabled = !this._needs_fulfill_stroke_geometry_code(anim_name);
            _geomOff[anim_name] = !want_enabled;
            this._lib_sync(anim_name);
        },
        /** cell_view.gd:1881-1893 */
        _apply_fulfill_cross_stroke_geometry: function () {
            if (!this._cross_np1) return;
            this._cross_np1.setProp('position', _FULFILL_STROKE_NP1_POS.slice());
            this._cross_np1.setProp('size', _FULFILL_STROKE_SIZE.slice());
            this._cross_np2.setProp('position', _FULFILL_STROKE_NP2_POS.slice());
            this._cross_np2.setProp('size', _FULFILL_STROKE_SIZE.slice());
            if (this._red_cross_np1) {
                this._red_cross_np1.setProp('position', _FULFILL_STROKE_NP1_POS.slice());
                this._red_cross_np1.setProp('size', _FULFILL_STROKE_SIZE.slice());
            }
            if (this._red_cross_np2) {
                this._red_cross_np2.setProp('position', _FULFILL_STROKE_NP2_POS.slice());
                this._red_cross_np2.setProp('size', _FULFILL_STROKE_SIZE.slice());
            }
        },
        /** cell_view.gd:1896-1913 */
        _apply_fulfill_cross_stroke_layout: function () {
            if (!this._cross_np1) return;
            this._apply_fulfill_cross_stroke_geometry();
            if (this._state === MARK) {
                this._cross.setProp('visible', true);
                this._cross.setProp('scale', [1, 1]);
                this._cross_np1.setProp('visible', true);
                this._cross_np2.setProp('visible', true);
            } else if (this._state === ERROR) {
                if (this._red_cross) {
                    this._red_cross.setProp('visible', true);
                    this._red_cross.setProp('scale', [1, 1]);
                }
                if (this._red_cross_np1) this._red_cross_np1.setProp('visible', true);
                if (this._red_cross_np2) this._red_cross_np2.setProp('visible', true);
            }
        },
        /** cell_view.gd:1916-1935 (chỉ bản nét X control — eliminate_effect 5 không đi nhánh này) */
        _apply_control_cross_stroke_layout_via_reset: function () {
            if (!this._anim.has('RESET')) return;
            this._play('RESET');
            this._advance(0.0);
            if (this._state === MARK) {
                this._cross.setProp('scale', [1, 1]);
                this._cross.setProp('visible', true);
                this._cross_np1.setProp('visible', true);
                this._cross_np2.setProp('visible', true);
            } else if (this._state === ERROR) {
                this._cross.setProp('visible', false);
                if (this._red_cross) {
                    this._red_cross.setProp('visible', true);
                    this._red_cross.setProp('scale', [1, 1]);
                }
                if (this._red_cross_np1) this._red_cross_np1.setProp('visible', true);
                if (this._red_cross_np2) this._red_cross_np2.setProp('visible', true);
            }
        },
        /** cell_view.gd:1943-1988 — ảnh nét X / X nháp / X tự điền theo eliminate_effect (G5). */
        apply_cross_art_variant: function (apply_shared_stroke_tracks) {
            if (apply_shared_stroke_tracks === undefined) apply_shared_stroke_tracks = true;
            if (!this._cross_np1) return;
            var use_fulfill = USE_FULFILL_ART;
            var stroke_tex = use_fulfill ? TEX_CROSS_FULFILL : TEX_CROSS_CONTROL;
            var draft_tex = use_fulfill ? TEX_DRAFT_FULFILL : TEX_DRAFT_CONTROL;
            var auto_x_tex = use_fulfill ? TEX_AUTOX_FULFILL : TEX_AUTOX_CONTROL;
            if (!this._stroke_region_captured) {
                this._stroke_region_baseline = this._cross_np1.getProp('region_rect');
                this._stroke_region_captured = true;
            }
            var tr = texRes(this.node, stroke_tex);
            var nps = [this._cross_np1, this._cross_np2, this._red_cross_np1, this._red_cross_np2];
            var stroke_region;
            if (use_fulfill) {
                var ts = MDLayout.texSize({ k: 'tex', path: stroke_tex });
                stroke_region = { r: [0, 0, ts[0], ts[1]] };
            } else stroke_region = this._stroke_region_baseline;
            for (var i = 0; i < nps.length; i++) {
                if (!nps[i]) continue;
                nps[i].setProp('texture', tr);
                nps[i].setProp('region_rect', stroke_region);
            }
            if (this._draft_cross_sprite) this._draft_cross_sprite.setProp('texture', texRes(this.node, draft_tex));
            if (this._auto_x_fill_cross_sprite) this._auto_x_fill_cross_sprite.setProp('texture', texRes(this.node, auto_x_tex));
            if (this._state === MARK || this._state === ERROR) {
                if (use_fulfill) this._apply_fulfill_cross_stroke_layout();
                else this._apply_control_cross_stroke_layout_via_reset();
            }
            if (apply_shared_stroke_tracks) this.apply_shared_cross_stroke_track_override();
        },
        /** cell_view.gd:1996-2002 */
        apply_shared_cross_stroke_track_override: function () {
            for (var i = 0; i < _FULFILL_STROKE_TRACK_RESTORE_CLIPS.length; i++) {
                this._apply_fulfill_cross_stroke_track_override(_FULFILL_STROKE_TRACK_RESTORE_CLIPS[i]);
            }
        },

        // ---------------------------------------------------------------- mèo: hiện / phản ứng
        /** cell_view.gd:2020-2068 */
        reveal_hidden_cat: function (appear_anim, with_particles, with_halo) {
            if (appear_anim === undefined) appear_anim = 'CatIconAppear';
            if (this._state !== CAT) return;
            this._cat_visual_revealed = true;
            this._cat_cry_loop = false;
            this._cross.setProp('visible', false);
            this._set_particles_visible(!!with_particles);
            this._idle_stop();
            this._stop_play_reset();
            this._advance(0.0);
            var anim_name = appear_anim !== '' ? appear_anim : 'CatIconAppear';
            this._apply_bounce_for_anim(anim_name);
            this._play(anim_name);
            this._advance(0.0);
            this._drive_cat_spine(anim_name);
            if (this._cat_icon && !this._anim_fades_cat_icon(anim_name)) this._set_cat_modulate([1, 1, 1, 1]);
            this._idle_start();
            if (with_halo) {
                var self = this;
                var delay_tw = MDTween.create(this.node);
                delay_tw.tweenInterval(_HALO_PULSE_DELAY);
                delay_tw.tweenCallback(function () { self._play_halo_pulse(); });
            }
        },
        /** cell_view.gd:2071-2078 */
        _anim_fades_cat_icon: function (anim_name) {
            var a = this._anim.lib[anim_name];
            if (!a) return false;
            for (var i = 0; i < a.tracks.length; i++) if (a.tracks[i].path === 'CatIcon:modulate') return true;
            return false;
        },
        /** cell_view.gd:2109-2113 */
        play_pre_cat_paw: function (flip) {
            var paw = this.node.find('BgPanel/Paw');
            if (paw) paw.setProp('flip_h', !!flip);
            this._play('PreCat');
        },
        /** cell_view.gd:2124-2145 */
        _play_halo_pulse: function () {
            var glows = this.node.find('Glows');
            if (!this._glow4 || !glows) return;
            kill(this._halo_tween);
            glows.setProp('visible', true);
            if (this._glow) this._glow.setProp('visible', false);
            if (this._glow2) this._glow2.setProp('visible', false);
            this._glow4.setProp('visible', true);
            this._glow4.setProp('scale', _HALO_SCALE_FROM.slice());
            this._glow4.setProp('modulate', { c: [1, 1, 1, 1] });
            var self = this, tw = MDTween.create(this.node);
            this._halo_tween = tw;
            tw.setParallel(true);
            tw.tweenProperty(this._glow4, 'scale', _HALO_SCALE_TO.slice(), _HALO_DURATION)
                .setTrans(MDTween.TRANS.QUAD).setEase(MDTween.EASE.OUT);
            tw.tweenProperty(this._glow4, 'modulate:a', 0.0, _HALO_DURATION)
                .setTrans(MDTween.TRANS.QUAD).setEase(MDTween.EASE.OUT);
            tw.chain().tweenCallback(function () { self._restore_halo(); });
        },
        /** cell_view.gd:2154-2161 */
        _restore_halo: function () {
            if (this._glow4) {
                this._glow4.setProp('visible', false);
                this._glow4.setProp('scale', _HALO_SCALE_FROM.slice());
                this._glow4.setProp('modulate', { c: [1, 1, 1, 1] });
            }
            var glows = this.node.find('Glows');
            if (glows) glows.setProp('visible', false);
        },
        /** cell_view.gd:2174-2220 — bảng thắng: mèo nảy lại (levelwin_anim = 0: không phóng to). */
        force_play_appear: function (with_particles, appear_anim, cat_spine_anim) {
            if (with_particles === undefined) with_particles = true;
            var clip = appear_anim ? appear_anim : 'CatIconAppear';
            if (!this._anim.has(clip)) clip = 'CatIconAppear';
            this._custom_appear_clip = clip !== 'CatIconAppear' ? clip : '';
            if (LEVELWIN_ENLARGED) {                              // :2183-2209 (không có ở nhóm control)
                this._set_particles_visible(with_particles);
                this._idle_stop();
                this._stop_play_reset();
                this._apply_bounce_for_anim(clip);
                this._play(clip);
                this._drive_cat_spine_with_override(clip, cat_spine_anim || '');
                if (this._cat_icon && !this._anim_fades_cat_icon(clip)) this._cat_icon.setProp('modulate', { c: [1, 1, 1, 1] });
                var t = this._cat_xform_target();
                if (t) {
                    kill(this._win_scale_tween);
                    t.setProp('scale', _CAT_ICON_BASE_SCALE.slice());
                    var tw = MDTween.create(this.node);
                    this._win_scale_tween = tw;
                    tw.tweenProperty(t, 'scale', [_CAT_ICON_BASE_SCALE[0] * _WIN_ENLARGE_RATIO, _CAT_ICON_BASE_SCALE[1] * _WIN_ENLARGE_RATIO],
                        _WIN_ENLARGE_DUR).setTrans(MDTween.TRANS.CUBIC).setEase(MDTween.EASE.OUT);
                    tw.tweenInterval(_WIN_SHRINK_AT - _WIN_ENLARGE_DUR);
                    tw.tweenProperty(t, 'scale', _CAT_ICON_BASE_SCALE.slice(), _WIN_SHRINK_DUR)
                        .setTrans(MDTween.TRANS.CUBIC).setEase(MDTween.EASE.OUT);
                }
                return;
            }
            this._set_particles_visible(with_particles);
            this._idle_stop();
            this._stop_play_reset();
            this._advance(0.0);
            this._apply_bounce_for_anim(clip);
            this._play(clip);
            this._drive_cat_spine_with_override(clip, cat_spine_anim || '');
            if (this._cat_icon && !this._anim_fades_cat_icon(clip)) this._cat_icon.setProp('modulate', { c: [1, 1, 1, 1] });
        },
        /** cell_view.gd:2225-2244 (win_red_mark = 0: không gọi ở nhóm control) */
        play_win_error_mark_to_white: function () {
            if (this._state !== ERROR) return;
            if (!this._anim.has(_WIN_RED_MARK_TO_WHITE_ANIM)) {
                cc.log('CellView: missing animation ' + _WIN_RED_MARK_TO_WHITE_ANIM);
                return;
            }
            kill(this._preview_tween); this._preview_tween = null;
            if (this._use_fulfill_cross_art()) {
                this._apply_fulfill_cross_stroke_track_override(_WIN_RED_MARK_TO_WHITE_ANIM);
                this._apply_fulfill_cross_stroke_geometry();
            }
            this._play(_WIN_RED_MARK_TO_WHITE_ANIM);
            this._advance(0.0);
        },
        /** cell_view.gd:2247-2250 */
        _set_particles_visible: function (show) {
            var fx = this.node.find('EffectCatIconAppear2');
            if (fx) fx.setProp('visible', !!show);
        },
        /** cell_view.gd:2258-2262 */
        reset_collect_glow: function () {
            var p = this._collect_player;
            if (p && p.has('RESET')) {
                p.stop();
                p.play('RESET');
            }
        },
        /** cell_view.gd:2267-2279 — thua: mèo khóc lặp. */
        play_cry_loop: function () {
            if (this._state !== CAT || this._cat_cry_loop) return;
            this._cat_cry_loop = true;
            this._idle_stop();
            this._set_cat_modulate([1, 1, 1, 1]);
            this._play('RESET');
            this._advance(0.0);
            this._play('CatIconCry');
            this._drive_cat_spine('CatIconCry');
        },
        /** cell_view.gd:2284-2292 */
        play_frustrated_once: function () {
            if (this._state !== CAT || this._cat_cry_loop) return;
            this._set_cat_modulate([1, 1, 1, 1]);
            this._play('RESET');
            this._advance(0.0);
            this._play('CatIconFrustrated');
            this._drive_cat_spine('CatIconFrustrated');
        },
        /** cell_view.gd:2326-2351 */
        play_found_blink: function (anim_name) {
            if (this._state !== CAT || this._cat_cry_loop || this._idle_frozen) return;
            if (this._is_playing_high_priority_reaction()) return;
            var clip_name = anim_name ? anim_name : 'CatIconAppear';
            if (!this._anim.has(clip_name)) return;
            this._idle_stop();
            this._stop_play_reset();
            this._advance(0.0);
            this._set_particles_visible(false);
            this._apply_bounce_for_anim(clip_name);
            this._play(clip_name);
            this._drive_cat_spine(clip_name);
            if (this._cat_icon && !this._anim_fades_cat_icon(clip_name)) this._cat_icon.setProp('modulate', { c: [1, 1, 1, 1] });
            this._idle_start();
        },
        /** cell_view.gd:2356-2366 */
        revive_to_idle: function () {
            if (this._state !== CAT) return;
            this._cat_cry_loop = false;
            this._anim.stop();
            this._play('CatIconIdle');
            this._advance(this._anim.length('CatIconIdle'));
            this._drive_cat_spine('CatIconIdle', true);
            this._set_cat_modulate([1, 1, 1, 1]);
            this._idle_start();
        },
        /** cell_view.gd:2374-2405 */
        _on_anim_finished: function (anim_name) {
            if ((this._state === MARK || this._state === ERROR) && this._should_apply_fulfill_layout_on_anim_finished(anim_name)) {
                this._apply_fulfill_cross_stroke_layout();
                return;
            }
            if (this._state !== CAT) return;
            if (anim_name === 'CatIconCry' && this._cat_cry_loop) {
                this._play('CatIconCry');
            } else if (anim_name === 'CatIconFrustrated' || anim_name === CONFLICT_REACTION_ANIM_NAME ||
                anim_name === TARGET_REACTION_ANIM_NAME) {
                this._enter_cat_idle();
            } else if (anim_name === 'CatIconAppear') {
                this._enter_cat_idle();
            } else if (anim_name === 'MouseAppear3') {
                this._enter_cat_idle();
            } else if (anim_name === 'CatIconGreet') {
                this._enter_cat_idle();
            } else if (this._custom_appear_clip !== '' && anim_name === this._custom_appear_clip) {
                this._custom_appear_clip = '';
                this._enter_cat_idle();
            }
        },
        /** cell_view.gd:2419-2424 */
        freeze_cat_idle: function () {
            this._idle_frozen = true;
            this._idle_stop();
            if (this._state === CAT) this._enter_cat_idle();
        },
        /** cell_view.gd:2427-2430 */
        resume_cat_idle: function () {
            this._idle_frozen = false;
            if (this._state === CAT) this._idle_start();
        },
        /** cell_view.gd:2440-2446 */
        _enter_cat_idle: function () {
            this._play('CatIconIdle');
            if (this._idle_frozen) {
                this._advance(this._anim.length('CatIconIdle'));
                this._drive_cat_spine('CatIconIdle', true);
            } else {
                this._drive_cat_spine('CatIconIdle');
            }
        },
        /** cell_view.gd:2455-2459 */
        _is_playing_high_priority_reaction: function () {
            var cur = this._current_animation();
            return cur === 'CatIconCry' || cur === 'CatIconFrustrated' || cur === CONFLICT_REACTION_ANIM_NAME ||
                cur === TARGET_REACTION_ANIM_NAME;
        },
        /** cell_view.gd:2461-2467 */
        _on_idle_timer_timeout: function () {
            if (this._state !== CAT || this._cat_cry_loop || this._idle_frozen) return;
            if (this._is_playing_high_priority_reaction()) return;
            this._play('CatIconIdle');
            this._drive_cat_spine('CatIconIdle');
        },
        /** Timer.start(): đếm lại 5 s, lặp (wait_time 5, one_shot false — cell_view.gd:439-444). */
        _idle_start: function () {
            this._idle_stop();
            var self = this;
            this._idle_timer = MDUI.after(_IDLE_INTERVAL, function () {
                if (self.node._gdead) { self._idle_stop(); return; }
                self._on_idle_timer_timeout();
            }, _IDLE_INTERVAL);
        },
        _idle_stop: function () {
            if (this._idle_timer) this._idle_timer.cancel();
            this._idle_timer = null;
        },
        /** Kiểm thử / trang: timer chờ đang chạy. */
        is_idle_timer_running: function () { return !!(this._idle_timer && !this._idle_timer.dead); },

        // ---------------------------------------------------------------- gợi ý / xem trước
        /** cell_view.gd:2471-2488 (Frames ẩn sẵn trong .tscn nên khung sáng không hiện — như gốc) */
        play_hint: function () {
            kill(this._hint_tween);
            this._hint_light.setProp('modulate:a', _HINT_ALPHA_MIN);
            this._hint_light.setProp('visible', true);
            this._prompt_frame.setProp('visible', true);
            this._prompt_frame.setProp('modulate:a', _HINT_ALPHA_MIN);
            var t = MDTween.create(this.node);
            this._hint_tween = t;
            t.setLoops();
            t.tweenProperty(this._hint_light, 'modulate:a', 1.0, _HINT_HALF_CYCLE);
            t.tweenProperty(this._hint_light, 'modulate:a', _HINT_ALPHA_MIN, _HINT_HALF_CYCLE);
            kill(this._frame_tween);
            var f = MDTween.create(this.node);
            this._frame_tween = f;
            f.setLoops();
            f.tweenProperty(this._prompt_frame, 'modulate:a', 1.0, _HINT_HALF_CYCLE);
            f.tweenProperty(this._prompt_frame, 'modulate:a', _HINT_ALPHA_MIN, _HINT_HALF_CYCLE);
        },
        /** cell_view.gd:2492-2498 */
        play_r2_preview: function (delay) {
            if (delay === undefined) delay = 0.0;
            kill(this._preview_tween);
            var self = this, t = MDTween.create(this.node);
            this._preview_tween = t;
            t.setParallel(true);
            t.tweenProperty(this._bg, 'modulate:a', 1.0, 0.2);
            t.tweenCallback(function () { self._play('PromptCrossOut'); }).setDelay(0.317 + delay);
        },
        /** cell_view.gd:2501-2527 */
        play_prompt_cat: function (delay) {
            if (delay === undefined) delay = 0.0;
            var self = this, tw = MDTween.create(this.node);
            tw.setParallel(true);
            tw.tweenProperty(this._bg, 'modulate:a', 1.0, 0.2);
            tw.tweenCallback(function () {
                var cp = self._cat_prompt, pf = self._prompt_frame;
                cp.setProp('visible', true);
                cp.setProp('modulate:a', 1.0);
                cp.setProp('scale', [0.3, 0.3]);
                pf.setProp('visible', true);
                pf.setProp('modulate:a', 1.0);
                var tw2 = MDTween.create(self.node);
                tw2.tweenProperty(cp, 'scale', [1.0, 1.0], 0.25).setEase(MDTween.EASE.OUT).setTrans(MDTween.TRANS.BACK);
                tw2.tweenCallback(function () {
                    if (self.node._gdead) return;
                    var tw3 = MDTween.create(self.node);
                    tw3.setLoops();
                    tw3.tweenProperty(cp, 'modulate:a', 0.5, 1.0).setEase(MDTween.EASE.IN_OUT);
                    tw3.tweenProperty(cp, 'modulate:a', 1.0, 1.0).setEase(MDTween.EASE.IN_OUT);
                    var tw4 = MDTween.create(self.node);
                    tw4.setLoops();
                    tw4.tweenProperty(pf, 'modulate:a', 0.6, 1.0).setEase(MDTween.EASE.IN_OUT);
                    tw4.tweenProperty(pf, 'modulate:a', 1.0, 1.0).setEase(MDTween.EASE.IN_OUT);
                });
            }).setDelay(delay);
        },
        /** cell_view.gd:2529-2553 */
        play_hide_hint: function () {
            kill(this._hint_tween); this._hint_tween = null;
            kill(this._frame_tween); this._frame_tween = null;
            kill(this._preview_tween); this._preview_tween = null;
            this._cat_prompt.setProp('modulate:a', 1.0);
            this._cat_prompt.setProp('visible', false);
            this._prompt_frame.setProp('modulate:a', 1.0);
            this._prompt_frame.setProp('visible', false);
            if (this._state !== MARK && this._state !== ERROR && this._state !== CAT) {
                this._play('RESET');
                this._cross.setProp('visible', false);
            }
            if (!this._hint_light.getProp('visible')) return;
            var self = this, t = MDTween.create(this.node);
            this._hint_tween = t;
            t.tweenProperty(this._hint_light, 'modulate:a', 0.0, _HINT_FADE_OUT);
            t.tweenCallback(function () { self._hint_light.setProp('visible', false); });
        },
        /** cell_view.gd:2556-2558 */
        _update_bg: function () {
            if (!this._bg) return;
            var c = this._region_color;
            this._bg.setProp('color', { c: [c[0], c[1], c[2], c[3] * this._dim_alpha] });
        },

        // ---------------------------------------------------------------- phản ứng sai vị trí / phát sáng ô
        /** cell_view.gd:2569-2580 */
        play_named_anim: function (anim_name) {
            if (!this._anim.has(anim_name)) return;
            this._ensure_cat_spine();
            this._anim.stop();
            this._play(anim_name);
            this._drive_cat_spine(anim_name);
            if (this._state === CAT) this._set_cat_modulate([1, 1, 1, 1]);
        },
        /** cell_view.gd:2585-2593 */
        play_wrong_pos_reaction: function (anim_name) {
            // PANDOKU (anh 01/11 thấy "hàng có 2 gấu"): gốc là mèo GIẬN 1,3 s; gấu reskin là ảnh tĩnh đang cười nên trông
            // như gấu thật đặt đúng -> nhuộm đỏ + mờ cho rõ là bấm SAI (ô thành X đỏ sau đó như gốc)
            this._set_cat_modulate(WRONG_PANDA_TINT);
            this.play_named_anim(anim_name);
            if (this._cross) this._cross.setProp('visible', false);
        },
        /** cell_view.gd:2596-2598 */
        stop_named_anim: function () { this._anim.stop(); },
        /** cell_view.gd:2612-2619 */
        reset_wrong_pos_reaction: function () {
            this._set_cat_modulate([1, 1, 1, 1]);
            this._stop_play_reset();
            this._advance(0.0);
            this._reset_cat_spine_idle();
            this.stop_grid_glow();
        },
        /** cell_view.gd:2624-2631 — await: done() khi animation_finished kế tiếp (hoặc sau fallback_sec). */
        play_named_anim_and_wait: function (anim_name, fallback_sec, done) {
            if (this._anim.has(anim_name)) {
                var an = this._anim_node, once = function () {
                    an.off('animation_finished', once);
                    if (done) done();
                };
                this._anim.stop();
                this._play(anim_name);
                this._drive_cat_spine(anim_name);
                an.on('animation_finished', once);
            } else {
                MDUI.after(fallback_sec, function () { if (done) done(); });
            }
        },
        /** cell_view.gd:2634-2635 */
        play_grid_glow: function () { this.play_grid_glow_named('GridGlowing'); },
        /** cell_view.gd:2644-2653 */
        play_grid_glow_named: function (anim_name) {
            if (!this._glow_player || !this._glow_player.has(anim_name)) return;
            this.node.find('Glows').setProp('visible', true);
            this._glow.setProp('visible', false);
            this._glow2.setProp('visible', false);
            this._glow_player.stop();
            this._glow_player.play(anim_name);
        },
        /** cell_view.gd:2663-2668 */
        reset_glow_nodes: function () {
            this.node.find('Glows').setProp('visible', false);
            var names = ['Glow', 'Glow2', 'Glow3', 'Glow4', 'Glow5'];
            for (var i = 0; i < names.length; i++) {
                var n = this.node.find('Glows/' + names[i]);
                if (n) n.setProp('visible', false);
            }
        },
        /** cell_view.gd:2671-2680 */
        stop_grid_glow: function () {
            this._grid_glow_loop = '';
            if (this._glow_player) {
                this._glow_player.stop();
                this._glow_player.play('RESET');
                this.node.find('Glows').setProp('visible', false);
            }
        },
        /** cell_view.gd:2694-2705 */
        play_grid_glow_loop: function (anim_name) {
            if (!this._glow_player || !this._glow_player.has(anim_name)) return;
            this.node.find('Glows').setProp('visible', true);
            this._glow.setProp('visible', false);
            this._glow2.setProp('visible', false);
            this._grid_glow_loop = anim_name;
            this._glow_player.stop();
            this._glow_player.play(anim_name);
            if (!this._grid_glow_loop_hooked) {
                var self = this;
                this._grid_glow_loop_hooked = true;
                this._glow_node.on('animation_finished', function (n) { self._on_grid_glow_loop_finished(n); });
            }
        },
        /** cell_view.gd:2707-2710 */
        _on_grid_glow_loop_finished: function (anim_name) {
            if (this._grid_glow_loop === '' || anim_name !== this._grid_glow_loop) return;
            this._glow_player.play(this._grid_glow_loop);
        },
        /** cell_view.gd:2719-2736 */
        play_grid_glow_2: function () {
            if (!this._glow_player || !this._glow_player.has('GridGlowing2')) return;
            this.node.find('Glows').setProp('visible', true);
            this._glow.setProp('visible', false);
            this._glow2.setProp('visible', false);
            this._glow_player.stop();
            this._glow_player.play('GridGlowing2');
            if (!this._grid_glow_2_hooked) {
                var self = this;
                this._grid_glow_2_hooked = true;
                this._glow_node.on('animation_finished', function (n) { self._on_grid_glow_2_finished(n); });
            }
        },
        /** cell_view.gd:2738-2741 */
        _on_grid_glow_2_finished: function (anim_name) {
            if (anim_name !== 'GridGlowing2') return;
            this.stop_grid_glow();
        },

        // ---------------------------------------------------------------- nháp (draft_mode = 0: không bật ở nhóm control)
        /** cell_view.gd:2750-2769 */
        _apply_draft_visual: function (state) {
            var pco = this._prompt_cross_out, cp = this._cat_prompt;
            if (state === DRAFT_CROSS) {
                pco.setProp('visible', true);
                pco.setProp('scale', [1, 1]);
                pco.setProp('modulate', { c: [1, 1, 1, 1] });
                if (!this._prompt_frame.getProp('visible')) cp.setProp('visible', false);
            } else if (state === DRAFT_CAT) {
                pco.setProp('visible', false);
                cp.setProp('visible', true);
                cp.setProp('modulate', { c: [1, 1, 1, 1] });
                cp.setProp('scale', [1, 1]);
            } else {
                pco.setProp('visible', false);
                if (!this._prompt_frame.getProp('visible')) cp.setProp('visible', false);
            }
        },
        /** cell_view.gd:2774-2781 */
        play_draft_cross_disappear: function () {
            if (this._state !== DRAFT_CROSS) return;
            this._state = EMPTY;
            this._prompt_cross_out.setProp('visible', true);
            this._anim.stop();
            this._play('PromptCrossOutDisappear');
        },
        /** cell_view.gd:2790-2814 */
        play_draft_cross_apply: function () {
            if (this._state !== DRAFT_CROSS) return;
            this._state = MARK;
            this._ever_marked_x = true;
            this._mark_entered_time_ms = _now();
            this._anim.stop();
            this._prompt_cross_out.setProp('visible', true);
            this._play('PromptCrossOutDisappear');
            var self = this, an = this._anim_node;
            var once = function (anim_name) {
                an.off('animation_finished', once);               // CONNECT_ONE_SHOT
                if (anim_name === 'PromptCrossOutDisappear' && self._state === MARK) {
                    self._play('RESET');
                    self._advance(0.0);
                    self._cross.setProp('visible', true);
                    var appear_2 = self._map_eliminate_effect_anim('CrossOutAppear_2', true);
                    self._apply_bounce_for_anim(appear_2);
                    self._apply_fulfill_cross_stroke_track_override(appear_2);
                    self._play(appear_2);
                    self._advance(0.0);
                    if (self._needs_fulfill_stroke_geometry_code(appear_2)) self._apply_fulfill_cross_stroke_geometry();
                }
            };
            an.on('animation_finished', once);
        },

        // ---------------------------------------------------------------- huỷ
        /** NOTIFICATION_PREDELETE (cell_view.gd:826-834): trả spine về pool; clone dừng thêm timer chờ. */
        _on_free: function () {
            this._idle_stop();
            this.release_cat_spine();
        },
        /** Dịch vụ của trang (rung...): BoardView cha (node.gParent.sobj.host). */
        _host: function () {
            var b = this.node.gParent;
            return b && b.sobj && b.sobj.host ? b.sobj.host : null;
        }
    };
    MDLayout.script('scripts/module/gameplay/view/cell_view.gd', CellView);

    // _set_children_mouse_ignore (cell_view.gd:1170-1174): mọi Control con cháu của ô = MOUSE_FILTER_IGNORE, kể cả
    // nhánh lười dựng muộn. Hook nằm lại qua lần CdnUpdater nạp lại file trong phiên -> nhận ô theo cờ _isCellView (mọi
    // bản module), không theo instanceof của bản đã đăng ký.
    function mouseIgnoreHook(n) {
        if (!n.isControl || (n.sobj && n.sobj._isCellView)) return;
        var o = n.owner, guard = 0;
        while (o && guard++ < 8) {
            if (o.sobj && o.sobj._isCellView) { n.mouse = 2; return; }
            if (o.owner === o) return;
            o = o.owner;
        }
    }
    MDLayout.addReadyHook(mouseIgnoreHook);

    return {
        CellView: CellView,
        CellState: CS,
        CORNER_TL: CORNER_TL, CORNER_TR: CORNER_TR, CORNER_BR: CORNER_BR, CORNER_BL: CORNER_BL,
        BATCH_LAYER_NAME: BATCH_LAYER_NAME,
        CAT_LAYER_Z_INDEX: CAT_LAYER_Z_INDEX,
        CAT_SKEL: CAT_SKEL,
        DESIGN_CELL_VISUAL_PX: DESIGN_CELL_VISUAL_PX,
        DESIGN_CORNER_VISUAL_PX: DESIGN_CORNER_VISUAL_PX,
        DESIGN_OUTER_CORNER_VISUAL_PX: DESIGN_OUTER_CORNER_VISUAL_PX,
        CROSS_OUT_APPEAR_DURATION: CROSS_OUT_APPEAR_DURATION,
        CELL_FACE_NATIVE_PX: CELL_FACE_NATIVE_PX,
        CAT_SPINE_CLIP_BY_ANIM: _CAT_SPINE_CLIP_BY_ANIM,
        DEFAULT_COSTUME_ID: DEFAULT_COSTUME_ID,
        /** static get_cat_icon_base_scale (cell_view.gd:82-83) */
        get_cat_icon_base_scale: function () { return _CAT_ICON_BASE_SCALE.slice(); },
        /** static engine_supports_spine_batching (cell_view.gd:484-494): bản clone không ghép lô Spine. */
        engine_supports_spine_batching: function () { return false; },
        /** CostumeCatalog.skin_for / CostumeSkin.apply */
        skin_for: skinFor,
        apply_costume: applyCostume,
        has_cat_spine_clip: hasCatSpineClip,
        /** Đồng hồ (Time.get_ticks_msec) tiêm được: fn() -> ms. */
        setNow: function (fn) { _now = fn || function () { return Date.now(); }; },
        /** Kiểm thử: clip đang tắt track hình học. */
        _geomOff: function () { return _geomOff; },
        is_geometry_track: isGeomTrack
    };
})();
