// FILE: src/jsGames/Meowdoku/MDUI.js
/**
 * MDUI — UIManager (scripts/module/ui/ui_manager.gd) + UIBaseWindow / UIFrameWindow (scripts/module/ui/base/) gốc.
 *
 * Cửa sổ = gốc một scene trang (MDLayout.instance làm con của "Launcher" — current_scene gốc là Node trơn
 * launcher.tscn). Script của gốc trang (game_page.gd…) là đối tượng script node.sobj đăng ký bằng MDUI.page(...)
 * (kế thừa MDUI.Page = UIFrameWindow): on_create / on_show(params) / on_hide([xong]) / on_destroy / on_stack_top /
 * on_stack_bottom / _on_back_request, timer + kết nối + listener quản lý theo cửa sổ.
 *
 * Như gốc:
 *  - show_ui(tên, params) / hide_ui(tên, xong): stack theo ui_layer (mọi trang 1.19.1 ở layer 0), z_index = layer + 50·n
 *    (gọn lại khi chạm 4000), cây con của Launcher xếp theo stack (_reorder_window_tree) — thứ tự vẽ cùng z + chọn chạm.
 *  - Mặt nạ đen dùng chung (ColorRect toàn màn, chặn chạm), đếm tham chiếu, alpha = mask_opacity của cửa sổ có mặt nạ
 *    trên cùng, nằm ngay dưới nó (z − 1); đóng thì mờ dần theo phần sau marker "Mark" của GenericPopup; hai cửa sổ có
 *    mặt nạ chồng nhau thì trộn chéo bằng mặt nạ phụ.
 *  - Mở: play_open_sound -> DLG_OPEN; GenericPopup chạy tới marker "Mark" (open_anim_name rỗng). Đóng: không chạy phần
 *    còn lại (close_anim_name rỗng ở mọi scene) — chỉ mặt nạ mờ đi.
 *  - CloseBtn (find_child đầu tiên) tự đóng cửa sổ nếu chưa ai nối signal pressed. Back cứng: cửa sổ hiện trên cùng
 *    -> on_escape (phát pressed của CloseBtn, không thì _on_back_request).
 *  - Mọi BaseButton có trong cửa sổ lúc tạo kêu BTN_CLICK khi button_down (cả nút trong nhánh lười dựng sau); nút đang
 *    giữ mà cửa sổ mới hiện thì cú nhả bị nuốt (UI_TAP_BLOCKED).
 *  - is_fullscreen: cửa sổ dưới cửa sổ toàn màn bị ẩn (on_stack_bottom), lộ lại thì hiện (on_stack_top).
 *  - block_input_briefly(target, giây): Control chặn chạm z 4095 phủ target.
 * Bỏ: theo dõi (Tracker / EventBus), safe area mép DƯỚI, nạp nền bất đồng bộ (dựng đồng bộ).
 * Safe area mép TRÊN (iOS 08/12, applySafeTop): như _apply_safe_area gốc cho nhóm _safe_top / _collapse_when_top_safe, inset
 * lấy từ GameUtils.safeTopDesign của portal (chỉ iOS dọc > 0); Android / portal cũ = 0 -> không đụng gì.
 */
var MDUI = (function () {
    var LAYER = { DEFAULT: 0, POPUP: 100, NOTICE: 200, MODAL: 300, TUTORIAL: 400, LOADING: 500 };
    var Z_STEP = 50, Z_MAX = 4000;
    var ST = { INVALID: 0, CREATING: 1, SHOWING: 2, HIDDEN: 3, CLOSING: 4, DESTROYED: 5 };
    // ui_registry.gd PAGES (tên UiName -> scene layout). WIN: pass_page = 0 -> game_win_page (v1).
    var REG = {
        splash: 'splash_page', home: 'home_page', game: 'game_page', tutorial: 'tutorial_page',
        setting: 'setting_page', daily_game: 'daily_game_page', rate_us_v2: 'rate_us_page_v2',
        confirm: 'confirm_dialog', win: 'game_win_page', daily_win: 'daily_win_page', fail: 'game_fail_page',
        daily_fail: 'daily_fail_page', revive_countdown: 'Countdown_Effect', ad_reward_restored: 'ad_reward_restored_page',
        award: 'award_page', rank_frame_unlock: 'award_page', reward_claim_popup: 'reward_claim_popup',
        streak: 'streak_page', streak_backfill: 'streak_backfill_page',
        rank_activity_open_popup: 'rank_activity_open_popup_page', rank_activity_htp: 'rank_activity_htp_page',
        rank_activity_page: 'rank_activity_page', rank_activity_change: 'rank_activity_change_page',
        rank_activity_change_v2: 'rank_activity_change_page_v2', rank_activity_podium: 'rank_activity_podium_page',
        rank_activity_solo_podium: 'rank_activity_solo_podium_page', rank_activity_offline: 'rank_activity_offline_page',
        profile: 'profile_page', subscription_loading: 'common_loading_page',
        levels: 'level_list_page'               // PANDOKU (anh 01/11): danh sách level chơi lại (MDSettingPage.LevelListPage)
    };
    var GENERIC = 'GenericPopup', MARK = 'Mark';
    var SND_META = '_btnSnd';

    var _root = null;                   // Launcher (current_scene)
    var _cache = {}, _stacks = {}, _nextZ = {};
    var _mask = null, _mask2 = null, _maskRef = 0, _maskTw = null, _mask2Tw = null;
    var _guardHeld = [], _guardActive = false;
    var _timers = [];

    // ------------------------------------------------------------------ signal kiểu Godot cho đối tượng JS
    function Emitter() { this._h = {}; }
    Emitter.prototype = {
        on: function (sig, fn) { (this._h[sig] || (this._h[sig] = [])).push({ fn: fn, once: false }); return this; },
        once: function (sig, fn) { (this._h[sig] || (this._h[sig] = [])).push({ fn: fn, once: true }); return this; },
        off: function (sig, fn) {
            var h = this._h[sig];
            if (!h) return;
            for (var i = h.length - 1; i >= 0; i--) if (h[i].fn === fn) h.splice(i, 1);
        },
        has: function (sig, fn) {
            var h = this._h[sig];
            if (!h) return false;
            for (var i = 0; i < h.length; i++) if (!fn || h[i].fn === fn) return true;
            return false;
        },
        emit: function (sig) {
            var h = this._h[sig];
            if (!h || !h.length) return;
            var args = Array.prototype.slice.call(arguments, 1), list = h.slice();
            for (var i = 0; i < list.length; i++) {
                if (list[i].once) { var k = h.indexOf(list[i]); if (k >= 0) h.splice(k, 1); }
                try { list[i].fn.apply(null, args); } catch (e) { cc.log('MDUI signal ' + sig + ': ' + e + '\n' + (e && e.stack)); }
            }
        }
    };
    var events = new Emitter();         // window_created / window_shown / window_hidden

    // ------------------------------------------------------------------ timer (SceneTreeTimer / Timer)
    /**
     * get_tree().create_timer(giây).timeout -> fn. Trả {cancel(), paused, left}. repeat > 0: Timer lặp (wait_time).
     * Đếm trong MDUI.update sau _process / AnimationPlayer, trước Tween (SceneTree::process).
     */
    function after(sec, fn, repeat) {
        var t = { left: Math.max(0, sec), fn: fn, repeat: repeat || 0, paused: false, dead: false };
        t.cancel = function () { t.dead = true; };
        _timers.push(t);
        return t;
    }
    function tickTimers(dt) {
        var list = _timers.slice();
        for (var i = 0; i < list.length; i++) {
            var t = list[i];
            if (t.dead || t.paused) continue;
            t.left -= dt;
            if (t.left > 0) continue;
            if (t.repeat > 0) t.left += t.repeat; else t.dead = true;
            try { t.fn(); } catch (e) { cc.log('MDUI timer: ' + e + '\n' + (e && e.stack)); }
        }
        for (var j = _timers.length - 1; j >= 0; j--) if (_timers[j].dead) _timers.splice(j, 1);
    }

    // ------------------------------------------------------------------ Page = UIFrameWindow
    function Page(node) {
        this.node = node;
        this._ui_name = '';
        this._window_state = ST.INVALID;
        var P = node.P;
        this.ui_layer = typeof P.ui_layer === 'number' ? P.ui_layer : LAYER.DEFAULT;
        this.is_fullscreen = !!P.is_fullscreen;
        this.show_mask = !!P.show_mask;
        this.mask_opacity = typeof P.mask_opacity === 'number' ? P.mask_opacity : 0.8;
        this.play_open_sound = !!P.play_open_sound;
        this.open_anim_name = P.open_anim_name || '';
        this.close_anim_name = P.close_anim_name || '';
        this._close_btn = null;
        this._managed = [];             // [{em, sig, fn}]
        this._mtimers = [];
        this._upd = []; this._perSec = []; this._perSecAcc = 0;
        this._children = [];
    }
    Page.prototype = {
        get_ui_name: function () { return this._ui_name; },
        get_window_state: function () { return this._window_state; },
        is_showing: function () { return this._window_state === ST.SHOWING; },
        is_hidden: function () { return this._window_state === ST.HIDDEN; },
        on_create: function () {},
        on_show: function (params) {},
        on_hide: function () {},
        on_destroy: function () {},
        on_stack_top: function () {},
        /** get_hide_anim_duration (ui_frame_window.gd:93-110): trang có thể ghi đè (game_win_page, rate_us_page_v2). */
        get_hide_anim_duration: function () { return hideAnimDuration(this); },
        on_stack_bottom: function () {},
        get_scr_name: function () { return ''; },
        get_dlg_name: function () { return ''; },
        /** on_escape (ui_frame_window.gd:31-38): CloseBtn.pressed, không thì _on_back_request. */
        on_escape: function () {
            if (this._close_btn && !this._close_btn._gdead) { this._close_btn.emit('pressed'); return true; }
            if (typeof this._on_back_request === 'function') { this._on_back_request(); return true; }
            return false;
        },
        /** connect_managed(signal, callable): nối tới khi cửa sổ ẩn. em = Emitter / node MDLayout. */
        connect_managed: function (em, sig, fn) {
            for (var i = 0; i < this._managed.length; i++) {
                var m = this._managed[i];
                if (m.em === em && m.sig === sig && m.fn === fn) return;
            }
            em.on(sig, fn);
            this._managed.push({ em: em, sig: sig, fn: fn });
        },
        connect_managed_once: function (em, sig, fn) {
            var self = this, w = function () {
                self.disconnect_managed(em, sig, w);
                fn.apply(null, arguments);
            };
            w._orig = fn;
            this.connect_managed(em, sig, w);
        },
        disconnect_managed: function (em, sig, fn) {
            for (var i = this._managed.length - 1; i >= 0; i--) {
                var m = this._managed[i];
                if (m.em === em && m.sig === sig && (m.fn === fn || m.fn._orig === fn)) { em.off(sig, m.fn); this._managed.splice(i, 1); }
            }
        },
        _disconnect_all_managed: function () {
            for (var i = 0; i < this._managed.length; i++) this._managed[i].em.off(this._managed[i].sig, this._managed[i].fn);
            this._managed = [];
        },
        /** create_countdown(giây, fn): Timer một lần, dừng khi cửa sổ ẩn, chạy tiếp khi hiện. */
        create_countdown: function (sec, fn) {
            var self = this, t = after(sec, function () { self._mtimers.splice(self._mtimers.indexOf(t), 1); fn(); });
            this._mtimers.push(t);
            return t;
        },
        create_tick: function (interval, fn) {
            var t = after(interval, fn, interval);
            this._mtimers.push(t);
            return t;
        },
        remove_timer: function (t) {
            if (t) t.cancel();
            var i = this._mtimers.indexOf(t);
            if (i >= 0) this._mtimers.splice(i, 1);
        },
        _pause_all_timers: function () { for (var i = 0; i < this._mtimers.length; i++) this._mtimers[i].paused = true; },
        _resume_all_timers: function () { for (var i = 0; i < this._mtimers.length; i++) this._mtimers[i].paused = false; },
        _destroy_all_timers: function () { for (var i = 0; i < this._mtimers.length; i++) this._mtimers[i].cancel(); this._mtimers = []; },
        add_update_listener: function (fn) { this._upd.push(fn); this._set_process(true); },
        add_per_second_listener: function (fn) { this._perSec.push(fn); this._set_process(true); },
        remove_update_listener: function (fn) { var i = this._upd.indexOf(fn); if (i >= 0) this._upd.splice(i, 1); this._check_process(); },
        remove_per_second_listener: function (fn) { var i = this._perSec.indexOf(fn); if (i >= 0) this._perSec.splice(i, 1); this._check_process(); },
        _check_process: function () { if (!this._upd.length && !this._perSec.length) this._set_process(false); },
        _set_process: function (on) {
            var self = this;
            this.node.setProcess(on ? function (dt) { self._process(dt); } : null);
        },
        _process: function (dt) {
            var i, u = this._upd.slice();
            for (i = 0; i < u.length; i++) u[i]();
            if (this._perSec.length) {
                this._perSecAcc += dt;
                if (this._perSecAcc >= 1) {
                    this._perSecAcc -= 1;
                    var p = this._perSec.slice();
                    for (i = 0; i < p.length; i++) p[i]();
                }
            }
        },
        /** set_meta(_btn_click_sound_bound): chỉ có tác dụng trước _do_create (thường gọi trong _ready). */
        claim_button_sound: function (btn) {
            if (!btn) return;
            if (btn.lazy && btn.real) btn = btn.real;
            btn[SND_META] = true;
        },
        play_press_scale: function (n, base) { pressScale(n, base); },
        play_release_scale: function (n, base) { releaseScale(n, base); },
        bind_press_release_scale: function (btn, base) { bindPressRelease(btn, base); },
        find_node_by_name: function (name) { return this.node.findChild(name); },
        /** Cây con (UIChildWindow) — create_child / destroy_child. */
        create_child: function (sceneName, params, Ctor) {
            var n = MDLayout.instance(sceneName, this.node);
            if (!n) return null;
            var c = n.sobj;
            if (!c) { c = n.sobj = new (Ctor || Page)(n); }
            doCreate(c);
            doShow(c, params || {});
            this._children.push(c);
            return c;
        },
        destroy_child: function (c, done) {
            var self = this;
            if (!c || c.node._gdead) { if (done) done(); return; }
            var fin = function () {
                doDestroy(c);
                var i = self._children.indexOf(c);
                if (i >= 0) self._children.splice(i, 1);
                c.node.free();
                if (done) done();
            };
            if (c._window_state === ST.SHOWING) doHide(c, fin); else fin();
        },
        destroy_all_children: function () {
            var list = this._children.slice();
            for (var i = 0; i < list.length; i++) this.destroy_child(list[i]);
        }
    };
    /** Tạo hàm dựng page kế thừa Page: MDUI.page(proto) — proto._init() chạy sau phần Page (như _init GDScript). */
    /**
     * Lớp trang (script kế thừa UIFrameWindow): proto._init = biến thành viên + thân _init() của lớp ĐÓ. Kế thừa
     * (extends BaseX): Base.extend(proto) hoặc page(proto, Base) — khởi tạo chạy từ lớp gốc xuống (như GDScript); hàm
     * ghi đè KHÔNG tự gọi bản cha (Godot 4) — cần thì Base.prototype.ten.call(this, ...) như super.ten().
     */
    function page(proto, Base) {
        Base = Base || Page;
        var own = proto.hasOwnProperty('_init') ? proto._init : null;
        var C = function (node) {
            Base.call(this, node);
            if (own) own.call(this);
        };
        C.prototype = Object.create(Base.prototype);
        for (var k in proto) if (proto.hasOwnProperty(k)) C.prototype[k] = proto[k];
        C.prototype.constructor = C;
        C.Base = Base;
        C.extend = function (p2) { return page(p2, C); };
        return C;
    }

    /**
     * AnimUtil.play(player, anim, reset = true) (anim_util.gd:25-39): có RESET thì play(RESET) + advance(0) để về
     * trạng thái nền, rồi play(anim) + advance(0). an = node AnimationPlayer (kể cả chỗ giữ lười).
     */
    function animPlay(an, name, reset) {
        if (!an) { cc.log('MDUI.animPlay: player null (' + name + ')'); return; }
        if (an.lazy) an = an.need();
        var p = an.anim();
        if (!p.has(name)) { cc.log('MDUI.animPlay: thieu ' + name + ' (' + an.gName + ')'); return; }
        if (reset !== false && p.has('RESET')) p.play('RESET');
        p.play(name);
    }

    // ------------------------------------------------------------------ UIHelper (nhấn / nhả co giãn)
    var PRESS_RATIO = 0.9, OVER_RATIO = 1.03, PRESS_DUR = 0.0667, OVER_DUR = 0.167, RECOVER_DUR = 0.2;
    function centerPivot(n) { if (n.isControl) { n.P.pivot_offset_ratio = [0.5, 0.5]; n._applyXf(); } }
    function killPress(n) { if (n._pressTw && n._pressTw.isValid()) n._pressTw.kill(); n._pressTw = null; }
    function pressScale(n, base) {
        if (!n || n._gdead) return;
        base = base || [1, 1];
        centerPivot(n);
        killPress(n);
        var t = MDTween.create(n).setTrans(MDTween.TRANS.CUBIC).setEase(MDTween.EASE.OUT);
        t.tweenProperty(n, 'scale', [base[0] * PRESS_RATIO, base[1] * PRESS_RATIO], PRESS_DUR);
        n._pressTw = t;
    }
    function releaseScale(n, base) {
        if (!n || n._gdead) return;
        base = base || [1, 1];
        centerPivot(n);
        killPress(n);
        var t = MDTween.create(n).setTrans(MDTween.TRANS.CUBIC).setEase(MDTween.EASE.OUT);
        t.tweenProperty(n, 'scale', [base[0] * OVER_RATIO, base[1] * OVER_RATIO], OVER_DUR);
        t.tweenProperty(n, 'scale', [base[0], base[1]], RECOVER_DUR);
        n._pressTw = t;
    }
    function bindPressRelease(btn, base) {
        if (!btn) return;
        if (btn.lazy) btn = btn.need();
        centerPivot(btn);
        btn.on('button_down', function () { pressScale(btn, base); });
        btn.on('button_up', function () { releaseScale(btn, base); });
    }

    // ------------------------------------------------------------------ vòng đời cửa sổ (ui_base_window.gd)
    function isBtn(n) { return MDInput.isButton(n); }
    /** _attach_button_sounds + _attach_button_press_guard: nút đã dựng; chỗ giữ lười đánh dấu để dựng sau cũng gắn. */
    function attachButtons(node) {
        (function walk(n) {
            if (n.lazy && !n.real) { n[SND_META + 'Lazy'] = true; return; }
            if (n.lazy) n = n.real;
            bindButton(n);
            for (var i = 0; i < n.gChildren.length; i++) walk(n.gChildren[i]);
        })(node);
    }
    function bindButton(b) {
        if (!isBtn(b) || b._btnBound) return;
        b._btnBound = true;
        // _attach_button_sounds: nút đã có meta (claim_button_sound, kể cả claim lên chỗ giữ lười) thì không gắn tiếng
        var claimed = b[SND_META] || (b._lzSrc && b._lzSrc[SND_META]);
        b[SND_META] = true;
        if (!claimed) b.on('button_down', function () { MDSound.play('BTN_CLICK'); });
        // _attach_button_press_guard
        b.on('button_down', function () { guardHeld(b); });
        b.on('button_up', function () { guardReleased(b); });
    }
    // Nút trong nhánh lười của cửa sổ (đã có lúc tạo cửa sổ) dựng muộn: gắn như lúc tạo.
    function readyHook(n) {
        if (!isBtn(n) || n._btnBound) return;
        for (var p = n; p; p = p.gParent) {
            if (p._lzSrc && p._lzSrc[SND_META + 'Lazy']) { bindButton(n); return; }
            if (p._mdWin) return;                 // tới gốc cửa sổ mà không qua nhánh lười đã đánh dấu: nút sinh sau
            if (p !== n && p.owner === p) return; // gốc scene instance lúc chạy (sau khi tạo cửa sổ)
        }
    }
    function doCreate(w) {
        w._window_state = ST.CREATING;
        attachButtons(w.node);
        w._window_state = ST.HIDDEN;
        // UIFrameWindow._do_create: CloseBtn đầu tiên (find_child) tự hide_ui nếu chưa có ai nối pressed
        var btn = w.node.findChild('CloseBtn');
        if (btn && !w._close_btn && isBtn(btn.lazy ? { gType: btn.gType } : btn)) {
            w._close_btn = btn;
            if (!btn.hasConn('pressed')) btn.on('pressed', function () { hide(w._ui_name); });
        }
        try { w.on_create(); } catch (e) { cc.log('MDUI on_create ' + w._ui_name + ': ' + e + '\n' + (e && e.stack)); }
    }
    function doShow(w, params) {
        if (w.play_open_sound) MDSound.play('DLG_OPEN');
        w._window_state = ST.SHOWING;
        w.node.setVisibleG(true);
        w._resume_all_timers();
        if (w._upd.length || w._perSec.length) w._set_process(true);
        try { w.on_show(params || {}); } catch (e) { cc.log('MDUI on_show ' + w._ui_name + ': ' + e + '\n' + (e && e.stack)); }
        playOpenAnim(w);
    }
    /** _do_hide: await on_hide() (on_hide(xong) nhận tham số = bất đồng bộ), rồi tắt. */
    function doHide(w, done) {
        var fin = function () {
            if (w._window_state === ST.SHOWING) { if (done) done(); return; }
            w._window_state = ST.HIDDEN;
            w._disconnect_all_managed();
            w._pause_all_timers();
            w._set_process(false);
            w.node.setVisibleG(false);
            if (done) done();
        };
        try {
            if (w.on_hide.length >= 1) { w.on_hide(fin); return; }
            w.on_hide();
        } catch (e) { cc.log('MDUI on_hide ' + w._ui_name + ': ' + e + '\n' + (e && e.stack)); }
        fin();
    }
    function doDestroy(w) {
        w.destroy_all_children();
        w._window_state = ST.DESTROYED;
        try { w.on_destroy(); } catch (e) { cc.log('MDUI on_destroy: ' + e); }
        w._disconnect_all_managed();
        w._destroy_all_timers();
        w._upd = []; w._perSec = []; w._perSecAcc = 0;
        w._set_process(false);
    }
    function animOf(w) {
        var a = w.node.findChild('AnimationPlayer');
        return a || null;
    }
    function playOpenAnim(w) {
        var an = animOf(w);
        if (!an) return;
        if (!w.open_anim_name) {
            var lib = new MDAnim.Player(an);           // tra bảng animation không cần dựng nhánh lười
            if (lib.has(GENERIC)) an.anim().playSection(GENERIC, -1, MARK);
        } else if (an.anim().has(w.open_anim_name)) an.anim().play(w.open_anim_name);
    }
    function playCloseAnim(w, done) {
        if (!w.close_anim_name) { done(); return; }
        var an = animOf(w);
        if (!an || !an.anim().has(w.close_anim_name)) { done(); return; }
        var p = an.anim();
        p.play(w.close_anim_name);
        var fn = function () { p.node.off('animation_finished', fn); done(); };
        p.node.on('animation_finished', fn);
    }
    function abortCloseAnim(w) {
        var an = animOf(w);
        if (an && !an.lazy && an._player && an._player.isPlaying()) an._player.stop(false);
    }
    /** get_hide_anim_duration: độ dài phần sau "Mark" của GenericPopup (thời gian mặt nạ mờ đi). */
    function hideAnimDuration(w) {
        var list = w.node.findAllByType('AnimationPlayer');
        for (var i = 0; i < list.length; i++) {
            var pl = list[i].real ? list[i].real.anim() : (list[i].lazy ? new MDAnim.Player(list[i]) : list[i].anim());
            if (w.close_anim_name) {
                if (pl.has(w.close_anim_name)) return pl.length(w.close_anim_name);
            } else if (pl.has(GENERIC)) {
                var mk = pl.mark(GENERIC, MARK);
                if (mk !== undefined) return Math.max(0, pl.length(GENERIC) - mk);
            }
        }
        return 0;
    }

    // ------------------------------------------------------------------ UIManager
    function root() { return _root; }
    function getOrCreate(name) {
        var w = _cache[name];
        if (w && !w.node._gdead) {
            if (!w.node.gParent) _root.gAdd(w.node); else _root.moveChild(w.node, -1);
            return w;
        }
        var scene = REG[name];
        if (!scene) { cc.log('MDUI: unknown ui ' + name); return null; }
        var t0 = Date.now();
        var n = MDLayout.instance(scene, _root);
        if (!n) { cc.log('MDUI: cannot load ' + scene); return null; }
        n._mdWin = true;
        w = n.sobj;
        if (!w || !(w instanceof Page)) {
            if (w) cc.log('MDUI: script goc ' + n.script + ' khong ke thua MDUI.Page');
            w = n.sobj = new Page(n);
        }
        w._ui_name = name;
        _cache[name] = w;
        n.setVisibleG(false);
        doCreate(w);
        events.emit('window_created', name, w);
        cc.log('MD ui dung ' + name + ' ' + (Date.now() - t0) + ' ms');
        return w;
    }
    function show(name, params) {
        var w = getOrCreate(name);
        if (!w) return null;
        params = params || {};
        if (w.is_showing()) {
            try { w.on_show(params); } catch (e) { cc.log('MDUI on_show ' + name + ': ' + e); }
            reorderTree();
            return w;
        }
        var wasClosing = w._window_state === ST.CLOSING;
        if (wasClosing) abortCloseAnim(w);
        var layer = w.ui_layer;
        assignZ(w, layer);
        applySafeTop(name, w);                                  // _apply_safe_area(ui_name, win) (iOS; Android không đụng)
        if (w.show_mask && !wasClosing) showMask(w.mask_opacity);
        else if (w.show_mask && wasClosing && _mask) {
            abortCrossfade();
            killMaskTw();
            setMaskA(_mask, w.mask_opacity);
            _mask.setVisibleG(true);
        }
        pushStack(layer, w);
        doShow(w, params);
        if (w.show_mask && _mask) restackMask();
        if (!wasClosing) {
            events.emit('window_shown', name, w);
            if (_guardHeld.length) _guardActive = true;
        }
        if (w.is_fullscreen) refreshOcclusion();
        reorderTree();
        return w;
    }
    /** hide_ui(tên[, xong]): xong() gọi khi coroutine gốc kết thúc (kể cả bị huỷ giữa chừng). */
    function hide(name, done) {
        var w = _cache[name];
        if (!w || w.node._gdead || !w.is_showing()) { if (done) done(); return; }
        w._window_state = ST.CLOSING;
        var dur = w.get_hide_anim_duration();                               // ui_manager.gd:138
        if (w.show_mask && _mask && _mask.gvis) {
            if (_maskRef <= 1) fadeOutMask(dur); else startCrossfade(w, dur);
        }
        playCloseAnim(w, function () {
            if (w._window_state !== ST.CLOSING) { if (done) done(); return; }
            doHide(w, function () {
                if (w._window_state === ST.SHOWING) { if (done) done(); return; }
                if (w.show_mask) hideMask(w);
                popStack(w.ui_layer, w);
                events.emit('window_hidden', name, w);
                refreshOcclusion();
                if (done) done();
            });
        });
    }
    /** await_hidden(tên): xong() khi cửa sổ đang trong stack bị ẩn hẳn (không trong stack thì gọi ngay). */
    function awaitHidden(name, done) {
        var w = getUi(name);
        if (!w || (_stacks[w.ui_layer] || []).indexOf(w) < 0) { done(); return; }
        var fn = function (n) { if (n === name) { events.off('window_hidden', fn); done(); } };
        events.on('window_hidden', fn);
    }
    function getUi(name) { var w = _cache[name]; return w && !w.node._gdead ? w : null; }
    function hideAll() { for (var k in _cache) if (_cache.hasOwnProperty(k) && getUi(k) && _cache[k].node.gvis) hide(k); }
    function hideAllExcept(names) {
        for (var k in _cache) {
            if (!_cache.hasOwnProperty(k) || names.indexOf(k) >= 0) continue;
            if (getUi(k) && _cache[k].node.gvis) hide(k);
        }
    }
    /** hide_all_showing_except: tuần tự (await từng hide_ui), xong() ở cuối. */
    function hideAllShowingExcept(names, done) {
        var keys = Object.keys(_cache), i = 0;
        (function next() {
            while (i < keys.length) {
                var k = keys[i++];
                if (names.indexOf(k) >= 0) continue;
                var w = getUi(k);
                if (w && w.is_showing()) { hide(k, next); return; }
            }
            if (done) done();
        })();
    }
    // PANDOKU lag (16/11): thứ tự lớp sắp một lần (isTopOfStack gọi mỗi chạm / khung: keys + sort mỗi lần)
    var _layerKeys = null;
    function layerKeys() {
        if (!_layerKeys) _layerKeys = Object.keys(_stacks).map(Number).sort(function (a, b) { return a - b; });
        return _layerKeys;
    }
    function pushStack(layer, w) {
        if (!_stacks[layer]) { _stacks[layer] = []; _layerKeys = null; }
        var s = _stacks[layer];
        var i = s.indexOf(w);
        if (i >= 0) s.splice(i, 1);
        s.push(w);
    }
    function popStack(layer, w) {
        var s = _stacks[layer];
        if (!s) return;
        var i = s.indexOf(w);
        if (i >= 0) s.splice(i, 1);
    }
    function orderedWindows() {
        var out = [], layers = layerKeys();
        for (var i = 0; i < layers.length; i++) {
            var s = _stacks[layers[i]];
            for (var j = 0; j < s.length; j++) if (!s[j].node._gdead) out.push(s[j]);
        }
        return out;
    }
    function reorderTree() {
        var ord = orderedWindows();
        for (var i = 0; i < ord.length; i++) if (ord[i].node.gParent === _root) _root.moveChild(ord[i].node, -1);
        if (_mask && _mask.gvis) restackMask();
    }
    function refreshOcclusion() {
        var ord = orderedWindows(), occluded = false;
        for (var i = ord.length - 1; i >= 0; i--) {
            var w = ord[i], should = !occluded;
            if (should && !w.node.gvis) { w.node.setVisibleG(true); w.on_stack_top(); }
            else if (!should && w.node.gvis) { w.node.setVisibleG(false); w.on_stack_bottom(); }
            if (should && w.is_fullscreen) occluded = true;
        }
    }
    // ------------------------------------------------------------------ safe area mép trên (ui_manager.gd :944-1229)
    var SAFE_AREA_PAGES = { home: 1, game: 1, daily_game: 1, win: 1, fail: 1, setting: 1, bank: 1, rank_activity_change: 1,
                            rank_activity_change_v2: 1, rank_activity_page: 1, subscription: 1, rank_activity_offline: 1 };
    // PORT (không có trong gốc): nút bám đỉnh ngoài nhóm _safe_top — tutorial_page SkipBtn (offset_top 75)
    var SAFE_TOP_EXTRA = { tutorial: ['Root/SkipBtn'] };
    var _safePaths = {};
    /** Inset mép trên theo px Godot (canvas): GameUtils.safeTopDesign (đơn vị cc.winSize) / tỉ lệ stage; 0 nếu không có. */
    function safeTopInset() {
        var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        var s = MDLayout.stageScale ? MDLayout.stageScale() : 1;
        return st > 0 && s > 0 ? st / s : 0;
    }
    /** Đường dẫn (so với gốc trang) các node thuộc nhóm _safe_top / _collapse_when_top_safe theo cây def (kể cả nhánh lười). */
    function safePaths(name, root) {
        if (_safePaths[name]) return _safePaths[name];
        var out = { top: (SAFE_TOP_EXTRA[name] || []).slice(), collapse: [] };
        (function walk(d, path) {
            var c = d.c || [];
            for (var i = 0; i < c.length; i++) {
                if (!c[i] || typeof c[i] !== 'object') continue;
                var p = path ? path + '/' + c[i].n : String(c[i].n), g = c[i].g || [];
                if (g.indexOf('_safe_top') >= 0) out.top.push(p);
                if (g.indexOf('_collapse_when_top_safe') >= 0) out.collapse.push(p);
                walk(c[i], p);
            }
        })(root.def || {}, '');
        return (_safePaths[name] = out);
    }
    /**
     * _apply_safe_area (chỉ mép trên): _safe_top -> offset_top = gốc + inset (neo trên = dưới thì cả offset_bottom);
     * _collapse_when_top_safe -> ẩn, cao tối thiểu 0, size_flags_vertical 0. Gốc lưu lần đầu (idempotent). inset = 0 -> bỏ.
     */
    function applySafeTop(name, w) {
        var inset = safeTopInset(), i, n;
        if (!(inset > 0)) return;
        if (!SAFE_AREA_PAGES[name] && !SAFE_TOP_EXTRA[name]) return;
        var ps = safePaths(name, w.node), base = w._mdSafeBase || (w._mdSafeBase = {});
        for (i = 0; i < ps.top.length; i++) {
            n = w.node.find(ps.top[i]);
            if (!n) continue;
            // gốc lưu theo cửa sổ + đường dẫn (không trên node: chỗ giữ lười dựng thật sau thì node đổi)
            if (!base[ps.top[i]]) base[ps.top[i]] = [num0(n.getProp('offset_top')), num0(n.getProp('offset_bottom'))];
            var b = base[ps.top[i]];
            n.setProp('offset_top', b[0] + inset);
            if (num0(n.getProp('anchor_top')) === num0(n.getProp('anchor_bottom'))) n.setProp('offset_bottom', b[1] + inset);
        }
        for (i = 0; i < ps.collapse.length; i++) {
            n = w.node.find(ps.collapse[i]);
            if (!n) continue;
            var cms = n.getProp('custom_minimum_size');
            n.setProp('visible', false);
            n.setProp('custom_minimum_size', [cms && cms.length === 2 ? cms[0] : 0, 0]);
            n.setProp('size_flags_vertical', 0);
        }
    }
    function num0(v) { return typeof v === 'number' ? v : 0; }

    function assignZ(w, layer) {
        if (_nextZ[layer] === undefined) _nextZ[layer] = layer;
        if (_nextZ[layer] >= layer + Z_MAX) compactZ(layer);
        w.node.setZ(_nextZ[layer]);
        _nextZ[layer] += Z_STEP;
    }
    function compactZ(layer) {
        var s = _stacks[layer] || [], idx = 0;
        for (var i = 0; i < s.length; i++) {
            if (s[i].node._gdead) continue;
            s[i].node.setZ(layer + idx * Z_STEP);
            idx++;
        }
        _nextZ[layer] = layer + idx * Z_STEP;
    }
    function getTopWindow() {
        var layers = layerKeys();
        for (var i = layers.length - 1; i >= 0; i--) {
            var s = _stacks[layers[i]];
            for (var j = s.length - 1; j >= 0; j--) if (!s[j].node._gdead && s[j].node.gvis) return s[j];
        }
        return null;
    }
    /** = phần tử cuối của orderedWindows() (lớp cao nhất còn cửa sổ sống, cửa sổ sống cuối của lớp đó) — khỏi dựng mảng. */
    function isTopOfStack(w) {
        var layers = layerKeys();
        for (var i = layers.length - 1; i >= 0; i--) {
            var s = _stacks[layers[i]];
            for (var j = s.length - 1; j >= 0; j--) if (!s[j].node._gdead) return s[j] === w;
        }
        return false;
    }
    function warmPool(name) {
        if (_cache[name]) return;
        var w = getOrCreate(name);
        if (w) w.node.setVisibleG(false);
    }
    /** _on_back_button: back cứng / Esc. */
    function backButton() {
        var w = getTopWindow();
        if (w) w.on_escape();
    }

    // ------------------------------------------------------------------ chặn chạm
    var BLOCKER_DEF = { n: '_InputBlocker', t: 'Control',
        p: { anchor_right: 1, anchor_bottom: 1, mouse_filter: 0, z_index: 4095, z_as_relative: false } };
    function blockInputBriefly(target, sec) {
        if (!target || !(sec > 0)) return;
        if (target.lazy) target = target.need();
        var b = target.find('_InputBlocker');
        if (b && b._dying) b = null;
        if (!b) {
            b = new MDLayout.Node(BLOCKER_DEF, { R: [] }, null);
            target.gAdd(b);
            b._anchorLayout();
            b.applyZ();
        } else target.moveChild(b, -1);
        if (b._timer) b._timer.cancel();
        b._timer = after(sec, function () { b._dying = true; b.free(); });
    }
    function guardHeld(b) { _guardHeld.push(b); }
    function guardReleased(b) {
        var i = _guardHeld.indexOf(b);
        if (i >= 0) _guardHeld.splice(i, 1);
        if (!_guardHeld.length && _guardActive) _guardActive = false;
    }
    /** _input: nút đang giữ khi cửa sổ mới hiện -> nuốt cú nhả (nút về trạng thái thường, không pressed). */
    function guardInput(ev) {
        if (!_guardActive || ev.type !== 'release') return false;
        _guardActive = false;
        for (var i = 0; i < _guardHeld.length; i++) {
            var b = _guardHeld[i];
            if (b._gdead) continue;
            if (b._btn) { b._btn.attempt = false; b._btn.inside = false; }
            b._pressed = !!(b.P.toggle_mode && b.P.button_pressed);
            b.invalidateDraw();
        }
        _guardHeld = [];
        MDInput.cancelFocus();
        return true;
    }
    function isCoveredByMask(control) {
        if (!control || !_mask || !_mask.gvis || maskA(_mask) <= 0.01) return false;
        var n = control;
        while (n && !n._mdWin) n = n.gParent;
        if (!n) return false;
        return n.gz < _mask.gz;
    }

    // ------------------------------------------------------------------ mặt nạ
    function maskA(m) { var c = m.P.color; return c && c.c ? c.c[3] : 0; }
    function setMaskA(m, a) { m.setProp('color', { c: [0, 0, 0, a] }); }
    function newMask(name) {
        var m = new MDLayout.Node({ n: name, t: 'ColorRect',
            p: { anchor_right: 1, anchor_bottom: 1, mouse_filter: 0, color: { c: [0, 0, 0, 0] }, z_as_relative: false } },
            { R: [] }, null);
        _root.gAdd(m);
        m._anchorLayout();
        m.applyZ();
        return m;
    }
    function showMask(op) {
        _maskRef++;
        abortCrossfade();
        if (!_mask || _mask._gdead) _mask = newMask('_GlobalMask');
        killMaskTw();
        setMaskA(_mask, op);
        _mask.setVisibleG(true);
    }
    function fadeOutMaskEarly(dur) {
        if (!_mask || !_mask.gvis) return;
        killMaskTw();
        _maskTw = MDTween.create(_mask);
        _maskTw.tweenProperty(_mask, 'color:a', 0, dur === undefined ? 0.2 : dur);
    }
    function hideMask(closing) {
        _maskRef--;
        if (_maskRef <= 0) {
            _maskRef = 0;
            killMask2Tw();
            if (_mask2 && !_mask2._gdead) _mask2.setVisibleG(false);
            if (_mask && !_mask._gdead && !(_maskTw && _maskTw.isValid())) _mask.setVisibleG(false);
        } else if (_mask && !_mask._gdead) {
            if (_mask2 && !_mask2._gdead && _mask2.gvis) {
                killMaskTw();
                killMask2Tw();
                var old = _mask;
                _mask = _mask2;
                _mask2 = old;
                old.setVisibleG(false);
                _maskTw = null;
                restackMask(closing);
            } else if (topMaskWindow(closing)) {
                killMaskTw();
                _mask.setVisibleG(true);
                restackMask(closing);
            }
        }
    }
    function topMaskWindow(exclude) {
        var top = null, ord = orderedWindows();
        for (var i = 0; i < ord.length; i++) {
            var w = ord[i];
            if (w === exclude || !w.show_mask) continue;
            if (!top || w.node.gz > top.node.gz) top = w;
        }
        return top;
    }
    function placeBelow(m, top) {
        m.setZ(top.node.gz - 1);
        if (top.node.gParent === m.gParent) {
            var target = top.node.getIndex();
            if (m.getIndex() < target) target -= 1;
            m.gParent.moveChild(m, target);
        }
    }
    function restackMask(exclude) {
        if (!_mask || _mask._gdead) return;
        var top = topMaskWindow(exclude);
        if (!top) return;
        setMaskA(_mask, top.mask_opacity);
        placeBelow(_mask, top);
    }
    function fadeOutMask(dur) {
        if (!_mask || _mask._gdead) return;
        killMaskTw();
        if (dur <= 0) { _mask.setVisibleG(false); return; }
        var m = _mask;
        _maskTw = MDTween.create(m);
        _maskTw.tweenProperty(m, 'color:a', 0, dur);
        _maskTw.tweenCallback(function () { if (_mask && !_mask._gdead) _mask.setVisibleG(false); });
    }
    function killMaskTw() { if (_maskTw && _maskTw.isValid()) _maskTw.kill(); _maskTw = null; }
    function killMask2Tw() { if (_mask2Tw && _mask2Tw.isValid()) _mask2Tw.kill(); _mask2Tw = null; }
    function abortCrossfade() {
        if (!_mask2 || _mask2._gdead || !_mask2.gvis) return;
        killMaskTw();
        killMask2Tw();
        var old = _mask;
        _mask = _mask2;
        _mask2 = old;
        if (old && !old._gdead) old.setVisibleG(false);
    }
    function startCrossfade(closing, dur) {
        var next = topMaskWindow(closing);
        if (!next) { fadeOutMask(dur); return; }
        killMask2Tw();
        if (!_mask2 || _mask2._gdead) _mask2 = newMask('_GlobalMask2');
        setMaskA(_mask2, 0);
        _mask2.setVisibleG(true);
        placeBelow(_mask2, next);
        killMaskTw();
        if (dur <= 0) {
            _mask.setVisibleG(false);
            setMaskA(_mask2, next.mask_opacity);
            return;
        }
        var m = _mask;
        _maskTw = MDTween.create(m);
        _maskTw.tweenProperty(m, 'color:a', 0, dur);
        _maskTw.tweenCallback(function () { if (_mask && !_mask._gdead) _mask.setVisibleG(false); });
        _mask2Tw = MDTween.create(_mask2);
        _mask2Tw.tweenProperty(_mask2, 'color:a', next.mask_opacity, dur);
    }

    // ------------------------------------------------------------------ gốc chọn chạm cho MDInput
    /** Gốc GUI: con Control của Launcher (cửa sổ + mặt nạ) theo thứ tự cây, rồi CanvasLayer theo số layer. */
    function inputRoots() {
        var out = [], i;
        if (!_root) return out;
        for (i = 0; i < _root.gChildren.length; i++) {
            var c = _root.gChildren[i];
            if (!c.lazy && c.isControl && !c.isLayer) out.push({ node: c, layer: 0, ord: i });
        }
        var ls = MDLayout.layers();
        var extra = [];
        for (i = 0; i < ls.length; i++) {
            var L = ls[i];
            if (L._gdead) continue;
            var w = L, wi = -1;
            while (w && !w._mdWin) w = w.gParent;
            if (w) wi = w.getIndex();
            else { var r = L; while (r.gParent) r = r.gParent; if (r !== _root) continue; }
            extra.push({ node: L, layer: L.layer, ord: wi * 100000 + i });
        }
        extra.sort(function (a, b) { return a.layer - b.layer || a.ord - b.ord; });
        var below = [], above = [];
        for (i = 0; i < extra.length; i++) (extra[i].layer < 0 ? below : above).push(extra[i]);
        return below.concat(out, above);
    }

    // ------------------------------------------------------------------ khởi động / mỗi khung
    function init(rootNode) {
        _root = rootNode;
        _cache = {}; _stacks = {}; _nextZ = {}; _layerKeys = null;
        _mask = null; _mask2 = null; _maskRef = 0; _maskTw = null; _mask2Tw = null;
        _guardHeld = []; _guardActive = false;
        _timers = [];
        events = new Emitter();
        MDUI.events = events;
        MDLayout.addReadyHook(readyHook);
        MDInput.setRoots(inputRoots);
        MDInput.addInput(MDUI, guardInput);
    }
    /** Một khung: _process -> AnimationPlayer -> timer -> tween -> hạt -> bố cục / vẽ (thứ tự SceneTree::process). */
    function update(dt) {
        MDLayout.process(dt);
        MDAnim.tick(dt);
        tickTimers(dt);
        MDTween.tick(dt);
        if (typeof MDParticle !== 'undefined' && MDParticle.tick) MDParticle.tick(dt);
        MDLayout.flush(_root);
    }

    return {
        LAYER: LAYER, ST: ST, REG: REG, safeTopInset: safeTopInset,
        Page: Page, page: page, Emitter: Emitter, events: events,
        init: init, update: update, root: root,
        show: show, hide: hide, awaitHidden: awaitHidden, getUi: getUi,
        hasUi: function (n) { return !!getUi(n); },
        hideAll: hideAll, hideAllExcept: hideAllExcept, hideAllShowingExcept: hideAllShowingExcept,
        getTopWindow: getTopWindow,
        getTopUiName: function () { var w = getTopWindow(); return w ? w._ui_name : ''; },
        isTopOfStack: isTopOfStack, warmPool: warmPool, backButton: backButton,
        blockInputBriefly: blockInputBriefly, isCoveredByMask: isCoveredByMask, fadeOutMaskEarly: fadeOutMaskEarly,
        getWindowCount: function (layer) { return (_stacks[layer] || []).length; },
        after: after,
        /** px màn / px Godot của stage. */
        scale: function () { return MDLayout.stageScale(); },
        pressScale: pressScale, releaseScale: releaseScale, bindPressRelease: bindPressRelease, animPlay: animPlay,
        /** Kiểm thử: trạng thái mặt nạ. */
        _mask: function () { return _mask; }, _maskRef: function () { return _maskRef; },
        _stack: function (layer) { return (_stacks[layer || 0] || []).slice(); }
    };
})();
