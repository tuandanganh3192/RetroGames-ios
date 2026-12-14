// FILE: src/jsGames/Meowdoku/MDDailyResultPages.js
/**
 * MDDailyResultPages — hai trang kết quả Daily Challenge (extends UIFrameWindow):
 *   DailyWinPage  (scripts/module/daily/view/daily_win_page.gd, scene daily_win_page = UI 'daily_win')
 *   DailyFailPage (scripts/module/daily/view/daily_fail_page.gd, scene daily_fail_page = UI 'daily_fail')
 * Tên phương thức / biến giữ như gốc; signal trong .tscn: ContinueBtn / ReplayBtn tag_pressed -> _on_continue_btn_pressed /
 * _on_replay_btn_pressed; ReviveBtn / TryAgainBtn tag_pressed -> _on_revive_btn_pressed / _on_try_again_btn_pressed.
 *
 * Hợp đồng với MDDailyGamePage (daily_game_page.gd:765, :939):
 *   MDUI.show('daily_win', {level_config, board_view}) — level_config đọc elapsed_sec, beat_percent, toast_was_shown,
 *     skip_appear_delay (final_score / max_combo chỉ bảng dc_pass_page). Signal replay_requested phát trên node trang
 *     sau khi xem xong quảng cáo chơi lại (MDDcReplayFlow.start_ad_replay).
 *   MDUI.show('daily_fail', {level_config, remaining_cats, cat_progress}) — signal revive_ad_started / revive_requested
 *     phát trên node trang; trang chơi tự MDUI.hide('daily_fail') khi hồi sinh.
 * Ra khỏi trang: thắng -> Next: MDUI.show('game', {level_index: màn hiện tại, _tracker_status 'continue'}) + ẩn
 *   'daily_win' + 'daily_game'; thua -> Try Again: LevelOps.on_restart_click + MDUI.show('daily_game', {_tracker_status:
 *   'restart'}) (on_show của trang chơi tự ẩn 'daily_fail').
 *
 * await -> callback: DailyWinPage.show_win (chờ APPEAR_DELAY 0,8 s), _on_replay_btn_pressed (DcReplayFlow.start_ad_replay
 * -> done), DailyFailPage.on_hide(done) (chờ animation "disappear"), _on_revive_btn_pressed (is_reward_ready -> cb),
 * _refresh_revive_btn_stock_async (is_reward_valid -> cb).
 * A/B nhóm control (MDAB, thiếu thì giá trị control): dc_pass_page 0 (không bảng quant), daily_streak 1 (Next không chạy
 * streak), art_game_end_title 1 (MDWinPage.EndTitleArtStyle), dc_costume 0 (mặt mèo thường, không nút chơi lại),
 * fail_ui 0 (dòng đếm, không thanh mèo), fail_text 0 (ẩn câu khích lệ), reward_unlock_level 0 (hồi sinh phải xem quảng cáo).
 * Dùng chung đã port: MDWinPage.EndTitleArtStyle, MDFailPage.FailCatProgressPlan / FailTextStats, MDFx.I18nFormat,
 * MDHomeCells.DailyEntryState, MDDcReplayFlow (MDFlows), MDState.LevelOps — tra lúc gọi (thứ tự nạp tự do).
 * Bỏ: Tracker (track_btn_click; get_scr_name giữ chuỗi gốc), BaseGamePage.debug_force_free_tool (cheat), bảng
 * dc_pass_page_board.tscn (dc_pass_page != 0, scene chưa chuyển), CostumeSkin (dc_costume != 0).
 * Sửa lỗi gốc: DailyWinPage.show_win chờ 0,8 s rồi phát LEVEL_WIN / Appear dù trang đã ẩn hoặc đã show lại (coroutine cũ)
 * -> mã lượt _show_seq_id; DailyFailPage.on_hide: coroutine chờ "disappear" của lượt cũ không ẩn trang đã hiện lại.
 */
var MDDailyResultPages = (function () {
    // ------------------------------------------------------------------ hằng gốc
    // daily_win_page.gd
    var WIN_LEGACY_TITLE_STYLE = { outline_thickness: 12, outline_color: { c: [0.8, 0.34901962, 0, 1] } };   // :40-43
    var APPEAR_DELAY = 0.8;                                                         // :48
    var WIN_INPUT_BLOCK_SEC = 2.0;                                                  // :67
    var ADAPT_H_SHORT = 1920.0, ADAPT_H_TALL = 2400.0;                              // :178-179
    var ADAPT_RISE_SHORT = 65.0;                                                    // :182
    var ADAPT_BTN_EXTRA_SHORT = 20.0;                                               // :188
    // daily_fail_page.gd
    var FAIL_LEGACY_TITLE_STYLE = { outline_thickness: 16, outline_color: { c: [0.16078432, 0.44705883, 0.7764706, 1] } };   // :77-80
    var COUNT_NUM_COLOR = '#d94848';                                                // :85
    var CAT_PROGRESS_MAX_BAR_WIDTH = 760.0;                                         // :97
    var CAT_PROGRESS_BAND_CENTER_Y = 460.0;                                         // :105
    var CAT_COUNT_ROW_DESIGN_HEIGHT = 120.0;                                        // :111
    var CAT_PROGRESS_G2_GAP_BELOW_ROW = 20.0;                                       // :131
    var CAT_PROGRESS_FADE_FALLBACK = [0.6333333, 0.2666667];                        // :136
    var REVIVE_ROW_MAX_WIDTH = 705.0, REVIVE_ROW_ICON_WIDTH = 100.0, REVIVE_ROW_SEPARATION = 24.0;   // :141-143
    var REVIVE_MAIN_FONT_SIZE_BASE = 88, REVIVE_MAIN_FONT_SIZE_MIN = 40;           // :144-145
    var COSTUME_IDLE_ANIM = 'idle';                                                 // :68
    var LAYOUT_H_SHORT = 1920.0, LAYOUT_H_SPAN = 480.0;                             // :277, :283
    var NOTIFICATION_TRANSLATION_CHANGED = 2010;
    var BGM_PAUSE_DAILY_FAIL = 'daily_fail';                                        // BgmPauseReason.DAILY_FAIL
    var AD_PID = 'reward';
    var AD_POS_DAILY_GAME_FAIL = 'daily_game_fail';                                 // Tracker.AdPos.DAILY_GAME_FAIL (tracker.gd:269)
    var GameStatus = { CONTINUE: 'continue', RESTART: 'restart' };                  // tracker.gd:309-317
    var FS_KEY = 'theme_override_font_sizes/font_size';
    var FAIL_SPINES = ['Root/VBoxContainer/CenterContainer/Control/SpineSprite',   // :288, :301
        'Root/VBoxContainer/CenterContainer/Control/SpineSprite2'];

    // ------------------------------------------------------------------ tiện ích
    var HAS = Object.prototype.hasOwnProperty;
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && HAS.call(o, k); }
    function dget(d, k, dv) { return has(d, k) && d[k] !== undefined && d[k] !== null ? d[k] : dv; }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function lerpf(a, b, t) { return a + (b - a) * t; }
    function alphaOf(c) { return c && c.c ? (c.c[3] === undefined ? 1 : c.c[3]) : 1; }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' && MDData.fmt ? MDData.fmt(s, a) : s; }

    // ---- node MDLayout
    function real(n) { return n && n.lazy ? n.need() : n; }
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function vis(n) {
        if (!n) return false;
        if (n.lazy) return n.real ? !!n.real.gvis : n.P.visible !== false;
        return !!n.gvis;
    }
    function so(n) { n = real(n); return n ? n.sobj || null : null; }
    function sizeOf(n) { n = real(n); if (!n) return [0, 0]; var s = n.getProp('size'); return s && s.length === 2 ? s : [n.gw, n.gh]; }
    function setMinY(n, y) {
        var cur = n.getProp('custom_minimum_size');
        cur = cur && cur.length === 2 ? cur : [0, 0];
        if (cur[1] === y) return;
        n.setProp('custom_minimum_size', [cur[0], y]);
    }
    function strW(s, f, fs) {
        return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0);
    }
    /** get_viewport().get_visible_rect().size.y / get_viewport_rect().size.y (khung nhìn thiết kế). */
    function viewH() { return MDLayout.view()[1]; }

    // ---- module ngoài (gọi lúc chạy, thiếu thì giá trị control)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    function GS(m, args, dv) { return gcall(typeof MDState !== 'undefined' ? MDState : null, m, args, dv); }
    function ADS() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function bgmPaused(p) {
        if (typeof MDSound !== 'undefined' && MDSound.setBgmPaused) MDSound.setBgmPaused(p, BGM_PAUSE_DAILY_FAIL);
    }
    function toast(msg, host) { if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(msg, host); }
    /** I18nFormat.percent(v, decimals) (i18n_format.gd:17-24) = MDFx.I18nFormat. */
    function percent(v, dec) {
        if (typeof MDFx !== 'undefined' && MDFx.I18nFormat) return MDFx.I18nFormat.percent(v, dec);
        return fmt('%.' + (dec === undefined ? 1 : dec) + 'f', [v]) + '%';
    }
    /** EndTitleArtStyle (common/end_title_art_style.gd) = MDWinPage.EndTitleArtStyle. */
    function endTitleArtStyle() {
        if (typeof MDWinPage !== 'undefined' && MDWinPage.EndTitleArtStyle) return MDWinPage.EndTitleArtStyle;
        logOnce('MDDailyResultPages: chua nap MDWinPage (EndTitleArtStyle)');
        return null;
    }
    /** DailyEntryState.can_replay_today() (daily_entry_state.gd:50-51) = MDHomeCells.DailyEntryState. */
    function canReplayToday() {
        var D = typeof MDHomeCells !== 'undefined' && MDHomeCells ? MDHomeCells.DailyEntryState : null;
        return D && typeof D.can_replay_today === 'function' ? !!D.can_replay_today() : false;
    }
    /** LevelOps.on_restart_click (level_ops.gd:45-46) = MDState.LevelOps (Tracker.on_restart). */
    function on_restart_click() {
        var L = typeof MDState !== 'undefined' && MDState ? MDState.LevelOps : null;
        if (L && typeof L.on_restart_click === 'function') { L.on_restart_click(); return; }
        if (typeof MDTracker !== 'undefined' && MDTracker.on_restart) MDTracker.on_restart();
    }
    /** FailCatProgressPlan (result/model/fail_cat_progress_plan.gd) = MDFailPage.FailCatProgressPlan. */
    function catProgressPlan(wants_replace, wants_add, snapshot) {
        var F = typeof MDFailPage !== 'undefined' && MDFailPage ? MDFailPage.FailCatProgressPlan : null;
        if (F && typeof F.resolve === 'function') return F.resolve(wants_replace, wants_add, snapshot);
        logOnce('MDDailyResultPages: chua nap MDFailPage (FailCatProgressPlan) -> dong dem');
        return { show_bar: false, show_count: true, bar_added: false, total: 0, colored: false, revealed: [] };
    }
    /** FailTextStats (result/model/fail_text_stats.gd) = MDFailPage.FailTextStats. */
    function failTextStats() {
        var F = typeof MDFailPage !== 'undefined' && MDFailPage ? MDFailPage.FailTextStats : null;
        if (!F) logOnce('MDDailyResultPages: chua nap MDFailPage (FailTextStats)');
        return F;
    }

    // ================================================================== DailyWinPage (daily_win_page.gd)
    var DailyWinPage = MDUI.page({
        _init: function () {
            this._replay_busy = false;                      // :26
            this._continue_busy = false;                    // :32
            this._title_style_cache = {};                   // :46
            this._quant_board = null;                       // :54 (dc_pass_page 0: không dựng)
            this._level_config = {};                        // :56
            this._adapt_base_offsets = {};                  // :192
            this._show_seq_id = 0;                          // port: lượt show_win (sửa coroutine cũ)
        },
        /** :58-61 (+ @onready :13-22) */
        _ready: function () {
            var n = this.node;
            this._time_label = n.find('Root/Ctrl/TimeLabel');
            this._beat_label = n.find('Root/Ctrl/BeatCenter/BeatLabel');
            this._cat = n.find('Root/Ctrl/VictoryCat');
            MDWidgets.pandaBounce(n, ['Root/Ctrl/VictoryCat/PandaWin']);                // PANDOKU: gấu tĩnh
            this._anim = n.find('AnimationPlayer');
            this._anim_loop = n.find('AnimationPlayer2');
            this._title_under = n.find('Root/Ctrl/TitleLabelUnder');
            this._title_up = n.find('Root/Ctrl/TitleLabelUp');
            this._replay_btn = n.find('Root/Ctrl/ReplayBtn');
            this.bind_press_release_scale(n.find('Root/Ctrl/ContinueBtn'));
            this.bind_press_release_scale(n.find('Root/Ctrl/ReplayBtn'));
        },
        _player: function () { var a = real(this._anim); return a ? a.anim() : null; },
        _loop_player: function () { var a = real(this._anim_loop); return a ? a.anim() : null; },
        /** :65-70 */
        on_show: function (params) {
            params = params || {};
            MDUI.blockInputBriefly(this.node, WIN_INPUT_BLOCK_SEC);
            var E = endTitleArtStyle();
            if (E) E.apply(this._title_under, this._title_up, this._title_style_cache, WIN_LEGACY_TITLE_STYLE);
            this.show_win(dget(params, 'level_config', {}), dget(params, 'board_view', null));
        },
        /**
         * :72-141 — coroutine (on_show không chờ). Thời gian "mm:ss", "Beat x% of players!" (% tô xanh 90), Appear dừng ở
         * khung 0; không có toast thắng / luồng streak trước đó thì chờ APPEAR_DELAY rồi LEVEL_WIN + Appear -> Loop,
         * AnimationPlayer2 chạy ContinueLoop.
         */
        show_win: function (level_config, board_view) {
            this._level_config = level_config || {};
            var lc = this._level_config, self = this;
            this.node.setVisibleG(true);
            this._replay_busy = false;
            this._continue_busy = false;
            this._show_seq_id += 1;
            var seq_id = this._show_seq_id;
            // AB dc_pass_page: chỉ nhánh control (0) — is_quant_board() false (bảng dc_pass_page_board.tscn chưa chuyển)
            if (ab('dc_pass_page', 'is_quant_board', false)) logOnce('MDDailyResultPages: dc_pass_page quant board chua port, dung than mac dinh');
            this._restore_default_win_body();
            this._apply_screen_adapt();
            this._apply_replay_entry();
            var elapsed = int(dget(lc, 'elapsed_sec', 0));                          // :96-103
            var m = int(elapsed / 60), s = elapsed % 60;
            this._time_label.setText(fmt('[color=#fff1b9]%s [/color][color=#f19320][font_size=80][b]%02d:%02d[/b][/font_size][/color]',
                [tr('DAILY_WIN_TIME'), m, s]));
            var beat = num(+dget(lc, 'beat_percent', 50.0), 50.0);                  // :107-113
            var pct_text = percent(beat, 1);
            var beat_str = fmt(tr('DAILY_WIN_BEAT'), [pct_text]);
            var highlighted = fmt('[color=#02be52][font_size=90][b]%s[/b][/font_size][/color]', [pct_text]);
            var beat_bbcode = '[color=#ffe375]' + beat_str.split(pct_text).join('[/color]' + highlighted + '[color=#ffe375]') + '[/color]';
            // gốc: text = "" rồi append_text (không qua setter của AutoFitRichTextLabel) — setText cho cùng kết quả khi
            // vừa ở cỡ 90 (chuỗi tiếng Anh); xem báo cáo
            this._beat_label.setText(beat_bbcode);
            this._reset_cat_spine();                                                // :117
            var p = this._player();
            p.stop();
            p.play('Appear');               // play + advance(0): MDAnim áp khung đầu ngay
            p.pause();
            var appear = function () {                                              // :134-141
                if (seq_id !== self._show_seq_id) return;
                snd('LEVEL_WIN');
                self._resume_cat_spine();
                p.play('Appear');           // đang pause cùng tên -> chạy tiếp
                if (self._cat) self._cat.update_skeleton(0.0);
                p.queueAnim('Loop');
                var lp = self._loop_player();
                if (lp) lp.play('ContinueLoop');
            };
            if (!dget(lc, 'toast_was_shown', false) && !dget(lc, 'skip_appear_delay', false)) {
                MDUI.after(APPEAR_DELAY, appear);                                   // create_timer(APPEAR_DELAY) (:133)
            } else appear();
        },
        /** :197-210 — màn ngắn (1920): Ctrl lên 65 px, hai tiêu đề giữ chỗ cũ, hai nút thêm 20 px. */
        _apply_screen_adapt: function () {
            var h = viewH();
            var t = clampf((h - ADAPT_H_SHORT) / (ADAPT_H_TALL - ADAPT_H_SHORT), 0.0, 1.0);
            var rise = ADAPT_RISE_SHORT * (1.0 - t);
            this._shift_by(this.node.find('Root/Ctrl'), -rise);
            this._shift_by(this._title_up, rise);
            this._shift_by(this._title_under, rise);
            var btn_extra = -ADAPT_BTN_EXTRA_SHORT * (1.0 - t);
            this._shift_by(this.node.find('Root/Ctrl/ContinueBtn'), btn_extra);
            this._shift_by(this._replay_btn, btn_extra);
        },
        /** :219-220 — dc_costume 0: can_replay() false -> nút chơi lại ẩn. */
        _apply_replay_entry: function () { this._replay_btn.setVisibleG(canReplayToday()); },
        /** :224-231 — offset gốc (top, bottom) nhớ theo tên node, dời đều cả hai. */
        _shift_by: function (node, delta) {
            if (node == null) return;
            var key = node.gName;
            if (!HAS.call(this._adapt_base_offsets, key)) {
                this._adapt_base_offsets[key] = [num(node.getProp('offset_top'), 0.0), num(node.getProp('offset_bottom'), 0.0)];
            }
            var base = this._adapt_base_offsets[key];
            node.setProp('offset_top', base[0] + delta);
            node.setProp('offset_bottom', base[1] + delta);
        },
        /** :307-326 — chỉ khi đã dựng bảng quant (dc_pass_page != 0); control: không làm gì. */
        _restore_default_win_body: function () {
            if (this._quant_board == null) return;
        },
        /** :331-332 — đồng bộ: trả spine mèo về khung đầu (lượt show_win đang chờ 0,8 s dừng lại). */
        on_hide: function () {
            this._show_seq_id += 1;
            this._reset_cat_spine();
        },
        /** :340-349 */
        _reset_cat_spine: function () {
            if (this._cat == null) return;
            this._cat.setVisibleG(true);
            var st = this._cat.get_animation_state();
            if (st) {
                st.set_animation('appear', false, 0);
                st.set_time_scale(0.0);
            }
            this._cat.update_skeleton(0.0);
            this._cat.setVisibleG(false);
        },
        /** :352-357 */
        _resume_cat_spine: function () {
            if (this._cat == null) return;
            var st = this._cat.get_animation_state();
            if (st) st.set_time_scale(1.0);
        },
        /** :366-385 — Next: về màn chính hiện tại, ẩn trang thắng + trang chơi daily. */
        /** PANDOKU (anh 08/12 "sửa phím back"): Back cứng ở trang thắng thử thách ngày = về sảnh Pandoku (gốc: không làm gì). */
        _on_back_request: function () {
            if (this._continue_busy || !this.is_showing()) return;
            this._continue_busy = true;
            MDUI.hideAllExcept(['home']);
            MDUI.show('home', {});
        },
        _on_continue_btn_pressed: function () {
            if (this._continue_busy) return;
            this._continue_busy = true;
            // Tracker.track_btn_click(CONTINUE): bỏ
            // AB daily_streak: chỉ nhánh control (1) — is_settle_reorder() false: streak đã chạy trước trang thắng
            if (ab('daily_streak', 'is_settle_reorder', false)) logOnce('MDDailyResultPages: daily_streak settle reorder chua port');
            MDUI.show('game', { level_index: int(GS('get_current_level', [], 1)), _tracker_status: GameStatus.CONTINUE });
            MDUI.hide('daily_win');
            MDUI.hide('daily_game');
        },
        /** :400-414 — chỉ khi hôm nay được chơi lại (dc_costume 0: không bao giờ); xem quảng cáo xong -> replay_requested. */
        _on_replay_btn_pressed: function () {
            if (this._replay_busy) return;
            if (!canReplayToday()) return;
            this._replay_busy = true;
            var self = this, F = typeof MDDcReplayFlow !== 'undefined' ? MDDcReplayFlow : null;
            if (!F || typeof F.start_ad_replay !== 'function') {
                logOnce('MDDailyResultPages: chua nap MDDcReplayFlow (MDFlows)');
                this._replay_busy = false;
                return;
            }
            F.start_ad_replay(this, function () { self._on_replay_ad_passed(); }, function () { self._replay_busy = false; });
        },
        /** :426-429 — push_error gốc khi không ai nghe replay_requested (xem quảng cáo xong mà không mở ván mới). */
        _on_replay_ad_passed: function () {
            if (!this.node.hasConn('replay_requested')) {
                log('DailyWinPage: replay_requested khong co ben nhan, xem xong quang cao choi lai nhung khong mo van moi');
            }
            this.node.emit('replay_requested');
        },
        get_scr_name: function () { return 'daily_game_success_scr'; }            // :447-448 (Tracker.Scr.DAILY_GAME_SUCCESS)
    });
    MDLayout.script('scripts/module/daily/view/daily_win_page.gd', DailyWinPage);

    // ================================================================== DailyFailPage (daily_fail_page.gd)
    var DailyFailPage = MDUI.page({
        _init: function () {
            this._cat_progress_fade_tween = null;       // :27
            this._title_style_cache = {};               // :83
            this._encourage_fade_tween = null;          // :148
            this._cat_progress_added = false;           // :153
            this._reward_cbs = [];                      // kết nối ad_rewarded / ad_closed của trang (get_connections :600-608)
            this._is_node_ready = false;
            this._hide_wait = null;                     // port: on_hide đang chờ "disappear" (xem _flush_hide_wait)
        },
        /** :156-157 (+ @onready :10-65) */
        _ready: function () {
            var n = this.node, C = 'Root/VBoxContainer/CenterContainer/Control/', V = 'Root/VBoxContainer/VBoxContainer/';
            var R = V + 'ReviveCtrl/ReviveBtn/Root/';
            MDWidgets.pandaBounce(n, [C + 'SpineSprite/PandaFail', C + 'SpineSprite2/PandaFail']);   // PANDOKU: gấu tĩnh
            this._root = n.find('Root');
            this._count_text = n.find(C + 'CatCountRow/CountText');
            this._count_row = n.find(C + 'CatCountRow');
            this._cat_progress = n.find(C + 'CatProgressBar');
            this._encourage_slot = n.find(V + 'EncourageSlot');
            this._encourage_label = n.find(V + 'EncourageSlot/EncourageLabel');
            this._revive_btn = n.find(V + 'ReviveCtrl/ReviveBtn');
            this._try_again_btn = n.find(V + 'TryAgainCtrl/TryAgainBtn');
            this._anim = n.find('AnimationPlayer');
            this._title_under = n.find('Root/VBoxContainer/Title/TitleLabelUnder');
            this._title_up = n.find('Root/VBoxContainer/Title/TitleLabelUp');
            this._revive_ad_icon = n.find(R + 'TextIconRow/Icon');
            this._revive_badge = n.find(R + 'Badge');
            this._revive_main_label = n.find(R + 'TextIconRow/Label');
            this._revive_subtitle = n.find(R + 'SubtitleLabel');
            this._cat_face = n.find(C + 'CatCountRow/CatFace');
            this._costume_slot = n.find(C + 'CatCountRow/CostumeCatSlot');
            this._costume_cat = n.find(C + 'CatCountRow/CostumeCatSlot/CostumeCat');
            this._refresh_dynamic_text();
            this._is_node_ready = true;
        },
        /** :160-162 */
        _notification: function (what) {
            if (what === NOTIFICATION_TRANSLATION_CHANGED && this._is_node_ready) this._refresh_dynamic_text();
        },
        _player: function () { var a = real(this._anim); return a ? a.anim() : null; },
        /** await _anim.animation_finished (một lần); trả handler để huỷ / gọi sớm. */
        _await_anim_finished: function (cb) {
            var an = real(this._anim);
            var fn = function (name) { an.off('animation_finished', fn); cb(name); };
            an.on('animation_finished', fn);
            return fn;
        },
        /**
         * Hiện lại khi on_hide còn chờ "disappear" (MDUI dừng animation đóng): kết thúc lượt chờ ngay — trang đang hiện nên
         * coroutine cũ chỉ báo xong, không ẩn trang (gốc: chờ tới animation_finished kế tiếp rồi visible = false).
         */
        _flush_hide_wait: function () {
            var fn = this._hide_wait;
            if (!fn) return;
            this._hide_wait = null;
            fn('');
        },
        /** :168-173 — daily luôn "Get 3 Fishes". */
        _refresh_dynamic_text: function () {
            this._revive_main_label.setText(tr('FAIL_REVIVE_3FISH'));
            this._revive_subtitle.setVisibleG(false);
            this._fit_main_label_width();
        },
        /** :180-198 — chữ nút hồi sinh co cỡ cho vừa 705 px (trừ icon quảng cáo nếu hiện), tối thiểu 40. */
        _fit_main_label_width: function () {
            var lbl = this._revive_main_label;
            if (!lbl) return;
            lbl.setProp(FS_KEY, REVIVE_MAIN_FONT_SIZE_BASE);
            var n = real(lbl);
            var font = n && n._font ? n._font() : null;
            if (!font) return;
            var icon_visible = !!this._revive_ad_icon && vis(this._revive_ad_icon);
            var avail = REVIVE_ROW_MAX_WIDTH;
            if (icon_visible) avail -= REVIVE_ROW_ICON_WIDTH + REVIVE_ROW_SEPARATION;
            var measured = strW(n.getText(), font, REVIVE_MAIN_FONT_SIZE_BASE);
            if (measured <= avail) return;
            var new_size = Math.max(REVIVE_MAIN_FONT_SIZE_MIN, Math.floor(REVIVE_MAIN_FONT_SIZE_BASE * avail / measured));
            lbl.setProp(FS_KEY, new_size);
        },
        /** :202-212 — khác trang thua thường: không chặn chạm. */
        on_show: function (params) {
            params = params || {};
            this._flush_hide_wait();
            bgmPaused(true);
            var lc = dget(params, 'level_config', {});
            var rc = int(dget(params, 'remaining_cats', 0));
            var cp = dget(params, 'cat_progress', {});
            var E = endTitleArtStyle();
            if (E) E.apply(this._title_under, this._title_up, this._title_style_cache, FAIL_LEGACY_TITLE_STYLE);
            this.show_fail(lc, rc, cp);
        },
        /** :215-216 — await UniKitManager.is_reward_valid (MDAds trả qua cb). */
        _refresh_revive_btn_stock_async: function () {
            var self = this, A = ADS();
            if (!A) return;
            A.is_reward_valid(AD_PID, AD_POS_DAILY_GAME_FAIL, function (valid) {
                var b = live(self._revive_btn) || self._revive_btn;
                if (b && !b._gdead) self._revive_btn.setVisibleG(!!valid);
            });
        },
        /** :219-267 */
        show_fail: function (level_config, remaining_cats, cat_progress) {
            level_config = level_config || {};
            remaining_cats = int(remaining_cats);
            this.node.setVisibleG(true);
            this._root.setProp('modulate', { c: [1, 1, 1, 1] });
            this._layout_title_for_height();
            this._layout_buttons_for_height();
            this._count_text.setText(fmt('%s[b][color=%s]%d[/color][/b]', [tr('FAIL_REMAINING_CAT'), COUNT_NUM_COLOR, remaining_cats]));
            this._refresh_costume_cat();
            this._apply_cat_progress(cat_progress || {});
            this._refresh_dynamic_text();
            var free = this._is_free_revive();
            this._revive_btn.setVisibleG(free);
            if (!free) this._refresh_revive_btn_stock_async();
            this._revive_ad_icon.setVisibleG(false);
            this._revive_badge.setVisibleG(!free);
            var badge = so(this._revive_badge);
            if (badge && typeof badge.show_icon_with_ad === 'function') badge.show_icon_with_ad();
            else logOnce('MDDailyResultPages: thieu GameAdBadge.show_icon_with_ad (MDHud)');
            this._revive_badge.setProp('scale', [1.0, 1.0]);
            this._fit_main_label_width();
            this._refresh_encourage_label(level_config, remaining_cats);
            snd('LEVEL_FAIL');
            var p = this._player();
            p.stop();
            p.play('RESET');                // play + advance(0): MDAnim áp khung đầu ngay
            this._reset_fail_cat_spines();
            this._resume_fail_cat_spines();
            p.play('appear_group1');
            p.queueAnim('idle_group1');
            this._play_cat_progress_fade_in('appear_group1');
        },
        /** :274-278 — khe câu khích lệ 365 (1920) -> 210 (2400). */
        _layout_buttons_for_height: function (height_override) {
            var h = height_override > 0.0 ? height_override : viewH();
            var t = clampf((h - LAYOUT_H_SHORT) / LAYOUT_H_SPAN, 0.0, 1.0);
            setMinY(this._encourage_slot, lerpf(365.0, 210.0, t));
        },
        /** :280-285 — tiêu đề y 55 / 53 (1920) -> 295 / 293 (2400). */
        _layout_title_for_height: function (height_override) {
            var h = height_override > 0.0 ? height_override : viewH();
            var t = clampf((h - LAYOUT_H_SHORT) / LAYOUT_H_SPAN, 0.0, 1.0);
            this._title_under.setProp('position:y', lerpf(55.0, 295.0, t));
            this._title_up.setProp('position:y', lerpf(53.0, 293.0, t));
        },
        /** :287-297 — về khung 0 của "in", dừng thời gian, ẩn. */
        _reset_fail_cat_spines: function () {
            for (var i = 0; i < FAIL_SPINES.length; i++) {
                var sp = this.node.find(FAIL_SPINES[i]);
                if (sp == null) continue;
                sp.setVisibleG(true);
                var st = sp.get_animation_state();
                if (st) {
                    st.set_animation('in', false, 0);
                    st.set_time_scale(0.0);
                }
                sp.update_skeleton(0.0);
                sp.setVisibleG(false);
            }
        },
        /** :300-306 */
        _resume_fail_cat_spines: function () {
            for (var i = 0; i < FAIL_SPINES.length; i++) {
                var sp = this.node.find(FAIL_SPINES[i]);
                if (sp == null) continue;
                var st = sp.get_animation_state();
                if (st) st.set_time_scale(1.0);
            }
        },
        /** :315-325 — dc_costume 0: mặt mèo thường. Nhánh trang phục cần CostumeSkin (chưa port). */
        _refresh_costume_cat: function () {
            var use_costume = !!ab('dc_costume', 'has_costume', false);
            this._cat_face.setVisibleG(!use_costume);
            this._costume_slot.setVisibleG(use_costume);
            if (!use_costume) return;
            logOnce('MDDailyResultPages: CostumeSkin (spine trang phuc) chua port, giu skeleton cua CostumeCat');
            this._freeze_costume_cat_idle();
        },
        /** :334-335 — ProfileService.get_today_costume() (MDProfile nếu có; không thì trang phục mặc định 1). */
        _dc_costume_id: function () {
            var P = typeof MDProfile !== 'undefined' ? MDProfile : null;
            return int(gcall(P, 'get_today_costume', [], 1));
        },
        /** :342-351 */
        _freeze_costume_cat_idle: function () {
            var c = this._costume_cat;
            if (!c) return;
            var data = c.get_skeleton_data_res ? c.get_skeleton_data_res() : null;
            if (!data || !data.find_animation(COSTUME_IDLE_ANIM)) return;
            var st = c.get_animation_state();
            if (!st) return;
            st.set_animation(COSTUME_IDLE_ANIM, false, 0);
            st.set_time_scale(0.0);
            c.update_skeleton(0.0);
        },
        /** :377-418 — fail_ui 0: dòng đếm, không thanh (thanh lười, không dựng). */
        _apply_cat_progress: function (snapshot) {
            snapshot = snapshot || {};
            var shows_bar = !!ab('fail_ui', 'shows_progress_bar', false);
            var hides_count = !!ab('fail_ui', 'hides_count_text', false);
            var wants_replace = shows_bar && hides_count;
            var wants_add = shows_bar && !hides_count;
            var plan = catProgressPlan(wants_replace, wants_add, snapshot);
            this._cat_progress_added = !!plan.bar_added;
            this._count_row.setVisibleG(!!plan.show_count);
            this._cat_progress.setVisibleG(!!plan.show_bar);
            this._cat_progress.setProp('modulate:a', 1.0);
            if (!plan.show_bar) return;
            var total = int(plan.total);
            var CPB = typeof MDHud !== 'undefined' ? MDHud.CatProgressBar : null;
            var bar = so(this._cat_progress);
            if (!CPB || !bar) { logOnce('MDDailyResultPages: thieu CatProgressBar (MDHud)'); return; }
            var metrics = CPB.solve_metrics(total, CAT_PROGRESS_MAX_BAR_WIDTH);
            var tints = dget(snapshot, 'tints', []);
            if (has(snapshot, 'compact_order') && plan.colored && typeof bar.setup_compact === 'function' &&
                    typeof bar.restore_compact === 'function') {
                bar.setup_compact(total, metrics.slot, metrics.pitch, metrics.padding, tints);
                bar.restore_compact(plan.revealed, snapshot.compact_order);
            } else {
                if (has(snapshot, 'compact_order') && plan.colored) {
                    logOnce('MDDailyResultPages: CatProgressBar.setup_compact / restore_compact chua co (MDHud) -> thanh thuong');
                }
                bar.setup(total, metrics.slot, metrics.pitch, metrics.padding);
            }
            if (typeof bar.use_soft_shadow === 'function') bar.use_soft_shadow();
            else logOnce('MDDailyResultPages: CatProgressBar.use_soft_shadow chua co (MDHud)');
            bar.set_colored_mode(!!plan.colored);
            bar.set_tints(tints);
            bar.set_revealed(plan.revealed);
            bar.set_cat_costume(this._dc_costume_id(), !!ab('dc_costume', 'has_costume', false));
            this._layout_cat_progress();
        },
        /** :426-435 — thanh mờ dần hiện cùng nhịp với dòng đếm trong animation appear. */
        _play_cat_progress_fade_in: function (anim_name) {
            if (this._cat_progress == null || !vis(this._cat_progress)) return;
            var w = this._count_row_fade_window(anim_name);
            if (this._cat_progress_fade_tween && this._cat_progress_fade_tween.isValid()) this._cat_progress_fade_tween.kill();
            this._cat_progress.setProp('modulate:a', 0.0);
            var tw = this._cat_progress_fade_tween = MDTween.create(this.node);
            tw.tweenInterval(w[0]);
            tw.tweenProperty(this._cat_progress, 'modulate:a', 1.0, w[1]);
        },
        /** :440-461 — [bắt đầu, độ dài] đoạn hiện của track CatCountRow:modulate (key alpha > 0 đầu tiên). */
        _count_row_fade_window: function (anim_name) {
            var p = this._player();
            if (!p || !p.has(anim_name)) return CAT_PROGRESS_FADE_FALLBACK.slice();
            var a = p.get(anim_name);
            if (!a) return CAT_PROGRESS_FADE_FALLBACK.slice();
            var want = this._track_path_of(this._count_row, 'modulate'), tracks = a.tracks || [];
            for (var t = 0; t < tracks.length; t++) {
                if (tracks[t].path !== want) continue;
                var times = tracks[t].times || [], values = tracks[t].values || [];
                for (var k = 0; k < times.length; k++) {
                    var value = values[k];
                    if (!(value && value.c) || alphaOf(value) <= 0.0) continue;
                    var fade_end = times[k];
                    var fade_start = k === 0 ? 0.0 : times[k - 1];
                    var duration = Math.max(fade_end - fade_start, 0.0);
                    if (duration <= 0.0) return CAT_PROGRESS_FADE_FALLBACK.slice();
                    return [fade_start, duration];
                }
                break;
            }
            return CAT_PROGRESS_FADE_FALLBACK.slice();
        },
        /** :465-471 — "đường dẫn từ root_node của player tới node:thuộc tính" (dạng path của track). */
        _track_path_of: function (node, property) {
            var p = this._player();
            if (!p || !node) return '';
            var base = p.root() || this.node, names = [], n = node;
            while (n && n !== base && !(n.lazy && n.real === base)) { names.unshift(n.gName); n = n.gParent; }
            if (!n) return '';
            return (names.length ? names.join('/') : '.') + ':' + property;
        },
        /** :486-499 — căn giữa ngang quanh tâm ô (neo 0,5); "thêm" (g2) dưới dòng đếm, "thay" giữa dải y 460. */
        _layout_cat_progress: function () {
            var bar = this._cat_progress;
            if (bar == null || !vis(bar)) return;
            var s = sizeOf(bar), half_w = s[0] * 0.5, bar_h = s[1];
            bar.setProp('offset_left', -half_w);
            bar.setProp('offset_right', half_w);
            if (this._cat_progress_added) {
                var row_bottom = CAT_PROGRESS_BAND_CENTER_Y + CAT_COUNT_ROW_DESIGN_HEIGHT * 0.5;
                bar.setProp('offset_top', row_bottom + CAT_PROGRESS_G2_GAP_BELOW_ROW);
                bar.setProp('offset_bottom', row_bottom + CAT_PROGRESS_G2_GAP_BELOW_ROW + bar_h);
                return;
            }
            bar.setProp('offset_top', CAT_PROGRESS_BAND_CENTER_Y - bar_h * 0.5);
            bar.setProp('offset_bottom', CAT_PROGRESS_BAND_CENTER_Y + bar_h * 0.5);
        },
        /** :504-533 — fail_text 0: ẩn. 1: câu theo tỉ lệ mèo đã tìm; 2 (+ nút hồi sinh hiện): "x% người chơi đã hồi sinh". */
        _refresh_encourage_label: function (level_config, remaining_cats) {
            if (this._encourage_fade_tween && this._encourage_fade_tween.isValid()) this._encourage_fade_tween.kill();
            this._encourage_fade_tween = null;
            if (!ab('fail_text', 'should_show_encourage', false)) { this._encourage_label.setVisibleG(false); return; }
            var FT = failTextStats();
            if (!FT) { this._encourage_label.setVisibleG(false); return; }
            var level = int(dget(level_config, 'level', int(GS('get_current_level', [], 1))));
            var sz = int(dget(level_config, 'size', 12));
            var delay, fade_dur;
            if (ab('fail_text', 'should_show_revive_promote', false) && vis(this._revive_btn)) {
                var x = num(+GS('get_fail_text_revive_x', [level], -1.0), -1.0);
                if (x < 0.0) {
                    x = FT.pick_revive_promote_x(level, sz, true);
                    GS('set_fail_text_revive_x', [level, x]);
                }
                this._encourage_label.setText(FT.format_revive_promote(x));
                delay = 0.8166;
                fade_dur = 0.35;
            } else {
                var found_ratio = sz <= 0 ? 0.0 : (sz - remaining_cats) / sz;
                this._encourage_label.setText(FT.pick_encourage_text(found_ratio));
                delay = 0.9833;
                fade_dur = 0.35;
            }
            this._encourage_label.setVisibleG(true);
            this._encourage_label.setProp('modulate', { c: [1, 1, 1, 0] });
            var tw = this._encourage_fade_tween = MDTween.create(this.node);
            tw.tweenInterval(delay);
            tw.tweenProperty(this._encourage_label, 'modulate:a', 1.0, fade_dur);
        },
        /**
         * :535-548 — coroutine: nhạc chạy lại, gỡ callback quảng cáo, "disappear" xong mới trả spine + ẩn. Lượt show lại
         * trong lúc chờ: on_show gọi _flush_hide_wait -> lượt chờ cũ chỉ báo xong, không ẩn trang đang hiện.
         */
        on_hide: function (done) {
            done = done || function () {};
            bgmPaused(false);
            this._disconnect_self_reward_callbacks();
            if (this._encourage_fade_tween && this._encourage_fade_tween.isValid()) this._encourage_fade_tween.kill();
            this._encourage_fade_tween = null;
            this._flush_hide_wait();
            var self = this, p = this._player();
            p.stop();
            p.play('disappear');
            var fn = this._await_anim_finished(function () {
                if (self._hide_wait === fn) self._hide_wait = null;
                if (self.is_showing()) { done(); return; }
                self._reset_fail_cat_spines();
                self.node.setVisibleG(false);
                done();
            });
            this._hide_wait = fn;
        },
        /** :553-556 — reward_unlock_level 0: is_reward_required_at(lv) = lv >= 0 -> luôn phải xem quảng cáo. */
        _is_free_revive: function () {
            return !ab('reward_unlock_level', 'is_reward_required_at', true, int(GS('get_current_level', [], 1)));
        },
        /** :562-596 — miễn phí: phát ngay; không thì hỏi quảng cáo -> nối một lần ad_rewarded / ad_closed -> show_reward. */
        _on_revive_btn_pressed: function () {
            // Tracker.track_btn_click(REVIVE): bỏ
            if (this._is_free_revive()) {
                this.node.emit('revive_ad_started');
                this.node.emit('revive_requested');
                return;
            }
            var self = this, A = ADS(), pos = AD_POS_DAILY_GAME_FAIL;
            if (!A) { toast('AD_TOAST_NOT_READY', this); return; }
            var show_id = A.gen_show_id();
            A.is_reward_ready(AD_PID, pos, show_id, function (ready) {
                if (!ready) { toast('AD_TOAST_NOT_READY', self); return; }
                var on_rewarded = function (placement_id) {
                    if (placement_id !== AD_PID) return;
                    self.node.emit('revive_requested');
                };
                var on_closed = function (placement_id) {
                    if (placement_id !== AD_PID) return;
                };
                self._disconnect_self_reward_callbacks();
                A.once('ad_rewarded', on_rewarded);                 // CONNECT_ONE_SHOT
                A.once('ad_closed', on_closed);
                self._reward_cbs.push(['ad_rewarded', on_rewarded], ['ad_closed', on_closed]);
                self.node.emit('revive_ad_started');
                A.show_reward(AD_PID, pos, show_id);
            });
        },
        /** :600-608 */
        _disconnect_self_reward_callbacks: function () {
            var A = ADS(), cbs = this._reward_cbs;
            this._reward_cbs = [];
            if (!A) return;
            for (var i = 0; i < cbs.length; i++) A.off(cbs[i][0], cbs[i][1]);
        },
        /** :610-615 — trang chơi daily đang hiện: on_show lại ('restart') tự ẩn trang thua. */
        /** PANDOKU (anh 08/12 "sửa phím back"): Back cứng ở trang thua thử thách ngày = về sảnh Pandoku (gốc: không làm gì). */
        _on_back_request: function () {
            if (!this.is_showing()) return;
            on_restart_click();
            MDUI.hideAllExcept(['home']);
            MDUI.show('home', {});
        },
        _on_try_again_btn_pressed: function () {
            // Tracker.track_btn_click(RESTART): bỏ
            on_restart_click();
            MDUI.show('daily_game', { _tracker_status: GameStatus.RESTART });
        },
        get_scr_name: function () { return 'daily_game_fail_scr'; }               // :618-619 (Tracker.Scr.DAILY_GAME_FAIL)
    });
    MDLayout.script('scripts/module/daily/view/daily_fail_page.gd', DailyFailPage);

    return {
        DailyWinPage: DailyWinPage,
        DailyFailPage: DailyFailPage,
        APPEAR_DELAY: APPEAR_DELAY,
        AD_POS_DAILY_GAME_FAIL: AD_POS_DAILY_GAME_FAIL
    };
})();
