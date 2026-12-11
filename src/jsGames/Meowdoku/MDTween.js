// FILE: src/jsGames/Meowdoku/MDTween.js
/**
 * MDTween — Tween của Godot 4 (scene/animation/tween.cpp) cho cây MDLayout. Script gốc dùng create_tween() khắp nơi
 * (nảy nút, chữ bay, điểm chạy...) nên giữ đúng ngữ nghĩa:
 *   - Tween = các bước chạy nối tiếp; mỗi bước có một hay nhiều tweener chạy song song (parallel() / set_parallel(true)).
 *     Bước xong khi mọi tweener của nó xong; phần thời gian dư chảy sang bước sau trong cùng khung (Tween::step).
 *   - tweenProperty(target, prop, to, dur): lấy giá trị đầu lúc bước bắt đầu (hoặc from() / fromCurrent()), asRelative(),
 *     setDelay(), setTrans() / setEase() riêng (mặc định theo tween: LINEAR, IN_OUT).
 *   - tweenInterval(t), tweenCallback(fn) (+ setDelay), tweenMethod(fn, from, to, dur).
 *   - setLoops(n) (0 = vô hạn), setSpeedScale, kill(), stop(), pause(), play(), isValid(), isRunning(); finished /
 *     stepFinished / loopFinished qua .on('finished', fn).
 *   - Gắn node (create(node)): node bị huỷ (không còn hợp lệ / đã gỡ khỏi cây và đánh dấu _gdead) thì tween chết.
 * Giá trị: số, mảng số (Vector2 [x, y]), Color {c: [r, g, b, a]}; nội suy = lerp(đầu, đầu + delta, f) với
 * f = phương trình chuyển tiếp(t, 0, 1, d) (Tween::interpolate_variant). Phương trình: easing_equations.h của Godot.
 * Target là MDLayout.Node / Lazy (getProp / setProp theo tên thuộc tính Godot, kể cả "modulate:a", "position:x") hoặc
 * object JS thường (đọc / ghi trường cùng tên).
 * MDTween.tick(dt) chạy mọi tween (trang gọi mỗi khung, sau MDAnim.tick).
 */
var MDTween = (function () {
    var PI = Math.PI;
    var TRANS = { LINEAR: 0, SINE: 1, QUINT: 2, QUART: 3, QUAD: 4, EXPO: 5, ELASTIC: 6, CUBIC: 7, CIRC: 8, BOUNCE: 9,
        BACK: 10, SPRING: 11 };
    var EASE = { IN: 0, OUT: 1, IN_OUT: 2, OUT_IN: 3 };

    // ------------------------------------------------------------------ easing_equations.h (t, b, c, d)
    function bounceOut(t, b, c, d) {
        t /= d;
        if (t < 1 / 2.75) return c * (7.5625 * t * t) + b;
        if (t < 2 / 2.75) { t -= 1.5 / 2.75; return c * (7.5625 * t * t + 0.75) + b; }
        if (t < 2.5 / 2.75) { t -= 2.25 / 2.75; return c * (7.5625 * t * t + 0.9375) + b; }
        t -= 2.625 / 2.75;
        return c * (7.5625 * t * t + 0.984375) + b;
    }
    function springOut(t, b, c, d) {
        t /= d;
        var s = 1 - t;
        t = (Math.sin(t * PI * (0.2 + 2.5 * t * t * t)) * Math.pow(s, 2.2) + t) * (1 + (1.2 * s));
        return c * t + b;
    }
    var EQ = [];
    EQ[TRANS.LINEAR] = function () { function f(t, b, c, d) { return c * t / d + b; } return [f, f, f, f]; }();
    EQ[TRANS.SINE] = [
        function (t, b, c, d) { return -c * Math.cos(t / d * (PI / 2)) + c + b; },
        function (t, b, c, d) { return c * Math.sin(t / d * (PI / 2)) + b; },
        function (t, b, c, d) { return -c / 2 * (Math.cos(PI * t / d) - 1) + b; }
    ];
    EQ[TRANS.QUINT] = [
        function (t, b, c, d) { return c * Math.pow(t / d, 5) + b; },
        function (t, b, c, d) { return c * (Math.pow(t / d - 1, 5) + 1) + b; },
        function (t, b, c, d) { t = t / d * 2; if (t < 1) return c / 2 * Math.pow(t, 5) + b; return c / 2 * (Math.pow(t - 2, 5) + 2) + b; }
    ];
    EQ[TRANS.QUART] = [
        function (t, b, c, d) { return c * Math.pow(t / d, 4) + b; },
        function (t, b, c, d) { return -c * (Math.pow(t / d - 1, 4) - 1) + b; },
        function (t, b, c, d) { t = t / d * 2; if (t < 1) return c / 2 * Math.pow(t, 4) + b; return -c / 2 * (Math.pow(t - 2, 4) - 2) + b; }
    ];
    EQ[TRANS.QUAD] = [
        function (t, b, c, d) { return c * Math.pow(t / d, 2) + b; },
        function (t, b, c, d) { t /= d; return -c * t * (t - 2) + b; },
        function (t, b, c, d) { t = t / d * 2; if (t < 1) return c / 2 * Math.pow(t, 2) + b; return -c / 2 * ((t - 1) * (t - 3) - 1) + b; }
    ];
    EQ[TRANS.EXPO] = [
        function (t, b, c, d) { if (t === 0) return b; return c * Math.pow(2, 10 * (t / d - 1)) + b - c * 0.001; },
        function (t, b, c, d) { if (t === d) return b + c; return c * 1.001 * (-Math.pow(2, -10 * t / d) + 1) + b; },
        function (t, b, c, d) {
            if (t === 0) return b;
            if (t === d) return b + c;
            t = t / d * 2;
            if (t < 1) return c / 2 * Math.pow(2, 10 * (t - 1)) + b - c * 0.0005;
            return c / 2 * 1.0005 * (-Math.pow(2, -10 * (t - 1)) + 2) + b;
        }
    ];
    EQ[TRANS.ELASTIC] = [
        function (t, b, c, d) {
            if (t === 0) return b;
            t /= d;
            if (t === 1) return b + c;
            t -= 1;
            var p = d * 0.3, a = c * Math.pow(2, 10 * t), s = p / 4;
            return -(a * Math.sin((t * d - s) * (2 * PI) / p)) + b;
        },
        function (t, b, c, d) {
            if (t === 0) return b;
            t /= d;
            if (t === 1) return b + c;
            var p = d * 0.3, s = p / 4;
            return c * Math.pow(2, -10 * t) * Math.sin((t * d - s) * (2 * PI) / p) + c + b;
        },
        function (t, b, c, d) {
            if (t === 0) return b;
            t /= d / 2;
            if (t === 2) return b + c;
            var p = d * (0.3 * 1.5), a = c, s = p / 4;
            if (t < 1) {
                t -= 1;
                a *= Math.pow(2, 10 * t);
                return -0.5 * (a * Math.sin((t * d - s) * (2 * PI) / p)) + b;
            }
            t -= 1;
            a *= Math.pow(2, -10 * t);
            return a * Math.sin((t * d - s) * (2 * PI) / p) * 0.5 + c + b;
        }
    ];
    EQ[TRANS.CUBIC] = [
        function (t, b, c, d) { t /= d; return c * t * t * t + b; },
        function (t, b, c, d) { t = t / d - 1; return c * (t * t * t + 1) + b; },
        function (t, b, c, d) { t /= d / 2; if (t < 1) return c / 2 * t * t * t + b; t -= 2; return c / 2 * (t * t * t + 2) + b; }
    ];
    EQ[TRANS.CIRC] = [
        function (t, b, c, d) { t /= d; return -c * (Math.sqrt(1 - t * t) - 1) + b; },
        function (t, b, c, d) { t = t / d - 1; return c * Math.sqrt(1 - t * t) + b; },
        function (t, b, c, d) {
            t /= d / 2;
            if (t < 1) return -c / 2 * (Math.sqrt(1 - t * t) - 1) + b;
            t -= 2;
            return c / 2 * (Math.sqrt(1 - t * t) + 1) + b;
        }
    ];
    EQ[TRANS.BOUNCE] = [
        function (t, b, c, d) { return c - bounceOut(d - t, 0, c, d) + b; },
        bounceOut,
        function (t, b, c, d) {
            if (t < d / 2) return (c - bounceOut(d - t * 2, 0, c, d)) * 0.5 + b;   // in(t*2, 0, c, d) * 0.5 + b
            return bounceOut(t * 2 - d, 0, c, d) * 0.5 + c * 0.5 + b;
        }
    ];
    EQ[TRANS.BACK] = [
        function (t, b, c, d) { var s = 1.70158; t /= d; return c * t * t * ((s + 1) * t - s) + b; },
        function (t, b, c, d) { var s = 1.70158; t = t / d - 1; return c * (t * t * ((s + 1) * t + s) + 1) + b; },
        function (t, b, c, d) {
            var s = 1.70158 * 1.525;
            t /= d / 2;
            if (t < 1) return c / 2 * (t * t * ((s + 1) * t - s)) + b;
            t -= 2;
            return c / 2 * (t * t * ((s + 1) * t + s) + 2) + b;
        }
    ];
    EQ[TRANS.SPRING] = [
        function (t, b, c, d) { return c - springOut(d - t, 0, c, d) + b; },
        springOut,
        function (t, b, c, d) {
            if (t < d / 2) return (c - springOut(d - t * 2, 0, c, d)) * 0.5 + b;
            return springOut(t * 2 - d, 0, c, d) * 0.5 + c * 0.5 + b;
        }
    ];
    // OUT_IN chung: nửa đầu out, nửa sau in
    for (var _i = 0; _i < EQ.length; _i++) {
        (function (row) {
            if (row[3]) return;
            row[3] = function (t, b, c, d) {
                if (t < d / 2) return row[1](t * 2, b, c / 2, d);
                return row[0](t * 2 - d, b + c / 2, c / 2, d);
            };
        })(EQ[_i]);
    }
    /** Tween.interpolate_value / run_equation: phân số đã ease (0..1 có thể vượt) tại t trên d. */
    function ease(trans, easeType, t, d) {
        if (d <= 0) return 1;
        return EQ[trans][easeType](t, 0, 1, d);
    }

    // ------------------------------------------------------------------ giá trị
    function isColor(v) { return v && typeof v === 'object' && v.c; }
    function add(a, b) {
        if (typeof a === 'number') return a + b;
        if (isColor(a)) return { c: [a.c[0] + b.c[0], a.c[1] + b.c[1], a.c[2] + b.c[2], a.c[3] + b.c[3]] };
        if (a && a.length !== undefined) { var o = []; for (var i = 0; i < a.length; i++) o.push(a[i] + b[i]); return o; }
        return b;
    }
    function sub(a, b) {
        if (typeof a === 'number') return a - b;
        if (isColor(a)) return { c: [a.c[0] - b.c[0], a.c[1] - b.c[1], a.c[2] - b.c[2], a.c[3] - b.c[3]] };
        if (a && a.length !== undefined) { var o = []; for (var i = 0; i < a.length; i++) o.push(a[i] - b[i]); return o; }
        return a;
    }
    function lerp(a, b, f) {
        if (typeof a === 'number') return a + (b - a) * f;
        if (isColor(a)) {
            return { c: [a.c[0] + (b.c[0] - a.c[0]) * f, a.c[1] + (b.c[1] - a.c[1]) * f, a.c[2] + (b.c[2] - a.c[2]) * f,
                a.c[3] + (b.c[3] - a.c[3]) * f] };
        }
        if (a && a.length !== undefined) { var o = []; for (var i = 0; i < a.length; i++) o.push(a[i] + (b[i] - a[i]) * f); return o; }
        return f < 1 ? a : b;
    }
    function norm(v) {
        if (v && typeof v === 'object' && v.length === undefined && !v.c && v.r !== undefined && v.a !== undefined) {
            return { c: [v.r, v.g, v.b, v.a] };
        }
        if (v && typeof v === 'object' && v.length === undefined && !v.c && v.x !== undefined) return [v.x, v.y];
        return v;
    }
    function getP(target, prop) {
        if (target.getProp) return target.getProp(prop);
        return target[prop];
    }
    function setP(target, prop, v) {
        if (target.setProp) target.setProp(prop, v);
        else target[prop] = v;
    }

    // ------------------------------------------------------------------ tweener
    function Tweener(kind) {
        this.kind = kind; this.delay = 0; this.elapsed = 0; this.finished = false;
        this.trans = -1; this.ease = -1; this.tween = null;
    }
    Tweener.prototype.setDelay = function (d) { this.delay = d; return this; };
    Tweener.prototype.setTrans = function (t) { this.trans = t; return this; };
    Tweener.prototype.setEase = function (e) { this.ease = e; return this; };
    Tweener.prototype.from = function (v) { this.fromVal = norm(v); this.hasFrom = true; return this; };
    Tweener.prototype.fromCurrent = function () { this.fromCur = true; return this; };
    Tweener.prototype.asRelative = function () { this.relative = true; return this; };
    Tweener.prototype._tr = function () { return this.trans >= 0 ? this.trans : this.tween.defTrans; };
    Tweener.prototype._ea = function () { return this.ease >= 0 ? this.ease : this.tween.defEase; };
    Tweener.prototype.start = function () {
        this.elapsed = 0;
        this.finished = false;
        if (this.kind === 'prop') {
            this.cont = !this.hasFrom;
            if (this.hasFrom) this.init = this.fromVal;
            else if (this.delay === 0 || this.fromCur) { this.init = norm(getP(this.target, this.prop)); this.cont = false; }
            this._prep();
        }
    };
    Tweener.prototype._prep = function () {
        if (this.init === undefined) return;
        this.fin = this.relative ? add(this.init, this.to) : this.to;
        this.delta = sub(this.fin, this.init);
    };
    /** Một bước; trả [đang chạy, thời gian dư]. */
    Tweener.prototype.step = function (dt) {
        if (this.finished) return [false, dt];
        this.elapsed += dt;
        if (this.kind === 'interval') {
            if (this.elapsed < this.dur) return [true, 0];
            this.finished = true;
            return [false, this.elapsed - this.dur];
        }
        if (this.kind === 'call') {
            if (this.elapsed < this.delay) return [true, 0];
            this.finished = true;
            try { this.fn(); } catch (e) { cc.log('MDTween callback: ' + e + '\n' + (e && e.stack)); }
            return [false, this.elapsed - this.delay];
        }
        if (this.elapsed < this.delay) return [true, 0];
        if (this.kind === 'prop' && this.cont) {
            // giá trị đầu lấy lúc hết delay (PropertyTweener do_continue_delayed)
            this.init = norm(getP(this.target, this.prop));
            this._prep();
            this.cont = false;
        }
        var t = Math.min(this.elapsed - this.delay, this.dur);
        if (t < this.dur) {
            var f = ease(this._tr(), this._ea(), t, this.dur);
            if (this.kind === 'prop') setP(this.target, this.prop, lerp(this.init, add(this.init, this.delta), f));
            else this.fn(lerp(this.from0, this.to, f));
            return [true, 0];
        }
        if (this.kind === 'prop') setP(this.target, this.prop, this.fin);
        else this.fn(this.to);
        this.finished = true;
        return [false, this.elapsed - this.delay - this.dur];
    };

    // ------------------------------------------------------------------ tween
    var _all = [];
    function Tween(node) {
        this.node = node || null;
        this.steps = [];
        this.cur = -1;          // bước đang thêm (append)
        this.par = false; this.defPar = false;
        this.defTrans = TRANS.LINEAR; this.defEase = EASE.IN_OUT;
        this.loops = 1; this.loopsDone = 0; this.speed = 1;
        this.running = true; this.started = false; this.dead = false;
        this.step_i = 0;
        this.total = 0;         // get_total_elapsed_time (Tween::step: total_time += delta * speed_scale)
        this.handlers = {};
        _all.push(this);
    }
    Tween.prototype._append = function (tw) {
        tw.tween = this;
        if (this.par && this.cur >= 0) { /* cùng bước */ } else this.cur++;
        this.par = this.defPar;
        if (!this.steps[this.cur]) this.steps[this.cur] = [];
        this.steps[this.cur].push(tw);
        return tw;
    };
    Tween.prototype.tweenProperty = function (target, prop, to, dur) {
        var tw = new Tweener('prop');
        tw.target = target; tw.prop = prop; tw.to = norm(to); tw.dur = dur;
        return this._append(tw);
    };
    Tween.prototype.tweenInterval = function (t) { var tw = new Tweener('interval'); tw.dur = t; return this._append(tw); };
    Tween.prototype.tweenCallback = function (fn) { var tw = new Tweener('call'); tw.fn = fn; return this._append(tw); };
    Tween.prototype.tweenMethod = function (fn, from, to, dur) {
        var tw = new Tweener('method');
        tw.fn = fn; tw.from0 = norm(from); tw.to = norm(to); tw.dur = dur;
        return this._append(tw);
    };
    Tween.prototype.parallel = function () { this.par = true; return this; };
    /** get_total_elapsed_time(): tổng thời gian đã chạy (nhân speed_scale). */
    Tween.prototype.getTotalElapsedTime = function () { return this.total; };
    Tween.prototype.chain = function () { this.par = false; return this; };
    Tween.prototype.setParallel = function (v) { this.defPar = v !== false; this.par = this.defPar; return this; };
    Tween.prototype.setTrans = function (t) { this.defTrans = t; return this; };
    Tween.prototype.setEase = function (e) { this.defEase = e; return this; };
    Tween.prototype.setLoops = function (n) { this.loops = n === undefined ? 0 : n; return this; };
    Tween.prototype.setSpeedScale = function (s) { this.speed = s; return this; };
    Tween.prototype.on = function (sig, fn) { (this.handlers[sig] || (this.handlers[sig] = [])).push(fn); return this; };
    Tween.prototype._emit = function (sig, a) {
        var h = this.handlers[sig];
        if (!h) return;
        h = h.slice();
        for (var i = 0; i < h.length; i++) {
            try { h[i](a); } catch (e) { cc.log('MDTween ' + sig + ': ' + e + '\n' + (e && e.stack)); }
        }
    };
    Tween.prototype.kill = function () { this.dead = true; this.running = false; };
    Tween.prototype.stop = function () { this.running = false; this.started = false; };
    Tween.prototype.pause = function () { this.running = false; };
    Tween.prototype.play = function () { if (!this.dead) this.running = true; };
    Tween.prototype.isValid = function () { return !this.dead; };
    Tween.prototype.isRunning = function () { return this.running && !this.dead; };
    Tween.prototype._startStep = function () {
        var s = this.steps[this.step_i] || [];
        for (var i = 0; i < s.length; i++) s[i].start();
    };
    Tween.prototype._alive = function () {
        var n = this.node;
        if (!n) return true;
        if (n._gdead) return false;
        if (n.lazy) return true;
        return !(cc.sys && cc.sys.isObjectValid) || cc.sys.isObjectValid(n);
    };
    /** Tween::step — false khi tween đã chết (gỡ khỏi danh sách). */
    Tween.prototype.step = function (dt) {
        if (this.dead) return false;
        if (!this._alive()) { this.dead = true; return false; }
        if (!this.running) return true;
        if (!this.steps.length) { this.dead = true; return false; }
        if (!this.started) {
            this.step_i = 0; this.loopsDone = 0; this.started = true;
            this._startStep();
        }
        var rem = dt * this.speed, guard = 0;
        this.total += rem;
        while (rem > 0 && this.running && !this.dead) {
            var stepDelta = rem, active = false, s = this.steps[this.step_i];
            for (var i = 0; i < s.length; i++) {
                var r = s[i].step(rem);
                active = r[0] || active;
                stepDelta = Math.min(r[1], stepDelta);
            }
            rem = stepDelta;
            if (active) break;
            this._emit('step_finished', this.step_i);
            this.step_i++;
            if (this.step_i >= this.steps.length) {
                this.loopsDone++;
                if (this.loopsDone === this.loops) {
                    this.running = false; this.dead = true;
                    this._emit('finished');
                    break;
                }
                this._emit('loop_finished', this.loopsDone);
                this.step_i = 0;
                this._startStep();
                // vòng lặp vô hạn với tổng thời lượng 0 — Godot báo lỗi và dừng
                if (++guard > 1000) { this.dead = true; break; }
            } else {
                this._startStep();
            }
            if (rem <= 0) {
                // bước kế tiếp có tweener tức thì (callback không delay) vẫn chạy trong khung này
                rem = 1e-9;
            }
        }
        return !this.dead;
    };

    function tick(dt) {
        if (!_all.length) return;
        var list = _all.slice();
        for (var i = 0; i < list.length; i++) {
            var t = list[i];
            var alive = true;
            try { alive = t.step(dt); } catch (e) { cc.log('MDTween.tick: ' + e + '\n' + (e && e.stack)); alive = false; }
            if (!alive) { t.dead = true; var k = _all.indexOf(t); if (k >= 0) _all.splice(k, 1); }
        }
    }

    return {
        TRANS: TRANS, EASE: EASE,
        /** node.create_tween(): tween gắn node (node chết thì tween chết). */
        create: function (node) { return new Tween(node); },
        tick: tick,
        ease: ease,
        /** Giết mọi tween gắn node thuộc cây root (trang đóng). */
        killTree: function (root) {
            for (var i = 0; i < _all.length; i++) {
                var n = _all[i].node;
                while (n) { if (n === root) { _all[i].kill(); break; } n = n.gParent; }
            }
        },
        killAll: function () { for (var i = 0; i < _all.length; i++) _all[i].kill(); _all = []; },
        count: function () { return _all.length; }
    };
})();
