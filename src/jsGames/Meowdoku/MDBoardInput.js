// FILE: src/jsGames/Meowdoku/MDBoardInput.js
/**
 * MDBoardInput — lớp nhận cử chỉ trên bàn của Meowdoku gốc (logic thuần, không đụng node / localStorage):
 *   - CellState (scripts/module/gameplay/model/cell_state.gd:34-64) + is_blank / is_draft / is_cross / name_of.
 *   - CellAction (scripts/module/game/input/cell_action.gd), BoardStrokeContext (board_stroke_context.gd),
 *     BoardInputScheme + 6 thao tác normal / draft (board_input_scheme.gd, operations/*.gd).
 *   - BoardGestureRecognizer (board_gesture_recognizer.gd): chạm / chạm đúp trong 0,35 s / vuốt nội suy.
 *   - SwipeGuardRecognizer (swipe_guard_recognizer.gd) + SwipeAxisGuard (scripts/module/gameplay/core/swipe_axis_guard.gd)
 *     + SwipeVelocityGate (swipe_velocity_gate.gd): khoá trục sau 4 ô thẳng hàng, nhả khi lệch > 40 px.
 * Trang gốc dùng: _gesture_recognizer = SwipeGuardRecognizer.new(_board_view) (base_game_page.gd:4687), active_scheme =
 * BoardInputScheme.create_normal(...) (:4680, :4688); _input của trang (base_game_page.gd:4455-4590) gọi on_drag_start /
 * on_drag_over / finish_drag với toạ độ cục bộ của BoardView.
 *
 * Kiểu dữ liệu (giữ khoá như gốc):
 *   Vector2 (vị trí chạm cục bộ) = [x, y];  Vector2i = {x, y}. Chú ý quy ước gốc: pointer_to_cell / SwipeAxisGuard trả
 *   Vector2i(col, row) = {x: col, y: row}; còn _last_tap_cell / stroke.start_cell / last_cell / CellAction dùng (row, col).
 *   CellAction = {kind, row, col, state, before, play_anim, show_cat_visual, record, vibrate, source} (cell_action.gd:18-27).
 *   board = đối tượng script BoardView (MDBoardView): get_cell_state(r, c), is_cat_visual_revealed(r, c),
 *   pointer_to_cell(x, y), get_puzzle_size(), get_grid_slot(), get_grid_padding(), get_regions(),
 *   update_swipe_protection_zone(dict).
 * Hẹn giờ (get_tree().create_timer): MDBoardInput.setAfter(fn(sec, cb) -> {cancel()}) — mặc định MDUI.after.
 * A/B nhóm control đóng băng: swipe_protect = 1 HOTZONE_40, doubletap_protect = 0 (cửa sổ 0,35 s, không promote /
 * autofix / khoá), draft_mode = 0 (bộ draft vẫn tạo như trang gốc nhưng không bao giờ bật).
 */
var MDBoardInput = (function () {
    // ------------------------------------------------------------------ CellState (cell_state.gd:34)
    var CellState = { EMPTY: 0, CAT: 1, MARK: 2, ERROR: 3, DRAFT_CROSS: 4, DRAFT_CAT: 5, LOCKED_MARK: 6 };
    var EMPTY = 0, CAT = 1, MARK = 2, ERROR = 3, DRAFT_CROSS = 4, DRAFT_CAT = 5, LOCKED_MARK = 6;
    /** cell_state.gd:38-39 */
    CellState.is_blank = function (s) { return s === EMPTY || s === DRAFT_CROSS || s === DRAFT_CAT; };
    /** cell_state.gd:43-44 */
    CellState.is_draft = function (s) { return s === DRAFT_CROSS || s === DRAFT_CAT; };
    /** cell_state.gd:49-50 */
    CellState.is_cross = function (s) { return s === MARK || s === ERROR || s === LOCKED_MARK; };
    /** cell_state.gd:55-64 */
    CellState.name_of = function (s) {
        switch (s) {
            case EMPTY: return 'empty';
            case CAT: return 'cat';
            case MARK: return 'mark';
            case ERROR: return 'error';
            case DRAFT_CROSS: return 'draft_cross';
            case DRAFT_CAT: return 'draft_cat';
            case LOCKED_MARK: return 'locked_mark';
        }
        return 'unknown(' + s + ')';
    };

    // VibrateManager.Level (scripts/module/common/vibrate_manager.gd:29-38): số thứ tự enum
    var VibrateLevel = { LEVEL1: 0, LEVEL2: 1, LEVEL3: 2, LEVEL4: 3, LEVEL5: 4, LEVEL6: 5, LEVEL7: 6, LEVEL10: 7 };
    // BoardView.ChangeSource (board_view.gd:70) — chỉ cần USER_ACTION ở đây; bảng đầy đủ ở MDBoardView
    var SRC_USER_ACTION = 0;
    // BoardView.CELL_PX (board_view.gd:7)
    var CELL_PX = 100;

    // ------------------------------------------------------------------ tiện ích Vector2i / làm tròn kiểu Godot
    function v2i(x, y) { return { x: x, y: y }; }
    function eq(a, b) { return a.x === b.x && a.y === b.y; }
    /** int(float) của GDScript: cắt về 0 (không phải floor). */
    function trunc(x) { return x < 0 ? Math.ceil(x) : Math.floor(x); }
    /** roundi / round của Godot (Math::round = std::round): nửa xa 0. */
    function roundi(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }

    var _after = function (sec, fn) { return MDUI.after(sec, fn); };

    // ------------------------------------------------------------------ CellAction (cell_action.gd)
    var Kind = { SET_STATE: 0, DOUBLE_TAP: 1, SET_DRAFT: 2 };          // cell_action.gd:11-15
    function newAction() {
        // cell_action.gd:18-27 — giá trị mặc định
        return { kind: Kind.SET_STATE, row: -1, col: -1, state: EMPTY, before: EMPTY, play_anim: true,
            show_cat_visual: true, record: true, vibrate: -1, source: SRC_USER_ACTION };
    }
    var CellAction = {
        Kind: Kind,
        /** cell_action.gd:29-39 */
        set_cell: function (r, c, before_state, target, vib, do_record, src) {
            var a = newAction();
            a.kind = Kind.SET_STATE;
            a.row = r; a.col = c;
            a.before = before_state;
            a.state = target;
            a.vibrate = vib === undefined ? -1 : vib;
            a.record = do_record === undefined ? true : do_record;
            a.source = src === undefined ? SRC_USER_ACTION : src;
            return a;
        },
        /** cell_action.gd:42-47 */
        double_tap: function (r, c) {
            var a = newAction();
            a.kind = Kind.DOUBLE_TAP;
            a.row = r; a.col = c;
            return a;
        },
        /** cell_action.gd:50-56 */
        set_draft: function (r, c, mark) {
            var a = newAction();
            a.kind = Kind.SET_DRAFT;
            a.row = r; a.col = c;
            a.state = mark;
            return a;
        }
    };

    // ------------------------------------------------------------------ BoardStrokeContext (board_stroke_context.gd)
    function BoardStrokeContext() { this.reset(); }
    BoardStrokeContext.prototype = {
        /** board_stroke_context.gd:21-28 */
        reset: function () {
            this.start_cell = v2i(-1, -1);
            this.last_cell = v2i(-1, -1);
            this.target_state = 0;
            this.target_pending = false;
            this.had_move = false;
            this.changed = false;
            this.wants_double_tap_window = false;
        },
        /** board_stroke_context.gd:30-31 */
        is_active: function () { return !eq(this.start_cell, v2i(-1, -1)); }
    };

    // ------------------------------------------------------------------ thao tác (operations/*.gd)
    /** normal_tap_operation.gd:7-26 */
    function NormalTapOperation(board) { this.board = board; }
    NormalTapOperation.prototype.on_tap = function (r, c, stroke) {
        var out = [];
        var cur = this.board.get_cell_state(r, c);
        if (cur === CAT) {
            // chạm vào mèo: không đổi gì, nét vuốt sau đó (nếu có) xoá X (:15-18)
            stroke.target_pending = true;
            stroke.target_state = EMPTY;
            return out;
        }
        stroke.target_pending = false;
        stroke.target_state = CellState.is_blank(cur) ? MARK : EMPTY;
        if (CellState.is_blank(cur)) out.push(CellAction.set_cell(r, c, EMPTY, MARK, VibrateLevel.LEVEL2));
        else if (cur === MARK) out.push(CellAction.set_cell(r, c, MARK, EMPTY, VibrateLevel.LEVEL2));
        return out;
    };
    /** normal_double_tap_operation.gd:7-12 */
    function NormalDoubleTapOperation(board) { this.board = board; }
    NormalDoubleTapOperation.prototype.on_double_tap = function (r, c) {
        var out = [];
        if (this.board.get_cell_state(r, c) === CAT) return out;
        out.push(CellAction.double_tap(r, c));
        return out;
    };
    /** normal_swipe_operation.gd:7-22 */
    function NormalSwipeOperation(board) { this.board = board; }
    NormalSwipeOperation.prototype.on_paint = function (r, c, stroke, is_current) {
        var state = this.board.get_cell_state(r, c);
        if (state === CAT || state === ERROR) return null;
        if (stroke.target_pending) {
            stroke.target_state = CellState.is_blank(state) ? MARK : EMPTY;
            stroke.target_pending = false;
        }
        if (state === stroke.target_state) return null;
        var vib = is_current ? VibrateLevel.LEVEL2 : -1;
        return CellAction.set_cell(r, c, state, stroke.target_state, vib);
    };
    NormalSwipeOperation.prototype.on_end = function (stroke) {};      // base_swipe_operation.gd:15-16
    /** draft_tap_operation.gd:9-22 */
    function DraftTapOperation(board) { this.board = board; }
    DraftTapOperation.prototype.on_tap = function (r, c, stroke) {
        var out = [];
        var cur = this.board.get_cell_state(r, c);
        if (!CellState.is_blank(cur)) return out;
        stroke.target_pending = false;
        if (cur === EMPTY) {
            stroke.target_state = DRAFT_CROSS;
            out.push(CellAction.set_draft(r, c, DRAFT_CROSS));
        } else {
            stroke.target_state = EMPTY;
            out.push(CellAction.set_draft(r, c, EMPTY));
        }
        return out;
    };
    /** draft_double_tap_operation.gd:8-17 */
    function DraftDoubleTapOperation(board) { this.board = board; }
    DraftDoubleTapOperation.prototype.on_double_tap = function (r, c) {
        var out = [];
        var cur = this.board.get_cell_state(r, c);
        if (!CellState.is_blank(cur)) return out;
        if (cur === DRAFT_CAT) out.push(CellAction.set_draft(r, c, EMPTY));
        else out.push(CellAction.set_draft(r, c, DRAFT_CAT));
        return out;
    };
    /** draft_swipe_operation.gd:8-16 */
    function DraftSwipeOperation(board) { this.board = board; }
    DraftSwipeOperation.prototype.on_paint = function (r, c, stroke, _is_current) {
        var cur = this.board.get_cell_state(r, c);
        if (!CellState.is_blank(cur)) return null;
        if (cur === DRAFT_CAT) return null;
        if (cur === stroke.target_state) return null;
        return CellAction.set_draft(r, c, stroke.target_state);
    };
    DraftSwipeOperation.prototype.on_end = function (stroke) {};

    // ------------------------------------------------------------------ BoardInputScheme (board_input_scheme.gd)
    function BoardInputScheme(p_tap, p_double_tap, p_swipe) {
        this.tap_op = p_tap;
        this.double_tap_op = p_double_tap;
        this.swipe_op = p_swipe;
    }
    /** board_input_scheme.gd:19-24 */
    BoardInputScheme.create_normal = function (board) {
        return new BoardInputScheme(new NormalTapOperation(board), new NormalDoubleTapOperation(board),
            new NormalSwipeOperation(board));
    };
    /** board_input_scheme.gd:26-31 */
    BoardInputScheme.create_draft = function (board) {
        return new BoardInputScheme(new DraftTapOperation(board), new DraftDoubleTapOperation(board),
            new DraftSwipeOperation(board));
    };

    // ------------------------------------------------------------------ BoardGestureRecognizer
    var DEFAULT_DOUBLE_TAP_SEC = 0.35;          // board_gesture_recognizer.gd:11 (doubletap_protect = 0: LONG_SEC 0,35 s)

    function BoardGestureRecognizer(p_board) {
        this.board = p_board;                    // :55-56
        this.active_scheme = null;
        this._stroke = new BoardStrokeContext();
        this._last_tap_cell = v2i(-1, -1);
        this._double_tap_window_generation = 0;
        this._started_on_cat = false;
        // Callable của trang (base_game_page.gd:4690-4694); null = Callable() không hợp lệ
        this.window_sec_provider = null;         // fn(r, c) -> giây
        this.promote_to_double_tap_provider = null;   // fn(r, c) -> bool
        this.autofix_target_provider = null;     // fn(r, c, pos) -> {x: row, y: col} (x < 0 = không)
        this.last_double_tap_promoted = false;
        this._last_window_sec = DEFAULT_DOUBLE_TAP_SEC;
    }
    BoardGestureRecognizer.prototype = {
        /** board_gesture_recognizer.gd:62-105 — trả mảng CellAction. pos = [x, y] cục bộ của BoardView. */
        on_drag_start: function (pos, is_physical_press_on_cell) {
            if (is_physical_press_on_cell === undefined) is_physical_press_on_cell = true;
            var cell = this._resolve_cell(pos);
            var row = cell.y, col = cell.x;
            this._started_on_cat = is_physical_press_on_cell && cell.x >= 0 &&
                this.board.get_cell_state(row, col) === CAT && this.board.is_cat_visual_revealed(row, col);
            // _log_double_tap_interval (:70, :207-218): chỉ in log bản debug — bỏ
            this.last_double_tap_promoted = false;
            if (eq(this._last_tap_cell, v2i(row, col))) {
                this._last_tap_cell = v2i(-1, -1);
                this._stroke.reset();
                return this.active_scheme.double_tap_op.on_double_tap(row, col);
            }
            if (this.board.get_cell_state(row, col) !== CAT && this.promote_to_double_tap_provider &&
                this.promote_to_double_tap_provider(row, col)) {
                this._last_tap_cell = v2i(-1, -1);
                this._stroke.reset();
                this.last_double_tap_promoted = true;
                return this.active_scheme.double_tap_op.on_double_tap(row, col);
            }
            if (this.autofix_target_provider) {
                var fixed_cell = this.autofix_target_provider(row, col, pos);
                if (fixed_cell && fixed_cell.x >= 0) {
                    this._last_tap_cell = v2i(-1, -1);
                    this._stroke.reset();
                    this.last_double_tap_promoted = true;
                    return this.active_scheme.double_tap_op.on_double_tap(fixed_cell.x, fixed_cell.y);
                }
            }
            this._stroke.reset();
            this._stroke.start_cell = v2i(row, col);
            this._stroke.last_cell = v2i(row, col);
            var actions = this.active_scheme.tap_op.on_tap(row, col, this._stroke);
            if (actions.length) this._open_double_tap_window(row, col);
            return actions;
        },
        /** board_gesture_recognizer.gd:107-134 — vuốt: tô cả các ô nằm giữa hai lần chạm (nội suy roundi). */
        on_drag_over: function (pos) {
            var out = [];
            if (!this._stroke.is_active()) return out;
            var cell = this._resolve_cell(pos);
            if (cell.x < 0) return out;
            var r = cell.y, c = cell.x;
            if (eq(v2i(r, c), this._stroke.last_cell)) return out;
            var last = this._stroke.last_cell;
            var dr = r - last.x, dc = c - last.y;
            var steps = Math.max(Math.abs(dr), Math.abs(dc));
            for (var i = 1; i < steps; i++) {
                var ir = last.x + roundi(dr * i / steps);
                var ic = last.y + roundi(dc * i / steps);
                var mid = this.active_scheme.swipe_op.on_paint(ir, ic, this._stroke, false);
                if (mid !== null) out.push(mid);
            }
            this._stroke.last_cell = v2i(r, c);
            this._stroke.had_move = true;
            var cur = this.active_scheme.swipe_op.on_paint(r, c, this._stroke, true);
            if (cur !== null) out.push(cur);
            return out;
        },
        /** board_gesture_recognizer.gd:136-139 */
        on_drag_end: function () {
            this.active_scheme.swipe_op.on_end(this._stroke);
            this._stroke.reset();
            this._started_on_cat = false;
        },
        /**
         * board_gesture_recognizer.gd:145-154 — kết thúc nét, trả true nếu là "bấm vào mèo" (nhấn + nhả cùng ô mèo đã
         * hiện). release_pos = [x, y]; mặc định [-1, -1] như gốc.
         */
        finish_drag: function (release_pos) {
            if (!release_pos) release_pos = [-1, -1];
            var release_cell = this.board.pointer_to_cell(release_pos[0], release_pos[1]);
            var release_row_col = v2i(release_cell.y, release_cell.x);
            var start_cell = this._stroke.start_cell;
            var is_cat_click = this._stroke.is_active() && release_cell.x >= 0 && eq(start_cell, release_row_col) &&
                this._started_on_cat;
            this.on_drag_end();
            return is_cat_click;
        },
        /** board_gesture_recognizer.gd:158-168 */
        reset_for_scheme_switch: function () {
            this._double_tap_window_generation += 1;
            this._last_tap_cell = v2i(-1, -1);
            this._stroke.reset();
            this._started_on_cat = false;
            this.last_double_tap_promoted = false;
            // ABTestManager.doubletap_protect.reset_high_freq_state() (:166): không làm gì ở nhóm control (giá trị 0)
        },
        /** board_gesture_recognizer.gd:174-175 */
        _resolve_cell: function (pos) { return this.board.pointer_to_cell(pos[0], pos[1]); },
        /** board_gesture_recognizer.gd:182-183 */
        get_last_window_sec: function () { return this._last_window_sec; },
        /** board_gesture_recognizer.gd:187-203 — mở cửa sổ chạm đúp; hết giờ (thế hệ còn khớp) thì đóng. */
        _open_double_tap_window: function (r, c) {
            this._double_tap_window_generation += 1;
            var generation = this._double_tap_window_generation;
            this._last_tap_cell = v2i(r, c);
            var sec = DEFAULT_DOUBLE_TAP_SEC;
            if (this.window_sec_provider) sec = this.window_sec_provider(r, c);
            this._last_window_sec = sec;
            var self = this;
            _after(sec, function () {
                if (generation !== self._double_tap_window_generation) return;
                if (eq(self._last_tap_cell, v2i(r, c))) self._last_tap_cell = v2i(-1, -1);
            });
        },
        /** Kiểm thử / trang: ô đang chờ chạm lần hai {x: row, y: col} ((-1, -1) = không có). */
        get_last_tap_cell: function () { return v2i(this._last_tap_cell.x, this._last_tap_cell.y); },
        get_stroke: function () { return this._stroke; }
    };

    // ------------------------------------------------------------------ SwipeVelocityGate (swipe_velocity_gate.gd)
    // Chỉ dùng ở swipe_protect = 7 (DYNAMIC_INTENT); nhóm control không bao giờ bật — giữ cho đủ cấu trúc.
    function SwipeVelocityGate() { this._samples = []; this._window_ms = 100; this._threshold = 1.2; }
    SwipeVelocityGate.prototype = {
        configure: function (window_ms, threshold_px_per_ms) {          // :18-20
            this._window_ms = Math.max(1, window_ms);
            this._threshold = Math.max(0.0, threshold_px_per_ms);
        },
        reset: function () { this._samples = []; },                      // :23-24
        add_sample: function (px, py, t_ms) {                           // :27-30
            this._samples.push({ x: px, y: py, t: t_ms });
            while (this._samples.length > 1 && this._samples[0].t < t_ms - this._window_ms) this._samples.shift();
        },
        is_fast: function () {                                           // :33-44
            if (this._samples.length < 2) return true;
            var o = this._samples[0], n = this._samples[this._samples.length - 1];
            var dt = n.t - o.t;
            if (dt <= 0) return true;
            var dx = n.x - o.x, dy = n.y - o.y;
            return Math.sqrt(dx * dx + dy * dy) / dt >= this._threshold;
        }
    };

    // ------------------------------------------------------------------ SwipeAxisGuard (swipe_axis_guard.gd)
    var Axis = { NONE: 0, ROW: 1, COL: 2 };                              // :23
    var _TC_UNSET = -2, _TC_DEAD = -1;                                   // :82-83

    function SwipeAxisGuard() {
        this._n = 0; this._slot = 0; this._padding = 0; this._cell = 0;  // :26-29
        this._active = false; this._threshold = 4; this._tol_px = 0.0;  // :32-34
        this._next_cell_protection = false; this._next_cell_tol_px = 0.0;
        this._tc_enabled = false; this._tc_tol_px = 0.0; this._tc_can_paint = null; this._regions = [];
        this._axis = Axis.NONE; this._lock_value = -1;
        this._run_axis = Axis.NONE; this._run_value = -1; this._run_count = 0; this._run_min = 0; this._run_max = 0;
        this._last_cell = v2i(-1, -1);
        this._locked_last_axis_idx = -1;
        this._tc_region = _TC_UNSET;
        this._tc_seed_cell = v2i(-1, -1);
    }
    SwipeAxisGuard.prototype = {
        /** swipe_axis_guard.gd:92-114 — start_cell = Vector2i(col, row) của pointer_to_cell. */
        begin: function (puzzle_size, slot_px, padding, cell_px, start_cell) {
            this._n = puzzle_size;
            this._slot = slot_px;
            this._padding = padding;
            this._cell = cell_px;
            this._axis = Axis.NONE;
            this._lock_value = -1;
            this._run_axis = Axis.NONE;
            this._run_value = -1;
            this._last_cell = v2i(start_cell.x, start_cell.y);
            this._run_count = start_cell.x >= 0 ? 1 : 0;
            this._locked_last_axis_idx = -1;
            this._active = false;
            this._tc_enabled = false;
            this._tc_region = _TC_UNSET;
            this._tc_seed_cell = v2i(start_cell.x, start_cell.y);
            this._regions = [];
            this._tc_can_paint = null;
        },
        /** swipe_axis_guard.gd:122-128 */
        configure: function (active, threshold, tolerance_px, next_cell_protection, next_cell_tolerance_px) {
            if (next_cell_tolerance_px === undefined) next_cell_tolerance_px = -1.0;
            this._active = active;
            this._threshold = Math.max(2, threshold);
            this._tol_px = tolerance_px;
            this._next_cell_protection = !!next_cell_protection;
            this._next_cell_tol_px = next_cell_tolerance_px >= 0.0 ? next_cell_tolerance_px : tolerance_px;
        },
        /** swipe_axis_guard.gd:131-132 */
        set_active: function (active) { this._active = active; },
        /** swipe_axis_guard.gd:139-145 (chỉ swipe_protect 10 / 11) */
        configure_target_color: function (enabled, tol_px, can_paint, regions) {
            this._tc_enabled = enabled;
            this._tc_tol_px = Math.max(0.0, tol_px);
            this._tc_can_paint = can_paint;
            this._regions = regions;
            this._feed_target_color(this._tc_seed_cell);
        },
        /** swipe_axis_guard.gd:147-156 */
        end: function () {
            this._axis = Axis.NONE;
            this._lock_value = -1;
            this._run_axis = Axis.NONE;
            this._run_count = 0;
            this._last_cell = v2i(-1, -1);
            this._locked_last_axis_idx = -1;
            this._tc_region = _TC_UNSET;
            this._tc_seed_cell = v2i(-1, -1);
        },
        /** swipe_axis_guard.gd:168-180 — chỉ cho lớp vẽ debug; {} khi chưa khoá. */
        get_debug_lock: function () {
            if (this._axis === Axis.NONE) return {};
            var d = { axis: this._axis, value: this._lock_value, tol: this._tol_px };
            if (this._next_cell_protection) {
                d.next_cell_protection = true;
                d.last_axis_idx = this._locked_last_axis_idx;
                d.next_cell_tol = this._next_cell_tol_px;
            }
            if (this._tc_enabled) {
                d.target_color_protection = true;
                d.target_region = this._tc_region;
                d.target_tol = this._tc_tol_px;
            }
            return d;
        },
        /** swipe_axis_guard.gd:183-201 — trả Vector2i(col, row) (x < 0 = ngoài bàn). */
        process: function (px, py) {
            if (this._axis !== Axis.NONE) return this._process_locked(px, py);
            var nc = this._raw_cell(px, py);
            if (nc.x < 0) return nc;
            if (!eq(nc, this._last_cell)) {
                this._advance_run(nc);
                this._feed_target_color(nc);
                this._last_cell = nc;
                if (this._active && this._run_count >= this._threshold && this._run_axis !== Axis.NONE) {
                    this._axis = this._run_axis;
                    this._lock_value = this._run_value;
                    this._locked_last_axis_idx = this._axis === Axis.ROW ? nc.x : nc.y;
                }
            }
            return nc;
        },
        /** swipe_axis_guard.gd:204-211 — int() cắt về 0 như gốc (dải đệm trên / trái vẫn tính là ô 0). */
        _raw_cell: function (px, py) {
            if (this._n === 0) return v2i(-1, -1);
            var col = trunc((px - this._padding) / this._slot);
            var row = trunc((py - this._padding) / this._slot);
            if (row < 0 || row >= this._n || col < 0 || col >= this._n) return v2i(-1, -1);
            return v2i(col, row);
        },
        /** swipe_axis_guard.gd:216-252 */
        _advance_run: function (nc) {
            var last = this._last_cell;
            if (last.x < 0) {
                this._run_axis = Axis.NONE;
                this._run_value = -1;
                this._run_count = 1;
                return;
            }
            var same_row = nc.y === last.y && nc.x !== last.x;
            var same_col = nc.x === last.x && nc.y !== last.y;
            var step_axis = Axis.NONE, step_value = -1;
            if (same_row) { step_axis = Axis.ROW; step_value = nc.y; }
            else if (same_col) { step_axis = Axis.COL; step_value = nc.x; }
            if (step_axis === Axis.NONE) {
                this._run_axis = Axis.NONE;
                this._run_value = -1;
                this._run_count = 1;
                return;
            }
            var nc_idx = step_axis === Axis.ROW ? nc.x : nc.y;
            if (step_axis === this._run_axis && step_value === this._run_value) {
                this._run_min = Math.min(this._run_min, nc_idx);
                this._run_max = Math.max(this._run_max, nc_idx);
                this._run_count = this._run_max - this._run_min + 1;
            } else {
                this._run_axis = step_axis;
                this._run_value = step_value;
                var last_idx = step_axis === Axis.ROW ? last.x : last.y;
                this._run_min = Math.min(last_idx, nc_idx);
                this._run_max = Math.max(last_idx, nc_idx);
                this._run_count = this._run_max - this._run_min + 1;
            }
        },
        /** swipe_axis_guard.gd:254-276 */
        _process_locked: function (px, py) {
            if (!this._active) return this._release(px, py);
            var n1 = this._n - 1;
            if (this._axis === Axis.ROW) {
                if (this._should_release_on_overshoot(this._overshoot_1d(py, this._lock_value), px, py)) return this._release(px, py);
                var col = Math.max(0, Math.min(n1, trunc((px - this._padding) / this._slot)));
                this._feed_target_color(v2i(col, this._lock_value));
                return this._apply_next_cell_protection(col, px, true);
            }
            if (this._should_release_on_overshoot(this._overshoot_1d(px, this._lock_value), px, py)) return this._release(px, py);
            var row = Math.max(0, Math.min(n1, trunc((py - this._padding) / this._slot)));
            this._feed_target_color(v2i(this._lock_value, row));
            return this._apply_next_cell_protection(row, py, false);
        },
        /** swipe_axis_guard.gd:284-293 */
        _should_release_on_overshoot: function (over, px, py) {
            if (!this._tc_enabled) return over > this._tol_px;
            if (over <= 0.0) return false;
            var probe = this._raw_cell(px, py);
            if (over <= this._effective_tol_for(probe)) return false;
            return this._tc_unlock_allowed(probe);
        },
        /** swipe_axis_guard.gd:298-301 */
        _effective_tol_for: function (cell) {
            if (!this._tc_enabled || this._tc_region < 0) return this._tol_px;
            return this._region_at(cell) === this._tc_region ? this._tc_tol_px : this._tol_px;
        },
        /** swipe_axis_guard.gd:304-311 */
        _tc_unlock_allowed: function (probe) {
            if (!this._tc_enabled) return true;
            if (probe.x < 0) return false;
            if (!this._tc_can_paint) return true;
            return this._tc_can_paint(probe);
        },
        /** swipe_axis_guard.gd:315-324 */
        _feed_target_color: function (cell) {
            if (!this._tc_enabled || this._tc_region === _TC_DEAD) return;
            var rid = this._region_at(cell);
            if (rid < 0) return;
            if (this._tc_region === _TC_UNSET) this._tc_region = rid;
            else if (this._tc_region !== rid) this._tc_region = _TC_DEAD;
        },
        /** swipe_axis_guard.gd:327-335 */
        _region_at: function (cell) {
            if (cell.x < 0 || cell.y < 0 || !this._regions || !this._regions.length) return -1;
            if (cell.y >= this._regions.length) return -1;
            var row = this._regions[cell.y];
            if (cell.x >= row.length) return -1;
            return trunc(+row[cell.x]);
        },
        /** swipe_axis_guard.gd:344-374 (chỉ swipe_protect 8) */
        _apply_next_cell_protection: function (cur_idx, along_axis_px, is_row_locked) {
            if (!this._next_cell_protection || this._locked_last_axis_idx < 0 || cur_idx === this._locked_last_axis_idx) {
                this._locked_last_axis_idx = cur_idx;
                return this._pack_locked(cur_idx, is_row_locked);
            }
            var diff = cur_idx - this._locked_last_axis_idx;
            if (Math.abs(diff) !== 1) {
                this._locked_last_axis_idx = cur_idx;
                return this._pack_locked(cur_idx, is_row_locked);
            }
            var near_edge, depth;
            if (diff > 0) {
                near_edge = this._padding + cur_idx * this._slot;
                depth = along_axis_px - near_edge;
            } else {
                near_edge = this._padding + (cur_idx + 1) * this._slot;
                depth = near_edge - along_axis_px;
            }
            if (depth <= this._next_cell_tol_px) return this._pack_locked(this._locked_last_axis_idx, is_row_locked);
            this._locked_last_axis_idx = cur_idx;
            return this._pack_locked(cur_idx, is_row_locked);
        },
        /** swipe_axis_guard.gd:377-380 */
        _pack_locked: function (idx, is_row_locked) {
            if (is_row_locked) return v2i(idx, this._lock_value);
            return v2i(this._lock_value, idx);
        },
        /** swipe_axis_guard.gd:383-390 */
        _overshoot_1d: function (v, idx) {
            var lo = this._padding + idx * this._slot;
            var hi = this._padding + (idx + 1) * this._slot;
            if (v < lo) return lo - v;
            if (v > hi) return v - hi;
            return 0.0;
        },
        /** swipe_axis_guard.gd:392-434 — nhả khoá: chạy mới bắt đầu từ ô góc. */
        _release: function (px, py) {
            var prev_axis = this._axis, prev_lock = this._lock_value;
            this._axis = Axis.NONE;
            this._lock_value = -1;
            this._locked_last_axis_idx = -1;
            var nc = this._raw_cell(px, py);
            this._last_cell = nc;
            this._tc_region = _TC_UNSET;
            if (nc.x >= 0 && prev_axis !== Axis.NONE) {
                if (prev_axis === Axis.ROW) {
                    this._run_axis = Axis.COL;
                    this._run_value = nc.x;
                    this._run_min = Math.min(prev_lock, nc.y);
                    this._run_max = Math.max(prev_lock, nc.y);
                } else {
                    this._run_axis = Axis.ROW;
                    this._run_value = nc.y;
                    this._run_min = Math.min(prev_lock, nc.x);
                    this._run_max = Math.max(prev_lock, nc.x);
                }
                this._run_count = this._run_max - this._run_min + 1;
                var corner = prev_axis === Axis.ROW ? v2i(nc.x, prev_lock) : v2i(prev_lock, nc.y);
                this._feed_target_color(corner);
                this._feed_target_color(nc);
            } else {
                this._run_axis = Axis.NONE;
                this._run_value = -1;
                this._run_count = 1;
                this._feed_target_color(nc);
            }
            return nc;
        },
        /** Kiểm thử: trục đang khoá (Axis) + giá trị. */
        locked: function () { return { axis: this._axis, value: this._lock_value }; }
    };

    // ------------------------------------------------------------------ SwipeGuardRecognizer (swipe_guard_recognizer.gd)
    var LOCK_THRESHOLD = 4;                      // swipe_guard_recognizer.gd:39
    // swipe_protect = 1 HOTZONE_40 (rollout p1, = default swipe_protect_config.gd:100)
    var SWIPE_TOL_PCT = 0.4;                     // tolerance_pct_for(1) -> 0.4 (swipe_protect_config.gd:195-204)
    var SWIPE_V3_TOL_PCT = 0.3;                  // V3_DEFAULT_TOLERANCE_PCT (swipe_protect_config.gd:85, :221-222)
    var SWIPE_NEXT_CELL = false;                 // has_next_cell_protection_for(1) (:208-209)
    var SWIPE_TARGET_COLOR = false;              // has_target_color_protection_for(1) (:226-227)
    var SWIPE_DYNAMIC = false;                   // is_dynamic_intent() (:107-108)

    function SwipeGuardRecognizer(p_board) {
        BoardGestureRecognizer.call(this, p_board);
        this._guard = new SwipeAxisGuard();      // :45 — is_cell_neighbor_guard_for(1) = false (:213-214, :173-180)
        this._gate = new SwipeVelocityGate();
        this._dynamic = false;
    }
    SwipeGuardRecognizer.prototype = Object.create(BoardGestureRecognizer.prototype);
    SwipeGuardRecognizer.prototype.constructor = SwipeGuardRecognizer;
    /** swipe_guard_recognizer.gd:49-64 */
    SwipeGuardRecognizer.prototype.on_drag_start = function (pos, is_physical_press_on_cell) {
        // _ensure_guard_for_current_cfg (:173-180): giá trị 1 luôn là SwipeAxisGuard
        var b = this.board;
        this._guard.begin(b.get_puzzle_size(), b.get_grid_slot(), b.get_grid_padding(), CELL_PX, b.pointer_to_cell(pos[0], pos[1]));
        this._gate.reset();
        var actions = BoardGestureRecognizer.prototype.on_drag_start.call(this, pos, is_physical_press_on_cell);
        this._configure_guard();
        if (this._dynamic) this._gate.add_sample(pos[0], pos[1], this._now_ms());
        this._push_zone();
        return actions;
    };
    /** swipe_guard_recognizer.gd:66-80 */
    SwipeGuardRecognizer.prototype.on_drag_over = function (pos) {
        var was_pending = this._stroke.target_pending;
        var actions = BoardGestureRecognizer.prototype.on_drag_over.call(this, pos);
        if (was_pending && !this._stroke.target_pending) this._guard.set_active(this._guard_active_now());
        if (this._dynamic) {
            this._gate.add_sample(pos[0], pos[1], this._now_ms());
            var fast = this._gate.is_fast();
            this._guard.set_active(this._guard_active_now() && fast);
        }
        this._push_zone();
        return actions;
    };
    /** swipe_guard_recognizer.gd:82-86 */
    SwipeGuardRecognizer.prototype.on_drag_end = function () {
        BoardGestureRecognizer.prototype.on_drag_end.call(this);
        this._guard.end();
        this._gate.reset();
        this.board.update_swipe_protection_zone({});
    };
    /** swipe_guard_recognizer.gd:93-102 — chỉ chế độ dynamic (không dùng ở nhóm control). */
    SwipeGuardRecognizer.prototype.on_drag_tick = function (pos) {
        if (!this._dynamic) return;
        this._gate.add_sample(pos[0], pos[1], this._now_ms());
        this._guard.set_active(this._guard_active_now() && this._gate.is_fast());
        this._guard.process(pos[0], pos[1]);
        this._push_zone();
    };
    /** swipe_guard_recognizer.gd:106-107 — ô qua bộ khoá trục. */
    SwipeGuardRecognizer.prototype._resolve_cell = function (pos) { return this._guard.process(pos[0], pos[1]); };
    /** swipe_guard_recognizer.gd:113-115 — chỉ khoá khi nét đang tô X. */
    SwipeGuardRecognizer.prototype._guard_active_now = function () {
        return !this._stroke.target_pending && this._stroke.target_state !== EMPTY;
    };
    /** swipe_guard_recognizer.gd:123-127 (chỉ target-colour) */
    SwipeGuardRecognizer.prototype._can_paint_cell = function (cell) {
        var state = this.board.get_cell_state(cell.y, cell.x);
        if (state === CAT || state === ERROR) return false;
        return state !== this._stroke.target_state;
    };
    /** swipe_guard_recognizer.gd:136-167 */
    SwipeGuardRecognizer.prototype._configure_guard = function () {
        var tol_px = SWIPE_TOL_PCT * CELL_PX;
        var next_cell_tol_px = SWIPE_V3_TOL_PCT * CELL_PX;
        this._guard.configure(this._guard_active_now(), LOCK_THRESHOLD, tol_px, SWIPE_NEXT_CELL, next_cell_tol_px);
        if (SWIPE_TARGET_COLOR) {
            var self = this;
            this._guard.configure_target_color(true, 0.2 * CELL_PX, function (c) { return self._can_paint_cell(c); },
                this.board.get_regions());
        }
        this._dynamic = SWIPE_DYNAMIC && (this._stroke.target_pending || this._stroke.target_state !== EMPTY);
        if (this._dynamic) this._gate.configure(100, 1.2);
    };
    /** swipe_guard_recognizer.gd:183-184 */
    SwipeGuardRecognizer.prototype._push_zone = function () {
        this.board.update_swipe_protection_zone(this._guard.get_debug_lock());
    };
    /** swipe_guard_recognizer.gd:187-188 (Time.get_ticks_msec — chỉ chế độ dynamic) */
    SwipeGuardRecognizer.prototype._now_ms = function () { return Date.now(); };
    /** Kiểm thử: bộ khoá trục. */
    SwipeGuardRecognizer.prototype.get_guard = function () { return this._guard; };

    return {
        CellState: CellState,
        VibrateLevel: VibrateLevel,
        CellAction: CellAction,
        Kind: Kind,
        Axis: Axis,
        DEFAULT_DOUBLE_TAP_SEC: DEFAULT_DOUBLE_TAP_SEC,
        LOCK_THRESHOLD: LOCK_THRESHOLD,
        BoardStrokeContext: BoardStrokeContext,
        BoardInputScheme: BoardInputScheme,
        NormalTapOperation: NormalTapOperation,
        NormalDoubleTapOperation: NormalDoubleTapOperation,
        NormalSwipeOperation: NormalSwipeOperation,
        DraftTapOperation: DraftTapOperation,
        DraftDoubleTapOperation: DraftDoubleTapOperation,
        DraftSwipeOperation: DraftSwipeOperation,
        BoardGestureRecognizer: BoardGestureRecognizer,
        SwipeGuardRecognizer: SwipeGuardRecognizer,
        SwipeAxisGuard: SwipeAxisGuard,
        SwipeVelocityGate: SwipeVelocityGate,
        /** Hẹn giờ get_tree().create_timer: fn(giây, cb) -> {cancel()}; null = về MDUI.after. */
        setAfter: function (fn) { _after = fn || function (sec, cb) { return MDUI.after(sec, cb); }; },
        roundi: roundi,
        trunc: trunc
    };
})();
