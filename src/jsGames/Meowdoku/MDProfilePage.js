// FILE: src/jsGames/Meowdoku/MDProfilePage.js
/**
 * MDProfilePage — trang hồ sơ (UI 'profile', scene profile_page) + các ô nó dựng, Meowdoku 1.19.1. Script gốc gắn qua
 * MDLayout.script, tên phương thức giữ như GDScript (số dòng cạnh code = file gốc tương ứng):
 *   profile/view/profile_page.gd          ProfilePage (extends UIFrameWindow). Signal trong .tscn: 3 nút tab -> _on_*_tab_
 *       pressed, NameEdit focus_exited / gui_input / text_submitted, RenameBtn.pressed, Confirm.tag_pressed,
 *       LockTip/Catcher.pressed -> _on_lock_tip_dismiss, GoBtn.pressed -> _on_lock_tip_go. CloseBtn: _on_close_btn_pressed
 *       (UIFrameWindow._do_create nối khi chưa ai nối — nối trong _ready để MDUI không nối hide_ui thẳng).
 *   profile/view/avatar_cell.gd           AvatarCell (UIChildWindow): avatar + khung + số lần đạt khung (bộ đếm cuộn trong
 *       Frame/Clip). Dùng chung: Home (ô avatar góc trái, create_child), award_page, rank pages, header trang này.
 *   profile/view/avatar_profile_cell.gd   AvatarProfileCell (UIChildWindow): ô chọn avatar / khung trong lưới; signal trên
 *       node: cell_pressed(id, form), cell_locked_pressed(id, form), cell_pressed_down(id, form).
 *   profile/view/costume_cell.gd          KHÔNG port: dc_costume = 0 (control) -> tab trang phục ẩn; costume_cell.tscn
 *       chưa chuyển layout. _build_costume_tab chỉ log.
 * Kèm phần engine còn thiếu, làm tại chỗ (đề nghị đưa vào MDLayout):
 *   - ScrollDragHelper (scripts/module/ui/common/scroll_drag_helper.gd) — kéo cuộn + quán tính + đàn hồi qua MDInput._input.
 *   - ScrollContainer: scroll_vertical (Range VScrollBar: kẹp [0, max - page], vị trí con = -int(value)).
 *   - clip_contents: engine MDLayout cắt (ScrollContainer bật sẵn, Frame/Clip bật trong avatar_cell.tscn; lồng nhau =
 *     giao; MDInput cắt chạm) — attachClip chỉ còn bảo đảm cờ bật.
 *   - LineEdit (NameEdit): vẽ chữ / vùng chọn / con trỏ theo theme mặc định Godot 4, focus kiểu Viewport, bàn phím ảo =
 *     ccui.TextField ẩn (attachWithIME), chữ gõ suy từ chênh lệch chuỗi của nó. Không port: kéo chọn, chạm đúp chọn từ,
 *     undo, menu ngữ cảnh.
 *
 * Hợp đồng:
 *   MDUI.show('profile'[, {from_rank_open_guide: true}]) (MDHomePage :1709-1721 / :814, MDWinPage :998-1000) — trang tự
 *     đóng (MDUI.hide('profile')) sau Confirm / X / Go của bong bóng khoá; lưu hồ sơ chỉ khi Confirm.
 *   AvatarCell: MDHomePage create_child('avatar_cell') rồi set_self / set_red_dot(bool) / play_shake; MDAwardPage
 *     set_base_visible / set_avatar_visible / set_frame(id[, form]) / set_avatar(id) / show_count_static(n) /
 *     play_count_increase(before, after) -> node AnimationPlayer / set_count_forced(n); rank: apply_player_info(info) với
 *     PlayerInfo (MDProfile.PlayerInfo, có is_self()) hoặc dict {nickname, avatar_id, frame: {id, acquired_count, form},
 *     player_id, level_index, is_robot} (player_id 'self' = mình), set_frame / set_count.
 * Ngoài: MDProfile (ProfileService), MDAB (rank_1st_frame = 1, dc_costume = 0), MDRank.isRunning
 *   (RankActivityManager.is_running), MDHomeCells.openRankHomeEntry (RankActivityManager.open_home_entry), MDHaptic
 *   (VibrateManager.play_at), MDUI, MDInput, MDAnim, MDTween, MDText, MDData.tr. Tracker: bỏ.
 * await -> callback: ProfilePage._center_scroll_on_equipped_frame / _kick_scroll_range / _close_lock_tip(done?);
 *   ScrollDragHelper._start_bounce_back (tween .finished).
 */
var MDProfilePage = (function () {
    var AVATAR_CELL = 'avatar_cell';                    // profile_page.gd:23 / avatar_profile_cell.gd:21
    var AVATAR_PROFILE_CELL = 'avatar_profile_cell';    // profile_page.gd:22
    var UI_PROFILE = 'profile';                         // UiName.PROFILE
    var DLG_AVATAR = 'avatar_dlg';                      // Tracker.Dlg.AVATAR (tracker.gd:101)

    // ------------------------------------------------------------------ tiện ích
    var _logged = {};
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function num(v, dv) { return typeof v === 'number' && isFinite(v) ? v : dv; }
    function int(v, dv) { v = Number(v); return isFinite(v) ? (v < 0 ? Math.ceil(v) : Math.floor(v)) : (dv === undefined ? 0 : dv); }
    /** round() của Godot: nửa ra xa 0. */
    function gRound(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }
    function has(o, k) { return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function get(o, k, dv) { return has(o, k) ? o[k] : dv; }
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node đã dựng (không dựng chỗ giữ lười); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function dead(n) { var r = live(n); return !r || !!r._gdead; }
    function setVis(n, v) { if (n) n.setProp('visible', !!v); }
    function visOf(n) { var r = live(n); if (r) return !!r.gvis; return !!n && n.P.visible !== false; }
    function playerOf(n) { n = real(n); return n ? n.anim() : null; }
    /** await <AnimationPlayer>.animation_finished (một lần, tên nào cũng được — như await signal gốc). */
    function onceFinished(an, fn) {
        var h = function () { an.off('animation_finished', h); fn(); };
        an.on('animation_finished', h);
    }
    /** Godot đổi offset là đặt lại rect ngay (size đọc ngay sau đó phải đúng); xếp con (queue_sort) để lượt flush sau. */
    function relayout(n) {
        var r = live(n);
        if (!r || r._gdead) return;
        var par = r.gParent;
        if (par && par.isContainer) return;
        r._anchorLayout();
        MDLayout.markDirty();
    }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    /** ProfileService (MDProfile): thiếu thì dv. */
    function prof(m, args, dv) {
        if (typeof MDProfile === 'undefined' || !MDProfile || typeof MDProfile[m] !== 'function') {
            logOnce('MDProfilePage: thieu MDProfile.' + m);
            return dv;
        }
        return MDProfile[m].apply(MDProfile, args || []);
    }
    function profEm() { return typeof MDProfile !== 'undefined' && MDProfile && typeof MDProfile.on === 'function' ? MDProfile : null; }
    /** ProfileCatalog / CostumeCatalog (model/profile_catalog.gd, model/costume_catalog.gd) — nằm trong MDProfile. */
    function PC() { return MDProfile.ProfileCatalog; }
    function CC() { return MDProfile.CostumeCatalog; }
    /** ABTestManager.<cfg>.<m>(); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) {
        var c = typeof MDAB !== 'undefined' && MDAB ? MDAB[cfg] : null;
        if (!c || typeof c[m] !== 'function') return dv;
        return c[m]();
    }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }   // VibrateManager.play_at
    function isAndroid() { return typeof cc !== 'undefined' && !!cc.sys && cc.sys.os !== undefined && cc.sys.os === cc.sys.OS_ANDROID; }
    /** get_process_delta_time(): khung trước (cocos), không có thì 1/60. */
    function frameDt() {
        if (typeof cc !== 'undefined' && cc.director && typeof cc.director.getDeltaTime === 'function') {
            var d = cc.director.getDeltaTime();
            if (typeof d === 'number' && d > 0) return d;
        }
        return 1 / 60;
    }
    /** Mảng ký tự theo code point (String Godot đếm UTF-32). */
    function cps(s) {
        var out = [];
        s = s === null || s === undefined ? '' : String(s);
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) {
                var d = s.charCodeAt(i + 1);
                if (d >= 0xDC00 && d <= 0xDFFF) { out.push(s.substring(i, i + 2)); i++; continue; }
            }
            out.push(s.charAt(i));
        }
        return out;
    }

    // ================================================================== clip_contents
    /**
     * Control.clip_contents: engine MDLayout cắt (scissor theo rect node lúc vẽ, mọi z của cây con, lồng nhau = giao).
     * Ở đây chỉ dựng node (như trước) và bảo đảm cờ bật; trả node.
     */
    function attachClip(n) {
        n = real(n);
        if (!n || n._gdead) return null;
        if (!n.P.clip_contents) n.setProp('clip_contents', true);
        return n;
    }

    // ================================================================== ScrollContainer (scroll_vertical + VScrollBar)
    /** VScrollBar.max = cỡ tối thiểu lớn nhất của con (ScrollContainer::update_scrollbars). */
    function contentMinH(sc) {
        var h = 0;
        for (var i = 0; i < sc.gChildren.length; i++) {
            var c = sc.gChildren[i];
            if (c.lazy || !c.isControl || c.P.top_level || !c.gvis) continue;
            h = Math.max(h, c.minSize()[1]);
        }
        return h;
    }
    /** max - page (âm thì 0) theo cây hiện tại. */
    function liveRange(sc) { return Math.max(0, contentMinH(sc) - sc.gh); }
    /** Range::_set_value_no_signal: làm tròn theo step 1 rồi mới kẹp [min, max - page] (giá trị kẹp có thể lẻ). */
    function rangeValue(v, r) {
        v = gRound(v);
        if (v > r) v = r;
        if (v < 0) v = 0;
        return v;
    }
    /**
     * Trạng thái cuộn của ScrollContainer: v = giá trị Range; r = max - page của VScrollBar, chỉ cập nhật lúc xếp con
     * (_reposition_children -> update_scrollbars, như Godot: ngay sau khi đổi nội dung, thanh cuộn còn số cũ tới lượt xếp
     * kế tiếp) và khi đó set_value lại (Range::set_max); over = độ vượt đàn hồi của ScrollDragHelper
     * (content.position.y = -int(v) - over). clip_contents: ScrollContainer mặc định cắt con (engine).
     */
    function scrollState(sc) {
        sc = real(sc);
        if (sc._mdScroll) return sc._mdScroll;
        var st = sc._mdScroll = { v: 0, over: 0, r: liveRange(sc) };
        var base = sc._sortContainer;
        sc._sortContainer = function () {
            var r = liveRange(this);
            if (r !== st.r) { st.r = r; st.v = rangeValue(st.v, r); }
            this._scroll = [0, Math.floor(st.v) + st.over];
            return base.apply(this, arguments);
        };
        attachClip(sc);
        return st;
    }
    /** max - page của VScrollBar (lần xếp con gần nhất). */
    function vRange(sc) { return scrollState(sc).r; }
    function queueSort(sc) { sc._sortQ = true; MDLayout.markDirty(); }
    /** scroll_vertical (get_v_scroll: int của giá trị Range). */
    function getV(sc) { sc = real(sc); return Math.floor(scrollState(sc).v); }
    /** scroll_vertical = v (set_v_scroll -> Range.set_value); cùng giá trị thì không xếp lại (không value_changed). */
    function setV(sc, v) {
        sc = real(sc);
        var st = scrollState(sc);
        v = rangeValue(int(v, 0), st.r);
        if (st.v === v) return;
        st.v = v;
        queueSort(sc);
    }
    function setOver(sc, over) {
        sc = real(sc);
        var st = scrollState(sc);
        if (st.over === over) return;
        st.over = over;
        queueSort(sc);
    }

    // ================================================================== ScrollDragHelper (scroll_drag_helper.gd)
    var DRAG_THRESHOLD = 12.0;                          // :15
    var MOTION_WINDOW_SEC = 0.06;                       // :16
    var SD = { IDLE: 0, PRESSING: 1, DRAGGING: 2, DRIFTING: 3, ELASTIC: 4 };   // :32
    var MOUSE_POINTER = -2;                             // :244 chạm giả chuột (emulate_mouse_from_touch mặc định bật)
    function ScrollDragHelper(scroll, with_inertia) {
        this._scroll = scroll;                          // :41
        this.with_inertia = !!with_inertia;             // @export :24-29
        this.friction = 0.95;
        this.min_velocity = 30.0;
        this.elastic_max_overscroll = 120.0;
        this.elastic_resist = 0.5;
        this.elastic_bounce_back_sec = 0.28;
        this._state = SD.IDLE;                          // :33-38
        this._velocity = [0.0, 0.0];                    // Vector2 (chỉ dùng .y)
        this._overscroll = 0.0;
        this._bounce_tween = null;
        this._consumed_drift_release = false;
        this._recent_motions = [];
        this._is_pressing = false;                      // :42-46
        this._drag_active = false;
        this._press_pos = [0, 0];
        this._last_pos = [0, 0];
        this._active_pointer_index = -1;
        this._vis_fn = null;
    }
    /** static attach (:48-63): một helper mỗi ScrollContainer. */
    ScrollDragHelper.attach = function (scroll, with_inertia) {
        scroll = real(scroll);
        if (!scroll) { log('ScrollDragHelper.attach: scroll is null'); return null; }
        if (scroll._mdScrollDrag) { scroll._mdScrollDrag.with_inertia = !!with_inertia; return scroll._mdScrollDrag; }
        var h = new ScrollDragHelper(scroll, with_inertia);
        scroll._mdScrollDrag = h;
        scrollState(scroll);
        h._ready();
        return h;
    };
    ScrollDragHelper.prototype = {
        /** :65-69 (+ _input của Node = MDInput.addInput). */
        _ready: function () {
            var self = this, sc = this._scroll;
            this._vis_fn = function () { self._on_scroll_visibility_changed(); };
            sc.on('visibility_changed', this._vis_fn);
            // visibility_changed Godot lan xuống mọi con; MDLayout chỉ phát ở node đổi -> nghe thêm gốc cửa sổ chứa scroll
            for (var p = sc.gParent; p; p = p.gParent) if (p._mdWin) { p.on('visibility_changed', this._vis_fn); break; }
            this._set_process(false);
            if (typeof MDInput !== 'undefined') MDInput.addInput(this, function (ev) { return self._input(ev); });
        },
        _set_process: function (on) {
            var self = this;
            this._scroll.setProcess(on ? function (dt) { self._process(dt); } : null);
        },
        _start_drift: function () {                                                 // :77-82
            if (!this._scroll || this._max_scroll() <= 0) { this._stop_drift(); return; }
            this._state = SD.DRIFTING;
            this._set_process(true);
        },
        _stop_drift: function () {                                                  // :84-87
            this._state = SD.IDLE;
            this._velocity = [0.0, 0.0];
            this._set_process(false);
        },
        _process: function (delta) {                                               // :89-94
            if (this._scroll._gdead) { this._set_process(false); return; }
            if (this._state === SD.DRIFTING) this._tick_drift(delta);
            else if (this._state === SD.ELASTIC) this._tick_elastic(delta);
        },
        _tick_drift: function (delta) {                                             // :96-126
            var sc = this._scroll;
            var new_y = getV(sc) + this._velocity[1] * delta;
            var max_y = this._max_scroll();
            var elastic_off = this.elastic_max_overscroll <= 0.0;
            if (new_y < 0.0) {
                if (elastic_off) {
                    setV(sc, 0);
                    this._overscroll = 0.0;
                    this._apply_overscroll_visual();
                    this._stop_drift();
                    return;
                }
                this._enter_elastic(new_y);
                return;
            }
            if (new_y > max_y) {
                if (elastic_off) {
                    setV(sc, int(max_y));
                    this._overscroll = 0.0;
                    this._apply_overscroll_visual();
                    this._stop_drift();
                    return;
                }
                this._enter_elastic(new_y - max_y);
                return;
            }
            setV(sc, int(new_y));
            this._apply_overscroll_visual();
            this._velocity[1] *= Math.pow(this.friction, delta * 60.0);
            if (Math.abs(this._velocity[1]) < this.min_velocity) this._stop_drift();
        },
        _enter_elastic: function (out_of_bounds) {                                  // :128-137
            this._state = SD.ELASTIC;
            var m = this.elastic_max_overscroll;
            this._overscroll = Math.max(-m, Math.min(m, out_of_bounds));
            if (this._overscroll < 0.0) setV(this._scroll, 0);
            else setV(this._scroll, this._max_scroll());
            this._apply_overscroll_visual();
            this._set_process(true);
        },
        _tick_elastic: function (delta) {                                           // :139-151
            if (Math.abs(this._velocity[1]) > 0.1) {
                var m = this.elastic_max_overscroll;
                this._overscroll += this._velocity[1] * delta;
                this._overscroll = Math.max(-m, Math.min(m, this._overscroll));
                this._velocity[1] *= Math.pow(this.friction * this.elastic_resist, delta * 60.0);
                this._apply_overscroll_visual();
                if (Math.abs(this._velocity[1]) < this.min_velocity) {
                    this._velocity = [0.0, 0.0];
                    this._start_bounce_back();
                }
            } else if (this._bounce_tween === null) {
                this._start_bounce_back();
            }
        },
        /** :153-161 — async (tween.finished). */
        _start_bounce_back: function () {
            var self = this;
            if (this._bounce_tween) this._bounce_tween.kill();
            var t = MDTween.create(this._scroll).setTrans(MDTween.TRANS.QUAD).setEase(MDTween.EASE.OUT);
            t.tweenMethod(function (v) { self._set_overscroll(v); }, this._overscroll, 0.0, this.elastic_bounce_back_sec);
            t.on('finished', function () {
                if (self._bounce_tween !== t) return;
                self._bounce_tween = null;
                self._state = SD.IDLE;
                self._set_process(false);
            });
            this._bounce_tween = t;
        },
        _rubber_band: function (excess) {                                           // :165-170
            var d = this.elastic_max_overscroll;
            if (d <= 0.0) return 0.0;
            var a = Math.abs(excess), s = excess > 0 ? 1 : (excess < 0 ? -1 : 0);
            return s * (1.0 - 1.0 / (a / d + 1.0)) * d;
        },
        _set_overscroll: function (v) {                                             // :173-175
            this._overscroll = v;
            this._apply_overscroll_visual();
        },
        /** :177-189 — content.position.y = -scroll_vertical - overscroll (content_shifted: không ai nghe trong bản port). */
        _apply_overscroll_visual: function () {
            if (!this._scroll || this._scroll._gdead) return;
            setOver(this._scroll, this._overscroll);
        },
        _on_scroll_visibility_changed: function () {                                // :191-193
            if (this._scroll && !this._scroll._gdead && !this._scroll.isVisibleInTree()) this._reset_all();
        },
        _reset_all: function () {                                                   // :195-208
            this._state = SD.IDLE;
            this._velocity = [0.0, 0.0];
            this._overscroll = 0.0;
            if (this._bounce_tween) { this._bounce_tween.kill(); this._bounce_tween = null; }
            this._apply_overscroll_visual();
            this._consumed_drift_release = false;
            this._drag_active = false;
            this._is_pressing = false;
            this._active_pointer_index = -1;
            this._recent_motions = [];
            this._set_process(false);
        },
        _max_scroll: function () { return this._scroll ? int(vRange(this._scroll)) : 0; },   // :210-216
        /** _input (:220-247) — trả true = set_input_as_handled. */
        _input: function (ev) {
            var sc = this._scroll;
            if (!sc || sc._gdead) { if (typeof MDInput !== 'undefined') MDInput.removeInput(this); return false; }
            if (!sc.isVisibleInTree()) { this._reset(); return false; }
            if (sc.mouse === 2) { this._reset(); return false; }                     // MOUSE_FILTER_IGNORE (:227-229)
            if (typeof MDUI !== 'undefined' && MDUI.isCoveredByMask && MDUI.isCoveredByMask(sc)) { this._reset(); return false; }
            if (ev.type === 'press') return this._handle_press(ev, true, MOUSE_POINTER);
            if (ev.type === 'release') return this._handle_press(ev, false, MOUSE_POINTER);
            if (ev.type === 'motion' && this._active_pointer_index === MOUSE_POINTER && this._is_pressing) return this._handle_motion(ev);
            return false;
        },
        _handle_press: function (ev, pressed, pointer_index) {                      // :249-320
            var sc = this._scroll;
            if (pressed) {
                if (!MDInput.hasPoint(sc, ev)) return false;                         // get_global_rect().has_point
                var was_in_motion = this._state === SD.DRIFTING || this._state === SD.ELASTIC;
                if (was_in_motion) {
                    this._velocity = [0.0, 0.0];
                    if (this._bounce_tween) { this._bounce_tween.kill(); this._bounce_tween = null; }
                    if (this._state === SD.ELASTIC) {
                        this._overscroll = 0.0;
                        this._apply_overscroll_visual();
                    }
                    this._consumed_drift_release = true;
                    this._set_process(false);
                }
                this._state = SD.PRESSING;
                this._is_pressing = true;
                this._drag_active = false;
                this._press_pos = [ev.x, ev.y];
                this._last_pos = [ev.x, ev.y];
                this._active_pointer_index = pointer_index;
                this._recent_motions = [];
                return false;
            }
            if (this._active_pointer_index !== pointer_index) return false;
            var was_dragging = this._drag_active;
            var should_swallow = was_dragging || this._consumed_drift_release;
            this._consumed_drift_release = false;
            if (should_swallow) this._cancel_pressed_buttons(sc);
            if (Math.abs(this._overscroll) > 0.5) {
                this._is_pressing = false;
                this._drag_active = false;
                this._active_pointer_index = -1;
                this._recent_motions = [];
                this._velocity = [0.0, 0.0];
                this._state = SD.ELASTIC;
                this._set_process(false);
                this._start_bounce_back();
                return should_swallow;
            }
            var release_v = this._calc_release_velocity();
            var should_drift = this.with_inertia && was_dragging && Math.abs(release_v) > this.min_velocity * 2.0;
            if (should_drift) {
                this._velocity = [0.0, release_v];
                this._is_pressing = false;
                this._drag_active = false;
                this._active_pointer_index = -1;
                this._recent_motions = [];
                this._start_drift();
            } else {
                this._reset();
            }
            return should_swallow;
        },
        _handle_motion: function (ev) {                                             // :322-362
            if (!this._is_pressing) return false;
            var sc = this._scroll, dy = ev.y - this._last_pos[1], handled = false;
            if (!this._drag_active) {
                var px = ev.x - this._press_pos[0], py = ev.y - this._press_pos[1];
                if (Math.sqrt(px * px + py * py) > DRAG_THRESHOLD) {
                    this._drag_active = true;
                    this._state = SD.DRAGGING;
                    this._cancel_pressed_buttons(sc);
                }
            }
            if (this._drag_active) {
                var v_enabled = num(sc.P.vertical_scroll_mode, 1) !== 0;
                // nhánh ngang (:352-353) không port: ScrollContainer dùng helper này có horizontal_scroll_mode = 0
                if (v_enabled) {
                    var rubber_on = this.with_inertia && this.elastic_max_overscroll > 0.0;
                    var max_y = this._max_scroll();
                    var virt = getV(sc) + this._overscroll - dy;
                    if (rubber_on && virt < 0.0) {
                        setV(sc, 0);
                        this._overscroll = this._rubber_band(virt);
                    } else if (rubber_on && virt > max_y) {
                        setV(sc, max_y);
                        this._overscroll = this._rubber_band(virt - max_y);
                    } else {
                        setV(sc, int(Math.max(0.0, Math.min(max_y, virt))));
                        this._overscroll = 0.0;
                    }
                    this._apply_overscroll_visual();
                }
                var dt = frameDt();
                if (dt > 0.0) {
                    this._recent_motions.push({ delta_y: dy, dt: dt });
                    this._trim_recent_motions();
                }
                handled = true;                                                     // set_input_as_handled (:361)
            }
            this._last_pos = [ev.x, ev.y];
            return handled;
        },
        _reset: function () {                                                       // :364-369
            this._is_pressing = false;
            this._drag_active = false;
            this._active_pointer_index = -1;
            this._state = SD.IDLE;
            this._recent_motions = [];
        },
        _trim_recent_motions: function () {                                         // :371-378
            var total_dt = 0.0, i;
            for (i = 0; i < this._recent_motions.length; i++) total_dt += this._recent_motions[i].dt;
            while (total_dt > MOTION_WINDOW_SEC && this._recent_motions.length > 1) {
                var oldest = this._recent_motions.shift();
                total_dt -= oldest.dt;
            }
        },
        _calc_release_velocity: function () {                                       // :380-389
            var total_dy = 0.0, total_dt = 0.0;
            for (var i = 0; i < this._recent_motions.length; i++) {
                total_dy += this._recent_motions[i].delta_y;
                total_dt += this._recent_motions[i].dt;
            }
            if (total_dt < 0.001) return 0.0;
            return -total_dy / total_dt;
        },
        /** :402-410 — disabled = true rồi trả lại: bỏ press_attempt / pressing_inside của nút đang nhấn (không phát gì). */
        _cancel_pressed_buttons: function (node) {
            node = live(node);                              // chỗ giữ lười chưa dựng: chưa có nút nào được nhấn
            if (!node || node._gdead) return;
            if (MDInput.isButton(node) && node._btn && node._btn.attempt && !node.P.toggle_mode) {
                node._btn.attempt = false;
                node._btn.inside = false;
                node._pressed = false;
                node.invalidateDraw();
            }
            for (var i = 0; i < node.gChildren.length; i++) this._cancel_pressed_buttons(node.gChildren[i]);
        }
    };

    // ================================================================== LineEdit (NameEdit)
    // Theme mặc định Godot 4 (scene/theme/default_theme.cpp): selection_color = control_selection_color (0,5 xám),
    // font_selected_color = control_font_pressed_color (trắng), caret_color = control_font_hover_color (0,95),
    // caret_width 1, caret_blink tắt. Project chỉ đặt custom_font (project.godot:90), không đổi theme.
    var SELECTION_COLOR = [0.5, 0.5, 0.5, 1];
    var FONT_SELECTED_COLOR = [1, 1, 1, 1];
    var CARET_COLOR = [0.95, 0.95, 0.95, 1];
    var CARET_WIDTH = 1;
    /** Control nhận focus khi nhấn (Viewport::_gui_input_event gán focus): Button* / LineEdit / TextEdit, hoặc focus_mode. */
    function focusable(n) {
        if (n.P.focus_mode !== undefined) return num(n.P.focus_mode, 0) !== 0;
        return !!MDInput.isButton(n) || n.gType === 'LineEdit' || n.gType === 'TextEdit';
    }
    /** Đi từ Control nhận chạm lên cha: Control focus được đầu tiên; gặp Control STOP / top_level thì dừng (viewport.cpp). */
    function focusTarget(c) {
        for (var n = c; n && !n.isLayer; n = n.gParent) {
            if (n.isControl) {
                if (focusable(n)) return n;
                if (n.mouse === 0) return null;
            }
            if (n.P && n.P.top_level) return null;
        }
        return null;
    }
    /**
     * LineEdit — MDLayout không vẽ / không gõ được LineEdit. Giữ text / editable / max_length / alignment của node; signal
     * phát trên node như Godot: text_submitted(text) (Enter: TextFieldTTF nhận '\n' -> detachWithIME), text_changed(text),
     * focus_entered(), focus_exited(). Tên phương thức theo LineEdit Godot (set_text, select_all, grab_focus ...).
     */
    function LineEditBox(node) {
        var P = node.P, self = this;
        this.node = node;
        this.editable = P.editable !== false;
        this.max_length = num(P.max_length, 0);
        this.alignment = num(P.alignment, 0);
        this._text = P.text === undefined || P.text === null ? '' : String(P.text);
        this._sel = false;              // select_all đang bật (chỉ có chọn hết / không chọn)
        this._caret = 0;                // caret_column (code point)
        this._focus = false;
        this._tf = null;                // ccui.TextField ẩn (bàn phím ảo)
        this._tf_last = '';
        this._ime_on = false;
        this._ime_skip_detach = false;
        node._mdLineEdit = this;
        node._refreshDraw = function () { self._draw(); };
        node.guiInput = function (e) { return self._gui_input(e); };
        if (typeof MDInput !== 'undefined') MDInput.addInput(this, function (ev) { return self._viewport_input(ev); });
        node.invalidateDraw();
    }
    LineEditBox.prototype = {
        get_text: function () { return this._text; },
        /** set_text: clear_internal (bỏ chọn) + chèn (cắt theo max_length) + caret_column = 0. */
        set_text: function (s) {
            var a = cps(s);
            if (this.max_length > 0 && a.length > this.max_length) a = a.slice(0, this.max_length);
            this._text = a.join('');
            this._sel = false;
            this._caret = 0;
            this.node.invalidateDraw();
        },
        is_editable: function () { return this.editable; },
        set_editable: function (v) {
            v = !!v;
            if (v === this.editable) return;
            this.editable = v;
            this.node.invalidateDraw();
        },
        get_text_length: function () { return cps(this._text).length; },
        select_all: function () {
            if (this._text === '') { this._caret = 0; this.node.invalidateDraw(); return; }
            this._sel = true;
            this.node.invalidateDraw();
        },
        deselect: function () {
            if (!this._sel) return;
            this._sel = false;
            this.node.invalidateDraw();
        },
        has_selection: function () { return this._sel; },
        get_caret_column: function () { return this._caret; },
        has_focus: function () { return this._focus; },
        /** grab_focus: FOCUS_ENTER -> bàn phím ảo nếu sửa được. */
        grab_focus: function () {
            if (this._focus) return;
            this._focus = true;
            if (this.editable) this.virtual_keyboard_show();
            this.node.invalidateDraw();
            this.node.emit('focus_entered');
        },
        release_focus: function () { if (this._focus) this._focus_lost(); },
        /** FOCUS_EXIT: tắt bàn phím, bỏ chọn (deselect_on_focus_loss_enabled mặc định bật), focus_exited. */
        _focus_lost: function () {
            this._focus = false;
            this._sel = false;
            this.virtual_keyboard_hide();
            this.node.invalidateDraw();
            this.node.emit('focus_exited');
        },
        /** _input: nhấn lên Control focus được khác -> nó lấy focus (ô này mất focus); nhấn lên ô này -> lấy focus. */
        _viewport_input: function (ev) {
            var n = this.node;
            if (n._gdead) { MDInput.removeInput(this); return false; }
            if (ev.type !== 'press' || !n.isVisibleInTree()) return false;
            var tgt = focusTarget(MDInput.pick(ev));
            if (!tgt) return false;
            if (tgt === n) { if (!this._focus) this.grab_focus(); }
            else if (this._focus) this._focus_lost();
            return false;
        },
        /** gui_input riêng của LineEdit (signal gui_input của trang chạy trước; trang accept thì không tới đây). */
        _gui_input: function (e) {
            if (!this.editable || !this._focus) return true;
            if (e.type === 'press') {                         // đặt con trỏ chỗ nhấn, bỏ chọn
                this._sel = false;
                this._caret = this._caret_at_x(e.x);
                this.node.invalidateDraw();
            } else if (e.type === 'release') {
                this.virtual_keyboard_show();
            }
            return true;
        },
        // ---------------- bàn phím ảo (DisplayServer.virtual_keyboard_show / hide)
        _ensure_tf: function () {
            if (this._tf) return this._tf;
            if (typeof ccui === 'undefined' || !ccui.TextField) return null;
            var self = this, tf;
            try { tf = new ccui.TextField(); } catch (e) { logOnce('MDProfilePage: TextField loi ' + e); return null; }
            tf.setTouchEnabled(false);
            if (typeof tf.setMaxLengthEnabled === 'function') tf.setMaxLengthEnabled(false);   // max_length cắt ở _apply_edit
            tf.setVisible(false);
            tf.addEventListener(function (sender, type) { self._on_tf_event(type); });
            this.node.addChild(tf, -300000);                  // con cocos (không phải con Godot): onEnter -> scheduleUpdate
            this._tf = tf;
            return tf;
        },
        /** Mở / mở lại bàn phím với chữ hiện tại (attachWithIME lần nữa = mở lại bàn phím, nạp lại bộ đệm IME). */
        virtual_keyboard_show: function () {
            var tf = this._ensure_tf();
            if (!tf) return;
            tf.setString(this._text);
            this._tf_last = String(tf.getString());
            tf.attachWithIME();
            this._ime_on = true;
        },
        virtual_keyboard_hide: function () {
            if (!this._tf || !this._ime_on) return;
            this._ime_on = false;
            this._ime_skip_detach = true;
            this._tf.detachWithIME();
        },
        /** Sự kiện TextField (gộp theo khung: xoá trước chèn) -> chênh lệch chuỗi so với lần trước. */
        _on_tf_event: function (type) {
            var T = ccui.TextField;
            if (type === T.EVENT_DETACH_WITH_IME) {
                if (this._ime_skip_detach) { this._ime_skip_detach = false; return; }
                this._ime_on = false;
                if (this._focus && this.editable) this.node.emit('text_submitted', this._text);
                return;
            }
            if (type !== T.EVENT_INSERT_TEXT && type !== T.EVENT_DELETE_BACKWARD) return;
            var cur = String(this._tf.getString()), old = this._tf_last;
            this._tf_last = cur;
            if (!this._focus || !this.editable) return;
            var p = 0, m = Math.min(old.length, cur.length);
            while (p < m && old.charCodeAt(p) === cur.charCodeAt(p)) p++;
            if (p > 0) { var hc = old.charCodeAt(p - 1); if (hc >= 0xD800 && hc <= 0xDBFF) p--; }   // không cắt đôi cặp surrogate
            var del = cps(old.substring(p)).length, ins = cur.substring(p);
            if (!del && !ins) return;
            this._apply_edit(del, ins);
        },
        /**
         * Gõ / xoá tại con trỏ như LineEdit: có vùng chọn thì selection_delete trước (xoá lùi chỉ xoá vùng chọn); chèn cắt
         * theo max_length (text_change_rejected), bỏ xuống dòng.
         */
        _apply_edit: function (del, ins) {
            var a = cps(this._text), c = Math.max(0, Math.min(this._caret, a.length));
            if (this._sel) { a = []; c = 0; this._sel = false; del = 0; }
            var d = Math.min(del, c);
            a.splice(c - d, d);
            c -= d;
            var add = cps(String(ins).replace(/[\r\n]/g, ''));
            if (this.max_length > 0) {
                var room = Math.max(0, this.max_length - a.length);
                if (add.length > room) add = add.slice(0, room);
            }
            for (var i = 0; i < add.length; i++) a.splice(c + i, 0, add[i]);
            c += add.length;
            this._text = a.join('');
            this._caret = c;
            this.node.invalidateDraw();
            this.node.emit('text_changed', this._text);
        },
        // ---------------- vẽ (LineEdit::_notification DRAW, StyleBoxEmpty: lề 0)
        _metrics: function () {
            var n = this.node, P = n.P, f = n._font();
            var fs = num(P['theme_override_font_sizes/font_size'], 16);
            var a = cps(this._text), adv = [0], i;
            for (i = 0; i < a.length; i++) adv.push(MDText.width(a.slice(0, i + 1).join(''), f.w || 400, fs, f.sg || 0, f.ss || 0));
            var tw = adv[a.length], W = n.gw, x0;
            if (tw <= W) {
                // HORIZONTAL_ALIGNMENT_LEFT: 0, CENTER: int(size - text_width) / 2, RIGHT: size - text_width
                x0 = this.alignment === 1 ? Math.floor(Math.floor(W - tw) / 2) : (this.alignment === 2 ? Math.floor(W - tw) : 0);
            } else {
                // tràn: bám trái, đang sửa thì cuộn cho thấy con trỏ (scroll_offset)
                x0 = 0;
                if (this._focus && this.editable) {
                    var cx = adv[Math.min(this._caret, a.length)];
                    if (cx + CARET_WIDTH > W) x0 = W - CARET_WIDTH - cx;
                }
            }
            return { f: f, fs: fs, chars: a, adv: adv, x0: x0, th: MDText.lineH(fs) };
        },
        _caret_at_x: function (x) {
            var M = this._metrics(), a = M.chars;
            for (var i = 0; i < a.length; i++) if (x < M.x0 + (M.adv[i] + M.adv[i + 1]) / 2) return i;
            return a.length;
        },
        _draw: function () {
            var n = this.node, P = n.P;
            if (typeof MDText === 'undefined') return;
            var editing = this._focus && this.editable;
            var key = n.gw + 'x' + n.gh + '|' + (editing ? 1 : 0) + (this._sel ? 1 : 0) + (this.editable ? 1 : 0) + '|' +
                this._caret + '|' + this._text;
            if (n._drKey === key) return;
            n._drKey = key;
            var M = this._metrics(), W = n.gw, H = n.gh, a = M.chars, adv = M.adv, first = -1, last = -1, i;
            // chỉ vẽ glyph nằm trọn trong ô (LineEdit bỏ glyph tràn mép)
            for (i = 0; i < a.length; i++) {
                if (M.x0 + adv[i] >= -0.01 && M.x0 + adv[i + 1] <= W + 0.01) { if (first < 0) first = i; last = i; }
            }
            // y_ofs = int((y_area - text_height) / 2) tính từ mép trên; yb = đáy dòng chữ theo trục cocos (y lên)
            var yb = H - int((H - M.th) / 2) - M.th, root = new cc.Node();
            root.setCascadeOpacityEnabled(true);
            root.setCascadeColorEnabled(true);
            if (this._sel && first >= 0) {
                var s0 = M.x0 + adv[first], s1 = M.x0 + adv[last + 1];
                var sl = new cc.LayerColor(MDLayout.cc4(SELECTION_COLOR), s1 - s0, M.th);
                sl.setOpacity(MDLayout.op(SELECTION_COLOR));
                sl.setPosition(s0, yb);
                root.addChild(sl);
            }
            if (first >= 0) {
                var col = this._sel ? FONT_SELECTED_COLOR : MDLayout.colorOf(
                    P[this.editable ? 'theme_override_colors/font_color' : 'theme_override_colors/font_uneditable_color'], [0.875, 0.875, 0.875, 1]);
                var spec = { segs: [{ t: a.slice(first, last + 1).join(''), w: M.f.w || 400, fs: M.fs, c: col, ol: 0, olc: [0, 0, 0, 1],
                    sh: null, sg: M.f.sg || 0, ss: M.f.ss || 0 }], wrap: 0, ha: 0, va: 0, ls: 0, ell: false, fsDefault: M.fs,
                    maxLines: -1, visChars: -1 };
                var b = MDText.block(spec, adv[last + 1] - adv[first], M.th);
                b.setPosition(M.x0 + adv[first], yb);
                root.addChild(b);
            }
            if (editing) {
                var cx = M.x0 + adv[Math.min(this._caret, a.length)];
                var car = new cc.LayerColor(MDLayout.cc4(CARET_COLOR), CARET_WIDTH, M.th);
                car.setOpacity(MDLayout.op(CARET_COLOR));
                car.setPosition(cx, yb);
                root.addChild(car);
            }
            n._setDraw(root);
        }
    };

    // ================================================================== AvatarCell (avatar_cell.gd)
    var AvatarCell = MDUI.page({
        _init: function () {
            var P = this.node.P;
            this.avatar_textures = P.avatar_textures && P.avatar_textures.slice ? P.avatar_textures.slice() : [];   // @export :26
            this.frame_textures = P.frame_textures && P.frame_textures.slice ? P.frame_textures.slice() : [];       // @export :29
            this._is_self = false;                                                     // :32
            this._base = null; this._avatar = null; this._frame = null; this._red_dot = null;
            this._count_badge = null; this._count_badge_new = null; this._count_anim = null;
        },
        /** @onready (:16-22); Frame/Clip có clip_contents = true (avatar_cell.tscn) -> cắt bộ đếm. */
        _ready: function () {
            var n = this.node;
            this._base = n.find('Base');
            this._avatar = n.find('Base/Avatar');
            this._frame = n.find('Frame');
            this._red_dot = n.find('RedDot');
            this._count_badge = n.find('Frame/Clip/CountBadge');
            this._count_badge_new = n.find('Frame/Clip/CountBadgeNew');
            this._count_anim = n.find('AnimationPlayer');
            var clip = n.find('Frame/Clip');
            if (clip) attachClip(clip);
        },
        on_show: function (params) { if (this._is_self) this._apply_self(); },    // :38-41
        set_self: function () { this._is_self = true; this._apply_self(); },     // :49-51
        /** :55-64 — PlayerInfo (is_self()) hoặc dict cùng khoá (player_id 'self' = mình). */
        apply_player_info: function (info) {
            if (info === null || info === undefined) return;
            this._is_self = typeof info.is_self === 'function' ? !!info.is_self() : get(info, 'player_id', '') === 'self';
            var fr = get(info, 'frame', null);
            var frame_id = fr ? int(get(fr, 'id', 0), 0) : 0, form = fr ? int(get(fr, 'form', 0), 0) : 0;
            this.set_info(int(get(info, 'avatar_id', 0), 0), frame_id, form);
            this.set_count(fr ? int(get(fr, 'acquired_count', -1), -1) : -1);
        },
        set_info: function (avatar_id, frame_id, form) {                            // :68-70
            this.set_avatar(avatar_id);
            this.set_frame(frame_id, form === undefined ? 0 : form);
        },
        set_avatar: function (avatar_id) {                                          // :74-76
            var idx = PC().AVATAR_IDS.indexOf(avatar_id);
            this._avatar.setProp('texture', idx >= 0 && idx < this.avatar_textures.length ? this.avatar_textures[idx] : null);
        },
        /** :82-95 — rank_1st_frame tắt thì mọi bậc về 0; khung id 0 / không có ảnh -> ẩn khung. */
        set_frame: function (frame_id, form) {
            if (form === undefined) form = 0;
            if (form !== 0 && !ab('rank_1st_frame', 'is_enabled', true)) form = 0;
            var idx = this._frame_index(frame_id, form);
            if (idx >= 0 && idx < this.frame_textures.length) {
                this._frame.setProp('texture', this.frame_textures[idx]);
                setVis(this._frame, true);
            } else {
                this._frame.setProp('texture', null);
                setVis(this._frame, false);
            }
            this.set_count(frame_id !== 0 ? int(prof('get_frame_count', [frame_id], -1), -1) : -1);
        },
        set_base_visible: function (shown) { setVis(this._base, shown); },          // :101-102
        set_avatar_visible: function (shown) { setVis(this._avatar, shown); },      // :106-107
        set_frame_visible: function (shown) { setVis(this._frame, shown); },        // :112-113
        set_count: function (count) {                                               // :118-123
            if (count >= 1) {
                this._count_badge.setText(String(count));
                setVis(this._count_badge, true);
            } else {
                setVis(this._count_badge, false);
            }
        },
        set_count_forced: function (n) {                                            // :127-129
            this._count_badge.setText(String(n));
            setVis(this._count_badge, true);
        },
        /** :135-147 — bộ đếm đứng yên ở chỗ gốc, ẩn số mới. */
        show_count_static: function (n) {
            if (this._count_badge) this._count_badge.setProp('position', [4, -5]);
            if (this._count_badge_new) this._count_badge_new.setProp('position', [4, 15]);
            this._count_badge.setText(String(n));
            setVis(this._count_badge, true);
            if (this._count_badge_new) setVis(this._count_badge_new, false);
        },
        /** :152-160 — số cũ cuộn lên, số mới cuộn vào (cắt trong Frame/Clip); trả node AnimationPlayer. */
        play_count_increase: function (before, after) {
            this._count_badge.setText(String(before));
            setVis(this._count_badge, true);
            if (this._count_badge_new) {
                this._count_badge_new.setText(String(after));
                setVis(this._count_badge_new, true);
            }
            var p = this._count_anim ? playerOf(this._count_anim) : null;
            if (p && p.has('Increase')) p.play('Increase');
            return this._count_anim;
        },
        play_shake: function () {                                                   // :165-169
            var p = this._count_anim ? playerOf(this._count_anim) : null;
            if (!p || !p.has('Shake')) return;
            var n = real(this.node);
            n.setProp('pivot_offset', [n.gw * 0.5, n.gh * 0.5]);
            p.play('Shake');
        },
        set_red_dot: function (shown) { setVis(this._red_dot, shown); },            // :173-174
        _apply_self: function () { this.apply_player_info(prof('get_player_info', [], null)); },   // :180-181
        /** :186-196 — ảnh khung: khung thường theo thứ tự, khung bảng xếp hạng j sau đó, mỗi khung 5 bậc. */
        _frame_index: function (frame_id, form) {
            if (frame_id === 0) return -1;
            var C = PC(), i = C.CLASSIC_FRAME_IDS.indexOf(frame_id);
            if (i >= 0) return i;
            var j = C.LEADERBOARD_FRAME_IDS.indexOf(frame_id);
            if (j >= 0) {
                var f = C.is_valid_form(form) ? form : 0;
                return C.CLASSIC_FRAME_IDS.length + j * C.FIRST_FRAME_FORM_COUNT + f;
            }
            return -1;
        }
    });
    MDLayout.script('scripts/module/profile/view/avatar_cell.gd', AvatarCell);

    // ================================================================== AvatarProfileCell (avatar_profile_cell.gd)
    var LOCK_SHAKE_ANIM = 'Lock';                                                   // :18
    var AvatarProfileCell = MDUI.page({
        _init: function () {
            this._check = null; this._lock = null; this._anim = null;              // @onready :24-26
            this._cell = null;                                                      // :29
            this._id = 0;                                                           // :30
            this._form = 0;                                                         // :32
            this._locked = false;                                                   // :33
        },
        _ready: function () {                                                       // :35-39 (+ @onready)
            var n = this.node;
            this._check = n.find('Check');
            this._lock = n.find('Lock');
            this._anim = n.find('AnimationPlayer');
            var c = MDLayout.instance(AVATAR_CELL, real(n.find('AvatarSlot')));
            this._cell = c ? c.sobj : null;
        },
        setup_avatar: function (id) {                                               // :42-46
            this._id = id;
            this._form = 0;
            this._cell.set_frame_visible(false);
            this._cell.set_avatar(id);
        },
        setup_frame: function (id, form) {                                          // :50-54
            if (form === undefined) form = 0;
            this._id = id;
            this._form = form;
            this._cell.set_avatar_visible(false);
            this._cell.set_frame(id, form);
        },
        set_selected: function (selected) { setVis(this._check, selected); },      // :58-59
        set_locked: function (locked) {                                             // :63-65
            this._locked = !!locked;
            setVis(this._lock, locked);
        },
        show_threshold_badge: function (threshold) { this._cell.set_count_forced(threshold); },   // :69-70
        get_id: function () { return this._id; },                                   // :73-74
        get_form: function () { return this._form; },                               // :78-79
        _on_click_down: function () { this.node.emit('cell_pressed_down', this._id, this._form); },   // :84-85
        _on_click_pressed: function () {                                            // :88-94
            if (this._locked) {
                var p = playerOf(this._anim);
                if (p) p.play(LOCK_SHAKE_ANIM);
                this.node.emit('cell_locked_pressed', this._id, this._form);
            } else {
                this.node.emit('cell_pressed', this._id, this._form);
            }
        }
    });
    MDLayout.script('scripts/module/profile/view/avatar_profile_cell.gd', AvatarProfileCell);

    // ================================================================== ProfilePage (profile_page.gd)
    var POPUP_WIDTH = 900.0;                            // :72
    var LOCK_TIP_ANIM = 'Lock';                         // :75
    var LOCK_TIP_MARK = 'Mark';                         // :76
    var LOCK_TIP_AUTO_CLOSE_SEC = 3.0;                  // :79
    var IME_RESELECT_DELAY = 0.1;                       // :82
    var LAYOUT_READY_MAX_FRAMES = 12;                   // :85
    var CELL_REVEAL_MARGIN = 12.0;                      // :88
    var FRAME_BOTTOM_PAD = 0.0;                         // :93
    var FRAME_SCROLL_TOP_DOWN = 0.0;                    // :98
    var AVATAR_SCROLL_BOTTOM_EXTEND = 20.0;             // :105
    var FRAME_SCROLL_BOTTOM_EXTEND = 0.0;               // :113
    var LOCK_TIP_FIXED_Y = 365.0;                       // :118
    var TIP_TEXT_RIGHT_WITH_GO = 540.0;                 // :122
    var TIP_TEXT_RIGHT_NO_GO = 740.0;                   // :123
    var TAB_LABEL_PAD = 14.0;                           // :129
    var Tab = { AVATAR: 0, FRAME: 1, COSTUME: 2 };      // :131
    var SCROLL_TAP_TOLERANCE = 6;                       // :192
    var TIER_ROW_GAP = 20;                              // :196
    var DEFAULT_SEPARATION = 4;                         // theme mặc định BoxContainer separation
    var GEO_KEYS = ['root', 'label', 'active', 'active_label', 'btn', 'red_dot'];   // :481

    var ProfilePage = MDUI.page({
        _init: function () {
            var P = this.node.P;
            this.tab_bg_wide = P.tab_bg_wide || null;                               // @export :37
            this.tab_bg_narrow = P.tab_bg_narrow || null;                           // @export :38
            this._scroll_drag = null;                                               // :134
            this._header = null;                                                    // :136
            this._scroll_orig_top = 0.0;                                            // :138-139
            this._scroll_orig_bottom = 0.0;
            this._tab_descs = [];                                                   // :143
            this._tab_geo_base = [];                                                // :147 ({n, l, r})
            this._tab_group_width = 0.0;                                            // :149-153
            this._tab_gap = 0.0;
            this._red_dot_right_inset = 0.0;
            this._red_dot_size = 0.0;
            this._costume_cells = [];                                               // :156
            this._costume_refreshing = false;                                       // :159
            this._current_tab = Tab.AVATAR;                                         // :172
            this._pending_avatar_id = 0;                                            // :174-181
            this._pending_frame_id = 0;
            this._pending_frame_form = 0;
            this._pending_costume_id = 0;
            this._equipped_frame_cell = null;                                       // :183
            this._lock_tip_closing = false;                                         // :185
            this._lock_tip_auto_close = null;                                       // :187
            this._press_scroll_v = 0;                                               // :191
            this._from_rank_open_guide = false;                                     // :201
            this._name_edit = null;                                                 // LineEditBox của NameEdit
            var self = this;
            this._refresh_frame_red_dot_fn = function () { self._refresh_frame_red_dot(); };
            this._on_costume_changed_fn = function () { self._on_costume_changed(); };
            this._on_costume_tick_fn = function () { self._on_costume_tick(); };
            this._resync_ime_select_all_fn = function () { self._resync_ime_select_all(); };
            this._close_lock_tip_fn = function () { self._close_lock_tip(); };
        },
        /** @onready (:40-68) + CloseBtn -> _on_close_btn_pressed (ui_frame_window.gd:113-119). */
        _ready: function () {
            var n = this.node, self = this;
            this._header_slot = n.find('Content/HeaderAvatarSlot');
            this._name_edit = new LineEditBox(real(n.find('Content/Nickname/NameEdit')));
            this._tab_group = n.find('Content/TabGroup');
            this._avatar_tab = n.find('Content/TabGroup/AvatarTab');
            this._avatar_active = n.find('Content/TabGroup/AvatarTab/AvatarActive');
            this._frame_tab = n.find('Content/TabGroup/FrameTab');
            this._frame_active = n.find('Content/TabGroup/FrameTab/FrameActive');
            this._frame_red_dot = n.find('Content/TabGroup/FrameTab/RedDot');
            this._costume_tab = n.find('Content/TabGroup/CostumeTab');
            this._costume_active = n.find('Content/TabGroup/CostumeTab/CostumeActive');
            this._costume_red_dot = n.find('Content/TabGroup/CostumeTab/RedDot');
            this._costume_grid = n.find('Content/AvatarScroll/Content/CostumeGrid');
            this._grid_bg = n.find('Content/GridBg');
            this._avatar_grid = n.find('Content/AvatarScroll/Content/AvatarGrid');
            this._lb_divider = n.find('Content/AvatarScroll/Content/LeaderboardDivider');
            this._lb_grid = n.find('Content/AvatarScroll/Content/LeaderboardGrid');
            this._lb_tier_margin = n.find('Content/AvatarScroll/Content/LeaderboardTierMargin');
            this._lb_tier_grid = n.find('Content/AvatarScroll/Content/LeaderboardTierMargin/LeaderboardTierGrid');
            this._classic_divider = n.find('Content/AvatarScroll/Content/ClassicDivider');
            this._classic_grid = n.find('Content/AvatarScroll/Content/ClassicGrid');
            this._scroll = real(n.find('Content/AvatarScroll'));
            this._bottom_pad = n.find('Content/AvatarScroll/Content/BottomPad');
            this._lock_tip = n.find('Content/LockTip');
            this._lock_tip_bubble = n.find('Content/LockTip/Bubble');
            this._lock_tip_text = n.find('Content/LockTip/Bubble/TipText');
            this._lock_tip_go = n.find('Content/LockTip/Bubble/GoBtn');
            this._lock_tip_anim = n.find('AnimationPlayer');
            scrollState(this._scroll);
            var cb = n.findChild('CloseBtn');
            if (cb && !cb.hasConn('pressed')) cb.on('pressed', function () { self._on_close_btn_pressed(); });
            // Control bị ẩn (cả do cha) thì nhả focus -> focus_exited (Viewport::_gui_hide_control); MDLayout chỉ báo ở node đổi
            n.on('visibility_changed', function () {
                if (!n.isVisibleInTree() && self._name_edit) self._name_edit.release_focus();
            });
        },
        /** :161-169 */
        on_create: function () {
            this._scroll_drag = ScrollDragHelper.attach(this._scroll, true);
            this._scroll_orig_top = num(this._scroll.getProp('offset_top'), 0);
            this._scroll_orig_bottom = num(this._scroll.getProp('offset_bottom'), 0);
            this._build_tab_descs();
            this._snapshot_tab_geo();
            var h = MDLayout.instance(AVATAR_CELL, real(this._header_slot));
            this._header = h ? h.sobj : null;
        },
        /** :203-245 */
        on_show: function (params) {
            params = params || {};
            this._from_rank_open_guide = !!get(params, 'from_rank_open_guide', false);
            this._name_edit.set_text(prof('get_nickname', [], ''));
            this._name_edit.set_editable(false);
            // :210-211 khoảng cách hàng bậc = 20 trừ separation của VBox cha
            var lbm = this._lb_tier_margin, par = lbm ? lbm.gParent : null;
            var sep = par ? num(par.getProp('theme_override_constants/separation'), DEFAULT_SEPARATION) : DEFAULT_SEPARATION;
            lbm.setProp('theme_override_constants/margin_top', Math.max(0, TIER_ROW_GAP - sep));
            this._lb_divider.find('Title').setText(tr('PROFILE_FRAME_GROUP_LEADERBOARD'));
            this._classic_divider.find('Title').setText(tr('PROFILE_FRAME_GROUP_CLASSIC'));
            this._pending_avatar_id = int(prof('get_avatar_id', [], 1), 1);
            this._pending_frame_id = int(prof('get_frame_id', [], 1), 1);
            this._pending_frame_form = this._is_tiered_frame(PC().FIRST_PLACE_FRAME_ID) ? int(prof('get_frame_form', [], 0), 0) : 0;
            this._pending_costume_id = int(prof('get_costume_id', [], CC().DEFAULT_COSTUME_ID), CC().DEFAULT_COSTUME_ID);
            this._refresh_header();
            setVis(this._lock_tip, false);
            this._lock_tip_closing = false;
            this._scroll.setProp('mouse_filter', 0);                                // MOUSE_FILTER_STOP (:225)
            this._apply_tab_layout();
            this._current_tab = Tab.AVATAR;
            this._apply_tab();
            setV(this._scroll, 0);
            var pe = profEm();
            if (pe) this.connect_managed(pe, 'avatar_frame_changed', this._refresh_frame_red_dot_fn);
            this._refresh_frame_red_dot();
            if (ab('dc_costume', 'has_costume', false)) {
                if (pe) this.connect_managed(pe, 'costume_changed', this._on_costume_changed_fn);
                // ClockTicker.second_tick (:244) — bộ đếm giây chung ở MDHomeCells.clock()
                var ck = typeof MDHomeCells !== 'undefined' && MDHomeCells && MDHomeCells.clock ? MDHomeCells.clock() : null;
                if (ck) this.connect_managed(ck, 'second_tick', this._on_costume_tick_fn);
            }
            this._refresh_costume_red_dot();
        },
        _refresh_header: function () {                                             // :249-251
            if (this._header) this._header.set_info(this._pending_avatar_id, this._pending_frame_id, this._pending_frame_form);
        },
        _refresh_frame_red_dot: function () {                                       // :255-257
            if (this._frame_red_dot) setVis(this._frame_red_dot, !!prof('has_frame_red_dot', [], false));
        },
        // ---------------------------------------------------------------- đổi tên
        _on_rename_pressed: function () {                                           // :265-277
            haptic('PROFILE_RENAME');
            this._name_edit.set_editable(true);
            this._name_edit.select_all();
            this._name_edit.grab_focus();
            if (isAndroid()) this.create_countdown(IME_RESELECT_DELAY, this._resync_ime_select_all_fn);
        },
        /** :281-290 — Android: IME bắt đầu với con trỏ ở cuối, chọn lại hết rồi đưa vùng chọn cho bàn phím. */
        _resync_ime_select_all: function () {
            if (!this._name_edit.is_editable() || !this._name_edit.has_focus()) return;
            var n = this._name_edit.get_text_length();
            if (n <= 0) return;
            this._name_edit.select_all();
            this._name_edit.virtual_keyboard_show();
        },
        /** :294-301 — chưa sửa được: nhấn vào ô tên = bấm Rename (nuốt sự kiện). */
        _on_name_edit_gui_input: function (event) {
            if (this._name_edit.is_editable()) return;
            if (event && event.type === 'press') {
                this._on_rename_pressed();
                MDInput.accept_event();
            }
        },
        _on_name_submitted: function (new_text) { this._exit_name_edit(); },        // :305-306
        _on_name_focus_exited: function () {                                        // :309-311
            if (this._name_edit.is_editable()) this._exit_name_edit();
        },
        _exit_name_edit: function () {                                              // :315-318
            this._name_edit.deselect();
            this._name_edit.set_editable(false);
            this._name_edit.release_focus();
        },
        // ---------------------------------------------------------------- tab
        _on_avatar_tab_pressed: function () {                                       // :321-323
            haptic('PROFILE_AVATAR_TAB');
            this._switch_tab(Tab.AVATAR);
        },
        _on_frame_tab_pressed: function () {                                        // :326-328
            haptic('PROFILE_FRAME_TAB');
            this._switch_tab(Tab.FRAME);
        },
        _on_costume_tab_pressed: function () {                                      // :335-339
            if (!ab('dc_costume', 'has_costume', false)) return;
            haptic('PROFILE_FRAME_TAB');
            this._switch_tab(Tab.COSTUME);
        },
        _switch_tab: function (tab) {                                               // :345-351
            if (tab === this._current_tab) return;
            if (tab === Tab.COSTUME && !ab('dc_costume', 'has_costume', false)) return;
            this._current_tab = tab;
            this._apply_tab();
        },
        /** :357-422 */
        _apply_tab: function () {
            var is_avatar = this._current_tab === Tab.AVATAR, is_frame = this._current_tab === Tab.FRAME;
            var is_costume = this._current_tab === Tab.COSTUME;
            if (is_frame) prof('clear_frame_red_dot');
            if (is_costume) prof('clear_costume_red_dot');
            setVis(this._avatar_active, is_avatar);
            setVis(this._frame_active, is_frame);
            setVis(this._costume_active, is_costume);
            // :375-378 bo góc trên GridBg: góc phía tab đầu / cuối đang chọn thì vuông (StyleBoxFlat riêng của node)
            if (this._grid_bg) {
                this._set_grid_bg_corners(this._current_tab === this._leftmost_tab() ? 0 : 30,
                    this._current_tab === this._rightmost_tab() ? 0 : 30);
            }
            setVis(this._avatar_grid, is_avatar);
            setVis(this._lb_divider, is_frame);
            setVis(this._lb_grid, is_frame);
            setVis(this._lb_tier_margin, is_frame && ab('rank_1st_frame', 'is_enabled', true));
            setVis(this._classic_divider, is_frame);
            setVis(this._classic_grid, is_frame);
            setVis(this._costume_grid, is_costume);
            this._bottom_pad.setProp('custom_minimum_size:y', is_frame ? FRAME_BOTTOM_PAD : 0.0);
            var scroll_top_down = 0.0, scroll_bottom_extend = 0.0;
            if (is_avatar) {
                scroll_bottom_extend = AVATAR_SCROLL_BOTTOM_EXTEND;
            } else if (is_frame) {
                scroll_top_down = FRAME_SCROLL_TOP_DOWN;
                scroll_bottom_extend = FRAME_SCROLL_BOTTOM_EXTEND;
            }
            this._scroll.setProp('offset_top', this._scroll_orig_top + scroll_top_down);
            this._scroll.setProp('offset_bottom', this._scroll_orig_bottom + scroll_bottom_extend);
            relayout(this._scroll);
            if (!is_costume) {
                this._clear_grid(this._costume_grid);
                this._costume_cells = [];
            }
            if (is_avatar) {
                this._build_avatar_tab();
            } else if (is_frame) {
                this._build_frame_tab();
                this._center_scroll_on_equipped_frame();
            } else {
                this._build_costume_tab();
                setV(this._scroll, 0);
                this._kick_scroll_range(Tab.COSTUME);
            }
            this._refresh_frame_red_dot();
            this._refresh_costume_red_dot();
        },
        /**
         * grid_sb.corner_radius_top_left / top_right (:375-378). MDLayout vẽ StyleBoxFlat bằng mặt nạ nướng sẵn
         * (MDStyleData, tools/md_stylebox.py): chưa có mặt nạ cho bộ góc mới thì giữ bộ góc đang có (vẫn vẽ được) và log.
         */
        _set_grid_bg_corners: function (tl, tr) {
            var g = this._grid_bg, S = 'theme_override_styles/panel:';
            var R = function (k) { return Math.round(num(g.getProp(S + k), 0)); };
            var key = [tl, tr, R('corner_radius_bottom_right'), R('corner_radius_bottom_left')].join(',') + '|' +
                [R('border_width_left'), R('border_width_top'), R('border_width_right'), R('border_width_bottom')].join(',') + '|' +
                R('shadow_size');
            if (typeof MDStyleData !== 'undefined' && MDStyleData && !MDStyleData[key]) {
                logOnce('MDProfilePage: thieu mat na stylebox ' + key + ' (GridBg), giu goc cu');
                return;
            }
            g.setProp(S + 'corner_radius_top_left', tl);
            g.setProp(S + 'corner_radius_top_right', tr);
        },
        _leftmost_tab: function () { return ab('dc_costume', 'has_costume', false) ? Tab.COSTUME : Tab.AVATAR; },   // :428-429
        _rightmost_tab: function () { return Tab.FRAME; },                         // :432-433
        _build_tab_descs: function () {                                             // :444-470
            this._tab_descs = [
                { root: this._costume_tab, label: this._costume_tab.find('CostumeLab'), active: this._costume_active,
                    active_label: this._costume_active.find('CostumeLabActive'), btn: this._costume_tab.find('CostumeTabBtn'),
                    red_dot: this._costume_red_dot },
                { root: this._avatar_tab, label: this._avatar_tab.find('AvatarLab'), active: this._avatar_active,
                    active_label: this._avatar_active.find('AvatarLabActive'), btn: this._avatar_tab.find('AvatarTabBtn'),
                    red_dot: null },
                { root: this._frame_tab, label: this._frame_tab.find('FrameLab'), active: this._frame_active,
                    active_label: this._frame_active.find('FrameTabActive'), btn: this._frame_tab.find('FrameTabBtn'),
                    red_dot: this._frame_red_dot }
            ];
        },
        /** :474-486 — chụp offset trái / phải gốc của mọi node tab (để trả lại khi không có tab trang phục). */
        _snapshot_tab_geo: function () {
            var L = function (n) { return num(n.getProp('offset_left'), 0); }, R = function (n) { return num(n.getProp('offset_right'), 0); };
            this._tab_group_width = R(this._tab_group) - L(this._tab_group);
            this._tab_gap = L(this._frame_tab) - R(this._avatar_tab);
            var frame_tab_width = R(this._frame_tab) - L(this._frame_tab);
            this._red_dot_right_inset = frame_tab_width - L(this._frame_red_dot);
            this._red_dot_size = R(this._frame_red_dot) - L(this._frame_red_dot);
            this._tab_geo_base = [];
            for (var i = 0; i < this._tab_descs.length; i++) {
                for (var k = 0; k < GEO_KEYS.length; k++) {
                    var node = this._tab_descs[i][GEO_KEYS[k]];
                    if (!node) continue;
                    var seen = false;
                    for (var j = 0; j < this._tab_geo_base.length; j++) if (this._tab_geo_base[j].n === node) seen = true;
                    if (!seen) this._tab_geo_base.push({ n: node, l: L(node), r: R(node) });
                }
            }
        },
        /** :493-510 */
        _apply_tab_layout: function () {
            var has_costume = !!ab('dc_costume', 'has_costume', false);
            setVis(this._costume_tab, has_costume);
            if (!has_costume) {
                for (var i = 0; i < this._tab_geo_base.length; i++) {
                    var g = this._tab_geo_base[i];
                    g.n.setProp('offset_left', g.l);
                    g.n.setProp('offset_right', g.r);
                }
                this._apply_tab_bg(this.tab_bg_wide);
                return;
            }
            this._apply_tab_bg(this.tab_bg_narrow);
            var tab_count = this._tab_descs.length;
            var tab_width = (this._tab_group_width - this._tab_gap * (tab_count - 1)) / tab_count;
            for (var t = 0; t < tab_count; t++) this._layout_tab(this._tab_descs[t], (tab_width + this._tab_gap) * t, tab_width);
        },
        _apply_tab_bg: function (tex) {                                             // :515-522
            if (!tex) { log('ProfilePage: tab bg @export missing'); return; }
            for (var i = 0; i < this._tab_descs.length; i++) {
                var rect = this._tab_descs[i].root;
                if (rect && rect.gType === 'TextureRect') rect.setProp('texture', tex);
            }
        },
        _layout_tab: function (desc, x, width) {                                    // :528-547
            desc.root.setProp('offset_left', x);
            desc.root.setProp('offset_right', x + width);
            desc.active.setProp('offset_left', 0.0);
            desc.active.setProp('offset_right', width);
            desc.btn.setProp('offset_left', 0.0);
            desc.btn.setProp('offset_right', width);
            desc.label.setProp('offset_left', TAB_LABEL_PAD);
            desc.label.setProp('offset_right', width - TAB_LABEL_PAD);
            desc.active_label.setProp('offset_left', TAB_LABEL_PAD);
            desc.active_label.setProp('offset_right', width - TAB_LABEL_PAD);
            if (desc.red_dot) {
                var left = width - this._red_dot_right_inset;
                desc.red_dot.setProp('offset_left', left);
                desc.red_dot.setProp('offset_right', left + this._red_dot_size);
            }
        },
        // ---------------------------------------------------------------- lưới
        _build_avatar_tab: function () {                                            // :551-558
            this._clear_grid(this._avatar_grid);
            var ids = prof('list_avatar_ids', [], []) || [];
            for (var i = 0; i < ids.length; i++) {
                var cell = this._make_cell(this._avatar_grid);
                if (!cell) continue;
                cell.setup_avatar(ids[i]);
                cell.set_locked(false);
                cell.set_selected(ids[i] === this._pending_avatar_id);
            }
        },
        /** :563-591 — khung #100 có bậc: bậc 0 ở hàng bảng xếp hạng, bậc 1..4 ở lưới bậc; bậc khoá hiện số lần cần. */
        _build_frame_tab: function () {
            this._clear_grid(this._lb_grid);
            this._clear_grid(this._lb_tier_grid);
            this._clear_grid(this._classic_grid);
            this._equipped_frame_cell = null;
            var groups = prof('get_frame_groups', [], []) || [];
            for (var g = 0; g < groups.length; g++) {
                var grid = this._grid_for_group(get(groups[g], 'group', ''));
                if (!grid) continue;
                var ids = get(groups[g], 'ids', []) || [];
                for (var i = 0; i < ids.length; i++) {
                    var id = ids[i], forms = this._forms_for_frame(id);
                    for (var f = 0; f < forms.length; f++) {
                        var form = forms[f], target = grid;
                        if (form > 0 && this._is_tiered_frame(id)) target = this._lb_tier_grid;
                        var cell = this._make_cell(target);
                        if (!cell) continue;
                        cell.setup_frame(id, form);
                        var locked = !this._is_frame_form_unlocked(id, form);
                        cell.set_locked(locked);
                        var selected = !locked && id === this._pending_frame_id && form === this._pending_frame_form;
                        cell.set_selected(selected);
                        if (selected) this._equipped_frame_cell = cell;
                        if (locked && this._is_tiered_frame(id)) cell.show_threshold_badge(PC().threshold_for_form(form));
                    }
                }
            }
        },
        _forms_for_frame: function (id) {                                           // :595-598
            if (this._is_tiered_frame(id)) {
                var out = [];
                for (var i = 0; i < PC().FIRST_FRAME_FORM_COUNT; i++) out.push(i);
                return out;
            }
            return [0];
        },
        _is_tiered_frame: function (id) {                                           // :602-603
            return id === PC().FIRST_PLACE_FRAME_ID && !!ab('rank_1st_frame', 'is_enabled', true);
        },
        _is_frame_form_unlocked: function (id, form) {                              // :607-610
            if (this._is_tiered_frame(id)) return PC().is_form_unlocked(form, int(prof('get_first_place_wins', [], 0), 0));
            return !!prof('is_frame_unlocked', [id], false);
        },
        /** :619-631 — dc_costume = 0 (control): không tới; costume_cell.tscn chưa chuyển layout. */
        _build_costume_tab: function () {
            this._clear_grid(this._costume_grid);
            this._costume_cells = [];
            logOnce('MDProfilePage: costume_cell chua port (dc_costume control = 0)');
            this._refresh_costume_cells();
        },
        _refresh_costume_cells: function () {                                       // :637-653
            if (this._costume_refreshing) return;
            this._costume_refreshing = true;
            if (this._pending_costume_id !== CC().DEFAULT_COSTUME_ID && !prof('is_costume_held', [this._pending_costume_id], false)) {
                this._pending_costume_id = int(prof('get_costume_id', [], CC().DEFAULT_COSTUME_ID), CC().DEFAULT_COSTUME_ID);
            }
            for (var i = 0; i < this._costume_cells.length; i++) {
                var cell = this._costume_cells[i];
                if (!cell || dead(cell.node)) continue;
                var id = cell.get_id(), held = !!prof('is_costume_held', [id], false);
                cell.set_hold_state(held, int(prof('costume_trial_remaining_sec', [id], 0), 0));
                cell.set_selected(held && id === this._pending_costume_id);
            }
            this._costume_refreshing = false;
        },
        _on_costume_cell_pressed: function (id) {                                   // :661-672
            if (this._is_scroll_drag_release()) return;
            if (!prof('is_costume_held', [id], false)) return;
            haptic('PROFILE_FRAME_SELECT');
            if (id === this._pending_costume_id && id !== CC().DEFAULT_COSTUME_ID) this._pending_costume_id = CC().DEFAULT_COSTUME_ID;
            else this._pending_costume_id = id;
            this._refresh_costume_cells();
        },
        _on_costume_cell_pressed_down: function (id) { this._press_scroll_v = getV(this._scroll); },   // :676-677
        _on_costume_changed: function () {                                          // :681-684
            this._refresh_costume_red_dot();
            if (this._current_tab === Tab.COSTUME) this._refresh_costume_cells();
        },
        _on_costume_tick: function () {                                             // :688-691
            if (this._current_tab !== Tab.COSTUME) return;
            this._refresh_costume_cells();
        },
        _refresh_costume_red_dot: function () {                                     // :695-699
            if (!this._costume_red_dot) return;
            setVis(this._costume_red_dot, !!ab('dc_costume', 'has_costume', false) && !!prof('has_costume_red_dot', [], false));
        },
        _grid_for_group: function (group) {                                         // :703-707
            if (group === 'leaderboard') return this._lb_grid;
            if (group === 'classic') return this._classic_grid;
            return null;
        },
        /**
         * :719-738 (async) — chờ tối đa 12 khung tới khi ScrollContainer có tầm cuộn, rồi cuộn cho khung đang đeo nằm giữa.
         * done() (tuỳ chọn) khi coroutine kết thúc.
         */
        _center_scroll_on_equipped_frame: function (done) {
            var self = this, i = 0, ready = false;
            var finish = function () {
                var cell = self._equipped_frame_cell;
                if (!cell || dead(cell.node)) { setV(self._scroll, 0); if (done) done(); return; }
                if (!ready) { if (done) done(); return; }
                var cn = real(cell.node), sc = self._scroll;
                var cell_center = (MDLayout.globalPos(cn)[1] - MDLayout.globalPos(sc)[1]) + getV(sc) + cn.gh * 0.5;
                setV(sc, int(gRound(cell_center - sc.gh * 0.5)));
                if (done) done();
            };
            var step = function () {
                if (i >= LAYOUT_READY_MAX_FRAMES) { finish(); return; }
                i += 1;
                queueSort(self._scroll);
                MDUI.after(0, function () {                                         // await process_frame
                    if (!self.is_showing() || self._current_tab !== Tab.FRAME) { if (done) done(); return; }
                    if (self._v_scroll_range() > 0.0) { ready = true; finish(); return; }
                    step();
                });
            };
            step();
        },
        _v_scroll_range: function () { return vRange(this._scroll); },            // :742-746
        /** :753-760 (async) */
        _kick_scroll_range: function (tab, done) {
            var self = this, i = 0;
            var step = function () {
                if (i >= LAYOUT_READY_MAX_FRAMES) { if (done) done(); return; }
                i += 1;
                queueSort(self._scroll);
                MDUI.after(0, function () {
                    if (!self.is_showing() || self._current_tab !== tab) { if (done) done(); return; }
                    if (self._v_scroll_range() > 0.0) { if (done) done(); return; }
                    step();
                });
            };
            step();
        },
        /** :763-769 — ô mới vào lưới; trả đối tượng script (node: cell.node). */
        _make_cell: function (grid) {
            var g = real(grid);
            if (!g) return null;
            var n = MDLayout.instance(AVATAR_PROFILE_CELL, g);
            if (!n || !n.sobj) return null;
            var cell = n.sobj, self = this;
            n.on('cell_pressed', function (id, form) { self._on_cell_pressed(id, form); });
            n.on('cell_locked_pressed', function (id, form) { self._on_frame_locked_pressed(id, form, cell); });
            n.on('cell_pressed_down', function (id, form) { self._on_cell_pressed_down(id, form); });
            return cell;
        },
        _on_cell_pressed_down: function (id, form) { this._press_scroll_v = getV(this._scroll); },   // :773-774
        _is_scroll_drag_release: function () {                                      // :778-779
            return Math.abs(getV(this._scroll) - this._press_scroll_v) > SCROLL_TAP_TOLERANCE;
        },
        // ---------------------------------------------------------------- bong bóng khoá (khung #100)
        _apply_lock_tip_layout: function () {                                       // :785-795
            var rank_on = typeof MDRank !== 'undefined' && MDRank && MDRank.isRunning ? !!MDRank.isRunning() : false;
            rank_on = rank_on && !this._from_rank_open_guide;
            setVis(this._lock_tip_go, rank_on);
            if (rank_on) {
                this._lock_tip_text.setProp('offset_right', TIP_TEXT_RIGHT_WITH_GO);
                this._lock_tip_text.setProp('horizontal_alignment', 0);             // HORIZONTAL_ALIGNMENT_LEFT
            } else {
                this._lock_tip_text.setProp('offset_right', TIP_TEXT_RIGHT_NO_GO);
                this._lock_tip_text.setProp('horizontal_alignment', 1);             // HORIZONTAL_ALIGNMENT_CENTER
            }
        },
        _on_frame_locked_pressed: function (id, form, cell) {                       // :799-816
            if (this._is_scroll_drag_release()) return;
            this._scroll_cell_to_top(cell);
            this._apply_lock_tip_layout();
            var bubble = real(this._lock_tip_bubble);
            var bx = (POPUP_WIDTH - bubble.gw) * 0.5;
            bubble.setProp('position', [bx, LOCK_TIP_FIXED_Y]);
            setVis(this._lock_tip, true);
            this._lock_tip_closing = false;
            this._scroll.setProp('mouse_filter', 2);                                // MOUSE_FILTER_IGNORE (:812)
            var p = playerOf(this._lock_tip_anim);
            if (p) p.playSection(LOCK_TIP_ANIM, '', LOCK_TIP_MARK);
            this._cancel_lock_tip_auto_close();
            this._lock_tip_auto_close = this.create_countdown(LOCK_TIP_AUTO_CLOSE_SEC, this._close_lock_tip_fn);
        },
        _on_lock_tip_dismiss: function () {                                         // :820-822
            this._cancel_lock_tip_auto_close();
            this._close_lock_tip();
        },
        _on_lock_tip_go: function () {                                              // :828-832
            this._cancel_lock_tip_auto_close();
            this._close_lock_tip();
            MDUI.hide(UI_PROFILE);
            if (typeof MDHomeCells !== 'undefined' && MDHomeCells && MDHomeCells.openRankHomeEntry) MDHomeCells.openRankHomeEntry();
            else logOnce('MDProfilePage: thieu MDHomeCells.openRankHomeEntry');
        },
        _cancel_lock_tip_auto_close: function () {                                  // :836-839
            if (this._lock_tip_auto_close) this.remove_timer(this._lock_tip_auto_close);
            this._lock_tip_auto_close = null;
        },
        /** :844-855 (async): chạy nửa đóng của Lock (Mark -> hết), xong mới ẩn bong bóng + trả chạm cho ScrollContainer. */
        _close_lock_tip: function (done) {
            if (!visOf(this._lock_tip) || this._lock_tip_closing) { if (done) done(); return; }
            this._lock_tip_closing = true;
            var self = this, an = real(this._lock_tip_anim), p = an ? an.anim() : null;
            if (!p) { this._lock_tip_closing = false; setVis(this._lock_tip, false); this._scroll.setProp('mouse_filter', 0); if (done) done(); return; }
            onceFinished(an, function () {
                if (!self._lock_tip_closing) { if (done) done(); return; }
                self._lock_tip_closing = false;
                setVis(self._lock_tip, false);
                self._scroll.setProp('mouse_filter', 0);
                if (done) done();
            });
            // Đóng khi nửa mở còn đang chạy (chưa tới Mark): Godot giữ vị trí rồi _process_playback_data kẹp vào
            // [Mark, hết] ở khung sau -> nhảy tới Mark; MDAnim chỉ kẹp mép cuối nên tua tới Mark tại chỗ.
            var mk = p.mark(LOCK_TIP_ANIM, LOCK_TIP_MARK);
            if (p.isPlaying() && p.name === LOCK_TIP_ANIM && mk !== undefined && p.position() < mk) p.seek(mk, true);
            p.playSection(LOCK_TIP_ANIM, LOCK_TIP_MARK, '');
        },
        _clear_grid: function (grid) {                                              // :858-860 (queue_free -> free ngay)
            var g = live(grid);
            if (!g || g._gdead) return;
            var kids = g.gChildren.slice();
            for (var i = 0; i < kids.length; i++) {
                var c = live(kids[i]);
                if (!c || c._gdead) continue;
                if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(c);   // AnimationPlayer của ô không chạy tiếp trên node chết
                c.free();
            }
        },
        // ---------------------------------------------------------------- chọn ô
        _on_cell_pressed: function (id, form) {                                     // :866-888
            if (this._is_scroll_drag_release()) return;
            var selected_cell = null;
            if (this._current_tab === Tab.AVATAR) {
                this._pending_avatar_id = id;
                this._refresh_selection(this._avatar_grid, id, form);
                selected_cell = this._find_cell_in(this._avatar_grid, id, form);
            } else {
                this._pending_frame_id = id;
                this._pending_frame_form = form;
                this._refresh_selection(this._lb_grid, id, form);
                this._refresh_selection(this._lb_tier_grid, id, form);
                this._refresh_selection(this._classic_grid, id, form);
                selected_cell = this._find_cell_in(this._lb_grid, id, form);
                if (!selected_cell) selected_cell = this._find_cell_in(this._lb_tier_grid, id, form);
                if (!selected_cell) selected_cell = this._find_cell_in(this._classic_grid, id, form);
            }
            this._refresh_header();
            this._ensure_cell_fully_visible(selected_cell);
        },
        _cells_of: function (grid) {
            var g = live(grid), out = [];
            if (!g) return out;
            for (var i = 0; i < g.gChildren.length; i++) {
                var c = live(g.gChildren[i]);
                if (c && !c._gdead && c.sobj) out.push(c.sobj);
            }
            return out;
        },
        _find_cell_in: function (grid, id, form) {                                  // :893-897
            var cells = this._cells_of(grid);
            for (var i = 0; i < cells.length; i++) if (cells[i].get_id() === id && cells[i].get_form() === form) return cells[i];
            return null;
        },
        /** :902-916 — ô bị mép ScrollContainer che thì cuộn cho lộ hẳn (thêm lề 12). */
        _ensure_cell_fully_visible: function (cell) {
            if (!cell || dead(cell.node)) return;
            if (this._v_scroll_range() <= 0.0) return;
            var cn = real(cell.node), sc = this._scroll;
            var top = MDLayout.globalPos(cn)[1] - MDLayout.globalPos(sc)[1];
            var bottom = top + cn.gh, vh = sc.gh, delta = 0.0;
            if (top < 0.0) delta = top - CELL_REVEAL_MARGIN;
            else if (bottom > vh) delta = (bottom - vh) + CELL_REVEAL_MARGIN;
            if (delta !== 0.0) setV(sc, int(gRound(getV(sc) + delta)));
        },
        _scroll_cell_to_top: function (cell) {                                      // :921-928
            if (!cell || dead(cell.node)) return;
            if (this._v_scroll_range() <= 0.0) return;
            var top = MDLayout.globalPos(real(cell.node))[1] - MDLayout.globalPos(this._scroll)[1];
            setV(this._scroll, int(gRound(getV(this._scroll) + top - CELL_REVEAL_MARGIN)));
        },
        _refresh_selection: function (grid, selected_id, selected_form) {          // :932-934
            var cells = this._cells_of(grid);
            for (var i = 0; i < cells.length; i++) cells[i].set_selected(cells[i].get_id() === selected_id && cells[i].get_form() === selected_form);
        },
        // ---------------------------------------------------------------- lưu / đóng
        _on_confirm_pressed: function () {                                          // :941-955
            // Tracker: bỏ (track_btn_click SAVE)
            haptic('PROFILE_AVATAR_SELECT');
            prof('set_nickname', [this._name_edit.get_text()]);
            prof('set_avatar_id', [this._pending_avatar_id]);
            prof('set_frame_id', [this._pending_frame_id]);
            prof('set_frame_form', [this._pending_frame_form]);
            if (this._pending_costume_id === CC().DEFAULT_COSTUME_ID) prof('clear_costume_equip');
            else prof('set_costume_id', [this._pending_costume_id]);
            prof('notify_profile_saved');
            this._name_edit.set_text(prof('get_nickname', [], ''));
            this._refresh_header();
            MDUI.hide(UI_PROFILE);
        },
        get_dlg_name: function () { return DLG_AVATAR; },                          // :959-960
        _on_close_btn_pressed: function () {                                        // :964-967
            // Tracker: bỏ (track_btn_click CLOSE)
            haptic('PROFILE_FRAME_SELECT');
            MDUI.hide(UI_PROFILE);
        }
    });
    MDLayout.script('scripts/module/profile/view/profile_page.gd', ProfilePage);

    return {
        AvatarCell: AvatarCell, AvatarProfileCell: AvatarProfileCell, ProfilePage: ProfilePage, Tab: Tab,
        ScrollDragHelper: ScrollDragHelper, LineEditBox: LineEditBox, attachClip: attachClip,
        scrollState: scrollState, getV: getV, setV: setV, vRange: vRange
    };
})();
