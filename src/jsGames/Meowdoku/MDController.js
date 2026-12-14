// FILE: src/jsGames/Meowdoku/MDController.js
/**
 * Meowdoku (clone Meowdoku: Brain Puzzle Games 1.19.1, Oakever, Godot 4) — cửa vào: MeowdokuGameScene + Launcher
 * (scripts/module/ui/panel/launcher.gd, scene chính của bản gốc).
 *
 * Toạ độ: canvas Godot 1080 × max(1920, …) (ui_manager.gd apply_design_canvas: content_scale_size 1080 × 1920, aspect
 * EXPAND): s = min(winW / 1080, winH / 1920), khung nhìn winW / s × winH / s. Node "stage" scale s; trong đó px Godot
 * (MDLayout tự lật y). Host lớp (CanvasLayer) nằm trên stage. Nền = default_clear_color của Godot (project.godot không đặt:
 * 0,3 xám) — chỉ lộ ra khi không trang nào phủ.
 *
 * Luồng khởi động (launcher.gd _ready, bản Android, người chơi mới / nhóm control):
 *  1. Màn chờ gốc của APK: GodotApp.onCreate phủ ImageView splash_bg.png (centerCrop) lên toàn màn; Launcher chờ 1,0 s
 *     (OS.has_feature("android")) rồi show_ui(SPLASH) và SplashPlugin.hideSplash(500): ảnh mờ dần 0,5 s
 *     (ViewPropertyAnimator, nội suy AccelerateDecelerate) rồi gỡ.
 *  2. SoundManager.warmup_sfx (MDSound.preload), dựng sẵn GAME (+ prewarm_board cỡ bàn màn hiện tại) / HOME / DAILY (trừ
 *     khi daily đã xong) / trang rank (khi hoạt động rank đang chạy, phần thưởng chờ nhận) — mỗi bước một khung như
 *     warm_pool_async.
 *  3. _wait_splash_complete: đã quá 2 s kể từ _ready thì chờ 0,5 s, không thì chờ tới mốc 2 s + 0,5 s; force_complete()
 *     -> loading_complete.
 *  4. _route_to_target_page: xong tutorial -> HOME, chưa -> TUTORIAL; ẩn SPLASH.
 * Không có trong bản portal (bỏ hẳn): quyền riêng tư / ATT / CMP / push / UniKit / tài khoản & tải lại mềm / shortcut /
 * cheat / Tracker / log Crashlytics.
 *
 * Back cứng (onKeyReleased) -> UIManager._on_back_button (MDUI.backButton). Thoát game (get_tree().quit() của gốc) ->
 * MDController.quit() về danh sách game.
 */
var MDController = (function () {
    var NATIVE_SPLASH_WAIT = 1.0;      // launcher.gd: await create_timer(1.0) trên Android
    var NATIVE_SPLASH_FADE = 0.5;      // _hide_native_splash(500)
    var DAILY_PREWARM_SIZE = 10;       // launcher.gd _DAILY_PREWARM_SIZE

    var _scene = null, _t0 = 0, _splash = null, _jobs = [], _startupComplete = false;
    var _native = null, _nativeFade = -1, _nativeDur = NATIVE_SPLASH_FADE;

    function has(o, m) { return typeof o !== 'undefined' && o && typeof o[m] === 'function'; }
    function state(m, dv) {
        if (typeof MDState === 'undefined' || !has(MDState, m)) return dv;
        try { return MDState[m](); } catch (e) { cc.log('MD launcher MDState.' + m + ': ' + e); return dv; }
    }
    /** await get_tree().process_frame: chạy đầu khung sau. */
    function nextFrame(fn) { _jobs.push(fn); }
    /** Gọi hàm có thể bất đồng bộ của trang (tham số cuối là callback xong) — như await page.prewarm_board(sz). */
    function callAsync(obj, m, args, done) {
        if (!obj || typeof obj[m] !== 'function') { done(); return; }
        var fn = obj[m];
        if (fn.length > args.length) { fn.apply(obj, args.concat([done])); return; }
        try { fn.apply(obj, args); } catch (e) { cc.log('MD launcher ' + m + ': ' + e + '\n' + (e && e.stack)); }
        done();
    }

    // ------------------------------------------------------------------ màn chờ gốc của APK
    function showNativeSplash(scene) {
        var ws = cc.winSize;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var fr = MDArt.frame('android/splash_bg.png');
        if (fr) {
            var sp = new cc.Sprite(fr), sz = fr.getOriginalSize();
            sp.setScale(Math.max(ws.width / sz.width, ws.height / sz.height));           // ImageView centerCrop
            sp.setPosition(ws.width / 2, ws.height / 2);
            node.addChild(sp);
        }
        scene.addChild(node, 1000);
        // View Android phủ trên mặt GL: trên cả CanvasLayer (globalZOrder lớp * 10000 + z của MDLayout)
        node.setGlobalZOrder(100000000);
        (function walk(n) { var ch = n.getChildren(); for (var i = 0; i < ch.length; i++) { ch[i].setGlobalZOrder(100000000); walk(ch[i]); } })(node);
        _native = node;
        _nativeFade = -1;
    }
    /** SplashPlugin.hideSplash(fade_ms): view.animate().alpha(0).setDuration(fade) rồi gỡ view. */
    function hideNativeSplash(sec) {
        if (!_native) return;
        _nativeFade = 0;
        _nativeDur = sec;
    }
    function tickNative(dt) {
        if (!_native || _nativeFade < 0) return;
        _nativeFade += dt;
        var t = _nativeDur > 0 ? Math.min(1, _nativeFade / _nativeDur) : 1;
        var f = Math.cos((t + 1) * Math.PI) / 2 + 0.5;                                   // AccelerateDecelerateInterpolator
        _native.setOpacity(Math.round(255 * (1 - f)));
        if (t >= 1) { _native.removeFromParent(); _native = null; }
    }

    // ------------------------------------------------------------------ launcher.gd
    /**
     * Thông báo app của Godot (SceneTree -> root.propagate_notification): vào nền FOCUS_OUT (2017) rồi PAUSED (2015)
     * (thứ tự Godot Android onPause), quay lại FOCUS_IN (2016). Listener gọi qua biến toàn cục: JS nạp lại vẫn tới bản mới.
     */
    var NOTIFY_PAUSED = 2015, NOTIFY_FOCUS_IN = 2016, NOTIFY_FOCUS_OUT = 2017;
    function unbindFocus() {
        var h = cc._mdFocusHooks;
        if (!h) return;
        try { if (h.hide) cc.eventManager.removeListener(h.hide); } catch (e) {}
        try { if (h.show) cc.eventManager.removeListener(h.show); } catch (e) {}
        cc._mdFocusHooks = null;
    }
    function bindFocus() {
        unbindFocus();
        if (!cc.eventManager || !cc.eventManager.addCustomListener) return;
        var evHide = cc.game && cc.game.EVENT_HIDE ? cc.game.EVENT_HIDE : 'game_on_hide';
        var evShow = cc.game && cc.game.EVENT_SHOW ? cc.game.EVENT_SHOW : 'game_on_show';
        cc._mdFocusHooks = {
            hide: cc.eventManager.addCustomListener(evHide, function () { MDController._appFocus(false); }),
            show: cc.eventManager.addCustomListener(evShow, function () { MDController._appFocus(true); })
        };
    }
    function _appFocus(on) {
        // app ẩn: ghi ngay md_endgame / md_round đang gom (MDState.setLazyWrites) — Android có thể giết app nền
        if (!on && typeof MDState !== 'undefined' && has(MDState, 'flushLazy')) MDState.flushLazy();
        var root = _scene ? MDUI.root() : null;
        if (!root) return;
        var list = on ? [NOTIFY_FOCUS_IN] : [NOTIFY_FOCUS_OUT, NOTIFY_PAUSED];
        for (var i = 0; i < list.length; i++) MDLayout.propagateNotification(root, list[i]);
    }

    function start(scene) {
        _scene = scene;
        _t0 = Date.now();                              // _perf_t0
        _startupComplete = false;
        _splash = null;
        _jobs = [];
        // mỗi lần vào game từ portal = mở app: nạp lại save (cold start của MDSelect / Rank / Streak) + phiên (session_manager.gd)
        try {
            if (typeof MDState !== 'undefined' && has(MDState, 'load')) MDState.load();
            // PANDOKU 05/11 (giật lag): gom ghi md_endgame / md_round, ghi khi dừng tay (MDState.tickLazy mỗi khung)
            if (typeof MDState !== 'undefined' && has(MDState, 'setLazyWrites')) MDState.setLazyWrites(true);
            if (typeof MDSession !== 'undefined' && has(MDSession, 'bindAppEvents')) MDSession.bindAppEvents();
            if (typeof MDTracker !== 'undefined') MDTracker.reset();                   // dict ván trong bộ nhớ rỗng lúc mở app
            if (typeof MDAward !== 'undefined') MDAward.on_app_start();                // AwardManager._ready: cộng nốt thưởng dở
            bindFocus();
            if (typeof MDFx !== 'undefined' && has(MDFx, 'setHost') && typeof MDState !== 'undefined') MDFx.setHost(MDState);
        } catch (e) { cc.log('MD launcher MDState.load: ' + e + '\n' + (e && e.stack)); }
        state('consume_first_session_persist');
        // PANDOKU (anh chốt 01/11): bỏ màn logo nhà phát hành gốc của APK (android/splash_bg.png, showNativeSplash 1 s + mờ
        // 0,5 s) — vào thẳng màn tải Pandoku.
        MDUI.after(0, afterNativeWait);
    }
    function afterNativeWait() {
        _splash = MDUI.show('splash');
        hideNativeSplash(NATIVE_SPLASH_FADE);
        MDSound.preload();                             // SoundManager.warmup_sfx
        prewarmGame(function () {
            prewarmHome(function () {
                prewarmDaily(function () {
                    prewarmActivityPages(function () {
                        waitSplashComplete(function () { routeToTargetPage(); });
                    });
                });
            });
        });
    }
    /** warm_pool_async: tải scene (ít nhất một khung) rồi dựng ẩn vào cache. */
    function warmPoolAsync(name, done) {
        nextFrame(function () {
            try { MDUI.warmPool(name); } catch (e) { cc.log('MD launcher warm ' + name + ': ' + e + '\n' + (e && e.stack)); }
            done();
        });
    }
    function prewarmGame(done) {
        warmPoolAsync('game', function () {
            // GameState.get_current_level() + SizeModifier.get_size(lv) (MDSelect giữ phần chọn màn của GameState)
            var sz = 0;
            if (typeof MDSelect !== 'undefined') {
                try { sz = MDSelect.getSize(MDSelect.getCurrentLevel()); } catch (e) { cc.log('MD launcher size: ' + e); }
            }
            var game = MDUI.getUi('game');
            if (game && sz > 0) callAsync(game, 'prewarm_board', [sz], done);
            else done();
        });
    }
    // PANDOKU lag (05/11, anh: "bảng level hoàn thành vẫn bị giật"): trang thắng dựng lần đầu lúc thắng (đo BlueStacks
    // MDUI.show('win') 307 ms) -> dựng sẵn trong màn tải như game / home
    function prewarmHome(done) {
        warmPoolAsync('home', function () {
            warmPoolAsync('win', function () { var w = MDUI.getUi('win'); warmTree(w && w.node, done); });
        });
    }
    // PANDOKU lag (06/11, anh: "hiện bảng kết thúc vẫn giật"): trang thắng còn mở lười 43 node trong lúc chạy (pháo hoa, tia,
    // sao, BankBtn...; khung 50-76 ms BlueStacks) -> mở sẵn cả cây trong màn tải, WARM_NEED_PER_FRAME node mỗi khung (trang
    // đang ẩn: hạt không chạy, spine đứng)
    var WARM_NEED_PER_FRAME = 4;
    function warmTree(root, done) {
        var q = root ? [root] : [];
        (function step() {
            var n = 0;
            try {
                while (q.length && n < WARM_NEED_PER_FRAME) {
                    var x = q.shift();
                    if (!x || x._gdead) continue;
                    if (x.lazy) { x = x.need(); n++; if (!x) continue; }
                    for (var k = 0; k < x.gChildren.length; k++) q.push(x.gChildren[k]);
                }
            } catch (e) { cc.log('MD launcher warmTree: ' + e); q = []; }
            if (q.length) nextFrame(step); else done();
        })();
    }
    function prewarmDaily(done) {
        done(); return;                         // PANDOKU lõi (anh 01/11): bỏ Daily Challenge: không dựng sẵn trang
        // DailyEntryState.is_done_like(compute_state()): DONE / REPLAY thì không dựng sẵn
        if (typeof MDSelect !== 'undefined') {
            var ds = -1;
            try { ds = MDSelect.dailyEntryState(); } catch (e) { cc.log('MD launcher daily: ' + e); }
            if (ds === MDSelect.DAILY.DONE || ds === MDSelect.DAILY.REPLAY) { done(); return; }
        }
        warmPoolAsync('daily_game', function () {
            callAsync(MDUI.getUi('daily_game'), 'prewarm_board', [DAILY_PREWARM_SIZE], done);
        });
    }
    function prewarmActivityPages(done) {
        done(); return;                         // PANDOKU lõi (anh 01/11): bỏ xếp hạng: không dựng sẵn trang
        var steps = [];
        var running = false, pending = false;
        if (typeof MDRank !== 'undefined') {
            try {
                running = !!MDRank.isRunning();
                var pr = MDRank.getPendingReward();
                pending = !!(pr && (pr.length || Object.keys(pr).length));
            } catch (e) { cc.log('MD launcher rank: ' + e); }
        }
        if (running) {
            var list = typeof MDAB !== 'undefined' && MDAB.podium_per_game && has(MDAB.podium_per_game, 'is_list_podium_style') &&
                MDAB.podium_per_game.is_list_podium_style();
            steps.push(list ? 'rank_activity_change_v2' : 'rank_activity_change');
        }
        if (pending) steps.push('award');
        (function next(i) {
            if (i >= steps.length) { done(); return; }
            warmPoolAsync(steps[i], function () { next(i + 1); });
        })(0);
    }
    function waitSplashComplete(done) {
        if (!_splash || !_splash.node || _splash.node._gdead) { done(); return; }
        var el = Date.now() - _t0;
        var wait = el >= 2000 ? 0.5 : (2000 - el) / 1000 + 0.5;
        MDUI.after(wait, function () {
            if (!_splash || _splash.node._gdead) { done(); return; }
            var fired = false;
            var fn = function () {
                if (fired) return;
                fired = true;
                _splash.node.off('loading_complete', fn);
                done();
            };
            _splash.node.on('loading_complete', fn);
            _splash.force_complete();
        });
    }
    function routeToTargetPage() {
        if (state('is_tutorial_done', false)) MDUI.show('home');
        else MDUI.show('tutorial');
        MDUI.hide('splash');
        _startupComplete = true;
        cc.log('MD launcher xong ' + (Date.now() - _t0) + ' ms');
    }

    /** Mỗi khung: process_frame (việc chờ khung) -> SceneTree::process (MDUI.update) -> màn chờ APK (luồng UI Android). */
    function update(dt) {
        if (_jobs.length) {
            var j = _jobs;
            _jobs = [];
            for (var i = 0; i < j.length; i++) {
                try { j[i](); } catch (e) { cc.log('MD launcher job: ' + e + '\n' + (e && e.stack)); }
            }
        }
        MDUI.update(dt);
        if (typeof MDState !== 'undefined' && MDState.tickLazy) MDState.tickLazy();
        if (typeof MDShader !== 'undefined' && MDShader.tick) MDShader.tick(dt);
        tickNative(dt);
    }
    /** get_tree().quit(): về danh sách game của portal. */
    function quit() {
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
    /** Scene cocos bị huỷ: dọn danh sách toàn cục giữ node đã chết (mở lại game là dựng mới từ đầu). */
    function teardown() {
        // rời Pandoku: tắt nhạc nền + tiếng (trước đây không ai gọi -> tiếng mưa bật trong Setting còn kêu ngoài portal)
        if (typeof MDSound !== 'undefined' && MDSound.stopAll) MDSound.stopAll();
        _jobs = [];
        _splash = null;
        _native = null;
        _scene = null;
        if (typeof MDSession !== 'undefined' && has(MDSession, 'stop')) MDSession.stop();
        unbindFocus();
        if (typeof MDState !== 'undefined' && has(MDState, 'flush')) MDState.flush();
        MDTween.killAll();
        MDAnim.reset();
        if (typeof MDParticle !== 'undefined') MDParticle.reset();
        if (typeof MDShader !== 'undefined') MDShader.reset();
        if (typeof MDAds !== 'undefined') MDAds.reset();
        MDLayout.reset();
        MDInput.reset();
        // 08/12: handler count_changed của RedDot (nút Settings sảnh...) chết cùng scene; để lại thì mở lại game, mở Settings
        // ra lỗi "setVisible : Invalid Native Object" (máy, app test).
        if (typeof MDRedDot !== 'undefined' && MDRedDot.resetHandlers) MDRedDot.resetHandlers();
    }

    return {
        start: start, update: update, quit: quit, teardown: teardown,
        _appFocus: _appFocus, isStartupComplete: function () { return _startupComplete; },
        /** Kiểm thử: thời điểm _ready và màn chờ APK. */
        _t0: function () { return _t0; }, _native: function () { return _native; }
    };
})();

var MeowdokuGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        MDArt.preload();
        var ws = cc.winSize, s = Math.min(ws.width / 1080, ws.height / 1920);
        this.vw = ws.width / s;
        this.vh = ws.height / s;
        MDLayout.setView(this.vw, this.vh, s);
        MDInput.setView(s, this.vh);
        // default_clear_color (0,3; 0,3; 0,3): Godot xoá màn TRƯỚC mọi thứ — globalZOrder thấp nhất, kẻo đè các node
        // z_index âm (nền Background z -1 của splash_page từng ra xám thay vì kem)
        var clear = new cc.LayerColor(cc.color(77, 77, 77, 255));
        clear.setGlobalZOrder(-100000000);
        this.addChild(clear, -1);
        var st = this.stage = new cc.Node();
        st.setScale(s);
        this.addChild(st);
        var launcher = this.launcher = new MDLayout.Node({ n: 'Launcher', t: 'Node' }, { R: [] }, null);
        st.addChild(launcher, 0);
        this.layers = new cc.Node();
        st.addChild(this.layers, 10);
        MDLayout.setLayerHost(this.layers);
        MDUI.init(launcher);
        MDInput.attach(this);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code === cc.KEY.back || code === cc.KEY.escape) MDUI.backButton();
            }
        }), this);
        this.scheduleUpdate();
        MDController.start(this);
    },
    update: function (dt) {
        MDController.update(dt);
    },
    onExit: function () {
        MDController.teardown();
        this._super();
    }
});
