// FILE: src/jsGames/Meowdoku/MDBoardView.js
/**
 * MDBoardView — bàn chơi Meowdoku (control group), port của
 *   - scripts/module/gameplay/view/board_view.gd       (BoardView: dựng lưới ô, trạng thái ô, toạ độ chạm, nền trắng bo góc)
 *   - scripts/module/gameplay/view/board_outer_glow.gd (BoardOuterGlow: viền sáng quanh bàn, node BoardContainer/BoardOuterGlow)
 *   - scripts/module/game/view/line_cross_connector.gd (LineCrossConnector: đường nối 2 mèo xung đột, scene 'conflict_line')
 * Nạp sau MDBoardInput, MDCellView (cùng MDLayout, MDAnim, MDTween, MDUI, MDSound).
 *
 * Đối tượng script: boardNode.sobj (BoardView). Tên hàm giữ như GDScript; Vector2 = [x, y], Vector2i ô = {x: hàng, y: cột}
 * (CellState / bàn [hàng][cột] như gốc), riêng pointer_to_cell trả {x: cột, y: hàng} như gốc (board_view.gd:1349-1359).
 * Màu = [r, g, b, a]. Rect2 = MDBoardView.Rect2 {x, y, w, h, position, size, end, get_center(), has_point(p), grow, merge}.
 * Signal phát trên boardNode: cell_state_changed(row, col, state, source), background_rect_changed, item_rect_changed,
 * child_order_changed (MDLayout không có — phát sau setup / mỗi mẻ prewarm khi số con đổi), cell_drag_start/over/end(pos).
 * Dịch vụ trang tiêm vào boardNode.sobj.host: play_vibrate(level) = VibrateManager.play_vibrate (level số của
 * VibrateManager.Level: LEVEL3 = 2), play_at(pos) = VibrateManager.play_at ('CELL_MARK').
 *
 * A/B control đóng băng: region_color 2 (bảng 12 màu hex :311-315), game_grid_ui 0 (padding 15, gap 4, slot 108, góc nền 30,
 * mặt ô 100, không single line), meow_feedback 0, vibrate_combo 0 (LEVEL3), grid_blast 0, cat_found_grid 0 (alpha 1),
 * win_red_mark 0, blind_mod_color 0 (CONTROL), normal_top_ui 6 (viền sáng không có tab).
 * Bỏ: lớp debug (SwipeZoneDebugOverlay / SwipeExtraZoneDebugOverlay / nhãn toạ độ / log swipe_viz), editor_preview,
 * Tracker (EventBus GAME_CELL / GAME_BOARD_BATCH / GAME_BOARD_HEAL chỉ ghi analytics).
 */
var MDBoardView = (function () {
    var CS = MDBoardInput.CellState;
    var EMPTY = 0, CAT = 1, MARK = 2, ERROR = 3, LOCKED_MARK = 6;

    var BOARD_PADDING = 0;                             // board_view.gd:6 (PANDOKU D: khung tre ôm sát ô, gốc 15)
    var CELL_PX = 100;                                 // :7
    var CELL_GAP = 1.6;                                // :8 (PANDOKU D: vạch trắng ~3 đv như mockup, gốc 4)
    var SLOT_PX = CELL_PX + 2 * CELL_GAP;              // :9
    var BOARD_BG_CORNER_RADIUS = 0;                    // :12 (PANDOKU D: góc nằm dưới khung tre; 0 có mặt nạ nướng sẵn, gốc 30)
    // :70
    var ChangeSource = { USER_ACTION: 0, RESTORE: 1, LOCATE: 2, HINT: 3, UNDO: 4, PREFILL: 5, AUTO_COMPLETE: 6,
        DRAFT_APPLY: 7, INTEGRITY_HEAL: 8, MOUSE: 9, DRAFT_ROLLBACK: 10, FULL_MARK_AUTO_CROSS: 11 };
    var SOURCE_NAMES = ['user_action', 'restore', 'locate', 'hint', 'undo', 'prefill', 'auto_complete', 'draft_apply',
        'integrity_heal', 'mouse', 'draft_rollback', 'full_mark_auto_cross'];   // :2046-2060
    // region_color = 2 (VALUE_NEW_CELL_ONLY, region_color_config.gd:31/47) != VALUE_CONTROL -> bảng này (:311-315)
    var REGION_HEX = ['#FDDB48', '#FC94C9', '#C397FB', '#FFCCE3', '#FCA78F', '#FDEC88', '#70CDFC', '#B6E0F7', '#52DCD5', '#74E59A', '#B4E07A', '#FC8380'];
    // :116-129 (ảnh chưa có trong res/Meowdoku: chỉ nạp khi bật chế độ hoa văn — xem MDCellView)
    var PATTERN_ICONS = ['claw', 'bell', 'fishbone', 'whisker', 'sparkle', 'ear', 'heart', 'yarn', 'sprout', 'paw',
        'triangle', 'dot'].map(function (n) { return 'assets/sprites/game/pattern_icon/pattern_' + n + '.png'; });
    var CAT_SPINE_PREWARM_MAX = 17;                    // :638
    var _CAT_SPINE_PREWARM_SLACK = 2;                  // :641
    var _CAT_SPINE_PREWARM_PER_FRAME = 2;              // :660
    var _PREWARM_CELLS_PER_FRAME = 4;                  // :751
    var VIB_LEVEL3 = 2;                                // VibrateManager.Level.LEVEL3
    var MEOW_NONE = -1;                                // meow_feedback_config.gd:23
    var ALPHA_NONE = 1.0;                              // cat_found_grid_config.gd:21 (dim_alpha() của nhóm control)
    var DEFAULT_COSTUME_ID = 1;                        // costume_catalog.gd:26
    var TRIAL_COSTUME_IDS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];   // costume_catalog.gd:32

    // ------------------------------------------------------------------ tiện ích
    function roundG(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }      // round() Godot: nửa xa 0
    function trunc(x) { return x < 0 ? Math.ceil(x) : Math.floor(x); }          // int()
    function vlog(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    function hexColor(h) {
        var s = String(h).replace('#', '');
        return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255, parseInt(s.substr(4, 2), 16) / 255, 1];
    }
    // Color.get_h / get_s / get_v / from_hsv (core/math/color.cpp)
    function colorH(c) {
        var mn = Math.min(c[0], c[1], c[2]), mx = Math.max(c[0], c[1], c[2]), d = mx - mn;
        if (d === 0) return 0;
        var h;
        if (c[0] === mx) h = (c[1] - c[2]) / d;
        else if (c[1] === mx) h = 2 + (c[2] - c[0]) / d;
        else h = 4 + (c[0] - c[1]) / d;
        h /= 6;
        if (h < 0) h += 1;
        return h;
    }
    function colorS(c) {
        var mn = Math.min(c[0], c[1], c[2]), mx = Math.max(c[0], c[1], c[2]);
        return mx !== 0 ? (mx - mn) / mx : 0;
    }
    function colorV(c) { return Math.max(c[0], c[1], c[2]); }
    function fromHsv(h, s, v, a) {
        if (s === 0) return [v, v, v, a];
        h *= 6;
        h = h % 6;
        var i = Math.floor(h), f = h - i;
        var p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
        switch (i) {
            case 0: return [v, t, p, a];
            case 1: return [q, v, p, a];
            case 2: return [p, v, t, a];
            case 3: return [p, q, v, a];
            case 4: return [t, p, v, a];
        }
        return [v, p, q, a];
    }
    function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
    /** ColorblindPatternVariants.color_for(nền, CONTROL) — colorblind_pattern_variants.gd:35-38, :58-67 (blind_mod_color 0). */
    function patternColorFor(bg) {
        var sat = colorS(bg);
        if (sat > 0.02) sat = clamp01(sat + 0.026);
        var val = clamp01(colorV(bg) - 0.0345);
        return fromHsv(colorH(bg), sat, val, 1.0);
    }
    function isValidCostume(id) { return id === DEFAULT_COSTUME_ID || TRIAL_COSTUME_IDS.indexOf(id) >= 0; }   // :62-63
    function isCellNode(n) { return !!(n && !n.lazy && n.sobj && n.sobj._isCellView); }
    function cellPos(o) { return o && o.x !== undefined ? o : { x: -1, y: -1 }; }
    function objValid(n) {
        if (!n || n._gdead) return false;
        return !(typeof cc !== 'undefined' && cc.sys && cc.sys.isObjectValid) || cc.sys.isObjectValid(n);
    }

    /** Rect2 (core/math/rect2.h): position + size, has_point nửa mở như Godot. */
    function Rect2(x, y, w, h) {
        this.x = x; this.y = y; this.w = w; this.h = h;
        this.position = [x, y];
        this.size = [w, h];
        this.end = [x + w, y + h];
    }
    Rect2.prototype = {
        get_center: function () { return [this.x + this.w * 0.5, this.y + this.h * 0.5]; },
        has_point: function (p) {
            return !(p[0] < this.x || p[1] < this.y || p[0] >= this.x + this.w || p[1] >= this.y + this.h);
        },
        has_area: function () { return this.w > 0 && this.h > 0; },
        grow: function (by) { return new Rect2(this.x - by, this.y - by, this.w + by * 2, this.h + by * 2); },
        merge: function (r) {
            var x0 = Math.min(r.x, this.x), y0 = Math.min(r.y, this.y);
            return new Rect2(x0, y0, Math.max(r.x + r.w, this.x + this.w) - x0, Math.max(r.y + r.h, this.y + this.h) - y0);
        }
    };

    /** board_view.gd:73-79 */
    function _should_apply_eliminate_effect(source) {
        return source === ChangeSource.USER_ACTION || source === ChangeSource.HINT || source === ChangeSource.MOUSE ||
            source === ChangeSource.DRAFT_APPLY;
    }
    /** board_view.gd:87-94 — game_grid_ui 0: solve_local_layout = padding 15, slot 108 mọi cỡ. */
    function _grid_padding_slot(sz) { return [BOARD_PADDING, SLOT_PX]; }
    /** board_view.gd:99-102 */
    function intrinsic_size_for(sz) {
        var ps = _grid_padding_slot(sz), n = ps[1] * sz + ps[0] * 2;
        return [n, n];
    }
    /** board_view.gd:300-315 */
    function resolve_region_palette() { return REGION_HEX.map(hexColor); }
    /** board_view.gd:2046-2060 */
    function source_name(src) { return SOURCE_NAMES[src] !== undefined ? SOURCE_NAMES[src] : 'unknown(' + src + ')'; }

    // ================================================================== BoardView
    function BoardView(node) {
        this.node = node;
        this.host = null;                      // dịch vụ trang (rung)
        this.editor_preview = !!node.P.editor_preview;   // chỉ có tác dụng trong editor (:195-203)
        this._puzzle_size = 0;
        this._regions = [];
        this._color_map = [];
        this._region_colors = [];
        this._cells = [];
        this._pattern_on = false;
        this._pattern_keep_on_filled = false;
        this._pattern_colors_by_slot = [];
        this._region_dim_enabled = false;
        this._region_cells = {};
        this._hint_unit_cells = [];
        this._hint_key_cell = { x: -1, y: -1 };
        this._last_cat_cell = { x: -1, y: -1 };
        this._meow_prefill_cat_count = 0;
        this._meow_include_last_cat = false;
        this._grid_padding = BOARD_PADDING;
        this._grid_gap = CELL_GAP;
        this._grid_slot = SLOT_PX;
        this._grid_bg_corner = BOARD_BG_CORNER_RADIUS;
        this._grid_cell_face_px = CELL_PX;
        this._board_bg_style = null;
        this._dragging = false;
        this._touch_enabled = true;
        this._touch_token = 0;
        this._swipe_viz_on = false;
        this._extra_zone_viz_on = false;
        this._solution_cols = [];
        this._cat_costume_id = DEFAULT_COSTUME_ID;
        this._cat_spine_pool = [];
        this._bg_key = '';
        this._rect_key = '';
    }
    BoardView.prototype = {
        _isBoardView: true,

        /** board_view.gd:266-275 */
        _ready: function () {
            var self = this, n = this.node;
            this._board_bg_style = { k: 'sbf', bg_color: { c: [1, 1, 1, 1] } };
            this._load_grid_ab(this._puzzle_size);
            // _coord_visible = GameState.coords_visible (:275): nhãn toạ độ chỉ để debug — bỏ
            n.guiInput = function (e) { return self._gui_input(e); };
            // queue_redraw khi cỡ / scale đổi + item_rect_changed: kiểm mỗi khung
            n.setProcess(function () { self._process_frame(); });
            this._process_frame();
        },
        /** board_view.gd:281-295 — game_grid_ui 0 (game_grid_ui_config.gd LAYOUT_BY_GROUP[0]). */
        _load_grid_ab: function (sz) {
            this._grid_padding = BOARD_PADDING;
            this._grid_gap = CELL_GAP;
            this._grid_slot = SLOT_PX;
            this._grid_bg_corner = BOARD_BG_CORNER_RADIUS;
            this._grid_cell_face_px = CELL_PX;
        },
        /** board_view.gd:145-155 */
        _resolve_pattern_colors_by_slot: function () {
            this._pattern_colors_by_slot = this._region_colors.map(patternColorFor);
        },

        /** board_view.gd:323-547. color_map: mảng chỉ số màu theo vùng; pattern_regions chỉ dùng ở bảng màu v5+ (không có). */
        setup: function (puzzle_size, regions, color_map, pattern_regions, recycle_reused) {
            var n = this.node, i, k, r, c;
            this.ensure_cat_batch_layer();
            this._load_grid_ab(puzzle_size);
            this._puzzle_size = puzzle_size;
            this._regions = regions;
            this._color_map = color_map || [];
            this._dragging = false;
            this.set_touch_enabled(true);
            this._hint_unit_cells = [];
            this._hint_key_cell = { x: -1, y: -1 };
            this._last_cat_cell = { x: -1, y: -1 };
            this._meow_prefill_cat_count = 0;
            this._solution_cols = [];
            this._region_colors = resolve_region_palette();
            // :352-417 bảng màu v5 / v6 / v8 / warm / cool / v13 / v14: region_color 2 không vào nhánh nào
            this._resolve_pattern_colors_by_slot();
            // ô sẵn có (Cell_r_c còn trong cỡ mới) dùng lại (:424-430)
            var kids = n.gChildren.slice(), prebaked = {}, changed = false;
            for (i = 0; i < kids.length; i++) {
                var ch = kids[i];
                if (!isCellNode(ch) || String(ch.gName).indexOf('Cell_') !== 0) continue;
                var rc = String(ch.gName).substring(5).split('_');
                if (rc.length === 2 && /^[+-]?\d+$/.test(rc[0]) && /^[+-]?\d+$/.test(rc[1]) &&
                    parseInt(rc[0], 10) < puzzle_size && parseInt(rc[1], 10) < puzzle_size) prebaked[ch.gName] = ch;
            }
            // còn lại: gỡ + huỷ (:437-443) — gỡ khỏi bàn trước nên spine mèo của ô bị huỷ theo (cell_view.gd:874-880)
            for (i = 0; i < kids.length; i++) {
                var kd = kids[i];
                if (prebaked.hasOwnProperty(kd.gName) && prebaked[kd.gName] === kd) continue;
                if (kd.gName === MDCellView.BATCH_LAYER_NAME) continue;
                changed = true;
                if (kd.lazy) { k = n.gChildren.indexOf(kd); if (k >= 0) n.gChildren.splice(k, 1); continue; }
                n.gRemove(kd);
                if (kd.sobj && typeof kd.sobj._on_free === 'function') kd.sobj._on_free();
                kd.free();
            }
            this._cells = [];
            var single_line = false;                       // game_grid_ui 0 (:452-453)
            for (r = 0; r < puzzle_size; r++) {
                var row = [];
                for (c = 0; c < puzzle_size; c++) {
                    var key = 'Cell_' + r + '_' + c;
                    var cn = prebaked.hasOwnProperty(key) ? prebaked[key] : null;
                    var expect = [this._grid_padding + c * this._grid_slot + this._grid_gap,
                        this._grid_padding + r * this._grid_slot + this._grid_gap];
                    if (!cn) {
                        cn = MDLayout.instance('cell', n);
                        cn.gName = key;
                        changed = true;
                    } else if (recycle_reused && !cn.sobj._md_fresh) {
                        cn.sobj._reset_to_empty_baseline();
                    }
                    var cell = cn.sobj;
                    cell._md_fresh = false;        // PANDOKU lag: ô dựng sẵn (prewarm_cells) chưa ai đụng thì khỏi về trống lại
                    cn.mouse = 2;                                  // MOUSE_FILTER_IGNORE (:477)
                    cn.setProp('position', expect);
                    var region_idx = regions[r][c];
                    var pal = this._region_colors.length;
                    var ci = region_idx < this._color_map.length ? this._color_map[region_idx] : (region_idx % pal);
                    ci = ci % pal;
                    cell.set_region_color(this._region_colors[ci]);
                    var slot = ci % PATTERN_ICONS.length;
                    cell.configure_pattern(PATTERN_ICONS[slot], this._pattern_colors_by_slot[ci]);
                    cell.set_pattern_mode(this._pattern_on, this._pattern_keep_on_filled);
                    cell.reset_clap_tracking();
                    cell.set_use_hard_bg(single_line);
                    cell.set_round_corners(this.corner_round_mask_for(r, c));
                    cell.apply_cross_art_variant(false);
                    cell.apply_cell_face_px(this._grid_cell_face_px);
                    cell.set_cat_costume(this._cat_costume_id);
                    row.push(cell);
                }
                this._cells.push(row);
            }
            if (this._cells.length && this._cells[0].length) this._cells[0][0].apply_shared_cross_stroke_track_override();
            this._reset_all_cell_dim();
            this._reset_all_cell_grid_blast();
            this._region_cells = {};
            if (this._region_dim_enabled) this._rebuild_region_cell_index();
            this.apply_compensated_cell_corner_radius();
            // _rebuild_coord_labels / _ensure_zone_viz / _ensure_extra_zone_viz (:536-541): debug — bỏ
            this._bg_key = '';
            this._update_bg();                              // queue_redraw (:546)
            n.emit('background_rect_changed');
            if (changed) n.emit('child_order_changed');
        },

        /** board_view.gd:557-565 */
        set_cat_costume: function (costume_id) {
            if (!isValidCostume(costume_id)) return;
            this._cat_costume_id = costume_id;
            this._each_cell(function (cell) { cell.set_cat_costume(costume_id); });
        },
        /** board_view.gd:571-576 */
        set_pattern_mode: function (on, keep_on_filled) {
            this._pattern_on = !!on;
            this._pattern_keep_on_filled = !!keep_on_filled;
            this._each_cell(function (cell) { cell.set_pattern_mode(on, keep_on_filled); });
        },
        /** board_view.gd:596-604 */
        prepare_cats_for_hide: function () {
            var has_live_spine = false;
            this._each_cell(function (cell) {
                cell.prepare_cat_for_hide();
                if (cell.has_cat_spine()) has_live_spine = true;
            });
            return has_live_spine;
        },
        /** board_view.gd:613-616 */
        hold_cats_batching_off_for_win: function () {
            this._each_cell(function (cell) { cell.hold_cat_batching_off_for_win(); });
        },
        /**
         * board_view.gd:654-668 (async) — done() khi xong. Clone: node SpineSprite (giữ bằng retain() khi nằm pool); dữ
         * liệu skeleton dùng chung nạp sẵn ở đây, skeleton từng con dựng lúc gắn cây (View cocos chưa gắn cây qua khung
         * sẽ bị JSB nhả).
         */
        prewarm_cat_spines: function (size, done) {
            var self = this;
            if (size <= 0) { if (done) done(); return; }
            var want = Math.min(size + _CAT_SPINE_PREWARM_SLACK, CAT_SPINE_PREWARM_MAX), built = 0;
            if (typeof MDSpine !== 'undefined') MDSpine.dataRes(MDCellView.CAT_SKEL);
            function step() {
                if (self.node._gdead) return;
                while (self._cat_spine_pool.length < want) {
                    var spine = MDLayout.newSpine(MDCellView.CAT_SKEL, 'SpineSprite');
                    self._hold(spine);
                    self._cat_spine_pool.push(spine);
                    built += 1;
                    if (built % _CAT_SPINE_PREWARM_PER_FRAME === 0) { MDUI.after(0, step); return; }
                }
                if (done) done();
            }
            step();
        },
        /** Node nằm ngoài cây qua nhiều khung: retain() một lần (JSB). */
        _hold: function (spine) {
            if (spine._mdHeld || typeof spine.retain !== 'function') return;
            spine.retain();
            spine._mdHeld = true;
        },
        /** board_view.gd:687-704 — lớp gom mèo (z 3). Clone: spine mèo nằm dưới CatIcon của ô, lớp này để trống. */
        ensure_cat_batch_layer: function () {
            var n = this.node, layer = n.find(MDCellView.BATCH_LAYER_NAME);
            if (layer) return layer;
            layer = new MDLayout.Node({ n: MDCellView.BATCH_LAYER_NAME, t: 'Node2D',
                p: { z_index: MDCellView.CAT_LAYER_Z_INDEX, z_as_relative: true } }, { R: [] }, null);
            n.gAdd(layer);
            layer.applyZ();
            return layer;
        },
        /** board_view.gd:709-714 */
        acquire_pooled_cat_spine: function () {
            while (this._cat_spine_pool.length) {
                var spine = this._cat_spine_pool.pop();
                if (objValid(spine)) return spine;
            }
            return null;
        },
        /** board_view.gd:720-726 */
        recycle_cat_spine: function (spine) {
            if (!objValid(spine)) return;
            this._hold(spine);
            var parent = spine.gParent;
            // JSB: removeFromParent() = removeFromParentAndCleanup(true) -> huỷ scheduleUpdate của View spine (MDSpine),
            // gắn lại sau thì mèo đứng hình. Gỡ cocos trước với cleanup = false (onExit / onEnter chỉ pause / resume),
            // gRemove sau chỉ còn sổ sách MDLayout (node đã không còn cha cocos).
            if (typeof spine.removeFromParent === 'function') spine.removeFromParent(false);
            if (parent) parent.gRemove(spine);
            this._cat_spine_pool.push(spine);
        },
        /** board_view.gd:732-735 */
        release_cats_to_pool: function () {
            this._each_cell(function (cell) { cell.release_cat_spine(); });
        },
        /**
         * NOTIFICATION_PREDELETE (board_view.gd:738-744): huỷ spine trong pool. MDLayout.free() không gọi hook — trang gọi
         * board.sobj._on_free() trước khi huỷ cây chứa bàn.
         */
        _on_free: function () {
            var pool = this._cat_spine_pool;
            this._cat_spine_pool = [];
            for (var i = 0; i < pool.length; i++) {
                var s = pool[i];
                if (!objValid(s)) continue;
                var held = s._mdHeld;
                s._mdHeld = false;
                s.free();
                if (held && typeof s.release === 'function') s.release();
            }
        },
        /** board_view.gd:753-775 (async) — dựng sẵn ô 4 ô / khung; done() khi xong (node bị huỷ giữa chừng: không gọi). */
        prewarm_cells: function (size, done) {
            var self = this, n = this.node;
            function fin() { if (done) done(); }
            if (size <= 0 || this._cells.length) { fin(); return; }
            if (n.find('Cell_0_0')) { fin(); return; }
            this.ensure_cat_batch_layer();
            this._load_grid_ab(size);
            var r = 0, c = 0, built = 0;
            function step() {
                if (n._gdead) return;
                var added = false;
                while (r < size) {
                    if (self._cells.length) { if (added) n.emit('child_order_changed'); fin(); return; }
                    var cn = MDLayout.instance('cell', n);
                    cn.setProp('position', [self._grid_padding + c * self._grid_slot + self._grid_gap,
                        self._grid_padding + r * self._grid_slot + self._grid_gap]);
                    cn.mouse = 2;
                    cn.gName = 'Cell_' + r + '_' + c;
                    if (cn.sobj) cn.sobj._md_fresh = true;     // PANDOKU lag: _ready đã về trống, setup đầu khỏi làm lại
                    added = true;
                    built += 1;
                    c += 1;
                    if (c >= size) { c = 0; r += 1; }
                    if (built % _PREWARM_CELLS_PER_FRAME === 0) {
                        n.emit('child_order_changed');
                        MDUI.after(0, step);
                        return;
                    }
                }
                if (added) n.emit('child_order_changed');
                fin();
            }
            step();
        },

        // ---------------------------------------------------------------- hình học
        get_cell_size: function () { return CELL_PX; },                       // :777-779
        get_grid_slot: function () { return this._grid_slot; },               // :783-784
        get_grid_padding: function () { return this._grid_padding; },         // :786-787
        get_grid_gap: function () { return this._grid_gap; },                 // :789-790
        get_grid_cell_face_px: function () { return this._grid_cell_face_px; },   // :794-795
        /** board_view.gd:799-813 — chỉ single line mới bo góc ngoài. */
        corner_round_mask_for: function (r, c) { return 0; },
        get_visible_cell_size: function () { return CELL_PX * this.node.gsx; },   // :815-816
        get_board_background_corner_radius_px: function () { return this._grid_bg_corner; },   // :820-821
        /** board_view.gd:825-834 */
        get_board_background_rect_local: function () { return new Rect2(0, 0, this.node.gw, this.node.gh); },
        /** board_view.gd:837-842 */
        cell_to_local_rect: function (r, c) {
            return new Rect2(this._grid_padding + c * this._grid_slot + this._grid_gap,
                this._grid_padding + r * this._grid_slot + this._grid_gap, CELL_PX, CELL_PX);
        },
        /** board_view.gd:845-847 — global_position + tâm ô * scale (scale riêng của bàn như gốc). [x, y] canvas. */
        get_cell_global_center: function (r, c) {
            var g = MDLayout.globalPos(this.node), ctr = this.cell_to_local_rect(r, c).get_center();
            return [g[0] + ctr[0] * this.node.gsx, g[1] + ctr[1] * this.node.gsy];
        },
        /** _draw (board_view.gd:849-859): nền trắng bo góc round(30 / scale) phủ rect của bàn. */
        _update_bg: function () {
            var n = this.node;
            if (!this._board_bg_style) return;
            var s = n.gsx > 0 ? n.gsx : 1.0;
            var rad = roundG(this._grid_bg_corner / s);
            var key = n.gw + 'x' + n.gh + ':' + s + ':' + rad;
            if (key === this._bg_key) return;
            this._bg_key = key;
            if (n.gw <= 0 || n.gh <= 0) { n._setDraw(null); return; }
            var sb = { k: 'sbf', bg_color: this._board_bg_style.bg_color, corner_radius_top_left: rad,
                corner_radius_top_right: rad, corner_radius_bottom_right: rad, corner_radius_bottom_left: rad };
            var holder;
            if (typeof MDStyleData !== 'undefined' && MDStyleData[rad + ',' + rad + ',' + rad + ',' + rad + '|0,0,0,0|0']) {
                holder = MDLayout.styleNode(sb, n);
                MDLayout.styleResize(holder, n.gw, n.gh);
            } else {
                // thiếu mặt nạ nướng sẵn cho bán kính này: vẽ ở hệ đã bù scale (con scale 1/s, cỡ x s, bán kính 30) —
                // nhìn thấy round(30/s)*s ~ 30 px như gốc
                var sb30 = { k: 'sbf', bg_color: sb.bg_color, corner_radius_top_left: this._grid_bg_corner,
                    corner_radius_top_right: this._grid_bg_corner, corner_radius_bottom_right: this._grid_bg_corner,
                    corner_radius_bottom_left: this._grid_bg_corner };
                var inner = MDLayout.styleNode(sb30, n);
                MDLayout.styleResize(inner, n.gw * s, n.gh * s);
                holder = new cc.Node();
                holder.setCascadeOpacityEnabled(true);
                holder.setCascadeColorEnabled(true);
                holder.setAnchorPoint(0, 0);
                holder.setScale(1 / s);
                holder.addChild(inner);
            }
            n._setDraw(holder);
        },
        /** Mỗi khung: rect đổi -> item_rect_changed (Control::_size_changed); cỡ / scale đổi -> vẽ lại nền. */
        _process_frame: function () {
            var n = this.node;
            var rk = n.gx + ',' + n.gy + ',' + n.gw + ',' + n.gh;
            if (rk !== this._rect_key) {
                this._rect_key = rk;
                n.emit('item_rect_changed');
            }
            this._update_bg();
        },

        // ---------------------------------------------------------------- trạng thái ô
        /** board_view.gd:867-926 */
        set_cell_state: function (r, c, state, is_play_anim, show_cat_visual, source, combo_vibrate, appear_anim,
                                  play_sound_with_custom_anim, cat_spine_anim) {
            if (is_play_anim === undefined) is_play_anim = true;
            if (show_cat_visual === undefined) show_cat_visual = true;
            if (source === undefined) source = ChangeSource.USER_ACTION;
            if (combo_vibrate === undefined) combo_vibrate = -1;
            if (appear_anim === undefined) appear_anim = '';
            if (play_sound_with_custom_anim === undefined) play_sound_with_custom_anim = false;
            if (cat_spine_anim === undefined) cat_spine_anim = '';
            if (r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return;
            if (!this._cells.length) return;
            var cell = this._cells[r][c], cur = cell.get_state();
            if (cur === CAT && state !== CAT) return;
            var meow_kind = MEOW_NONE;
            if (state === CAT) {
                if (this._solution_cols.length && r < this._solution_cols.length && trunc(+this._solution_cols[r]) !== c) {
                    vlog('[BoardView] set_cell_state CAT at non-solution cell (' + r + ',' + c + '), expected col=' +
                        trunc(+this._solution_cols[r]));
                    return;
                }
                this._last_cat_cell = { x: r, y: c };
                this._play_cat_vibrate(combo_vibrate, source);
                if (cur !== state) meow_kind = this._resolve_meow_kind(source);
            }
            cell.change_state({
                state: state,
                play_anim: is_play_anim,
                show_cat_visual: show_cat_visual,
                meow_kind: meow_kind,
                appear_anim: appear_anim,
                play_sound_with_custom_anim: play_sound_with_custom_anim,
                cat_spine_anim: cat_spine_anim,
                apply_eliminate_effect: _should_apply_eliminate_effect(source)
            });
            if (cur !== state) {
                this.node.emit('cell_state_changed', r, c, state, source);
                // _log_cell_change (:911): Tracker: bỏ
                if (state === CAT) {
                    this._scan_and_heal_board_integrity(r, c);
                    this._try_play_grid_blast(r, c, source);
                    var dim_animated = source !== ChangeSource.PREFILL && source !== ChangeSource.RESTORE;
                    this._refresh_region_dim_at(r, c, dim_animated);
                }
            }
        },
        /** board_view.gd:932-948 — vibrate_combo 0: is_enabled() false -> LEVEL3. */
        _play_cat_vibrate: function (combo_vibrate, source) {
            if (source === ChangeSource.PREFILL || source === ChangeSource.RESTORE) return;
            this._vibrate(VIB_LEVEL3);
        },
        _vibrate: function (level) {
            var h = this.host;
            if (h && typeof h.play_vibrate === 'function') h.play_vibrate(level);
        },
        set_meow_include_last_cat: function (v) { this._meow_include_last_cat = !!v; },   // :951-952
        /** board_view.gd:956-957 — đáp án dạng 1D: cột của mèo theo hàng. */
        set_solution: function (sol_1d) { this._solution_cols = (sol_1d || []).slice(); },
        /** board_view.gd:962-993 */
        _scan_and_heal_board_integrity: function (placed_r, placed_c) {
            if (!this._solution_cols.length || !this._cells.length) return;
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) {
                    if (r === placed_r && c === placed_c) continue;
                    var cell = this._cells[r][c], st = cell.get_state();
                    if (st !== CAT && st !== ERROR) continue;
                    var is_sol = r < this._solution_cols.length && trunc(+this._solution_cols[r]) === c;
                    var violation = '';
                    if (st === CAT && !is_sol) violation = 'CAT at non-solution cell (' + r + ',' + c + ')';
                    else if (st === ERROR && is_sol) violation = 'ERROR at solution cell (' + r + ',' + c + ')';
                    if (!violation) continue;
                    vlog('[BoardView] board integrity violation: ' + violation + ', healing to EMPTY');
                    cell.change_state({ state: EMPTY });
                    this.node.emit('cell_state_changed', r, c, EMPTY, ChangeSource.INTEGRITY_HEAL);
                    // _log_cell_change (:987): Tracker: bỏ
                    this._refresh_region_dim_at(r, c);
                }
            }
        },
        /** board_view.gd:999-1019 (PANDOKU bật meow_feedback = 3, anh 02/11: tiếng gấu con khi đặt đúng). */
        _resolve_meow_kind: function (source) {
            var cfg = typeof MDAB !== 'undefined' ? MDAB.meow_feedback : null;
            if (!cfg || !cfg.is_enabled()) return MEOW_NONE;
            if (source === ChangeSource.PREFILL) {                     // gấu đặt sẵn: không kêu, đếm để trừ khỏi thứ tự
                this._meow_prefill_cat_count += 1;
                return MEOW_NONE;
            }
            if (source === ChangeSource.RESTORE) return MEOW_NONE;
            var cat_on_board = this._count_cells_in_state(CAT);
            if (!this._meow_include_last_cat && cat_on_board + 1 >= this._puzzle_size) return MEOW_NONE;   // con cuối: tiếng thắng
            return cfg.get_meow_kind(cat_on_board + 1 - this._meow_prefill_cat_count);
        },
        get_puzzle_size: function () { return this._puzzle_size; },          // :1022-1023
        get_regions: function () { return this._regions; },                  // :1028-1029
        /** board_view.gd:1034-1037 */
        get_cell_state: function (r, c) {
            if (r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size || !this._cells.length) return EMPTY;
            return this._cells[r][c].get_state();
        },
        /** board_view.gd:1040-1042 */
        is_cat_visual_revealed: function (row, col) {
            var cell = this.get_cell_view(row, col);
            return !!cell && cell.is_cat_visual_revealed();
        },
        /** board_view.gd:1046-1063 — ERROR không anim (khôi phục / dựng lại). */
        mark_cell_error: function (r, c, source) {
            if (source === undefined) source = ChangeSource.USER_ACTION;
            if (!this._cells.length || r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return;
            var cur = this._cells[r][c].get_state();
            if (cur === LOCKED_MARK) return;
            if (this._solution_cols.length && r < this._solution_cols.length && trunc(+this._solution_cols[r]) === c) {
                vlog('[BoardView] mark_cell_error at solution cell (' + r + ',' + c + ')');
                return;
            }
            this._cells[r][c].change_state({ state: ERROR, play_anim: false,
                apply_eliminate_effect: _should_apply_eliminate_effect(source) });
            if (cur !== ERROR) this.node.emit('cell_state_changed', r, c, ERROR, source);   // + Tracker: bỏ
        },
        /** board_view.gd:1066-1081 — ERROR có anim + tiếng MARK_WRONG. */
        play_error_feedback: function (r, c, source) {
            if (source === undefined) source = ChangeSource.USER_ACTION;
            if (!this._cells.length || r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return;
            var cur = this._cells[r][c].get_state();
            if (cur === LOCKED_MARK) return;
            if (this._solution_cols.length && r < this._solution_cols.length && trunc(+this._solution_cols[r]) === c) {
                vlog('[BoardView] play_error_feedback at solution cell (' + r + ',' + c + ')');
                return;
            }
            this._cells[r][c].change_state({ state: ERROR, apply_eliminate_effect: _should_apply_eliminate_effect(source) });
            if (cur !== ERROR) this.node.emit('cell_state_changed', r, c, ERROR, source);   // + Tracker: bỏ
        },
        /** board_view.gd:1096-1129 — bàn thắng: mọi mèo nảy lại, tiếng ALL_CLEARED (win_red_mark 0: X đỏ giữ nguyên). */
        replay_all_cat_appear: function (cat_spine_anim) {
            if (cat_spine_anim === undefined) cat_spine_anim = '';
            if (!this._cells.length) return;
            this.hold_cats_batching_off_for_win();
            if (this._region_dim_enabled) this._reset_all_cell_dim(true);
            MDSound.play('ALL_CLEARED');
            var fade_error_marks = false;                  // win_red_mark.should_fade_error_marks_to_white_on_win()
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) {
                    var cell = this._cells[r][c], st = cell.get_state();
                    if (st === CAT) cell.force_play_appear(r === this._last_cat_cell.x && c === this._last_cat_cell.y, '', cat_spine_anim);
                    else if (fade_error_marks && st === ERROR) cell.play_win_error_mark_to_white();
                }
            }
        },
        /** board_view.gd:1159-1169 — exclude {x: hàng, y: cột}. */
        play_found_blink_all: function (anim_name, exclude) {
            if (anim_name === undefined) anim_name = '';
            var ex = cellPos(exclude);
            if (!this._cells.length) return;
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) {
                    if (r === ex.x && c === ex.y) continue;
                    var cell = this._cells[r][c];
                    if (cell.get_state() === CAT) cell.play_found_blink(anim_name);
                }
            }
        },
        /** board_view.gd:1173-1180 */
        play_cat_cry_loop_all: function () {
            this._each_cat(function (cell) { cell.play_cry_loop(); });
        },
        /** board_view.gd:1183-1190 */
        play_cat_frustrated_all: function () {
            this._each_cat(function (cell) { cell.play_frustrated_once(); });
        },
        /** board_view.gd:1193-1200 */
        revive_all_cat_to_idle: function () {
            this._each_cat(function (cell) { cell.revive_to_idle(); });
        },
        /** board_view.gd:1205-1213 */
        get_board: function () {
            var board = [];
            for (var r = 0; r < this._puzzle_size; r++) {
                var row = [];
                for (var c = 0; c < this._puzzle_size; c++) row.push(this._cells[r][c].get_state());
                board.push(row);
            }
            return board;
        },
        /** board_view.gd:1217-1236 — ERROR / LOCKED_MARK -> MARK, ô nháp -> EMPTY. */
        get_cell_state_folded_board: function () {
            var board = [];
            for (var r = 0; r < this._puzzle_size; r++) {
                var row = [];
                for (var c = 0; c < this._puzzle_size; c++) {
                    var s = this._cells[r][c].get_state();
                    if (s === ERROR || s === LOCKED_MARK) row.push(MARK);
                    else if (CS.is_draft(s)) row.push(EMPTY);
                    else row.push(s);
                }
                board.push(row);
            }
            return board;
        },
        /** board_view.gd:1239-1242 */
        is_cell_error: function (r, c) {
            if (!this._cells.length || r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return false;
            return this._cells[r][c].get_state() === ERROR;
        },
        count_error_cells: function () { return this._count_cells_in_state(ERROR); },            // :1245-1246
        /** board_view.gd:1250-1251 */
        count_mark_cells: function () { return this._count_cells_in_state(MARK) + this._count_cells_in_state(LOCKED_MARK); },
        /** board_view.gd:1254-1262 */
        count_empty_cells: function () {
            if (!this._cells.length) return 0;
            var n = 0;
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) if (CS.is_blank(this._cells[r][c].get_state())) n += 1;
            }
            return n;
        },
        /** board_view.gd:1276-1291 — grid_blast 0: blast_tier() = 0 (grid_blast_config.gd:69-71), không nổ. */
        _try_play_grid_blast: function (r, c, source) {},
        count_cat_cells: function () { return this._count_cells_in_state(CAT); },                // :1295-1296
        /** board_view.gd:1298-1306 */
        _count_cells_in_state: function (state) {
            if (!this._cells.length) return 0;
            var n = 0;
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) if (this._cells[r][c].get_state() === state) n += 1;
            }
            return n;
        },
        /** board_view.gd:1308-1314 */
        get_cell_region_color: function (r, c) {
            if (!this._regions.length || r < 0 || c < 0 || r >= this._puzzle_size || c >= this._puzzle_size) return [1, 1, 1, 1];
            var region_idx = this._regions[r][c], pal = this._region_colors.length;
            var ci = region_idx < this._color_map.length ? this._color_map[region_idx] : (region_idx % pal);
            ci = ci % pal;
            return this._region_colors[ci].slice();
        },
        /** board_view.gd:1316-1319 — CellView (sobj của ô) hoặc null. */
        get_cell_view: function (r, c) {
            if (!this._cells.length || r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return null;
            return this._cells[r][c];
        },
        /** board_view.gd:1328-1338 */
        reveal_hidden_cat: function (r, c, appear_anim, with_particles, with_halo) {
            var cell = this.get_cell_view(r, c);
            if (!cell) return;
            cell.reveal_hidden_cat(appear_anim === undefined ? 'CatIconAppear' : appear_anim, !!with_particles, !!with_halo);
        },
        /** board_view.gd:1343-1347 */
        play_pre_cat_paw: function (r, c, flip) {
            var cell = this.get_cell_view(r, c);
            if (cell) cell.play_pre_cat_paw(!!flip);
        },
        /** board_view.gd:1349-1359 — toạ độ cục bộ (đã chia scale) -> {x: cột, y: hàng}; ngoài lưới {-1, -1}. */
        pointer_to_cell: function (px, py) {
            if (this._puzzle_size === 0) return { x: -1, y: -1 };
            var col = Math.floor((px - this._grid_padding) / this._grid_slot);
            var row = Math.floor((py - this._grid_padding) / this._grid_slot);
            if (row < 0 || row >= this._puzzle_size || col < 0 || col >= this._puzzle_size) return { x: -1, y: -1 };
            return { x: col, y: row };
        },
        /** board_view.gd:1365-1366 — local_pos [x, y]. */
        is_pos_in_extended_hit_area: function (local_pos, slop_px) {
            return new Rect2(-slop_px, -slop_px, this.node.gw + slop_px * 2.0, this.node.gh + slop_px * 2.0).has_point(local_pos);
        },
        /** board_view.gd:1372-1374 — toạ độ canvas [x, y] -> cục bộ của bàn. */
        to_local_touch_pos: function (global_pos) {
            var s = this.node.gsx > 0 ? this.node.gsx : 1.0, g = MDLayout.globalPos(this.node);
            return [(global_pos[0] - g[0]) / s, (global_pos[1] - g[1]) / s];
        },
        /** board_view.gd:1379-1383 — vùng bảo vệ vuốt chỉ vẽ ở lớp debug (bỏ). */
        update_swipe_protection_zone: function (lock) {},
        /** board_view.gd:1522-1528 (debug) */
        toggle_swipe_zone_viz: function () { this._swipe_viz_on = !this._swipe_viz_on; return this._swipe_viz_on; },
        /** board_view.gd:1546-1550 (debug) */
        toggle_swipe_extra_zone_viz: function () { this._extra_zone_viz_on = !this._extra_zone_viz_on; return this._extra_zone_viz_on; },
        /** board_view.gd:1553-1555 (debug) */
        update_swipe_extra_zone_slop: function (slop_px) {},
        /** board_view.gd:1568-1578 — unit_cells: mảng {x: hàng, y: cột}. */
        set_hint_cells: function (unit_cells, key_cell) {
            var i, old = this._hint_unit_cells;
            function has(list, p) {
                for (var k = 0; k < list.length; k++) if (list[k].x === p.x && list[k].y === p.y) return true;
                return false;
            }
            for (i = 0; i < old.length; i++) if (!has(unit_cells, old[i])) this._cells[old[i].x][old[i].y].play_hide_hint();
            for (i = 0; i < unit_cells.length; i++) {
                if (!has(old, unit_cells[i])) this._cells[unit_cells[i].x][unit_cells[i].y].play_hint();
            }
            this._hint_unit_cells = unit_cells;
            this._hint_key_cell = cellPos(key_cell);
        },
        /** board_view.gd:1580-1585 */
        clear_hint_cells: function () {
            for (var i = 0; i < this._hint_unit_cells.length; i++) {
                var p = this._hint_unit_cells[i];
                this._cells[p.x][p.y].play_hide_hint();
            }
            this._hint_unit_cells = [];
            this._hint_key_cell = { x: -1, y: -1 };
        },
        get_hint_cells: function () { return this._hint_unit_cells; },
        /** board_view.gd:1588-1591 */
        get_region_color_index: function (region_idx) {
            if (region_idx < this._color_map.length) return this._color_map[region_idx] % this._region_colors.length;
            return region_idx % this._region_colors.length;
        },
        /** board_view.gd:1594-1598 */
        get_region_color: function (region_idx) {
            var ci = this.get_region_color_index(region_idx);
            return ci < this._region_colors.length ? this._region_colors[ci].slice() : [1, 1, 1, 1];
        },
        /** board_view.gd:1612-1623 */
        set_region_dim_enabled: function (on, animated) {
            this._region_dim_enabled = !!on;
            if (!on) {
                this._region_cells = {};
                this._reset_all_cell_dim(!!animated);
                return;
            }
            this._rebuild_region_cell_index();
            this._refresh_all_region_dim(!!animated);
        },
        refresh_all_region_dim: function () { this._refresh_all_region_dim(); },   // :1628-1629
        /** board_view.gd:1632-1642 */
        _rebuild_region_cell_index: function () {
            this._region_cells = {};
            if (!this._regions.length || !this._cells.length) return;
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) {
                    var rid = trunc(+this._regions[r][c]);
                    (this._region_cells[rid] || (this._region_cells[rid] = [])).push({ x: r, y: c });
                }
            }
        },
        /** board_view.gd:1645-1650 */
        _refresh_region_dim_at: function (r, c, animated) {
            if (!this._region_dim_enabled || !this._regions.length) return;
            if (r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return;
            this._refresh_region_dim(trunc(+this._regions[r][c]), !!animated);
        },
        /** board_view.gd:1674-1688 — cat_found_grid 0: dim_alpha() = ALPHA_NONE. */
        _refresh_region_dim: function (region_idx, animated) {
            if (!this._region_dim_enabled) return;
            if (!this._cells.length || !this._region_cells.hasOwnProperty(region_idx)) return;
            var list = this._region_cells[region_idx], has_cat = false, i;
            for (i = 0; i < list.length; i++) if (this._cells[list[i].x][list[i].y].get_state() === CAT) { has_cat = true; break; }
            var dim = has_cat ? ALPHA_NONE : ALPHA_NONE;
            for (i = 0; i < list.length; i++) this._cells[list[i].x][list[i].y].set_dim_alpha(dim, !!animated);
        },
        /** board_view.gd:1692-1697 */
        _refresh_all_region_dim: function (animated) {
            if (!this._region_dim_enabled) return;
            for (var rid in this._region_cells) {
                if (this._region_cells.hasOwnProperty(rid)) this._refresh_region_dim(+rid, animated);
            }
        },
        /** board_view.gd:1703-1706 */
        _reset_all_cell_dim: function (animated) {
            this._each_cell(function (cell) { cell.set_dim_alpha(ALPHA_NONE, !!animated); });
        },
        /** board_view.gd:1711-1714 */
        _reset_all_cell_grid_blast: function () {
            this._each_cell(function (cell) { cell.reset_grid_blast(); });
        },
        /** board_view.gd:1719-1728 */
        get_region_cell_count: function (r, c) {
            if (!this._regions.length || r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return 0;
            var rid = trunc(+this._regions[r][c]), n = 0;
            for (var rr = 0; rr < this._puzzle_size; rr++) {
                for (var cc2 = 0; cc2 < this._puzzle_size; cc2++) if (trunc(+this._regions[rr][cc2]) === rid) n += 1;
            }
            return n;
        },
        /** board_view.gd:1731-1742 */
        is_region_ever_marked_x: function (r, c) { return this._region_any(r, c, 'has_ever_marked_x'); },
        /** board_view.gd:1745-1756 */
        is_region_ever_errored: function (r, c) { return this._region_any(r, c, 'has_ever_errored'); },
        _region_any: function (r, c, fn) {
            if (!this._regions.length || !this._cells.length || r < 0 || r >= this._puzzle_size || c < 0 || c >= this._puzzle_size) return false;
            var rid = trunc(+this._regions[r][c]);
            for (var rr = 0; rr < this._puzzle_size; rr++) {
                for (var cc2 = 0; cc2 < this._puzzle_size; cc2++) {
                    if (trunc(+this._regions[rr][cc2]) !== rid) continue;
                    if (this._cells[rr][cc2][fn]()) return true;
                }
            }
            return false;
        },
        /** board_view.gd:1759-1766 */
        play_r2_preview_cell: function (r, c) { this.play_r2_preview_cell_delayed(r, c, 0.0); },
        play_r2_preview_cell_delayed: function (r, c, delay) {
            if (r >= 0 && r < this._cells.length && c >= 0 && c < this._cells[r].length) this._cells[r][c].play_r2_preview(delay || 0);
        },
        /** board_view.gd:1770-1774 — nhãn toạ độ debug (bỏ). */
        toggle_coords: function () {},
        /** board_view.gd:1813-1821 */
        apply_compensated_cell_corner_radius: function () {
            var s = this.node.gsx, sz = this._puzzle_size;
            if (s <= 0 || !this._cells.length) return;
            this._each_cell(function (cell) { cell.set_corner_radius_compensated(s, sz); });
        },
        /** board_view.gd:1841-1843 — lưới phủ chỉ có ở single line. */
        on_board_entry_started: function (sync_total_dur) {},

        // ---------------------------------------------------------------- chạm
        /** board_view.gd:1859-1861 */
        set_touch_enabled: function (enabled) {
            this._touch_token += 1;
            this._touch_enabled = !!enabled;
        },
        is_touch_enabled: function () { return this._touch_enabled; },        // :1863-1864
        /** board_view.gd:1871-1882 */
        disable_touch_for: function (sec) {
            this.set_touch_enabled(false);
            var self = this, tok = this._touch_token;
            MDUI.after(sec, function () {
                if (self.node._gdead) return;
                if (tok !== self._touch_token) return;
                self._touch_enabled = true;
            });
        },
        /**
         * _gui_input (board_view.gd:1884-1903) + _input kéo (:1905-1919; chuột giữ trái đi qua mouse_focus là bàn).
         * Trang gốc tự bắt chạm ở _input (base_game_page.gd:4455-4587) và set_input_as_handled -> các signal này hầu như
         * không phát; vẫn giữ như gốc.
         */
        _gui_input: function (e) {
            var pos = [e.x, e.y];
            if (e.type === 'motion') {
                // _input (:1905-1919): tắt chạm thì bỏ qua nhưng giữ _dragging
                if (this._touch_enabled && this._dragging) this.node.emit('cell_drag_over', pos);
                return false;
            }
            if (!this._touch_enabled) { this._dragging = false; return false; }
            if (e.type === 'press') {
                if (this.pointer_to_cell(e.x, e.y).x >= 0) {
                    this._dragging = true;
                    this.node.emit('cell_drag_start', pos);
                } else {
                    this._dragging = false;
                }
            } else if (e.type === 'release') {
                this._dragging = false;
                this.node.emit('cell_drag_end', pos);
            }
            return false;
        },

        // ---------------------------------------------------------------- tiện ích
        _each_cell: function (fn) {
            for (var r = 0; r < this._cells.length; r++) for (var c = 0; c < this._cells[r].length; c++) fn(this._cells[r][c], r, c);
        },
        _each_cat: function (fn) {
            if (!this._cells.length) return;
            for (var r = 0; r < this._puzzle_size; r++) {
                for (var c = 0; c < this._puzzle_size; c++) {
                    var cell = this._cells[r][c];
                    if (cell.get_state() === CAT) fn(cell);
                }
            }
        }
    };
    MDLayout.script('scripts/module/gameplay/view/board_view.gd', BoardView);

    // ================================================================== BoardOuterGlow
    var PREVIEW_BOARD_SIZE = [1008.0, 1008.0];         // board_outer_glow.gd:11
    var DEFAULT_PROFILE_SPAN_PX = 64.0;                // :12
    /** board_outer_glow.gd:264-292 (static) — có tab (normal_top_ui 8 / 9) mới khác rỗng. */
    function compute_tab_layout(board_rect, tab_rect, span, side_inset, corner_radius, fillet_radius, fillet_baseline) {
        var has_tab = tab_rect.w > 0.0 && tab_rect.h > 0.0;
        if (!has_tab) {
            return { has_tab: false, panel_rect: new Rect2(0, 0, 0, 0), center_shift: [0, 0], tab_rect_px: new Rect2(0, 0, 0, 0),
                flare_baseline_px: 0.0 };
        }
        var panel_rect = board_rect.merge(tab_rect).grow(span);
        var bc = board_rect.get_center();
        var center_shift = [(bc[0] - panel_rect.x) - panel_rect.w * 0.5, (bc[1] - panel_rect.y) - panel_rect.h * 0.5];
        var baseline_y = tab_rect.y + fillet_baseline;
        var white_left = tab_rect.x + side_inset, white_right = tab_rect.end[0] - side_inset;
        var white_top = tab_rect.y, white_bottom = baseline_y + corner_radius + fillet_radius;
        var tab_px = new Rect2(white_left - panel_rect.x, white_top - panel_rect.y, white_right - white_left, white_bottom - white_top);
        return { has_tab: true, panel_rect: panel_rect, center_shift: center_shift, tab_rect_px: tab_px,
            flare_baseline_px: baseline_y - panel_rect.y };
    }

    function BoardOuterGlow(node) {
        this.node = node;
        this.glow_profile = node.P.glow_profile || null;   // Texture2D {$} (@export, :20-24)
        this._shader_material = null;
        this._board_view = null;                           // node BoardView
        this._initial_color = [1, 1, 1, 1];
        this._tab = null;
        this._tab_side_inset = 0.0;
        this._tab_corner_radius = 0.0;
        this._tab_fillet_radius = 0.0;
        this._tab_fillet_baseline_y = 0.0;
        this._sync_q = null;
        this._on_rect = null;
        this._on_tab = null;
    }
    BoardOuterGlow.prototype = {
        /** board_outer_glow.gd:50-67 */
        _ready: function () {
            var n = this.node;
            n.mouse = 2;                                   // MOUSE_FILTER_IGNORE
            this._initial_color = MDLayout.colorOf(n.P.color, [1, 1, 1, 1]).slice();
            var m = n.P.material ? n.res(n.P.material) : null;
            this._shader_material = m && m.k === 'mat' ? m : null;
            if (!this._shader_material) { vlog('BoardOuterGlow: ShaderMaterial chưa cấu hình.'); return; }
            this._apply_profile();
            var bv = n.find('../BoardView');
            this._board_view = bv ? (bv.lazy ? bv.need() : bv) : null;
            if (!this._board_view || !this._board_view.sobj || !this._board_view.sobj._isBoardView) {
                this._board_view = null;
                vlog('BoardOuterGlow: không có BoardView cùng cha.');
            } else {
                this._connect_board_view();
            }
            this._sync_geometry();
        },
        /** _exit_tree (:70-72) — trang gọi khi gỡ. */
        _exit_tree: function () {
            this._disconnect_board_view();
            this._disconnect_tab();
        },
        /** set glow_profile (:20-24) */
        set_glow_profile: function (tex) {
            this.glow_profile = tex;
            this._apply_profile();
            this._queue_geometry_sync();
        },
        /** board_outer_glow.gd:90-103 — tab: node Control cùng cha với BoardView (null = bỏ). */
        set_top_tab: function (tab, side_inset_px, corner_radius_px, fillet_radius_px, fillet_baseline_px) {
            if (tab && this._board_view && tab.gParent !== this._board_view.gParent) {
                vlog('BoardOuterGlow: tab phải cùng cha với BoardView, bỏ qua: ' + tab.gName);
                tab = null;
            }
            if (this._tab !== tab) {
                this._disconnect_tab();
                this._tab = tab || null;
                this._connect_tab();
            }
            this._tab_side_inset = side_inset_px || 0.0;
            this._tab_corner_radius = corner_radius_px || 0.0;
            this._tab_fillet_radius = fillet_radius_px || 0.0;
            this._tab_fillet_baseline_y = fillet_baseline_px || 0.0;
            this._queue_geometry_sync();
        },
        /** board_outer_glow.gd:119-120 — giữ alpha hiện tại. */
        set_glow_color: function (new_color) {
            var cur = MDLayout.colorOf(this.node.P.color, [1, 1, 1, 1]);
            this.node.setProp('color', { c: [new_color[0], new_color[1], new_color[2], cur[3]] });
        },
        /** board_outer_glow.gd:129-130 */
        reset_glow_color: function () {
            var cur = MDLayout.colorOf(this.node.P.color, [1, 1, 1, 1]), ic = this._initial_color;
            this.node.setProp('color', { c: [ic[0], ic[1], ic[2], cur[3]] });
        },
        /** board_outer_glow.gd:134-135 */
        sync_to_board: function () { this._sync_geometry(); },
        /** board_outer_glow.gd:138-144 — item_rect_changed (BoardView phát mỗi khung khi rect đổi) + background_rect_changed. */
        _connect_board_view: function () {
            var self = this, bv = this._board_view;
            if (!bv || bv._gdead || this._on_rect) return;
            this._on_rect = function () { self._on_board_rect_changed(); };
            bv.on('item_rect_changed', this._on_rect);
            bv.on('background_rect_changed', this._on_rect);
        },
        _disconnect_board_view: function () {
            var bv = this._board_view;
            if (!bv || !this._on_rect) return;
            bv.off('item_rect_changed', this._on_rect);
            bv.off('background_rect_changed', this._on_rect);
            this._on_rect = null;
        },
        _on_board_rect_changed: function () { this._queue_geometry_sync(); },   // :156-157
        /** board_outer_glow.gd:160-166 — MDLayout: resized + visibility_changed. */
        _connect_tab: function () {
            var self = this, t = this._tab;
            if (!t || t._gdead) return;
            this._on_tab = function () { self._on_tab_changed(); };
            t.on('resized', this._on_tab);
            t.on('visibility_changed', this._on_tab);
        },
        _disconnect_tab: function () {
            var t = this._tab;
            if (!t || !this._on_tab) return;
            t.off('resized', this._on_tab);
            t.off('visibility_changed', this._on_tab);
            this._on_tab = null;
        },
        _on_tab_changed: function () { this._queue_geometry_sync(); },     // :178-179
        /** board_outer_glow.gd:182-184 — call_deferred (gộp các lần gọi trong cùng khung). */
        _queue_geometry_sync: function () {
            var self = this;
            if (this._sync_q || this.node._gdead) return;
            this._sync_q = MDUI.after(0, function () {
                self._sync_q = null;
                if (!self.node._gdead) self._sync_geometry();
            });
        },
        /** board_outer_glow.gd:187-248 */
        _sync_geometry: function () {
            if (!this._shader_material) return;
            var n = this.node;
            var visible_size = PREVIEW_BOARD_SIZE.slice(), board_origin = [0, 0], corner_radius = BOARD_BG_CORNER_RADIUS;
            var bvn = this._board_view, has_board = !!(bvn && !bvn._gdead);
            if (has_board) {
                var bv = bvn.sobj, sx = Math.abs(bvn.gsx), sy = Math.abs(bvn.gsy);
                var bg = bv.get_board_background_rect_local();
                visible_size = [bg.w * sx, bg.h * sy];
                board_origin = [bvn.gx + bg.x * sx, bvn.gy + bg.y * sy];
                corner_radius = bv.get_board_background_corner_radius_px();
            }
            if (visible_size[0] <= 0.0 || visible_size[1] <= 0.0) return;
            var span = this._profile_span_px();
            var tab_rect = new Rect2(0, 0, 0, 0), t = this._tab;
            if (has_board && t && !t._gdead && t.gvis) tab_rect = new Rect2(t.gx, t.gy, t.gw, t.gh);
            var layout = compute_tab_layout(new Rect2(board_origin[0], board_origin[1], visible_size[0], visible_size[1]),
                tab_rect, span, this._tab_side_inset, this._tab_corner_radius, this._tab_fillet_radius, this._tab_fillet_baseline_y);
            var panel_size, pos;
            if (layout.has_tab) {
                pos = layout.panel_rect.position.slice();
                panel_size = layout.panel_rect.size.slice();
            } else {
                panel_size = [visible_size[0] + span * 2.0, visible_size[1] + span * 2.0];
                pos = has_board ? [board_origin[0] - span, board_origin[1] - span] : [0, 0];
            }
            n.setProp('position', pos);
            n.setProp('size', panel_size);
            n.setProp('pivot_offset', [0, 0]);
            // shader tab (board_outer_glow_tab.gdshader, :231-234) chỉ khi có tab — normal_top_ui 6 không có
            MDLayout.setShaderParam(n, 'panel_size_px', panel_size);
            MDLayout.setShaderParam(n, 'board_size_px', visible_size);
            MDLayout.setShaderParam(n, 'corner_radius_px', corner_radius);
            MDLayout.setShaderParam(n, 'profile_span_px', span);
            if (layout.has_tab) {
                var tp = layout.tab_rect_px;
                MDLayout.setShaderParam(n, 'board_center_shift_px', layout.center_shift);
                MDLayout.setShaderParam(n, 'tab_rect_px', { t: 'Vector4', v: [tp.x, tp.y, tp.w, tp.h] });
                MDLayout.setShaderParam(n, 'tab_corner_radius_px', this._tab_corner_radius);
                MDLayout.setShaderParam(n, 'tab_fillet_radius_px', this._tab_fillet_radius);
                MDLayout.setShaderParam(n, 'tab_flare_baseline_px', layout.flare_baseline_px);
            }
        },
        /** board_outer_glow.gd:295-297 */
        _apply_profile: function () {
            if (this._shader_material) MDLayout.setShaderParam(this.node, 'glow_profile', this.glow_profile);
        },
        /** board_outer_glow.gd:300-303 — cao ảnh profile (et_line_004.png 64 px). */
        _profile_span_px: function () {
            if (this.glow_profile) {
                var r = this.node.res(this.glow_profile);
                return Math.max(MDLayout.texSize(r)[1], 1.0);
            }
            return DEFAULT_PROFILE_SPAN_PX;
        }
    };
    MDLayout.script('scripts/module/gameplay/view/board_outer_glow.gd', BoardOuterGlow);

    // ================================================================== LineCrossConnector
    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    function LineCrossConnector(node) {
        var P = node.P;
        this.node = node;
        this.line_texture = P.line_texture || null;                       // @export (:6)
        // line_display_height (:7) nằm ở node.P (track bezier ".:line_display_height" của 'appear' ghi vào đó)
        if (typeof P.line_display_height !== 'number') P.line_display_height = 32.0;
        this.line_end_extension = num(P.line_end_extension, 0.0);         // :8
        this.midpoint_offset = P.midpoint_offset ? P.midpoint_offset.slice() : [0, 0];   // :11
        this.rotate_midpoint_with_line = !!P.rotate_midpoint_with_line;   // :12
        this.midpoint_animation_name = P.midpoint_animation_name || '';   // :13
        this.autoplay = P.autoplay !== false;                             // :16
        this._is_playing = false;
        this._line_tex_set = false;
    }
    LineCrossConnector.prototype = {
        /** line_cross_connector.gd:27-30 */
        _ready: function () {
            var n = this.node, self = this;
            this._point_a = n.find('A');
            this._point_b = n.find('B');
            this._line = n.find('Line');
            this._midpoint_slot = n.find('MidpointSlot');
            var an = n.find('AnimationPlayer');
            this._anim_player = an ? an.anim() : null;
            this._drop_unresolved_tracks();
            this._is_playing = this.autoplay;
            this._update_layout();
            this._apply_visibility();
            n.setProcess(function () { self._update_layout(); });          // _process (:33-34)
        },
        /**
         * Track trỏ node không có bị Godot bỏ qua lúc chạy (AnimationMixer chỉ cảnh báo trong editor): 'appear' có
         * "MidpointSlot/Crosses/RedCross/NinePatchRect2:size:x" (sai đường dẫn; khoá duy nhất 30 = bề ngang sẵn có của
         * NinePatchRect2 nên sửa hay bỏ đều như nhau). Bỏ track đó khỏi bản animation của player này.
         */
        _drop_unresolved_tracks: function () {
            var p = this._anim_player;
            if (!p) return;
            var root = p.root();
            for (var name in p.lib) {
                if (!p.lib.hasOwnProperty(name)) continue;
                var a = p.lib[name], keep = [], dropped = false;
                for (var i = 0; i < a.tracks.length; i++) {
                    var tr = a.tracks[i], path = tr.path || '', colon = path.indexOf(':');
                    var np = colon >= 0 ? path.substring(0, colon) : path;
                    if (root && root.find(np || '.')) keep.push(tr); else dropped = true;
                }
                if (!dropped) continue;
                var copy = {}, k;
                for (k in a) if (a.hasOwnProperty(k)) copy[k] = a[k];
                copy.tracks = keep;
                p.lib[name] = copy;
                if (p._cache) delete p._cache[name];
            }
        },
        /** line_cross_connector.gd:38-40 — toạ độ cục bộ [x, y]. */
        setup_points: function (a_local, b_local) {
            this._point_a.setProp('position', a_local.slice());
            this._point_b.setProp('position', b_local.slice());
        },
        /** line_cross_connector.gd:43-47 */
        play_effect: function () {
            this._is_playing = true;
            this._update_layout();
            this._apply_visibility();
            this._play_midpoint_animation();
        },
        regenerate: function () { this.play_effect(); },                  // :51-52
        /** line_cross_connector.gd:55-57 */
        stop_effect: function () {
            this._is_playing = false;
            this._apply_visibility();
        },
        get_midpoint_slot: function () { return this._midpoint_slot; },   // :60-61
        is_playing: function () { return this._is_playing; },
        /** line_cross_connector.gd:64-94 */
        _update_layout: function () {
            var a = this._point_a, b = this._point_b, line = this._line, slot = this._midpoint_slot;
            if (!a || !b || a._gdead || b._gdead) return;
            var start = a.getProp('position'), finish = b.getProp('position');
            var mid = [start[0] + (finish[0] - start[0]) * 0.5, start[1] + (finish[1] - start[1]) * 0.5];
            var dx = finish[0] - start[0], dy = finish[1] - start[1];
            var distance = Math.sqrt(dx * dx + dy * dy);
            var zero = Math.abs(distance) < 0.00001;                      // is_zero_approx
            var angle = !zero ? Math.atan2(dy, dx) : 0.0;
            setIf(slot, 'position', [mid[0] + this.midpoint_offset[0], mid[1] + this.midpoint_offset[1]]);
            setIf(slot, 'rotation', this.rotate_midpoint_with_line ? angle : 0.0);
            if (!this._line_tex_set || line.get('texture') !== this.line_texture) {
                line.setProp('texture', this.line_texture);
                this._line_tex_set = true;
            }
            setIf(line, 'position', mid);
            if (!this.line_texture || zero) {
                setIf(line, 'visible', false);
                return;
            }
            var ts = MDLayout.texSize(this.node.res(this.line_texture));
            var display_length = Math.max(distance + this.line_end_extension * 2.0, 0.0);
            var h = num(this.node.P.line_display_height, 32.0);
            setIf(line, 'rotation', angle);
            setIf(line, 'scale', [display_length / Math.max(ts[0], 1.0), h / Math.max(ts[1], 1.0)]);
            setIf(line, 'visible', this._is_playing);
        },
        /** line_cross_connector.gd:97-100 */
        _apply_visibility: function () {
            var shown = this._is_playing;
            this._midpoint_slot.setProp('visible', shown);
            this._line.setProp('visible', shown && !!this.line_texture);
        },
        /** line_cross_connector.gd:103-109 */
        _play_midpoint_animation: function () {
            var name = this.midpoint_animation_name;
            if (!name || !this._anim_player) return;
            if (!this._anim_player.has(name)) { vlog('LineCrossConnector: không thấy animation điểm giữa ' + name); return; }
            this._anim_player.play(name);
        }
    };
    /** setProp khi giá trị khác (tránh tính lại transform mỗi khung). */
    function setIf(n, prop, v) {
        if (!n) return;
        var cur = n.getProp(prop);
        if (v && v.length === 2 && cur && cur.length === 2) {
            if (cur[0] === v[0] && cur[1] === v[1]) return;
        } else if (cur === v) return;
        n.setProp(prop, v);
    }
    MDLayout.script('scripts/module/game/view/line_cross_connector.gd', LineCrossConnector);

    return {
        BoardView: BoardView,
        BoardOuterGlow: BoardOuterGlow,
        LineCrossConnector: LineCrossConnector,
        Rect2: Rect2,
        ChangeSource: ChangeSource,
        BOARD_PADDING: BOARD_PADDING,
        CELL_PX: CELL_PX,
        CELL_GAP: CELL_GAP,
        SLOT_PX: SLOT_PX,
        BOARD_BG_CORNER_RADIUS: BOARD_BG_CORNER_RADIUS,
        CAT_SPINE_PREWARM_MAX: CAT_SPINE_PREWARM_MAX,
        REGION_HEX: REGION_HEX,
        PATTERN_ICONS: PATTERN_ICONS,
        intrinsic_size_for: intrinsic_size_for,
        resolve_region_palette: resolve_region_palette,
        source_name: source_name,
        should_apply_eliminate_effect: _should_apply_eliminate_effect,
        pattern_color_for: patternColorFor,
        compute_tab_layout: compute_tab_layout
    };
})();
