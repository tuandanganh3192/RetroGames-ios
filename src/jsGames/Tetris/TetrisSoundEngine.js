/**
 * TetrisSoundEngine.js
 * 8-bit retro sounds for Tetris — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 * Pattern mirrors SMSoundEngine.js exactly.
 * Sounds: move, rotate, drop, clear1, clear4, levelup, gameover, hold
 */
var TetrisSound = (function () {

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

    // Sine wave with optional frequency sweep and amplitude envelope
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
    var _defs = {
        // Short click — square wave 200 Hz, 50 ms, fast decay
        move: function () {
            return _square(200, 0.05, 0.25, true);
        },

        // Quick blip — square wave 300 Hz, 80 ms, fast decay
        rotate: function () {
            return _square(300, 0.08, 0.25, true);
        },

        // Thud — sine sweep 150→50 Hz, 100 ms
        drop: function () {
            return _sine(150, 50, 0.10, 0.4);
        },

        // Single line clear — hai nốt đi lên, ngắn gọn
        clear1: function () {
            return _concat([
                _square(440, 0.10, 0.30, true),
                _silence(0.02),
                _square(550, 0.10, 0.30, true)
            ]);
        },

        // Double line clear — ba nốt đi lên, đầy hơn clear1
        clear2: function () {
            return _concat([
                _square(440, 0.08, 0.29, true),
                _silence(0.015),
                _square(523, 0.08, 0.29, true),
                _silence(0.015),
                _square(659, 0.13, 0.30, true)
            ]);
        },

        // Triple line clear — bốn nốt đi lên, phần thưởng rõ ràng hơn double
        clear3: function () {
            return _concat([
                _square(440, 0.07, 0.28, true),
                _silence(0.013),
                _square(523, 0.07, 0.29, true),
                _silence(0.013),
                _square(659, 0.07, 0.29, true),
                _silence(0.013),
                _square(784, 0.16, 0.30, true)
            ]);
        },

        // Tetris clear — 4-note ascending triumphant riff
        clear4: function () {
            var notes = [523, 659, 784, 1047];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.10, 0.32, true));
                parts.push(_silence(0.02));
            }
            parts.push(_square(1047, 0.18, 0.32, true));
            return _concat(parts);
        },

        // T-spin — arpeggio nhanh 4 nốt rồi nốt kết dài, nghe rõ là "đặc biệt".
        // Dùng thang Dm cho cảm giác hơi bí ẩn khác với clear thông thường.
        tspin: function () {
            var notes = [466, 587, 698, 880];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.055, 0.27, true));
                parts.push(_silence(0.010));
            }
            parts.push(_square(1047, 0.22, 0.28, true));
            return _concat(parts);
        },

        // Level-up fanfare — C-E-G-C ascending, 500 ms total
        levelup: function () {
            var fanfare = [[262, 0.10], [330, 0.10], [392, 0.10], [523, 0.20]];
            var parts = [];
            for (var i = 0; i < fanfare.length; i++) {
                parts.push(_square(fanfare[i][0], fanfare[i][1], 0.30, true));
                parts.push(_silence(0.02));
            }
            return _concat(parts);
        },

        // Game over — descending tone sweep 500→100 Hz, 800 ms
        gameover: function () {
            var notes = [494, 466, 440, 415, 392, 349, 294, 220];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.12, 0.28, true));
                parts.push(_silence(0.03));
            }
            return _concat(parts);
        },

        // Hold click — square 250 Hz, 60 ms
        hold: function () {
            return _square(250, 0.06, 0.22, true);
        }
    };

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'tetris_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'ts_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('TetrisSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('TetrisSound: native audio ready, dir=' + dir);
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
        init:     function () { if (isNative && !_ready) _initNative(); },
        move:     function () { _play('move');     },
        rotate:   function () { _play('rotate');   },
        drop:     function () { _play('drop');     },
        clear1:   function () { _play('clear1');   },
        clear2:   function () { _play('clear2');   },
        clear3:   function () { _play('clear3');   },
        clear4:   function () { _play('clear4');   },
        tspin:    function () { _play('tspin');    },
        levelup:  function () { _play('levelup');  },
        gameover: function () { _play('gameover'); },
        hold:     function () { _play('hold');     }
    };
})();
