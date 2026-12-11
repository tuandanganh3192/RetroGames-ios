// FILE: src/jsGames/Meowdoku/MDHomeCells.js
/**
 * MDHomeCells — các ô con (UIChildWindow) của trang chủ Meowdoku 1.19.1 + phần dùng chung của chúng. Mỗi script gốc đăng ký
 * bằng MDLayout.script(<.gd gốc>, Ctor) nên MDUI.create_child / MDLayout.instance dựng ra là có script:
 *   rank_activity/view/rank_activity_entry_cell.gd, rank_activity_entry_left_cell.gd, rank_activity_mini_entry_cell.gd
 *   daily_streak/view/streak_entry_cell.gd, streak_mini_entry_cell.gd, streak_entry_top_cell.gd, streak_day_icon.gd
 *   daily/view/daily_challenge_entry_cell.gd, daily_challenge_entry_left_cell.gd, dc_players_joined_row.gd
 * Dùng chung (tên gốc): ClockTicker (ui/clock_ticker.gd), DailyEntryState (daily/model/daily_entry_state.gd — trạng thái
 * ngày đọc MDSelect), RankOfflineOverlayHelper (rank_activity/view/rank_offline_overlay_helper.gd), StreakPage.open_main
 * (streak_page.gd:79-80), RankActivityManager.open_home_entry (rank_activity_manager.gd:514-540) +
 * get_pending_end_solo_podium (:442-456). Signal của RankActivityManager / StreakManager = MDRank.on / MDStreak.on (rankBus /
 * streakBus: Emitter, nối một lần cho mỗi bản MDRank / MDStreak — nạp lại CDN thì nối lại).
 * A/B chốt (control): dc_number=0 (không hàng "N players joined"), dc_costume=0 (không đầu mèo costume, không chơi lại DC),
 * dailystreak_icon=4 (cuộn len), peekaboo_cat=0 (bỏ play_peekaboo_feedback). Tracker: bỏ.
 */
var MDHomeCells = (function () {
    // ------------------------------------------------------------------ tiêm thời gian / ngẫu nhiên
    var _nowFn = function () { return Date.now(); };
    var _rand = Math.random;
    function setNow(fn) { _nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    function setRandom(fn) { _rand = typeof fn === 'function' ? fn : Math.random; }
    function now() { return _nowFn(); }

    // ------------------------------------------------------------------ tiện ích
    function log(s) { cc.log('MDHome ' + s); }
    function tr(k) { return MDData.tr(k); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function pad2(n) { n = Math.floor(n); return (n < 10 ? '0' : '') + n; }
    /** Node hiện tại của tham chiếu: chỗ giữ lười đã dựng -> node thật; không dựng thêm. */
    function cur(n) { return n && n.lazy && n.real ? n.real : n; }
    /** Node thật (dựng chỗ giữ lười nếu cần). */
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** is_instance_valid + is_inside_tree: node chưa chết và còn nối tới gốc cây MDUI. */
    function alive(n) {
        n = cur(n);
        if (!n || n.lazy || n._gdead) return false;
        if (typeof cc !== 'undefined' && cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(n)) return false;
        var r = MDUI.root();
        for (var p = n; p; p = p.gParent) if (p === r) return true;
        return false;
    }
    /** CanvasItem.visible (của chính node). */
    function isVis(n) { n = cur(n); return !!n && (n.lazy ? n.P.visible !== false : n.gvis); }
    function setVis(n, v) { if (n) n.setProp('visible', !!v); }
    function setText(n, s) { if (n) n.setText(s); }
    function txtOf(n) { n = cur(n); return !n ? '' : (n.lazy ? String(n.getProp('text') || '') : String(n.getText())); }
    function modOf(n) { var v = n.getProp('modulate'); return v && v.c ? v.c.slice() : [1, 1, 1, 1]; }
    // kiểu không phải CanvasItem gặp trong các scene này (child is CanvasItem)
    var NON_CI = { Node: 1, AnimationPlayer: 1, SpineAnimationTrack: 1, Timer: 1, AudioStreamPlayer: 1, AudioStreamPlayer2D: 1,
        CanvasLayer: 1, HTTPRequest: 1 };
    function isCI(n) { return !!n && !NON_CI[n.gType]; }
    /** get_children(): con trực tiếp (node thật hoặc chỗ giữ lười). */
    function kids(n) {
        n = cur(n);
        if (!n) return [];
        if (!n.lazy) return n.gChildren.slice();
        var out = [], ch = n.def.c || [];
        for (var i = 0; i < ch.length; i++) { var k = n.find(ch[i].n); if (k) out.push(cur(k)); }
        return out;
    }
    /** Theme font của Label / Button (theme_override_fonts/font; không có = Roboto 400). */
    function fontOf(n) {
        var v = n.get('theme_override_fonts/font'), r = v ? n.res(v) : null;
        return r && r.k === 'font' ? r : { w: 400 };
    }
    /** Font.get_string_size(s, LEFT, -1, fs).x */
    function strW(s, f, fs) { return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0); }
    function vib(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }
    function toast(msg, host) { if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(msg, host); }
    /** remove_child + add_child: node giữ nguyên (không cleanup của cocos — Spine con dùng scheduleUpdate). */
    function reparent(n, to) {
        n.retain();
        n.removeFromParent(false);
        if (n.gParent) n.gParent.gRemove(n);
        to.gAdd(n);
        n.release();
        n.applyZ();
    }
    /** signal.connect vĩnh viễn (không theo cửa sổ): bỏ qua khi node đã rời cây, tự gỡ khi node đã chết. */
    function connPerm(self, em, sig, fn) {
        var w = function () {
            if (!alive(self.node)) { if (self.node._gdead) em.off(sig, w); return; }
            fn.apply(self, arguments);
        };
        em.on(sig, w);
        return w;
    }
    /** _click_btn.button_down / button_up -> play_press_scale(self) / play_release_scale(self) (mọi ô). */
    function bindPress(self, btn) {
        btn = real(btn);
        if (!btn) return;
        btn.on('button_down', function () { self.play_press_scale(self.node); });
        btn.on('button_up', function () { self.play_release_scale(self.node); });
    }
    /** _format_hms (rank_activity_entry_cell.gd:148-150): "%02d:%02d:%02d" */
    function formatHms(sec) {
        sec = Math.max(0, Math.floor(sec));
        return pad2(sec / 3600) + ':' + pad2((sec % 3600) / 60) + ':' + pad2(sec % 60);
    }
    /** I18nFormat.percent (common/i18n_format.gd:17-24) — MDFx nếu có, không thì dạng tiếng Anh. */
    function percent(v, dec) {
        if (typeof MDFx !== 'undefined' && MDFx.I18nFormat) return MDFx.I18nFormat.percent(v, dec);
        return MDData.fmt('%.' + dec + 'f', [v]) + '%';
    }
    function hasRank() { return typeof MDRank !== 'undefined' && !!MDRank; }

    // ------------------------------------------------------------------ ClockTicker (ui/clock_ticker.gd, autoload)
    /**
     * second_tick(): lần đầu ở giây chẵn kế tiếp của đồng hồ máy (ceil(now + 0.001) - now, :23-25), sau đó Timer 1 s lặp
     * (:14-18, :26). Một bộ cho mỗi gốc MDUI (MDUI.init xoá timer). Có autoload chung MDClock thì dùng nó.
     */
    var _clk = null, _clkRoot = null;
    function clock() {
        if (typeof MDClock !== 'undefined' && MDClock && typeof MDClock.on === 'function') return MDClock;
        var r = MDUI.root();
        if (_clk && _clkRoot === r) return _clk;
        var em = new MDUI.Emitter(), t = now() / 1000;
        _clk = em;
        _clkRoot = r;
        MDUI.after(Math.ceil(t + 0.001) - t, function () {
            em.emit('second_tick');
            MDUI.after(1.0, function () { em.emit('second_tick'); }, 1.0);
        });
        return em;
    }

    // ------------------------------------------------------------------ signal RankActivityManager / StreakManager
    var _rk = { src: null, em: null }, _sk = { src: null, em: null };
    /** state_changed(state) / ranking_changed() / time_ticked(remaining_sec, expired) / settle_ready(result) / period_opened(n) */
    function rankBus() {
        if (!hasRank()) return _rk.em || (_rk.em = new MDUI.Emitter());
        if (_rk.src !== MDRank) {
            var em = new MDUI.Emitter();
            _rk.src = MDRank;
            _rk.em = em;
            MDRank.on(function (ev, p) {
                if (ev === 'save') return;
                if (ev === 'time_ticked') em.emit(ev, p ? p.remaining_sec | 0 : 0, !!(p && p.expired));
                else em.emit(ev, p);
            });
        }
        return _rk.em;
    }
    /** streak_updated(data) */
    function streakBus() {
        if (typeof MDStreak === 'undefined' || !MDStreak) return _sk.em || (_sk.em = new MDUI.Emitter());
        if (_sk.src !== MDStreak) {
            var em = new MDUI.Emitter();
            _sk.src = MDStreak;
            _sk.em = em;
            MDStreak.on(function (ev, p) { if (ev === 'streak_updated') em.emit(ev, p); });
        }
        return _sk.em;
    }

    // ------------------------------------------------------------------ RankActivityManager (phần MDRank chưa có)
    /**
     * get_pending_end_solo_podium() (rank_activity_manager.gd:442-456): {} gốc = null. Hạng 4-6 vừa chốt, chưa gấp mùa
     * (RankActivityConfig.is_end_solo_podium_rank). Chỉ chép trạng thái MDRank khi đang SETTLING.
     */
    function getPendingEndSoloPodium() {
        if (!hasRank() || MDRank.getStateId() !== MDRank.State.SETTLING) return null;
        var d = MDRank.getState();
        if (!d || !d.settled || d.reward_claimed || !(d.final_rank >= 4 && d.final_rank <= 6)) return null;
        return { rank: d.final_rank, awarded: false, is_first: false, collect_total: d.collect_total, group: d.group };
    }
    /**
     * open_home_entry() (rank_activity_manager.gd:514-540): chạm ô rank ở Home. done(bool) như giá trị trả của coroutine.
     * Mất mạng -> RANK_ACTIVITY_OFFLINE; chưa tham gia -> Home.request_rank_open_popup(); còn lại RANK_ACTIVITY_PAGE, đóng
     * xong chờ 2 khung rồi Home.request_rank_open_popup().
     */
    function openRankHomeEntry(done) {
        done = done || function () {};
        if (!hasRank() || !MDRank.hasHomeEntry()) { done(false); return; }
        if (!(typeof MDAds !== 'undefined' && MDAds.is_online ? MDAds.is_online() : true)) {
            MDUI.show('rank_activity_offline');
            MDUI.awaitHidden('rank_activity_offline', function () { done(true); });
            return;
        }
        var ask = function () {
            var home = MDUI.getUi('home');
            if (home && typeof home.request_rank_open_popup === 'function') home.request_rank_open_popup();
        };
        if (MDRank.getStateId() === MDRank.State.OPEN_NOT_JOINED) { ask(); done(true); return; }
        MDUI.show('rank_activity_page');
        MDUI.awaitHidden('rank_activity_page', function () {
            MDUI.after(0, function () { MDUI.after(0, function () { ask(); done(true); }); });
        });
    }

    // ------------------------------------------------------------------ StreakPage.open_main (streak_page.gd:29, :79-80)
    var StreakPage = {
        open_main: function () {
            var main = typeof MDStreak !== 'undefined' && MDStreak.DisplayState ? MDStreak.DisplayState.MAIN : 0;
            return MDUI.show('streak', { state: main });
        }
    };

    // ------------------------------------------------------------------ DailyEntryState (daily/model/daily_entry_state.gd)
    var MONTH_ABBR = ['', 'MONTH_ABBR_1', 'MONTH_ABBR_2', 'MONTH_ABBR_3', 'MONTH_ABBR_4', 'MONTH_ABBR_5', 'MONTH_ABBR_6',
        'MONTH_ABBR_7', 'MONTH_ABBR_8', 'MONTH_ABBR_9', 'MONTH_ABBR_10', 'MONTH_ABBR_11', 'MONTH_ABBR_12'];   // :27-29
    function dcCanReplay() {
        try { return typeof MDAB !== 'undefined' && MDAB.dc_costume ? !!MDAB.dc_costume.can_replay() : false; }
        catch (e) { return false; }
    }
    var DailyEntryState = {
        State: { LOCKED: 0, NORMAL: 1, DONE: 2, REPLAY: 3 },                           // :23
        UNLOCK_LEVEL: 21,                                                              // :25
        /** compute_state (:35-43) = MDSelect.dailyEntryState (MDSelect giữ ngày daily của GameState). */
        compute_state: function () {
            return typeof MDSelect !== 'undefined' ? MDSelect.dailyEntryState() : DailyEntryState.State.LOCKED;
        },
        can_replay_today: function () {                                                // :50-51
            return DailyEntryState.compute_state() === DailyEntryState.State.REPLAY && dcCanReplay();
        },
        is_done_like: function (s) { return s === DailyEntryState.State.DONE || s === DailyEntryState.State.REPLAY; },   // :57-58
        today_date_text: function () {                                                 // :62-64 "%s %d"
            var d = new Date(now());
            return tr(MONTH_ABBR[d.getMonth() + 1]) + ' ' + d.getDate();
        },
        countdown_text: function () {                                                  // :68-72 tới 0 giờ hôm sau
            var d = new Date(now());
            var r = 86400 - d.getHours() * 3600 - d.getMinutes() * 60 - d.getSeconds();
            return pad2(r / 3600) + ':' + pad2((r % 3600) / 60) + ':' + pad2(r % 60);
        },
        done_time_text: function () { return MDSelect.dailyDoneTimeText(); },          // :76-79
        done_rank_text: function () {                                                  // :84-87
            var t = MDSelect.dailyTopPercent();
            return MDData.fmt(tr('HOME_DAILY_TOP_PERCENT'), [percent(t.top, t.decimals)]);
        },
        /** handle_click(host, on_normal, on_replay) (:99-115). */
        handle_click: function (host, on_normal, on_replay) {
            var S = DailyEntryState.State;
            switch (DailyEntryState.compute_state()) {
                case S.LOCKED: toast('HOME_TOAST_DAILY_LOCKED', host); break;
                case S.DONE: toast('HOME_TOAST_DAILY_DONE', host); break;
                case S.REPLAY:
                    if (dcCanReplay() && typeof on_replay === 'function') on_replay();
                    else toast('HOME_TOAST_DAILY_DONE', host);
                    break;
                case S.NORMAL:
                    if (typeof on_normal === 'function') on_normal();
                    else MDUI.show('daily_game', {});
                    break;
            }
        },
        ensure_max_daily_advanced: function () { if (typeof MDSelect !== 'undefined') MDSelect.ensureMaxDailyAdvanced(); }   // :120-121
    };

    // ------------------------------------------------------------------ RankOfflineOverlayHelper
    var ORIG_MOD = '_rankOfflineOrigMod';                                              // _ORIG_MOD_META (:24)
    var RankOfflineOverlayHelper = {
        is_offline_mode: function () {                                                 // :29-30
            return !(typeof MDAds !== 'undefined' && MDAds.is_online ? MDAds.is_online() : true);
        },
        /** attach(parent, wifi_size) (:36-58): phủ kín cha, bỏ chạm, ẩn sẵn; WifiIcon vuông wifi_size ở giữa. */
        attach: function (parent, wifi_size) {
            var p = real(parent), ov = MDLayout.instance('rank_offline_overlay', p);
            if (!ov) return null;
            ov.setProp('anchor_left', 0); ov.setProp('anchor_top', 0); ov.setProp('anchor_right', 1); ov.setProp('anchor_bottom', 1);
            ov.setProp('offset_left', 0); ov.setProp('offset_top', 0); ov.setProp('offset_right', 0); ov.setProp('offset_bottom', 0);
            ov.P.mouse_filter = 2;
            ov.mouse = 2;
            ov.setVisibleG(false);
            var wifi = real(ov.find('WifiIcon')), half = wifi_size / 2.0;
            if (wifi) {
                wifi.setProp('custom_minimum_size', [wifi_size, wifi_size]);
                wifi.setProp('offset_left', -half); wifi.setProp('offset_top', -half);
                wifi.setProp('offset_right', half); wifi.setProp('offset_bottom', half);
            }
            ov._anchorLayout();
            ov.layoutTree();
            return ov;
        },
        /** refresh(overlay, is_offline) (:64-86): hiện lớp phủ + tối các anh em x0.4 (nhớ modulate cũ), online thì trả lại. */
        refresh: function (ov, off) {
            if (!ov) return;
            ov.setVisibleG(!!off);
            var par = ov.gParent;
            if (!par) return;
            var ch = kids(par);
            for (var i = 0; i < ch.length; i++) {
                var ci = ch[i];
                if (ci === ov || !isCI(ci)) continue;
                if (off) {
                    if (ci[ORIG_MOD] === undefined) {
                        var m = modOf(ci);
                        ci[ORIG_MOD] = m;
                        ci.setProp('modulate', { c: [m[0] * 0.4, m[1] * 0.4, m[2] * 0.4, m[3]] });
                    }
                } else if (ci[ORIG_MOD] !== undefined) {
                    ci.setProp('modulate', { c: ci[ORIG_MOD] });
                    delete ci[ORIG_MOD];
                }
            }
        }
    };
    var ROH = RankOfflineOverlayHelper;

    // ------------------------------------------------------------------ rương top 3 (Spine) của ô rank
    var CHEST_SKIN_BY_RANK = { 1: 'RankBox3', 2: 'RankBox2', 3: 'RankBox1' };       // rank_activity_entry_cell.gd:21
    /** _apply_chest_skin + _play_chest_idle (rank_activity_entry_cell.gd:115-136). */
    function applyChestSkin(sp, rank) {
        if (!sp) return;
        var skin = CHEST_SKIN_BY_RANK[Math.max(1, Math.min(3, rank | 0))] || 'RankBox1';
        var sk = typeof sp.get_skeleton === 'function' ? sp.get_skeleton() : null;
        if (!sk) return;
        sk.set_skin_by_name(skin);
        sk.set_slots_to_setup_pose();
        sp.update_skeleton(0.0);
        var st = typeof sp.get_animation_state === 'function' ? sp.get_animation_state() : null;
        if (st) st.set_animation('Idle', true, 0);
    }

    // ================================================================== StreakDayIcon (daily_streak/view/streak_day_icon.gd)
    var UNCHECKED_CHILD = 'Unchecked', EFFECT_NODE = 'EffectErupt', CANVAS_SIZE = 512.0;   // :27, :30, :183
    function iconCfg() { return MDAB.dailystreak_icon; }
    function iconGroup() { return typeof MDStreak !== 'undefined' && MDStreak ? MDStreak.getEffectiveIconGroup() : -1; }
    function animOf(n) { n = real(n); return n ? n.anim() : null; }
    function StreakDayIcon(node) {
        this.node = node;
        var P = node.P;
        this.auto_idle_loop = P.auto_idle_loop !== false;                             // @export :34
        this.is_checked_state = P.is_checked_state !== false;                         // :39
        this.owns_checked_visual = P.owns_checked_visual !== false;                   // :47
        this._forms = null;
        this._anim = null;              // AnimationPlayer (node) của dạng đang hiện
        this._active_form = null;
        this._lighting_up = false;
    }
    StreakDayIcon.prototype = {
        _ready: function () {                                                         // :49, :70-71
            this._forms = this.node.find('Control');
            this._apply_group();
        },
        /** play_checkin_anim(start_delay) (:85-139) — coroutine: done() khi xong. */
        play_checkin_anim: function (start_delay, done) {
            var self = this, cfg = iconCfg(), group = iconGroup(), name = cfg.checkin_anim(group), ap = this._anim;
            var fin = function () { if (done) done(); };
            var p = ap ? animOf(ap) : null;
            if (!p || !p.has(name)) { log('StreakDayIcon: nhom ' + group + ' khong co anim ' + name); fin(); return; }
            this._lighting_up = true;
            var go = function () {
                p.play(name);
                var idle = cfg.idle_loop_anim(group);
                if (idle === '') {
                    var hold = p.length(name);
                    var end = function () { if (ap === self._anim) self._lighting_up = false; fin(); };
                    if (hold > 0) MDUI.after(hold, end); else end();
                    return;
                }
                var next = function () {
                    if (alive(self.node) && ap === self._anim && p.has(idle)) { p.play(idle); self.flush_pose(); }
                    self._lighting_up = false;
                    fin();
                };
                var delay = cfg.idle_loop_delay(group);
                if (delay > 0) { MDUI.after(delay, next); return; }
                var apn = real(ap), fn = function () { apn.off('animation_finished', fn); next(); };
                apn.on('animation_finished', fn);
            };
            if (start_delay > 0) {
                MDUI.after(start_delay, function () {
                    if (!alive(self.node) || ap !== self._anim) { self._lighting_up = false; fin(); return; }
                    go();
                });
            } else go();
        },
        refresh_group: function (checked) {                                           // :148-150
            this.is_checked_state = checked !== false;
            this._apply_group();
        },
        /** fit_design(base_height, center = INF, per_state) (:166-170): center null = INF. Trả [w, h]. */
        fit_design: function (base_height, center, per_state) {
            var cfg = iconCfg(), group = iconGroup();
            var want_h = cfg.design_icon_size(group)[1] * (base_height / cfg.DESIGN_BASE_HEIGHT);
            return this._fit_height(want_h, center, per_state);
        },
        fit_uniform_height: function (height, center, per_state) { return this._fit_height(height, center, per_state); },   // :178-179
        fit_canvas: function (canvas_height, center) {                                // :192-200
            var k = canvas_height / CANVAS_SIZE;
            this.node.setScaleG(k, k);
            real(this._forms).setPos(0, 0);
            var got = [CANVAS_SIZE * k, CANVAS_SIZE * k];
            if (center) this.node.setPos(center[0] - got[0] * 0.5, center[1] - got[1] * 0.5);
            return got;
        },
        _fit_height: function (target_height, center, per_state) {                   // :210-236
            var cfg = iconCfg(), group = iconGroup(), r = cfg.canvas_content_rect(group);
            var k = target_height / r[3];
            this.node.setScaleG(k, k);
            real(this._forms).setPos(-r[0], -r[1]);
            var got = [r[2] * k, r[3] * k], mid = [r[2] * 0.5, r[3] * 0.5];
            if (per_state) { var c0 = cfg.canvas_content_center(group); mid = [c0[0] - r[0], c0[1] - r[1]]; }
            if (center) this.node.setPos(center[0] - mid[0] * k, center[1] - mid[1] * k);
            else if (per_state) this.node.setPos(got[0] * 0.5 - mid[0] * k, got[1] * 0.5 - mid[1] * k);
            return got;
        },
        /** flush_pose (:248-252): advance(0) = áp lại tư thế ở vị trí hiện tại. */
        flush_pose: function () {
            if (!this.node.isVisibleInTree() || !this._active_form) return;
            var n = cur(this._anim);
            if (n && !n.lazy && n._player && n._player.isPlaying()) n._player.seek(n._player.t, true);
        },
        reset_icon: function () {                                                     // :257-270
            if (!this._anim) return;
            var p = animOf(this._anim);
            if (!p.has('RESET')) { p.stop(); return; }
            p.play('RESET');                                                          // + advance(0): MDAnim áp ngay khi play
        },
        _apply_group: function () {                                                   // :275-308
            var cfg = iconCfg(), group = iconGroup(), want = cfg.icon_node_name(group), names = cfg.all_form_node_names();
            var forms = cur(this._forms);
            this._active_form = null;
            for (var i = 0; i < names.length; i++) {
                var child = forms ? forms.find(names[i]) : null;
                if (!child || !isCI(child)) continue;
                var hit = names[i] === want;
                child.setProp('visible', hit);
                if (hit) this._active_form = cur(child);
            }
            if (!this._active_form) {
                this._anim = null;
                log('StreakDayIcon: nhom ' + group + ' khong co dang ' + want);
                return;
            }
            this._anim = this._active_form.find('AnimationPlayer');
            if (!this._anim) log('StreakDayIcon: dang ' + want + ' khong co AnimationPlayer');
            this._apply_checked_state();
            this._apply_idle_state();
            this.flush_pose();
        },
        _apply_idle_state: function () {                                              // :316-360
            if (this._lighting_up || !this._anim) return;
            var cfg = iconCfg(), group = iconGroup(), idle = cfg.idle_loop_anim(group), p = animOf(this._anim);
            if (this.is_checked_state) {
                if (idle !== '' && p.has(idle) && this.auto_idle_loop) { p.play(idle); return; }
                p.stop();
                this._apply_checked_state();
                return;
            }
            var un = cfg.unchecked_anim(group);
            if (un !== '' && p.has(un)) { p.play(un); return; }
            if (!this.owns_checked_visual && !cfg.has_unchecked_art(group)) {
                p.stop();
                this._force_checked_art();
                return;
            }
            if (p.has('RESET')) p.play('RESET'); else p.stop();
        },
        _apply_checked_state: function () {                                           // :364-408
            var af = this._active_form;
            if (!af || this._lighting_up) return;
            var cfg = iconCfg(), g = iconGroup();
            if (cfg.has_unchecked_art(g)) {
                this._switch_unchecked_child();
                af.setProp('modulate:a', this.owns_checked_visual && !this.is_checked_state ? cfg.unchecked_alpha(g) : 1.0);
                return;
            }
            if (!this.owns_checked_visual) {
                if (af.find(UNCHECKED_CHILD)) this._force_checked_art();
                return;
            }
            if (af.find(UNCHECKED_CHILD)) {
                this._switch_unchecked_child();
                af.setProp('modulate:a', 1.0);
            } else af.setProp('modulate:a', this.is_checked_state ? 1.0 : cfg.unchecked_alpha(iconGroup()));
        },
        _switch_unchecked_child: function () {                                        // :420-438
            var ch = kids(this._active_form);
            for (var i = 0; i < ch.length; i++) {
                var ci = ch[i];
                if (!isCI(ci)) continue;
                if (ci.gName === EFFECT_NODE || ci.gType === 'CPUParticles2D') {
                    ci.setProp('visible', true);
                    ci.setProp('modulate:a', 1.0);
                    continue;
                }
                var is_unchecked = ci.gName === UNCHECKED_CHILD;
                ci.setProp('visible', true);
                ci.setProp('modulate:a', is_unchecked !== this.is_checked_state ? 1.0 : 0.0);
            }
        },
        _force_checked_art: function () {                                             // :450-460
            if (!this._active_form) return;
            var ch = kids(this._active_form);
            for (var i = 0; i < ch.length; i++) {
                var ci = ch[i];
                if (!isCI(ci) || ci.gName === EFFECT_NODE || ci.gType === 'CPUParticles2D') continue;
                ci.setProp('visible', true);
                ci.setProp('modulate:a', ci.gName === UNCHECKED_CHILD ? 0.0 : 1.0);
            }
        }
    };
    MDLayout.script('scripts/module/daily_streak/view/streak_day_icon.gd', StreakDayIcon);
    /** Đối tượng StreakDayIcon của node DayIcon (script đăng ký ở trên). */
    function dayIconOf(n) {
        n = real(n);
        if (!n) return null;
        if (!n.sobj) { n.sobj = new StreakDayIcon(n); n.sobj._ready(); }
        return n.sobj;
    }

    // ================================================================== DcPlayersJoinedRow (daily/view/dc_players_joined_row.gd)
    function DcPlayersJoinedRow(node) {
        this.node = node;
        this.avatar_textures = (node.P.avatar_textures || []).slice();               // @export :45 ([{$}])
        this._follow_host = null;
        this._base_font_size = 0;
        this._count_label = null;
        this._avatar_stack = null;
        this._avatar_rects = [];
    }
    DcPlayersJoinedRow.prototype = {
        _ready: function () {                                                         // :16-23
            var n = this.node;
            this._count_label = n.find('CountLabel');
            this._avatar_stack = n.find('AvatarStack');
            this._avatar_rects = [n.find('AvatarStack/Avatar0'), n.find('AvatarStack/Avatar1'), n.find('AvatarStack/Avatar2'),
                n.find('AvatarStack/Avatar3')];
        },
        /** follow_host(host) (:66-74): mỗi khung chép modulate + z hiệu dụng của host (null = thôi). */
        follow_host: function (host) {
            var self = this;
            this._follow_host = host || null;
            this.node.setProcess(host ? function () { self._process(); } : null);
            if (host) this._sync_from_host();
        },
        _process: function () {                                                       // :77-81
            if (!this._follow_host || this._follow_host._gdead) { this.node.setProcess(null); return; }
            this._sync_from_host();
        },
        sync_now: function () {                                                       // :87-90
            if (!this._follow_host || this._follow_host._gdead) return;
            this._sync_from_host();
        },
        _sync_from_host: function () {                                                // :93-95
            this.node.setProp('modulate', { c: cur(this._follow_host).gmod.slice() });
            this.node.setZ(this._host_effective_z());
        },
        _host_effective_z: function () {                                              // :101-109
            var z = 0;
            for (var c = cur(this._follow_host); c; c = c.gParent) {
                if (c.isLayer) break;
                z += c.gz || 0;
                if (!c.gzRel) break;
            }
            return z;
        },
        /**
         * refresh(state) (:117-141). AB dc_number: chỉ nhánh control (0) — AB-CONFIG.md chốt dc_number=0 nên
         * is_count_visible() luôn false -> ẩn hàng (:118-120); nhánh đếm (DcPlayersCount + BBCode + co chữ :121-141) không port.
         */
        refresh: function (state) {
            this.node.setProp('visible', false);
            if (MDAB.dc_number.is_count_visible() && state !== DailyEntryState.State.LOCKED) log('dc_number != 0: hang dem nguoi choi chua port');
        },
        roll_avatars: function () {                                                   // :177-183
            if (this.avatar_textures.length < this._avatar_rects.length) return;
            var pool = this.avatar_textures.slice();
            for (var i = pool.length - 1; i >= 1; i--) {                              // Array.shuffle (Fisher-Yates từ cuối)
                var j = Math.min(i, Math.floor(_rand() * (i + 1))), t = pool[i];
                pool[i] = pool[j];
                pool[j] = t;
            }
            for (var k = 0; k < this._avatar_rects.length; k++) if (this._avatar_rects[k]) this._avatar_rects[k].setProp('texture', pool[k]);
        }
    };
    MDLayout.script('scripts/module/daily/view/dc_players_joined_row.gd', DcPlayersJoinedRow);
    /** Đối tượng DcPlayersJoinedRow của node hàng (ẩn sẵn trong .tscn = chỗ giữ lười: dựng thật để có script). */
    function playersRowOf(n) {
        n = real(n);
        if (!n) return null;
        if (!n.sobj) { n.sobj = new DcPlayersJoinedRow(n); n.sobj._ready(); }
        return n.sobj;
    }

    // ================================================================== ô bảng xếp hạng to / nhỏ
    /** rank_activity_entry_cell.gd (P.countdown = StateActive/Countdown/CountdownBox/CountdownText, wifi 200) và
     * rank_activity_mini_entry_cell.gd (StateActive/Countdown/CountdownText, wifi 100): cùng logic. */
    function rankEntryCell(P) {
        return MDUI.page({
            _init: function () {
                this._offline_overlay = null;
                this._offline_snapshot = false;
                this._on_tick_fn = this._on_tick.bind(this);
            },
            _ready: function () {
                var n = this.node;
                this._state_open = n.find('StateOpen');
                this._state_active = n.find('StateActive');
                this._chest_sprite = n.find('StateOpen/ChestSwitch/SpineSprite');
                this._rank_medal = n.find('StateActive/Rank');
                this._rank_label = n.find('StateActive/Rank/99');
                this._countdown_label = n.find(P.countdown);
                this._click_btn = n.find('ClickBtn');
            },
            on_create: function () {
                var bus = rankBus();
                connPerm(this, bus, 'state_changed', this._on_state_changed);
                connPerm(this, bus, 'ranking_changed', this._on_ranking_changed);
                bindPress(this, this._click_btn);
                this._offline_overlay = ROH.attach(this.node, P.wifi);
            },
            on_show: function () {
                var ck = clock();
                if (!ck.has('second_tick', this._on_tick_fn)) this.connect_managed(ck, 'second_tick', this._on_tick_fn);
                this._offline_snapshot = ROH.is_offline_mode();
                this._refresh();
            },
            _on_state_changed: function () { this._refresh(); },
            _on_ranking_changed: function () { this._update_rank(); },
            _on_tick: function () {
                if (this._offline_snapshot) return;
                if (isVis(this._state_active)) setText(this._countdown_label, formatHms(MDRank.getRemainingSec()));
            },
            _refresh: function () {
                var pending = MDRank.getPendingReward(), pr = !!pending;
                setVis(this._state_open, pr);
                setVis(this._state_active, !pr);
                if (isVis(this._state_open)) this._apply_chest(num(pending.rank, 1) | 0);
                if (isVis(this._state_active)) {
                    this._update_rank();
                    setText(this._countdown_label, formatHms(MDRank.getRemainingSec()));
                    if (this._offline_snapshot) {
                        setText(this._countdown_label, '--');
                        setVis(this._rank_medal, false);
                    }
                }
                ROH.refresh(this._offline_overlay, this._offline_snapshot);
            },
            _apply_chest: function (rank) { setVis(this._chest_sprite, true); this._apply_chest_skin(rank); },
            _apply_chest_skin: function (rank) { applyChestSkin(cur(this._chest_sprite), rank); },
            _update_rank: function () {
                var has = MDRank.isJoined() && MDRank.getCollectTotal() > 0;
                setVis(this._rank_medal, has);
                if (has) setText(this._rank_label, String(MDRank.getPlayerRank()));
            },
            _format_hms: formatHms,
            _on_click_pressed: function () {
                vib('RANK_ENTRY_CLICK');
                this._update_rank();
                openRankHomeEntry();
            }
            // play_peekaboo_feedback / _spawn_peekaboo_burst: peekaboo_cat=0, bỏ
        });
    }
    var RankEntryCell = rankEntryCell({ countdown: 'StateActive/Countdown/CountdownBox/CountdownText', wifi: 200.0 });
    var RankMiniEntryCell = rankEntryCell({ countdown: 'StateActive/Countdown/CountdownText', wifi: 100.0 });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_entry_cell.gd', RankEntryCell);
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_mini_entry_cell.gd', RankMiniEntryCell);

    // ================================================================== ô bảng xếp hạng bên trái (rank_activity_entry_left_cell.gd)
    var RankLeftEntryCell = MDUI.page({
        _init: function () {
            this._offline_overlay = null;
            this._offline_snapshot = false;
            this._on_tick_fn = this._on_tick.bind(this);
        },
        _ready: function () {                                                         // :35-45
            var n = this.node;
            this._state_open = n.find('Root/StateOpen');
            this._state_active = n.find('Root/StateActive');
            this._podium = n.find('Root/Podium');
            this._stars_top = n.find('Root/StarsTop');
            this._chest_sprite = n.find('Root/ChestSwitch/SpineSprite');
            this._rank = n.find('Root/Rank');
            this._rank_label = n.find('Root/Rank/RankText');
            this._countdown_label = n.find('Root/StateActive/CountdownText');
            this._click_btn = n.find('ClickBtn');
        },
        on_create: function () {                                                      // :51-57
            var bus = rankBus();
            connPerm(this, bus, 'state_changed', this._on_state_changed);
            connPerm(this, bus, 'ranking_changed', this._on_ranking_changed);
            bindPress(this, this._click_btn);
            this._offline_overlay = ROH.attach(this.node, 110.0);
        },
        on_show: function () {                                                        // :60-67
            var ck = clock();
            if (!ck.has('second_tick', this._on_tick_fn)) this.connect_managed(ck, 'second_tick', this._on_tick_fn);
            this._offline_snapshot = ROH.is_offline_mode();
            this._refresh();
        },
        _on_state_changed: function () { this._refresh(); },
        _on_ranking_changed: function () { this._update_rank(); },
        _on_tick: function () {                                                       // :80-84
            if (this._offline_snapshot) return;
            if (isVis(this._state_active)) setText(this._countdown_label, formatHms(MDRank.getRemainingSec()));
        },
        _refresh: function () {                                                       // :91-109
            var pending = MDRank.getPendingReward(), pr = !!pending;
            setVis(this._state_open, pr);
            setVis(this._state_active, !pr && !this._offline_snapshot);
            setVis(this._podium, !pr);
            if (this._stars_top) this._stars_top.setProp('emitting', !this._offline_snapshot);
            if (pr) this._apply_chest(num(pending.rank, 1) | 0);
            else setVis(this._chest_sprite, false);
            this._update_rank();
            if (isVis(this._state_active)) setText(this._countdown_label, formatHms(MDRank.getRemainingSec()));
            if (this._offline_snapshot) setVis(this._rank, false);
            ROH.refresh(this._offline_overlay, this._offline_snapshot);
        },
        _apply_chest: function (rank) { setVis(this._chest_sprite, true); this._apply_chest_skin(rank); },   // :113-116
        _apply_chest_skin: function (rank) { applyChestSkin(cur(this._chest_sprite), rank); },              // :121-141
        _update_rank: function () {                                                   // :149-156
            var has = MDRank.getPendingReward() === null && MDRank.isJoined() && MDRank.getCollectTotal() > 0;
            setVis(this._rank, has);
            if (has) setText(this._rank_label, String(MDRank.getPlayerRank()));
        },
        _format_hms: formatHms,
        _on_click_pressed: function () {                                              // :164-170
            vib('RANK_ENTRY_CLICK');
            openRankHomeEntry();
        }
        // play_peekaboo_feedback / _spawn_peekaboo_burst (:184-210): peekaboo_cat=0, bỏ
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_entry_left_cell.gd', RankLeftEntryCell);

    // ================================================================== ô chuỗi ngày to / nhỏ
    var SHINE_MOD_THEMED = [1.0, 1.0, 1.0, 120.0 / 255.0];                           // streak_entry_cell.gd:27
    /**
     * streak_entry_cell.gd (to: icon cao 296.96 / len 299, tâm (229, 278)) và streak_mini_entry_cell.gd (nhỏ: 163 / len 160,
     * tâm (313.98, 313.33)). P: đường dẫn node + kích thước; iconFirst = thứ tự _refresh của bản nhỏ (icon trước ánh sáng).
     */
    function streakEntryCell(P) {
        return MDUI.page({
            _init: function () { this._shine_mod_default = [1, 1, 1, 1]; },
            _ready: function () {
                var n = this.node;
                this._state_checked = n.find(P.checked);
                this._state_unchecked = n.find(P.unchecked);
                this._shine = n.find(P.shine);
                this._shine_particle = n.find(P.shineParticle);
                this._shine_mod_default = modOf(this._shine_particle);              // @onready _shine_particle.modulate
                this._day_icon_node = n.find(P.dayIcon);
                this._count_txt = n.find(P.count);
                this._click_btn = n.find('ClickBtn');
            },
            on_create: function () {
                connPerm(this, streakBus(), 'streak_updated', this._on_streak_updated);
                bindPress(this, this._click_btn);
            },
            on_show: function () { this._refresh(); },
            _on_streak_updated: function () { this._refresh(); },
            _refresh: function () {
                var checked = !MDStreak.canCheckinToday(), icon = dayIconOf(this._day_icon_node);
                setVis(this._state_checked, checked);
                setVis(this._state_unchecked, !checked);
                if (!P.iconFirst) this._apply_shine(checked);
                icon.refresh_group(checked);
                icon.fit_uniform_height(this._resolve_icon_height(checked), this._resolve_icon_center(checked), true);
                if (P.iconFirst) this._apply_shine(checked);
                setText(this._count_txt, String(MDStreak.getDisplayStreak()));
            },
            _apply_shine: function (checked) {
                setVis(this._shine, checked);
                if (this._shine_particle) this._shine_particle.setProp('modulate', { c: this._resolve_shine_modulate() });
            },
            _resolve_icon_height: function () {
                return iconGroup() === MDAB.dailystreak_icon.VALUE_WOOL ? P.heightWool : P.height;
            },
            _resolve_shine_modulate: function () {
                return iconGroup() === MDAB.dailystreak_icon.VALUE_SUN ? this._shine_mod_default.slice() : SHINE_MOD_THEMED.slice();
            },
            _resolve_icon_center: function () { return P.center.slice(); },
            reset_icon: function () {
                var icon = dayIconOf(this._day_icon_node);
                icon.reset_icon();
                icon.refresh_group(false);
            },
            _on_click_pressed: function () {
                vib('STREAK_ENTRY_CLICK');
                StreakPage.open_main();
            }
        });
    }
    var StreakEntryCell = streakEntryCell({                                           // streak_entry_cell.gd:4-41, :72-130
        checked: 'StreakEntryImg/StateChecked', unchecked: 'StreakEntryImg/StateUnchecked', shine: 'StreakEntryImg/Visual',
        shineParticle: 'StreakEntryImg/Visual/ShineAddLoop', dayIcon: 'StreakEntryImg/DayIcon', count: 'CountBadge/CountTxt',
        height: 296.96, heightWool: 299.0, center: [229.0, 278.0], iconFirst: false
    });
    var StreakMiniEntryCell = streakEntryCell({                                       // streak_mini_entry_cell.gd:7-26, :47-100
        checked: 'Content/StateChecked', unchecked: 'Content/StateUnchecked', shine: 'Content/Bg/Bg/Particle',
        shineParticle: 'Content/Bg/Bg/Particle/ShineAddLoop', dayIcon: 'Content/DayIcon', count: 'Content/CheckinCount/Count',
        height: 163.0, heightWool: 160.0, center: [313.98, 313.33], iconFirst: true
    });
    MDLayout.script('scripts/module/daily_streak/view/streak_entry_cell.gd', StreakEntryCell);
    MDLayout.script('scripts/module/daily_streak/view/streak_mini_entry_cell.gd', StreakMiniEntryCell);

    // ================================================================== ô chuỗi ngày trên đỉnh (streak_entry_top_cell.gd)
    var StreakEntryTopCell = MDUI.page({
        _ready: function () {                                                         // :19-22
            var n = this.node;
            this._icon_slot = n.find('Root/Content/IconSlot');
            this._day_icon_node = n.find('Root/Content/IconSlot/DayIcon');
            this._count_txt = n.find('Root/Content/CountTxt');
            this._click_btn = n.find('ClickBtn');
        },
        on_create: function () {                                                      // :25-30
            connPerm(this, streakBus(), 'streak_updated', this._on_streak_updated);
            bindPress(this, this._click_btn);
        },
        on_show: function () { this._refresh(); },                                   // :33-35
        _on_streak_updated: function () { this._refresh(); },
        _refresh: function () {                                                       // :46-56
            var checked = !MDStreak.canCheckinToday(), icon = dayIconOf(this._day_icon_node);
            icon.refresh_group(checked);
            this._icon_slot.setProp('custom_minimum_size', icon.fit_design(70.0, null, true));
            setText(this._count_txt, String(MDStreak.getDisplayStreak()));
        },
        reset_icon: function () {                                                     // :62-64
            var icon = dayIconOf(this._day_icon_node);
            icon.reset_icon();
            icon.refresh_group(false);
        },
        _on_click_pressed: function () {                                              // :67-70
            vib('STREAK_ENTRY_CLICK');
            StreakPage.open_main();
        }
    });
    MDLayout.script('scripts/module/daily_streak/view/streak_entry_top_cell.gd', StreakEntryTopCell);

    // ================================================================== ô thử thách ngày (daily_challenge_entry_cell.gd)
    /** Chạm ô DC (daily_challenge_entry_cell.gd:85-93 / _left_cell.gd:75-83): vào DAILY_GAME rồi ẩn HOME; chơi lại qua MDDcReplayFlow. */
    function dcCellClick(host) {
        DailyEntryState.handle_click(host, function () {
            MDUI.show('daily_game', {});
            MDUI.hide('home');
        }, function () {
            MDDcReplayFlow.open_confirm(host, function () {
                MDUI.show('daily_game', MDDcReplayFlow.enter_params());
                MDUI.hide('home');
            });
        });
    }
    var DailyChallengeEntryCell = MDUI.page({
        _init: function () { this._refresh_fn = this._refresh.bind(this); },
        _ready: function () {                                                         // :21-32
            var n = this.node;
            this._state_normal = n.find('DcEntryImg/StateNormal');
            this._state_locked = n.find('DcEntryImg/StateLocked');
            this._state_done = n.find('DcEntryImg/StateDone');
            this._normal_date = n.find('DcEntryImg/StateNormal/Jun3Txt');
            this._normal_time = n.find('DcEntryImg/StateNormal/CountdownGroup/Countdown/TimeTxt');
            this._done_date = n.find('DcEntryImg/StateDone/Jun3Txt');
            this._done_time = n.find('DcEntryImg/StateDone/CountdownGroup/Countdown/TimeTxt');
            this._done_rank = n.find('DcEntryImg/StateDone/ActionBtn/TOP90Txt');
            this._unlock_label = n.find('DcEntryImg/StateLocked/LockGroup/UnlockAtLv21Txt');
            this._click_btn = n.find('ClickBtn');
            this._players_row = n.find('PlayersJoinedRow');
        },
        on_create: function () { bindPress(this, this._click_btn); },               // :35-38
        on_show: function () {                                                        // :41-47
            this.connect_managed(clock(), 'second_tick', this._refresh_fn);
            this.roll_players_avatars();
            this._refresh();
        },
        _refresh: function () {                                                       // :51-69
            var S = DailyEntryState.State, s = DailyEntryState.compute_state();
            setVis(this._state_normal, s === S.NORMAL);
            setVis(this._state_locked, s === S.LOCKED);
            setVis(this._state_done, DailyEntryState.is_done_like(s));
            if (s === S.NORMAL) {
                setText(this._normal_date, DailyEntryState.today_date_text());
                setText(this._normal_time, DailyEntryState.countdown_text());
            } else if (s === S.LOCKED) {
                setText(this._unlock_label, MDData.fmt(tr('DAILY_CHALLENGE_UNLOCK_AT'), [DailyEntryState.UNLOCK_LEVEL]));
            } else if (DailyEntryState.is_done_like(s)) {
                setText(this._done_date, DailyEntryState.today_date_text());
                setText(this._done_time, DailyEntryState.done_time_text());
                setText(this._done_rank, DailyEntryState.done_rank_text());
            }
            playersRowOf(this._players_row).refresh(s);
        },
        roll_players_avatars: function () { playersRowOf(this._players_row).roll_avatars(); },   // :74-75
        _on_click_pressed: function () {                                              // :78-93
            vib('DAILY_ENTRY_CLICK');
            dcCellClick(this);
        }
    });
    MDLayout.script('scripts/module/daily/view/daily_challenge_entry_cell.gd', DailyChallengeEntryCell);

    // ================================================================== ô DC bên phải (daily_challenge_entry_left_cell.gd)
    // home_page.gd:102 _SIDE_BAR_DC_ENABLED = false: trang chủ không dựng ô này; giữ script cho đủ.
    var DailyChallengeEntryLeftCell = MDUI.page({
        _init: function () {
            this._refresh_fn = this._refresh.bind(this);
            this._refresh_cat_head_fn = this._refresh_cat_head.bind(this);
        },
        _ready: function () {                                                         // :14-16
            var n = this.node;
            this._text = n.find('Root/Label/Text');
            this._cat_spine = n.find('Root/CatHead/CatSpine');
            this._click_btn = n.find('ClickBtn');
        },
        on_create: function () {                                                      // :19-25
            bindPress(this, this._click_btn);
            this.node.on('visibility_changed', this._refresh_cat_head_fn);
        },
        on_show: function () {                                                        // :28-33 (ProfileService.costume_changed: MDProfile nếu có)
            this.connect_managed(clock(), 'second_tick', this._refresh_fn);
            if (typeof MDProfile !== 'undefined' && MDProfile && typeof MDProfile.on === 'function')
                this.connect_managed(MDProfile, 'costume_changed', this._refresh_cat_head_fn);
            this._refresh();
        },
        _refresh: function () {                                                       // :37-46
            var S = DailyEntryState.State, s = DailyEntryState.compute_state();
            if (s === S.NORMAL) setText(this._text, DailyEntryState.countdown_text());
            else if (s === S.LOCKED) setText(this._text, MDData.fmt(tr('DAILY_CHALLENGE_UNLOCK_AT'), [DailyEntryState.UNLOCK_LEVEL]));
            else if (DailyEntryState.is_done_like(s)) setText(this._text, DailyEntryState.done_time_text());
            this._refresh_cat_head();
        },
        /** _refresh_cat_head (:57-67). AB dc_costume: chỉ nhánh control (0) — has_costume() false -> ẩn đầu mèo. */
        _refresh_cat_head: function () {
            if (!this._cat_spine) return;
            var on = MDAB.dc_costume.has_costume() && DailyEntryState.compute_state() !== DailyEntryState.State.LOCKED;
            setVis(this._cat_spine, false);
            if (on) log('dc_costume != 0: dau meo costume chua port');
        },
        _on_click_pressed: function () {                                              // :70-83
            vib('DAILY_ENTRY_CLICK');
            dcCellClick(this);
        }
    });
    MDLayout.script('scripts/module/daily/view/daily_challenge_entry_left_cell.gd', DailyChallengeEntryLeftCell);

    return {
        setNow: setNow, setRandom: setRandom, now: now,
        cur: cur, real: real, alive: alive, isVis: isVis, setVis: setVis, txtOf: txtOf, kids: kids, isCI: isCI,
        fontOf: fontOf, strW: strW, vib: vib, toast: toast, reparent: reparent, connPerm: connPerm, formatHms: formatHms,
        percent: percent,
        clock: clock, rankBus: rankBus, streakBus: streakBus,
        getPendingEndSoloPodium: getPendingEndSoloPodium, openRankHomeEntry: openRankHomeEntry,
        StreakPage: StreakPage, DailyEntryState: DailyEntryState, RankOfflineOverlayHelper: RankOfflineOverlayHelper,
        StreakDayIcon: StreakDayIcon, dayIconOf: dayIconOf, DcPlayersJoinedRow: DcPlayersJoinedRow, playersRowOf: playersRowOf,
        RankEntryCell: RankEntryCell, RankMiniEntryCell: RankMiniEntryCell, RankLeftEntryCell: RankLeftEntryCell,
        StreakEntryCell: StreakEntryCell, StreakMiniEntryCell: StreakMiniEntryCell, StreakEntryTopCell: StreakEntryTopCell,
        DailyChallengeEntryCell: DailyChallengeEntryCell, DailyChallengeEntryLeftCell: DailyChallengeEntryLeftCell
    };
})();
