// FILE: src/jsGames/Meowdoku/MDBaseGamePage.js
/**
 * MDBaseGamePage — BaseGamePage gốc (scripts/module/game/view/base_game_page.gd, `class_name BaseGamePage extends
 * UIFrameWindow`), PHẦN 1 = dòng 1-4450. Phần 2 (dòng 4451-8506) ở MDBaseGamePage2.js gắn thêm hàm vào prototype +
 * _init2(); game_page.gd = MDGamePage (MDBaseGamePage.Page.extend). Ba file chung MỘT đối tượng: biến thành viên / hàm
 * giữ đúng tên GDScript (snake_case, cả dấu _ đầu).
 *
 * Quy ước:
 *  - Vector2 -> [x, y]; Vector2i ô bàn -> {x: hàng, y: cột}; Dictionary khoá Vector2i -> object khoá "r_c" (vkey);
 *    khoá chuỗi "%d_%d" của _like_hand_state giữ nguyên như gốc.
 *  - @onready = node MDLayout (có thể là chỗ giữ Lazy); hàm script của node: so(node).method(...).
 *  - Callable(self, "tên") ổn định (connect / disconnect / is_connected khớp nhau giữa 3 file): this._mdBind('tên').
 *  - Handler mình nối vào MDAds.ad_rewarded / ad_closed (lambda của trang) ghi ở this._self_ad_cbs [{sig, fn}] để
 *    _disconnect_self_reward_callbacks (phần 2, base_game_page.gd:7585-7593) gỡ được (thay get_connections()).
 *  - await -> callback (done cuối): _await_mouse_completion_anim_if_needed(done(bool)),
 *    _eval_start_interstitial / _compute_start_interstitial(params, pos, dry_run, done(dict)) (bỏ tham số mặc định được),
 *    _play_win_toast_and_wait(done(bool)), _on_wrong_guess(r, c, skip, from_draft, done?), _apply_draft_wrong_cats(cells,
 *    done?). Coroutine không ai chờ (chạy nền bằng callback): _refresh_ad_unavailable_badge, _request_reward_for_tool,
 *    _run_mouse_tool_flow. Gọi sang phần 2: _play_misplace_conflict_anim(r, c, conflict_pos {x,y}, done(bool)).
 *  - A/B: gọi MDAB.<cfg> (giá trị chốt nhóm control); thiếu MDAB thì dùng giá trị control ghi cạnh.
 *  - GameState -> MDState (tên gốc); thiếu module / hàm thì bỏ qua (test).
 * Bỏ: Tracker (trừ thống kê ván inc_stat / get_stat -> MDTracker, ảnh hưởng tools_used / step_used / win toast),
 * HelpshiftManager, cheat (_cmd_*, debug_force_free_tool), log debug (_on_cell_changed_for_today_stats_log).
 * Không port: BulletsArea (barrage_func = 0 -> GameBarrageLogic.MODE_DISABLED, phiên đạn không bao giờ bật) -> null.
 */
var MDBaseGamePage = (function () {
    // ------------------------------------------------------------------ hằng / enum gốc
    // cell_state.gd:34-64
    var CellState = { EMPTY: 0, CAT: 1, MARK: 2, ERROR: 3, DRAFT_CROSS: 4, DRAFT_CAT: 5, LOCKED_MARK: 6 };
    CellState.is_blank = function (s) { return s === 0 || s === 4 || s === 5; };
    CellState.is_draft = function (s) { return s === 4 || s === 5; };
    CellState.is_cross = function (s) { return s === 2 || s === 3 || s === 6; };
    // level_kind.gd
    var LevelKind = { MAIN: 1, GOLDEN_FISH_HARD: 2, GOLDEN_FISH_INSERT: 3 };
    // tool_kind.gd
    var ToolKind = { LOCATE: 'locate', HINT: 'hint', MOUSE: 'mouse', DRAFT: 'draft' };
    // board_view.gd:70
    var ChangeSource = { USER_ACTION: 0, RESTORE: 1, LOCATE: 2, HINT: 3, UNDO: 4, PREFILL: 5, AUTO_COMPLETE: 6,
        DRAFT_APPLY: 7, INTEGRITY_HEAL: 8, MOUSE: 9, DRAFT_ROLLBACK: 10, FULL_MARK_AUTO_CROSS: 11 };
    // base_game_page.gd:3073 / :3175 / :5690
    var LikeHandAnim = { LIKE: 0, CLAP: 1, BLOW_TRUMPET: 2, STAR_EYE_CAT: 7 };
    var LIKE_HAND_ANIM_NAMES = { 0: 'Like', 1: 'Clap', 2: 'BlowTrumpet', 7: 'LikeHand_7' };
    var LikeHandTrigger = { PLAYER_DOUBLE_TAP: 0, LOCATE: 1, HINT_R1_APPLY: 2 };
    var ToolLayout = { NORMAL: 0, DRAFT_ON: 1 };
    // tracker.gd:227-246, :266-298 (giá trị chuỗi dùng làm khoá / nguồn thưởng)
    var GameType = { NORMAL: 'normal', DAILY: 'daily', GOLDEN_FISH: 'golden_fish' };
    var AdPos = { PROPS_NORMAL_HINT: 'props_normal_hint', PROPS_NORMAL_LOCATE: 'props_normal_locate',
        PROPS_NORMAL_MOUSE: 'props_normal_mouse', PROPS_NORMAL_DRAFT: 'props_normal_draft' };
    // Godot Node: NOTIFICATION_APPLICATION_FOCUS_IN / _OUT
    var NOTIFICATION_APPLICATION_FOCUS_IN = 2016, NOTIFICATION_APPLICATION_FOCUS_OUT = 2017;

    // base_game_page.gd:24-39
    var RULE_ICON_TEXT_FONT_SIZE = 30, RULE_ICON_TEXT_LINE_SPACING_1 = -4, RULE_ICON_TEXT_LINE_SPACING_REST = -8;
    var RULE_ICON_TEXT_BOX_TOP = 34.0, RULE_ICON_TEXT_BOX_BOTTOM = 166.0;
    // PANDOKU: thẻ luật dọc (nền thẻ cắt từ mockup gồm hình minh hoạ, rule_info_bar_v0.json); chữ giữa dải dưới hình
    // mockup D (anh chọn 1a 01/11): 3 thẻ tre liền nhau cao 292; chữ Nunito Black nâu cỡ 34 nén 0,86, bước dòng 33, tâm
    // khối chữ = đỉnh thẻ + 226; bề ngang hộp chữ riêng từng thẻ để bẻ dòng như mockup ("1 Panda / per color"). Khung tre
    // ôm bàn vuông 772: lề ảnh khung trái / trên / phải / dưới (tools/md_panda.py BOARD_D frame_out)
    var PANDA_RULE_CARDS = [[31.0, 370.0], [370.0, 711.0], [711.0, 1052.0]], PANDA_CARD_TOP = 14.0, PANDA_CARD_H = 292.0,
        PANDA_RULE_TEXT_CY = 226.0, PANDA_RULE_TEXT_W = [180.0, 300.0, 300.0], PANDA_RULE_TEXT_DX = 3.0,
        PANDA_RULE_SX = 0.86, PANDA_RULE_LINE_SPACING = -12, PANDA_FRAME_OUT = [17.0, 15.0, 17.0, 17.0],   // 16/11 tre mảnh (md_panda frame_out)
        PANDA_RULE_COLOR = [0.271, 0.114, 0.016, 1], PANDA_RULE_FONT = { k: 'font', w: 900, sg: 0, ss: 0, emb: 0 },
        PANDA_RULE_FS = 34;
    var RULE_ICON_TEXT_LETTER_SPACING_1 = -1, RULE_ICON_TEXT_LETTER_SPACING_2 = 0, RULE_ICON_TEXT_LETTER_SPACING_3 = 0;
    var RULE_HL_PERIOD = 0.6, RULE_HL_FLOOR = 0.4;                               // :168-169
    var MOUSE_STEP_INTERVAL_SEC = 0.85, MOUSE_MARK_ANIM_SEC = 1.2, MOUSE_CAT_ANIM_SEC = 2.0;   // :279-284
    var MOUSE_MARK_ANIM = 'MouseAppear1', MOUSE_LAST_MARK_ANIM = 'MouseAppear2', MOUSE_CAT_ANIM = 'MouseAppear3';
    var DRAFT_UI_LOCK_SEC = 0.3;                                                 // :360
    var IDLE_HINT_REPEAT_PLAY_SEC = 10.0;                                        // :388
    var FILL_RECHECK_MIN_INTERVAL_SEC = 5.0;                                     // :924
    var NET_POLL_INTERVAL_SEC = 1.0;                                             // :1021
    var MOUSE_UNLOCK_LEVEL = 21;                                                 // :1138
    var DRAFT_MIN_LEVEL = 21;                                                    // :2088
    var BANNER_TOP_WHITELIST = ['game', 'daily_game', 'setting'];                // :1701-1703 UiName
    // PANDOKU: bàn 896 đv như mockup (gốc 1008)
    var FIXED_BOARD_WIDTH = 772.0, BOARD_ENLARGE_FACTOR = 1.0, BOARD_ENLARGE_MIN_SIZE = 8;   // :2992-2998 (PANDOKU D: bàn vuông 772, gốc 896 / 1.04167)
    // PANDOKU 16/11 (anh: "bàn chơi mở rộng tối đa bên ngang ... to nhất có thể"): cạnh bàn = chỗ VBox còn lại khi mọi khối
    // khác ở cỡ tối thiểu, tối đa 1080 - 2 x lề 13 - tre 17 x 2 (khổ 1920 ra 884, máy cao 20:9 chạm 1020)
    var PANDA_BOARD_MAX = 1020.0, PANDA_BOARD_MIN = 600.0;
    // PANDOKU 16/11 (_md_fit_tools): vòng gỗ công cụ ở scale 1 rộng PANDA_RING_D đv (nút 210 x vòng 369 / khung 440), tâm
    // vòng thấp hơn tâm nút PANDA_RING_DY (md_panda ring_dy); chừa trên (khung tre) / dưới (dải quảng cáo); giữa hai vòng
    // cạnh nhau tối thiểu PANDA_TOOL_GAP
    var PANDA_RING_D = 176.0, PANDA_RING_DY = 8.5 / 1.38, PANDA_TOOL_CLEAR = [12.0, 4.0], PANDA_TOOL_GAP = 24.0,
        PANDA_TOOL_K_MIN = 1.0, PANDA_TOOL_K_MAX = 1.5,
        PANDA_TOOL_BTNS = ['RevealCtrl/RevealBtn', 'HintCtrl/HintBtn', 'MouseCtrl/MouseBtn', 'DraftCtrl/DraftBtn'];
    var LIKE_HAND_POOL_MAX = 5, LIKE_HAND_Y_OFFSET = -80.0, LIKE_HAND_MARGIN = 185.0, MARGIN_SPINE = 100.0;   // :3083, :3132-3137
    var OPERABLE_DELTA_CAP_SEC = 0.1;                                            // :6515 (phần 2, dùng ở _process)
    // :3181-3189 nhịp / số lần bàn tay "Like" theo cỡ bàn
    var LIKE_HAND_CONFIG_BY_SIZE = {
        6: { min_interval: 30.0, max_triggers: 2 }, 7: { min_interval: 30.0, max_triggers: 2 },
        8: { min_interval: 40.0, max_triggers: 3 }, 9: { min_interval: 40.0, max_triggers: 3 },
        10: { min_interval: 40.0, max_triggers: 3 }, 11: { min_interval: 40.0, max_triggers: 3 },
        12: { min_interval: 40.0, max_triggers: 3 }
    };
    var MISSED_CROSS_DELAY_SEC = 10.0, MISSED_CROSS_DEFER_MARGIN_SEC = 0.02;    // :3437, :3518
    // PANDOKU 16/11 (anh: "thỉnh thoảng vẫn thấy con gấu nhỏ nhảy ra trên bàn ... bỏ đi"): khen MISSED_CROSS (gấu mắt sao
    // LikeHand_7 bật lên khi X bù vùng của gấu đặt > 10 s trước, bàn >= 6) TẮT hẳn — khỏi hẹn giờ quyết định mỗi cú X;
    // md_panda bỏ skeleton LikeHand_7 + ảnh gấu mắt sao
    var MD_MISSED_CROSS_ON = false;
    // ThumbUpConfig.Feedback (thumb_up_config.gd) + _FEEDBACK_ARBITRATION_ORDER (:3604-3608)
    var Feedback = { BLOW_TRUMPET: 0, CLAP: 1, LIKE: 2, MISSED_CROSS: 3 };
    var FEEDBACK_ARBITRATION_ORDER = [Feedback.BLOW_TRUMPET, Feedback.CLAP, Feedback.LIKE];
    // tracker.gd:309-317 (giá trị chuỗi dùng trong logic trang, vd params._tracker_status)
    var GameStatus = { NEW: 'new', CONTINUE: 'continue', RESTART: 'restart', REPLAY: 'replay' };
    // misplace_reaction_config.gd:28, inter_prob_config.gd:73-91 (dự phòng khi thiếu MDAB)
    var CONFLICT_ANIM_DURATION_SEC = 1.25, PERCENT_NO_CUT = 100;
    // board_view.gd:6-9 (dự phòng intrinsic_size_for)
    var BOARD_PADDING = 0, SLOT_PX = 100 + 2 * 1.6;   // PANDOKU D: như MDBoardView (lề 0, khe ô 1,6)
    // rule_info_bar_v0.tscn / Roboto-medium.tres (FontVariation, variation_opentype wght 500)
    var RULE_BAR_V0_SCENE = 'rule_info_bar_v0', LIKE_HAND_SCENE = 'game_like_hand';
    var AUTO_FIT_SCRIPT = 'scripts/module/ui/extensions/auto_fit_label.gd';

    // ------------------------------------------------------------------ tiêm cho test
    var _random = Math.random;
    var _ticks = function () { return Date.now(); };               // Time.get_ticks_msec
    var _unixMs = function () { return Date.now(); };              // Time.get_unix_time_from_system() * 1000

    // ------------------------------------------------------------------ tiện ích
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    /** Dictionary.get(k, mặc định) */
    function dget(d, k, dv) { return has(d, k) ? d[k] : dv; }
    function isEmptyDict(d) {
        if (!d) return true;
        for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) return false;
        return true;
    }
    function dupDict(d) { var o = {}; for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) o[k] = d[k]; return o; }
    /** int() GDScript: cắt phần lẻ về 0 */
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    /** roundi / round(): nửa xa 0 */
    function roundi(v) { return v < 0 ? -Math.round(-v) : Math.round(v); }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function isEqualApprox(a, b) {
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }
    function vkey(r, c) { return r + '_' + c; }
    function vparse(k) { var i = String(k).indexOf('_', 1); return { x: +k.substring(0, i), y: +k.substring(i + 1) }; }
    function randi() { return Math.floor(_random() * 4294967296); }
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }

    // ---- node
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node MDLayout của x (x có thể là node, chỗ giữ Lazy, hoặc đối tượng script có .node). */
    function nodeOf(x) { return x && x.gName === undefined && x.node ? x.node : x; }
    /** Đối tượng script của node (BottomTools, BoardView, HintOverlay...); x đã là đối tượng script thì trả chính nó. */
    function so(x) {
        if (!x) return null;
        if (x.gName === undefined && !x.lazy) return x;
        var n = real(x);
        return n ? (n.sobj || null) : null;
    }
    /** get_global_transform_with_canvas() * (size * 0.5): tâm Control trên canvas (px Godot, y xuống). */
    function centerGlobal(n) {
        var S = MDLayout.stageScale(), vh = MDLayout.view()[1];
        var w = n.convertToWorldSpace(cc.p(n.gw * 0.5, n.gh * 0.5));
        return [w.x / S, vh - w.y / S];
    }
    /** Rect2 -> [x, y] (nhận [x, y, w, h] / {x, y} / {position}). */
    function rectXY(r) {
        if (!r) return [0, 0];
        if (r.length >= 2) return [r[0], r[1]];
        if (r.position) return [r.position[0], r.position[1]];
        return [r.x || 0, r.y || 0];
    }
    /** Vector2i(r, c) in mảng ô {x, y} */
    function containsCell(list, r, c) {
        for (var i = 0; i < list.length; i++) if (list[i].x === r && list[i].y === c) return true;
        return false;
    }
    function vis(n) {
        if (!n) return false;
        if (n.lazy) return n.real ? n.real.gvis : n.P.visible !== false;
        return n.gvis;
    }
    /** is_connected trên signal của node MDLayout (cả chỗ giữ lười). */
    function isConn(n, sig, fn) {
        if (!n) return false;
        if (n.lazy && !n.real) {
            for (var i = 0; i < n.hs.length; i++) if (n.hs[i][0] === sig && n.hs[i][1] === fn) return true;
            return false;
        }
        n = real(n);
        var h = n && n.handlers ? n.handlers[sig] : null;
        return !!(h && h.indexOf(fn) >= 0);
    }
    /** connect(fn, CONNECT_ONE_SHOT) trên signal của node. */
    function onceNode(n, sig, fn) {
        n = real(n);
        var w = function () { n.off(sig, w); fn.apply(null, arguments); };
        n.on(sig, w);
        return w;
    }
    /** is_connected trên signal của module (MDUI.events / MDState / MDPurchase: on / off / has). */
    function sigHas(em, sig, fn) {
        if (!em) return false;
        if (typeof em.has === 'function') return !!em.has(sig, fn);
        if (typeof em.is_connected === 'function') return !!em.is_connected(sig, fn);
        var h = em.handlers ? em.handlers[sig] : null;
        return !!(h && h.indexOf(fn) >= 0);
    }

    // ---- module ngoài (gọi lúc chạy, không lúc nạp file)
    function gcall(g, m, dv, args) {
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    function MS() { return typeof MDState !== 'undefined' ? MDState : null; }
    function MP() { return typeof MDPurchase !== 'undefined' ? MDPurchase : null; }
    function ads() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    /** GameState.m(...) -> MDState.m(...); thiếu thì undefined. */
    function st(m) { return gcall(MS(), m, undefined, Array.prototype.slice.call(arguments, 1)); }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...) ; dv = kết quả nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, dv, Array.prototype.slice.call(arguments, 3)); }
    function abDbgOff(cfg) { return !!gcall(abCfg(cfg), 'is_debug_disabled', false); }
    function curLevel() { return int(st('get_current_level') || 0); }
    /** Tracker.inc_stat / get_stat (tracker.gd:479-487): thống kê ván, có hệ quả trong game -> MDTracker. */
    function trkInc(key, d) {
        var T = typeof MDTracker !== 'undefined' ? MDTracker : null;
        gcall(T, 'inc_stat', null, [key, d === undefined ? 1 : d]);
    }
    function trkGet(key) {
        var T = typeof MDTracker !== 'undefined' ? MDTracker : null;
        return int(gcall(T, 'get_stat', 0, [key]) || 0);
    }
    /** VibrateManager.play_at(Pos.X) (vibrate_manager.gd:178-194): TOOL_USE = LEVEL4 {d 200 ms, a 50} (:161, :232-251);
     *  OPTIONS_BTN cond VIBRATE_ADD (vibrate_add = 0) -> không rung. */
    function vibAt(pos) {
        var H = typeof MDHaptic !== 'undefined' ? MDHaptic : null;
        if (!H) return;
        if (typeof H.play_at === 'function') { H.play_at(pos); return; }
        if (pos === 'TOOL_USE' && typeof H.vibrate === 'function') H.vibrate(200, 50);
    }
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    /** Toast.popup(msg, node) (ui/common/toast.gd:15-22) */
    function toast(msg, node) {
        if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(msg, node);
        else log('MDBaseGamePage toast: ' + msg);
    }
    function tr(key) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(key) : key; }
    /** AwardManager.dispatch([AwardItem.make(kind, n)], DisplayType.DIRECT, source) (award_item.gd:24-29). */
    function awardDispatch(kind, count, source) {
        var A = typeof MDAward !== 'undefined' ? MDAward : null;
        if (!A || typeof A.dispatch !== 'function') { log('MDBaseGamePage: thieu MDAward.dispatch (' + kind + ')'); return; }
        var item = typeof A.make === 'function' ? A.make(kind, count) : { kind: kind, frame_id: 0, count: count, category: 0 };
        A.dispatch([item], A.DisplayType && A.DisplayType.DIRECT !== undefined ? A.DisplayType.DIRECT : 0, source);
    }

    /**
     * Timer gốc (Root/ClockTimer, wait_time 0.5): MDLayout chưa có kiểu Timer -> gắn start([giây]) / stop() /
     * is_stopped() / set_paused() / get_time_left() lên node, phát 'timeout' (signal .tscn tự gọi sobj method).
     */
    function timerize(n) {
        n = real(n);
        if (!n || n._mdTimerOn) return n;
        n._mdTimerOn = true;
        n._mdTimer = null;
        n._mdPaused = false;
        n.wait_time = typeof n.P.wait_time === 'number' ? n.P.wait_time : 1.0;
        n.one_shot = !!n.P.one_shot;
        n.start = function (sec) {
            if (sec > 0) n.wait_time = sec;
            if (n._mdTimer) n._mdTimer.cancel();
            var t = MDUI.after(n.wait_time, function () {
                if (n._gdead) { t.cancel(); n._mdTimer = null; return; }
                if (n.one_shot) n._mdTimer = null;
                n.emit('timeout');
            }, n.one_shot ? 0 : n.wait_time);
            t.paused = n._mdPaused;
            n._mdTimer = t;
        };
        n.stop = function () { if (n._mdTimer) { n._mdTimer.cancel(); n._mdTimer = null; } };
        n.is_stopped = function () { return !n._mdTimer; };
        n.set_paused = function (p) { n._mdPaused = !!p; if (n._mdTimer) n._mdTimer.paused = n._mdPaused; };
        n.is_paused = function () { return n._mdPaused; };
        n.get_time_left = function () { return n._mdTimer ? Math.max(0, n._mdTimer.left) : 0; };
        return n;
    }

    /** add_theme_font_override("font", FontVariation): tài nguyên font thêm vào bảng R của scene (yêu cầu engine). */
    function setFontOverride(node, f) {
        var sc = node.sc, R = sc.R, idx = -1, i;
        if (Array.isArray(R)) {
            for (i = 0; i < R.length; i++) if (R[i] === f) { idx = i; break; }
            if (idx < 0) { R.push(f); idx = R.length - 1; }
        } else {
            for (var k in R) if (R.hasOwnProperty(k) && R[k] === f) { idx = k; break; }
            if (idx < 0) { idx = '_mdf' + f.sg; R[idx] = f; }
        }
        node.setProp('theme_override_fonts/font', { $: idx });
    }

    // ------------------------------------------------------------------ lớp thuần port kèm
    /** QueendokuCore (gameplay/core/queendoku_core.gd:1-129) */
    var QueendokuCore = {
        Rule: { NONE: 0, SAME_COLOR: 1, SAME_LINE: 2, NO_TOUCH: 3 },
        // :14-42
        find_conflicts: function (board, size, regions) {
            var errors = {}, pieces = [], r, c, i, j;
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (board[r][c] === CellState.CAT) pieces.push({ x: r, y: c });
            for (i = 0; i < pieces.length; i++) {
                for (j = i + 1; j < pieces.length; j++) {
                    var a = pieces[i], b = pieces[j], conflict = false;
                    if (a.x === b.x) conflict = true;
                    else if (a.y === b.y) conflict = true;
                    else if (Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1) conflict = true;
                    else if (regions[a.x][a.y] === regions[b.x][b.y]) conflict = true;
                    if (conflict) { errors[a.x + ',' + a.y] = true; errors[b.x + ',' + b.y] = true; }
                }
            }
            return errors;
        },
        // :46-56
        _classify_pair: function (a, b, regions) {
            if (regions[a.x][a.y] === regions[b.x][b.y]) return 1;
            if (a.x === b.x || a.y === b.y) return 2;
            if (Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1) return 3;
            return 0;
        },
        // :59-72
        classify_violation: function (r, c, placed_cats, regions) {
            var here = { x: r, y: c }, best = 0;
            for (var i = 0; i < placed_cats.length; i++) {
                var k = QueendokuCore._classify_pair(here, placed_cats[i], regions);
                if (k !== 0 && (best === 0 || k < best)) {
                    best = k;
                    if (best === 1) return best;
                }
            }
            return best;
        },
        // :76-107
        find_priority_conflict_cat: function (r, c, placed_cats, regions) {
            var here = { x: r, y: c }, best = null, best_rule = 0, best_dist = 0, best_same_row = false;
            for (var i = 0; i < placed_cats.length; i++) {
                var cat = placed_cats[i];
                var rule = QueendokuCore._classify_pair(here, cat, regions);
                if (rule === 0) continue;
                var d = Math.abs(cat.x - r) + Math.abs(cat.y - c), same_row = cat.x === r, better = false;
                if (best === null) better = true;
                else if (rule < best_rule) better = true;
                else if (rule === best_rule) {
                    if (d < best_dist) better = true;
                    else if (d === best_dist && same_row && !best_same_row) better = true;
                }
                if (better) { best = cat; best_rule = rule; best_dist = d; best_same_row = same_row; }
            }
            return best ? { x: best.x, y: best.y } : { x: -1, y: -1 };
        },
        // :110-118
        cells_excluded_by_cat: function (cat, size, regions) {
            var out = [];
            for (var r = 0; r < size; r++) {
                for (var c = 0; c < size; c++) {
                    if (r === cat.x && c === cat.y) continue;
                    if (QueendokuCore._classify_pair({ x: r, y: c }, cat, regions) !== 0) out.push({ x: r, y: c });
                }
            }
            return out;
        },
        // :121-129
        is_complete: function (board, size, regions) {
            var piece_count = 0;
            for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) if (board[r][c] === CellState.CAT) piece_count += 1;
            if (piece_count !== size) return false;
            return isEmptyDict(QueendokuCore.find_conflicts(board, size, regions));
        }
    };

    /** GameScoreModel (gameplay/model/game_score_model.gd) */
    function GameScoreModel() { this.score = 0; this.combo = 0; this.max_combo = 0; }
    GameScoreModel.prototype = {
        add_combo: function () { this.combo += 1; if (this.combo > this.max_combo) this.max_combo = this.combo; },
        reset_combo: function () { this.combo = 0; },
        add_score: function (gain) { this.score += gain; },
        reset_all: function () { this.score = 0; this.combo = 0; this.max_combo = 0; },
        to_dict: function () { return { score: this.score, combo: this.combo, max_combo: this.max_combo }; },
        restore: function (d) {
            this.score = int(dget(d, 'score', 0));
            this.combo = int(dget(d, 'combo', 0));
            this.max_combo = int(dget(d, 'max_combo', this.combo));
        }
    };

    /** HintMutex (game/view/hint_mutex.gd) */
    function HintMutex() { this._active_id = ''; }
    HintMutex.prototype = {
        try_acquire: function (hint_id) {
            if (this._active_id !== '') { log("[HintMutex] '" + hint_id + "' blocked by active '" + this._active_id + "'"); return false; }
            this._active_id = hint_id;
            return true;
        },
        release: function (hint_id) { if (this._active_id === hint_id) this._active_id = ''; },
        is_active: function () { return this._active_id !== ''; },
        get_active_id: function () { return this._active_id; }
    };

    /** RandomNumberGenerator (randomize() gieo ngẫu nhiên: chuỗi cụ thể của PCG không quan trọng). */
    function RNG() {}
    RNG.prototype = {
        randomize: function () {},
        randi_range: function (a, b) { return a + Math.floor(_random() * (b - a + 1)); },
        randf: function () { return _random(); },
        randi: function () { return randi(); }
    };

    /** MouseToolSelector (game/mouse_tool_selector.gd) — ô = {x: hàng, y: cột}. */
    var MouseToolSelector = {
        BUCKET_UNSOLVED_REGION: 'unsolved_region', BUCKET_SOLVED_REGION: 'solved_region',
        BUCKET_CAT_EMPTY: 'cat_empty', BUCKET_CAT_MARKED: 'cat_marked',
        select_targets: function (board, solution, regions, rng, max_steps) {
            if (max_steps === undefined) max_steps = 3;
            var result = [];
            if (max_steps <= 0 || !board.length || solution.length !== board.length || regions.length !== board.length) return result;
            var size = board.length, regions_with_cat = {}, r, c;
            for (r = 0; r < size; r++) {
                var br = board[r], rr = regions[r];
                if (br.length !== size || rr.length !== size) return result;
                for (c = 0; c < size; c++) if (int(br[c]) === CellState.CAT) regions_with_cat[rr[c]] = true;
            }
            var unsolved_region = [], solved_region = [], cat_empty = [], cat_marked = [];
            for (r = 0; r < size; r++) {
                var board_row = board[r], solution_row = solution[r], region_row = regions[r];
                if (solution_row.length !== size) return result;
                for (c = 0; c < size; c++) {
                    var state = int(board_row[c]), cell = { x: r, y: c };
                    if (solution_row[c]) {
                        if (CellState.is_blank(state)) cat_empty.push(cell);
                        else if (state === CellState.MARK) cat_marked.push(cell);
                        continue;
                    }
                    if (!CellState.is_blank(state)) continue;
                    if (has(regions_with_cat, region_row[c])) solved_region.push(cell); else unsolved_region.push(cell);
                }
            }
            MouseToolSelector._shuffle_bucket(unsolved_region, rng);
            MouseToolSelector._shuffle_bucket(solved_region, rng);
            MouseToolSelector._shuffle_bucket(cat_empty, rng);
            MouseToolSelector._shuffle_bucket(cat_marked, rng);
            if (MouseToolSelector._append_non_cat_bucket(result, unsolved_region, 'unsolved_region', max_steps)) return result;
            if (MouseToolSelector._append_non_cat_bucket(result, solved_region, 'solved_region', max_steps)) return result;
            if (result.length) return result;
            if (cat_empty.length) result.push({ cell: cat_empty[0], is_cat: true, bucket: 'cat_empty' });
            else if (cat_marked.length) result.push({ cell: cat_marked[0], is_cat: true, bucket: 'cat_marked' });
            return result;
        },
        _append_non_cat_bucket: function (result, bucket, bucket_name, max_steps) {
            for (var i = 0; i < bucket.length; i++) {
                result.push({ cell: bucket[i], is_cat: false, bucket: bucket_name });
                if (result.length >= max_steps) return true;
            }
            return false;
        },
        _shuffle_bucket: function (bucket, rng) {
            for (var i = bucket.length - 1; i > 0; i--) {
                var j = rng.randi_range(0, i), tmp = bucket[i];
                bucket[i] = bucket[j];
                bucket[j] = tmp;
            }
        }
    };

    /**
     * GameBarrageLogic (game/core/game_barrage_logic.gd): đồng hồ / hạn mức đợt đạn. make_wave chỉ trả [] — nhóm
     * control (barrage_func = 0) luôn MODE_DISABLED nên không bao giờ dựng đợt (mẫu + biệt danh robot không port).
     */
    var MODE_DISABLED = 0, MODE_SINGLE = 1, MODE_MULTI = 2;
    function GameBarrageLogic() { this._used_level_keys = {}; this.reset(); }
    GameBarrageLogic.FIRST_ATTEMPT_DELAY_SEC = 60.0;
    GameBarrageLogic.NEXT_ATTEMPT_DELAY_SEC = 60.0;
    GameBarrageLogic.QUIET_PERIOD_SEC = 20.0;
    GameBarrageLogic.LEVEL_WAVE_LIMIT = 2;
    GameBarrageLogic.MODE_DISABLED = MODE_DISABLED;
    GameBarrageLogic.MODE_SINGLE = MODE_SINGLE;
    GameBarrageLogic.MODE_MULTI = MODE_MULTI;
    GameBarrageLogic.FULLSCREEN_AD_PLACEMENTS = ['reward', 'interstitial'];
    GameBarrageLogic.DAILY_TEMPLATE_KEYS = ['GAME_PAGE_BULLET_DAILY_1', 'GAME_PAGE_BULLET_DAILY_2',
        'GAME_PAGE_BULLET_DAILY_3', 'GAME_PAGE_BULLET_DAILY_4'];
    // :55-63
    GameBarrageLogic.resolve_mode = function (is_main_level, is_single_mode, is_multi_mode) {
        if (!is_main_level) return MODE_DISABLED;
        if (is_single_mode) return MODE_SINGLE;
        if (is_multi_mode) return MODE_MULTI;
        return MODE_DISABLED;
    };
    GameBarrageLogic.is_fullscreen_ad_placement = function (pid) { return GameBarrageLogic.FULLSCREEN_AD_PLACEMENTS.indexOf(pid) >= 0; };
    GameBarrageLogic.is_daily_key = function (key) { return GameBarrageLogic.DAILY_TEMPLATE_KEYS.indexOf(key) >= 0; };
    GameBarrageLogic.prototype = {
        reset: function () {                                                       // :70-77
            this._elapsed_sec = 0.0;
            this._last_action_sec = 0.0;
            this._next_attempt_sec = GameBarrageLogic.FIRST_ATTEMPT_DELAY_SEC;
            this._displayed_count = 0;
            this._started_wave_count = 0;
            this._used_level_keys = {};
            this._last_clock_msec = -1;
        },
        start_clock: function (now_msec) { this._last_clock_msec = now_msec; },
        sync_clock: function (now_msec, ad_active) {                               // :84-91
            if (this._last_clock_msec < 0) { this._last_clock_msec = now_msec; return; }
            var delta_sec = Math.max(0, now_msec - this._last_clock_msec) / 1000.0;
            this._last_clock_msec = now_msec;
            if (!ad_active) this.advance(delta_sec);
        },
        advance: function (delta_sec) { this._elapsed_sec += Math.max(0.0, delta_sec); },
        record_action: function () { this._last_action_sec = this._elapsed_sec; },
        is_attempt_due: function () {
            return this._elapsed_sec >= this._next_attempt_sec &&
                this._elapsed_sec - this._last_action_sec >= GameBarrageLogic.QUIET_PERIOD_SEC;
        },
        record_attempt: function () { this._next_attempt_sec = this._elapsed_sec + GameBarrageLogic.NEXT_ATTEMPT_DELAY_SEC; },
        make_wave: function (mode) { return []; },                                // AB barrage_func: chỉ nhánh control (0)
        record_displayed: function (key) { this._displayed_count += 1; this._used_level_keys[key] = true; },
        release_reserved: function (key) { delete this._used_level_keys[key]; },
        get_elapsed_sec: function () { return this._elapsed_sec; },
        get_next_eligible_sec: function () {
            return Math.max(this._next_attempt_sec, this._last_action_sec + GameBarrageLogic.QUIET_PERIOD_SEC);
        },
        get_started_wave_count: function () { return this._started_wave_count; },
        has_remaining_wave_quota: function () { return this._started_wave_count < GameBarrageLogic.LEVEL_WAVE_LIMIT; },
        get_displayed_count: function () { return this._displayed_count; },
        get_used_level_keys: function () { return Object.keys(this._used_level_keys); }
    };

    /** WinToastTier (game/win_toast/win_toast_tier.gd) */
    var WinToastTier = {
        TIER_NONE: -1, TIER_PERFECT: 0, TIER_P5: 1, TIER_P10: 2, TIER_P20: 3,
        _THRESHOLDS: {
            6: { p5: 16, p10: 20, p20: 30 }, 7: { p5: 30, p10: 32, p20: 36 }, 8: { p5: 25, p10: 32, p20: 40 },
            9: { p5: 28, p10: 35, p20: 45 }, 10: { p5: 30, p10: 38, p20: 50 }, 11: { p5: 60, p10: 65, p20: 71 },
            12: { p5: 70, p10: 75, p20: 80 }
        },
        get_thresholds: function (scale) { return dget(WinToastTier._THRESHOLDS, scale, {}); },
        tier_name: function (tier) {
            switch (tier) {
                case 0: return 'PERFECT';
                case 1: return 'P5';
                case 2: return 'P10';
                case 3: return 'P20';
                case -1: return 'NONE';
            }
            return 'UNKNOWN(' + tier + ')';
        },
        determine_tier: function (scale, step_used) {
            if (scale <= 0 || step_used <= 0) return -1;
            if (!has(WinToastTier._THRESHOLDS, scale)) return -1;
            if (step_used < scale) return -1;
            if (step_used === scale) return 0;
            var th = WinToastTier._THRESHOLDS[scale];
            if (step_used <= th.p5) return 1;
            if (step_used <= th.p10) return 2;
            if (step_used <= th.p20) return 3;
            return -1;
        }
    };
    function wtKeys(prefix, n) { var o = []; for (var i = 1; i <= n; i++) o.push(prefix + (i < 10 ? '0' : '') + i); return o; }
    /** WinToastMessages (game/win_toast/win_toast_messages.gd) */
    var WinToastMessages = {
        _TIER_KEYS: { 0: wtKeys('WIN_TOAST_PERFECT_', 9), 1: wtKeys('WIN_TOAST_P5_', 7), 2: wtKeys('WIN_TOAST_P10_', 7),
            3: wtKeys('WIN_TOAST_P20_', 7) },
        pick_random: function (tier, step_count, cat_count) {
            if (!has(WinToastMessages._TIER_KEYS, tier)) return '';
            var keys = WinToastMessages._TIER_KEYS[tier];
            if (!keys.length) return '';
            var key = keys[randi() % keys.length];
            var text = tr(key);
            text = text.split('{N}').join(String(step_count));
            text = text.split('{CATS}').join(String(cat_count));
            return text;
        }
    };

    /** MisplaceReactionConfig.CONFLICT_ANIM_DURATION_SEC (misplace_reaction_config.gd:28) */
    function conflictSec() {
        var c = abCfg('misplace_reaction');
        return c && typeof c.CONFLICT_ANIM_DURATION_SEC === 'number' ? c.CONFLICT_ANIM_DURATION_SEC : CONFLICT_ANIM_DURATION_SEC;
    }
    /** ScoreEncourageConfig.amortized_step (score_encourage_config.gd:141-144) */
    function amortizedStep(total, cats) {
        var c = abCfg('score_encourage');
        if (c && typeof c.amortized_step === 'function') return c.amortized_step(total, cats);
        return cats <= 0 ? -1 : Math.max(1, roundi(total / cats));
    }
    /** BoardView.intrinsic_size_for (board_view.gd:87-102): ô vuông (padding, slot) theo game_grid_ui.solve_local_layout. */
    function intrinsicSizeFor(sz) {
        var BV = typeof MDBoardView !== 'undefined' ? MDBoardView : null;
        if (BV && typeof BV.intrinsic_size_for === 'function') return BV.intrinsic_size_for(sz);
        var padding = BOARD_PADDING, slot = SLOT_PX;
        var lo = ab('game_grid_ui', 'solve_local_layout', null, sz);
        if (lo) { padding = lo.padding; slot = lo.slot; }
        var n = slot * sz + padding * 2;
        return [n, n];
    }

    function newLikeHandState() {
        // base_game_page.gd:418-432
        return {
            in_game_sec: 0.0, last_cat_sec: 0.0, triggered_count: 0, clock_paused: false, has_seen_first_cat: false,
            cat_place_times: {}, missed_cross_triggered_cats: {}, latest_cat_key: '', manually_x_marked_cells: {},
            pending_x_marks_this_gesture: [], hint_marked_x_cells: {}
        };
    }

    // ================================================================== BaseGamePage
    var Page = MDUI.page({
        _init: function () {
            // ---- base_game_page.gd:41-445 (biến thành viên theo thứ tự gốc; @onready gán trong _ready)
            this._rule_icon_text_fonts = {};
            this._anim_player = null; this._anim_correct = null; this._board_container = null; this._board_outer_glow = null;
            this._anim_board_glow = null; this._board_view = null; this._clock_timer = null; this._hint_overlay = null;
            this._rules_bg = null; this._rule_label3 = null; this._rule_label1 = null; this._rule_label2 = null;
            this._rule_diagram1 = null; this._rule_diagram2 = null; this._rule_diagram3 = null;
            this._bt = null; this._apply_btn = null; this._apply_anim = null; this._remaining_label = null;
            this._progress_target = null; this._target_cat_face_icon = null; this._target_costume_cat = null;
            this._target_costume_applied_id = -1;
            this._cat_progress = null;
            this._cat_progress_total = -1;
            this._cat_progress_region_order = [];
            this._cat_progress_rotate_start = -1;
            this._cat_progress_rotate_override = -1;
            this._life_bar_progress = null;
            this._life_bar = null;
            this._ad_banner = null; this._ad_down_adapt = null; this._strategy_btn = null;
            this._game_barrage_logic = new GameBarrageLogic();
            this._game_barrage_rng = new RNG();
            this._game_barrage_mode = MODE_DISABLED;
            this._game_barrage_session_active = false;
            this._game_barrage_page_supported = false;
            this._game_barrage_ad_active = false;
            this._game_barrage_settings_open = false;
            this._bullets_area = null;
            this._rule_highlights = [];
            this._level_config = {};
            this._puzzle = {};
            this._level_kind = LevelKind.MAIN;
            this._lives = 3;
            this._lives_inf = false;
            this._life_cap = 3;
            this._mistake_count = 0;
            this._is_complete = false;
            this._wrong_guess_pending = false;
            this._gesture_recognizer = null;
            this._normal_scheme = null;
            this._draft_scheme = null;
            this._drag_in_progress = false;
            this._last_drag_pos = [0, 0];
            this._stroke_pending_enter = false;
            this._stroke_latched = false;
            this._last_placed_count = -1;
            this._score_model = new GameScoreModel();
            this._combo_feedback_view = null;
            this._se_count = 0;
            this._se_last_step = 0;
            this._se_step_pending_this_place = false;
            this._se_amortized_step = -1;
            this._se_fly_token = 0;
            this._conflict_anim_token = 0;
            this._active_conflict_line = null;
            this._conflict_target_positions = [];
            this._se_last_fly_launch_ms = 0;
            this._missed_cross_token = 0;
            this._hint_data = {};
            this._hint_cooldown = false;
            this._hint_highlight_layer = null;
            this._chain_detail_layer = null;
            this._chain_detail_active = false;
            this._strategy_overlay = null;
            this._strategy_bg = null;
            this._strategy_vbox = null;
            this._strategy_steps = [0, 0, 0, 0, 0];
            this._last_tool_deplete_ms = 0;
            this._mouse_tool_busy = false;
            this._mouse_tool_token = 0;
            this._mouse_completion_pending = false;
            this._mouse_rng = new RNG();
            this._draft_mode = false;
            this._draft_lethal_wrong_cells = [];
            this._applying_draft_commit = false;
            this._combo_visual_suppressed = false;
            this._draft_busy = false;
            this._draft_apply_conflict_shown = false;
            this._draft_apply_violated_rules = [];
            this._draft_used_this_level = false;
            this._draft_enter_ms = 0;
            this._step_dirty = false;
            this._dt_lock_pending = false;
            this._hint_mutex = new HintMutex();
            this._idle_hint_delay = 20.0;
            this._idle_time = 0.0;
            this._idle_hint_play_time = 0.0;
            this._idle_hint_round_count = 0;
            this._entry_anim_playing = false;
            this._tool_btns_locked = false;
            this._rule_tweens = [];
            this._rule_active_highlights = [];
            this._stat_status = '';
            this._stat_start_ms = 0;
            this._like_hand_state = newLikeHandState();
            this._continue_play_sec = 0.0;
            this._continue_clock_started = false;
            this._r4_plus_cells = {};
            // ---- :870-1052 badge "quảng cáo không sẵn"
            this._ad_valid_query_in_flight = false;
            this._last_known_has_fill = true;
            this._fill_positive_epoch = 0;
            this._last_fill_query_msec = 0;
            this._ad_badge_on = false;
            this._net_poll_timer = null;
            this._last_known_online = true;
            // ---- :1393 / :1700-1702
            this._eval_interstitial_cache = null;
            this._banner_showing = false;
            this._banner_suppressed = false;
            // ---- :3010-3013, :3078
            this._grid_ui_anim_baked_captured = false;
            this._grid_ui_anim_baked_scale_curve = 0;
            this._grid_ui_anim_baked_scale_dur = 0.0;
            this._grid_ui_anim_baked_scale_curve_res = null;
            this._like_hand_pool = [];
            // handler lambda của trang đang nối vào MDAds (thay get_connections, xem đầu file)
            this._self_ad_cbs = [];
            this._mdBound = {};
            if (this._init2) this._init2();
        },

        /** Callable(self, "tên"): hàm bọc cố định theo tên (gọi bản ghi đè mới nhất như Callable của Godot). */
        _mdBind: function (name) {
            var b = this._mdBound || (this._mdBound = {});
            if (!b[name]) {
                var self = this;
                b[name] = function () { return self[name].apply(self, arguments); };
            }
            return b[name];
        },
        /** Nối lambda của trang vào tín hiệu MDAds (CONNECT_ONE_SHOT khi once) và ghi lại để gỡ hàng loạt. */
        _md_self_ad_connect: function (sig, fn, once) {
            var A = ads();
            if (!A) return;
            var self = this, rec = { sig: sig, fn: null };
            if (once) {
                rec.fn = function () {
                    self._md_self_ad_forget(rec);
                    fn.apply(null, arguments);
                };
                A.once(sig, rec.fn);
            } else {
                rec.fn = fn;
                A.on(sig, fn);
            }
            this._self_ad_cbs.push(rec);
        },
        _md_self_ad_forget: function (rec) {
            var i = this._self_ad_cbs.indexOf(rec);
            if (i >= 0) this._self_ad_cbs.splice(i, 1);
        },
        /** Gỡ mọi lambda của trang trên tín hiệu sig của MDAds (lõi của _disconnect_self_reward_callbacks gốc). */
        _md_self_ad_disconnect_all: function (sig) {
            var A = ads(), list = this._self_ad_cbs.slice();
            for (var i = 0; i < list.length; i++) {
                if (list[i].sig !== sig) continue;
                if (A) A.off(sig, list[i].fn);
                this._md_self_ad_forget(list[i]);
            }
        },

        // ------------------------------------------------------------------ _ready (:45-121)
        _ready: function () {
            var n = this.node, RB = 'Root/VBoxContainer/RuleBar/Control/';
            this._anim_player = n.find('AnimationPlayer');
            this._anim_correct = n.find('AnimCorrectPrompt');
            this._board_container = n.find('Root/VBoxContainer/BoardContainer');
            this._board_outer_glow = n.find('Root/VBoxContainer/BoardContainer/BoardOuterGlow');
            this._anim_board_glow = n.find('AnimBoardGlow');
            this._board_view = n.find('Root/VBoxContainer/BoardContainer/BoardView');
            this._clock_timer = timerize(n.find('Root/ClockTimer'));
            this._hint_overlay = n.find('Root/HintOverlay');
            this._rules_bg = n.find(RB + 'RulesBg');
            this._rule_label3 = n.find(RB + 'RuleLabel3');
            this._rule_label1 = n.find(RB + 'RuleLabel1');
            this._rule_label2 = n.find(RB + 'RuleLabel2');
            this._rule_diagram1 = n.find(RB + 'RuleDiagram1');
            this._rule_diagram2 = n.find(RB + 'RuleDiagram2');
            this._rule_diagram3 = n.find(RB + 'RuleDiagram3');
            this._bt = n.find('Root/VBoxContainer/ToolsRow/BottomTools');
            this._apply_btn = n.find('Root/VBoxContainer/ToolsRow/ApplyBtn');
            this._apply_anim = n.find('AnimApplyBtn');
            this._remaining_label = n.find('Root/VBoxContainer/CatHeartRow/Target/CatCountLabel');
            this._progress_target = n.find('Root/VBoxContainer/CatHeartRow/Target');
            this._target_cat_face_icon = n.find('Root/VBoxContainer/CatHeartRow/Target/CatFaceIcon');
            this._target_costume_cat = n.find('Root/VBoxContainer/CatHeartRow/Target/CostumeCat');
            this._life_bar_progress = n.find('Root/VBoxContainer/CatHeartRow/HeartBg');
            this._ad_banner = n.find('Root/VBoxContainer/AdBanner');
            this._ad_down_adapt = n.find('Root/VBoxContainer/AdDownAdaptHolder');
            this._strategy_btn = n.find('Root/VBoxContainer/Header/StrategyBtn');
            // PANDOKU (anh 01/11): nút Cheat góc dưới trái chỉ ở gói test (bỏ khỏi Settings)
            var cheatBtn = n.find('Root/VBoxContainer/ToolsRow/CheatBtn');
            if (cheatBtn) {
                cheatBtn.setVisibleG(typeof MDSettingPage !== 'undefined' && MDSettingPage.cheatPkg());
                MDUI.bindPressRelease(cheatBtn);
            }
            this._rule_highlights = [n.find(RB + 'RuleHighlight1'), n.find(RB + 'RuleHighlight2'), n.find(RB + 'RuleHighlight3')];
            // :107-121
            this._life_bar = this._life_bar_progress;
            this._bullets_area = null;      // BulletsArea.ensure_on_page: không port (barrage_func = 0, xem đầu file)
            var A = ads();
            if (A) {
                A.on('ad_shown', this._mdBind('_on_game_barrage_ad_shown'));
                A.on('ad_impression_received', this._mdBind('_on_game_barrage_ad_impression'));
                A.on('ad_closed', this._mdBind('_on_game_barrage_ad_closed'));
                A.on('ad_error_occurred', this._mdBind('_on_game_barrage_ad_error'));
            }
            // script có _process -> Node tự set_process(true) lúc ready (base _ready không gọi UIBaseWindow._ready)
            this._set_process(true);
        },

        _game_type: function () { return GameType.NORMAL; },                   // :463-464

        // ------------------------------------------------------------------ thanh luật (:468-583)
        _apply_rule_info_bar: function () {
            var rule_bar = this.node.find('Root/VBoxContainer/RuleBar');
            if (!rule_bar) return;
            rule_bar = real(rule_bar);
            if (rule_bar._rule_bar_v0) { this._refresh_rule_bar_node_refs(rule_bar); return; }
            this._stop_rule_highlight();
            var vbox = rule_bar.gParent;
            var idx = rule_bar.getIndex();
            vbox.gRemove(rule_bar);
            rule_bar.free();
            var new_bar = MDLayout.instance(RULE_BAR_V0_SCENE, vbox);
            if (!new_bar) return;
            new_bar.gName = 'RuleBar';
            new_bar.setProp('custom_minimum_size', [1080, PANDA_CARD_H]);
            new_bar.setProp('size_flags_vertical', 0);            // SIZE_SHRINK_BEGIN
            new_bar.setProp('size_flags_stretch_ratio', 0.0);
            new_bar._rule_bar_v0 = true;                          // set_meta("_rule_bar_v0", true)
            vbox.moveChild(new_bar, idx);
            this._refresh_rule_bar_node_refs(new_bar);
        },
        _refresh_rule_bar_node_refs: function (rule_bar) {
            this._rules_bg = rule_bar.find('Control/RulesBg');
            this._rule_label1 = rule_bar.find('Control/RuleLabel1');
            this._rule_label2 = rule_bar.find('Control/RuleLabel2');
            this._rule_label3 = rule_bar.find('Control/RuleLabel3');
            this._rule_diagram1 = rule_bar.find('Control/RuleDiagram1');
            this._rule_diagram2 = rule_bar.find('Control/RuleDiagram2');
            this._rule_diagram3 = rule_bar.find('Control/RuleDiagram3');
            this._rule_highlights = [rule_bar.find('Control/RuleHighlight1'), rule_bar.find('Control/RuleHighlight2'),
                rule_bar.find('Control/RuleHighlight3')];
        },
        _apply_rule_bar_style: function () {
            if (!this._rule_diagram1 || !this._rule_diagram3) return;
            this._rule_label1.setVisibleG(true);
            this._rule_label2.setVisibleG(true);
            this._rule_label3.setVisibleG(true);
            this._apply_icon_text_label_style(this._rule_label1, RULE_ICON_TEXT_LETTER_SPACING_1, RULE_ICON_TEXT_LINE_SPACING_1);
            this._apply_icon_text_label_style(this._rule_label2, RULE_ICON_TEXT_LETTER_SPACING_2, RULE_ICON_TEXT_LINE_SPACING_REST);
            this._apply_icon_text_label_style(this._rule_label3, RULE_ICON_TEXT_LETTER_SPACING_3, RULE_ICON_TEXT_LINE_SPACING_REST);
            this._set_h(this._rule_label1, 169.0, 353.0);
            this._set_h(this._rule_label2, 498.0, 682.0);
            this._set_h(this._rule_label3, 827.0, 1011.0);
            this._rule_diagram1.setVisibleG(true);
            this._rule_diagram2.setVisibleG(true);
            this._rule_diagram3.setVisibleG(true);
            this._set_rect(this._rule_diagram1, 69.0, 159.0, 55.0, 145.0);
            this._set_rect(this._rule_diagram2, 397.0, 487.0, 55.0, 145.0);
            this._set_rect(this._rule_diagram3, 728.0, 818.0, 55.0, 145.0);
            this._apply_panda_rule_cards();
        },
        /** PANDOKU: hình minh hoạ đã nằm trong nền thẻ -> ẩn RuleDiagram; chữ căn giữa dải dưới hình; khung sáng ôm thẻ. */
        _apply_panda_rule_cards: function () {
            var labels = [this._rule_label1, this._rule_label2, this._rule_label3],
                diagrams = [this._rule_diagram1, this._rule_diagram2, this._rule_diagram3];
            for (var i = 0; i < 3; i++) {
                var x0 = PANDA_RULE_CARDS[i][0], x1 = PANDA_RULE_CARDS[i][1], lb = labels[i];
                if (diagrams[i]) diagrams[i].setVisibleG(false);
                if (lb) {
                    var cx = (x0 + x1) / 2.0 + PANDA_RULE_TEXT_DX, hw = PANDA_RULE_TEXT_W[i] / 2.0,
                        cy = PANDA_CARD_TOP + PANDA_RULE_TEXT_CY;
                    this._set_rect(lb, cx - hw, cx + hw, cy - 45.0, cy + 45.0);
                    lb.setProp('pivot_offset_ratio', [0.5, 0.5]);
                    lb.setProp('scale', [PANDA_RULE_SX, 1.0]);
                    lb.setProp('max_font_size', PANDA_RULE_FS);
                    lb.setProp('theme_override_font_sizes/font_size', PANDA_RULE_FS);
                    lb.setProp('theme_override_constants/line_spacing', PANDA_RULE_LINE_SPACING);
                    lb.setProp('horizontal_alignment', 1);
                    lb.setProp('vertical_alignment', 1);
                    lb.setProp('theme_override_colors/font_color', { c: PANDA_RULE_COLOR.slice() });
                    setFontOverride(lb, PANDA_RULE_FONT);          // chữ đậm như mockup
                }
                var hl = this._rule_highlights && this._rule_highlights[i];
                if (hl) this._set_rect(hl, x0 - 10.0, x1 + 10.0, PANDA_CARD_TOP - 10.0, PANDA_CARD_TOP + PANDA_CARD_H + 10.0);
            }
        },
        /** Roboto-medium.tres duplicate() + spacing_glyph (dạng font của md_layout.py: {k, w, sg, ss, emb}). */
        _get_rule_icon_text_font: function (letter_spacing) {
            if (!has(this._rule_icon_text_fonts, letter_spacing)) {
                this._rule_icon_text_fonts[letter_spacing] = { k: 'font', w: 500, sg: letter_spacing, ss: 0, emb: 0 };
            }
            return this._rule_icon_text_fonts[letter_spacing];
        },
        _apply_icon_text_label_style: function (label, letter_spacing, line_spacing) {
            if (!label) return;
            label.setProp('horizontal_alignment', 0);                 // HORIZONTAL_ALIGNMENT_LEFT
            label.setProp('offset_top', RULE_ICON_TEXT_BOX_TOP);
            label.setProp('offset_bottom', RULE_ICON_TEXT_BOX_BOTTOM);
            setFontOverride(label, this._get_rule_icon_text_font(letter_spacing));
            label.setProp('theme_override_constants/line_spacing', line_spacing);
            // label as AutoFitLabel: script của node (chỗ giữ lười: đọc từ def)
            var n = label.lazy && label.real ? label.real : label;
            var script = n.lazy ? (n.def.s && n.sc.R[n.def.s.$] ? n.sc.R[n.def.s.$].path : null) : n.script;
            if (script === AUTO_FIT_SCRIPT) label.setProp('max_font_size', RULE_ICON_TEXT_FONT_SIZE);
            else label.setProp('theme_override_font_sizes/font_size', RULE_ICON_TEXT_FONT_SIZE);
        },
        _set_h: function (node, left, right) {
            node.setProp('offset_left', left);
            node.setProp('offset_right', right);
        },
        _set_rect: function (node, left, right, top, bottom) {
            node.setProp('offset_left', left);
            node.setProp('offset_right', right);
            node.setProp('offset_top', top);
            node.setProp('offset_bottom', bottom);
        },

        // ------------------------------------------------------------------ on_show (:586-734)
        on_show: function (params) {
            params = params || {};
            this._eval_interstitial_cache = null;
            ab('doubletap_protect', 'reset_high_freq_state');
            MDUI.Page.prototype.on_show.call(this, params);           // super.on_show (UIFrameWindow: rỗng)
            if (typeof MDSound !== 'undefined' && MDSound.startBgm) MDSound.startBgm();
            // HelpshiftManager.request_unread: bỏ (portal)
            this._set_process(true);
            this._score_model.restore({
                score: dget(params, 'restore_score', 0),
                combo: dget(params, 'restore_combo', 0),
                max_combo: dget(params, 'restore_max_combo', 0)
            });
            this._se_count = dget(params, 'restore_se_count', 0);
            this._se_last_step = int(dget(params, 'restore_se_last_step', 0));
            this._operable_sec = +dget(params, 'restore_operable_sec', 0.0);
            this._cat_toast_tracker.restore_state(dget(params, 'restore_cat_toast', {}));
            this._se_amortized_step = -1;
            this._se_fly_token += 1;
            this._missed_cross_token += 1;
            this._full_mark_defer_token += 1;
            this._cancel_misplace_conflict('_on_show');
            this._cancel_mouse_tool_flow();
            this._mouse_rng.randomize();
            this._apply_rule_info_bar();
            this._apply_rule_bar_style();
            so(this._life_bar).apply_kind(false);
            this._apply_hint_cat_icon();
            this._mount_progress_bar();
            this._apply_pattern_mode();
            var bv = real(this._board_view);
            var names = ['_on_board_cell_state_changed_for_r4', '_on_cell_changed_for_hint_cross',
                '_on_cell_changed_for_full_mark', '_on_cell_changed_for_cat_toast', '_on_cell_changed_for_today_marks'];
            for (var i = 0; i < names.length; i++) {
                var f = this._mdBind(names[i]);
                if (!isConn(bv, 'cell_state_changed', f)) bv.on('cell_state_changed', f);
            }
            // _on_cell_changed_for_today_stats_log: chỉ bản không "rel" (debug) -> bỏ (:676-679)
            var fb = this._mdBind('_on_cell_changed_for_found_blink_all');
            if (ab('found_cat_animation', 'should_blink_all_found', false) && !isConn(bv, 'cell_state_changed', fb)) {
                bv.on('cell_state_changed', fb);
            }
            var ap = real(this._anim_player).anim();
            ap.play('Appear');
            ap.seek(0.0, true);
            ap.pause();
            this._init_session_state();
            this._cat_streak = int(dget(params, 'restore_cat_streak', 0));
            this._cross_at_first_cat = int(dget(params, 'restore_cross_at_first_cat', -1));
            var bc = real(this._board_container), fr = this._mdBind('_on_board_container_resized');
            if (!isConn(bc, 'resized', fr)) this.connect_managed(bc, 'resized', fr);
            // PANDOKU 16/11: khối nào trong VBox đổi cỡ (đệm giãn, hàng mèo, banner) là vị trí khung / dải QC đổi -> canh lại công cụ
            var fq = this._mdBind('_md_queue_fit_tools'), vbx = bc.gParent, vks = vbx ? [vbx].concat(vbx.gChildren) : [];
            for (var vi = 0; vi < vks.length; vi++) {
                var vk = vks[vi];
                if (vk && !vk.lazy && vk.isControl && !isConn(vk, 'resized', fq)) this.connect_managed(vk, 'resized', fq);
            }
            var S = MS(), ft = this._mdBind('_on_tool_count_changed');
            if (S && typeof S.on === 'function' && !sigHas(S, 'tool_count_changed', ft)) this.connect_managed(S, 'tool_count_changed', ft);
            var PM = MP(), fv = this._mdBind('_on_vip_status_changed');
            if (PM && typeof PM.on === 'function' && !sigHas(PM, 'vip_status_changed', fv)) this.connect_managed(PM, 'vip_status_changed', fv);
            this._banner_suppressed = false;
            var fs = this._mdBind('_on_any_window_shown'), fh = this._mdBind('_on_any_window_hidden');
            if (!MDUI.events.has('window_shown', fs)) this.connect_managed(MDUI.events, 'window_shown', fs);
            if (!MDUI.events.has('window_hidden', fh)) this.connect_managed(MDUI.events, 'window_hidden', fh);
        },

        // ------------------------------------------------------------------ công cụ (:742-858)
        _on_tool_count_changed: function (kind, count) { so(this._bt).refresh_kind(kind, count); },
        _prop_name_of: function (kind) {
            switch (kind) {
                case ToolKind.HINT: return 'hint';
                case ToolKind.LOCATE: return 'locate';
                case ToolKind.MOUSE: return 'mouse';
                case ToolKind.DRAFT: return 'draft';
            }
            return '';
        },
        _save_tool_count: function (kind, count) { if (kind !== '') st('set_tool_count', kind, count); },
        _consume_tool: function (kind, vibrate, allow_reward_ad) {
            if (vibrate === undefined) vibrate = true;
            if (allow_reward_ad === undefined) allow_reward_ad = true;
            if (kind === '') return false;
            if (this._is_free_kind(kind)) {
                if (vibrate) vibAt('TOOL_USE');
                this.mark_continue_clock_started();
                this._record_game_barrage_action();
                return true;
            }
            var count = int(st('get_tool_count', kind) || 0);
            if (count <= 0) {
                if (allow_reward_ad) this._request_reward_for_tool(kind);
                return false;
            }
            var new_count = count - 1;
            if (new_count === 0) this._last_tool_deplete_ms = _ticks();
            this._save_tool_count(kind, new_count);
            if (vibrate) vibAt('TOOL_USE');
            // Tracker.track_prop_use: bỏ
            this.mark_continue_clock_started();
            this._record_game_barrage_action();
            return true;
        },
        _sync_tools_from_state: function () { so(this._bt).sync_from_state(this._free_kinds()); },
        _is_free_kind: function (kind) {
            if (kind !== ToolKind.LOCATE && kind !== ToolKind.HINT) return false;
            return this._is_free_tool_zone();            // debug_force_free_tool (cheat): bỏ
        },
        _free_kinds: function () {
            var candidates = [ToolKind.LOCATE, ToolKind.HINT], out = [];
            for (var i = 0; i < candidates.length; i++) if (this._is_free_kind(candidates[i])) out.push(candidates[i]);
            return out;
        },
        // reward_unlock_level = 0: is_reward_required_at(lv) = lv >= 0 -> luôn cần quảng cáo (reward_unlock_level_config.gd:28-29)
        _is_free_tool_zone: function () { return !ab('reward_unlock_level', 'is_reward_required_at', true, curLevel()); },
        _tool_ad_toast_key: function () {
            var cfg = abCfg('no_network_remind');
            if (!(cfg ? cfg.is_enabled() : false)) return 'AD_TOAST_NOT_READY';
            var A = ads();
            if (A && !A.is_online()) return 'AD_TOAST_NO_NETWORK';
            return cfg.covers_no_fill() ? 'AD_TOAST_NOT_FILLED' : 'AD_TOAST_NOT_READY';
        },

        // ------------------------------------------------------------------ badge quảng cáo (:915-1112)
        _set_ad_badge: function (on) {
            this._ad_badge_on = on;
            so(this._bt).set_ad_unavailable(on);
        },
        _reeval_ad_unavailable_badge: function () {
            if (!this._bt) return;
            var cfg = abCfg('no_network_remind');
            if (!(cfg ? cfg.is_enabled() : false)) { this._set_ad_badge(false); return; }
            if (!cfg.covers_no_fill()) {
                var A = ads();
                this._set_ad_badge(!(A ? A.is_online() : true));
                return;
            }
            this._set_ad_badge(!this._last_known_has_fill);
        },
        _refresh_ad_unavailable_badge: function (known_no_fill) {
            if (!this._bt) return;
            if (!ab('no_network_remind', 'is_enabled', false)) { this._set_ad_badge(false); return; }
            if (known_no_fill) {
                this._last_known_has_fill = false;
                this._reeval_ad_unavailable_badge();
                return;
            }
            if (this._ad_valid_query_in_flight) return;
            this._ad_valid_query_in_flight = true;
            this._last_fill_query_msec = _ticks();
            var epoch_at_request = this._fill_positive_epoch, self = this, A = ads();
            var fin = function (has_fill) {
                self._ad_valid_query_in_flight = false;
                if (!has_fill && epoch_at_request !== self._fill_positive_epoch) return;
                self._last_known_has_fill = has_fill;
                if (!self.is_showing() || !self._bt) return;
                self._reeval_ad_unavailable_badge();
            };
            if (!A) { fin(false); return; }
            A.is_reward_valid('reward', this._reward_pos_for(ToolKind.HINT), function (ok) { fin(!!ok); });
        },
        _arm_network_poll: function () {
            if (!ab('no_network_remind', 'is_enabled', false)) return;
            var A = ads();
            this._last_known_online = A ? A.is_online() : true;
            var fl = this._mdBind('_on_ad_loaded');
            if (A && !A.has('ad_loaded', fl)) A.on('ad_loaded', fl);
            if (this._net_poll_timer !== null) return;
            this._net_poll_timer = this.create_tick(NET_POLL_INTERVAL_SEC, this._mdBind('_on_network_poll_tick'));
        },
        _on_network_poll_tick: function () {
            if (!this._bt) return;
            if (!ab('no_network_remind', 'is_enabled', false)) return;
            var A = ads(), online = A ? A.is_online() : true;
            if (online !== this._last_known_online) {
                this._last_known_online = online;
                this._reeval_ad_unavailable_badge();
            }
            this._maybe_recheck_fill();
        },
        _maybe_recheck_fill: function () {
            if (!this._ad_badge_on) return;
            if (!ab('no_network_remind', 'covers_no_fill', false)) return;
            if (this._ad_valid_query_in_flight) return;
            if (_ticks() - this._last_fill_query_msec < int(FILL_RECHECK_MIN_INTERVAL_SEC * 1000.0)) return;
            this._refresh_ad_unavailable_badge();
        },
        _on_ad_loaded: function (placement_id) {
            if (placement_id !== 'reward') return;
            this._fill_positive_epoch += 1;
            if (!this._bt || !this.is_showing()) return;
            if (!ab('no_network_remind', 'is_enabled', false)) return;
            if (this._last_known_has_fill) return;
            this._last_known_has_fill = true;
            this._reeval_ad_unavailable_badge();
        },
        set_tool_count: function (tool_name, count) { this._save_tool_count(tool_name, count); },

        // ------------------------------------------------------------------ chuột (:1128-1302)
        _is_mouse_tool_enabled: function () { return !!ab('prop_mouse', 'is_enabled', true); },     // prop_mouse = 1
        _is_mouse_tool_unlocked: function () { return curLevel() >= MOUSE_UNLOCK_LEVEL; },
        _try_start_mouse_tool: function () {
            if (!this._is_mouse_tool_enabled() || this._mouse_tool_busy || this._entry_anim_playing || this._hint_cooldown ||
                this._tool_btns_locked) return;
            if (!this._is_mouse_tool_unlocked()) return;
            this._reset_idle_hint();
            if (this._is_complete || this._wrong_guess_pending || isEmptyDict(this._puzzle)) return;
            var bv = so(this._board_view);
            var board = bv.get_board();
            var solution = dget(this._puzzle, 'solution', []);
            var regions = dget(this._puzzle, 'regions', []);
            var targets = MouseToolSelector.select_targets(board, solution, regions, this._mouse_rng);
            if (!targets.length) return;
            if (!this._consume_tool(ToolKind.MOUSE)) return;
            trkInc('mouse_used');
            st('inc_game_total_stat', this._game_type(), 'mouse_used_total');
            st('mark_current_level_dirty');
            if (!this._isolate_onefish_main_state()) {
                st('mark_dda_tool_or_revive_used');
                st('inc_today_tool_consumed');
            }
            this._count_board_step('mouse');
            this._mouse_tool_busy = true;
            this._mouse_tool_token += 1;
            var token = this._mouse_tool_token;
            this._reset_stroke_state();
            bv.set_touch_enabled(false);
            var last_target = targets[targets.length - 1];
            var tail_sec = last_target.is_cat ? MOUSE_CAT_ANIM_SEC : MOUSE_MARK_ANIM_SEC;
            var flow_sec = (targets.length - 1) * MOUSE_STEP_INTERVAL_SEC + tail_sec;
            MDUI.blockInputBriefly(this.node, flow_sec);
            this._run_mouse_tool_flow(targets, token);
        },
        /** Coroutine gốc (:1193-1253): mỗi mục cách 0,85 s; mèo -> chờ 2 s rồi kết thúc; dấu X cuối -> chờ 1,2 s. */
        _run_mouse_tool_flow: function (targets, token) {
            var self = this;
            function step(i) {
                var target = targets[i], cell = target.cell, bv = so(self._board_view);
                if (target.is_cat) {
                    bv.set_cell_state(cell.x, cell.y, CellState.CAT, true, true, ChangeSource.MOUSE,
                        self._score_model.combo + 1, MOUSE_CAT_ANIM, true);
                    self._record_correct_cat(self._decide_like_hand_for_correct_cat(LikeHandTrigger.LOCATE));
                    if (QueendokuCore.is_complete(bv.get_board(), dget(self._level_config, 'size', 4),
                        dget(self._puzzle, 'regions', []))) {
                        self._mouse_completion_pending = true;
                        self._update_remaining();
                        self._validate_board();
                        return;
                    }
                    MDUI.after(MOUSE_CAT_ANIM_SEC, function () {
                        if (!self._is_mouse_flow_valid(token)) return;
                        self._finish_mouse_tool_flow(token);
                    });
                    return;
                }
                var is_last_target = i === targets.length - 1;
                bv.set_cell_state(cell.x, cell.y, CellState.MARK, true, true, ChangeSource.MOUSE, -1,
                    is_last_target ? MOUSE_LAST_MARK_ANIM : MOUSE_MARK_ANIM, false);
                MDUI.after(is_last_target ? MOUSE_MARK_ANIM_SEC : MOUSE_STEP_INTERVAL_SEC, function () {
                    if (!self._is_mouse_flow_valid(token)) return;
                    if (is_last_target) self._finish_mouse_tool_flow(token); else step(i + 1);
                });
            }
            if (targets.length) step(0);
        },
        _is_mouse_flow_valid: function (token) {
            return token === this._mouse_tool_token && this._mouse_tool_busy && this.is_showing();
        },
        /** await -> done(bool) (:1262-1272) */
        _await_mouse_completion_anim_if_needed: function (done) {
            done = done || function () {};
            if (!this._mouse_completion_pending) { done(true); return; }
            var token = this._mouse_tool_token, self = this;
            MDUI.after(MOUSE_CAT_ANIM_SEC, function () {
                if (!self._is_mouse_flow_valid(token)) { done(false); return; }
                self._mouse_completion_pending = false;
                self._mouse_tool_busy = false;
                done(true);
            });
        },
        _finish_mouse_tool_flow: function (token) {
            if (!this._is_mouse_flow_valid(token)) return;
            this._mouse_tool_busy = false;
            this._update_remaining();
            this._validate_board();
            if (!this._is_complete) so(this._board_view).set_touch_enabled(true);
        },
        _cancel_mouse_tool_flow: function () {
            var was_busy = this._mouse_tool_busy;
            this._mouse_tool_token += 1;
            this._mouse_tool_busy = false;
            this._mouse_completion_pending = false;
            var bv = this._board_view ? so(this._board_view) : null;
            if (bv && !real(this._board_view)._gdead) bv.set_touch_enabled(true);
            if (was_busy) {
                var blocker = this.node.find('_InputBlocker');
                if (blocker) this.node.gRemove(blocker);
            }
        },

        // ------------------------------------------------------------------ quảng cáo thưởng công cụ (:1312-1386)
        _request_reward_for_tool: function (kind) {
            if (_ticks() - this._last_tool_deplete_ms < 800) return;
            var pos = this._reward_pos_for(kind), A = ads(), self = this;
            if (!A) return;
            var show_id = A.gen_show_id();
            A.is_reward_ready('reward', pos, show_id, function (ready) {
                if (!ready) {
                    toast(self._tool_ad_toast_key(), self.node);
                    self._refresh_ad_unavailable_badge(true);
                    return;
                }
                self._fill_positive_epoch += 1;
                if (!self._last_known_has_fill) {
                    self._last_known_has_fill = true;
                    self._reeval_ad_unavailable_badge();
                }
                var on_rewarded = function (placement_id) {
                    if (placement_id !== 'reward') return;
                    st('inc_game_total_stat', self._game_type(), 'rv_count');
                    self._grant_tool_reward(kind);
                };
                var on_closed = function (placement_id) {
                    if (placement_id !== 'reward') return;
                    self.resume_like_hand_clock();
                };
                self._disconnect_self_reward_callbacks();
                self._md_self_ad_connect('ad_rewarded', on_rewarded, true);
                self._md_self_ad_connect('ad_closed', on_closed, true);
                self.pause_like_hand_clock();
                A.show_reward('reward', pos, show_id);
            });
        },
        _grant_tool_reward: function (kind) {
            var prop_name = this._prop_name_of(kind);
            if (prop_name === '') return;
            var source;
            switch (prop_name) {
                case 'hint': source = 'hint_reward_ad'; break;
                case 'locate': source = 'locate_reward_ad'; break;
                case 'mouse': source = 'mouse_reward_ad'; break;
                case 'draft': source = 'draft_reward_ad'; break;
                default: source = 'undo_reward_ad';
            }
            awardDispatch(prop_name, 1, source);
        },

        // ------------------------------------------------------------------ interstitial đầu ván (:1393-1680)
        /** await -> done(dict). Tham số mặc định gốc: params = {}, ad_position = "", dry_run = false. */
        _eval_start_interstitial: function (params, ad_position, dry_run, done) {
            if (typeof params === 'function') { done = params; params = undefined; }
            else if (typeof ad_position === 'function') { done = ad_position; ad_position = undefined; }
            else if (typeof dry_run === 'function') { done = dry_run; dry_run = undefined; }
            params = params || {}; ad_position = ad_position || ''; dry_run = !!dry_run;
            done = done || function () {};
            if (!dry_run && this._eval_interstitial_cache !== null) { done(this._eval_interstitial_cache); return; }
            var self = this;
            this._compute_start_interstitial(params, ad_position, dry_run, function (result) {
                if (!dry_run) self._eval_interstitial_cache = result;
                done(result);
            });
        },
        _compute_start_interstitial: function (params, ad_position, dry_run, done) {
            if (typeof params === 'function') { done = params; params = undefined; }
            else if (typeof ad_position === 'function') { done = ad_position; ad_position = undefined; }
            else if (typeof dry_run === 'function') { done = dry_run; dry_run = undefined; }
            params = params || {}; ad_position = ad_position || ''; dry_run = !!dry_run;
            done = done || function () {};
            if (gcall(MP(), 'is_vip_active', false)) { done({ eligible: false, reason: 'VIP 已去广告' }); return; }
            var prob_cfg = abCfg('inter_prob');
            var view_count = int(st('get_session_reward_view_count') || 0);
            var session_games = int(st('get_session_game_count') || 0);
            var show_pct = prob_cfg ? prob_cfg.effective_percent(view_count, session_games) : PERCENT_NO_CUT;
            var no_cut = prob_cfg && prob_cfg.PERCENT_NO_CUT !== undefined ? prob_cfg.PERCENT_NO_CUT : PERCENT_NO_CUT;
            if (show_pct < no_cut) {
                if (dry_run) {
                    params = dupDict(params);
                    params._dry_run_prob_pending_pct = show_pct;
                } else {
                    if (prob_cfg.is_reward_gate_triggered(view_count)) st('reset_session_reward_view_count');
                    var roll = randi() % 100;
                    var roll_ctx = '激励' + view_count + '次/开局' + session_games + '局 → 有效 ' + show_pct + '%';
                    if (roll >= show_pct) {
                        Page.last_reward_view_prob_roll = '掷骰 ' + roll + '(<' + show_pct + ' 展示,' + roll_ctx + ') → 未命中,插屏被拦';
                        done({ eligible: false, reason: 'inter_prob 概率闸未命中(展示概率 ' + show_pct + '%)' });
                        return;
                    }
                    Page.last_reward_view_prob_roll = '掷骰 ' + roll + '(<' + show_pct + ' 展示,' + roll_ctx + ') → 命中,继续判定其他闸门';
                }
            }
            if (dget(params, 'endgame_restore', false)) { done({ eligible: false, reason: '残局复原入口不播' }); return; }
            var A = ads();
            if (!A || !A.is_debug_ad_enabled()) { done({ eligible: false, reason: 'dev 广告总开关已关闭' }); return; }
            if (!st('is_interstitial_unlocked')) {
                var level_unlocked = !!ab('inter_unlock_level', 'is_unlocked_at', false, curLevel());
                if (!abDbgOff('inter_unlock_level') && !level_unlocked) {
                    done({ eligible: false, reason: '未达关卡门槛 inter_unlock_level' });
                    return;
                }
                var session_unlocked = !!ab('inter_unlock_session', 'is_unlocked', false);
                if (!abDbgOff('inter_unlock_session') && !session_unlocked) {
                    done({ eligible: false, reason: '未达 session 门槛 inter_unlock_session' });
                    return;
                }
                if (level_unlocked && session_unlocked && !dry_run) st('mark_interstitial_unlocked');
            }
            if (!abDbgOff('inter_unlock_memory') && !ab('inter_unlock_memory', 'is_unlocked_for_device', true)) {
                done({ eligible: false, reason: '设备内存低于门槛 inter_unlock_memory' });
                return;
            }
            if (!abDbgOff('inter_extra_protect_lc')) {
                var protect = ab('inter_extra_protect_lc', 'eval_start_interstitial', { blocked: false, reason: '' }) || {};
                if (dget(protect, 'blocked', false)) {
                    done({ eligible: false, reason: dget(protect, 'reason', '被额外保护拦截') });
                    return;
                }
            }
            if (A.is_interstitial_in_cd()) { done({ eligible: false, reason: '插屏冷却中(CD 未到)' }); return; }
            var inter_show_id = '';
            var after = function (ok) {
                if (!ok) { done({ eligible: false, reason: '无广告填充' }); return; }
                if (has(params, '_dry_run_prob_pending_pct')) {
                    var pct_dry = int(params._dry_run_prob_pending_pct);
                    done({ eligible: false, reason: '其他闸全过;inter_prob 概率闸真实调用时 ' + (100 - pct_dry) + '% 概率拦截(dry_run 未掷骰)' });
                    return;
                }
                if (!dry_run) {
                    st('increment_session_interstitial_count');
                    if (gcall(MP(), 'is_subscription_entry_enabled', false) &&
                        ab('is_vip', 'should_replace_interstitial_at', false, int(st('get_session_interstitial_count') || 0)) &&
                        gcall(MP(), 'can_show_sub_inter_today', false)) {
                        gcall(MP(), 'mark_vip_sub_inter_shown');
                        done({ eligible: true, reason: '', show_id: inter_show_id, replace_with_subscription: true });
                        return;
                    }
                }
                done({ eligible: true, reason: '', show_id: inter_show_id });
            };
            if (dry_run) {
                A.is_interstitial_valid('interstitial', ad_position, function (ok) { after(!!ok); });
            } else {
                inter_show_id = A.gen_show_id();
                A.is_interstitial_ready('interstitial', ad_position, inter_show_id, function (ok) { after(!!ok); });
            }
        },
        _try_show_start_interstitial: function (ad_position, elig) {
            if (!dget(elig, 'eligible', false)) {
                Page.last_interstitial_status = dget(elig, 'reason', '未知原因');
                return false;
            }
            if (dget(elig, 'replace_with_subscription', false)) {
                Page.last_interstitial_status = 'is_vip 组2:本次插屏位替换为订阅页';
                return false;
            }
            var show_id = dget(elig, 'show_id', ''), A = ads();
            var shown = A ? !!A.try_show_interstitial('interstitial', ad_position, show_id) : false;
            Page.last_interstitial_status = shown ? '已显示' : '已通过判定但无填充(未显示)';
            return shown;
        },
        _try_show_replaced_interstitial: function (ad_position, elig) {
            return this._try_show_start_interstitial(ad_position, this.elig_without_replace_flag(elig));
        },
        elig_without_replace_flag: function (elig) {
            var out = dupDict(elig);
            delete out.replace_with_subscription;
            return out;
        },
        /** is_vip = 0: should_replace_interstitial_at luôn false -> không bao giờ tới đây; trang subscription chưa có. */
        _show_subscription_instead_of_interstitial: function (ad_position, elig) {
            log('[Purchase (BaseGamePage)] is_vip 组2 插屏位替换为订阅页 ad_pos=' + ad_position);
            // Tracker.track_sub_entry_click: bỏ
            var page = MDUI.REG.subscription ? MDUI.show('subscription', { from_interstitial: true }) : null;
            if (!page || !page.node) {
                log('[Purchase (BaseGamePage)] 插屏位订阅页打开失败,退化为照播原插屏 ad_pos=' + ad_position);
                return false;
            }
            var self = this;
            onceNode(page.node, 'interstitial_slot_dismissed', function (should_play) {
                self._on_interstitial_subscription_closed(ad_position, elig, should_play);
            });
            return true;
        },
        _on_interstitial_subscription_closed: function (ad_position, elig, should_play_interstitial) {
            if (!should_play_interstitial) return false;
            return this._try_show_replaced_interstitial(ad_position, elig);
        },

        // ------------------------------------------------------------------ banner (:1647-1783)
        _eval_start_banner: function () {
            if (gcall(MP(), 'is_vip_active', false)) return { eligible: false, reason: 'VIP 已去广告' };
            var A = ads();
            if (!A || !A.is_debug_ad_enabled()) return { eligible: false, reason: 'dev 广告总开关已关闭' };
            if (!st('is_banner_unlocked')) {
                var session_unlocked = !!ab('banner_unlock_session', 'is_unlocked', false);
                if (!abDbgOff('banner_unlock_session') && !session_unlocked) {
                    return { eligible: false, reason: '未达 session 门槛 banner_unlock_session' };
                }
                var has_level = has(this._level_config, 'level');
                var level_unlocked = has_level && !!ab('banner_unlock_level', 'is_unlocked_at', false, dget(this._level_config, 'level', 0));
                if (!abDbgOff('banner_unlock_level') && has_level && !level_unlocked) {
                    return { eligible: false, reason: '未达关卡门槛 banner_unlock_level' };
                }
                if (has_level && session_unlocked && level_unlocked) st('mark_banner_unlocked');
            }
            if (!abDbgOff('banner_extra_protect_lc')) {
                var protect = ab('banner_extra_protect_lc', 'eval_start_banner', { blocked: false, reason: '' }) || {};
                if (dget(protect, 'blocked', false)) {
                    return { eligible: false, reason: dget(protect, 'reason', '被额外保护拦截 banner_extra_protect_lc') };
                }
            }
            if (!abDbgOff('banner_unlock_diff_lc') &&
                !ab('banner_unlock_diff_lc', 'is_unlocked_for_size', true, dget(this._level_config, 'size', 0))) {
                return { eligible: false, reason: '当前 size 不在展示范围 banner_unlock_diff_lc' };
            }
            return { eligible: true, reason: '' };
        },
        _show_banner_if_eligible: function (ad_position) {
            var elig = this._eval_start_banner();
            if (!dget(elig, 'eligible', false)) {
                Page.last_banner_status = dget(elig, 'reason', '未知原因');
                return;
            }
            var banner_h = int(real(this._ad_banner).getProp('custom_minimum_size:y') || 0);
            var adapt_h = int(real(this._ad_down_adapt).gh);
            var A = ads();
            if (A) A.show_banner('banner', ad_position, true, 0, banner_h + adapt_h);
            Page.last_banner_status = '已展示';
            this._banner_showing = true;
        },
        _destroy_banner: function () {
            var A = ads();
            if (A) A.destroy_ad('banner');
            this._banner_showing = false;
        },
        _on_vip_status_changed: function (is_active) { if (is_active) this._destroy_banner(); },
        _on_any_window_shown: function (_ui_name, _win) { this._queue_banner_sync(); },
        _on_any_window_hidden: function (_ui_name, _win) { this._queue_banner_sync(); },
        /** call_deferred("_sync_banner_by_top_window") */
        _queue_banner_sync: function () {
            var self = this;
            MDUI.after(0, function () { self._sync_banner_by_top_window(); });
        },
        _sync_banner_by_top_window: function () {
            var top = String(MDUI.getTopUiName());
            if (BANNER_TOP_WHITELIST.indexOf(top) < 0) {
                if (this._banner_showing) {
                    this._banner_suppressed = true;
                    log('[Game] ' + top + ' 位于最顶层(非白名单) → 暂时移除 banner');
                    this._destroy_banner();
                }
                return;
            }
            if (!this._banner_suppressed) return;
            this._banner_suppressed = false;
            if (this._is_complete || this._wrong_guess_pending) return;
            log('[Game] 回到 ' + top + ' → 按 eligibility 恢复 banner');
            this._show_banner_if_eligible(this._banner_ad_position());
        },
        _banner_ad_position: function () { return this._game_type() === GameType.DAILY ? 'daily' : 'game'; },

        // ------------------------------------------------------------------ đồng hồ + đạn bình luận (:1788-1940)
        _start_gameplay_timing: function (page_supported) {
            real(this._clock_timer).start();
            this._start_game_barrage_session(page_supported);
        },
        _start_game_barrage_session: function (page_supported) {
            this._game_barrage_logic.reset();
            this._game_barrage_rng.randomize();
            this._game_barrage_page_supported = page_supported;
            this._game_barrage_mode = GameBarrageLogic.resolve_mode(page_supported && this._bullets_area !== null,
                !!ab('barrage_func', 'is_single_barrage_mode', false), !!ab('barrage_func', 'is_multi_barrage_mode', false));
            this._game_barrage_session_active = this._game_barrage_mode !== MODE_DISABLED;
            if (this._bullets_area !== null) this._bullets_area.set_layout_active(this._game_barrage_session_active);
            this._game_barrage_logic.start_clock(int(_unixMs()));
            if (this._game_barrage_session_active) this._log_game_barrage_next_time('弹幕会话开始');
        },
        _sync_game_barrage_clock: function () {
            if (this._game_barrage_session_active) this._game_barrage_logic.sync_clock(int(_unixMs()), this._game_barrage_ad_active);
        },
        _try_start_game_barrage_wave: function () {
            var L = this._game_barrage_logic;
            if (!this._game_barrage_session_active || this._game_barrage_settings_open || !L.has_remaining_wave_quota() ||
                !L.is_attempt_due()) return;
            L.record_attempt();
            var A = ads();
            if (A && !A.is_online()) { this._log_game_barrage_next_time('尝试弹出但无网'); return; }
            if (this._bullets_area === null) return;
            var daily_keys = (st('get_game_barrage_daily_keys') || []).slice();
            var wave = L.make_wave(this._game_barrage_mode, daily_keys, this._game_barrage_rng, []);   // RobotNicknamePool: không port
            if (wave.length) {
                if (L.has_remaining_wave_quota()) this._log_game_barrage_next_time('弹幕弹出');
                this._bullets_area.play_wave(wave, this._game_barrage_rng);
            }
        },
        _on_game_barrage_displayed: function (key) {
            if (this._game_barrage_session_active) this._game_barrage_logic.record_displayed(key);
            if (GameBarrageLogic.is_daily_key(key)) st('mark_game_barrage_daily_key', key);
        },
        _on_game_barrage_spawn_failed: function (key) { this._game_barrage_logic.release_reserved(key); },
        _record_game_barrage_action: function () {
            if (!this._game_barrage_session_active) return;
            this._sync_game_barrage_clock();
            var before = this._game_barrage_logic.get_next_eligible_sec();
            this._game_barrage_logic.record_action();
            if (this._game_barrage_logic.get_next_eligible_sec() > before) this._log_game_barrage_next_time('玩家放猫或使用道具导致延期');
        },
        _log_game_barrage_next_time: function (event_name) {
            var L = this._game_barrage_logic;
            var remaining_sec = Math.max(0.0, L.get_next_eligible_sec() - L.get_elapsed_sec());
            var next_unix_msec = int(_unixMs()) + int(Math.ceil(remaining_sec * 1000.0));
            log('[局内弹幕] ' + event_name + '，下次弹幕时间：' + new Date(next_unix_msec).toString() + '（unix_ms=' + next_unix_msec + '）');
        },
        _reset_game_barrage_session_state: function () {
            this._game_barrage_session_active = false;
            this._game_barrage_mode = MODE_DISABLED;
            this._game_barrage_ad_active = false;
            this._game_barrage_logic.reset();
        },
        _reset_game_barrages: function () {
            this._reset_game_barrage_session_state();
            this._game_barrage_page_supported = false;
            if (this._bullets_area !== null) {
                this._bullets_area.clear_all();
                this._bullets_area.set_layout_active(false);
            }
        },
        _restart_game_barrages_after_continue: function () {
            if (this._bullets_area !== null) this._bullets_area.clear_all();
            this._start_game_barrage_session(this._game_barrage_page_supported);
        },
        _on_game_barrage_ad_shown: function (placement_id) {
            if (!GameBarrageLogic.is_fullscreen_ad_placement(placement_id)) return;
            if (this._game_barrage_session_active) this._sync_game_barrage_clock();
            this._game_barrage_ad_active = true;
        },
        /** data.placement_id (unikit_manager.gd:1182-1184); MDAds hiện phát khoá "placement" -> đọc cả hai. */
        _on_game_barrage_ad_impression: function (data) {
            var placement_id = String(dget(data, 'placement_id', dget(data, 'placement', '')));
            this._on_game_barrage_ad_shown(placement_id);
        },
        _on_game_barrage_ad_closed: function (placement_id) {
            if (!GameBarrageLogic.is_fullscreen_ad_placement(placement_id)) return;
            var resumed_from_ad = this._game_barrage_ad_active;
            if (this._game_barrage_session_active) this._sync_game_barrage_clock();
            this._game_barrage_ad_active = false;
            if (this._game_barrage_session_active && resumed_from_ad) this._log_game_barrage_next_time('从广告回到前台');
        },
        _on_game_barrage_ad_error: function (placement_id, _message) { this._on_game_barrage_ad_closed(placement_id); },
        _on_game_settings_opened: function () {
            this._game_barrage_settings_open = true;
            this.pause_like_hand_clock();
        },
        _on_game_settings_closed: function () {
            this.resume_like_hand_clock();
            this._game_barrage_settings_open = false;
            this._sync_game_barrage_clock();
            this._try_start_game_barrage_wave();
        },

        // ------------------------------------------------------------------ app ra / vào nền (:1952-1985)
        /** _notification(what): engine cần gửi NOTIFICATION_APPLICATION_FOCUS_IN / _OUT (cc.game EVENT_SHOW / HIDE). */
        _notification: function (what) {
            if (!this.is_showing()) return;
            if (what === NOTIFICATION_APPLICATION_FOCUS_IN) {
                this._is_app_foreground = true;
                this._idle_time = 0.0;
                this._on_application_focus_in();
            } else if (what === NOTIFICATION_APPLICATION_FOCUS_OUT) {
                this._is_app_foreground = false;
                this._on_application_focus_out();
            }
        },
        _on_application_focus_in: function () {
            var resumed_from_ad = this._game_barrage_ad_active;
            this._sync_game_barrage_clock();
            this._game_barrage_ad_active = false;
            if (this._game_barrage_session_active && resumed_from_ad) this._log_game_barrage_next_time('从广告回到前台');
            this._reeval_ad_unavailable_badge();
        },
        _on_application_focus_out: function () { this._sync_game_barrage_clock(); },
        _on_gear_btn_pressed: function () {},
        /**
         * PANDOKU (anh 08/12 "sửa phím back"): Back cứng = nút ← đầu trang (gốc để trống). Popup đang mở thì MDUI.backButton
         * đã gửi Back cho popup trên cùng; tới đây là bàn chơi đang trên cùng. Nút ← đang khoá (intro bàn, toast) hay ván đã
         * xong thì bỏ qua, như chạm vào nút đang khoá.
         */
        _on_back_request: function () {
            if (this._is_complete) return;
            var h = so(this._back_setting_header);
            if (!h || typeof h.is_back_ready !== 'function' || !h.is_back_ready()) return;
            this._on_gear_btn_pressed();
        },

        // ------------------------------------------------------------------ _process + gợi ý chờ (:1997-2068)
        _process: function (delta) {
            this._sync_game_barrage_clock();
            this._try_start_game_barrage_wave();
            var gr = this._gesture_recognizer;
            if (this._drag_in_progress && gr && typeof gr.on_drag_tick === 'function') gr.on_drag_tick(this._last_drag_pos);  // SwipeGuardRecognizer
            var lhs = this._like_hand_state;
            if (!lhs.clock_paused) {
                lhs.in_game_sec += delta;
                if (this._continue_clock_started) this._continue_play_sec += delta;
                if (this._can_operate_board()) this._operable_sec += Math.min(delta, OPERABLE_DELTA_CAP_SEC);
            }
            var bt = so(this._bt);
            if (bt.is_idle_hint_playing()) {
                this._idle_hint_play_time += delta;
                if (this._idle_hint_play_time >= IDLE_HINT_REPEAT_PLAY_SEC) {
                    this._stop_idle_tool_hint();
                    this._idle_time = 0.0;
                    return;
                }
            }
            if (!this._can_show_idle_hint()) return;
            this._idle_time += delta;
            if (this._idle_time >= this._idle_hint_delay && !bt.is_idle_hint_playing()) this._play_idle_tool_hint();
        },
        _reset_idle_hint: function () {
            this._idle_time = 0.0;
            this._stop_idle_tool_hint();
        },
        _select_idle_tool_kind: function () {
            var locate_n = int(st('get_tool_count', 'locate') || 0);
            var hint_n = int(st('get_tool_count', 'hint') || 0);
            if ((locate_n > 0) === (hint_n > 0)) return _random() < 0.5 ? ToolKind.HINT : ToolKind.LOCATE;
            return locate_n > 0 ? ToolKind.LOCATE : ToolKind.HINT;
        },
        _play_idle_tool_hint: function () {
            var kind = this._select_idle_tool_kind();
            if (!so(this._bt).play_idle_hint(kind)) return;
            this._idle_hint_play_time = 0.0;
            this._idle_hint_round_count += 1;
        },
        _stop_idle_tool_hint: function () { so(this._bt).stop_idle_hint(); },

        // ------------------------------------------------------------------ nháp (draft) (:2081-2700)
        // AB draft_mode = 0: is_tool_mode() false -> _on_draft_btn_pressed dừng ở _is_draft_unlocked; vẫn port đủ.
        _is_draft_unlocked: function () {
            if (!abCfg('draft_mode')) return false;
            if (!ab('draft_mode', 'is_tool_mode', false)) return false;
            return curLevel() >= DRAFT_MIN_LEVEL;
        },
        _on_draft_btn_pressed: function () {
            if (this._entry_anim_playing || this._tool_btns_locked) return;
            if (this._is_complete || this._wrong_guess_pending) return;
            if (!this._is_draft_unlocked()) return;
            if (this._draft_busy) return;
            // Tracker.track_btn_click: bỏ
            this._reset_idle_hint();
            this._lock_draft_ui_briefly();
            if (this._draft_mode) { this._exit_draft_mode_and_clear(); return; }
            if (!this._consume_tool(ToolKind.DRAFT)) return;
            st('mark_current_level_dirty');
            if (!this._isolate_onefish_main_state()) {
                st('mark_dda_tool_or_revive_used');
                st('inc_today_tool_consumed');
            }
            this._enter_draft_mode();
        },
        _on_apply_btn_pressed: function () {
            if (this._entry_anim_playing || this._tool_btns_locked || this._is_complete || this._wrong_guess_pending) return;
            if (!this._draft_mode) return;
            if (this._draft_busy) return;
            // Tracker.track_btn_click: bỏ
            this._reset_idle_hint();
            this._lock_draft_ui_briefly();
            this._apply_draft_commit();
        },
        _lock_draft_ui_briefly: function () {
            this._draft_busy = true;
            var self = this;
            this.create_countdown(DRAFT_UI_LOCK_SEC, function () { self._draft_busy = false; });
        },
        _enter_draft_mode: function () {
            this._draft_mode = true;
            this._ensure_input_system();
            this._gesture_recognizer.active_scheme = this._draft_scheme;
            this._gesture_recognizer.reset_for_scheme_switch();
            st('inc_game_total_stat', this._game_type(), 'draft_used_total');
            this._draft_enter_ms = _ticks();
            this._draft_used_this_level = true;
            so(this._bt).set_kind_selected(ToolKind.DRAFT, true);
            this._layout_bottom_tools(ToolLayout.DRAFT_ON);
            if (this._apply_btn) {
                this._apply_btn.setVisibleG(true);
                this._apply_btn.setModulate([1, 1, 1, 1]);
            }
        },
        _exit_draft_mode_and_clear: function (skip_cell_clear, from_apply) {
            var was_in_draft = this._draft_mode;
            if (was_in_draft) {
                this._record_draft_exit_stats();
                if (!from_apply) st('inc_game_total_stat', this._game_type(), 'draft_stop_used_total');
            }
            this._draft_mode = false;
            if (this._gesture_recognizer && this._normal_scheme) {
                this._gesture_recognizer.active_scheme = this._normal_scheme;
                this._gesture_recognizer.reset_for_scheme_switch();
            }
            so(this._bt).set_kind_selected(ToolKind.DRAFT, false);
            this._layout_bottom_tools();
            if (this._apply_btn) this._apply_btn.setVisibleG(false);
            if (!this._board_view || skip_cell_clear) return;
            var animate_cross = was_in_draft, draft_marks = this._collect_draft_marks(), bv = so(this._board_view);
            for (var k in draft_marks) {
                if (!draft_marks.hasOwnProperty(k)) continue;
                var key = vparse(k), cv = bv.get_cell_view(key.x, key.y);
                if (!cv) continue;
                cv = so(cv) || cv;
                if (animate_cross && draft_marks[k] === CellState.DRAFT_CROSS) cv.play_draft_cross_disappear();
                else cv.change_state({ state: CellState.EMPTY, play_anim: false });
            }
        },
        _set_cell_draft: function (r, c, mark) {
            if (!this._board_view) return;
            var cv = so(this._board_view).get_cell_view(r, c);
            if (!cv) return;
            cv = so(cv) || cv;
            cv.change_state({ state: mark, play_anim: false });
        },
        /** {"r_c": mark} các ô đang nháp (thứ tự hàng rồi cột như duyệt gốc). */
        _collect_draft_marks: function () {
            var out = {};
            if (!this._board_view) return out;
            var board = so(this._board_view).get_board();
            for (var r = 0; r < board.length; r++) {
                var row = board[r];
                for (var c = 0; c < row.length; c++) if (CellState.is_draft(int(row[c]))) out[vkey(r, c)] = int(row[c]);
            }
            return out;
        },
        _record_draft_exit_stats: function () {
            var gt = this._game_type();
            if (this._draft_enter_ms > 0) {
                var dur_ms = _ticks() - this._draft_enter_ms;
                if (dur_ms > 0) st('inc_game_total_stat', gt, 'draft_time_total_ms', dur_ms);
            }
            this._draft_enter_ms = 0;
            var wrong_count = 0, correct_count = 0, draft_marks = this._collect_draft_marks();
            for (var k in draft_marks) {
                if (!draft_marks.hasOwnProperty(k)) continue;
                var key = vparse(k), mark = draft_marks[k], is_sol = this._is_solution_cell(key.x, key.y);
                if (mark === CellState.DRAFT_CAT) {
                    if (is_sol) correct_count += 1; else wrong_count += 1;
                } else if (mark === CellState.DRAFT_CROSS) {
                    if (is_sol) wrong_count += 1;
                }
            }
            if (wrong_count > 0) st('inc_game_total_stat', gt, 'draft_error_total', wrong_count);
            else if (correct_count > 0) st('inc_game_total_stat', gt, 'draft_correct_total', correct_count);
        },
        _has_draft_marks: function () {
            if (!this._board_view) return false;
            var board = so(this._board_view).get_board();
            for (var r = 0; r < board.length; r++) {
                for (var c = 0; c < board[r].length; c++) if (CellState.is_draft(int(board[r][c]))) return true;
            }
            return false;
        },
        _show_apply_btn_animated: function () {
            if (!this._apply_btn) return;
            var ap = this._apply_anim ? real(this._apply_anim).anim() : null;
            if (ap && ap.has('Appear')) {
                if (ap.isPlaying() && ap.name === 'Appear') return;
                ap.play('Appear');
            } else {
                this._apply_btn.setModulate([1, 1, 1, 1]);
            }
        },
        _hide_apply_btn_animated: function () {
            if (!this._apply_btn) return;
            var ap = this._apply_anim ? real(this._apply_anim).anim() : null, self = this;
            if (ap && ap.has('Disappear') && vis(this._apply_btn)) {
                ap.play('Disappear');
                onceNode(this._apply_anim, 'animation_finished', function (anim_name) {
                    if (anim_name === 'Disappear' && self._apply_btn) self._apply_btn.setVisibleG(false);
                });
            } else {
                this._apply_btn.setVisibleG(false);
            }
        },
        _is_solution_fully_placed: function () {
            var sz = int(dget(this._level_config, 'size', 0));
            if (sz <= 0) return false;
            var total = 0, filled = 0, bv = so(this._board_view);
            for (var r = 0; r < sz; r++) {
                for (var c = 0; c < sz; c++) {
                    if (!this._is_solution_cell(r, c)) continue;
                    total += 1;
                    if (bv.get_cell_state(r, c) === CellState.CAT) filled += 1;
                }
            }
            return total > 0 && filled === total;
        },
        _clear_draft_rollback_state: function () { this._draft_lethal_wrong_cells = []; },
        _apply_draft_commit: function () {
            var to_apply = [], draft_marks = this._collect_draft_marks(), k, i, item, pos;
            for (k in draft_marks) if (draft_marks.hasOwnProperty(k)) to_apply.push({ pos: vparse(k), mark: draft_marks[k] });
            if (!to_apply.length) { this._exit_draft_mode_and_clear(); return; }
            this._cat_streak_placed_this_drag = false;
            this._cat_streak_pending_break = false;
            this._cat_streak = 0;
            st('inc_game_total_stat', this._game_type(), 'draft_apply_used_total');
            // :2403-2411 đường chéo (cột - hàng) tăng dần, cùng chéo thì hàng lớn trước
            to_apply.sort(function (a, b) {
                var pa = a.pos, pb = b.pos, da = pa.y - pa.x, db = pb.y - pb.x;
                if (da !== db) return da - db;
                return pb.x - pa.x;
            });
            var wrong_draft_cats = [];
            for (i = 0; i < to_apply.length; i++) {
                var wp = to_apply[i].pos;
                if (int(to_apply[i].mark) === CellState.DRAFT_CAT && !this._is_solution_cell(wp.x, wp.y)) wrong_draft_cats.push(wp);
            }
            if (!this._lives_inf && wrong_draft_cats.length && wrong_draft_cats.length >= this._lives) {
                this._apply_draft_commit_lethal(wrong_draft_cats);
                return;
            }
            this._exit_draft_mode_and_clear(true, true);
            if (!this._board_view) return;
            var bv = so(this._board_view), wrong_positions = [], cross_positions = [];
            this._applying_draft_commit = true;
            this._combo_visual_suppressed = true;
            var draft_cat_top_right = { x: -1, y: -1 };
            if (typeof MDSound !== 'undefined' && MDSound.setSilent) MDSound.setSilent(true);
            var correct_cat_count = 0;
            for (i = 0; i < to_apply.length; i++) {
                pos = to_apply[i].pos;
                if (bv.get_cell_state(pos.x, pos.y) === CellState.CAT) continue;
                if (int(to_apply[i].mark) !== CellState.DRAFT_CAT) continue;
                if (!this._is_solution_cell(pos.x, pos.y)) continue;
                correct_cat_count += 1;
            }
            if (correct_cat_count > 0) {
                this._se_amortized_step = amortizedStep(trkGet('step_used') - this._se_last_step, correct_cat_count);
            }
            for (i = 0; i < to_apply.length; i++) {
                item = to_apply[i];
                pos = item.pos;
                var m = item.mark;
                if (bv.get_cell_state(pos.x, pos.y) === CellState.CAT) continue;
                if (m === CellState.DRAFT_CROSS) { cross_positions.push(pos); continue; }
                if (m !== CellState.DRAFT_CAT) continue;
                if (!this._is_solution_cell(pos.x, pos.y)) { wrong_positions.push(pos); continue; }
                bv.set_cell_state(pos.x, pos.y, CellState.CAT, true, true, ChangeSource.DRAFT_APPLY, -1, '', false,
                    this._found_cat_spine_anim(ChangeSource.DRAFT_APPLY));
                if (draft_cat_top_right.x < 0 || pos.y > draft_cat_top_right.y ||
                    (pos.y === draft_cat_top_right.y && pos.x < draft_cat_top_right.x)) draft_cat_top_right = pos;
            }
            this._se_amortized_step = -1;
            for (i = 0; i < cross_positions.length; i++) {
                pos = cross_positions[i];
                var cross_cv = bv.get_cell_view(pos.x, pos.y);
                if (cross_cv) (so(cross_cv) || cross_cv).play_draft_cross_apply();
                else bv.set_cell_state(pos.x, pos.y, CellState.MARK, false, true, ChangeSource.DRAFT_APPLY);
            }
            if (typeof MDSound !== 'undefined' && MDSound.setSilent) MDSound.setSilent(false);
            if (draft_cat_top_right.x >= 0) snd('MARK_CAT');
            this._combo_visual_suppressed = false;
            this._flush_draft_batch_encourage(draft_cat_top_right);
            this._applying_draft_commit = false;
            if (draft_cat_top_right.x >= 0) this._broadcast_found_blink_all(draft_cat_top_right);
            this._update_remaining();
            this._flush_full_mark_after_draft_apply();
            if (wrong_positions.length > 0) { this._apply_draft_wrong_cats(wrong_positions); return; }
            this._validate_board();
        },
        _apply_draft_commit_lethal: function (wrong_draft_cats) {
            this._exit_draft_mode_and_clear(false, true);
            if (!this._board_view) return;
            var shown_count = Math.min(wrong_draft_cats.length, Math.max(this._lives, 1));
            var shown_wrong = wrong_draft_cats.slice(0, shown_count);
            this._draft_lethal_wrong_cells = shown_wrong.slice();
            this._update_remaining();
            this._apply_draft_wrong_cats(shown_wrong);
        },
        _rollback_draft_lethal_cells: function () {
            if (!this._draft_lethal_wrong_cells.length) return;
            var cells = this._draft_lethal_wrong_cells;
            this._draft_lethal_wrong_cells = [];
            if (!this._board_view) return;
            var bv = so(this._board_view);
            for (var i = 0; i < cells.length; i++) {
                bv.set_cell_state(cells[i].x, cells[i].y, CellState.EMPTY, false, true, ChangeSource.DRAFT_ROLLBACK);
            }
            this._update_remaining();
        },
        _flush_draft_batch_encourage: function (top_right) {
            var cf = this._combo_feedback_view ? so(this._combo_feedback_view) : null;
            if (!cf || top_right.x < 0) return;
            if (this._score_model.combo < 3) return;
            var pos_global = so(this._board_view).get_cell_global_center(top_right.x, top_right.y);
            cf.show_combo_text_only(this._score_model.combo, pos_global);
        },
        _on_draft_apply_wrong_batch_done: function () {},
        /** Coroutine (:2662-2717) -> done() khi xong (kể cả bị huỷ giữa chừng). */
        _apply_draft_wrong_cats: function (wrong_positions, done) {
            done = typeof done === 'function' ? done : function () {};
            this._draft_apply_conflict_shown = false;
            this._draft_apply_violated_rules.length = 0;
            var i, self = this;
            for (i = 0; i < wrong_positions.length; i++) this.do_wrong_guess_mark(wrong_positions[i].x, wrong_positions[i].y, true);
            if (this._draft_apply_violated_rules.length) {
                this._stop_rule_highlight();
                for (i = 0; i < this._draft_apply_violated_rules.length; i++) this._on_rule_violated(this._draft_apply_violated_rules[i], true);
            }
            var tail = function () {
                var bv = so(self._board_view);
                if (self._lives <= 0) {
                    bv.play_cat_cry_loop_all();
                    if (!self._draft_apply_conflict_shown) {
                        MDUI.blockInputBriefly(self.node, 2.0);
                        bv.disable_touch_for(2.0);
                    }
                } else if (self._is_solution_fully_placed()) {
                    self._wrong_guess_pending = false;
                    self._validate_board();
                    done();
                    return;
                } else {
                    bv.play_cat_frustrated_all();
                }
                self._on_draft_apply_wrong_batch_done();
                MDUI.after(0.4, function () {
                    if (self.node._gdead) return;
                    self._update_remaining();
                    self._wrong_guess_pending = false;
                });
                if (self._lives <= 0) {
                    MDUI.after(0.6, function () {
                        if (self.node._gdead || !self.node.gvis) return;
                        self._on_game_fail();
                    });
                }
                done();
            };
            if (this._draft_apply_conflict_shown) {
                var dur = conflictSec();
                if (this._lives <= 0) {
                    MDUI.blockInputBriefly(this.node, dur + 2.0);
                    so(this._board_view).disable_touch_for(dur + 2.0);
                }
                var token = this._conflict_anim_token;
                MDUI.after(dur, function () {
                    if (self.node._gdead || !self.node.gvis || token !== self._conflict_anim_token) { done(); return; }
                    tail();
                });
                return;
            }
            tail();
        },
        // _cmd_draft / _cmd_draft_win / _cmd_win (cheat, :2724-2755, :2826-2828): bỏ
        // PANDOKU: cheat cho anh test (nút Cheat của Settings, chỉ gói test — MDSettingPage MD_CHEAT_PKGS)
        /** Thắng màn: đặt hết quân theo lời giải (mỗi 0,12 s) rồi kiểm bàn như người chơi tự đặt. */
        _md_cheat_win: function () {
            var sz = dget(this._level_config, 'size', 0), sol = this._puzzle && this._puzzle.solution, self = this, cells = [];
            if (!sol || this._is_complete || this._md_cheat_running) return false;
            for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) if (sol[r][c]) cells.push([r, c]);
            // dừng khi đề đổi (Back / màn sau / chơi lại giữa chuỗi: ô đã đặt mất gấu) hoặc trang ẩn
            var puz = this._puzzle;
            this._md_cheat_running = true;
            (function step(i) {
                var bv = so(self._board_view), reset = false;
                for (var j = 0; j < i && !reset; j++) reset = bv.get_cell_state(cells[j][0], cells[j][1]) !== CellState.CAT;
                if (self.node._gdead || self._is_complete || self._puzzle !== puz || !self.node.gvis || reset) {
                    self._md_cheat_running = false;
                    return;
                }
                if (i >= cells.length) { self._md_cheat_running = false; self._update_remaining(); self._validate_board(); return; }
                if (so(self._board_view).get_cell_state(cells[i][0], cells[i][1]) !== CellState.CAT) self.do_place_cat(cells[i][0], cells[i][1]);
                MDUI.after(0.12, function () { step(i + 1); });
            })(0);
            return true;
        },
        /** Đầy bánh bao (mạng): như hồi sinh — mạng = trần, thanh mạng vẽ lại + hiện lại ô đã mất. */
        _md_cheat_full_lives: function () {
            if (this._lives === undefined || this._lives_inf || this._is_complete) return false;
            this._lives = this._life_cap;
            if (typeof this._refresh_life_bar_display === 'function') this._refresh_life_bar_display();
            else if (so(this._life_bar) && so(this._life_bar).refresh) so(this._life_bar).refresh(this._lives);
            var lb = so(this._life_bar);
            if (lb && typeof lb.revive_all === 'function') lb.revive_all();
            return true;
        },

        // ------------------------------------------------------------------ cài đặt / gợi ý (:2756-2862)
        _on_settings_btn_pressed: function () { this._md_open_settings(false); },
        /** PANDOKU (anh 01/11): nút Cheat góc dưới trái (gói test): như bánh răng nhưng mở thẳng bảng cheat. */
        _on_md_cheat_btn_pressed: function () {
            if (typeof MDSettingPage !== 'undefined' && MDSettingPage.cheatPkg()) this._md_open_settings(true);
        },
        _md_open_settings: function (cheat) {
            if (this._is_complete) return;
            // Tracker.track_btn_click: bỏ
            vibAt('OPTIONS_BTN');
            this._on_game_settings_opened();
            MDUI.show('setting', {
                cheat: !!cheat,
                is_game_mode: true,
                on_restart: this._mdBind('_on_restart_requested'),
                on_close: this._mdBind('_on_game_settings_closed'),
                on_pattern_changed: this._mdBind('_apply_pattern_mode')
            });
            if (typeof MDRedDot !== 'undefined' && MDRedDot.dismiss) {
                MDRedDot.dismiss(MDRedDot.DOT && MDRedDot.DOT.PATTERN_ENTRY ? MDRedDot.DOT.PATTERN_ENTRY : 'pattern_entry');
            }
        },
        _apply_pattern_mode: function () {
            if (!this._board_view) return;
            var on = !!st('is_pattern_mode_on');
            so(this._board_view).set_pattern_mode(on, true);
        },
        _on_hint_dismissed: function () {
            // Tracker.track_btn_click: bỏ
            trkInc('hint_stop_used');
            this._cleanup_hint();
            this._show_banner_if_eligible(this._banner_ad_position());
        },
        _cleanup_hint: function () {
            this._close_chain_detail();
            this._clear_hint_highlights();
            so(this._board_view).clear_hint_cells();
            this._hint_data = {};
        },
        _close_chain_detail: function () {
            this._chain_detail_active = false;
            if (this._chain_detail_layer) {
                var L = real(nodeOf(this._chain_detail_layer));
                if (L && !L._gdead) L.free();
                this._chain_detail_layer = null;
            }
            var ho = so(this._hint_overlay);
            if (ho && ho._overlay) ho._overlay.setVisibleG(true);
        },
        _play_screen_shake: function () {
            var bvn = real(this._board_view), ox = bvn.gx;
            var tw = MDTween.create(this.node);
            tw.tweenProperty(bvn, 'position:x', ox + 8.0, 0.05);
            tw.tweenProperty(bvn, 'position:x', ox - 8.0, 0.05);
            tw.tweenProperty(bvn, 'position:x', ox + 5.0, 0.04);
            tw.tweenProperty(bvn, 'position:x', ox - 5.0, 0.04);
            tw.tweenProperty(bvn, 'position:x', ox, 0.03);
        },
        _can_show_idle_hint: function () {
            var base_ok = this.node.gvis && !this._is_complete && !this._wrong_guess_pending && !vis(this._hint_overlay);
            if (!base_ok) return false;
            if (this._idle_hint_round_count >= 1) return false;
            return true;
        },
        _clear_hint_highlights: function () {
            if (this._hint_highlight_layer) {
                var L = real(this._hint_highlight_layer);
                if (L && !L._gdead) this._park_hint_layer(L);
                this._hint_highlight_layer = null;
            }
        },
        /**
         * PANDOKU lag: bấm gợi ý dựng tới 23 ô cell (~370 ms / lần trên Pie64) -> đóng gợi ý thì giữ lớp (ẩn) và ô tạm (về
         * trống như bàn dùng lại ô, ẩn) cho lần sau. Lớp là con của trang nên free cùng trang.
         */
        _park_hint_layer: function (L) {
            for (var i = L.gChildren.length - 1; i >= 0; i--) {
                var c = L.gChildren[i];
                if (c.lazy || c._gdead) continue;
                if (!c._mdTempCell || !c.sobj || typeof c.sobj._reset_to_empty_baseline !== 'function') { c.free(); continue; }
                c.sobj._reset_to_empty_baseline();
                c.setVisibleG(false);
                c._mdTempFree = true;
            }
            L.setVisibleG(false);
            this._hint_park = L;
        },
        _on_game_win: function () {},
        _is_no_mistake_level: function () { return false; },
        is_full_hp_win: function () { return this._lives === this._life_cap; },
        _display_lives: function () { return this._lives_inf ? 99 : this._lives; },
        is_perfect_win: function () {
            if (this._lives_inf) return true;
            return this._is_no_mistake_level() && this.is_full_hp_win();
        },
        _on_restart_requested: function () {},
        _win_ui_name: function () { return ''; },
        _reward_pos_for: function (kind) {
            if (kind === ToolKind.LOCATE) return AdPos.PROPS_NORMAL_LOCATE;
            if (kind === ToolKind.MOUSE) return AdPos.PROPS_NORMAL_MOUSE;
            if (kind === ToolKind.DRAFT) return AdPos.PROPS_NORMAL_DRAFT;
            return AdPos.PROPS_NORMAL_HINT;
        },

        // ------------------------------------------------------------------ toast thắng (:2930-2986)
        /** await -> done(bool): có toast thì chờ 1,5 s (toast tự ẩn ở 1,3 s). */
        _play_win_toast_and_wait: function (done) {
            done = typeof done === 'function' ? done : function () {};
            var toastN = this._maybe_show_win_toast();
            if (!toastN) { done(false); return; }
            this.create_countdown(1.3, function () {
                var tn = real(nodeOf(toastN));
                if (tn && !tn._gdead) so(tn).hide_toast();
            });
            MDUI.after(1.5, function () { done(true); });
        },
        _maybe_show_win_toast: function () {
            if (this._auto_x_banner_shown) {
                log('[WinToast] auto_x banner shown(本局无手动标叉) → skip toast');
                return null;
            }
            var scale = int(dget(this._level_config, 'size', 0));
            var step = trkGet('step_used');
            var tier = WinToastTier.determine_tier(scale, step);
            var covered = tier >= WinToastTier.TIER_PERFECT && tier <= WinToastTier.TIER_P10;
            if (!covered) {
                log('[WinToast] scale=' + scale + ' step=' + step + ' tier=' + WinToastTier.tier_name(tier) + ' covered=false → skip');
                return null;
            }
            var toastN = this._resolve_win_toast_node(tier);
            if (!toastN) {
                log('[WinToast] scale=' + scale + ' step=' + step + ' tier=' + WinToastTier.tier_name(tier) + ' → node missing, skip');
                return null;
            }
            var ts = so(toastN);
            ts.set_message(WinToastMessages.pick_random(tier, step, scale));
            ts.show_toast({});
            return toastN;
        },
        _resolve_win_toast_node: function (tier) {
            switch (tier) {
                case WinToastTier.TIER_PERFECT: return this.node.find('Root/WinToast04');
                case WinToastTier.TIER_P5: return this.node.find('Root/WinToast03');
                case WinToastTier.TIER_P10: return this.node.find('Root/WinToast02');
                case WinToastTier.TIER_P20: return this.node.find('Root/WinToast01');
            }
            return null;
        },

        // ------------------------------------------------------------------ bố cục bàn (:2988-3060)
        /** _relayout_board.call_deferred() */
        _on_board_container_resized: function () {
            var self = this;
            MDUI.after(0, function () { self._relayout_board(); });
        },
        _grid_intro_sync_total: function (board_intro) {
            var bi = so(board_intro);
            if (!bi) return 0.0;
            return bi.get_cell_fade_complete_time();
        },
        /** BoardContainerCell_01 (g3_*): game_grid_ui = 0 -> nhánh else (khôi phục giá trị gốc đã chụp). */
        _apply_grid_ui_entry_anim: function (board_intro) {
            var bi = so(board_intro);
            if (!bi) return;
            if (!this._grid_ui_anim_baked_captured) {
                this._grid_ui_anim_baked_scale_curve = int(bi.g3_cell_scale_curve);
                this._grid_ui_anim_baked_scale_dur = bi.g3_cell_scale_duration;
                this._grid_ui_anim_baked_scale_curve_res = bi.g3_cell_scale_custom_curve;
                this._grid_ui_anim_baked_captured = true;
            }
            if (ab('game_grid_ui', 'is_single_line', false)) {
                bi.g3_cell_scale_enabled = true;
                bi.g3_cell_scale_from = 0.0;
                bi.g3_cell_scale_curve = 1;                           // AutoAnimCurve.EaseType.LINEAR
                bi.g3_cell_scale_duration = bi.g3_cell_fade_duration;
            } else {
                bi.g3_cell_scale_curve = this._grid_ui_anim_baked_scale_curve;
                bi.g3_cell_scale_duration = this._grid_ui_anim_baked_scale_dur;
                bi.g3_cell_scale_custom_curve = this._grid_ui_anim_baked_scale_curve_res;
            }
        },
        _relayout_board: function () {
            if (isEmptyDict(this._level_config) || !has(this._level_config, 'size')) return;
            var size_n = int(this._level_config.size);
            var intrinsic = intrinsicSizeFor(size_n);
            var bvn = real(this._board_view), bc = real(this._board_container);
            var target_width = this._md_board_fit(bc);
            var board_scale = target_width / intrinsic[0];
            bvn.setProp('size', [intrinsic[0], intrinsic[1]]);
            bvn.setProp('pivot_offset', [0, 0]);
            bvn.setScaleG(board_scale, board_scale);
            var visible_w = intrinsic[0] * board_scale, visible_h = intrinsic[1] * board_scale;
            var wanted_min_h = visible_h;
            if (!isEqualApprox(+(bc.getProp('custom_minimum_size:y') || 0), wanted_min_h)) bc.setProp('custom_minimum_size:y', wanted_min_h);
            bvn.setPos((bc.gw - visible_w) / 2.0, (bc.gh - visible_h) / 2.0);
            // PANDOKU: khung tre (ảnh mockup D đúng cỡ, lề từng cạnh PANDA_FRAME_OUT) ôm đúng rect bàn
            var frame = this.node.find('Root/VBoxContainer/BoardContainer/PandaFrame');
            if (frame) {
                frame = real(frame);
                var O = PANDA_FRAME_OUT, fx = (bc.gw - visible_w) / 2.0, fy = (bc.gh - visible_h) / 2.0;
                frame.setProp('offset_left', fx - O[0]);
                frame.setProp('offset_top', fy - O[1]);
                frame.setProp('offset_right', fx + visible_w + O[2]);
                frame.setProp('offset_bottom', fy + visible_h + O[3]);
            }
            var glow = so(this._board_outer_glow);
            if (glow && glow.sync_to_board) glow.sync_to_board();
            else log('MDBaseGamePage: thieu BoardOuterGlow.sync_to_board');
            so(this._board_view).apply_compensated_cell_corner_radius();
            this._md_queue_fit_tools();
        },
        /**
         * PANDOKU 16/11: cạnh bàn lớn nhất vừa VBox — chiều cao VBox trừ cỡ tối thiểu các khối khác (đệm, hàng, công cụ,
         * banner) và khoảng cách giữa chúng, kẹp [PANDA_BOARD_MIN, PANDA_BOARD_MAX]. Không đọc cỡ hiện tại của BoardContainer
         * nên lần xếp đầu (min cũ) hay khi đổi cỡ đều ra cùng số -> resized lặp lại không đổi gì.
         */
        _md_board_fit: function (bc) {
            var vbox = bc ? bc.gParent : null;
            if (!vbox || vbox.gType !== 'VBoxContainer' || typeof vbox._visibleKids !== 'function') return FIXED_BOARD_WIDTH;
            var P = vbox.P, par = vbox.gParent, H = 0;
            function nm(v) { return typeof v === 'number' ? v : 0; }
            if (par && par.isControl) H = par.gh * (nm(P.anchor_bottom) - nm(P.anchor_top)) + nm(P.offset_bottom) - nm(P.offset_top);
            if (!(H > 0)) H = MDLayout.view()[1];
            var kids = vbox._visibleKids(), sep = P['theme_override_constants/separation'], used = 0;
            if (typeof sep !== 'number') sep = 4;                                   // BoxContainer mặc định (MDLayout TH.boxSep)
            for (var i = 0; i < kids.length; i++) if (kids[i] !== bc) used += kids[i].minSize()[1];
            var fit = H - used - sep * Math.max(0, kids.length - 1);
            if (!(fit > 0)) return FIXED_BOARD_WIDTH;
            return Math.max(PANDA_BOARD_MIN, Math.min(PANDA_BOARD_MAX, Math.floor(fit)));
        },
        /**
         * PANDOKU 16/11 (anh: "để 3 booster to hết mức có thể (ko chạm vào bảng, vẫn đủ chỗ cho banner)"): vòng gỗ công cụ
         * phóng theo khoảng trống giữa đáy khung tre và mép trên dải quảng cáo (AdBanner) — chừa PANDA_TOOL_CLEAR trên /
         * dưới, kẹp [PANDA_TOOL_K_MIN, giới hạn ngang theo khoảng cách nút đang hiện], tâm vòng giữa khoảng trống. Đo trong hệ
         * VBox (một lần xếp); chỉ dời BottomTools (offset trên = dưới, không đổi cỡ) + ApplyBtn -> VBox không xếp lại.
         */
        _md_queue_fit_tools: function () {
            if (this._md_fit_q) return;
            this._md_fit_q = true;
            var self = this;
            MDUI.after(0, function () { self._md_fit_q = false; self._md_fit_tools(); });
        },
        _md_fit_tools: function () {
            var bt = this._bt ? real(this._bt) : null, bc = this._board_container ? real(this._board_container) : null;
            var ad = this._ad_banner ? real(this._ad_banner) : null;
            var row = bt ? bt.gParent : null, vbox = bc ? bc.gParent : null;
            if (!bt || !bc || !ad || !row || !vbox || row.gParent !== vbox || ad.gParent !== vbox) return;
            var frame = this.node.find('Root/VBoxContainer/BoardContainer/PandaFrame');
            frame = frame ? real(frame) : null;
            var fb = frame ? frame.P.offset_bottom : null;
            var frame_bottom = bc.gy + (typeof fb === 'number' ? fb : bc.gh), ad_top = ad.gy;
            var btns = [], xs = [], i;
            for (i = 0; i < PANDA_TOOL_BTNS.length; i++) {
                var b = bt.find(PANDA_TOOL_BTNS[i]);
                if (!b || b.lazy) continue;
                btns.push(b);
                if (b.gParent && b.gParent.gvis !== false) xs.push(b.gParent.gx + b.gParent.gw / 2.0);
            }
            if (!btns.length) return;
            xs.sort(function (a, b2) { return a - b2; });
            var spacing = Infinity;
            for (i = 1; i < xs.length; i++) spacing = Math.min(spacing, xs[i] - xs[i - 1]);
            var k_max = Math.min(PANDA_TOOL_K_MAX, (spacing - PANDA_TOOL_GAP) / PANDA_RING_D);
            var top_lim = frame_bottom + PANDA_TOOL_CLEAR[0], bot_lim = ad_top - PANDA_TOOL_CLEAR[1], avail = bot_lim - top_lim;
            var k = Math.max(PANDA_TOOL_K_MIN, Math.min(k_max, avail / PANDA_RING_D));
            var cy = k * PANDA_RING_D <= avail ? (top_lim + bot_lim) / 2.0 : (frame_bottom + ad_top) / 2.0;
            var b0 = btns[0], ring_local = b0.gParent.gy + b0.gy + b0.gh / 2.0 + PANDA_RING_DY * k;
            var off = Math.round((cy - row.gy - ring_local) * 100) / 100;
            for (i = 0; i < btns.length; i++) {
                if (btns[i].gsx !== k || btns[i].gsy !== k) btns[i].setScaleG(k, k);
                var sb = so(btns[i]);
                if (sb) sb._base_scale = [k, k];                     // nhấn / thả co giãn quanh cỡ mới (ToolButton)
                // vùng chạm Hit gốc cao hơn mép trên vòng ~32 đv x k -> lấn mép dưới hàng ô cuối; thu về sát vòng
                var hit = btns[i].find('Hit'), hit_top = btns[i].gh / 2.0 + PANDA_RING_DY - PANDA_RING_D / 2.0 - 4.0;
                if (hit && !hit.lazy && hit.P.offset_top < hit_top) hit.setProp('offset_top', hit_top);
            }
            if (bt.P.offset_top !== off) { bt.setProp('offset_top', off); bt.setProp('offset_bottom', off); }
            var ab = this._apply_btn ? real(this._apply_btn) : null;
            if (ab) {
                if (!this._md_apply_base) this._md_apply_base = [+(ab.P.offset_top || 0), +(ab.P.offset_bottom || 0)];
                var mv = off + PANDA_RING_DY * (k - 1.0);
                if (ab.P.offset_top !== this._md_apply_base[0] + mv) {
                    ab.setProp('offset_top', this._md_apply_base[0] + mv);
                    ab.setProp('offset_bottom', this._md_apply_base[1] + mv);
                }
            }
            this._md_tool_k = k;
        },

        // ------------------------------------------------------------------ bàn tay khen (:3064-3200)
        play_like_hand: function (global_pos, anim) {
            var like_hand = this._acquire_like_hand();
            MDLayout.setGlobalPos(like_hand, global_pos);
            like_hand.setScaleG(0.6, 0.6);
            like_hand.setZ(41);
            var apn = real(like_hand.find('AnimationPlayer')), ap = apn.anim(), self = this;
            onceNode(apn, 'animation_finished', function () { self._release_like_hand(like_hand); });
            ap.play(LIKE_HAND_ANIM_NAMES[anim]);
            ap.seek(0, true);
            if (anim === LikeHandAnim.CLAP) snd('CLAP');
            else if (anim === LikeHandAnim.BLOW_TRUMPET) snd('BLOW_TRUMPET');
        },
        _acquire_like_hand: function () {
            if (this._like_hand_pool.length) {
                var node = this._like_hand_pool.pop();
                node.setVisibleG(true);
                var ap = real(node.find('AnimationPlayer')).anim();
                ap.play('RESET');
                ap.seek(0, true);
                ap.stop();
                return node;
            }
            return MDLayout.instance(LIKE_HAND_SCENE, this.node);
        },
        _release_like_hand: function (node) {
            if (!node || node._gdead) return;
            node.setVisibleG(false);
            if (this._like_hand_pool.length >= LIKE_HAND_POOL_MAX) { node.free(); return; }
            this._like_hand_pool.push(node);
        },
        _play_like_hand_on_cell: function (r, c, anim) {
            var cv = so(this._board_view).get_cell_view(r, c);
            if (!cv) return;
            var cn = real(nodeOf(cv));
            var cell_center = centerGlobal(cn);
            var y_offset = LIKE_HAND_Y_OFFSET;
            var cf = this._combo_feedback_view ? so(this._combo_feedback_view) : null;
            if (cf) y_offset -= cf.get_current_effects_height();
            if (anim === LikeHandAnim.STAR_EYE_CAT) {
                var board_scale_y = this._board_view ? real(this._board_view).gsy : 1.0;
                y_offset = -cn.gh * board_scale_y * 0.5;
            }
            cell_center[1] += y_offset;
            if (cf && cf.get_last_clamped_center_x() >= 0.0) {
                cell_center[0] = cf.get_last_clamped_center_x();
            } else {
                var viewport_w = MDLayout.view()[0], margin = this._get_like_hand_margin_for_anim(anim);
                cell_center[0] = clampf(cell_center[0], margin, viewport_w - margin);
            }
            this.play_like_hand(cell_center, anim);
        },
        _get_like_hand_margin_for_anim: function (anim) {
            if (anim === LikeHandAnim.STAR_EYE_CAT) return MARGIN_SPINE;
            return LIKE_HAND_MARGIN;
        },
        _decide_like_hand_for_correct_cat: function (trigger) {
            var none = { should_play: false, anim: LikeHandAnim.LIKE };
            if (trigger !== LikeHandTrigger.PLAYER_DOUBLE_TAP) return none;
            var sz = dget(this._level_config, 'size', 4);
            if (!has(LIKE_HAND_CONFIG_BY_SIZE, sz)) return none;
            var lhs = this._like_hand_state;
            if (!lhs.has_seen_first_cat) return none;
            var cfg = LIKE_HAND_CONFIG_BY_SIZE[sz];
            if (lhs.triggered_count >= int(cfg.max_triggers)) return none;
            if (lhs.in_game_sec - lhs.last_cat_sec < +cfg.min_interval) return none;
            return { should_play: true, anim: LikeHandAnim.LIKE };
        },
        _record_correct_cat: function (decision) {
            var lhs = this._like_hand_state;
            lhs.last_cat_sec = lhs.in_game_sec;
            lhs.has_seen_first_cat = true;
            if (dget(decision, 'should_play', false)) lhs.triggered_count += 1;
        },
        _seed_like_hand_first_cat_from_board: function () {
            if (this._like_hand_state.has_seen_first_cat) return;
            var sz = dget(this._level_config, 'size', 4), bv = so(this._board_view);
            for (var r = 0; r < sz; r++) {
                for (var c = 0; c < sz; c++) {
                    if (bv.get_cell_state(r, c) === CellState.CAT) { this._like_hand_state.has_seen_first_cat = true; return; }
                }
            }
        },
        _count_placed_cats: function (sz) {
            var n = 0, bv = so(this._board_view);
            for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) if (bv.get_cell_state(r, c) === CellState.CAT) n += 1;
            return n;
        },
        _would_be_last_cat_after_place: function (r, c) {
            var sz = dget(this._level_config, 'size', 4);
            var placed = this._count_placed_cats(sz);
            if (so(this._board_view).get_cell_state(r, c) !== CellState.CAT) placed += 1;
            return placed >= sz;
        },
        pause_like_hand_clock: function () { this._like_hand_state.clock_paused = true; },
        resume_like_hand_clock: function () { this._like_hand_state.clock_paused = false; },
        mark_continue_clock_started: function () {
            if (this._continue_clock_started) return;
            this._continue_clock_started = true;
        },
        _decide_clap_for_correct_cat: function (r, c) {
            var none = { should_play: false, anim: LikeHandAnim.CLAP };
            var sz = dget(this._level_config, 'size', 4), bv = so(this._board_view);
            if (sz < 6) return none;
            if (bv.get_region_cell_count(r, c) < 3) return none;
            if (this._draft_used_this_level) return none;
            if (bv.is_region_ever_marked_x(r, c)) return none;
            if (bv.is_region_ever_errored(r, c)) return none;
            return { should_play: true, anim: LikeHandAnim.CLAP };
        },
        _record_clap_played: function () { this._like_hand_state.last_cat_sec = this._like_hand_state.in_game_sec; },
        _on_board_cell_state_changed_for_r4: function (r, c, state, source) {
            if (source === undefined) source = 0;
            if (state === CellState.CAT) {
                this._record_cat_place_time(r, c);
                var self = this;
                MDUI.after(0, function () { self._refresh_r4_plus_cache(); });   // call_deferred
            } else if (state === CellState.MARK && source === ChangeSource.HINT) {
                this._like_hand_state.hint_marked_x_cells[r + '_' + c] = true;
            }
        },
        _record_cat_place_time: function (r, c) {
            var key = r + '_' + c, lhs = this._like_hand_state;
            if (!has(lhs.cat_place_times, key)) lhs.cat_place_times[key] = lhs.in_game_sec;
            lhs.latest_cat_key = key;
        },
        /** HintEngine.compute_r4_plus_cells -> MDHint.computeR4PlusCells (mảng {x, y}) -> {"r_c": true}. */
        _refresh_r4_plus_cache: function () {
            this._r4_plus_cells = {};
            if (isEmptyDict(this._puzzle)) return;
            var sz = dget(this._level_config, 'size', 4);
            var regions = dget(this._puzzle, 'regions', []), solution = dget(this._puzzle, 'solution', []);
            if (!regions.length || !solution.length) return;
            var board = so(this._board_view).get_cell_state_folded_board();
            var cells = typeof MDHint !== 'undefined' && MDHint.computeR4PlusCells ?
                MDHint.computeR4PlusCells(board, sz, regions, solution) : [];
            var out = {};
            for (var i = 0; i < cells.length; i++) out[vkey(cells[i].x, cells[i].y)] = true;
            this._r4_plus_cells = out;
        },
        _on_board_cell_state_changed_for_combo: function (r, c, state, source) {
            var cf = this._combo_feedback_view ? so(this._combo_feedback_view) : null;
            if (cf) cf.clear_last_clamped_center_x();
            if (state !== CellState.CAT) return;
            this._score_model.add_combo();
            if (!cf) return;
            var cell_global_pos = so(this._board_view).get_cell_global_center(r, c);
            if (this._combo_visual_suppressed) return;
            if (this._score_model.combo >= 3) cf.show_combo_text_only(this._score_model.combo, cell_global_pos);
        },
        _calc_combo_point_gain: function () { return Math.min(600 + Math.max(0, this._score_model.combo - 1) * 80, 1320); },
        _decide_blow_trumpet_for_correct_cat: function (r, c) {
            var none = { should_play: false, anim: LikeHandAnim.BLOW_TRUMPET };
            if (!has(this._r4_plus_cells, vkey(r, c))) return none;
            return { should_play: true, anim: LikeHandAnim.BLOW_TRUMPET };
        },
        _record_blow_trumpet_played: function () { this._like_hand_state.last_cat_sec = this._like_hand_state.in_game_sec; },

        // ------------------------------------------------------------------ MISSED_CROSS (:3426-3591)
        _decide_missed_cross: function (r, c) {
            var none = { should_play: false, anim: LikeHandAnim.STAR_EYE_CAT, cats: [] };
            var sz = dget(this._level_config, 'size', 4);
            if (sz < 6) return none;
            var regions = dget(this._puzzle, 'regions', []);
            if (!regions.length) return none;
            var lhs = this._like_hand_state, target_key = r + '_' + c, now = lhs.in_game_sec;
            var place_times = lhs.cat_place_times, triggered = lhs.missed_cross_triggered_cats;
            if (has(lhs.hint_marked_x_cells, target_key)) {
                log('[thumb_up] X(' + r + ',' + c + ') SKIP:该格 hint 道具曾打过 X');
                return none;
            }
            var latest_key = lhs.latest_cat_key;
            if (latest_key !== '') {
                var latest_cat = vparse(latest_key);
                if (containsCell(QueendokuCore.cells_excluded_by_cat(latest_cat, sz, regions), r, c)) {
                    log('[thumb_up] X(' + r + ',' + c + ') SKIP:落在最新猫(' + latest_key + ')排除区内');
                    return none;
                }
            }
            var missed_cross_delay = Page._missed_cross_delay_override >= 0.0 ? Page._missed_cross_delay_override : MISSED_CROSS_DELAY_SEC;
            var committed_x = lhs.manually_x_marked_cells, oldest_key = '', oldest_time = Infinity, skip_reasons = [];
            for (var key in place_times) {
                if (!place_times.hasOwnProperty(key)) continue;
                var t = +place_times[key];
                var zone = QueendokuCore.cells_excluded_by_cat(vparse(key), sz, regions);
                if (!containsCell(zone, r, c)) continue;
                if (has(triggered, key)) { skip_reasons.push('猫(' + key + '):已触发过'); continue; }
                if (now - t <= missed_cross_delay) {
                    skip_reasons.push('猫(' + key + '):填入才 ' + (now - t).toFixed(1) + 's 未过延迟(需 >' + missed_cross_delay.toFixed(1) + 's)');
                    continue;
                }
                if (!this._zone_has_committed_x(zone, committed_x, target_key)) {
                    skip_reasons.push('猫(' + key + '):排除区里没有已提交的手动 X');
                    continue;
                }
                if (t < oldest_time) { oldest_time = t; oldest_key = key; }
            }
            if (oldest_key === '') {
                if (skip_reasons.length) log('[thumb_up] X(' + r + ',' + c + ') NO TRIGGER,候选猫被拒原因:' + skip_reasons.join(' | '));
                return none;
            }
            log('[thumb_up] MISSED_CROSS 触发 → X(' + r + ',' + c + ') 补上遗漏猫(' + oldest_key + ') 排除区里的叉');
            return { should_play: true, anim: LikeHandAnim.STAR_EYE_CAT, cats: [oldest_key] };
        },
        _mark_missed_cross_cats_triggered: function (cats) {
            var triggered = this._like_hand_state.missed_cross_triggered_cats;
            for (var i = 0; i < cats.length; i++) triggered[cats[i]] = true;
        },
        _try_play_missed_cross: function (r, c) {
            if (!MD_MISSED_CROSS_ON) return;
            var mc = this._decide_missed_cross(r, c);
            if (mc.should_play) {
                this._mark_missed_cross_cats_triggered(mc.cats);
                this._play_like_hand_on_cell(r, c, mc.anim);
            }
        },
        _defer_cat_streak_break: function (seq) {
            var sec = MISSED_CROSS_DEFER_MARGIN_SEC, self = this;
            if (this._gesture_recognizer) sec += this._gesture_recognizer.get_last_window_sec();
            MDUI.after(sec, function () {
                if (self._cat_streak_pending_break && seq === self._cat_streak_pending_seq) {
                    self._cat_streak_pending_break = false;
                    self._cat_streak = 0;
                }
            });
        },
        _defer_missed_cross_decision: function (r, c) {
            if (!MD_MISSED_CROSS_ON) return;
            var token = this._missed_cross_token, self = this;
            var sec = this._gesture_recognizer.get_last_window_sec() + MISSED_CROSS_DEFER_MARGIN_SEC;
            MDUI.after(sec, function () {
                if (token !== self._missed_cross_token) return;
                if (self._is_complete) return;
                if (!self._board_view) return;
                if (containsCell(self._conflict_target_positions, r, c)) return;
                if (so(self._board_view).get_cell_state(r, c) !== CellState.MARK) return;
                self._try_play_missed_cross(r, c);
            });
        },
        _zone_has_committed_x: function (zone, committed_x, exclude_key) {
            if (exclude_key === undefined) exclude_key = '';
            var bv = so(this._board_view);
            for (var i = 0; i < zone.length; i++) {
                var cell = zone[i], k = cell.x + '_' + cell.y;
                if (k === exclude_key) continue;
                if (!has(committed_x, k)) continue;
                if (bv.get_cell_state(cell.x, cell.y) !== CellState.MARK) continue;
                return true;
            }
            return false;
        },
        _stage_x_mark_pending: function (r, c) { this._like_hand_state.pending_x_marks_this_gesture.push(r + '_' + c); },
        _commit_pending_x_marks: function () {
            var pending = this._like_hand_state.pending_x_marks_this_gesture;
            if (!pending.length) return;
            var committed = this._like_hand_state.manually_x_marked_cells;
            for (var i = 0; i < pending.length; i++) committed[pending[i]] = true;
            pending.length = 0;
        },
        _arbitrate_feedback_for_correct_cat: function (r, c) {
            var none = { should_play: false, anim: LikeHandAnim.LIKE, feedback: -1 };
            if (this._would_be_last_cat_after_place(r, c)) return none;
            for (var i = 0; i < FEEDBACK_ARBITRATION_ORDER.length; i++) {
                var feedback = FEEDBACK_ARBITRATION_ORDER[i];
                var decision = this._evaluate_single_feedback(feedback, r, c);
                if (decision.should_play) return { should_play: true, anim: decision.anim, feedback: feedback };
            }
            return none;
        },
        _predict_like_hand_hw: function (r, c, source) {
            if (source !== ChangeSource.USER_ACTION) return 0.0;
            var predicted = this._arbitrate_feedback_for_correct_cat(r, c);
            if (!dget(predicted, 'should_play', false)) return 0.0;
            return this._get_like_hand_margin_for_anim(int(dget(predicted, 'anim', LikeHandAnim.LIKE)));
        },
        _evaluate_single_feedback: function (feedback, r, c) {
            switch (feedback) {
                case Feedback.BLOW_TRUMPET: return this._decide_blow_trumpet_for_correct_cat(r, c);
                case Feedback.CLAP: return this._decide_clap_for_correct_cat(r, c);
                case Feedback.LIKE: return this._decide_like_hand_for_correct_cat(LikeHandTrigger.PLAYER_DOUBLE_TAP);
            }
            return { should_play: false, anim: LikeHandAnim.LIKE };
        },
        _on_feedback_played: function (feedback) {
            if (feedback === Feedback.BLOW_TRUMPET) this._record_blow_trumpet_played();
            else if (feedback === Feedback.CLAP) this._record_clap_played();
        },

        // ------------------------------------------------------------------ kiểm bàn / đếm mèo (:3657-3769)
        _validate_board: function () {
            if (this._is_complete || isEmptyDict(this._puzzle) || !has(this._puzzle, 'regions')) return;
            var sz = dget(this._level_config, 'size', 4);
            if (QueendokuCore.is_complete(so(this._board_view).get_cell_state_folded_board(), sz, this._puzzle.regions)) {
                this._emit_full_mark_achieved_if_any();
                this._win_encourage_snapshot = { perfect: this.is_perfect_win(), full_hp: this.is_full_hp_win() };
                this._on_game_win();
            }
        },
        _refresh_score_performance: function (found, total, stage_immediate) {
            var cf = this._combo_feedback_view ? so(this._combo_feedback_view) : null;
            if (!cf) return;
            var cfg = abCfg('score_performance');
            if (!(cfg ? cfg.is_enabled() : false)) { cf.apply_score_stage(0, 0); return; }
            var stage = cfg.stage_for_progress(found, total), stage_count = cfg.stage_count(total);
            if (stage_immediate || stage <= cf.get_applied_score_stage()) { cf.apply_score_stage(stage, stage_count); return; }
            cf.latch_score_stage(stage, stage_count);
        },
        _update_remaining: function (stage_immediate) {
            var sz = dget(this._level_config, 'size', 4), placed = 0, bv = so(this._board_view);
            for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) if (bv.get_cell_state(r, c) === CellState.CAT) placed += 1;
            if (sz >= 10) {
                this._remaining_label.setText('[font_size=40][color=#00B31B]' + placed + '[/color][color=#935A5A]/' + sz + '[/color][/font_size]');
            } else {
                this._remaining_label.setText('[color=#00B31B]' + placed + '[/color][color=#935A5A]/' + sz + '[/color]');
            }
            if (this._last_placed_count !== -1 && placed !== this._last_placed_count) real(this._anim_correct).anim().play('CorrectPromptStatus');
            this._last_placed_count = placed;
            this._refresh_score_performance(placed, sz, !!stage_immediate);
            var cpn = this._cat_progress;
            if (cpn && vis(nodeOf(cpn))) {
                var cp = so(cpn);
                var metrics = this._cat_progress_metrics(sz);
                var is_compact = !!ab('normal_top_ui', 'is_cat_progress_compact', false);
                if (this._cat_progress_total !== sz) {
                    this._cat_progress_region_order.length = 0;
                    if (is_compact) this._setup_cat_progress_compact(sz, metrics);
                    else cp.setup(sz, metrics.slot, metrics.pitch, metrics.padding);
                    this._cat_progress_total = sz;
                    cp.set_cat_costume(this.in_game_costume_id(), !!ab('dc_costume', 'has_costume', false));
                }
                this._layout_cat_progress_bar(metrics);
                if (is_compact) this._apply_cat_progress_compact(sz);
                else if (ab('normal_top_ui', 'is_cat_progress_colored', true)) this._apply_cat_progress_colored(sz);
                else cp.set_revealed_count(placed);
            }
            this._apply_target_costume_icon();
        },
        _try_emit_rule_violation: function (r, c) {
            var rule = this._classify_violation_at(r, c);
            if (rule !== QueendokuCore.Rule.NONE) this._on_rule_violated(rule);
        },
        _classify_violation_at: function (r, c) {
            if (isEmptyDict(this._puzzle) || !has(this._puzzle, 'regions')) return QueendokuCore.Rule.NONE;
            var regions = this._puzzle.regions, sz = dget(this._level_config, 'size', 4), placed = [];
            var board = so(this._board_view).get_board();
            for (var rr = 0; rr < sz; rr++) for (var cc = 0; cc < sz; cc++) if (board[rr][cc] === CellState.CAT) placed.push({ x: rr, y: cc });
            return QueendokuCore.classify_violation(r, c, placed, regions);
        },
        _on_rule_violated: function (_rule, _additive) {},

        // ------------------------------------------------------------------ nháy luật (:3842-3888)
        _play_rule_highlight: function (rule_index, additive) {
            var idx = rule_index - 1;
            if (idx < 0 || idx >= this._rule_highlights.length) return;
            if (!additive) this._stop_rule_highlight();
            var highlight = this._rule_highlights[idx];
            if (!highlight || highlight._gdead) return;
            if (this._rule_active_highlights.indexOf(highlight) >= 0) return;
            var tw = MDTween.create(this.node).setLoops(2), self = this;
            this._rule_active_highlights.push(highlight);
            this._rule_tweens.push(tw);
            tw.tweenMethod(function (t) {
                if (!highlight || highlight._gdead) return;
                var phase = Math.sin(t * Math.PI);
                highlight.setProp('modulate:a', RULE_HL_FLOOR + (1.0 - RULE_HL_FLOOR) * phase);
            }, 0.0, 1.0, RULE_HL_PERIOD);
            tw.on('finished', function () { self._stop_one_rule_highlight(highlight, tw); });
        },
        _stop_one_rule_highlight: function (highlight, tw) {
            var i = this._rule_tweens.indexOf(tw);
            if (i >= 0) this._rule_tweens.splice(i, 1);
            var j = this._rule_active_highlights.indexOf(highlight);
            if (j >= 0) this._rule_active_highlights.splice(j, 1);
            if (highlight && !highlight._gdead) highlight.setProp('modulate:a', 0.0);
        },
        _stop_rule_highlight: function () {
            var i;
            for (i = 0; i < this._rule_tweens.length; i++) {
                var tw = this._rule_tweens[i];
                if (tw && tw.isValid()) tw.kill();
            }
            this._rule_tweens.length = 0;
            for (i = 0; i < this._rule_active_highlights.length; i++) {
                var hl = this._rule_active_highlights[i];
                if (hl && !hl._gdead) hl.setProp('modulate:a', 0.0);
            }
            this._rule_active_highlights.length = 0;
        },

        // ------------------------------------------------------------------ đặt sai (:3897-4005)
        /**
         * Coroutine gốc (await _play_misplace_conflict_anim -> bool, phần 2: gọi với done(bool) cuối). done() tuỳ chọn
         * (tham số thứ 5) gọi khi chạy xong / bị huỷ.
         */
        _on_wrong_guess: function (r, c, skip_other_cats, from_draft_apply, done) {
            done = typeof done === 'function' ? done : function () {};
            skip_other_cats = !!skip_other_cats;
            from_draft_apply = !!from_draft_apply;
            this._mistake_count += 1;
            this._wrong_guess_pending = true;
            this._score_model.reset_combo();
            this._se_count = 0;
            st('inc_game_total_stat', this._game_type(), 'invalid_sign_total');
            var lost_index = this._lives - 1;
            if (!this._lives_inf) {
                this._lives = Math.max(this._lives - 1, 0);
                st('inc_elo_fish_consumed');
            }
            if (this._game_type() !== GameType.DAILY) {
                if (this._level_kind === LevelKind.GOLDEN_FISH_INSERT) st('inc_insert_golden_fish_wrong_cat_num');
                else st('inc_current_wrong_cat_num');
            }
            var self = this;
            var rest = function (conflict_anim_played) {
                var bv = so(self._board_view);
                self._full_mark_defer_judgement = true;
                bv.play_error_feedback(r, c);
                self._full_mark_defer_judgement = false;
                if (self._lives <= 0) self._seed_full_mark_fired_units_from_board('死局,登记但不播');
                else if (conflict_anim_played) self._defer_full_mark_after_conflict();
                else self._flush_full_mark_unit_clear();
                if (from_draft_apply) {
                    so(self._life_bar).animate_lost(lost_index, self._display_lives());
                    self._play_screen_shake();
                    done();
                    return;
                }
                if (self._lives <= 0) {
                    bv.play_cat_cry_loop_all();
                    MDUI.blockInputBriefly(self.node, 2.0);
                    bv.disable_touch_for(2.0);
                } else if (!skip_other_cats) {
                    bv.play_cat_frustrated_all();
                }
                so(self._life_bar).animate_lost(lost_index, self._display_lives());
                self._play_screen_shake();
                MDUI.after(0.4, function () {
                    if (self.node._gdead) return;
                    self._update_remaining();
                    self._wrong_guess_pending = false;
                });
                if (self._lives <= 0) {
                    MDUI.after(0.6, function () {
                        if (self.node._gdead || !self.node.gvis) return;
                        self._on_game_fail();
                    });
                }
                done();
            };
            if (ab('misplace_reaction', 'is_conflict_reaction', true)) {
                var conflict = this._find_conflict_cat(r, c);
                if (!(conflict.x === -1 && conflict.y === -1)) {
                    if (!ab('found_cat_animation', 'should_sigh_all_on_wrong', false)) skip_other_cats = true;
                    if (from_draft_apply) this._draft_apply_conflict_shown = true;
                    if (this._lives <= 0 && !from_draft_apply) {
                        var dur = conflictSec();
                        MDUI.blockInputBriefly(this.node, dur + 2.0);
                        so(this._board_view).disable_touch_for(dur + 2.0);
                    }
                    this._play_misplace_conflict_anim(r, c, conflict, function (completed) {
                        if (!completed) { done(); return; }
                        rest(true);
                    });
                    return;
                }
            }
            rest(false);
        },
        _on_game_fail: function () {},
        // _on_cheat_command (cheat): bỏ

        // ------------------------------------------------------------------ chuột / định vị (:4010-4087)
        _on_mouse_btn_pressed: function () { this._try_start_mouse_tool(); },
        _on_locate_btn_pressed: function () {
            if (this._entry_anim_playing || this._tool_btns_locked || this._mouse_tool_busy) return;
            // Tracker.track_btn_click: bỏ
            this._reset_idle_hint();
            if (this._draft_mode) return;
            if (this._is_complete || this._wrong_guess_pending) return;
            if (!this._consume_tool(ToolKind.LOCATE, false)) return;
            st('mark_current_level_dirty');
            if (!this._isolate_onefish_main_state()) {
                st('mark_dda_tool_or_revive_used');
                st('inc_today_tool_consumed');
            }
            trkInc('locate_used');
            st('inc_game_total_stat', this._game_type(), 'locate_used_total');
            var sz = dget(this._level_config, 'size', 4), sol = this._puzzle.solution, regions = this._puzzle.regions;
            var bv = so(this._board_view), region_remaining = {}, r, c;
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    var s = bv.get_cell_state(r, c);
                    if (s !== CellState.MARK && s !== CellState.ERROR) {
                        var rid = regions[r][c];
                        region_remaining[rid] = dget(region_remaining, rid, 0) + 1;
                    }
                }
            }
            var candidates = [];
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    if (sol[r][c] && bv.get_cell_state(r, c) !== CellState.CAT) {
                        candidates.push({ r: r, c: c, size: dget(region_remaining, regions[r][c], sz * sz) });
                    }
                }
            }
            if (!candidates.length) return;
            // vùng còn ít ô trống nhất, rồi hàng, rồi cột (:4103-4106)
            candidates.sort(function (a, b) {
                if (a.size !== b.size) return a.size - b.size;
                if (a.r !== b.r) return a.r - b.r;
                return a.c - b.c;
            });
            var best = candidates[0];
            bv.set_cell_state(best.r, best.c, CellState.CAT, true, true, ChangeSource.LOCATE, this._score_model.combo + 1, '', false,
                this._found_cat_spine_anim(ChangeSource.LOCATE));
            this._mark_step_dirty();
            this._clear_step_dirty();
            this._count_board_step('locate');
            this._record_correct_cat(this._decide_like_hand_for_correct_cat(LikeHandTrigger.LOCATE));
            this._update_remaining();
            this._validate_board();
        },

        // ------------------------------------------------------------------ ô tạm của gợi ý (:4121-4300)
        _build_hint_highlights: function (hint) {
            this._clear_hint_highlights();
            var bvn = real(this._board_view), bv = so(bvn), s = bvn.gsx, bpos = MDLayout.globalPos(bvn), i, cv, t;
            var L = this._hint_park && !this._hint_park._gdead ? this._hint_park : null;   // PANDOKU lag: lớp đã giữ
            this._hint_park = null;
            if (L) L.setVisibleG(true);
            else {
                L = new MDLayout.Node({ n: 'HintHighlightLayer', t: 'CanvasLayer', p: { layer: 11 } }, { R: [] }, null);
                this.node.gAdd(L);
                L._setRect(0, 0, MDLayout.view()[0], MDLayout.view()[1]);
                L.applyZ();
            }
            this._hint_highlight_layer = L;
            var strategy = dget(hint, 'strategy', '');
            var key_cell = dget(hint, 'cell', { x: -1, y: -1 });
            var cells_to_show = dget(hint, 'unit_cells', dget(hint, 'highlight_cells', []));
            var highlight_all = strategy === 'R2' || strategy === 'R3' || strategy === 'R4' || strategy === 'R3b' || strategy === 'R4b';
            var is_chain = strategy === 'R4_chain' || strategy === 'R5_chain';
            var is_r1 = strategy === '' || strategy === 'R1' || strategy === 'R1_mark';
            var same = function (a, b) { return a.x === b.x && a.y === b.y; };
            if (!is_r1) {
                for (i = 0; i < cells_to_show.length; i++) {
                    cv = cells_to_show[i];
                    t = this._spawn_temp_cell(cv, s, bpos);
                    if (is_chain && same(cv, key_cell) && key_cell.x >= 0) t.play_prompt_cat();
                    else if (highlight_all || (same(cv, key_cell) && key_cell.x >= 0)) t.play_hint();
                }
            }
            var mark_idx;
            if (strategy === 'R1_mark') {
                var cat_cell = dget(hint, 'cat_cell', { x: -1, y: -1 });
                if (cat_cell.x >= 0) this._spawn_temp_cell(cat_cell, s, bpos).play_hint();
                mark_idx = 0;
                for (i = 0; i < cells_to_show.length; i++) {
                    this._spawn_temp_cell(cells_to_show[i], s, bpos).play_r2_preview(mark_idx * 0.06);
                    mark_idx += 1;
                }
            }
            if (strategy === '' || strategy === 'R1') {
                if (key_cell.x >= 0) this._spawn_temp_cell(key_cell, s, bpos).play_hint();
                mark_idx = 0;
                for (i = 0; i < cells_to_show.length; i++) {
                    cv = cells_to_show[i];
                    if (same(cv, key_cell)) continue;
                    var raw = bv.get_cell_state(cv.x, cv.y);
                    if (raw === CellState.CAT) this._spawn_temp_cell(cv, s, bpos).play_hint();
                    else if (CellState.is_blank(raw)) {
                        this._spawn_temp_cell(cv, s, bpos).play_r2_preview(mark_idx * 0.04);
                        mark_idx += 1;
                    }
                }
            }
            var sz, regs, r, c, k;
            if (strategy === 'R3' || strategy === 'R4') {
                sz = dget(this._level_config, 'size', 4);
                regs = this._puzzle.regions;
                var reg_set_r = {}, mark_cells_r = [], hr = dget(hint, 'regions', []);
                for (k = 0; k < hr.length; k++) reg_set_r[hr[k]] = true;
                var lr = dget(hint, 'locked_rows', []), lc = dget(hint, 'locked_cols', []);
                for (k = 0; k < lr.length; k++) {
                    for (c = 0; c < sz; c++) {
                        if (!has(reg_set_r, regs[lr[k]][c]) && CellState.is_blank(bv.get_cell_state(lr[k], c))) mark_cells_r.push({ x: lr[k], y: c });
                    }
                }
                for (k = 0; k < lc.length; k++) {
                    for (r = 0; r < sz; r++) {
                        if (!has(reg_set_r, regs[r][lc[k]]) && CellState.is_blank(bv.get_cell_state(r, lc[k]))) mark_cells_r.push({ x: r, y: lc[k] });
                    }
                }
                for (k = 0; k < mark_cells_r.length; k++) this._spawn_temp_cell(mark_cells_r[k], s, bpos).play_r2_preview(k * 0.06);
            }
            if (strategy === 'R3b' || strategy === 'R4b') {
                sz = dget(this._level_config, 'size', 4);
                regs = this._puzzle.regions;
                var color_set_b = {}, row_in_b = {}, col_in_b = {}, hb = dget(hint, 'regions', []);
                for (k = 0; k < hb.length; k++) color_set_b[hb[k]] = true;
                var lrb = dget(hint, 'locked_rows', []), lcb = dget(hint, 'locked_cols', []);
                for (k = 0; k < lrb.length; k++) row_in_b[lrb[k]] = true;
                for (k = 0; k < lcb.length; k++) col_in_b[lcb[k]] = true;
                var mark_idx_b = 0;
                for (r = 0; r < sz; r++) {
                    for (c = 0; c < sz; c++) {
                        if (!has(color_set_b, regs[r][c])) continue;
                        if (!isEmptyDict(row_in_b) && has(row_in_b, r)) continue;
                        if (!isEmptyDict(col_in_b) && has(col_in_b, c)) continue;
                        if (CellState.is_blank(bv.get_cell_state(r, c))) {
                            this._spawn_temp_cell({ x: r, y: c }, s, bpos).play_r2_preview(mark_idx_b * 0.06);
                            mark_idx_b += 1;
                        }
                    }
                }
            }
            var contra_cells = dget(hint, 'contra_cells', []);
            for (k = 0; k < contra_cells.length; k++) this._spawn_temp_cell(contra_cells[k], s, bpos).play_r2_preview(k * 0.08);
            if (strategy === 'R2') {
                var mark_cells = this._compute_r2_mark_cells(hint);
                mark_cells.sort(function (a, b) { return a.x !== b.x ? a.x - b.x : a.y - b.y; });
                for (k = 0; k < mark_cells.length; k++) this._spawn_temp_cell(mark_cells[k], s, bpos).play_r2_preview(k * 0.1);
            }
        },
        _spawn_temp_cell: function (cv, s, bpos) { return this._spawn_temp_cell_in(this._hint_highlight_layer, cv, s, bpos); },
        /** Ô tạm (prefab cell) phủ đúng chỗ ô thật trên CanvasLayer; trả đối tượng script CellView. */
        _spawn_temp_cell_in: function (layer, cv, s, bpos) {
            var bv = so(this._board_view);
            var lr = rectXY(bv.cell_to_local_rect(cv.x, cv.y));
            var top_left = [bpos[0] + lr[0] * s, bpos[1] + lr[1] * s];
            var src = bv.get_cell_view(cv.x, cv.y);
            // PANDOKU lag: ô tạm đã cất trong lớp (ẩn, về trống) thì dùng lại, thiếu mới dựng
            var host = real(nodeOf(layer)), tn = null;
            for (var k = 0; k < host.gChildren.length; k++) {
                if (host.gChildren[k]._mdTempFree && !host.gChildren[k]._gdead) { tn = host.gChildren[k]; break; }
            }
            if (tn) { tn._mdTempFree = false; tn.setVisibleG(true); }
            else { tn = MDLayout.instance('cell', host); tn._mdTempCell = true; }
            tn.gName = 'TempCell_' + cv.x + '_' + cv.y;
            tn.setProp('pivot_offset_ratio', [0, 0]);
            tn.setProp('pivot_offset', [0, 0]);
            tn.setPos(top_left[0], top_left[1]);
            tn.setScaleG(s, s);
            tn.P.mouse_filter = 2;                            // MOUSE_FILTER_IGNORE
            tn.mouse = 2;
            var temp = so(tn);
            temp.set_corner_radius_compensated(s, bv.get_puzzle_size());
            temp.set_round_corners(bv.corner_round_mask_for(cv.x, cv.y));
            temp.apply_cell_face_px(+bv.get_grid_cell_face_px());
            temp.apply_cross_art_variant();
            temp.set_cat_costume(this.in_game_costume_id());
            if (src) {
                src = so(src) || src;
                temp.set_region_color(src.get_region_color());
                if (src.get_pattern_tex() !== null && src.get_pattern_tex() !== undefined) {
                    temp.configure_pattern(src.get_pattern_tex(), src.get_pattern_color());
                    temp.set_pattern_mode(src.is_pattern_on(), true);
                }
                var raw = src.get_state();
                if (!CellState.is_blank(raw)) {
                    temp.change_state({ state: raw === CellState.CAT ? CellState.CAT : CellState.MARK, play_anim: false });
                }
            }
            return temp;
        },
        _compute_r2_mark_cells: function (hint) {
            var result = [], sz = dget(this._level_config, 'size', 4), regs = this._puzzle.regions, bv = so(this._board_view);
            var reg = dget(hint, 'region', -1), row = dget(hint, 'row', -1), col = dget(hint, 'col', -1), r, c;
            switch (dget(hint, 'mode', '')) {
                case 'r2a_row':
                    for (c = 0; c < sz; c++) if (regs[row][c] !== reg && CellState.is_blank(bv.get_cell_state(row, c))) result.push({ x: row, y: c });
                    break;
                case 'r2a_col':
                    for (r = 0; r < sz; r++) if (regs[r][col] !== reg && CellState.is_blank(bv.get_cell_state(r, col))) result.push({ x: r, y: col });
                    break;
                case 'r2b_row':
                    for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) {
                        if (regs[r][c] === reg && r !== row && CellState.is_blank(bv.get_cell_state(r, c))) result.push({ x: r, y: c });
                    }
                    break;
                case 'r2b_col':
                    for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) {
                        if (regs[r][c] === reg && c !== col && CellState.is_blank(bv.get_cell_state(r, c))) result.push({ x: r, y: c });
                    }
                    break;
            }
            return result;
        },
        _apply_r3_r4_hint: function () {
            var sz = dget(this._level_config, 'size', 4), regs = this._puzzle.regions, bv = so(this._board_view);
            var reg_set = {}, hr = dget(this._hint_data, 'regions', []), k, r, c;
            for (k = 0; k < hr.length; k++) reg_set[hr[k]] = true;
            var lr = dget(this._hint_data, 'locked_rows', []), lc = dget(this._hint_data, 'locked_cols', []);
            for (k = 0; k < lr.length; k++) {
                for (c = 0; c < sz; c++) {
                    if (has(reg_set, regs[lr[k]][c])) continue;
                    if (CellState.is_blank(bv.get_cell_state(lr[k], c))) {
                        this._mark_step_dirty();
                        bv.set_cell_state(lr[k], c, CellState.MARK, true, true, ChangeSource.HINT);
                    }
                }
            }
            for (k = 0; k < lc.length; k++) {
                for (r = 0; r < sz; r++) {
                    if (has(reg_set, regs[r][lc[k]])) continue;
                    if (CellState.is_blank(bv.get_cell_state(r, lc[k]))) {
                        this._mark_step_dirty();
                        bv.set_cell_state(r, lc[k], CellState.MARK, true, true, ChangeSource.HINT);
                    }
                }
            }
            this._validate_board();
            this._update_remaining();
        },
        _apply_r3_r4b_hint: function () {
            var sz = dget(this._level_config, 'size', 4), regs = this._puzzle.regions, bv = so(this._board_view);
            var color_set = {}, row_in = {}, col_in = {}, k, r, c;
            var hr = dget(this._hint_data, 'regions', []), lr = dget(this._hint_data, 'locked_rows', []), lc = dget(this._hint_data, 'locked_cols', []);
            for (k = 0; k < hr.length; k++) color_set[hr[k]] = true;
            for (k = 0; k < lr.length; k++) row_in[lr[k]] = true;
            for (k = 0; k < lc.length; k++) col_in[lc[k]] = true;
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    if (!has(color_set, regs[r][c])) continue;
                    if (!isEmptyDict(row_in) && has(row_in, r)) continue;
                    if (!isEmptyDict(col_in) && has(col_in, c)) continue;
                    if (CellState.is_blank(bv.get_cell_state(r, c))) {
                        this._mark_step_dirty();
                        bv.set_cell_state(r, c, CellState.MARK, true, true, ChangeSource.HINT);
                    }
                }
            }
            this._validate_board();
            this._update_remaining();
        },
        _should_skip_board_input: function () {
            var ho = this._hint_overlay;
            return !!ho && !real(ho)._gdead && vis(ho);
        },
        _owns_board_input: function () {
            if (!this.is_showing()) return false;
            if (!this._board_view || real(this._board_view)._gdead) return false;
            if (!MDUI.isTopOfStack(this)) return false;
            // _is_cheat_panel_visible (bảng cheat debug): bỏ — luôn false
            if (this._strategy_overlay && vis(nodeOf(this._strategy_overlay))) return false;
            if (this._should_skip_board_input()) return false;
            if (this._entry_anim_playing) return false;
            return true;
        }
    });

    // static var (base_game_page.gd:1541, :1549, :1685: chuỗi trạng thái cho bảng debug; :3439 override debug = -1)
    Page.last_interstitial_status = '尚未触发开局插屏';
    Page.last_reward_view_prob_roll = '尚未触发(有效概率 100%)';
    Page.last_banner_status = '尚未触发 banner';
    Page._missed_cross_delay_override = -1.0;

    return {
        Page: Page,
        CellState: CellState, LevelKind: LevelKind, ToolKind: ToolKind, ChangeSource: ChangeSource,
        LikeHandAnim: LikeHandAnim, LIKE_HAND_ANIM_NAMES: LIKE_HAND_ANIM_NAMES, LikeHandTrigger: LikeHandTrigger,
        ToolLayout: ToolLayout, GameType: GameType, GameStatus: GameStatus, AdPos: AdPos, Feedback: Feedback,
        NOTIFICATION_APPLICATION_FOCUS_IN: NOTIFICATION_APPLICATION_FOCUS_IN,
        NOTIFICATION_APPLICATION_FOCUS_OUT: NOTIFICATION_APPLICATION_FOCUS_OUT,
        FIXED_BOARD_WIDTH: FIXED_BOARD_WIDTH, RULE_HL_PERIOD: RULE_HL_PERIOD, RULE_HL_FLOOR: RULE_HL_FLOOR,
        QueendokuCore: QueendokuCore, GameScoreModel: GameScoreModel, HintMutex: HintMutex, RNG: RNG,
        MouseToolSelector: MouseToolSelector, GameBarrageLogic: GameBarrageLogic, WinToastTier: WinToastTier,
        WinToastMessages: WinToastMessages, amortized_step: amortizedStep, intrinsic_size_for: intrinsicSizeFor,
        // tiện ích dùng chung cho phần 2 / trang con
        vkey: vkey, vparse: vparse, so: so, real: real, timerize: timerize,
        // test
        setRandom: function (fn) { _random = fn || Math.random; },
        setTicks: function (fn) { _ticks = fn || function () { return Date.now(); }; },
        setUnixMs: function (fn) { _unixMs = fn || function () { return Date.now(); }; }
    };
})();
