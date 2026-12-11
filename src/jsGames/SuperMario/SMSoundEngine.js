/**
 * SMSoundEngine.js
 * 8-bit retro sounds — works on Win32 / Android / iOS (cc.audioEngine)
 * and browser (Web Audio API fallback)
 */
var SMSound = (function () {

    // ── CONFIG ──────────────────────────────────────────────
    var SR   = 22050;   // sample rate (Hz)
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV GENERATOR ───────────────────────────────────────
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
        v.setUint32(16,  16,            true);  // chunk size
        v.setUint16(20,  1,             true);  // PCM
        v.setUint16(22,  1,             true);  // mono
        v.setUint32(24,  SR,            true);  // sample rate
        v.setUint32(28,  SR * 2,        true);  // byte rate
        v.setUint16(32,  2,             true);  // block align
        v.setUint16(34,  16,            true);  // bits per sample
        _writeStr(v, 36, 'data');
        v.setUint32(40,  n * 2,         true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── SAMPLE GENERATORS ───────────────────────────────────
    function _square(freq, dur, vol, env) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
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
            var t    = i / n;
            var freq = f0 + (f1 - f0) * t;
            var period = SR / freq;
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t);
        }
        return s;
    }

    function _noise(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++)
            s[i] = (Math.random() * 2 - 1) * vol * (1 - i / n);
        return s;
    }

    function _concat(arrays) {
        var total = 0;
        arrays.forEach(function(a) { total += a.length; });
        var out = new Float32Array(total);
        var off = 0;
        arrays.forEach(function(a) { out.set(a, off); off += a.length; });
        return out;
    }

    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    // ── SOUND DEFINITIONS ───────────────────────────────────
    var _defs = {
        jump:       function() { return _sweep(300, 620, 0.12, 0.35); },
        coin:       function() {
            return _concat([_square(988, 0.06, 0.3, true), _square(1319, 0.12, 0.3, true)]);
        },
        stomp:      function() { return _sweep(200, 75, 0.12, 0.4); },
        brick:      function() { return _noise(0.09, 0.45); },
        die:        function() {
            return _concat([
                _square(440, 0.10, 0.3, true), _square(350, 0.10, 0.3, true),
                _square(261, 0.10, 0.3, true), _square(196, 0.30, 0.3, true)
            ]);
        },
        stageClear: function() {
            var notes = [523, 659, 784, 1047];
            var parts = [];
            notes.forEach(function(f) {
                parts.push(_square(f, 0.13, 0.28, true));
                parts.push(_silence(0.02));
            });
            return _concat(parts);
        },
        gameOver:   function() {
            var notes = [494,466,440,415,392,370,349,330];
            var parts = [];
            notes.forEach(function(f) {
                parts.push(_square(f, 0.15, 0.28, true));
                parts.push(_silence(0.03));
            });
            return _concat(parts);
        },
        victory:    function() {
            var fanfare = [
                [523,0.12],[659,0.12],[784,0.12],[1047,0.25],
                [784,0.08],[1047,0.08],[784,0.08],[1047,0.5]
            ];
            var parts = [];
            fanfare.forEach(function(n) {
                parts.push(_square(n[0], n[1], 0.3, true));
                parts.push(_silence(0.02));
            });
            parts.push(_silence(0.1));
            var phrase2 = [784,880,988,1047,988,880,1047,1175,1319];
            phrase2.forEach(function(f) {
                parts.push(_square(f, 0.10, 0.28, true));
                parts.push(_silence(0.02));
            });
            return _concat(parts);
        },

        // Thêm mạng khi đủ 100 xu: jingle ngắn đi lên (giống 1UP Mario gốc nhưng viết lại)
        oneUp:      function() {
            var notes = [523, 659, 784, 523, 659, 988, 784];
            var durs  = [0.09,0.09,0.09,0.09,0.09,0.18,0.18];
            var parts = [];
            notes.forEach(function(f, k) {
                parts.push(_square(f, durs[k], 0.28, true));
                parts.push(_silence(0.01));
            });
            return _concat(parts);
        }
    };

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths   = {};   // name -> absolute file path
    var _ready   = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'sm_sounds/';
        // Create directory (no-op if it already exists)
        try { jsb.fileUtils.createDirectory(dir); } catch(e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'sm_' + name + '.wav';
            // Only synthesise + write if the file does not yet exist
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var samples = _defs[name]();
                    var wavData = _toWAV(samples);
                    jsb.fileUtils.writeDataToFile(wavData, path);
                } catch(e) {
                    cc.log('SMSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch(e) {}
        }
        _ready = true;
        cc.log('SMSound: native audio ready, dir=' + dir);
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

    // Auto-init on load: poll until cc.audioEngine is available
    if (isNative) {
        var _initTimer = setInterval(function() {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    return {
        // Explicit init call from game layer (safe to call multiple times)
        init:       function() { if (isNative && !_ready) _initNative(); },
        jump:       function() { _play('jump');       },
        coin:       function() { _play('coin');       },
        stomp:      function() { _play('stomp');      },
        brick:      function() { _play('brick');      },
        die:        function() { _play('die');        },
        stageClear: function() { _play('stageClear'); },
        gameOver:   function() { _play('gameOver');   },
        victory:    function() { _play('victory');    },
        oneUp:      function() { _play('oneUp');      }
    };
})();
