// FILE: src/jsGames/Meowdoku/MDRankPages.js
/**
 * MDRankPages — các trang của hoạt động Bảng xếp hạng (Meowdoku 1.19.1), script gốc gắn qua MDLayout.script, tên hàm /
 * biến giữ như GDScript:
 *   rank_activity/view/rank_activity_open_popup_page.gd  UI 'rank_activity_open_popup' — popup "New Session" (đếm ngược,
 *       Got it -> was_started() = true; X / back -> false).
 *   rank_activity/view/rank_activity_page.gd             UI 'rank_activity_page' — trang bảng: bục top 3 có rương + nhãn
 *       online, danh sách mọi hạng (cuộn, hàng "mình" nổi bám mép), đếm ngược, Go to Collect, lĩnh quà khi có quà chờ.
 *   rank_activity/view/rank_activity_offline_page.gd     UI 'rank_activity_offline' — mất mạng (MDAds.is_online() luôn
 *       true trong bản clone: không tới, giữ cho đủ).
 *   ui/common/rank_list_view_impl.gd                     RankListViewImpl (RefCounted) — danh sách + hàng nổi của trang bảng.
 *   (rank_activity_htp_page.gd đã có ở MDPages.)
 *
 * Hợp đồng:
 *   MDUI.show('rank_activity_open_popup') -> cửa sổ; người gọi awaitHidden rồi đọc was_started() (MDHomePage / MDGamePage /
 *     MDWinPage tự gọi MDRank.confirmParticipation).
 *   MDUI.show('rank_activity_page') (params bỏ qua) — có quà chờ (MDRank.getPendingReward) thì khung sau tự claimReward(true)
 *     + MDAward RANK_GIFT (trang AWARD đè lên, pha 1 = MDRankCells.RankGiftCell); state_changed NOT_OPENED lúc đang lĩnh ->
 *     tự đóng. Trang AWARD gọi has_podium_avatar(1) / get_podium_avatar_center(1) -> [x, y] canvas Godot /
 *     set_podium_frame_form(1, frame_id, form[, count]) qua MDUI.getUi('rank_activity_page').
 *   MDUI.show('rank_activity_offline').
 * Ngoài: MDRank (getRankInfos / getRemainingSec / getPendingReward / claimReward / onAwardEnd / notifySettlementDone /
 *   setOnlineWindowSec / getOnlineWindowSec / State), MDHomeCells (clock = ClockTicker, rankBus = signal RankActivityManager,
 *   getPendingEndSoloPodium), MDAward (dispatch / show_award / continue_when_award_end), MDProfile (avatar_frame_changed,
 *   get_frame_id / get_frame_form — chưa có thì bỏ), MDAB (rank_state, podium_per_leaderboard), MDState (get_current_level),
 *   MDRankCells (Top3Podium, ScrollDragHelper, ScrollBox, RankOnlineHelper, cellCall).
 * Ô con: rank_cell.gd = MDRankRows.RankCell (hàng danh sách), avatar_cell.gd = MDProfilePage.AvatarCell (avatar bục / hàng)
 *   — gọi qua cellCall (thiếu script thì log một lần, hàng hiện chữ mặc định của scene).
 * await -> callback: _center_decor_for_wide (một khung), _on_rank_settle_ready (một khung), _on_self_avatar_pressed
 *   (awaitHidden PROFILE), _claim_reward_deferred (call_deferred), RankListViewImpl.setup / attach_existing (sync khung sau).
 * ScrollList (ScrollContainer, clip_contents mặc định của Godot) cắt hàng cuộn ra ngoài bằng clip_contents của MDLayout
 *   (scissor theo khung trên màn lúc vẽ).
 * A/B nhóm control: rank_state=1 (cửa sổ online 180 s, nhãn online + bục 542), podium_per_leaderboard=0 (không bục đơn hạng
 *   4-6: settle_ready -> notify_settlement_done), rank_like_func: trang bảng không có tim (:360-366 luôn tắt).
 * Sửa lỗi gốc: RankListViewImpl.refresh khi số hàng đổi (robot vừa có cá đầu tiên lúc trang mở, vd. sau khi đóng PROFILE)
 *   dựng lại ô mà không huỷ ô cũ (rank_list_view_impl.gd:123-126) -> hàng nhân đôi + hàng nổi giữ số cũ: huỷ ô cũ qua
 *   config.destroy_cell của trang và cập nhật hàng nổi.
 * Bỏ: Tracker (track_btn_click / get_scr_name chỉ để theo dõi), push_error chỉ còn log, nhánh bục đơn (begin_end_solo_podium /
 *   RANK_ACTIVITY_SOLO_PODIUM, :174-181 — chỉ khi podium_per_leaderboard = 1).
 */
var MDRankPages = (function () {
    var RC = MDRankCells;
    var real = RC.real, live = RC.live, valid = RC.valid, sobjOf = RC.sobjOf, nodeOf = RC.nodeOf, cellCall = RC.cellCall;
    var relayout = RC.relayout, ScrollBox = RC.ScrollBox, RankOnlineHelper = RC.RankOnlineHelper;

    // ------------------------------------------------------------------ tiện ích
    var _logged = {};
    function log(s) { cc.log('MDRankPages ' + s); }
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; cc.log(s); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function tr(k) { return MDData.tr(k); }
    function pad2(n) { n = int(n); return (n < 10 ? '0' : '') + n; }
    /** "%02d:%02d:%02d" (rank_activity_open_popup_page.gd:100-102, rank_activity_page.gd:528-530). */
    function formatHms(sec) {
        sec = Math.max(0, int(sec));
        return pad2(sec / 3600) + ':' + pad2((sec % 3600) / 60) + ':' + pad2(sec % 60);
    }
    function RANK(m, args, dv) {
        var g = typeof MDRank !== 'undefined' ? MDRank : null;
        if (!g || typeof g[m] !== 'function') { logOnce('MDRankPages: thieu MDRank.' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function rankState() { return typeof MDRank !== 'undefined' && MDRank.State ? MDRank.State : { NOT_OPENED: 0, SETTLING: 3 }; }
    function HC() { return typeof MDHomeCells !== 'undefined' ? MDHomeCells : null; }
    /** ClockTicker.second_tick */
    function clock() { var h = HC(); return h ? h.clock() : new MDUI.Emitter(); }
    /** Signal của RankActivityManager (state_changed / ranking_changed / settle_ready ...). */
    function rankBus() { var h = HC(); return h ? h.rankBus() : new MDUI.Emitter(); }
    function GS(m, args, dv) {
        var g = typeof MDState !== 'undefined' ? MDState : null;
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    /** ProfileService (MDProfile): thiếu thì dv. */
    function prof(m, args, dv) {
        if (typeof MDProfile === 'undefined' || !MDProfile || typeof MDProfile[m] !== 'function') return dv;
        return MDProfile[m].apply(MDProfile, args || []);
    }
    function profEm() { return typeof MDProfile !== 'undefined' && MDProfile && typeof MDProfile.on === 'function' ? MDProfile : null; }
    /** ABTestManager.<cfg>.<m>(); thiếu MDAB -> dv (giá trị nhóm control). */
    function ab(cfg, m, dv) {
        try {
            var c = typeof MDAB !== 'undefined' && MDAB ? MDAB[cfg] : null;
            if (c && typeof c[m] === 'function') return c[m]();
        } catch (e) { log('ab ' + cfg + '.' + m + ': ' + e); }
        return dv;
    }
    function approx(a, b) { return RC.approx(a, b); }
    function isVisOwn(n) { n = live(n); return !!n && !n._gdead && n.gvis; }
    /** is_inside_tree: còn nối tới gốc MDUI. */
    function inTree(n) {
        n = live(nodeOf(n));
        if (!n || n._gdead) return false;
        var r = MDUI.root();
        for (var p = n; p; p = p.gParent) if (p === r) return true;
        return false;
    }

    // ================================================================== RankListViewImpl (rank_list_view_impl.gd)
    /**
     * Ô = đối tượng create_cell trả (cửa sổ con có .node) hoặc node. config: rank_infos, my_rank_info, list_parent,
     * float_parent, scroll (node ScrollContainer), create_cell(info, parent) -> ô, update_cell(info, ô), podium_count,
     * float_inset_top / float_inset_bottom; thêm destroy_cell(ô) (clone, sửa lỗi dựng lại — xem refresh).
     */
    function RankListViewImpl() {
        var self = this;
        this._rank_infos = [];
        this._my_rank_info = null;
        this._list_parent = null;
        this._float_parent = null;
        this._scroll = null;
        this._create_cell = null;
        this._update_cell = null;
        this._destroy_cell = null;
        this._podium_count = 0;
        this._float_inset_top = 0.0;
        this._float_inset_bottom = 0.0;
        this._cells = [];
        this._float_cell = null;
        this._follow_target = null;
        this._vsb = null;
        this._drag_helper = null;
        this._sync_paused = false;
        this._float_at_top = false;
        this._float_at_bottom = false;
        this._scroll_orig_offset_top = 0.0;
        this._scroll_orig_offset_bottom = 0.0;
        this._sync_fn = function () { self.sync(); };
        this._on_scrolled_fn = function (v) { self._on_scrolled(v); };
    }
    RankListViewImpl.prototype = {
        setup: function (config) {                                              // :60-85
            config = config || {};
            this.teardown();
            this._rank_infos = (config.rank_infos || []).slice();
            this._my_rank_info = config.my_rank_info || null;
            this._list_parent = config.list_parent || null;
            this._float_parent = config.float_parent || null;
            this._scroll = config.scroll ? real(config.scroll) : null;
            this._create_cell = typeof config.create_cell === 'function' ? config.create_cell : null;
            this._update_cell = typeof config.update_cell === 'function' ? config.update_cell : null;
            this._destroy_cell = typeof config.destroy_cell === 'function' ? config.destroy_cell : null;
            this._podium_count = Math.max(0, int(config.podium_count || 0));
            this._float_inset_top = +config.float_inset_top || 0.0;
            this._float_inset_bottom = +config.float_inset_bottom || 0.0;
            if (this._scroll) {
                this._scroll_orig_offset_top = num(this._scroll.getProp('offset_top'), 0);
                this._scroll_orig_offset_bottom = num(this._scroll.getProp('offset_bottom'), 0);
            }
            if (!this._create_cell || !this._list_parent || !this._float_parent) {
                log('RankListViewImpl.setup: thieu create_cell / list_parent / float_parent');
                return;
            }
            this._build_cells();
            this._hook_scroll();
            if (inTree(this._list_parent)) MDUI.after(0, this._sync_fn);       // process_frame.connect(sync, ONE_SHOT)
            else this.sync();
        },
        attach_existing: function (config) {                                   // :92-110
            config = config || {};
            this.teardown();
            this._float_cell = config.float_cell || null;
            this._follow_target = config.follow_target || null;
            this._scroll = config.scroll ? real(config.scroll) : null;
            this._float_inset_top = +config.float_inset_top || 0.0;
            this._float_inset_bottom = +config.float_inset_bottom || 0.0;
            this._podium_count = 0;
            if (!this._float_cell || !this._scroll) { log('RankListViewImpl.attach_existing: thieu float_cell / scroll'); return; }
            this._scroll_orig_offset_top = num(this._scroll.getProp('offset_top'), 0);
            this._scroll_orig_offset_bottom = num(this._scroll.getProp('offset_bottom'), 0);
            nodeOf(this._float_cell).setProp('visible', true);
            this._hook_scroll();
            if (inTree(this._float_cell)) MDUI.after(0, this._sync_fn);
            else this.sync();
        },
        /** :115-138 — cùng số hàng thì cập nhật tại chỗ, khác thì dựng lại. */
        refresh: function (rank_infos, my_rank_info) {
            this._my_rank_info = my_rank_info || null;
            this._rank_infos = (rank_infos || []).slice();
            var list_infos = [], i;
            for (i = 0; i < this._rank_infos.length; i++) if (!this._is_podium(this._rank_infos[i])) list_infos.push(this._rank_infos[i]);
            if (list_infos.length !== this._cells.length) {
                // :123-126 — gốc dựng lại mà để nguyên ô cũ trong danh sách (hàng nhân đôi), hàng nổi giữ số cũ: huỷ ô cũ
                // (destroy_cell của trang) rồi dựng lại + cập nhật hàng nổi
                if (this._destroy_cell) {
                    var old = this._cells.slice();
                    for (i = 0; i < old.length; i++) if (old[i] !== this._float_cell) this._destroy_cell(old[i]);
                }
                this._build_cells();
                if (this._float_cell && this._update_cell && this._my_rank_info) this._update_cell(this._my_rank_info, this._float_cell);
                this.sync();
                return;
            }
            this._follow_target = null;
            for (i = 0; i < this._cells.length; i++) {
                var info = list_infos[i];
                if (this._update_cell) this._update_cell(info, this._cells[i]);
                if (info && info.is_self) this._follow_target = this._cells[i];
            }
            if (this._float_cell && this._update_cell && this._my_rank_info) this._update_cell(this._my_rank_info, this._float_cell);
            this._update_float_visibility();
            this.sync();
        },
        pause_sync: function () { this._sync_paused = true; },                 // :142-143
        resume_sync: function () { this._sync_paused = false; this.sync(); },  // :147-149
        get_float_cell: function () { return this._float_cell; },
        get_follow_target: function () { return this._follow_target; },
        is_float_at_edge: function () { return this._float_at_top || this._float_at_bottom; },   // :163-164
        is_float_at_bottom: function () { return this._float_at_bottom; },
        is_float_at_top: function () { return this._float_at_top; },
        /**
         * :179-226 — hàng nổi bám theo hàng "mình" trong danh sách, kẹp trong khung cuộn [đáy hàng nổi]; chạm mép trên /
         * dưới thì khung cuộn thụt vào float_inset (giữ nội dung đứng yên bằng cách bù scroll_vertical).
         */
        sync: function () {
            if (this._sync_paused) return;
            var fc = this._float_cell ? live(nodeOf(this._float_cell)) : null;
            if (!fc || fc._gdead || !fc.gvis || !this._scroll || !inTree(this._scroll)) return;
            var sc = this._scroll, scroll_parent = sc.gParent;
            var spy = MDLayout.globalPos(scroll_parent)[1];
            var base_top = spy + this._scroll_orig_offset_top;
            var base_bottom = spy + scroll_parent.gh + this._scroll_orig_offset_bottom;
            var row_h = fc.gh;
            var lo = base_top, hi = base_bottom - row_h, target_y, at_top = false, at_bottom = false;
            var ft = this._follow_target ? live(nodeOf(this._follow_target)) : null;
            if (ft && inTree(ft)) {
                var real_y = MDLayout.globalPos(ft)[1];
                target_y = Math.max(lo, Math.min(hi, real_y));
                at_top = real_y < lo;
                at_bottom = real_y > hi;
            } else {
                target_y = hi;
                at_bottom = true;
            }
            this._float_at_top = at_top;
            this._float_at_bottom = at_bottom;
            MDLayout.setGlobalPos(fc, [MDLayout.globalPos(fc)[0], target_y]);
            var want_top = this._scroll_orig_offset_top + (at_top ? this._float_inset_top : 0.0);
            var want_bottom = this._scroll_orig_offset_bottom - (at_bottom ? this._float_inset_bottom : 0.0);
            var cur_top = num(sc.getProp('offset_top'), 0);
            if (!approx(cur_top, want_top)) {
                var top_delta = want_top - cur_top;
                sc.setProp('offset_top', want_top);
                relayout(sc);
                this._sync_paused = true;
                ScrollBox.set_v_scroll(sc, int(RC.roundG(ScrollBox.get_v_scroll(sc) + top_delta)));
                this._sync_paused = false;
            }
            if (!approx(num(sc.getProp('offset_bottom'), 0), want_bottom)) {
                sc.setProp('offset_bottom', want_bottom);
                relayout(sc);
            }
        },
        teardown: function () {                                                 // :230-244
            if (this._scroll && !this._scroll._gdead) {
                this._scroll.setProp('offset_top', this._scroll_orig_offset_top);
                this._scroll.setProp('offset_bottom', this._scroll_orig_offset_bottom);
                relayout(this._scroll);
            }
            if (this._vsb) this._vsb.off('value_changed', this._on_scrolled_fn);
            this._vsb = null;
            if (this._drag_helper && !this._drag_helper._gdead) this._drag_helper.off('content_shifted', this._sync_fn);
            this._drag_helper = null;
            this._cells = [];
            this._float_cell = null;
            this._follow_target = null;
        },
        _build_cells: function () {                                             // :250-264
            this._cells = [];
            this._follow_target = null;
            for (var i = 0; i < this._rank_infos.length; i++) {
                var info = this._rank_infos[i];
                if (this._is_podium(info)) continue;
                var cell = this._create_cell(info, this._list_parent);
                if (!cell) continue;
                this._cells.push(cell);
                if (info && info.is_self) this._follow_target = cell;
            }
            if (!this._float_cell && this._my_rank_info) this._float_cell = this._create_cell(this._my_rank_info, this._float_parent);
            this._update_float_visibility();
        },
        _is_podium: function (info) { return !!info && info.rank >= 1 && info.rank <= this._podium_count; },   // :268-269
        _update_float_visibility: function () {                                 // :273-275
            if (this._float_cell) nodeOf(this._float_cell).setProp('visible', !this._is_podium(this._my_rank_info));
        },
        _hook_scroll: function () {                                             // :280-292
            if (!this._scroll) return;
            this._vsb = ScrollBox.get_v_scroll_bar(this._scroll);
            if (this._vsb && !this._vsb.has('value_changed', this._on_scrolled_fn)) this._vsb.on('value_changed', this._on_scrolled_fn);
            var dh = this._scroll.find('_ScrollDragHelper');
            this._drag_helper = dh && !dh.lazy ? dh : null;
            if (this._drag_helper) {
                this._drag_helper.off('content_shifted', this._sync_fn);
                this._drag_helper.on('content_shifted', this._sync_fn);
            }
        },
        _on_scrolled: function () { this.sync(); }                              // :295-296
    };

    // ================================================================== RankActivityOpenPopupPage
    var CD_ICON_GAP = 13.0;                                                     // rank_activity_open_popup_page.gd:31
    var RankActivityOpenPopupPage = MDUI.page({
        _init: function () {
            var self = this;
            this._body_text = null; this._countdown_label = null; this._countdown_icon = null;
            this._started = false;                                              // :19
            this._cd_icon_w = 0.0; this._cd_label_box_w = 0.0; this._cd_group_center_x = 0.0;
            this._update_countdown_fn = function () { self._update_countdown(); };
            this._reflow_fn = function () { self._reflow_countdown_row(); };
        },
        _ready: function () {                                                   // :15-26 @onready
            var n = this.node;
            this._body_text = n.find('Root/Content/DialogRoot/BodyText');
            this._countdown_label = n.find('Root/Content/DialogRoot/Banner/CountdownLabel');
            this._countdown_icon = n.find('Root/Content/DialogRoot/Banner/CountdownIcon');
            var ic = this._countdown_icon, lb = this._countdown_label;
            if (ic && lb) {
                this._cd_icon_w = num(ic.getProp('offset_right'), 0) - num(ic.getProp('offset_left'), 0);
                this._cd_label_box_w = num(lb.getProp('offset_right'), 0) - num(lb.getProp('offset_left'), 0);
                this._cd_group_center_x = (num(ic.getProp('offset_left'), 0) + num(lb.getProp('offset_right'), 0)) * 0.5;
            }
        },
        on_show: function () {                                                  // :34-50
            this._started = false;
            if (this._body_text) this._body_text.setText(tr('RANK_OPEN_DESC_FISH'));
            this._update_countdown();
            this.connect_managed(clock(), 'second_tick', this._update_countdown_fn);
            // :49-50 _countdown_label.draw -> _reflow_countdown_row: MDLayout không phát 'draw' -> nối 'resized' (đặt chữ thì
            // _update_countdown tự reflow)
            var lb = this._countdown_label ? real(this._countdown_label) : null;
            if (lb) this.connect_managed(lb, 'resized', this._reflow_fn);
        },
        was_started: function () { return this._started; },                   // :54-55
        _update_countdown: function () {                                        // :59-61
            if (!this._countdown_label) return;
            this._countdown_label.setText(this._format_hms(RANK('getRemainingSec', [], 0)));
            this._reflow_countdown_row();
        },
        /** :79-97 — icon + đồng hồ canh giữa theo bề rộng khối số thật (khe 13). */
        _reflow_countdown_row: function () {
            if (this._cd_group_center_x <= 0.0) return;
            var lb = this._countdown_label ? real(this._countdown_label) : null, so = lb ? lb.sobj : null;
            var block_w = so && typeof so.ensure_block_width === 'function' ? so.ensure_block_width() : 0.0;
            if (!(block_w > 0.0)) return;
            var group_w = this._cd_icon_w + CD_ICON_GAP + block_w;
            var group_right = this._cd_group_center_x + group_w * 0.5;
            var icon_left = group_right - group_w;
            var ic = this._countdown_icon;
            if (approx(num(ic.getProp('offset_left'), 0), icon_left)) return;
            ic.setProp('offset_left', icon_left);
            ic.setProp('offset_right', icon_left + this._cd_icon_w);
            lb.setProp('offset_right', group_right);
            lb.setProp('offset_left', group_right - this._cd_label_box_w);
            relayout(ic);
            relayout(lb);
        },
        _format_hms: function (sec) { return formatHms(sec); },
        get_dlg_name: function () { return 'challenge_guide_dlg'; },           // :106-107 Tracker.Dlg.CHALLENGE_GUIDE
        _on_action_btn_pressed: function () {                                   // :110-114 (Tracker: bỏ)
            this._started = true;
            MDUI.hide('rank_activity_open_popup');
        },
        _on_close_btn_pressed: function () { MDUI.hide(this._ui_name); }       // :118-120 (Tracker: bỏ)
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_open_popup_page.gd', RankActivityOpenPopupPage);

    // ================================================================== RankActivityOfflinePage
    var RankActivityOfflinePage = MDUI.page({
        _ready: function () { this._header = this.node.find('MainVBox/TopBar/Header'); },   // :21
        on_create: function () {                                                // :23-25
            var self = this, h = sobjOf(this._header);
            if (!h) return;
            h.register_back_btn(function () { self._on_back_pressed(); });
            h.register_setting_btn(function () { self._on_setting_pressed(); });
        },
        on_escape: function () { this._on_back_pressed(); return true; },     // :27-29
        _on_back_pressed: function () { MDUI.hide('rank_activity_offline'); },   // :31-33 (Tracker: bỏ)
        _on_setting_pressed: function () { MDUI.show('rank_activity_htp'); },    // :36-38 (Tracker: bỏ)
        get_dlg_name: function () { return 'rank_activity_offline'; }         // :40-41
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_offline_page.gd', RankActivityOfflinePage);

    // ================================================================== RankActivityPage (rank_activity_page.gd)
    var RANK_CELL = 'rank_cell', AVATAR_CELL = 'avatar_cell';                   // :9-10
    var PODIUM_AVATAR_SCALE = 210.0 / 185.0;                                    // :13
    var PODIUM_COUNT = 3;                                                       // :17
    var PODIUM_AREA_HEIGHT_CONTROL = 521.0, PODIUM_AREA_HEIGHT_WITH_TAG = 542.0;   // :21-22
    var PODIUM_TAG_TOP = 498.0;                                                 // :26
    var AVATAR_BASE = 185.0;                                                    // :296 cỡ gốc avatar_cell
    var RankActivityPage = MDUI.page({
        _init: function () {
            var self = this;
            this._podium = null; this._podium_area = null; this._scroll = null; this._row_list = null; this._float_row = null;
            this._countdown_label = null; this._anim = null; this._header = null;
            this._rank_view = new RankListViewImpl();                          // :37
            this._list_cells = [];                                              // :38
            this._intro_timers = [];                                            // :42
            this._podium_avatars = [];                                          // :43
            this._podium_frame_snapshot_counts = [];                            // :46
            this._playing_intro = false;                                        // :47
            this._self_click_btns = [];                                         // :48
            this._self_info_opening = false;                                    // :50
            this._reward_flow_active = false;                                   // :54
            this._on_float_frame_fn = function () { self._on_float_frame(); };
            this._on_ranking_changed_fn = function () { self._on_ranking_changed(); };
            this._on_profile_display_changed_fn = function () { self._on_profile_display_changed(); };
            this._update_countdown_fn = function () { self._update_countdown(); };
            this._on_rank_state_changed_fn = function (s) { self._on_rank_state_changed(s); };
            this._on_rank_settle_ready_fn = function (r) { self._on_rank_settle_ready(r); };
            this._on_self_avatar_pressed_fn = function () { self._on_self_avatar_pressed(); };
            this._create_row_cell_fn = function (info, parent) { return self._create_row_cell(info, parent); };
            this._update_row_cell_fn = function (info, cell) { self._update_row_cell(info, cell); };
            this._destroy_row_cell_fn = function (cell) { self._destroy_row_cell(cell); };
        },
        _ready: function () {                                                   // :28-35 @onready
            var n = this.node;
            this._podium = n.find('MainVBox/PodiumArea/Top3Podium');
            this._podium_area = n.find('MainVBox/PodiumArea');
            this._scroll = n.find('MainVBox/ListGroup/ScrollList');
            this._row_list = n.find('MainVBox/ListGroup/ScrollList/RankMargin/RowList');
            this._float_row = n.find('FloatRow');
            this._countdown_label = n.find('MainVBox/TopBar/Countdown/Countdown/CountdownText');
            this._anim = n.find('AnimationPlayer');
            this._header = n.find('MainVBox/TopBar/Header');
        },
        on_create: function () {                                                // :57-70
            var self = this;
            this.add_update_listener(this._on_float_frame_fn);
            var h = sobjOf(this._header);
            if (h) {
                h.register_back_btn(function () { self._on_back_pressed(); });
                h.register_setting_btn(function () { self._on_setting_pressed(); });
            }
            var fr = real(this._float_row);
            if (fr) this.node.moveChild(fr, this.node.gChildren.length - 1);
            this._center_decor_for_wide();
        },
        /** :77-84 (await process_frame): khung nhìn rộng hơn 1080 thì dời hai lớp hạt Star / Star2 vào giữa. */
        _center_decor_for_wide: function () {
            var self = this;
            MDUI.after(0, function () {
                if (self.node._gdead) return;
                var margin = (MDLayout.view()[0] - 1080.0) * 0.5;
                if (margin <= 0.5) return;
                var list = [self.node.find('Star'), self.node.find('Star2')];
                for (var i = 0; i < list.length; i++) {
                    var p = list[i];
                    if (p && valid(p)) p.setProp('position:x', num(p.getProp('position:x'), 0) + margin);
                }
            });
        },
        on_show: function () {                                                  // :87-128
            var self = this, bus = rankBus();
            RANK('setOnlineWindowSec', [RankOnlineHelper.window_sec_from_ab()]);
            var dh = RC.ScrollDragHelper.attach(this._scroll, true);
            if (dh) dh.elastic_max_overscroll = 0.0;
            this.connect_managed(bus, 'ranking_changed', this._on_ranking_changed_fn);
            var pe = profEm();
            if (pe) this.connect_managed(pe, 'avatar_frame_changed', this._on_profile_display_changed_fn);
            this.connect_managed(clock(), 'second_tick', this._update_countdown_fn);
            this._playing_intro = true;
            this._rebuild();
            this._playing_intro = false;
            ScrollBox.set_v_scroll(this._scroll, 0);
            this._play_intro();
            this._attach_self_avatar_click();
            this.connect_managed(bus, 'state_changed', this._on_rank_state_changed_fn);
            this.connect_managed(bus, 'settle_ready', this._on_rank_settle_ready_fn);
            this._reward_flow_active = false;
            if (RANK('getPendingReward', [], null) !== null) {
                this._reward_flow_active = true;
                MDUI.after(0, function () { self._claim_reward_deferred(); });   // call_deferred
            }
        },
        _claim_reward_deferred: function () {                                   // :136-141
            if (!this.is_showing()) return;
            if (RANK('getPendingReward', [], null) === null) return;
            this._claim_rank_reward();
        },
        /**
         * RankActivityManager.claim_reward() (at_home mặc định true, rank_activity_manager.gd:840-875): MDRank.claimReward
         * trả award; phần AwardManager (dispatch RANK_GIFT + show_award + continue_when_award_end -> _on_reward_award_end =
         * MDRank.onAwardEnd) làm ở đây như MDGamePage / MDWinPage.
         */
        _claim_rank_reward: function () {
            var award = RANK('claimReward', [true], null);
            if (!award) return;
            var A = typeof MDAward !== 'undefined' ? MDAward : null;
            var uid = A ? A.dispatch(award.items, A.DisplayType.RANK_GIFT, award.reason, award.bonus_reason) : -1;
            if (uid < 0) {
                logOnce('MDRankPages: khong phat duoc qua rank (MDAward)');
                RANK('onAwardEnd', [award]);
                return;
            }
            A.show_award(uid, award.params);
            A.continue_when_award_end(uid, function () { RANK('onAwardEnd', [award]); });
        },
        _on_rank_state_changed: function (state) {                              // :144-156
            if (!this.is_showing()) return;
            var S = rankState();
            if (state === S.NOT_OPENED) {
                if (this._reward_flow_active) MDUI.hide('rank_activity_page');
            } else if (state === S.SETTLING) {
                if (RANK('getPendingReward', [], null) !== null) {
                    this._reward_flow_active = true;
                    this._claim_rank_reward();
                }
            }
        },
        /** :162-181 (await process_frame) — hạng 4-6 vừa chốt: control không có bục đơn -> notify_settlement_done. */
        _on_rank_settle_ready: function () {
            var self = this;
            MDUI.after(0, function () {
                if (!self.is_showing()) return;
                var h = HC(), pending = h && h.getPendingEndSoloPodium ? h.getPendingEndSoloPodium() : null;
                if (!pending) return;
                if (!ab('podium_per_leaderboard', 'has_end_solo_podium', false)) {
                    RANK('notifySettlementDone');
                    return;
                }
                logOnce('MDRankPages: buc don hang 4-6 (podium_per_leaderboard=1) khong port');
            });
        },
        on_hide: function () {                                                  // :184-187
            this._rank_view.teardown();
            this._self_click_btns = [];
            this._clear_cells();
        },
        _rebuild: function () {                                                 // :193-211
            this._clear_cells();
            var infos = RANK('getRankInfos', [], []) || [];
            this._populate_podium(infos);
            this._rank_view.setup({
                rank_infos: infos,
                my_rank_info: this._find_self(infos),
                list_parent: real(this._row_list),
                float_parent: real(this._float_row),
                scroll: real(this._scroll),
                create_cell: this._create_row_cell_fn,
                update_cell: this._update_row_cell_fn,
                destroy_cell: this._destroy_row_cell_fn,
                podium_count: 0,
                float_inset_top: 15.0,
                float_inset_bottom: 15.0
            });
            this._countdown_label.setText(this._format_hms(RANK('getRemainingSec', [], 0)));
        },
        /** :226-254 — Appear; hàng xuất hiện lần lượt (0,06 + 0,05·i); hàng nổi Appear1 cùng nhịp hàng mình, chạm mép thì Appear2. */
        _play_intro: function () {
            var self = this;
            MDUI.animPlay(this._anim, 'Appear');
            var float_cell = this._rank_view.get_float_cell(), self_row = this._rank_view.get_follow_target();
            var idx_self = -1, row_i = 0, list = this._list_cells.slice();
            for (var i = 0; i < list.length; i++) {
                var cell = list[i];
                if (cell === float_cell) continue;
                if (cell === self_row) idx_self = row_i;
                var delay = 0.06 + 0.05 * row_i;
                row_i += 1;
                (function (c) {
                    self._intro_timers.push(self.create_countdown(delay, function () {
                        if (valid(c)) cellCall(c, 'play_intro', ['Appear1']);
                    }));
                })(cell);
            }
            if (!float_cell || !isVisOwn(nodeOf(float_cell))) return;
            var fc = float_cell;
            var d_self = idx_self >= 0 ? 0.06 + 0.05 * idx_self : 0.3;
            this._intro_timers.push(this.create_countdown(d_self, function () {
                if (valid(fc) && !self._rank_view.is_float_at_edge()) cellCall(fc, 'play_intro', ['Appear1']);
            }));
            this._intro_timers.push(this.create_countdown(0.3, function () {
                if (valid(fc) && self._rank_view.is_float_at_edge()) cellCall(fc, 'play_intro', ['Appear2']);
            }));
        },
        /** :261-301 — bục: rương, nhãn online (cửa sổ 180 s -> vùng bục 542, bố cục gọn), tên + cá, avatar (cỡ theo khung). */
        _populate_podium: function (infos) {
            var pod = sobjOf(this._podium);
            if (!pod) return;
            pod.set_show_box(true);
            var by_rank = {}, i;
            for (i = 0; i < infos.length; i++) if (infos[i].rank >= 1 && infos[i].rank <= PODIUM_COUNT) by_rank[infos[i].rank] = infos[i];
            var window_sec = this._online_window_sec();
            var pa = real(this._podium_area);
            if (pa) pa.setProp('custom_minimum_size:y', window_sec > 0 ? PODIUM_AREA_HEIGHT_WITH_TAG : PODIUM_AREA_HEIGHT_CONTROL);
            pod.set_online_layout(window_sec > 0, PODIUM_TAG_TOP);
            for (var r = 1; r <= PODIUM_COUNT; r++) {
                var info = by_rank[r] || null;
                if (!info) {
                    pod.apply(r, '', 0);
                    pod.apply_online(r, false, false, 0);
                    this._apply_podium_like_display(r, null);
                    continue;
                }
                var pinfo = info.player_info || null;
                pod.apply(r, this._display_name(pinfo), info.score);
                pod.apply_online(r, RankOnlineHelper.should_show(pinfo, window_sec), this._is_online(info.next_score_sec, window_sec),
                    info.idle_sec, !!info.is_self);
                this._apply_podium_like_display(r, info);
                var mount = pod.get_avatar_mount(r);
                if (mount && pinfo) {
                    var av = this.create_child(AVATAR_CELL, {});
                    if (!av) continue;
                    this._mount(av, mount);
                    cellCall(av, 'apply_player_info', [pinfo]);
                    var an = av.node;
                    var avatar_scale = mount.gw > 0.0 ? mount.gw / AVATAR_BASE : PODIUM_AVATAR_SCALE;
                    an.setProp('scale', [avatar_scale, avatar_scale]);
                    an.setProp('pivot_offset', [an.gw * 0.5, an.gh * 0.5]);
                    an.setProp('position', [mount.gw * 0.5 - an.gw * 0.5, mount.gh * 0.5 - an.gh * 0.5]);
                    this._podium_avatars.push(av);
                    this._podium_frame_snapshot_counts.push(pinfo.frame ? pinfo.frame.acquired_count : -1);
                }
            }
        },
        /** :306-311 (mỗi khung) — hàng nổi bám + bóng khi chạm mép. */
        _on_float_frame: function () {
            this._rank_view.sync();
            var fc = this._rank_view.get_float_cell();
            if (fc && valid(fc) && typeof fc.set_self_shadow === 'function') {
                var at_top = this._rank_view.is_float_at_top();
                fc.set_self_shadow(at_top || this._rank_view.is_float_at_bottom(), at_top);
            }
        },
        _create_row_cell: function (info, parent) {                             // :315-326
            var cell = this.create_child(RANK_CELL, {});
            if (!cell) return null;
            this._mount(cell, parent);
            cellCall(cell, 'apply_score_icon');
            cellCall(cell, 'set_show_chest', [true]);
            this._update_row_cell(info, cell);
            if (!this._playing_intro) cellCall(cell, 'show_static');
            this._list_cells.push(cell);
            return cell;
        },
        /** :332-347 — mình 0 cá -> hạng 0 ("-"); hàng nổi = show_self; nhãn online theo cửa sổ. */
        _update_row_cell: function (info, cell) {
            var pinfo = info.player_info || null;
            cellCall(cell, 'set_player', [pinfo]);
            var show_self = !!info.is_self && cell.node.gParent === live(this._float_row);
            var shown_rank = info.is_self && info.score <= 0 ? 0 : info.rank;
            cellCall(cell, 'set_entry', [shown_rank, show_self, this._display_name(pinfo), info.score]);
            this._apply_row_like_display(info, cell);
            cell.node._md_is_self = !!info.is_self;                             // set_meta(&"is_self")
            var window_sec = this._online_window_sec();
            cellCall(cell, 'set_online', [RankOnlineHelper.should_show(pinfo, window_sec), this._is_online(info.next_score_sec, window_sec),
                info.idle_sec, !!info.is_self]);
        },
        /** clone: huỷ một hàng (RankListViewImpl.refresh dựng lại — sửa lỗi gốc :123-126). */
        _destroy_row_cell: function (cell) {
            var i = this._list_cells.indexOf(cell);
            if (i >= 0) this._list_cells.splice(i, 1);
            if (valid(cell)) this._free_child(cell);
        },
        _online_window_sec: function () { return int(RANK('getOnlineWindowSec', [], 0)); },   // :352-353
        _is_online: function (next_score_sec, window_sec) { return RankOnlineHelper.is_online(next_score_sec, window_sec); },   // :356-357
        _apply_row_like_display: function (info, cell) { cellCall(cell, 'set_like_display', [false]); },   // :360-361
        _apply_podium_like_display: function (rank) { var pod = sobjOf(this._podium); if (pod) pod.set_like_display(rank, false); },   // :364-365
        _on_profile_display_changed: function () {                              // :373-377
            if (!(RANK('getRankInfos', [], []) || []).length) { this._refresh_self_frame_only(); return; }
            this._on_ranking_changed();
        },
        _refresh_self_frame_only: function () {                                 // :384-386
            this._apply_self_frame(prof('get_frame_id', [], 0), prof('get_frame_form', [], 0), -1);
        },
        /** :393-408 — đổi khung avatar của mọi hàng "mình" + hàng nổi. */
        _apply_self_frame: function (frame_id, form, count) {
            var targets = [], i;
            for (i = 0; i < this._list_cells.length; i++) {
                var c = this._list_cells[i];
                if (valid(c) && c.node._md_is_self) targets.push(c);
            }
            var fc = this._rank_view.get_float_cell();
            if (fc && valid(fc)) targets.push(fc);
            for (i = 0; i < targets.length; i++) {
                var av = cellCall(targets[i], 'get_avatar_cell');
                if (!av) continue;
                cellCall(av, 'set_frame', [frame_id, form]);
                if (count >= 0) cellCall(av, 'set_count', [count]);
            }
        },
        _on_ranking_changed: function () {                                      // :411-416
            var infos = RANK('getRankInfos', [], []) || [];
            this._populate_podium_refresh(infos);
            this._rank_view.refresh(infos, this._find_self(infos));
            this._attach_self_avatar_click();
        },
        _populate_podium_refresh: function (infos) { this._clear_podium_avatars(); this._populate_podium(infos); },   // :421-423
        _clear_podium_avatars: function () {                                    // :427-432
            for (var i = 0; i < this._podium_avatars.length; i++) if (valid(this._podium_avatars[i])) this._free_child(this._podium_avatars[i]);
            this._podium_avatars = [];
            this._podium_frame_snapshot_counts = [];
        },
        has_podium_avatar: function (rank) {                                    // :437-441
            var idx = rank - 1;
            if (idx < 0 || idx >= this._podium_avatars.length) return false;
            return valid(this._podium_avatars[idx]);
        },
        /** :448-456 — tâm avatar bục (canvas Godot [x, y]); không có -> [0, 0]. */
        get_podium_avatar_center: function (rank) {
            var idx = rank - 1;
            if (idx < 0 || idx >= this._podium_avatars.length) return [0, 0];
            var av = this._podium_avatars[idx];
            if (!av || !valid(av)) return [0, 0];
            return RC.gcenter(av.node);
        },
        /** :464-478 — khung #100 đổi bậc trên avatar bục (trang AWARD gọi); hạng 1 thì đổi cả hàng "mình". */
        set_podium_frame_form: function (rank, frame_id, form, count) {
            if (count === undefined || count === null) count = -1;
            var idx = rank - 1;
            if (idx < 0 || idx >= this._podium_avatars.length) return;
            var av = this._podium_avatars[idx];
            if (!av || !valid(av)) return;
            var snapshot = idx < this._podium_frame_snapshot_counts.length ? this._podium_frame_snapshot_counts[idx] : -1;
            cellCall(av, 'set_frame', [frame_id, form]);
            cellCall(av, 'set_count', [count >= 0 ? count : snapshot]);
            if (rank === 1) this._apply_self_frame(frame_id, form, count >= 0 ? count : snapshot);
        },
        _update_countdown: function () {                                        // :482-483
            this._countdown_label.setText(this._format_hms(RANK('getRemainingSec', [], 0)));
        },
        _display_name: function (pinfo) { return pinfo ? String(pinfo.nickname || '') : ''; },   // :488-489
        _find_self: function (infos) {                                          // :492-496
            for (var i = 0; i < infos.length; i++) if (infos[i] && infos[i].is_self) return infos[i];
            return null;
        },
        /** :500-506 — remove_child + add_child (JSB: giữ node qua retain / release). */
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
        _clear_cells: function () {                                             // :510-525
            var i;
            for (i = 0; i < this._intro_timers.length; i++) if (this._intro_timers[i]) this.remove_timer(this._intro_timers[i]);
            this._intro_timers = [];
            this._rank_view.teardown();
            for (i = 0; i < this._list_cells.length; i++) if (valid(this._list_cells[i])) this._free_child(this._list_cells[i]);
            this._list_cells = [];
            for (i = 0; i < this._podium_avatars.length; i++) if (valid(this._podium_avatars[i])) this._free_child(this._podium_avatars[i]);
            this._podium_avatars = [];
            this._podium_frame_snapshot_counts = [];
        },
        _format_hms: function (sec) { return formatHms(sec); },                 // :528-530
        /** :538-554 — avatar bục của mình (top 3) + avatar hàng nổi (đang hiện). */
        _resolve_self_avatars: function () {
            var result = [];
            var me = this._find_self(RANK('getRankInfos', [], []) || []);
            if (!me) return result;
            if (me.rank >= 1 && me.rank <= PODIUM_COUNT) {
                var idx = me.rank - 1;
                if (idx < this._podium_avatars.length && valid(this._podium_avatars[idx])) result.push(this._podium_avatars[idx].node);
            }
            var fc = this._rank_view.get_float_cell();
            if (fc && valid(fc) && isVisOwn(nodeOf(fc))) {
                var av = cellCall(fc, 'get_avatar_cell');
                if (av) result.push(real(nodeOf(av)));
            }
            return result;
        },
        /** :560-574 — nút trong suốt phủ avatar của mình -> PROFILE. */
        _attach_self_avatar_click: function () {
            var i;
            for (i = 0; i < this._self_click_btns.length; i++) {
                var b = this._self_click_btns[i];
                if (b && !b._gdead) b.free();
            }
            this._self_click_btns = [];
            var targets = this._resolve_self_avatars();
            for (i = 0; i < targets.length; i++) {
                var target = targets[i];
                if (!target || target._gdead) continue;
                var btn = new MDLayout.Node({ n: 'Button', t: 'Button', p: { flat: true, focus_mode: 0, mouse_filter: 0,
                    self_modulate: { c: [1, 1, 1, 0] }, anchor_right: 1.0, anchor_bottom: 1.0 } }, { R: [] }, null);
                target.gAdd(btn);
                btn._anchorLayout();
                btn.layoutTree();
                btn.applyZ();
                btn.on('pressed', this._on_self_avatar_pressed_fn);
                this._self_click_btns.push(btn);
            }
        },
        get_scr_name: function () { return 'challenge_rank_scr'; },            // :578-579 Tracker.Scr.CHALLENGE_RANK
        _on_self_avatar_pressed: function () {                                  // :583-596
            var self = this;
            if (this._self_info_opening) return;
            this._self_info_opening = true;
            var profile = MDUI.show('profile');
            if (!profile) { this._self_info_opening = false; return; }
            MDUI.awaitHidden('profile', function () {
                self._self_info_opening = false;
                if (!self.is_showing()) return;
                self._on_ranking_changed();
            });
        },
        _on_back_pressed: function () { MDUI.hide('rank_activity_page'); },   // :602-604 (Tracker: bỏ)
        on_escape: function () { this._on_back_pressed(); return true; },     // :609-611
        _on_cta_pressed: function () {                                          // :620-626 (Tracker: bỏ)
            MDUI.show('game', { level_index: GS('get_current_level', [], 1) });
            var home = MDUI.getUi('home');
            if (home && home.is_showing()) MDUI.hide('home');
            MDUI.hide('rank_activity_page');
        },
        _on_setting_pressed: function () { MDUI.show('rank_activity_htp'); }   // :630-632 (Tracker: bỏ)
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_page.gd', RankActivityPage);

    return {
        RankListViewImpl: RankListViewImpl, RankActivityOpenPopupPage: RankActivityOpenPopupPage,
        RankActivityPage: RankActivityPage, RankActivityOfflinePage: RankActivityOfflinePage, formatHms: formatHms
    };
})();
