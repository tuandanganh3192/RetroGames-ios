// FILE: src/jsGames/Meowdoku/MDTutorialPage.js
/**
 * MDTutorialPage — trang hướng dẫn người mới (UiName.TUTORIAL = 'tutorial', scene tutorial_page), port của
 * scripts/module/tutorial/view/tutorial_page.gd (TutorialPage extends UIFrameWindow). Script đăng ký theo đường dẫn
 * gốc; tên hàm / biến giữ như GDScript để kết nối signal của .tscn gọi thẳng sobj[method]: SkipBtn.pressed ->
 * skip_tutorial, HintBtn/Hit.pressed -> _on_hint_btn_pressed, ConfirmBtn.tag_pressed -> _on_confirm_btn_pressed,
 * HintOverlay.hint_applied / hint_dismissed / hint_detail_requested -> _on_g2_hint_*.
 *
 * Nhóm control đóng băng (MDAB): nu_guide 0 -> luồng mặc định 7 bước + màn kết (_run_guide_flow_default :225-252);
 * guide_eliminate 0 -> chạm xử lý lúc nhả (:1612-1629); doubletap_protect 0 -> cửa sổ chạm đúp 0,35 s; hint_cat 0 ->
 * giữ đèn icon_hint_lamp.png; region_color 2 (khác CONTROL) -> câu bước 4 / 6 dùng tên màu gần nhất + màu tối 28 %
 * (:723-728, :776-781, :1870-1892). Nhánh rẻ của nhóm khác vẫn giữ (nút Skip, bỏ bước 2, kết nhanh, bảng màu CONTROL,
 * cửa sổ chạm đúp theo đáp án / xung đột, chạm-lúc-nhấn của guide_eliminate 1).
 * KHÔNG port: luồng G2 (nu_guide 2: _run_guide_flow_g2, _g2_stage_*, _g2_auto_mark, _g2_glow, _g2_play_conflict,
 * _show_g2_game_hint, _on_g2_hint_applied + tutorial_g2_copy.gd) — cấu hình đổi thì ghi log rồi chạy luồng mặc định;
 * Tracker (track_new_guide_show / step / end, tutorial_flow_tracking.gd) bỏ; _log_double_tap_interval chỉ in ở bản
 * debug (OS.has_feature("rel") :1824).
 *
 * await -> callback (tham số cuối done): _run_guide_flow_default, _step_1_place_first_cat, _step_2_confirm_one_per_color,
 * _step_3_mark_row_col, _step_4_place_second_cat, _step_5_mark_neighbors, _step_6_place_third_cat, _step_7_free_play,
 * _step_finish, _finish_fast; _move_sub_msg_below_board (await process_frame — người gọi không chờ, không có done).
 * signal _step_completed = signal '_step_completed' trên node trang: await = nối một lần, phát đồng bộ như GDScript
 * (coroutine chạy tiếp ngay trong emit; nối mới trong lúc phát không nhận lần phát đó).
 *
 * Sửa lỗi gốc (ghi cạnh chỗ sửa):
 *   (1) _show_mask_hints khi mặt nạ đang mờ dần (fade-out 0,12 s chưa xong, visible vẫn true) không fade-in lại ->
 *       callback của fade-out ẩn luôn mặt nạ cùng ô gợi ý vừa sinh (bấm bảng gợi ý ngay sau khi xong một pha bước 7).
 *   (2) ô sao trên mặt nạ đổi trạng thái có animation -> CellView phát MARK_X / UNMARK_X / MARK_CAT lần hai cùng lúc
 *       với ô thật (polyphony MARK_X 4 / MARK_CAT 3, sound_manager.gd:167-178): tiếng to gấp đôi. Ô sao chỉ là hình.
 * Khác engine (không phải lỗi gốc): _align_msg_panel_to_board đặt y trong hệ toạ độ Root thay vì đọc / ghi
 *   global_position. Godot áp khung đầu của AnimationPlayer ở lượt process sau, nên lúc lệnh chạy (call_deferred /
 *   resized hoãn) MessagePanel còn scale 1; MDAnim.play áp ngay scale 0,6 -> global_position gồm (1 - s) x pivot, ghi
 *   lại sẽ lệch x khung chữ. Kết quả giống gốc.
 * Phụ thuộc lúc chạy: MDUI, MDLayout, MDTween, MDAB, MDState, MDLevels, MDData, MDHaptic, MDSound, MDBoardInput,
 * MDBoardView + MDCellView (bàn), MDWidgets (ConfirmBtn = BtnWithTag), MDHud (HintOverlay, chỉ G2);
 * MDBaseGamePage.QueendokuCore chỉ khi doubletap_protect = 3.
 */
var MDTutorialPage = (function () {
    var CS = MDBoardInput.CellState;
    var EMPTY = 0, CAT = 1, MARK = 2, ERROR = 3;
    var StepMode = { NONE: 0, PLACE_CAT: 1, MARK_CELLS: 2, FREE_PLAY: 3, CONFIRM: 4 };   // :43

    var TUTORIAL_SOLUTION = [V(0, 2), V(1, 0), V(2, 3), V(3, 1)];                       // :9-11 (hàng, cột)
    var _STEP_PAUSE_SEC = 0.4;                         // :96
    var _FREE_PLAY_COMPLETION_PAUSE_SEC = 0.5;         // :99
    var _FAST_FINISH_SEC = 1.0;                        // :107
    var _DEFAULT_DOUBLE_TAP_SEC = 0.35;                // :129
    var _GUIDE_BOARD_WIDTH = 919.0;                    // :142
    var _MSG_PANEL_PADDING_Y = 40.0;                   // :150
    var _HAND_BASE_CELL = V(0, 2);                     // :1095
    var _HAND_BASE_OFFSET = [111.0, -316.0];           // :1096
    var _HAND_W = 110.0, _HAND_H = 120.0;              // :1117-1118
    var _MASK_FADE_SEC = 0.12;                         // :1266, :1274
    var _CONFETTI_COLORS = ['#FF5252', '#448AFF', '#69F0AE', '#FFD740', '#FF4081', '#40C4FF'];   // :1283-1286

    // ------------------------------------------------------------------ tiêm ngẫu nhiên / thời gian
    var _rand = Math.random;
    var _nowFn = function () { return Date.now(); };          // Time.get_ticks_msec
    function randf() { return _rand(); }
    function randf_range(a, b) { return a + (b - a) * _rand(); }
    function randi() { return Math.floor(_rand() * 4294967296); }

    // ------------------------------------------------------------------ tiện ích
    function V(x, y) { return { x: x, y: y }; }                // Vector2i ô = {x: hàng, y: cột}
    function veq(a, r, c) { return !!a && a.x === r && a.y === c; }
    function same(a, b) { return a.x === b.x && a.y === b.y; }
    function ckey(r, c) { return r + ',' + c; }                // khoá Dictionary theo ô
    function indexOfCell(list, r, c) {
        for (var i = 0; i < list.length; i++) if (list[i].x === r && list[i].y === c) return i;
        return -1;
    }
    function tr(k) { return MDData.tr(k); }
    function log(s) { cc.log('MD tutorial: ' + s); }
    function num(v, dv) { return typeof v === 'number' ? v : (dv === undefined ? 0 : dv); }
    function roundi(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }   // roundi: nửa ra xa 0
    function isEmptyDict(d) { for (var k in d) if (d.hasOwnProperty(k)) return false; return true; }
    /** visible riêng của node (không xét cha) — node thật hoặc chỗ giữ lười. */
    function isVis(n) { return !!n && n.getProp('visible') !== false; }
    function hexColor(h) {                                     // Color("#RRGGBB")
        var s = String(h).replace('#', '');
        return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255, parseInt(s.substr(4, 2), 16) / 255, 1];
    }
    // Color của Godot là float 32 bit: tên / mã màu tính trên giá trị đã làm tròn như bản gốc
    var _f32buf = typeof Float32Array !== 'undefined' ? new Float32Array(1) : null;
    function f32(x) { if (!_f32buf) return x; _f32buf[0] = x; return _f32buf[0]; }
    /** Color.darkened(amount) (core/math/color.cpp): mỗi kênh * (1.0f - amount), số học float. */
    function darkened(c, amount) {
        var k = f32(1 - f32(amount));
        return [f32(f32(c[0]) * k), f32(f32(c[1]) * k), f32(f32(c[2]) * k), f32(c[3])];
    }
    function hex2(n) { var s = n.toString(16); return s.length < 2 ? '0' + s : s; }   // %02x
    /** queue_free của ô sao: dừng timer chờ + trả spine như NOTIFICATION_PREDELETE (MDLayout.free không gọi hook). */
    function freeCell(cv) {
        if (!cv || !cv.node || cv.node._gdead) return;
        if (typeof cv._on_free === 'function') cv._on_free();
        cv.node.free();
    }
    /**
     * PANDOKU 05/11 (anh: "Bước hướng dẫn kéo để phủ x tôi bị crash"): ô sao trên mặt nạ bị bỏ ngay khi sang bước sau, lúc
     * animation X của nó (CrossOutAppear_G5 0,49 s, vuốt xong 0,4 s là sang bước 6) còn chạy -> free giữa animation (19/10
     * từng SIGSEGV GLThread đúng chỗ này; MDAnim đã chặn, các hệ khác — shader / hạt / xếp layout — vẫn có thể chạm ô đã
     * nhả). Nay ẩn ngay (mắt thấy như cũ), free sau _MASK_CELL_FREE_SEC khi mọi animation của ô đã xong.
     */
    var _MASK_CELL_FREE_SEC = 1.2;
    function retireCell(cv) {
        if (!cv || !cv.node || cv.node._gdead) return;
        try { cv.node.setVisibleG(false); } catch (e) { freeCell(cv); return; }
        MDUI.after(_MASK_CELL_FREE_SEC, function () { freeCell(cv); });
    }

    // ================================================================== TutorialPage
    var TutorialPage = MDUI.page({
        /** Biến thành viên (:13-150). */
        _init: function () {
            this._guide_regions = [];
            this._guide_color_map = [];
            this._flow_token = 0;
            this._current_mode = StepMode.NONE;
            this._allowed_cells = [];
            this._required_marks = 0;
            this._marked_count = 0;
            this._skip_requested = false;
            this._step7_hint_phase = 0;
            this._flash_on_wrong_tap = false;
            this._g2_glow_cells = [];
            this._g2_hint_data = {};
            this._g2_hint_highlight_layer = null;
            this._hint_overlay_bound = false;      // đã set_board cho HintOverlay (dựng lười)
            this._g2_conflict_token = 0;
            this._g2_conflict_busy = false;
            this._g2_conflict_line = null;
            this._mask_hint_cells = {};            // 'r,c' -> CellView ô sao trên mặt nạ
            this._mask_frozen_source_cells = {};
            this._mask_tween = null;
            this._mask_fading_out = false;         // sửa lỗi (1): fade-out đang chạy
            this._drag_start_cell = V(-1, -1);
            this._drag_last_cell = V(-1, -1);
            this._drag_had_move = false;
            this._drag_target_state = MARK;
            this._drag_target_pending = false;
            this._drag_start_processed = false;
            this._last_tap_cell = V(-1, -1);
            this._double_tap_window_generation = 0;
            this._last_window_sec = _DEFAULT_DOUBLE_TAP_SEC;
            this._dbg_win_open_ms = -1;
            this._dbg_win_open_cell = V(-1, -1);
            this._swipe_hand_tween = null;
            this._guide_start_ms = 0;
            this._msg_to_board_gap = 0.0;
            this._hint_btn_base_scale = [1, 1];
            this._skip_btn_base_scale = [1, 1];
        },

        /** @onready (:17-40) + _ready (:154-179). */
        _ready: function () {
            var n = this.node, self = this;
            var bv_node = n.find('Root/BoardContainer/BoardView');
            this._board_view = bv_node.sobj;                       // BoardView (MDBoardView)
            this._board_container = n.find('Root/BoardContainer');
            this._select_frame = n.find('Root/BoardContainer/HighlightOverlay/SelectFrame');
            this._msg_panel = n.find('Root/MessagePanel');
            this._msg_rich = n.find('Root/MessagePanel/MsgRich');
            this._sub_msg_panel = n.find('Root/SubMsgPanel');
            this._sub_msg_rich = n.find('Root/SubMsgPanel/SubMsgRich');
            this._hint_tool_panel = n.find('Root/HintToolPanel');
            this._hint_label = n.find('Root/HintToolPanel/HintLabel');
            this._lamp_icon = n.find('Root/HintToolPanel/LampIcon');
            this._hint_btn = n.find('Root/HintBtn');
            this._hint_hit = n.find('Root/HintBtn/Hit');
            this._skip_btn = n.find('Root/SkipBtn');
            this._confirm_btn = n.find('Root/ConfirmBtn');
            this._hand_hint = n.find('Root/HandHint');
            this._hand_spine = n.find('Root/HandHint/ui_guide_hand');
            this._hand_static = n.find('Root/HandHint/HandStatic');
            // MaskLayer ẩn sẵn (nhánh lười): dựng ngay vì ô sao add_child vào đây (:1211)
            this._mask_layer = n.need('Root/MaskLayer');
            this._hint_overlay = n.find('Root/HintOverlay');
            this._anim_msg_appear_2 = n.find('MessagePanel_appear_2');
            this._anim_confirm_loop = n.find('ConfirmBtn_loop');
            this._anim_sub_msg_appear = n.find('SubMsgPanel_appear');
            this._anim_hint_tool_appear = n.find('HintToolPanel_appear');
            this._anim_hint_btn_appear = n.find('HintBtn_appear');

            // port: board_view.gd gọi VibrateManager trực tiếp -> dịch vụ rung tiêm vào BoardView
            this._board_view.host = {
                play_vibrate: function (level) { MDHaptic.play_vibrate(level); },
                play_at: function (pos) { MDHaptic.play_at(pos); }
            };
            bv_node.on('cell_drag_start', function (pos) { self._on_board_cell_drag_start(pos); });
            bv_node.on('cell_drag_over', function (pos) { self._on_board_cell_drag_over(pos); });
            bv_node.on('cell_drag_end', function (pos) { self._on_board_cell_drag_end(pos); });
            this._hint_btn_base_scale = this._hint_btn.getProp('scale');
            this._hint_hit.on('button_down', function () { self.play_press_scale(self._hint_btn, self._hint_btn_base_scale); });
            this._hint_hit.on('button_up', function () { self.play_release_scale(self._hint_btn, self._hint_btn_base_scale); });
            this._skip_btn_base_scale = this._skip_btn.getProp('scale');
            this._skip_btn.on('button_down', function () { self.play_press_scale(self._skip_btn, self._skip_btn_base_scale); });
            this._skip_btn.on('button_up', function () { self.play_release_scale(self._skip_btn, self._skip_btn_base_scale); });
            this._hint_tool_panel.on('gui_input', function (e) { self._on_hint_tool_panel_gui_input(e); });
            // _hint_overlay.set_board(_board_view) (:174): HintOverlay chỉ dùng ở luồng G2 -> không dựng nhánh lười ở
            // đây; _hint_overlay_obj() dựng + gắn bàn khi thật sự cần.
            this._msg_rich.on('resized', function () { self._on_msg_rich_resized(); });
            this._msg_to_board_gap = num(this._board_container.getProp('offset_top')) -
                num(this._msg_panel.getProp('offset_bottom'));               // :179 (= 78)
        },

        /** :181-210 */
        on_show: function (params) {
            var self = this;
            this._flow_token += 1;
            // PANDOKU 05/11 (anh: "Ko có nhạc nền"): gốc chỉ start_bgm ở sảnh / bàn chơi (Music gốc mặc định tắt) -> người
            // mới vào thẳng tutorial không nghe nhạc. Pandoku bật Music mặc định nên mở nhạc rừng tre ngay từ tutorial.
            if (typeof MDSound !== 'undefined' && MDSound.startBgm) MDSound.startBgm();
            this._skip_requested = false;
            this._emit_step_completed();
            this._current_mode = StepMode.NONE;
            this._reset_double_tap_window();
            this._drag_start_cell = V(-1, -1);
            this._drag_last_cell = V(-1, -1);
            this._drag_had_move = false;
            this._drag_target_pending = false;
            this._drag_start_processed = false;
            this._reset_ui();
            this._sync_skip_button_visibility();
            this._setup_board();
            MDUI.after(0, function () {                                         // call_deferred (:197)
                if (!self.node._gdead) self._align_msg_panel_to_board();
            });
            this._guide_start_ms = _nowFn();
            // Tracker: bỏ (track_new_guide_show(1), :200)
            var hint_cat_tex = MDAB.hint_cat.icon_texture();                    // :203-205 (control: null)
            if (hint_cat_tex !== null) {
                this._lamp_icon.setProp('texture', MDLayout.texRes(this._lamp_icon.lazy ? this._lamp_icon.need() :
                    this._lamp_icon, String(hint_cat_tex).replace(/^res:\/\//, '')));
            }
            if (MDAB.nu_guide.is_new_guide_flow()) {                            // :207-208
                log('nu_guide G2 flow not ported, running default flow');
            }
            this._run_guide_flow_default();
        },

        /** :213-222 */
        on_hide: function () {
            this._flow_token += 1;
            this._current_mode = StepMode.NONE;
            this._reset_double_tap_window();
            this._allowed_cells = [];
            this._emit_step_completed();
            this._g2_cancel_conflict();
            this._g2_clear_glow();
            this._cleanup_g2_hint();
        },

        // ---------------------------------------------------------------- signal _step_completed (:45)
        /** await _step_completed: nối một lần. */
        _await_step_completed: function (fn) {
            var n = this.node, h = function () { n.off('_step_completed', h); fn(); };
            n.on('_step_completed', h);
        },
        _emit_step_completed: function () { this.node.emit('_step_completed'); },
        /** get_tree().create_timer(sec).timeout — bỏ nếu trang đã bị huỷ (coroutine của object đã free không chạy tiếp). */
        _timer: function (sec, fn) {
            var n = this.node;
            return MDUI.after(sec, function () { if (!n._gdead && fn) fn(); });
        },

        // ---------------------------------------------------------------- luồng
        /** :225-252 — luồng mặc định (nu_guide 0). Sau mỗi bước: token đổi (ẩn / hiện lại / skip) thì dừng. */
        _run_guide_flow_default: function (done) {
            var self = this, tok = this._flow_token, i = 0;
            var steps = [
                function (next) { self._step_1_place_first_cat(next); },
                // Tracker: bỏ (track_new_guide_step 1..7 sau mỗi bước, :229-251)
                function (next) {                                               // :233-236
                    if (!MDAB.nu_guide.is_confirm_step_removed()) self._step_2_confirm_one_per_color(next);
                    else next();
                },
                function (next) { self._step_3_mark_row_col(next); },
                function (next) { self._step_4_place_second_cat(next); },
                function (next) { self._step_5_mark_neighbors(next); },
                function (next) { self._step_6_place_third_cat(next); },
                function (next) { self._step_7_free_play(next); },
                function (next) { self._step_finish(next); }
            ];
            (function next() {
                if ((i > 0 && self._flow_token !== tok) || i >= steps.length) { if (done) done(); return; }
                steps[i++](next);
            })();
        },

        /** :597-650 */
        _setup_board: function () {
            var bv = this._board_view, bvn = bv.node, r, c, i;
            this._g2_cancel_conflict();
            bvn.setProp('mouse_filter', 0);                                     // MOUSE_FILTER_STOP
            var sp_levels = MDLevels.getSpLevels(), guide_entry = null;
            for (i = 0; i < sp_levels.length; i++) {
                if (sp_levels[i] && sp_levels[i].pattern === 'guide') { guide_entry = sp_levels[i]; break; }
            }
            if (!guide_entry) { log('SP guide level not found'); return; }    // push_error (:607-609)
            // bankDataSP của clone lưu dạng nén: giải như BankData.get_sp_levels trả (regionMap / colorMap)
            var e = MDLevels.decode(guide_entry), rm = e.regionMap || [], cm = e.colorMap || [];
            this._guide_regions = [];
            for (r = 0; r < rm.length; r++) {
                var int_row = [];
                for (c = 0; c < rm[r].length; c++) int_row.push(rm[r][c] | 0);
                this._guide_regions.push(int_row);
            }
            this._guide_color_map = [];
            for (i = 0; i < cm.length; i++) this._guide_color_map.push(cm[i] | 0);
            bv.setup(4, this._guide_regions, this._guide_color_map);
            bv.set_meow_include_last_cat(true);
            for (r = 0; r < 4; r++) {
                for (c = 0; c < 4; c++) {
                    var cv = bv.get_cell_view(r, c);
                    if (!cv) continue;
                    if (cv.get_state() !== EMPTY) cv.change_state({ state: EMPTY, play_anim: false });
                    cv.resume_cat_idle();
                    cv.node.setProp('modulate', { c: [1, 1, 1, 1] });
                    cv.stop_grid_glow();
                    cv.reset_glow_nodes();
                }
            }
            this._g2_glow_cells = [];
            var gi = MDBoardView.intrinsic_size_for(4), gs = _GUIDE_BOARD_WIDTH / gi[0];   // :644-650
            bvn.setProp('size', [gi[0], gi[1]]);
            bvn.setProp('pivot_offset', [0, 0]);
            bvn.setProp('position', [0, 0]);
            bvn.setProp('scale', [gs, gs]);
            bv.apply_compensated_cell_corner_radius();
        },

        /** :656-659 — "Double-tap" đỏ có hiệu ứng [breath] (rich_text_breath.gd = MDTextFit.RichTextBreath). */
        _step1_rich_action_line: function () {
            var hl = tr('TUTORIAL_STEP1_HIGHLIGHT');
            var breath_seg = MDData.fmt('[breath amp=0.03 freq=5 group=1 count=%d][color=#d94848]%s[/color][/breath]',
                [hl.length, hl]);
            return MDData.format(tr('TUTORIAL_STEP1_RICH'), { breath: breath_seg });
        },
        /** :662-665 */
        _step1_message: function () {
            if (this._uses_group3_step1_copy()) return tr('TUTORIAL_STEP1_V3');
            return this._step1_rich_action_line();
        },
        _uses_group3_step1_copy: function () { return MDAB.nu_guide.is_confirm_step_removed(); },   // :668-669

        // ---------------------------------------------------------------- các bước
        /** :672-685 */
        _step_1_place_first_cat: function (done) {
            var self = this, target = V(0, 2);
            this._show_message('[center]' + this._step1_message() + '[/center]');
            this._allowed_cells = [target];
            this._show_mask_hints([target]);
            this._position_hand_at_cell(target);
            this._show_hand();
            this._current_mode = StepMode.PLACE_CAT;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._hide_hand();
                self._clear_mask_hint_cells();
                self._fade_out_mask_layer();
                self._timer(_STEP_PAUSE_SEC, done);
            });
        },
        /** :689-695 */
        _step_2_confirm_one_per_color: function (done) {
            var self = this;
            this._show_message('[center]' + tr('TUTORIAL_STEP2_RICH') + '[/center]');
            this._show_confirm_btn(tr('TUTORIAL_GOT_IT'));
            this._current_mode = StepMode.CONFIRM;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._hide_confirm_btn();
                if (done) done();
            });
        },
        /** :699-717 */
        _step_3_mark_row_col: function (done) {
            var self = this;
            this._show_message('[center]' + tr('TUTORIAL_STEP5_RICH') + '[/center]');
            var cells = [V(0, 0), V(0, 1), V(0, 3), V(1, 2), V(2, 2), V(3, 2)];
            this._allowed_cells = cells;
            this._required_marks = cells.length;
            this._marked_count = 0;
            this._show_mask_hints(cells, [V(0, 2)]);
            this._move_sub_msg_below_board();
            this._show_sub_message('[center]' + tr('TUTORIAL_SUB_EXCLUDE') + '[/center]');
            this._current_mode = StepMode.MARK_CELLS;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._hide_sub_message();
                self._timer(0.4, done);
            });
        },
        /** :721-745 — region_color != CONTROL: "Only the last <màu (3,1)> remains". */
        _step_4_place_second_cat: function (done) {
            var self = this, _pink_msg;
            if (!(MDAB.region_color.value() === MDAB.region_color.VALUE_CONTROL)) {
                _pink_msg = MDData.fmt(tr('TUTORIAL_STEP4_COLOR_RICH'), [this._color_name_bbcode_for_cell(3, 1)]);
            } else {
                _pink_msg = tr('TUTORIAL_STEP4_PINK_RICH');
            }
            this._show_message('[center]' + _pink_msg + '[/center]');
            var target = V(3, 1);
            this._allowed_cells = [target];
            this._clear_mask_hint_cells();
            this._show_mask_hints([target], [V(2, 2), V(3, 2)]);
            this._position_hand_at_cell(target);
            this._show_hand();
            this._current_mode = StepMode.PLACE_CAT;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._hide_hand();
                self._clear_mask_hint_cells();
                self._fade_out_mask_layer();
                self._timer(_STEP_PAUSE_SEC, done);
            });
        },
        /** :749-770 */
        _step_5_mark_neighbors: function (done) {
            var self = this;
            this._show_message('[center]' + tr('TUTORIAL_STEP3_RICH') + '[/center]');
            var cells = [V(2, 0), V(2, 1), V(3, 0)];
            this._allowed_cells = cells;
            this._required_marks = cells.length;
            this._marked_count = 0;
            this._show_mask_hints(cells, [V(3, 1)]);
            this._move_sub_msg_below_board();
            this._show_sub_message('[center]' + tr('TUTORIAL_SUB_SWIPE_EXCLUDE') + '[/center]');
            this._start_swipe_hand_loop([V(3, 0), V(2, 0), V(2, 1)]);
            this._current_mode = StepMode.MARK_CELLS;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._stop_swipe_hand_loop();
                self._hide_hand();
                self._hide_sub_message();
                self._timer(0.4, done);
            });
        },
        /** :774-800 */
        _step_6_place_third_cat: function (done) {
            var self = this, _blue_msg;
            if (!(MDAB.region_color.value() === MDAB.region_color.VALUE_CONTROL)) {
                _blue_msg = MDData.fmt(tr('TUTORIAL_STEP4_COLOR_RICH'), [this._color_name_bbcode_for_cell(1, 0)]);
            } else {
                _blue_msg = tr('TUTORIAL_STEP4_BLUE_RICH');
            }
            this._show_message('[center]' + _blue_msg + '[/center]');
            var target = V(1, 0);
            this._allowed_cells = [target];
            this._clear_mask_hint_cells();
            this._show_mask_hints([target], [V(0, 0), V(2, 0), V(2, 1), V(3, 0)]);
            this._position_hand_at_cell(target);
            this._show_hand();
            this._current_mode = StepMode.PLACE_CAT;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._hide_hand();
                self._clear_mask_hint_cells();
                self._fade_out_mask_layer();
                self._timer(0.4, done);
            });
        },
        /** :804-825 — chơi tự do: chạm đúp (2,3); bảng gợi ý dẫn từng pha (_step7_show_hint). */
        _step_7_free_play: function (done) {
            var self = this;
            this._show_message('[center]' + tr('TUTORIAL_LAST_ONE_RICH') + '[/center]');
            this._allowed_cells = [V(2, 3)];
            this._step7_hint_phase = 0;
            this._hint_label.setText(tr('TUTORIAL_STEP7_HINT'));
            this._show_hint_tool_panel();
            this._board_view.clear_hint_cells();
            this._flash_on_wrong_tap = false;
            this._current_mode = StepMode.FREE_PLAY;
            this._await_step_completed(function () {
                self._current_mode = StepMode.NONE;
                self._board_view.clear_hint_cells();
                self._hide_hand();
                self._clear_mask_hint_cells();
                if (isVis(self._mask_layer)) self._fade_out_mask_layer();
                self._hide_hint_tool_panel();
                self._timer(_FREE_PLAY_COMPLETION_PAUSE_SEC, done);
            });
        },
        /** :828-877 — chạm bảng gợi ý ở bước 7: pha 1 hàng mèo xanh, pha 2 hàng mèo hồng, pha 3 đặt mèo cuối. */
        _step7_show_hint: function () {
            if (this._step7_hint_phase > 0) {
                this._apply_step7_hint();
                return;
            }
            var BLUE_CAT = V(1, 0), PINK_CAT = V(3, 1), TARGET = V(2, 3), SZ = 4, c;
            var bv = this._board_view;
            var blue_row_empty = [];
            for (c = 0; c < SZ; c++) {
                if (c !== BLUE_CAT.y && CS.is_blank(bv.get_cell_state(BLUE_CAT.x, c))) blue_row_empty.push(V(BLUE_CAT.x, c));
            }
            var pink_row_empty = [];
            for (c = 0; c < SZ; c++) {
                if (c !== PINK_CAT.y && CS.is_blank(bv.get_cell_state(PINK_CAT.x, c))) pink_row_empty.push(V(PINK_CAT.x, c));
            }
            this._hide_hand();
            this._clear_mask_hint_cells();
            if (isVis(this._mask_layer)) this._fade_out_mask_layer();
            this._allowed_cells = [TARGET];
            if (blue_row_empty.length > 0) {
                this._step7_hint_phase = 1;
                this._allowed_cells = blue_row_empty;
                this._show_message('[center]' + tr('TUTORIAL_STEP7_ROW_BLUE') + '[/center]');
                this._show_mask_hints(blue_row_empty, [BLUE_CAT]);
            } else if (pink_row_empty.length > 0) {
                this._step7_hint_phase = 2;
                this._allowed_cells = pink_row_empty;
                this._show_message('[center]' + tr('TUTORIAL_STEP7_ROW_PINK') + '[/center]');
                this._show_mask_hints(pink_row_empty, [PINK_CAT]);
            } else {
                this._step7_hint_phase = 3;
                this._allowed_cells = [TARGET];
                this._show_message('[center]' + tr('TUTORIAL_STEP7_PLACE_LAST') + '[/center]');
                this._show_mask_hints([TARGET]);
                this._position_hand_at_cell(TARGET);
                this._show_hand();
            }
        },
        /** :880-899 — màn kết: pháo giấy + "Start Game" (nu_guide 2 / 3: kết nhanh). */
        _step_finish: function (done) {
            var self = this;
            if (this._uses_new_guide_flow() || this._uses_group3_step1_copy()) {
                this._finish_fast(done);
                return;
            }
            this._show_message('[center]' + tr('TUTORIAL_STEP6_RICH') + '[/center]');
            this._spawn_confetti();
            this._show_confirm_btn(tr('TUTORIAL_START_GAME'));
            // Tracker: bỏ (_track_finish_screen_step, :891)
            this._current_mode = StepMode.CONFIRM;
            var tok = this._flow_token;
            this._await_step_completed(function () {
                if (self._flow_token !== tok) { if (done) done(); return; }
                self._current_mode = StepMode.NONE;
                // Tracker: bỏ (_track_completion_step, :898)
                self.complete_tutorial();
                if (done) done();
            });
        },
        /** :904-912 */
        _finish_fast: function (done) {
            var self = this;
            this._spawn_confetti();
            var tok = this._flow_token;
            this._timer(_FAST_FINISH_SEC, function () {
                if (self._flow_token !== tok) { if (done) done(); return; }
                // Tracker: bỏ (_track_completion_step)
                self.complete_tutorial(true);
                if (done) done();
            });
        },
        _uses_new_guide_flow: function () { return MDAB.nu_guide.is_new_guide_flow(); },   // :937-938

        /**
         * PANDOKU (anh 08/12 "sửa phím back"): Back cứng ở hướng dẫn = về sảnh Pandoku (gốc: back không làm gì). Không bật
         * is_tutorial_done: bấm Level ở sảnh sẽ vào lại hướng dẫn từ đầu (HomePage._md_to_tutorial_if_needed).
         */
        _on_back_request: function () {
            if (this._skip_requested || !this.is_showing()) return;
            this._flow_token += 1;
            this._current_mode = StepMode.NONE;
            this._allowed_cells = [];
            this._emit_step_completed();
            this._g2_cancel_conflict();
            this._g2_clear_glow();
            this._cleanup_g2_hint();
            if (this._swipe_hand_tween !== null) this._stop_swipe_hand_loop();
            this._clear_mask_hint_cells();
            if (this._mask_tween && this._mask_tween.isValid()) this._mask_tween.kill();
            this._mask_tween = null;
            this._mask_fading_out = false;
            if (this._mask_layer && !this._mask_layer._gdead) {
                this._mask_layer.setProp('visible', false);
                this._mask_layer.setProp('modulate:a', 1.0);
            }
            MDUI.show('home', {});
            MDUI.hide('tutorial');
        },
        /** :945-957 */
        complete_tutorial: function (show_pass_toast) {
            // Tracker: bỏ (track_new_guide_end(1, (Time.get_ticks_msec() - _guide_start_ms) / 1000.0), :947-948)
            MDState.set_tutorial_done(true);
            var game_params = { level_index: 1 };
            if (show_pass_toast) game_params.from_tutorial = true;
            MDUI.show('game', game_params);
            MDUI.hide('tutorial');
        },
        /** :961-981 (SkipBtn chỉ hiện ở nu_guide 1) */
        skip_tutorial: function () {
            if (this._skip_requested || !this._can_skip_tutorial()) return;
            this._skip_requested = true;
            this._flow_token += 1;
            this._current_mode = StepMode.NONE;
            this._allowed_cells = [];
            this._emit_step_completed();
            this._g2_cancel_conflict();
            this._g2_clear_glow();
            this._cleanup_g2_hint();
            if (this._swipe_hand_tween !== null) this._stop_swipe_hand_loop();
            this._clear_mask_hint_cells();
            if (this._mask_tween && this._mask_tween.isValid()) this._mask_tween.kill();
            this._mask_tween = null;
            this._mask_fading_out = false;
            if (this._mask_layer && !this._mask_layer._gdead) {
                this._mask_layer.setProp('visible', false);
                this._mask_layer.setProp('modulate:a', 1.0);
            }
            this.complete_tutorial(true);
        },
        _can_skip_tutorial: function () { return MDAB.nu_guide.is_skippable(); },          // :984-985
        _sync_skip_button_visibility: function () { this._skip_btn.setVisibleG(this._can_skip_tutorial()); },   // :988-989

        // ---------------------------------------------------------------- giao diện
        /** :995-1005 */
        _reset_ui: function () {
            this._sub_msg_panel.setVisibleG(false);
            this._hint_tool_panel.setVisibleG(false);
            this._hint_btn.setVisibleG(false);
            this._confirm_btn.setVisibleG(false);
            this._anim_confirm_loop.anim().stop();
            this._hand_hint.setVisibleG(false);
            this._select_frame.setVisibleG(false);
            this._mask_layer.setVisibleG(false);
            this._mask_layer.setProp('modulate:a', 1.0);
            this._cleanup_g2_hint();
        },
        /** :1007-1009 */
        _show_message: function (text) {
            this._msg_rich.setText(text);
            this._anim_msg_appear_2.anim().play('MessagePanel_appear_2');
        },
        /** :1040-1043 */
        _show_sub_message: function (text) {
            this._sub_msg_rich.setText(text);
            this._sub_msg_panel.setVisibleG(true);
            this._anim_sub_msg_appear.anim().play('SubMsgPanel_appear');
        },
        /** :1045-1047 */
        _hide_sub_message: function () {
            this._sub_msg_rich.setText('');
            this._sub_msg_panel.setVisibleG(false);
        },
        /** :1049-1052 */
        _show_hint_tool_panel: function () {
            this._hint_btn.setVisibleG(false);
            this._hint_tool_panel.setVisibleG(true);
            this._anim_hint_tool_appear.anim().play('HintToolPanel_appear');
        },
        _hide_hint_tool_panel: function () { this._hint_tool_panel.setVisibleG(false); },   // :1054-1055
        /** :1058-1063 (chỉ G2) — play(RESET) + advance(0): MDAnim áp ngay lúc play. */
        _show_hint_btn: function () {
            this._hint_tool_panel.setVisibleG(false);
            this._hint_btn.setVisibleG(true);
            var p = this._anim_hint_btn_appear.anim();
            p.play('RESET');
            p.play('HintBtn_appear');
        },
        _hide_hint_btn: function () { this._hint_btn.setVisibleG(false); },                // :1066-1067
        /** :1069-1072 */
        _show_confirm_btn: function (text) {
            this._confirm_btn.setProp('btn_text', text);
            this._confirm_btn.setVisibleG(true);
            this._anim_confirm_loop.anim().play('ConfirmBtn_loop');
        },
        /** :1074-1076 */
        _hide_confirm_btn: function () {
            this._confirm_btn.setVisibleG(false);
            this._anim_confirm_loop.anim().stop();
        },
        /** :1078-1080 — tay Spine "click" lặp (cocos giả của test không có runtime spine -> state null). */
        _show_hand: function () {
            this._hand_hint.setVisibleG(true);
            var hs = this._hand_spine;
            var st = hs && typeof hs.get_animation_state === 'function' ? hs.get_animation_state() : null;
            if (st) st.set_animation('click', true, 0);
        },
        _hide_hand: function () { this._hand_hint.setVisibleG(false); },                    // :1082-1083
        /** :1087-1092 (gốc không có ai gọi) */
        _position_select_frame: function (cell) {
            var s = this._board_view.node.gsx, rect = this._board_view.cell_to_local_rect(cell.x, cell.y), pad = 8.0;
            this._select_frame.setProp('position', [rect.x * s - pad, rect.y * s - pad]);
            this._select_frame.setProp('size', [rect.w * s + pad * 2.0, rect.h * s + pad * 2.0]);
        },
        /** :1101-1105 — góc trên trái ô so với tâm Root (BoardContainer neo giữa). */
        _cell_topleft_rel_center: function (cell) {
            var bvn = this._board_view.node, s = bvn.gsx, rect = this._board_view.cell_to_local_rect(cell.x, cell.y);
            return [num(this._board_container.getProp('offset_left')) + bvn.gx + rect.x * s,
                num(this._board_container.getProp('offset_top')) + bvn.gy + rect.y * s];
        },
        /** :1109-1110 */
        _hand_tip_offset: function () {
            var b = this._cell_topleft_rel_center(_HAND_BASE_CELL);
            return [_HAND_BASE_OFFSET[0] - b[0], _HAND_BASE_OFFSET[1] - b[1]];
        },
        /** :1113-1118 */
        _position_hand_at_cell: function (cell) {
            var p = this._cell_topleft_rel_center(cell), t = this._hand_tip_offset();
            this._set_hand_offsets(p[0] + t[0], p[1] + t[1]);
        },
        _set_hand_offsets: function (x, y) {
            var h = this._hand_hint;
            h.setProp('offset_left', x);
            h.setProp('offset_top', y);
            h.setProp('offset_right', x + _HAND_W);
            h.setProp('offset_bottom', y + _HAND_H);
        },
        /** :1121-1164 — tay tĩnh trượt qua các ô rồi mờ đi, lặp mãi. */
        _start_swipe_hand_loop: function (cells) {
            if (!cells.length) return;
            var self = this, i;
            this._stop_swipe_hand_loop();
            this._position_hand_at_cell(cells[0]);
            this._hand_hint.setVisibleG(true);
            this._hand_hint.setProp('modulate:a', 1.0);
            this._hand_spine.setVisibleG(false);
            this._hand_static.setVisibleG(true);
            var hand_tip = this._hand_tip_offset(), offsets = [];
            for (i = 0; i < cells.length; i++) {
                var p = this._cell_topleft_rel_center(cells[i]);
                offsets.push([p[0] + hand_tip[0], p[1] + hand_tip[1]]);
            }
            var tw = MDTween.create(this.node);
            tw.setLoops();
            var off0 = offsets[0];
            tw.tweenCallback(function () {
                self._set_hand_offsets(off0[0], off0[1]);
                self._hand_hint.setProp('modulate:a', 1.0);
            });
            tw.tweenInterval(0.15);
            for (i = 1; i < offsets.length; i++) {
                tw.tweenMethod(this._make_hand_move(offsets[i - 1], offsets[i]), 0.0, 1.0, 0.3);   // move_fn.bind(...)
                tw.tweenInterval(0.1);
            }
            tw.tweenInterval(0.15);
            tw.tweenProperty(this._hand_hint, 'modulate:a', 0.0, 0.2);
            tw.tweenInterval(0.35);
            this._swipe_hand_tween = tw;
        },
        /** move_fn (:1152-1157): Vector2.lerp(f, d, t). */
        _make_hand_move: function (f, d) {
            var self = this;
            return function (t) { self._set_hand_offsets(f[0] + (d[0] - f[0]) * t, f[1] + (d[1] - f[1]) * t); };
        },
        /** :1166-1172 */
        _stop_swipe_hand_loop: function () {
            if (this._swipe_hand_tween !== null && this._swipe_hand_tween.isValid()) this._swipe_hand_tween.kill();
            this._swipe_hand_tween = null;
            this._hand_hint.setProp('modulate:a', 1.0);
            this._hand_static.setVisibleG(false);
            this._hand_spine.setVisibleG(true);
        },
        /** :1175-1182 — await process_frame rồi đặt khung phụ 30 px dưới bàn (người gọi không chờ). */
        _move_sub_msg_below_board: function () {
            var self = this;
            MDUI.after(0, function () {
                if (self.node._gdead) return;
                var bc = self._board_container;
                var board_bottom = bc.gy + bc.gh;
                var screen_center_y = self.node.gh * 0.5;
                var offset_top = board_bottom - screen_center_y + 30.0;
                self._sub_msg_panel.setProp('offset_top', offset_top);
                self._sub_msg_panel.setProp('offset_bottom', offset_top + 190.0);
            });
        },

        // ---------------------------------------------------------------- mặt nạ + ô sao
        /** :1186-1194 */
        _show_mask_hints: function (cells, mirror_cells) {
            var i;
            for (i = 0; i < cells.length; i++) this._spawn_mask_hint_cell(cells[i]);
            mirror_cells = mirror_cells || [];
            for (i = 0; i < mirror_cells.length; i++) this._spawn_mask_mirror_cell(mirror_cells[i]);
            this._board_view.clear_hint_cells();
            // SỬA LỖI GỐC (1): gốc chỉ xét `not _mask_layer.visible`; đang fade-out (visible vẫn true) thì bỏ qua và
            // callback của fade-out ẩn luôn mặt nạ + ô vừa sinh -> fade-in lại cả khi đang mờ dần.
            if (!isVis(this._mask_layer) || this._mask_fading_out) this._fade_in_mask_layer();
        },
        /** :1196-1231 — bản sao ô (cell.tscn) phủ đúng chỗ ô thật, nằm trên mặt nạ đen. */
        _instantiate_mask_temp: function (cell) {
            var bv = this._board_view, s = bv.node.gsx, bc = this._board_container;
            var local_rect = bv.cell_to_local_rect(cell.x, cell.y);
            var top_left = [bc.gx + local_rect.x * s, bc.gy + local_rect.y * s];
            var src = bv.get_cell_view(cell.x, cell.y);
            var should_freeze_idle = this._uses_new_guide_flow();
            var tn = MDLayout.instance('cell', this._mask_layer);              // instantiate + add_child
            tn.setProp('pivot_offset_ratio', [0, 0]);
            tn.setProp('pivot_offset', [0, 0]);
            tn.setProp('position', top_left);
            tn.setProp('scale', [s, s]);
            tn.setProp('mouse_filter', 2);                                      // MOUSE_FILTER_IGNORE
            var temp = tn.sobj;
            temp.set_corner_radius_compensated(s, bv.get_puzzle_size());
            temp.set_round_corners(bv.corner_round_mask_for(cell.x, cell.y));
            temp.apply_cell_face_px(+bv.get_grid_cell_face_px());
            temp.apply_cross_art_variant();
            if (src) {
                temp.set_region_color(src.get_region_color());
                if (should_freeze_idle) {
                    src.freeze_cat_idle();
                    this._mask_frozen_source_cells[ckey(cell.x, cell.y)] = true;
                }
            }
            if (should_freeze_idle) temp.freeze_cat_idle();
            this._mask_hint_cells[ckey(cell.x, cell.y)] = temp;
            return temp;
        },
        /** :1233-1235 */
        _spawn_mask_hint_cell: function (cell) { this._instantiate_mask_temp(cell).play_hint(); },
        /** :1238-1242 */
        _spawn_mask_mirror_cell: function (cell) {
            var temp = this._instantiate_mask_temp(cell), src = this._board_view.get_cell_view(cell.x, cell.y);
            if (src) temp.change_state({ state: src.get_state(), play_anim: false });
        },
        /** :1244-1252 */
        _clear_mask_hint_cells: function () {
            var keys = Object.keys(this._mask_hint_cells);
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (this._mask_frozen_source_cells[k]) {
                    var rc = k.split(','), src = this._board_view.get_cell_view(+rc[0], +rc[1]);
                    if (src) src.resume_cat_idle();
                }
                retireCell(this._mask_hint_cells[k]);
            }
            this._mask_hint_cells = {};
            this._mask_frozen_source_cells = {};
        },
        /** :1255-1258 — ô thật đổi trạng thái thì ô sao (nếu có) đổi theo, có animation. */
        _mirror_state_to_mask_hint_cell: function (r, c, state) {
            var temp = this._mask_hint_cells[ckey(r, c)];
            if (!temp) return;
            // SỬA LỖI GỐC (2): change_state có animation của ô sao phát lại tiếng X / mèo đúng lúc ô thật vừa phát
            // (hai tiếng chồng nhau). Ô sao chỉ là hình -> tắt tiếng trong lúc gọi (đồng bộ).
            var play = MDSound.play;
            MDSound.play = function () {};
            try { temp.change_state({ state: state }); } finally { MDSound.play = play; }
        },
        /** :1260-1266 */
        _fade_in_mask_layer: function () {
            if (this._mask_tween && this._mask_tween.isValid()) this._mask_tween.kill();
            this._mask_fading_out = false;
            var ml = this._mask_layer;
            ml.setProp('modulate:a', 0.0);
            ml.setProp('visible', true);
            this._mask_tween = MDTween.create(this.node);
            this._mask_tween.tweenProperty(ml, 'modulate:a', 1.0, _MASK_FADE_SEC);
        },
        /** :1268-1278 */
        _fade_out_mask_layer: function () {
            var self = this, ml = this._mask_layer;
            if (!isVis(ml)) return;
            if (this._mask_tween && this._mask_tween.isValid()) this._mask_tween.kill();
            this._mask_fading_out = true;
            var t = this._mask_tween = MDTween.create(this.node);
            t.tweenProperty(ml, 'modulate:a', 0.0, _MASK_FADE_SEC);
            t.tweenCallback(function () {
                self._mask_fading_out = false;
                ml.setProp('visible', false);
                ml.setProp('modulate:a', 1.0);
            });
        },
        /** :1282-1301 — 30 mảnh giấy màu rơi từ trên xuống y 1980. */
        _spawn_confetti: function () {
            var colors = _CONFETTI_COLORS.map(hexColor);
            for (var i = 0; i < 30; i++) {
                var w = randf_range(6.0, 14.0);
                var h = randf_range(10.0, 22.0);
                var rect = new MDLayout.Node({ n: 'ColorRect', t: 'ColorRect', p: {} }, { R: [] }, null);   // ColorRect.new()
                this.node.gAdd(rect);                                         // add_child (trước để z / bố cục theo cha)
                rect.setProp('size', [w, h]);
                rect.setProp('color', { c: colors[randi() % colors.length].slice() });
                rect.setProp('rotation', randf() * Math.PI * 2.0);
                rect.setProp('position', [randf_range(40.0, 1040.0), randf_range(-150.0, -40.0)]);
                rect.setProp('z_index', 10);
                var tw = MDTween.create(this.node);
                tw.tweenProperty(rect, 'position:y', 1980.0, randf_range(2.0, 3.5))
                    .setDelay(randf_range(0.0, 0.6))
                    .setEase(MDTween.EASE.IN).setTrans(MDTween.TRANS.QUAD);
                tw.tweenCallback(this._make_free(rect));                      // rect.queue_free
            }
        },
        _make_free: function (n) { return function () { if (!n._gdead) n.free(); }; },

        // ---------------------------------------------------------------- nút / bảng gợi ý
        /** :1305-1317 — HintToolPanel (Panel, không phải nút): nhấn trái ở bước 7. */
        _on_hint_tool_panel_gui_input: function (event) {
            if (!event || event.type !== 'press') return;
            if (this._current_mode !== StepMode.FREE_PLAY) return;
            if (MDAB.nu_guide.is_new_guide_flow()) this._show_g2_game_hint();
            else this._step7_show_hint();
        },
        /** :1320-1325 */
        _on_hint_btn_pressed: function () {
            if (this._current_mode !== StepMode.FREE_PLAY) return;
            if (!MDAB.nu_guide.is_new_guide_flow()) return;
            this._show_g2_game_hint();
        },
        /** :1328-1351 (nu_guide 2) — không port. */
        _show_g2_game_hint: function () { log('G2 _show_g2_game_hint not ported'); },
        /** :1426-1451 (nu_guide 2) — nhóm control thoát ngay ở điều kiện đầu. */
        _on_g2_hint_applied: function () {
            if (!MDAB.nu_guide.is_new_guide_flow() || isEmptyDict(this._g2_hint_data)) return;
            log('G2 _on_g2_hint_applied not ported');
        },
        _on_g2_hint_dismissed: function () { this._cleanup_g2_hint(); },                   // :1454-1455
        /** :1458-1460 */
        _on_g2_hint_detail_requested: function () {
            var ov = this._hint_overlay_obj();
            if (!ov) return;
            ov.update_desc(this._g2_hint_data.description !== undefined ? this._g2_hint_data.description : '');
            ov.show_dismiss_btn();
        },
        /** HintOverlay (script hint_overlay.gd) dựng khi cần + set_board (:174). */
        _hint_overlay_obj: function () {
            var n = this._hint_overlay;
            if (!n) return null;
            if (n.lazy) n = n.need();
            var o = n ? n.sobj : null;
            if (o && !this._hint_overlay_bound && typeof o.set_board === 'function') {
                o.set_board(this._board_view);
                this._hint_overlay_bound = true;
            }
            return o;
        },
        /** :1463-1469 */
        _cleanup_g2_hint: function () {
            if (this._hint_overlay) this._hint_overlay.setVisibleG(false);
            this._clear_g2_hint_highlights();
            if (this._board_view) this._board_view.clear_hint_cells();
            this._g2_hint_data = {};
        },
        /** :1417-1423 */
        _clear_g2_hint_highlights: function () {
            if (this._g2_hint_highlight_layer === null) return;
            if (!this._g2_hint_highlight_layer._gdead) this._g2_hint_highlight_layer.free();
            this._g2_hint_highlight_layer = null;
        },
        /** :1471-1474 */
        _on_confirm_btn_pressed: function () {
            if (this._current_mode !== StepMode.CONFIRM) return;
            this._emit_step_completed();
        },

        // ---------------------------------------------------------------- G2 dùng chung (rỗng ở nhóm control)
        /** :422-427 */
        _g2_clear_glow: function () {
            for (var i = 0; i < this._g2_glow_cells.length; i++) {
                var cv = this._board_view.get_cell_view(this._g2_glow_cells[i].x, this._g2_glow_cells[i].y);
                if (cv) cv.stop_grid_glow();
            }
            this._g2_glow_cells = [];
        },
        /** :432-439 */
        _g2_stop_glow_at: function (r, c) {
            var k = indexOfCell(this._g2_glow_cells, r, c);
            if (k < 0) return;
            var cv = this._board_view.get_cell_view(r, c);
            if (cv) cv.stop_grid_glow();
            this._g2_glow_cells.splice(k, 1);
        },
        /** :588-593 */
        _g2_cancel_conflict: function () {
            this._g2_conflict_token += 1;
            this._g2_conflict_busy = false;
            if (this._g2_conflict_line && !this._g2_conflict_line._gdead) this._g2_conflict_line.free();
            this._g2_conflict_line = null;
        },
        /** :514-549 (chỉ khi _flash_on_wrong_tap = nu_guide 2) — không port. */
        _g2_play_conflict: function (r, c) { log('G2 _g2_play_conflict not ported (' + r + ',' + c + ')'); },

        // ---------------------------------------------------------------- chạm trên bàn
        /** :1478-1482 */
        _is_allowed: function (r, c) { return indexOfCell(this._allowed_cells, r, c) >= 0; },
        /** :1484-1534 — pos: toạ độ cục bộ của BoardView [x, y]; pointer_to_cell trả {x: cột, y: hàng}. */
        _on_board_cell_drag_start: function (pos) {
            var bv = this._board_view;
            var cell = bv.pointer_to_cell(pos[0], pos[1]);
            if (cell.x < 0) return;
            var row = cell.y, column = cell.x;
            var start_state = bv.get_cell_state(row, column);
            if (this._current_mode === StepMode.NONE || start_state === ERROR) return;
            var can_seed_from_cat = start_state === CAT &&
                (this._current_mode === StepMode.MARK_CELLS || this._current_mode === StepMode.FREE_PLAY);
            if (start_state === CAT && !can_seed_from_cat) return;
            if (this._current_mode === StepMode.FREE_PLAY && this._step7_hint_phase > 0) {
                if (!can_seed_from_cat && !this._is_allowed(row, column)) return;
            } else if (this._current_mode !== StepMode.FREE_PLAY && !can_seed_from_cat && !this._is_allowed(row, column)) {
                return;
            }
            this._drag_start_cell = V(row, column);
            this._drag_last_cell = V(row, column);
            this._drag_had_move = false;
            this._drag_start_processed = false;
            this._drag_target_pending = false;
            if (this._current_mode === StepMode.FREE_PLAY && (this._step7_hint_phase === 0 || this._step7_hint_phase === 3)) {
                if (start_state === CAT) this._drag_target_pending = true;
                else this._drag_target_state = CS.is_blank(start_state) ? MARK : EMPTY;
            }
            if (MDAB.guide_eliminate.is_press_aligned()) {                      // :1521-1534 (nhóm 1)
                var mode_before_tap = this._current_mode;
                var hint_phase_before_tap = this._step7_hint_phase;
                var marked_count_before_tap = this._marked_count;
                this._drag_start_processed = true;
                var consumed_double_tap = this._dispatch_tap(row, column);
                var completed_mark_step = mode_before_tap === StepMode.MARK_CELLS && this._required_marks > 0 &&
                    marked_count_before_tap < this._required_marks && this._marked_count >= this._required_marks;
                var interaction_advanced = this._interaction_advanced(mode_before_tap, hint_phase_before_tap);
                if (consumed_double_tap || completed_mark_step || interaction_advanced) this._reset_drag_gesture();
            }
        },
        /** :1536-1571 — vuốt: nội suy mọi ô giữa ô trước và ô hiện tại. */
        _on_board_cell_drag_over: function (pos) {
            var cell = this._board_view.pointer_to_cell(pos[0], pos[1]);
            if (cell.x < 0) return;
            var stop_when_interaction_advances = MDAB.guide_eliminate.is_press_aligned();
            var mode_before_motion = this._current_mode;
            var hint_phase_before_motion = this._step7_hint_phase;
            var row = cell.y, column = cell.x;
            if (veq(this._drag_start_cell, -1, -1)) return;
            var current_cell = V(row, column);
            if (!same(current_cell, this._drag_start_cell)) this._drag_had_move = true;
            var row_delta = current_cell.x - this._drag_last_cell.x;
            var column_delta = current_cell.y - this._drag_last_cell.y;
            var step_count = Math.max(Math.abs(row_delta), Math.abs(column_delta));
            var first_step = !this._drag_start_processed ? 0 : 1;
            if (step_count === 0) {
                if (!this._drag_start_processed) {
                    this._apply_drag_cell(current_cell.x, current_cell.y, true);
                    if (stop_when_interaction_advances &&
                        this._interaction_advanced(mode_before_motion, hint_phase_before_motion)) {
                        this._reset_drag_gesture();
                        return;
                    }
                }
            } else {
                for (var step = first_step; step <= step_count; step++) {
                    var path_row = this._drag_last_cell.x + roundi(row_delta * step / step_count);
                    var path_column = this._drag_last_cell.y + roundi(column_delta * step / step_count);
                    this._apply_drag_cell(path_row, path_column, step === step_count);
                    if (stop_when_interaction_advances &&
                        this._interaction_advanced(mode_before_motion, hint_phase_before_motion)) {
                        this._reset_drag_gesture();
                        return;
                    }
                }
            }
            this._drag_last_cell = current_cell;
            this._drag_start_processed = true;
        },
        /** :1574-1610 */
        _apply_drag_cell: function (row, column, is_current) {
            var bv = this._board_view;
            if (this._current_mode === StepMode.MARK_CELLS && this._is_allowed(row, column)) {
                if (CS.is_blank(bv.get_cell_state(row, column))) {
                    bv.set_cell_state(row, column, MARK);
                    this._mirror_state_to_mask_hint_cell(row, column, MARK);
                    this._g2_stop_glow_at(row, column);
                    if (is_current) MDHaptic.play_at('TUTORIAL_MARK');
                    this._marked_count += 1;
                    if (this._marked_count >= this._required_marks) this._emit_step_completed();
                }
            } else if (this._current_mode === StepMode.FREE_PLAY && (this._step7_hint_phase === 1 || this._step7_hint_phase === 2)) {
                if (this._is_allowed(row, column) && CS.is_blank(bv.get_cell_state(row, column))) {
                    bv.set_cell_state(row, column, MARK);
                    this._mirror_state_to_mask_hint_cell(row, column, MARK);
                    if (is_current) MDHaptic.play_at('TUTORIAL_MARK');
                    this._step7_check_phase_complete();
                }
            } else if (this._current_mode === StepMode.FREE_PLAY && (this._step7_hint_phase === 0 || this._step7_hint_phase === 3)) {
                var current_state = bv.get_cell_state(row, column);
                if (current_state === CAT || current_state === ERROR) return;
                if (this._drag_target_pending) {
                    this._drag_target_state = CS.is_blank(current_state) ? MARK : EMPTY;
                    this._drag_target_pending = false;
                }
                if (current_state === this._drag_target_state) return;
                bv.set_cell_state(row, column, this._drag_target_state);
                this._mirror_state_to_mask_hint_cell(row, column, this._drag_target_state);
                if (is_current) MDHaptic.play_at('TUTORIAL_MARK');
            }
        },
        /** :1612-1629 — nhóm control: chạm (không rời ô) xử lý lúc nhả. */
        _on_board_cell_drag_end: function (release_pos) {
            if (release_pos === undefined || release_pos === null) release_pos = [-1.0, -1.0];
            if (veq(this._drag_start_cell, -1, -1)) return;
            if (MDAB.guide_eliminate.is_press_aligned()) {
                this._reset_drag_gesture();
                return;
            }
            var release_cell = this._board_view.pointer_to_cell(release_pos[0], release_pos[1]);
            var release_row_column = V(release_cell.y, release_cell.x);
            if (release_cell.x >= 0 && !same(release_row_column, this._drag_last_cell)) this._on_board_cell_drag_over(release_pos);
            if (this._drag_had_move) {
                this._reset_drag_gesture();
                return;
            }
            var row = this._drag_start_cell.x, column = this._drag_start_cell.y;
            this._reset_drag_gesture();
            this._dispatch_tap(row, column);
        },
        /** :1633-1647 — trả true nếu cú chạm vừa dùng hết cửa sổ chạm đúp đang mở trên ô. */
        _dispatch_tap: function (row, column) {
            if (this._board_view.get_cell_state(row, column) === CAT) return false;
            var matched_double_tap_window = veq(this._last_tap_cell, row, column);
            this._log_double_tap_interval(row, column);
            switch (this._current_mode) {
                case StepMode.MARK_CELLS: this._handle_mark_tap(row, column); break;
                case StepMode.PLACE_CAT: this._handle_place_cat_tap(row, column); break;
                case StepMode.FREE_PLAY: this._handle_free_play_tap(row, column); break;
            }
            return matched_double_tap_window && !veq(this._last_tap_cell, row, column);
        },
        /** :1650-1655 */
        _reset_drag_gesture: function () {
            this._drag_start_cell = V(-1, -1);
            this._drag_last_cell = V(-1, -1);
            this._drag_had_move = false;
            this._drag_target_pending = false;
            this._drag_start_processed = false;
        },
        /** :1658-1659 */
        _interaction_advanced: function (mode_before, hint_phase_before) {
            return mode_before !== this._current_mode || hint_phase_before !== this._step7_hint_phase;
        },
        /** :1661-1670 */
        _handle_mark_tap: function (r, c) {
            var bv = this._board_view;
            if (!CS.is_blank(bv.get_cell_state(r, c))) return;
            bv.set_cell_state(r, c, MARK);
            this._mirror_state_to_mask_hint_cell(r, c, MARK);
            this._g2_stop_glow_at(r, c);
            MDHaptic.play_at('TUTORIAL_MARK');
            this._marked_count += 1;
            if (this._marked_count >= this._required_marks) this._emit_step_completed();
        },
        /** :1672-1685 — chạm lần một mở cửa sổ, lần hai cùng ô trong cửa sổ thì đặt mèo. */
        _handle_place_cat_tap: function (r, c) {
            if (veq(this._last_tap_cell, r, c)) {
                this._last_tap_cell = V(-1, -1);
                this._g2_stop_glow_at(r, c);
                this._place_cat(r, c);
                MDHaptic.play_at('TUTORIAL_CAT');
                this._emit_step_completed();
            } else {
                this._open_double_tap_window(r, c, true);
            }
        },
        /** :1687-1731 */
        _handle_free_play_tap: function (r, c) {
            var bv = this._board_view;
            if (this._g2_conflict_busy) return;
            if (this._step7_hint_phase === 1 || this._step7_hint_phase === 2) {
                if (!this._is_allowed(r, c)) return;
                var state = bv.get_cell_state(r, c);
                if (CS.is_blank(state)) {
                    bv.set_cell_state(r, c, MARK);
                    this._mirror_state_to_mask_hint_cell(r, c, MARK);
                    MDHaptic.play_at('TUTORIAL_MARK');
                } else if (state === MARK) {
                    bv.set_cell_state(r, c, EMPTY);
                    this._mirror_state_to_mask_hint_cell(r, c, EMPTY);
                }
                this._step7_check_phase_complete();
                return;
            }
            if (this._is_allowed(r, c)) {
                if (veq(this._last_tap_cell, r, c)) {
                    this._last_tap_cell = V(-1, -1);
                    this._place_cat(r, c);
                    this._mirror_state_to_mask_hint_cell(r, c, CAT);
                    MDHaptic.play_at('TUTORIAL_CAT');
                    this._check_free_play_complete();
                } else {
                    this._open_double_tap_window(r, c, true);
                }
            } else if (this._flash_on_wrong_tap && veq(this._last_tap_cell, r, c)) {   // :1720-1728 (chỉ G2)
                this._last_tap_cell = V(-1, -1);
                if (bv.get_cell_state(r, c) === MARK) {
                    bv.set_cell_state(r, c, EMPTY);
                    this._mirror_state_to_mask_hint_cell(r, c, EMPTY);
                }
                this._g2_play_conflict(r, c);
            } else {
                this._do_single_tap_toggle(r, c);
            }
        },
        /** :1734-1744 — đủ X trên các ô của pha -> về pha 0, câu "Find the last cat!". */
        _step7_check_phase_complete: function () {
            for (var i = 0; i < this._allowed_cells.length; i++) {
                var cell = this._allowed_cells[i];
                if (this._board_view.get_cell_state(cell.x, cell.y) !== MARK) return;
            }
            this._step7_hint_phase = 0;
            this._allowed_cells = [V(2, 3)];
            this._hide_hand();
            this._clear_mask_hint_cells();
            this._fade_out_mask_layer();
            this._show_message('[center]' + tr('TUTORIAL_LAST_ONE_RICH') + '[/center]');
        },
        /** :1747-1764 — chạm bảng gợi ý lần hai: tự đánh X cả hàng / tự đặt mèo cuối. */
        _apply_step7_hint: function () {
            var bv = this._board_view;
            if (this._step7_hint_phase === 1 || this._step7_hint_phase === 2) {
                var cells = this._allowed_cells.slice();
                for (var i = 0; i < cells.length; i++) {
                    if (CS.is_blank(bv.get_cell_state(cells[i].x, cells[i].y))) {
                        bv.set_cell_state(cells[i].x, cells[i].y, MARK);
                        this._mirror_state_to_mask_hint_cell(cells[i].x, cells[i].y, MARK);
                    }
                }
                MDHaptic.play_at('TUTORIAL_MARK');
                this._step7_check_phase_complete();
            } else if (this._step7_hint_phase === 3) {
                var target = V(2, 3);
                this._place_cat(target.x, target.y);
                MDHaptic.play_at('TUTORIAL_CAT');
                this._step7_hint_phase = 0;
                this._hide_hand();
                this._clear_mask_hint_cells();
                if (isVis(this._mask_layer)) this._fade_out_mask_layer();
                this._check_free_play_complete();
            }
        },
        /** :1766-1777 — chạm đơn ô sai ở bước 7: đảo X rồi mở cửa sổ chạm đúp (không phải ô đáp án). */
        _do_single_tap_toggle: function (r, c) {
            var bv = this._board_view, cur = bv.get_cell_state(r, c);
            if (CS.is_blank(cur)) {
                bv.set_cell_state(r, c, MARK);
                this._mirror_state_to_mask_hint_cell(r, c, MARK);
                MDHaptic.play_at('TUTORIAL_MARK');
            } else if (cur === MARK) {
                bv.set_cell_state(r, c, EMPTY);
                this._mirror_state_to_mask_hint_cell(r, c, EMPTY);
            }
            this._open_double_tap_window(r, c, false);
        },
        /** :1781-1794 — mỗi cửa sổ một thế hệ: timer cũ không xoá được cửa sổ mới hơn của cùng ô. */
        _open_double_tap_window: function (r, c, on_solution_cat) {
            var self = this;
            this._double_tap_window_generation += 1;
            var generation = this._double_tap_window_generation;
            this._last_tap_cell = V(r, c);
            var sec = this._double_tap_window_sec(r, c, on_solution_cat);
            this._last_window_sec = sec;
            this._dbg_win_open_ms = _nowFn();
            this._dbg_win_open_cell = V(r, c);
            MDUI.after(sec, function () {
                if (generation !== self._double_tap_window_generation) return;
                if (veq(self._last_tap_cell, r, c)) self._last_tap_cell = V(-1, -1);
            });
        },
        /** :1796-1800 */
        _reset_double_tap_window: function () {
            this._double_tap_window_generation += 1;
            this._last_tap_cell = V(-1, -1);
            this._dbg_win_open_ms = -1;
            this._dbg_win_open_cell = V(-1, -1);
        },
        /** :1804-1808 — doubletap_protect 0: luôn 0,35 s. */
        _double_tap_window_sec: function (r, c, on_solution_cat) {
            var cfg = MDAB.doubletap_protect;
            var truth_has_cat = cfg.needs_truth() && !!on_solution_cat;
            var would_conflict = cfg.needs_conflict() && this._would_cat_conflict(r, c);
            return cfg.window_sec(truth_has_cat, would_conflict);
        },
        /** :1811-1819 (chỉ doubletap_protect 3) — QueendokuCore nằm ở MDBaseGamePage. */
        _would_cat_conflict: function (r, c) {
            if (!this._guide_regions.length) return false;
            var QC = typeof MDBaseGamePage !== 'undefined' ? MDBaseGamePage.QueendokuCore : null;
            if (!QC) { log('QueendokuCore missing (MDBaseGamePage not loaded)'); return false; }
            var placed = [];
            for (var rr = 0; rr < 4; rr++) {
                for (var cc2 = 0; cc2 < 4; cc2++) if (this._board_view.get_cell_state(rr, cc2) === CAT) placed.push(V(rr, cc2));
            }
            return QC.classify_violation(r, c, placed, this._guide_regions) !== QC.Rule.NONE;
        },
        /** :1823-1833 — chỉ in ở bản debug: OS.has_feature("rel") luôn đúng ở bản phát hành. */
        _log_double_tap_interval: function (r, c) {},
        /** :1835-1841 */
        _place_cat: function (r, c) {
            var bv = this._board_view;
            if (bv.get_cell_state(r, c) === MARK) bv.set_cell_state(r, c, EMPTY);
            if (!CS.is_blank(bv.get_cell_state(r, c))) return;
            bv.set_cell_state(r, c, CAT);
        },
        /** :1843-1848 */
        _check_free_play_complete: function () {
            for (var i = 0; i < TUTORIAL_SOLUTION.length; i++) {
                var sol = TUTORIAL_SOLUTION[i];
                if (this._board_view.get_cell_state(sol.x, sol.y) !== CAT) return;
            }
            MDHaptic.play_at('TUTORIAL_WIN');
            this._emit_step_completed();
        },

        // ---------------------------------------------------------------- khung chữ trên
        /** :1853-1857 — MsgRich (fit_content) đổi cỡ -> khung cao theo chữ + 40 px trên dưới, dính trên bàn. */
        _on_msg_rich_resized: function () {
            if (this.node._gdead || !this.node.gParent) return;             // is_inside_tree
            this._msg_panel.setProp('size:y', this._msg_rich.gh + _MSG_PANEL_PADDING_Y * 2.0);
            this._align_msg_panel_to_board();
        },
        /**
         * :1861-1866 — đáy khung chữ cách mép trên bàn _msg_to_board_gap (78 px). Gốc đọc / ghi global_position; ở
         * Godot lúc này MessagePanel_appear_2 chưa áp khung đầu (scale 1) nên x không đổi. MDAnim áp ngay scale 0,6 nên
         * global_position gồm (1 - s) x pivot: chỉ đặt y trong hệ toạ độ Root (BoardContainer và MessagePanel cùng
         * cha, không scale) — y giống hệt gốc, x giữ nguyên (xem đầu file).
         */
        _align_msg_panel_to_board: function () {
            var board_top = this._board_container.gy;
            var msg_height = this._msg_panel.gh;
            this._msg_panel.setProp('position:y', board_top - this._msg_to_board_gap - msg_height);
        },

        // ---------------------------------------------------------------- tên màu
        /** :1870-1892 — "[color=#hex]Tên[/color]" của vùng chứa ô (r, c). */
        _color_name_bbcode_for_cell: function (r, c) {
            var R = this._guide_regions;
            var region_idx = r < R.length && c < R[r].length ? R[r][c] : -1;
            if (region_idx < 0) return tr('HINT_SOME_COLOR');
            var cell_color = this._board_view.get_region_color(region_idx);
            var hex, name;
            if (MDAB.region_color.value() === MDAB.region_color.VALUE_CONTROL) {
                var ci = this._board_view.get_region_color_index(region_idx);
                var color_names = [tr('COLOR_PINK'), tr('COLOR_ROSE'), tr('COLOR_PURPLE'), tr('COLOR_MAGENTA'),
                    tr('COLOR_ORANGE'), tr('COLOR_YELLOW'), tr('COLOR_DARK_BLUE'), tr('COLOR_LIGHT_BLUE'),
                    tr('COLOR_SKY_BLUE'), tr('COLOR_TEAL'), tr('COLOR_GREEN'), tr('COLOR_BROWN')];
                name = ci < color_names.length ? color_names[ci] : tr('HINT_SOME_COLOR');
                var hex_codes = ['#D980A4', '#BC537C', '#8465D6', '#F970DE', '#FFAA6E', '#DDA916', '#49658F', '#83AAD2',
                    '#3497CB', '#289692', '#78AB5A', '#AC6F48'];
                hex = ci < hex_codes.length ? hex_codes[ci] : '#ffffff';
            } else {
                var d = darkened(cell_color, 0.28);
                hex = '#' + hex2(Math.floor(d[0] * 255)) + hex2(Math.floor(d[1] * 255)) + hex2(Math.floor(d[2] * 255));
                name = this._nearest_color_name(cell_color);
            }
            return '[color=' + hex + ']' + name + '[/color]';
        },
        /** :1896-1975 — tên của màu gần nhất (bình phương khoảng cách RGB) trong bảng; bằng nhau giữ cái trước. */
        _nearest_color_name: function (color) {
            var known = NEAREST_KNOWN.slice();
            if (MDAB.region_color.is_palette_v13()) known = known.concat(NEAREST_V13);
            else if (MDAB.region_color.is_palette_v14()) known = known.concat(NEAREST_V14);
            var best_name = tr('HINT_SOME_COLOR'), best_dist = Infinity;
            var cr = f32(color[0]), cg = f32(color[1]), cb = f32(color[2]);
            for (var i = 0; i < known.length; i++) {
                var k = hexColor(known[i][0]);
                var dr = cr - f32(k[0]), dg = cg - f32(k[1]), db = cb - f32(k[2]);
                var dd = dr * dr + dg * dg + db * db;
                if (dd < best_dist) {
                    best_dist = dd;
                    best_name = tr(known[i][1]);
                }
            }
            return best_name;
        }
    });
    MDLayout.script('scripts/module/tutorial/view/tutorial_page.gd', TutorialPage);

    // _nearest_color_name (:1897-1939): [mã màu, khoá tên]
    var NEAREST_KNOWN = [
        ['#CBCB24', 'COLOR_OLIVE_YELLOW'], ['#E45F8A', 'COLOR_ROSE'], ['#8D7AEB', 'COLOR_PURPLE'], ['#F4A2E4', 'COLOR_MAGENTA'],
        ['#FF8E3D', 'COLOR_ORANGE'], ['#F4D27B', 'COLOR_YELLOW'], ['#4B7FC0', 'COLOR_DARK_BLUE'], ['#A2C7ED', 'COLOR_LIGHT_BLUE'],
        ['#0AAECF', 'COLOR_SKY_BLUE'], ['#0DA875', 'COLOR_DARK_GREEN'], ['#88CE7A', 'COLOR_GREEN'], ['#AA7146', 'COLOR_BROWN'],
        ['#CDA400', 'COLOR_OLIVE_YELLOW'], ['#D36F8F', 'COLOR_ROSE'], ['#8979DA', 'COLOR_PURPLE'], ['#38A9C0', 'COLOR_SKY_BLUE'],
        ['#2A8C53', 'COLOR_DARK_GREEN'], ['#A86D4A', 'COLOR_BROWN'], ['#ac7147', 'COLOR_BROWN'], ['#f19e80', 'COLOR_SALMON'],
        ['#c36a8a', 'COLOR_ROSE'], ['#afb4d2', 'COLOR_LAVENDER'], ['#c58ced', 'COLOR_PURPLE'], ['#a4d987', 'COLOR_GREEN'],
        ['#6584b3', 'COLOR_DARK_BLUE'], ['#e4bc4a', 'COLOR_YELLOW'], ['#fea3e9', 'COLOR_PINK'], ['#4bb5b1', 'COLOR_TEAL'],
        ['#de7e34', 'COLOR_ORANGE'], ['#89c4e6', 'COLOR_SKY_BLUE'], ['#c9a779', 'COLOR_TAN'], ['#ca6666', 'COLOR_RED'],
        ['#686dbf', 'COLOR_INDIGO'], ['#9684ec', 'COLOR_VIOLET'], ['#ca7849', 'COLOR_ORANGE'], ['#4aba34', 'COLOR_GREEN'],
        ['#9de1e3', 'COLOR_AQUA'], ['#4cabdb', 'COLOR_DARK_BLUE'], ['#dc5599', 'COLOR_PINK'], ['#f4a4e7', 'COLOR_LILAC'],
        ['#7ee388', 'COLOR_LIME'], ['#dbbc48', 'COLOR_GOLD'], ['#b67c54', 'COLOR_BROWN'], ['#ffaf92', 'COLOR_PEACH'],
        ['#37b95e', 'COLOR_GREEN'], ['#89c4e4', 'COLOR_SKY_BLUE'], ['#a673d8', 'COLOR_PURPLE'], ['#a4da86', 'COLOR_LIME'],
        ['#6767c3', 'COLOR_INDIGO'], ['#e3bd4d', 'COLOR_GOLD'], ['#fbafea', 'COLOR_PINK'], ['#45b7b3', 'COLOR_TEAL'],
        ['#dd8240', 'COLOR_ORANGE'], ['#e4699c', 'COLOR_ROSE'],
        ['#d3d551', 'COLOR_OLIVE_YELLOW'], ['#d86c90', 'COLOR_ROSE'], ['#767ae4', 'COLOR_PURPLE'], ['#e57ee0', 'COLOR_MAGENTA'],
        ['#e76f58', 'COLOR_ORANGE'], ['#dccf95', 'COLOR_YELLOW'], ['#7284b3', 'COLOR_DARK_BLUE'], ['#c0d1dc', 'COLOR_LIGHT_BLUE'],
        ['#399295', 'COLOR_TEAL'], ['#459a5e', 'COLOR_DARK_GREEN'], ['#99dbb1', 'COLOR_GREEN'], ['#a67b63', 'COLOR_BROWN'],
        ['#dc9e7c', 'COLOR_TAN'], ['#9d9041', 'COLOR_OLIVE_YELLOW'], ['#97cf7e', 'COLOR_GREEN'], ['#618f74', 'COLOR_DARK_GREEN'],
        ['#60d8d3', 'COLOR_TEAL'], ['#76a9cc', 'COLOR_SKY_BLUE'], ['#6881d0', 'COLOR_DARK_BLUE'], ['#aa68e5', 'COLOR_PURPLE'],
        ['#d899e4', 'COLOR_VIOLET'], ['#e55ca6', 'COLOR_MAGENTA'], ['#bb7e93', 'COLOR_ROSE'], ['#dc5b6a', 'COLOR_RED']
    ];
    // :1946-1954 (region_color 13)
    var NEAREST_V13 = [
        ['#aed994', 'COLOR_LIGHT_GREEN'], ['#fab4d0', 'COLOR_LIGHT_PINK'], ['#e4bb49', 'COLOR_LIGHT_YELLOW'], ['#a7bfd7', 'COLOR_TEAL'],
        ['#6bbce7', 'COLOR_BLUE'], ['#d57374', 'COLOR_RED'], ['#ad6f48', 'COLOR_BROWN'], ['#5b75b2', 'COLOR_DARK_BLUE'],
        ['#9778d6', 'COLOR_PURPLE'], ['#48b5b2', 'COLOR_TURQUOISE'], ['#ffaa6d', 'COLOR_ORANGE'], ['#eb85b7', 'COLOR_PINK']
    ];
    // :1955-1963 (region_color 14)
    var NEAREST_V14 = [
        ['#f9d96a', 'COLOR_LIGHT_YELLOW'], ['#faaf5c', 'COLOR_ORANGE'], ['#d47363', 'COLOR_RED'], ['#ee92a7', 'COLOR_PINK'],
        ['#f9b0f7', 'COLOR_LIGHT_PINK'], ['#80db8c', 'COLOR_GREEN'], ['#c7c94a', 'COLOR_LIGHT_GREEN'], ['#46b4a9', 'COLOR_TURQUOISE'],
        ['#81d8e9', 'COLOR_SKY_BLUE'], ['#77afde', 'COLOR_BLUE'], ['#a590dd', 'COLOR_PURPLE'], ['#6862a8', 'COLOR_DARK_PURPLE']
    ];

    return {
        TutorialPage: TutorialPage,
        StepMode: StepMode,
        TUTORIAL_SOLUTION: TUTORIAL_SOLUTION,
        /** Color.darkened của Godot (float 32 bit): mảng [r, g, b, a]. */
        darkened: darkened,
        /** randf / randi của pháo giấy: fn() -> [0, 1). */
        setRandom: function (fn) { _rand = typeof fn === 'function' ? fn : Math.random; },
        /** Time.get_ticks_msec: fn() -> ms. */
        setNow: function (fn) { _nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    };
})();
