/**
 * MatchThreeSoundEngine.js
 * 8-bit style sounds for Match-3 game
 * Dual-path: native JSB (cc.audioEngine + WAV) / browser (Web Audio API)
 */
var MatchThreeSound = (function () {

    // ── CONFIG ──────────────────────────────────────────────
    var SR       = 22050;
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV HELPERS ─────────────────────────────────────────
    function _writeStr(view, offset, str) {
        for (var i = 0; i < str.length; i++)
            view.setUint8(offset + i, str.charCodeAt(i));
    }

    function _toWAV(samples) {
        var n   = samples.length;
        var buf = new ArrayBuffer(44 + n * 2);
        var v   = new DataView(buf);
        _writeStr(v, 0,  'RIFF');
        v.setUint32( 4,  36 + n * 2,    true);
        _writeStr(v, 8,  'WAVE');
        _writeStr(v, 12, 'fmt ');
        v.setUint32(16,  16,            true);
        v.setUint16(20,  1,             true);  // PCM
        v.setUint16(22,  1,             true);  // mono
        v.setUint32(24,  SR,            true);
        v.setUint32(28,  SR * 2,        true);
        v.setUint16(32,  2,             true);
        v.setUint16(34,  16,            true);
        _writeStr(v, 36, 'data');
        v.setUint32(40,  n * 2,         true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── SAMPLE GENERATORS ───────────────────────────────────
    function _sine(freq, dur, vol, env) {
        var n  = Math.floor(SR * dur);
        var s  = new Float32Array(n);
        var tp = 2 * Math.PI * freq / SR;
        for (var i = 0; i < n; i++) {
            var t = i / n;
            s[i]  = Math.sin(tp * i) * vol * (env ? Math.max(0, 1 - t) : 1);
        }
        return s;
    }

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

    function _sweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t      = i / n;
            var freq   = f0 + (f1 - f0) * t;
            var period = SR / freq;
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t * 0.8);
        }
        return s;
    }

    function _sineSweep(f0, f1, dur, vol) {
        var n  = Math.floor(SR * dur);
        var s  = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t    = i / n;
            var freq = f0 + (f1 - f0) * t;
            var tp   = 2 * Math.PI * freq / SR;
            s[i] = Math.sin(tp * i) * vol * (1 - t * 0.7);
        }
        return s;
    }

    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    function _concat(arrays) {
        var total = 0;
        for (var i = 0; i < arrays.length; i++) total += arrays[i].length;
        var out = new Float32Array(total);
        var off = 0;
        for (var j = 0; j < arrays.length; j++) {
            out.set(arrays[j], off);
            off += arrays[j].length;
        }
        return out;
    }

    // ── SOUND DEFINITIONS ───────────────────────────────────
    // swap: quick sine swoosh 400→600 Hz, 100ms
    // match3: satisfying square pop 523 Hz, 150ms
    // match4: bigger square pop 659 Hz, 200ms
    // match5: big square sweep 200→800 Hz, 300ms
    // cascade: arpeggio C-E-G each 100ms
    // noswap: error buzz square 100 Hz, 150ms
    // levelup: ascending fanfare 400ms
    // gameover: descending tones 600ms
    // victory: triumphant fanfare 800ms
    var _defs = {
        swap: function() {
            return _sineSweep(400, 600, 0.10, 0.30);
        },
        match3: function() {
            return _concat([
                _square(523, 0.07, 0.32, true),
                _silence(0.01),
                _square(659, 0.08, 0.28, true)
            ]);
        },
        match4: function() {
            return _concat([
                _square(659, 0.08, 0.35, true),
                _silence(0.01),
                _square(784, 0.06, 0.32, true),
                _silence(0.01),
                _square(988, 0.09, 0.28, true)
            ]);
        },
        match5: function() {
            return _concat([
                _sweep(200, 800, 0.20, 0.4),
                _silence(0.02),
                _square(1047, 0.10, 0.30, true)
            ]);
        },
        cascade: function() {
            // C-E-G arpeggio rising
            var notes = [523, 659, 784];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.09, 0.30, true));
                parts.push(_silence(0.01));
            }
            return _concat(parts);
        },
        noswap: function() {
            return _concat([
                _square(100, 0.07, 0.38, false),
                _silence(0.01),
                _square(80,  0.08, 0.35, true)
            ]);
        },
        levelup: function() {
            var notes = [
                [523, 0.08], [659, 0.08], [784, 0.08],
                [1047,0.12], [784, 0.06], [1047,0.06], [1319,0.18]
            ];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i][0], notes[i][1], 0.30, true));
                parts.push(_silence(0.015));
            }
            return _concat(parts);
        },
        gameover: function() {
            var notes = [784, 740, 698, 659, 622, 587, 523, 466];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.07, 0.28, true));
                parts.push(_silence(0.02));
            }
            parts.push(_square(349, 0.20, 0.28, true));
            return _concat(parts);
        },
        victory: function() {
            // phrase 1: short ascending fanfare
            var p1 = [
                [523, 0.08],[523, 0.08],[523, 0.08],[659, 0.30],
                [622, 0.08],[659, 0.08],[622, 0.08],[659, 0.32]
            ];
            var parts = [];
            for (var i = 0; i < p1.length; i++) {
                parts.push(_square(p1[i][0], p1[i][1], 0.30, true));
                parts.push(_silence(0.015));
            }
            parts.push(_silence(0.06));
            // phrase 2: triumphant resolution
            var p2 = [784, 880, 988, 1047, 988, 880, 1047, 1175, 1319];
            for (var j = 0; j < p2.length; j++) {
                parts.push(_square(p2[j], 0.07, 0.28, true));
                parts.push(_silence(0.015));
            }
            parts.push(_square(1047, 0.25, 0.30, true));
            return _concat(parts);
        }
    };

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'match3_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch(e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'm3_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var samples = _defs[name]();
                    var wavData = _toWAV(samples);
                    jsb.fileUtils.writeDataToFile(wavData, path);
                } catch(e) {
                    cc.log('MatchThreeSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch(e) {}
        }
        _ready = true;
        cc.log('MatchThreeSound: native audio ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch(e) {}
    }

    // ── WEB AUDIO (browser) FALLBACK ─────────────────────────
    var _webCtx = null;
    function _ensureWebCtx() {
        if (_webCtx) return _webCtx;
        try {
            var AC = window.AudioContext || window.webkitAudioContext;
            if (AC) _webCtx = new AC();
        } catch(e) {}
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
        } catch(e) {}
    }

    // ── PUBLIC API ───────────────────────────────────────────
    function _play(name) {
        if (isNative) _playNative(name);
        else          _playWeb(name);
    }

    // Auto-init on load for native
    if (isNative) {
        var _initTimer = setInterval(function() {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    return {
        init:     function() { if (isNative && !_ready) _initNative(); },
        swap:     function() { _play('swap');     },
        match3:   function() { _play('match3');   },
        match4:   function() { _play('match4');   },
        match5:   function() { _play('match5');   },
        cascade:  function() { _play('cascade');  },
        noswap:   function() { _play('noswap');   },
        levelup:  function() { _play('levelup');  },
        gameover: function() { _play('gameover'); },
        victory:  function() { _play('victory');  }
    };
})();
