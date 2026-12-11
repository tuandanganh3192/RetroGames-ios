/**
 * FlappyBirdSoundEngine.js
 * 8-bit retro sounds for Flappy Bird — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 * Pattern mirrors TetrisSoundEngine.js exactly.
 *
 * Tiếng vỗ cánh là tiếng kêu nhiều nhất trong cả game — mỗi giây vài lần. Nên nó
 * phải rất ngắn và rất khẽ, và mỗi lần vỗ lệch cao độ một chút (xem playFlap): vỗ
 * cánh mà lần nào cũng kêu y hệt thì sau ba mươi giây tai người chơi bắt đầu thấy khó chịu.
 */
var FlappyBirdSoundEngine = (function () {

    // ── CONFIG ──────────────────────────────────────────────
    var SR       = 22050;
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV ENCODER ─────────────────────────────────────────
    function _writeStr(view, offset, str) {
        for (var i = 0; i < str.length; i++)
            view.setUint8(offset + i, str.charCodeAt(i));
    }

    function _toWAV(samples) {
        var n   = samples.length;
        var buf = new ArrayBuffer(44 + n * 2);
        var v   = new DataView(buf);
        _writeStr(v, 0,  'RIFF');
        v.setUint32( 4,  36 + n * 2, true);
        _writeStr(v, 8,  'WAVE');
        _writeStr(v, 12, 'fmt ');
        v.setUint32(16,  16,         true);
        v.setUint16(20,  1,          true); // PCM
        v.setUint16(22,  1,          true); // mono
        v.setUint32(24,  SR,         true);
        v.setUint32(28,  SR * 2,     true);
        v.setUint16(32,  2,          true);
        v.setUint16(34,  16,         true);
        _writeStr(v, 36, 'data');
        v.setUint32(40,  n * 2,      true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── SAMPLE PRIMITIVES ────────────────────────────────────
    function _square(freq, dur, vol, env) {
        var n      = Math.floor(SR * dur);
        var s      = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var v2 = (i % period < period / 2) ? vol : -vol;
            s[i]   = v2 * (env ? Math.max(0, 1 - i / n) : 1);
        }
        return s;
    }

    function _sine(f0, f1, dur, vol) {
        var n   = Math.floor(SR * dur);
        var s   = new Float32Array(n);
        var phi = 0;
        for (var i = 0; i < n; i++) {
            var t    = i / n;
            var freq = f0 + (f1 - f0) * t;
            phi += (2 * Math.PI * freq) / SR;
            s[i] = Math.sin(phi) * vol * (1 - t);
        }
        return s;
    }

    function _sweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t      = i / n;
            var freq   = f0 + (f1 - f0) * t;
            var period = SR / freq;
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t);
        }
        return s;
    }

    function _noise(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            s[i] = (Math.random() * 2 - 1) * vol * (1 - i / n);
        }
        return s;
    }

    /**
     * Nhiễu đi qua bộ lọc thông thấp một cực, tần số cắt trượt từ f0 tới f1.
     * Đây là tiếng "gió lướt qua" — dùng cho vỗ cánh và cho pha né sát ống.
     */
    function _noiseSweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        var y = 0;
        for (var i = 0; i < n; i++) {
            var t  = i / n;
            var fc = f0 + (f1 - f0) * t;
            var a  = 1 - Math.exp(-2 * Math.PI * fc / SR);   // hệ số lọc một cực
            y += a * ((Math.random() * 2 - 1) - y);
            // Phong bì hình chuông: gió mạnh dần rồi tắt, không bụp ngay từ mẫu đầu
            s[i] = y * vol * Math.sin(t * Math.PI);
        }
        return s;
    }

    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    function _concat(arrays) {
        var total = 0, k;
        for (k = 0; k < arrays.length; k++) total += arrays[k].length;
        var out = new Float32Array(total);
        var off = 0;
        for (k = 0; k < arrays.length; k++) {
            out.set(arrays[k], off);
            off += arrays[k].length;
        }
        return out;
    }

    function _mix(a, b) {
        var n = Math.max(a.length, b.length);
        var out = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        }
        return out;
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────
    var _defs = {
        score: function () {
            return _concat([
                _square(784, 0.05, 0.24, true), _silence(0.012),
                _square(1047, 0.09, 0.24, true)
            ]);
        },

        // Né sát mép ống — tiếng gió lướt, không phải tiếng "điểm"
        nearmiss: function () {
            return _noiseSweep(600, 2600, 0.16, 0.20);
        },

        // Đập vào ống — cú va đục, không có cao độ
        hit: function () {
            return _mix(_noise(0.11, 0.34), _sine(220, 70, 0.13, 0.30));
        },

        // Rơi xuống đất sau khi chết
        die: function () {
            return _concat([
                _sweep(500, 120, 0.28, 0.26),
                _silence(0.04),
                _mix(_noise(0.09, 0.24), _sine(150, 50, 0.10, 0.24))
            ]);
        },

        // Nhận huy chương
        medal: function () {
            var notes = [523, 659, 784, 1047];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.09, 0.26, true));
                parts.push(_silence(0.02));
            }
            parts.push(_square(1319, 0.28, 0.26, true));
            return _concat(parts);
        },

        newbest: function () {
            var notes = [659, 880, 1047, 1319];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.08, 0.26, true));
                parts.push(_silence(0.015));
            }
            parts.push(_square(1568, 0.26, 0.26, true));
            return _concat(parts);
        },

        // Bầu trời chuyển sang khung giờ khác — chuông nhẹ, chỉ để ý nếu đang lắng nghe
        dusk: function () {
            return _concat([
                _sine(880, 880, 0.10, 0.14),
                _sine(1319, 1319, 0.22, 0.11)
            ]);
        }
    };

    // Năm biến thể tiếng vỗ cánh lệch cao độ nhau. Sinh bằng hàm tạo riêng chứ không
    // đóng vòng lặp trực tiếp: var không có block scope nên cả năm hàm sẽ cùng đọc
    // giá trị i cuối cùng và năm tiếng ra y hệt nhau.
    function _makeFlap(base) {
        return function () {
            return _mix(
                _noiseSweep(900, 300, 0.07, 0.13),
                _sweep(base, base * 0.55, 0.06, 0.13)
            );
        };
    }
    var FLAP_COUNT = 5;
    for (var fi = 0; fi < FLAP_COUNT; fi++) {
        _defs['flap' + fi] = _makeFlap(340 + fi * 26);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'flappy_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'fb_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('FlappyBirdSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('FlappyBirdSound: native audio ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch (e) {}
    }

    // ── WEB AUDIO (browser) FALLBACK ─────────────────────────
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
            var buf     = ctx.createBuffer(1, samples.length, SR);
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

    // Auto-init: poll until cc.audioEngine is available
    if (isNative) {
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────
    var _flapTurn = 0;

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /** Xoay vòng qua 5 biến thể để tiếng vỗ cánh không lặp lại y hệt. */
        playFlap: function () {
            _play('flap' + _flapTurn);
            _flapTurn = (_flapTurn + 1) % FLAP_COUNT;
        },

        playWing:     function () { this.playFlap();   },
        playScore:    function () { _play('score');    },
        playNearMiss: function () { _play('nearmiss'); },
        playHit:      function () { _play('hit');      },
        playDie:      function () { _play('die');      },
        playMedal:    function () { _play('medal');    },
        playNewBest:  function () { _play('newbest');  },
        playDusk:     function () { _play('dusk');     },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
