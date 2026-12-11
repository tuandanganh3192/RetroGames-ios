// FILE: src/jsGames/Meowdoku/MDBaseGamePage2.js
/**
 * MDBaseGamePage2 — phần 2 của BaseGamePage gốc (scripts/module/game/view/base_game_page.gd:4451-8506), gắn thẳng vào
 * MDBaseGamePage.Page.prototype (một đối tượng chung với phần 1 MDBaseGamePage.js và MDGamePage.js): nhận chạm trên
 * bàn (_input + bộ cử chỉ MDBoardInput), áp CellAction, đặt mèo / X sai + hoạt cảnh xung đột, đếm bước, phản hồi
 * "kín hàng" (full mark / unit clear), toast mèo, điểm SE, thanh tiến độ mèo, trang phục mèo, nút Hint + chi tiết
 * chuỗi, on_hide. Tên hàm / biến thành viên giữ y gốc (snake_case, gạch dưới đầu).
 *
 * Quy ước kiểu: Vector2 = [x, y]; Vector2i ô bàn = {x: hàng, y: cột} (pointer_to_cell trả {x: cột, y: hàng} như gốc);
 * Rect2 = [x, y, w, h]; Color = [r, g, b, a]. Biến @onready của phần 1 (_board_view, _bt, _hint_overlay...) là NODE
 * MDLayout; hàm script gọi qua sobj (helper so()).
 *
 * Hợp đồng chung với phần 1 / MDGamePage:
 *   _init2()                    biến thành viên khai báo sau dòng 4450 + đăng ký _input (MDInput.addInput, gọi qua
 *                               this._input để game_page.gd:3452 ghi đè được; _input trả true = set_input_as_handled).
 *   _mdBind(name)               Callable(self, name) ổn định của phần 1: connect / disconnect / is_connected đều dùng nó
 *                               (cell_state_changed: _on_cell_changed_for_*, _on_board_cell_state_changed_for_*).
 *   _self_ad_cbs                sổ lambda MDAds của trang (phần 1 _md_self_ad_connect); _disconnect_self_reward_callbacks
 *                               gỡ chúng + mọi hàm của trang đang nối ad_rewarded / ad_closed (gốc :7585 get_object()==self).
 * Hàm thành bất đồng bộ (done ở cuối): prewarm_board(size, done), _play_misplace_conflict_anim(r, c, pos, done(bool)),
 * await_se_fly_settled(done), _play_auto_cross_bonus_sequence(done), on_hide(done) (gọi không có done vẫn chạy).
 * Hằng / lớp tĩnh: MDBaseGamePage.ToolLayout, _OPERABLE_DELTA_CAP_SEC, ... + MDBaseGamePage.P2 (QueendokuCore,
 * FullMarkDetector, FullMarkTracker, LastCatJudge, CatToastJudge, CatToastTracker, setNow / setRandom cho test).
 * A/B nhóm control đóng băng (MDAB): full_mark_feedback 3, misplace_reaction 2, found_cat_animation 0, cat_toast 0,
 * score_encourage 2, win_encourage 0, auto_x_fill_mode 0, normal_top_ui 6, dc_costume 0, hint_cat 0, region_color 2,
 * hint_func 0, doubletap_protect 0, swipe_logic 0, mark_sound 0, prop_position 0.
 * Bỏ: bảng cheat / lệnh cheat (_find_cheat_panel, _cmd_lives, _run_auto_complete chỉ _cmd_win gọi), log debug
 * (_on_cell_changed_for_today_stats_log, _log_cat_toast_decision), bảng phân tích chiến lược (StrategyBtn ẩn ở bản
 * phát hành game_page.gd:1378), get_solution_cat_positions (chỉ DebugApiServer), _add_chain_marker (không ai gọi),
 * sự kiện analytics của Tracker (track_*); thống kê ván Tracker.inc_stat / get_stat giữ -> MDTracker (như phần 1).
 * Sửa lỗi gốc: on_hide chờ 2 khung rồi dọn — trang đã hiện lại trong lúc chờ thì không dọn (gốc ẩn luôn trang mới).
 */
(function (P) {
    var M = MDBaseGamePage;

    // ------------------------------------------------------------------ hằng gốc
    // CellState (scripts/module/gameplay/model/cell_state.gd:34)
    var EMPTY = 0, CAT = 1, MARK = 2, ERROR = 3, DRAFT_CROSS = 4, DRAFT_CAT = 5, LOCKED_MARK = 6;
    function isBlank(s) { return s === EMPTY || s === DRAFT_CROSS || s === DRAFT_CAT; }      // cell_state.gd:38-39
    function isCross(s) { return s === MARK || s === ERROR || s === LOCKED_MARK; }           // cell_state.gd:49-50
    // BoardView.ChangeSource (scripts/module/gameplay/view/board_view.gd:70)
    var SRC = { USER_ACTION: 0, RESTORE: 1, LOCATE: 2, HINT: 3, UNDO: 4, PREFILL: 5, AUTO_COMPLETE: 6, DRAFT_APPLY: 7,
        INTEGRITY_HEAL: 8, MOUSE: 9, DRAFT_ROLLBACK: 10, FULL_MARK_AUTO_CROSS: 11 };
    var CELL_PX = 100;                                   // BoardView.CELL_PX (board_view.gd:7)
    var KIND_DOUBLE_TAP = 1, KIND_SET_DRAFT = 2;         // CellAction.Kind (scripts/module/game/input/cell_action.gd:11-15)
    // VibrateManager.Level (scripts/module/common/vibrate_manager.gd:29-38) / Pos (:42-66)
    var VLevel = { LEVEL1: 0, LEVEL2: 1, LEVEL3: 2, LEVEL4: 3, LEVEL5: 4, LEVEL6: 5, LEVEL7: 6, LEVEL10: 7 };
    var VPOS_CELL_ERROR = 'CELL_ERROR', VPOS_HINT_CLEAR = 'HINT_CLEAR';   // MDHaptic.play_at(tên Pos) như phần 1
    var LIKE_HAND_ANIM_LIKE = 0;                         // LikeHandAnim.LIKE (base_game_page.gd:3073)
    var LIKE_HAND_TRIGGER_HINT_R1_APPLY = 2;             // LikeHandTrigger.HINT_R1_APPLY (base_game_page.gd:3175)
    var ToolKind = { LOCATE: 'locate', HINT: 'hint', MOUSE: 'mouse', DRAFT: 'draft' };   // tool_kind.gd:29-38

    // hằng của đoạn này (số dòng gốc ghi cạnh)
    var ToolLayout = { NORMAL: 0, DRAFT_ON: 1 };         // :5690
    var _DRAFT_ON_BT_INSET = 385.0;                      // :5703
    var AUTO_MARK_DIAG_INTERVAL_SEC = 0.06;              // :5758
    var AUTO_MARK_TO_CAT_GAP_SEC = 0.2;                  // :5759
    var AUTO_CAT_STEP_SEC = 0.12;                        // :5760
    var _FOUND_BLINK_SOURCES = [SRC.USER_ACTION, SRC.LOCATE, SRC.HINT, SRC.DRAFT_APPLY];   // :5861-5866
    var _FULL_MARK_AFTER_CONFLICT_SEC = 2.183;           // :6056
    var _FULL_MARK_WAVE_DELAY = 0.4667, _FULL_MARK_WAVE_STEP = 0.0333;     // :6089-6090
    var _UNIT_CLEAR_WAVE_DELAY = 0.0667, _UNIT_CLEAR_WAVE_STEP = 0.0333;   // :6093-6094
    var _OPERABLE_DELTA_CAP_SEC = 0.1;                   // :6515 (phần 1 _process đọc)
    var AUTO_CROSS_SCORE_GAIN = 10;                      // :6719
    var AUTO_CROSS_BANNER_BONUS = 100;                   // :6722
    var AUTO_CROSS_BONUS_ROLL_SEC = 0.3;                 // :6724
    var AUTO_CROSS_DIAG_INTERVAL_SEC = AUTO_MARK_DIAG_INTERVAL_SEC * 0.5;  // :6726
    var _FUNCTION_AREA_MIN_H_ADJACENT = 0.0;             // :7091
    // PANDOKU: cụm hàng tiến độ rộng tối đa 968 (56..1024 như mockup), khe 97 co dần tới 20 khi nhiều đầu gấu; gốc 30
    var CAT_PROGRESS_GROUP_GAP = 97.0, PANDA_GROUP_W = 1035.0, PANDA_GROUP_GAP_MIN = 14.0;                   // :7157
    var LEVEL_CONFIG_COSTUME_ID_KEY = 'costume_id';      // :7360
    var _MISSED_CROSS_DEFER_MARGIN_SEC_DEFAULT = 0.02;   // phần 1 :3518 (đọc M._MISSED_CROSS_DEFER_MARGIN_SEC nếu có)
    var MOUSE_UNLOCK_LEVEL_DEFAULT = 21;                 // phần 1 :1138
    // CatProgressSlot (scripts/module/game/view/cat_progress_slot.gd) — MDHud.CatProgressSlot nếu có
    var COLORED_SILHOUETTE_ALPHA = 0.5, COSTUME_CAT_REF_BOX_PX = 100.0, COSTUME_CAT_REF_SCALE = 0.35,
        COSTUME_CAT_ORIGIN_Y_RATIO = 0.88;
    // CatProgressBar.ADJACENT_* (cat_progress_bar.gd:80-127) — dùng khi MDHud chưa nạp
    var ADJ = { SLOT: 68.0, PITCH: 69.0, PADDING: 56.0, SIDE_INSET: 30.0, TOP_R: 40.0, FILLET_R: 30.0, BASE_Y: 78.5 };

    // ------------------------------------------------------------------ tiện ích
    var _now = function () { return Date.now(); };       // Time.get_ticks_msec
    var _rand = Math.random;                              // randi() / RandomNumberGenerator
    var HAS = Object.prototype.hasOwnProperty;

    function log(s) { cc.log('MDBaseGamePage2: ' + s); }
    var _warned = {};
    /** Báo một lần chỗ thiếu module / hàm của phần khác (port chưa xong). */
    function warnOnce(k) { if (!_warned[k]) { _warned[k] = true; log('thiếu ' + k); } }
    function v2i(x, y) { return { x: x, y: y }; }
    function veq(a, b) { return !!a && !!b && a.x === b.x && a.y === b.y; }
    function vkey(r, c) { return r + '_' + c; }                  // khoá Vector2i như phần 1
    function indexOfV(arr, v) { for (var i = 0; i < arr.length; i++) if (veq(arr[i], v)) return i; return -1; }
    function v2(v) { if (!v) return [0, 0]; if (v.length === 2) return [+v[0], +v[1]]; return [+v.x || 0, +v.y || 0]; }
    function cellOf(v) { return v ? v2i(v.x, v.y) : v2i(-1, -1); }
    /** Dictionary.get(k, mặc định). */
    function dget(d, k, dv) { return d && HAS.call(d, k) && d[k] !== undefined ? d[k] : dv; }
    function isEmptyDict(d) { if (!d) return true; for (var k in d) if (HAS.call(d, k)) return false; return true; }
    function keyCount(d) { var n = 0; for (var k in d) if (HAS.call(d, k)) n++; return n; }

    /** Đối tượng script của node (node MDLayout / chỗ giữ lười / đã là sobj). */
    function so(x) {
        if (!x) return null;
        if (x.lazy) { var n = x.need(); return n ? n.sobj || null : null; }
        if (x._gnode) return x._gdead ? null : (x.sobj || null);
        return x;
    }
    /** Node MDLayout (chỗ giữ lười giữ nguyên) của node / sobj. */
    function nodeOf(x) {
        if (!x) return null;
        if (x.lazy || x._gnode) return x;
        return x.node || null;
    }
    function real(x) { var n = nodeOf(x); return n && n.lazy ? n.need() : n; }
    /** is_instance_valid (đối tượng không gắn node: còn tham chiếu là còn sống). */
    function alive(x) {
        if (!x) return false;
        var n = nodeOf(x);
        if (!n) return !x._gdead;
        if (n.lazy) n = n.real || n;
        return !n._gdead;
    }
    /** o.m(...) trên sobj; node không có -> bỏ qua im lặng, có sobj mà thiếu hàm -> báo một lần. */
    function call(x, m) {
        var o = so(x);
        if (!o) return undefined;
        if (typeof o[m] !== 'function') {
            var n = nodeOf(x);
            warnOnce((n && n.gName ? n.gName : '?') + '.' + m);
            return undefined;
        }
        return o[m].apply(o, Array.prototype.slice.call(arguments, 2));
    }
    function hasMethod(x, m) { var o = so(x); return !!o && typeof o[m] === 'function'; }
    /** signal.is_connected(callable): node MDLayout (handlers), chỗ giữ lười (hs), MDUI.Emitter (has). */
    function isConn(em, sig, fn) {
        if (!em) return false;
        if (em.lazy && em.real) em = em.real;
        if (em.lazy) {
            for (var i = 0; i < em.hs.length; i++) if (em.hs[i][0] === sig && em.hs[i][1] === fn) return true;
            return false;
        }
        if (em.handlers) { var h = em.handlers[sig]; return !!h && h.indexOf(fn) >= 0; }
        if (typeof em.has === 'function') return em.has(sig, fn);
        return false;
    }
    /** Gọi coroutine của script khác: hàm nhận nhiều tham số hơn args thì truyền done (quy ước MDController.callAsync). */
    function callAsync(obj, m, args, done) {
        var f = obj ? obj[m] : null;
        if (typeof f !== 'function') { if (done) done(); return; }
        if (f.length > args.length) { f.apply(obj, args.concat([function () { if (done) done(); }])); return; }
        f.apply(obj, args);
        if (done) done();
    }
    /** Color -> [r, g, b, a] (nhận [r,g,b(,a)], {c:[...]}, {r,g,b,a}). */
    function col4(c) {
        if (!c) return [1, 1, 1, 1];
        if (c.c) return [c.c[0], c.c[1], c.c[2], c.c.length > 3 ? c.c[3] : 1];
        if (c.length >= 3) return [c[0], c[1], c[2], c.length > 3 ? c[3] : 1];
        if (typeof c.r === 'number') return [c.r, c.g, c.b, c.a === undefined ? 1 : c.a];
        return [1, 1, 1, 1];
    }
    /** Color.get_h (core/math/color.cpp). */
    function hueOf(c) {
        var k = col4(c), r = k[0], g = k[1], b = k[2];
        var mn = Math.min(r, g, b), mx = Math.max(r, g, b), d = mx - mn, h;
        if (d === 0) return 0;
        if (r === mx) h = (g - b) / d;
        else if (g === mx) h = 2 + (b - r) / d;
        else h = 4 + (r - g) / d;
        h /= 6;
        if (h < 0) h += 1;
        return h;
    }
    function hex2(n) { var s = Math.max(0, Math.min(255, n)).toString(16); return s.length < 2 ? '0' + s : s; }
    /** Rect2 -> [x, y, w, h] (nhận cả {position, size} / {x, y, w|width, h|height}). */
    function rect4(r) {
        if (!r) return [0, 0, 0, 0];
        if (r.length === 4) return r;
        if (r.position) return [r.position[0], r.position[1], r.size[0], r.size[1]];
        return [r.x || 0, r.y || 0, r.w !== undefined ? r.w : (r.width || 0), r.h !== undefined ? r.h : (r.height || 0)];
    }
    function rectCenter(r) { var q = rect4(r); return [q[0] + q[2] * 0.5, q[1] + q[3] * 0.5]; }
    /** set_meta / get_meta / has_meta: trên node thật. */
    function metaOf(n) { n = real(n); return n ? (n._gdMeta || (n._gdMeta = {})) : {}; }
    function hasMeta(n, k) { return HAS.call(metaOf(n), k); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function sizeOf(n) { n = real(n); if (!n) return [0, 0]; var s = n.getProp('size'); return s && s.length === 2 ? s : [n.gw, n.gh]; }
    function offOf(n, k) { return num(nodeOf(n).getProp(k), 0); }
    /** get_global_transform().affine_inverse() * g: điểm canvas -> toạ độ cục bộ Godot của node. */
    function toLocal(n, g) {
        n = real(n);
        var S = MDLayout.stageScale(), vh = MDLayout.view()[1];
        var p = n.convertToNodeSpace(cc.p(g[0] * S, (vh - g[1]) * S));
        return [p.x, (n.isControl && !n.isLayer ? n.gh : 0) - p.y];
    }
    /** mouse_filter = v (node.mouse là thứ MDInput đọc khi chọn chạm). */
    function setMouseFilter(n, v) {
        n = nodeOf(n);
        if (!n) return;
        if (n.lazy && !n.real) { n.P.mouse_filter = v; return; }
        n = real(n);
        n.P.mouse_filter = v;
        if (n.isControl && !n.isLayer) n.mouse = v;
    }
    function after(sec, fn) { return MDUI.after(sec, fn); }
    function sortedIntKeys(d) {
        var ks = [];
        for (var k in d) if (HAS.call(d, k)) ks.push(+k);
        ks.sort(function (a, b) { return a - b; });
        return ks;
    }

    // VibrateManager.play_vibrate (vibrate_manager.gd:310-321) -> MDHaptic: play_vibrate(level) nếu lead có, không thì
    // vibrate(ms, biên độ) theo _map_low (:231-240; máy RAM > 3800 MB dùng _map_high :242-251 — MDHaptic quyết).
    var VIB_LOW = [[40, 10], [40, 80], [40, 200], [200, 50], [60, 250], [60, 300], [130, 50], [200, 50]];
    function vib(level) {
        if (typeof MDHaptic === 'undefined' || level < 0) return;
        if (typeof MDHaptic.play_vibrate === 'function') { MDHaptic.play_vibrate(level); return; }
        var d = VIB_LOW[level];
        if (d && typeof MDHaptic.vibrate === 'function') MDHaptic.vibrate(d[0], d[1]);
    }
    /** VibrateManager.play_at (:178-192): CELL_ERROR -> LEVEL3, HINT_CLEAR -> LEVEL2, cả hai _Cond.ALWAYS (:159-160). */
    function vibAt(pos, level) {
        if (typeof MDHaptic !== 'undefined' && typeof MDHaptic.play_at === 'function') { MDHaptic.play_at(pos); return; }
        vib(level);
    }
    // Tracker.inc_stat / get_stat (tracker.gd:479-486): bộ đếm của ván -> MDTracker. Luật game đọc lại step_used (SE /
    // toast mèo / toast thắng base_game_page.gd:2471, :2951, :6557, :6632) và hint_used (game_page.gd:3871).
    function statInc(name) { if (typeof MDTracker !== 'undefined' && MDTracker.inc_stat) MDTracker.inc_stat(name, 1); }
    function statGet(name) {
        return typeof MDTracker !== 'undefined' && MDTracker.get_stat ? (MDTracker.get_stat(name) | 0) : 0;
    }
    /** GameState.m(...) -> MDState.m(...); thiếu thì log + trả dv. */
    function gs(m, args, dv) {
        if (typeof MDState === 'undefined' || typeof MDState[m] !== 'function') { log('thiếu MDState.' + m); return dv; }
        return MDState[m].apply(MDState, args || []);
    }
    function curLevel() {
        if (typeof MDState !== 'undefined' && typeof MDState.get_current_level === 'function') return MDState.get_current_level() | 0;
        if (typeof MDSelect !== 'undefined' && MDSelect.getCurrentLevel) return MDSelect.getCurrentLevel() | 0;
        return 0;
    }
    function tr(k) { return typeof MDData !== 'undefined' ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' ? MDData.fmt(s, a) : s; }
    function hud() { return typeof MDHud !== 'undefined' ? MDHud : null; }
    function cpbConst(k, dv) { var H = hud(); return H && H.CatProgressBar && typeof H.CatProgressBar[k] === 'number' ? H.CatProgressBar[k] : dv; }
    function slotConst(k, dv) { var H = hud(); return H && H.CatProgressSlot && typeof H.CatProgressSlot[k] === 'number' ? H.CatProgressSlot[k] : dv; }
    function missedMargin() {
        return typeof M._MISSED_CROSS_DEFER_MARGIN_SEC === 'number' ? M._MISSED_CROSS_DEFER_MARGIN_SEC : _MISSED_CROSS_DEFER_MARGIN_SEC_DEFAULT;
    }
    function mouseUnlockLevel() { return typeof M.MOUSE_UNLOCK_LEVEL === 'number' ? M.MOUSE_UNLOCK_LEVEL : MOUSE_UNLOCK_LEVEL_DEFAULT; }
    /** LikeHandAnim.LIKE / LikeHandTrigger.HINT_R1_APPLY của phần 1 (nếu đã gắn lên module). */
    function likeAnimLike() { return M.LikeHandAnim && typeof M.LikeHandAnim.LIKE === 'number' ? M.LikeHandAnim.LIKE : LIKE_HAND_ANIM_LIKE; }
    function likeTriggerHintR1() {
        return M.LikeHandTrigger && typeof M.LikeHandTrigger.HINT_R1_APPLY === 'number' ? M.LikeHandTrigger.HINT_R1_APPLY
            : LIKE_HAND_TRIGGER_HINT_R1_APPLY;
    }
    /** BoardView.get_cell_state_folded_board (board_view.gd:1217): nháp gập về EMPTY (MDHint.fold cùng luật). */
    function foldedBoard(bv) {
        if (typeof bv.get_cell_state_folded_board === 'function') return bv.get_cell_state_folded_board();
        return MDHint.fold(bv.get_board());
    }
    /** Tâm toàn cục (canvas) của một Control: global_position + size / 2. */
    function bubbleCenter(n) {
        var g = MDLayout.globalPos(real(n)), s = sizeOf(n);
        return [g[0] + s[0] * 0.5, g[1] + s[1] * 0.5];
    }
    /** Timer.stop() của _clock_timer (node Timer / đối tượng có stop). */
    function timerStop(t) {
        if (!t) return;
        if (typeof t.stop === 'function') { t.stop(); return; }
        var o = so(t);
        if (o && typeof o.stop === 'function') o.stop();
        else warnOnce('Timer.stop (_clock_timer)');
    }
    /** Color("#rrggbb") -> [r, g, b, 1]. */
    function hexColor(h) {
        h = String(h).replace('#', '');
        return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255, 1];
    }

    // ------------------------------------------------------------------ QueendokuCore (gameplay/core/queendoku_core.gd)
    var Rule = { NONE: 0, SAME_COLOR: 1, SAME_LINE: 2, NO_TOUCH: 3 };                 // :9
    var QueendokuCore = {
        Rule: Rule,
        /** :46-53 */
        _classify_pair: function (a, b, regions) {
            if (+regions[a.x][a.y] === +regions[b.x][b.y]) return Rule.SAME_COLOR;
            if (a.x === b.x || a.y === b.y) return Rule.SAME_LINE;
            if (Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1) return Rule.NO_TOUCH;
            return Rule.NONE;
        },
        /** :59-70 — luật ưu tiên (số nhỏ hơn) giữa ô (r, c) và các mèo đã đặt; SAME_COLOR trả ngay. */
        classify_violation: function (r, c, placed_cats, regions) {
            var here = v2i(r, c), best = Rule.NONE;
            for (var i = 0; i < placed_cats.length; i++) {
                var k = QueendokuCore._classify_pair(here, placed_cats[i], regions);
                if (k !== Rule.NONE && (best === Rule.NONE || k < best)) {
                    best = k;
                    if (best === Rule.SAME_COLOR) return best;
                }
            }
            return best;
        },
        /** :76-105 — mèo xung đột ưu tiên: luật nhỏ hơn, rồi gần hơn (Manhattan), rồi cùng hàng. */
        find_priority_conflict_cat: function (r, c, placed_cats, regions) {
            var here = v2i(r, c), best = v2i(-1, -1), best_rule = Rule.NONE, best_dist = 0, best_same_row = false;
            for (var i = 0; i < placed_cats.length; i++) {
                var cat = placed_cats[i];
                var rule = QueendokuCore._classify_pair(here, cat, regions);
                if (rule === Rule.NONE) continue;
                var d = Math.abs(cat.x - r) + Math.abs(cat.y - c);
                var same_row = cat.x === r;
                var better = false;
                if (best.x === -1 && best.y === -1) better = true;
                else if (rule < best_rule) better = true;
                else if (rule === best_rule) {
                    if (d < best_dist) better = true;
                    else if (d === best_dist && same_row && !best_same_row) better = true;
                }
                if (better) { best = v2i(cat.x, cat.y); best_rule = rule; best_dist = d; best_same_row = same_row; }
            }
            return best;
        },
        /** :121-129 = MDLevels.isComplete. */
        is_complete: function (board, size, regions) {
            if (typeof MDLevels === 'undefined') { log('thiếu MDLevels.isComplete'); return false; }
            return MDLevels.isComplete(board, size, regions);
        }
    };

    // ------------------------------------------------------------------ FullMarkDetector (gameplay/core/full_mark_detector.gd)
    var UnitKind = { ROW: 0, COL: 1, REGION: 2 };                                     // :22
    var FullMarkDetector = {
        UnitKind: UnitKind,
        MIN_BOARD_SIZE: 6,                                                            // :25
        NOT_APPLICABLE: -1,                                                           // :28
        _UNMARKED_TIERS: [{ max_size: 7, allowed: 2 }, { max_size: 9, allowed: 3 }, { max_size: 12, allowed: 4 }],   // :33-37
        _UNMARKED_FALLBACK: 4,                                                        // :42
        /** :45-51 */
        max_unmarked_allowed: function (size) {
            if (size < FullMarkDetector.MIN_BOARD_SIZE) return FullMarkDetector.NOT_APPLICABLE;
            var t = FullMarkDetector._UNMARKED_TIERS;
            for (var i = 0; i < t.length; i++) if (size <= t[i].max_size) return t[i].allowed;
            return FullMarkDetector._UNMARKED_FALLBACK;
        },
        /** :54-55 */
        _is_marked: function (state) { return isCross(state) || state === CAT; },
        /** :61-62 */
        _is_correct_cat: function (board, solution, r, c) { return (board[r][c] | 0) === CAT && !!solution[r][c]; },
        /** :65-71 */
        unmarked_cells: function (board, size) {
            var out = [];
            for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) if (!FullMarkDetector._is_marked(board[r][c] | 0)) out.push(v2i(r, c));
            return out;
        },
        /** :74-78 */
        is_full_mark: function (board, size) {
            var allowed = FullMarkDetector.max_unmarked_allowed(size);
            if (allowed === FullMarkDetector.NOT_APPLICABLE) return false;
            return FullMarkDetector.unmarked_cells(board, size).length <= allowed;
        },
        /** :99-159 — hàng / cột / vùng đã kín (mọi ô là X hay mèo) và có mèo đúng; trả [{kind, index, cells}]. */
        completed_units: function (board, size, regions, solution) {
            var out = [], r, c, D = FullMarkDetector;
            if (size < D.MIN_BOARD_SIZE) return out;
            if (size <= 0 || regions.length < size || solution.length < size) return out;
            for (r = 0; r < size; r++) {
                var row_cells = [], row_full = true, row_has_cat = false;
                for (c = 0; c < size; c++) {
                    if (!D._is_marked(board[r][c] | 0)) { row_full = false; break; }
                    if (D._is_correct_cat(board, solution, r, c)) row_has_cat = true;
                    row_cells.push(v2i(r, c));
                }
                if (row_full && row_has_cat) out.push({ kind: UnitKind.ROW, index: r, cells: row_cells });
            }
            for (c = 0; c < size; c++) {
                var col_cells = [], col_full = true, col_has_cat = false;
                for (r = 0; r < size; r++) {
                    if (!D._is_marked(board[r][c] | 0)) { col_full = false; break; }
                    if (D._is_correct_cat(board, solution, r, c)) col_has_cat = true;
                    col_cells.push(v2i(r, c));
                }
                if (col_full && col_has_cat) out.push({ kind: UnitKind.COL, index: c, cells: col_cells });
            }
            var region_cells = {}, region_unmarked = {}, region_has_cat = {};
            for (r = 0; r < size; r++) {
                for (c = 0; c < size; c++) {
                    var rid = regions[r][c] | 0;
                    if (!HAS.call(region_cells, rid)) { region_cells[rid] = []; region_unmarked[rid] = 0; region_has_cat[rid] = false; }
                    region_cells[rid].push(v2i(r, c));
                    if (!D._is_marked(board[r][c] | 0)) region_unmarked[rid] += 1;
                    else if (D._is_correct_cat(board, solution, r, c)) region_has_cat[rid] = true;
                }
            }
            var ids = sortedIntKeys(region_cells);
            for (var i = 0; i < ids.length; i++) {
                if (region_unmarked[ids[i]] === 0 && region_has_cat[ids[i]]) out.push({ kind: UnitKind.REGION, index: ids[i], cells: region_cells[ids[i]] });
            }
            return out;
        },
        /** :166-183 — vùng nhiều ô nhất (hoà: id nhỏ hơn). */
        dominant_region: function (size, regions) {
            if (size <= 0 || regions.length < size) return -1;
            var counts = {};
            for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) { var rid = regions[r][c] | 0; counts[rid] = (counts[rid] || 0) + 1; }
            var best_id = -1, best_count = 0, ids = sortedIntKeys(counts);
            for (var i = 0; i < ids.length; i++) if (counts[ids[i]] > best_count) { best_count = counts[ids[i]]; best_id = ids[i]; }
            return best_id;
        },
        /** :191-198 — lớp chéo (size - 1 - hàng) + cột; {lớp: [ô]}. */
        group_by_diagonal: function (cells, size) {
            var layers = {};
            for (var i = 0; i < cells.length; i++) {
                var layer = (size - 1 - cells[i].x) + cells[i].y;
                (layers[layer] || (layers[layer] = [])).push(cells[i]);
            }
            return layers;
        },
        /** :205-212 — vòng Chebyshev quanh anchor; {vòng: [ô]}. */
        group_by_ring: function (cells, anchor) {
            var rings = {};
            for (var i = 0; i < cells.length; i++) {
                var ring = Math.max(Math.abs(cells[i].x - anchor.x), Math.abs(cells[i].y - anchor.y));
                (rings[ring] || (rings[ring] = [])).push(cells[i]);
            }
            return rings;
        },
        /** :215-220 */
        unit_kind_name: function (kind) {
            if (kind === UnitKind.ROW) return 'row';
            if (kind === UnitKind.COL) return 'col';
            if (kind === UnitKind.REGION) return 'region';
            return 'unknown(' + kind + ')';
        }
    };

    // ------------------------------------------------------------------ FullMarkTracker (gameplay/core/full_mark_tracker.gd)
    function FullMarkTracker() { this._fired_units = {}; this._full_mark_consumed = false; }     // :26-29
    FullMarkTracker._unit_key = function (kind, index) { return kind + ':' + index; };          // :114-115
    FullMarkTracker.prototype = {
        reset: function () { this._fired_units = {}; this._full_mark_consumed = false; },    // :32-34
        /** :41-52 — đơn vị kín mới (chưa phản hồi), ghi lại để không phát lần hai. */
        collect_new_units: function (board, size, regions, solution) {
            var fresh = [], all = FullMarkDetector.completed_units(board, size, regions, solution);
            for (var i = 0; i < all.length; i++) {
                var key = FullMarkTracker._unit_key(all[i].kind | 0, all[i].index | 0);
                if (HAS.call(this._fired_units, key)) continue;
                this._fired_units[key] = true;
                fresh.push(all[i]);
            }
            return fresh;
        },
        /** :66-76 — ghi các đơn vị đã kín sẵn (không phát). */
        prime_fired_units: function (board, size, regions, solution) {
            var primed = 0, all = FullMarkDetector.completed_units(board, size, regions, solution);
            for (var i = 0; i < all.length; i++) {
                var key = FullMarkTracker._unit_key(all[i].kind | 0, all[i].index | 0);
                if (HAS.call(this._fired_units, key)) continue;
                this._fired_units[key] = true;
                primed += 1;
            }
            return primed;
        },
        /** :88-103 */
        consume_full_mark: function (board, size, regions) {
            var miss = { hit: false, cells_to_cross: [], dominant_region: -1 };
            if (this._full_mark_consumed) return miss;
            if (!FullMarkDetector.is_full_mark(board, size)) return miss;
            this._full_mark_consumed = true;
            return { hit: true, cells_to_cross: FullMarkDetector.unmarked_cells(board, size),
                dominant_region: FullMarkDetector.dominant_region(size, regions) };
        },
        is_full_mark_consumed: function () { return this._full_mark_consumed; },              // :106-107
        fired_unit_count: function () { return keyCount(this._fired_units); }               // :110-111
    };

    // ------------------------------------------------------------------ LastCatJudge (gameplay/core/last_cat_judge.gd)
    var LastCatJudge = {
        /** :16-19 */
        cross_threshold: function (board_n) { return board_n <= 0 ? 0 : Math.max(0, board_n * (board_n - 2)); },
        /** :24-29 */
        is_hit: function (cat_streak, cross_at_first_cat, board_n) {
            if (board_n <= 0) return false;
            if (cross_at_first_cat < 0) return false;
            return cat_streak >= board_n && cross_at_first_cat >= LastCatJudge.cross_threshold(board_n);
        }
    };

    // ------------------------------------------------------------------ CatToastJudge (game/cat_toast/cat_toast_judge.gd)
    var Scene = { FIRST_CAT: 0, SLOW_PLACE: 1, MANY_STEPS: 2, STREAK: 3 };             // :22-27
    var CatToastJudge = {
        Scene: Scene,
        SCENE_NONE: -1,                                                               // :30
        PRIORITY: [Scene.FIRST_CAT, Scene.SLOW_PLACE, Scene.MANY_STEPS, Scene.STREAK],   // :33
        RANDOM_WITH_FIRST_CAT: [Scene.SLOW_PLACE, Scene.MANY_STEPS],                  // :36
        /** :48-59 — ngưỡng theo CatToastConfig (MDAB.cat_toast.*_for). */
        collect_hits: function (group, board_size, sec, steps, is_first_player_cat, is_consecutive) {
            var C = MDAB.cat_toast, hits = [];
            if (is_first_player_cat && C.is_fast_first_cat_for(group, board_size, sec, steps)) hits.push(Scene.FIRST_CAT);
            if (C.is_slow_place_for(group, board_size, sec)) hits.push(Scene.SLOW_PLACE);
            if (C.is_many_steps_for(group, board_size, steps)) hits.push(Scene.MANY_STEPS);
            if (is_consecutive && C.is_streak_eligible_for(group, board_size)) hits.push(Scene.STREAK);
            return hits;
        },
        /** :68-79 */
        decide: function (group, board_size, sec, steps, is_first_player_cat, is_consecutive, fired, rng) {
            var hits = CatToastJudge.collect_hits(group, board_size, sec, steps, is_first_player_cat, is_consecutive);
            var fresh = [];
            for (var i = 0; i < hits.length; i++) if (fired.indexOf(hits[i]) < 0) fresh.push(hits[i]);
            if (!fresh.length) return CatToastJudge.SCENE_NONE;
            return CatToastJudge._pick(fresh, rng);
        },
        /** :82-93 — mèo đầu nhanh: bốc ngẫu nhiên cùng SLOW_PLACE / MANY_STEPS; còn lại theo PRIORITY. */
        _pick: function (fresh, rng) {
            var i;
            if (fresh.indexOf(Scene.FIRST_CAT) >= 0) {
                var pool = [Scene.FIRST_CAT];
                for (i = 0; i < CatToastJudge.RANDOM_WITH_FIRST_CAT.length; i++) {
                    if (fresh.indexOf(CatToastJudge.RANDOM_WITH_FIRST_CAT[i]) >= 0) pool.push(CatToastJudge.RANDOM_WITH_FIRST_CAT[i]);
                }
                if (pool.length > 1) return pool[CatToastJudge.roll(rng, pool.length)];
            }
            for (i = 0; i < CatToastJudge.PRIORITY.length; i++) if (fresh.indexOf(CatToastJudge.PRIORITY[i]) >= 0) return CatToastJudge.PRIORITY[i];
            return CatToastJudge.SCENE_NONE;
        },
        /** :96-106 (chỉ log debug) */
        scene_name: function (scene) { return ['首猫快', '长耗时', '多step', '连续正确'][scene] || '不出'; },
        /** :112-119 — randi_range(0, count - 1); rng = hàm [0, 1) (mặc định _rand). */
        roll: function (rng, count) {
            var r = (typeof rng === 'function' ? rng : _rand)();
            return Math.min(count - 1, Math.floor(r * count));
        }
    };

    // ------------------------------------------------------------------ CatToastTracker (game/cat_toast/cat_toast_tracker.gd)
    function CatToastTracker() {
        this._fired = [];                // :16
        this._level_key = '';            // :19
        this._last_cat_sec = 0.0;        // :23
        this._last_cat_step = 0;         // :26
        this._player_cat_count = 0;      // :30
        this._last_delta_sec = 0.0;      // :35
        this._last_delta_step = 0;       // :36
    }
    CatToastTracker.prototype = {
        begin_session: function () { this.restore_state({}); },                               // :42-43
        /** :52-59 */
        export_state: function () {
            return { last_cat_sec: this._last_cat_sec, last_cat_step: this._last_cat_step,
                player_cat_count: this._player_cat_count, fired: this._fired.slice(), level_key: this._level_key };
        },
        /** :70-79 */
        restore_state: function (data) {
            data = data || {};
            this._last_cat_sec = +dget(data, 'last_cat_sec', 0.0) || 0;
            this._last_cat_step = dget(data, 'last_cat_step', 0) | 0;
            this._player_cat_count = dget(data, 'player_cat_count', 0) | 0;
            if (HAS.call(data, 'fired')) {
                this._fired = [];
                var f = data.fired || [];
                for (var i = 0; i < f.length; i++) this._fired.push(f[i] | 0);
            }
            if (HAS.call(data, 'level_key')) this._level_key = String(data.level_key);
        },
        /** :87-90 — màn khác: xoá các cảnh đã phát. */
        sync_level: function (level_key) {
            if (level_key !== this._level_key) { this._level_key = level_key; this._fired = []; }
        },
        /** :98-114 */
        on_player_cat_placed: function (group, board_size, operable_sec, step_used, rng) {
            this._player_cat_count += 1;
            var is_first = this._player_cat_count === 1;
            var sec_delta = Math.max(0.0, operable_sec - this._last_cat_sec);
            var step_delta = Math.max(0, step_used - this._last_cat_step);
            this._last_delta_sec = sec_delta;
            this._last_delta_step = step_delta;
            var is_consecutive = !is_first && step_delta === 1;
            var scene = CatToastJudge.decide(group, board_size, sec_delta, step_delta, is_first, is_consecutive, this._fired, rng);
            this._last_cat_sec = operable_sec;
            this._last_cat_step = step_used;
            if (scene !== CatToastJudge.SCENE_NONE) this._fired.push(scene);
            return scene;
        },
        fired_scenes: function () { return this._fired.slice(); },                            // :117-118
        player_cat_count: function () { return this._player_cat_count; },                     // :121-122
        last_delta_sec: function () { return this._last_delta_sec; },                         // :125-126
        last_delta_step: function () { return this._last_delta_step; },                       // :129-130
        clear_fired: function () { this._fired = []; }                                        // :133-134
    };

    // ------------------------------------------------------------------ CostumeCatalog / LevelKind (phần cần)
    var CostumeCatalog = {
        DEFAULT_COSTUME_ID: 1,                                                        // profile/model/costume_catalog.gd:26
        TRIAL_COSTUME_IDS: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],          // :28
        is_valid: function (id) { return id === 1 || CostumeCatalog.TRIAL_COSTUME_IDS.indexOf(id) >= 0; }   // :62-63
    };
    var LevelKind = {
        MAIN: 1, GOLDEN_FISH_HARD: 2, GOLDEN_FISH_INSERT: 3,                          // gameplay/model/level_kind.gd:26
        is_golden_fish: function (kind) { return kind === 2 || kind === 3; }          // :30-31
    };

    // ------------------------------------------------------------------ biến thành viên + hợp đồng chung
    /** Biến khai báo sau dòng 4450 (phần 1 gọi cuối _init). */
    P._init2 = function () {
        this._cached_cheat_panel = null;                     // :4598 (CheatPanel chỉ có ở bản debug)
        this._today_mark_cells = {};                         // :5417  khoá "r,c" -> true
        this._today_mark_withdrawn_cell = v2i(-1, -1);       // :5421
        this._cat_streak = 0;                                // :5436
        this._cross_at_first_cat = -1;                       // :5442
        this._cat_streak_pending_break = false;              // :5452
        this._cat_streak_pending_seq = 0;                    // :5465
        this._cat_streak_placed_this_drag = false;           // :5475
        this._today_log_base_cat = 0;                        // :5593
        this._today_log_base_mark = 0;                       // :5594
        this._auto_completing = false;                       // :5761
        this._auto_complete_token = 0;                       // :5765
        this._full_mark_tracker = new FullMarkTracker();     // :6003
        this._full_mark_last_cell = v2i(-1, -1);             // :6008
        this._full_mark_defer_judgement = false;             // :6025
        this._full_mark_defer_token = 0;                     // :6028
        this._full_mark_tween = null;                        // :6065
        this._unit_clear_tweens = [];                        // :6072
        this._operable_sec = 0.0;                            // :6522
        this._is_app_foreground = true;                      // :6526
        this._cat_toast_tracker = new CatToastTracker();     // :6530
        this._auto_x_banner_shown = false;                   // :6730
        this._win_encourage_snapshot = {};                   // :6737
        if (!this._mdBound) this._mdBound = {};
        if (!this._self_ad_cbs) this._self_ad_cbs = [];
        // Node._input (:4455): MDInput gọi qua this._input để lớp con ghi đè (game_page.gd:3452)
        var self = this;
        if (typeof MDInput !== 'undefined') {
            MDInput.addInput(this, function (ev) {
                if (!self.node || self.node._gdead) return false;
                return self._input(ev) === true;
            });
        }
    };

    /** Callable(self, name) ổn định — phần 1 định nghĩa (MDBaseGamePage.js); bản dự phòng cùng cách cache. */
    if (!P._mdBind) {
        P._mdBind = function (name) {
            var b = this._mdBound || (this._mdBound = {});
            if (!b[name]) {
                var self = this;
                b[name] = function () { return self[name].apply(self, arguments); };
            }
            return b[name];
        };
    }

    // ================================================================== chạm trên bàn (:4451-4694)
    /** :4451-4452 */
    P._can_operate_board = function () {
        var bv = so(this._board_view);
        return !!(this._owns_board_input() && bv && bv.is_touch_enabled() && this._is_app_foreground);
    };

    /**
     * :4455-4587 — _input của trang. ev MDInput {type: 'press' | 'motion' | 'release', x, y (px canvas)}; trả true =
     * set_input_as_handled() (GUI không nhận). Chạm giả chuột DEVICE_ID_EMULATION (:4480-4481) không có ở MDInput (một
     * luồng chạm). Vào vùng bàn mở rộng thêm slop (swipe_logic) mới nhận; nhấn ở dải viền chờ trượt vào ô
     * (_stroke_pending_enter); trượt ra ngoài thì khoá nét tới khi nhả (_stroke_latched).
     */
    P._input = function (event) {
        if (!this._owns_board_input()) return false;
        var bv = so(this._board_view);
        if (!bv) return false;
        if (!bv.is_touch_enabled()) {
            if (this._drag_in_progress || this._stroke_pending_enter || this._stroke_latched) this._reset_stroke_state();
            return false;
        }
        var is_press = event.type === 'press', is_release = event.type === 'release', is_drag = event.type === 'motion';
        if (!(is_press || is_release || is_drag)) return false;
        var local_pos = v2(bv.to_local_touch_pos([event.x, event.y]));
        var slop_px = MDAB.swipe_logic.slop_pct() * CELL_PX;
        bv.update_swipe_extra_zone_slop(slop_px);
        if (is_press) {
            if (!bv.is_pos_in_extended_hit_area(local_pos, slop_px)) return false;
            this._reset_stroke_state();
            var cell = bv.pointer_to_cell(local_pos[0], local_pos[1]);
            if (cell.x >= 0) this._on_board_cell_drag_start(local_pos);
            else {
                this._stroke_pending_enter = true;
                this._last_drag_pos = local_pos;
            }
            return true;
        }
        if (is_release) {
            var was_owned = this._drag_in_progress || this._stroke_pending_enter || this._stroke_latched;
            if (this._drag_in_progress) this._on_board_cell_drag_end(local_pos);
            this._reset_stroke_state();
            return !!was_owned;
        }
        if (this._stroke_latched) return true;
        if (this._stroke_pending_enter) {
            if (!bv.is_pos_in_extended_hit_area(local_pos, slop_px)) {
                this._stroke_pending_enter = false;
                this._stroke_latched = true;
                return true;
            }
            var cell2 = bv.pointer_to_cell(local_pos[0], local_pos[1]);
            if (cell2.x >= 0) {
                this._stroke_pending_enter = false;
                this._on_board_cell_drag_start(local_pos, false);
                // nhấn bị bỏ (đã thắng / chờ X sai / ô X đỏ): khoá nét như nhấn hụt
                if (!this._drag_in_progress) this._stroke_latched = true;
            } else this._last_drag_pos = local_pos;
            return true;
        }
        if (this._drag_in_progress) {
            if (!bv.is_pos_in_extended_hit_area(local_pos, slop_px)) {
                this._on_board_cell_drag_end();
                this._stroke_latched = true;
                return true;
            }
            this._on_board_cell_drag_over(local_pos);
            return true;
        }
        return false;
    };

    /** :4590-4593 */
    P._reset_stroke_state = function () {
        this._stroke_pending_enter = false;
        this._stroke_latched = false;
        this._drag_in_progress = false;
    };

    /** :4600-4611 — CheatPanel chỉ có ở bản debug (OS.has_feature("rel") -> false); _find_cheat_panel bỏ. */
    P._is_cheat_panel_visible = function () { return false; };

    /** :4622-4644 — pos = [x, y] cục bộ của BoardView. */
    P._on_board_cell_drag_start = function (pos, is_physical_press_on_cell) {
        if (is_physical_press_on_cell === undefined) is_physical_press_on_cell = true;
        this._ensure_input_system();
        this._reset_idle_hint();
        this._cat_streak_placed_this_drag = false;
        var bv = so(this._board_view);
        var sc = bv.pointer_to_cell(pos[0], pos[1]);
        var sc_state = bv.get_cell_state(sc.y, sc.x);
        var is_terminal_x_start = sc_state === ERROR;
        if (this._is_complete || this._wrong_guess_pending || is_terminal_x_start) return;
        this._consume_board_actions(this._gesture_recognizer.on_drag_start(pos, is_physical_press_on_cell), true);
        this._drag_in_progress = true;
        this._last_drag_pos = pos;
    };

    /** :4646-4653 */
    P._on_board_cell_drag_over = function (pos) {
        if (this._is_complete || this._wrong_guess_pending) return;
        if (this._gesture_recognizer == null) return;
        this._last_drag_pos = pos;
        this._consume_board_actions(this._gesture_recognizer.on_drag_over(pos));
    };

    /** :4655-4672 */
    P._on_board_cell_drag_end = function (release_pos) {
        if (release_pos === undefined) release_pos = [-1.0, -1.0];
        if (this._gesture_recognizer == null) return;
        this._drag_in_progress = false;
        if (this._gesture_recognizer.finish_drag(release_pos)) statInc('cat_click_num');    // bấm vào mèo
        this._commit_pending_x_marks();
        if (this._dt_lock_pending) {
            this._dt_lock_pending = false;
            so(this._board_view).disable_touch_for(MDAB.doubletap_protect.high_freq_lock_cd_sec());
        }
        var had_change = this._step_dirty;
        this._clear_step_dirty();
        if (had_change) this._count_board_step();
    };

    /** :4678-4694 — bộ cử chỉ dựng lười: SwipeGuardRecognizer + 2 scheme (MDBoardInput, nhận sobj BoardView). */
    P._ensure_input_system = function () {
        var B = MDBoardInput, bv = so(this._board_view);
        if (this._normal_scheme == null) this._normal_scheme = B.BoardInputScheme.create_normal(bv);
        if (this._draft_scheme == null) this._draft_scheme = B.BoardInputScheme.create_draft(bv);
        if (this._gesture_recognizer != null) return;
        this._gesture_recognizer = new B.SwipeGuardRecognizer(bv);
        this._gesture_recognizer.active_scheme = this._normal_scheme;
        this._gesture_recognizer.window_sec_provider = this._mdBind('_double_tap_window_sec');
        this._gesture_recognizer.promote_to_double_tap_provider = this._mdBind('_should_promote_to_double_tap');
        this._gesture_recognizer.autofix_target_provider = this._mdBind('_resolve_autofix_target');
    };

    /** :4699-4703 */
    P._double_tap_window_sec = function (r, c) {
        var cfg = MDAB.doubletap_protect;
        var truth_has_cat = cfg.needs_truth() && this._solution_has_cat(r, c);
        var would_conflict = cfg.needs_conflict() && this._would_cat_conflict(r, c);
        return cfg.window_sec(truth_has_cat, would_conflict);
    };

    /** :4709-4713 */
    P._should_promote_to_double_tap = function (r, c) {
        var cfg = MDAB.doubletap_protect;
        if (!cfg.is_promote_group()) return false;
        return cfg.should_promote_tap(this._solution_has_cat(r, c));
    };

    /** :4725-4754 — chạm đơn vào ô không có mèo cạnh ô có mèo (nhóm autofix): chuyển thành chạm đúp ô mèo gần nhất. */
    P._resolve_autofix_target = function (r, c, touch_pos) {
        var cfg = MDAB.doubletap_protect;
        if (!cfg.should_autofix()) return v2i(-1, -1);
        if (this._solution_has_cat(r, c)) return v2i(-1, -1);
        var tp = v2(touch_pos || [0, 0]);
        var board_size = dget(this._level_config, 'size', 4);
        var bv = so(this._board_view), candidates = [], pixel_dist_sq = [], deltas = [-1, 0, 1];
        for (var i = 0; i < 3; i++) {
            for (var j = 0; j < 3; j++) {
                var row_delta = deltas[i], col_delta = deltas[j];
                if (row_delta === 0 && col_delta === 0) continue;
                var nr = r + row_delta, nc = c + col_delta;
                if (nr < 0 || nr >= board_size) continue;
                if (nc < 0 || nc >= board_size) continue;
                if (!this._solution_has_cat(nr, nc)) continue;
                if (bv.get_cell_state(nr, nc) === CAT) continue;
                candidates.push(v2i(nr, nc));
                var center = rectCenter(bv.cell_to_local_rect(nr, nc));
                var dx = tp[0] - center[0], dy = tp[1] - center[1];
                pixel_dist_sq.push(dx * dx + dy * dy);
            }
        }
        return cfg.pick_autofix_target(v2i(r, c), candidates, pixel_dist_sq);
    };

    /** :4757-4764 */
    P._solution_has_cat = function (r, c) {
        var solution = dget(this._puzzle, 'solution', []);
        if (r < 0 || r >= solution.length) return false;
        var row = solution[r];
        if (c < 0 || c >= row.length) return false;
        return !!row[c];
    };

    /** :4768-4779 */
    P._would_cat_conflict = function (r, c) {
        var regions = dget(this._puzzle, 'regions', []);
        if (!regions.length) return false;
        var sz = dget(this._level_config, 'size', 4), placed = [], board = so(this._board_view).get_board();
        for (var rr = 0; rr < sz; rr++) for (var cx = 0; cx < sz; cx++) if (board[rr][cx] === CAT) placed.push(v2i(rr, cx));
        return QueendokuCore.classify_violation(r, c, placed, regions) !== Rule.NONE;
    };

    /**
     * :4790-4922 — áp các CellAction của bộ cử chỉ. is_tap_start: lần nhấn đầu của nét (mở cửa sổ chạm đúp -> hoãn
     * phán "đứt chuỗi mèo", hoãn missed-cross / unit-clear tới hết cửa sổ).
     */
    P._consume_board_actions = function (actions, is_tap_start) {
        if (!actions || !actions.length) return;
        is_tap_start = !!is_tap_start;
        var bv = so(this._board_view), i, a;
        this.mark_continue_clock_started();
        if (is_tap_start) {
            var opens_dt_window = true;
            for (i = 0; i < actions.length; i++) if (actions[i].kind === KIND_DOUBLE_TAP) { opens_dt_window = false; break; }
            if (opens_dt_window) {
                this._cat_streak_pending_seq += 1;
                this._cat_streak_pending_break = true;
                this._defer_cat_streak_break(this._cat_streak_pending_seq);
            }
        }
        var applied = false;
        for (i = 0; i < actions.length; i++) {
            a = actions[i];
            if (a.kind === KIND_DOUBLE_TAP) {
                this._consume_double_tap(a.row, a.col, !this._dt_promoted_this_gesture());
                applied = true;
                continue;
            }
            if (a.kind === KIND_SET_DRAFT) {
                this._mark_step_dirty();
                this._set_cell_draft(a.row, a.col, a.state);
                if (a.state === DRAFT_CAT && !this._dt_promoted_this_gesture()) this._clear_step_dirty();
                if (a.state !== EMPTY && MDAB.full_mark_feedback.has_full_mark_feedback()) this._full_mark_last_cell = v2i(a.row, a.col);
                if (a.state === EMPTY) MDSound.play('UNMARK_X');
                else MDSound.play(MDAB.mark_sound.get_mark_x_kind());
                continue;
            }
            if (bv.get_cell_state(a.row, a.col) === DRAFT_CAT) continue;
            if (a.record) this._mark_step_dirty();
            // X đặt bằng cú nhấn đầu: hoãn phán kín hàng tới hết cửa sổ chạm đúp (:4885-4889)
            var defer_full_mark = is_tap_start && a.state === MARK && isBlank(a.before);
            this._full_mark_defer_judgement = defer_full_mark;
            bv.set_cell_state(a.row, a.col, a.state, a.play_anim, a.show_cat_visual, a.source);
            this._full_mark_defer_judgement = false;
            if (a.before === MARK && a.state === EMPTY) statInc('erase_count');
            if (a.state === MARK && isBlank(a.before)) {
                if (is_tap_start) {
                    if (MDAB.doubletap_protect.should_lock_after_mark_or_error() && !this._is_solution_cell(a.row, a.col)) {
                        this._dt_lock_pending = true;
                    }
                } else this._dt_lock_pending = false;
                if (is_tap_start) {
                    this._defer_missed_cross_decision(a.row, a.col);
                    this._defer_full_mark_unit_clear(a.row, a.col);
                } else this._try_play_missed_cross(a.row, a.col);
                this._stage_x_mark_pending(a.row, a.col);
            }
            if (a.vibrate >= 0) vib(a.vibrate);
            applied = true;
        }
        if (applied) {
            this._validate_board();
            this._update_remaining();
        }
    };

    /** :4931-4932 */
    P._dt_promoted_this_gesture = function () {
        return this._gesture_recognizer != null && !!this._gesture_recognizer.last_double_tap_promoted;
    };

    /** :4936-4964 — chạm đúp: ô đúng -> đặt mèo, sai -> X đỏ (do_wrong_guess_mark). */
    P._consume_double_tap = function (r, c, first_tap_counted) {
        if (first_tap_counted === undefined) first_tap_counted = true;
        var bv = so(this._board_view);
        var cur = bv.get_cell_state(r, c);
        if (cur === CAT) return;
        var dt_cfg = MDAB.doubletap_protect;
        var should_lock_on_mistake = dt_cfg.should_lock_after_mark_or_error();
        this._se_step_pending_this_place = !first_tap_counted;
        var is_correct = this._is_solution_cell(r, c);
        if (is_correct) this.do_place_cat(r, c);
        else {
            this.do_wrong_guess_mark(r, c);
            if (should_lock_on_mistake) bv.disable_touch_for(dt_cfg.high_freq_lock_cd_sec());
        }
        dt_cfg.notify_double_tap(is_correct);
        if (first_tap_counted) this._clear_step_dirty();
        this._se_step_pending_this_place = false;
    };

    /** :4967-4999 */
    P.do_place_cat = function (r, c) {
        this._mark_step_dirty();
        so(this._board_view).set_cell_state(r, c, CAT, true, true, SRC.USER_ACTION, this._score_model.combo + 1, '', false,
            this._found_cat_spine_anim(SRC.USER_ACTION));
        this._cat_streak_pending_break = false;
        this._cat_streak += 1;
        this._cat_streak_placed_this_drag = true;
        if (this._cross_at_first_cat < 0) this._cross_at_first_cat = this._count_board_crosses();
        var fb_result = this._arbitrate_feedback_for_correct_cat(r, c);
        if (fb_result.should_play) {
            this._on_feedback_played(fb_result.feedback);
            this._play_like_hand_on_cell(r, c, fb_result.anim);
        }
        var like_played = !!fb_result.should_play && fb_result.feedback === MDAB.thumb_up.Feedback.LIKE;
        this._record_correct_cat({ should_play: like_played, anim: dget(fb_result, 'anim', likeAnimLike()) });
        this._record_game_barrage_action();
    };

    /** :5006-5019 — coroutine: dựng sẵn ô rồi spine mèo; BoardContainerCell_01 (Root) tạm tắt tự chạy trong lúc dựng ô. */
    P.prewarm_board = function (size, done) {
        var bv = so(this._board_view), self = this;
        if (!bv) { if (done) done(); return; }
        var board_intro = so(this.node.find('Root'));            // as BoardContainerCell_01
        if (board_intro && typeof board_intro.set_auto_trigger !== 'function') board_intro = null;
        if (board_intro) board_intro.set_auto_trigger(false);
        callAsync(bv, 'prewarm_cells', [size], function () {
            if (board_intro) board_intro.set_auto_trigger(true);
            (function () {          // PANDOKU 06/11: spine mèo trên ô đã bỏ (MDCellView CatFx) -> không prewarm_cat_spines
                // PANDOKU lag (06/11): nét X của một ô — phần dựng một lần (kiểu khung RedRecttangle2 71 ms BlueStacks) vào màn tải
                var cv = typeof bv.get_cell_view === 'function' ? bv.get_cell_view(0, 0) : null;
                if (cv && typeof cv.prewarm_cross === 'function') { try { cv.prewarm_cross(); } catch (e) { cc.log('prewarm_cross: ' + e); } }
                self._md_prewarm_like_hand(done);
            })();
        });
    };
    /**
     * PANDOKU lag (05/11): bàn tay khen (game_like_hand) mở lười từng biến thể Spine lần đầu dùng — đo BlueStacks Clap 39 ms,
     * BlowTrumpet 31 ms ngay sau lần đặt gấu. Lúc launcher dựng sẵn bàn: lấy một bản, mở mọi con SpineSprite (mỗi khung
     * một con, bản nằm ẩn dưới trang nên JSB không nhả) rồi trả vào pool.
     */
    var MD_PREWARM_NEED_PER_FRAME = 4;     // PANDOKU lag: số chỗ giữ lười mở mỗi khung khi dựng sẵn hiệu ứng
    P._md_prewarm_like_hand = function (done) {
        if (typeof this._acquire_like_hand !== 'function' || this._md_like_hand_warm) { if (done) done(); return; }
        this._md_like_hand_warm = true;
        var lh = this._acquire_like_hand(), self = this, kids = [], i;
        lh.setVisibleG(false);
        for (i = 0; i < lh.gChildren.length; i++) if (lh.gChildren[i].lazy && lh.gChildren[i].gType === 'SpineSprite') kids.push(lh.gChildren[i]);
        function step() {
            if (lh._gdead) { if (done) done(); return; }
            var k = kids.shift();
            if (k && k.lazy) k.need();
            if (kids.length) { MDUI.after(0, step); return; }
            self._release_like_hand(lh);
            self._md_prewarm_fx_trees(done);
        }
        step();
    };
    /**
     * PANDOKU lag (05/11): đo BlueStacks — chữ khích lệ mở lười emitter từng bậc combo lần đầu (Star_8_* 3 ms / con), hộp
     * WinToast mở lười Content lúc thắng (79 ms). Dựng sẵn bản khích lệ (ComboFeedbackView.prewarm_encourage) rồi mở mọi chỗ
     * giữ lười trong nó + 4 WinToast, mỗi khung MD_PREWARM_NEED_PER_FRAME node.
     */
    P._md_prewarm_fx_trees = function (done) {
        var roots = [], cf = so(this._combo_feedback_view), i;
        if (cf && typeof cf.prewarm_encourage === 'function') { var enc = cf.prewarm_encourage(); if (enc) roots.push(enc); }
        if (cf && typeof cf.prewarm_se_bubble === 'function') { var seb = cf.prewarm_se_bubble(); if (seb) roots.push(seb); }
        for (i = 1; i <= 4; i++) { var wt = this.node.find('Root/WinToast0' + i); if (wt) roots.push(wt); }
        var queue = roots;
        function step() {
            var n = 0;
            while (queue.length && n < MD_PREWARM_NEED_PER_FRAME) {
                var x = queue.shift();
                if (!x || x._gdead) continue;
                if (x.lazy) { x = x.need(); n++; if (!x) continue; }
                for (var k = 0; k < x.gChildren.length; k++) queue.push(x.gChildren[k]);
            }
            if (queue.length) MDUI.after(0, step);
            else if (done) done();
        }
        step();
    };

    // ================================================================== mèo / X sai / bước (:5032-5760)
    /** :5032-5035 */
    P._apply_cat_found_grid_dim = function (animated) {
        var bv = so(this._board_view);
        if (!bv) return;
        bv.set_region_dim_enabled(MDAB.cat_found_grid.is_dim_enabled(), !!animated);
    };

    /** :5037-5040 — đếm X do gợi ý đặt (thống kê ván; print bỏ). */
    P._on_cell_changed_for_hint_cross = function (_r, _c, state, source) {
        if (source === SRC.HINT && isCross(state)) statInc('hint_cross_count');
    };

    /** :5047-5075 — X đỏ do chạm đúp sai (hoặc áp nháp). */
    P.do_wrong_guess_mark = function (r, c, from_draft_apply) {
        from_draft_apply = !!from_draft_apply;
        this._cat_streak_pending_break = false;
        this._cat_streak = 0;
        if (!from_draft_apply) this._mark_step_dirty();
        this._full_mark_defer_judgement = true;
        so(this._board_view).set_cell_state(r, c, MARK);
        this._full_mark_defer_judgement = false;
        vibAt(VPOS_CELL_ERROR, VLevel.LEVEL3);
        if (from_draft_apply) {
            var rule = this._classify_violation_at(r, c);
            if (rule !== Rule.NONE && this._draft_apply_violated_rules.indexOf(rule) < 0) this._draft_apply_violated_rules.push(rule);
        } else this._try_emit_rule_violation(r, c);
        this._on_wrong_guess(r, c, false, from_draft_apply);
    };

    /** :5083-5121 — ô sáng theo luật bị phạm giữa (r, c) và mèo xung đột conflict_pos. */
    P._get_conflict_rule_cells = function (r, c, conflict_pos) {
        var regions = dget(this._puzzle, 'regions', []);
        if (!regions.length) return [];
        var sz = dget(this._level_config, 'size', 4);
        var rule = QueendokuCore.classify_violation(r, c, [conflict_pos], regions);
        var result = [], rr, cx;
        if (rule === Rule.SAME_COLOR) {
            var region_id = regions[conflict_pos.x][conflict_pos.y] | 0;
            for (rr = 0; rr < sz; rr++) {
                for (cx = 0; cx < sz; cx++) {
                    if (rr === conflict_pos.x && cx === conflict_pos.y) continue;
                    if ((regions[rr][cx] | 0) === region_id) result.push(v2i(rr, cx));
                }
            }
        } else if (rule === Rule.SAME_LINE) {
            if (conflict_pos.x === r) {
                var c_min = Math.min(c, conflict_pos.y), c_max = Math.max(c, conflict_pos.y);
                for (cx = c_min + 1; cx < c_max; cx++) result.push(v2i(r, cx));
            } else {
                var r_min = Math.min(r, conflict_pos.x), r_max = Math.max(r, conflict_pos.x);
                for (rr = r_min + 1; rr < r_max; rr++) result.push(v2i(rr, c));
            }
        } else if (rule === Rule.NO_TOUCH) {
            for (var dr = -1; dr < 2; dr++) {
                for (var dc = -1; dc < 2; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    var nr = conflict_pos.x + dr, nc = conflict_pos.y + dc;
                    if (nr >= 0 && nr < sz && nc >= 0 && nc < sz) result.push(v2i(nr, nc));
                }
            }
        }
        return result;
    };

    /** :5125-5138 */
    P._find_conflict_cat = function (r, c) {
        var regions = dget(this._puzzle, 'regions', []);
        if (!regions.length) return v2i(-1, -1);
        var sz = dget(this._level_config, 'size', 4), placed = [], board = so(this._board_view).get_board();
        for (var rr = 0; rr < sz; rr++) {
            for (var cx = 0; cx < sz; cx++) {
                if (rr === r && cx === c) continue;
                if (board[rr][cx] === CAT) placed.push(v2i(rr, cx));
            }
        }
        return QueendokuCore.find_priority_conflict_cat(r, c, placed, regions);
    };

    /**
     * :5144-5214 — coroutine: mèo đúng chỗ xung đột nổi giận + ô theo luật sáng lên, sau 0,25 s nối dây đỏ, tới 1,25 s
     * dọn. done(true) = chạy hết; done(false) = bị huỷ giữa chừng (_cancel_misplace_conflict tăng token).
     */
    P._play_misplace_conflict_anim = function (r, c, conflict_pos, done) {
        var self = this, MR = MDAB.misplace_reaction, bv = so(this._board_view);
        this._wrong_guess_pending = true;
        var token = this._conflict_anim_token, here = v2i(r, c), i, cell;
        if (indexOfV(this._conflict_target_positions, here) < 0) this._conflict_target_positions.push(here);
        this._save_endgame_for_pending_wrong_guess(r, c);
        var target_cell = so(bv.get_cell_view(r, c));
        var conflict_cell = so(bv.get_cell_view(conflict_pos.x, conflict_pos.y));
        if (target_cell) {
            target_cell.play_wrong_pos_reaction(MR.TARGET_REACTION_ANIM_NAME);
            target_cell.play_grid_glow();
        }
        if (conflict_cell) {
            conflict_cell.play_named_anim(MR.CONFLICT_REACTION_ANIM_NAME);
            conflict_cell.play_grid_glow();
        }
        var rule_cells = this._get_conflict_rule_cells(r, c, conflict_pos);
        for (i = 0; i < rule_cells.length; i++) {
            cell = so(bv.get_cell_view(rule_cells[i].x, rule_cells[i].y));
            if (cell) cell.play_grid_glow();
        }
        after(MR.CONFLICT_LINE_DELAY_SEC, function () {
            if (token !== self._conflict_anim_token) return;
            // _CONFLICT_LINE_SCENE (:19, rank_activity/ui/conflict_line.tscn) instantiate + add_child
            var line = MDLayout.instance('conflict_line', self.node);
            if (!line) return;
            var b2 = so(self._board_view);
            call(line, 'setup_points', toLocal(self.node, v2(b2.get_cell_global_center(r, c))),
                toLocal(self.node, v2(b2.get_cell_global_center(conflict_pos.x, conflict_pos.y))));
            call(line, 'play_effect');
            self._active_conflict_line = line;
        });
        after(MR.CONFLICT_ANIM_DURATION_SEC, function () {
            var at = indexOfV(self._conflict_target_positions, here);
            if (token !== self._conflict_anim_token) {
                if (at >= 0) self._conflict_target_positions.splice(at, 1);
                if (done) done(false);
                return;
            }
            if (at >= 0) self._conflict_target_positions.splice(at, 1);
            if (alive(self._active_conflict_line)) real(self._active_conflict_line).free();
            self._active_conflict_line = null;
            if (target_cell) {
                target_cell.stop_named_anim();
                target_cell.stop_grid_glow();
            }
            if (conflict_cell) conflict_cell.stop_grid_glow();
            var b3 = so(self._board_view);
            for (var k = 0; k < rule_cells.length; k++) {
                var cv = b3 ? so(b3.get_cell_view(rule_cells[k].x, rule_cells[k].y)) : null;
                if (cv) cv.stop_grid_glow();
            }
            if (done) done(true);
        });
    };

    /** :5220-5243 */
    P._cancel_misplace_conflict = function (from) {
        if (!MDAB.misplace_reaction.is_conflict_reaction()) return;
        this._conflict_anim_token += 1;
        if (alive(this._active_conflict_line)) real(this._active_conflict_line).free();
        this._active_conflict_line = null;
        var bv = this._board_view != null ? so(this._board_view) : null;
        for (var i = 0; i < this._conflict_target_positions.length; i++) {
            var pos = this._conflict_target_positions[i];
            var cv = bv ? so(bv.get_cell_view(pos.x, pos.y)) : null;
            if (cv) cv.reset_wrong_pos_reaction();
        }
        this._conflict_target_positions.length = 0;
        this._wrong_guess_pending = false;
    };

    /** :5251-5252 — game_page ghi đè (lưu endgame trước khi X sai thành mất mạng). */
    P._save_endgame_for_pending_wrong_guess = function (_r, _c) {};

    /** :5258-5259 */
    P._mark_step_dirty = function () { this._step_dirty = true; };
    /** :5263-5264 */
    P._clear_step_dirty = function () { this._step_dirty = false; };

    /** :5289-5314 — một bước = một nét có đổi ô (hoặc một lần áp gợi ý / định vị...). */
    P._count_board_step = function (source) {
        if (source === undefined) source = 'gesture';
        if (source === 'gesture') {
            if (!this._cat_streak_placed_this_drag && !this._cat_streak_pending_break) this._cat_streak = 0;
        } else {
            this._cat_streak_placed_this_drag = false;
            this._cat_streak_pending_break = false;
            this._cat_streak = 0;
        }
        statInc('step_used');
        gs('inc_game_total_stat', [this._game_type(), 'step_total']);
        // print (:5312-5314) bỏ
    };

    /** :5316-5380 — đầu mỗi lượt chơi (phần 1 on_show gọi). */
    P._init_session_state = function () {
        this._clear_step_dirty();
        this._dt_lock_pending = false;
        MDAB.doubletap_protect.reset_high_freq_state();
        this._se_amortized_step = -1;
        this._exit_draft_mode_and_clear();
        this._clear_draft_rollback_state();
        this._draft_busy = false;
        this._draft_used_this_level = false;
        this._full_mark_tracker.reset();
        this._full_mark_last_cell = v2i(-1, -1);
        this._is_app_foreground = true;
        this._kill_full_mark_tween();
        if (this._board_outer_glow != null) call(this._board_outer_glow, 'reset_glow_color');
        if (this._apply_btn != null) this._apply_btn.setVisibleG(false);
        this._today_mark_cells = {};
        this._today_mark_withdrawn_cell = v2i(-1, -1);
        this.reset_last_cat_stats();
        // !OS.has_feature("rel") (:5367-5369): mốc log debug _today_log_base_* — bỏ
        this._layout_bottom_tools();
        this._sync_tools_from_state();
        this._refresh_ad_unavailable_badge();
        this._arm_network_poll();
    };

    /** :5478-5515 — ô X người chơi đặt trong lượt (đếm "X hôm nay" khi thắng). */
    P._on_cell_changed_for_today_marks = function (r, c, state, source) {
        if (source === undefined) source = 0;
        var cell_key = vkey(r, c);
        if (state === MARK) {
            if (source === SRC.PREFILL) return;
            this._today_mark_cells[cell_key] = true;
            return;
        }
        if (state === ERROR) {
            delete this._today_mark_cells[cell_key];
            return;
        }
        if (state === CAT) {
            if (HAS.call(this._today_mark_cells, cell_key)) {
                delete this._today_mark_cells[cell_key];
                this._today_mark_withdrawn_cell = v2i(r, c);
            }
            return;
        }
        if (source === SRC.UNDO) delete this._today_mark_cells[cell_key];
    };

    /** :5518-5519 */
    P.today_mark_cell_count = function () { return keyCount(this._today_mark_cells); };

    /** :5528-5538 — số X (trắng + đỏ) đang có trên bàn. */
    P._count_board_crosses = function () {
        var board_n = dget(this._level_config, 'size', 0) | 0;
        if (board_n <= 0 || this._board_view == null) return 0;
        var bv = so(this._board_view), total = 0;
        for (var r = 0; r < board_n; r++) {
            for (var c = 0; c < board_n; c++) {
                var state = bv.get_cell_state(r, c);
                if (state === MARK || state === ERROR) total += 1;
            }
        }
        return total;
    };

    /** :5542-5546 */
    P.reset_last_cat_stats = function () {
        this._cat_streak = 0;
        this._cross_at_first_cat = -1;
        this._cat_streak_pending_break = false;
        this._cat_streak_placed_this_drag = false;
    };

    /** :5557-5559 */
    P._last_cat_at_last_flag = function () {
        var board_n = dget(this._level_config, 'size', 0) | 0;
        return LastCatJudge.is_hit(this._cat_streak, this._cross_at_first_cat, board_n) ? 1 : 0;
    };

    /** :5596-5634 — chỉ in log debug (phần 1 chỉ nối ở bản không phải rel) — bỏ. */
    P._on_cell_changed_for_today_stats_log = function (r, c, state, source) {};

    /** :5652-5674 — cộng mèo / X của ván thắng vào thống kê hôm nay (pass_text đọc lại ở trang thắng). */
    P._accumulate_today_win_stats = function () {
        var cat_delta = so(this._board_view).count_cat_cells();
        var mark_delta = this.today_mark_cell_count();
        var delta = gs('add_today_win_stats', [cat_delta, mark_delta, MDAB.pass_text.value() | 0], null);
        if (!delta) return;
        this._level_config.today_cat_before = delta.cat_before;
        this._level_config.today_cat_after = delta.cat_after;
        this._level_config.today_mark_before = delta.mark_before;
        this._level_config.today_mark_after = delta.mark_after;
        // print (:5670-5674) bỏ
    };

    /** :5705-5719 — bật / tắt / khoá các nút công cụ dưới; chế độ nháp thu hàng công cụ sang trái 385 px. */
    P._layout_bottom_tools = function (mode) {
        if (mode === undefined) mode = ToolLayout.NORMAL;
        var draft_on = mode === ToolLayout.DRAFT_ON, bt = so(this._bt);
        if (!bt) { warnOnce('BottomTools (_bt)'); return; }
        bt.set_hint_first(MDAB.prop_position.is_hint_first());
        bt.set_kind_enabled(ToolKind.LOCATE, !draft_on);
        bt.set_kind_enabled(ToolKind.HINT, !draft_on);
        bt.set_kind_enabled(ToolKind.MOUSE, !draft_on && this._is_mouse_tool_enabled());
        bt.set_kind_locked(ToolKind.MOUSE, !this._is_mouse_tool_unlocked(), mouseUnlockLevel());
        bt.set_kind_enabled(ToolKind.DRAFT, this._is_draft_unlocked());
        nodeOf(this._bt).setProp('offset_right', draft_on ? -_DRAFT_ON_BT_INSET : 0.0);
        if (typeof this._md_queue_fit_tools === 'function') this._md_queue_fit_tools();   // PANDOKU 16/11: số nút đổi -> cỡ vòng
    };

    /** :5722-5729 */
    P._is_solution_cell = function (r, c) {
        var sol = dget(this._puzzle, 'solution', []);
        if (r < 0 || r >= sol.length) return false;
        var row = sol[r];
        if (c < 0 || c >= row.length) return false;
        return !!row[c];
    };

    /** :5733-5744 — lời giải 1D: cột có mèo của mỗi hàng (-1 nếu không có). */
    P._puzzle_sol_1d = function () {
        var sol_2d = dget(this._puzzle, 'solution', []), result = [];
        for (var r = 0; r < sol_2d.length; r++) {
            var row = sol_2d[r], found = -1;
            for (var c = 0; c < row.length; c++) if (row[c]) { found = c; break; }
            result.push(found);
        }
        return result;
    };

    /** :5748-5750 — hết hoạt cảnh vào màn: bàn nhận chạm (MOUSE_FILTER_STOP). game_page ghi đè và gọi lại hàm này. */
    P._on_appear_animation_finished = function () {
        this._entry_anim_playing = false;
        setMouseFilter(this._board_view, 0);
    };

    // _run_auto_complete (:5768-5828): chỉ lệnh cheat _cmd_win gọi (game_page.gd:4738) — bỏ; giữ hằng AUTO_*.

    // ================================================================== mèo được tìm thấy / tín hiệu combo (:5870-5973)
    /** :5870-5882 */
    P._on_cell_changed_for_found_blink_all = function (r, c, state, source) {
        if (source === undefined) source = 0;
        if (state !== CAT) return;
        if (_FOUND_BLINK_SOURCES.indexOf(source) < 0) return;
        if (this._applying_draft_commit) return;
        this._broadcast_found_blink_all(v2i(r, c));
    };

    /** :5891-5929 — found_cat_animation 1 / 3: mọi mèo đã tìm nháy theo (control 0: không). */
    P._broadcast_found_blink_all = function (exclude) {
        if (exclude === undefined) exclude = v2i(-1, -1);
        if (!MDAB.found_cat_animation.should_blink_all_found()) return;
        if (this._board_view == null || !alive(this._board_view)) return;
        if (this._is_complete) return;
        var sz = dget(this._level_config, 'size', 4);
        if (this._count_placed_cats(sz) >= sz) return;
        if (this._is_pre_cat_fx_playing()) return;
        so(this._board_view).play_found_blink_all('', exclude);
    };

    /** :5933-5934 — game_page ghi đè (game_page.gd:3412). */
    P._is_pre_cat_fx_playing = function () { return false; };

    /** :5951-5954 */
    P._found_cat_spine_anim = function (source) {
        if (_FOUND_BLINK_SOURCES.indexOf(source) < 0) return '';
        return MDAB.found_cat_animation.single_found_anim_name();
    };

    /** :5957-5967 */
    P._connect_combo_signal = function () {
        var bvn = nodeOf(this._board_view);
        var f1 = this._mdBind('_on_board_cell_state_changed_for_combo');
        var f2 = this._mdBind('_on_board_cell_state_changed_for_se');
        if (!isConn(bvn, 'cell_state_changed', f1)) bvn.on('cell_state_changed', f1);
        if (!isConn(bvn, 'cell_state_changed', f2)) bvn.on('cell_state_changed', f2);
    };

    /** :5969-5973 */
    P._disconnect_combo_signal = function () {
        var bvn = nodeOf(this._board_view);
        var f1 = this._mdBind('_on_board_cell_state_changed_for_combo');
        var f2 = this._mdBind('_on_board_cell_state_changed_for_se');
        if (isConn(bvn, 'cell_state_changed', f1)) bvn.off('cell_state_changed', f1);
        if (isConn(bvn, 'cell_state_changed', f2)) bvn.off('cell_state_changed', f2);
    };

    // ================================================================== kín hàng: full mark / unit clear (:5987-6507)
    // signal full_mark_units_cleared(units) (:5987), full_mark_achieved(cells_to_cross, dominant_region) (:6000):
    // phát trên node trang (this.node.emit) — bản gốc không ai nối.

    /** :6102-6115 — {board (đã gập), size, regions, solution} hoặc {} khi chưa có bàn. */
    P._full_mark_geometry = function () {
        if (this._board_view == null || isEmptyDict(this._puzzle) || !HAS.call(this._puzzle, 'regions')) return {};
        var size = dget(this._level_config, 'size', 0);
        if (size <= 0) return {};
        return { board: foldedBoard(so(this._board_view)), size: size, regions: this._puzzle.regions,
            solution: dget(this._puzzle, 'solution', []) };
    };

    /** :6119-6165 — mỗi lần ô đổi: hàng / cột / vùng vừa kín thì nháy sóng + rung (+ chữ). */
    P._on_cell_changed_for_full_mark = function (r, c, state, source) {
        if (source === undefined) source = 0;
        var F = MDAB.full_mark_feedback;
        if (!F.has_full_mark_feedback()) return;
        if (source === SRC.FULL_MARK_AUTO_CROSS) return;
        if (source === SRC.PREFILL || source === SRC.RESTORE) return;
        if (this._applying_draft_commit) return;
        this._full_mark_last_cell = v2i(r, c);
        if (this._full_mark_defer_judgement) return;
        if (!F.has_unit_clear_feedback()) return;
        if (this._full_mark_tracker.is_full_mark_consumed()) return;
        var geometry = this._full_mark_geometry();
        if (isEmptyDict(geometry)) return;
        // mèo cuối làm bàn kín + thắng: chữ "perfect" của full mark thay chữ unit clear (:6160)
        var perf_takes_text = state === CAT && this._will_full_mark_take_over(geometry);
        var fresh = this._full_mark_tracker.collect_new_units(geometry.board, geometry.size, geometry.regions, geometry.solution);
        if (fresh.length) {
            this.node.emit('full_mark_units_cleared', fresh);
            this._play_unit_clear_feedback(fresh, !perf_takes_text);
        }
    };

    /** :6169-6174 */
    P._will_full_mark_take_over = function (geometry) {
        var board = geometry.board, size = geometry.size;
        if (!FullMarkDetector.is_full_mark(board, size)) return false;
        return QueendokuCore.is_complete(board, size, geometry.regions);
    };

    /** :6178-6191 — phần 1 _validate_board gọi: bàn gần kín (<= 2..4 ô trống) thì tự X nốt + sóng sáng (một lần / lượt). */
    P._emit_full_mark_achieved_if_any = function () {
        if (!MDAB.full_mark_feedback.has_full_mark_feedback()) return;
        var geometry = this._full_mark_geometry();
        if (isEmptyDict(geometry)) return;
        var result = this._full_mark_tracker.consume_full_mark(geometry.board, geometry.size, geometry.regions);
        if (result.hit) {
            this.node.emit('full_mark_achieved', result.cells_to_cross, result.dominant_region | 0);
            this._play_full_mark_feedback(result.cells_to_cross, result.dominant_region | 0, geometry.size | 0);
        }
    };

    /** :6213-6245 */
    P._play_full_mark_feedback = function (cells_to_cross, dominant_region, size) {
        if (this._board_view == null || size <= 0) return;
        var bv = so(this._board_view), i, r, c;
        for (i = 0; i < cells_to_cross.length; i++) {
            bv.set_cell_state(cells_to_cross[i].x, cells_to_cross[i].y, MARK, true, true, SRC.FULL_MARK_AUTO_CROSS, -1,
                'AutoXFillMode2', false);
        }
        if (dominant_region >= 0 && this._board_outer_glow != null) {
            call(this._board_outer_glow, 'set_glow_color', bv.get_region_color(dominant_region));
        }
        if (this._anim_board_glow != null) {
            var ap = real(this._anim_board_glow).anim();
            if (ap.has('BoardGlow')) {
                ap.stop();
                ap.play('BoardGlow');
            }
        }
        vib(VLevel.LEVEL3);
        if (MDAB.full_mark_feedback.has_full_mark_text()) this._show_full_mark_text(true);
        var cross_cells = [];
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (isCross(bv.get_cell_state(r, c))) cross_cells.push(v2i(r, c));
        if (this._full_mark_tween != null && this._full_mark_tween.isValid()) this._full_mark_tween.kill();
        this._full_mark_tween = this._build_grid_glow_wave(FullMarkDetector.group_by_diagonal(cross_cells, size),
            _FULL_MARK_WAVE_DELAY, _FULL_MARK_WAVE_STEP);
    };

    /** :6260-6280 — sóng sáng lan theo vòng quanh ô vừa đặt. */
    P._play_unit_clear_feedback = function (units, show_text) {
        if (show_text === undefined) show_text = true;
        if (this._board_view == null || this._full_mark_last_cell.x < 0 || !units.length) return;
        vib(VLevel.LEVEL2);
        if (show_text && MDAB.full_mark_feedback.has_unit_clear_text()) this._show_full_mark_text(false);
        this._unit_clear_tweens = this._unit_clear_tweens.filter(function (t) { return t != null && t.isValid(); });
        var wave = this._build_grid_glow_wave(FullMarkDetector.group_by_ring(this._dedup_unit_cells(units), this._full_mark_last_cell),
            _UNIT_CLEAR_WAVE_DELAY, _UNIT_CLEAR_WAVE_STEP);
        if (wave != null) this._unit_clear_tweens.push(wave);
    };

    /** :6284-6294 */
    P._dedup_unit_cells = function (units) {
        var seen = {}, cells = [];
        for (var i = 0; i < units.length; i++) {
            var uc = units[i].cells;
            for (var j = 0; j < uc.length; j++) {
                var k = vkey(uc[j].x, uc[j].y);
                if (HAS.call(seen, k)) continue;
                seen[k] = true;
                cells.push(uc[j]);
            }
        }
        return cells;
    };

    /** :6301-6312 — tween: chờ first_delay rồi lần lượt từng nhóm (khoá tăng dần), cách nhau step giây. */
    P._build_grid_glow_wave = function (groups, first_delay, step) {
        if (isEmptyDict(groups)) return null;
        var keys = sortedIntKeys(groups), self = this;
        var wave = MDTween.create(this.node);
        wave.tweenInterval(first_delay);
        for (var i = 0; i < keys.length; i++) {
            (function (cells) {
                wave.tweenCallback(function () { self._play_grid_glow_on_cells(cells); });
            })(groups[keys[i]]);
            if (i < keys.length - 1) wave.tweenInterval(step);
        }
        return wave;
    };

    /** :6317-6323 */
    P._play_grid_glow_on_cells = function (cells) {
        if (this._board_view == null) return;
        var bv = so(this._board_view);
        for (var i = 0; i < cells.length; i++) {
            var view = so(bv.get_cell_view(cells[i].x, cells[i].y));
            if (view) view.play_grid_glow_2();
        }
    };

    /** :6338-6371 — sau khi áp nháp: phát gộp các đơn vị vừa kín (sóng chéo như full mark). */
    P._flush_full_mark_after_draft_apply = function () {
        if (!MDAB.full_mark_feedback.has_unit_clear_feedback()) return;
        if (this._full_mark_tracker.is_full_mark_consumed()) return;
        var geometry = this._full_mark_geometry();
        if (isEmptyDict(geometry)) return;
        if (this._will_full_mark_take_over(geometry)) return;
        var fresh = this._full_mark_tracker.collect_new_units(geometry.board, geometry.size, geometry.regions, geometry.solution);
        if (!fresh.length) return;
        this.node.emit('full_mark_units_cleared', fresh);
        vib(VLevel.LEVEL2);
        if (MDAB.full_mark_feedback.has_unit_clear_text()) this._show_full_mark_text(false);
        this._unit_clear_tweens = this._unit_clear_tweens.filter(function (t) { return t != null && t.isValid(); });
        var wave = this._build_grid_glow_wave(FullMarkDetector.group_by_diagonal(this._dedup_unit_cells(fresh), geometry.size | 0),
            _FULL_MARK_WAVE_DELAY, _FULL_MARK_WAVE_STEP);
        if (wave != null) this._unit_clear_tweens.push(wave);
    };

    /** :6386-6399 — phát các đơn vị kín đang hoãn. */
    P._flush_full_mark_unit_clear = function () {
        if (!MDAB.full_mark_feedback.has_unit_clear_feedback()) return;
        if (this._full_mark_tracker.is_full_mark_consumed()) return;
        var geometry = this._full_mark_geometry();
        if (isEmptyDict(geometry)) return;
        var fresh = this._full_mark_tracker.collect_new_units(geometry.board, geometry.size, geometry.regions, geometry.solution);
        if (!fresh.length) return;
        this.node.emit('full_mark_units_cleared', fresh);
        this._play_unit_clear_feedback(fresh);
    };

    /** :6409-6427 — X sai làm kín đơn vị: chờ hết hoạt cảnh xung đột (2,183 - 1,25 s) rồi mới phát. */
    P._defer_full_mark_after_conflict = function () {
        if (!MDAB.full_mark_feedback.has_unit_clear_feedback()) return;
        var remaining = _FULL_MARK_AFTER_CONFLICT_SEC - MDAB.misplace_reaction.CONFLICT_ANIM_DURATION_SEC;
        if (remaining <= 0.0) {
            this._flush_full_mark_unit_clear();
            return;
        }
        var token = this._full_mark_defer_token, self = this;
        after(remaining, function () {
            if (token !== self._full_mark_defer_token) return;
            if (self._board_view == null) return;
            if (self._is_complete) return;
            self._flush_full_mark_unit_clear();
        });
    };

    /** :6444-6453 — các đơn vị đã kín sẵn lúc vào màn: ghi là đã phát (không phát bù). */
    P._seed_full_mark_fired_units_from_board = function (reason) {
        if (!MDAB.full_mark_feedback.has_unit_clear_feedback()) return;
        var geometry = this._full_mark_geometry();
        if (isEmptyDict(geometry)) return;
        this._full_mark_tracker.prime_fired_units(geometry.board, geometry.size, geometry.regions, geometry.solution);
        // print (bản không phải rel, :6452-6453) bỏ
    };

    /** :6461-6480 — X đặt bằng cú nhấn đầu: phán kín hàng sau cửa sổ chạm đúp (+0,02 s). */
    P._defer_full_mark_unit_clear = function (r, c) {
        if (!MDAB.full_mark_feedback.has_unit_clear_feedback()) return;
        var token = this._full_mark_defer_token, self = this;
        var sec = this._gesture_recognizer.get_last_window_sec() + missedMargin();
        after(sec, function () {
            if (token !== self._full_mark_defer_token) return;
            if (self._board_view == null) return;
            if (self._is_complete) return;
            // ô đã thành X sai đang chạy hoạt cảnh xung đột: _defer_full_mark_after_conflict lo (:6477-6478)
            if (indexOfV(self._conflict_target_positions, v2i(r, c)) >= 0) return;
            self._flush_full_mark_unit_clear();
        });
    };

    /** :6487-6496 */
    P._show_full_mark_text = function (is_perfect) {
        if (this._combo_feedback_view == null || this._board_view == null) return;
        if (this._full_mark_last_cell.x < 0) return;
        if (!hasMethod(this._combo_feedback_view, 'show_full_mark_text')) return;
        var cell_global = so(this._board_view).get_cell_global_center(this._full_mark_last_cell.x, this._full_mark_last_cell.y);
        so(this._combo_feedback_view).show_full_mark_text(cell_global, is_perfect);
    };

    /** :6500-6507 */
    P._kill_full_mark_tween = function () {
        if (this._full_mark_tween != null && this._full_mark_tween.isValid()) this._full_mark_tween.kill();
        this._full_mark_tween = null;
        for (var i = 0; i < this._unit_clear_tweens.length; i++) {
            var t = this._unit_clear_tweens[i];
            if (t != null && t.isValid()) t.kill();
        }
        this._unit_clear_tweens.length = 0;
    };

    // ================================================================== toast mèo / điểm SE (:6541-6707)
    /** :6541-6572 — cat_toast 0 (control): ngưỡng không bao giờ đạt -> SCENE_NONE, tracker vẫn ghi mốc như gốc. */
    P._on_cell_changed_for_cat_toast = function (r, c, state, source) {
        if (source === undefined) source = 0;
        if (state !== CAT) return;
        if (source !== SRC.USER_ACTION) return;
        var cfg = MDAB.cat_toast;
        this._cat_toast_tracker.sync_level(this._cat_toast_level_key());
        var board_size = dget(this._level_config, 'size', 0);
        var consumed_step = statGet('step_used') + (this._se_step_pending_this_place ? 1 : 0);
        var scene = this._cat_toast_tracker.on_player_cat_placed(cfg.value() | 0, board_size, this._operable_sec, consumed_step);
        // !OS.has_feature("rel"): _log_cat_toast_decision (:6563-6564) — log debug, bỏ
        if (scene === CatToastJudge.SCENE_NONE) return;
        if (this._combo_feedback_view != null && hasMethod(this._combo_feedback_view, 'show_cat_toast_text')) {
            so(this._combo_feedback_view).show_cat_toast_text(so(this._board_view).get_cell_global_center(r, c), cfg.value() | 0, scene);
        }
    };

    /** :6597-6601 */
    P._cat_toast_level_key = function () {
        var pid = String(dget(this._level_config, '_puzzle_id', ''));
        if (pid !== '') return pid;
        return this._game_type() + ':' + curLevel();
    };

    /** :6605-6697 — mỗi mèo: cộng điểm SE (combo) + bong bóng điểm + điểm bay lên thanh điểm. */
    P._on_board_cell_state_changed_for_se = function (r, c, state, source) {
        if (source === undefined) source = 0;
        if (state !== CAT) return;
        if (source === SRC.PREFILL || source === SRC.RESTORE) return;
        this._se_count += 1;
        // bước của chính mèo này chưa vào step_used (chạm đúp lần hai / định vị / gợi ý): +1 (:6629-6632)
        var is_pending_step_source = this._se_step_pending_this_place || source === SRC.LOCATE || source === SRC.HINT;
        var consumed_step = statGet('step_used') + (is_pending_step_source ? 1 : 0);
        var se_step_delta = this._se_amortized_step >= 0 ? this._se_amortized_step : consumed_step - this._se_last_step;
        if (this._se_last_step < 0) se_step_delta = 0;
        this._se_last_step = consumed_step;
        if (this._combo_feedback_view != null) call(this._combo_feedback_view, 'refresh_display_visibility');
        var SE = MDAB.score_encourage;
        var gain = SE.calc_gain(this._se_count);
        var tier_bonus = SE.calc_step_tier_bonus(dget(this._level_config, 'size', 0), se_step_delta);
        var total_gain = gain + tier_bonus;
        // is_step_tier_group(): chỉ print (:6651-6656) — bỏ
        this._score_model.add_score(total_gain);
        var cell_global_pos = v2(so(this._board_view).get_cell_global_center(r, c));
        if (this._combo_feedback_view != null) {
            var self = this;
            var params = { gain: total_gain, like_hand_hw: this._predict_like_hand_hw(r, c, source) };
            var _score_bubble = call(this._combo_feedback_view, 'show_se_bubble', cell_global_pos, params);
            var fly_delay = num(call(this._combo_feedback_view, 'get_se_fly_delay'), 0.0);
            this._se_last_fly_launch_ms = _now() + Math.floor(Math.max(0.0, fly_delay) * 1000.0);
            if (fly_delay > 0.0) {
                var _fly_gain = total_gain, _fly_score = this._score_model.score, _fly_token = this._se_fly_token;
                var _from_pos = alive(_score_bubble) ? bubbleCenter(_score_bubble) : cell_global_pos;
                after(fly_delay, function () {
                    if (_fly_token !== self._se_fly_token) return;
                    if (alive(self._combo_feedback_view)) call(self._combo_feedback_view, 'play_se_fly_effect', _from_pos, _fly_gain, _fly_score);
                });
            } else {
                call(this._combo_feedback_view, 'play_se_fly_effect', cell_global_pos, total_gain, this._score_model.score);
            }
        }
    };

    /** :6701-6707 — coroutine: chờ điểm SE cuối bay xong (trang thắng đợi trước khi hiện). */
    P.await_se_fly_settled = function (done) {
        if (this._se_last_fly_launch_ms <= 0) { if (done) done(); return; }
        var remaining_ms = this._se_last_fly_launch_ms - _now();
        this._se_last_fly_launch_ms = 0;
        if (remaining_ms > 0) {
            after(remaining_ms / 1000.0, function () { if (done) done(); });
            return;
        }
        if (done) done();
    };

    /**
     * :6739-6819 — coroutine: thưởng X tự điền sau khi thắng (win_encourage / auto_x_fill_mode).
     * AB win_encourage: chỉ nhánh control (0: should_show_win_encourage luôn false, win_encourage_config.gd:22-29);
     * AB auto_x_fill_mode: chỉ nhánh control (0: is_enabled false) -> trả ngay. Phần banner / X tự điền / điểm bay
     * (:6769-6898: _settle_auto_cross_no_mark, _settle_auto_cross_with_mark, _run_auto_cross_marking,
     * _make_auto_cross_on_arrive) chỉ chạy ở nhóm khác — không port.
     */
    P._play_auto_cross_bonus_sequence = function (done) {
        this._auto_x_banner_shown = false;
        var WE = MDAB.win_encourage, by_win_encourage;
        if (isEmptyDict(this._win_encourage_snapshot)) {
            by_win_encourage = WE.should_show_win_encourage(this.is_perfect_win(), this.is_full_hp_win());
        } else {
            by_win_encourage = WE.should_show_win_encourage(!!this._win_encourage_snapshot.perfect, !!this._win_encourage_snapshot.full_hp);
            this._win_encourage_snapshot = {};
        }
        var by_auto_x_fill = MDAB.auto_x_fill_mode.is_enabled();
        if (!by_win_encourage && !by_auto_x_fill) { if (done) done(); return; }
        warnOnce('_play_auto_cross_bonus_sequence: nhánh win_encourage / auto_x_fill_mode khác control chưa port');
        if (done) done();
    };

    // ================================================================== on_hide (:6900-6954)
    /**
     * Coroutine: trả mèo về pool sau 2 khung (prepare_cats_for_hide) rồi dọn lượt chơi. Gọi không có done vẫn chạy
     * (game_page.gd:2146 gọi super.on_hide() không await). Sửa lỗi gốc: nếu trang đã hiện lại trong 2 khung chờ
     * (hide rồi show ngay) thì phần dọn phía sau (gỡ tín hiệu combo, visible = false...) phá lượt mới -> bỏ qua.
     */
    P.on_hide = function (done) {
        var self = this, bv = so(this._board_view);
        var cats_prepared = !!(this._board_view != null && alive(this._board_view) && bv && bv.prepare_cats_for_hide());
        var tail = function () {
            if (cats_prepared && self._window_state === MDUI.ST.SHOWING) { if (done) done(); return; }
            if (cats_prepared && self._board_view != null && alive(self._board_view)) so(self._board_view).release_cats_to_pool();
            self._reset_game_barrages();
            self._disconnect_combo_signal();
            timerStop(self._clock_timer);
            self._stop_idle_tool_hint();
            self._idle_time = 0.0;
            self._cancel_mouse_tool_flow();
            self._auto_complete_token += 1;
            self._auto_completing = false;
            self._missed_cross_token += 1;
            self._full_mark_defer_token += 1;
            self._cancel_misplace_conflict('on_hide');
            MDSound.setSilent(false);
            // CheatBus.command_issued.disconnect(_on_cheat_command) (:6945-6946): cheat — bỏ
            var bvn = nodeOf(self._board_view), r4 = self._mdBind('_on_board_cell_state_changed_for_r4');
            if (isConn(bvn, 'cell_state_changed', r4)) bvn.off('cell_state_changed', r4);
            if (self._strategy_overlay != null && alive(self._strategy_overlay)) self._strategy_overlay.setVisibleG(false);
            self._disconnect_self_reward_callbacks();
            self._destroy_banner();
            self.node.setVisibleG(false);
            if (done) done();
        };
        if (cats_prepared) after(0, function () { after(0, tail); });
        else tail();
    };

    // ================================================================== thanh tiến độ mèo (:6962-7258)
    /** :6962-6966 — hint_cat 0 (control): icon_texture null -> giữ icon bóng đèn. */
    P._apply_hint_cat_icon = function () {
        var tex = MDAB.hint_cat.icon_texture();
        if (tex == null) return;
        call(this._bt, 'apply_hint_icon', tex);
    };

    /** :6968-7020 — normal_top_ui 6: thanh mèo màu thay biểu tượng mèo + số đếm (Target ẩn). */
    P._mount_progress_bar = function () {
        var T = MDAB.normal_top_ui, cat_bar = T.is_cat_progress_bar();
        this._cat_progress = this.node.find(this._cat_progress_path());
        this._hide_idle_progress_bars();
        if (this._board_outer_glow != null) {
            if (this._cat_progress_uses_adjacent_bar() && this._cat_progress != null) {
                call(this._board_outer_glow, 'set_top_tab', this._cat_progress, cpbConst('ADJACENT_BG_SIDE_INSET', ADJ.SIDE_INSET),
                    cpbConst('ADJACENT_BG_TOP_CORNER_RADIUS', ADJ.TOP_R), cpbConst('ADJACENT_BG_FILLET_RADIUS', ADJ.FILLET_R),
                    cpbConst('ADJACENT_BG_FILLET_BASELINE_Y', ADJ.BASE_Y));
            } else call(this._board_outer_glow, 'set_top_tab', null);
        }
        this._apply_function_area_min_for_progress();
        if (this._progress_target != null) this._progress_target.setVisibleG(!cat_bar);
        this._align_glow_to_progress(cat_bar);
        this._apply_heart_bg_position_for_progress(cat_bar);
        this._set_cat_progress_row_visible(cat_bar && !this._cat_progress_uses_adjacent_bar());
        this._cat_progress_region_order = [];
        this._cat_progress_rotate_start = -1;
        if (this._cat_progress != null) {
            this._cat_progress.setVisibleG(cat_bar);
            this._cat_progress_total = -1;
            if (cat_bar) {
                call(this._cat_progress, 'set_colored_mode', T.is_cat_progress_colored());
                call(this._cat_progress, 'set_done_dot_mode', T.is_cat_progress_show_done_color());
            }
        }
    };

    /** :7028-7031 */
    P._cat_progress_path = function () {
        if (this._cat_progress_uses_adjacent_bar()) return this._cat_progress_adjacent_path();
        return this._cat_progress_default_path();
    };
    /** :7035-7036 */
    P._cat_progress_default_path = function () { return 'Root/VBoxContainer/CatHeartRow/CatProgressBar'; };
    /** :7040-7041 — game_page ghi đè (game_page.gd:3726). */
    P._cat_progress_adjacent_path = function () { return ''; };
    /** :7045-7046 — game_page ghi đè (game_page.gd:3729). */
    P._cat_progress_adjacent_holder_path = function () { return ''; };
    /** :7052-7054 */
    P._cat_progress_uses_adjacent_bar = function () {
        return MDAB.normal_top_ui.is_cat_progress_adjacent_board() && this._cat_progress_adjacent_path() !== '';
    };

    /** :7062-7083 — ẩn thanh không dùng (thanh mặc định / thanh dính bàn + chỗ giữ của nó). */
    P._hide_idle_progress_bars = function () {
        var adjacent_on = this._cat_progress_uses_adjacent_bar();
        if (adjacent_on) {
            var default_bar = this.node.find(this._cat_progress_default_path());
            if (default_bar != null) default_bar.setVisibleG(false);
        }
        var holder_path = this._cat_progress_adjacent_holder_path();
        if (holder_path !== '') {
            var holder = this.node.find(holder_path);
            if (holder != null) holder.setVisibleG(adjacent_on);
        }
        if (!adjacent_on) {
            var adjacent_path = this._cat_progress_adjacent_path();
            if (adjacent_path !== '') {
                var adjacent_bar = this.node.find(adjacent_path);
                if (adjacent_bar != null) adjacent_bar.setVisibleG(false);
            }
        }
    };

    /** :7103-7113 — chiều cao tối thiểu FunctionArea: thanh dính bàn -> 0, còn lại trả về giá trị gốc (meta). */
    P._apply_function_area_min_for_progress = function () {
        var target = this._function_area_min_h_for_adjacent_bar();
        if (target < 0.0) return;
        var area = this.node.find('Root/VBoxContainer/FunctionArea');
        if (area == null) return;
        var cms = v2(nodeOf(area).getProp('custom_minimum_size') || [0, 0]), meta = metaOf(area);
        if (!HAS.call(meta, '_fa_base_min_h')) meta._fa_base_min_h = cms[1];
        var y = this._cat_progress_uses_adjacent_bar() ? target : +meta._fa_base_min_h;
        if (y !== cms[1]) nodeOf(area).setProp('custom_minimum_size', [cms[0], y]);   // Control: cùng giá trị thì không đổi
    };

    /** :7116-7117 — daily_game_page ghi đè. */
    P._function_area_min_h_for_adjacent_bar = function () { return _FUNCTION_AREA_MIN_H_ADJACENT; };

    /** :7122-7123 — daily_game_page ghi đè. */
    P._set_cat_progress_row_visible = function (_on) {};

    /** :7136-7144 — {slot: [w, h], pitch, padding, align}. */
    P._cat_progress_metrics = function (total) {
        if (this._cat_progress_uses_adjacent_bar()) {
            var s = cpbConst('ADJACENT_SLOT', ADJ.SLOT);
            return { slot: [s, s], pitch: cpbConst('ADJACENT_PITCH', ADJ.PITCH), padding: cpbConst('ADJACENT_PADDING', ADJ.PADDING),
                align: 'anchor_center' };
        }
        return this._cat_progress_default_metrics(total);
    };

    /** :7150-7154 — CatProgressBar.solve_metrics (MDHud) với bề ngang tối đa 760 px. */
    P._cat_progress_default_metrics = function (total) {
        var H = hud(), metrics;
        if (H && H.CatProgressBar && typeof H.CatProgressBar.solve_metrics === 'function') {
            metrics = H.CatProgressBar.solve_metrics(total, cpbConst('DESIGN_MAX_BAR_WIDTH_MAIN', 760.0));
        } else {
            warnOnce('MDHud.CatProgressBar.solve_metrics');
            metrics = { slot: [66.0, 66.0], pitch: 68.0, padding: 24.0 };   // DESIGN_* (cat_progress_bar.gd:43-56)
        }
        metrics.align = 'group_center';
        return metrics;
    };

    /** :7164-7199 — group_center: thanh mèo + 30 px + thanh mạng cá căn giữa cả cụm trên hàng CatHeartRow. */
    P._layout_cat_progress_bar = function (metrics) {
        if (this._cat_progress == null) return;
        var cp = nodeOf(this._cat_progress), align = String(dget(metrics, 'align', 'center')), i;
        if (align === 'anchor_center') {
            var half_width = sizeOf(cp)[0] * 0.5;
            cp.setProp('offset_left', -half_width);
            cp.setProp('offset_right', half_width);
            return;
        }
        var bar_width = sizeOf(cp)[0];
        var parent = real(cp).gParent;
        var row_width = parent && parent.isControl ? sizeOf(parent)[0] : 1080.0;
        if (align === 'group_center') {
            var bars = this._life_bar_nodes(), fish_width = 0.0;
            for (i = 0; i < bars.length; i++) {
                if (hasMeta(bars[i], '_cp_base_l')) {
                    fish_width = +metaOf(bars[i])._cp_base_r - +metaOf(bars[i])._cp_base_l;
                    break;
                }
            }
            var gap = Math.max(PANDA_GROUP_GAP_MIN, Math.min(CAT_PROGRESS_GROUP_GAP, PANDA_GROUP_W - bar_width - fish_width));
            var group_width = bar_width + gap + fish_width;
            var bar_left = (row_width - group_width) * 0.5;
            cp.setProp('offset_left', bar_left);
            cp.setProp('offset_right', bar_left + bar_width);
            if (fish_width > 0.0) {
                // thanh cá neo phải (anchor 1): offset tính từ mép phải của hàng
                var fish_left = bar_left + bar_width + gap;
                for (i = 0; i < bars.length; i++) {
                    nodeOf(bars[i]).setProp('offset_left', fish_left - row_width);
                    nodeOf(bars[i]).setProp('offset_right', fish_left + fish_width - row_width);
                }
            }
            return;
        }
        cp.setProp('offset_left', (row_width - bar_width) * 0.5);
        cp.setProp('offset_right', (row_width - bar_width) * 0.5 + bar_width);
    };

    /** :7207-7218 */
    P._apply_cat_progress_colored = function (sz) {
        if (this._cat_progress == null) return;
        var snap = this._build_cat_progress_snapshot(sz, true);
        if ((snap.total | 0) !== sz) return;
        call(this._cat_progress, 'set_tints', snap.tints);
        call(this._cat_progress, 'set_revealed', snap.revealed);
    };

    /** :7233-7250 — ảnh chụp thanh cho trang thua: {total, tints, revealed[, compact_order]}. */
    P.build_cat_progress_snapshot = function () {
        var T = MDAB.normal_top_ui, sz = dget(this._level_config, 'size', 0) | 0;
        var snap = this._build_cat_progress_snapshot(sz, T.is_cat_progress_colored());
        if (dget(this._puzzle, 'regions', []).length < sz) snap = this._degraded_cat_progress_snapshot();
        var cps = this._cat_progress != null ? so(this._cat_progress) : null;
        if ((snap.total | 0) === sz && T.is_cat_progress_compact() && cps && cps._compact) snap.compact_order = cps.compact_found_order();
        if ((snap.total | 0) !== sz) log('build_cat_progress_snapshot: dữ liệu bàn bất thường (size=' + sz + '), trang thua không hiện thanh');
        return snap;
    };

    /** :7254-7256 */
    P._degraded_cat_progress_snapshot = function () { return { total: 0, tints: [], revealed: [] }; };

    /** :7271-7282 — CatProgressBar.build_snapshot (MDHud) theo thứ tự vùng đã xếp. */
    P._build_cat_progress_snapshot = function (sz, with_tints) {
        var degraded = this._degraded_cat_progress_snapshot();
        if (this._board_view == null || sz <= 0) return degraded;
        if (this._cat_progress_region_order.length !== sz) this._rebuild_cat_progress_region_order(sz);
        if (this._cat_progress_region_order.length !== sz) return degraded;
        var H = hud(), bv = so(this._board_view);
        if (!H || !H.CatProgressBar || typeof H.CatProgressBar.build_snapshot !== 'function') {
            warnOnce('MDHud.CatProgressBar.build_snapshot');
            return degraded;
        }
        return H.CatProgressBar.build_snapshot(this._cat_progress_region_order, this._collect_regions_with_cat(sz),
            function (reg) { return bv.get_region_color(reg); }, with_tints);
    };

    /** :7285-7297 — normal_top_ui 10 (compact) — không phải control; MDHud chưa có setup_compact thì bỏ qua. */
    P._setup_cat_progress_compact = function (sz, metrics) {
        if (this._cat_progress == null || this._board_view == null) return;
        if (this._cat_progress_region_order.length !== sz) this._rebuild_cat_progress_region_order(sz);
        if (this._cat_progress_region_order.length !== sz) return;
        var bv = so(this._board_view), tints = [];
        var alpha = slotConst('COLORED_SILHOUETTE_ALPHA', COLORED_SILHOUETTE_ALPHA);
        for (var i = 0; i < sz; i++) {
            var region_tint = col4(bv.get_region_color(this._cat_progress_region_order[i]));
            region_tint[3] = alpha;
            tints.push(region_tint);
        }
        call(this._cat_progress, 'setup_compact', sz, metrics.slot, metrics.pitch, metrics.padding, tints);
    };

    /** :7300-7309 */
    P._apply_cat_progress_compact = function (sz) {
        if (this._cat_progress == null || this._board_view == null) return;
        if (this._cat_progress_region_order.length !== sz) return;
        var with_cat = this._collect_regions_with_cat(sz), flags = [];
        for (var i = 0; i < sz; i++) flags.push(HAS.call(with_cat, this._cat_progress_region_order[i]));
        call(this._cat_progress, 'update_compact', flags);
    };

    /** :7318-7334 — vùng xếp theo sắc độ (hue) màu đang hiện, xoay vòng từ một vị trí ngẫu nhiên. */
    P._rebuild_cat_progress_region_order = function (sz) {
        this._cat_progress_region_order = [];
        if (this._board_view == null || sz <= 0) return;
        var bv = so(this._board_view), idx = [], hues = [], i;
        for (i = 0; i < sz; i++) {
            idx.push(i);
            hues.push(hueOf(bv.get_region_color(i)));
        }
        idx.sort(function (left, right) { return hues[left] - hues[right]; });
        var rotate_start = this._cat_progress_rotate_override >= 0 ? this._cat_progress_rotate_override % sz
            : Math.floor(_rand() * 4294967296) % sz;                  // randi() % sz
        this._cat_progress_rotate_start = rotate_start;
        for (i = 0; i < sz; i++) this._cat_progress_region_order.push(idx[(i + rotate_start) % sz]);
    };

    /** :7337-7350 — {id vùng: true} các vùng đã có mèo. */
    P._collect_regions_with_cat = function (sz) {
        var out = {}, regions = dget(this._puzzle, 'regions', []);
        if (regions.length < sz) return out;
        var bv = so(this._board_view);
        for (var r = 0; r < sz; r++) {
            var row = regions[r];
            if (row.length < sz) continue;
            for (var c = 0; c < sz; c++) if (bv.get_cell_state(r, c) === CAT) out[row[c] | 0] = true;
        }
        return out;
    };

    // ================================================================== trang phục mèo (:7373-7475)
    /** :7373-7379 — dc_costume 0 (control): luôn trang phục mặc định 1. */
    P.in_game_costume_id = function () {
        if (!MDAB.dc_costume.has_costume()) return CostumeCatalog.DEFAULT_COSTUME_ID;
        var snapshot = dget(this._level_config, LEVEL_CONFIG_COSTUME_ID_KEY, 0) | 0;
        if (CostumeCatalog.is_valid(snapshot)) return snapshot;
        return this._entry_costume_id();
    };

    /** :7387-7390 */
    P._entry_costume_id = function () {
        if (!MDAB.dc_costume.has_costume()) return CostumeCatalog.DEFAULT_COSTUME_ID;
        // ProfileService.get_costume_id (profile/profile_service.gd:536) -> MDProfile (chỉ nhóm dc_costume != 0)
        if (typeof MDProfile !== 'undefined' && typeof MDProfile.get_costume_id === 'function') return MDProfile.get_costume_id() | 0;
        warnOnce('MDProfile.get_costume_id');
        return CostumeCatalog.DEFAULT_COSTUME_ID;
    };

    /** :7399-7403 */
    P._apply_in_game_costume = function () {
        var costume_id = this._entry_costume_id();
        this._level_config[LEVEL_CONFIG_COSTUME_ID_KEY] = costume_id;
        if (this._board_view != null) so(this._board_view).set_cat_costume(costume_id);
    };

    /**
     * :7417-7439 — icon mèo mục tiêu. AB dc_costume: chỉ nhánh control (0: has_costume false -> icon mặt mèo, ẩn
     * spine trang phục); nhánh trang phục (đổi skeleton_data_res + CostumeSkin.apply :7427-7439) không port.
     */
    P._apply_target_costume_icon = function () {
        if (this._target_costume_cat == null) return;
        var use_costume = MDAB.dc_costume.has_costume();
        if (this._target_cat_face_icon != null) this._target_cat_face_icon.setVisibleG(!use_costume);
        this._target_costume_cat.setVisibleG(use_costume);
        if (!use_costume) return;
        this._layout_target_costume_cat();
        warnOnce('_apply_target_costume_icon: nhánh dc_costume != 0 (CostumeSkin.apply) chưa port');
    };

    /** :7450-7462 — spine trang phục đặt giữa icon mặt mèo, chân ở 0,88 chiều cao, scale theo bề ngang icon. */
    P._layout_target_costume_cat = function () {
        if (this._target_cat_face_icon == null) return;
        var icon = nodeOf(this._target_cat_face_icon), icon_size = sizeOf(icon);
        if (icon_size[0] <= 0.0 || icon_size[1] <= 0.0) return;
        var pos = v2(icon.getProp('position'));
        var icon_center = [pos[0] + icon_size[0] * 0.5, pos[1] + icon_size[1] * 0.5];
        var cat = nodeOf(this._target_costume_cat);
        cat.setProp('position', [icon_center[0], pos[1] + icon_size[1] * slotConst('COSTUME_CAT_ORIGIN_Y_RATIO', COSTUME_CAT_ORIGIN_Y_RATIO)]);
        var spine_scale = icon_size[0] / slotConst('COSTUME_CAT_REF_BOX_PX', COSTUME_CAT_REF_BOX_PX) *
            slotConst('COSTUME_CAT_REF_SCALE', COSTUME_CAT_REF_SCALE);
        cat.setProp('scale', [spine_scale, spine_scale]);
    };

    /** :7466-7475 — đứng yên ở khung đầu clip idle. */
    P._freeze_target_costume_cat_idle = function () {
        var sp = nodeOf(this._target_costume_cat);
        var data = sp && sp.get_skeleton_data_res ? sp.get_skeleton_data_res() : null;
        if (data == null || data.find_animation('idle') == null) return;
        var state = sp.get_animation_state();
        if (state == null) return;
        state.set_animation('idle', false, 0);
        state.set_time_scale(0.0);
        sp.update_skeleton(0.0);
    };

    // ================================================================== hàng mèo / mạng (:7485-7582)
    /** :7485-7489 — game_page ghi đè (thêm _life_bar_mul). */
    P._life_bar_nodes = function () {
        var out = [];
        if (this._life_bar_progress != null) out.push(this._life_bar_progress);
        return out;
    };

    /** :7499-7530 — ghi offset gốc của thanh mạng (meta _cp_base_l / _cp_base_r); thanh mèo thường: để _layout_cat_progress_bar xếp. */
    P._apply_heart_bg_position_for_progress = function (cat_bar) {
        cat_bar = !!cat_bar;
        // is_force_pass_scroll_events() (:7500): chỉ đọc thuộc tính, không tác dụng — bỏ
        var adjacent_board = MDAB.normal_top_ui.is_cat_progress_adjacent_board();
        var defer_to_layout = cat_bar && !adjacent_board;
        var bars = this._life_bar_nodes();
        for (var i = 0; i < bars.length; i++) {
            var hb = nodeOf(bars[i]), meta = metaOf(hb);
            if (!HAS.call(meta, '_cp_base_l')) {
                meta._cp_base_l = offOf(hb, 'offset_left');
                meta._cp_base_r = offOf(hb, 'offset_right');
            }
            if (defer_to_layout) continue;
            var base_l = +meta._cp_base_l, base_r = +meta._cp_base_r;
            if (adjacent_board) {
                var row_w = this._cat_heart_row_width(), own_w = base_r - base_l;
                var left = -(row_w + own_w) * 0.5;
                hb.setProp('offset_left', left);
                hb.setProp('offset_right', left + own_w);
                continue;
            }
            hb.setProp('offset_left', base_l);
            hb.setProp('offset_right', base_r);
        }
    };

    /** :7534-7538 */
    P._cat_heart_row_width = function () {
        var row = this.node.find('Root/VBoxContainer/CatHeartRow');
        if (row == null || sizeOf(row)[0] <= 0.0) return 1080.0;
        return sizeOf(row)[0];
    };

    /** :7540-7568 — quầng sáng sau Target: ẩn khi có thanh mèo, không thì ôm theo Target. */
    P._align_glow_to_progress = function (cat_bar) {
        cat_bar = !!cat_bar;
        var glow_control = this.node.find('Root/VBoxContainer/CatHeartRow/Control');
        if (glow_control == null) return;
        glow_control.setVisibleG(!cat_bar);
        if (cat_bar) return;
        var glow_rect = glow_control.find('NinePatchRect');
        if (glow_rect == null) return;
        var ref = this._progress_target;
        if (ref == null) return;
        var PAD_L = -24.0, PAD_R = 33.0, PAD_T = -16.0, PAD_B = 16.0;
        var l = offOf(ref, 'offset_left'), rr = offOf(ref, 'offset_right'), t = offOf(ref, 'offset_top'), b = offOf(ref, 'offset_bottom');
        glow_rect.setProp('offset_left', l + PAD_L);
        glow_rect.setProp('offset_right', rr + PAD_R);
        glow_rect.setProp('offset_top', t + PAD_T);
        glow_rect.setProp('offset_bottom', b + PAD_B);
        var sprite = glow_control.find('Sprite2D');
        if (sprite != null) {
            sprite.setProp('position:x', (l + rr) * 0.5);
            sprite.setProp('position:y', (t + b) * 0.5);
        }
    };

    /** :7572-7581 */
    P._layout_for_progress_bar = function () {
        var timer_bg = this.node.find('Root/VBoxContainer/CatHeartRow/TimeContainer');
        if (timer_bg != null) return;
        var heart_bg = this.node.find('Root/VBoxContainer/CatHeartRow/HeartBg');
        if (heart_bg == null) return;
        heart_bg.setProp('offset_left', -475.0);
        heart_bg.setProp('offset_right', -225.0);
    };

    /**
     * :7585-7593 — gỡ mọi handler ad_rewarded / ad_closed có get_object() == self. MDAds không liệt kê được kết nối ->
     * gỡ (1) lambda đã ghi sổ _self_ad_cbs (phần 1 _md_self_ad_connect), (2) Callable(self, hàm) của _mdBind (gốc gỡ cả
     * _on_game_barrage_ad_closed nối ở :143 — barrage tắt ở control nên không đổi gì), (3) lambda giữ ở biến thành viên
     * (game_page.gd:2625 _entry_anim_ad_closed_cb / :2817 _late_ad_closed_cb gọi hàm của self -> get_object() == self).
     */
    P._disconnect_self_reward_callbacks = function () {
        var sigs = ['ad_rewarded', 'ad_closed'], A = typeof MDAds !== 'undefined' ? MDAds : null, i, j, k;
        for (i = 0; i < sigs.length; i++) {
            var sig = sigs[i], list = this._self_ad_cbs || [];
            for (j = list.length - 1; j >= 0; j--) {
                if (list[j].sig !== sig) continue;
                if (A) A.off(sig, list[j].fn);
                list.splice(j, 1);
            }
            if (!A || typeof A.has !== 'function') continue;
            var bound = this._mdBound || {};
            for (k in bound) if (HAS.call(bound, k) && A.has(sig, bound[k])) A.off(sig, bound[k]);
            for (k in this) if (HAS.call(this, k) && typeof this[k] === 'function' && A.has(sig, this[k])) A.off(sig, this[k]);
        }
    };

    // ================================================================== tên màu trong chữ gợi ý (:7601-7796)
    /** :7601-7622 — tên 12 màu theo bảng (chỉ dùng khi region_color = 0). */
    P._resolve_region_color_names = function () {
        var RC = MDAB.region_color, keys;
        if (RC.is_new_cell_only_palette()) {
            keys = ['COLOR_OLIVE_YELLOW', 'COLOR_ROSE', 'COLOR_PURPLE', 'COLOR_MAGENTA', 'COLOR_ORANGE', 'COLOR_YELLOW',
                'COLOR_DARK_BLUE', 'COLOR_LIGHT_BLUE', 'COLOR_SKY_BLUE', 'COLOR_DARK_GREEN', 'COLOR_GREEN', 'COLOR_BROWN'];
        } else if (RC.is_palette_v5()) {
            keys = ['COLOR_BROWN', 'COLOR_SALMON', 'COLOR_ROSE', 'COLOR_LAVENDER', 'COLOR_PURPLE', 'COLOR_GREEN',
                'COLOR_DARK_BLUE', 'COLOR_YELLOW', 'COLOR_PINK', 'COLOR_TEAL', 'COLOR_ORANGE', 'COLOR_SKY_BLUE'];
        } else if (RC.is_palette_v6()) {
            keys = ['COLOR_TAN', 'COLOR_RED', 'COLOR_INDIGO', 'COLOR_VIOLET', 'COLOR_ORANGE', 'COLOR_GREEN', 'COLOR_AQUA',
                'COLOR_DARK_BLUE', 'COLOR_PINK', 'COLOR_LILAC', 'COLOR_LIME', 'COLOR_GOLD'];
        } else {
            keys = ['COLOR_PINK', 'COLOR_ROSE', 'COLOR_PURPLE', 'COLOR_MAGENTA', 'COLOR_ORANGE', 'COLOR_YELLOW',
                'COLOR_DARK_BLUE', 'COLOR_LIGHT_BLUE', 'COLOR_SKY_BLUE', 'COLOR_TEAL', 'COLOR_GREEN', 'COLOR_BROWN'];
        }
        var out = [];
        for (var i = 0; i < keys.length; i++) out.push(tr(keys[i]));
        return out;
    };

    /** :7626-7647 */
    P._resolve_region_color_hex_codes = function () {
        var RC = MDAB.region_color;
        if (RC.is_new_cell_only_palette()) {
            return ['#A3A306', '#E45F8A', '#8D7AEB', '#DB84CA', '#FF8E3D', '#DBAB31', '#4B7FC0', '#7AA9D9', '#0AAECF',
                '#0DA875', '#71BB63', '#C7834F'];
        }
        if (RC.is_palette_v5()) {
            return ['#B36E3C', '#EA825C', '#C75C83', '#838AB8', '#B070DD', '#7CC057', '#6584B3', '#CFA326', '#E377CA',
                '#39A7A3', '#DE7E34', '#66ACD5'];
        }
        if (RC.is_palette_v6()) {
            return ['#BA925B', '#CA6666', '#686DBF', '#9684EC', '#CA7849', '#4ABA34', '#63B9BB', '#308DBC', '#DC5599',
                '#DF96D3', '#7EDF88', '#D0B038'];
        }
        return ['#D980A4', '#BC537C', '#8465D6', '#F970DE', '#FFAA6E', '#DDA916', '#49658F', '#83AAD2', '#3497CB',
            '#289692', '#78AB5A', '#AC6F48'];
    };

    /**
     * :7653-7669 — "[color=#rrggbb]Tên màu[/color]" của vùng. region_color 2 (control): hex = màu vùng đang hiện
     * darkened(0.28), tên = màu gần nhất trong bảng known (:7674-7759) — tính bằng MDHint.colorBB (cùng phép f32).
     * AB region_color: bảng known thêm của v13 / v14 (:7730-7747) — chỉ nhánh control (2). _nearest_color_name chỉ
     * hàm này gọi -> nằm trong MDHint.colorBB.
     */
    P._color_name_bbcode = function (region_idx) {
        var bv = so(this._board_view), RC = MDAB.region_color;
        var cell_color = col4(bv.get_region_color(region_idx));
        if (RC.value() === RC.VALUE_CONTROL) {
            var ci = bv.get_region_color_index(region_idx);
            var names = this._resolve_region_color_names();
            var name = ci < names.length ? names[ci] : tr('HINT_SOME_COLOR');
            var hex_codes = this._resolve_region_color_hex_codes();
            var hex = ci < hex_codes.length ? hex_codes[ci] : '#ffffff';
            return fmt('[color=%s]%s[/color]', [hex, name]);
        }
        var pal = {};
        pal[region_idx] = '#' + hex2(Math.round(cell_color[0] * 255)) + hex2(Math.round(cell_color[1] * 255)) +
            hex2(Math.round(cell_color[2] * 255));
        return MDHint.colorBB(region_idx, { palette: pal });
    };

    /** :7762-7796 — chữ mô tả gợi ý theo chiến lược (tên màu / số hàng cột). */
    P._enrich_hint_description = function (hint) {
        var strategy = dget(hint, 'strategy', ''), reg = dget(hint, 'region', -1), col_bb;
        if (strategy === 'R2') {
            var mode = dget(hint, 'mode', '');
            col_bb = reg >= 0 ? this._color_name_bbcode(reg) : tr('HINT_SOME_COLOR');
            if (mode === 'r2a_row') hint.description = fmt(tr('HINT_R2A_ROW'), [col_bb, dget(hint, 'row', 0) + 1]);
            else if (mode === 'r2a_col') hint.description = fmt(tr('HINT_R2A_COL'), [col_bb, dget(hint, 'col', 0) + 1]);
            else if (mode === 'r2b_row') hint.description = fmt(tr('HINT_R2B_ROW'), [dget(hint, 'row', 0) + 1, col_bb]);
            else if (mode === 'r2b_col') hint.description = fmt(tr('HINT_R2B_COL'), [dget(hint, 'col', 0) + 1, col_bb]);
        } else if (strategy === 'R1_mark') {
            if (String(dget(hint, 'description', '')) === '') hint.description = tr('HINT_R1_MARK');
        } else if (strategy === 'R1' || strategy === '') {
            var unit_type = dget(hint, 'unit_type', ''), unit_idx = dget(hint, 'unit_index', 0);
            if (unit_type === 'full_line') hint.description = fmt(tr('HINT_FULL_LINE'), [this._color_name_bbcode(unit_idx)]);
            else if (unit_type === 'region') hint.description = fmt(tr('HINT_REGION_ONLY'), [this._color_name_bbcode(unit_idx)]);
        } else if (strategy === 'R4_chain' || strategy === 'R5_chain') {
            var chain = dget(hint, 'chain', {});
            if (isEmptyDict(chain)) return;
            if (dget(chain, 'steps', []).length > 0) hint.description = tr('HINT_CHAIN_DESC');
        }
    };

    // _add_chain_marker (:7800-7833): không ai gọi — bỏ.

    // ================================================================== chi tiết chuỗi gợi ý (:7837-7920)
    /** :7837-7854 — nút Detail của HintOverlay (game_page.gd:440 nối hint_detail_requested). */
    P._on_chain_detail_requested = function () {
        var chain = dget(this._hint_data, 'chain', {});
        if (isEmptyDict(chain)) return;
        // Tracker.track_btn_click(HINT_DETAIL) (:7841): Tracker: bỏ
        statInc('hint_detail_used');
        var contra_type = dget(chain, 'contra_type', ''), contra_idx = dget(chain, 'contra_index', 0), contra_bb;
        if (contra_type === 'row') contra_bb = fmt(tr('HINT_ROW'), [contra_idx + 1]);
        else if (contra_type === 'col') contra_bb = fmt(tr('HINT_COL'), [contra_idx + 1]);
        else if (contra_type === 'region') contra_bb = fmt(tr('HINT_REGION_UNIT'), [this._color_name_bbcode(contra_idx)]);
        else contra_bb = tr('HINT_SOME_UNIT');
        call(this._hint_overlay, 'update_desc', fmt(tr('HINT_CONTRA_UNIT'), [contra_bb]));
        call(this._hint_overlay, 'show_dismiss_btn');
        this._show_chain_detail(chain);
    };

    /** :7856-7920 — ô giả định "?", các bước, ô trống của đơn vị mâu thuẫn hiện lần lượt (0,05 s) trên lớp 12. */
    P._show_chain_detail = function (chain) {
        var self = this, bv = so(this._board_view);
        var sz = dget(this._level_config, 'size', 4), regs = this._puzzle.regions;
        var contra_cells = [], contra_type = dget(chain, 'contra_type', ''), contra_idx = dget(chain, 'contra_index', 0), r, c, i;
        if (contra_type === 'row') {
            for (c = 0; c < sz; c++) if (isBlank(bv.get_cell_state(contra_idx, c))) contra_cells.push(v2i(contra_idx, c));
        } else if (contra_type === 'col') {
            for (r = 0; r < sz; r++) if (isBlank(bv.get_cell_state(r, contra_idx))) contra_cells.push(v2i(r, contra_idx));
        } else if (contra_type === 'region') {
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) if (+regs[r][c] === +contra_idx && isBlank(bv.get_cell_state(r, c))) contra_cells.push(v2i(r, c));
            }
        }
        var all_steps = [];
        var hypo = cellOf(dget(this._hint_data, 'cell', null));
        if (hypo.x >= 0) all_steps.push({ cell: hypo, label: '?', color: hexColor('#ef4444') });
        var steps = dget(chain, 'steps', []);
        for (i = 0; i < steps.length; i++) all_steps.push({ cell: steps[i], label: String(i + 1), color: hexColor('#f59e0b') });
        for (i = 0; i < contra_cells.length; i++) all_steps.push({ cell: contra_cells[i], label: 'x', color: hexColor('#dc2626') });
        var all_chain_cells = [];
        for (i = 0; i < all_steps.length; i++) all_chain_cells.push(all_steps[i].cell);
        bv.set_hint_cells(all_chain_cells, hypo);
        var detail_layer = new MDLayout.Node({ n: 'ChainDetailLayer', t: 'CanvasLayer', p: { layer: 12 } }, { R: [] }, null);
        this.node.gAdd(detail_layer);
        this._chain_detail_layer = detail_layer;
        this._chain_detail_active = true;
        var bvn = real(this._board_view);
        var s = bvn.gsx, bpos = MDLayout.globalPos(bvn);
        var step_delay = 0.0;
        for (i = 0; i < all_steps.length; i++) {
            (function (cv, lbl, delay) {
                after(delay, function () {
                    if (!self._chain_detail_active || !alive(detail_layer) || !detail_layer.gParent) return;
                    var temp = so(self._spawn_temp_cell_in(detail_layer, cv, s, bpos));
                    if (!temp) return;
                    if (lbl === 'x') temp.play_r2_preview();
                    else temp.play_prompt_cat();
                });
            })(all_steps[i].cell, all_steps[i].label, step_delay);
            step_delay += 0.05;
        }
    };

    /** :7935-7937 */
    P._isolate_onefish_main_state = function () {
        return LevelKind.is_golden_fish(this._level_kind) && MDAB.normal_level.is_onefish_state_fix();
    };

    // _cmd_lives (:7941-7948): lệnh cheat — bỏ.

    // ================================================================== nút Hint (:7952-8192)
    /** :7952-8097 — tìm gợi ý theo thứ tự R1_mark / X sai / R1 / R2 / R3-R4 / chuỗi, trừ lượt, mở HintOverlay. */
    P._on_hint_btn_pressed = function () {
        if (this._entry_anim_playing || this._tool_btns_locked || this._hint_cooldown || this._mouse_tool_busy) return;
        MDAB.dye_at_hint_use();
        // Tracker.track_btn_click(Tracker.Btn.HINT) (:7956): Tracker: bỏ
        this._reset_idle_hint();
        if (this._draft_mode) return;
        if (this._is_complete || this._wrong_guess_pending) return;
        if (!this._is_free_kind(ToolKind.HINT) && gs('get_tool_count', ['hint'], 0) <= 0) {
            this._request_reward_for_tool(ToolKind.HINT);
            return;
        }
        statInc('hint_used');
        gs('inc_game_total_stat', [this._game_type(), 'hint_used_total']);    // rec_history đọc (level_ops.gd:90)
        var sz = dget(this._level_config, 'size', 4), bv = so(this._board_view), H = MDHint, r, c, i;
        var board = foldedBoard(bv), regs = this._puzzle.regions;
        var hint = H.findMarkHint(board, sz, regs, MDAB.hint_func.has_color_exclude());
        if (!hint.found) {
            // X đặt nhầm lên ô có mèo trong lời giải (:7980-7994)
            var sol = dget(this._puzzle, 'solution', []);
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    if (sol[r][c] && bv.get_cell_state(r, c) === MARK) {
                        hint = { found: true, strategy: '', cell: v2i(r, c), unit_cells: [v2i(r, c)],
                            description: tr('HINT_WRONG_MARK'), wrong_mark: true };
                        break;
                    }
                }
                if (hint.found) break;
            }
        }
        if (!hint.found) hint = H.findR1Hint(board, sz, regs);
        if (!hint.found) hint = H.findR2Hint(board, sz, regs);
        if (!hint.found) hint = H.findR3R4Hint(board, sz, regs, MDAB.hint_func.has_reverse_set_locking());
        if (!hint.found) hint = H.findChainHint(board, sz, regs);
        if (!hint.found) {
            if (dget(this._level_config, 'bank_sp', false)) this._on_locate_btn_pressed();
            return;
        }
        if (dget(hint, 'strategy', '') === 'R1_mark') {
            bv.set_hint_cells([], cellOf(dget(hint, 'cat_cell', null)));
        } else if (HAS.call(hint, 'cell')) {
            // đơn vị đã có mèo: mèo đó là tâm điểm (:8016-8022)
            var r1_focus = cellOf(dget(hint, 'cell', null)), ucs = dget(hint, 'unit_cells', []);
            for (i = 0; i < ucs.length; i++) {
                if (bv.get_cell_state(ucs[i].x, ucs[i].y) === CAT) { r1_focus = ucs[i]; break; }
            }
            bv.set_hint_cells([], r1_focus);
        } else {
            var hl = [], hcs = dget(hint, 'highlight_cells', []);
            for (i = 0; i < hcs.length; i++) hl.push(hcs[i]);
            bv.set_hint_cells(hl, v2i(-1, -1));
        }
        var consumed = this._consume_tool(ToolKind.HINT);
        MDSound.play('USE_HINT');
        gs('mark_current_level_dirty', []);
        if (consumed && !this._isolate_onefish_main_state()) {
            gs('mark_dda_tool_or_revive_used', []);
            gs('inc_today_tool_consumed', []);
        }
        var _chain = dget(hint, 'chain', {});
        if (!isEmptyDict(_chain) && dget(_chain, 'steps', []).length === 0) {
            // chuỗi độ sâu 0: giả định mâu thuẫn ngay với một đơn vị (:8036-8075)
            var _key = cellOf(dget(hint, 'cell', null)), _contra_cells = [];
            var _contra_type = dget(_chain, 'contra_type', ''), _contra_idx = dget(_chain, 'contra_index', 0);
            if (_contra_type === 'row') {
                for (c = 0; c < sz; c++) if (isBlank(bv.get_cell_state(_contra_idx, c))) _contra_cells.push(v2i(_contra_idx, c));
            } else if (_contra_type === 'col') {
                for (r = 0; r < sz; r++) if (isBlank(bv.get_cell_state(r, _contra_idx))) _contra_cells.push(v2i(r, _contra_idx));
            } else if (_contra_type === 'region') {
                for (r = 0; r < sz; r++) {
                    for (c = 0; c < sz; c++) {
                        if (+regs[r][c] === +_contra_idx && isBlank(bv.get_cell_state(r, c))) _contra_cells.push(v2i(r, c));
                    }
                }
            }
            var _all_cells = [];
            if (_key.x >= 0) {
                _all_cells.push(_key);
                bv.play_r2_preview_cell(_key.x, _key.y);
            }
            for (i = 0; i < _contra_cells.length; i++) if (!veq(_contra_cells[i], _key)) _all_cells.push(_contra_cells[i]);
            hint.contra_cells = _contra_cells;
            bv.set_hint_cells(_all_cells, _key);
            var _contra_name;
            if (_contra_type === 'row') _contra_name = fmt(tr('HINT_ROW'), [_contra_idx + 1]);
            else if (_contra_type === 'col') _contra_name = fmt(tr('HINT_COL'), [_contra_idx + 1]);
            else if (_contra_type === 'region') _contra_name = fmt(tr('HINT_REGION_UNIT'), [this._color_name_bbcode(_contra_idx)]);
            else _contra_name = tr('HINT_SOME_UNIT');
            hint.description = fmt(tr('HINT_CONTRA_FULL'), [_contra_name]);
            hint.unit_cells = _all_cells;
        }
        this._enrich_hint_description(hint);
        // ô đích đang là X trắng (không phải gợi ý đánh X): gợi ý thành "X đặt sai" (:8079-8091)
        var _hint_cell = cellOf(dget(hint, 'cell', null)), _hint_strategy = dget(hint, 'strategy', '');
        var _hint_cell_state = _hint_cell.x >= 0 ? bv.get_cell_state(_hint_cell.x, _hint_cell.y) : EMPTY;
        if (_hint_cell.x >= 0 && ['R1_mark', 'R2', 'R3', 'R4', 'R3b', 'R4b'].indexOf(_hint_strategy) < 0 && _hint_cell_state === MARK) {
            hint.description = tr('HINT_WRONG_MARK');
            hint.wrong_mark = true;
        }
        this._hint_data = hint;
        this._destroy_banner();
        call(this._hint_overlay, 'show_hint', hint);
        this._build_hint_highlights(hint);
    };

    /** :8101-8131 — áp R2: X các ô trống ngoài vùng trên hàng / cột (r2a) hoặc của vùng ngoài hàng / cột (r2b). */
    P._apply_r2_hint = function () {
        var sz = dget(this._level_config, 'size', 4), regs = this._puzzle.regions, bv = so(this._board_view);
        var reg = dget(this._hint_data, 'region', -1), row = dget(this._hint_data, 'row', -1), col = dget(this._hint_data, 'col', -1);
        var mode = dget(this._hint_data, 'mode', ''), r, c;
        if (mode === 'r2a_row') {
            for (c = 0; c < sz; c++) {
                if (+regs[row][c] !== +reg && isBlank(bv.get_cell_state(row, c))) {
                    this._mark_step_dirty();
                    bv.set_cell_state(row, c, MARK, true, true, SRC.HINT);
                }
            }
        } else if (mode === 'r2a_col') {
            for (r = 0; r < sz; r++) {
                if (+regs[r][col] !== +reg && isBlank(bv.get_cell_state(r, col))) {
                    this._mark_step_dirty();
                    bv.set_cell_state(r, col, MARK, true, true, SRC.HINT);
                }
            }
        } else if (mode === 'r2b_row') {
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    if (+regs[r][c] === +reg && r !== row && isBlank(bv.get_cell_state(r, c))) {
                        this._mark_step_dirty();
                        bv.set_cell_state(r, c, MARK, true, true, SRC.HINT);
                    }
                }
            }
        } else if (mode === 'r2b_col') {
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    if (+regs[r][c] === +reg && c !== col && isBlank(bv.get_cell_state(r, c))) {
                        this._mark_step_dirty();
                        bv.set_cell_state(r, c, MARK, true, true, SRC.HINT);
                    }
                }
            }
        }
        this._validate_board();
        this._update_remaining();
    };

    /** :8135-8192 — nút Apply của HintOverlay. */
    P._on_hint_applied = function () {
        // Tracker.track_btn_click(HINT_APPLY) (:8136): Tracker: bỏ
        statInc('hint_apply_used');
        var strategy = dget(this._hint_data, 'strategy', 'R1'), bv = so(this._board_view), self = this, cell, i;
        if (strategy === 'R1_mark') {
            var ucs = dget(this._hint_data, 'unit_cells', []);
            for (i = 0; i < ucs.length; i++) {
                cell = ucs[i];
                if (isBlank(bv.get_cell_state(cell.x, cell.y))) {
                    this._mark_step_dirty();
                    bv.set_cell_state(cell.x, cell.y, MARK, true, true, SRC.HINT);
                }
            }
            this._validate_board();
            this._update_remaining();
        } else if (strategy === 'R3' || strategy === 'R4') {
            this._apply_r3_r4_hint();
        } else if (strategy === 'R3b' || strategy === 'R4b') {
            this._apply_r3_r4b_hint();
        } else if (strategy === 'R2') {
            this._apply_r2_hint();
        } else if (strategy === 'R4_chain' || strategy === 'R5_chain') {
            cell = cellOf(dget(this._hint_data, 'cell', null));
            if (cell.x >= 0) {
                this._mark_step_dirty();
                bv.set_cell_state(cell.x, cell.y, MARK, true, true, SRC.HINT);
                this._validate_board();
                this._update_remaining();
            }
        } else {
            cell = cellOf(dget(this._hint_data, 'cell', null));
            if (cell.x >= 0) {
                if (dget(this._hint_data, 'wrong_mark', false)) {
                    this._mark_step_dirty();
                    bv.set_cell_state(cell.x, cell.y, EMPTY, true, true, SRC.HINT);
                    vibAt(VPOS_HINT_CLEAR, VLevel.LEVEL2);
                } else {
                    this._mark_step_dirty();
                    bv.set_cell_state(cell.x, cell.y, CAT, true, true, SRC.HINT, this._score_model.combo + 1, '', false,
                        this._found_cat_spine_anim(SRC.HINT));
                    this._record_correct_cat(this._decide_like_hand_for_correct_cat(likeTriggerHintR1()));
                }
                this._update_remaining();
                this._validate_board();
            }
        }
        this._clear_step_dirty();
        this._count_board_step('hint_apply');
        this._close_chain_detail();
        this._clear_hint_highlights();
        bv.clear_hint_cells();
        var _cd = 0.5;
        if (strategy === 'R1' || strategy === '') {
            if (!dget(this._hint_data, 'wrong_mark', false)) _cd = 0.8;
        }
        this._hint_data = {};
        this._hint_cooldown = true;
        after(_cd, function () { self._hint_cooldown = false; });
        if (!this._is_complete && !this._wrong_guess_pending) this._show_banner_if_eligible(this._banner_ad_position());
    };

    // ================================================================== mã câu đố / độ khó / đếm X (:8196-8256)
    /** :8196-8216 — "size_nguồn_chiếnlược_idx_biếnđổi". */
    P._build_qid = function () {
        var lc = this._level_config;
        var sz = dget(lc, 'size', 0), src = dget(lc, 'bank_source', 'regular'), rank = dget(lc, 'rank', 0), tier = dget(lc, 'bank_tier', '');
        var strategy;
        if (rank === 4 && tier === 'H') strategy = 5;
        else if (rank === 5 && tier === 'H') strategy = 7;
        else if (rank === 5) strategy = 6;
        else if (rank >= 1) strategy = rank;
        else strategy = 0;
        var idx = dget(lc, 'bank_idx', 0), t = dget(lc, 'bank_transform', 0);
        return (sz | 0) + '_' + String(src) + '_' + (strategy | 0) + '_' + (idx | 0) + '_' + (t | 0);
    };

    /**
     * :8228-8232 — 2 siêu khó / 1 khó / 0 thường. AB normal_level: chỉ nhánh control (11709): NL11709 dùng
     * is_super_hard_level của lớp cơ sở = false (level_selection_strategy.gd:68-69); MDSelect có isSuperHardLevel thì dùng.
     */
    P._get_diffi = function () {
        var lv = curLevel();
        if (typeof MDSelect === 'undefined') return 0;
        if (typeof MDSelect.isSuperHardLevel === 'function' && MDSelect.isSuperHardLevel(lv)) return 2;
        return MDSelect.isHardLevel(lv) ? 1 : 0;
    };

    /** :8234-8244 — X đúng (ô không có mèo trong lời giải). */
    P._count_correct_crosses = function () {
        var sol = dget(this._puzzle, 'solution', []);
        if (!sol.length) return 0;
        var sz = dget(this._level_config, 'size', 0), bv = so(this._board_view), n = 0;
        for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) if (isCross(bv.get_cell_state(r, c)) && !sol[r][c]) n += 1;
        return n;
    };

    /** :8246-8256 — X đặt lên ô có mèo. */
    P._count_false_crosses = function () {
        var sol = dget(this._puzzle, 'solution', []);
        if (!sol.length) return 0;
        var sz = dget(this._level_config, 'size', 0), bv = so(this._board_view), n = 0;
        for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) if (isCross(bv.get_cell_state(r, c)) && sol[r][c]) n += 1;
        return n;
    };

    // ================================================================== bảng chiến lược (debug, :8264-8480)
    // StrategyBtn ẩn ở bản phát hành (game_page.gd:1378) -> bảng không bao giờ mở; _RANK_STRATEGY_INFO, _tr_zh,
    // _on_strategy_close, _populate_strategy_vbox, _make_strategy_row bỏ. Giữ 2 hàm được gọi / nối từ .tscn.
    /** :8287-8359 — game_page.gd:440 gọi trong _ready: không dựng (_strategy_overlay giữ null). */
    P._build_strategy_overlay = function () {};
    /** :8361-8367 — StrategyBtn.pressed (game_page.tscn). */
    P._on_strategy_btn_pressed = function () { if (this._strategy_overlay == null) return; };

    // get_solution_cat_positions (:8488-8506): chỉ DebugApiServerManager gọi — bỏ.

    // ------------------------------------------------------------------ hằng / lớp tĩnh lên module (không đè phần 1)
    function put(k, v) { if (M[k] === undefined) M[k] = v; }
    put('ToolLayout', ToolLayout);
    put('_DRAFT_ON_BT_INSET', _DRAFT_ON_BT_INSET);
    put('AUTO_MARK_DIAG_INTERVAL_SEC', AUTO_MARK_DIAG_INTERVAL_SEC);
    put('AUTO_MARK_TO_CAT_GAP_SEC', AUTO_MARK_TO_CAT_GAP_SEC);
    put('AUTO_CAT_STEP_SEC', AUTO_CAT_STEP_SEC);
    put('_FOUND_BLINK_SOURCES', _FOUND_BLINK_SOURCES);
    put('_FULL_MARK_AFTER_CONFLICT_SEC', _FULL_MARK_AFTER_CONFLICT_SEC);
    put('_FULL_MARK_WAVE_DELAY', _FULL_MARK_WAVE_DELAY);
    put('_FULL_MARK_WAVE_STEP', _FULL_MARK_WAVE_STEP);
    put('_UNIT_CLEAR_WAVE_DELAY', _UNIT_CLEAR_WAVE_DELAY);
    put('_UNIT_CLEAR_WAVE_STEP', _UNIT_CLEAR_WAVE_STEP);
    put('_OPERABLE_DELTA_CAP_SEC', _OPERABLE_DELTA_CAP_SEC);
    put('AUTO_CROSS_SCORE_GAIN', AUTO_CROSS_SCORE_GAIN);
    put('AUTO_CROSS_BANNER_BONUS', AUTO_CROSS_BANNER_BONUS);
    put('AUTO_CROSS_BONUS_ROLL_SEC', AUTO_CROSS_BONUS_ROLL_SEC);
    put('AUTO_CROSS_DIAG_INTERVAL_SEC', AUTO_CROSS_DIAG_INTERVAL_SEC);
    put('_FUNCTION_AREA_MIN_H_ADJACENT', _FUNCTION_AREA_MIN_H_ADJACENT);
    put('CAT_PROGRESS_GROUP_GAP', CAT_PROGRESS_GROUP_GAP);
    put('LEVEL_CONFIG_COSTUME_ID_KEY', LEVEL_CONFIG_COSTUME_ID_KEY);
    put('QueendokuCore', QueendokuCore);
    put('FullMarkDetector', FullMarkDetector);
    put('FullMarkTracker', FullMarkTracker);
    put('LastCatJudge', LastCatJudge);
    put('CatToastJudge', CatToastJudge);
    put('CatToastTracker', CatToastTracker);
    /** Bản của phần 2 (luôn là bản ở file này) + chỗ tiêm thời gian / ngẫu nhiên cho test. */
    M.P2 = {
        QueendokuCore: QueendokuCore, FullMarkDetector: FullMarkDetector, FullMarkTracker: FullMarkTracker,
        LastCatJudge: LastCatJudge, CatToastJudge: CatToastJudge, CatToastTracker: CatToastTracker,
        CostumeCatalog: CostumeCatalog, LevelKind: LevelKind, ChangeSource: SRC, ToolKind: ToolKind,
        hueOf: hueOf,
        /** Time.get_ticks_msec: fn() -> ms (null = Date.now). */
        setNow: function (fn) { _now = fn || function () { return Date.now(); }; },
        /** randi / RandomNumberGenerator: fn() -> [0, 1) (null = Math.random). */
        setRandom: function (fn) { _rand = fn || Math.random; }
    };
})(MDBaseGamePage.Page.prototype);
