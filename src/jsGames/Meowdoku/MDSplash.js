// FILE: src/jsGames/Meowdoku/MDSplash.js
/**
 * MDSplash — trang nạp đầu game (scripts/module/splash/view/splash_page.gd, scene splash_page): logo + thanh tiến độ có
 * mặt mèo chạy theo + câu trích dẫn (splash_slogan_N, lần đầu trong ngày luôn câu 0). Tiến độ tiệm cận 1 theo
 * min_wait_seconds (mặc định 3 s); Launcher gọi force_complete() rồi chờ signal loading_complete.
 */
var MDSplash = (function () {
    // splash_page.gd:8-31
    var PROGRESS_LEFT = -450.0, PROGRESS_WIDTH = 900.0, DEFAULT_MIN_WAIT = 3.0, FINISH_DUR = 0.1, SLOGAN_COUNT = 67;
    // PANDOKU: thanh tre màn chờ D (tools/md_panda.py SPLASH): lòng kem 190..890 đv; mặt gấu 104 rộng, tâm đi trước mép
    // thanh 8 -> che trọn đầu bo (bán kính 31) kể cả mép trên / dưới (anh dặn 01/11; mockup đi trước 30 lộ mép bo)
    PROGRESS_LEFT = -350.0; PROGRESS_WIDTH = 700.0;
    var MARK_DX = 8.0, MARK_HALF = 52.0;
    var QUOTE_PREFIX = 'splash_slogan_', AUTHOR_PREFIX = 'splash_slogan_author_';
    var DESIGN_H = 2400.0, RATIO_DESIGN = 1080.0 / 2400.0, RATIO_FIT = 1080.0 / 1920.0, TOP_ONLY_EDGE = 110.0;
    var BASE_KEYS = ['anchor_left', 'anchor_top', 'anchor_right', 'anchor_bottom',
        'offset_left', 'offset_top', 'offset_right', 'offset_bottom'];

    function today() {
        var d = new Date();
        function p2(v) { return (v < 10 ? '0' : '') + v; }
        return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

    var SplashPage = MDUI.page({
        _init: function () {
            this._current_progress = 0.0;
            this._min_wait_seconds = DEFAULT_MIN_WAIT;
            this._running = false;
            this._force_complete_requested = false;
            this._completed = false;
            this._finish_tween = null;
            this._is_first_today = false;
            this._shared_base = null;
            this._pin_base_top_dist = -1.0;
        },
        _ready: function () {
            var n = this.node;
            this._root = n.need('Root');
            this._top_pin = n.need('Root/TopPin');
            this._bottom_pin = n.need('Root/BottomPin');
            this._progress_bg = n.need('Root/BottomPin/ProgressBg');
            this._progress_fill = n.need('Root/BottomPin/ProgressFill');
            this._cat_face = n.need('Root/BottomPin/CatFace');
            this._logo = n.need('Root/BottomPin/Logo');
            this._quote_author = n.need('Root/TopPin/QuoteAuthor');
            this._quote_label = n.need('Root/TopPin/QuoteAuthor/QuoteLabel');
            this._author_label = n.need('Root/TopPin/QuoteAuthor/AuthorLabel');
        },
        // splash_page.gd:58-81
        on_show: function (params) {
            params = params || {};
            this._min_wait_seconds = params.min_wait_seconds !== undefined ? +params.min_wait_seconds : DEFAULT_MIN_WAIT;
            this._current_progress = 0.0;
            this._force_complete_requested = false;
            this._completed = false;
            this._running = true;
            if (this._finish_tween) { this._finish_tween.kill(); this._finish_tween = null; }
            var t = today();
            var st = typeof MDState !== 'undefined' && MDState.get_last_splash_date ? MDState : null;
            this._is_first_today = st ? st.get_last_splash_date() !== t : true;
            if (this._is_first_today && st) st.set_last_splash_date(t);
            this._apply_quote();
            this._capture_shared_base();
            this._restore_shared_base();
            this._apply_pin_adaptation();
            this._apply_progress(0.0);
            var self = this;
            this.node.setProcess(function (dt) { self._process(dt); });
        },
        _shared_layout_nodes: function () {
            return [this._top_pin, this._bottom_pin, this._quote_author, this._progress_bg, this._progress_fill,
                this._logo, this._cat_face];
        },
        _capture_shared_base: function () {
            if (this._shared_base) return;
            this._shared_base = [];
            var nodes = this._shared_layout_nodes();
            for (var i = 0; i < nodes.length; i++) {
                var snap = {}, nd = nodes[i];
                for (var k = 0; k < BASE_KEYS.length; k++) snap[BASE_KEYS[k]] = nd.P[BASE_KEYS[k]] || 0;
                this._shared_base.push([nd, snap]);
            }
            var tp = this._top_pin;
            this._pin_base_top_dist = (tp.P.anchor_top || 0) * DESIGN_H + (tp.P.offset_top || 0);
        },
        _restore_shared_base: function () {
            for (var i = 0; i < this._shared_base.length; i++) {
                var nd = this._shared_base[i][0], snap = this._shared_base[i][1];
                for (var k in snap) if (snap.hasOwnProperty(k)) nd.setProp(k, snap[k]);
            }
        },
        // splash_page.gd:107-128 — khung nhìn thấp (tỉ lệ rộng / cao lớn hơn thiết kế 1080x2400) kéo khối trích dẫn lên
        _apply_pin_adaptation: function () {
            var target = lerp(this._pin_base_top_dist, TOP_ONLY_EDGE, this._resolve_pin_adapt_factor());
            var d = this._pin_base_top_dist - target;
            var tp = this._top_pin;
            tp.setProp('offset_top', (tp.P.offset_top || 0) - d);
            tp.setProp('offset_bottom', (tp.P.offset_bottom || 0) - d);
        },
        _resolve_pin_adapt_factor: function () {
            var w = this._root.gw, h = this._root.gh;
            if (w <= 0 || h <= 0) return 0.0;
            var ratio = w / h;
            if (ratio <= RATIO_DESIGN) return 0.0;
            return clamp((ratio - RATIO_DESIGN) / (RATIO_FIT - RATIO_DESIGN), 0.0, 1.0);
        },
        // splash_page.gd:131-142: câu 0 lần đầu trong ngày, không thì ngẫu nhiên 1..66
        _apply_quote: function () {
            var idx = 0;
            if (!this._is_first_today) idx = 1 + Math.floor(Math.random() * (SLOGAN_COUNT - 1));
            this._quote_label.setText(MDData.tr(QUOTE_PREFIX + idx));
            this._author_label.setVisibleG(true);
            this._author_label.setText('- ' + MDData.tr(AUTHOR_PREFIX + idx));
        },
        on_hide: function () {
            MDInput.cancelFocus();          // gốc: phát nhả cho mọi ngón (Input.parse_input_event)
            this._running = false;
            this.node.setProcess(null);
            if (this._finish_tween && this._finish_tween.isValid()) { this._finish_tween.kill(); this._finish_tween = null; }
            this.node.setVisibleG(false);
        },
        _process: function (dt) {
            if (!this._running || this._completed) return;
            this._current_progress += (1.0 - this._current_progress) * (dt / this._min_wait_seconds);
            if (this._current_progress > 1.0) this._current_progress = 1.0;
            this._apply_progress(this._current_progress);
            if (this._current_progress >= 1.0 && this._force_complete_requested) { this._finalize(); return; }
            if (this._force_complete_requested && !this._finish_tween) this._start_finish_tween();
        },
        force_complete: function () {
            if (this._completed || this._force_complete_requested) return;
            this._force_complete_requested = true;
            if (this._current_progress >= 1.0) this._finalize();
        },
        _start_finish_tween: function () {
            var self = this;
            this._finish_tween = MDTween.create(this.node);
            this._finish_tween.tweenMethod(function (v) { self._apply_progress(v); }, this._current_progress, 1.0, FINISH_DUR);
            this._finish_tween.on('finished', function () { self._finalize(); });
        },
        _apply_progress: function (v) {
            this._current_progress = v;
            this._progress_fill.setProp('offset_right', PROGRESS_LEFT + PROGRESS_WIDTH * v);
            var cx = PROGRESS_LEFT + PROGRESS_WIDTH * v;
            this._cat_face.setProp('offset_left', cx + MARK_DX - MARK_HALF);
            this._cat_face.setProp('offset_right', cx + MARK_DX + MARK_HALF);
        },
        _finalize: function () {
            if (this._completed) return;
            this._completed = true;
            this._running = false;
            this.node.setProcess(null);
            this._apply_progress(1.0);
            this.node.emit('loading_complete');
        }
    });
    MDLayout.script('scripts/module/splash/view/splash_page.gd', SplashPage);
    return { SplashPage: SplashPage };
})();
