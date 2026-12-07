/**
 * DynomiteSoundEngine.js
 * Dual-path: JSB native (cc.audioEngine + generated WAV) / browser (Web Audio API)
 * All sounds synthesized procedurally — no external audio assets required.
 *
 * Tiếng bắn xảy ra mỗi vài giây — ba biến thể (shoot0/1/2) xoay vòng để
 * không nghe y hệt nhau mãi. Tương tự FlappyBird playFlap: var không có
 * block scope nên phải dùng hàm tạo _makeShoot(freq) thay vì đóng vòng lặp
 * trực tiếp — nếu không, ba hàm sẽ cùng đọc giá trị i cuối cùng.
 */

var DynomiteSound = (function () {

    // ── CONFIG ──────────────────────────────────────────────────
    var SR       = 22050;
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV ENCODER ─────────────────────────────────────────────
    function _writeStr(v, off, s) {
        for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
    }

    function _toWAV(samples) {
        var n = samples.length;
        var buf = new ArrayBuffer(44 + n * 2);
        var v = new DataView(buf);
        _writeStr(v, 0,  'RIFF'); v.setUint32(4, 36 + n * 2, true);
        _writeStr(v, 8,  'WAVE'); _writeStr(v, 12, 'fmt ');
        v.setUint32(16, 16, true); v.setUint16(20, 1, true);  // PCM
        v.setUint16(22, 1,  true); v.setUint32(24, SR, true); // mono
        v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true);
        v.setUint16(34, 16, true);
        _writeStr(v, 36, 'data'); v.setUint32(40, n * 2, true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── SAMPLE PRIMITIVES ────────────────────────────────────────

    // Hình sóng sine với sweep tần số (f0→f1) và env tắt dần tuyến tính
    function _sine(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        var phi = 0;
        for (var i = 0; i < n; i++) {
            var t   = i / n;
            var freq = f0 + (f1 - f0) * t;
            phi += (2 * Math.PI * freq) / SR;
            s[i] = Math.sin(phi) * vol * (1 - t);
        }
        return s;
    }

    // Square wave với envelope tắt dần
    function _square(freq, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var env = Math.max(0, 1 - i / n);
            s[i] = ((i % period < period / 2) ? vol : -vol) * env;
        }
        return s;
    }

    // Sweep sóng vuông f0→f1
    function _sweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t   = i / n;
            var freq = f0 + (f1 - f0) * t;
            var period = SR / freq;
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t);
        }
        return s;
    }

    // Noise (nhiễu trắng)
    function _noise(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            s[i] = (Math.random() * 2 - 1) * vol * (1 - i / n);
        }
        return s;
    }

    // Silence (lặng)
    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    // Nối nhiều mảng lại
    function _concat(arrays) {
        var total = 0, k;
        for (k = 0; k < arrays.length; k++) total += arrays[k].length;
        var out = new Float32Array(total), off = 0;
        for (k = 0; k < arrays.length; k++) {
            out.set(arrays[k], off); off += arrays[k].length;
        }
        return out;
    }

    // Trộn hai mảng (mix song song)
    function _mix(a, b) {
        var n = Math.max(a.length, b.length), out = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        }
        return out;
    }

    // Sine giảm tần số theo hàm mũ (tiếng "bùm" rơi)
    function _sineDecay(f0, decay, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t   = i / SR;
            var env = Math.exp(-t * decay);
            var freq = f0 * Math.exp(-t * 2.5);
            s[i] = vol * env * Math.sin(2 * Math.PI * freq * t);
        }
        return s;
    }

    // Chuỗi nốt nhạc
    function _notes(freqs, noteDur, vol) {
        var parts = [];
        for (var i = 0; i < freqs.length; i++) {
            parts.push(_square(freqs[i], noteDur, vol));
            parts.push(_silence(0.015));
        }
        return _concat(parts);
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────────

    // Hàm tạo biến thể tiếng bắn — dùng factory thay vì đóng vòng lặp trực tiếp.
    // BẪY: var không có block scope, nếu viết _defs['shoot'+i]=function(){...FREQS[i]...}
    // thì tất cả ba hàm đều đọc FREQS[2] (giá trị i cuối), kêu y hệt nhau.
    function _makeShoot(freq) {
        return function () {
            return _sine(freq, freq * 0.6, 0.09, 0.42);
        };
    }

    var _defs = {
        // Ba biến thể tiếng bắn (cao độ khác nhau, xoay vòng qua _shootVariant)
        shoot0: _makeShoot(320),
        shoot1: _makeShoot(280),
        shoot2: _makeShoot(360),

        // Nảy tường
        bounce: function () {
            return _square(500, 0.055, 0.30);
        },

        // Trứng bám vào lưới
        attach: function () {
            return _sineDecay(220, 22, 0.075, 0.35);
        },

        // Pop cụm nhỏ (3–5 trứng)
        pop3: function () {
            return _mix(_square(600, 0.12, 0.32), _noise(0.07, 0.15));
        },

        // Pop cụm vừa (6–9 trứng)
        pop_big: function () {
            return _mix(_sweep(350, 900, 0.22, 0.40), _noise(0.10, 0.18));
        },

        // Pop cụm lớn (10+ trứng) — tiếng "bùm" thỏa mãn nhất
        // Tiếng này đặc biệt quan trọng: "một phát rơi cả mảng" cần âm thanh
        // xứng tầm để người chơi cảm nhận được tác động.
        pop_huge: function () {
            return _concat([
                _mix(_sweep(200, 1200, 0.18, 0.45), _noise(0.18, 0.25)),
                _silence(0.03),
                _square(800, 0.12, 0.28)
            ]);
        },

        // Hạ trần mới
        drop_row: function () {
            var n = Math.floor(SR * 0.28);
            var s = new Float32Array(n);
            for (var i = 0; i < n; i++) {
                var t   = i / SR;
                var env = 0.5 + 0.5 * Math.sin(Math.PI * t / 0.28);
                var freq = 85 + 35 * Math.sin(Math.PI * 2 * t / 0.28);
                s[i] = 0.45 * env * Math.sin(2 * Math.PI * freq * t);
            }
            return s;
        },

        // Đổi quả — chirp nhanh lên-xuống (cảm giác "click" quen thuộc)
        swap: function () {
            return _concat([
                _square(440, 0.04, 0.28),
                _silence(0.008),
                _square(660, 0.04, 0.28)
            ]);
        },

        // Combo x2 — hai nốt nhẹ đi lên
        combo2: function () {
            return _concat([
                _square(523, 0.06, 0.22),
                _silence(0.01),
                _square(659, 0.06, 0.22)
            ]);
        },

        // Combo x3 — ba nốt đi lên, sáng hơn
        combo3: function () {
            return _concat([
                _square(523, 0.055, 0.25),
                _silence(0.01),
                _square(659, 0.055, 0.25),
                _silence(0.01),
                _square(784, 0.07,  0.25)
            ]);
        },

        // Combo max (x5) — jingle bốn nốt kèm noise flash
        combo_max: function () {
            return _mix(
                _notes([523, 659, 784, 1047], 0.075, 0.26),
                _noise(0.04, 0.10)
            );
        },

        // Cảnh báo hạ trần — xung thấp, khác hẳn các tiếng bình thường
        // Phải nhận ra được nhưng không chói tai khi nghe lần thứ hai mươi.
        warning: function () {
            return _concat([
                _square(180, 0.10, 0.30),
                _silence(0.04),
                _square(180, 0.10, 0.30)
            ]);
        },

        // Quả cầu vồng bám vào lưới — lấp lánh nghe thấy khác biệt
        rainbow: function () {
            var freqs = [784, 1047, 1319, 1047, 784];
            var parts = [];
            for (var i = 0; i < freqs.length; i++) {
                parts.push(_square(freqs[i], 0.05, 0.20));
                parts.push(_silence(0.008));
            }
            return _mix(_concat(parts), _noise(0.04, 0.08));
        },

        // Level up — chuỗi 4 nốt đi lên
        levelup: function () {
            return _notes([523, 659, 784, 1047], 0.095, 0.42);
        },

        // Game over — sweep xuống
        gameover: function () {
            return _concat([
                _sweep(400, 100, 0.40, 0.40),
                _silence(0.05),
                _sine(80, 50, 0.20, 0.30)
            ]);
        },

        // Victory — jingle dài
        victory: function () {
            return _notes([523, 659, 784, 1047, 784, 1047, 1319], 0.110, 0.42);
        }
    };

    // ── NATIVE (JSB) PATH ────────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'dynomite_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'dyn_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('DynomiteSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('DynomiteSound: native audio ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch (e) {}
    }

    // ── WEB AUDIO (browser) FALLBACK ─────────────────────────────
    var _webCtx = null;
    function _ensureWebCtx() {
        if (_webCtx) return _webCtx;
        try {
            var AC = window.AudioContext || window.webkitAudioContext;
            if (AC) _webCtx = new AC();
        } catch (e) {}
        return _webCtx;
    }

    function _playWeb(name) {
        var ctx = _ensureWebCtx();
        if (!ctx || !_defs[name]) return;
        try {
            var samples = _defs[name]();
            var buf = ctx.createBuffer(1, samples.length, SR);
            buf.getChannelData(0).set(samples);
            var src = ctx.createBufferSource();
            var g   = ctx.createGain();
            g.gain.value = 0.7;
            src.buffer = buf;
            src.connect(g);
            g.connect(ctx.destination);
            src.start(0);
        } catch (e) {}
    }

    function _play(name) {
        if (isNative) _playNative(name);
        else          _playWeb(name);
    }

    // Auto-init: poll cho đến khi cc.audioEngine sẵn sàng
    if (isNative) {
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────────
    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        play: function (name) {
            if (!_defs[name]) return;
            _play(name);
        },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
}());
