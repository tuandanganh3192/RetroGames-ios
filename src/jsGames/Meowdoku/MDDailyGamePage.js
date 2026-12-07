// FILE: src/jsGames/Meowdoku/MDDailyGamePage.js
/**
 * MDDailyGamePage — DailyGamePage gốc (scripts/module/daily/view/daily_game_page.gd, `class_name DailyGamePage extends
 * BaseGamePage`, scene daily_game_page, UI 'daily_game') + DailyStartToast (daily/view/daily_start_toast.gd, node
 * Root/DcStartToast). Kế thừa MDBaseGamePage.Page (MDBaseGamePage.js + MDBaseGamePage2.js) như MDGamePage: tên biến /
 * hàm giữ y GDScript; super.foo(a) = BP.foo.call(this, a).
 *
 * Chọn đề: MDSelect.dailyConfig() = :141-261 + :358-359 (pool theo màn hiện tại, ngày lệch từ 2026-04-21, ô ảo / biến
 * hình, kiểm đáp án, bảng màu theo daily_transform). Khoá Daily (màn < 21) nằm ở MDSelect.dailyEntryState /
 * MDHomeCells.DailyEntryState (Home / ô DC) — trang này không kiểm như gốc.
 * Params vào: {} (Home / ô DC), MDDcReplayFlow.enter_params() = {_tracker_status: 'replay'}, {_tracker_status: 'restart'}
 * (trang thua daily). Trang con: MDUI.show('daily_fail', {level_config, remaining_cats, cat_progress}) -> nghe
 * revive_requested / revive_ad_started; MDUI.show('daily_win', {level_config, board_view}) -> nghe replay_requested (signal
 * phát trên node trang con). level_config gửi trang thắng có thêm elapsed_sec, beat_percent, costume_unlock_pending,
 * costume_id, toast_was_shown, skip_appear_delay, final_score, max_combo.
 *
 * await -> callback cuối (done): on_show (phần sau 2 lần await process_frame + _eval_start_interstitial chạy sau),
 * _on_game_win (coroutine không ai chờ), _try_run_streak_flow_after_win(source, skip, done(bool)),
 * _run_costume_unlock_flow(done(bool)), _maybe_show_costume_tutorial(done), _wait_dc_toast_hidden_if_any(done),
 * _unlock_entry_buttons_after_toast. on_hide đồng bộ như gốc (super.on_hide() không chờ).
 * A/B control (MDAB): dc_level 0 (MDSelect), dc_costume 0, dc_start_toast 0, dc_beat_percent 0, daily_streak 1,
 * found_cat_animation 0, normal_top_ui 6 (thanh mèo hàng riêng, không dính bàn).
 * Bỏ: Tracker (track_*, ELO placeholder, log game_end), cheat (CheatBus, _cmd_*, debug_day_override), dye A/B,
 * bảng chiến lược (r1..r5: StrategyBtn ẩn ở bản phát hành :233-234), DcStartToastTextPool (dc_start_toast 0 không tới).
 * Sửa lỗi gốc: (1) coroutine on_show / _on_game_win của lượt cũ chạy tiếp sau on_show / on_hide mới (:321, :376, :444,
 * :878 -> mã lượt _md_show_token như MDGamePage); (2) _ready nối UniKitManager.ad_closed -> _on_ad_closed MỘT lần nhưng
 * base _disconnect_self_reward_callbacks (base_game_page.gd:7585-7593, gọi ở on_hide :6952 và trước mỗi quảng cáo thưởng
 * công cụ :1352) gỡ mọi kết nối ad_closed của trang -> đồng hồ chỉ còn bù thời gian quảng cáo qua focus_in; ở đây ghi đè
 * _disconnect_self_reward_callbacks: gỡ xong nối lại _on_ad_closed (bù 2 lần vô hại: _ad_show_unix về 0 sau lần đầu).
 * Thích nghi engine: VBoxContainer của MDLayout không phát sort_children -> _md_hook_sort_children bọc layoutTree của
 * node (xếp xong -> emit + áp lại offset ngay lượt đó); get_viewport().size_changed không nối (khung nhìn cố định).
 * Thứ tự nạp: ... MDFx, MDFx2, MDBaseGamePage, MDBaseGamePage2, MDDailyGamePage (MDSelect / MDState / MDTracker /
 * MDStreak / MDFlows / MDAds / MDHaptic thiếu thì bỏ qua có log).
 */
var MDDailyGamePage = (function () {
    var B = MDBaseGamePage, BP = B.Page.prototype;
    var CellState = B.CellState;
    var GameType = B.GameType || { NORMAL: 'normal', DAILY: 'daily' };
    var GameStatus = B.GameStatus || { NEW: 'new', CONTINUE: 'continue', RESTART: 'restart', REPLAY: 'replay' };
    var ToolKind = B.ToolKind || { LOCATE: 'locate', HINT: 'hint', MOUSE: 'mouse', DRAFT: 'draft' };

    // ------------------------------------------------------------------ hằng gốc
    var AdPos = { NORMAL_START: 'normal_start', NORMAL_RESTART: 'normal_restart', NORMAL_CONTINUE: 'normal_continue',
        DC_RESTART: 'dc_restart', PROPS_DAILY_HINT: 'props_daily_hint', PROPS_DAILY_LOCATE: 'props_daily_locate',
        PROPS_DAILY_MOUSE: 'props_daily_mouse', PROPS_DAILY_DRAFT: 'props_daily_draft' };              // tracker.gd:272-298
    var DEFAULT_COSTUME_ID = 1;                                                    // CostumeCatalog (costume_catalog.gd:26)
    var DAILY_WIN_APPEAR_DELAY = 0.8;                                              // DailyWinPage.APPEAR_DELAY (daily_win_page.gd:48)
    var STREAK_PARAM_STATE = 'state', STREAK_LIT = 1, STREAK_SETTLE = 2;           // streak_page.gd:26-29, :83-88
    var DC_TOAST_MIN_LEVEL = 11;                                                   // :653
    var TIMER_FS_LONG = 34, TIMER_FS_SHORT = 50;                                   // :517, :522
    var FS_KEY = 'theme_override_font_sizes/font_size';
    var SCR_NAME = 'daily_game_scr';                                               // Tracker.Scr.DAILY_GAME (tracker.gd:56)
    var VBOX = 'Root/VBoxContainer';
    // :1346-1349 — mép dưới dải trên của thanh mèo
    var BAND_CANDIDATES = ['Root/VBoxContainer/CatHeartRow/HeartBg', 'Root/VBoxContainer/CatHeartRow/TimeContainer'];
    // :1431-1434 — offset khi có thanh mèo (tính như neo 0,5)
    var HEART_ROW_PAIRS = [['Root/VBoxContainer/CatHeartRow/HeartBg', -285.0, -25.0],
        ['Root/VBoxContainer/CatHeartRow/TimeContainer', 25.0, 285.0]];
    // :1486-1492 — chiều cao tối thiểu khi màn hình thấp (thứ tự khoá của Dictionary gốc)
    var _SHORT_SCREEN_MIN_H = [['RuleBarAdaptHolder', 6.0], ['BoardAdaptHolder', 6.0], ['FunctionAdaptHolder', 0.0],
        ['FunctionArea', 4.0], ['AdAdaptHolder', 6.0]];

    // ------------------------------------------------------------------ tiêm cho test
    var _nowMs = function () { return Date.now(); };                    // Time.get_unix_time_from_system / ngày địa phương
    var _ticks = function () { return Date.now(); };                    // Time.get_ticks_msec
    function _unix() { return _nowMs() / 1000.0; }

    // ------------------------------------------------------------------ tiện ích
    var HAS = Object.prototype.hasOwnProperty;
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && HAS.call(o, k); }
    function dget(d, k, dv) { return has(d, k) && d[k] !== undefined ? d[k] : dv; }
    function dup(d) { var o = {}; if (d) for (var k in d) if (HAS.call(d, k)) o[k] = d[k]; return o; }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function clampi(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function pad2(n) { n = int(n); return n < 10 && n >= 0 ? '0' + n : String(n); }
    /** is_equal_approx (CMP_EPSILON 1e-5 theo độ lớn). */
    function isEqualApprox(a, b) {
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }

    // ---- node MDLayout
    function real(n) { return n && n.lazy ? n.need() : n; }
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function so(x) { return B.so(x); }
    /** visible của chính node (chỗ giữ lười: giá trị trong P). */
    function vis(n) {
        if (!n) return false;
        if (n.lazy) return n.real ? !!n.real.gvis : n.P.visible !== false;
        return !!n.gvis;
    }
    /** Gọi hàm script của node (dựng chỗ giữ nếu cần); thiếu -> log một lần, trả dv. */
    function sc(n, m, args, dv) {
        var o = n ? so(n) : null;
        if (!o || typeof o[m] !== 'function') {
            logOnce('MDDailyGamePage: thieu ' + (n ? n.gName : 'null') + '.' + m);
            return dv;
        }
        return o[m].apply(o, args || []);
    }
    /** Như sc nhưng chỉ khi node đã dựng (chưa dựng = chưa từng hiện: gốc cũng không làm gì). */
    function scLive(n, m, args, dv) {
        var l = live(n);
        if (!l || l._gdead || !l.sobj || typeof l.sobj[m] !== 'function') return dv;
        return l.sobj[m].apply(l.sobj, args || []);
    }
    function setMouseFilter(n, f) { if (n) n.setProp('mouse_filter', f); }
    /** CanvasLayer.layer = v (MDLayout chỉ đọc P.layer lúc dựng — như MDGamePage). */
    function setLayer(n, v) {
        if (!n) return;
        if (n.lazy && !n.real) { n.P.layer = v; return; }
        n = live(n);
        n.P.layer = v;
        n.layer = v;
        n.applyZ();
    }
    /** is_connected cho fn hoặc bản bọc CONNECT_ONE_SHOT của fn. */
    function isConn(n, sig, fn) {
        if (!n) return false;
        var list, i;
        if (n.lazy && !n.real) {
            for (i = 0; i < n.hs.length; i++) if (n.hs[i][0] === sig && (n.hs[i][1] === fn || n.hs[i][1]._mdOrig === fn)) return true;
            return false;
        }
        n = live(n);
        list = n.handlers ? n.handlers[sig] : null;
        if (!list) return false;
        for (i = 0; i < list.length; i++) if (list[i] === fn || list[i]._mdOrig === fn) return true;
        return false;
    }
    function disconnect(n, sig, fn) {
        if (!n) return;
        var i;
        if (n.lazy && !n.real) {
            for (i = n.hs.length - 1; i >= 0; i--) if (n.hs[i][0] === sig && (n.hs[i][1] === fn || n.hs[i][1]._mdOrig === fn)) n.hs.splice(i, 1);
            return;
        }
        n = live(n);
        var list = n.handlers ? n.handlers[sig] : null;
        if (!list) return;
        var rm = [];
        for (i = 0; i < list.length; i++) if (list[i] === fn || list[i]._mdOrig === fn) rm.push(list[i]);
        for (i = 0; i < rm.length; i++) n.off(sig, rm[i]);
    }
    /** connect(fn, CONNECT_ONE_SHOT). */
    function connectOnce(n, sig, fn) {
        n = real(n);
        var w = function () { n.off(sig, w); return fn.apply(null, arguments); };
        w._mdOrig = fn;
        n.on(sig, w);
        return w;
    }
    function anim(n) { n = real(n); return n ? n.anim() : null; }
    /** Control.size (như MDBaseGamePage2.sizeOf). */
    function sizeOf(n) { n = real(n); if (!n) return [0, 0]; var s = n.getProp('size'); return s && s.length === 2 ? s : [n.gw, n.gh]; }
    function minY(n) { var v = n.getProp('custom_minimum_size'); return v && v.length === 2 ? +v[1] : 0.0; }
    /** custom_minimum_size.y = y (ghi cả vector). */
    function setMinY(n, y) {
        var cur = n.getProp('custom_minimum_size');
        cur = cur && cur.length === 2 ? cur : [0, 0];
        if (cur[1] === y) return;
        n.setProp('custom_minimum_size', [cur[0], y]);
    }
    /** set_meta / get_meta của Godot: dùng chung kho n._gdMeta với MDBaseGamePage2 (metaOf). */
    function metaOf(n) { n = real(n); return n ? (n._gdMeta || (n._gdMeta = {})) : {}; }

    // ---- toạ độ canvas Godot (px, y xuống)
    function toCanvas(w) { var s = MDLayout.stageScale(); return [w.x / s, MDLayout.view()[1] - w.y / s]; }
    /** get_global_rect() -> [x, y, w, h] trên canvas (tính cả scale của cây). */
    function grect(n) {
        n = real(n);
        if (!n) return [0, 0, 0, 0];
        var h = n.isControl && !n.isLayer ? n.gh : 0, w = n.isControl && !n.isLayer ? n.gw : 0;
        var a = toCanvas(n.convertToWorldSpace(cc.p(0, h))), b = toCanvas(n.convertToWorldSpace(cc.p(w, 0)));
        return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])];
    }

    // ---- module ngoài (gọi lúc chạy)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    function mod(name) {
        switch (name) {
            case 'MDState': return typeof MDState !== 'undefined' ? MDState : null;
            case 'MDSelect': return typeof MDSelect !== 'undefined' ? MDSelect : null;
            case 'MDStreak': return typeof MDStreak !== 'undefined' ? MDStreak : null;
            case 'MDTracker': return typeof MDTracker !== 'undefined' ? MDTracker : null;
            case 'MDDcReplayFlow': return typeof MDDcReplayFlow !== 'undefined' ? MDDcReplayFlow : null;
        }
        return null;
    }
    /** Gọi module.m(...); thiếu module / hàm -> log một lần, trả dv. */
    function mcall(name, m, args, dv) {
        var g = mod(name);
        if (!g || typeof g[m] !== 'function') { logOnce('MDDailyGamePage: thieu ' + name + '.' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function GS(m, args, dv) { return mcall('MDState', m, args, dv); }              // GameState
    function SEL(m, args, dv) { return mcall('MDSelect', m, args, dv); }
    function STREAK(m, args, dv) { return mcall('MDStreak', m, args, dv); }        // StreakManager
    function TRK(m, args, dv) { return mcall('MDTracker', m, args, dv); }          // Tracker (thống kê ván / mã ván)
    /** LevelOps.<m> (game/level_ops.gd) = MDState.LevelOps. */
    function LOPS(m, args) {
        var S = mod('MDState'), L = S ? S.LevelOps : null;
        if (!L || typeof L[m] !== 'function') { logOnce('MDDailyGamePage: thieu MDState.LevelOps.' + m); return; }
        L[m].apply(L, args || []);
    }
    function ADS() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function sndStop(kind) { if (typeof MDSound !== 'undefined' && MDSound.stop) MDSound.stop(kind); }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    /** VibrateManager.play_at(Pos.X) (bảng mức + cờ vibrate_add trong MDHaptic). */
    function vibrateAt(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }

    // ================================================================== DailyStartToast (daily_start_toast.gd)
    /**
     * extends BaseGameToast (MDFx.BaseGameToast): animation "Beginning", nhãn CardDc/PanelContainer/VBoxContainer/Label.
     * Phương thức base chép vào prototype ở lần dựng đầu (nạp trước / sau MDFx đều được).
     */
    var APPEAR_ANIM = 'Beginning';                                                 // :22
    function DailyStartToast(node) {
        var TB = DailyStartToast._ensureBase();
        if (TB) TB.call(this, node);
        else this.node = node;
    }
    DailyStartToast.prototype = {
        constructor: DailyStartToast,
        _appear_anim: function () { return APPEAR_ANIM; },                         // :25-26
        // _dlg_name (:29-30): Tracker bỏ
        _select_variant_card: function () {                                        // :34-35
            this._label = this._card ? this._card.find('CardDc/PanelContainer/VBoxContainer/Label') : null;
        },
        _label_subpaths: function () { return {}; }                                // :39-40
    };
    DailyStartToast._ensureBase = function () {
        var TB = typeof MDFx !== 'undefined' && MDFx.BaseGameToast ? MDFx.BaseGameToast : null;
        if (!TB) {
            logOnce('MDDailyGamePage: thieu MDFx.BaseGameToast (DailyStartToast)');
            var P0 = DailyStartToast.prototype;
            if (!P0.hide_toast) {
                P0.hide_toast = function () { if (this.node && this.node.gvis) this.node.setVisibleG(false); };
                P0.show_toast = function () {};
            }
            return null;
        }
        if (!DailyStartToast._baseDone) {
            DailyStartToast._baseDone = true;
            var P = DailyStartToast.prototype, BPt = TB.prototype;
            for (var k in BPt) if (HAS.call(BPt, k) && !HAS.call(P, k)) P[k] = BPt[k];
        }
        return TB;
    };
    MDLayout.script('scripts/module/daily/view/daily_start_toast.gd', DailyStartToast);

    // ================================================================== DailyGamePage
    var Page = B.Page.extend({
        _init: function () {
            // :18-46 (biến @onready gán trong _ready)
            this._date_label = null;
            this._level_display_value = null;
            this._timer_label = null;
            this._start_unix = 0.0;
            this._start_date = '';
            this._ad_show_unix = 0.0;
            this._back_setting_header = null;
            this._entry_btn_lock_seq = 0;
            this._in_game_costume_id = DEFAULT_COSTUME_ID;
            this._dc_toast = null;
            this._short_screen_applied = false;                                    // :1496
            // port: mã lượt on_show (phần chờ khung của lượt cũ tự bỏ) + bảng màu MDSelect đã tính
            this._md_show_token = 0;
            this._md_color_map = null;
        },
        _game_type: function () { return GameType.DAILY; },                        // :49-50

        // ------------------------------------------------------------------ _ready (:52-77)
        _ready: function () {
            BP._ready.call(this);
            var n = this.node, H = 'Root/VBoxContainer/Header/';
            this._date_label = n.find(H + 'DateLabel');
            this._level_display_value = n.find(H + 'LevelDisplay/Value');
            this._timer_label = n.find('Root/VBoxContainer/CatHeartRow/TimeContainer/HBoxContainer/TimerCtrl/TimerLabel');
            this._back_setting_header = n.find('Root/VBoxContainer/Header');
            this._dc_toast = n.find('Root/DcStartToast');
            sc(this._life_bar, 'refresh', [this._lives]);
            this._hint_overlay.on('hint_detail_requested', this._mdBind('_on_chain_detail_requested'));
            setLayer(this._hint_overlay, 10);
            this._build_strategy_overlay();
            var A = ADS();
            if (A) {
                A.on('ad_closed', this._mdBind('_on_ad_closed'));
                A.on('ad_shown', this._mdBind('_on_ad_shown_for_timer'));
            }
            this.claim_button_sound(n.find(H + 'SettingsBtn'));
            // get_viewport().size_changed -> _refresh_short_screen_compaction (:69): khung nhìn cố định -> không nối
            this._md_hook_sort_children();
            var vb = real(n.find(VBOX));
            if (vb) {
                vb.on('sort_children', this._mdBind('_center_cat_progress_vertically'));      // :76
                vb.on('sort_children', this._mdBind('_relayout_cat_heart_row_for_progress'));  // :77
            }
            // port: dịch vụ rung cho BoardView (board_view.gd gọi VibrateManager trực tiếp) — như MDGamePage
            var bvo = so(this._board_view);
            if (bvo) {
                bvo.host = {
                    play_vibrate: function (level) {
                        if (typeof MDHaptic !== 'undefined' && MDHaptic.play_vibrate) MDHaptic.play_vibrate(level);
                    },
                    play_at: function (pos) { vibrateAt(pos); }
                };
            }
        },
        /**
         * Yêu cầu engine: Container của MDLayout không phát sort_children. Bọc layoutTree của VBoxContainer: lượt có xếp
         * con (_sortQ) -> phát 'sort_children' rồi bố cục lại cây con ngay lượt đó (setter offset của Godot cập nhật rect
         * tức thì; MDLayout chỉ đánh dấu bẩn).
         */
        _md_hook_sort_children: function () {
            var vb = real(this.node.find(VBOX));
            if (!vb || vb._mdSortHook) return;
            vb._mdSortHook = true;
            var base = vb.layoutTree;
            vb.layoutTree = function () {
                var sorting = !!(this.isContainer && this.gType !== 'Container' && this._sortQ);
                base.call(this);
                if (!sorting) return;
                this.emit('sort_children');
                base.call(this);
            };
        },
        /** NOTIFICATION_PREDELETE của BoardView (MDLayout.free không gọi hook): trả spine trong pool trước khi huỷ trang. */
        on_destroy: function () {
            scLive(this._board_view, '_on_free');
        },

        // ------------------------------------------------------------------ on_show (:81-458)
        on_show: function (params) {
            params = dup(params || {});                                            // params.duplicate() (:92)
            this._md_show_token += 1;
            var token = this._md_show_token, self = this;
            // SỬA LỖI GỐC: daily_game_page.gd chỉ bật cờ này ở khung 1, SAU await process_frame (:321). Khung chờ đó
            // nút công cụ chạm được mà bàn chưa dựng -> Hint đọc bàn rỗng, "board[r] is undefined" (như MDGamePage).
            this._entry_anim_playing = true;
            this._reset_game_barrages();
            TRK('set_active_game_type', [GameType.DAILY]);                         // :86
            // ABTestManager.dye_at_game_start (:90) / dye_at_game_start_dc (:156): nhuộm nhóm A/B — MDAB đóng băng, bỏ
            BP.on_show.call(this, params);
            this._board_view.setProp('visible', false);
            var d = new Date(_nowMs());                                            // Time.get_date_dict_from_system (:97)
            this._start_date = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
            var explicit_status = String(dget(params, '_tracker_status', ''));     // :109-121
            if (explicit_status === GameStatus.RESTART) {
                this._stat_status = GameStatus.RESTART;
            } else if (explicit_status === GameStatus.REPLAY) {
                this._stat_status = GameStatus.REPLAY;
                TRK('new_game_id', [GameType.DAILY]);
            } else if (String(GS('get_daily_started_date', [], '')) === this._start_date) {
                this._stat_status = GameStatus.CONTINUE;
            } else {
                this._stat_status = GameStatus.NEW;
                GS('set_daily_started_date', [this._start_date]);
                TRK('new_game_id', [GameType.DAILY]);
            }
            this._stat_start_ms = _ticks();
            this._se_last_step = int(TRK('get_stat', ['step_used'], 0) || 0);       // :132
            // CheatBus.command_issued (:134-135): cheat — bỏ
            // :141-261 — pool / ô ảo / biến hình / kiểm đáp án / level_config: MDSelect.dailyConfig (dc_level 0)
            var res = SEL('dailyConfig', [], null);
            if (!res) {
                log('[DailyGamePage] khong co de (current_lv=' + int(GS('get_current_level', [], 0)) + ')');   // :184-186
                return;
            }
            // _strategy_steps = r1..r5 (:227-231): MDLevels không giữ — bảng chiến lược chỉ có ở bản debug
            this._strategy_steps = [0, 0, 0, 0, 0];
            if (this._strategy_btn != null) this._strategy_btn.setProp('visible', false);   // not OS.has_feature("rel") (:233-234)
            this._level_config = res.config;                                       // :245-260
            this._puzzle = res.puzzle;                                             // :261
            this._md_color_map = res.color_map;                                    // :358-359 (MDSelect đã tính)
            var month = clampi(d.getMonth() + 1, 1, 12);                           // :264-270
            this._date_label.setText(tr('MONTH_ABBR_' + month) + ' ' + d.getDate());
            this._level_display_value.setText(pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()));
            this._date_label.setProp('visible', false);
            this._lives = 3;                                                       // :273
            this._mistake_count = 0;
            this._is_complete = false;
            this._wrong_guess_pending = false;
            this._hint_data = {};
            this._last_placed_count = -1;
            this._like_hand_state = {                                              // :285-298
                in_game_sec: 0.0, last_cat_sec: 0.0, triggered_count: 0, clock_paused: false, has_seen_first_cat: false,
                cat_place_times: {}, missed_cross_triggered_cats: {}, latest_cat_key: '', manually_x_marked_cells: {},
                pending_x_marks_this_gesture: [], hint_marked_x_cells: {}
            };
            this._continue_play_sec = 0.0;                                         // :301-302
            this._continue_clock_started = false;
            this._ad_show_unix = 0.0;                                              // :310-319
            this._start_unix = _unix();
            this._timer_label.setText('00:00');
            this._start_gameplay_timing(true);
            MDUI.hide('daily_fail');
            MDUI.hide('daily_win');
            this._hint_overlay.setProp('visible', false);
            sc(this._life_bar, 'refresh', [this._lives]);
            this._sync_tools_from_state();
            MDUI.after(0, function () {                                            // await process_frame (:321)
                if (token !== self._md_show_token) return;
                self._md_on_show_frame(params, token);
            });
        },
        /** :324-375 — khung 1: dựng bàn, Appear + tiếng vào bàn, khoá nút đầu trang, nối intro, queue_sort. */
        _md_on_show_frame: function (params, token) {
            var self = this, bvo = so(this._board_view);
            this._relayout_board();
            this._entry_anim_playing = true;
            this._lock_entry_buttons();
            setMouseFilter(this._board_view, 2);                                   // MOUSE_FILTER_IGNORE
            var board_intro = this._board_intro_node(), fa = this._mdBind('_on_appear_animation_finished');
            var ap = anim(this._anim_player);
            if (ap.isPlaying()) {
                ap.stop();
                if (board_intro != null && isConn(board_intro, 'animation_finished', fa)) disconnect(board_intro, 'animation_finished', fa);
            }
            ap.play('Appear');
            snd('BOARD_ENTER');
            if (board_intro != null && !isConn(board_intro, 'animation_finished', fa)) connectOnce(board_intro, 'animation_finished', fa);
            // AB dc_costume: chỉ nhánh control (0) — has_costume() false -> trang phục mặc định (:353-356)
            this._in_game_costume_id = DEFAULT_COSTUME_ID;
            bvo.set_cat_costume(this._in_game_costume_id);
            var sz = int(this._level_config.size);
            if (board_intro != null) sc(board_intro, 'set_auto_trigger', [false]);
            bvo.setup(sz, this._puzzle.regions, this._md_color_map, [], true);
            bvo.set_solution(this._puzzle_sol_1d());
            this._apply_cat_found_grid_dim();
            if (board_intro != null) sc(board_intro, 'set_auto_trigger', [true]);
            if (board_intro != null) sc(board_intro, 'set_process', [false]);
            var vb = live(this.node.find(VBOX));
            if (vb) MDLayout.queueSort(vb);                                          // queue_sort()
            MDUI.after(0, function () {                                            // await process_frame (:376)
                if (token !== self._md_show_token) return;
                self._md_on_show_frame2(params, token);
            });
        },
        /** :377-458 — khung 2: intro lưới, bàn hiện, combo, gợi ý chờ, (trang phục) -> interstitial đầu màn -> banner. */
        _md_on_show_frame2: function (params, token) {
            var self = this, bvo = so(this._board_view);
            var board_intro = this._board_intro_node();
            if (board_intro != null) {
                this._apply_grid_ui_entry_anim(board_intro);
                sc(board_intro, 'play');
            }
            bvo.on_board_entry_started(this._grid_intro_sync_total(board_intro));
            this._board_view.setProp('visible', true);
            if (board_intro == null) {
                // Root thiếu script intro (MDAnimTool chưa nạp): gốc không bao giờ mở nút — xong ở khung sau (có log)
                logOnce('MDDailyGamePage: Root khong co script intro (MDAnimTool) -> xong hoat canh vao man ngay');
                MDUI.after(0, function () { if (token === self._md_show_token) self._on_appear_animation_finished(); });
            }
            this._update_remaining(true);
            if (this._combo_feedback_view == null) this._combo_feedback_view = this.node.find('Root/VBoxContainer/ComboFeedback');
            if (this._combo_feedback_view != null) sc(this._combo_feedback_view, 'reset', [this._score_model.score]);
            this._connect_combo_signal();
            this._reset_idle_hint();
            this._idle_hint_round_count = 0;
            // Tracker.track_game_start (:404-417): bỏ
            this._maybe_show_costume_tutorial(function () {
                if (token !== self._md_show_token) return;
                var ad_pos = AdPos.NORMAL_START;                                   // :430-436
                if (self._stat_status === GameStatus.RESTART) ad_pos = AdPos.NORMAL_RESTART;
                else if (self._stat_status === GameStatus.CONTINUE) ad_pos = AdPos.NORMAL_CONTINUE;
                else if (self._stat_status === GameStatus.REPLAY) ad_pos = AdPos.DC_RESTART;
                self._eval_start_interstitial(params, ad_pos, false, function (inter_elig) {   // :444
                    if (token !== self._md_show_token) return;
                    var slot_occupied = false;                                     // :447-455
                    if (dget(inter_elig, 'replace_with_subscription', false)) {
                        slot_occupied = !!self._show_subscription_instead_of_interstitial(ad_pos, inter_elig);
                        if (!slot_occupied) inter_elig = self.elig_without_replace_flag(inter_elig);
                    }
                    if (!slot_occupied) slot_occupied = !!self._try_show_start_interstitial(ad_pos, inter_elig);
                    if (slot_occupied) self._mark_fullscreen_ad_slot_shown();
                    self._show_banner_if_eligible('daily');                        // :458
                });
            });
        },
        /** $Root as BoardContainerCell_01 (null nếu script không phải BoardContainerCell_01). */
        _board_intro_node: function () {
            var root = this.node.find('Root');
            var o = root ? so(root) : null;
            return o && typeof o.set_auto_trigger === 'function' && typeof o.play === 'function' ? root : null;
        },
        /**
         * Sửa lỗi gốc (2): base_game_page.gd:7585-7593 gỡ MỌI kết nối ad_rewarded / ad_closed của trang (on_hide :6952 và
         * trước mỗi quảng cáo thưởng công cụ :1352) — kể cả _on_ad_closed nối một lần ở _ready (:60) -> bù giờ quảng cáo
         * chỉ còn đi qua focus_in. Gỡ xong nối lại (_on_ad_closed tự bỏ qua khi trang không hiện).
         */
        _disconnect_self_reward_callbacks: function () {
            BP._disconnect_self_reward_callbacks.call(this);
            this._md_reconnect_ad_closed();
        },
        _md_reconnect_ad_closed: function () {
            var A = ADS(), f = this._mdBind('_on_ad_closed');
            if (A && typeof A.has === 'function' && !A.has('ad_closed', f)) A.on('ad_closed', f);
        },

        // ------------------------------------------------------------------ on_hide (:468-479)
        /** Đồng bộ như gốc: super.on_hide() không await (phần 2 tự dọn sau 2 khung). */
        on_hide: function () {
            this._md_show_token += 1;                                              // lượt on_show / thắng đang chờ dừng lại
            BP.on_hide.call(this);
            this._ad_show_unix = 0.0;
            if (this._dc_toast != null) scLive(this._dc_toast, 'hide_toast');      // chưa dựng = chưa từng hiện
            var board_intro = this._board_intro_node(), fa = this._mdBind('_on_appear_animation_finished');
            if (board_intro != null && isConn(board_intro, 'animation_finished', fa)) disconnect(board_intro, 'animation_finished', fa);
        },

        // ------------------------------------------------------------------ đồng hồ (:499-532)
        _get_elapsed_sec: function () { return Math.max(0, int(_unix() - this._start_unix)); },
        _on_clock_timer_timeout: function () { this._refresh_timer_label(); },
        _refresh_timer_label: function () { this._apply_elapsed_to_label(this._get_elapsed_sec()); },
        /** :511-522 — từ 1 giờ: hh:mm:ss cỡ 34, còn lại mm:ss cỡ 50. */
        _apply_elapsed_to_label: function (sec) {
            sec = int(sec);
            if (sec >= 3600) {
                this._timer_label.setText(pad2(int(sec / 3600)) + ':' + pad2(int((sec % 3600) / 60)) + ':' + pad2(sec % 60));
                this._timer_label.setProp(FS_KEY, TIMER_FS_LONG);
            } else {
                this._timer_label.setText(pad2(int(sec / 60)) + ':' + pad2(sec % 60));
                this._timer_label.setProp(FS_KEY, TIMER_FS_SHORT);
            }
        },
        _on_application_focus_out: function () { BP._on_application_focus_out.call(this); },   // :524-526
        _on_application_focus_in: function () {                                    // :528-532
            BP._on_application_focus_in.call(this);
            this._compensate_ad_time();
            this._refresh_timer_label();
        },

        // ------------------------------------------------------------------ bù thời gian quảng cáo (:543-595)
        _on_ad_shown_for_timer: function (placement_id) {
            if (!this.is_showing()) return;
            if (placement_id === 'reward') this._ad_show_unix = _unix();
        },
        /** :554-557 — quảng cáo toàn màn đầu màn: đồng hồ tính lại từ lúc quảng cáo hiện. */
        _mark_fullscreen_ad_slot_shown: function () {
            this._ad_show_unix = _unix();
            this._start_unix = this._ad_show_unix;
            this._timer_label.setText('00:00');
        },
        /** :564-571 */
        _on_interstitial_subscription_closed: function (ad_position, elig, should_play_interstitial) {
            var shown = BP._on_interstitial_subscription_closed.call(this, ad_position, elig, should_play_interstitial);
            if (!shown) {
                this._compensate_ad_time();
                this._refresh_timer_label();
            }
            return shown;
        },
        /** :579-586 */
        _compensate_ad_time: function () {
            if (this._ad_show_unix <= 0.0) return;
            var now_unix = _unix(), ad_duration = now_unix - this._ad_show_unix;
            log('[DailyGame] ad compensated ' + ad_duration.toFixed(1) + 's');
            this._start_unix = Math.min(this._start_unix + ad_duration, now_unix);
            this._ad_show_unix = 0.0;
        },
        _on_ad_closed: function (_placement_id) {                                  // :591-595
            if (!this.is_showing()) return;
            this._compensate_ad_time();
            this._refresh_timer_label();
        },

        // ------------------------------------------------------------------ nút đầu trang / mở khoá vào màn (:599-692)
        /** :599-611 — BackBtn.pressed (.tscn). */
        _on_gear_btn_pressed: function () {
            if (this._is_complete) return;
            this._reset_game_barrages();
            // Tracker.track_btn_click(BACK): bỏ
            this._clock_timer.stop();
            this._exit_draft_mode_and_clear();
            this._clear_draft_rollback_state();
            MDUI.hideAllExcept(['home']);
            MDUI.show('home');
        },
        /** :613-631 — intro bàn xong: mở bàn (base) + rung, toast DC (nếu có) rồi mở nút. */
        _on_appear_animation_finished: function () {
            BP._on_appear_animation_finished.call(this);
            vibrateAt('BOARD_INTRO');
            var lock_seq = this._entry_btn_lock_seq;
            if (this._try_show_dc_start_toast()) this._unlock_entry_buttons_after_toast(lock_seq);
            else this._unlock_entry_buttons();
        },
        /** :646-661 */
        _try_show_dc_start_toast: function () {
            // AB dc_start_toast: chỉ nhánh control (0) — is_enabled() false -> không toast
            if (!ab('dc_start_toast', 'is_enabled', false)) return false;
            if (int(GS('get_current_level', [], 1)) < DC_TOAST_MIN_LEVEL) return false;
            logOnce('MDDailyGamePage: dc_start_toast != 0 (DcStartToastTextPool) chua port');
            return false;
        },
        /** :667-671 — await: toast DC đang hiện thì chờ visibility_changed tới khi ẩn. */
        _wait_dc_toast_hidden_if_any: function (done) {
            var t = live(this._dc_toast);
            if (!t || !t.gvis) { done(); return; }
            var check = function () {
                if (!t._gdead && t.gvis) return;
                t.off('visibility_changed', check);
                done();
            };
            t.on('visibility_changed', check);
        },
        /** :676-680 */
        _unlock_entry_buttons_after_toast: function (seq) {
            var self = this;
            this._wait_dc_toast_hidden_if_any(function () {
                if (seq !== self._entry_btn_lock_seq) return;
                self._unlock_entry_buttons();
            });
        },
        /** :685-687 — khác game_page: không khoá nút công cụ. */
        _lock_entry_buttons: function () {
            this._entry_btn_lock_seq += 1;
            sc(this._back_setting_header, 'lock_buttons');
        },
        _unlock_entry_buttons: function () { sc(this._back_setting_header, 'unlock_buttons'); },   // :691-692

        // ------------------------------------------------------------------ chơi lại / luật / quảng cáo công cụ (:695-728)
        /** :695-706 — nút Restart của Settings (on_restart). */
        _on_restart_requested: function () {
            this._reset_game_barrages();
            this._score_model.reset_all();
            this._se_count = 0;
            this._destroy_banner();
            LOPS('confirm_level_failed_daily', [this._build_game_end_params('quit')]);
            LOPS('on_restart_click');
            this.on_show({ _tracker_status: GameStatus.RESTART });
        },
        _on_rule_violated: function (rule, additive) { this._play_rule_highlight(rule, !!additive); },   // :714-716
        /** :721-728 */
        _reward_pos_for: function (kind) {
            if (kind === ToolKind.LOCATE) return AdPos.PROPS_DAILY_LOCATE;
            if (kind === ToolKind.MOUSE) return AdPos.PROPS_DAILY_MOUSE;
            if (kind === ToolKind.DRAFT) return AdPos.PROPS_DAILY_DRAFT;
            return AdPos.PROPS_DAILY_HINT;
        },

        // ------------------------------------------------------------------ thua / hồi sinh (:730-808)
        /** :730-769 */
        _on_game_fail: function () {
            if (!this._is_complete) GS('on_game_finished');
            this._is_complete = true;
            this._reset_game_barrage_session_state();
            this._exit_draft_mode_and_clear();
            this._clock_timer.stop();
            this.pause_like_hand_clock();
            this._stop_idle_tool_hint();
            this._destroy_banner();
            TRK('inc_stat', ['gamedie_count']);
            // ABTestManager.dye_at_game_fail_end / Tracker.track_game_end (:750-752): bỏ (giữ phần inc_game_total_stat)
            this._build_game_end_params('fail');
            vibrateAt('DAILY_FAIL');
            var sz = int(dget(this._level_config, 'size', 12)), placed = 0, bvo = so(this._board_view), r, c;
            for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) if (bvo.get_cell_state(r, c) === CellState.CAT) placed += 1;
            var remaining_cats = sz - placed;
            var fail = MDUI.show('daily_fail', { level_config: this._level_config, remaining_cats: remaining_cats,
                cat_progress: this.build_cat_progress_snapshot() });
            if (!fail || !fail.node) return;
            var fr = this._mdBind('_on_revive_requested'), fs = this._mdBind('_on_revive_ad_started');
            if (!isConn(fail.node, 'revive_requested', fr)) fail.node.on('revive_requested', fr);
            if (!isConn(fail.node, 'revive_ad_started', fs)) fail.node.on('revive_ad_started', fs);
        },
        _on_revive_ad_started: function () { so(this._board_view).revive_all_cat_to_idle(); },   // :774-775
        /** :777-808 */
        _on_revive_requested: function () {
            MDUI.hide('daily_fail');
            var bvo = so(this._board_view);
            bvo.set_touch_enabled(true);
            this._is_complete = false;
            GS('inc_game_total_stat', [GameType.DAILY, 'revive_count']);
            GS('inc_game_total_stat', [GameType.DAILY, 'rv_count']);
            this._lives = this._life_cap;
            sc(this._life_bar, 'refresh', [this._lives]);
            sc(this._life_bar, 'revive_all');
            this._clock_timer.start();
            this._like_hand_state.last_cat_sec = this._like_hand_state.in_game_sec;
            this.resume_like_hand_clock();
            bvo.revive_all_cat_to_idle();
            this._rollback_draft_lethal_cells();
            this._show_banner_if_eligible('daily');
            this._restart_game_barrages_after_continue();
        },
        _is_no_mistake_level: function () { return this._mistake_count === 0; },   // :816-817

        // ------------------------------------------------------------------ thắng (:819-948)
        /**
         * Coroutine (không ai chờ): chốt daily (MDState.mark_daily_completed — đường chuột chốt sớm như gốc) -> auto X / SE
         * -> streak settle_win('challenge') -> toast thắng -> luồng streak (daily_streak 1: không đảo) -> trang 'daily_win'.
         */
        _on_game_win: function () {
            this._reset_game_barrage_session_state();
            var lc = this._level_config;
            if (this._is_complete) log('[COMPLETE-REENTRY] daily _on_game_win level=' + int(dget(lc, 'level', -1)));
            if (!this._is_complete) {
                GS('on_game_finished');
                this._accumulate_today_win_stats();
            }
            this._is_complete = true;
            this._exit_draft_mode_and_clear();
            this._clock_timer.stop();
            this._stop_idle_tool_hint();
            this._destroy_banner();
            var elapsed_sec = this._get_elapsed_sec();                             // :838-839
            this._apply_elapsed_to_label(elapsed_sec);
            var won_with_full_lives = this._lives >= 3;
            var rank = int(dget(lc, 'rank', 4));
            lc.elapsed_sec = elapsed_sec;
            // AB dc_beat_percent: chỉ nhánh control (0) — is_anchor_curve() false (DailyStats.beat_percent = MDSelect.beatPercent)
            var sz = int(dget(lc, 'size', 12));
            var raw_percent = num(SEL('beatPercent', [elapsed_sec, rank, sz], 50.0), 50.0);
            this.pause_like_hand_clock();
            lc.beat_percent = raw_percent;
            // Tracker.track_game_end (:860): bỏ — _build_game_end_params giữ (inc_game_total_stat)
            this._build_game_end_params('win');
            var mouse_daily_persisted_early = false;
            if (this._mouse_completion_pending) {                                  // :863-865
                GS('mark_daily_completed', [this._start_date, elapsed_sec, lc.beat_percent]);
                mouse_daily_persisted_early = true;
            }
            var self = this, token = this._md_show_token, start_date = this._start_date;
            var alive = function () { return token === self._md_show_token; };
            this._await_mouse_completion_anim_if_needed(function (ok) {            // :866-867
                if (!ok || !alive()) return;
                sndStop('MARK_CAT');
                so(self._board_view).replay_all_cat_appear(ab('found_cat_animation', 'win_replay_anim_name', ''));
                vibrateAt('DAILY_WIN');
                self._cleanup_hint();
                MDUI.after(0, function () {                                        // await process_frame (:878)
                    if (!alive()) return;
                    if (!mouse_daily_persisted_early) GS('mark_daily_completed', [start_date, elapsed_sec, lc.beat_percent]);
                    // AB dc_costume: chỉ nhánh control (0) — has_costume() false -> không mở khoá trang phục (:894-896)
                    var costume_unlocked = false;
                    if (won_with_full_lives && ab('dc_costume', 'has_costume', false)) logOnce('MDDailyGamePage: dc_costume != 0 chua port');
                    lc.costume_unlock_pending = costume_unlocked;
                    lc.costume_id = self._in_game_costume_id;
                    self._play_auto_cross_bonus_sequence(function () {             // :908
                        if (!alive()) return;
                        STREAK('settleWin', ['challenge']);                        // :911
                        self._play_win_toast_and_wait(function (toast_was_shown) { // :917-918
                            if (!alive()) return;
                            lc.toast_was_shown = !!toast_was_shown;
                            var after_streak = function (streak_consumed_appear_delay) {
                                if (!alive()) return;
                                self._run_costume_unlock_flow(function (costume_page_shown) {   // :928
                                    if (!alive()) return;
                                    lc.skip_appear_delay = !!(streak_consumed_appear_delay || costume_page_shown);
                                    lc.final_score = self._score_model.score;      // :937-938
                                    lc.max_combo = self._score_model.max_combo;
                                    self._md_show_win();
                                });
                            };
                            // AB daily_streak: chỉ nhánh control (1) — is_settle_reorder() false -> streak trước trang thắng
                            if (!ab('daily_streak', 'is_settle_reorder', false)) {
                                self._try_run_streak_flow_after_win('challenge', lc.toast_was_shown, after_streak);
                            } else after_streak(false);
                        });
                    });
                });
            });
        },
        /** :939-945 — UIManager.show_ui(_win_ui_name(), ...) + nối replay_requested (phát trên node trang thắng). */
        _md_show_win: function () {
            var win_page = MDUI.show(this._win_ui_name(), { level_config: this._level_config, board_view: real(this._board_view) });
            if (!win_page || !win_page.node) return;
            var f = this._mdBind('_on_win_replay_requested');
            if (!isConn(win_page.node, 'replay_requested', f)) win_page.node.on('replay_requested', f);
        },
        _win_ui_name: function () { return 'daily_win'; },                         // :947-948
        in_game_costume_id: function () { return this._in_game_costume_id; },      // :963-964
        /**
         * :974-986 — await -> done(bool). AB dc_costume: chỉ nhánh control (0): costume_unlock_pending luôn false.
         * (nhánh khác: trang DC_COSTUME_UNLOCK chưa có scene / UI -> như page == null của gốc: false)
         */
        _run_costume_unlock_flow: function (done) {
            done = typeof done === 'function' ? done : function () {};
            if (!dget(this._level_config, 'costume_unlock_pending', false)) { done(false); return; }
            this._level_config.costume_unlock_pending = false;
            log('DailyGamePage: dc_costume unlock page chua port');
            done(false);
        },
        /**
         * :1002-1050 — await -> done(). AB dc_costume: chỉ nhánh control (0): has_costume() false -> về ngay.
         * (nhánh khác: trang DC_COSTUME_TUTORIAL chưa có -> như page == null của gốc: bỏ qua)
         */
        _maybe_show_costume_tutorial: function (done) {
            done = typeof done === 'function' ? done : function () {};
            if (!ab('dc_costume', 'has_costume', false)) { done(); return; }
            log('DailyGamePage: dc_costume tutorial page chua port, bo qua');
            done();
        },
        _life_capsule_for_tutorial: function () { return this.node.find('Root/VBoxContainer/CatHeartRow/HeartBg'); },   // :1061-1062
        /** :1074-1077 */
        _hold_clock_for_tutorial: function () {
            this._clock_timer.stop();
            this._start_unix = _unix();
            this._timer_label.setText('00:00');
        },
        /** :1091-1094 */
        _start_clock_after_tutorial: function () {
            this._start_unix = _unix();
            this._refresh_timer_label();
            this._clock_timer.start();
        },
        /** :1103-1105 — xem quảng cáo chơi lại xong (trang thắng phát replay_requested). */
        _on_win_replay_requested: function () {
            MDUI.hide('daily_win');
            var ep = gcall(mod('MDDcReplayFlow'), 'enter_params', [], null) || { _tracker_status: GameStatus.REPLAY };
            MDUI.show('daily_game', ep);
        },
        /**
         * :1111-1128 — await -> done(bool). StreakReviveFlow.run = MDStreakReviveFlow.run(host, done) (MDFlows); thiếu thì
         * như trang hồi chuỗi mở hỏng (give_up_revive). StreakPage.open_lit / open_settle = MDUI.show('streak', {state: 1 / 2})
         * (current_streak == 1 -> lit = MDStreak.pageModeAfterWin).
         */
        _try_run_streak_flow_after_win: function (_source, skip_cat_appear, done) {
            done = typeof done === 'function' ? done : function () {};
            var has_revive = !!STREAK('hasPendingReviveDecision', [], false);
            if (!has_revive && !STREAK('hasPendingShow', [], false)) { done(false); return; }
            var self = this;
            var show_page = function () {
                if (!STREAK('hasPendingShow', [], false)) { done(true); return; }
                var p = {};
                p[STREAK_PARAM_STATE] = STREAK('pageModeAfterWin', [], '') === 'lit' ? STREAK_LIT : STREAK_SETTLE;
                MDUI.show('streak', p);
                MDUI.awaitHidden('streak', function () { done(true); });
            };
            var run_revive = function () {
                if (!has_revive) { show_page(); return; }
                if (typeof MDStreakReviveFlow !== 'undefined' && MDStreakReviveFlow && typeof MDStreakReviveFlow.run === 'function') {
                    MDStreakReviveFlow.run(self, show_page);
                    return;
                }
                logOnce('MDDailyGamePage: thieu MDStreakReviveFlow.run -> give_up_revive');
                STREAK('giveUpRevive');
                show_page();
            };
            if (!skip_cat_appear) MDUI.after(DAILY_WIN_APPEAR_DELAY, run_revive);   // create_timer(DailyWinPage.APPEAR_DELAY)
            else run_revive();
        },
        get_scr_name: function () { return SCR_NAME; },                            // :1175-1176
        /**
         * :1180-1259 — chỉ còn phần có hệ quả: thời gian ván (elapsed_sec -> đồng hồ -> ticks) +
         * GameState.inc_game_total_stat(DAILY, "time_total"). Bộ khoá Tracker / log rút gọn.
         */
        _build_game_end_params: function (result) {
            var time_sec = int(dget(this._level_config, 'elapsed_sec', 0));
            if (time_sec <= 0) time_sec = this._get_elapsed_sec();
            if (time_sec === 0) time_sec = int((_ticks() - this._stat_start_ms) / 1000);
            GS('inc_game_total_stat', [GameType.DAILY, 'time_total', time_sec]);
            return { result: result, game_type: GameType.DAILY, level: int(GS('get_current_level', [], 0)),
                scale: int(dget(this._level_config, 'size', 0)), time: time_sec,
                percent: dget(this._level_config, 'beat_percent', 0.0), hp_count: this._lives, se_score: this._score_model.score };
        },

        // ------------------------------------------------------------------ thanh mèo hàng riêng (:1271-1448)
        _cat_progress_default_path: function () { return 'Root/VBoxContainer/CatProgressRow/CatProgressBar'; },   // :1271-1272
        _cat_progress_adjacent_path: function () { return 'Root/VBoxContainer/BoardContainer/CatProgressBar'; },  // :1275-1276
        _cat_progress_adjacent_holder_path: function () { return 'Root/VBoxContainer/AdjacentBoardBarHolder'; },  // :1279-1280
        _function_area_min_h_for_adjacent_bar: function () { return -1.0; },       // :1285-1286 (không đổi FunctionArea)
        /** :1294-1302 */
        _set_cat_progress_row_visible: function (on) {
            var holder = this.node.find('Root/VBoxContainer/CatProgressAdaptHolder');
            var row = this.node.find('Root/VBoxContainer/CatProgressRow');
            if (holder != null) holder.setProp('visible', !!on);
            if (row != null) row.setProp('visible', !!on);
            // Thích nghi engine: chỗ giữ lười alpha 0 (CatProgressRow: modulate a = 0 trong scene, Appear làm hiện dần) bật
            // visible không được dựng -> VBox chưa tính 84 px của hàng (Godot có tính) -> dựng ngay để đo màn thấp đúng.
            if (on) { real(holder); real(row); }
            this._refresh_short_screen_compaction();
        },
        /** :1313-1316 — không giới hạn bề ngang (max 0), căn giữa hàng. */
        _cat_progress_default_metrics: function (total) {
            var H = typeof MDHud !== 'undefined' ? MDHud : null, metrics;
            if (H && H.CatProgressBar && typeof H.CatProgressBar.solve_metrics === 'function') {
                metrics = H.CatProgressBar.solve_metrics(total, 0.0);
            } else {
                logOnce('MDDailyGamePage: thieu MDHud.CatProgressBar.solve_metrics');
                metrics = { slot: [66.0, 66.0], pitch: 68.0, padding: 24.0 };      // DESIGN_* (cat_progress_bar.gd:43-56)
            }
            metrics.align = 'center';
            return metrics;
        },
        /** :1345-1361 — mép dưới thấp nhất của HeartBg / TimeContainer đang hiện (không có: đáy CatHeartRow). */
        _cat_progress_band_top: function () {
            var bottom = 0.0, found = false;
            for (var i = 0; i < BAND_CANDIDATES.length; i++) {
                var node = this.node.find(BAND_CANDIDATES[i]);
                if (node == null || !vis(node)) continue;
                var r = grect(node), end_y = r[1] + r[3];
                bottom = found ? Math.max(bottom, end_y) : end_y;
                found = true;
            }
            if (found) return bottom;
            var row = this.node.find('Root/VBoxContainer/CatHeartRow');
            if (row == null) return 0.0;
            var rr = grect(row);
            return rr[1] + rr[3];
        },
        /** :1366-1392 — thanh mèo nằm giữa dải [band_top, đỉnh RulesBg]; không đủ chỗ thì giữ nguyên. */
        _center_cat_progress_vertically: function () {
            if (this._cat_progress == null || !vis(this._cat_progress)) return;
            if (this._cat_progress_uses_adjacent_bar()) return;
            var cp = real(this._cat_progress), row = cp ? cp.gParent : null;
            var rules_bg = this.node.find('Root/VBoxContainer/RuleBar/Control/RulesBg');
            if (row == null || !row.isControl || rules_bg == null) return;
            var band_top = this._cat_progress_band_top();
            var band_bottom = grect(rules_bg)[1];
            var bar_height = sizeOf(cp)[1];
            var gap = (band_bottom - band_top - bar_height) * 0.5;
            if (gap < 0.0) return;
            var wanted_top = band_top + gap - grect(row)[1];
            if (isEqualApprox(num(cp.getProp('offset_top'), 0.0), wanted_top)) return;
            cp.setProp('offset_top', wanted_top);
            cp.setProp('offset_bottom', wanted_top + bar_height);
        },
        /** :1395-1398 */
        _layout_cat_progress_bar: function (metrics) {
            BP._layout_cat_progress_bar.call(this, metrics);
            this._relayout_cat_heart_row_for_progress();
            this._center_cat_progress_vertically();
        },
        /** :1406-1409 */
        _relayout_cat_heart_row_for_progress: function () {
            if (this._cat_progress == null || !vis(this._cat_progress)) return;
            this._apply_heart_bg_position_for_progress(true);
        },
        /** :1426-1448 — có thanh mèo: thanh cá + đồng hồ thành cặp quanh giữa hàng; không: offset gốc (meta _cp_base_*). */
        _apply_heart_bg_position_for_progress: function (cat_bar) {
            var row = this.node.find('Root/VBoxContainer/CatHeartRow');
            var row_width = row != null && sizeOf(row)[0] > 0.0 ? sizeOf(row)[0] : 1080.0;
            for (var i = 0; i < HEART_ROW_PAIRS.length; i++) {
                var p = HEART_ROW_PAIRS[i], node = this.node.find(p[0]);
                if (node == null) continue;
                var meta = metaOf(node);
                if (!HAS.call(meta, '_cp_base_l')) {
                    meta._cp_base_l = num(node.getProp('offset_left'), 0.0);
                    meta._cp_base_r = num(node.getProp('offset_right'), 0.0);
                }
                if (cat_bar) {
                    var anchor_shift = (0.5 - num(node.getProp('anchor_left'), 0.0)) * row_width;
                    node.setProp('offset_left', p[1] + anchor_shift);
                    node.setProp('offset_right', p[2] + anchor_shift);
                } else {
                    node.setProp('offset_left', +meta._cp_base_l);
                    node.setProp('offset_right', +meta._cp_base_r);
                }
            }
        },

        // ------------------------------------------------------------------ màn hình thấp (:1486-1555)
        /** :1507-1524 — có hàng thanh mèo mà VBox không vừa khung -> thu các khe đệm. */
        _refresh_short_screen_compaction: function () {
            var vbox = this.node.find(VBOX);
            if (vbox == null) return;
            this._set_short_screen_compaction(false);
            if (!this._cat_progress_adds_vbox_height()) return;
            vbox = real(vbox);
            var parent = vbox.gParent;
            if (!parent || !parent.isControl) return;
            var avail = sizeOf(parent)[1] * (num(vbox.getProp('anchor_bottom'), 0) - num(vbox.getProp('anchor_top'), 0)) +
                num(vbox.getProp('offset_bottom'), 0) - num(vbox.getProp('offset_top'), 0);
            if (vbox.minSize()[1] <= avail) return;
            this._set_short_screen_compaction(true);
        },
        /** :1532-1540 */
        _cat_progress_adds_vbox_height: function () {
            var row = this.node.find('Root/VBoxContainer/CatProgressRow');
            if (row != null && vis(row)) return true;
            var holder_path = this._cat_progress_adjacent_holder_path();
            if (holder_path === '') return false;
            var holder = this.node.find(holder_path);
            return holder != null && vis(holder);
        },
        /** :1543-1555 — giá trị gốc nhớ ở meta _ss_base_min_h. */
        _set_short_screen_compaction: function (on) {
            on = !!on;
            if (on === this._short_screen_applied) return;
            for (var i = 0; i < _SHORT_SCREEN_MIN_H.length; i++) {
                var node = this.node.find('Root/VBoxContainer/' + _SHORT_SCREEN_MIN_H[i][0]);
                if (node == null) continue;
                var meta = metaOf(node);
                if (!HAS.call(meta, '_ss_base_min_h')) meta._ss_base_min_h = minY(node);
                setMinY(node, on ? _SHORT_SCREEN_MIN_H[i][1] : +meta._ss_base_min_h);
            }
            this._short_screen_applied = on;
        }
    });
    MDLayout.script('scripts/module/daily/view/daily_game_page.gd', Page);

    return {
        Page: Page,
        DailyStartToast: DailyStartToast,
        AdPos: AdPos,
        APPEAR_DELAY: DAILY_WIN_APPEAR_DELAY,
        SHORT_SCREEN_MIN_H: _SHORT_SCREEN_MIN_H,
        /** Test: đồng hồ hệ thống (ms epoch, cả ngày địa phương) và Time.get_ticks_msec. */
        setNow: function (fn) { _nowMs = typeof fn === 'function' ? fn : function () { return Date.now(); }; },
        setTicks: function (fn) { _ticks = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    };
})();
