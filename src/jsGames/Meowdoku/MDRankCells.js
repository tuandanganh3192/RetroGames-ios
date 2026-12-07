// FILE: src/jsGames/Meowdoku/MDRankCells.js
/**
 * MDRankCells — ô / widget dùng chung của hoạt động Bảng xếp hạng (Meowdoku 1.19.1). Script gốc gắn qua MDLayout.script
 * (đường dẫn tính từ project\ = res://), tên hàm / biến giữ như GDScript:
 *   rank_activity/view/other/treasure_box.gd       TreasureBox (rương spine RankBox1..3, chạm -> Click)
 *   rank_activity/view/rank_heart.gd               RankHeart (tim + số, Like / Cancel)
 *   rank_activity/view/other/online_tag.gd         OnlineTag (nhãn "Playing now" / "5m ago", co chữ cho vừa)
 *   rank_activity/view/other/top3_podium.gd        Top3Podium (bục 3 cột của trang bảng + trang đổi hạng v2)
 *   rank_activity/view/other/top3_podium_award.gd  Top3PodiumAward (bục 3 ghế của ô quà rank)
 *   rank_activity/view/rank_gift_cell.gd           RankGiftCell (UIChildWindow pha 1 của trang AWARD quà rank)
 * Tĩnh (không phải script node): RankOnlineHelper (view/other/rank_online_helper.gd — apply_fallback đã nằm trong
 * MDRank.getRankInfos), ScrollDragHelper (ui/common/scroll_drag_helper.gd), ScrollBox (phần ScrollContainer MDLayout chưa
 * có: scroll_vertical / get_v_scroll_bar).
 *
 * API công khai (cho trang đổi hạng v2 và rank_cell dùng lại):
 *   Đối tượng script lấy qua node: MDRankCells.sobjOf(node) (dựng chỗ giữ lười nếu cần) — vd. sobjOf(find('Top3Podium')).
 *   TreasureBox: set_rank(rank 1..3) (tier = 4 - rank), set_tier(1..3), play_click(). _input: chạm xuống trong rect -> Click.
 *   RankHeart: configure_like_display(shown, heart_count = 0, filled = false, use_inner_number = false, target_id = '',
 *       animate = false, on_pressed = fn(target_id) | null, empty_alpha = 1, unliked_inner_number_alpha = 1),
 *       is_like_target(id), set_like_state(count, filled, use_inner, animate = false, empty_alpha = 1, unliked_alpha = 1),
 *       reset_like_state().
 *   OnlineTag: apply(is_online, idle_sec, max_width, is_self = false) — chữ RANK_STATE_*, màu nền, cỡ chữ 30 -> 18, size.
 *   Top3Podium (signal 'like_heart_pressed'(robot_id) phát trên NODE): apply(rank, id_text, fish_count),
 *       set_like_display(rank, shown, heart_count = 0, filled = false, target_id = '', animate = false),
 *       refresh_robot_like_display(target_id, count, filled, animate = false), get_avatar_mount(rank) -> node,
 *       set_online_layout(tight, tag_top), apply_online(rank, show, is_online, idle_sec, is_self = false),
 *       set_show_box(show), get_collection_mount(rank) -> node, get_fish_icon_global(rank) -> [x, y] canvas Godot,
 *       set_fish_icon_above_z(rank, z), roll_fish(rank, from, to, dur), finalize_fish_roll(rank).
 *   Top3PodiumAward: apply_top3(player_infos[3]).
 *   RankGiftCell (MDUI.page; create_child('rank_gift_cell')): setup(top3_infos, place, win_count), set_has_box(b),
 *       set_win_count(place, count); phát 'collect_pressed' trên NODE ô.
 *   RankOnlineHelper: FALLBACK_SPAN, window_sec_from_ab() (rank_state=1 -> 180), is_online(next_score_sec, win),
 *       should_show(player_info, win).
 *   ScrollBox (sc = node ScrollContainer): get_v_scroll(sc) / set_v_scroll(sc, v) (= scroll_vertical, kẹp [0, max - page],
 *       đổi là xếp lại con + phát value_changed; nội dung co / khung đổi cỡ thì tự kẹp lại ở khung sau), get_h_scroll /
 *       set_h_scroll, get_v_scroll_bar(sc) -> Emitter ('value_changed'(v)) + get_max() / get_page() / get_value().
 *   ScrollDragHelper.attach(sc, with_inertia = false) -> helper (sobj của node con "_ScrollDragHelper"): with_inertia,
 *       friction, min_velocity, elastic_max_overscroll, elastic_resist, elastic_bounce_back_sec; signal 'content_shifted'
 *       phát trên helper.node (RankListViewImpl nối sync).
 *   Tiện ích: real(n), live(n), valid(n), sobjOf(n), cellCall(cellOrNode, method, args) (gọi script ô chưa port -> log một
 *   lần), relayout(n) (offset đổi -> rect đổi ngay như Godot), spineTrackPlay(trackPlayerNode, clip), gcenter(n).
 *
 * Khác gốc (ghi rõ):
 *   - "<sprite> Track 0".play("Idle_looped") (rank_gift_cell.gd:139-142): MDAnim chỉ lái player nội bộ của
 *     SpineAnimationTrack qua khoá track -> spineTrackPlay làm y như Player._playKey (đuôi _looped = lặp).
 *   - ScrollContainer không có VScrollBar / scroll_vertical / kéo chạm sẵn trong MDLayout: ScrollBox giả lập (node._scroll),
 *     ScrollDragHelper lo kéo (12 px đầu chưa qua ngưỡng thì nội dung chưa chạy — gốc có kéo sẵn của ScrollContainer).
 *   - ScrollContainer cắt nội dung bằng clip_contents của MDLayout (mặc định như Godot).
 *   - visibility_changed của Godot lan xuống con khi cha ẩn; MDLayout chỉ phát trên chính node -> helper tự dò mỗi khung
 *     lúc ScrollContainer hết hiện trong cây (_on_scroll_visibility_changed).
 *   - get_process_delta_time(): helper ghi dt khung gần nhất bằng _process riêng (luôn bật), _process gốc chỉ chạy khi
 *     set_process(true).
 * Bỏ: @tool / Engine.is_editor_hint (preview_skin), push_error chỉ còn log, InputEventScreenTouch (chạm giả chuột: mọi
 * sự kiện đi nhánh chuột pointer -2 như MDInput).
 */
var MDRankCells = (function () {
    // ------------------------------------------------------------------ tiện ích
    var _logged = {};
    function log(s) { cc.log('MDRankCells ' + s); }
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; cc.log(s); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    /** int() của GDScript: cắt về 0. */
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function clampi(v, a, b) { v = int(v); return v < a ? a : (v > b ? b : v); }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    /** round() / roundf() của Godot: nửa thì xa 0. */
    function roundG(v) { return v < 0 ? -Math.round(-v) : Math.round(v); }
    /** is_equal_approx (CMP_EPSILON 0.00001, sai số theo độ lớn). */
    function approx(a, b) {
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }
    function tr(k) { return MDData.tr(k); }
    function fmt(s, args) { return MDData.fmt(s, args); }
    /** Node thật (dựng chỗ giữ lười nếu cần). */
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node đã dựng (không dựng thêm); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    /** is_instance_valid (chỗ giữ lười chưa dựng vẫn hợp lệ). */
    function valid(n) { if (!n) return false; if (n.node && !n.gName) n = n.node; if (n.lazy && n.real) n = n.real; return !n._gdead; }
    /** Đối tượng script của node (dựng chỗ giữ lười nếu cần); node chết / không có script -> null. */
    function sobjOf(n) { n = real(n); return n && !n._gdead ? (n.sobj || null) : null; }
    function setVis(n, v) { if (n) n.setProp('visible', !!v); }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }   // VibrateManager.play_at
    function sound(k) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(k); }
    /** Node của một ô: đối tượng cửa sổ (create_child trả {node}) hoặc chính node. */
    function nodeOf(c) { return c && c.node && !c.gName ? c.node : c; }
    /**
     * Gọi phương thức script của một ô (đối tượng cửa sổ, node, chỗ giữ lười). Script chưa port (rank_cell.gd /
     * avatar_cell.gd) -> log một lần, trả undefined.
     */
    function cellCall(c, m, args) {
        if (!c) return undefined;
        var o = c.gName !== undefined || c.lazy ? sobjOf(c) : c;
        if (o && typeof o[m] === 'function') return o[m].apply(o, args || []);
        var n = live(nodeOf(c));
        logOnce('MDRankCells: script o chua port ' + (n && n.script ? n.script : '?') + ' (' + m + ')');
        return undefined;
    }
    /** Godot đổi offset / anchor là đặt lại rect ngay (MDLayout chờ tới flush). */
    function relayout(n) {
        var r = live(n);
        if (!r || r._gdead) return;
        var par = r.gParent;
        if (par && par.isContainer) return;
        if (r.isControl && !r.isLayer) r._anchorLayout();
        r.layoutTree();
    }
    /** Dời một cạnh dọc giữ chiều cao (offset_top = top, offset_bottom = top + cao) — :129-131, :173-184. */
    function setTopKeepH(n, top) {
        if (!n) return;
        var h = num(n.getProp('offset_bottom'), 0) - num(n.getProp('offset_top'), 0);
        n.setProp('offset_top', top);
        n.setProp('offset_bottom', top + h);
        relayout(n);
    }
    /** global_position + size * global_scale / 2 (tâm rect trên canvas Godot, y xuống). */
    function gcenter(n) {
        n = real(n);
        var s = MDLayout.stageScale(), vh = MDLayout.view()[1];
        var w = n.convertToWorldSpace(cc.p(n.gw * 0.5, n.gh * 0.5));
        return [w.x / s, vh - w.y / s];
    }
    /** Theme font của Label (theme_override_fonts/font; không có = Roboto 400). */
    function fontOf(n) {
        var v = n.get('theme_override_fonts/font'), r = v ? n.res(v) : null;
        return r && r.k === 'font' ? r : { w: 400 };
    }
    /** AnimationPlayer: play(name) nếu có (chỗ giữ lười dựng khi cần). */
    function playerOf(an) { an = real(an); return an && !an._gdead ? an.anim() : null; }
    /**
     * Player nội bộ "<sprite> Track N" của SpineAnimationTrack .play(clip): như MDAnim Player._playKey — đuôi "_looped" =
     * lặp, set_animation(tên, loop, track_index) lên SpineSprite; đang chạy đúng tên (chưa xong) thì để yên.
     */
    function spineTrackPlay(tp, clip) {
        if (!tp || !clip) return;
        var sat = tp.gParent;
        if (!sat || sat.gType !== 'SpineAnimationTrack') return;
        var spr = sat.gParent;
        if (spr && spr.lazy) spr = spr.need();
        if (!spr || spr._gdead || typeof spr.get_animation_state !== 'function') return;
        var loop = false, name = String(clip);
        if (/_looped$/.test(name)) { loop = true; name = name.slice(0, -7); }
        var ti = typeof sat.P.track_index === 'number' ? sat.P.track_index : 0;
        var st = spr.get_animation_state();
        if (!st) return;
        var cur = st.get_current(ti);
        if (cur && cur.get_animation() && cur.get_animation().get_name() === name && cur.get_loop() === loop &&
            (loop || !cur.is_complete())) return;
        var e = st.set_animation(name, loop, ti);
        var md = sat.P.mix_duration;
        if (e && typeof md === 'number' && md >= 0) e.set_mix_duration(md);
    }
    /** Đổi skin cả bộ xương (set_skin_by_name + set_slots_to_setup_pose). */
    function applySkin(sp, skin, update) {
        if (!sp || typeof sp.get_skeleton !== 'function') return;
        var sk = sp.get_skeleton();
        if (!sk) return;
        sk.set_skin_by_name(skin);
        sk.set_slots_to_setup_pose();
        if (update && typeof sp.update_skeleton === 'function') sp.update_skeleton(0.0);
    }

    // ================================================================== RankOnlineHelper (rank_online_helper.gd)
    var RankOnlineHelper = {
        FALLBACK_SPAN: 2,                                                       // :21
        /** :27-28 ABTestManager.rank_state.window_sec(); thiếu MDAB -> nhóm control rank_state = 1 (180 s). */
        window_sec_from_ab: function () {
            try {
                if (typeof MDAB !== 'undefined' && MDAB && MDAB.rank_state && typeof MDAB.rank_state.window_sec === 'function')
                    return int(MDAB.rank_state.window_sec());
            } catch (e) { log('rank_state.window_sec: ' + e); }
            return 180;                                                         // rank_state_config.gd:41-46
        },
        is_online: function (next_score_sec, window_sec_value) {               // :33-34
            return next_score_sec >= 0 && next_score_sec <= window_sec_value;
        },
        should_show: function (player_info, window_sec_value) {                // :40-41
            return window_sec_value > 0 && player_info !== null && player_info !== undefined;
        }
        // apply_fallback (:52-83): đã chạy trong MDRank.getRankInfos (_applyOnlineFallback)
    };

    // ================================================================== ScrollBox (ScrollContainer)
    /** Cỡ tối thiểu lớn nhất của các con Control đang hiện (largest_child_min_size). */
    function contentMin(sc) {
        var w = 0, h = 0;
        for (var i = 0; i < sc.gChildren.length; i++) {
            var c = sc.gChildren[i];
            if (c.lazy || !c.isControl || c.isLayer || !c.gvis || c.P.top_level) continue;
            var m = c.minSize();
            if (m[0] > w) w = m[0];
            if (m[1] > h) h = m[1];
        }
        return [w, h];
    }
    /** Thanh cuộn ảo (Range): max = cỡ tối thiểu nội dung, page = cỡ khung; value kẹp [0, max - page]. */
    function barOf(sc, axis) {
        sc = real(sc);
        if (!sc) return null;
        var key = axis ? '_mdVsb' : '_mdHsb';
        if (sc[key]) return sc[key];
        var b = new MDUI.Emitter();
        b._value = 0;
        b.get_max = function () { return contentMin(sc)[axis]; };
        b.get_page = function () { return axis ? sc.gh : sc.gw; };
        b.get_value = function () { return b._value; };
        sc[key] = b;
        hookClamp(sc);
        return b;
    }
    /**
     * Range::set_max / set_page (ScrollContainer._update_scrollbars lúc xếp con) kẹp lại value khi nội dung co / khung đổi
     * cỡ: nghe 'resized' của khung + các con Control, kẹp ở khung sau (không chạy lồng trong lúc xếp / sync).
     */
    function hookClamp(sc) {
        if (sc._mdClampFn) return;
        var fn = sc._mdClampFn = function () {
            if (sc._mdClampQ) return;
            sc._mdClampQ = true;
            MDUI.after(0, function () {
                sc._mdClampQ = false;
                if (sc._gdead) return;
                for (var ax = 0; ax < 2; ax++) {
                    var b = sc[ax ? '_mdVsb' : '_mdHsb'];
                    if (b && b._value > Math.max(0, b.get_max() - b.get_page())) setScroll(sc, ax, b._value);
                }
            });
        };
        sc.on('resized', fn);
        for (var i = 0; i < sc.gChildren.length; i++) {
            var c = sc.gChildren[i];
            if (!c.lazy && c.isControl && !c.isLayer) c.on('resized', fn);
        }
    }
    function setScroll(sc, axis, v) {
        sc = real(sc);
        if (!sc || sc._gdead) return;
        var b = barOf(sc, axis);
        var top = Math.max(0, b.get_max() - b.get_page());
        v = +v || 0;
        if (v > top) v = top;
        if (v < 0) v = 0;
        if (b._value === v) return;                                          // Range::set_value: không đổi thì không phát
        b._value = v;
        var s = sc._scroll ? sc._scroll.slice() : [0, 0];
        s[axis] = int(v);
        sc._scroll = s;
        sc._sortQ = true;                                                    // _scroll_moved -> queue_sort (xếp ngay)
        sc.layoutTree();
        MDLayout.markDirty();
        b.emit('value_changed', v);
    }
    var ScrollBox = {
        get_v_scroll_bar: function (sc) { return barOf(sc, 1); },
        get_h_scroll_bar: function (sc) { return barOf(sc, 0); },
        /** scroll_vertical (int). */
        get_v_scroll: function (sc) { var b = barOf(sc, 1); return b ? int(b._value) : 0; },
        set_v_scroll: function (sc, v) { setScroll(sc, 1, v); },
        get_h_scroll: function (sc) { var b = barOf(sc, 0); return b ? int(b._value) : 0; },
        set_h_scroll: function (sc, v) { setScroll(sc, 0, v); }
    };

    // ================================================================== ScrollDragHelper (scroll_drag_helper.gd)
    var DRAG_THRESHOLD = 12.0, MOTION_WINDOW_SEC = 0.06;                         // :15-16
    var DState = { IDLE: 0, PRESSING: 1, DRAGGING: 2, DRIFTING: 3, ELASTIC: 4 }; // :32
    function ScrollDragHelper(node) {
        this.node = node;
        this.with_inertia = false;                                              // :24-29 @export
        this.friction = 0.95;
        this.min_velocity = 30.0;
        this.elastic_max_overscroll = 120.0;
        this.elastic_resist = 0.5;
        this.elastic_bounce_back_sec = 0.28;
        this._state = DState.IDLE;
        this._velocity = 0.0;                   // _velocity.y (trục x không dùng)
        this._overscroll = 0.0;
        this._bounce_tween = null;
        this._consumed_drift_release = false;
        this._recent_motions = [];
        this._scroll = null;
        this._is_pressing = false;
        this._drag_active = false;
        this._press_pos = [0, 0];
        this._last_pos = [0, 0];
        this._active_pointer_index = -1;
        this._processing = false;               // set_process
        this._frame_dt = 0.0;                   // get_process_delta_time()
        this._was_vis = false;
        this._vis_fn = null;
    }
    /** :48-63 — một helper cho mỗi ScrollContainer (node con "_ScrollDragHelper"); gọi lại chỉ đổi with_inertia. */
    ScrollDragHelper.attach = function (scroll, with_inertia) {
        scroll = real(scroll);
        if (!scroll || scroll._gdead) { log('ScrollDragHelper.attach: scroll is null'); return null; }
        for (var i = 0; i < scroll.gChildren.length; i++) {
            var ch = scroll.gChildren[i];
            if (!ch.lazy && ch.sobj instanceof ScrollDragHelper) {
                ch.sobj.with_inertia = !!with_inertia;
                return ch.sobj;
            }
        }
        var hn = new MDLayout.Node({ n: '_ScrollDragHelper', t: 'Node' }, { R: [] }, null);
        var helper = new ScrollDragHelper(hn);
        hn.sobj = helper;
        helper._scroll = scroll;
        helper.with_inertia = !!with_inertia;
        scroll.gAdd(hn);
        helper._ready();
        return helper;
    };
    ScrollDragHelper.State = DState;
    ScrollDragHelper.prototype = {
        _ready: function () {                                                   // :65-69
            var self = this;
            if (this._scroll && !this._vis_fn) {
                this._vis_fn = function () { self._on_scroll_visibility_changed(); };
                this._scroll.on('visibility_changed', this._vis_fn);
            }
            this._was_vis = !!this._scroll && this._scroll.isVisibleInTree();
            this.node.setProcess(function (dt) { self._frame(dt); });
            this._set_process(false);
            MDInput.addInput(this, function (ev) { return self._input(ev); });
        },
        /** Mỗi khung: dt (get_process_delta_time), dò ẩn theo cha (visibility_changed lan xuống), rồi _process nếu bật. */
        _frame: function (dt) {
            this._frame_dt = dt;
            var sc = this._scroll, vis = !!sc && !sc._gdead && sc.isVisibleInTree();
            if (this._was_vis && !vis) this._on_scroll_visibility_changed();
            this._was_vis = vis;
            if (this._processing) this._process(dt);
        },
        _set_process: function (on) { this._processing = !!on; },
        /** :71-73 NOTIFICATION_PREDELETE */
        _notification: function (what) { if (what === 1) this._reset_all(); },
        _start_drift: function () {                                             // :77-82
            if (!this._scroll || this._max_scroll() <= 0) { this._stop_drift(); return; }
            this._state = DState.DRIFTING;
            this._set_process(true);
        },
        _stop_drift: function () {                                              // :84-87
            this._state = DState.IDLE;
            this._velocity = 0.0;
            this._set_process(false);
        },
        _process: function (delta) {                                            // :89-94
            if (this._state === DState.DRIFTING) this._tick_drift(delta);
            else if (this._state === DState.ELASTIC) this._tick_elastic(delta);
        },
        _tick_drift: function (delta) {                                         // :96-126
            var sc = this._scroll;
            var new_y = ScrollBox.get_v_scroll(sc) + this._velocity * delta;
            var max_y = this._max_scroll();
            var elastic_off = this.elastic_max_overscroll <= 0.0;
            if (new_y < 0.0) {
                if (elastic_off) {
                    ScrollBox.set_v_scroll(sc, 0);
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
                    ScrollBox.set_v_scroll(sc, int(max_y));
                    this._overscroll = 0.0;
                    this._apply_overscroll_visual();
                    this._stop_drift();
                    return;
                }
                this._enter_elastic(new_y - max_y);
                return;
            }
            ScrollBox.set_v_scroll(sc, int(new_y));                             // scroll_vertical là int: cắt phần lẻ như gốc
            this._apply_overscroll_visual();
            this._velocity *= Math.pow(this.friction, delta * 60.0);
            if (Math.abs(this._velocity) < this.min_velocity) this._stop_drift();
        },
        _enter_elastic: function (out_of_bounds) {                             // :128-137
            this._state = DState.ELASTIC;
            this._overscroll = clampf(out_of_bounds, -this.elastic_max_overscroll, this.elastic_max_overscroll);
            if (this._overscroll < 0.0) ScrollBox.set_v_scroll(this._scroll, 0);
            else ScrollBox.set_v_scroll(this._scroll, this._max_scroll());
            this._apply_overscroll_visual();
            this._set_process(true);
        },
        _tick_elastic: function (delta) {                                       // :139-151
            if (Math.abs(this._velocity) > 0.1) {
                this._overscroll += this._velocity * delta;
                this._overscroll = clampf(this._overscroll, -this.elastic_max_overscroll, this.elastic_max_overscroll);
                this._velocity *= Math.pow(this.friction * this.elastic_resist, delta * 60.0);
                this._apply_overscroll_visual();
                if (Math.abs(this._velocity) < this.min_velocity) {
                    this._velocity = 0.0;
                    this._start_bounce_back();
                }
            } else if (this._bounce_tween === null) {
                this._start_bounce_back();
            }
        },
        _start_bounce_back: function () {                                       // :153-161
            var self = this;
            if (this._bounce_tween !== null) this._bounce_tween.kill();
            var tw = MDTween.create(this.node).setTrans(MDTween.TRANS.QUAD).setEase(MDTween.EASE.OUT);
            this._bounce_tween = tw;
            tw.tweenMethod(function (v) { self._set_overscroll(v); }, this._overscroll, 0.0, this.elastic_bounce_back_sec);
            tw.on('finished', function () {
                if (self._bounce_tween === tw) self._bounce_tween = null;
                self._state = DState.IDLE;
                self._set_process(false);
            });
        },
        /** :165-170 — kéo quá mép: lực cản tăng dần, tối đa elastic_max_overscroll. */
        _rubber_band: function (excess) {
            var d = this.elastic_max_overscroll;
            if (d <= 0.0) return 0.0;
            var a = Math.abs(excess), sg = excess > 0 ? 1 : (excess < 0 ? -1 : 0);
            return sg * (1.0 - 1.0 / (a / d + 1.0)) * d;
        },
        _set_overscroll: function (v) { this._overscroll = v; this._apply_overscroll_visual(); },   // :173-175
        /** :177-189 — nội dung (con 0) dịch theo scroll + overscroll, báo content_shifted. */
        _apply_overscroll_visual: function () {
            var sc = this._scroll;
            if (!sc || sc._gdead || !sc.gChildren.length) return;
            var content = sc.gChildren[0];
            if (!content || content.lazy || !content.isControl) return;
            content.setProp('position:y', -ScrollBox.get_v_scroll(sc) - this._overscroll);
            this.node.emit('content_shifted');
        },
        _on_scroll_visibility_changed: function () {                            // :191-193
            if (this._scroll && (this._scroll._gdead || !this._scroll.isVisibleInTree())) this._reset_all();
        },
        _reset_all: function () {                                               // :195-208
            this._state = DState.IDLE;
            this._velocity = 0.0;
            this._overscroll = 0.0;
            if (this._bounce_tween !== null) { this._bounce_tween.kill(); this._bounce_tween = null; }
            this._apply_overscroll_visual();
            this._consumed_drift_release = false;
            this._drag_active = false;
            this._is_pressing = false;
            this._active_pointer_index = -1;
            this._recent_motions = [];
            this._set_process(false);
        },
        _max_scroll: function () {                                              // :210-216
            if (!this._scroll) return 0;
            var vb = ScrollBox.get_v_scroll_bar(this._scroll);
            if (!vb) return 0;
            return int(Math.max(0.0, vb.get_max() - vb.get_page()));
        },
        /** :220-247 — trả true = set_input_as_handled (GUI không nhận). */
        _input: function (ev) {
            if (this.node._gdead) { MDInput.removeInput(this); return false; }
            var sc = this._scroll;
            if (!sc || sc._gdead || !sc.isVisibleInTree()) { this._reset(); return false; }
            if (sc.mouse === 2) { this._reset(); return false; }                // MOUSE_FILTER_IGNORE
            if (MDUI.isCoveredByMask(sc)) { this._reset(); return false; }
            var pos = [ev.x, ev.y];
            if (ev.type === 'press') return this._handle_press(pos, true, -2);
            if (ev.type === 'release') return this._handle_press(pos, false, -2);
            if (ev.type === 'motion' && this._active_pointer_index === -2 && this._is_pressing) return this._handle_motion(pos);
            return false;
        },
        _handle_press: function (pos, pressed, pointer_index) {                // :249-320
            var sc = this._scroll;
            if (pressed) {
                var g = MDLayout.globalPos(sc);                                 // get_global_rect().has_point(pos)
                if (!(pos[0] >= g[0] && pos[1] >= g[1] && pos[0] < g[0] + sc.gw && pos[1] < g[1] + sc.gh)) return false;
                var was_in_motion = this._state === DState.DRIFTING || this._state === DState.ELASTIC;
                if (was_in_motion) {
                    this._velocity = 0.0;
                    if (this._bounce_tween !== null) { this._bounce_tween.kill(); this._bounce_tween = null; }
                    if (this._state === DState.ELASTIC) { this._overscroll = 0.0; this._apply_overscroll_visual(); }
                    this._consumed_drift_release = true;
                    this._set_process(false);
                }
                this._state = DState.PRESSING;
                this._is_pressing = true;
                this._drag_active = false;
                this._press_pos = pos;
                this._last_pos = pos;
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
                this._velocity = 0.0;
                this._state = DState.ELASTIC;
                this._set_process(false);
                this._start_bounce_back();
                return should_swallow;
            }
            var release_v = this._calc_release_velocity();
            var should_drift = this.with_inertia && was_dragging && Math.abs(release_v) > this.min_velocity * 2.0;
            if (should_drift) {
                this._velocity = release_v;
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
        _handle_motion: function (pos) {                                        // :322-362
            if (!this._is_pressing) return false;
            var dx = pos[0] - this._last_pos[0], dy = pos[1] - this._last_pos[1], handled = false;
            if (!this._drag_active) {
                var px = pos[0] - this._press_pos[0], py = pos[1] - this._press_pos[1];
                if (Math.sqrt(px * px + py * py) > DRAG_THRESHOLD) {
                    this._drag_active = true;
                    this._state = DState.DRAGGING;
                    this._cancel_pressed_buttons(this._scroll);
                }
            }
            if (this._drag_active) {
                var sc = this._scroll;
                var v_enabled = num(sc.P.vertical_scroll_mode, 1) !== 0, h_enabled = num(sc.P.horizontal_scroll_mode, 1) !== 0;
                if (v_enabled) {
                    var rubber_on = this.with_inertia && this.elastic_max_overscroll > 0.0;
                    var max_y = this._max_scroll();
                    var virt = ScrollBox.get_v_scroll(sc) + this._overscroll - dy;
                    if (rubber_on && virt < 0.0) {
                        ScrollBox.set_v_scroll(sc, 0);
                        this._overscroll = this._rubber_band(virt);
                    } else if (rubber_on && virt > max_y) {
                        ScrollBox.set_v_scroll(sc, int(max_y));
                        this._overscroll = this._rubber_band(virt - max_y);
                    } else {
                        ScrollBox.set_v_scroll(sc, int(clampf(virt, 0.0, max_y)));
                        this._overscroll = 0.0;
                    }
                }
                if (h_enabled) ScrollBox.set_h_scroll(sc, int(ScrollBox.get_h_scroll(sc) - dx));
                if (v_enabled) this._apply_overscroll_visual();
                var dt = this._frame_dt;
                if (dt > 0.0) {
                    this._recent_motions.push({ delta_y: dy, dt: dt });
                    this._trim_recent_motions();
                }
                handled = true;
            }
            this._last_pos = pos;
            return handled;
        },
        _reset: function () {                                                   // :364-369
            this._is_pressing = false;
            this._drag_active = false;
            this._active_pointer_index = -1;
            this._state = DState.IDLE;
            this._recent_motions = [];
        },
        _trim_recent_motions: function () {                                     // :371-378
            var total_dt = 0.0, i;
            for (i = 0; i < this._recent_motions.length; i++) total_dt += this._recent_motions[i].dt;
            while (total_dt > MOTION_WINDOW_SEC && this._recent_motions.length > 1) {
                var oldest = this._recent_motions.shift();
                total_dt -= oldest.dt;
            }
        },
        _calc_release_velocity: function () {                                   // :380-389
            var total_dy = 0.0, total_dt = 0.0;
            for (var i = 0; i < this._recent_motions.length; i++) {
                total_dy += this._recent_motions[i].delta_y;
                total_dt += this._recent_motions[i].dt;
            }
            if (total_dt < 0.001) return 0.0;
            return -total_dy / total_dt;
        },
        /**
         * :402-410 — nút đang giữ (is_pressed của nút không toggle = press_attempt) bị huỷ nhấn bằng disabled = true rồi trả
         * lại: BaseButton::set_disabled bỏ press_attempt / pressing_inside, nhả tay không phát pressed.
         */
        _cancel_pressed_buttons: function (node) {
            if (!node || node.lazy) return;
            if (MDInput.isButton(node)) {
                var b = node._btn;
                if (b && b.attempt && !node.P.toggle_mode) {
                    b.attempt = false;
                    b.inside = false;
                    node._pressed = false;
                    node.invalidateDraw();
                }
            }
            for (var i = 0; i < node.gChildren.length; i++) this._cancel_pressed_buttons(node.gChildren[i]);
        }
    };

    // ================================================================== TreasureBox (treasure_box.gd)
    function TreasureBox(node) {
        this.node = node;
        this.tier = clampi(num(node.P.tier, 3), 1, 3);                          // :10-13 @export tier = 3 (setter clamp)
        this._anim = null;
    }
    TreasureBox.prototype = {
        _ready: function () {                                                   // :15-19
            var self = this;
            this._anim = this.node.find('AnimationPlayer');
            this._apply_tier();
            MDInput.addInput(this, function (ev) { return self._input(ev); });
        },
        /** :27-43 — chạm xuống trong rect thì Click; không nuốt sự kiện. */
        _input: function (ev) {
            var n = this.node;
            if (n._gdead) { MDInput.removeInput(this); return false; }
            if (!n.isVisibleInTree() || ev.type !== 'press') return false;
            if (MDInput.hasPoint(n, ev)) this.play_click();
            return false;
        },
        set_rank: function (rank) { this.set_tier(4 - clampi(rank, 1, 3)); },  // :47-48
        set_tier: function (value) { this.tier = clampi(value, 1, 3); this._apply_tier(); },   // :52-53 (+ setter :11-13)
        play_click: function () {                                               // :57-60
            var p = this._anim ? playerOf(this._anim) : null;
            if (p && p.has('Click')) {
                p.stop();
                p.play('Click');
            }
        },
        _apply_tier: function () {                                              // :67-82
            var skin = 'RankBox' + this.tier;
            var list = [this.node.find('Tier/SpineSprite3'), this.node.find('Tier/SpineSprite4')];
            for (var i = 0; i < list.length; i++) if (list[i]) applySkin(list[i], skin, false);
        }
    };
    MDLayout.script('scripts/module/rank_activity/view/other/treasure_box.gd', TreasureBox);

    // ================================================================== RankHeart (rank_heart.gd)
    var NUMBER_CHANGE_DELAY = 0.13;                                             // :7
    function RankHeart(node) {
        this.node = node;
        this._heart_empty = null; this._heart_full = null; this._heart_num = null; this._heart_num2 = null;
        this._icon_control = null; this._heart_full_glow_1 = null; this._heart_full_glow_2 = null; this._particle = null;
        this._animation = null; this._heart_btn = null;
        this._number_change_tween = null;
        this._like_target_id = '';
        this._pressed_callback = null;
    }
    RankHeart.prototype = {
        _ready: function () {                                                   // :9-26
            var n = this.node, self = this;
            this._heart_empty = n.find('Control/HeartEmpty');
            this._heart_full = n.find('Control/HeartFull');
            this._heart_num = n.find('HeartNum');
            this._heart_num2 = n.find('HeartNum2');
            this._icon_control = n.find('Control');
            this._heart_full_glow_1 = n.find('HeartFullGlow1');
            this._heart_full_glow_2 = n.find('HeartFullGlow2');
            this._particle = n.find('Particle');
            this._animation = n.find('AnimationPlayer');
            this._heart_btn = n.find('HeartBtn');
            if (this._heart_btn) this._heart_btn.on('pressed', function () { self._on_heart_button_pressed(); });
        },
        /** :30-43 — on_pressed(target_id) chỉ giữ khi hiện; không target / không callback thì khoá nút. */
        configure_like_display: function (shown, heart_count, filled, use_inner_number, target_id, animate, on_pressed,
            empty_alpha, unliked_inner_number_alpha) {
            shown = !!shown;
            this._like_target_id = shown ? String(target_id || '') : '';
            this._pressed_callback = shown && typeof on_pressed === 'function' ? on_pressed : null;
            this.node.setProp('visible', shown);
            if (!shown) {
                this.reset_like_state();
                if (this._heart_btn) this._heart_btn.setProp('disabled', true);
                return;
            }
            this.set_like_state(heart_count | 0, !!filled, !!use_inner_number, !!animate, num(empty_alpha, 1.0),
                num(unliked_inner_number_alpha, 1.0));
            if (this._heart_btn) this._heart_btn.setProp('disabled', !this._like_target_id || !this._pressed_callback);
        },
        is_like_target: function (target_id) { return !!target_id && this._like_target_id === target_id; },   // :47-48
        _on_heart_button_pressed: function () {                                 // :51-54
            if (!this._like_target_id || !this._pressed_callback) return;
            this._pressed_callback(this._like_target_id);
        },
        /** :58-73 — có hoạt cảnh thì Like / Cancel, số đổi sau 0,13 s. */
        set_like_state: function (heart_count, filled, use_inner_number, animate, empty_alpha, unliked_inner_number_alpha) {
            var self = this;
            this._set_number_layout(!!use_inner_number);
            this._set_like_alpha(!!filled, num(empty_alpha, 1.0), num(unliked_inner_number_alpha, 1.0));
            this._cancel_pending_number_change();
            if (!animate) {
                this._stop_feedback_animation();
                this._set_heart_filled(!!filled);
                this._set_number_text(heart_count);
                return;
            }
            this._stop_feedback_animation();
            var p = playerOf(this._animation);
            if (p) p.play(filled ? 'Like' : 'Cancel');
            var tw = MDTween.create(this.node);
            this._number_change_tween = tw;
            tw.tweenInterval(NUMBER_CHANGE_DELAY);
            tw.tweenCallback(function () { self._set_number_text(heart_count); });
        },
        reset_like_state: function () {                                        // :77-80
            this._cancel_pending_number_change();
            this._stop_feedback_animation();
            this._set_heart_filled(false);
        },
        _set_number_layout: function (use_inner_number) {                       // :83-85
            setVis(this._heart_num, !use_inner_number);
            setVis(this._heart_num2, use_inner_number);
        },
        _set_heart_filled: function (filled) {                                  // :88-90
            setVis(this._heart_empty, !filled);
            setVis(this._heart_full, filled);
        },
        _set_like_alpha: function (filled, empty_alpha, unliked_inner_number_alpha) {   // :93-96
            if (this._heart_empty) this._heart_empty.setProp('self_modulate:a', clampf(empty_alpha, 0.0, 1.0));
            if (this._heart_full) this._heart_full.setProp('self_modulate:a', 1.0);
            if (this._heart_num2) this._heart_num2.setProp('self_modulate:a', filled ? 1.0 : clampf(unliked_inner_number_alpha, 0.0, 1.0));
        },
        _set_number_text: function (heart_count) {                              // :99-103
            var s = String(Math.max(0, int(heart_count)));
            if (this._heart_num) this._heart_num.setText(s);
            if (this._heart_num2) this._heart_num2.setText(s);
            this._number_change_tween = null;
        },
        _cancel_pending_number_change: function () {                            // :106-109
            if (this._number_change_tween !== null && this._number_change_tween.isValid()) this._number_change_tween.kill();
            this._number_change_tween = null;
        },
        _stop_feedback_animation: function () {                                 // :112-117
            var p = playerOf(this._animation);
            if (p) p.stop();
            if (this._icon_control) this._icon_control.setProp('scale', [1, 1]);
            if (this._heart_full_glow_1) this._heart_full_glow_1.setProp('modulate:a', 0.0);
            if (this._heart_full_glow_2) this._heart_full_glow_2.setProp('modulate:a', 0.0);
            if (this._particle) this._particle.setProp('emitting', false);
        }
    };
    MDLayout.script('scripts/module/rank_activity/view/rank_heart.gd', RankHeart);

    // ================================================================== OnlineTag (online_tag.gd)
    var COLOR_ONLINE = [0.196078, 0.65098, 0.223529, 0.7], COLOR_OFFLINE = [0.772549, 0.6, 0.482353, 0.7];   // :28-29
    var TAG_PAD_H = 18.0, TAG_HEIGHT = 44.0, TAG_BASE_FONT_SIZE = 30, TAG_MIN_FONT_SIZE = 18;                 // :31-34
    var SEC_PER_MIN = 60, SEC_PER_HOUR = 3600, SEC_PER_DAY = 86400;                                          // :37-39
    function OnlineTag(node) {
        this.node = node;
        this._text = null;
        this._style = false;
    }
    OnlineTag.prototype = {
        _ready: function () {                                                   // :41-52
            var n = this.node;
            this._text = n.find('Text');
            // get_theme_stylebox("panel") là StyleBoxFlat -> duplicate(): setProp '...panel:bg_color' tạo bản riêng của node
            var sb = n.res(n.P['theme_override_styles/panel']);
            this._style = !!(sb && sb.k === 'sbf');
        },
        /** :60-83 — chữ trạng thái, màu nền, co cỡ chữ (30 -> 18) cho vừa max_width, size = (chữ + 2·18, 44). */
        apply: function (is_online, idle_sec, max_width, is_self) {
            var n = this.node, label = this._text || n.find('Text');
            if (!label) { n.setProp('visible', true); return; }
            label = real(label);
            var text = this._state_text(!!is_online, idle_sec, !!is_self);
            label.setText(text);
            if (this._style)
                n.setProp('theme_override_styles/panel:bg_color', { c: (is_online || is_self ? COLOR_ONLINE : COLOR_OFFLINE).slice() });
            var font = fontOf(label), font_size = TAG_BASE_FONT_SIZE, text_width = 0.0;
            while (true) {
                text_width = MDText.width(text, font.w || 400, font_size, font.sg || 0, font.ss || 0);
                if (text_width + TAG_PAD_H * 2.0 <= max_width || font_size <= TAG_MIN_FONT_SIZE) break;
                font_size -= 1;
            }
            label.setProp('theme_override_font_sizes/font_size', font_size);
            n.setProp('size', [Math.min(text_width + TAG_PAD_H * 2.0, max_width), TAG_HEIGHT]);
            n.setProp('visible', true);
        },
        _state_text: function (is_online, idle_sec, is_self) {                  // :87-101
            if (is_self) return tr('RANK_STATE_ONLINE_NOW');
            if (is_online) return tr('RANK_STATE_PLAYING_NOW');
            var safe_sec = Math.max(0, int(idle_sec));
            if (safe_sec < SEC_PER_HOUR) return fmt(tr('RANK_STATE_MINUTES_AGO'), [Math.max(1, int(safe_sec / SEC_PER_MIN))]);
            if (safe_sec < SEC_PER_DAY)
                return fmt(tr('RANK_STATE_HOURS_AGO'), [int(safe_sec / SEC_PER_HOUR), int((safe_sec % SEC_PER_HOUR) / SEC_PER_MIN)]);
            return fmt(tr('RANK_STATE_DAYS_AGO'), [int(safe_sec / SEC_PER_DAY), int((safe_sec % SEC_PER_DAY) / SEC_PER_HOUR)]);
        }
    };
    MDLayout.script('scripts/module/rank_activity/view/other/online_tag.gd', OnlineTag);

    // ================================================================== Top3Podium (top3_podium.gd)
    var RANK_COUNT = 3, LIKE_FISH_X = -7.5, EMPTY_HEART_ALPHA = 0.6, UNLIKED_INNER_NUMBER_ALPHA = 0.8;   // :8-11
    var PODIUM_COLUMN_WIDTH = 325.0, ONLINE_TAG_MAX_WIDTH = 280.0;                                        // :14-16
    var NAME_TIGHT_DELTA = -10.0, FISH_TIGHT_DELTA = -20.0, BOX_TIGHT_DELTA = -29.0;                      // :30-32
    function Top3Podium(node) {
        var self = this;
        this.node = node;
        this._layout_baseline = {};
        this._fish_tweens = [null, null, null];
        this._fish_finals = [0, 0, 0];
        this._fish_base_x = [0.0, 0.0, 0.0];
        this._heart_cb = function (robot_id) { self._on_heart_pressed(robot_id); };
    }
    Top3Podium.prototype = {
        _ready: function () {                                                   // :44-49
            for (var rank = 1; rank <= RANK_COUNT; rank++) {
                var fish = this.node.find('Rank' + rank + '/Info/Fish');
                if (fish) this._fish_base_x[rank - 1] = num(fish.getProp('position:x'), 0);
                this.set_like_display(rank, false);
            }
        },
        _col: function (rank) { return this.node.find('Rank' + rank); },
        _heart: function (rank) {
            var h = sobjOf(this.node.find('Rank' + rank + '/Info/Heart'));        // `as RankHeart`: script khác -> null
            return h instanceof RankHeart ? h : null;
        },
        /** :56-75 — tên + số cá; huỷ chạy số đang dở của cột. */
        apply: function (rank, id_text, fish_count) {
            var node = this._col(rank);
            if (!node) return;
            var idx = rank - 1;
            if (idx >= 0 && idx < this._fish_tweens.length) {
                var t = this._fish_tweens[idx];
                if (t && t.isValid()) t.kill();
                this._fish_tweens[idx] = null;
                this._fish_finals[idx] = 0;
            }
            var id_label = node.find('Info/PlayerId');
            if (id_label) id_label.setText(String(id_text));
            var fish_label = node.find('Info/Fish/FishCount');
            if (fish_label) fish_label.setText(String(fish_count));
        },
        /** :80-92 — tim hiện thì cá dời sang trái (-7,5), tim dùng số bên trong + alpha rỗng 0,6 / số chưa thích 0,8. */
        set_like_display: function (rank, shown, heart_count, filled, target_id, animate) {
            if (rank < 1 || rank > RANK_COUNT) return;
            var index = rank - 1;
            // dựng cột thật (cột lười vì modulate.a = 0): position.x ghi lên chỗ giữ sẽ phát lại sau offset của
            // _apply_column_layout từ rect cũ -> mất phần dời dọc
            var fish = real(this.node.find('Rank' + rank + '/Info/Fish'));
            if (fish) fish.setProp('position:x', shown ? LIKE_FISH_X : this._fish_base_x[index]);
            var heart = this._heart(rank);
            if (!heart) return;
            heart.configure_like_display(!!shown, heart_count | 0, !!filled, true, target_id || '', !!animate, this._heart_cb,
                EMPTY_HEART_ALPHA, UNLIKED_INNER_NUMBER_ALPHA);
        },
        refresh_robot_like_display: function (target_id, heart_count, filled, animate) {   // :96-103
            if (!target_id) return;
            for (var rank = 1; rank <= RANK_COUNT; rank++) {
                var heart = this._heart(rank);
                if (heart && heart.is_like_target(target_id)) this.set_like_display(rank, true, heart_count, filled, target_id, animate);
            }
        },
        _on_heart_pressed: function (robot_id) { this.node.emit('like_heart_pressed', robot_id); },   // :106-107
        get_avatar_mount: function (rank) { return real(this.node.find('Rank' + rank + '/AvatarGroup')); },   // :111-112
        /** :124-131 — bố cục có nhãn online: cột gọn lại, nhãn ở tag_top (giữ cao). */
        set_online_layout: function (tight, tag_top) {
            for (var rank = 1; rank <= RANK_COUNT; rank++) {
                this._apply_column_layout(rank, !!tight);
                var tag = this.node.find('Rank' + rank + '/OnlineTag');
                if (tag) setTopKeepH(tag, tag_top);
            }
        },
        /** :137-157 — nhãn online giữa cột (rộng cột 325, nhãn tối đa 280). */
        apply_online: function (rank, show, is_online, idle_sec, is_self) {
            var tag = this.node.find('Rank' + rank + '/OnlineTag');
            if (!tag) return;
            if (!show) { tag.setProp('visible', false); return; }
            var tn = real(tag);
            if (!tn) return;
            relayout(tn);                                       // offset ghi lúc còn lười -> rect đúng trước khi đặt size
            var ts = tn.sobj;
            if (!(ts instanceof OnlineTag)) return;             // `as Panel` + tag.apply(...)
            ts.apply(!!is_online, idle_sec, ONLINE_TAG_MAX_WIDTH, !!is_self);
            var tag_width = tn.gw;
            tn.setProp('offset_left', (PODIUM_COLUMN_WIDTH - tag_width) * 0.5);
            tn.setProp('offset_right', num(tn.getProp('offset_left'), 0) + tag_width);
            relayout(tn);
        },
        /** :162-184 — gọn: tên -10, cá -20, rương -29 so với vị trí gốc (chụp lần đầu). */
        _apply_column_layout: function (rank, tight) {
            var name_label = this.node.find('Rank' + rank + '/Info/PlayerId');
            var fish = this.node.find('Rank' + rank + '/Info/Fish');
            var box = this.node.find('Rank' + rank + '/Podium/TreasureBox');
            if (!this._layout_baseline[rank]) {
                this._layout_baseline[rank] = {
                    name_top: name_label ? num(name_label.getProp('offset_top'), 0) : 0.0,
                    fish_top: fish ? num(fish.getProp('offset_top'), 0) : 0.0,
                    box_top: box ? num(box.getProp('offset_top'), 0) : 0.0
                };
            }
            var b = this._layout_baseline[rank];
            if (name_label) setTopKeepH(name_label, b.name_top + (tight ? NAME_TIGHT_DELTA : 0.0));
            if (fish) setTopKeepH(fish, b.fish_top + (tight ? FISH_TIGHT_DELTA : 0.0));
            if (box) setTopKeepH(box, b.box_top + (tight ? BOX_TIGHT_DELTA : 0.0));
        },
        set_show_box: function (show) {                                        // :188-192
            for (var r = 0; r < RANK_COUNT; r++) {
                var box = this.node.find('Rank' + (r + 1) + '/Podium/TreasureBox');
                if (box) box.setProp('visible', !!show);
            }
        },
        get_collection_mount: function (rank) { return real(this.node.find('Rank' + rank + '/Info/Fish')); },   // :200-201
        /** :206-212 — tâm icon cá (canvas Godot) làm đích cá bay. */
        get_fish_icon_global: function (rank) {
            var icon = this.node.find('Rank' + rank + '/Info/Fish/PropIcon/Fish');
            if (!icon || !valid(icon)) {
                log('top3_podium: Rank' + rank + ' thieu Info/Fish/PropIcon/Fish -> Vector2.ZERO');
                return [0, 0];
            }
            return gcenter(icon);
        },
        set_fish_icon_above_z: function (rank, z) {                             // :217-222
            var icon = this.node.find('Rank' + rank + '/Info/Fish/PropIcon/Fish');
            if (icon && valid(icon)) icon.setProp('z_index', z);
            else log('top3_podium: Rank' + rank + ' thieu Info/Fish/PropIcon/Fish, khong nang z_index');
        },
        /** :229-254 — chạy số cá from -> to (QUAD OUT, làm tròn), nhớ đích để finalize. */
        roll_fish: function (rank, from_v, to_v, dur) {
            var node = this._col(rank);
            if (!node) return;
            var fish_label = node.find('Info/Fish/FishCount');
            if (!fish_label) return;
            var idx = rank - 1;
            if (idx >= 0 && idx < this._fish_tweens.length) {
                var old_t = this._fish_tweens[idx];
                if (old_t && old_t.isValid()) old_t.kill();
                this._fish_tweens[idx] = null;
                this._fish_finals[idx] = to_v;
            }
            if (dur <= 0.0 || from_v === to_v) { fish_label.setText(String(to_v)); return; }
            fish_label.setText(String(from_v));
            var t = MDTween.create(this.node);
            t.tweenMethod(function (v) { fish_label.setText(String(int(roundG(v)))); }, +from_v, +to_v, dur)
                .setEase(MDTween.EASE.OUT).setTrans(MDTween.TRANS.QUAD);
            if (idx >= 0 && idx < this._fish_tweens.length) this._fish_tweens[idx] = t;
        },
        finalize_fish_roll: function (rank) {                                  // :260-275
            var idx = rank - 1;
            if (idx < 0 || idx >= this._fish_tweens.length) return;
            var t = this._fish_tweens[idx], had_roll = !!t && t.isValid();
            if (had_roll) t.kill();
            this._fish_tweens[idx] = null;
            if (had_roll || this._fish_finals[idx] !== 0) {
                var node = this._col(rank), fish_label = node ? node.find('Info/Fish/FishCount') : null;
                if (fish_label) fish_label.setText(String(this._fish_finals[idx]));
            }
        }
    };
    MDLayout.script('scripts/module/rank_activity/view/other/top3_podium.gd', Top3Podium);

    // ================================================================== Top3PodiumAward (top3_podium_award.gd)
    var AVATAR_CELL = 'avatar_cell';                                            // :11 profile/ui/avatar_cell.tscn
    var GOLD_SCALE = 210.0 / 185.0;                                             // :14
    function Top3PodiumAward(node) {
        this.node = node;
        this._gold_slot = null; this._silver_slot = null; this._bronze_slot = null;
        this._gold_avatar = null; this._silver_avatar = null; this._bronze_avatar = null;
    }
    Top3PodiumAward.prototype = {
        _ready: function () {                                                   // :17-30
            var n = this.node;
            this._gold_slot = n.find('GoldSofa/AvatarSlot');
            this._silver_slot = n.find('SilverSofa/AvatarSlot');
            this._bronze_slot = n.find('BronzeSofa/AvatarSlot');
            this._gold_avatar = this._mount_avatar(this._gold_slot, GOLD_SCALE);
            this._silver_avatar = this._mount_avatar(this._silver_slot, 1.0);
            this._bronze_avatar = this._mount_avatar(this._bronze_slot, 1.0);
        },
        _mount_avatar: function (slot, scale_v) {                               // :33-37
            slot = real(slot);
            if (!slot) return null;
            var a = MDLayout.instance(AVATAR_CELL, slot);
            if (!a) return null;
            a.setProp('scale', [scale_v, scale_v]);
            return a;
        },
        /** :45-51 — PlayerInfo top 1..3 -> ghế vàng / bạc / đồng. */
        apply_top3: function (infos) {
            infos = infos || [];
            if (infos.length > 0 && this._gold_avatar && infos[0] != null) cellCall(this._gold_avatar, 'apply_player_info', [infos[0]]);
            if (infos.length > 1 && this._silver_avatar && infos[1] != null) cellCall(this._silver_avatar, 'apply_player_info', [infos[1]]);
            if (infos.length > 2 && this._bronze_avatar && infos[2] != null) cellCall(this._bronze_avatar, 'apply_player_info', [infos[2]]);
        }
    };
    MDLayout.script('scripts/module/rank_activity/view/other/top3_podium_award.gd', Top3PodiumAward);

    // ================================================================== RankGiftCell (rank_gift_cell.gd, UIChildWindow)
    var NUM_COLOR = '02BE52', NUM_FONT = 'res://assets/fonts/Roboto-bold-title.tres';                    // :12, :14
    var OPEN_NOTIFY_DELAY = 0.8834, BOX_APPEAR_SFX_DELAY = 2.5, BOX_APPEAR_VIBRATE_DELAY = 2.88;           // :18, :22, :27
    var OPEN_VIBRATE_DELAY = 0.95;                                                                         // :187
    var BTN_TEXT_COLLECT = 'AD_REWARD_RESTORED_COLLECT', BTN_TEXT_OK = 'RANK_GIFT_OK';                     // :31-32
    var PODIUM_Y_WITH_BOX = 500.0, PODIUM_Y_NO_BOX = 800.0, PODIUM_HEIGHT = 347.0;                         // :36-39
    var BOX_SKIN_BY_PLACE = { 1: 'RankBox3', 2: 'RankBox2', 3: 'RankBox1' };                               // :61
    var RankGiftCell = MDUI.page({
        _init: function () {
            this._box_spine = null; this._box_sprite_down = null; this._box_sprite_up = null; this._win_text = null;
            this._podium = null; this._collect_btn = null; this._anim = null; this._box_idle_down = null; this._box_idle_up = null;
            this._opening = false;                                              // :67
            this._appeared = false;                                             // :69
            this._has_box = false;                                              // :71
        },
        _ready: function () {                                                   // :43-55
            var n = this.node;
            this._box_spine = n.find('BoxSpine');
            this._box_sprite_down = n.find('BoxSpine/box/SpineSprite3');
            this._box_sprite_up = n.find('BoxSpine/box/SpineSprite4');
            this._win_text = n.find('WinText');
            this._podium = n.find('Podium');
            this._collect_btn = n.find('CollectBtn');
            this._anim = n.find('AnimationPlayer');
            this._box_idle_down = n.find('BoxSpine/box/SpineSprite3/SpineAnimationTrack/SpineSprite3 Track 0');
            this._box_idle_up = n.find('BoxSpine/box/SpineSprite4/SpineAnimationTrack/SpineSprite4 Track 0');
        },
        /** :82-99 — chữ "đã về hạng N lần", bục top 3, rương theo hạng (luôn có rương), nút Collect, Appear1. */
        setup: function (top3_infos, place, win_count) {
            this.set_win_count(place, win_count);
            var pod = this._podium ? sobjOf(this._podium) : null;
            if (pod && typeof pod.apply_top3 === 'function') pod.apply_top3(top3_infos || []);
            var has_box = true;                                                 // :86
            this.set_has_box(has_box);
            if (has_box) this._apply_box_skin(place);
            if (this._collect_btn) {
                this._collect_btn.setProp('btn_text', has_box ? BTN_TEXT_COLLECT : BTN_TEXT_OK);
                var sh = this._collect_btn.find('Root/Shadow');
                if (sh) sh.setProp('visible', false);
            }
            this._play_enter_appear(has_box, 'Appear1');
        },
        /** :104-117 (await animation_finished -> callback): hết Appear1 mới cho bấm + rương Idle lặp. */
        _play_enter_appear: function (has_box, anim_name) {
            var self = this;
            this._appeared = false;
            var ap = this._anim ? real(this._anim) : null, p = ap ? ap.anim() : null;
            if (p && p.has(anim_name)) {
                p.play(anim_name);
                if (has_box) {
                    this._play_box_appear_sfx_delayed();
                    this._play_box_appear_vibrate_delayed();
                }
                var h = function () {
                    ap.off('animation_finished', h);
                    if (self.node._gdead) return;
                    self.set_has_box(has_box);
                    if (has_box) self._start_box_idle_loop();
                    self._appeared = true;
                };
                ap.on('animation_finished', h);
                return;
            }
            this._appeared = true;
        },
        _play_box_appear_sfx_delayed: function () {                             // :122-125 (SceneTreeTimer)
            var self = this;
            MDUI.after(BOX_APPEAR_SFX_DELAY, function () { if (!self.node._gdead) sound('RANK_BOX_APPEAR'); });
        },
        _play_box_appear_vibrate_delayed: function () {                         // :130-133
            var self = this;
            MDUI.after(BOX_APPEAR_VIBRATE_DELAY, function () { if (!self.node._gdead) haptic('RANK_GIFT_BOX_APPEAR'); });
        },
        /** :139-142 — tp.play("Idle_looped") của player nội bộ spine -> spineTrackPlay. */
        _start_box_idle_loop: function () {
            var list = [this._box_idle_down, this._box_idle_up];
            for (var i = 0; i < list.length; i++) {
                var tp = list[i];
                if (!tp) continue;
                var p = playerOf(tp);
                if (p && p.has('Idle_looped')) spineTrackPlay(real(tp), 'Idle_looped');
            }
        },
        _apply_box_skin: function (place) {                                    // :148-158
            var skin = BOX_SKIN_BY_PLACE[clampi(place, 1, 3)] || 'RankBox1';
            var list = [this._box_sprite_down, this._box_sprite_up];
            for (var i = 0; i < list.length; i++) if (list[i]) applySkin(list[i], skin, true);
        },
        set_has_box: function (has_box) {                                      // :163-170
            this._has_box = !!has_box;
            if (this._box_spine) this._box_spine.setProp('visible', !!has_box);
            if (this._podium) {
                var podium_y = has_box ? PODIUM_Y_WITH_BOX : PODIUM_Y_NO_BOX;
                this._podium.setProp('offset_top', podium_y);
                this._podium.setProp('offset_bottom', podium_y + PODIUM_HEIGHT);
                relayout(this._podium);
            }
        },
        /** :177-201 (nối tag_pressed của CollectBtn trong .tscn) — Open1, sau 0,8834 s báo collect_pressed, hết hoạt cảnh thì ẩn ô. */
        _on_collect_pressed: function () {
            if (!this._appeared || this._opening) return;
            this._opening = true;
            var self = this, n = this.node;
            var ap = this._anim ? real(this._anim) : null, p = ap ? ap.anim() : null;
            if (this._has_box && p && p.has('Open1')) {
                sound('RANK_BOX_OPEN');
                p.play('Open1');
                // lambda gắn self: ô bị giải phóng thì kết nối timeout tự gỡ
                MDUI.after(OPEN_VIBRATE_DELAY, function () { if (!n._gdead) haptic('RANK_GIFT_OPEN'); });
                MDUI.after(OPEN_NOTIFY_DELAY, function () {
                    if (n._gdead) return;
                    n.emit('collect_pressed');
                    if (n._gdead) return;
                    if (p.isPlaying()) {
                        var h = function () {
                            ap.off('animation_finished', h);
                            if (!n._gdead) n.setProp('visible', false);
                        };
                        ap.on('animation_finished', h);
                        return;
                    }
                    n.setProp('visible', false);
                });
                return;
            }
            n.emit('collect_pressed');
            if (!n._gdead) n.setProp('visible', false);
        },
        /** :220-222 — RANK_GIFT_WIN_TIMES_<hạng> % [màu, font, số lần] (BBCode; [font=...] MDLayout chưa đọc). */
        set_win_count: function (place, count) {
            var key = 'RANK_GIFT_WIN_TIMES_' + clampi(place, 1, 3);
            if (this._win_text) this._win_text.setText(fmt(tr(key), [NUM_COLOR, NUM_FONT, count | 0]));
        }
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_gift_cell.gd', RankGiftCell);

    return {
        RankOnlineHelper: RankOnlineHelper, ScrollBox: ScrollBox, ScrollDragHelper: ScrollDragHelper,
        TreasureBox: TreasureBox, RankHeart: RankHeart, OnlineTag: OnlineTag, Top3Podium: Top3Podium,
        Top3PodiumAward: Top3PodiumAward, RankGiftCell: RankGiftCell,
        real: real, live: live, valid: valid, sobjOf: sobjOf, nodeOf: nodeOf, cellCall: cellCall, relayout: relayout,
        spineTrackPlay: spineTrackPlay, gcenter: gcenter, roundG: roundG, approx: approx
    };
})();
