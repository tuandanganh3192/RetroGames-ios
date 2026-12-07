// FILE: src/jsGames/Meowdoku/MDRankChangePage.js
/**
 * MDRankChangePage — trang đổi hạng sau khi thắng màn (UI 'rank_activity_change_v2', scene rank_activity_change_page_v2),
 * port từ scripts/module/rank_activity/view/rank_activity_change_page_v2.gd (Meowdoku 1.19.1), gắn bằng
 * MDLayout.script('scripts/module/rank_activity/view/rank_activity_change_page_v2.gd'). Tên hàm / biến giữ như GDScript,
 * số dòng trong chú thích là của file gốc.
 *
 * Hợp đồng:
 *   MDUI.show('rank_activity_change_v2', {advance_places, lives, is_golden_fish, rank_like_result}) rồi
 *   MDUI.awaitHidden('rank_activity_change_v2', tiếp) — MDGamePage (game_page.gd:4016-4022); làm nóng sẵn qua
 *   MDUI.warmPool (game_page.gd:3996, launcher.gd:742). Tham số gốc khác: score_increment (mặc định
 *   MDRank.getLastWinIncrement()), suppress_settle_flight (peekaboo_flow.gd:231-236 — peekaboo_cat=1, chưa port),
 *   mock_infos (chỉ debug / cheat: không nối signal MDRank, lời khen luôn "climb").
 *   Trang không phát signal; nghe 'like_heart_pressed'(target_id) trên node Top3Podium (nối một lần ở on_create) và trên
 *   node mỗi rank_cell. Đóng: chạm Mask / nút TapToContinue (signal .tscn -> _on_tap_pressed) / back — khi hoạt cảnh còn
 *   chạy thì bỏ qua (leaderboard_anim=0: không tua nhanh).
 * Ô con của agent khác — gọi qua script gắn scene với tên gốc (MDRankCells.cellCall: thiếu script thì log một lần):
 *   rank_cell.gd (UIChildWindow, create_child('rank_cell')): apply_score_icon, set_show_chest, set_player, set_entry,
 *     set_online, set_like_display, show_static, play_intro, set_collection_visual, set_rank_number, set_score,
 *     set_effect_z, play_arrow, play_rise_idle, hide_arrow; coroutine nhận done cuối: play_count(done) (gốc không chờ),
 *     await_collection_finished(done), play_lift(done), play_drop(done); signal 'like_heart_pressed' trên node ô.
 *   avatar_cell.gd (UIChildWindow): apply_player_info(player_info).
 *   rank_bullet.gd (Control, MDLayout.instance('rank_bullet')): set_barrage(b), start_moving([x, y], end_x), stop_motion()
 *     (đạn tự free khi bay hết).
 * Ngoài: MDRank (setOnlineWindowSec / getOnlineWindowSec :485 :856 :873, getLastWinIncrement :510, getRankInfos :725
 *   :1670, getRankLikeDisplayStates :728, getRankForScore :738, consumeProgressEncouragement :546, togglePlayerSelfLike /
 *   togglePlayerLike :965-967, SELF_LIKE_TARGET_ID :910, getRemainingSec :989, makeBarrageSchedule :630), MDHomeCells
 *   (rankBus 'ranking_changed' :508, clock 'second_tick' :509), MDRankCells (Top3Podium qua sobj, RankOnlineHelper :485
 *   :874, ScrollBox = scroll_vertical, ScrollDragHelper.attach :2655), MDAB (rank_like_func.is_like_enabled :727,
 *   leaderboard_collection_levelwin.is_settle_page_flight :406, podium_per_game.podium_rank_limit :1005,
 *   leaderboard_anim.is_fast_forward_enabled :2744), MDHaptic.play_at('RANK_CHANGE_DROP') :1247 :1304 :1428 :1525,
 *   MDSound.play('RANK_SCORE_COUNT') :2380, MDData (tr / fmt), MDTween, MDAnim, MDUI, MDLayout, MDInput.accept_event.
 * await -> callback (done cuối): _run_list_rise, _run_podium_promotion, _run_podium_swap_from_below,
 *   _run_podium_swap_from_below_no_drop, _run_podium_swap, _drop_podium_occupant, _run_flyout_rise, _run_rise,
 *   _roll_score, _await_abs; _run_flyout(ctx[, done]) (gốc không chờ). Không ai chờ (chuỗi MDUI.after bên trong):
 *   _play_win_anim, _start_barrage_sequence. Coroutine gốc return sớm = gọi done (người gọi chạy tiếp như GDScript);
 *   chờ signal không bao giờ tới (tween bị kill khi ẩn) = không gọi done (treo như gốc, đồng hồ 15 s cứu).
 * A/B nhóm control: rank_like_func=2 (tim + đạn chữ), leaderboard_anim=0 (không tua: _dismiss lúc đang chạy bỏ qua,
 *   không có _input), leaderboard_collection_levelwin=0 (_is_settle_flight_active() false: HeartBg ẩn, không bay cá từ
 *   tim, trễ chạy số 1,0 s), podium_per_game=2 (_reach_rank_limit() = max(3, 0) = 3), rank_state=1 (cửa sổ online
 *   180 s: danh sách xuống 20 px, nhãn bục top 415).
 * Không port: _fast_forward / _ff_run_podium_swap_change / _ff_drop_and_snap_mount / _swap_all_rows_to_final / _input
 *   (chỉ khi leaderboard_anim=1); bay cá kết toán g1 (_play_settle_collect_flight, _on_settle_fish_launch,
 *   _spawn_settle_flight_trail, _on_settle_trail_arrived, _free_settle_trail, _abort_settle_flight, _spawn_settle_burst,
 *   LifeSlot :525-535 — chỉ khi leaderboard_collection_levelwin=1, nhóm đó gặp thì log một lần và đi nhánh control);
 *   _ease_sine_in_out (:2197, không ai gọi); Tracker (track_btn_click :2747) bỏ.
 * Khác gốc: await process_frame = MDUI.after(0) + MDLayout.flush (hàng trong VBox đã xếp trước khi đọc position);
 *   get_viewport().size_changed không nối (khung nhìn cố định); meta _safe_bottom_baseline không bao giờ bị safe area dời
 *   (MDUI không có safe area); RankCellMask clip_children: MDLayout cắt bằng stencil ở alpha 0,5 (gốc nhân alpha mềm:
 *   dải mờ 7,5 % cuối danh sách thành mép cắt); get_process_delta_time() = dt _process ghi lại; trace [RankStuck] in bằng
 *   cc.log.
 * Sửa lỗi gốc:
 *   1. _final_top_infos nhánh dự phòng (:1676-1678) chèn mình vào _podium_old_infos có thể đã chứa mình (đổi chỗ trong
 *      top 3) -> bục hiện mình hai lần, mất một người: bỏ mình khỏi danh sách cũ trước khi chèn.
 *   2. on_show căn CellClip theo khung cuộn (:498) TRƯỚC khi _rebuild dời ListGroup xuống 20 px (:832, lần hiện đầu) ->
 *      khung cắt ô nổi lệch 20 px: căn lại sau _rebuild.
 *   3. _on_like_heart_pressed (:973-975) chỉ làm mới các hàng trong danh sách, ô nổi của mình (đang che hàng thật) giữ
 *      tim cũ tới hết hoạt cảnh: làm mới cả ô nổi.
 */
var MDRankChangePage = (function () {
    var RC = MDRankCells;
    var real = RC.real, live = RC.live, valid = RC.valid, sobjOf = RC.sobjOf, nodeOf = RC.nodeOf, cellCall = RC.cellCall;
    var ScrollBox = RC.ScrollBox, RankOnlineHelper = RC.RankOnlineHelper;

    // ------------------------------------------------------------------ tiện ích
    var _logged = {};
    function log(s) { cc.log('MDRankChangePage ' + s); }
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; cc.log(s); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    /** int() của GDScript: cắt về 0. */
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function clampi(v, a, b) { v = int(v); return v < a ? a : (v > b ? b : v); }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function tr(k) { return MDData.tr(k); }
    function isEmptyDict(o) {
        if (!o) return true;
        for (var k in o) if (o.hasOwnProperty(k)) return false;
        return true;
    }
    function noop() {}
    var _rand = Math.random;
    var _t0 = Date.now();
    /** RankActivityManager (MDRank): thiếu hàm -> dv + log một lần. */
    function RANK(m, args, dv) {
        var g = typeof MDRank !== 'undefined' ? MDRank : null;
        if (!g || typeof g[m] !== 'function') { logOnce('MDRankChangePage: thieu MDRank.' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function selfLikeId() { return typeof MDRank !== 'undefined' && MDRank.SELF_LIKE_TARGET_ID ? MDRank.SELF_LIKE_TARGET_ID : '__rank_player_self__'; }
    /** ABTestManager.<cfg>.<m>(); thiếu MDAB -> dv (giá trị nhóm control). */
    function ab(cfg, m, dv) {
        try {
            var c = typeof MDAB !== 'undefined' && MDAB ? MDAB[cfg] : null;
            if (c && typeof c[m] === 'function') return c[m]();
        } catch (e) { log('ab ' + cfg + '.' + m + ': ' + e); }
        return dv;
    }
    function HC() { return typeof MDHomeCells !== 'undefined' ? MDHomeCells : null; }
    /** ClockTicker.second_tick */
    function clock() { var h = HC(); return h ? h.clock() : new MDUI.Emitter(); }
    /** Signal của RankActivityManager (ranking_changed ...). */
    function rankBus() { var h = HC(); return h ? h.rankBus() : new MDUI.Emitter(); }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }   // VibrateManager.play_at
    function sound(k) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(k); }
    function pad2(n) { n = int(n); return (n < 10 ? '0' : '') + n; }
    function formatHms(sec) {                                                   // :2680-2682
        if (typeof MDRankPages !== 'undefined' && MDRankPages.formatHms) return MDRankPages.formatHms(sec);
        sec = Math.max(0, int(sec));
        return pad2(sec / 3600) + ':' + pad2((sec % 3600) / 60) + ':' + pad2(sec % 60);
    }
    /** global_position (canvas Godot, y xuống) của node / ô. */
    function gpos(c) { var n = real(nodeOf(c)); return n ? MDLayout.globalPos(n) : [0, 0]; }
    function setGpos(c, g) { var n = real(nodeOf(c)); if (n) MDLayout.setGlobalPos(n, g); }
    /** cell.global_position.y = y */
    function setGposY(c, y) { var g = gpos(c); setGpos(c, [g[0], y]); }
    /** position.y của ô (con VBox: chỉ dời tới khi container xếp lại — như Godot). */
    function posY(c) { var n = nodeOf(c); return n ? n.gy : 0; }
    function setPosY(c, y) { var n = nodeOf(c); if (n) n.setProp('position:y', y); }
    function setZ(c, z) { var n = nodeOf(c); if (n) n.setProp('z_index', z); }
    /** Container.queue_sort(): xếp lại ở lần bố cục sau. */
    function queueSort(n) { n = real(n); if (n) { n._sortQ = true; MDLayout.markDirty(); } }
    /** await anim.animation_finished (mọi tên) — một lần. */
    function onceAnimFinished(an, fn) {
        var h = function () { an.off('animation_finished', h); fn(); };
        an.on('animation_finished', h);
    }
    /** Coroutine của ô (agent khác): gọi với done cuối; thiếu hàm -> log một lần + done ngay (gốc return tức thì). */
    function cellAwait(c, m, args, done) {
        var o = c ? (c.gName !== undefined || c.lazy ? sobjOf(c) : c) : null;
        if (o && typeof o[m] === 'function') { o[m].apply(o, (args || []).concat([done])); return; }
        logOnce('MDRankChangePage: o chua port ham ' + m);
        done();
    }

    // ------------------------------------------------------------------ hằng (:36-187, :1010-1012)
    var UI_NAME = 'rank_activity_change_v2';                                    // UiName.RANK_ACTIVITY_CHANGE_V2
    var RANK_CELL = 'rank_cell', AVATAR_CELL = 'avatar_cell', RANK_BULLET = 'rank_bullet';   // :36-38
    var COLLECTION_SCENE = 'rank_change_collection';                            // :41
    var COLLECT_FISH_ICON = 'assets/sprites/rank_activity/collect_fish.png';   // RankCell.collect_fish_texture() (rank_cell.gd:107, :549-550)
    var PODIUM_COUNT = 3;                                                       // :44
    var APPEAR3_START = 0.2, APPEAR3_INTERVAL = 0.0667, COUNT_START = 0.7333, SCORE_ROLL_DELAY = 1.0;   // :47-50
    var ARROW_HIDE_DELAY = 0.03, RISE_DOWN_SWAP_DELAY = 0.23, TAP_FADE_IN_DUR = 0.25;                  // :51-53
    var TAP_BOTTOM_GAP_MIN_H = 111.0, TAP_BOTTOM_GAP_MAX_H = 315.0, TAP_VIS_H_MIN = 1920.0, TAP_VIS_H_MAX = 2400.0;   // :63-66
    var SAFE_BOTTOM_BASELINE_META = '_md_safe_bottom_baseline';                // :71 set_meta(&"_safe_bottom_baseline")
    var LIST_PAD_TOP = 20.0, LIST_PAD_BOTTOM = 200.0;                           // :80, :84
    var PODIUM_DROP_DUR = 0.167, PODIUM_FLY_DUR = 0.4, PODIUM_SETTLE_DUR = 0.1, PODIUM_BOUNCE_DUR = 0.167;   // :93-96
    var PODIUM_OVERSHOOT = 50.0, PODIUM_AVATAR_DOWN_Y = 300.0;                  // :98, :101
    var PODIUM_SCALE_LOW = 0.9, PODIUM_SCALE_HIGH = 1.2, PODIUM_SCALE_DIP = 0.95, PODIUM_SCALE_END = 1.05;   // :104-107
    var PODIUM_SWEEP_DELAY = 0.1, PODIUM_OTHERS_SWAP_DELAY = 0.4;               // :109, :111
    var PODIUM_AVATAR_SCALE = 210.0 / 185.0;                                    // :114
    var PODIUM_TAG_TOP = 415.0, LIST_TOP_TAG_DELTA = 20.0;                      // :122, :133
    var C_COUNT_LEN = 1.6667, C_ROLL_DELAY = 1.0, C_LIFT_START = 1.7667, C_LIFT_DOWN = 1.9667, C_FLY_START = 2.0667;   // :142-146
    var C_SWEEP_AT = 2.2334, C_MID_AT = 2.3667, C_LAND_AT = 2.5, C_END_AT = 2.6667;                    // :147-150
    var CLOCK_SPAN = 3600.0, C_MID_ABOVE = 85.0, C_LIFT_SCALE = 0.85, C_SCALE_MID = 1.2, C_SCALE_LAND = 0.9;   // :153-158
    var C_BEZ_FLY_X = [0.389, 0.25, 1.0, 1.0], C_BEZ_FLY_Y = [0.0, 0.0, 0.667, 1.0];                   // :163-164
    var C_BEZ_DROP_Y = [0.75, 0.0, 1.0, 1.0], C_BEZ_SCALE_FLY = [0.6667, 0.0, 0.3333, 1.0];            // :166-167
    var C_BEZ_SCALE_MID = [0.75, 0.0, 1.0, 1.0], C_BEZ_SCALE_LAND = [0.0198, 0.0, 1.0, 1.0];           // :168-169
    var C_BEZ_LINEAR = [0.0, 0.0, 1.0, 1.0];                                    // :170
    var C_FLYER_Z = 4;                                                          // :175
    var C_COLLECTION_OFFSET = [292.5, 21.0], C_COLLECTION_SIZE = 40.0;          // :186-187
    var ANIM_WATCHDOG_SEC = 15.0, TRACE_MAX = 16, TRACE_TAG = '[RankStuck]';    // :422, :436-437
    var PODIUM_TEXT_KEYS = { 1: 'RANK_PODIUM_1ST', 2: 'RANK_PODIUM_2ND', 3: 'RANK_PODIUM_3RD' };       // :1010-1012
    var DLG_NAME = 'challenge_rank_dlg';                                        // Tracker.Dlg.CHALLENGE_RANK

    /** :2293-2307 — cubic-bezier CSS (x1, y1, x2, y2): chia đôi 20 lần tìm u theo x rồi trả y(u). */
    function bezier_ease(t, b) {
        var tc = clampf(t, 0.0, 1.0), lo = 0.0, hi = 1.0, u = tc;
        for (var i = 0; i < 20; i++) {
            u = (lo + hi) * 0.5;
            var inv = 1.0 - u;
            var bx = 3.0 * u * inv * inv * b[0] + 3.0 * u * u * inv * b[2] + u * u * u;
            if (bx < tc) lo = u; else hi = u;
        }
        var iv = 1.0 - u;
        return 3.0 * u * iv * iv * b[1] + 3.0 * u * u * iv * b[3] + u * u * u;
    }
    /** :2263-2270 — hàng cần đặt số cuối khi lên hạng trong danh sách: từ ô mình (mới) tới ô hạng cũ (kẹp cuối danh sách). */
    function final_refresh_indices_for_rise(row_count, player_slot, advance) {
        var refresh_indices = [];
        if (row_count <= 0 || player_slot < 0 || player_slot >= row_count || advance <= 0) return refresh_indices;
        var old_rank_slot = Math.min(row_count - 1, player_slot + advance);
        for (var row_index = player_slot; row_index <= old_rank_slot; row_index++) refresh_indices.push(row_index);
        return refresh_indices;
    }

    // ================================================================== trang
    var RankActivityChangePageV2 = MDUI.page({
        _init: function () {
            var self = this, P = this.node.P;
            // @export (:251-284) — .tscn đè: settle_hold_dur 0.05, flyout_rise_per_place 0.15, flyout_rise_min_dur 0.3
            this.rise_base_dur = num(P.rise_base_dur, 1.0);
            this.rise_per_place = num(P.rise_per_place, 0.05);
            this.rise_min_dur = num(P.rise_min_dur, 1.0);
            this.rise_max_dur = num(P.rise_max_dur, 3.0);
            this.domino_drop_ratio = num(P.domino_drop_ratio, 1.0);
            this.score_roll_dur = num(P.score_roll_dur, 0.6333);
            this.lift_hold_dur = num(P.lift_hold_dur, 0.3);
            this.settle_hold_dur = num(P.settle_hold_dur, 0.3);
            this.finish_hold_dur = num(P.finish_hold_dur, 0.5);
            this.arrow_fade_dur = num(P.arrow_fade_dur, 0.5);
            this.flyout_rise_per_place = num(P.flyout_rise_per_place, 0.25);
            this.flyout_rise_min_dur = num(P.flyout_rise_min_dur, 0.5);
            this.flyout_dist_px = num(P.flyout_dist_px, 936.0);
            this.flyout_handoff_at_px = num(P.flyout_handoff_at_px, 74.0);
            // biến (:238-361, :424-439)
            this._settle_lives = 0;
            this._is_golden_fish = false;
            this._suppress_settle_flight = false;
            this._settle_trails = [];
            this._barrage_bullets = [];
            this._barrage_generation = 0;
            this._list_cells = [];
            this._row_infos = [];
            this._like_states_by_target = {};
            this._podium_avatars = [null, null, null];
            this._my_rank_info = null;
            this._my_cell = null;
            this._my_row_cell = null;
            this._fake_active = false;
            this._win_increment = 0;
            this._advance = 0;
            this._show_encourage = false;
            this._anim_active = false;
            this._rise_tween = null;
            this._score_tween = null;
            this._ff_gen = 0;
            this._ff_done = false;
            this._ff_ready = false;
            this._rise_ctx = {};
            this._last_shown_rank = -1;
            this._was_unranked = false;
            this._my_on_podium = false;
            this._my_old_on_podium = false;
            this._podium_old_infos = [];
            this._list_top_baseline = NaN;
            this._my_new_rank = 0;
            this._my_old_rank = 0;
            this._flyout_start_y = 0.0;
            this._clock_tween = null;
            this._podium_tweens = [];
            this._c_fly_tween = null;
            this._c_flyer = null;
            this._c_collections = [null, null, null];
            this._anim_elapsed_sec = 0.0;
            this._watchdog_fired = false;
            this._trace = [];
            this._frame_dt = 0.0;                       // get_process_delta_time()
            this._frames = 0;                           // Engine.get_frames_drawn()
            this._sync_fake_cell_fn = function () { self._sync_fake_cell(); };
            this._anim_watchdog_tick_fn = function () { self._anim_watchdog_tick(); };
            this._align_barrage_lanes_fn = function () { self._align_barrage_lanes(); };
            this._on_like_heart_pressed_fn = function (id) { self._on_like_heart_pressed(id); };
            this._on_mask_input_fn = function (e) { self._on_mask_input(e); };
            this._on_ranking_changed_fn = function () { self._on_ranking_changed(); };
            this._update_countdown_fn = function () { self._update_countdown(); };
        },
        _ready: function () {                                                   // :190-222 @onready
            var n = this.node;
            this._list_group = n.find('Root/ListGroup');
            this._scroll = n.find('Root/ListGroup/RankCellMask/ScrollList');
            this._rank_margin = n.find('Root/ListGroup/RankCellMask/ScrollList/RankMargin');
            this._row_list = n.find('Root/ListGroup/RankCellMask/ScrollList/RankMargin/RowList');
            this._celebrate_layer = n.find('Root/PlayerCelebrate');
            this._celebrate_clip = n.find('Root/PlayerCelebrate/CellClip');
            this._podium = n.find('Root/PodiumArea/Top3Podium');               // node; script = _pod()
            this._podium_anim = n.find('Root/PodiumArea/Top3Podium/AnimationPlayer');
            this._countdown_label = n.find('Root/Countdown/CountdownText');
            this._progress_label = n.find('Root/EncourageTopBar/ProgressLabel');
            this._encourage_bar = n.find('Root/EncourageTopBar');
            this._encourage_anim = n.find('Root/EncourageTopBar/AnimationPlayer');
            this._mask = n.find('Mask');
            this._anim = n.find('AnimationPlayer');
            this._tap = n.find('Root/TapToContinue');
            this._bullets_area = n.find('Root/BulletsArea');
            this._heart_bg = n.find('Root/HeartBg');
            // HeartBg/LifeSlot1..3 (:220-222): chỉ nhánh bay cá g1 dùng — không port
        },
        /** Script top3_podium.gd của Top3Podium (MDRankCells). */
        _pod: function () { return sobjOf(this._podium); },
        /** get_process_delta_time(): Page._process gọi listener không kèm dt -> ghi dt khung này trước. */
        _process: function (dt) {
            this._frame_dt = dt;
            this._frames++;
            MDUI.Page.prototype._process.call(this, dt);
        },
        on_create: function () {                                                // :363-376
            this.add_update_listener(this._sync_fake_cell_fn);
            this.add_update_listener(this._anim_watchdog_tick_fn);
            var rm = real(this._rank_margin);
            if (rm) {
                rm.setProp('theme_override_constants/margin_top', int(LIST_PAD_TOP));
                rm.setProp('theme_override_constants/margin_bottom', int(LIST_PAD_BOTTOM));
            }
            // connect_managed trong on_create: lần ẩn đầu tiên đã gỡ (như gốc); _play_barrages tự gọi _align_barrage_lanes
            var ba = real(this._bullets_area);
            if (ba) this.connect_managed(ba, 'resized', this._align_barrage_lanes_fn);
            var pn = real(this._podium);
            if (pn) pn.on('like_heart_pressed', this._on_like_heart_pressed_fn);
            this._warm_first_cell();
            // Mask (modulate.a = 0 -> chỗ giữ lười, chưa nhận chạm): gốc nhận chạm ngay từ khung đầu -> dựng thật luôn
            real(this._mask);
        },
        /** :383-388 — dựng thử một rank_cell + set_collection_visual (làm nóng) rồi bỏ. */
        _warm_first_cell: function () {
            var w = MDLayout.instance(RANK_CELL, this.node);
            if (!w) return;
            cellCall(w, 'set_collection_visual');
            if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(w);
            w.free();
        },
        /** :400-406 — nhánh bay cá kết toán (g1) chưa port: nhóm 1 gặp thì log một lần và đi nhánh control. */
        _is_settle_flight_active: function () {
            if (this._suppress_settle_flight) return false;
            if (this._is_golden_fish) return false;
            if (ab('leaderboard_collection_levelwin', 'is_settle_page_flight', false)) {
                logOnce('MDRankChangePage: leaderboard_collection_levelwin=1 (bay ca trang ket toan) chua port -> nhanh control');
            }
            return false;
        },

        // ---------------------------------------------------------------- đồng hồ cứu hoạt cảnh kẹt (:422-478)
        _anim_watchdog_tick: function () {                                      // :444-452
            if (!this._anim_active) {
                this._anim_elapsed_sec = 0.0;
                this._watchdog_fired = false;
                return;
            }
            this._anim_elapsed_sec += this._frame_dt;
            if (this._anim_elapsed_sec > ANIM_WATCHDOG_SEC && !this._watchdog_fired) {
                this._watchdog_fired = true;
                this._force_finish_stuck_anim();
            }
        },
        _trace_add: function (what) {                                           // :457-461 (Time.get_ticks_msec: từ lúc nạp module)
            this._trace.push(((Date.now() - _t0) / 1000).toFixed(2) + 's f=' + this._frames + ' ' + what + ' | gen=' + this._ff_gen +
                ' active=' + this._anim_active);
            if (this._trace.length > TRACE_MAX) this._trace.splice(0, 1);
        },
        _force_finish_stuck_anim: function () {                                 // :466-478
            log('rank change v2: anim ' + ANIM_WATCHDOG_SEC.toFixed(0) + 's not finished, force finish (watchdog)');
            log(TRACE_TAG + ' anim ' + this._anim_elapsed_sec.toFixed(1) + 's not finished. ff_ready=' + this._ff_ready +
                ' ff_done=' + this._ff_done + ' rank ' + this._my_old_rank + '->' + this._my_new_rank + ' adv=' + this._advance +
                ' on_podium=' + this._my_on_podium + ' slots=' + (this._rise_ctx.slots !== undefined ? this._rise_ctx.slots : -1));
            for (var i = 0; i < this._trace.length; i++) log(TRACE_TAG + '  ' + (i + 1) + ') ' + this._trace[i]);
            this._ff_gen += 1;
            this._anim_active = false;
            this._finish_and_enable_scroll();
        },

        // ---------------------------------------------------------------- vòng đời
        on_show: function (params) {                                            // :482-553
            params = params || {};
            RANK('setOnlineWindowSec', [RankOnlineHelper.window_sec_from_ab()]);
            this._anim_elapsed_sec = 0.0;
            this._watchdog_fired = false;
            this._trace_add('on_show active=' + this._anim_active + ' ff_ready=' + this._ff_ready + ' ff_done=' + this._ff_done);
            var sc = real(this._scroll);
            if (sc) sc.setProp('mouse_filter', 2);                              // MOUSE_FILTER_IGNORE
            this._set_scroll_v(this._scroll_top_floor());
            this._align_celebrate_clip();
            this._fake_active = false;
            var mk = real(this._mask);
            if (mk) this.connect_managed(mk, 'gui_input', this._on_mask_input_fn);
            this._apply_tap_bottom_gap();
            // :503 get_viewport().size_changed -> _apply_tap_bottom_gap: khung nhìn cố định trong bản clone, không nối
            var mock_infos = params.mock_infos || [];
            this._win_increment = 0;
            if (!mock_infos.length) {
                this.connect_managed(rankBus(), 'ranking_changed', this._on_ranking_changed_fn);
                this.connect_managed(clock(), 'second_tick', this._update_countdown_fn);
                this._win_increment = int(RANK('getLastWinIncrement', [], 0));
            }
            if (params.score_increment !== undefined) this._win_increment = int(params.score_increment);
            this._advance = int(params.advance_places !== undefined ? params.advance_places : 0);
            this._settle_lives = int(params.lives || 0);
            this._is_golden_fish = !!params.is_golden_fish;
            this._suppress_settle_flight = !!params.suppress_settle_flight;
            var is_g1 = this._is_settle_flight_active();
            if (this._heart_bg) this._heart_bg.setProp('visible', is_g1);
            // is_g1: LifeSlot show_alive / show_lost (:525-535) — nhánh không port
            this._rebuild(mock_infos, false);
            // Sửa lỗi gốc: _rebuild vừa dời ListGroup (cửa sổ online, :832) sau lần căn ở :498 -> căn lại CellClip
            this._align_celebrate_clip();
            if (!mock_infos.length) {
                this._apply_encouragement(RANK('consumeProgressEncouragement', [this._reach_rank_limit(), this._advance], { kind: 'none' }));
            } else {
                this._apply_encouragement({ kind: 'climb', advance: this._advance });
            }
            if (this._encourage_bar) this._encourage_bar.setProp('visible', false);
            if (this._tap) this._tap.setProp('visible', false);
            this._play_barrages(params.rank_like_result || {});
            this._play_win_anim(this._advance);
        },
        /** :564-581 — khoảng cách nút "Tap to Continue" tới mép dưới theo chiều cao khung nhìn (1920 -> 111, 2400 -> 315). */
        _apply_tap_bottom_gap: function () {
            var tap = real(this._tap);
            if (!tap || !valid(tap)) return;
            var vis_h = MDLayout.view()[1];
            var t = clampf((vis_h - TAP_VIS_H_MIN) / (TAP_VIS_H_MAX - TAP_VIS_H_MIN), 0.0, 1.0);
            var gap = TAP_BOTTOM_GAP_MIN_H + (TAP_BOTTOM_GAP_MAX_H - TAP_BOTTOM_GAP_MIN_H) * t;
            var height = num(tap.getProp('offset_bottom'), 0) - num(tap.getProp('offset_top'), 0);
            var new_top = -gap, new_bottom = new_top + height, inset = 0.0;
            var baseline = tap[SAFE_BOTTOM_BASELINE_META];
            if (baseline) inset = baseline[0] - num(tap.getProp('offset_top'), 0);
            tap[SAFE_BOTTOM_BASELINE_META] = [new_top, new_bottom];
            tap.setProp('offset_top', new_top - inset);
            tap.setProp('offset_bottom', new_bottom - inset);
            RC.relayout(tap);
        },
        on_hide: function () {                                                  // :584-615
            this._clear_barrages();
            if (this._c_fly_tween && this._c_fly_tween.isValid()) this._c_fly_tween.kill();
            this._c_fly_tween = null;
            if (this._clock_tween && this._clock_tween.isValid()) this._clock_tween.kill();
            this._clock_tween = null;
            if (this._rise_tween && this._rise_tween.isValid()) this._rise_tween.kill();
            this._rise_tween = null;
            if (this._score_tween && this._score_tween.isValid()) this._score_tween.kill();
            this._score_tween = null;
            this._anim_active = false;
            this._kill_podium_tweens();
            this._reset_settle_trails();
            this._trace_add('on_hide gen ' + this._ff_gen + '->' + (this._ff_gen + 1));
            this._ff_gen += 1;
            this._ff_done = false;
            this._ff_ready = false;
            this._rise_ctx = {};
            this._clear_cells();
            this._reset_visuals_to_baseline();
        },

        // ---------------------------------------------------------------- đạn chữ (:618-671)
        _play_barrages: function (rank_like_result) {                           // :618-624
            this._clear_barrages();
            var barrages = (rank_like_result && rank_like_result.barrages) || [];
            if (!barrages.length || !this._bullets_area) return;
            this._align_barrage_lanes();
            this._start_barrage_sequence(barrages, this._barrage_generation);
        },
        /** :627-638 — một đạn mỗi lượt, chờ next_delay_sec của lịch rồi đạn sau (huỷ khi đổi thế hệ / ẩn). */
        _start_barrage_sequence: function (barrages, generation) {
            var self = this;
            var schedule = RANK('makeBarrageSchedule', [barrages.length], []) || [];
            var index = 0;
            var next = function () {
                if (index >= barrages.length) return;
                if (generation !== self._barrage_generation || !self.is_showing()) return;
                var item = schedule[index] || { lane_index: 0, next_delay_sec: 0.0 };
                self._spawn_barrage(barrages[index], int(item.lane_index));
                if (index < barrages.length - 1) {
                    index++;
                    MDUI.after(num(+item.next_delay_sec, 0.0), next);
                }
            };
            next();
        },
        _align_barrage_lanes: function () {                                     // :641-648
            var ba = real(this._bullets_area);
            if (!ba) return;
            var start_x = ba.gw;
            for (var lane_index = 1; lane_index < 4; lane_index++) {
                var lane = real(ba.find('Pos' + lane_index));
                if (lane) lane.setProp('position', [start_x, lane.gy]);
            }
        },
        _spawn_barrage: function (barrage, lane_index) {                        // :651-661
            var ba = real(this._bullets_area);
            var lane = ba ? real(ba.find('Pos' + (lane_index + 1))) : null;
            if (!lane) return;
            var bullet = MDLayout.instance(RANK_BULLET, ba);
            if (!bullet) return;
            cellCall(bullet, 'set_barrage', [barrage]);
            this._barrage_bullets.push(bullet);
            cellCall(bullet, 'start_moving', [[lane.gx, lane.gy], -bullet.gw]);
        },
        _clear_barrages: function () {                                          // :664-671
            this._barrage_generation += 1;
            for (var i = 0; i < this._barrage_bullets.length; i++) {
                var bullet = this._barrage_bullets[i];
                if (!valid(bullet)) continue;
                cellCall(bullet, 'stop_motion');
                if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(bullet);
                bullet.free();
            }
            this._barrage_bullets = [];
        },

        // ---------------------------------------------------------------- về trạng thái nền khi ẩn (:678-713)
        _reset_visuals_to_baseline: function () {
            this._set_scroll_v(0);
            if (this._tap) this._tap.setProp('visible', false);
            if (this._c_flyer && valid(this._c_flyer)) this._free_child(this._c_flyer);
            this._c_flyer = null;
            var pod = this._pod(), i;
            if (pod) {
                for (var r = 1; r <= PODIUM_COUNT; r++) {
                    var m = pod.get_avatar_mount(r);
                    if (m) m.setProp('visible', true);
                    pod.set_fish_icon_above_z(r, 0);
                }
            }
            for (i = 0; i < this._c_collections.length; i++) {
                var inst = this._c_collections[i];
                if (!inst || !valid(inst)) continue;
                var cap = real(inst.find('CollectionAppear'));
                if (cap && cap.anim().has('RESET')) { cap.anim().play('RESET'); cap.anim().pause(); }   // play + advance(0) + pause
            }
            if (this._encourage_bar) this._encourage_bar.setProp('visible', false);
            var pa = real(this._podium_anim);
            if (pa && pa.anim().has('RESET')) { pa.anim().play('RESET'); pa.anim().pause(); }
            var an = real(this._anim);
            if (an && an.anim().has('Appear')) { MDUI.animPlay(an, 'Appear'); an.anim().pause(); }
        },

        // ---------------------------------------------------------------- dựng danh sách + bục (:720-888)
        _rebuild: function (override_infos, show_now) {                         // :720-809
            if (override_infos === undefined || override_infos === null) override_infos = [];
            if (show_now === undefined) show_now = true;
            this._clear_cells();
            this._my_cell = null;
            this._row_infos = [];
            var is_mock = override_infos.length > 0;
            var infos = is_mock ? override_infos : (RANK('getRankInfos', [], []) || []);
            this._like_states_by_target = {};
            if (ab('rank_like_func', 'is_like_enabled', true)) this._like_states_by_target = RANK('getRankLikeDisplayStates', [], {}) || {};
            this._my_rank_info = this._find_self(infos);
            var me = this._my_rank_info;
            this._was_unranked = me !== null && (me.score - this._win_increment) <= 0;
            var my_new = me ? me.rank : 0;
            var my_old = my_new;
            if (me) {
                var old_score0 = Math.max(0, me.score - this._win_increment);
                if (!is_mock) {
                    var rank_from_score = int(RANK('getRankForScore', [old_score0], 0));
                    if (rank_from_score >= 1) {
                        my_old = clampi(rank_from_score, my_new, infos.length);
                        this._advance = Math.max(0, my_old - my_new);
                    } else {
                        my_old = my_new;
                    }
                } else if (this._advance > 0) {
                    my_old = Math.min(my_new + this._advance, infos.length);
                }
            }
            this._my_new_rank = my_new;
            this._my_old_rank = my_old;
            this._my_on_podium = my_new >= 1 && my_new <= PODIUM_COUNT;
            this._my_old_on_podium = my_old >= 1 && my_old <= PODIUM_COUNT;
            this._podium_old_infos = this._build_old_order(infos, my_new, my_old).slice(0, PODIUM_COUNT);
            this._populate_podium(this._podium_old_infos);
            for (var i = 0; i < infos.length; i++) {
                var info = infos[i];
                if (info.rank <= PODIUM_COUNT) continue;
                var cell = this.create_child(RANK_CELL, {});
                if (!cell) continue;
                this._mount(cell, this._row_list);
                nodeOf(cell).on('like_heart_pressed', this._on_like_heart_pressed_fn);
                cellCall(cell, 'apply_score_icon');
                cellCall(cell, 'set_show_chest', [false]);
                this._update_row_cell(info, cell);
                var is_self = !!(info && info.is_self);
                var old_score = (is_self && this._win_increment > 0) ? Math.max(0, info.score - this._win_increment) : info.score;
                var will_animate = this._advance > 0 || this._win_increment > 0;
                var start_rank_anim = this._was_unranked ? 0 : my_old;
                var start_rank_static = (is_self && info.score <= 0) ? 0 : my_old;
                if (is_self && !show_now && will_animate) {
                    // :769-783 — hàng thật giữ chỗ (chưa hiện), ô nổi giống hệt trong CellClip làm hoạt cảnh
                    this._my_row_cell = cell;
                    cellCall(cell, 'set_entry', [start_rank_anim, true, this._display_name(info.player_info), old_score]);
                    var fake = this.create_child(RANK_CELL, {});
                    if (fake) {
                        this._mount(fake, this._celebrate_clip);
                        nodeOf(fake).on('like_heart_pressed', this._on_like_heart_pressed_fn);
                        cellCall(fake, 'apply_score_icon');
                        cellCall(fake, 'set_show_chest', [false]);
                        this._update_row_cell(info, fake);
                        cellCall(fake, 'set_collection_visual');
                        cellCall(fake, 'set_entry', [start_rank_anim, true, this._display_name(info.player_info), old_score]);
                        this._my_cell = fake;
                        this._fake_active = true;
                    }
                } else {
                    if (show_now) cellCall(cell, 'show_static');
                    if (is_self) {
                        this._my_cell = cell;
                        this._my_row_cell = cell;
                        cellCall(cell, 'set_collection_visual');
                        cellCall(cell, 'set_entry', [start_rank_static, true, this._display_name(info.player_info), old_score]);
                    }
                }
                this._list_cells.push(cell);
                this._row_infos.push(info);
            }
            // :797-808 — vừa lên bục từ danh sách: ô nổi (không có hàng thật) bay từ hạng cũ lên
            if (!show_now && this._my_on_podium && !this._my_old_on_podium && me) {
                var fk = this.create_child(RANK_CELL, {});
                if (fk) {
                    this._mount(fk, this._celebrate_clip);
                    nodeOf(fk).on('like_heart_pressed', this._on_like_heart_pressed_fn);
                    cellCall(fk, 'apply_score_icon');
                    cellCall(fk, 'set_show_chest', [false]);
                    this._update_row_cell(me, fk);
                    cellCall(fk, 'set_collection_visual');
                    var start_rank = this._was_unranked ? 0 : my_old;
                    var old_score_self = Math.max(0, me.score - this._win_increment);
                    cellCall(fk, 'set_entry', [start_rank, true, this._display_name(me.player_info), old_score_self]);
                    this._my_cell = fk;
                }
            }
            this._update_countdown();
        },
        /** :814-821 — thứ tự TRƯỚC khi thắng: chuyển mình từ hạng mới về hạng cũ. */
        _build_old_order: function (infos, my_new, my_old) {
            var out = infos.slice();
            if (my_new < 1 || my_old <= my_new || my_new > out.length) return out;
            var me = out.splice(my_new - 1, 1)[0];
            out.splice(Math.min(my_old - 1, out.length), 0, me);
            return out;
        },
        _populate_podium: function (ordered) {                                  // :827-845
            var pod = this._pod();
            if (!pod) return;
            pod.set_show_box(false);
            pod.set_online_layout(false, PODIUM_TAG_TOP);
            this._apply_list_top_for_online();
            for (var slot = 0; slot < PODIUM_COUNT; slot++) {
                var mount = pod.get_avatar_mount(slot + 1);
                if (mount) mount.setProp('z_index', 0);
                this._set_podium_slot(slot, slot < ordered.length ? ordered[slot] : null);
            }
        },
        /** :853-857 — cửa sổ online > 0 thì danh sách xuống 20 px (nhường chỗ nhãn online dưới bục). */
        _apply_list_top_for_online: function () {
            var lg = real(this._list_group);
            if (!lg) return;
            if (isNaN(this._list_top_baseline)) this._list_top_baseline = num(lg.getProp('offset_top'), 0);
            var delta = int(RANK('getOnlineWindowSec', [], 0)) > 0 ? LIST_TOP_TAG_DELTA : 0.0;
            lg.setProp('offset_top', this._list_top_baseline + delta);
            RC.relayout(lg);
        },
        _set_podium_slot: function (slot, info) {                               // :861-888
            var pod = this._pod();
            if (!pod) return;
            var rank_no = slot + 1;
            if (this._podium_avatars[slot] && valid(this._podium_avatars[slot])) this._free_child(this._podium_avatars[slot]);
            this._podium_avatars[slot] = null;
            if (!info) {
                pod.apply(rank_no, '', 0);
                pod.apply_online(rank_no, false, false, 0);
                this._apply_podium_like_display(rank_no, null);
                return;
            }
            var pinfo = info.player_info || null;
            pod.apply(rank_no, this._display_name(pinfo), info.score);
            var window_sec = int(RANK('getOnlineWindowSec', [], 0));
            pod.apply_online(rank_no, RankOnlineHelper.should_show(pinfo, window_sec),
                RankOnlineHelper.is_online(info.next_score_sec, window_sec), info.idle_sec, !!info.is_self);
            this._apply_podium_like_display(rank_no, info);
            var mount = pod.get_avatar_mount(rank_no);
            if (!mount || !pinfo) return;
            var av = this.create_child(AVATAR_CELL, {});
            if (!av) return;
            this._mount(av, mount);
            cellCall(av, 'apply_player_info', [pinfo]);
            var an = av.node;
            var avatar_scale = mount.gw > 0.0 ? mount.gw / 185.0 : PODIUM_AVATAR_SCALE;
            an.setProp('scale', [avatar_scale, avatar_scale]);
            an.setProp('pivot_offset', [an.gw * 0.5, an.gh * 0.5]);
            an.setProp('position', [mount.gw * 0.5 - an.gw * 0.5, mount.gh * 0.5 - an.gh * 0.5]);
            this._podium_avatars[slot] = av;
        },
        _update_row_cell: function (info, cell) {                               // :891-901
            var pinfo = info.player_info || null;
            cellCall(cell, 'set_player', [pinfo]);
            var shown_rank = (info.is_self && info.score <= 0) ? 0 : info.rank;
            cellCall(cell, 'set_entry', [shown_rank, !!info.is_self, this._display_name(pinfo), info.score]);
            var window_sec = int(RANK('getOnlineWindowSec', [], 0));
            cellCall(cell, 'set_online', [RankOnlineHelper.should_show(pinfo, window_sec),
                RankOnlineHelper.is_online(info.next_score_sec, window_sec), info.idle_sec, !!info.is_self]);
            this._apply_row_like_display(info, cell);
        },
        /** :904-931 — tim của hàng: mình (SELF) hoặc robot có trạng thái hợp lệ; meta rank_like_robot_id = id đang hiện. */
        _apply_row_like_display: function (info, cell) {
            var n = nodeOf(cell);
            if (!ab('rank_like_func', 'is_like_enabled', true)) { cellCall(cell, 'set_like_display', [false]); return; }
            var pinfo = info.player_info || null, like_state;
            if (info.is_self) {
                like_state = this._like_states_by_target[selfLikeId()] || {};
                if (!like_state.valid) {
                    cellCall(cell, 'set_like_display', [false]);
                    if (n) n._md_rank_like_robot_id = '';
                    return;
                }
                cellCall(cell, 'set_like_display', [true, int(like_state.heart_count || 0), !!like_state.liked_by_player, selfLikeId()]);
                if (n) n._md_rank_like_robot_id = selfLikeId();
                return;
            }
            if (!pinfo || !pinfo.is_robot) {
                cellCall(cell, 'set_like_display', [false]);
                if (n) n._md_rank_like_robot_id = '';
                return;
            }
            var robot_id = String(pinfo.player_id);
            like_state = this._like_states_by_target[robot_id] || {};
            if (!like_state.valid) {
                cellCall(cell, 'set_like_display', [false]);
                if (n) n._md_rank_like_robot_id = '';
                return;
            }
            cellCall(cell, 'set_like_display', [true, int(like_state.heart_count || 0), !!like_state.liked_by_player, robot_id]);
            if (n) n._md_rank_like_robot_id = robot_id;
        },
        /** :934-959 — tim trên bục; ô trống vẫn hiện tim rỗng 0 (như gốc). */
        _apply_podium_like_display: function (rank, info) {
            var pod = this._pod();
            if (!pod) return;
            if (!ab('rank_like_func', 'is_like_enabled', true)) { pod.set_like_display(rank, false); return; }
            if (!info) { pod.set_like_display(rank, true, 0, false); return; }
            var pinfo = info.player_info || null, like_state;
            if (info.is_self) {
                like_state = this._like_states_by_target[selfLikeId()] || {};
                if (!like_state.valid) { pod.set_like_display(rank, false); return; }
                pod.set_like_display(rank, true, int(like_state.heart_count || 0), !!like_state.liked_by_player, selfLikeId());
                return;
            }
            if (!pinfo || !pinfo.is_robot) { pod.set_like_display(rank, false); return; }
            var robot_id = String(pinfo.player_id);
            like_state = this._like_states_by_target[robot_id] || {};
            if (!like_state.valid) { pod.set_like_display(rank, false); return; }
            pod.set_like_display(rank, true, int(like_state.heart_count || 0), !!like_state.liked_by_player, robot_id);
        },
        _on_like_heart_pressed: function (target_id) {                          // :962-976
            if (!ab('rank_like_func', 'is_like_enabled', true)) return;
            var like_state = target_id === selfLikeId() ? RANK('togglePlayerSelfLike', [], {}) : RANK('togglePlayerLike', [target_id], {});
            if (!like_state || !like_state.valid) return;
            this._like_states_by_target[target_id] = like_state;
            var heart_count = int(like_state.heart_count || 0), liked_by_player = !!like_state.liked_by_player;
            var targets = this._list_cells.slice();
            // Sửa lỗi gốc (:973-975 chỉ duyệt _list_cells): ô nổi của mình che hàng thật -> làm mới cả ô nổi
            if (this._my_cell && valid(this._my_cell) && targets.indexOf(this._my_cell) < 0) targets.push(this._my_cell);
            for (var i = 0; i < targets.length; i++) {
                var n = nodeOf(targets[i]);
                if (n && valid(n) && String(n._md_rank_like_robot_id || '') === target_id) {
                    cellCall(targets[i], 'set_like_display', [true, heart_count, liked_by_player, target_id, true]);
                }
            }
            var pod = this._pod();
            if (pod) pod.refresh_robot_like_display(target_id, heart_count, liked_by_player, true);
        },
        _on_ranking_changed: function () {                                      // :982-985
            if (this._anim_active) return;
            this._rebuild();
        },
        _update_countdown: function () {                                        // :988-989
            if (this._countdown_label) this._countdown_label.setProp('text', formatHms(RANK('getRemainingSec', [], 0)));
        },
        _reveal_encourage_bar: function () {                                    // :992-998
            if (!this._encourage_bar) return;
            if (!this._show_encourage) { this._encourage_bar.setProp('visible', false); return; }
            this._encourage_bar.setProp('visible', true);
            var ea = real(this._encourage_anim);
            if (ea && ea.anim().has('Appear')) ea.anim().play('Appear');
        },
        /** :1004-1005 — podium_per_game=2: podium_rank_limit() = 0 -> 3. */
        _reach_rank_limit: function () { return Math.max(3, int(ab('podium_per_game', 'podium_rank_limit', 0))); },
        /** :1015-1026 — thanh khen: "reach" (lần đầu vào top r) / "climb" (leo n bậc, 1 trong 4 câu ngẫu nhiên). */
        _apply_encouragement: function (enc) {
            enc = enc || {};
            var kind = String(enc.kind !== undefined ? enc.kind : 'none');
            if (kind === 'reach') {
                var r = clampi(enc.rank !== undefined ? enc.rank : 1, 1, PODIUM_COUNT);
                if (this._progress_label) this._progress_label.setProp('text', tr(PODIUM_TEXT_KEYS[r] || 'RANK_PODIUM_3RD').replace('{0}', String(r)));
                this._show_encourage = true;
            } else if (kind === 'climb') {
                var n = int(enc.advance || 0);
                var key = 'RANK_ENCOURAGE_CLIMB_' + (Math.floor(_rand() * 4) + 1);   // randi() % 4 + 1
                if (this._progress_label) this._progress_label.setProp('text', MDData.fmt(tr(key), [n]));
                this._show_encourage = true;
            } else {
                this._show_encourage = false;
            }
        },

        // ---------------------------------------------------------------- hoạt cảnh chính (:1032-1268)
        _play_win_anim: function (advance) {
            var self = this, gen = this._ff_gen;
            this._trace_add('_play_win_anim gen=' + gen + ' adv=' + advance);
            this._ff_done = false;
            this._ff_ready = false;
            this._rise_ctx = {};
            var an = real(this._anim);
            if (an && an.anim().has('Appear')) an.anim().play('Appear');      // :1046-1047
            if (this._win_increment <= 0 && advance <= 0) {                     // :1054-1063 không cá, không lên hạng
                for (var i = 0; i < this._list_cells.length; i++) if (valid(this._list_cells[i])) cellCall(this._list_cells[i], 'show_static');
                this._finish_and_enable_scroll();
                this._anim_active = false;
                this._reveal_encourage_bar();
                return;
            }
            this._anim_active = true;
            if (this._clock_tween && this._clock_tween.isValid()) this._clock_tween.kill();   // :1067-1070 đồng hồ tuyệt đối
            this._clock_tween = MDTween.create(this.node);
            this._clock_tween.tweenInterval(CLOCK_SPAN);
            var on_podium_no_row = this._my_on_podium && !(this._my_cell && valid(this._my_cell));
            if (on_podium_no_row && this._my_rank_info) this._play_podium_count(clampi(this._my_old_rank - 1, 0, PODIUM_COUNT - 1));
            // :1218-1259 nhánh hoạt cảnh rồi :1261-1268 kết
            var tail = function () {
                if (gen !== self._ff_gen) return;
                if (!self.is_showing()) { self._anim_active = false; return; }
                self._anim_active = false;
                self._reveal_encourage_bar();
                self._finish_and_enable_scroll();
            };
            var hold_then = function (fn) {                                     // :1253-1259 finish_hold_dur
                if (self.finish_hold_dur > 0.0) {
                    MDUI.after(self.finish_hold_dur, function () {
                        if (gen !== self._ff_gen) return;
                        if (!self.is_showing()) { self._anim_active = false; return; }
                        fn();
                    });
                    return;
                }
                fn();
            };
            var branch = function () {                                          // :1204-1259
                self._set_fake_unclipped(self._my_on_podium || self._my_new_rank === PODIUM_COUNT + 1);
                if (self._my_on_podium && advance > 0) {
                    if (self._my_old_on_podium) self._run_podium_swap(tail);
                    else self._run_podium_promotion(self._rise_ctx, tail);
                } else if (on_podium_no_row) {
                    // :1216-1226 đứng yên trên bục: chờ hết đoạn đếm cá (g1 kéo dài thêm — không port)
                    self._await_abs(C_COUNT_LEN, tail);
                } else if (!isEmptyDict(self._rise_ctx) && self._my_cell && valid(self._my_cell)) {
                    self._run_list_rise(self._rise_ctx, tail);
                } else if (self._my_cell && valid(self._my_cell)) {
                    // :1229-1259 cùng hạng: chờ đếm cá xong -> nhấc -> thả
                    cellAwait(self._my_cell, 'await_collection_finished', [], function () {
                        if (gen !== self._ff_gen) return;
                        if (!self.is_showing()) { self._anim_active = false; return; }
                        cellAwait(self._my_cell, 'play_lift', [], function () {
                            if (gen !== self._ff_gen) return;
                            if (!self.is_showing()) { self._anim_active = false; return; }
                            self._ff_ready = false;
                            cellAwait(self._my_cell, 'play_drop', [], function () {
                                haptic('RANK_CHANGE_DROP');
                                if (gen !== self._ff_gen) return;
                                if (!self.is_showing()) { self._anim_active = false; return; }
                                hold_then(tail);
                            });
                        });
                    });
                } else {
                    tail();
                }
            };
            MDUI.after(0, function () {                                         // :1083 await process_frame
                if (gen !== self._ff_gen) { self._trace_add('stale@process_frame gen=' + gen + ' (active kept)'); return; }
                if (!self.is_showing()) { self._anim_active = false; return; }
                self._flush_layout();
                self._center_scroll_on_player();
                self._rise_ctx = {};
                if (self._my_on_podium) {
                    if (!self._my_old_on_podium && self._my_cell && valid(self._my_cell)) self._rise_ctx = self._prepare_flyout();
                } else if (advance > 0 && self._my_row_cell) {
                    self._rise_ctx = self._prepare_rise(advance);
                }
                // :1106-1141 hàng ngoài khung hiện tĩnh; hàng trong khung lần lượt Appear3 từ trên xuống
                var visible_idx = self._visible_cell_indices(), k;
                for (k = 0; k < self._list_cells.length; k++) {
                    if (self._list_cells[k] === self._my_row_cell) continue;
                    if (visible_idx.indexOf(k) < 0 && valid(self._list_cells[k])) cellCall(self._list_cells[k], 'show_static');
                }
                var queue = [];
                for (k = 0; k < visible_idx.length; k++) {
                    var row = self._list_cells[visible_idx[k]];
                    queue.push({ cy: posY(row) + LIST_PAD_TOP, node: row === self._my_row_cell ? self._my_cell : row });
                }
                if (!self._my_row_cell && self._my_cell && valid(self._my_cell)) {
                    queue.push({ cy: self._flyout_start_y + LIST_PAD_TOP, node: self._my_cell });
                }
                queue.sort(function (a, b) { return a.cy - b.cy; });
                var fake_queued = false;
                var intro = function (c, d) {
                    MDUI.after(d, function () {
                        if (gen !== self._ff_gen) return;
                        if (valid(c)) cellCall(c, 'play_intro', ['Appear3']);
                    });
                };
                for (k = 0; k < queue.length; k++) {
                    if (queue[k].node === self._my_cell) fake_queued = true;
                    intro(queue[k].node, APPEAR3_START + APPEAR3_INTERVAL * k);
                }
                if (!fake_queued && self._my_cell && valid(self._my_cell) && self._my_cell !== self._my_row_cell) {
                    cellCall(self._my_cell, 'show_static');
                }
                MDUI.after(COUNT_START, function () {                           // :1144 await COUNT_START
                    if (gen !== self._ff_gen) { self._trace_add('stale@COUNT_START gen=' + gen + ' (active kept)'); return; }
                    if (!self.is_showing()) { self._anim_active = false; return; }
                    self._trace_add('gate _ff_ready=true gen=' + gen);
                    self._ff_ready = true;
                    if (self._my_cell && valid(self._my_cell)) {
                        // g1 (:1161-1176 bay cá từ tim) không port — nhánh control :1177-1181
                        self._set_fake_unclipped(true);
                        cellCall(self._my_cell, 'play_count', [noop]);         // coroutine, gốc không chờ
                        if (self._win_increment > 0 && self._my_rank_info) {
                            MDUI.after(SCORE_ROLL_DELAY, function () {          // :1184-1185 (g1: 0,2 + 0,4)
                                if (gen !== self._ff_gen) return;
                                if (!self.is_showing()) { self._anim_active = false; return; }
                                var new_score = self._my_rank_info.score;
                                self._roll_score(self._my_cell, Math.max(0, new_score - self._win_increment), new_score, function () {
                                    if (gen !== self._ff_gen) return;
                                    if (!self.is_showing()) { self._anim_active = false; return; }
                                    branch();
                                });
                            });
                            return;
                        }
                    }
                    branch();
                });
            });
        },
        /** await process_frame: Godot đã xếp container trước khung sau — MDLayout xếp ở cuối khung, ép xếp ngay. */
        _flush_layout: function () {
            var root = MDUI.root();
            if (root) MDLayout.flush(root);
        },
        /** :1272-1313 — lên hạng trong danh sách: mũi tên + nhấc, giữ, trượt lên, thả, đổi số cuối, ẩn mũi tên. */
        _run_list_rise: function (ctx, done) {
            var self = this, gen = this._ff_gen;
            var dead = function () { return gen !== self._ff_gen || !self.is_showing(); };
            cellCall(this._my_cell, 'play_arrow', [this.arrow_fade_dur]);
            cellAwait(this._my_cell, 'play_lift', [], function () {
                if (dead()) { done(); return; }
                cellCall(self._my_cell, 'play_rise_idle');
                MDUI.after(self.lift_hold_dur, function () {
                    if (dead()) { done(); return; }
                    self._run_rise(ctx, function () {
                        if (dead()) { done(); return; }
                        MDUI.after(self.settle_hold_dur, function () {
                            if (dead()) { done(); return; }
                            MDUI.after(RISE_DOWN_SWAP_DELAY, function () { self._swap_rise_rows_to_final(ctx); });   // :1298-1299
                            self._ff_ready = false;
                            cellAwait(self._my_cell, 'play_drop', [], function () {
                                haptic('RANK_CHANGE_DROP');
                                if (dead()) { done(); return; }
                                MDUI.after(ARROW_HIDE_DELAY, function () {
                                    if (valid(self._my_cell)) cellCall(self._my_cell, 'hide_arrow');
                                    if (self.finish_hold_dur > 0.0) { MDUI.after(self.finish_hold_dur, done); return; }
                                    done();
                                });
                            });
                        });
                    });
                });
            });
        },
        /** :1320-1369 — từ danh sách lên bục: nhấc, trôi lên đầu danh sách (slots > 0), bay ra, rồi bục đổi người. */
        _run_podium_promotion: function (ctx, done) {
            var self = this, gen = this._ff_gen;
            var dead = function () { return gen !== self._ff_gen || !self.is_showing(); };
            var slot = this._my_rank_info ? this._my_rank_info.rank - 1 : 0;
            slot = clampi(slot, 0, PODIUM_COUNT - 1);
            var swap = function () { self._run_podium_swap_from_below(slot, done); };   // :1369
            if (isEmptyDict(ctx) || !this._my_cell || !valid(this._my_cell)) { swap(); return; }
            cellCall(this._my_cell, 'play_arrow', [this.arrow_fade_dur]);
            cellAwait(this._my_cell, 'play_lift', [], function () {
                if (dead()) { done(); return; }
                cellCall(self._my_cell, 'play_rise_idle');
                MDUI.after(self.lift_hold_dur, function () {
                    if (dead()) { done(); return; }
                    var fly = function () {                                     // :1353-1365
                        self._set_fake_unclipped(false);
                        self._run_flyout(ctx);
                        MDUI.after(self.flyout_handoff_at_px / self._flyout_speed(int(ctx.slots || 0), num(+ctx.row_h, 0.0)), function () {
                            if (dead()) { done(); return; }
                            self._fake_active = false;
                            swap();
                        });
                    };
                    if (int(ctx.slots || 0) > 0) {
                        self._run_flyout_rise(ctx, function () {
                            if (dead()) { done(); return; }
                            fly();
                        });
                        return;
                    }
                    fly();
                });
            });
        },
        /** :1379-1404 — chờ bục Appear xong, người cũ rơi khỏi ghế, rồi mình bay lên. */
        _run_podium_swap_from_below: function (slot, done) {
            var self = this, gen = this._ff_gen;
            var dead = function () { return gen !== self._ff_gen || !self.is_showing(); };
            this._ff_ready = false;
            var drop = function () {
                self._drop_podium_occupant(slot, function () {
                    if (dead()) { done(); return; }
                    self._run_podium_swap_from_below_no_drop(slot, done);
                });
            };
            var pa = live(this._podium_anim);
            if (pa && pa.anim().isPlaying() && pa.anim().name === 'Appear') {
                onceAnimFinished(pa, function () {
                    if (dead()) { done(); return; }
                    drop();
                });
                return;
            }
            drop();
        },
        _run_podium_swap_from_below_no_drop: function (slot, done) {            // :1411-1433
            var self = this, gen = this._ff_gen;
            var dead = function () { return gen !== self._ff_gen || !self.is_showing(); };
            this._set_podium_slot(slot, this._my_rank_info);
            this._fly_podium_winner(slot);
            MDUI.after(PODIUM_SWEEP_DELAY, function () {
                if (dead()) { done(); return; }
                self._play_podium_sweep(slot + 1);
                MDUI.after(PODIUM_OTHERS_SWAP_DELAY, function () {
                    if (dead()) { done(); return; }
                    var final_top = self._final_top_infos();
                    for (var i = 0; i < PODIUM_COUNT; i++) {
                        if (i === slot) continue;
                        self._set_podium_slot(i, i < final_top.length ? final_top[i] : null);
                    }
                    haptic('RANK_CHANGE_DROP');
                    var remain = PODIUM_FLY_DUR + PODIUM_SETTLE_DUR + PODIUM_BOUNCE_DUR - PODIUM_SWEEP_DELAY - PODIUM_OTHERS_SWAP_DELAY;
                    if (remain > 0.0) { MDUI.after(remain, done); return; }
                    done();
                });
            });
        },
        /**
         * :1448-1542 — đổi chỗ trong top 3: theo đồng hồ tuyệt đối (_clock_tween) — 1,7667 ghế cũ co, 2,0667 avatar bay
         * (bezier) lên trên ghế mới, 2,2334 Sweep, 2,3667 bục về thứ tự mới (ghế mới ẩn) + rơi xuống, 2,5 chạm (rung),
         * 2,6667 hiện ghế mới, bỏ avatar bay.
         */
        _run_podium_swap: function (done) {
            var self = this, gen = this._ff_gen;
            var dead = function () { return gen !== self._ff_gen || !self.is_showing(); };
            var pod = this._pod();
            if (!this._my_rank_info || !pod) { done(); return; }
            var slot_new = clampi(this._my_rank_info.rank - 1, 0, PODIUM_COUNT - 1);
            var slot_old = clampi(this._my_old_rank - 1, 0, PODIUM_COUNT - 1);
            var go = function () {
                var mount_old = pod.get_avatar_mount(slot_old + 1), mount_new = pod.get_avatar_mount(slot_new + 1);
                if (!mount_old || !mount_new || slot_old === slot_new) { done(); return; }
                self._await_abs(C_LIFT_START, function () {
                    if (dead()) { done(); return; }
                    self._ff_ready = false;
                    var lift = self._track_podium_tween(MDTween.create(self.node));
                    lift.tweenProperty(mount_old, 'scale', [C_LIFT_SCALE, C_LIFT_SCALE], C_LIFT_DOWN - C_LIFT_START);
                    lift.tweenProperty(mount_old, 'scale', [1.0, 1.0], C_FLY_START - C_LIFT_DOWN);
                    self._await_abs(C_FLY_START, function () {
                        if (dead()) { done(); return; }
                        var go0 = gpos(mount_old), gn0 = gpos(mount_new);
                        var start_center = [go0[0] + mount_old.gw * 0.5, go0[1] + mount_old.gh * 0.5];
                        var target_center = [gn0[0] + mount_new.gw * 0.5, gn0[1] + mount_new.gh * 0.5];
                        var mid_center = [target_center[0], target_center[1] - C_MID_ABOVE];
                        var base_scale = mount_new.gw > 0.0 ? mount_new.gw / 185.0 : PODIUM_AVATAR_SCALE;
                        var flyer = self.create_child(AVATAR_CELL, {});
                        if (flyer) {
                            self._mount(flyer, self._celebrate_layer);
                            cellCall(flyer, 'apply_player_info', [self._my_rank_info.player_info]);
                            var fn = flyer.node;
                            fn.setProp('scale', [base_scale, base_scale]);
                            setGpos(fn, [start_center[0] - fn.gw * base_scale * 0.5, start_center[1] - fn.gh * base_scale * 0.5]);
                            fn.setProp('z_index', C_FLYER_Z);
                        }
                        self._c_flyer = flyer;
                        self._c_fly_segment(flyer, start_center, mid_center, C_BEZ_FLY_X, C_BEZ_FLY_Y,
                            1.0, C_SCALE_MID, C_BEZ_SCALE_FLY, base_scale, C_MID_AT - C_FLY_START);
                        self._await_abs(C_SWEEP_AT, function () {
                            if (dead()) { done(); return; }
                            self._play_podium_sweep(slot_new + 1);
                            self._await_abs(C_MID_AT, function () {
                                if (dead()) { done(); return; }
                                self._swap_podium_final(slot_new);
                                self._c_fly_segment(flyer, mid_center, target_center, C_BEZ_LINEAR, C_BEZ_DROP_Y,
                                    C_SCALE_MID, C_SCALE_LAND, C_BEZ_SCALE_MID, base_scale, C_LAND_AT - C_MID_AT);
                                self._await_abs(C_LAND_AT, function () {
                                    if (dead()) { done(); return; }
                                    haptic('RANK_CHANGE_DROP');
                                    self._c_fly_segment(flyer, target_center, target_center, C_BEZ_LINEAR, C_BEZ_LINEAR,
                                        C_SCALE_LAND, 1.0, C_BEZ_SCALE_LAND, base_scale, C_END_AT - C_LAND_AT);
                                    self._await_abs(C_END_AT, function () {
                                        if (dead()) { done(); return; }
                                        var landed = pod.get_avatar_mount(slot_new + 1);
                                        if (landed) landed.setProp('visible', true);
                                        if (self._c_fly_tween && self._c_fly_tween.isValid()) self._c_fly_tween.kill();
                                        self._c_fly_tween = null;
                                        if (self._c_flyer && valid(self._c_flyer)) self._free_child(self._c_flyer);
                                        self._c_flyer = null;
                                        done();
                                    });
                                });
                            });
                        });
                    });
                });
            };
            var pa = live(this._podium_anim);
            if (pa && pa.anim().isPlaying() && pa.anim().name === 'Appear') {   // :1456-1459
                onceAnimFinished(pa, function () {
                    if (dead()) { done(); return; }
                    go();
                });
                return;
            }
            go();
        },
        /** :1626-1632 — bục về thứ tự cuối, ghế mới của mình tạm ẩn (avatar bay đang rơi vào). */
        _swap_podium_final: function (slot_new) {
            var pod = this._pod();
            if (!pod) return;
            var final_top = this._final_top_infos();
            for (var i = 0; i < PODIUM_COUNT; i++) {
                this._set_podium_slot(i, i < final_top.length ? final_top[i] : null);
                var m = pod.get_avatar_mount(i + 1);
                if (m) m.setProp('visible', i !== slot_new);
            }
        },
        /** :1646-1664 — một đoạn bay: tâm theo bezier riêng x / y, scale = base * lerp(from, to, bezier_s). */
        _c_fly_segment: function (node, from_pos, to_pos, bez_x, bez_y, from_scale, to_scale, bez_s, base_scale, dur) {
            var n = node ? real(nodeOf(node)) : null;
            if (!n || !valid(n) || dur <= 0.0) return;
            var setter = function (p) {
                if (!valid(n)) return;
                var s = base_scale * (from_scale + (to_scale - from_scale) * bezier_ease(p, bez_s));
                n.setProp('scale', [s, s]);
                var cx = from_pos[0] + (to_pos[0] - from_pos[0]) * bezier_ease(p, bez_x);
                var cy = from_pos[1] + (to_pos[1] - from_pos[1]) * bezier_ease(p, bez_y);
                MDLayout.setGlobalPos(n, [cx - n.gw * s * 0.5, cy - n.gh * s * 0.5]);
            };
            if (this._c_fly_tween && this._c_fly_tween.isValid()) this._c_fly_tween.kill();
            this._c_fly_tween = MDTween.create(this.node);
            this._c_fly_tween.tweenMethod(setter, 0.0, 1.0, dur);
        },
        /**
         * :1669-1678 — top 3 cuối: bảng sống nếu mình đúng hạng đã hiện; không thì chèn mình vào thứ tự cũ.
         * Sửa lỗi gốc: thứ tự cũ có thể đã chứa mình (đổi chỗ trong top 3) -> bỏ mình ra trước khi chèn (gốc nhân đôi).
         */
        _final_top_infos: function () {
            var live_infos = RANK('getRankInfos', [], []) || [];
            if (this._my_rank_info && live_infos.length >= PODIUM_COUNT) {
                var me = this._find_self(live_infos);
                if (me && me.rank === this._my_rank_info.rank) return live_infos.slice(0, PODIUM_COUNT);
            }
            var out = [];
            for (var i = 0; i < this._podium_old_infos.length; i++) {
                var inf = this._podium_old_infos[i];
                if (inf && inf.is_self) continue;
                out.push(inf);
            }
            if (!this._my_rank_info) return out.slice(0, PODIUM_COUNT);
            out.splice(clampi(this._my_rank_info.rank - 1, 0, out.length), 0, this._my_rank_info);
            return out.slice(0, PODIUM_COUNT);
        },
        _track_podium_tween: function (tw) { this._podium_tweens.push(tw); return tw; },   // :1684-1686
        _kill_podium_tweens: function () {                                      // :1690-1694
            for (var i = 0; i < this._podium_tweens.length; i++) {
                var tw = this._podium_tweens[i];
                if (tw && tw.isValid()) tw.kill();
            }
            this._podium_tweens = [];
        },
        /** :1697-1715 — người đang ngồi ghế rơi xuống 300 + co về 0 (QUAD IN 0,167 s); nhớ y nghỉ (meta podium_rest_y). */
        _drop_podium_occupant: function (slot, done) {
            var pod = this._pod();
            var mount = pod ? pod.get_avatar_mount(slot + 1) : null;
            if (!mount) { done(); return; }
            mount._md_podium_rest_y = mount.gy;                                 // set_meta(&"podium_rest_y", position.y)
            mount.setProp('z_index', 1);
            var t = this._track_podium_tween(MDTween.create(this.node).setParallel(true));
            t.tweenProperty(mount, 'position:y', PODIUM_AVATAR_DOWN_Y, PODIUM_DROP_DUR).setEase(MDTween.EASE.IN).setTrans(MDTween.TRANS.QUAD);
            t.tweenProperty(mount, 'scale', [0.0, 0.0], PODIUM_DROP_DUR).setEase(MDTween.EASE.IN).setTrans(MDTween.TRANS.QUAD);
            t.on('finished', done);
        },
        /** :1721-1748 — mình bay từ dưới lên ghế: vượt 50 px rồi về, scale 0,9 -> 1,2 -> 0,95 -> 1,05. */
        _fly_podium_winner: function (slot) {
            var pod = this._pod();
            var mount = pod ? pod.get_avatar_mount(slot + 1) : null;
            if (!mount) return;
            var rest_y = mount._md_podium_rest_y !== undefined ? mount._md_podium_rest_y : 0.0;
            mount.setProp('z_index', 1);
            mount.setProp('position:y', PODIUM_AVATAR_DOWN_Y);
            mount.setProp('scale', [PODIUM_SCALE_LOW, PODIUM_SCALE_LOW]);
            var E = MDTween.EASE, TR = MDTween.TRANS;
            var t = this._track_podium_tween(MDTween.create(this.node));
            t.tweenProperty(mount, 'position:y', rest_y - PODIUM_OVERSHOOT, PODIUM_FLY_DUR).setEase(E.OUT).setTrans(TR.CUBIC);
            t.tweenProperty(mount, 'position:y', rest_y, PODIUM_SETTLE_DUR).setEase(E.IN_OUT).setTrans(TR.SINE);
            var s = this._track_podium_tween(MDTween.create(this.node));
            s.tweenProperty(mount, 'scale', [PODIUM_SCALE_HIGH, PODIUM_SCALE_HIGH], PODIUM_FLY_DUR).setEase(E.OUT).setTrans(TR.CUBIC);
            s.tweenProperty(mount, 'scale', [PODIUM_SCALE_DIP, PODIUM_SCALE_DIP], PODIUM_SETTLE_DUR).setEase(E.OUT).setTrans(TR.QUAD);
            s.tweenProperty(mount, 'scale', [PODIUM_SCALE_END, PODIUM_SCALE_END], PODIUM_BOUNCE_DUR).setEase(E.OUT).setTrans(TR.QUAD);
            s.tweenCallback(function () { if (valid(mount)) mount.setProp('z_index', 0); });
        },
        _play_podium_sweep: function (rank_no) {                                // :1806-1813
            var pa = real(this._podium_anim);
            if (!pa) return;
            var nm = 'Sweep' + rank_no;
            if (!pa.anim().has(nm)) { log('top3_podium thieu animation ' + nm); return; }
            pa.anim().play(nm);
        },

        // ---------------------------------------------------------------- ô nổi + khung cắt (:1827-1865)
        /** :1827-1835 — CellClip trùng khung cuộn theo chiều dọc, cắt ô nổi như hàng trong danh sách. */
        _align_celebrate_clip: function () {
            var clip = real(this._celebrate_clip), sc = real(this._scroll);
            if (!clip || !sc || sc.gh <= 0.0) return;
            clip.setProp('clip_contents', true);
            setGpos(clip, [gpos(clip)[0], gpos(sc)[1]]);
            clip.setProp('size', [clip.gw, sc.gh]);
        },
        /** :1857-1865 — ô nổi ra lớp PlayerCelebrate (không cắt, z hiệu ứng 4) hoặc về CellClip; giữ vị trí toàn cục. */
        _set_fake_unclipped: function (on) {
            if (!this._my_cell || !valid(this._my_cell) || this._my_cell === this._my_row_cell) return;
            var target = real(on ? this._celebrate_layer : this._celebrate_clip);
            var n = nodeOf(this._my_cell);
            if (target && n.gParent !== target) {
                var gp = gpos(n);
                this._mount(this._my_cell, target);
                setGpos(n, gp);
            }
            cellCall(this._my_cell, 'set_effect_z', [on ? C_FLYER_Z : 0]);
        },

        // ---------------------------------------------------------------- bay lên bục (:1880-2053)
        _prepare_flyout: function () {                                          // :1880-1931
            if (!this._my_rank_info || !this._list_cells.length) return {};
            this._align_celebrate_clip();
            var k = clampi(this._my_old_rank - PODIUM_COUNT - 1, 0, this._list_cells.length - 1);
            var cell_h = nodeOf(this._list_cells[0]).gh;
            var sep = this._separation();
            var row_h = cell_h + sep;
            this._flyout_start_y = posY(this._list_cells[k]);
            var displaced = [];
            var item_p = 1.0 / (k + 1);
            var drop_p = item_p * Math.max(0.01, this.domino_drop_ratio);
            // :1898-1899 k = 0: chỉ một hàng rơi trong lúc bay ra (theo quãng bay)
            if (k === 0) drop_p = Math.min(1.0, (row_h / Math.max(1.0, this.flyout_dist_px)) * Math.max(0.01, this.domino_drop_ratio));
            var p_cursor = 0.0;
            for (var i = k; i >= 0; i--) {
                var c = this._list_cells[i];
                if (!valid(c)) continue;
                var inf = this._row_infos[i];
                displaced.push({ cell: c, base_y: posY(c), start_p: p_cursor, end_p: Math.min(1.0, p_cursor + drop_p),
                    final_rank: inf.rank, shown: inf.rank - 1 });
                setPosY(c, posY(c) - row_h);
                cellCall(c, 'set_rank_number', [inf.rank - 1]);
                p_cursor += item_p;
            }
            var sc = real(this._scroll);
            var viewport_h = sc ? sc.gh : 0.0;
            this._set_scroll_v(Math.max(this._scroll_top_floor(), this._flyout_start_y + LIST_PAD_TOP + cell_h / 2.0 - viewport_h / 2.0));
            if (valid(this._my_cell)) {
                setGpos(this._my_cell, [gpos(this._row_list)[0],
                    gpos(sc)[1] + this._flyout_start_y + LIST_PAD_TOP - this._get_scroll_v()]);
            }
            return { row_h: row_h, displaced: displaced, cell_h: cell_h, viewport_h: viewport_h, start_local: this._flyout_start_y, slots: k };
        },
        _flyout_rise_dur: function (slots) {                                    // :1936-1938
            return clampf(Math.min(this.flyout_rise_per_place * slots, this.rise_base_dur + this.rise_per_place * slots),
                this.flyout_rise_min_dur, this.rise_max_dur);
        },
        /** :1945-1949 — tốc độ px/s của ô nổi (trôi lên và bay ra cùng tốc độ). */
        _flyout_speed: function (slots, row_h) {
            var h = Math.max(1.0, row_h);
            if (slots <= 0) return h / Math.max(0.01, this.flyout_rise_per_place);
            return (slots * h) / Math.max(0.01, this._flyout_rise_dur(slots));
        },
        /** :1967-1996 — ô nổi trôi lên đầu danh sách (cuộn theo), các hàng bị vượt rơi về chỗ (domino). */
        _run_flyout_rise: function (ctx, done) {
            var self = this;
            var row_h = ctx.row_h, displaced = ctx.displaced, cell_h = ctx.cell_h, viewport_h = ctx.viewport_h;
            var start_local = ctx.start_local, slots = int(ctx.slots);
            var cell = this._my_cell;
            var dur = this._flyout_rise_dur(slots);
            if (this._rise_tween && this._rise_tween.isValid()) this._rise_tween.kill();
            this._rise_tween = MDTween.create(this.node);
            var cb = function (p) {
                var local_y = start_local * (1.0 - p);
                self._set_scroll_v(Math.max(self._scroll_top_floor(), local_y + LIST_PAD_TOP + cell_h / 2.0 - viewport_h / 2.0));
                if (valid(cell)) setGposY(cell, gpos(self._scroll)[1] + local_y + LIST_PAD_TOP - self._get_scroll_v());
                self._update_flyout_rank(cell, self._tick_displaced(p, row_h, displaced));
            };
            this._rise_tween.tweenMethod(cb, 0.0, 1.0, dur);
            this._rise_tween.on('finished', function () {
                for (var i = 0; i < displaced.length; i++) if (valid(displaced[i].cell)) setPosY(displaced[i].cell, displaced[i].base_y);
                queueSort(self._row_list);
                done();
            });
        },
        /** :2008-2039 — bay thẳng lên flyout_dist_px (slots = 0 thì lái luôn domino), xong ẩn ô nổi. Gốc không chờ. */
        _run_flyout: function (ctx, done) {
            var self = this, cell = this._my_cell;
            var start_y = valid(cell) ? gpos(cell)[1] : 0.0;
            var drive_domino = int(ctx.slots || 0) === 0;
            var row_h = num(+ctx.row_h, 0.0), displaced = ctx.displaced || [];
            if (this._rise_tween && this._rise_tween.isValid()) this._rise_tween.kill();
            this._rise_tween = MDTween.create(this.node);
            var cb = function (p) {
                if (valid(cell)) setGposY(cell, start_y - self.flyout_dist_px * p);
                if (drive_domino) self._update_flyout_rank(cell, self._tick_displaced(p, row_h, displaced));
            };
            this._rise_tween.tweenMethod(cb, 0.0, 1.0, this.flyout_dist_px / this._flyout_speed(int(ctx.slots || 0), row_h));
            this._rise_tween.on('finished', function () {
                if (drive_domino) {
                    for (var i = 0; i < displaced.length; i++) if (valid(displaced[i].cell)) setPosY(displaced[i].cell, displaced[i].base_y);
                    queueSort(self._row_list);
                }
                if (valid(cell)) {
                    cellCall(cell, 'hide_arrow');
                    nodeOf(cell).setProp('visible', false);
                }
                if (done) done();
            });
        },
        _update_flyout_rank: function (cell, passed) {                          // :2045-2053
            if (!this._my_rank_info || !valid(cell)) return;
            var shown = clampi(this._my_old_rank - passed, PODIUM_COUNT + 1, this._my_old_rank);
            if (this._was_unranked && passed === 0) shown = 0;
            if (shown !== this._last_shown_rank) {
                this._last_shown_rank = shown;
                cellCall(cell, 'set_rank_number', [shown]);
            }
        },

        // ---------------------------------------------------------------- cuộn + lên hạng trong danh sách (:2063-2270)
        /** :2063-2064 — đỉnh cuộn = đệm trên 20 - separation 20 = 0. */
        _scroll_top_floor: function () { return LIST_PAD_TOP - this._separation(); },
        _separation: function () {
            var rl = real(this._row_list);
            return rl ? num(rl.getProp('theme_override_constants/separation'), 4) : 4;
        },
        /** scroll_vertical (int, kẹp theo thanh cuộn). */
        _get_scroll_v: function () { return ScrollBox.get_v_scroll(this._scroll); },
        _set_scroll_v: function (v) { if (this._scroll) ScrollBox.set_v_scroll(this._scroll, int(v)); },
        _center_scroll_on_player: function () {                                 // :2070-2077
            if (!this._my_row_cell || !valid(this._my_row_cell)) { this._set_scroll_v(this._scroll_top_floor()); return; }
            var cell_h = nodeOf(this._my_row_cell).gh;
            var sc = real(this._scroll), viewport_h = sc ? sc.gh : 0.0;
            var center_scroll = posY(this._my_row_cell) + LIST_PAD_TOP + cell_h / 2.0 - viewport_h / 2.0;
            this._set_scroll_v(Math.max(this._scroll_top_floor(), center_scroll));
        },
        /** :2082-2132 — mình về chỗ hạng cũ, các hàng bị vượt lên một ô (số hạng cũ), cuộn giữa ô mình. */
        _prepare_rise: function (advance) {
            if (!this._my_rank_info || advance <= 0 || !this._my_row_cell) return {};
            if (!this._list_cells.length) return {};
            var p_slot = this._list_cells.indexOf(this._my_row_cell);
            if (p_slot < 0) return {};
            var cell_h = nodeOf(this._list_cells[0]).gh;
            var sep = this._separation();
            var row_h = cell_h + sep;
            var eff_adv = Math.min(advance, this._list_cells.length - 1 - p_slot);
            if (eff_adv <= 0) return {};
            var player_cell = this._list_cells[p_slot];
            var player_base_y = posY(player_cell);
            var displaced = [];
            var item_p = 1.0 / eff_adv;
            var drop_p = item_p * Math.max(0.01, this.domino_drop_ratio);
            var p_cursor = 0.0;
            for (var i = p_slot + eff_adv; i > p_slot; i--) {
                if (i < 0 || i >= this._list_cells.length) continue;
                var c = this._list_cells[i];
                if (!valid(c)) continue;
                var inf = this._row_infos[i];
                displaced.push({ cell: c, base_y: posY(c), start_p: p_cursor, end_p: Math.min(1.0, p_cursor + drop_p),
                    final_rank: inf.rank, shown: inf.rank - 1 });
                setPosY(c, posY(c) - row_h);
                cellCall(c, 'set_rank_number', [inf.rank - 1]);
                p_cursor += item_p;
            }
            this._last_shown_rank = this._my_rank_info.rank + eff_adv;
            setPosY(player_cell, player_base_y + eff_adv * row_h);
            setZ(player_cell, 1);
            var sc = real(this._scroll), viewport_h = sc ? sc.gh : 0.0;
            this._set_scroll_v(Math.max(this._scroll_top_floor(), (player_base_y + eff_adv * row_h) + LIST_PAD_TOP + cell_h / 2.0 - viewport_h / 2.0));
            return {
                player_cell: player_cell, player_base_y: player_base_y, advance: eff_adv, player_info: this._my_rank_info,
                row_h: row_h, cell_h: cell_h, viewport_h: viewport_h, displaced: displaced,
                final_refresh_indices: final_refresh_indices_for_rise(this._list_cells.length, p_slot, eff_adv)
            };
        },
        /** :2135-2163 — trượt lên (SINE IN_OUT, 1 + 0,05/bậc, kẹp [1, 3] s) rồi trả hàng về chỗ thật + xếp lại. */
        _run_rise: function (ctx, done) {
            var self = this;
            var player_cell = ctx.player_cell, player_base_y = ctx.player_base_y, advance = ctx.advance, row_h = ctx.row_h;
            var cell_h = ctx.cell_h, viewport_h = ctx.viewport_h, displaced = ctx.displaced;
            if (this._rise_tween && this._rise_tween.isValid()) this._rise_tween.kill();
            var rise_dur = clampf(this.rise_base_dur + this.rise_per_place * advance, this.rise_min_dur, this.rise_max_dur);
            this._rise_tween = MDTween.create(this.node);
            this._rise_tween.tweenMethod(function (p) {
                self._on_rise_tick(p, player_cell, player_base_y, advance, row_h, cell_h, viewport_h, displaced);
            }, 0.0, 1.0, rise_dur).setEase(MDTween.EASE.IN_OUT).setTrans(MDTween.TRANS.SINE);
            this._rise_tween.on('finished', function () {
                if (valid(player_cell)) {
                    setPosY(player_cell, player_base_y);
                    setZ(player_cell, 0);
                }
                for (var i = 0; i < displaced.length; i++) if (valid(displaced[i].cell)) setPosY(displaced[i].cell, displaced[i].base_y);
                queueSort(self._row_list);
                done();
            });
        },
        _on_rise_tick: function (p, player_cell, player_base_y, advance, row_h, cell_h, viewport_h, displaced) {   // :2166-2179
            var player_y = player_base_y + advance * row_h * (1.0 - p);
            setPosY(player_cell, player_y);
            this._set_scroll_v(Math.max(this._scroll_top_floor(), player_y + LIST_PAD_TOP + cell_h / 2.0 - viewport_h / 2.0));
            var passed = this._tick_displaced(p, row_h, displaced);
            if (this._my_rank_info && valid(this._my_cell)) {
                var r = this._my_rank_info.rank;
                var cur_rank = clampi((r + advance) - passed, r, r + advance);
                var shown_rank = (this._was_unranked && passed === 0) ? 0 : cur_rank;
                if (shown_rank !== this._last_shown_rank) {
                    this._last_shown_rank = shown_rank;
                    cellCall(this._my_cell, 'set_rank_number', [shown_rank]);
                }
            }
        },
        /** :2203-2221 — mỗi hàng bị vượt rơi một ô trong cửa sổ [start_p, end_p] của nó; trả số hàng đã rơi xong. */
        _tick_displaced: function (p, row_h, displaced) {
            var passed = 0;
            for (var i = 0; i < displaced.length; i++) {
                var d = displaced[i];
                if (!valid(d.cell)) continue;
                var crossed = p >= d.end_p;
                if (crossed) {
                    passed += 1;
                    setPosY(d.cell, d.base_y);
                } else if (p < d.start_p) {
                    setPosY(d.cell, d.base_y - row_h);
                } else {
                    var lp = (p - d.start_p) / (d.end_p - d.start_p);
                    setPosY(d.cell, d.base_y - row_h * (1.0 - lp));
                }
                var want_r = crossed ? int(d.final_rank) : int(d.final_rank) - 1;
                if (int(d.shown) !== want_r) {
                    d.shown = want_r;
                    cellCall(d.cell, 'set_rank_number', [want_r]);
                }
            }
            return passed;
        },
        _swap_rise_rows_to_final: function (ctx) {                              // :2226-2241
            if (!this.is_showing()) return;
            var refresh_indices = ctx.final_refresh_indices || [];
            for (var i = 0; i < refresh_indices.length; i++) {
                var row_index = refresh_indices[i];
                if (row_index < 0 || row_index >= this._list_cells.length) continue;
                var row_cell = this._list_cells[row_index];
                if (!valid(row_cell)) continue;
                this._finalize_rise_row(this._row_infos[row_index], row_cell);
            }
            var player_row_cell = ctx.player_cell || null, player_info = ctx.player_info || null;
            if (player_row_cell === this._my_row_cell && player_info && valid(this._my_cell) && this._my_cell !== this._my_row_cell) {
                this._finalize_rise_row(player_info, this._my_cell);
            }
        },
        _finalize_rise_row: function (info, cell) {                             // :2245-2248
            var pinfo = info.player_info || null;
            var shown_rank = (info.is_self && info.score <= 0) ? 0 : info.rank;
            cellCall(cell, 'set_entry', [shown_rank, !!info.is_self, this._display_name(pinfo), info.score]);
        },
        /** :2273-2285 — chạy số cá của ô (QUAD OUT, score_roll_dur). */
        _roll_score: function (cell, from_v, to_v, done) {
            if (this._score_tween && this._score_tween.isValid()) this._score_tween.kill();
            cellCall(cell, 'set_score', [from_v]);
            if (to_v <= from_v || this.score_roll_dur <= 0.0) { cellCall(cell, 'set_score', [to_v]); done(); return; }
            this._score_tween = MDTween.create(this.node);
            this._score_tween.tweenMethod(function (v) { cellCall(cell, 'set_score', [int(RC.roundG(v))]); }, from_v, to_v, this.score_roll_dur)
                .setEase(MDTween.EASE.OUT).setTrans(MDTween.TRANS.QUAD);
            this._score_tween.on('finished', done);
        },
        /** :2316-2323 — chờ tới mốc tuyệt đối target_sec của _clock_tween (đã qua / không có đồng hồ thì chạy ngay). */
        _await_abs: function (target_sec, done) {
            if (!this._clock_tween || !this._clock_tween.isValid()) { done(); return; }
            var left = target_sec - this._clock_tween.getTotalElapsedTime();
            if (left > 0.0) { MDUI.after(left, done); return; }
            done();
        },
        /** :2330-2396 — mình đã ở top 3: cá rơi vào số cá của ghế (rank_change_collection, Count2), số chạy sau 1 s. */
        _play_podium_count: function (slot) {
            var self = this, pod = this._pod(), i, sp;
            if (!this._my_rank_info || !pod) return;
            var mount = pod.get_collection_mount(slot + 1);
            if (!mount) { log('rank_activity_change_page_v2: ghe ' + (slot + 1) + ' thieu Info/Fish, mat hoat canh dem ca top 3'); return; }
            // g1 (:2338-2349 bay cá từ tim vào ghế) không port — nhánh control :2350-2381
            var inst = this._c_collections[slot];
            if (!inst || !valid(inst)) {
                inst = MDLayout.instance(COLLECTION_SCENE, mount);
                if (!inst) { log('thieu scene ' + COLLECTION_SCENE); return; }
                inst.setProp('z_index', 25);
                inst.setProp('offset_left', C_COLLECTION_OFFSET[0]);
                inst.setProp('offset_top', C_COLLECTION_OFFSET[1]);
                inst.setProp('offset_right', C_COLLECTION_OFFSET[0] + C_COLLECTION_SIZE);
                inst.setProp('offset_bottom', C_COLLECTION_OFFSET[1] + C_COLLECTION_SIZE);
                for (i = 1; i < 7; i++) {
                    sp = inst.find('Collection' + i);
                    if (sp) sp.setProp('scale', [0.3, 0.3]);
                }
                RC.relayout(inst);
                this._c_collections[slot] = inst;
            }
            for (i = 1; i < 7; i++) {                                           // :2370-2375 texture cá collect
                sp = inst.find('Collection' + i);
                if (sp) sp.setProp('texture', MDLayout.texRes(sp, COLLECT_FISH_ICON));
            }
            var ap = real(inst.find('CollectionAppear'));
            if (!ap || !ap.anim().has('Count2')) { log('rank_activity_change_page_v2: rank_change_collection thieu animation Count2'); return; }
            sound('RANK_SCORE_COUNT');
            ap.anim().play('Count2');
            if (this._win_increment > 0) {
                var to_v = this._my_rank_info.score;
                var from_v = Math.max(0, to_v - this._win_increment);
                pod.apply(slot + 1, this._display_name(this._my_rank_info.player_info), from_v);
                var gen_pc = this._ff_gen;
                MDUI.after(C_ROLL_DELAY, function () {                          // g1: 0,7333 + 0,2 + 0,4
                    var p2 = self._pod();
                    if (gen_pc !== self._ff_gen || !self.is_showing() || !p2) return;
                    p2.roll_fish(slot + 1, from_v, to_v, self.score_roll_dur);
                });
            }
        },
        /** :2508-2512 — vệt bay cá g1 (luôn rỗng ở nhóm control). */
        _reset_settle_trails: function () {
            for (var i = 0; i < this._settle_trails.length; i++) if (valid(this._settle_trails[i])) this._settle_trails[i].free();
            this._settle_trails = [];
        },
        /** :2559-2575 — chỉ số hàng đang nằm trong khung cuộn, xếp theo y. */
        _visible_cell_indices: function () {
            var result = [];
            if (!this._list_cells.length) return result;
            var cell_h = nodeOf(this._list_cells[0]).gh;
            var sc = real(this._scroll);
            var top = this._get_scroll_v(), bottom = top + (sc ? sc.gh : 0.0);
            for (var i = 0; i < this._list_cells.length; i++) {
                var c = this._list_cells[i];
                if (!valid(c)) continue;
                var cy = posY(c) + LIST_PAD_TOP;
                if (cy + cell_h > top && cy < bottom) result.push(i);
            }
            var cells = this._list_cells;
            result.sort(function (a, b) { return posY(cells[a]) - posY(cells[b]); });
            return result;
        },
        _display_name: function (pinfo) { return pinfo ? String(pinfo.nickname || '') : ''; },   // :2578-2579
        _find_self: function (infos) {                                          // :2582-2586
            for (var i = 0; i < infos.length; i++) if (infos[i] && infos[i].is_self) return infos[i];
            return null;
        },
        /** :2589-2595 — remove_child + add_child (JSB: giữ node qua retain / release). */
        _mount: function (cell, parent) {
            var n = cell.node || cell;
            parent = real(parent);
            if (!n || !parent || n.gParent === parent) return;
            if (n.retain) n.retain();
            if (n.gParent) n.gParent.gRemove(n);
            parent.gAdd(n);
            if (n.release) n.release();
            if (n.isControl && !n.isLayer && !parent.isContainer) n._anchorLayout();
            n.layoutTree();
            n.applyZ();
            MDLayout.markDirty();
        },
        /** destroy_child + dừng animation cây con trước (MDUI.destroy_child không dừng). */
        _free_child: function (c) {
            if (typeof MDAnim !== 'undefined' && MDAnim.release && c.node) MDAnim.release(c.node);
            this.destroy_child(c);
        },
        _clear_cells: function () {                                             // :2598-2611
            if (valid(this._my_cell) && this._my_cell !== this._my_row_cell) this._free_child(this._my_cell);
            this._my_cell = null;
            this._my_row_cell = null;
            this._fake_active = false;
            var i;
            for (i = 0; i < this._list_cells.length; i++) if (valid(this._list_cells[i])) this._free_child(this._list_cells[i]);
            this._list_cells = [];
            for (i = 0; i < this._podium_avatars.length; i++) {
                if (this._podium_avatars[i] && valid(this._podium_avatars[i])) this._free_child(this._podium_avatars[i]);
                this._podium_avatars[i] = null;
            }
        },
        /** :2616-2623 (mỗi khung) — ô nổi bám đúng chỗ hàng thật của mình trong danh sách. */
        _sync_fake_cell: function () {
            if (!this._fake_active) return;
            if (!(valid(this._my_cell) && valid(this._my_row_cell))) return;
            var sx = gpos(this._row_list)[0];
            var sy = gpos(this._scroll)[1] + posY(this._my_row_cell) + LIST_PAD_TOP - this._get_scroll_v();
            setGpos(this._my_cell, [sx, sy]);
        },
        _kill_flyout_tween_before_cell_destroy: function () {                   // :2645-2648
            if (this._rise_tween && this._rise_tween.isValid()) this._rise_tween.kill();
            this._rise_tween = null;
        },
        /** :2653-2669 — bật cuộn (kéo có quán tính, không đàn hồi), trả ô nổi về hàng thật, hiện "Tap to Continue". */
        _finish_and_enable_scroll: function () {
            var sc = real(this._scroll);
            if (sc) {
                sc.setProp('mouse_filter', 0);                                  // MOUSE_FILTER_STOP
                var h = RC.ScrollDragHelper.attach(sc, true);
                if (h) h.elastic_max_overscroll = 0.0;
            }
            if (this._fake_active) {
                this._fake_active = false;
                if (valid(this._my_row_cell) && this._my_rank_info) {
                    this._update_row_cell(this._my_rank_info, this._my_row_cell);
                    cellCall(this._my_row_cell, 'show_static');
                }
                if (valid(this._my_cell) && this._my_cell !== this._my_row_cell) {
                    this._kill_flyout_tween_before_cell_destroy();
                    this._free_child(this._my_cell);
                }
                this._my_cell = this._my_row_cell;
            } else if (this._my_on_podium && valid(this._my_cell) && this._my_cell !== this._my_row_cell) {
                this._kill_flyout_tween_before_cell_destroy();
                this._free_child(this._my_cell);
                this._my_cell = null;
            }
            this._reveal_tap_to_continue();
        },
        _reveal_tap_to_continue: function () {                                  // :2672-2677
            var tap = real(this._tap);
            if (!tap || !valid(tap) || tap.gvis) return;
            tap.setProp('visible', true);
            tap.setProp('modulate:a', 0.0);
            MDTween.create(this.node).tweenProperty(tap, 'modulate:a', 1.0, TAP_FADE_IN_DUR);
        },
        _format_hms: function (sec) { return formatHms(sec); },                 // :2680-2682
        on_escape: function () { this._dismiss(); return true; },               // :2687-2689
        _on_tap_pressed: function () { this._dismiss(); },                      // :2692-2693
        /** :2724-2729 — chạm Mask (ngoài danh sách / bục) = đóng. */
        _on_mask_input: function (event) {
            if (event && event.type === 'press') {
                this._dismiss();
                if (typeof MDInput !== 'undefined' && MDInput.accept_event) MDInput.accept_event();   // set_input_as_handled
            }
        },
        get_dlg_name: function () { return DLG_NAME; },                         // :2733-2734
        _dismiss: function () {                                                 // :2737-2748
            if (this._anim_active) {
                if (this._ff_ready && !this._ff_done && ab('leaderboard_anim', 'is_fast_forward_enabled', false)) {
                    logOnce('MDRankChangePage: leaderboard_anim=1 (tua nhanh) chua port');
                }
                return;
            }
            // Tracker: bỏ (track_btn_click CONTINUE)
            MDUI.hide(UI_NAME);
        }
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_change_page_v2.gd', RankActivityChangePageV2);

    return {
        RankActivityChangePageV2: RankActivityChangePageV2,
        UI_NAME: UI_NAME, COLLECT_FISH_ICON: COLLECT_FISH_ICON,
        /** Nguồn ngẫu nhiên [0, 1) cho câu khen "climb" (randi() % 4 + 1); null = Math.random. */
        setRandom: function (fn) { _rand = typeof fn === 'function' ? fn : Math.random; },
        _bezier_ease: bezier_ease,
        _final_refresh_indices_for_rise: final_refresh_indices_for_rise
    };
})();
