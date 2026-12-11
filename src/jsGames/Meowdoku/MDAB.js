// FILE: src/jsGames/Meowdoku/MDAB.js
/**
 * MDAB — ABTestManager gốc (scripts/module/abtest/abtest_manager.gd) + toàn bộ 127 config A/B (abtest/config/*.gd,
 * lớp gốc AbConfigBase ab_config_base.gd) + ProtectScheme (abtest/protect_scheme.gd) + ColorblindPatternVariants
 * (gameplay/core/colorblind_pattern_variants.gd) cho clone Meowdoku, người chơi mới nhóm CONTROL.
 * Gọi đúng tên gốc:  ABTestManager.<cfg>.<m>() -> MDAB.<cfg>.<m>();  XxxConfig.CONST / XxxConfig.static_fn() ->
 * MDAB.<cfg>.CONST / MDAB.<cfg>.static_fn() (hoặc MDAB.classes.XxxConfig.*).
 *
 * Mọi config đã "nạp" sẵn giá trị CHỐT (cột eff của research/tools/table.txt = AB-CONFIG.md, hồ sơ người mới 1.19.1):
 * value() / peek_value() trả giá trị chốt; mọi hàm của config được port nguyên thân hàm gốc trên giá trị đó (kể cả nhánh
 * nhóm khác, rẻ). Không có server / nhuộm: init_success xong ngay, is_ab_init_done / is_app_start_dyed = true,
 * dye_at_* không làm gì, các signal (init_done, values_reloaded...) không bao giờ phát.
 *
 * ===== 127 CONFIG ĐÃ PHỦ (tên thuộc tính ABTestManager = giá trị chốt; khác key thì ghi key trong ngoặc) =====
 * ad_compliance_ui=2, app_login=1, art_game_end_title=1, att_dlg_logic=1, auto_complete=0, auto_screen_off=0,
 * auto_x_fill_mode=0, banner_extra_protect_lc="{no}", banner_unlock_diff_lc="{all}", banner_unlock_level=11,
 * banner_unlock_session=2, barrage_func=0, bgm_test=8, blind_mod=2, blind_mod_color=0, blind_mod_entry=0, board_intro=4,
 * board_size_big=1, cat_found_grid=0, cat_toast=0, combo_encourage=3, combo_text=2, combo_voice=10,
 * common_rewardad_logic=1, daily_first_level_difficulty=1, daily_streak=1, daily_streak_encourage=0, dailystreak_icon=4,
 * dc_beat_percent=0, dc_costume=0, dc_level=0, dc_number=0, dc_pass_page=0, dc_start_toast=0, dda_rank=1,
 * doubletap_protect=0, draft_mode=0, dyeing_test=0, eliminate_effect=5, fail_text=0, fail_ui=0, font_test_en=0,
 * font_test_jp=0, font_test_zh=0, found_cat_animation=0, full_mark_feedback=3, game_grid_ui=0, golden_fish_func=1,
 * grid_blast=0, guide_eliminate=0, hard_button=0, health_points_rule="{1,end,3}", hint_cat=0, hint_func=0,
 * home_entry_shape=4, icon_crash=0, inter_cd_lc="{60}", inter_extra_protect_lc="{session_game_2}", inter_prob=3,
 * inter_unlock_level=11, inter_unlock_memory=300, inter_unlock_session=2, is_vip=0, leaderboard_anim=0,
 * leaderboard_collection_levelwin=0, leaderboard_func=2, leaderboard_offline=1, leaderboard_robot_logic=0,
 * level_btn_continue=0, levelwin_anim=0, life_icon=1, living_days="{0,2},{2,4},{4,7},{7,inf}", loading_page_test=0,
 * mark_sound=0, meow_feedback=3 (PANDOKU 02/11, gốc 0), misplace_reaction(misplace_react)=2, no_network_remind=0, normal_endgame_save=1,
 * normal_level=11709, normal_start_toast=6, normal_start_toast_text=2, normal_top_ui=6, nu_guide=0, pass_anim_cat=1,
 * pass_page=0, pass_text=3, peekaboo_cat=0, podium_per_game=2, podium_per_leaderboard=0, pre_cat=1, pre_cat_fx=0,
 * privacy_pop=0, prop_highlight=7, prop_mouse=1, prop_position=0, push_local_text=4, push_permission=0, push_sounds=2,
 * push_style=0, push_unlock_level=0, rank_1st_frame=1, rank_like_func=2, rank_state=1, rate_us_pop="0",
 * rate_us_pop_ui=1, region_color=2, revive_countdown=0, revive_life=3, reward_unlock_level=0, rule_normal_rank=8,
 * score_encourage=2, score_performance=0, settings_language=1, single_region_num=3, size_cycle=6, streak_protect=2,
 * swipe_logic=0, swipe_protect=1, third_rule_text=1, thumb_up=11, unfinished_game_open=0, vibrate_add=0,
 * vibrate_combo=0, vip_price=0, win_encourage=0, win_red_mark=0, win_toast=2
 *
 * ===== QUY ƯỚC KIỂU =====
 * Vector2 -> [x, y]; Rect2 -> [x, y, w, h]; Vector2i ô bàn -> {x: hàng, y: cột}; Color -> {c: [r, g, b, a]} (0..1, như
 * MDLayout; nhận cả [r, g, b, a] / {r, g, b, a}, trả cùng dạng đã nhận); StringName -> chuỗi; SoundManager.Kind -> tên
 * enum dạng chuỗi ('MARK_X', 'VOICE_NICE_S6'... như MDSound), "không có" giữ số gốc (-1); VibrateManager.Level -> số
 * (MDAB.VibrateLevel); Texture2D của hint_cat -> đường dẫn 'res://...' gốc hoặc null.
 *
 * ===== API ABTestManager =====
 *   init_success(done?) -> true (gọi done ngay)        is_ab_init_done() / is_app_start_dyed() -> true
 *   is_ab_locsrv_fetched() -> false                    get_ab_string / get_ab_int / get_ab_float(key, default)
 *   dye_ab(key) và mọi dye_at_*() -> không làm gì       find_config(key) (theo key, vd 'misplace_react')
 *   get_all_configs() -> mảng 127 config               TIMING_* (hằng gốc)
 *   init_done / params_updated / remote_ready / locsrv_fetched / values_reloaded: .connect / .disconnect (không phát)
 *   ProtectScheme.eval_scheme(s) / days_since_first_open()       ColorblindPatternVariants.color_for(color, variant)
 *   classes.XxxConfig -> object config                 frozen() -> bản sao bảng giá trị chốt (theo key)
 *   setNow(fn ms) / setRandom(fn [0,1)) / setMemoryBytes(n) — tiêm thời gian, ngẫu nhiên (meow_feedback RANDOM),
 *     RAM máy (inter_unlock_memory; mặc định -1 = không đọc được -> mở khoá như gốc :33-34)
 * Mỗi config (AbConfigBase, ab_config_base.gd): key, default_value, value(), peek_value(), is_value_loaded() (true),
 *   is_debug_disabled() (false), dye() (phát MDBus AB_DYE), get_prev_saved_group() (khoá theo dõi đổi nhóm -> nhóm chốt,
 *   còn lại -1), consume_switch() / load_value() / init_default() (không làm gì). Override debug / cheat: bỏ.
 * Phụ thuộc lúc gọi (không lúc nạp file): MDState (get_session_count, get_current_level, get_session_played_count,
 *   get_today_played_count, get_first_open_time_ms), MDSession (get_today_active_sec, get_session_active_sec), MDBus.
 */
var MDAB = (function () {
    // ------------------------------------------------------------------ bảng giá trị chốt (key config -> giá trị)
    // PANDOKU (anh 01/11 "2b"): banner + interstitial mở từ màn 5, ngay phiên đầu (gốc màn 11, phiên 2). Giữ CD 60 s và
    // inter_extra_protect_lc session_game_2 (ván đầu mỗi phiên không xen quảng cáo).
    var FROZEN = {
        ad_compliance_ui: 2, app_login: 1, art_game_end_title: 1, att_dlg_logic: 1, auto_complete: 0,
        auto_screen_off: 0, auto_x_fill_mode: 0, banner_extra_protect_lc: '{no}', banner_unlock_diff_lc: '{all}',
        banner_unlock_level: 5, banner_unlock_session: 1, barrage_func: 0, bgm_test: 8, blind_mod: 2,
        blind_mod_color: 0, blind_mod_entry: 0, board_intro: 4, board_size_big: 1, cat_found_grid: 0, cat_toast: 0,
        combo_encourage: 3, combo_text: 2, combo_voice: 10, common_rewardad_logic: 1,
        daily_first_level_difficulty: 1, daily_streak: 1, daily_streak_encourage: 0, dailystreak_icon: 4,
        dc_beat_percent: 0, dc_costume: 0, dc_level: 0, dc_number: 0, dc_pass_page: 0, dc_start_toast: 0,
        dda_rank: 1, doubletap_protect: 0, draft_mode: 0, dyeing_test: 0, eliminate_effect: 5, fail_text: 0,
        fail_ui: 0, font_test_en: 0, font_test_jp: 0, font_test_zh: 0, found_cat_animation: 0, full_mark_feedback: 3,
        game_grid_ui: 0, golden_fish_func: 0, grid_blast: 0, guide_eliminate: 0, hard_button: 0,
        health_points_rule: '{1,end,3}', hint_cat: 0, hint_func: 0, home_entry_shape: 4, icon_crash: 0,
        inter_cd_lc: '{60}', inter_extra_protect_lc: '{session_game_2}', inter_prob: 3, inter_unlock_level: 5,
        inter_unlock_memory: 300, inter_unlock_session: 1, is_vip: 0, leaderboard_anim: 0,
        leaderboard_collection_levelwin: 0, leaderboard_func: 2, leaderboard_offline: 1, leaderboard_robot_logic: 0,
        level_btn_continue: 0, levelwin_anim: 0, life_icon: 1, living_days: '{0,2},{2,4},{4,7},{7,inf}',
        loading_page_test: 0, mark_sound: 0, meow_feedback: 3, misplace_react: 2, no_network_remind: 0,   // PANDOKU: meow 3
        normal_endgame_save: 1, normal_level: 11709, normal_start_toast: 6, normal_start_toast_text: 2,
        normal_top_ui: 6, nu_guide: 0, pass_anim_cat: 1, pass_page: 0, pass_text: 3, peekaboo_cat: 0,
        podium_per_game: 2, podium_per_leaderboard: 0, pre_cat: 1, pre_cat_fx: 0, privacy_pop: 0, prop_highlight: 7,
        prop_mouse: 1, prop_position: 0, push_local_text: 4, push_permission: 0, push_sounds: 2, push_style: 0,
        push_unlock_level: 0, rank_1st_frame: 1, rank_like_func: 2, rank_state: 1, rate_us_pop: '2',
        rate_us_pop_ui: 1, region_color: 2, revive_countdown: 0, revive_life: 3, reward_unlock_level: 0,
        rule_normal_rank: 8, score_encourage: 2, score_performance: 0, settings_language: 1, single_region_num: 3,
        size_cycle: 6, streak_protect: 2, swipe_logic: 0, swipe_protect: 1, third_rule_text: 1, thumb_up: 11,
        unfinished_game_open: 0, vibrate_add: 0, vibrate_combo: 0, vip_price: 0, win_encourage: 0, win_red_mark: 0,
        win_toast: 2
    };
    // khoá được ghi nhóm khi đổi (ab_config_base.gd:50-109 _SWITCH_STORE_INCLUDE + Trigger key=... của
    // assets/cfg/ab_switch_popup_strategy.json, trừ _SWITCH_STORE_EXCLUDE ["daily_streak"])
    var SWITCH_TRACKED = {
        normal_level: 1, golden_fish_func: 1, dyeing_test: 1, draft_mode: 1, dc_costume: 1, font_test_en: 1,
        font_test_zh: 1, font_test_jp: 1, game_auto_mark: 1, leaderboard_func: 1, prop_mouse: 1, rank_1st_frame: 1
    };
    // VibrateManager.Level (common/vibrate_manager.gd:29-38)
    var VibrateLevel = { LEVEL1: 0, LEVEL2: 1, LEVEL3: 2, LEVEL4: 3, LEVEL5: 4, LEVEL6: 5, LEVEL7: 6, LEVEL10: 7 };

    // ------------------------------------------------------------------ tiêm thời gian / ngẫu nhiên / RAM
    var _nowFn = function () { return Date.now(); };
    var _rand = Math.random;
    var _memBytes = -1;
    function setNow(fn) { _nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    function setRandom(fn) { _rand = typeof fn === 'function' ? fn : Math.random; }
    function setMemoryBytes(n) { _memBytes = typeof n === 'number' ? n : -1; }
    function _now() { return _nowFn(); }

    // ------------------------------------------------------------------ tiện ích kiểu Godot
    function _has(o, k) { return o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function _strip(s) { return String(s).replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, ''); }          // strip_edges
    function _isValidInt(s) { return /^[+-]?[0-9]+$/.test(s); }                                   // is_valid_int
    function _clampi(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function _roundi(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }                         // round: nửa ra xa 0
    // RegEx "\{([^}]*)\}" search_all -> các chuỗi trong ngoặc
    function _segs(raw) {
        var re = /\{([^}]*)\}/g, out = [], m;
        while ((m = re.exec(raw)) !== null) out.push(m[1]);
        return out;
    }
    function _ext(mod, m, dv) {
        var o = mod === 'state' ? (typeof MDState !== 'undefined' ? MDState : null)
            : (typeof MDSession !== 'undefined' ? MDSession : null);
        if (!o || typeof o[m] !== 'function') return dv;
        return o[m]();
    }
    function _log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }

    // ------------------------------------------------------------------ AbConfigBase (ab_config_base.gd)
    var BASE = {
        key: '',
        default_value: 0,
        init_default: function () {},                                              // :131-132 (đã chốt)
        value: function () { return _has(FROZEN, this.key) ? FROZEN[this.key] : this.default_value; },   // :136-139
        load_value: function () {},                                                // :152-170 (đã chốt)
        dye: function () {                                                         // :178-201 (dye_ab bỏ, còn dòng thời gian)
            if (typeof MDBus !== 'undefined') MDBus.emit_event(MDBus.EventName.AB_DYE, { key: this.key, value: this.value() });
        },
        // :212-231 — khoá theo dõi: lần nạp đầu ghi nhóm hiện tại xuống đĩa rồi đọc lại -> luôn = nhóm chốt; khoá khác -1
        get_prev_saved_group: function () { return _has(SWITCH_TRACKED, this.key) ? (this.value() | 0) : -1; },
        consume_switch: function () {},                                            // :243-246 (nhóm không bao giờ đổi)
        peek_value: function () { return this.value(); },                          // :292-310 (init xong = giá trị chốt)
        is_value_loaded: function () { return true; },                             // :336-337
        is_debug_disabled: function () { return false; }                           // :359-360
    };

    var CFG = {}, BY_KEY = {}, CLASSES = {}, ORDER = [];
    /** Tạo config: build(self) trả các hằng / hàm (hàm tham chiếu self, gỡ ra gọi riêng vẫn đúng). */
    function _cfg(prop, key, dflt, cls, build) {
        var o = Object.create(BASE), k;
        o.key = key;
        o.default_value = dflt;
        if (build) {
            var mem = build(o);
            for (k in mem) if (Object.prototype.hasOwnProperty.call(mem, k)) o[k] = mem[k];
        }
        CFG[prop] = o;
        BY_KEY[key] = o;
        CLASSES[cls] = o;
        ORDER.push(prop);
        return o;
    }
    function V(self) { return function () { return self.value(); }; }
    function I(self) { return function () { return self.value() | 0; }; }
    function P(self) { return function () { return self.peek_value() | 0; }; }

    // ================================================================== ProtectScheme (abtest/protect_scheme.gd)
    var ProtectScheme = (function () {
        var VALUE_NO_PROTECT = 'no';                                               // :27
        var SESSION_GAME = 'session_game_', DAY_GAME = 'day_game_', FIRST_DAY = 'first_day_',
            DAY_MIN = 'day_min_', SESSION_MIN = 'session_min_';                   // :30-34
        function begins(s, p) { return s.indexOf(p) === 0; }
        function ok() { return { blocked: false, reason: '' }; }
        function _parse_n(scheme, prefix) {                                       // :107-111
            var s = scheme.substr(prefix.length);
            return _isValidInt(s) ? parseInt(s, 10) : -1;
        }
        function _eval_count(scheme, prefix, played, label) {                     // :59-65
            var n = _parse_n(scheme, prefix);
            if (n < 0) return ok();
            if (played < n - 1) return { blocked: true, reason: label + ' ' + played + ' < 门槛 ' + (n - 1) + '(' + scheme + ')' };
            return ok();
        }
        function _eval_minutes(scheme, prefix, activeSec, label) {                // :70-77
            var n = _parse_n(scheme, prefix);
            if (n < 0) return ok();
            var th = n * 60;
            if (activeSec < th) return { blocked: true, reason: label + ' ' + activeSec + ' 秒 < 门槛 ' + th + ' 秒(' + scheme + ')' };
            return ok();
        }
        // :97-104 — bias = Time.get_time_zone_from_system().bias (phút, UTC+7 = 420) = -getTimezoneOffset()
        function days_since_first_open() {
            var first = _ext('state', 'get_first_open_time_ms', 0);
            if (first <= 0) return -1;
            var now = _now(), bias = -new Date(now).getTimezoneOffset() * 60;
            var firstDay = Math.floor((first / 1000 + bias) / 86400);
            var today = Math.floor((now / 1000 + bias) / 86400);
            return today - firstDay;
        }
        function _eval_first_day(scheme) {                                        // :80-89
            var n = _parse_n(scheme, FIRST_DAY);
            if (n < 0) return ok();
            var d = days_since_first_open();
            if (d < 0) return ok();
            if (d < n - 1) return { blocked: true, reason: '距首启 ' + d + ' 天 < 门槛 ' + (n - 1) + ' 天(' + scheme + ')' };
            return ok();
        }
        function eval_scheme(scheme) {                                            // :42-56
            scheme = String(scheme);
            if (scheme === VALUE_NO_PROTECT) return ok();
            if (begins(scheme, SESSION_GAME)) return _eval_count(scheme, SESSION_GAME, _ext('state', 'get_session_played_count', 0), '本 session 完局数');
            if (begins(scheme, DAY_GAME)) return _eval_count(scheme, DAY_GAME, _ext('state', 'get_today_played_count', 0), '今日完局数');
            if (begins(scheme, FIRST_DAY)) return _eval_first_day(scheme);
            if (begins(scheme, DAY_MIN)) return _eval_minutes(scheme, DAY_MIN, _ext('session', 'get_today_active_sec', 0), '今日前台活跃');
            if (begins(scheme, SESSION_MIN)) return _eval_minutes(scheme, SESSION_MIN, _ext('session', 'get_session_active_sec', 0), '本 session 前台活跃');
            return ok();
        }
        return {
            VALUE_NO_PROTECT: VALUE_NO_PROTECT, SCHEME_SESSION_GAME_PREFIX: SESSION_GAME, SCHEME_DAY_GAME_PREFIX: DAY_GAME,
            SCHEME_FIRST_DAY_PREFIX: FIRST_DAY, SCHEME_DAY_MIN_PREFIX: DAY_MIN, SCHEME_SESSION_MIN_PREFIX: SESSION_MIN,
            eval_scheme: eval_scheme, days_since_first_open: days_since_first_open
        };
    })();

    // ================================================================== ColorblindPatternVariants (colorblind_pattern_variants.gd)
    var ColorblindPatternVariants = (function () {
        var Variant = { CONTROL: 0, DARK_1: 1, DARK_2: 2, DARK_3: 3, LIGHT_1: 4, LIGHT_2: 5 };      // :21-28
        function rgba(c) {
            if (Array.isArray(c)) return [+c[0], +c[1], +c[2], c[3] === undefined ? 1 : +c[3]];
            if (c && Array.isArray(c.c)) return rgba(c.c);
            return [+c.r, +c.g, +c.b, c.a === undefined ? 1 : +c.a];
        }
        function same(src, a) {                                                   // trả cùng dạng đã nhận
            if (Array.isArray(src)) return a;
            if (src && Array.isArray(src.c)) return { c: a };
            return { r: a[0], g: a[1], b: a[2], a: a[3] };
        }
        function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
        // Color.get_h / get_s / get_v (core/math/color.cpp)
        function hsv(c) {
            var mn = Math.min(c[0], c[1], c[2]), mx = Math.max(c[0], c[1], c[2]), d = mx - mn, h = 0;
            if (d !== 0) {
                if (c[0] === mx) h = (c[1] - c[2]) / d;
                else if (c[1] === mx) h = 2 + (c[2] - c[0]) / d;
                else h = 4 + (c[0] - c[1]) / d;
                h /= 6;
                if (h < 0) h += 1;
            }
            return { h: h, s: mx !== 0 ? d / mx : 0, v: mx };
        }
        // Color.from_hsv -> set_hsv (core/math/color.cpp)
        function fromHsv(h, s, v, a) {
            if (s === 0) return [v, v, v, a];
            h *= 6;
            h = h % 6;
            var i = Math.floor(h), f = h - i, p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
            switch (i) {
                case 0: return [v, t, p, a];
                case 1: return [q, v, p, a];
                case 2: return [p, v, t, a];
                case 3: return [p, q, v, a];
                case 4: return [t, p, v, a];
                default: return [v, p, q, a];
            }
        }
        function dark(c, so, vo) {                                                // :58-67
            var x = hsv(c), s = x.s;
            if (s > 0.02) s = clampf(s + so, 0, 1);
            return fromHsv(x.h, s, clampf(x.v - vo, 0, 1), 1);
        }
        function lin(v) { return v < 0.04045 ? v * (1 / 12.92) : Math.pow((v + 0.055) * (1 / (1 + 0.055)), 2.4); }   // srgb_to_linear
        function cieL(c) {                                                        // :99-108
            var lum = 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
            if (lum > 216 / 24389) return 116 * Math.pow(lum, 1 / 3) - 16;
            return (24389 / 27) * lum;
        }
        function toWhite(c, w) { return [c[0] + (1 - c[0]) * w, c[1] + (1 - c[1]) * w, c[2] + (1 - c[2]) * w, c[3] + (1 - c[3]) * w]; }
        function light(c, lift) {                                                 // :74-95
            var base = cieL(c), s = clampf((base - 65) / (88 - 65), 0, 1), lf = s * s * (3 - 2 * s);   // smoothstep(65, 88)
            var delta = (10 + lift) + ((5.5 + lift) - (10 + lift)) * lf;           // lerpf
            var target = Math.min(base + delta, 98), lo = 0, hi = 1;
            for (var i = 0; i < 12; i++) {
                var mid = (lo + hi) * 0.5;
                if (cieL(toWhite(c, mid)) < target) lo = mid; else hi = mid;
            }
            var r = toWhite(c, (lo + hi) * 0.5);
            r[3] = 1;
            return r;
        }
        function color_for(bg, variant) {                                         // :35-52
            var c = rgba(bg), out;
            switch (variant | 0) {
                case Variant.CONTROL: out = dark(c, 0.026, 0.0345); break;
                case Variant.DARK_1: out = dark(c, 0.04, 0.065); break;
                case Variant.DARK_2: out = dark(c, 0.055, 0.105); break;
                case Variant.DARK_3: out = dark(c, 0.07, 0.15); break;
                case Variant.LIGHT_1: out = light(c, 0); break;
                case Variant.LIGHT_2: out = light(c, 3); break;
                default:
                    _log('ColorblindPatternVariants: variant lạ ' + variant + ', về nhóm đối chứng');
                    out = dark(c, 0.026, 0.0345);
            }
            return same(bg, out);
        }
        return { Variant: Variant, color_for: color_for };
    })();

    // ================================================================== 127 config (abtest/config/*.gd)
    _cfg('ad_compliance_ui', 'ad_compliance_ui', 2, 'AdComplianceUiConfig', function () {   // ad_compliance_ui_config.gd:12-26
        return { VALUE_HIDE: 0, VALUE_SHOW: 1, VALUE_SHOW_ICON: 2, VALUE_SHOW_ICON_TEXT: 3, VALUE_REGION_SPLIT: 4 };
    });

    _cfg('app_login', 'app_login', 0, 'AppLoginConfig', function (self) {          // app_login_config.gd
        var v = V(self), p = P(self);
        return {
            VALUE_DEFAULT: 0, VALUE_LOGIN_ONLY: 1, VALUE_LOGIN_WITH_SELECT: 2,   // :12-18
            is_login_enabled: function () { return v() !== 0; },                 // :25-26
            is_progress_select_enabled: function () { return p() === 2; }        // :43-44
        };
    });

    _cfg('art_game_end_title', 'art_game_end_title', 0, 'ArtGameEndTitleConfig', function (self) {
        var i = I(self);
        return {
            VALUE_LEGACY: 0, VALUE_OPTIMIZED: 1,                                  // art_game_end_title_config.gd:23-24
            is_title_quality_optimized: function () { return i() === 1; }         // :36-37
        };
    });

    _cfg('att_dlg_logic', 'att_dlg_logic', 1, 'AttDlgLogicConfig', function (self) {
        var v = V(self);
        return {
            VALUE_DEFAULT: 0, VALUE_SKIP_CUSTOM_GUIDE: 1, VALUE_RESTYLED_GUIDE: 2,   // att_dlg_logic_config.gd:10-12
            should_skip_custom_guide: function () { return v() === 1; },          // :19-20
            is_custom_guide_restyled: function () { return v() === 2; }           // :23-24
        };
    });

    _cfg('auto_complete', 'auto_complete', 0, 'AutoCompleteConfig', function () {  // auto_complete_config.gd:14-16
        return { VALUE_OFF: 0, VALUE_ON: 1, VALUE_LAST_CAT_ONLY: 2 };
    });

    _cfg('auto_screen_off', 'auto_screen_off', 0, 'AutoScreenOffConfig', function (self) {
        var v = V(self);
        return {
            VALUE_ALWAYS_ON: 0, VALUE_AUTO_OFF: 1,                                // auto_screen_off_config.gd:11-12
            is_auto_off: function () { return v() === 1; }                        // :19-20
        };
    });

    _cfg('auto_x_fill_mode', 'auto_x_fill_mode', 0, 'AutoXFillModeConfig', function (self) {
        var i = I(self);
        return {
            VALUE_OFF: 0, VALUE_INSTANT: 1, VALUE_SEQUENTIAL: 2,                  // auto_x_fill_mode_config.gd:18-20
            is_enabled: function () { return i() !== 0; },                        // :27-28
            is_instant: function () { return i() === 1; }                         // :31-32
        };
    });

    /** Chọn phần tử theo phân khúc living_days (banner_extra_protect_lc_config.gd:46-47 và các config _lc khác). */
    function _pickSeg(arr) {
        var ld = CFG.living_days, idx = ld.current_segment_index();
        return idx >= 0 && arr.length === ld.segment_count() && idx < arr.length ? idx : 0;
    }
    function _schemes(self) {                                                     // _parse_schemes (:52-62)
        var raw = _strip(String(self.value()));
        if (!raw) return [];
        var s = _segs(raw), out = [];
        for (var i = 0; i < s.length; i++) out.push(_strip(s[i]));
        return out;
    }

    _cfg('banner_extra_protect_lc', 'banner_extra_protect_lc', '{no}', 'BannerExtraProtectLcConfig', function (self) {
        return {
            VALUE_DEFAULT: '{no}',                                                // banner_extra_protect_lc_config.gd:26
            eval_start_banner: function () {                                      // :42-48
                var sc = _schemes(self);
                if (!sc.length) return { blocked: false, reason: '' };
                return ProtectScheme.eval_scheme(sc[_pickSeg(sc)]);
            },
            _parse_schemes: function () { return _schemes(self); }
        };
    });

    _cfg('banner_unlock_diff_lc', 'banner_unlock_diff_lc', '{all}', 'BannerUnlockDiffLcConfig', function (self) {
        function _size_allowed(seg, size) {                                       // :51-61
            var s = _strip(seg).toLowerCase();
            if (s === 'no') return false;
            if (s === 'all' || s === 'yes') return true;
            var parts = s.split(',');
            for (var i = 0; i < parts.length; i++) {
                var p = _strip(parts[i]);
                if (_isValidInt(p) && parseInt(p, 10) === size) return true;
            }
            return false;
        }
        return {
            VALUE_DEFAULT: '{all}',                                               // banner_unlock_diff_lc_config.gd:28
            is_unlocked_for_size: function (size) {                               // :41-47
                var segs = _schemes(self);
                if (!segs.length) return true;
                return _size_allowed(segs[_pickSeg(segs)], size | 0);
            },
            _size_allowed: _size_allowed,
            _parse_segments: function () { return _schemes(self); }               // :64-74
        };
    });

    _cfg('banner_unlock_level', 'banner_unlock_level', 11, 'BannerUnlockLevelConfig', function (self) {
        var v = V(self);
        return {
            DEFAULT_UNLOCK_LEVEL: 11,                                             // banner_unlock_level_config.gd:19
            is_unlocked_at: function (level) { return level >= v(); }             // :27-28
        };
    });

    _cfg('banner_unlock_session', 'banner_unlock_session', 2, 'BannerUnlockSessionConfig', function (self) {
        var v = V(self);
        return {
            DEFAULT_UNLOCK_SESSION: 2,                                            // banner_unlock_session_config.gd:20
            is_unlocked: function () { return _ext('state', 'get_session_count', 0) >= v(); }   // :28-29
        };
    });

    _cfg('barrage_func', 'barrage_func', 0, 'BarrageFuncConfig', function (self) {
        var i = I(self);
        function is_enabled_for(g) { return g === 1 || g === 2; }                 // barrage_func_config.gd:17-18
        function is_single_barrage_mode_for(g) { return g === 1; }                // :21-22
        function is_multi_barrage_mode_for(g) { return g === 2; }                 // :25-26
        function effective_value_for(g, lv) {                                     // :29-32
            if (lv < 11) return 0;
            return is_enabled_for(g) ? g : 0;
        }
        function effective_value() { return effective_value_for(i(), _ext('state', 'get_current_level', 1)); }   // :35-36
        return {
            VALUE_DISABLED: 0, VALUE_SINGLE: 1, VALUE_MULTI: 2, UNLOCK_LEVEL: 11, // :6-9
            is_enabled_for: is_enabled_for, is_single_barrage_mode_for: is_single_barrage_mode_for,
            is_multi_barrage_mode_for: is_multi_barrage_mode_for, effective_value_for: effective_value_for,
            effective_value: effective_value,
            is_enabled: function () { return is_enabled_for(effective_value()); },                         // :39-40
            is_single_barrage_mode: function () { return is_single_barrage_mode_for(effective_value()); }, // :43-44
            is_multi_barrage_mode: function () { return is_multi_barrage_mode_for(effective_value()); }    // :47-48
        };
    });

    _cfg('bgm_test', 'bgm_test', 8, 'BgmTestConfig', function (self) {
        var i = I(self);
        var RAIN = 'res://assets/audio/bgm/bgm_rain.ogg';                       // bgm_test_config.gd:58
        var FALLBACK = { state: 0, path: RAIN };                                  // :61
        var MUSIC_BY_GROUP = {                                                    // :64-72
            // PANDOKU 02/11 (anh chọn bật): nhạc rừng tre bgm_bamboo.ogg, công tắc Music mặc định BẬT (gốc state 0 = tắt)
            8: { state: 1, path: 'res://assets/audio/bgm/bgm_bamboo.ogg' },
            12: { state: 0, path: 'res://assets/audio/bgm/bgm_piano_rain.ogg' },
            13: { state: 0, path: 'res://assets/audio/bgm/bgm_piano_fireplace.ogg' },
            14: { state: 0, path: 'res://assets/audio/bgm/bgm_meowdoku_melody.ogg' },
            15: { state: 0, path: 'res://assets/audio/bgm/bgm_meowdoku_melody_rain.ogg' }
        };
        function entry(g) { return _has(MUSIC_BY_GROUP, g) ? MUSIC_BY_GROUP[g] : (MUSIC_BY_GROUP[8] || FALLBACK); }   // :84-85
        function music_state_for(g) { var e = entry(g); return _has(e, 'state') ? e.state | 0 : -1; }    // :88-89
        function music_path_for(g) { var e = entry(g); return _has(e, 'path') ? String(e.path) : ''; }    // :92-93
        function has_music_switch_for(g) { return music_state_for(g) !== -1; }                            // :96-97
        function default_music_on_for(g) { return music_state_for(g) === 1; }                             // :100-101
        return {
            VALUE_DISABLED: 0, VALUE_WHITE_NOISE: 1, VALUE_AFTERNOON_TEA: 2, VALUE_MEDITATION: 3, VALUE_CUTE: 4,
            VALUE_CUTE_DEFAULT_OFF: 5, VALUE_AFTERNOON_TEA_LOUD: 6, VALUE_G7: 7, VALUE_G8: 8, VALUE_G9: 9,
            VALUE_G10: 10, VALUE_G11: 11, VALUE_G12: 12, VALUE_G13: 13, VALUE_G14: 14, VALUE_G15: 15,   // :40-55
            MUSIC_BY_GROUP: MUSIC_BY_GROUP,
            _music_entry_for: entry, music_state_for: music_state_for, music_path_for: music_path_for,
            has_music_switch_for: has_music_switch_for, default_music_on_for: default_music_on_for,
            get_music_state: function () { return music_state_for(i()); },       // :104-105
            get_music_path: function () { return music_path_for(i()); },         // :108-109
            has_music_switch: function () { return has_music_switch_for(i()); }, // :112-113
            default_music_on: function () { return default_music_on_for(i()); }  // :116-117
        };
    });

    _cfg('blind_mod', 'blind_mod', 2, 'BlindModConfig', function () {              // blind_mod_config.gd:18-24
        return { VALUE_CONTROL: 0, VALUE_HIDE_ON_FILLED: 1, VALUE_KEEP_ON_FILLED: 2 };
    });

    _cfg('blind_mod_color', 'blind_mod_color', 0, 'BlindModColorConfig', function (self) {
        var i = I(self);
        return {
            VALUE_CONTROL: 0, VALUE_DARK_1: 1, VALUE_DARK_2: 2, VALUE_DARK_3: 3, VALUE_LIGHT_1: 4, VALUE_LIGHT_2: 5,   // :32-37
            pattern_color_for: function (bg) { return ColorblindPatternVariants.color_for(bg, i()); }               // :51-52
        };
    });

    _cfg('blind_mod_entry', 'blind_mod_entry', 0, 'BlindModEntryConfig', function () {   // blind_mod_entry_config.gd:9-14
        return { VALUE_SETTING_ONLY: 0, VALUE_GAME_PAGE: 1 };
    });

    _cfg('board_intro', 'board_intro', 0, 'BoardIntroConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_PATTERN_FIRST: 1, VALUE_PATTERN_SWEEP: 2, VALUE_PATTERN_FIRST_RETEST: 3,
            VALUE_PATTERN_SWEEP_RETEST: 4,                                        // board_intro_config.gd:15-19
            is_enabled: function () { return v() !== 0; },                        // :25-26
            is_pattern_first_intro: function () { return v() === 1 || v() === 3; },   // :28-29
            is_pattern_sweep: function () { return v() === 2 || v() === 4; }     // :31-32
        };
    });

    _cfg('board_size_big', 'board_size_big', 1, 'BoardSizeBigConfig', function () {   // board_size_big_config.gd:13-18
        return { VALUE_NORMAL: 0, VALUE_ENLARGED: 1 };
    });

    _cfg('cat_found_grid', 'cat_found_grid', 0, 'CatFoundGridConfig', function (self) {
        var i = I(self);
        return {
            VALUE_OFF: 0, VALUE_DIM_G1: 1, VALUE_DIM_G2: 2,                       // cat_found_grid_config.gd:16-18
            ALPHA_NONE: 1.0, ALPHA_DIM_G1: 0.25, ALPHA_DIM_G2: 0.15, ALPHA_NO_OVERRIDE: -1.0,   // :21-26
            is_dim_enabled: function () { return i() !== 0; },                    // :41-42
            dim_alpha: function () {                                              // :46-54 (override cheat bỏ)
                var g = i();
                if (g === 1) return 0.25;
                if (g === 2) return 0.15;
                return 1.0;
            }
        };
    });

    _cfg('cat_toast', 'cat_toast', 0, 'CatToastConfig', function (self) {
        var i = I(self);
        var TH = {                                                                // cat_toast_config.gd:93-101
            6: [3.0, 3, 25.0, 6], 7: [3.0, 4, 25.0, 6], 8: [6.0, 4, 25.0, 6], 9: [6.0, 4, 35.0, 8],
            10: [6.0, 5, 35.0, 8], 11: [8.0, 5, 45.0, 9], 12: [8.0, 5, 45.0, 9]
        };
        function is_enabled_for(g) { return g === 1 || g === 2 || g === 3; }      // :116-117
        function is_word_style_for(g) { return g === 2 || g === 3; }              // :120-121
        function is_fixed_text_for(g) { return g === 3; }                          // :124-125
        function _is_size_eligible_for(g, sz) { return is_enabled_for(g) && sz >= 6; }   // :163-164
        function _row_for(sz) { return TH[Math.min(sz, 12)]; }                    // :168-169
        function is_fast_first_cat_for(g, sz, sec, steps) {                       // :131-137
            if (!_is_size_eligible_for(g, sz)) return false;
            if (is_fixed_text_for(g)) return sec <= 3.0 || steps <= 4;
            var r = _row_for(sz);
            return sec <= r[0] || steps <= r[1];
        }
        function is_slow_place_for(g, sz, sec) {                                  // :140-146
            if (!_is_size_eligible_for(g, sz)) return false;
            if (is_fixed_text_for(g)) return sec >= 35.0;
            return sec >= _row_for(sz)[2];
        }
        function is_many_steps_for(g, sz, steps) {                                // :149-155
            if (!_is_size_eligible_for(g, sz)) return false;
            if (is_fixed_text_for(g)) return steps >= 8;
            return steps >= _row_for(sz)[3];
        }
        function is_streak_eligible_for(g, sz) { return _is_size_eligible_for(g, sz); }   // :159-160
        return {
            VALUE_OFF: 0, VALUE_PHRASE: 1, VALUE_WORD: 2, VALUE_FIXED: 3,         // :30-39
            MIN_BOARD_SIZE: 6, MAX_TABLE_SIZE: 12, FIXED_FIRST_CAT_SEC: 3.0, FIXED_FIRST_CAT_STEPS: 4,
            FIXED_SLOW_PLACE_SEC: 35.0, FIXED_MANY_STEPS: 8, THRESHOLDS_BY_SIZE: TH,   // :42-101
            IDX_FIRST_CAT_SEC: 0, IDX_FIRST_CAT_STEPS: 1, IDX_SLOW_PLACE_SEC: 2, IDX_MANY_STEPS: 3,   // :104-107
            is_enabled_for: is_enabled_for, is_word_style_for: is_word_style_for, is_fixed_text_for: is_fixed_text_for,
            is_fast_first_cat_for: is_fast_first_cat_for, is_slow_place_for: is_slow_place_for,
            is_many_steps_for: is_many_steps_for, is_streak_eligible_for: is_streak_eligible_for,
            is_enabled: function () { return is_enabled_for(i()); },             // :174-199
            is_word_style: function () { return is_word_style_for(i()); },
            is_fixed_text: function () { return is_fixed_text_for(i()); },
            is_fast_first_cat: function (sz, sec, steps) { return is_fast_first_cat_for(i(), sz, sec, steps); },
            is_slow_place: function (sz, sec) { return is_slow_place_for(i(), sz, sec); },
            is_many_steps: function (sz, steps) { return is_many_steps_for(i(), sz, steps); },
            is_streak_eligible: function (sz) { return is_streak_eligible_for(i(), sz); }
        };
    });

    _cfg('combo_encourage', 'combo_encourage', 3, 'ComboEncourageConfig', function () {   // combo_encourage_config.gd:22-32
        return {
            VALUE_DISABLED: 0, VALUE_ENCOURAGE_FIXED: 1, VALUE_ENCOURAGE_VOICE: 2, VALUE_ENCOURAGE_SCORE: 3,
            VALUE_ENCOURAGE_IQ: 4, VALUE_ENCOURAGE_FOLLOW: 5, VALUE_ENCOURAGE_VOICE_FEMALE: 6
        };
    });

    _cfg('combo_text', 'combo_text', 2, 'ComboTextConfig', function () {             // combo_text_config.gd:30-53
        return {
            VALUE_CONTROL: 0, VALUE_VARIANT_ORDINARY_1: 1, VALUE_VARIANT_ORDINARY_2: 2, VALUE_VARIANT_MEOW: 3,
            ENCOURAGE_PLAYER: 'AnimationPlayer2', ENCOURAGE_LEVEL_MAX: 10
        };
    });

    _cfg('combo_voice', 'combo_voice', 10, 'ComboVoiceConfig', function () {
        var KINDS = {                                                             // combo_voice_config.gd:41-52
            3: 'VOICE_NICE_S6', 4: 'VOICE_GREAT_S6', 5: 'VOICE_PERFECT_S6', 6: 'VOICE_EXCELLENT_S6',
            7: 'VOICE_AMAZING_S6', 8: 'VOICE_UNBELIEVABLE_S6', 9: 'VOICE_UNREAL_S10', 10: 'VOICE_INSANE_S10',
            11: 'VOICE_EPIC_S10', 12: 'VOICE_BREATHTAKING_S10'
        };
        return {
            VALUE_REAL_MALE_1: 6, VALUE_REAL_MALE_A_TEXT1: 9, VALUE_REAL_MALE_B_TEXT2: 10,
            VALUE_REAL_FEMALE_MEOW_TEXT3: 11, VOICE_NONE: -1,                    // :22-35
            // :63-64 — bảng giọng không phụ thuộc nhóm
            get_combo_voice: function (combo) { var k = _clampi(combo | 0, 3, 12); return _has(KINDS, k) ? KINDS[k] : -1; }
        };
    });

    _cfg('common_rewardad_logic', 'common_rewardad_logic', 1, 'CommonRewardadLogicConfig', function () {   // :14-21
        return { VALUE_NO_RESTORE: 0, VALUE_RESTORE: 1 };
    });

    _cfg('daily_first_level_difficulty', 'daily_first_level_difficulty', 1, 'DailyFirstLevelDifficultyConfig', function () {
        return { VALUE_CONTROL: 0, VALUE_REDUCE_ONE: 1 };                        // daily_first_level_difficulty_config.gd:16-21
    });

    _cfg('daily_streak', 'daily_streak', 1, 'DailyStreakConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_BASIC: 1, VALUE_CHALLENGE_ONLY: 2, VALUE_NO_REWARD: 3, VALUE_NO_LIT: 4,
            VALUE_ENTRY: 6, VALUE_ENTRY_REORDER: 7,                               // daily_streak_config.gd:20-26
            has_play_entry: function () { var g = v(); return g === 6 || g === 7; },   // :39-41
            is_settle_reorder: function () { return v() === 7; }                  // :44-45
        };
    });

    _cfg('daily_streak_encourage', 'daily_streak_encourage', 0, 'DailyStreakEncourageConfig', function (self) {
        var v = V(self);
        function enabled_for(g) { return g !== 0; }                               // daily_streak_encourage_config.gd:39-40
        function has_cat_for(g) { return g === 1 || g === 4; }                    // :42-43
        function uses_top_percent_for(g) { return g === 3 || g === 4; }           // :45-46
        return {
            VALUE_DISABLED: 0, VALUE_TAG_WITH_CAT: 1, VALUE_TAG_ONLY: 2, VALUE_TOP_ONLY: 3, VALUE_TOP_WITH_CAT: 4,   // :28-32
            enabled_for: enabled_for, has_cat_for: has_cat_for, uses_top_percent_for: uses_top_percent_for,
            is_enabled: function () { return enabled_for(v()); },                 // :49-50
            has_cat: function () { return has_cat_for(v()); },                    // :53-54
            uses_top_percent: function () { return uses_top_percent_for(v()); }   // :57-58
        };
    });

    _cfg('dailystreak_icon', 'dailystreak_icon', 0, 'DailystreakIconConfig', function (self) {
        var v = V(self), i = I(self);
        function g(group) { return group === undefined || group < 0 ? i() : group; }
        function canvas_content_rect(group) { return g(group) === 4 ? [88, -18, 334, 540] : [0, 0, 512, 512]; }   // :91-95
        return {
            VALUE_SUN: 0, VALUE_WOOL: 4, NODE_SUN: 'IconSun', NODE_WOOL: 'IconWool',   // dailystreak_icon_config.gd:18-23
            CANVAS_RECT_SUN: [0, 0, 512, 512], CANVAS_RECT_WOOL: [88, -18, 334, 540],  // :33-34
            DESIGN_SIZE_SUN: [70, 70], DESIGN_SIZE_WOOL: [49, 78], DESIGN_BASE_HEIGHT: 70.0,   // :38-43
            ANIM_SUN_LIGHT_UP: 'SunLightUp', ANIM_WOOL_SIGN: 'WoolSign',          // :54-55
            is_themed_icon: function () { return v() !== 0; },                    // :64-65
            icon_node_name: function (group) { return g(group) === 4 ? 'IconWool' : 'IconSun'; },   // :73-77
            unchecked_alpha: function () { return 1.0; },                         // :86-87
            canvas_content_rect: canvas_content_rect,
            is_canvas_calibrated: function (group) { return g(group) === 4; },    // :100-104
            has_unchecked_art: function (group) { return g(group) === 4; },       // :107-111
            canvas_content_center: function (group) {                             // :114-116
                var r = canvas_content_rect(group);
                return [r[0] + r[2] * 0.5, r[1] + r[3] * 0.5];
            },
            design_icon_size: function (group) { return g(group) === 4 ? [49, 78] : [70, 70]; },   // :120-124
            checkin_anim: function (group) { return g(group) === 4 ? 'WoolSign' : 'SunLightUp'; }, // :129-133
            plays_on_every_checkin: function (group) { return g(group) === 4; },  // :140-142
            all_form_node_names: function () { return ['IconSun', 'IconWool']; },    // :147-148
            unchecked_anim: function () { return ''; },                           // :153-154
            idle_loop_anim: function () { return ''; },                           // :158-159
            idle_loop_delay: function () { return 0.0; },                         // :164-165
            page_lit_anim: function () { return ''; },                            // :172-173
            page_lit_slot_delay: function () { return -1.0; },                    // :179-180
            tap_hint_key: function (group) { return g(group) === 4 ? 'DAILY_STREAK_TAP_YARN' : 'DAILY_STREAK_TAP_SUN'; }   // :185-189
        };
    });

    _cfg('dc_beat_percent', 'dc_beat_percent', 0, 'DcBeatPercentConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_ANCHOR_CURVE: 1,                              // dc_beat_percent_config.gd:19-21
            is_anchor_curve: function () { return v() === 1; }                    // :30-31
        };
    });

    _cfg('dc_costume', 'dc_costume', 0, 'DcCostumeConfig', function (self) {
        var p = P(self);
        return {
            VALUE_OFF: 0, VALUE_ON: 1,                                            // dc_costume_config.gd:30-31
            has_costume: function () { return p() === 1; },                       // :38-39
            can_replay: function () { return p() === 1; }                         // :44-45
        };
    });

    _cfg('dc_level', 'dc_level', 0, 'DcLevelConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_TIERED_10: 1, VALUE_TIERED_12_EASY: 2, VALUE_TIERED_12_HARD: 3, VALUE_RANDOM: 4,   // :18-22
            is_override_enabled: function () { return v() !== 0; },               // dc_level_config.gd:29-30
            get_pool_size: function (lv, seed) {                                  // :35-49
                switch (v()) {
                    case 1: return lv <= 200 ? 10 : 12;
                    case 2: return 12;
                    case 3: return 12;
                    case 4: return seed % 2 === 0 ? 10 : 12;
                    default: return 10;
                }
            },
            get_pool_rank: function (lv, seed) {                                  // :54-85
                switch (v()) {
                    case 1: return lv <= 50 ? 3 : (lv <= 100 ? 4 : 5);
                    case 2: return lv <= 100 ? 3 : 4;
                    case 3: return lv <= 50 ? 3 : (lv <= 100 ? 4 : 5);
                    case 4:
                        var r = (seed + 1) % 10;
                        return r < 4 ? 3 : (r < 8 ? 4 : 5);
                    default: return 3;
                }
            },
            use_gc_bank: function (sz, off) { return sz === 10 ? true : off % 2 !== 0; }   // :91-95
        };
    });

    _cfg('dc_number', 'dc_number', 0, 'DcNumberConfig', function (self) {
        var i = I(self);
        return {
            VALUE_CONTROL: 0, VALUE_COUNT: 1, VALUE_COUNT_AVATAR: 2,              // dc_number_config.gd:21-23
            is_count_visible: function () { var g = i(); return g === 1 || g === 2; },   // :32-34
            has_avatars: function () { return i() === 2; }                        // :38-39
        };
    });

    _cfg('dc_pass_page', 'dc_pass_page', 0, 'DcPassPageConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_QUANT_BOARD: 1,                               // dc_pass_page_config.gd:13-14
            is_quant_board: function () { return v() === 1; }                     // :22-23
        };
    });

    _cfg('dc_start_toast', 'dc_start_toast', 0, 'DcStartToastConfig', function (self) {
        var v = V(self);
        return {
            VALUE_HIDE: 0, VALUE_SHOW: 1,                                         // dc_start_toast_config.gd:19-20
            is_enabled: function () { return v() === 1; }                         // :28-29
        };
    });

    _cfg('dda_rank', 'dda_rank', 1, 'DdaRankConfig', function () {                // dda_rank_config.gd:20-27
        return { VALUE_CONTROL: 0, VALUE_RETRY_ONCE: 1, VALUE_TOOL_REVIVE: 2, VALUE_ANY_ACTION: 3 };
    });

    _cfg('doubletap_protect', 'doubletap_protect', 0, 'DoubletapProtectConfig', function (self) {
        var v = V(self), i = I(self);
        var st = { last: -1, until: -1 };                                         // _last_double_tap_ms / _high_freq_until_ms (:173-174)
        function ticks() { return _now(); }                                       // Time.get_ticks_msec
        function uses_hf() { var g = i(); return g === 5 || g === 6 || g === 7; } // :176-179
        function is_high_freq_active() {                                          // :182-185
            if (!uses_hf()) return false;
            return st.until >= 0 && ticks() < st.until;
        }
        function compute_high_freq_until_ms(now, last, win, cd) {                 // :218-224
            if (last < 0) return -1;
            if (now - last >= win) return -1;
            return now + cd;
        }
        // debug override (:258-285) bỏ -> luôn giá trị mặc định
        function window_300_sec() { return 0.3; }                                 // :240-241
        function high_freq_window_sec() { return 0.65; }                          // :244-245
        function high_freq_cd_sec() { return 0.66; }                              // :248-249
        function high_freq_lock_cd_sec() { return 0.25; }                         // :252-253
        return {
            VALUE_CONTROL: 0, VALUE_SHORTEN: 1, VALUE_BY_TRUTH: 2, VALUE_BY_CONFLICT: 3, VALUE_WINDOW_300: 4,
            VALUE_HIGH_FREQ_PROMOTE: 5, VALUE_HIGH_FREQ_AUTOFIX: 6, VALUE_HIGH_FREQ_LOCK: 7,   // :27-35
            LONG_SEC: 0.35, SHORT_SEC: 0.25, WINDOW_300_SEC_DEFAULT: 0.3, HIGH_FREQ_WINDOW_SEC_DEFAULT: 0.65,
            HIGH_FREQ_CD_SEC_DEFAULT: 0.66, HIGH_FREQ_LOCK_CD_SEC_DEFAULT: 0.25,  // :38-49
            window_sec: function (truthHasCat, wouldConflict) {                   // :70-81
                switch (v()) {
                    case 1: return 0.25;
                    case 2: return truthHasCat ? 0.35 : 0.25;
                    case 3: return wouldConflict ? 0.25 : 0.35;
                    case 4: return window_300_sec();
                }
                return 0.35;
            },
            needs_truth: function () { return v() === 2; },                       // :84-85
            needs_conflict: function () { return v() === 3; },                    // :88-89
            should_promote_tap: function (truthHasCat) { return v() === 5 && !!truthHasCat && is_high_freq_active(); },   // :93-94
            is_promote_group: function () { return v() === 5; },                  // :97-98
            is_autofix_group: function () { return v() === 6; },                  // :101-102
            should_autofix: function () { return v() === 6 && is_high_freq_active(); },   // :105-106
            // :124-150 — origin / candidates: {x, y}; pixelDistSq song song candidates (tuỳ chọn)
            pick_autofix_target: function (origin, candidates, pixelDistSq) {
                pixelDistSq = pixelDistSq || [];
                var hasPx = pixelDistSq.length === candidates.length && candidates.length > 0;
                var best = { x: -1, y: -1 }, bestD = 2147483647, bestPx = Infinity, tie = false;
                for (var k = 0; k < candidates.length; k++) {
                    var c = candidates[k], dx = c.x - origin.x, dy = c.y - origin.y, d = dx * dx + dy * dy;
                    var px = hasPx ? +pixelDistSq[k] : 0;
                    if (d < bestD) { bestD = d; bestPx = px; best = { x: c.x, y: c.y }; tie = false; }
                    else if (d === bestD) {
                        if (!hasPx) tie = true;
                        else if (px < bestPx) { bestPx = px; best = { x: c.x, y: c.y }; }
                    }
                }
                return tie ? { x: -1, y: -1 } : best;
            },
            should_lock_after_mark_or_error: function () { return v() === 7 && is_high_freq_active(); },   // :158-159
            is_high_freq_active: is_high_freq_active,
            notify_double_tap: function (wasCorrect) {                            // :200-213
                if (!uses_hf() || !wasCorrect) return;
                var now = ticks();
                var until = compute_high_freq_until_ms(now, st.last, Math.floor(high_freq_window_sec() * 1000),
                    Math.floor(high_freq_cd_sec() * 1000));
                if (until >= 0) st.until = until;
                st.last = now;
            },
            compute_high_freq_until_ms: compute_high_freq_until_ms,
            reset_high_freq_state: function () { st.last = -1; st.until = -1; }, // :227-229
            high_freq_remaining_sec: function () {                                // :232-235
                if (!is_high_freq_active()) return 0.0;
                return (st.until - ticks()) / 1000;
            },
            window_300_sec: window_300_sec, high_freq_window_sec: high_freq_window_sec,
            high_freq_cd_sec: high_freq_cd_sec, high_freq_lock_cd_sec: high_freq_lock_cd_sec
        };
    });

    _cfg('draft_mode', 'draft_mode', 0, 'DraftModeConfig', function (self) {
        var p = P(self);
        return {
            VALUE_CONTROL: 0, VALUE_APPLY_INPLACE: 1, VALUE_APPLY_INDEPENDENT: 2, VALUE_AUTO_WIN: 3,
            VALUE_AUTO_WIN_PERSIST: 4, VALUE_TOOL: 5,                             // draft_mode_config.gd:23-28
            is_tool_mode: function () { return p() === 5; }                       // :51-52
        };
    });

    _cfg('dyeing_test', 'dyeing_test', 0, 'DyeingTestConfig', function () {
        return {
            VALUE_SKIP_WAIT: 0, VALUE_WAIT: 1,                                    // dyeing_test_config.gd:11-14
            should_skip_for_cached: function (cached) { return cached !== 1; }    // :22-23
        };
    });

    _cfg('eliminate_effect', 'eliminate_effect', 2, 'EliminateEffectConfig', function (self) {
        var v = V(self);
        return {
            VALUE_LEGACY_DEFAULT: 0, VALUE_LEGACY_SHRINK: 1, VALUE_CONTROL: 2, VALUE_CELL_SQUEEZE: 3,
            VALUE_CROSS_BIG: 4, VALUE_NEW_ART: 5, VALUE_FULL: 6,                  // eliminate_effect_config.gd:24-30
            is_experiment_group: function () { var g = v(); return g === 3 || g === 4 || g === 5 || g === 6; },   // :37-40
            is_cell_squeeze: function () { var g = v(); return g === 3 || g === 6; },   // :43-45
            is_cross_big: function () { var g = v(); return g === 4 || g === 6; },  // :48-50
            use_new_art: function () { var g = v(); return g === 5 || g === 6; }    // :53-55
        };
    });

    _cfg('fail_text', 'fail_text', 0, 'FailTextConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_PROGRESS_TEXT: 1, VALUE_REVIVE_PROMOTE: 2,     // fail_text_config.gd:11-13
            should_show_encourage: function () { return v() >= 1; },              // :21-22
            should_show_revive_promote: function () { return v() === 2; }         // :25-26
        };
    });

    _cfg('fail_ui', 'fail_ui', 0, 'FailUiConfig', function (self) {
        var i = I(self);
        return {
            VALUE_CONTROL: 0, VALUE_REPLACE: 1, VALUE_ADD: 2,                     // fail_ui_config.gd:16-18
            shows_progress_bar: function () { var g = i(); return g === 1 || g === 2; },   // :26-28
            hides_count_text: function () { return i() === 1; }                   // :32-33
        };
    });

    _cfg('font_test_en', 'font_test_en', 0, 'FontTestEnConfig', function (self) {
        var v = V(self);
        return {
            VALUE_ROBOTO: 0, VALUE_BALOO2: 1, VALUE_ALIMAMA: 2, VALUE_GEOM_EN: 3, // font_test_en_config.gd:18-21
            is_baloo2: function () { return v() === 1; },                         // :33-34
            is_alimama: function () { return v() === 2; },                        // :37-38
            is_geom_en: function () { return v() === 3; }                         // :41-42
        };
    });

    _cfg('font_test_jp', 'font_test_jp', 0, 'FontTestJpConfig', function (self) {
        var v = V(self);
        return {
            VALUE_NONE: 0, VALUE_NOTO_WEIGHTED: 1, VALUE_YUAN_QUAN_YUAN_2TW: 2,   // font_test_jp_config.gd:17-19
            is_noto_weighted: function () { return v() === 1; },                  // :29-30
            is_yuan_quan_yuan_2tw: function () { return v() === 2; }              // :33-34
        };
    });

    _cfg('font_test_zh', 'font_test_zh', 0, 'FontTestZhConfig', function (self) {
        var v = V(self);
        return {
            VALUE_NONE: 0, VALUE_HAN_SAN_QUAN_YUAN: 1, VALUE_YUAN_QUAN_YUAN_2TW: 2,   // font_test_zh_config.gd:17-19
            is_han_san_quan_yuan: function () { return v() === 1; },              // :30-31
            is_yuan_quan_yuan_2tw: function () { return v() === 2; }              // :34-35
        };
    });

    _cfg('found_cat_animation', 'found_cat_animation', 0, 'FoundCatAnimationConfig', function (self) {
        var i = I(self);
        return {
            VALUE_CONTROL: 0, VALUE_BLINK_ALL: 1, VALUE_NEW_ANIM: 2, VALUE_BLINK_ALL_PLUS_NEW_WIN: 3,
            VALUE_SIGH_ALL_ON_WRONG: 4, NEW_FOUND_ANIM_NAME: 'Appear_heart',      // found_cat_animation_config.gd:62-73
            should_blink_all_found: function () { var g = i(); return g === 1 || g === 3; },   // :81-83
            single_found_anim_name: function () { return i() === 2 ? 'Appear_heart' : ''; },   // :92-93
            win_replay_anim_name: function () { var g = i(); return g === 2 || g === 3 ? 'Appear_heart' : ''; },   // :101-105
            should_sigh_all_on_wrong: function () { return i() === 4; }           // :113-114
        };
    });

    _cfg('full_mark_feedback', 'full_mark_feedback', 0, 'FullMarkFeedbackConfig', function (self) {
        var i = I(self);
        return {
            VALUE_NONE: 0, VALUE_FULL_MARK_WITH_TEXT: 1, VALUE_FULL_MARK_ANIM_ONLY: 2, VALUE_UNIT_CLEAR_WITH_TEXT: 3,
            VALUE_UNIT_CLEAR_NO_TEXT: 4,                                          // full_mark_feedback_config.gd:25-29
            has_full_mark_feedback: function () { return i() !== 0; },            // :37-38
            has_full_mark_text: function () { var g = i(); return g === 1 || g === 3 || g === 4; },   // :41-45
            has_unit_clear_feedback: function () { var g = i(); return g === 3 || g === 4; },        // :48-50
            has_unit_clear_text: function () { return i() === 3; }                // :53-54
        };
    });

    _cfg('game_grid_ui', 'game_grid_ui', 0, 'GameGridUiConfig', function (self) {
        var v = V(self), i = I(self);
        var CORNER = { 12: 4, 11: 5, 10: 6, 9: 7, 8: 8, 7: 9, 6: 10, 5: 11, 4: 12 };   // game_grid_ui_config.gd:13-23
        var LAYOUT = [                                                            // :47-53
            { board_padding: 15, cell_gap: 4, bg_corner: 30 }, { board_padding: 7, cell_gap: 2, bg_corner: 30 },
            { board_padding: 9, cell_gap: 3, bg_corner: 10 }, { board_padding: 15, cell_gap: 5, bg_corner: 30 },
            { board_padding: 15, cell_gap: 4, bg_corner: 30 }
        ];
        function grp() { var g = i(); return g < 0 || g >= LAYOUT.length ? 0 : g; }
        function is_restore_pre_111() { return v() === 4; }                       // :39-40
        return {
            VALUE_NOMAL: 0, VALUE_SINGLE_LINE: 1, VALUE_REDUCE_SPACING: 2, VALUE_DIFFERENT_CORNERS: 3,
            VALUE_RESTORE_PRE_111: 4, CORNER_RADIUS_BY_SIZE: CORNER, LAYOUT_BY_GROUP: LAYOUT,   // :5-11
            CELL_FACE_PX_DEFAULT: 100, CELL_FACE_PX_PRE_111: 95,                  // :65-66
            is_single_line: function () { return v() === 1; },                    // :29-30
            is_reduce_spacing: function () { return v() === 2; },                 // :32-33
            is_different_corners: function () { return v() === 3; },              // :35-36
            is_restore_pre_111: is_restore_pre_111,
            get_difference_size_cell_corners: function (size) { return _has(CORNER, size) ? CORNER[size] : 10; },   // :42-43
            get_cell_face_px: function () { return is_restore_pre_111() ? 95 : 100; },   // :71-72
            get_board_layout: function () { var l = LAYOUT[grp()]; return { board_padding: l.board_padding, cell_gap: l.cell_gap, bg_corner: l.bg_corner }; },   // :74-78
            solve_local_layout: function (sz) {                                   // :104-120
                var g = grp(), lo = LAYOUT[g], p = lo.board_padding, gs = lo.cell_gap;
                if (g === 0 || g === 4 || sz <= 0) return { padding: p, gap: gs, slot: 100 + 2 * gs };
                var scale = (1008.0 - 2 * p - 2 * sz * gs) / (100.0 * sz);
                if (scale <= 0) return { padding: p, gap: gs, slot: 100 + 2 * gs };
                var gl = _roundi(gs / scale), pl = _roundi(p / scale);
                return { padding: pl, gap: gl, slot: 100 + 2 * gl };
            }
        };
    });

    _cfg('golden_fish_func', 'golden_fish_func', 0, 'GoldenFishFuncConfig', function (self) {
        var i = I(self), p = P(self);
        return {
            VALUE_CONTROL: 0, VALUE_ON: 1, VALUE_RANDOM: 2, VALUE_RANK_ALT: 3, VALUE_SIZE_UP: 4, VALUE_DIFF_EXT: 5,   // :31-61
            is_enabled: function () { return p() !== 0; },                        // golden_fish_func_config.gd:90-91
            uses_shuffled_pick: function () { var g = i(); return g === 2 || g === 3; },   // :110-112
            uses_upsized_size_cycle: function () { return i() === 4; },           // :117-118
            uses_alternating_rank: function () { return i() === 3; },             // :124-125
            uses_random_first_rank: function () { return i() === 3; },            // :136-137
            uses_diff_ext_rank: function () { return i() === 5; },                // :145-146
            current_group: function () { return i(); }                            // :151-152
        };
    });

    _cfg('grid_blast', 'grid_blast', 0, 'GridBlastConfig', function (self) {
        var i = I(self);
        function is_enabled() { var g = i(); return g === 1 || g === 2; }         // grid_blast_config.gd:49-51
        function is_tiered() { return i() === 2; }                                // :54-55
        return {
            VALUE_CONTROL: 0, VALUE_UNIFORM: 1, VALUE_TIERED: 2, TIER_COUNT: 3,   // :22-35
            is_enabled: is_enabled, is_tiered: is_tiered,
            blast_tier: function (found, total) {                                 // :69-78
                if (!is_enabled() || found <= 0 || total <= 0) return 0;
                if (!is_tiered()) return 1;
                var t = 1, b = [30, 60];
                for (var k = 0; k < b.length; k++) if (found * 100 > b[k] * total) t += 1;
                return t;
            }
        };
    });

    _cfg('guide_eliminate', 'guide_eliminate', 0, 'GuideEliminateConfig', function (self) {
        var v = V(self);
        return {
            VALUE_RELEASE_ON_UP: 0, VALUE_PRESS_ALIGNED: 1,                       // guide_eliminate_config.gd:9-10
            is_press_aligned: function () { return v() === 1; }                   // :19-20
        };
    });

    _cfg('hard_button', 'hard_button', 0, 'HardButtonConfig', function (self) {
        var v = V(self);
        return {
            VALUE_DEFAULT: 0, VALUE_STARS_FIRE: 1, VALUE_YELLOW_FIRE: 2, VALUE_RED1: 3, VALUE_RED2: 4,   // hard_button_config.gd:12-16
            effect_variant: function () { return v(); }                           // :24-25
        };
    });

    _cfg('health_points_rule', 'health_points_rule', '{1,end,3}', 'HealthPointsRuleConfig', function (self) {
        function _parse_level_token(tok) {                                        // health_points_rule_config.gd:104-110
            var t = _strip(tok).toLowerCase();
            if (t === 'end') return 100000;
            if (_isValidInt(t)) return parseInt(t, 10);
            return -1;
        }
        function _parse_dsl(dsl) {                                                // :63-101
            var trimmed = _strip(dsl);
            if (!trimmed) return [];
            var out = [], segs = trimmed.split(',{');
            for (var k = 0; k < segs.length; k++) {
                var st = _strip(segs[k]);
                if (st.indexOf('{') !== 0) st = '{' + st;
                st = st.substr(1);                                                // trim_prefix("{")
                if (st.length && st.charAt(st.length - 1) === '}') st = st.substr(0, st.length - 1);   // trim_suffix("}")
                var parts = st.split(',');
                if (parts.length !== 3) { _log('HealthPointsRule: đoạn DSL "' + st + '" không đủ 3 phần'); return []; }
                var s = _parse_level_token(parts[0]), e = _parse_level_token(parts[1]);
                if (s < 1 || e <= s) { _log('HealthPointsRule: đoạn DSL "' + st + '" khoảng màn sai'); return []; }
                var lt = parts[2].toLowerCase(), en = { start: s, end: e, kind: lt, is_inf: false };
                if (lt === 'inf') en.is_inf = true;
                else if (lt === 'board') en.kind = 'board';
                else if (_isValidInt(lt)) {
                    if (parseInt(lt, 10) < 1) { _log('HealthPointsRule: số mạng < 1 ở "' + st + '"'); return []; }
                } else { _log('HealthPointsRule: số mạng lạ "' + lt + '"'); return []; }
                if (out.length && s < out[out.length - 1].end) { _log('HealthPointsRule: đoạn "' + st + '" chồng / lộn thứ tự'); return []; }
                out.push(en);
            }
            return out;
        }
        function get_rule_dsl() { return String(self.value()); }                  // :34-35
        return {
            VALUE_CONTROL: '{1,end,3}', DEFAULT_LIVES: 3,                         // :20-27
            get_rule_dsl: get_rule_dsl,
            lives_for_level: function (lv, sz) {                                  // :44-56
                var iv = _parse_dsl(get_rule_dsl());
                if (!iv.length) return { lives: 3, inf: false };
                for (var k = 0; k < iv.length; k++) {
                    var en = iv[k];
                    if (lv >= en.start && lv < en.end) {
                        if (en.is_inf) return { lives: 3, inf: true };
                        if (en.kind === 'board') return { lives: sz, inf: false };
                        return { lives: parseInt(String(en.kind), 10) || 0, inf: false };
                    }
                }
                return { lives: 3, inf: false };
            },
            _parse_dsl: _parse_dsl
        };
    });

    _cfg('hint_cat', 'hint_cat', 0, 'HintCatConfig', function (self) {
        var v = V(self);
        return {
            VALUE_BULB: 0, VALUE_BULB_PAW: 1, VALUE_BULB_EAR: 2, VALUE_YARN_BULB: 3, VALUE_BULB_EAR2: 4,   // hint_cat_config.gd:17-21
            is_cat_hint: function () { return v() !== 0; },                       // :35-36
            icon_texture: function () {                                           // :41-51 (Texture2D -> đường dẫn)
                switch (v()) {
                    case 1: return 'res://assets/sprites/game/icon_hint_bulb_paw.png';
                    case 2: return 'res://assets/sprites/game/icon_hint_bulb_ear.png';
                    case 3: return 'res://assets/sprites/game/icon_hint_yarn_bulb.png';
                    case 4: return 'res://assets/sprites/game/icon_hint_bulb_ear2.png';
                }
                return null;
            }
        };
    });

    _cfg('hint_func', 'hint_func', 0, 'HintFuncConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_COLOR_EXCLUDE: 1, VALUE_REVERSE_SET_LOCKING: 2, VALUE_BOTH: 3,   // hint_func_config.gd:17-20
            has_color_exclude: function () { var g = v(); return g === 1 || g === 3; },          // :29-31
            has_reverse_set_locking: function () { var g = v(); return g === 2 || g === 3; }     // :37-39
        };
    });

    _cfg('home_entry_shape', 'home_entry_shape', 0, 'HomeEntryShapeConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CURRENT_WIDGET: 0, VALUE_BTN_TWO_WIDGET: 1, VALUE_ICON_TOP: 2, VALUE_LOGO_SWAP: 3, VALUE_RANK_SIDE: 4,   // :16-20
            get_shape: function () { return v() | 0; },                           // home_entry_shape_config.gd:29-30
            is_enabled: function () { return v() !== 0; },                        // :33-34
            has_daily_btn: function () { var g = v(); return g === 1 || g === 3 || g === 4; },   // :38-39
            is_logo_swapped: function () { return v() === 3; }                    // :43-44
        };
    });

    _cfg('icon_crash', 'icon_crash', 0, 'IconCrashConfig', function (self) {
        var v = V(self);
        return {
            VALUE_HEART_CRASH: 0, VALUE_NO_CRASH: 1, VALUE_FISH_CRASH: 2,          // icon_crash_config.gd:10-12
            is_no_crash: function () { return v() === 1; },                       // :18-19
            is_fish_crash: function () { return v() === 2; }                      // :21-22
        };
    });

    _cfg('inter_cd_lc', 'inter_cd_lc', '{60}', 'InterCdLcConfig', function (self) {
        function _parse_values() {                                                // inter_cd_lc_config.gd:45-57
            var raw = _strip(String(self.value()));
            if (!raw) return [];
            var s = _segs(raw), out = [];
            for (var k = 0; k < s.length; k++) {
                var inner = _strip(s[k]);
                if (_isValidInt(inner)) out.push(parseInt(inner, 10));
            }
            return out;
        }
        return {
            VALUE_DEFAULT: '{60}',                                                // :22
            get_cd_sec: function () {                                             // :35-42
                var vals = _parse_values();
                if (!vals.length) return 60;
                return vals[_pickSeg(vals)];
            },
            _parse_values: _parse_values
        };
    });

    _cfg('inter_extra_protect_lc', 'inter_extra_protect_lc', '{session_game_2}', 'InterExtraProtectLcConfig', function (self) {
        return {
            VALUE_DEFAULT: '{session_game_2}',                                    // inter_extra_protect_lc_config.gd:28
            eval_start_interstitial: function () {                                // :43-49
                var sc = _schemes(self);
                if (!sc.length) return { blocked: false, reason: '' };
                return ProtectScheme.eval_scheme(sc[_pickSeg(sc)]);
            },
            _parse_schemes: function () { return _schemes(self); }                // :53-63
        };
    });

    _cfg('inter_prob', 'inter_prob', 3, 'InterProbConfig', function (self) {
        var i = I(self);
        var LIVE = [3, 4, 5, 6], TIER_UPPERS = [2, 4, 6, 9, 20, 50, 100];         // inter_prob_config.gd:62-67, :83
        var SHOW = {                                                              // :87-91
            4: [100, 95, 90, 85, 82, 80, 78, 75], 5: [98, 96, 94, 92, 90, 85, 80, 75], 6: [98, 97, 95, 92, 90, 88, 87, 85]
        };
        function live_group_for(g) { return LIVE.indexOf(g) >= 0 ? g : 3; }      // :100-101
        function session_game_percent_for(g, n) {                                 // :106-113
            var lg = live_group_for(g), pc = _has(SHOW, lg) ? SHOW[lg] : [];
            if (!pc.length) return 100;
            for (var k = 0; k < TIER_UPPERS.length; k++) if (n <= TIER_UPPERS[k]) return pc[k];
            return pc[TIER_UPPERS.length];
        }
        function is_reward_gate_triggered_for(views) { return views >= 1; }      // :117-118
        function effective_percent_for(g, views, n) {                             // :123-127
            var rp = is_reward_gate_triggered_for(views) ? 80 : 100;
            return Math.min(rp, session_game_percent_for(g, n));
        }
        return {
            VALUE_CONTROL: 0, VALUE_PROB_50_AT_3: 1, VALUE_PROB_70_AT_2: 2, VALUE_PROB_80_AT_1: 3,
            VALUE_SESSION_HEAD_KEEP: 4, VALUE_SESSION_EVEN: 5, VALUE_SESSION_LIGHT: 6,   // :53-59
            REWARD_GATE_THRESHOLD: 1, REWARD_GATE_PERCENT: 80, PERCENT_NO_CUT: 100, SHOW_PERCENT_BY_GROUP: SHOW,   // :73-91
            live_group_for: live_group_for, session_game_percent_for: session_game_percent_for,
            is_reward_gate_triggered_for: is_reward_gate_triggered_for, effective_percent_for: effective_percent_for,
            live_group: function () { return live_group_for(i()); },              // :131-132
            has_session_game_gate: function () { return _has(SHOW, live_group_for(i())); },   // :136-137
            session_game_percent: function (n) { return session_game_percent_for(i(), n); },  // :141-142
            is_reward_gate_triggered: function (views) { return is_reward_gate_triggered_for(views); },   // :146-147
            effective_percent: function (views, n) { return effective_percent_for(i(), views, n); }   // :151-152
        };
    });

    _cfg('inter_unlock_level', 'inter_unlock_level', 11, 'InterUnlockLevelConfig', function (self) {
        var v = V(self);
        return {
            DEFAULT_UNLOCK_LEVEL: 11,                                             // inter_unlock_level_config.gd:19
            is_unlocked_at: function (level) { return level >= v(); }             // :27-28
        };
    });

    _cfg('inter_unlock_memory', 'inter_unlock_memory', 300, 'InterUnlockMemoryConfig', function (self) {
        var v = V(self);
        return {
            DEFAULT_UNLOCK_MEMORY_MB: 300,                                        // inter_unlock_memory_config.gd:22
            is_unlocked_for_device: function () {                                 // :31-37 (JSB không đọc được RAM -> -1 -> true)
                var b = _memBytes;
                if (b <= 0) return true;
                return Math.floor(b / (1024 * 1024)) >= v();
            }
        };
    });

    _cfg('inter_unlock_session', 'inter_unlock_session', 2, 'InterUnlockSessionConfig', function (self) {
        var v = V(self);
        return {
            DEFAULT_UNLOCK_SESSION: 2,                                            // inter_unlock_session_config.gd:19
            is_unlocked: function () { return _ext('state', 'get_session_count', 0) >= v(); }   // :27-28
        };
    });

    _cfg('is_vip', 'is_vip', 0, 'IsVipConfig', function (self) {
        var v = V(self);
        function entry_enabled_for(g) { return g !== 0; }                         // is_vip_config.gd:29-30
        function interstitial_replace_for(g) { return g === 2; }                  // :32-33
        function replace_at_count_for(g, n) { return interstitial_replace_for(g) && n === 3; }   // :37-39
        return {
            VALUE_NO_ENTRY: 0, VALUE_SETTINGS_ENTRY: 1, VALUE_INTERSTITIAL: 2, INTERSTITIAL_REPLACE_AT_COUNT: 3,   // :10-22
            entry_enabled_for: entry_enabled_for, interstitial_replace_for: interstitial_replace_for,
            replace_at_count_for: replace_at_count_for,
            is_entry_enabled: function () { return entry_enabled_for(v()); },     // :42-43
            is_interstitial_replace_enabled: function () { return interstitial_replace_for(v()); },   // :46-47
            should_replace_interstitial_at: function (n) {                        // :56-59
                if (self.is_debug_disabled()) return false;
                return replace_at_count_for(v(), n);
            }
        };
    });

    _cfg('leaderboard_anim', 'leaderboard_anim', 0, 'LeaderboardAnimConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_FAST_FORWARD: 1,                              // leaderboard_anim_config.gd:10-11
            is_fast_forward_enabled: function () { return v() === 1; }            // :18-19
        };
    });

    _cfg('leaderboard_collection_levelwin', 'leaderboard_collection_levelwin', 0, 'LeaderboardCollectionLevelwinConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_EXP1: 1, VALUE_EXP2: 2, VALUE_EXP3: 3, VALUE_EXP4: 4,   // :22-26
            should_keep_life_fish: function () { return v() === 3 || v() === 4; },          // :34-35
            should_play_collect_before_trail: function () { return v() === 3 || v() === 4; },   // :39-40
            is_settle_page_flight: function () { return v() === 1; },             // :45-46
            is_center_relay_flight: function () { return v() === 2 || v() === 4; }   // :50-51
        };
    });

    _cfg('leaderboard_func', 'leaderboard_func', 2, 'LeaderboardFuncConfig', function () {   // leaderboard_func_config.gd:21-28
        return { VALUE_CONTROL: 0, VALUE_CATS_PROP: 1, VALUE_FISH_PROP: 2, VALUE_CATS_FRAME_ONLY: 3 };
    });

    _cfg('leaderboard_offline', 'leaderboard_offline', 1, 'LeaderboardOfflineConfig', function () {   // :29-34
        return { VALUE_CONTROL: 0, VALUE_ENABLED: 1 };
    });

    _cfg('leaderboard_robot_logic', 'leaderboard_robot_logic', 0, 'LeaderboardRobotLogicConfig', function (self) {
        var i = I(self);
        return {
            VALUE_CONTROL: 0, VALUE_DT_LEGACY: 1, VALUE_PRESET_SCORE: 2, VALUE_STALK_OVERTAKE: 3, VALUE_BOTH: 4,   // :18-22
            is_dt_from_last_timeline_point: function () { return i() === 1; },    // leaderboard_robot_logic_config.gd:32-33
            is_ranked_preset_score: function () { var g = i(); return g === 2 || g === 4; },   // :38-40
            is_stalk_overtake: function () { var g = i(); return g === 3 || g === 4; }         // :45-47
        };
    });

    _cfg('level_btn_continue', 'level_btn_continue', 0, 'LevelBtnContinueConfig', function (self) {
        var v = V(self);
        return {
            VALUE_OFF: 0, VALUE_PROGRESS: 1, VALUE_TIME: 2, VALUE_LEVEL_WITH_CONTINUE: 3, VALUE_CONTINUE_ONLY: 4,   // :20-24
            is_enabled: function () { return v() !== 0; },                        // level_btn_continue_config.gd:32-33
            shows_progress: function () { return v() === 1; },                    // :36-37
            shows_time: function () { return v() === 2; },                        // :40-41
            shows_level_with_continue: function () { return v() === 3; },         // :44-45
            is_continue_only: function () { return v() === 4; }                   // :48-49
        };
    });

    _cfg('levelwin_anim', 'levelwin_anim', 0, 'LevelWinAnimConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_ENLARGE: 1,                                   // levelwin_anim_config.gd:10-11
            is_enlarged: function () { return v() === 1; }                        // :20-21
        };
    });

    _cfg('life_icon', 'life_icon', 1, 'LifeIconConfig', function () {               // life_icon_config.gd:14-28
        return { VALUE_FISH: 1, VALUE_FISH_C1: 3, VALUE_FISH_C2: 4, VALUE_FISH_C3: 5, VALUE_HEART: 0, VALUE_LIGHTNING: 2 };
    });

    _cfg('living_days', 'living_days', '{0,2},{2,4},{4,7},{7,inf}', 'LivingDaysConfig', function (self) {
        function _parse_segments() {                                              // living_days_config.gd:55-79
            var raw = _strip(String(self.value()));
            if (!raw) return [];
            var s = _segs(raw), out = [];
            for (var k = 0; k < s.length; k++) {
                var parts = s[k].split(',');
                if (parts.length !== 2) continue;
                var lo = _strip(parts[0]), hi = _strip(parts[1]), h;
                if (!_isValidInt(lo)) continue;
                if (hi === 'inf') h = -1;
                else if (_isValidInt(hi)) h = parseInt(hi, 10);
                else continue;
                out.push([parseInt(lo, 10), h]);
            }
            return out;
        }
        function days_since_first_open() { return ProtectScheme.days_since_first_open(); }   // :82-89
        return {
            VALUE_NO_SEGMENT: '{0,2},{2,4},{4,7},{7,inf}',                        // :24
            segment_count: function () { return _parse_segments().length; },      // :35-36
            current_segment_index: function () {                                  // :40-52
                var segs = _parse_segments();
                if (!segs.length) return -1;
                var day = days_since_first_open();
                if (day < 0) return -1;
                for (var k = 0; k < segs.length; k++) {
                    var lo = segs[k][0], hi = segs[k][1];
                    if (day >= lo && (hi < 0 || day < hi)) return k;
                }
                return -1;
            },
            days_since_first_open: days_since_first_open,
            _parse_segments: _parse_segments
        };
    });

    _cfg('loading_page_test', 'loading_page_test', 0, 'LoadingPageTestConfig', function () {   // loading_page_test_config.gd:34-60
        return {
            VALUE_CONTROL: 0, VALUE_PAW_SEGMENT_BAR: 1, VALUE_BOX_CAT_ARROW_BAR: 2, VALUE_RUNNING_CAT_BAR: 3,
            VALUE_SWIMMING_FISH_NO_BAR: 4, VALUE_FISHBOWL_CAT_BAR: 5, VALUE_CLAW_MACHINE: 6, VALUE_TREADMILL_CAT_BAR: 7,
            VALUE_WEEKDAY_COMIC: 8, VALUE_WEEKDAY_COMIC_TEXT: 9, VALUE_TRUST_STATS: 10, VALUE_TRUST_STATS_LIVE: 11
        };
    });

    _cfg('mark_sound', 'mark_sound', 0, 'MarkSoundConfig', function (self) {
        var v = V(self);
        function is_soft_variant_1() { return v() === 1; }                        // mark_sound_config.gd:19-20
        function is_soft_variant_2() { return v() === 2; }                        // :23-24
        return {
            VALUE_CONTROL: 0, VALUE_SOFT_1: 1, VALUE_SOFT_2: 2,                   // :10-12
            is_soft_variant_1: is_soft_variant_1, is_soft_variant_2: is_soft_variant_2,
            get_mark_x_kind: function () {                                        // :34-39
                if (is_soft_variant_1()) return 'MARK_X_SOFT_1';
                if (is_soft_variant_2()) return 'MARK_X_SOFT_2';
                return 'MARK_X';
            }
        };
    });

    _cfg('meow_feedback', 'meow_feedback', 0, 'MeowFeedbackConfig', function (self) {
        var v = V(self);
        var CRESC = ['MEOW_CRESC_1', 'MEOW_CRESC_2', 'MEOW_CRESC_3', 'MEOW_CRESC_4', 'MEOW_CRESC_5', 'MEOW_CRESC_6', 'MEOW_CRESC_7'];   // :32-36
        var RAND = ['MEOW_RAND_1', 'MEOW_RAND_2', 'MEOW_RAND_3', 'MEOW_RAND_4', 'MEOW_RAND_5', 'MEOW_RAND_6', 'MEOW_RAND_7'];          // :38-42
        return {
            VALUE_DISABLED: 0, VALUE_EVERY: 1, VALUE_FIRST_ONLY: 2, VALUE_CRESCENDO: 3, VALUE_RANDOM: 4, MEOW_NONE: -1,   // :15-23
            is_enabled: function () { return v() !== 0; },                        // meow_feedback_config.gd:48-49
            get_meow_kind: function (idx) {                                       // :55-66
                switch (v()) {
                    case 1: return 'MEOW_SINGLE';
                    case 2: return idx === 1 ? 'MEOW_SINGLE' : -1;
                    case 3: return CRESC[_clampi(idx | 0, 1, CRESC.length) - 1];
                    case 4: return RAND[Math.min(RAND.length - 1, Math.floor(_rand() * RAND.length))];   // randi_range(0, 6)
                }
                return -1;
            }
        };
    });

    _cfg('misplace_reaction', 'misplace_react', 2, 'MisplaceReactionConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_SHORT_SHAKE: 1, VALUE_CONFLICT: 2,            // misplace_reaction_config.gd:19-21
            TARGET_REACTION_ANIM_NAME: 'CatIconAngry', CONFLICT_REACTION_ANIM_NAME: 'CatIconAngry2',   // :24-25
            CONFLICT_ANIM_DURATION_SEC: 1.25, CONFLICT_LINE_DELAY_SEC: 0.25,     // :28-31
            is_conflict_reaction: function () { var g = v(); return g === 2 || g === 1; }   // :39-41
        };
    });

    _cfg('no_network_remind', 'no_network_remind', 0, 'NoNetworkRemindConfig', function (self) {
        var v = V(self);
        return {
            VALUE_OFF: 0, VALUE_NO_NET_ONLY: 1, VALUE_NO_NET_OR_NO_FILL: 2,       // no_network_remind_config.gd:69-75
            is_enabled: function () { return v() !== 0; },                        // :82-83
            covers_no_fill: function () { return v() === 2; }                     // :91-92
        };
    });

    _cfg('normal_endgame_save', 'normal_endgame_save', 1, 'NormalEndgameSaveConfig', function (self) {
        var v = V(self);
        return {
            VALUE_OFF: 0, VALUE_ON: 1, VALUE_STALE_RESTART: 2, VALUE_STALE_NEW_EASIER: 3,   // normal_endgame_save_config.gd:18-21
            is_enabled: function () { return v() !== 0; },                        // :30-31
            is_stale_restart_current: function () { return v() === 2; },          // :34-35
            is_stale_new_easier: function () { return v() === 3; }                // :38-39
        };
    });

    _cfg('normal_level', 'normal_level', 0, 'NormalLevelConfig', function (self) {
        var v = V(self);
        var GF_GROUPS = [11505, 11506, 11507, 11508];                             // normal_level_config.gd:293-298
        function is_server_rec_active() {                                         // :783-790
            var g = v();
            return g === 11515 || g === 11710 || g === 11711 || g === 11923 || g === 11924 || g === 11925;
        }
        function normalize_golden_fish(raw) { return GF_GROUPS.indexOf(raw) >= 0 ? raw : 0; }   // :902-903
        return {
            VALUE_CONTROL: 0, VALUE_BIG_BOARD: 11301, VALUE_BIG_BOARD_AGGRESSIVE: 11302, VALUE_HIGHER_STRATEGY: 11303,
            VALUE_HIGHER_STRATEGY_AGGRESSIVE: 11304, VALUE_REMOVE_DISPERSED: 11305,
            VALUE_DEMOTE_RESTORE_ANY_ACTION: 11306, VALUE_DEMOTE_RESTORE_TOOL_FREEZE: 11307, VALUE_PACE_G1: 11308,
            VALUE_PACE_G2: 11309, VALUE_PACE_G3: 11310, VALUE_PACE_G4: 11311, VALUE_SERVER_REC: 11401,
            VALUE_SERVER_REC_V2: 11515, VALUE_SERVER_REC_ACTIVE: 11710, VALUE_SERVER_REC_STANDBY: 11711,
            VALUE_SERVER_REC_V3_ACTIVE: 11923, VALUE_SERVER_REC_V3_STANDBY: 11924, VALUE_SERVER_REC_V3_STANDBY_2: 11925,
            REC_MODEL_ACTIVE: 'active', REC_MODEL_STANDBY: 'standby', REC_MODEL_STANDBY_2: 'standby-2',
            VALUE_DIFF_DIFFICULTY_TAGGED: 11501, VALUE_DIFF_DIFFICULTY_UNTAGGED: 11502, VALUE_DIFF_DIFFICULTY_DECAY: 11503,
            VALUE_CHAIN_PERIODIC: 11516, VALUE_CHAIN_PROTECT: 11517, VALUE_CHAIN_MAX_RANK_STREAK: 11518,
            VALUE_SP_TT_ROTATION: 11509, VALUE_LK_MOD_FREQ_BOOST: 11510, VALUE_LK_MOD_DELIVERY_PACED: 11708,
            VALUE_PRE_CAT_HIGH_RANK: 11511, VALUE_PRE_CAT_SINGLE_REGION_1: 11512, VALUE_PRE_CAT_SINGLE_REGION_2: 11513,
            VALUE_ISOMORPHIC_DEDUP: 11504, VALUE_PRE_CAT_HIDDEN_SINGLE_L1: 11514, VALUE_GF_INSERT_SKIP: 11505,
            VALUE_GF_HARD_SKIP: 11506, VALUE_GF_INSERT_NOSKIP: 11507, VALUE_GF_HARD_NOSKIP: 11508, VALUE_GF_CONTROL: 0,
            GF_GROUPS: GF_GROUPS, VALUE_SINGLE_REGION_ALL_ONE: 11706, VALUE_SINGLE_REGION_ALTERNATE: 11707,
            VALUE_V113_ROLLBACK_ALL: 11709, VALUE_FUSION_BASE: 11900, VALUE_DELAY_R4_NODE: 11704,
            VALUE_RATING_TIERED: 11705, VALUE_GOOD_FIRST_SHUFFLE: 11701, VALUE_GOOD_FIRST_LEAD_R1: 11702,
            VALUE_GOOD_FIRST_R4_RATIO: 11703, VALUE_SUPER_HARD_UI_ONLY: 11806, VALUE_SUPER_HARD_HARDER: 11807,
            VALUE_DYNAMIC_SIZE_HARDER_SMALLER: 11801, VALUE_DYNAMIC_SIZE_BY_DDA_RANK: 11802,
            VALUE_SPECIAL_LAYOUT_V2_G1: 11803, VALUE_SPECIAL_LAYOUT_V2_G2: 11804, VALUE_SPECIAL_LAYOUT_V2_G3: 11805,
            VALUE_ONEFISH_STATE_FIX: 11808, VALUE_ONEFISH_STATE_FIX_KEEP_DFLD: 11809, VALUE_ELO_FIXED_BAND: 11919,
            VALUE_ELO_DDA_BAND: 11920, VALUE_SINGLE_REGION_V3_RETEST_ALL_ONE: 11904,
            VALUE_SINGLE_REGION_V3_RETEST_ALTERNATE: 11905, VALUE_SINGLE_REGION_V3_ALTERNATE_CONSERVATIVE: 11906,
            VALUE_SINGLE_REGION_V3_BY_DDA: 11907, VALUE_SINGLE_REGION_V3_BY_STRATEGY: 11908,
            VALUE_SINGLE_REGION_V3_BY_PRECAT: 11909, VALUE_TOOL_NO_DEMOTE: 11910,
            VALUE_CHANNEL_ASSIST_TOOL_NO_DEMOTE: 11911, VALUE_DAILY_WINCOUNT_RAISE: 11912,
            VALUE_DAILY_WINCOUNT_RAISE_D2: 11913, VALUE_DAILY_WINCOUNT_RAISE_STRONG: 11914,
            VALUE_DAILY_WINCOUNT_RAISE_STRONG_D2: 11915, VALUE_TOOL_HOARD_PRESSURE: 11916, VALUE_FULLHP_RANK: 11917,
            VALUE_LOWER_PROMOTE_THRESHOLD_15_50: 11918, VALUE_CLIMAX_LATE: 11901, VALUE_CLIMAX_EARLY: 11902,
            VALUE_CLIMAX_BOTH: 11903, VALUE_SP_TT_RETEST: 11921, VALUE_LK_MOD_REMOVED: 11922,
            VALUE_IOS_DIFFICULTY_RHYTHM_LATE: 11951, VALUE_IOS_DIFFICULTY_RHYTHM_EARLY: 11952,
            VALUE_IOS_DIFFICULTY_RHYTHM_BOTH: 11953, VALUE_IOS_SINGLE_REGION_V3_RETEST_ALL_ONE: 11954,
            VALUE_IOS_SINGLE_REGION_V3_RETEST_ALTERNATE: 11955, VALUE_IOS_SINGLE_REGION_V3_ALTERNATE_CONSERVATIVE: 11956,
            VALUE_IOS_SINGLE_REGION_V3_BY_DDA: 11957, VALUE_IOS_SINGLE_REGION_V3_BY_STRATEGY: 11958,
            VALUE_IOS_SINGLE_REGION_V3_BY_PRECAT: 11959, VALUE_IOS_TOOL_NO_DEMOTE: 11960,
            VALUE_IOS_CHANNEL_ASSIST_TOOL_NO_DEMOTE: 11961, VALUE_IOS_DAILY_WINCOUNT_RAISE: 11962,
            VALUE_IOS_DAILY_WINCOUNT_RAISE_D2: 11963, VALUE_IOS_DAILY_WINCOUNT_RAISE_STRONG: 11964,
            VALUE_IOS_DAILY_WINCOUNT_RAISE_STRONG_D2: 11965, VALUE_IOS_TOOL_HOARD_PRESSURE: 11966,
            VALUE_IOS_FULLHP_RANK: 11967, VALUE_IOS_LOWER_PROMOTE_THRESHOLD_15_50: 11968,
            VALUE_IOS_ELO_FIXED_BAND: 11969, VALUE_IOS_ELO_DDA_BAND: 11970, VALUE_IOS_SP_TT_RETEST: 11971,
            VALUE_IOS_LK_MOD_REMOVED: 11972,                                      // :105-750
            DENSITY_THRESHOLD: 0.7,                                               // :755
            _SIZE_1_10_BIG_BOARD: [4, 5, 6, 7, 8, 6, 8, 8, 10, 8], _SIZE_1_10_BIG_BOARD_AGGRESSIVE: [4, 6, 8, 9, 10, 10, 9, 10, 10, 10],   // :758-759
            get_pace_group: function () { return v() === 11310 ? 3 : 0; },        // :767-768
            is_server_rec_active: is_server_rec_active,
            is_server_rec_v2_active: function () { return is_server_rec_active(); },   // :806-807
            get_rec_model_name: function () {                                     // :817-825
                var g = v();
                if (g === 11710 || g === 11923) return 'active';
                if (g === 11925) return 'standby-2';
                if (is_server_rec_active()) return 'standby';
                return 'active';
            },
            is_lk_mod_freq_boost_active: function () { var g = v(); return g === 11510 || g === 11803 || g === 11804; },   // :832-833
            is_diff_difficulty_tagged_active: function () { return v() === 11501; },     // :836-837
            is_diff_difficulty_untagged_active: function () { return v() === 11502; },   // :840-841
            is_diff_difficulty_decay_active: function () { return v() === 11503; },      // :844-845
            is_chain_strategy_active: function () { var g = v(); return g === 11516 || g === 11517 || g === 11518; },   // :848-851
            is_pre_cat_high_rank_active: function () { return v() === 11511; },   // :855-856
            is_pre_cat_level_swap_active: function () { var g = v(); return g === 11512 || g === 11513 || g === 11514; },   // :862-864
            is_isomorphic_dedup_active: function () { return v() === 11504; },    // :869-870
            is_super_hard_active: function () { var g = v(); return g === 11806 || g === 11807; },   // :877-878
            is_super_hard_harder_active: function () { return v() === 11807; },   // :882-883
            normalize_golden_fish: normalize_golden_fish,
            golden_fish_prev_group: function () {                                 // :913-915
                var prev = self.get_prev_saved_group();
                return prev < 0 ? prev : normalize_golden_fish(prev);
            },
            is_onefish_state_fix: function () { var g = v(); return g === 11808 || g === 11809; },   // :927-929
            is_onefish_dfld_fix: function () { return v() === 11808; }            // :939-940
        };
    });

    _cfg('normal_start_toast', 'normal_start_toast', 6, 'NormalStartToastConfig', function () {   // :27-51
        return {
            VALUE_HIDE: 0, VALUE_TEXT_VARIANT_A: 1, VALUE_TEXT_VARIANT_B: 2, VALUE_GROUP1: 3, VALUE_GROUP2: 4,
            VALUE_GROUP3: 5, VALUE_GROUP4: 6, VALUE_V2_UP_BOARD: 7, VALUE_V2_UP_GOLDEN: 8, VALUE_V2_SHORT_HOLD: 9,
            VALUE_V2_DYNAMIC_HOLD: 10, VALUE_V2_NEW_FORM: 11, CARD_BASELINE: 'Card6', HOLD_DEFAULT: 1.4
        };
    });

    _cfg('normal_start_toast_text', 'normal_start_toast_text', 2, 'NormalStartToastTextConfig', function () {   // :30-38
        return {
            VALUE_CONTROL: 0, VALUE_G1_CAT_COMPANION: 1, VALUE_G2_SOCIAL_PROOF: 2, VALUE_G3_HYBRID: 3,
            VALUE_G4_CAT_IMMERSION: 4
        };
    });

    _cfg('normal_top_ui', 'normal_top_ui', 0, 'NormalTopUiConfig', function (self) {
        var gr = P(self);                                                         // _group() = int(peek_value()) (:64-65)
        return {
            VALUE_CONTROL: 0, VALUE_SWAP: 1, VALUE_MERGE: 2, VALUE_HIDE: 3, VALUE_FIRE_PREFIX: 4, VALUE_CAT_PROGRESS: 5,
            VALUE_CAT_PROGRESS_COLORED: 6, VALUE_SHOW_DONE_COLOR: 7, VALUE_LAYOUT_MIDDLE: 8, VALUE_FULL_OPEN: 9,
            VALUE_AUTO_SORT: 10,                                                  // normal_top_ui_config.gd:19-41
            _group: gr,
            shows_hard_tag: function () {                                         // :77-82
                var g = gr();
                return g === 0 || g === 1 || g === 5 || g === 6 || g === 7 || g === 8 || g === 9 || g === 10;
            },
            is_swap_fire: function () { return gr() === 1; },                     // :85-86
            is_merge_level: function () { return gr() === 2; },                   // :89-90
            is_hide_hard: function () { return gr() === 3; },                     // :93-94
            is_fire_prefix: function () { return gr() === 4; },                   // :97-98
            is_cat_progress_bar: function () { var g = gr(); return g >= 5 && g <= 10; },              // :103-107
            is_cat_progress_colored: function () { var g = gr(); return g >= 6 && g <= 10; },          // :112-116
            is_cat_progress_show_done_color: function () { var g = gr(); return g === 7 || g === 9; }, // :123-125
            is_cat_progress_adjacent_board: function () { var g = gr(); return g === 8 || g === 9; },  // :130-132
            is_cat_progress_compact: function () { return gr() === 10; }          // :135-136
        };
    });

    _cfg('nu_guide', 'nu_guide', 0, 'NuGuideConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CURRENT_FLOW: 0, VALUE_SKIPPABLE: 1, VALUE_NEW_FLOW: 2, VALUE_CONFIRM_TRIMMED: 3,   // nu_guide_config.gd:23-26
            is_skippable: function () { return v() === 1; },                      // :34-35
            is_new_guide_flow: function () { return v() === 2; },                 // :38-39
            is_confirm_step_removed: function () { return v() === 3; }            // :43-44
        };
    });

    _cfg('pass_anim_cat', 'pass_anim_cat', 0, 'PassAnimCatConfig', function (self) {
        var v = V(self);
        var G1 = { 1: 'PASS_ANIM_CAT_WIN_1', 2: 'PASS_ANIM_CAT_WIN_2', 3: 'PASS_ANIM_CAT_WIN_3' };   // pass_anim_cat_config.gd:27-31
        return {
            VALUE_CONTROL: 0, VALUE_G1: 1, VALUE_G2: 2,                           // :19-21
            is_g1: function () { return v() === 1; },                             // :45-46
            is_g2: function () { return v() === 2; },                             // :49-50
            get_win_sound_kind: function (lives) {                                // :55-62
                var lv = _clampi(lives | 0, 1, 3);
                switch (v()) {
                    case 1: return _has(G1, lv) ? G1[lv] : 'LEVEL_WIN';
                    case 2: return lv <= 2 ? 'PASS_ANIM_CAT_WIN_2' : 'LEVEL_WIN';
                }
                return 'LEVEL_WIN';
            }
        };
    });

    _cfg('pass_page', 'pass_page', 0, 'PassPageConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_G1: 1, VALUE_G2: 2, VALUE_G4: 4,              // pass_page_config.gd:13-16
            is_g1: function () { return v() === 1; },                             // :23-24
            is_g2: function () { return v() === 2; },                             // :27-28
            is_g4: function () { return v() === 4; }                              // :31-32
        };
    });

    _cfg('pass_text', 'pass_text', 3, 'PassTextConfig', function () {             // pass_text_config.gd:19-42
        return {
            VALUE_CONTROL: 0, VALUE_BEAT_PERCENT: 1, VALUE_V2: 2, VALUE_V3_G1: 3, VALUE_V3_G2: 4, VALUE_V3_G3: 5,
            VALUE_V4_G1: 6, VALUE_V4_G2: 7, VALUE_V4_G3: 8
        };
    });

    _cfg('peekaboo_cat', 'peekaboo_cat', 0, 'PeekabooCatConfig', function (self) {
        var p = P(self);
        return {
            VALUE_OFF: 0, VALUE_FISH_1: 1, VALUE_AD_POPUP: 2,                     // peekaboo_cat_config.gd:32-34
            has_peekaboo: function () { return p() !== 0; },                      // :41-42
            needs_ad_popup: function () { return p() === 2; }                     // :45-46
        };
    });

    _cfg('podium_per_game', 'podium_per_game', 2, 'PodiumPerGameConfig', function (self) {
        var v = V(self);
        return {
            VALUE_NO_PODIUM: 0, VALUE_TOP3_PODIUM: 1, VALUE_LIST_PODIUM_STYLE: 2, VALUE_TOP6_PODIUM: 3,   // :22-25
            has_per_game_podium: function () { return v() === 1; },               // podium_per_game_config.gd:32-33
            podium_rank_limit: function () { return v() === 1 ? 3 : 0; },         // :36-37
            is_list_podium_style: function () { var g = v(); return g !== 0 && g !== 1; }   // :41-43
        };
    });

    _cfg('podium_per_leaderboard', 'podium_per_leaderboard', 0, 'PodiumPerLeaderboardConfig', function (self) {
        var v = V(self);
        return {
            VALUE_NO: 0, VALUE_END_SOLO_PODIUM: 1,                                // podium_per_leaderboard_config.gd:16-17
            has_end_solo_podium: function () { return v() === 1; }                // :24-25
        };
    });

    _cfg('pre_cat', 'pre_cat', 1, 'PreCatConfig', function () {                     // pre_cat_config.gd:22-28
        return { VALUE_OFF: 0, VALUE_ALWAYS: 1, VALUE_HALF: 2 };
    });

    _cfg('pre_cat_fx', 'pre_cat_fx', 0, 'PreCatFxConfig', function (self) {
        var v = V(self);
        return {
            VALUE_OFF: 0, VALUE_WAVE: 1, VALUE_SPOTLIGHT: 2, VALUE_CAT_APPEAR: 3, VALUE_ROW_SWEEP: 4,   // pre_cat_fx_config.gd:52-60
            is_enabled: function () { var g = v(); return g === 1 || g === 2 || g === 3 || g === 4; }   // :69-72
        };
    });

    _cfg('privacy_pop', 'privacy_pop', 0, 'PrivacyPopConfig', function () {          // privacy_pop_config.gd:17-23
        return { VALUE_V1_UI: 0, VALUE_V2_UI: 1, VALUE_V3_UI: 2 };
    });

    _cfg('prop_highlight', 'prop_highlight', 7, 'PropHighlightConfig', function () {  // prop_highlight_config.gd:39-50
        return {
            VALUE_CONTROL: 0, VALUE_LOCATE_ONCE: 1, VALUE_HINT_ONCE: 2, VALUE_NONE: 3, VALUE_CONTROL_REPEATABLE: 4,
            VALUE_HINT_10S: 5, VALUE_HINT_FIRST3DAYS: 6, VALUE_RANDOM_ONCE_PER_ROUND: 7
        };
    });

    _cfg('prop_mouse', 'prop_mouse', 0, 'PropMouseConfig', function (self) {
        var i = I(self);
        function enabled_for(g) { return g === 1; }                               // prop_mouse_config.gd:26-27
        return {
            VALUE_CONTROL: 0, VALUE_ENABLED: 1,                                   // :11-12
            enabled_for: enabled_for,
            is_enabled: function () { return enabled_for(i()); }                  // :21-22
        };
    });

    _cfg('prop_position', 'prop_position', 0, 'PropPositionConfig', function (self) {
        var v = V(self);
        return {
            VALUE_LOCATE_FIRST: 0, VALUE_HINT_FIRST: 1,                           // prop_position_config.gd:48-51
            is_hint_first: function () { return v() === 1; }                      // :58-59
        };
    });

    _cfg('push_local_text', 'push_local_text', 0, 'PushLocalTextConfig', function (self) {
        var v = V(self);
        return {
            VALUE_LEGACY: 0, VALUE_NEW_POOL: 1, VALUE_NEW_POOL_2: 2, VALUE_CLR_G1: 3, VALUE_CLR_G2: 4, VALUE_CLR_G3: 5,
            VALUE_CLR_G4: 6,                                                      // push_local_text_config.gd:18-24
            is_new_pool: function () { return v() === 1; },                       // :30-31
            is_new_pool_2: function () { return v() === 2; },                     // :33-34
            clr_pool_group: function () { var g = v(); return g >= 3 && g <= 6 ? g - 3 + 1 : 0; }   // :38-42
        };
    });

    _cfg('push_permission', 'push_permission', 0, 'PushPermissionConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_3DAY_PROGRESS: 1, VALUE_SESSION_STREAK: 2,    // push_permission_config.gd:10-12
            should_show_by_3day_progress: function () { return v() === 1; },      // :19-20
            should_show_by_session_streak: function () { return v() === 2; }      // :23-24
        };
    });

    _cfg('push_sounds', 'push_sounds', 0, 'PushSoundsConfig', function (self) {
        var v = V(self);
        function sound_group_for(g) { return g >= 1 && g <= 5 ? g : 0; }          // push_sounds_config.gd:25-28
        return {
            VALUE_NONE: 0, VALUE_G1: 1, VALUE_G5: 5,                              // :14-16
            sound_group_for: sound_group_for,
            sound_name_for: function (g, pushId) {                                // :33-37
                if (g <= 0) return '';
                return 'push_sound_g' + g + '_' + (pushId === 'daily_noon' ? 'noon' : 'eve') + '.wav';
            },
            sound_group: function () { return sound_group_for(v()); }             // :40-41
        };
    });

    _cfg('push_style', 'push_style', 0, 'PushStyleConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_NORMAL_PUSH: 1,                               // push_style_config.gd:17-18
            is_normal_push: function () { return v() === 1; }                     // :26-27
        };
    });

    _cfg('push_unlock_level', 'push_unlock_level', 0, 'PushUnlockLevelConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0,                                                     // push_unlock_level_config.gd:12
            unlock_level: function () { return v(); }                             // :19-20
        };
    });

    _cfg('rank_1st_frame', 'rank_1st_frame', 0, 'Rank1stFrameConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_ENABLED: 1,                                   // rank_1st_frame_config.gd:13-14
            is_enabled: function () { return v() === 1; }                         // :21-22
        };
    });

    _cfg('rank_like_func', 'rank_like_func', 0, 'RankLikeFuncConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_LIKE: 1, VALUE_LIKE_AND_BARRAGE: 2,           // rank_like_func_config.gd:10-12
            is_like_enabled: function () { return v() !== 0; },                   // :20-21
            has_barrage: function () { return v() === 2; }                        // :24-25
        };
    });

    _cfg('rank_state', 'rank_state', 0, 'RankStateConfig', function (self) {
        var v = V(self);
        return {
            VALUE_HIDE: 0, VALUE_WINDOW_3MIN: 1, VALUE_WINDOW_5MIN: 2, VALUE_WINDOW_10MIN: 3,   // rank_state_config.gd:27-30
            is_enabled: function () { return v() !== 0; },                        // :37-38
            window_sec: function () {                                             // :41-46
                switch (v()) {
                    case 1: return 180;
                    case 2: return 300;
                    case 3: return 600;
                }
                return 0;
            }
        };
    });

    _cfg('rate_us_pop', 'rate_us_pop', '0', 'RateUsPopConfig', function (self) {
        var v = V(self);
        return {
            VALUE_GATE_LV8: '0', VALUE_GATE_LV15: '1', VALUE_HOME_AFTER_WIN: '2', VALUE_WIN_STREAK_5: '3',   // rate_us_pop_config.gd:11-14
            is_eligible_at_game_win: function (lv, wins) {                        // :26-33
                var g = String(v());
                if (g === '0') return lv >= 8;
                if (g === '3') return lv >= 15 && wins >= 5;
                return false;
            }
        };
    });

    _cfg('rate_us_pop_ui', 'rate_us_pop_ui', 1, 'RateUsPopUiConfig', function () {   // rate_us_pop_ui_config.gd:9-14
        return { VALUE_OLD_UI: 0, VALUE_NEW_UI: 1 };
    });

    _cfg('region_color', 'region_color', 2, 'RegionColorConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_CUSTOM_PALETTE: 1, VALUE_NEW_CELL_ONLY: 2, VALUE_CELL_COLOR_V3: 3,
            VALUE_NEW_CELL_RECOMPUTE: 4, VALUE_PALETTE_V5: 5, VALUE_PALETTE_V6: 6, VALUE_PALETTE_V7: 7,
            VALUE_PALETTE_V8: 8, VALUE_PALETTE_V9: 9, VALUE_ALL_WARM: 10, VALUE_ALL_COOL: 11, VALUE_TEMP_BALANCED: 12,
            VALUE_PALETTE_V13: 13, VALUE_PALETTE_V14: 14,                         // region_color_config.gd:29-43
            is_new_cell_only_palette: function () { return v() === 2; },          // :50-51
            is_palette_v5: function () { return v() === 5; },                     // :54-55
            is_palette_v6: function () { return v() === 6; },                     // :58-59
            is_palette_v8: function () { return v() === 8; },                     // :62-63
            is_all_warm: function () { return v() === 10; },                      // :66-67
            is_all_cool: function () { return v() === 11; },                      // :70-71
            is_palette_v13: function () { return v() === 13; },                   // :74-75
            is_palette_v14: function () { return v() === 14; }                    // :78-79
        };
    });

    _cfg('revive_countdown', 'revive_countdown', 0, 'ReviveCountdownConfig', function (self) {
        var v = V(self);
        function is_enabled() { return v() !== 0; }                               // revive_countdown_config.gd:32-33
        function threshold_ratio() {                                              // :36-40
            var g = v();
            if (g === 1 || g === 3) return 0.5;
            if (g === 2 || g === 4) return 0.8;
            return 0.0;
        }
        return {
            VALUE_CONTROL: 0, VALUE_GROUP_1: 1, VALUE_GROUP_2: 2, VALUE_GROUP_3: 3, VALUE_GROUP_4: 4,   // :16-20
            is_enabled: is_enabled, threshold_ratio: threshold_ratio,
            should_show_fail_on_timeout: function () { var g = v(); return g === 3 || g === 4; },   // :44-47
            should_show_countdown: function (placed, size) {                      // :53-56
                if (!is_enabled() || size <= 0) return false;
                return placed >= Math.floor(threshold_ratio() * size);
            }
        };
    });

    _cfg('revive_life', 'revive_life', 3, 'ReviveLifeConfig', function () {          // revive_life_config.gd:25-32
        return { VALUE_CONTROL: 0, VALUE_GROUP_1: 1, VALUE_GROUP_2: 2, VALUE_GROUP_3: 3 };
    });

    _cfg('reward_unlock_level', 'reward_unlock_level', 0, 'RewardUnlockLevelConfig', function (self) {
        var v = V(self);
        return {
            DEFAULT_UNLOCK_LEVEL: 0,                                              // reward_unlock_level_config.gd:19
            is_reward_required_at: function (level) { return level >= v(); }      // :28-29
        };
    });

    _cfg('rule_normal_rank', 'rule_normal_rank', 8, 'RuleNormalRankConfig', function () {   // rule_normal_rank_config.gd:52-67
        return {
            VALUE_CONTROL: 0, VALUE_EXPERIMENT_A: 1, VALUE_EXPERIMENT_B: 2, VALUE_EXPERIMENT_C: 3, VALUE_EXPERIMENT_D: 4,
            VALUE_EXPERIMENT_E: 5, VALUE_GROUP_F: 6, VALUE_GROUP_G: 7, VALUE_GROUP_H: 8, VALUE_GROUP_I: 9,
            VALUE_GROUP_J: 10, VALUE_GROUP_K: 11
        };
    });

    _cfg('score_encourage', 'score_encourage', 2, 'ScoreEncourageConfig', function (self) {
        var i = I(self);
        var Tier = { INSTANT: 0, FAST: 1, NORMAL: 2, SLOWISH: 3, SLOW: 4, NONE: 5 };   // score_encourage_config.gd:50
        var TIER_MAX = { 6: [1, 2, 3, 4], 7: [1, 2, 3, 5], 8: [1, 2, 4, 6], 9: [2, 3, 5, 7], 10: [2, 3, 5, 8],
            11: [2, 4, 6, 9], 12: [2, 4, 6, 10] };                                // :59-67
        var TIER_BONUS = { 8: [768, 512, 256, 128, 0], 9: [512, 256, 128, 64, 0], 10: [256, 128, 64, 0, 0] };   // :72-76
        function gain_for_combo(c) { return Math.min(576 + Math.max(0, c - 1) * 96, 1440); }   // :93-97
        function is_step_tier_group_for(g) { return g >= 8 && g <= 10; }          // :104-105
        function tier_of(sz, d) {                                                 // :112-121
            if (d <= 0 || !_has(TIER_MAX, sz)) return Tier.NONE;
            var b = TIER_MAX[sz];
            for (var k = 0; k < b.length; k++) if (d <= b[k]) return k;
            return Tier.SLOW;
        }
        function tier_bonus_for(g, sz, d) {                                       // :124-131
            if (!is_step_tier_group_for(g)) return 0;
            var t = tier_of(sz, d);
            if (t === Tier.NONE) return 0;
            return TIER_BONUS[g][t];
        }
        return {
            VALUE_DISABLED: 0, VALUE_FLY_EFFECT: 1, VALUE_NON_ROUND: 2, VALUE_MULTIPLIER: 3, VALUE_SKILL_SCORE: 4,
            VALUE_DEDUCTION: 5, VALUE_LIFE_BONUS: 6, VALUE_MULTIPLIER_SCROLL: 7, VALUE_STEP_TIER_LARGE: 8,
            VALUE_STEP_TIER_MID: 9, VALUE_STEP_TIER_SMALL: 10, Tier: Tier,        // :35-50
            gain_for_combo: gain_for_combo,
            calc_gain: function (c) { return gain_for_combo(c); },               // :100-101
            is_step_tier_group_for: is_step_tier_group_for,
            is_step_tier_group: function () { return is_step_tier_group_for(i()); },   // :107-108
            tier_of: tier_of, tier_bonus_for: tier_bonus_for,
            calc_step_tier_bonus: function (sz, d) { return tier_bonus_for(i(), sz, d); },   // :133-134
            amortized_step: function (total, cats) { return cats <= 0 ? -1 : Math.max(1, _roundi(total / cats)); },   // :141-144
            tier_name: function (t) {                                             // :147-155
                var n = ['INSTANT', 'FAST', 'NORMAL', 'SLOWISH', 'SLOW', 'NONE'];
                return t >= 0 && t < n.length ? n[t] : 'UNKNOWN(' + t + ')';
            }
        };
    });

    _cfg('score_performance', 'score_performance', 0, 'ScorePerformanceConfig', function (self) {
        var v = V(self);
        function applies_to_size(sz) {                                            // score_performance_config.gd:42-49
            switch (v()) {
                case 1: return true;
                case 2: return sz >= 7;
            }
            return false;
        }
        function bounds() { return v() === 2 ? [15, 30, 45, 60, 75] : [25, 50, 75]; }   // :82-85
        return {
            VALUE_OFF: 0, VALUE_STAGE3_ALL_SIZE: 1, VALUE_STAGE5_BIG_SIZE: 2,     // :19-21
            is_enabled: function () { return v() !== 0; },                        // :37-38
            applies_to_size: applies_to_size,
            stage_count: function (sz) { return applies_to_size(sz) ? bounds().length : 0; },   // :54-57
            stage_for_progress: function (found, total) {                         // :69-79
                if (total <= 0 || found <= 0 || !applies_to_size(total)) return 0;
                var b = bounds(), s = 0;
                for (var k = 0; k < b.length; k++) if (found * 100 > b[k] * total) s += 1;
                return s;
            },
            _bounds_for_group: bounds
        };
    });

    _cfg('settings_language', 'settings_language', 1, 'SettingsLanguageConfig', function () {   // :21-27
        return { VALUE_HIDE: 0, VALUE_POPUP: 1, VALUE_DROPDOWN: 2 };
    });

    _cfg('single_region_num', 'single_region_num', 3, 'SingleRegionNumConfig', function () {
        return {
            VALUE_DEFAULT: 0, VALUE_LIMITED: 1, VALUE_STRICT: 2, VALUE_ALL_ONE: 3, VALUE_ZERO_51: 4, VALUE_ZERO_101: 5,   // :26-31
            SINGLE_LIMIT_BASELINE: 1,                                             // :35
            single_limit_at: function () { return 1; }                            // single_region_num_config.gd:46-47
        };
    });

    _cfg('size_cycle', 'size_cycle', 6, 'SizeCycleConfig', function () {             // size_cycle_config.gd:20-30
        return {
            VALUE_CONTROL: 2, VALUE_CYCLE_V3_A: 3, VALUE_CYCLE_V3_B: 4, VALUE_CYCLE_V3_C: 5, VALUE_CYCLE_V3_D: 6,
            VALUE_CYCLE_V3_E: 7, VALUE_CYCLE_V3_F: 8
        };
    });

    _cfg('streak_protect', 'streak_protect', 2, 'StreakProtectConfig', function () {   // streak_protect_config.gd:24-36
        return {
            VALUE_CONTROL: 0, VALUE_NUMBER_ROLL: 1, VALUE_BACKFILL_1: 2, VALUE_BACKFILL_2: 3, VALUE_RESUME: 4,
            REVIVE_MAX_DAYS_BASELINE: 1
        };
    });

    _cfg('swipe_logic', 'swipe_logic', 0, 'SwipeLogicConfig', function (self) {
        var i = I(self);
        function effective_slop_pct() { return 0.2; }                             // swipe_logic_config.gd:60-61 (override debug bỏ)
        return {
            VALUE_CONTROL: 0, VALUE_EXTENDED_20: 1, DEFAULT_SLOP_PCT: 0.2,        // :28-32
            slop_pct: function () { return i() !== 1 ? 0.0 : effective_slop_pct(); },   // :47-50
            is_extended: function () { return i() === 1; },                       // :53-54
            effective_slop_pct: effective_slop_pct
        };
    });

    _cfg('swipe_protect', 'swipe_protect', 1, 'SwipeProtectConfig', function (self) {
        var i = I(self);
        // override debug (:90-96, :154-186) bỏ -> giá trị mặc định
        function tolerance_pct_for(g) {                                           // swipe_protect_config.gd:195-204
            if (g === 5) return 0.2;
            if (g === 4) return 0.3;
            if (g === 6) return 0.5;
            return 0.4;
        }
        function has_next_cell_protection_for(g) { return g === 8; }              // :208-209
        function is_cell_neighbor_guard_for(g) { return g === 9; }                // :213-214
        function v3_tolerance_pct_for() { return 0.3; }                           // :221-222
        function has_target_color_protection_for(g) { return g === 10 || g === 11; }   // :226-227
        function target_color_tol_pct_for(g) { return g === 11 ? 0.0 : 0.2; }      // :232-239
        function effective_velocity_window_ms() { return 100; }                   // :146-147
        function effective_velocity_threshold_px_per_ms() { return 1.2; }         // :149-150
        return {
            VALUE_CONTROL: 0, VALUE_HOTZONE_40: 1, VALUE_HOTZONE_10: 2, VALUE_HOTZONE_RAISED: 3, VALUE_HOTZONE_30: 4,
            VALUE_HOTZONE_20: 5, VALUE_HOTZONE_50: 6, VALUE_DYNAMIC_INTENT: 7, VALUE_NEXT_CELL: 8,
            VALUE_CELL_NEIGHBOR: 9, VALUE_TARGET_COLOR_20: 10, VALUE_TARGET_COLOR_0: 11,   // :55-68
            TARGET_COLOR_TOL_PCT_20: 0.2, TARGET_COLOR_TOL_PCT_0: 0.0, DYNAMIC_WINDOW_MS: 100,
            DYNAMIC_VELOCITY_THRESHOLD_PX_PER_MS: 1.2, V3_DEFAULT_TOLERANCE_PCT: 0.3,   // :73-85
            tolerance_pct_for: tolerance_pct_for, has_next_cell_protection_for: has_next_cell_protection_for,
            is_cell_neighbor_guard_for: is_cell_neighbor_guard_for, v3_tolerance_pct_for: v3_tolerance_pct_for,
            has_target_color_protection_for: has_target_color_protection_for,
            target_color_tol_pct_for: target_color_tol_pct_for,
            effective_velocity_window_ms: effective_velocity_window_ms,
            effective_velocity_threshold_px_per_ms: effective_velocity_threshold_px_per_ms,
            tolerance_pct: function () { return tolerance_pct_for(i()); },        // :104-105
            is_dynamic_intent: function () { return i() === 7; },                 // :107-108
            has_next_cell_protection: function () { return has_next_cell_protection_for(i()); },   // :112-113
            is_cell_neighbor_guard: function () { return is_cell_neighbor_guard_for(i()); },       // :117-118
            has_target_color_protection: function () { return has_target_color_protection_for(i()); },   // :122-123
            target_color_tol_pct: function () { return target_color_tol_pct_for(i()); },          // :127-128
            v3_tolerance_pct: function () { return v3_tolerance_pct_for(i()); },  // :135-136
            velocity_window_ms: function () { return effective_velocity_window_ms(); },            // :138-139
            velocity_threshold_px_per_ms: function () { return effective_velocity_threshold_px_per_ms(); }   // :141-142
        };
    });

    _cfg('third_rule_text', 'third_rule_text', 1, 'ThirdRuleTextConfig', function () {   // third_rule_text_config.gd:11-18
        return { VALUE_CONTROL: 0, VALUE_VARIANT_A: 1, VALUE_VARIANT_B: 2, VALUE_VARIANT_C: 3 };
    });

    _cfg('thumb_up', 'thumb_up', 11, 'ThumbUpConfig', function () {                 // thumb_up_config.gd:31-51
        return {
            VALUE_DISABLE_ALL: 0, VALUE_LIKE_ONLY: 1, VALUE_CLAP_ONLY: 2, VALUE_BLOW_TRUMPET_ONLY: 3,
            VALUE_ALL_BY_PRIORITY: 4, VALUE_CORRECTION_CHEER: 5, VALUE_MISSED_CAT: 6, VALUE_HAWK_EYE: 7,
            VALUE_ALL_FIVE: 8, VALUE_ALL_FIVE_RELAXED: 9, VALUE_MAGNIFIER_CAT: 10, VALUE_MISSED_CROSS: 11,
            VALUE_ALL_FIVE_V3: 12, Feedback: { BLOW_TRUMPET: 0, CLAP: 1, LIKE: 2, MISSED_CROSS: 3 }
        };
    });

    _cfg('unfinished_game_open', 'unfinished_game_open', 0, 'UnfinishedGameOpenConfig', function (self) {
        var v = V(self);
        return {
            VALUE_CONTROL: 0, VALUE_ALL_SESSION: 1, VALUE_NON_FIRST_SESSION: 2,   // unfinished_game_open_config.gd:27-29
            is_enabled: function () { return v() >= 1; },                         // :36-37
            requires_non_first_session: function () { return v() === 2; }         // :41-42
        };
    });

    _cfg('vibrate_add', 'vibrate_add', 0, 'VibrateAddConfig', function (self) {
        var v = V(self);
        return {
            VALUE_KEEP: 0, VALUE_ADD: 1,                                          // vibrate_add_config.gd:7-8
            is_enabled: function () { return v() === 1; }                         // :14-15
        };
    });

    _cfg('vibrate_combo', 'vibrate_combo', 0, 'VibrateComboConfig', function (self) {
        var v = V(self), L = VibrateLevel;
        return {
            VALUE_CONTROL: 0, VALUE_STRONG: 1, VALUE_STRONGER: 2, VALUE_WEAK_TO_STRONG: 3, VALUE_WEAKER_TO_STRONG: 4,   // :14-18
            is_enabled: function () { return v() !== 0; },                        // vibrate_combo_config.gd:25-26
            combo_vibrate_level: function (combo) {                               // :29-52
                var c = Math.max(combo | 0, 1);
                switch (v()) {
                    case 1: return c <= 2 ? L.LEVEL3 : L.LEVEL5;
                    case 2: return c <= 2 ? L.LEVEL3 : (c <= 4 ? L.LEVEL5 : L.LEVEL6);
                    case 3: return c === 1 ? L.LEVEL2 : (c === 2 ? L.LEVEL3 : L.LEVEL5);
                    case 4:
                        if (c === 1) return L.LEVEL1;
                        if (c === 2) return L.LEVEL2;
                        if (c === 3) return L.LEVEL3;
                        if (c === 4) return L.LEVEL5;
                        return L.LEVEL6;
                }
                return -1;
            }
        };
    });

    _cfg('vip_price', 'vip_price', 0, 'VipPriceConfig', function (self) {
        var v = V(self);
        function entry_enabled_for(g) { return g !== 0; }                         // vip_price_config.gd:52-53
        function uses_low_price_for(g) { return g === 3; }                        // :55-56
        function show_original_price_for(g) { return g === 2 || g === 3; }        // :64-65
        function uses_scroll_layout_for(g) { return g === 4; }                    // :67-68
        return {
            VALUE_CONTROL: 0, VALUE_REGULAR: 1, VALUE_REGULAR_WITH_ORIGINAL: 2, VALUE_LOW_PRICE: 3, VALUE_REVIEW_ALL: 4,   // :34-38
            entry_enabled_for: entry_enabled_for, uses_low_price_for: uses_low_price_for,
            show_original_price_for: show_original_price_for, uses_scroll_layout_for: uses_scroll_layout_for,
            uses_low_price_products: function () { return uses_low_price_for(v()); },        // :73-74
            should_show_original_price: function () { return show_original_price_for(v()); }, // :78-79
            uses_scroll_layout: function () { return uses_scroll_layout_for(v()); }          // :85-86
        };
    });

    _cfg('win_encourage', 'win_encourage', 0, 'WinEncourageConfig', function (self) {
        var i = I(self);
        return {
            VALUE_OFF: 0, VALUE_PERFECT: 1, VALUE_FULL_HP: 2,                     // win_encourage_config.gd:9-11
            is_enabled: function () { return i() !== 0; },                        // :19-20
            should_show_win_encourage: function (perfect, fullHp) {               // :22-29
                switch (i()) {
                    case 1: return !!perfect;
                    case 2: return !!fullHp;
                }
                return false;
            }
        };
    });

    _cfg('win_red_mark', 'win_red_mark', 0, 'WinRedMarkConfig', function (self) {
        var v = V(self);
        return {
            VALUE_KEEP_RED: 0, VALUE_FADE_TO_WHITE: 1,                            // win_red_mark_config.gd:9-10
            should_fade_error_marks_to_white_on_win: function () { return v() === 1; }   // :19-20
        };
    });

    _cfg('win_toast', 'win_toast', 2, 'WinToastConfig', function () {                // win_toast_config.gd:28-38
        return { VALUE_CONTROL: 0, VALUE_P5: 1, VALUE_P10: 2, VALUE_P20: 3 };
    });

    // ================================================================== ABTestManager (abtest_manager.gd)
    function _deadSignal() {                                                      // signal không bao giờ phát (đã chốt)
        return { connect: function () {}, disconnect: function () {}, is_connected: function () { return false; } };
    }
    function _noop() {}
    var API = {
        // TIMING_* (abtest_manager.gd:218-308)
        TIMING_APP_START: 'app_start', TIMING_GAME_START: 'game_start', TIMING_GAME_START_NORMAL: 'game_start_normal',
        TIMING_GAME_START_NORMAL_10: 'game_start_normal_10', TIMING_GAME_START_NORMAL_11: 'game_start_normal_11',
        TIMING_GAME_START_NORMAL_21: 'game_start_normal_21', TIMING_GAME_START_ONEFISH: 'game_start_goldenfish',
        TIMING_GAME_END: 'game_end', TIMING_GAME_FAIL: 'game_fail', TIMING_GAME_END_NORMAL_20: 'game_end_normal_20',
        TIMING_GAME_END_NORMAL_11: 'game_end_normal_11', TIMING_GAME_START_DC: 'game_start_dc', TIMING_HINT_USE: 'hint_use',
        TIMING_NO_ACTION_270: 'no_action_270', TIMING_OPEN_SETTING: 'open_setting', TIMING_OFF_DAYS_3: 'off_days_3',
        TIMING_LEVEL_REACH_51: 'level_reach_51', TIMING_RANK_ACTIVITY_ING: 'rank_activity_ing',
        TIMING_APP_START_NORMAL_50: 'app_start_normal_50', TIMING_APP_START_WITH_EN: 'app_start_with_en',
        TIMING_APP_START_WITH_ZH: 'app_start_with_zh', TIMING_APP_START_WITH_JP: 'app_start_with_jp',
        TIMING_HOME_PAGE_10S: 'home_page_10s',
        // signal (:21-29)
        init_done: _deadSignal(), params_updated: _deadSignal(), remote_ready: _deadSignal(),
        locsrv_fetched: _deadSignal(), values_reloaded: _deadSignal(),
        /** :716-745 — bản gốc await; ở đây xong ngay: gọi done() (nếu có) rồi trả true. */
        init_success: function (done) { if (typeof done === 'function') done(); return true; },
        is_ab_init_done: function () { return true; },                            // :869-870
        is_app_start_dyed: function () { return true; },                          // :876-877
        is_ab_locsrv_fetched: function () { return false; },                      // :879-880
        get_ab_string: function (key, dflt) { return _has(FROZEN, key) ? String(FROZEN[key]) : (dflt === undefined ? '' : dflt); },   // :771-772
        get_ab_int: function (key, dflt) {                                        // :774-775
            if (!_has(FROZEN, key)) return dflt === undefined ? 0 : dflt;
            var n = parseInt(FROZEN[key], 10);
            return isNaN(n) ? (dflt === undefined ? 0 : dflt) : n;
        },
        get_ab_float: function (key, dflt) {                                      // :777-778
            if (!_has(FROZEN, key)) return dflt === undefined ? 0.0 : dflt;
            var n = parseFloat(FROZEN[key]);
            return isNaN(n) ? (dflt === undefined ? 0.0 : dflt) : n;
        },
        dye_ab: _noop,                                                            // :780 (SDK)
        get_all_configs: function () { var out = []; for (var k = 0; k < ORDER.length; k++) out.push(CFG[ORDER[k]]); return out; },   // :884-888
        find_config: function (key) { return _has(BY_KEY, key) ? BY_KEY[key] : null; },   // :890-891
        // dye_at_* (:908-1046): giá trị đã chốt, không có gì để nạp lại / nhuộm
        dye_at_app_start: _noop, dye_at_game_start: _noop, dye_at_game_start_normal: _noop,
        dye_at_game_start_normal_10: _noop, dye_at_game_start_normal_11: _noop, dye_at_game_start_normal_21: _noop,
        dye_at_game_start_onefish: _noop, dye_at_game_fail_end: _noop, dye_at_game_win_end: _noop,
        dye_at_game_end_normal_20: _noop, dye_at_game_end_normal_11: _noop, dye_at_game_start_dc: _noop,
        dye_at_hint_use: _noop, dye_at_no_action_270: _noop, dye_at_open_setting: _noop, dye_at_off_days_3: _noop,
        dye_at_level_reach_51: _noop, dye_at_app_start_normal_50: _noop, dye_at_rank_activity_ing: _noop,
        dye_at_app_start_with_en: _noop, dye_at_app_start_with_zh: _noop, dye_at_app_start_with_jp: _noop,
        dye_at_home_page_10s: _noop,
        ProtectScheme: ProtectScheme,
        ColorblindPatternVariants: ColorblindPatternVariants,
        VibrateLevel: VibrateLevel,
        classes: CLASSES,
        frozen: function () { return JSON.parse(JSON.stringify(FROZEN)); },
        setNow: setNow,
        setRandom: setRandom,
        setMemoryBytes: setMemoryBytes
    };
    for (var _k = 0; _k < ORDER.length; _k++) API[ORDER[_k]] = CFG[ORDER[_k]];
    return API;
})();
