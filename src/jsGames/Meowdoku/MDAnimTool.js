// FILE: src/jsGames/Meowdoku/MDAnimTool.js
/**
 * MDAnimTool — hiệu ứng bàn vào (intro) của trang chơi: port của
 * assets/effect/effectscripts/AnimationTool/Script/BoardContainerCell_01.gd (script của node Root trong game_page /
 * daily_game_page). Nạp sau MDLayout, MDTween, MDUI, MDCellView.
 *
 * Đối tượng script: rootNode.sobj (BoardContainerCell_01). board_view = node đích (P.board_view = "VBoxContainer/
 * BoardContainer": KHUNG chứa BoardView, không phải BoardView). Các trường g3_* giữ tên @export gốc (trang gốc đọc / ghi
 * trực tiếp, base_game_page.gd:3020-3036); đường cong tuỳ chỉnh = tài nguyên curve của layout {k:'curve', pts, n}.
 * Signal: rootNode.emit('animation_finished') khi ô mờ xong + khung xong (gốc :207-209).
 *
 * Chạy: ô xếp theo vị trí (hàng rồi cột), vòng chéo ring = cột + (n - 1 - hàng) (ô dưới trái trước), ô bắt đầu lúc
 * g3_list_delay + ring * g3_diag_interval; mỗi khung đặt alpha ô (ease g3_fade_ease) + scale ô (đường cong), alpha khung
 * (g3_container_fade_ease) + scale khung (g3_scale_curve, pivot giữa). Tự chạy khi số ô của bàn đổi (child_order_changed
 * do MDBoardView phát) nếu auto_play.
 * A/B control: board_intro 4 (PATTERN_SWEEP_RETEST) -> is_pattern_first_intro() false (board_intro_config.gd:28-29);
 * game_grid_ui 0 -> không single line / reduce spacing (đường cong riêng :171-179 không dùng).
 * Bỏ: nút editor (Play / Reset / preset .cfg), print [BoardIntro] bản debug.
 */
var MDAnimTool = (function () {
    // AutoAnimCurve.EaseType (AnimationTool/Script/AutoAnimcurve.gd:11-23)
    var EaseType = { CUSTOM: 0, LINEAR: 1, SINE_IN: 2, SINE_OUT: 3, SINE_IN_OUT: 4, QUAD_IN: 5, QUAD_OUT: 6,
        QUAD_IN_OUT: 7, CUBIC_IN: 8, CUBIC_OUT: 9, CUBIC_IN_OUT: 10, QUART_IN: 11, QUART_OUT: 12, QUART_IN_OUT: 13,
        QUINT_IN: 14, QUINT_OUT: 15, QUINT_IN_OUT: 16, EXPO_IN: 17, EXPO_OUT: 18, EXPO_IN_OUT: 19, CIRC_IN: 20,
        CIRC_OUT: 21, CIRC_IN_OUT: 22, BACK_IN: 23, BACK_OUT: 24, BACK_IN_OUT: 25, ELASTIC_IN: 26, ELASTIC_OUT: 27,
        ELASTIC_IN_OUT: 28, BOUNCE_IN: 29, BOUNCE_OUT: 30, BOUNCE_IN_OUT: 31 };
    var ActiveGroup = { NONE: 0, GROUP_3: 1 };         // :12 (.tscn ghi 3: khác NONE nên chạy như GROUP_3)
    var _CAT_BATCH_LAYER_NAME = 'CatBatchLayer';       // :441
    var _PATTERN_FIRST_ADVANCE_SEC = 0.5;              // :125
    var PATTERN_FIRST_INTRO = false;                   // ABTestManager.board_intro.is_pattern_first_intro() (board_intro 4)

    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    function bool(v, dv) { return typeof v === 'boolean' ? v : dv; }
    function clampf(x, a, b) { return x < a ? a : (x > b ? b : x); }
    function lerpf(a, b, t) { return a + (b - a) * t; }
    function vlog(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    function alive(n) { return !!(n && !n._gdead); }

    // ------------------------------------------------------------------ Curve.sample (scene/resources/curve.cpp)
    /** Tài nguyên curve của layout {k:'curve', pts:[[x, y], tiếp tuyến trái, phải, kiểu trái, kiểu phải, ...]}. */
    function curveOf(r) {
        if (!r || r.k !== 'curve') return null;
        if (r._mdac) return r._mdac;
        var pts = r.pts || [], x = [], y = [], lt = [], rt = [];
        for (var i = 0; i + 4 < pts.length; i += 5) {
            var p = pts[i] || [0, 0];
            x.push(+p[0]); y.push(+p[1]); lt.push(+pts[i + 1] || 0); rt.push(+pts[i + 2] || 0);
        }
        r._mdac = { x: x, y: y, lt: lt, rt: rt, n: x.length };
        return r._mdac;
    }
    /** Curve::sample: get_index tìm nhị phân + bezier bậc 3 với điểm điều khiển y +- d/3 * tiếp tuyến. */
    function curveSample(r, off) {
        var c = curveOf(r);
        if (!c || c.n === 0) return 0;
        var X = c.x, Y = c.y, n = c.n;
        if (n === 1) return Y[0];
        var imin = 0, imax = n - 1, i = -1;
        while (imax - imin > 1) {
            var m = (imin + imax) >> 1, a = X[m], b = X[m + 1];
            if (a < off && b < off) imin = m;
            else if (a > off) imax = m;
            else { i = m; break; }
        }
        if (i < 0) i = off > X[imax] ? imax : imin;
        if (i === n - 1) return Y[i];
        var local = off - X[i];
        if (i === 0 && local <= 0) return Y[0];
        var d = X[i + 1] - X[i];
        if (Math.abs(d) < 0.00001) return Y[i + 1];
        local /= d;
        d /= 3.0;
        var y0 = Y[i], y1 = Y[i + 1], yac = y0 + d * c.rt[i], ybc = y1 - d * c.lt[i + 1];
        var omt = 1.0 - local, omt2 = omt * omt, t2 = local * local;      // Math::bezier_interpolate
        return y0 * omt2 * omt + yac * omt2 * local * 3.0 + ybc * omt * t2 * 3.0 + y1 * t2 * local;
    }
    /** :742-754 */
    function _get_trans(e) {
        var T = MDTween.TRANS;
        if (e >= EaseType.SINE_IN && e <= EaseType.SINE_IN_OUT) return T.SINE;
        if (e >= EaseType.QUAD_IN && e <= EaseType.QUAD_IN_OUT) return T.QUAD;
        if (e >= EaseType.CUBIC_IN && e <= EaseType.CUBIC_IN_OUT) return T.CUBIC;
        if (e >= EaseType.QUART_IN && e <= EaseType.QUART_IN_OUT) return T.QUART;
        if (e >= EaseType.QUINT_IN && e <= EaseType.QUINT_IN_OUT) return T.QUINT;
        if (e >= EaseType.EXPO_IN && e <= EaseType.EXPO_IN_OUT) return T.EXPO;
        if (e >= EaseType.CIRC_IN && e <= EaseType.CIRC_IN_OUT) return T.CIRC;
        if (e >= EaseType.BACK_IN && e <= EaseType.BACK_IN_OUT) return T.BACK;
        if (e >= EaseType.ELASTIC_IN && e <= EaseType.ELASTIC_IN_OUT) return T.ELASTIC;
        if (e >= EaseType.BOUNCE_IN && e <= EaseType.BOUNCE_IN_OUT) return T.BOUNCE;
        return T.LINEAR;
    }
    /** :756-761 — (kiểu - SINE_IN) % 3 (chia lấy dư cắt về 0 như GDScript). */
    function _get_ease(e) {
        var off = (e - EaseType.SINE_IN) % 3;
        if (off === 1) return MDTween.EASE.OUT;
        if (off === 2) return MDTween.EASE.IN_OUT;
        return MDTween.EASE.IN;
    }
    /** :735-740 — Tween.interpolate_value(0, 1, t, 1, trans, ease). */
    function _ease_t(t, ease_type, custom_curve) {
        if (ease_type === EaseType.CUSTOM && custom_curve) return curveSample(custom_curve, t);
        if (ease_type === EaseType.LINEAR) return t;
        return MDTween.ease(_get_trans(ease_type), _get_ease(ease_type), t, 1.0);
    }
    function isCell(n) { return !!(n && !n.lazy && n.sobj && n.sobj._isCellView); }

    // ================================================================== BoardContainerCell_01
    function BoardContainerCell_01(node) {
        var P = node.P;
        this.node = node;
        function crv(v) { return v && v.$ !== undefined ? node.res(v) : (v || null); }
        this.board_view = null;                                        // :21-26 (gán trong _ready)
        this.auto_play = bool(P.auto_play, true);                      // :28
        this.active_group = num(P.active_group, ActiveGroup.GROUP_3);  // :31
        this.g3_preset_path = P.g3_preset_path || '';                  // :46 (chỉ editor)
        this.g3_list_delay = num(P.g3_list_delay, 0.0);                // :51
        this.g3_container_fade_enabled = bool(P.g3_container_fade_enabled, false);   // :54
        this.g3_container_fade_duration = num(P.g3_container_fade_duration, 0.5);    // :55
        this.g3_container_fade_ease = num(P.g3_container_fade_ease, EaseType.SINE_OUT);   // :56
        this.g3_container_fade_custom_curve = crv(P.g3_container_fade_custom_curve);     // :57
        this.g3_scale_enabled = bool(P.g3_scale_enabled, false);       // :60
        this.g3_scale_duration = num(P.g3_scale_duration, 0.5);        // :61
        this.g3_scale_from = num(P.g3_scale_from, 0.85);               // :62
        this.g3_scale_curve = num(P.g3_scale_curve, EaseType.BACK_OUT);   // :63
        this.g3_scale_custom_curve = crv(P.g3_scale_custom_curve);    // :64
        this.g3_translation_enabled = bool(P.g3_translation_enabled, false);   // :67
        this.g3_translation_duration = num(P.g3_translation_duration, 0.5);    // :68
        this.g3_translation_offset_x = num(P.g3_translation_offset_x, 0.0);    // :69
        this.g3_translation_offset_y = num(P.g3_translation_offset_y, 0.0);    // :70
        this.g3_translation_curve_x = num(P.g3_translation_curve_x, EaseType.SINE_OUT);   // :71
        this.g3_translation_custom_curve_x = crv(P.g3_translation_custom_curve_x);       // :72
        this.g3_translation_curve_y = num(P.g3_translation_curve_y, EaseType.SINE_OUT);   // :73
        this.g3_translation_custom_curve_y = crv(P.g3_translation_custom_curve_y);       // :74
        this.g3_diag_interval = num(P.g3_diag_interval, 0.12);         // :78
        this.g3_cell_fade_duration = num(P.g3_cell_fade_duration, 0.3);   // :81
        this.g3_fade_ease = num(P.g3_fade_ease, EaseType.SINE_OUT);    // :82
        this.g3_fade_custom_curve = crv(P.g3_fade_custom_curve);      // :83
        this.g3_cell_scale_enabled = bool(P.g3_cell_scale_enabled, false);   // :86
        this.g3_cell_scale_duration = num(P.g3_cell_scale_duration, 0.3);    // :87
        this.g3_cell_scale_from = num(P.g3_cell_scale_from, 0.7);      // :88
        this.g3_cell_scale_curve = num(P.g3_cell_scale_curve, EaseType.BACK_OUT);   // :89
        this.g3_cell_scale_custom_curve = crv(P.g3_cell_scale_custom_curve);       // :90
        this._cells = [];
        this._rings = [];
        this._special_flags = [];
        this._elapsed = 0.0;
        this._origin_pos = [0, 0];
        this._param_hash = '';
        this._play_scheduled = false;
        this._last_cell_count = -1;
        this._animation_finished_emitted = false;
        this._special_region_map = [];
        this._special_region_ids = {};
        this._pattern_first_active = false;
        this._pattern_first_regular_ring_origin = 0;
        this._pattern_first_phase_duration = 0.0;
        this._conn = [];                                               // node đã nối child_order_changed
        this._extra_fade = [];                                         // PANDOKU: node mờ cùng khung bàn (khung tre)
        var self = this;
        this._on_changed = function () { self._on_board_changed(); };
        this._proc = function (dt) { self._process(dt); };
    }
    BoardContainerCell_01.prototype = {
        /** :130-136 */
        _ready: function () {
            var bvp = this.node.P.board_view;
            var bv = bvp && bvp.np !== undefined ? this.node.find(bvp.np) : null;
            this.set_board_view(bv ? (bv.lazy ? bv.need() : bv) : null);
            this.set_process(false);
            this._pre_hide_board();
            if (this.auto_play) this._connect_board_signals();
        },
        /** setter board_view (:21-26) */
        set_board_view: function (v) {
            this._disconnect_board_signals();
            this.board_view = v;
            if (this.auto_play) this._connect_board_signals();
        },
        /** set_process(on) của node gốc. */
        set_process: function (on) { this.node.setProcess(on ? this._proc : null); },
        is_processing: function () { return this.node._procFn === this._proc; },

        /** :138-213 */
        _process: function (delta) {
            var h = this._get_param_hash();
            if (h !== this._param_hash) { this.play(); return; }
            if (this.active_group === ActiveGroup.NONE) { this.set_process(false); return; }
            this._elapsed += delta;
            var fade_done = true, cell_scale_done = true, i, s;
            // PANDOKU lag (16/11): ô chưa tới lượt (tiến độ 0) / đã xong (1) giữ nguyên tiến độ giữa hai khung -> khỏi lấy mẫu
            // đường cong + đặt modulate / scale lại (64-100 ô mỗi khung, 15-30 ms JS thông dịch). Mảng nhớ đặt lại ở play().
            var lastF = this._md_fp || (this._md_fp = []), lastS = this._md_sp || (this._md_sp = []);
            for (i = 0; i < this._cells.length; i++) {
                var cell = this._cells[i];
                if (!alive(cell)) continue;
                var t_start = this._cell_start_time(i);
                if (this._elapsed < t_start + this.g3_cell_fade_duration) fade_done = false;
                var fp = clampf((this._elapsed - t_start) / Math.max(this.g3_cell_fade_duration, 0.001), 0.0, 1.0);
                if (lastF[i] !== fp) { lastF[i] = fp; this._set_alpha(cell, _ease_t(fp, this.g3_fade_ease, this.g3_fade_custom_curve)); }
                if (this.g3_cell_scale_enabled) {
                    if (this._elapsed < t_start + this.g3_cell_scale_duration) cell_scale_done = false;
                    var sp = clampf((this._elapsed - t_start) / Math.max(this.g3_cell_scale_duration, 0.001), 0.0, 1.0);
                    if (lastS[i] !== sp) {
                        lastS[i] = sp;
                        // game_grid_ui 0: không single line / reduce spacing (:174-177)
                        s = lerpf(this.g3_cell_scale_from, 1.0, _ease_t(sp, this.g3_cell_scale_curve, this.g3_cell_scale_custom_curve));
                        this._set_scale(cell, [s, s]);
                    }
                }
            }
            var bv = this.board_view, has_bv = alive(bv);
            var container_fade_done = true;
            if (this.g3_container_fade_enabled && has_bv) {
                var cf_el = Math.max(this._elapsed - this.g3_list_delay, 0.0);
                container_fade_done = cf_el >= this.g3_container_fade_duration;
                var cfp = clampf(cf_el / Math.max(this.g3_container_fade_duration, 0.001), 0.0, 1.0);
                this._set_alpha(bv, _ease_t(cfp, this.g3_container_fade_ease, this.g3_container_fade_custom_curve));
                this._fade_extra(_ease_t(cfp, this.g3_container_fade_ease, this.g3_container_fade_custom_curve));
            }
            var scale_done = true;
            if (this.g3_scale_enabled && has_bv) {
                var s_el = Math.max(this._elapsed - this.g3_list_delay, 0.0);
                scale_done = s_el >= this.g3_scale_duration;
                var ts = clampf(s_el / Math.max(this.g3_scale_duration, 0.001), 0.0, 1.0);
                s = lerpf(this.g3_scale_from, 1.0, _ease_t(ts, this.g3_scale_curve, this.g3_scale_custom_curve));
                this._set_scale(bv, [s, s]);
            }
            var translation_done = true;
            if (this.g3_translation_enabled && has_bv) {
                var t_el = Math.max(this._elapsed - this.g3_list_delay, 0.0);
                translation_done = t_el >= this.g3_translation_duration;
                var tx = clampf(t_el / Math.max(this.g3_translation_duration, 0.001), 0.0, 1.0);
                var o = this._origin_pos;
                this._set_position(bv, [
                    lerpf(o[0] + this.g3_translation_offset_x, o[0], _ease_t(tx, this.g3_translation_curve_x, this.g3_translation_custom_curve_x)),
                    lerpf(o[1] + this.g3_translation_offset_y, o[1], _ease_t(tx, this.g3_translation_curve_y, this.g3_translation_custom_curve_y))]);
            }
            if (!this._animation_finished_emitted && fade_done && container_fade_done && scale_done && translation_done) {
                this._animation_finished_emitted = true;
                this.node.emit('animation_finished');
            }
            if (fade_done && cell_scale_done && container_fade_done && scale_done && translation_done) this.set_process(false);
        },

        /** :222-231 */
        set_auto_trigger: function (enabled) {
            if (enabled) {
                this._last_cell_count = this._count_cells();
                this._connect_board_signals();
            } else {
                this._disconnect_board_signals();
            }
        },
        /** :235-239 — region_map [hàng][cột], special_region_ids: mảng id vùng. */
        configure_special_regions: function (region_map, special_region_ids) {
            this._special_region_map = region_map || [];
            this._special_region_ids = {};
            for (var i = 0; i < (special_region_ids || []).length; i++) this._special_region_ids[parseInt(special_region_ids[i], 10)] = true;
        },
        /** :243-247 */
        get_cell_fade_complete_time: function () {
            var latest = 0.0;
            for (var i = 0; i < this._cells.length; i++) latest = Math.max(latest, this._cell_start_time(i) + this.g3_cell_fade_duration);
            return latest;
        },
        /** :249-290 */
        play: function () {
            this._animation_finished_emitted = false;
            if (this.active_group === ActiveGroup.NONE) {
                this._animation_finished_emitted = true;
                this.node.emit('animation_finished');
                return;
            }
            this._build_cells();
            if (!this._cells.length) {
                vlog('BoardContainerCell_01.play(): board_view không có CellView.');   // push_warning (:258)
                this._animation_finished_emitted = true;
                this.node.emit('animation_finished');
                return;
            }
            this._prepare_pattern_first_timing();
            this._md_fp = []; this._md_sp = [];                         // PANDOKU lag: nhớ tiến độ từng ô (_process)
            // print [BoardIntro] (:263-272): chỉ bản debug — bỏ
            this._param_hash = this._get_param_hash();
            var bv = this.board_view, has_bv = alive(bv), i;
            if (has_bv) this._origin_pos = this._get_position(bv);
            for (i = 0; i < this._cells.length; i++) {
                var cell = this._cells[i];
                if (!alive(cell)) continue;
                this._set_alpha(cell, 0.0);
                if (this.g3_cell_scale_enabled) this._set_scale(cell, [this.g3_cell_scale_from, this.g3_cell_scale_from]);
            }
            if (has_bv) this._set_alpha(bv, this.g3_container_fade_enabled ? 0.0 : 1.0);
            this._fade_extra(has_bv && this.g3_container_fade_enabled ? 0.0 : 1.0);
            if (this.g3_scale_enabled && has_bv) {
                this._center_pivot(bv);
                this._set_scale(bv, [this.g3_scale_from, this.g3_scale_from]);
            }
            if (this.g3_translation_enabled && has_bv) {
                this._set_position(bv, [this._origin_pos[0] + this.g3_translation_offset_x, this._origin_pos[1] + this.g3_translation_offset_y]);
            }
            this._elapsed = 0.0;
            this.set_process(true);
        },
        /** :292-304 */
        reset: function () {
            this.set_process(false);
            this._build_cells();
            for (var i = 0; i < this._cells.length; i++) {
                var cell = this._cells[i];
                if (!alive(cell)) continue;
                this._set_alpha(cell, 1.0);
                if (this.g3_cell_scale_enabled) this._set_scale(cell, [1, 1]);
            }
            var bv = this.board_view;
            this._fade_extra(1.0);
            if (alive(bv)) {
                this._set_alpha(bv, 1.0);
                this._set_scale(bv, [1, 1]);
                this._set_position(bv, this._origin_pos.slice());
            }
        },

        // ---------------------------------------------------------------- nối signal bàn (:423-459)
        _connect_board_signals: function () {
            var bv = this.board_view;
            if (!alive(bv)) return;
            this._connect_one(bv);
            for (var i = 0; i < bv.gChildren.length; i++) this._connect_one(bv.gChildren[i]);
        },
        _disconnect_board_signals: function () {
            for (var i = 0; i < this._conn.length; i++) {
                var n = this._conn[i];
                if (n && !n._gdead) n.off('child_order_changed', this._on_changed);
            }
            this._conn = [];
        },
        _connect_one: function (node) {
            if (node && node.gName === _CAT_BATCH_LAYER_NAME) return;
            if (!node || node._gdead || this._conn.indexOf(node) >= 0) return;
            node.on('child_order_changed', this._on_changed);
            this._conn.push(node);
        },
        /** :478-488 */
        _on_board_changed: function () {
            var n = this._count_cells();
            if (n === this._last_cell_count) return;
            this._last_cell_count = n;
            if (this.auto_play && this.active_group !== ActiveGroup.NONE) this._pre_hide_board();
            if (this._play_scheduled) return;
            this._play_scheduled = true;
            var self = this;
            MDUI.after(0, function () {                                     // call_deferred
                if (self.node._gdead) return;
                self._deferred_try_play();
            });
        },
        /** :490-494 */
        _deferred_try_play: function () {
            this._play_scheduled = false;
            if (this._count_cells() > 0) this.play();
        },
        /** :496-501 */
        _count_cells: function () {
            if (!alive(this.board_view)) return 0;
            var result = [];
            this._collect_cells_recursive(this.board_view, result);
            return result.length;
        },
        /** :507-558 */
        _build_cells: function () {
            this._cells = [];
            this._rings = [];
            this._special_flags = [];
            if (!alive(this.board_view)) return;
            var cell_list = [];
            this._collect_cells_recursive(this.board_view, cell_list);
            var count = cell_list.length;
            if (count === 0) return;
            var n = Math.round(Math.sqrt(count));
            if (n * n !== count) { vlog('BoardContainerCell_01: số ô ' + count + ' không phải số chính phương.'); return; }
            var self = this, i;
            this._cells = cell_list.slice();
            this._cells.sort(function (a, b) {
                var pa = self._get_position(a), pb = self._get_position(b);
                if (Math.abs(pa[1] - pb[1]) > 1.0) return pa[1] < pb[1] ? -1 : 1;
                return pa[0] < pb[0] ? -1 : (pa[0] > pb[0] ? 1 : 0);
            });
            var map = this._special_region_map;
            for (i = 0; i < count; i++) {
                var r = (i / n) | 0, c = i % n;
                this._rings.push(c + (n - 1 - r));
                var is_special = r < map.length && Array.isArray(map[r]) && c < map[r].length &&
                    this._special_region_ids.hasOwnProperty(parseInt(map[r][c], 10));
                this._special_flags.push(is_special);
            }
            // _find_extras_provider (:550-558, :607-616): không script nào trong project có get_intro_extra_nodes — bỏ
        },
        /** :564-592 — board_intro 4: không phải pattern first -> tắt. */
        _prepare_pattern_first_timing: function () {
            this._pattern_first_active = false;
            this._pattern_first_regular_ring_origin = 0;
            this._pattern_first_phase_duration = 0.0;
            if (!PATTERN_FIRST_INTRO) return;
            var has_special = false, regular_ring_min = 2147483647;
            for (var i = 0; i < this._cells.length; i++) {
                if (this._special_flags[i]) has_special = true;
                else regular_ring_min = Math.min(regular_ring_min, this._rings[i]);
            }
            if (!has_special) return;
            this._pattern_first_active = true;
            this._pattern_first_regular_ring_origin = regular_ring_min;
            this._pattern_first_phase_duration = this.g3_cell_fade_duration;
            if (this.g3_cell_scale_enabled) this._pattern_first_phase_duration = Math.max(this._pattern_first_phase_duration, this.g3_cell_scale_duration);
            this._pattern_first_phase_duration = Math.max(this.g3_cell_fade_duration, this._pattern_first_phase_duration - _PATTERN_FIRST_ADVANCE_SEC);
        },
        /** :594-603 */
        _cell_start_time: function (index) {
            if (!this._pattern_first_active) return this.g3_list_delay + this._rings[index] * this.g3_diag_interval;
            if (this._special_flags[index]) return this.g3_list_delay;
            return this.g3_list_delay + this._pattern_first_phase_duration +
                (this._rings[index] - this._pattern_first_regular_ring_origin) * this.g3_diag_interval;
        },
        /** :618-623 — CellView không đi tiếp vào trong; nhánh lười không chứa ô. */
        _collect_cells_recursive: function (node, result) {
            var ch = node.gChildren || [];
            for (var i = 0; i < ch.length; i++) {
                var k = ch[i];
                if (k.lazy) continue;
                if (isCell(k)) result.push(k);
                else this._collect_cells_recursive(k, result);
            }
        },
        /** :629-641 — hash() đổi thành chuỗi giá trị. */
        _get_param_hash: function () {
            if (this.active_group === ActiveGroup.NONE) return '0';
            return JSON.stringify([this.g3_list_delay, this.g3_diag_interval, this.g3_cell_fade_duration, this.g3_fade_ease,
                this.g3_cell_scale_enabled, this.g3_cell_scale_duration, this.g3_cell_scale_from, this.g3_cell_scale_curve,
                this.g3_container_fade_enabled, this.g3_container_fade_duration, this.g3_container_fade_ease,
                this.g3_scale_enabled, this.g3_scale_duration, this.g3_scale_from, this.g3_scale_curve,
                this.g3_translation_enabled, this.g3_translation_duration, this.g3_translation_offset_x,
                this.g3_translation_offset_y, this.g3_translation_curve_x, this.g3_translation_curve_y]);
        },
        /** :643-654 */
        _pre_hide_board: function () {
            var bv = this.board_view;
            if (!alive(bv)) return;
            this._set_alpha(bv, 0.0);
            this._fade_extra(0.0);
            var cells = [];
            this._collect_cells_recursive(bv, cells);
            for (var i = 0; i < cells.length; i++) if (alive(cells[i])) this._set_alpha(cells[i], 0.0);
        },
        /** :656-661 */
        _set_alpha: function (node, alpha) {
            if (!alive(node)) return;
            node.setProp('modulate:a', alpha);
        },
        /** PANDOKU: node mờ cùng alpha khung bàn (khung tre PandaFrame của trang bàn) — đặt trước play(). */
        set_extra_fade_nodes: function (list) { this._extra_fade = list || []; },
        _fade_extra: function (alpha) {
            for (var i = 0; i < this._extra_fade.length; i++) this._set_alpha(this._extra_fade[i], alpha);
        },
        /** :663-665 */
        _set_scale: function (node, scl) {
            if (node && (node.isControl || node.is2D)) node.setProp('scale', scl);
        },
        /** :667-670 */
        _center_pivot: function (node) {
            if (node && node.isControl) node.setProp('pivot_offset', [node.gw / 2.0, node.gh / 2.0]);
        },
        /** :672-675 */
        _get_position: function (node) {
            if (node && (node.isControl || node.is2D)) return [node.gx, node.gy];
            return [0, 0];
        },
        /** :677-679 */
        _set_position: function (node, pos) {
            if (node && (node.isControl || node.is2D)) node.setProp('position', pos);
        }
    };
    MDLayout.script('assets/effect/effectscripts/AnimationTool/Script/BoardContainerCell_01.gd', BoardContainerCell_01);

    return {
        BoardContainerCell_01: BoardContainerCell_01,
        EaseType: EaseType,
        ActiveGroup: ActiveGroup,
        ease_t: _ease_t,
        curve_sample: curveSample,
        get_trans: _get_trans,
        get_ease: _get_ease
    };
})();
