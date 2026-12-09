// FILE: src/jsGames/Meowdoku/MDStreakPage.js
/**
 * MDStreakPage — trang Daily Streak (UI 'streak', scene streak_page) và trang cứu chuỗi (UI 'streak_backfill', scene
 * streak_backfill_page) của Meowdoku 1.19.1. Script gốc gắn qua MDLayout.script, tên phương thức giữ như GDScript:
 *   daily_streak/view/streak_page.gd           StreakPage (extends UIFrameWindow). Signal trong .tscn: ClaimBtn.pressed ->
 *       _on_continue_pressed, Top/BackBtnGroup.pressed -> _on_back_pressed, GoToPlayBtn.pressed -> _on_go_to_play_pressed.
 *   daily_streak/view/other/streak_day_slot.gd  StreakDaySlot — một ô ngày (2 hàng x 7 ô: StreakPanel / StreakPanel2).
 *   daily_streak/view/streak_encourage_cell.gd  StreakEncourageCell (UIChildWindow) — thanh khen giờ chơi, chỉ dựng khi AB
 *       daily_streak_encourage bật; nhóm control = 0 nên không tới (giữ script cho đủ, StreakEncourageData không port).
 *   daily_streak/view/streak_revive_page.gd     StreakRevivePage (extends UIFrameWindow, UI 'streak_backfill').
 *
 * Hợp đồng:
 *   MDUI.show('streak', {state: 0 MAIN | 1 LIT | 2 SETTLE}) (_PARAM_STATE "state", streak_page.gd:26-29, :79-88) — Home
 *     mở MAIN; game_page / win page mở LIT (chuỗi = 1: chạm cuộn len) hoặc SETTLE (sau thắng). Trang phát 'closed' trên
 *     node khi ẩn (signal closed, :24, :232-234). Ra khỏi trang: Continue / Back -> MDUI.hide('streak').
 *   MDUI.show('streak_backfill', {from_streak, to_streak, info_days}) (streak_revive_flow.gd): phát trên node trang
 *     'restore_requested' (Restore) / 'give_up_requested' (Give up, X, back cứng — _on_close_btn_pressed :105-106).
 *   Static: open_main() / open_lit() / open_settle() (:79-88).
 * Ngoài: MDStreak (StreakManager, API camelCase), MDAB (daily_streak / dailystreak_icon / daily_streak_encourage),
 *   MDHomeCells.dayIconOf (StreakDayIcon), MDWidgets.HomeSettingAnchor, MDAward (rương ngày 7), MDHaptic, MDSound,
 *   MDState (get_current_level — chỉ nút Go to Play), MDText.lineH (Font.get_height).
 * await -> callback: _run_settle_flow / _run_normal_settle / _run_backfill_settle / _play_num_add_after / _play_num_add
 *   (coroutine không ai chờ: chạy tiếp bằng timer), _await_reward_closed(done), StreakDaySlot._on_chest_pressed,
 *   StreakRevivePage.on_hide(done).
 * A/B nhóm control: daily_streak 1 (has_play_entry false: không nút Go to Play; is_settle_reorder false),
 *   dailystreak_icon 4 (cuộn len: tap_hint DAILY_STREAK_TAP_YARN, có ảnh "chưa sáng" -> tắt track mờ Icon:modulate của
 *   Appear / Appear2, canvas calibrated -> fit_canvas, plays_on_every_checkin -> WoolSign mỗi lần điểm danh, page_lit_anim
 *   rỗng -> LightUp + 62/60 s), daily_streak_encourage 0 (không thanh khen, bố cục _LAYOUT_PLAIN).
 * Khác gốc (ghi rõ):
 *   - Rương ngày 7: StreakManager.claim_reward -> AwardManager.show_award(uid) (feature_daily_streak.gd:459-465). MDStreak
 *     chỉ trả award (chưa qua MDAward) nên _claim_streak_reward dispatch STREAK_GIFT + show_award lúc nhận (như MDGamePage
 *     làm với MDRank.claimReward).
 *   - Sửa lỗi gốc: coroutine điểm danh của lần hiện trước vẫn chạy tiếp nếu trang bị ẩn rồi hiện lại trước khi timer nổ
 *     (is_showing() lại true) -> hai luồng chồng nhau. Mỗi on_show tăng _seq, coroutine cũ tự dừng.
 *   - Animation.track_set_enabled (MDAnim chưa có): _sync_unlit_icon_alpha thay bản animation của player này bằng bản
 *     bỏ track (trackSetEnabled), bật lại thì trả bản gốc.
 *   - CloseBtn của trang cứu chuỗi: UIFrameWindow._do_create nối pressed -> _on_close_btn_pressed (ghi đè được); MDUI nối
 *     thẳng hide_ui nên script tự nối trong _ready (trước _do_create) để X / back phát give_up_requested như gốc.
 * Bỏ: Tracker (track_btn_click / track_scr_show), Engine.is_editor_hint (@tool), push_error chỉ còn log.
 */
var MDStreakPage = (function () {
    // ------------------------------------------------------------------ hằng gốc (streak_page.gd)
    var DisplayState = { MAIN: 0, LIT: 1, SETTLE: 2 };                                 // :26
    var WEEKDAY_LABELS = ['WEEKDAY_SUN', 'WEEKDAY_MON', 'WEEKDAY_TUE', 'WEEKDAY_WED', 'WEEKDAY_THU', 'WEEKDAY_FRI',
        'WEEKDAY_SAT'];                                                                 // :28
    var PARAM_STATE = 'state';                                                          // :29
    var SETTLE_SLOT_DELAY = 20.0 / 60.0, LIT_SLOT_DELAY = 62.0 / 60.0;                  // :30-31
    var CYCLE_LENGTH = 7;                                                               // :32
    var PANEL_BASE_TOP = -1200.0;                                                       // :46
    var LAYOUT_PLAIN = { panel_dy: 0.0, icon_top: 450.0, num_center: 1155.0, cur_center: 1304.0, best_top: 1370.0 };   // :47-53
    var LAYOUT_ENC = { panel_dy: 70.0, icon_top: 274.0, num_center: 972.0, cur_center: 1116.0, best_top: 1182.0 };     // :54-60
    var ENC_CELL_SCENE = 'streak_encourage_cell';                                       // :61
    var ADD_AFTER_CHECKIN = 0.9, RECOVER_TO_CHECKIN = 1.1167, CHECKIN_TO_CHEST = 2.0836 - 1.1167,
        CHEST_CHECKIN_TO_NEWWEEK = 1.0, NEWWEEK_TO_CHECKIN = 0.75;                      // :64-68
    var RECOVER_ICON_START_DELAY = 0.5;                                                 // :75
    var ICON_BASE_HEIGHT = 512.0, ICON_CENTER = [256.0, 256.0];                         // :97-98
    var TITLE_ICON_GAP = 12.0, ICON_MIN_HEIGHT = 200.0, FIT_EPS = 0.5;                  // :101-106
    var ICON_MODULATE_PATH = 'StreakContent/StreakPanel/IconSlot/Icon:modulate';       // :326
    var SLOT_NAMES = ['SlotWed', 'SlotThu', 'SlotFri', 'SlotSat', 'SlotSun', 'SlotMon', 'SlotTue'];   // :108-128
    var SCR = { STREAK: 'streak_scr', GAME_STREAK: 'game_streak_scr' };                 // tracker.gd:63-64 (get_scr_name)
    var MOUSE_FILTER_STOP = 0, MOUSE_FILTER_IGNORE = 2;
    // streak_day_slot.gd
    var COLOR_CHECKED = [0.94509804, 0.5764706, 0.1254902, 1];                          // :23
    var COLOR_INACTIVE = [0.5769231, 0.3522559, 0.3522559, 1];                          // :24
    // streak_encourage_cell.gd
    var EncSlot = { DAWN: 1, MORNING: 2, MIDMORNING: 3, NOON: 4, LAZY: 5, DUSK: 6, NIGHT: 7, MIDNIGHT: 8 };   // :20
    var ENC_SLOT_COLOR = ['763e43', '834317', '4d522d', '834317', '45492b', '672e33', 'f7f2ee', 'f7f2ee'];     // :23-32
    var ENC_TEXT_X_WITH_CAT = 244.0, ENC_TEXT_X_NO_CAT = 152.0, ENC_TEXT_W = 656.0;    // :35-37
    var ENC_TITLE_TOP = 20.0, ENC_TITLE_H_WITH_CAT = 80.0, ENC_TITLE_H_NO_CAT = 70.0;   // :41-43
    // streak_revive_page.gd
    var REVIVE_ICON_BASE_HEIGHT = 191.0, REVIVE_ICON_CENTER = [95.5, 95.5];            // :22-23
    var REVIVE_UNLIT_ALPHA = 0.2;                                                       // :27

    // ------------------------------------------------------------------ tiện ích
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function dget(d, k, dv) { return has(d, k) && d[k] !== undefined && d[k] !== null ? d[k] : dv; }
    function isEmpty(d) {
        if (!d) return true;
        for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) return false;
        return true;
    }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function idiv(a, b) { return int(a / b); }                                          // chia nguyên GDScript (cắt về 0)
    function posmod(a, b) { var r = a % b; return r < 0 ? r + b : r; }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' && MDData.fmt ? MDData.fmt(s, a) : s; }
    function hexColor(h) {                                                              // Color("rrggbb")
        return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255, 1];
    }
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node đã dựng (không dựng chỗ giữ lười); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function setVis(n, v) { if (n) n.setProp('visible', !!v); }
    function playerOf(n) { n = real(n); return n ? n.anim() : null; }
    /** await <AnimationPlayer>.animation_finished (một lần). */
    function onceFinished(an, fn) {
        var h = function () { an.off('animation_finished', h); fn(); };
        an.on('animation_finished', h);
    }
    /** Godot đổi offset là đặt lại rect ngay (global_position đọc ngay sau đó phải đúng). */
    function relayout(n) {
        var r = live(n);
        if (!r || r._gdead) return;
        var par = r.gParent;
        if (par && par.isContainer) return;
        r._anchorLayout();
        r.layoutTree();
    }
    /** offset_top / offset_bottom; giá trị không đổi thì thôi (khỏi tính lại bố cục cả cây con mỗi lần hiện). */
    function setOffsetsY(n, top, bottom) {
        if (num(n.getProp('offset_top'), 0) === top && num(n.getProp('offset_bottom'), 0) === bottom) return;
        n.setProp('offset_top', top);
        n.setProp('offset_bottom', bottom);
        relayout(n);
    }
    /** _set_top_keep_height (:663-666) */
    function setTopKeepHeight(n, top) {
        var h = num(n.getProp('offset_bottom'), 0) - num(n.getProp('offset_top'), 0);
        setOffsetsY(n, top, top + h);
    }
    /** _set_center_keep_height (:670-673) */
    function setCenterKeepHeight(n, center) {
        var h = num(n.getProp('offset_bottom'), 0) - num(n.getProp('offset_top'), 0);
        setOffsetsY(n, center - h * 0.5, center - h * 0.5 + h);
    }
    function gpos(n) { return MDLayout.globalPos(real(n)); }                           // global_position

    // ---- module ngoài (gọi lúc chạy, thiếu thì giá trị nhóm control)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') { logOnce('MDStreakPage: thieu ham ' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function STREAK(m, args, dv) { return gcall(typeof MDStreak !== 'undefined' ? MDStreak : null, m, args, dv); }
    function GS(m, args, dv) { return gcall(typeof MDState !== 'undefined' ? MDState : null, m, args, dv); }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }   // VibrateManager.play_at
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function iconGroup() { return STREAK('getEffectiveIconGroup', [], 4); }            // StreakManager.get_effective_icon_group
    function streakData() { return STREAK('getState', [], {}) || {}; }                  // StreakManager.get_data()
    /** Đối tượng StreakDayIcon (streak_day_icon.gd, MDHomeCells) của node. */
    function dayIcon(n) {
        if (typeof MDHomeCells !== 'undefined' && MDHomeCells.dayIconOf) return MDHomeCells.dayIconOf(n);
        n = real(n);
        return n ? n.sobj : null;
    }
    /** Đối tượng StreakDaySlot của node ô (dựng chỗ giữ lười nếu cần). */
    function slotObj(n) { n = real(n); return n ? n.sobj || null : null; }
    function homeAnchor() {
        return typeof MDWidgets !== 'undefined' && MDWidgets.HomeSettingAnchor ? MDWidgets.HomeSettingAnchor : null;
    }
    /**
     * Animation.track_set_enabled(find_track(path, TYPE_VALUE), on) trên animation `name` của player (MDAnim chưa có cờ
     * enabled): tắt = thay bản của player này bằng bản sao không có track đó, bật = trả bản gốc. Đổi bản thì xoá cache
     * đích track của player (cache theo chỉ số track — bản sao lệch chỉ số) và trỏ lại animation đang gán.
     */
    function trackSetEnabled(apNode, name, path, on) {
        var p = playerOf(apNode), a = p ? p.lib[name] : null;
        if (!a) return;
        var orig = a._mdOrig || a, idx = -1, i;
        for (i = 0; i < orig.tracks.length; i++) {
            var t = orig.tracks[i];
            if (t.type === 'value' && t.path === path) { idx = i; break; }
        }
        if (idx < 0) return;
        var want = orig;
        if (!on) {
            if (a !== orig) return;
            want = {};
            for (var k in orig) if (orig.hasOwnProperty(k)) want[k] = orig[k];
            want.tracks = orig.tracks.slice(0, idx).concat(orig.tracks.slice(idx + 1));
            want._mdOrig = orig;
        }
        if (want === a) return;
        p.lib[name] = want;
        if (p._cache) delete p._cache[name];
        if (p.cur === a) { p.cur = want; p._lastKey = {}; }
    }
    /**
     * StreakManager.claim_reward(false) (feature_daily_streak.gd:459-465): có rương thì AwardManager.show_award(uid).
     * MDStreak chỉ trả award -> dispatch STREAK_GIFT (award_manager.gd:24-55) rồi show_award ở đây.
     */
    function claimStreakReward() {
        var award = STREAK('claimReward', [], null);
        if (!award) return;
        var A = typeof MDAward !== 'undefined' ? MDAward : null;
        if (!A || typeof A.dispatch !== 'function') { logOnce('MDStreakPage: thieu MDAward -> bo qua ruong streak'); return; }
        var uid = A.dispatch(award.items || [], A.DisplayType.STREAK_GIFT, award.reason || 'streak_chest',
            award.bonus_reason || 'streak_reward_ad');
        if (uid < 0) { log('MDStreakPage: khong phat duoc ruong streak (MDAward)'); return; }
        A.show_award(uid);
    }

    // ================================================================== StreakDaySlot (streak_day_slot.gd)
    function StreakDaySlot(node) {
        this.node = node;
        var P = node.P;
        this.weekday = P.weekday !== undefined && P.weekday !== null ? String(P.weekday) : 'WEEKDAY_WED';   // @export :26
        this.checked = !!P.checked;                                                     // :27
        this.is_chest = !!P.is_chest;                                                   // :28
        this._applying = false;                                                         // :40
        this._label = null; this._anim = null; this._unchecked = null; this._checked = null;
        this._chest = null; this._gift_cell = null; this._click_area = null;
        this._in_tree = false;
        this._chest_fn = null;
    }
    StreakDaySlot.prototype = {
        /** @onready (:30-36) + _ready (:43-48) */
        _ready: function () {
            var n = this.node, self = this;
            this._label = n.find('WeekLabel');
            this._anim = n.find('AnimationPlayer');
            this._unchecked = n.find('UncheckedDot');
            this._checked = n.find('CheckedDot');
            this._chest = n.find('Chest');
            this._gift_cell = n.find('Chest/StreakGiftCell');
            this._click_area = n.find('Chest/ClickArea');
            this._in_tree = true;
            this._show_static();
            if (this._click_area && !this._chest_fn) {
                this._chest_fn = function () { self._on_chest_pressed(); };
                this._click_area.on('pressed', this._chest_fn);
            }
        },
        _inside: function () { return this._in_tree && !this.node._gdead; },           // is_inside_tree()
        /** :51-54 */
        _gift_anim: function () {
            if (!this._gift_cell) return null;
            return this._gift_cell.find('AnimationPlayer');
        },
        /** :58-63 — Loop đặt LOOP_LINEAR trên chính resource Animation (dùng chung như Godot). */
        _play_chest_loop: function () {
            var ap = this._gift_anim(), p = ap ? playerOf(ap) : null;
            if (!p || !p.has('Loop')) return;
            p.get('Loop').loop = 1;
            p.play('Loop');
        },
        /** :67-74 — coroutine: Click xong mới về Loop. */
        _on_chest_pressed: function () {
            var self = this, ap = this._gift_anim(), p = ap ? playerOf(ap) : null;
            if (!p || !p.has('Click')) return;
            p.play('Click');
            var an = real(ap);
            onceFinished(an, function () { if (!an._gdead) self._play_chest_loop(); });
        },
        set_weekday: function (v) {                                                     // :77-80
            this.weekday = String(v);
            if (this._inside()) this._refresh_label();
        },
        set_checked: function (v) {                                                     // :84-87
            this.checked = !!v;
            if (this._inside() && !this._applying) this._show_static();
        },
        set_chest: function (v) {                                                       // :90-93
            this.is_chest = !!v;
            if (this._inside() && !this._applying) this._show_static();
        },
        /** :98-103 */
        apply_static: function (is_checked, is_chest_slot) {
            this._applying = true;
            this.set_checked(is_checked);
            this.set_chest(is_chest_slot);
            this._applying = false;
            this._show_static();
        },
        /** :108-134 — trả độ dài animation vừa chạy (current_animation_length). */
        play_checkin: function (chest) {
            haptic(chest ? 'STREAK_DAY_CHEST' : 'STREAK_DAY_NORMAL');
            this._applying = true;
            this.set_chest(chest);
            this.set_checked(true);
            this._applying = false;
            this._refresh_label();
            var p = this._anim ? playerOf(this._anim) : null;
            if (!p) return 0.0;
            if (chest) {
                this._set_dots(false, false, true);
                p.play('Reward');
            } else {
                this._set_dots(true, true, false);                                      // CheckIn tự mờ chấm trống
                if (p.has('RESET')) {
                    p.play('RESET');
                    p.seek(0.0, true);
                }
                p.play('CheckIn');
                snd('USE_HINT');
            }
            return p.length(p.name);
        },
        show_unchecked_dot: function () { this._set_dots(true, false, false); },       // :138-139
        /** :143-154 */
        _show_static: function () {
            this._refresh_label();
            if (this.checked) this._set_dots(false, true, false);
            else if (this.is_chest) this._set_dots(false, false, true);
            else this._set_dots(true, false, false);
            var p = this._anim ? playerOf(this._anim) : null;
            if (!p) return;
            p.play(this.checked ? 'Idle' : 'RESET');
            p.seek(p.length(p.name), true);
        },
        hide_chest: function () { if (this._chest) setVis(this._chest, false); },      // :158-160
        /** :164-172 */
        _set_dots: function (unchecked, checked_dot, chest) {
            setVis(this._unchecked, unchecked);
            setVis(this._checked, checked_dot);
            setVis(this._chest, chest);
            if (chest) this._play_chest_loop();
        },
        /** :175-179 */
        _refresh_label: function () {
            if (!this._label) return;
            this._label.setText(tr(this.weekday));
            this._label.setProp('theme_override_colors/font_color', { c: (this.checked ? COLOR_CHECKED : COLOR_INACTIVE).slice() });
        }
    };
    MDLayout.script('scripts/module/daily_streak/view/other/streak_day_slot.gd', StreakDaySlot);

    // ================================================================== StreakEncourageCell (streak_encourage_cell.gd)
    var StreakEncourageCell = MDUI.page({
        _init: function () {
            var P = this.node.P;
            this.bg_with_cat = (P.bg_with_cat || []).slice();                           // @export :46
            this.bg_no_cat = (P.bg_no_cat || []).slice();                               // @export :47
            this._slot = EncSlot.DAWN;                                                  // :53
            this._with_cat = true;                                                      // :54
        },
        _ready: function () {                                                           // :49-51
            var n = this.node;
            this._bg = n.find('Bg');
            this._title = n.find('TitleTxt');
            this._body = n.find('BodyTxt');
        },
        on_show: function (params) {                                                    // :57-58
            params = params || {};
            this.set_slot(int(dget(params, 'slot', this._slot)), !!dget(params, 'with_cat', this._with_cat));
        },
        /** :63-68 */
        set_slot: function (slot, with_cat) {
            this._slot = Math.max(EncSlot.DAWN, Math.min(EncSlot.MIDNIGHT, slot));
            if (slot < EncSlot.DAWN || slot > EncSlot.MIDNIGHT) log('StreakEncourageCell: slot=' + slot + ' vuot 1..8, kep ve ' + this._slot);
            this._with_cat = !!with_cat;
            this._apply_style();
        },
        set_text: function (title, body) { this._title.setText(title); this._body.setText(body); },   // :72-74
        get_slot: function () { return this._slot; },
        is_with_cat: function () { return this._with_cat; },
        /** :85-101 */
        _apply_style: function () {
            var i = this._slot - 1, pool = this._with_cat ? this.bg_with_cat : this.bg_no_cat;
            if (i < pool.length && pool[i]) this._bg.setProp('texture', pool[i]);
            else log('StreakEncourageCell: thieu nen slot=' + this._slot + ' with_cat=' + this._with_cat);
            var col = hexColor(ENC_SLOT_COLOR[i]);
            this._title.setProp('theme_override_colors/font_color', { c: col.slice() });
            this._body.setProp('theme_override_colors/font_color', { c: col.slice() });
            var x = this._with_cat ? ENC_TEXT_X_WITH_CAT : ENC_TEXT_X_NO_CAT, lbs = [this._title, this._body];
            for (var k = 0; k < lbs.length; k++) {
                lbs[k].setProp('offset_left', x);
                lbs[k].setProp('offset_right', x + ENC_TEXT_W);
            }
            this._title.setProp('offset_top', ENC_TITLE_TOP);
            this._title.setProp('offset_bottom', ENC_TITLE_TOP + (this._with_cat ? ENC_TITLE_H_WITH_CAT : ENC_TITLE_H_NO_CAT));
        }
    });
    MDLayout.script('scripts/module/daily_streak/view/streak_encourage_cell.gd', StreakEncourageCell);

    // ================================================================== StreakPage (streak_page.gd)
    var Page = MDUI.page({
        _init: function () {
            this._state = DisplayState.MAIN;                                            // :163
            this._lit_consumed = false;                                                 // :164
            this._lit_enter_done = false;                                               // :165
            this._enc_cell = null;                                                      // :168
            this._icon_loop_allowed = true;                                             // :178
            this._seq = 0;                                                              // lần hiện (chặn coroutine cũ)
        },
        /** @onready (:108-161) */
        _ready: function () {
            var n = this.node, SP = 'StreakContent/StreakPanel/', SP2 = 'StreakContent/StreakPanel2/', self = this;
            this._slots = SLOT_NAMES.map(function (s) { return n.find(SP + s); });
            this._slots2 = SLOT_NAMES.map(function (s) { return n.find(SP2 + s); });
            this._streak_num = n.find(SP + 'Num/2Txt');
            this._num_txt0 = n.find(SP + 'Num/2Txt0');
            this._num_txt_new = n.find(SP + 'Num/2TxtNew');
            this._num_anim = n.find(SP + 'Num/AnimationPlayer');
            this._best_streak_group = n.find(SP + 'Group5');
            this._streak_panel = n.find('StreakContent/StreakPanel');
            this._streak_panel2 = n.find('StreakContent/StreakPanel2');
            this._icon_slot = n.find(SP + 'IconSlot');
            this._num_group = n.find(SP + 'Num');
            this._cur_streak_txt = n.find(SP + 'CurrentStreakTxt');
            this._enc_slot = n.find('StreakContent/EncourageSlot');
            this._best_label = n.find(SP + 'Group5/BestStreak99Txt');
            this._claim_btn = n.find('StreakContent/ClaimBtn');
            this._back_btn = n.find('StreakContent/Top/BackBtnGroup');
            this._top_bar = n.find('StreakContent/Top');
            this._title_label = n.find('StreakContent/Top/Level/LevelTxt');
            this._anim = n.find('AnimationPlayer');
            this._day_icon = n.find(SP + 'IconSlot/Icon/StreakDayIcon');
            this._icon_holder = n.find(SP + 'IconSlot/Icon');
            this._tap_hint_label = n.find(SP + 'IconSlot/LevelTxt');
            this._go_to_play_btn = n.find('StreakContent/GoToPlayBtn');
            // _input (:904-913): handler toàn cục, tự kiểm điều kiện như gốc
            if (typeof MDInput !== 'undefined' && MDInput.addInput) MDInput.addInput(this, function (ev) { return self._input(ev); });
        },
        /** :182-187 */
        on_create: function () {
            this.bind_press_release_scale(this._claim_btn);
            this.bind_press_release_scale(this._back_btn);
            this.bind_press_release_scale(this._go_to_play_btn);
        },
        /** :190-227 */
        on_show: function (params) {
            params = params || {};
            var requested = int(dget(params, PARAM_STATE, DisplayState.MAIN));
            this._seq++;
            if (!this.node.gvis) log('[STREAK-DESYNC] on_show visible=false state=' + this._window_state + ' req=' + requested);
            var win = MDUI.getUi('win'), dwin = MDUI.getUi('daily_win');
            if (((win && win.node.gvis) || (dwin && dwin.node.gvis)) && !ab('daily_streak', 'is_settle_reorder', false))
                log('[STREAK-OVER-WIN] streak on_show luc trang thang van hien state=' + this._window_state + ' req=' + requested);
            this.node.setVisibleG(true);
            this._lit_consumed = false;
            this._lit_enter_done = false;
            this._icon_loop_allowed = requested !== DisplayState.SETTLE;
            this._set_go_to_play_enabled(false);
            this._reset_num();
            this._tap_hint_label.setText(ab('dailystreak_icon', 'tap_hint_key', 'DAILY_STREAK_TAP_YARN', iconGroup()));
            this._apply_state(requested);
            this._play_enter_anim(requested);
            if (requested === DisplayState.SETTLE) this._run_settle_flow();
        },
        /** :232-234 */
        on_hide: function () {
            this._reset_num();
            this.node.emit('closed');
        },
        /** :241-245 — chỉ MAIN nhận back cứng. */
        on_escape: function () {
            if (this._state !== DisplayState.MAIN) return false;
            this._on_back_pressed();
            return true;
        },
        /** :251-258 */
        get_scr_name: function () {
            if (this._state === DisplayState.MAIN) return SCR.STREAK;
            if (this._state === DisplayState.SETTLE) return SCR.GAME_STREAK;
            return '';
        },
        /** Coroutine của lần hiện seq còn chạy tiếp được (is_showing() + chưa hiện lại). */
        _alive: function (seq) { return this._seq === seq && this.is_showing() && !this.node._gdead; },
        _icon: function () { return dayIcon(this._day_icon); },
        /** :270-322 */
        _play_enter_anim: function (s) {
            var anim_name;
            if (s === DisplayState.LIT) anim_name = 'Appear';
            else if (s === DisplayState.SETTLE) {
                if (this._is_revive_settle()) {
                    this._prime_recover_enter();
                    anim_name = 'Recover';
                } else anim_name = 'Appear3';
            } else anim_name = STREAK('canCheckinToday', [], true) ? 'Appear2' : 'Appear3';
            var p = playerOf(this._anim);
            if (p && p.has(anim_name)) {
                if (p.has('RESET')) {
                    p.play('RESET');                                                    // + advance(0): MDAnim áp ngay
                    var icon = this._icon();
                    if (icon) {
                        icon.reset_icon();
                        icon.refresh_group(this._resolve_icon_lit());
                    }
                }
                this._sync_unlit_icon_alpha(anim_name);
                p.play(anim_name);
                var an = real(this._anim);
                if (s === DisplayState.SETTLE) {
                    if (anim_name === 'Recover' && ab('dailystreak_icon', 'plays_on_every_checkin', true, iconGroup()))
                        this.create_countdown(RECOVER_ICON_START_DELAY, this._on_lit_icon_anim_finished.bind(this));
                    else this.connect_managed_once(an, 'animation_finished', this._on_lit_icon_anim_finished.bind(this));
                }
                if (s === DisplayState.LIT) this.connect_managed_once(an, 'animation_finished', this._on_lit_enter_anim_finished.bind(this));
                else if (s === DisplayState.MAIN && ab('daily_streak', 'has_play_entry', false))
                    this.connect_managed_once(an, 'animation_finished', this._on_main_enter_anim_finished.bind(this));
            } else if (s === DisplayState.MAIN && ab('daily_streak', 'has_play_entry', false)) {
                this._set_go_to_play_enabled(true);
            }
        },
        /** :339-351 — cuộn len có ảnh "chưa sáng": tắt track mờ Icon:modulate của Appear / Appear2, giữ Icon alpha 1. */
        _sync_unlit_icon_alpha: function (anim_name) {
            if (anim_name !== 'Appear' && anim_name !== 'Appear2') return;
            var keep_dim = !ab('dailystreak_icon', 'has_unchecked_art', true, iconGroup());
            trackSetEnabled(this._anim, anim_name, ICON_MODULATE_PATH, keep_dim);
            if (!keep_dim) this._icon_holder.setProp('modulate:a', 1.0);
        },
        /** :356-360 */
        _resolve_icon_lit: function () {
            var lit = this._state === DisplayState.SETTLE ||
                (this._state === DisplayState.MAIN && !STREAK('canCheckinToday', [], true));
            return lit && this._icon_loop_allowed;
        },
        /** :373-384 */
        _on_lit_icon_anim_finished: function () {
            this._icon_loop_allowed = true;
            var icon = this._icon();
            if (!icon) return;
            if (this._state === DisplayState.SETTLE && ab('dailystreak_icon', 'plays_on_every_checkin', true, iconGroup())) {
                icon.play_checkin_anim(0.0);
                return;
            }
            icon.refresh_group(this._resolve_icon_lit());
        },
        _on_lit_enter_anim_finished: function () { this._lit_enter_done = true; },    // :388-389
        _on_main_enter_anim_finished: function () { this._set_go_to_play_enabled(true); },   // :393-394
        /** :398-399 */
        _is_revive_settle: function () {
            var r = STREAK('getReviveAnim', [], {}) || {};
            return String(dget(r, 'kind', '')) === 'backfill';
        },
        /** :405-414 — số trước khi bù + hàng tuần ở vị trí cũ cho anim Recover. */
        _prime_recover_enter: function () {
            var revive = STREAK('getReviveAnim', [], {}) || {};
            var final_streak = int(streakData().current_streak);
            var gained = int(dget(revive, 'gained', 1));
            var pre_streak = final_streak - gained;
            if (this._streak_num) this._streak_num.setText(String(pre_streak));
            if (this._num_txt0) this._num_txt0.setText('0');
            this._render_week_on(this._slots, this._week_pos(int(dget(revive, 'pre_cycle', 0))));
        },
        /** :422-424 */
        _apply_state: function (s) {
            this._state = s;
            this._refresh();
        },
        /** :428-435 */
        _refresh: function () {
            this._refresh_visibility();
            this._refresh_data();
            this._refresh_encourage();
            this._apply_icon_fit();
        },
        /** :438-462 */
        _refresh_visibility: function () {
            var is_main = this._state === DisplayState.MAIN, is_settle = this._state === DisplayState.SETTLE;
            setVis(this._back_btn, is_main);
            setVis(this._best_streak_group, is_main || is_settle);
            setVis(this._claim_btn, is_settle);
            setVis(this._go_to_play_btn, is_main && ab('daily_streak', 'has_play_entry', false));
            var icon = this._icon();
            if (icon) icon.refresh_group(this._resolve_icon_lit());
        },
        /** :467-484 */
        _apply_icon_fit: function () {
            var fit = this._resolve_icon_fit(), h = fit[0], center = [ICON_CENTER[0], fit[1]], icon = this._icon();
            if (!icon) return;
            if (ab('dailystreak_icon', 'is_canvas_calibrated', true, iconGroup())) icon.fit_canvas(h, center);
            else icon.fit_uniform_height(h, center);
        },
        /** :517-530 — cao icon <= 512, kẹp giữa đáy tiêu đề và đầu số; không vừa thì dời tâm vào giữa khoảng trống. */
        _resolve_icon_fit: function () {
            var slot_top = gpos(this._icon_slot)[1];
            var top_limit = this._title_visual_bottom() + TITLE_ICON_GAP;
            var bottom_limit = gpos(this._num_group)[1] - TITLE_ICON_GAP;
            var avail = bottom_limit - top_limit;
            var h = Math.min(ICON_BASE_HEIGHT, Math.max(avail, ICON_MIN_HEIGHT));
            var content_top = slot_top + ICON_CENTER[1] - h * 0.5;
            if (content_top >= top_limit - FIT_EPS && content_top + h <= bottom_limit + FIT_EPS) return [h, ICON_CENTER[1]];
            return [h, (top_limit + bottom_limit) * 0.5 - slot_top];
        },
        /** :539-548 — đáy chữ tiêu đề sau khi Top bám theo nút Settings của Home (FollowHomeSettingBtnY). */
        _title_visual_bottom: function () {
            var tb = real(this._top_bar), tl = real(this._title_label);
            var top_center = gpos(tb)[1] + tb.gh * 0.5;
            var title_center = gpos(tl)[1] + tl.gh * 0.5;
            var hsa = homeAnchor();
            if (hsa && hsa.has_value()) title_center += hsa.get_settingbtn_y() - top_center;
            var text_h = tl.gh;
            var fs = tl.get('theme_override_font_sizes/font_size', 16);                // get_theme_font_size
            if (typeof MDText !== 'undefined' && MDText.lineH) text_h = MDText.lineH(fs);   // font.get_height(size)
            return title_center + text_h * 0.5;
        },
        /** :551-563 — SETTLE thường (không bù) hiện số trước khi cộng (số mới chạy lên sau ô điểm danh). */
        _refresh_data: function () {
            var data = streakData(), display = int(STREAK('getDisplayStreak', [], 0));
            if (this._state === DisplayState.SETTLE && !this._is_revive_settle() && display >= 2) this._streak_num.setText(String(display - 1));
            else this._streak_num.setText(String(display));
            this._best_label.setText(fmt(tr('DAILY_STREAK_BEST_FORMAT'), [int(data.best_streak)]));
            this._refresh_slots();
        },
        /** :566-580 — ô sắp điểm danh (SETTLE) để trống, luồng settle tự chạy CheckIn. */
        _refresh_slots: function () {
            var slots = STREAK('getWeekSlots', [], []) || [];
            var anim_idx = this._state === DisplayState.SETTLE ? this._new_checkin_index() : -1;
            for (var i = 0; i < this._slots.length; i++) {
                var s = slots[i], slot = slotObj(this._slots[i]);
                if (!s || !slot) continue;
                var slot_is_chest = i === this._slots.length - 1;
                slot.set_weekday(WEEKDAY_LABELS[int(s.weekday)]);
                if (i === anim_idx) slot.apply_static(false, slot_is_chest);
                else slot.apply_static(!!s.checked, slot_is_chest);
            }
        },
        /** :584-590 — ô sáng cuối cùng của tuần. */
        _new_checkin_index: function () {
            var slots = STREAK('getWeekSlots', [], []) || [], idx = -1;
            for (var i = 0; i < slots.length; i++) if (slots[i].checked) idx = i;
            return idx;
        },
        /** :596-619 */
        _refresh_encourage: function () {
            var info = this._resolve_encourage(), active = !isEmpty(info);
            this._apply_encourage_layout(active);
            setVis(this._enc_slot, active);
            if (!active) return;
            if (this._enc_cell === null) {
                this._enc_cell = this.create_child(ENC_CELL_SCENE);
                if (!this._enc_cell) {
                    log('StreakPage: tao cell khen that bai, ve bo cuc nhom control');
                    this._apply_encourage_layout(false);
                    setVis(this._enc_slot, false);
                    return;
                }
                var cn = this._enc_cell.node, prev = cn.gParent;
                if (prev) prev.gRemove(cn);                                             // remove_child (giữ node)
                real(this._enc_slot).gAdd(cn);
                cn.setProp('position', [0, 0]);
            }
            this._enc_cell.set_slot(int(info.slot), ab('daily_streak_encourage', 'has_cat', false));
            this._enc_cell.set_text(tr(String(info.name_key)), tr(String(info.body_key)));
        },
        /**
         * :624-644. Nhóm control daily_streak_encourage = 0 -> is_enabled() false -> {} (thanh khen không bao giờ hiện).
         * StreakEncourageData.resolve (core/streak_encourage_data.gd) không port vì không tới được.
         */
        _resolve_encourage: function () {
            if (!ab('daily_streak_encourage', 'is_enabled', false)) return {};
            if (this._state === DisplayState.MAIN && STREAK('canCheckinToday', [], true)) return {};
            var minute = int(STREAK('getLastCheckinMinute', [], -1));
            if (minute < 0) return {};
            logOnce('MDStreakPage: daily_streak_encourage != 0 -> StreakEncourageData chua port');
            return {};
        },
        /** :648-659 */
        _apply_encourage_layout: function (active) {
            var lay = active ? LAYOUT_ENC : LAYOUT_PLAIN, dy = lay.panel_dy, panels = [this._streak_panel, this._streak_panel2];
            for (var i = 0; i < panels.length; i++) setOffsetsY(panels[i], PANEL_BASE_TOP + dy, -PANEL_BASE_TOP + dy);
            setTopKeepHeight(this._icon_slot, lay.icon_top - dy);
            setCenterKeepHeight(this._num_group, lay.num_center - dy);
            setCenterKeepHeight(this._cur_streak_txt, lay.cur_center - dy);
            setTopKeepHeight(this._best_streak_group, lay.best_top - dy);
        },

        // ---------------------------------------------------------------- luồng điểm danh (coroutine)
        /** :682-688 */
        _run_settle_flow: function (slot_delay) {
            if (slot_delay === undefined) slot_delay = SETTLE_SLOT_DELAY;
            var revive = STREAK('getReviveAnim', [], {}) || {};
            if (String(dget(revive, 'kind', '')) === 'backfill') this._run_backfill_settle(revive, slot_delay);
            else this._run_normal_settle(slot_delay);
        },
        /**
         * :697-730 — đợi slot_delay; không rương: ô CheckIn + số chạy lên; có rương: anim Reward, nhận quà (trang AWARD),
         * đóng xong ô mới CheckIn.
         */
        _run_normal_settle: function (slot_delay) {
            var self = this, seq = this._seq, idx = this._new_checkin_index();
            if (idx < 0) return;
            var slot = slotObj(this._slots[idx]);
            if (!slot) return;
            var has_award = int(STREAK('getPendingShowUid', [], -1)) > 0;
            this._set_continue_enabled(false);
            MDUI.after(slot_delay, function () {
                if (!self._alive(seq)) return;
                if (!has_award) {
                    slot.play_checkin(false);
                    self._maybe_play_add();
                    STREAK('consumePendingShow');
                    self._set_continue_enabled(true);
                    return;
                }
                var dur = slot.play_checkin(true);
                MDUI.after(dur, function () {
                    if (!self._alive(seq)) return;
                    claimStreakReward();
                    STREAK('consumePendingShow');
                    slot.hide_chest();
                    slot.show_unchecked_dot();
                    self._await_reward_closed(function () {
                        if (!self._alive(seq)) return;
                        slot.play_checkin(false);
                        self._maybe_play_add();
                        self._set_continue_enabled(true);
                    });
                });
            });
        },
        /**
         * :742-809 — bù ngày bằng quảng cáo: các ô tuần này, ô rương (ngày chia hết 7, nhận quà), rồi tuần sau ở bảng 2 (anim
         * NewWeek), cuối cùng số chạy từ chuỗi trước khi bù tới chuỗi mới.
         */
        _run_backfill_settle: function (anim, _slot_delay) {
            var self = this, seq = this._seq;
            this._set_continue_enabled(false);
            var pre_cycle = int(dget(anim, 'pre_cycle', 0)), gained = int(dget(anim, 'gained', 1));
            var base_week = idiv(pre_cycle, CYCLE_LENGTH);
            var this_week = [], chest_day = -1, next_week = [], d;
            for (d = pre_cycle + 1; d < pre_cycle + gained + 1; d++) {
                if (d % CYCLE_LENGTH === 0) chest_day = d;
                else if (idiv(d - 1, CYCLE_LENGTH) === base_week) this_week.push(d);
                else next_week.push(d);
            }
            var final_streak = int(streakData().current_streak), pre_streak = final_streak - gained;
            var slotAt = function (list, day) { return slotObj(list[(day - 1) % CYCLE_LENGTH]); };
            var finish = function () {
                self._play_num_add_after(ADD_AFTER_CHECKIN, pre_streak, final_streak);
                STREAK('consumePendingShow');
                self._set_continue_enabled(true);
            };
            var nextWeek = function () {
                if (!next_week.length) { finish(); return; }
                MDUI.after(CHEST_CHECKIN_TO_NEWWEEK, function () {
                    if (!self._alive(seq)) return;
                    self._render_week_on(self._slots2, 0);
                    var p = playerOf(self._anim);
                    if (p && p.has('NewWeek')) p.play('NewWeek');
                    MDUI.after(NEWWEEK_TO_CHECKIN, function () {
                        if (!self._alive(seq)) return;
                        for (var i = 0; i < next_week.length; i++) { var s2 = slotAt(self._slots2, next_week[i]); if (s2) s2.play_checkin(false); }
                        finish();
                    });
                });
            };
            var chest = function () {
                var ci = (chest_day - 1) % CYCLE_LENGTH, cs = slotObj(self._slots[ci]);
                var dur = cs ? cs.play_checkin(true) : 0.0;
                MDUI.after(dur, function () {
                    if (!self._alive(seq)) return;
                    if (int(STREAK('getPendingShowUid', [], -1)) > 0) {
                        claimStreakReward();
                        if (cs) { cs.hide_chest(); cs.show_unchecked_dot(); }
                        self._await_reward_closed(function () {
                            if (!self._alive(seq)) return;
                            if (cs) cs.play_checkin(false);
                            nextWeek();
                        });
                        return;
                    }
                    nextWeek();
                });
            };
            MDUI.after(RECOVER_TO_CHECKIN, function () {
                if (!self._alive(seq)) return;
                for (var i = 0; i < this_week.length; i++) { var s1 = slotAt(self._slots, this_week[i]); if (s1) s1.play_checkin(false); }
                if (chest_day > 0) {
                    if (this_week.length) {
                        MDUI.after(CHECKIN_TO_CHEST, function () {
                            if (!self._alive(seq)) return;
                            chest();
                        });
                    } else chest();
                    return;
                }
                nextWeek();
            });
        },
        /** :813-815 */
        _maybe_play_add: function () {
            var to_val = int(streakData().current_streak);
            this._play_num_add_after(ADD_AFTER_CHECKIN, to_val - 1, to_val);
        },
        /** :820-824 */
        _play_num_add_after: function (delay, from_val, to_val) {
            var self = this, seq = this._seq;
            MDUI.after(delay, function () {
                if (!self._alive(seq)) return;
                self._play_num_add(from_val, to_val);
            });
        },
        /** :829-842 — anim Add đẩy số cũ lên, số mới vào; xong thì đặt số mới và RESET. */
        _play_num_add: function (from_val, to_val) {
            var p = this._num_anim ? playerOf(this._num_anim) : null;
            if (from_val <= 0 || !p || !p.has('Add')) {
                if (this._streak_num) this._streak_num.setText(String(to_val));
                return;
            }
            this._streak_num.setText(String(from_val));
            this._num_txt_new.setText(String(to_val));
            p.play('Add');
            var self = this, an = real(this._num_anim);
            onceFinished(an, function () {
                if (an._gdead) return;                                                  // is_instance_valid(_num_anim)
                self._streak_num.setText(String(to_val));
                self._reset_num();
            });
        },
        /** :848-851 */
        _reset_num: function () {
            var p = this._num_anim ? playerOf(this._num_anim) : null;
            if (p && p.has('RESET')) p.play('RESET');                                   // + advance(0)
        },
        _week_pos: function (cycle) { return posmod(cycle, CYCLE_LENGTH); },           // :856-857
        /** :865-871 */
        _render_week_on: function (target, filled, start_wd) {
            if (start_wd === undefined) start_wd = -1;
            var slots = STREAK('getWeekSlots', [], []) || [];
            for (var i = 0; i < target.length; i++) {
                var so = slotObj(target[i]);
                if (!so) continue;
                var is_chest_slot = i === target.length - 1;
                var wd = start_wd >= 0 ? (start_wd + i) % 7 : int(slots[i] ? slots[i].weekday : 0);
                so.set_weekday(WEEKDAY_LABELS[wd]);
                so.apply_static(i < filled, is_chest_slot);
            }
        },
        /** :875-876 — UIManager.await_hidden(UiName.AWARD). */
        _await_reward_closed: function (done) { MDUI.awaitHidden('award', done); },
        /** :882-884 */
        _set_continue_enabled: function (enabled) {
            if (this._claim_btn) this._claim_btn.setProp('mouse_filter', enabled ? MOUSE_FILTER_STOP : MOUSE_FILTER_IGNORE);
        },
        /** :889-891 */
        _set_go_to_play_enabled: function (enabled) {
            if (this._go_to_play_btn) this._go_to_play_btn.setProp('mouse_filter', enabled ? MOUSE_FILTER_STOP : MOUSE_FILTER_IGNORE);
        },
        /** :904-913 — LIT: chạm đầu tiên (sau anim Appear) thắp cuộn len, nuốt sự kiện. */
        _input: function (ev) {
            if (this.node._gdead) { if (typeof MDInput !== 'undefined') MDInput.removeInput(this); return false; }
            if (!this.is_showing() || this._state !== DisplayState.LIT || this._lit_consumed || !this._lit_enter_done) return false;
            if (!ev || ev.type !== 'press') return false;
            this._lit_consumed = true;
            this._light_up_to_settle();
            return true;                                                                // set_input_as_handled
        },
        /** :922-945 */
        _light_up_to_settle: function () {
            var icon_group = iconGroup(), p = playerOf(this._anim);
            var page_anim = String(ab('dailystreak_icon', 'page_lit_anim', '', icon_group) || '');
            if (page_anim === '' || !p || !p.has(page_anim)) page_anim = 'LightUp';
            var slot_delay = num(ab('dailystreak_icon', 'page_lit_slot_delay', -1.0, icon_group), -1.0);
            if (page_anim === 'LightUp' || slot_delay < 0.0) slot_delay = LIT_SLOT_DELAY;
            if (p && p.has(page_anim)) p.play(page_anim);
            haptic('STREAK_CHECK_IN');
            this._icon_loop_allowed = true;
            var icon = this._icon();
            if (icon) icon.play_checkin_anim(0.0);
            this._apply_state(DisplayState.SETTLE);
            this._run_settle_flow(slot_delay);
            // Tracker: bỏ (track_scr_show GAME_STREAK)
        },
        /** :949-951 */
        _on_back_pressed: function () {
            // Tracker: bỏ
            MDUI.hide('streak');
        },
        /** :954-957 */
        _on_continue_pressed: function () {
            // Tracker: bỏ
            haptic('STREAK_CONTINUE');
            MDUI.hide('streak');
        },
        /** :966-973 — chỉ có khi daily_streak 6 / 7 (nhóm control không hiện nút). */
        _on_go_to_play_pressed: function () {
            // Tracker: bỏ
            haptic('STREAK_GO_PLAY');
            MDUI.show('game', { level_index: GS('get_current_level', [], 1) });
            var home = MDUI.getUi('home');
            if (home && home.is_showing()) MDUI.hide('home');
            MDUI.hide('streak');
        }
    });
    MDLayout.script('scripts/module/daily_streak/view/streak_page.gd', Page);

    /** static open_main / open_lit / open_settle (:79-88) */
    function openWith(state) { var p = {}; p[PARAM_STATE] = state; return MDUI.show('streak', p); }
    function open_main() { return openWith(DisplayState.MAIN); }
    function open_lit() { return openWith(DisplayState.LIT); }
    function open_settle() { return openWith(DisplayState.SETTLE); }

    // ================================================================== StreakRevivePage (streak_revive_page.gd)
    var RevivePage = MDUI.page({
        _init: function () {
            var k = this.node.P.info_text_key;
            this.info_text_key = k !== undefined && k !== null ? String(k) : '';        // @export :17
        },
        /** @onready (:19-37) */
        _ready: function () {
            var n = this.node, self = this;
            this._info = n.find('%InfoText');
            this._sun_from_num = n.find('%SunFromNum');
            this._sun_to_num = n.find('%SunToNum');
            this._restore_btn = n.find('%RestoreBtn');
            this._give_up_btn = n.find('%GiveUpBtn');
            this._anim = n.find('AnimationPlayer');
            this._icon_from = n.find('Content/SunGroup/Sun2/SunImg');
            this._icon_to = n.find('Content/SunGroup/Sun1/SunImg');
            // UIFrameWindow._do_create (ui_frame_window.gd:113-119, :127-128): CloseBtn chưa có ai nối -> nối
            // _on_close_btn_pressed (trang này ghi đè: phát give_up_requested). Nối ở đây để MDUI không nối hide_ui.
            var cb = n.findChild('CloseBtn');
            if (cb && !cb.hasConn('pressed')) cb.on('pressed', function () { self._on_close_btn_pressed(); });
        },
        /** :39-41 */
        on_create: function () {
            var self = this;
            this._restore_btn.on('tag_pressed', function () { self._on_restore_pressed(); });
            this._give_up_btn.on('tag_pressed', function () { self._on_give_up_pressed(); });
        },
        /** :47-78 */
        on_show: function (params) {
            params = params || {};
            var from = dayIcon(this._icon_from), to = dayIcon(this._icon_to);
            if (from) from.refresh_group(true);
            if (to) to.refresh_group(false);
            this._icon_to.setProp('modulate:a', ab('dailystreak_icon', 'has_unchecked_art', true, iconGroup()) ? 1.0 : REVIVE_UNLIT_ALPHA);
            if (from) from.fit_uniform_height(REVIVE_ICON_BASE_HEIGHT, REVIVE_ICON_CENTER.slice());
            if (to) to.fit_uniform_height(REVIVE_ICON_BASE_HEIGHT, REVIVE_ICON_CENTER.slice());
            this._refresh_info(int(dget(params, 'info_days', 0)));
            if (has(params, 'from_streak')) this._sun_from_num.setText(String(params.from_streak));
            if (has(params, 'to_streak')) this._sun_to_num.setText(String(params.to_streak));
        },
        /** :83-85 */
        _refresh_info: function (streak_days) {
            if (this.info_text_key !== '' && this._info) this._info.setText(fmt(tr(this.info_text_key), [streak_days]));
        },
        /** :91-94 — phần đóng của GenericPopup (Mark -> hết) chạy xong MDUI mới ẩn trang. */
        on_hide: function (done) {
            var p = this._anim ? playerOf(this._anim) : null;
            if (!p || !p.has('GenericPopup')) { done(); return; }
            onceFinished(real(this._anim), done);
            p.playSection('GenericPopup', 'Mark', '');
        },
        _on_restore_pressed: function () { this.node.emit('restore_requested'); },    // :96-97
        _on_give_up_pressed: function () { this.node.emit('give_up_requested'); },    // :99-100
        _on_close_btn_pressed: function () { this.node.emit('give_up_requested'); }   // :105-106
    });
    MDLayout.script('scripts/module/daily_streak/view/streak_revive_page.gd', RevivePage);

    return {
        DisplayState: DisplayState, PARAM_STATE: PARAM_STATE, WEEKDAY_LABELS: WEEKDAY_LABELS,
        StreakPage: Page, StreakDaySlot: StreakDaySlot, StreakEncourageCell: StreakEncourageCell,
        StreakRevivePage: RevivePage,
        open_main: open_main, open_lit: open_lit, open_settle: open_settle,
        trackSetEnabled: trackSetEnabled
    };
})();
