/**
 * SnakeSoundEngine.js
 * 8-bit retro sounds for Snake — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 * Pattern mirrors TetrisSoundEngine.js exactly.
 * Sounds: eat, combo, special, shrink, ghost, slow, levelup, die, crash
 */
var SnakeSound = (function () {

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
        v.setUint32(16,  16,         true); // chunk size
        v.setUint16(20,  1,          true); // PCM
        v.setUint16(22,  1,          true); // mono
        v.setUint32(24,  SR,         true); // sample rate
        v.setUint32(28,  SR * 2,     true); // byte rate
        v.setUint16(32,  2,          true); // block align
        v.setUint16(34,  16,         true); // bits per sample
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
            var t  = i / n;
            s[i]   = v2 * (env ? Math.max(0, 1 - t) : 1);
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

    /** Nhiễu trắng tắt dần — dùng cho tiếng đâm tường. */
    function _noise(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            s[i] = (Math.random() * 2 - 1) * vol * (1 - i / n);
        }
        return s;
    }

    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    function _concat(arrays) {
        var total = 0;
        for (var k = 0; k < arrays.length; k++) total += arrays[k].length;
        var out = new Float32Array(total);
        var off = 0;
        for (var k = 0; k < arrays.length; k++) {
            out.set(arrays[k], off);
            off += arrays[k].length;
        }
        return out;
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────
    //
    // Bốn tiếng combo cao dần (combo1..combo4) chứ không phải một tiếng "eat" duy
    // nhất: người chơi nghe được chuỗi của mình đang lên mà không phải liếc HUD.
    // Đó là toàn bộ lý do hệ combo đáng chơi.
    var _defs = {
        eat: function () {
            return _square(440, 0.06, 0.26, true);
        },
        combo1: function () {
            return _square(523, 0.06, 0.26, true);
        },
        combo2: function () {
            return _square(659, 0.06, 0.28, true);
        },
        combo3: function () {
            return _square(784, 0.07, 0.30, true);
        },
        combo4: function () {
            return _concat([
                _square(880,  0.05, 0.30, true),
                _square(1047, 0.09, 0.30, true)
            ]);
        },

        // Ăn quả vàng — ba nốt đi lên nhanh
        special: function () {
            return _concat([
                _square(659, 0.06, 0.30, true), _silence(0.01),
                _square(880, 0.06, 0.30, true), _silence(0.01),
                _square(1319, 0.12, 0.30, true)
            ]);
        },

        // Cắt đuôi — tiếng rút ngắn, quét xuống
        shrink: function () {
            return _sweep(900, 300, 0.18, 0.26);
        },

        // Xuyên thân — tiếng rung ma quái, quét lên rồi xuống
        ghost: function () {
            return _concat([
                _sine(300, 900, 0.12, 0.30),
                _sine(900, 400, 0.16, 0.24)
            ]);
        },

        // Chậm lại — quét xuống dài
        slow: function () {
            return _sine(700, 180, 0.30, 0.28);
        },

        levelup: function () {
            var fanfare = [[262, 0.09], [330, 0.09], [392, 0.09], [523, 0.18]];
            var parts = [];
            for (var i = 0; i < fanfare.length; i++) {
                parts.push(_square(fanfare[i][0], fanfare[i][1], 0.30, true));
                parts.push(_silence(0.02));
            }
            return _concat(parts);
        },

        // Đâm tường/đâm thân — tiếng va đục
        crash: function () {
            return _concat([
                _noise(0.09, 0.34),
                _sine(180, 60, 0.10, 0.34)
            ]);
        },

        die: function () {
            var notes = [440, 392, 349, 294, 247, 196];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.12, 0.28, true));
                parts.push(_silence(0.03));
            }
            return _concat(parts);
        },

        // Phá kỷ lục — riff đi lên kết ở nốt cao giữ lâu
        newbest: function () {
            var notes = [523, 659, 784, 1047, 1319];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.09, 0.30, true));
                parts.push(_silence(0.02));
            }
            parts.push(_square(1568, 0.26, 0.30, true));
            return _concat(parts);
        }
    };

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'snake_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'sn_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('SnakeSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('SnakeSound: native audio ready, dir=' + dir);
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

    // ── PUBLIC API ───────────────────────────────────────────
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

    return {
        init:    function () { if (isNative && !_ready) _initNative(); },

        /**
         * Ăn mồi thường. Cao độ đi lên theo bậc combo, nên truyền vào bậc đang giữ.
         * combo <= 1 là chưa có chuỗi, dùng nốt gốc.
         */
        eat: function (combo) {
            if      (!combo || combo <= 1) _play('eat');
            else if (combo === 2)          _play('combo1');
            else if (combo === 3)          _play('combo2');
            else if (combo === 4)          _play('combo3');
            else                           _play('combo4');
        },

        special: function () { _play('special'); },
        shrink:  function () { _play('shrink');  },
        ghost:   function () { _play('ghost');   },
        slow:    function () { _play('slow');    },
        levelup: function () { _play('levelup'); },
        crash:   function () { _play('crash');   },
        die:     function () { _play('die');     },
        newbest: function () { _play('newbest'); }
    };
})();
