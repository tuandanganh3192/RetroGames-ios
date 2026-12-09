// FILE: src/jsGames/Meowdoku/MDState.js
/**
 * MDState — GameState gốc (autoload scripts/module/game_state/game_state.gd, Meowdoku 1.19.1) cho clone: người chơi mới,
 * nhóm control. Gọi đúng tên gốc: GameState.m(...) -> MDState.m(...) (snake_case, cùng tham số / giá trị trả).
 * Số dòng ghi cạnh code là của game_state.gd nếu không ghi tên file.
 * Bỏ (portal không có): SaveStore mã hoá / 2 file luân phiên / di trú bản cũ, đồng bộ đám mây + tài khoản (merge_cloud_data,
 * reset_for_account_delete), IAP / VIP, push, ATT / quyền riêng tư, peekaboo, costume, thống kê Tracker (game_total_stats /
 * round_stats / game_id), GRT, user tag (GambleUserTag chỉ NL11501 đọc), splash_durations, help (Helpshift), debug / cheat,
 * mọi trường của chiến lược chọn đề khác NL11709 (chain / bsz / sp_tt / elo / climax / single_region / 11503 / g4 ...).
 *
 * ===== LƯU (localStorage, JSON; ghi NGAY sau mỗi lần đổi — thay _save_data; flush() ghi lại cả 5 khoá) =====
 *   md_state    trường GameState còn dùng (tên = tên biến gốc bỏ '_' như _save_data :4279-4458; insert_gf_wrong_cat_num)
 *   md_endgame  endgame snapshot (store riêng endgame.cfg :3676-3691; rỗng thì xoá khoá)
 *   md_round    thống kê ván + mã ván của Tracker (endgame.cfg [stats] main_round / daily_round / main_id / daily_id :3687-3690; step_used đọc lại trong luật toast / SE); thống kê tổng chỉ cho analytics nên bỏ
 *   md_sel      MDSelect.getState()     md_rank  MDRank.getState()     md_streak  MDStreak.getState()
 *   md_hist     MDSelect.getHistory() — PANDOKU: đề các màn đã thắng để chơi lại (rỗng thì xoá khoá)
 *   JSON hỏng / sai kiểu / thiếu khoá -> giá trị cài mới. setStorage(ls) đổi kho (mặc định cc.sys.localStorage).
 *
 * ===== NỐI MDSelect (MDState KHÔNG giữ bản sao trường chọn đề) =====
 *   load(): đọc 'md_sel' -> MDSelect.setState(obj | null = cài mới) -> MDSelect.onColdStart() (xoá cờ chỉ sống trong phiên,
 *   :725-737, :799-800) -> MDSelect.setSaver(st -> ghi 'md_sel'). MDSelect gọi saver sau MỖI lời gọi công khai làm đổi
 *   trạng thái lưu => 'md_sel' ghi ngay như 'md_state'. Getter GameState của trường MDSelect (current_level, strategy,
 *   retry, pre-cat, daily, cá vàng ...) đọc MDSelect; setter gộp qua MDSelect.setState rồi ghi 'md_sel' (_selPatch).
 *   on_level_won / on_level_failed = MDSelect.onLevelWon / onLevelFailed (chọn đề, DDA, pre-cat, cá vàng) + phần GameState
 *   còn lại (chuỗi thắng phiên, thống kê ngày, wrong cat, elo fish) + signal level_settled.
 *   ĐỪNG gọi chồng: MDSelect.restartLevel ĐÃ tự áp phần thua của MDSelect -> chơi lại trong màn (game_page.gd:3168-3239)
 *   dùng MDState.restart_level(prev) THAY cho LevelOps.confirm_level_failed_main + on_show. Kết quả MDSelect.startLevel /
 *   retryLevel (truyền get_endgame_snapshot()) đưa qua apply_select_result(res): auto_won -> phần GameState của
 *   on_level_won (+ on_golden_fish_settled, game_page.gd:2286-2293), clear_snapshot -> clear_endgame_snapshot().
 *   Thua thường (game_page.gd:3524) / thắng (:3776, :3826) gọi on_level_failed / on_level_won như gốc.
 *
 * ===== load(opts) — khởi động (thứ tự autoload project.godot) =====
 *   GameState._ready (:925-938: _load_data, _first_session_runtime, VibrateManager.set_enabled -> MDHaptic.set_enabled nếu có)
 *   -> UniKitManager._ready (unikit_manager.gd:190-198: ensure_first_open_time(0 -> giờ máy), ensure_install_version,
 *   resolve_version_upgrade với '1.19.1') -> nối MDSelect / MDRank / MDStreak / MDHud / MDRedDot / MDSound.prefs
 *   -> công tắc nhạc A/B (start_bgm sound_manager.gd:406-412: MDSound.startBgm không làm) -> SessionManager._ready
 *   (MDSession.start(); thiếu MDSession thì on_session_started + record_cold_start_login) -> StreakManager._ready
 *   (MDStreak.onAppStart) -> RankActivityManager._ready (MDRank.onAppStart).
 *   opts: {session: false} bỏ bước phiên, {appStart: false} bỏ onAppStart. Gọi load() MỖI lần vào Meowdoku từ portal (= mở
 *   app). Hàm công khai nào gọi trước khi load thì tự load một lần (MDController gọi consume_first_session_persist trước).
 *
 * ===== API (tên gốc; :dòng) =====
 * Vòng đời: load(opts) · flush() · reset_all() (:4739-4924, phát all_data_reset; MDRank / MDStreak về mặc định như hàm
 *   _reset của chúng) · isLoaded() · setNow(fn ms) · setStorage(ls) · next_uid() (GlobalUniqueId.next, global_unique_id.gd:17)
 * Signal: on(name, fn) / once / off / has / emit; dạng Godot: tool_count_changed(kind, count) · level_settled(won) ·
 *   all_data_reset() · cloud_progress_restored(level) · elo_rating_committed(rank, value) (2 cái cuối không bao giờ phát)
 *   — X.connect(fn) / X.disconnect(fn) / X.is_connected(fn) / X.emit(...); MDUI.page connect_managed(MDState, 'x', fn) được.
 * Tiến độ (MDSelect): get_current_level · set_current_level · get_current_strategy · set_current_strategy ·
 *   get_consecutive_clean_wins · was_last_level_clean_win · get_retry_puzzle(lv) · set_retry_puzzle(lv, params) ·
 *   clear_retry_puzzle · get_pre_cat_fail_count(lv) · mark_pre_cat_revived · consume_pre_cat_pending -> {hard, struggle,
 *   demote} · get_pre_cat_lock(lv) -> {locked, pre_type, position {x, y}} · set_pre_cat_lock(lv, pre_type, {x, y}) ·
 *   is_pre_cat_fx_played(lv) · mark_pre_cat_fx_played(lv)
 * Cờ màn: mark_current_level_dirty (MDSelect.onBackExit) · clear_current_level_dirty (no-op: MDSelect tự xoá) ·
 *   mark_dda_tool_or_revive_used / is_dda_tool_or_revive_used (gương; control không đọc) · mark_dda_revive_used
 *   (MDSelect.onRevive) · is_g4_pressure_level -> false · is_debug_mode -> false (bản phát hành, :2901-2902)
 * Kết màn: on_level_won(lv, kind = 1, rank, diffi, full_hp) · on_level_failed(lv, kind = 1) · on_game_finished ·
 *   apply_select_result(res) -> res · restart_level(prevResult) -> Result | null · LevelOps.{confirm_level_failed_main(
 *   end_params, lv, kind), confirm_level_failed_daily(end_params), on_restart_click()} (level_ops.gd:23-46)
 * Cá vàng: get_golden_fish_streak_count · get_golden_fish_pending · get_golden_fish_insert_delivered ·
 *   on_golden_fish_settled · on_golden_fish_skipped(lv) · clear_golden_fish_state · clear_onefish_retry_puzzle_on_pick_switch
 *   · has_golden_fish_tutorial_shown · mark_golden_fish_tutorial_shown · has_insert_golden_fish_wrong_cat ·
 *   inc_insert_golden_fish_wrong_cat_num · has_wrong_cat_current_level · inc_current_wrong_cat_num
 * Endgame: get_endgame_snapshot (bản sao) · set_endgame_snapshot(snap) (+ app_version '1.19.1') · clear_endgame_snapshot ·
 *   clear_golden_fish_endgame_snapshot -> bool · is_stale_endgame_discarded · mark_stale_endgame_discarded ·
 *   ENDGAME_SNAPSHOT_VERSION (2)
 * PANDOKU chơi lại: set_replay_active(on) / is_replay_active() — bật thì set / clear_endgame_snapshot,
 *   mark_current_level_dirty, mark_dda_tool_or_revive_used, mark_dda_revive_used, mark_pre_cat_revived,
 *   inc_current_wrong_cat_num không làm gì (lượt chơi lại không chạm màn thật). Lịch sử đề 'md_hist' nối MDSelect.
 * Đạo cụ: get_tool_count(kind) · set_tool_count(kind, n) · exchange_tool_all(from, to) -> số đã chuyển · has_used_tool ·
 *   TOOL_COUNT_MAX · ToolKind {LOCATE, HINT, MOUSE, DRAFT, ALL, is_valid}
 * Daily: get_daily_completed_date · get_daily_started_date · set_daily_started_date(d) · get_max_daily_date ·
 *   advance_max_daily_date(d) · get_daily_elapsed_sec · get_daily_beat_percent · get_daily_best_beat_percent ·
 *   mark_daily_completed(date, sec, beat) · clear_daily_completion · get/set_dc_start_toast_pct(scene, idx[, pct]) ·
 *   clear_dc_start_toast_pct · has_won_since_cold_start
 * Phiên / ngày: on_session_started · record_cold_start_login · get_login_gap_days · get_session_count ·
 *   get_today_session_count · get_last_day_session_count · get_active_days · get_session_played_count ·
 *   get_today_played_count · get_today_win_count · get_recent_3day_win_count · get_today_tool_consumed ·
 *   inc_today_tool_consumed · get_today_revive_count · inc_today_revive_count · get_today_active_sec ·
 *   add_today_active_sec(s) · get_total_active_sec · get_today_cat_found · get_today_mark_placed ·
 *   add_today_win_stats(cat, mark, group) -> {cat_before, cat_after, mark_before, mark_after} ·
 *   get_game_barrage_daily_keys · mark_game_barrage_daily_key(k) · get_session_consecutive_wins ·
 *   get/increment/reset/set_session_reward_view_count · get/increment/set_session_interstitial_count ·
 *   get/increment/set_session_game_count (Tracker.new_game_id gọi increment, tracker.gd:475 — trang phải tự gọi)
 * Mở app: is_first_session · mark_first_session_done · consume_first_session_persist · get_first_open_time_ms ·
 *   ensure_first_open_time(ms) · get_install_version · ensure_install_version(v) · resolve_version_upgrade(v) ·
 *   get_game_version_pre · try_consume_direct_open_gate · mark/has_startup_permission_prompt_shown ·
 *   get/set_last_splash_date · get/set_apply_locale · is/consume/clear_loading_page_test_force_longest_quote
 * Cài đặt: is/set_music_on · apply_music_switch(on) · is_music_user_modified · is/set_sound_on · is/set_vibration_on ·
 *   is/set_people_on (đổi thì MDBus SETTING_TOGGLE {name, on[, src]}, :2367-2373) · is/set_pattern_mode_on ·
 *   is/mark_pattern_entry_dot_dismissed · is/mark_pattern_switch_dot_dismissed · is/mark_music_entry_dot_dismissed
 * Trang thắng / thua: is_tutorial_done · set_tutorial_done · has_shown_rate_us · mark_rate_us_shown · reset_rate_us_shown ·
 *   has_shown_warn_life · mark_warn_life_shown · has/mark_countdown_shown_for_level(lv) · is/mark_interstitial_unlocked ·
 *   is/mark_banner_unlocked · get/set_last_win_beat_percent · get/set/clear_fail_text_revive_x(lv[, x])
 * Quà: has_pending_rewards · get_pending_rewards (mảng gốc) · add_pending_reward · pop_all_pending_rewards ·
 *   remove_pending_rewards(entries) · record_normal_reward(unix) · get_restore_remaining_today(unix) ·
 *   get_restored_today_count · add_restored_today_count(n) · get/add/remove/find_in_flight_award(s)
 * ELO (control không ghi): get/inc_elo_fish_consumed · get_elo_rating -> 0 · get_elo_games -> 0 · get_elo_band -> 0 ·
 *   is_elo_initialized -> false · get_elo_active_rank -> 0 · get_elo_active_puzzle_rating -> 0
 * Trung tính (tính năng bỏ): inc/get/reset_game_total_stat(s) ·
 *   push (get_push_ask_count 0, inc_push_ask_count, mark_push_guide_triggered,
 *   get_push_guide_shown_count 0, mark_push_guide_popup_shown, get_push_guide_popup_count 0,
 *   is_push_guide_cooldown_elapsed -> false) · has_shown_att_guide -> true · mark_att_guide_shown ·
 *   get_saved_ab_group(key) (MDAB get_prev_saved_group) · set_saved_ab_group · get_saved_peek_ab_group -> null ·
 *   set_saved_peek_ab_group · erase_saved_peek_ab_group · coords_visible (false)
 */
// PANDOKU (anh 01/11): game chỉ có 200 màn — qua màn 200 thì nút Next / Play về trang Levels, không sinh màn 201+
var MD_MAX_LEVEL = 200;
var MDState = (function () {
    var APP_VERSION = '1.19.1';               // UniKitManager.get_version_name() = versionName APK (unikit_manager.gd:191)
    var TOOL_COUNT_MAX = 999999;               // :194
    var RECENT_PUZZLES_LIMIT = 100;            // :570
    var ENDGAME_SNAPSHOT_VERSION = 2;          // :588
    var VERSION_1_14_0 = '1.14.0';             // :922
    var REWARD_HISTORY_RETAIN_SEC = 7 * 24 * 3600;                      // :1848
    var RESTORE_MIN_NORMAL_REWARDS_3D = 3;                              // :1850
    var RESTORE_NORMAL_LOOKBACK_SEC = 3 * 24 * 3600;                    // :1851
    var RESTORE_DAILY_MAX = 3;                                          // :1853
    var INSERT_BANK_SOURCE = 'onefish';        // GoldenFishGate.INSERT_BANK_SOURCE (golden_fish_gate.gd:87)
    var KEYS = { STATE: 'md_state', ENDGAME: 'md_endgame', SEL: 'md_sel', RANK: 'md_rank', STREAK: 'md_streak', ROUND: 'md_round',
        HIST: 'md_hist' };

    // tool_kind.gd:29-47
    var ToolKind = {
        LOCATE: 'locate', HINT: 'hint', MOUSE: 'mouse', DRAFT: 'draft',
        ALL: ['locate', 'hint', 'mouse', 'draft'],
        is_valid: function (k) { return ToolKind.ALL.indexOf(k) >= 0; }
    };
    // level_kind.gd:26-49
    var LevelKind = {
        MAIN: 1, GOLDEN_FISH_HARD: 2, GOLDEN_FISH_INSERT: 3,
        is_golden_fish: function (k) { return k === 2 || k === 3; },
        is_insert_golden_fish: function (k) { return k === 3; },
        occupies_level_number: function (k) { return k !== 3; },
        default_kind: function () { return 1; }
    };

    // ------------------------------------------------------------------ tiện ích
    var _nowFn = function () { return Date.now(); };
    function setNow(fn) { _nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    function _now() { return _nowFn(); }
    function _log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    function _has(o, k) { return o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function _clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
    function _isEmpty(o) {
        if (!o) return true;
        if (Array.isArray(o)) return o.length === 0;
        for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) return false;
        return true;
    }
    function _trunc(v) { v = Number(v); if (isNaN(v)) return 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }   // int()
    function _clampi(v, lo, hi) { v = _trunc(v); return v < lo ? lo : (v > hi ? hi : v); }
    function _pad2(n) { return n < 10 ? '0' + n : '' + n; }
    function _todayStr() {                                                        // :4672-4674 (lịch địa phương)
        var d = new Date(_now());
        return d.getFullYear() + '-' + _pad2(d.getMonth() + 1) + '-' + _pad2(d.getDate());
    }
    // == của Godot 4 giữa Variant (Dictionary / Array so theo nội dung, không theo thứ tự khoá) — Array.erase dùng nó
    function _deepEq(a, b) {
        if (a === b) return true;
        if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
        if (Array.isArray(a) !== Array.isArray(b)) return false;
        var k;
        if (Array.isArray(a)) {
            if (a.length !== b.length) return false;
            for (k = 0; k < a.length; k++) if (!_deepEq(a[k], b[k])) return false;
            return true;
        }
        for (k in a) if (_has(a, k) && (!_has(b, k) || !_deepEq(a[k], b[k]))) return false;
        for (k in b) if (_has(b, k) && !_has(a, k)) return false;
        return true;
    }
    // :1665-1675
    function _date_str_to_jdn(s) {
        var p = String(s).split('-');
        if (p.length !== 3) return 0;
        var y = parseInt(p[0], 10) || 0, m = parseInt(p[1], 10) || 0, d = parseInt(p[2], 10) || 0;
        var a = _trunc((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
        return d + _trunc((153 * mm + 2) / 5) + 365 * yy + _trunc(yy / 4) - _trunc(yy / 100) + _trunc(yy / 400) - 32045;
    }
    // :3319-3330
    function _compare_version_str(a, b) {
        var pa = String(a).split('.'), pb = String(b).split('.'), n = Math.max(pa.length, pb.length);
        for (var i = 0; i < n; i++) {
            var va = i < pa.length ? (parseInt(pa[i], 10) || 0) : 0;
            var vb = i < pb.length ? (parseInt(pb[i], 10) || 0) : 0;
            if (va > vb) return 1;
            if (va < vb) return -1;
        }
        return 0;
    }
    function _ab(cfg, m, dv) {
        if (typeof MDAB === 'undefined' || !MDAB[cfg] || typeof MDAB[cfg][m] !== 'function') return dv;
        try { return MDAB[cfg][m](); } catch (e) { _log('MDState MDAB.' + cfg + '.' + m + ': ' + e); return dv; }
    }
    function _haptic(on) {                                                         // VibrateManager.set_enabled
        if (typeof MDHaptic !== 'undefined' && MDHaptic && typeof MDHaptic.set_enabled === 'function') {
            try { MDHaptic.set_enabled(on); } catch (e) { _log('MDState MDHaptic.set_enabled: ' + e); }
        }
    }

    // ------------------------------------------------------------------ kho
    var _ls = null;
    function setStorage(ls) { _ls = ls || null; }
    function _storage() {
        if (_ls) return _ls;
        return typeof cc !== 'undefined' && cc.sys && cc.sys.localStorage ? cc.sys.localStorage : null;
    }
    /*
     * PANDOKU 05/11 (anh: "Game chơi vẫn còn cảm giác giật lag nhẹ"): md_endgame + md_round ghi lại sau MỖI bước (nhả tay +
     * snapshot call_deferred). cc.sys.localStorage Android = SQLite qua JNI, mỗi setItem một lần ghi đĩa ngay trên luồng GL
     * (BlueStacks: nhả tay 17-77 ms, khung chạy hẹn giờ snapshot 13-48 ms). Bật setLazyWrites (MDController): hai khoá này
     * giữ chuỗi JSON trong bộ nhớ, tickLazy ghi khi ngừng ghi LAZY_IDLE_SEC (người chơi dừng tay) hoặc chờ quá LAZY_MAX_SEC;
     * flush() / flushLazy() (app ẩn, rời game) ghi ngay. Đọc ưu tiên bản đang chờ; xoá khoá bỏ bản chờ.
     */
    // PANDOKU lag (06/11, anh: "vẫn giật lag nhẹ"): đo BlueStacks một lần ghi 168-268 ms ngay sau 1,5 s dừng tay -> chờ dừng tay
    // 3 s (lúc nghĩ nước, màn đứng yên), tối đa 20 s; app ẩn / rời game vẫn ghi ngay (flushLazy)
    var LAZY_KEYS = { md_endgame: 1, md_round: 1 }, LAZY_IDLE_SEC = 3, LAZY_MAX_SEC = 20;
    var _lazy = {}, _lazyN = 0, _lazyFirst = 0, _lazyLast = 0, _lazyOn = false;
    function setLazyWrites(on) {
        if (!on) flushLazy();
        _lazyOn = !!on;
    }
    function flushLazy() {
        if (!_lazyN) return;
        var ls = _storage(), keys = [];
        for (var k in _lazy) if (_lazy.hasOwnProperty(k)) keys.push(k);
        for (var i = 0; i < keys.length; i++) {
            var s = _lazy[keys[i]];
            delete _lazy[keys[i]];
            if (ls) { try { ls.setItem(keys[i], s); } catch (e) { _log('MDState ghi ' + keys[i] + ': ' + e); } }
        }
        _lazyN = 0;
    }
    function tickLazy() {
        if (!_lazyN) return;
        var t = _now();
        if (t - _lazyLast >= LAZY_IDLE_SEC * 1000 || t - _lazyFirst >= LAZY_MAX_SEC * 1000) flushLazy();
    }
    function _read(key) {
        var ls = _storage(), raw = null;
        if (!ls) return null;
        if (_lazy.hasOwnProperty(key)) raw = _lazy[key];
        else { try { raw = ls.getItem(key); } catch (e) { return null; } }
        if (raw === null || raw === undefined || raw === '') return null;
        try { return JSON.parse(raw); } catch (e) { _log('MDState: ' + key + ' hỏng, dùng mặc định (' + e + ')'); return null; }
    }
    function _write(key, obj) {
        var ls = _storage();
        if (!ls) return;
        try {
            var s = JSON.stringify(obj);
            if (_lazyOn && LAZY_KEYS[key] === 1) {
                var t = _now();
                if (!_lazy.hasOwnProperty(key)) { if (!_lazyN) _lazyFirst = t; _lazyN++; }
                _lazy[key] = s;
                _lazyLast = t;
                return;
            }
            ls.setItem(key, s);
        } catch (e) { _log('MDState ghi ' + key + ': ' + e); }
    }
    function _remove(key) {
        var ls = _storage();
        if (!ls) return;
        if (_lazy.hasOwnProperty(key)) { delete _lazy[key]; _lazyN--; }
        try { ls.removeItem(key); } catch (e) { _log('MDState xoá ' + key + ': ' + e); }
    }

    // ------------------------------------------------------------------ trạng thái
    // giá trị cài mới = khai báo biến (:40-920) / reset_all (:4739-4924)
    function _defaults() {
        return {
            v: 1,
            tutorial_done: false, has_shown_rate_us: false, warn_life_shown: false, countdown_shown_levels: {},
            daily_started_date: '',
            tool_locate: 5, tool_hint: 5, tool_mouse: 2, tool_draft: 5,
            elo_fish_consumed: 0,
            last_splash_date: '', apply_locale: '', is_first_session: true,
            music_on: true, music_user_modified: false, sound_on: true, vibration_on: false, people_on: true,   // PANDOKU 16/11: rung mặc định TẮT
            vib_off_v1: false,
            has_used_tool: false, recent_win_counts_by_day: {},
            current_wrong_cat_num: 0, insert_gf_wrong_cat_num: 0,
            interstitial_unlocked: false, banner_unlocked: false,
            pattern_mode_on: false, pattern_entry_dot_dismissed: false, pattern_switch_dot_dismissed: false,
            music_entry_dot_dismissed: false,
            first_open_time_ms: 0,
            session_count: 0, today_session_count: 0, last_day_session_count: 0, active_days: 0, last_login_date: '',
            today_played_count: 0, today_active_sec: 0, today_cat_found: 0, today_mark_placed: 0,
            today_tool_consumed: 0, today_revive_count: 0, game_barrage_daily_keys: [], today_win_stats_group: -1,
            total_active_sec: 0, today_date: '',
            pending_rewards: [], in_flight_awards: [], reward_history_ts: [], restored_today_count: 0,
            loading_page_test_force_longest_quote: false, last_win_beat_percent: -1.0,
            install_version: '', game_version_pre: '',
            golden_fish_tutorial_shown: false
        };
    }
    // biến chỉ sống trong phiên (không có trong _save_data)
    function _freshRt() {
        return {
            first_session_runtime: true,            // :785
            session_played_count: 0,                // :790
            has_won_since_cold_start: false,        // :795
            direct_open_evaluated: false,           // :806
            startup_permission_prompt_shown: false, // :816
            session_consecutive_wins: 0,            // :822
            session_reward_view_count: 0,           // :828
            session_interstitial_count: 0,          // :839
            session_game_count: 0,                  // :856
            dc_start_toast_pct: {},                 // :885
            fail_text_revive_x: {},                 // :898
            login_gap_days: 0,                      // :1652 (biến khai báo cạnh _last_login_date)
            stale_endgame_discarded: false,
            dda_tool_or_revive_used: false,         // :731 (gương; MDSelect giữ bản chọn đề)
            replay_active: false                    // PANDOKU: trang chơi đang ở lượt chơi lại màn đã qua
        };
    }
    // _load_data (:4463-4651): khoá thiếu / sai kiểu -> mặc định; số đạo cụ kẹp [0, TOOL_COUNT_MAX] (:4516-4520)
    function _normalize(raw) {
        var d = _defaults(), k;
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
            for (k in d) {
                if (!_has(d, k) || !_has(raw, k)) continue;
                var v = raw[k], dv = d[k];
                if (dv !== null && typeof dv === 'object') {
                    if (v !== null && typeof v === 'object' && Array.isArray(v) === Array.isArray(dv)) d[k] = _clone(v);
                } else if (typeof v === typeof dv) d[k] = v;
            }
        }
        d.tool_locate = _clampi(d.tool_locate, 0, TOOL_COUNT_MAX);
        d.tool_hint = _clampi(d.tool_hint, 0, TOOL_COUNT_MAX);
        d.tool_mouse = _clampi(d.tool_mouse, 0, TOOL_COUNT_MAX);
        d.tool_draft = _clampi(d.tool_draft, 0, TOOL_COUNT_MAX);
        return d;
    }

    var S = _defaults(), RT = _freshRt(), E = {}, R = _freshRound();
    var _loaded = false, _loading = false, _uid = 0;

    function _save() { if (_loaded) _write(KEYS.STATE, S); }                       // _save_data (:4279-4460)
    function _saveEndgame() {                                                      // _save_endgame (:3676-3691)
        if (_isEmpty(E)) _remove(KEYS.ENDGAME);
        else _write(KEYS.ENDGAME, E);
    }
    function _freshRound() { return { main_round: {}, daily_round: {}, main_id: '', daily_id: '' }; }
    function _saveRound() {                                                       // endgame.cfg [stats] (:3684-3690)
        if (_isEmpty(R.main_round) && _isEmpty(R.daily_round) && !R.main_id && !R.daily_id) _remove(KEYS.ROUND);
        else _write(KEYS.ROUND, R);
    }
    function _roundKey(t) { return t === 'daily' ? 'daily_round' : 'main_round'; }

    // ------------------------------------------------------------------ signal
    function LocalEmitter() { this._h = {}; }                                      // = MDUI.Emitter
    LocalEmitter.prototype = {
        on: function (sig, fn) { (this._h[sig] || (this._h[sig] = [])).push({ fn: fn, once: false }); return this; },
        once: function (sig, fn) { (this._h[sig] || (this._h[sig] = [])).push({ fn: fn, once: true }); return this; },
        off: function (sig, fn) {
            var h = this._h[sig];
            if (!h) return;
            for (var i = h.length - 1; i >= 0; i--) if (h[i].fn === fn) h.splice(i, 1);
        },
        has: function (sig, fn) {
            var h = this._h[sig];
            if (!h) return false;
            for (var i = 0; i < h.length; i++) if (!fn || h[i].fn === fn) return true;
            return false;
        },
        emit: function (sig) {
            var h = this._h[sig];
            if (!h || !h.length) return;
            var args = Array.prototype.slice.call(arguments, 1), list = h.slice();
            for (var i = 0; i < list.length; i++) {
                if (list[i].once) { var k = h.indexOf(list[i]); if (k >= 0) h.splice(k, 1); }
                try { list[i].fn.apply(null, args); } catch (e) { _log('MDState signal ' + sig + ': ' + e + '\n' + (e && e.stack)); }
            }
        }
    };
    var _emitter = null;
    function _em() {
        if (!_emitter) _emitter = typeof MDUI !== 'undefined' && MDUI && MDUI.Emitter ? new MDUI.Emitter() : new LocalEmitter();
        return _emitter;
    }
    function on(sig, fn) { _em().on(sig, fn); }
    function once(sig, fn) { _em().once(sig, fn); }
    function off(sig, fn) { _em().off(sig, fn); }
    function has(sig, fn) { return _em().has(sig, fn); }
    function emit() { var e = _em(); e.emit.apply(e, arguments); }
    function _signal(name) {                                                       // cú pháp Godot: GameState.x.connect(fn)
        return {
            connect: function (fn) { if (!_em().has(name, fn)) _em().on(name, fn); },
            disconnect: function (fn) { _em().off(name, fn); },
            is_connected: function (fn) { return _em().has(name, fn); },
            emit: function () { var e = _em(); e.emit.apply(e, [name].concat(Array.prototype.slice.call(arguments))); }
        };
    }

    // ------------------------------------------------------------------ MDSelect (trường chọn đề nằm ở đó)
    function _sel() { return typeof MDSelect !== 'undefined' && MDSelect ? MDSelect : null; }
    function _selState() { var m = _sel(); return m ? m.getState() : null; }
    function _selGet(k, dv) { var st = _selState(); return st && _has(st, k) ? st[k] : dv; }
    function _persist_sel(st) {
        var m = _sel();
        if (!st && m) st = m.getState();
        if (st) _write(KEYS.SEL, st);
    }
    function _selPatch(patch) {
        var m = _sel();
        if (!m) return;
        var st = m.getState(), k;
        for (k in patch) if (_has(patch, k)) st[k] = patch[k];
        m.setState(st);
        _persist_sel(m.getState());
    }
    function _persist_hist(h) {                                                    // PANDOKU: lịch sử đề (chơi lại)
        var m = _sel();
        if (!h && m && m.getHistory) h = m.getHistory();
        if (h && h.r && h.r.length) _write(KEYS.HIST, h);
        else _remove(KEYS.HIST);
    }
    function _persist_rank() { if (typeof MDRank !== 'undefined' && MDRank) _write(KEYS.RANK, MDRank.getState()); }
    function _persist_streak() { if (typeof MDStreak !== 'undefined' && MDStreak) _write(KEYS.STREAK, MDStreak.getState()); }

    // gỡ nghe 'save' cũ (load lại / JS nạp lại trong phiên giữ hàm huỷ ở cc._mdStateSubs)
    var _subs = null;
    function _unwire() {
        var list = [_subs, typeof cc !== 'undefined' ? cc._mdStateSubs : null], i, k;
        for (i = 0; i < list.length; i++) {
            if (!list[i]) continue;
            for (k in list[i]) if (_has(list[i], k) && typeof list[i][k] === 'function') { try { list[i][k](); } catch (e) {} }
        }
        _subs = null;
        if (typeof cc !== 'undefined') cc._mdStateSubs = null;
    }
    // callback gọi qua biến toàn cục MDState: JS nạp lại trong phiên vẫn tới bản mới
    function _wireModules() {
        _unwire();
        var subs = {}, m = _sel(), st;
        if (m) {
            m.setState(_read(KEYS.SEL));                     // null / hỏng -> trạng thái cài mới
            m.onColdStart();                                 // cờ chỉ sống trong phiên (:725-737, :799-800)
            m.setSaver(function (s) { MDState._persist_sel(s); });
            if (m.setHistory) {                              // PANDOKU: 'md_hist' (null / hỏng -> rỗng)
                m.setHistory(_read(KEYS.HIST));
                m.setHistSaver(function (h) { MDState._persist_hist(h); });
            }
        }
        if (typeof MDRank !== 'undefined' && MDRank) {
            st = _read(KEYS.RANK);
            MDRank.setState(st && typeof st === 'object' ? st : MDRank.defaultState());
            MDRank.setHost({
                currentLevel: function () { return MDState.get_current_level(); },     // GameState.get_current_level
                nextUid: function () { return MDState.next_uid(); }                    // GlobalUniqueId.next
            });
            subs.rank = MDRank.on(function (ev) {
                if (ev !== 'save') return;
                try { MDState._persist_rank(); } catch (e) { _log('MDState lưu md_rank: ' + e); }
            });
        }
        if (typeof MDStreak !== 'undefined' && MDStreak) {
            st = _read(KEYS.STREAK);
            MDStreak.setState(st && typeof st === 'object' ? st : MDStreak.defaultState());
            MDStreak.setHost({
                tutorialDone: function () { return MDState.is_tutorial_done(); },      // GameState.is_tutorial_done
                nextUid: function () { return MDState.next_uid(); }
            });
            subs.streak = MDStreak.on(function (ev) {
                if (ev !== 'save') return;
                try { MDState._persist_streak(); } catch (e) { _log('MDState lưu md_streak: ' + e); }
            });
        }
        _subs = subs;
        if (typeof cc !== 'undefined') cc._mdStateSubs = subs;
        // host GameState của HUD (hud: get_tool_count :1936, is_debug_mode :2901) và RedDotCenter (red_dot_center.gd:82-152)
        if (typeof MDHud !== 'undefined' && MDHud && MDHud.setHost) {
            MDHud.setHost({
                get_tool_count: function (k) { return MDState.get_tool_count(k); },
                is_debug_mode: function () { return MDState.is_debug_mode(); }
            });
        }
        if (typeof MDRedDot !== 'undefined' && MDRedDot && MDRedDot.setHost) {
            MDRedDot.setHost({
                is_music_entry_dot_dismissed: function () { return MDState.is_music_entry_dot_dismissed(); },
                mark_music_entry_dot_dismissed: function () { MDState.mark_music_entry_dot_dismissed(); },
                is_music_user_modified: function () { return MDState.is_music_user_modified(); },
                is_tutorial_done: function () { return MDState.is_tutorial_done(); },
                is_pattern_entry_dot_dismissed: function () { return MDState.is_pattern_entry_dot_dismissed(); },
                mark_pattern_entry_dot_dismissed: function () { MDState.mark_pattern_entry_dot_dismissed(); },
                is_pattern_switch_dot_dismissed: function () { return MDState.is_pattern_switch_dot_dismissed(); },
                mark_pattern_switch_dot_dismissed: function () { MDState.mark_pattern_switch_dot_dismissed(); }
            });
        }
        // SoundManager đọc công tắc từ GameState (sound_manager.gd:307-383, :509)
        if (typeof MDSound !== 'undefined' && MDSound) {
            MDSound.prefs = function () {
                return { sound: MDState.is_sound_on(), voice: MDState.is_people_on(), music: MDState.is_music_on() };
            };
        }
    }

    // ------------------------------------------------------------------ vòng đời
    function load(opts) {
        if (_loading) return;
        opts = opts || {};
        _loading = true;
        try {
            S = _normalize(_read(KEYS.STATE));                                     // _load_data
            var eg = _read(KEYS.ENDGAME);                                          // _resolve_endgame_store (:3705-3716)
            E = eg && typeof eg === 'object' && !Array.isArray(eg) ? eg : {};
            var rr = _read(KEYS.ROUND), ob = function (o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
            rr = ob(rr);                                                           // [stats] main_round … (:3711-3714)
            R = { main_round: ob(rr.main_round), daily_round: ob(rr.daily_round),
                main_id: typeof rr.main_id === 'string' ? rr.main_id : '', daily_id: typeof rr.daily_id === 'string' ? rr.daily_id : '' };
            RT = _freshRt();
            _stvIdx = {};
            _stvPct = {};
            RT.first_session_runtime = S.is_first_session;                         // :935
            // PANDOKU 16/11 (anh: "để mặc định tắt rung"): máy đã chơi trước bản này còn vibration_on true của mặc định cũ
            // -> tắt một lần (vib_off_v1); sau đó người chơi tự bật lại trong Cài đặt thì giữ
            if (!S.vib_off_v1) { S.vibration_on = false; S.vib_off_v1 = true; _write(KEYS.STATE, S); }
            _loaded = true;
            _haptic(S.vibration_on);                                               // :936
            ensure_first_open_time(0);                                             // unikit_manager.gd:190 (SDK không có -> giờ máy)
            ensure_install_version(APP_VERSION);                                   // :191-192
            // NormalLevelGroupTag.update_missing_tag_on_startup (:195-196): user tag — bỏ
            resolve_version_upgrade(APP_VERSION);                                  // :198
            _wireModules();
            // SoundManager.start_bgm (sound_manager.gd:406-412): có công tắc nhạc thì áp mặc định A/B (bgm_test = 8 -> BẬT ở PANDOKU,
            // trừ khi người chơi đã tự đổi). MDSound.startBgm không làm bước này nên làm ở đây (trước khi nhạc nào phát).
            if (_ab('bgm_test', 'has_music_switch', false)) apply_music_switch(!!_ab('bgm_test', 'default_music_on', true));
            if (opts.session !== false) {
                if (typeof MDSession !== 'undefined' && MDSession && MDSession.start) MDSession.start();   // session_manager.gd:38-51
                else { on_session_started(); record_cold_start_login(); }
            }
            if (opts.appStart !== false) {
                if (typeof MDStreak !== 'undefined' && MDStreak && MDStreak.onAppStart) MDStreak.onAppStart();   // feature_daily_streak.gd:49-71
                if (typeof MDRank !== 'undefined' && MDRank && MDRank.onAppStart) MDRank.onAppStart();         // rank_activity_manager.gd:76-94
            }
        } finally { _loading = false; }
    }
    function _ensure() { if (!_loaded && !_loading) load(); }

    function flush() {
        _save();
        _saveEndgame();
        _persist_sel(null);
        _persist_hist(null);
        _persist_rank();
        _persist_streak();
        flushLazy();
    }

    // :4739-4924 — chỉ cheat / xoá tài khoản gọi ở bản gốc; giữ cho portal (xoá dữ liệu) + test
    function reset_all() {
        S = _defaults();
        RT.first_session_runtime = true;                                           // :4832
        RT.dc_start_toast_pct = {};                                                // :4899
        _haptic(S.vibration_on);                                                   // :4838
        E = {};
        R = _freshRound();
        _save();                                                                   // :4922
        _saveEndgame();                                                            // :4923
        _saveRound();
        var m = _sel();
        if (m) {                          // trường chọn đề của reset_all (:4740-4797, :4900-4910) — onColdStart xoá cả cờ phiên
            m.setState(m.defaultState());
            m.onColdStart();
            _persist_sel(m.getState());
            if (m.setHistory) { m.setHistory(null); _persist_hist(null); }
        }
        // người nghe all_data_reset gốc: feature_daily_streak.gd:60 (reset), rank_activity_manager.gd:79 (_reset)
        if (typeof MDStreak !== 'undefined' && MDStreak) { MDStreak.setState(MDStreak.defaultState()); MDStreak.onAppStart(); _persist_streak(); }
        if (typeof MDRank !== 'undefined' && MDRank) { MDRank.setState(MDRank.defaultState()); MDRank.onAppStart(); _persist_rank(); }
        emit('all_data_reset');                                                    // :4924
        // start_bgm kế tiếp (home / game) áp lại mặc định A/B (sound_manager.gd:410-411) — MDSound không làm nên làm luôn
        if (_ab('bgm_test', 'has_music_switch', false)) apply_music_switch(!!_ab('bgm_test', 'default_music_on', true));
    }

    function next_uid() { _uid += 1; return _uid; }                               // global_unique_id.gd:15-19

    // ------------------------------------------------------------------ tiến độ (MDSelect)
    function get_current_level() { var m = _sel(); return m ? m.getCurrentLevel() : 1; }            // :942-943
    function set_current_level(v) { _selPatch({ current_level: _trunc(v) }); }                       // :945-947
    function get_current_strategy() { var m = _sel(); return m ? m.getCurrentStrategy() : 1; }      // :1393-1394
    function set_current_strategy(v) { _selPatch({ current_strategy: _trunc(v) }); }                 // :1396-1398
    function get_consecutive_clean_wins() { return _selGet('consecutive_clean_wins', 0); }           // :3335-3336
    function was_last_level_clean_win() { return _selGet('last_level_clean_win', false); }           // :3340-3341
    function get_retry_puzzle(level) { var m = _sel(); return m ? m.getRetryPuzzle(level) : {}; }   // :3046-3049 (bản sao)
    function set_retry_puzzle(level, params) {                                                       // :3040-3043
        _selPatch({ retry_puzzle_level: _trunc(level), retry_puzzle_params: _clone(params || {}) });
    }
    function clear_retry_puzzle() { _selPatch({ retry_puzzle_level: 0, retry_puzzle_params: {} }); }  // :3072-3075
    function get_pre_cat_fail_count(lv) {                                                            // :3079-3080
        var st = _selState();
        return st && st.pre_cat_fail_lv === lv ? st.pre_cat_fail_count : 0;
    }
    function mark_pre_cat_revived() {                                                                // :3084-3088
        if (RT.replay_active || _selGet('pre_cat_revived_this_level', true)) return;
        _selPatch({ pre_cat_revived_this_level: true });
    }
    function consume_pre_cat_pending() {                                                             // :3092-3103
        var st = _selState() || {};
        var out = { hard: !!st.pre_cat_pending_hard, struggle: !!st.pre_cat_pending_struggle, demote: !!st.pre_cat_pending_demote };
        if (out.hard || out.struggle || out.demote) {
            _selPatch({ pre_cat_pending_hard: false, pre_cat_pending_struggle: false, pre_cat_pending_demote: false });
        }
        return out;
    }
    function get_pre_cat_lock(lv) {                                                                  // :3106-3109
        var st = _selState();
        if (st && lv > 0 && st.pre_cat_lock_lv === lv) {
            return { locked: true, pre_type: st.pre_cat_lock_pre_type, position: { x: st.pre_cat_lock_pos.x, y: st.pre_cat_lock_pos.y } };
        }
        return { locked: false, pre_type: '0', position: { x: -1, y: -1 } };
    }
    function set_pre_cat_lock(lv, preType, pos) {                                                    // :3112-3116
        pos = pos || { x: -1, y: -1 };
        _selPatch({ pre_cat_lock_lv: _trunc(lv), pre_cat_lock_pre_type: String(preType), pre_cat_lock_pos: { x: pos.x | 0, y: pos.y | 0 } });
    }
    function is_pre_cat_fx_played(lv) { var m = _sel(); return m ? m.isPreCatFxPlayed(lv) : false; }  // :3119-3120
    function mark_pre_cat_fx_played(lv) { var m = _sel(); if (m) m.markPreCatFxPlayed(lv); }         // :3123-3127

    // ------------------------------------------------------------------ cờ màn
    // :2910-2911 — cờ bẩn nằm trong MDSelect (đọc lúc thắng); onBackExit(lv > 0) chỉ bật cờ đó
    function mark_current_level_dirty() { if (RT.replay_active) return; var m = _sel(); if (m) m.onBackExit(1); }
    // :2913-2914 — MDSelect tự xoá đúng 3 chỗ gốc gọi (mode 'new' :2065, retry từ Home :1289, phục hồi snapshot :2427)
    function clear_current_level_dirty() {}
    function mark_dda_tool_or_revive_used() { if (!RT.replay_active) RT.dda_tool_or_revive_used = true; }   // :2917-2918
    function is_dda_tool_or_revive_used() { return RT.dda_tool_or_revive_used; }                     // :2924-2925
    // :2928-2929 — gọi cùng mark_dda_tool_or_revive_used + mark_pre_cat_revived (game_page.gd:3660-3664) = MDSelect.onRevive
    function mark_dda_revive_used() { if (RT.replay_active) return; var m = _sel(); if (m) m.onRevive(); }
    function is_g4_pressure_level(lv) { return false; }                     // :2955-2956 (chỉ chiến lược G4 ghi, không phải control)
    function is_debug_mode() { return false; }                              // :2901-2902 (_debug_mode false, OS.has_feature("rel"))

    // ------------------------------------------------------------------ kết màn
    // phần GameState của _apply_level_won (:3750-3940) — phần chọn đề ở MDSelect.onLevelWon
    function _apply_level_won_gs(lv, kind) {
        // GambleUserTag.update_after_main_level_won (:3758-3761): chỉ NL11501 đọc -> bỏ
        if (LevelKind.occupies_level_number(kind)) S.current_wrong_cat_num = 0;   // :3903-3904
        RT.dda_tool_or_revive_used = false;                                       // :3909
        S.elo_fish_consumed = 0;                                                  // :3913
        clear_start_toast_variant_state(lv);                                       // :3920 (biến thể toast đầu màn)
        RT.has_won_since_cold_start = true;                                       // :3921
        RT.session_consecutive_wins += 1;                                         // :3922
        _inc_today_win_count();                                                   // :3923
        // Tracker.try_track_grt_* (:3927-3930): bỏ
        // MDSelect.onLevelWon luôn settle cá vàng khi thắng màn cá vàng (sửa lỗi nhánh mouse :3775-3778) -> phần
        // GameState của on_golden_fish_settled (:2774) cũng làm luôn
        if (LevelKind.is_golden_fish(kind)) S.insert_gf_wrong_cat_num = 0;
        _save();                                                                  // :3940
    }
    function on_level_won(lv, kind) {                                             // :3745-3748
        lv = _trunc(lv);
        kind = kind === undefined || kind === null ? LevelKind.MAIN : _trunc(kind);
        var m = _sel();
        if (m) m.onLevelWon(lv, kind);
        _apply_level_won_gs(lv, kind);
        emit('level_settled', true);
    }
    // phần GameState của _apply_level_failed (:3998-4048)
    function _apply_level_failed_gs(lv, kind) {
        var isolate = LevelKind.is_golden_fish(kind) && !!_ab('normal_level', 'is_onefish_state_fix', false);   // :4012-4013
        if (!isolate) RT.session_consecutive_wins = 0;                            // :4020
        _save();                                                                  // :4048
    }
    function on_level_failed(lv, kind) {                                          // :3994-3996
        lv = _trunc(lv);
        kind = kind === undefined || kind === null ? LevelKind.MAIN : _trunc(kind);
        var m = _sel();
        if (m) m.onLevelFailed(lv, kind);
        _apply_level_failed_gs(lv, kind);
        emit('level_settled', false);
    }
    function on_game_finished() {                                                 // :1721-1725
        _roll_day_if_needed();
        RT.session_played_count += 1;
        S.today_played_count += 1;
        _save();
    }
    // nối kết quả MDSelect.startLevel / retryLevel / restartLevel với phần GameState (không có trong gốc: gốc làm trong on_show)
    function apply_select_result(res) {
        if (!res) return res;
        var aw = res.auto_won || [], i;
        for (i = 0; i < aw.length; i++) {                                         // game_page.gd:2286-2293 (MDSelect đã làm phần chọn đề)
            var k = aw[i].kind === undefined || aw[i].kind === null ? LevelKind.MAIN : _trunc(aw[i].kind);
            _apply_level_won_gs(_trunc(aw[i].level), k);
            emit('level_settled', true);
        }
        if (res.clear_snapshot) clear_endgame_snapshot();
        return res;
    }
    // chơi lại trong màn (game_page.gd:3168-3239): LevelOps.confirm_level_failed_main phần GameState + MDSelect.restartLevel
    // (đã tự áp phần thua của MDSelect) + apply_select_result. Trả Result mới (null khi màn <= 0: người gọi on_show bank_params)
    function restart_level(prev) {
        var cfg = prev && prev.config ? prev.config : {};
        var lv = _trunc(cfg.level || 0), kind = cfg.kind === undefined || cfg.kind === null ? LevelKind.MAIN : _trunc(cfg.kind);
        clear_endgame_snapshot();                                                 // level_ops.gd:25
        on_game_finished();                                                       // level_ops.gd:26
        if (lv > 0) {                                                             // level_ops.gd:29-30
            _apply_level_failed_gs(lv, kind);
            emit('level_settled', false);
        }
        var m = _sel();
        return apply_select_result(m && prev ? m.restartLevel(prev) : null);
    }
    var LevelOps = {
        // level_ops.gd:23-30 — dùng cho đường thua KHÔNG đi tiếp vào MDSelect.restartLevel
        confirm_level_failed_main: function (endParams, lv, kind) {
            _ensure();
            clear_endgame_snapshot();
            on_game_finished();
            // Tracker.track_game_end: bỏ
            if (_trunc(lv) > 0) on_level_failed(lv, kind);
        },
        confirm_level_failed_daily: function (endParams) { _ensure(); on_game_finished(); },   // level_ops.gd:35-37
        on_restart_click: function () {                                                        // level_ops.gd:45-46
            if (typeof MDTracker !== 'undefined' && MDTracker.on_restart) MDTracker.on_restart();   // tracker.gd:498-500
        }
    };

    // ------------------------------------------------------------------ cá vàng
    function get_golden_fish_streak_count() { return _selGet('golden_fish_streak_count', 0); }       // :2380-2381
    function get_golden_fish_pending() { var m = _sel(); return m ? m.isGoldenFishPending() : false; }   // :2384-2385
    function get_golden_fish_insert_delivered() { return _selGet('golden_fish_insert_delivered', 0); }   // :2660-2661
    function on_golden_fish_settled() {                                                              // :2768-2775
        var st = _selState();
        if (st && (st.golden_fish_pending || st.golden_fish_streak_count !== 0)) {
            _selPatch({ golden_fish_pending: false, golden_fish_streak_count: 0 });
        }
        S.insert_gf_wrong_cat_num = 0;
        _save();
    }
    function on_golden_fish_skipped(level) {                                                         // :2795-2803
        var m = _sel();
        if (m) m.onGoldenFishSkipped(_trunc(level));                 // pending / streak = 0, xoá retry của màn đó
        clear_golden_fish_endgame_snapshot();
    }
    // _clear_onefish_retry_puzzle (:2867-2875) — ghi vào patch, trả có xoá không
    function _onefishRetryPatch(st, patch) {
        if (!st || _isEmpty(st.retry_puzzle_params)) return false;
        if (String(_has(st.retry_puzzle_params, 'bank_source') ? st.retry_puzzle_params.bank_source : '') !== INSERT_BANK_SOURCE) return false;
        patch.retry_puzzle_level = 0;
        patch.retry_puzzle_params = {};
        return true;
    }
    function clear_golden_fish_state() {                                                             // :2808-2821
        clear_golden_fish_endgame_snapshot();
        var st = _selState(), patch = {}, retryCleared = _onefishRetryPatch(st, patch);
        if (!st) return;
        if (st.golden_fish_streak_count === 0 && !st.golden_fish_pending) {
            if (retryCleared) _selPatch(patch);
            return;
        }
        patch.golden_fish_streak_count = 0;
        patch.golden_fish_pending = false;
        _selPatch(patch);
    }
    function clear_onefish_retry_puzzle_on_pick_switch() {                                           // :2845-2850
        var patch = {}, retryCleared = _onefishRetryPatch(_selState(), patch);
        clear_golden_fish_endgame_snapshot();
        if (retryCleared) _selPatch(patch);
    }
    function has_golden_fish_tutorial_shown() { return S.golden_fish_tutorial_shown; }              // :2388-2389
    function mark_golden_fish_tutorial_shown() {                                                     // :2393-2397
        if (S.golden_fish_tutorial_shown) return;
        S.golden_fish_tutorial_shown = true;
        _save();
    }
    function has_wrong_cat_current_level() { return S.current_wrong_cat_num > 0; }                  // :3052-3053
    function inc_current_wrong_cat_num() { if (RT.replay_active) return; S.current_wrong_cat_num += 1; _save(); }   // :3057-3059
    function has_insert_golden_fish_wrong_cat() { return S.insert_gf_wrong_cat_num > 0; }           // :3062-3063
    function inc_insert_golden_fish_wrong_cat_num() { S.insert_gf_wrong_cat_num += 1; _save(); }    // :3067-3069

    // ------------------------------------------------------------------ endgame
    function get_endgame_snapshot() { return _clone(E); }                                            // :3645-3646
    function set_endgame_snapshot(snap) {                                                            // :3650-3658
        if (RT.replay_active) return;                     // PANDOKU: lượt chơi lại không ghi đè ván dở của màn thật
        snap = snap || {};
        if (!_isEmpty(snap)) snap.app_version = APP_VERSION;      // ghi cả vào dict người gọi như gốc
        E = _clone(snap);
        _saveEndgame();
    }
    function clear_endgame_snapshot() {                                                              // :3661-3666
        if (RT.replay_active || _isEmpty(E)) return;
        E = {};
        _saveEndgame();
    }
    function clear_golden_fish_endgame_snapshot() {                                                  // :2887-2894
        if (_isEmpty(E)) return false;
        var kind = _has(E, 'kind') ? _trunc(E.kind) : LevelKind.default_kind();
        if (!LevelKind.is_golden_fish(kind)) return false;
        clear_endgame_snapshot();
        return true;
    }
    // PANDOKU (anh 01/11): lượt chơi lại màn đã qua — trong lượt, mọi ghi vào tiến độ / ván dở của màn THẬT bị bỏ: endgame
    // snapshot (set / clear), cờ bẩn + DDA (mark_current_level_dirty, mark_dda_*, mark_pre_cat_revived), đếm mèo sai
    // (inc_current_wrong_cat_num) — các lời gọi từ MDBaseGamePage / MDBaseGamePage2 không phân biệt lượt chơi lại.
    function set_replay_active(on) { RT.replay_active = !!on; }
    function is_replay_active() { return RT.replay_active; }
    function is_stale_endgame_discarded() { return RT.stale_endgame_discarded; }                    // :1656-1657
    function mark_stale_endgame_discarded() { RT.stale_endgame_discarded = true; }                  // :1661-1662

    // ------------------------------------------------------------------ đạo cụ
    function get_tool_count(kind) {                                                                  // :1936-1942
        switch (kind) {
            case 'locate': return S.tool_locate;
            case 'hint': return S.tool_hint;
            case 'mouse': return S.tool_mouse;
            case 'draft': return S.tool_draft;
            default: return 0;
        }
    }
    function _write_tool_field(kind, count) {                                                        // :2146-2157
        var c = _clampi(count, 0, TOOL_COUNT_MAX);
        switch (kind) {
            case 'locate': S.tool_locate = c; break;
            case 'hint': S.tool_hint = c; break;
            case 'mouse': S.tool_mouse = c; break;
            case 'draft': S.tool_draft = c; break;
            default: return false;
        }
        return true;
    }
    function set_tool_count(kind, count) {                                                           // :2125-2141
        var prev = get_tool_count(kind);
        if (!_write_tool_field(kind, count)) return;
        if (kind !== ToolKind.DRAFT && kind !== ToolKind.MOUSE && count < prev && !S.has_used_tool) S.has_used_tool = true;
        _save();
        emit('tool_count_changed', kind, get_tool_count(kind));
    }
    function exchange_tool_all(from, to) {                                                           // :2166-2182
        if (from === to) return 0;
        if (!ToolKind.is_valid(from) || !ToolKind.is_valid(to)) {
            _log('MDState.exchange_tool_all: kind sai, from=' + from + ' to=' + to);
            return 0;
        }
        var moved = get_tool_count(from);
        if (moved <= 0) return 0;
        var total = get_tool_count(to) + moved;
        _write_tool_field(from, 0);
        _write_tool_field(to, total);
        _save();
        emit('tool_count_changed', from, get_tool_count(from));
        emit('tool_count_changed', to, get_tool_count(to));
        return moved;
    }
    function has_used_tool() { return S.has_used_tool; }                                             // :2052-2053

    // ------------------------------------------------------------------ daily
    function get_daily_completed_date() { return _selGet('daily_completed_date', ''); }             // :1448-1449
    function get_daily_started_date() { return S.daily_started_date; }                               // :1452-1453
    function set_daily_started_date(d) { S.daily_started_date = String(d); _save(); }               // :1456-1458
    function get_max_daily_date() { return _selGet('max_daily_date', ''); }                         // :1530-1531
    function advance_max_daily_date(d) {                                                             // :1533-1536
        if (String(d) > get_max_daily_date()) _selPatch({ max_daily_date: String(d) });
    }
    function get_daily_elapsed_sec() { return _selGet('daily_elapsed_sec', 0); }                    // :1538-1539
    function get_daily_beat_percent() { return _selGet('daily_beat_percent', 0); }                  // :1541-1542
    function get_daily_best_beat_percent() { return _selGet('daily_best_beat_percent', 0); }        // :1544-1545
    // :1558-1573 (MDSelect.onDailyWon đã ghi phần ngày / giây / beat; gọi lại ở đây cùng ngày, không nhanh hơn = chỉ bật cờ thắng)
    function mark_daily_completed(date, sec, beat) {
        var st = _selState() || {};
        sec = _trunc(sec);
        RT.has_won_since_cold_start = true;
        if (st.daily_completed_date === date && sec >= st.daily_elapsed_sec) return;
        var patch = { daily_completed_date: String(date), daily_elapsed_sec: sec, daily_beat_percent: Number(beat) };
        if (Number(beat) > (st.daily_best_beat_percent || 0)) patch.daily_best_beat_percent = Number(beat);
        _selPatch(patch);
    }
    function clear_daily_completion() {                                                              // :1576-1581
        _selPatch({ daily_completed_date: '', daily_elapsed_sec: 0, daily_beat_percent: 0, daily_best_beat_percent: 0 });
    }
    function get_dc_start_toast_pct(scene, idx) {                                                    // :3199-3201
        var k = scene + '_' + _trunc(idx);
        return _has(RT.dc_start_toast_pct, k) ? Number(RT.dc_start_toast_pct[k]) : -1.0;
    }
    function set_dc_start_toast_pct(scene, idx, pct) { RT.dc_start_toast_pct[scene + '_' + _trunc(idx)] = pct; }   // :3204-3206
    function clear_dc_start_toast_pct() { RT.dc_start_toast_pct = {}; }                             // :3209-3210
    function has_won_since_cold_start() { return RT.has_won_since_cold_start; }                     // :1052-1053

    // ------------------------------------------------------------------ phiên / ngày
    function _roll_day_if_needed() {                                                                 // :1591-1614
        var today = _todayStr();
        if (S.today_date === today) return;
        S.last_day_session_count = S.today_session_count;
        S.today_session_count = 0;
        S.today_played_count = 0;
        S.today_active_sec = 0;
        S.today_cat_found = 0;
        S.today_mark_placed = 0;
        S.today_tool_consumed = 0;
        S.today_revive_count = 0;
        S.game_barrage_daily_keys.length = 0;
        S.restored_today_count = 0;
        // _daily_auto_mark_enabled (:1605): auto mark daily không thuộc control — bỏ
        S.pending_rewards.length = 0;                       // clear() tại chỗ như gốc
        RT.dc_start_toast_pct = {};
        S.active_days += 1;
        var cut = _date_str_to_jdn(today) - 2;              // :1610-1613 (ngày < hôm nay - 2 ngày thì xoá)
        for (var k in S.recent_win_counts_by_day) {
            if (_has(S.recent_win_counts_by_day, k) && _date_str_to_jdn(k) < cut) delete S.recent_win_counts_by_day[k];
        }
        S.today_date = today;
    }
    function on_session_started() {                                                                  // :1619-1628
        _roll_day_if_needed();
        S.session_count += 1;
        S.today_session_count += 1;
        RT.session_played_count = 0;
        RT.session_consecutive_wins = 0;
        RT.session_reward_view_count = 0;
        RT.session_interstitial_count = 0;
        RT.session_game_count = 0;
        _save();
    }
    function record_cold_start_login() {                                                             // :1642-1649
        var today = _todayStr();
        if (S.last_login_date === '') RT.login_gap_days = 0;
        else RT.login_gap_days = Math.max(0, _date_str_to_jdn(today) - _date_str_to_jdn(S.last_login_date));
        S.last_login_date = today;
        _save();
    }
    function get_login_gap_days() { return RT.login_gap_days; }                                     // :1652-1653
    function get_session_count() { return S.session_count; }                                        // :1631-1632
    function get_today_session_count() { _roll_day_if_needed(); return S.today_session_count; }     // :1927-1929
    function get_last_day_session_count() { _roll_day_if_needed(); return S.last_day_session_count; }   // :1932-1934
    function get_active_days() { _roll_day_if_needed(); return S.active_days; }                     // :1636-1638
    function get_session_played_count() { return RT.session_played_count; }                         // :1678-1679
    function get_today_played_count() { _roll_day_if_needed(); return S.today_played_count; }       // :1682-1684
    function get_today_win_count() {                                                                 // :1689-1691
        _roll_day_if_needed();
        var t = _todayStr();
        return _has(S.recent_win_counts_by_day, t) ? S.recent_win_counts_by_day[t] : 0;
    }
    function _inc_today_win_count() {                                                                // :4678-4680
        var t = _todayStr();
        S.recent_win_counts_by_day[t] = (_has(S.recent_win_counts_by_day, t) ? S.recent_win_counts_by_day[t] : 0) + 1;
    }
    function get_recent_3day_win_count() {                                                           // :2118-2123
        _roll_day_if_needed();
        var total = 0;
        for (var k in S.recent_win_counts_by_day) if (_has(S.recent_win_counts_by_day, k)) total += S.recent_win_counts_by_day[k];
        return total;
    }
    function get_today_tool_consumed() { _roll_day_if_needed(); return S.today_tool_consumed; }     // :1694-1696
    function inc_today_tool_consumed() { _roll_day_if_needed(); S.today_tool_consumed += 1; _save(); }   // :1700-1703
    function get_today_revive_count() { _roll_day_if_needed(); return S.today_revive_count; }       // :1706-1708
    function inc_today_revive_count() { _roll_day_if_needed(); S.today_revive_count += 1; _save(); }     // :1712-1715
    function get_today_active_sec() { _roll_day_if_needed(); return S.today_active_sec; }           // :1730-1732
    function add_today_active_sec(delta) {                                                           // :1736-1742
        delta = _trunc(delta);
        if (delta <= 0) return;
        _roll_day_if_needed();
        S.today_active_sec += delta;
        S.total_active_sec += delta;
        _save();
    }
    function get_total_active_sec() { return S.total_active_sec; }                                  // :1836-1837
    function get_today_cat_found() { _roll_day_if_needed(); return S.today_cat_found; }             // :1745-1747
    function get_today_mark_placed() { _roll_day_if_needed(); return S.today_mark_placed; }         // :1750-1752
    function _roll_group_if_needed(group) {                                                          // :1822-1832
        if (S.today_win_stats_group === group) return;
        S.today_cat_found = 0;
        S.today_mark_placed = 0;
        S.today_win_stats_group = group;
    }
    function add_today_win_stats(catDelta, markDelta, group) {                                       // :1783-1796
        _roll_day_if_needed();
        _roll_group_if_needed(_trunc(group));
        var catBefore = S.today_cat_found, markBefore = S.today_mark_placed;
        S.today_cat_found += Math.max(_trunc(catDelta), 0);
        S.today_mark_placed += Math.max(_trunc(markDelta), 0);
        _save();
        return { cat_before: catBefore, cat_after: S.today_cat_found, mark_before: markBefore, mark_after: S.today_mark_placed };
    }
    function get_game_barrage_daily_keys() { _roll_day_if_needed(); return S.game_barrage_daily_keys.slice(); }   // :1755-1757
    function mark_game_barrage_daily_key(key) {                                                      // :1760-1765
        _roll_day_if_needed();
        if (!key || S.game_barrage_daily_keys.indexOf(key) >= 0) return;
        S.game_barrage_daily_keys.push(String(key));
        _save();
    }
    function get_session_consecutive_wins() { return RT.session_consecutive_wins; }                 // :1140-1141
    function get_session_reward_view_count() { return RT.session_reward_view_count; }               // :1144-1145
    function increment_session_reward_view_count() { RT.session_reward_view_count += 1; }           // :1149-1150
    function reset_session_reward_view_count() { RT.session_reward_view_count = 0; }                // :1154-1155
    function set_session_reward_view_count(v) { RT.session_reward_view_count = Math.max(0, _trunc(v)); }   // :1158-1159
    function get_session_interstitial_count() { return RT.session_interstitial_count; }             // :1162-1163
    function increment_session_interstitial_count() { RT.session_interstitial_count += 1; }         // :1167-1168
    function set_session_interstitial_count(v) { RT.session_interstitial_count = Math.max(0, _trunc(v)); }   // :1171-1172
    function get_session_game_count() { return RT.session_game_count; }                             // :1175-1176
    function increment_session_game_count() { RT.session_game_count += 1; }                         // :1180-1181
    function set_session_game_count(v) { RT.session_game_count = Math.max(0, _trunc(v)); }          // :1184-1185

    // ------------------------------------------------------------------ mở app
    function is_first_session() { return RT.first_session_runtime; }                               // :2261-2262
    function mark_first_session_done() { RT.first_session_runtime = false; }                        // :2266-2269
    function consume_first_session_persist() {                                                       // :2279-2283
        if (!S.is_first_session) return;
        S.is_first_session = false;
        _save();
    }
    function get_first_open_time_ms() { return S.first_open_time_ms; }                              // :1377-1378
    function ensure_first_open_time(sdkMs) {                                                         // :1384-1391
        if (S.first_open_time_ms > 0) return;
        S.first_open_time_ms = sdkMs > 0 ? _trunc(sdkMs) : Math.floor(_now());
        _save();
    }
    function get_install_version() { return S.install_version; }                                    // :3272-3273
    function ensure_install_version(v) {                                                             // :3277-3283
        if (S.install_version !== '') return;
        if (!v) return;
        S.install_version = String(v);
        _save();
    }
    function resolve_version_upgrade(cur) {                                                          // :3293-3310
        if (!cur) { _log('MDState.resolve_version_upgrade: cur rỗng, bỏ qua'); return; }
        var pre = S.game_version_pre;
        if ((pre === '' || _compare_version_str(pre, VERSION_1_14_0) < 0) && _compare_version_str(cur, VERSION_1_14_0) >= 0) {
            S.music_user_modified = false;
        }
        if (_compare_version_str(cur, S.game_version_pre) > 0) S.game_version_pre = String(cur);
        _save();
    }
    function get_game_version_pre() { return S.game_version_pre; }                                 // :3313-3314
    function try_consume_direct_open_gate() {                                                        // :1070-1074
        if (RT.direct_open_evaluated) return false;
        RT.direct_open_evaluated = true;
        return true;
    }
    function mark_startup_permission_prompt_shown() { RT.startup_permission_prompt_shown = true; }  // :1058-1059
    function has_startup_permission_prompt_shown() { return RT.startup_permission_prompt_shown; }   // :1062-1063
    function get_last_splash_date() { return S.last_splash_date; }                                  // :2246-2247
    function set_last_splash_date(v) { S.last_splash_date = String(v); _save(); }                   // :2249-2251
    function get_apply_locale() { return S.apply_locale; }                                          // :2254-2255
    function set_apply_locale(v) { S.apply_locale = String(v); _save(); }                           // :2257-2259
    function is_loading_page_test_force_longest_quote() { return S.loading_page_test_force_longest_quote; }   // :1328-1329
    function consume_loading_page_test_force_longest_quote() {                                       // :1333-1338
        if (!S.loading_page_test_force_longest_quote) return false;
        S.loading_page_test_force_longest_quote = false;
        _save();
        return true;
    }
    function clear_loading_page_test_force_longest_quote() {                                         // :1342-1346
        if (!S.loading_page_test_force_longest_quote) return;
        S.loading_page_test_force_longest_quote = false;
        _save();
    }

    // ------------------------------------------------------------------ cài đặt
    function _emit_switch_toggle(name, on, src) {                                                    // :2367-2373
        if (typeof MDBus === 'undefined' || !MDBus || !MDBus.emit_event) return;
        var payload = { name: name, on: on };
        if (src !== '') payload.src = src;
        MDBus.emit_event(MDBus.EventName.SETTING_TOGGLE, payload);
    }
    function is_music_on() { return S.music_on; }                                                   // :2298-2299
    function set_music_on(v) {                                                                       // :2301-2307
        v = !!v;
        var changed = S.music_on !== v;
        S.music_on = v;
        S.music_user_modified = true;
        _save();
        if (changed) _emit_switch_toggle('music', v, '');
    }
    function apply_music_switch(defaultOn) {                                                         // :2313-2322
        defaultOn = !!defaultOn;
        if (S.music_user_modified) return;
        if (S.music_on === defaultOn) return;
        S.music_on = defaultOn;
        _save();
        _emit_switch_toggle('music', defaultOn, 'ab_default');
    }
    function is_music_user_modified() { return S.music_user_modified; }                             // :1283-1284
    function is_sound_on() { return S.sound_on; }                                                   // :2324-2325
    function set_sound_on(v) {                                                                       // :2327-2332
        v = !!v;
        var changed = S.sound_on !== v;
        S.sound_on = v;
        _save();
        if (changed) _emit_switch_toggle('sound', v, '');
    }
    function is_vibration_on() { return S.vibration_on; }                                           // :2334-2335
    function set_vibration_on(v) {                                                                   // :2337-2340
        S.vibration_on = !!v;
        _haptic(S.vibration_on);
        _save();
    }
    function is_people_on() { return S.people_on; }                                                 // :2342-2343
    function set_people_on(v) {                                                                      // :2345-2350
        v = !!v;
        var changed = S.people_on !== v;
        S.people_on = v;
        _save();
        if (changed) _emit_switch_toggle('people', v, '');
    }
    function is_pattern_mode_on() { return false; }   // :1242-1243 — PANDOKU lõi (anh 01/11): bỏ chế độ hoa văn
    function set_pattern_mode_on(v) { S.pattern_mode_on = !!v; _save(); }                           // :1245-1249
    function is_pattern_entry_dot_dismissed() { return S.pattern_entry_dot_dismissed; }             // :1252-1253
    function mark_pattern_entry_dot_dismissed() {                                                    // :1255-1259
        if (S.pattern_entry_dot_dismissed) return;
        S.pattern_entry_dot_dismissed = true;
        _save();
    }
    function is_music_entry_dot_dismissed() { return S.music_entry_dot_dismissed; }                 // :1262-1263
    function mark_music_entry_dot_dismissed() {                                                      // :1265-1269
        if (S.music_entry_dot_dismissed) return;
        S.music_entry_dot_dismissed = true;
        _save();
    }
    function is_pattern_switch_dot_dismissed() { return S.pattern_switch_dot_dismissed; }           // :1272-1273
    function mark_pattern_switch_dot_dismissed() {                                                   // :1275-1279
        if (S.pattern_switch_dot_dismissed) return;
        S.pattern_switch_dot_dismissed = true;
        _save();
    }

    // ------------------------------------------------------------------ trang thắng / thua / quảng cáo
    function is_tutorial_done() { return S.tutorial_done; }                                         // :1014-1015
    function set_tutorial_done(v) { S.tutorial_done = !!v; _save(); }                               // :1017-1019
    function has_shown_rate_us() { return S.has_shown_rate_us; }                                    // :1021-1022
    function mark_rate_us_shown() { if (S.has_shown_rate_us) return; S.has_shown_rate_us = true; _save(); }     // :1188-1192
    function reset_rate_us_shown() { if (!S.has_shown_rate_us) return; S.has_shown_rate_us = false; _save(); }  // :1195-1199
    function has_shown_warn_life() { return S.warn_life_shown; }                                    // :1201-1202
    function mark_warn_life_shown() { if (S.warn_life_shown) return; S.warn_life_shown = true; _save(); }      // :1205-1209
    function has_countdown_shown_for_level(lv) {                                                     // :1037-1040 (khoá int -> chuỗi JSON)
        if (lv <= 0) return false;
        return !!S.countdown_shown_levels[String(_trunc(lv))];
    }
    function mark_countdown_shown_for_level(lv) {                                                    // :1043-1049
        if (lv <= 0) return;
        var k = String(_trunc(lv));
        if (S.countdown_shown_levels[k]) return;
        S.countdown_shown_levels[k] = true;
        _save();
    }
    function is_interstitial_unlocked() { return S.interstitial_unlocked; }                         // :1221-1222
    function mark_interstitial_unlocked() { if (S.interstitial_unlocked) return; S.interstitial_unlocked = true; _save(); }   // :1225-1229
    function is_banner_unlocked() { return S.banner_unlocked; }                                     // :1231-1232
    function mark_banner_unlocked() { if (S.banner_unlocked) return; S.banner_unlocked = true; _save(); }      // :1235-1239
    function get_last_win_beat_percent() { return S.last_win_beat_percent; }                        // :3257-3258
    function set_last_win_beat_percent(p) { S.last_win_beat_percent = Number(p); _save(); }         // :3260-3262
    function get_fail_text_revive_x(lv) {                                                            // :3245-3246
        var k = String(_trunc(lv));
        return _has(RT.fail_text_revive_x, k) ? Number(RT.fail_text_revive_x[k]) : -1.0;
    }
    function set_fail_text_revive_x(lv, x) { RT.fail_text_revive_x[String(_trunc(lv))] = x; }      // :3248-3249
    function clear_fail_text_revive_x(lv) {                                                          // :3251-3255
        if (lv === undefined || lv === null || lv < 0) RT.fail_text_revive_x = {};
        else delete RT.fail_text_revive_x[String(_trunc(lv))];
    }

    // ------------------------------------------------------------------ quà
    function has_pending_rewards() { return S.pending_rewards.length > 0; }                         // :1856-1857
    function get_pending_rewards() { return S.pending_rewards; }                                    // :1860-1861 (mảng gốc như bản gốc)
    function add_pending_reward(r) { S.pending_rewards.push(r); _save(); }                          // :1865-1867
    function pop_all_pending_rewards() {                                                             // :1870-1874
        var out = S.pending_rewards.slice();
        S.pending_rewards.length = 0;
        _save();
        return out;
    }
    function record_normal_reward(ts) {                                                              // :1878-1886 (giây unix)
        ts = _trunc(ts);
        S.reward_history_ts.push(ts);
        var cut = ts - REWARD_HISTORY_RETAIN_SEC, fresh = [], i;
        for (i = 0; i < S.reward_history_ts.length; i++) {
            if (_trunc(S.reward_history_ts[i]) >= cut) fresh.push(_trunc(S.reward_history_ts[i]));
        }
        S.reward_history_ts = fresh;
        _save();
    }
    function _count_recent_normal_rewards(nowTs) {                                                   // :1889-1895
        var cut = nowTs - RESTORE_NORMAL_LOOKBACK_SEC, hits = 0;
        for (var i = 0; i < S.reward_history_ts.length; i++) if (_trunc(S.reward_history_ts[i]) >= cut) hits++;
        return hits;
    }
    function get_restore_remaining_today(nowTs) {                                                    // :1901-1906
        _roll_day_if_needed();
        if (_count_recent_normal_rewards(_trunc(nowTs)) < RESTORE_MIN_NORMAL_REWARDS_3D) return 0;
        return Math.max(0, RESTORE_DAILY_MAX - S.restored_today_count);
    }
    function get_restored_today_count() { _roll_day_if_needed(); return S.restored_today_count; }   // :1909-1911
    function add_restored_today_count(n) { _roll_day_if_needed(); S.restored_today_count += _trunc(n); _save(); }   // :1914-1917
    function remove_pending_rewards(entries) {                                                       // :1921-1924 (Array.erase: phần tử bằng đầu tiên)
        entries = entries || [];
        for (var i = 0; i < entries.length; i++) {
            for (var j = 0; j < S.pending_rewards.length; j++) {
                if (_deepEq(S.pending_rewards[j], entries[i])) { S.pending_rewards.splice(j, 1); break; }
            }
        }
        _save();
    }
    function get_in_flight_awards() { return S.in_flight_awards.slice(); }                          // :2190-2191 (duplicate nông)
    function add_in_flight_award(entry) { S.in_flight_awards.push(entry); _save(); }                // :2194-2196
    function _uidOf(e) { return e && _has(e, 'uid') ? _trunc(e.uid) : -1; }
    function remove_in_flight_award(uid) {                                                           // :2199-2204
        for (var i = S.in_flight_awards.length - 1; i >= 0; i--) {
            if (_uidOf(S.in_flight_awards[i]) === uid) {
                S.in_flight_awards.splice(i, 1);
                _save();
                return;
            }
        }
    }
    function find_in_flight_award(uid) {                                                             // :2207-2211
        for (var i = 0; i < S.in_flight_awards.length; i++) if (_uidOf(S.in_flight_awards[i]) === uid) return S.in_flight_awards[i];
        return {};
    }

    // ------------------------------------------------------------------ biến thể toast đầu ván (:873-878, :3162-3198)
    // Chỉ trong bộ nhớ (không ghi save): cùng màn chơi lại thì giữ câu + % đã bốc; mở app là bốc lại.
    var _stvIdx = {}, _stvPct = {};
    function get_start_toast_variant_idx(level, group, kind_h) {
        var v = (_stvIdx[level] || {})[_trunc(group) + '_' + kind_h];
        return v === undefined ? -1 : _trunc(v);
    }
    function set_start_toast_variant_idx(level, group, kind_h, idx) {
        var b = _stvIdx[level] || {};
        b[_trunc(group) + '_' + kind_h] = idx;
        _stvIdx[level] = b;
    }
    function get_start_toast_variant_pct(level, group, kind_h, idx) {
        var v = (_stvPct[level] || {})[_trunc(group) + '_' + kind_h + '_' + _trunc(idx)];
        return v === undefined ? -1.0 : Number(v);
    }
    function set_start_toast_variant_pct(level, group, kind_h, idx, pct) {
        var b = _stvPct[level] || {};
        b[_trunc(group) + '_' + kind_h + '_' + _trunc(idx)] = pct;
        _stvPct[level] = b;
    }
    function clear_start_toast_variant_state(level) {
        if (level === undefined || level < 0) { _stvIdx = {}; _stvPct = {}; return; }
        delete _stvIdx[level];
        delete _stvPct[level];
    }

    // ------------------------------------------------------------------ thống kê ván của Tracker (:1473-1516)
    function get_persisted_game_id(t) { return t === 'daily' ? R.daily_id : R.main_id; }            // :1473-1476
    function set_persisted_game_id(t, v) {                                                           // :1479-1484
        if (t === 'daily') R.daily_id = String(v); else R.main_id = String(v);
        _saveRound();
    }
    function get_game_round_stats(t) { return _clone(R[_roundKey(t)]); }                            // :1497-1500
    function persist_game_round_stats(t, stats) { R[_roundKey(t)] = _clone(stats || {}); _saveRound(); }   // :1503-1508
    function reset_game_round_stats(t) {                                                             // :1511-1516
        var k = _roundKey(t);
        if (_isEmpty(R[k])) return;
        R[k] = {};
        _saveRound();
    }

    // ------------------------------------------------------------------ ELO (chỉ chiến lược ELO ghi — control không)
    function get_elo_fish_consumed() { return S.elo_fish_consumed; }                                // :2023-2024
    function inc_elo_fish_consumed() { S.elo_fish_consumed += 1; _save(); }                         // :2026-2028

    // ------------------------------------------------------------------ AB đã lưu (đóng băng ở MDAB)
    function get_saved_ab_group(key) {                                                               // :1288-1289
        var c = typeof MDAB !== 'undefined' && MDAB && MDAB.find_config ? MDAB.find_config(key) : null;
        return c && c.get_prev_saved_group ? c.get_prev_saved_group() : -1;
    }

    function _noop() {}
    var API = {
        APP_VERSION: APP_VERSION, TOOL_COUNT_MAX: TOOL_COUNT_MAX, RECENT_PUZZLES_LIMIT: RECENT_PUZZLES_LIMIT,
        ENDGAME_SNAPSHOT_VERSION: ENDGAME_SNAPSHOT_VERSION, KEYS: KEYS, ToolKind: ToolKind, LevelKind: LevelKind,
        coords_visible: false,                                                    // :779 (board_view.gd:275 đọc; chỉ cheat bật)
        // vòng đời
        load: load, flush: flush, reset_all: reset_all, setNow: setNow, setStorage: setStorage, next_uid: next_uid,
        setLazyWrites: setLazyWrites, flushLazy: flushLazy, tickLazy: tickLazy,
        isLoaded: function () { return _loaded; },
        // signal
        on: on, once: once, off: off, has: has, emit: emit,
        all_data_reset: _signal('all_data_reset'), tool_count_changed: _signal('tool_count_changed'),
        level_settled: _signal('level_settled'), cloud_progress_restored: _signal('cloud_progress_restored'),
        elo_rating_committed: _signal('elo_rating_committed'),
        // tiến độ (MDSelect)
        get_current_level: get_current_level, set_current_level: set_current_level,
        get_current_strategy: get_current_strategy, set_current_strategy: set_current_strategy,
        get_consecutive_clean_wins: get_consecutive_clean_wins, was_last_level_clean_win: was_last_level_clean_win,
        get_retry_puzzle: get_retry_puzzle, set_retry_puzzle: set_retry_puzzle, clear_retry_puzzle: clear_retry_puzzle,
        get_pre_cat_fail_count: get_pre_cat_fail_count, mark_pre_cat_revived: mark_pre_cat_revived,
        consume_pre_cat_pending: consume_pre_cat_pending, get_pre_cat_lock: get_pre_cat_lock, set_pre_cat_lock: set_pre_cat_lock,
        is_pre_cat_fx_played: is_pre_cat_fx_played, mark_pre_cat_fx_played: mark_pre_cat_fx_played,
        // cờ màn
        mark_current_level_dirty: mark_current_level_dirty, clear_current_level_dirty: clear_current_level_dirty,
        mark_dda_tool_or_revive_used: mark_dda_tool_or_revive_used, is_dda_tool_or_revive_used: is_dda_tool_or_revive_used,
        mark_dda_revive_used: mark_dda_revive_used, is_g4_pressure_level: is_g4_pressure_level, is_debug_mode: is_debug_mode,
        // kết màn
        on_level_won: on_level_won, on_level_failed: on_level_failed, on_game_finished: on_game_finished,
        apply_select_result: apply_select_result, restart_level: restart_level, LevelOps: LevelOps,
        // cá vàng
        get_golden_fish_streak_count: get_golden_fish_streak_count, get_golden_fish_pending: get_golden_fish_pending,
        get_golden_fish_insert_delivered: get_golden_fish_insert_delivered, on_golden_fish_settled: on_golden_fish_settled,
        on_golden_fish_skipped: on_golden_fish_skipped, clear_golden_fish_state: clear_golden_fish_state,
        clear_onefish_retry_puzzle_on_pick_switch: clear_onefish_retry_puzzle_on_pick_switch,
        has_golden_fish_tutorial_shown: has_golden_fish_tutorial_shown, mark_golden_fish_tutorial_shown: mark_golden_fish_tutorial_shown,
        has_wrong_cat_current_level: has_wrong_cat_current_level, inc_current_wrong_cat_num: inc_current_wrong_cat_num,
        has_insert_golden_fish_wrong_cat: has_insert_golden_fish_wrong_cat,
        inc_insert_golden_fish_wrong_cat_num: inc_insert_golden_fish_wrong_cat_num,
        // endgame
        get_endgame_snapshot: get_endgame_snapshot, set_endgame_snapshot: set_endgame_snapshot,
        clear_endgame_snapshot: clear_endgame_snapshot, clear_golden_fish_endgame_snapshot: clear_golden_fish_endgame_snapshot,
        is_stale_endgame_discarded: is_stale_endgame_discarded, mark_stale_endgame_discarded: mark_stale_endgame_discarded,
        // đạo cụ
        get_tool_count: get_tool_count, set_tool_count: set_tool_count, exchange_tool_all: exchange_tool_all,
        has_used_tool: has_used_tool,
        // daily
        get_daily_completed_date: get_daily_completed_date, get_daily_started_date: get_daily_started_date,
        set_daily_started_date: set_daily_started_date, get_max_daily_date: get_max_daily_date,
        advance_max_daily_date: advance_max_daily_date, get_daily_elapsed_sec: get_daily_elapsed_sec,
        get_daily_beat_percent: get_daily_beat_percent, get_daily_best_beat_percent: get_daily_best_beat_percent,
        mark_daily_completed: mark_daily_completed, clear_daily_completion: clear_daily_completion,
        get_dc_start_toast_pct: get_dc_start_toast_pct, set_dc_start_toast_pct: set_dc_start_toast_pct,
        clear_dc_start_toast_pct: clear_dc_start_toast_pct, has_won_since_cold_start: has_won_since_cold_start,
        // phiên / ngày
        on_session_started: on_session_started, record_cold_start_login: record_cold_start_login,
        get_login_gap_days: get_login_gap_days, get_session_count: get_session_count,
        get_today_session_count: get_today_session_count, get_last_day_session_count: get_last_day_session_count,
        get_active_days: get_active_days, get_session_played_count: get_session_played_count,
        get_today_played_count: get_today_played_count, get_today_win_count: get_today_win_count,
        get_recent_3day_win_count: get_recent_3day_win_count, get_today_tool_consumed: get_today_tool_consumed,
        inc_today_tool_consumed: inc_today_tool_consumed, get_today_revive_count: get_today_revive_count,
        inc_today_revive_count: inc_today_revive_count, get_today_active_sec: get_today_active_sec,
        add_today_active_sec: add_today_active_sec, get_total_active_sec: get_total_active_sec,
        get_today_cat_found: get_today_cat_found, get_today_mark_placed: get_today_mark_placed,
        add_today_win_stats: add_today_win_stats, get_game_barrage_daily_keys: get_game_barrage_daily_keys,
        mark_game_barrage_daily_key: mark_game_barrage_daily_key, get_session_consecutive_wins: get_session_consecutive_wins,
        get_session_reward_view_count: get_session_reward_view_count,
        increment_session_reward_view_count: increment_session_reward_view_count,
        reset_session_reward_view_count: reset_session_reward_view_count,
        set_session_reward_view_count: set_session_reward_view_count,
        get_session_interstitial_count: get_session_interstitial_count,
        increment_session_interstitial_count: increment_session_interstitial_count,
        set_session_interstitial_count: set_session_interstitial_count,
        get_session_game_count: get_session_game_count, increment_session_game_count: increment_session_game_count,
        set_session_game_count: set_session_game_count,
        // mở app
        is_first_session: is_first_session, mark_first_session_done: mark_first_session_done,
        consume_first_session_persist: consume_first_session_persist, get_first_open_time_ms: get_first_open_time_ms,
        ensure_first_open_time: ensure_first_open_time, get_install_version: get_install_version,
        ensure_install_version: ensure_install_version, resolve_version_upgrade: resolve_version_upgrade,
        get_game_version_pre: get_game_version_pre, try_consume_direct_open_gate: try_consume_direct_open_gate,
        mark_startup_permission_prompt_shown: mark_startup_permission_prompt_shown,
        has_startup_permission_prompt_shown: has_startup_permission_prompt_shown,
        get_last_splash_date: get_last_splash_date, set_last_splash_date: set_last_splash_date,
        get_apply_locale: get_apply_locale, set_apply_locale: set_apply_locale,
        is_loading_page_test_force_longest_quote: is_loading_page_test_force_longest_quote,
        consume_loading_page_test_force_longest_quote: consume_loading_page_test_force_longest_quote,
        clear_loading_page_test_force_longest_quote: clear_loading_page_test_force_longest_quote,
        // cài đặt
        is_music_on: is_music_on, set_music_on: set_music_on, apply_music_switch: apply_music_switch,
        is_music_user_modified: is_music_user_modified, is_sound_on: is_sound_on, set_sound_on: set_sound_on,
        is_vibration_on: is_vibration_on, set_vibration_on: set_vibration_on, is_people_on: is_people_on,
        set_people_on: set_people_on, is_pattern_mode_on: is_pattern_mode_on, set_pattern_mode_on: set_pattern_mode_on,
        is_pattern_entry_dot_dismissed: is_pattern_entry_dot_dismissed,
        mark_pattern_entry_dot_dismissed: mark_pattern_entry_dot_dismissed,
        is_music_entry_dot_dismissed: is_music_entry_dot_dismissed, mark_music_entry_dot_dismissed: mark_music_entry_dot_dismissed,
        is_pattern_switch_dot_dismissed: is_pattern_switch_dot_dismissed,
        mark_pattern_switch_dot_dismissed: mark_pattern_switch_dot_dismissed,
        // trang thắng / thua / quảng cáo
        is_tutorial_done: is_tutorial_done, set_tutorial_done: set_tutorial_done, has_shown_rate_us: has_shown_rate_us,
        mark_rate_us_shown: mark_rate_us_shown, reset_rate_us_shown: reset_rate_us_shown,
        has_shown_warn_life: has_shown_warn_life, mark_warn_life_shown: mark_warn_life_shown,
        has_countdown_shown_for_level: has_countdown_shown_for_level, mark_countdown_shown_for_level: mark_countdown_shown_for_level,
        is_interstitial_unlocked: is_interstitial_unlocked, mark_interstitial_unlocked: mark_interstitial_unlocked,
        is_banner_unlocked: is_banner_unlocked, mark_banner_unlocked: mark_banner_unlocked,
        get_last_win_beat_percent: get_last_win_beat_percent, set_last_win_beat_percent: set_last_win_beat_percent,
        get_fail_text_revive_x: get_fail_text_revive_x, set_fail_text_revive_x: set_fail_text_revive_x,
        clear_fail_text_revive_x: clear_fail_text_revive_x,
        // quà
        has_pending_rewards: has_pending_rewards, get_pending_rewards: get_pending_rewards, add_pending_reward: add_pending_reward,
        pop_all_pending_rewards: pop_all_pending_rewards, remove_pending_rewards: remove_pending_rewards,
        record_normal_reward: record_normal_reward, get_restore_remaining_today: get_restore_remaining_today,
        get_restored_today_count: get_restored_today_count, add_restored_today_count: add_restored_today_count,
        get_in_flight_awards: get_in_flight_awards, add_in_flight_award: add_in_flight_award,
        remove_in_flight_award: remove_in_flight_award, find_in_flight_award: find_in_flight_award,
        // ELO
        get_elo_fish_consumed: get_elo_fish_consumed, inc_elo_fish_consumed: inc_elo_fish_consumed,
        get_elo_rating: function (rank) { return 0.0; },                         // :1962-1967
        get_elo_games: function (rank) { return 0; },                            // :1970-1975
        get_elo_band: function (rank) { return 0; },                             // :1978-1983
        is_elo_initialized: function (rank) { return false; },                   // :1945-1950
        get_elo_active_rank: function () { return 0; },                          // :2008-2009
        get_elo_active_puzzle_rating: function () { return 0.0; },               // :2012-2013
        // trung tính: thống kê Tracker (:1462-1528), push (:2079-2114), ATT (:1211-1219), nhóm AB đã lưu (:1288-1316)
        inc_game_total_stat: _noop, get_game_total_stat: function () { return 0; }, reset_game_total_stats: _noop,
        get_game_round_stats: get_game_round_stats, persist_game_round_stats: persist_game_round_stats,
        reset_game_round_stats: reset_game_round_stats,
        get_persisted_game_id: get_persisted_game_id, set_persisted_game_id: set_persisted_game_id,
        get_start_toast_variant_idx: get_start_toast_variant_idx, set_start_toast_variant_idx: set_start_toast_variant_idx,
        get_start_toast_variant_pct: get_start_toast_variant_pct, set_start_toast_variant_pct: set_start_toast_variant_pct,
        clear_start_toast_variant_state: clear_start_toast_variant_state,
        get_push_ask_count: function () { return 0; }, inc_push_ask_count: _noop, mark_push_guide_triggered: _noop,
        get_push_guide_shown_count: function () { return 0; }, mark_push_guide_popup_shown: _noop,
        get_push_guide_popup_count: function () { return 0; },
        is_push_guide_cooldown_elapsed: function () { return false; },          // push bỏ -> không bao giờ tới hạn
        has_shown_att_guide: function () { return true; }, mark_att_guide_shown: _noop,   // ATT chỉ iOS
        get_saved_ab_group: get_saved_ab_group, set_saved_ab_group: _noop,
        get_saved_peek_ab_group: function () { return null; }, set_saved_peek_ab_group: _noop, erase_saved_peek_ab_group: _noop,
        // PANDOKU: lượt chơi lại màn đã qua (MDGamePage bật / tắt mỗi on_show, tắt ở on_hide)
        set_replay_active: set_replay_active, is_replay_active: is_replay_active,
        // nội bộ (callback qua biến toàn cục + test)
        _persist_sel: _persist_sel, _persist_hist: _persist_hist, _persist_rank: _persist_rank, _persist_streak: _persist_streak,
        _compare_version_str: _compare_version_str, _date_str_to_jdn: _date_str_to_jdn,
        _roll_day_if_needed: _roll_day_if_needed
    };
    // mọi hàm công khai (trừ vòng đời / signal / tiện ích) tự load lần đầu
    var NO_ENSURE = { load: 1, setNow: 1, setStorage: 1, next_uid: 1, isLoaded: 1, on: 1, once: 1, off: 1, has: 1, emit: 1,
        setLazyWrites: 1, flushLazy: 1, tickLazy: 1,
        _persist_sel: 1, _persist_hist: 1, _persist_rank: 1, _persist_streak: 1, _compare_version_str: 1, _date_str_to_jdn: 1 };
    function _guard(fn) { return function () { _ensure(); return fn.apply(null, arguments); }; }
    for (var _k in API) {
        if (_has(API, _k) && typeof API[_k] === 'function' && !_has(NO_ENSURE, _k)) API[_k] = _guard(API[_k]);
    }
    return API;
})();
