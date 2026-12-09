/**
 * TwoCarsSoundEngine.js — tiếng 8-bit cho Two Cars.
 *
 * Cùng khung với GalaxyWingSoundEngine: IIFE, 22050 Hz mono, bộ mã WAV viết tay,
 * đường native ghi .wav ra thư mục ghi được rồi cho cc.audioEngine phát, đường
 * trình duyệt dựng AudioBuffer.
 *
 * Hai điều riêng của game này:
 *
 *  • pickup có 8 cao độ tăng dần. Ăn liên tiếp không hụt thì cao độ leo lên, hụt
 *    một cái là rơi về đáy. Đây là thứ DUY NHẤT báo chuỗi combo — màn hình không
 *    có chỗ nào hiện chuỗi, mà cũng không nên có: mắt đang bận chia đôi.
 *
 *  • crash và miss là hai tiếng khác hẳn nhau. Hai kiểu chết này khác nhau về bản
 *    chất (đâm vào ô vuông / để lọt vòng tròn) và người chơi phải biết ngay mình
 *    sai kiểu nào, vì cách sửa hoàn toàn ngược nhau.
 */
var TwoCarsSoundEngine = (function () {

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
        v.setUint32(16,  16,     true);
        v.setUint16(20,  1,      true);
        v.setUint16(22,  1,      true);
        v.setUint32(24,  SR,     true);
        v.setUint32(28,  SR * 2, true);
        v.setUint16(32,  2,      true);
        v.setUint16(34,  16,     true);
        _writeStr(v, 36, 'data');
        v.setUint32(40,  n * 2,  true);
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
            var t = i / n;
            phi += (2 * Math.PI * (f0 + (f1 - f0) * t)) / SR;
            s[i] = Math.sin(phi) * vol * (1 - t);
        }
        return s;
    }

    function _sweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t      = i / n;
            var period = SR / (f0 + (f1 - f0) * t);
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t);
        }
        return s;
    }

    function _noise(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) s[i] = (Math.random() * 2 - 1) * vol * (1 - i / n);
        return s;
    }

    function _tri(freq, dur, vol) {
        var n      = Math.floor(SR * dur);
        var s      = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var phase = (i % period) / period;
            s[i] = vol * (phase < 0.5 ? (4 * phase - 1) : (3 - 4 * phase)) *
                   Math.max(0, 1 - i / n);
        }
        return s;
    }

    function _silence(dur) { return new Float32Array(Math.floor(SR * dur)); }

    function _concat(arrays) {
        var total = 0, k;
        for (k = 0; k < arrays.length; k++) total += arrays[k].length;
        var out = new Float32Array(total), off = 0;
        for (k = 0; k < arrays.length; k++) { out.set(arrays[k], off); off += arrays[k].length; }
        return out;
    }

    function _mix(a, b) {
        var n = Math.max(a.length, b.length);
        var out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        return out;
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────
    var _defs = {
        // Đổi làn. Cực ngắn và khẽ: mỗi ván bấm hàng trăm cái, to hơn một chút là
        // thành tiếng ồn nền che mất tiếng pickup.
        swap: function () { return _tri(880, 0.022, 0.055); },

        // Lên cấp tốc độ
        levelUp: function () {
            return _concat([
                _tri(659, 0.05, 0.15), _silence(0.01),
                _tri(880, 0.05, 0.16), _silence(0.01),
                _tri(1175, 0.11, 0.18)
            ]);
        },

        // Đâm vào ô vuông — va chạm cứng, nhiều nhiễu
        crash: function () {
            return _mix(_noise(0.26, 0.34), _sweep(300, 55, 0.24, 0.28));
        },

        // Để lọt vòng tròn — tiếng hụt hơi đi xuống, không có nhiễu va đập
        miss: function () {
            return _concat([
                _sine(700, 180, 0.20, 0.24),
                _silence(0.02),
                _sine(400, 120, 0.16, 0.18)
            ]);
        },

        gameOver: function () {
            return _concat([
                _square(392, 0.11, 0.20, true), _silence(0.03),
                _square(330, 0.11, 0.20, true), _silence(0.03),
                _square(262, 0.13, 0.20, true), _silence(0.04),
                _square(196, 0.30, 0.22, true)
            ]);
        },

        start: function () {
            return _concat([
                _square(523, 0.06, 0.17, true), _silence(0.02),
                _square(784, 0.14, 0.19, true)
            ]);
        },

        // Kỷ lục mới
        best: function () {
            return _concat([
                _tri(784, 0.06, 0.17), _silence(0.01),
                _tri(988, 0.06, 0.18), _silence(0.01),
                _tri(1175, 0.06, 0.19), _silence(0.01),
                _tri(1568, 0.22, 0.21)
            ]);
        }
    };

    // pickup0..7 — cao độ leo theo chuỗi ăn liên tiếp. Nửa cung một bậc trên thang
    // ngũ cung nên leo cao vẫn không chối tai.
    var TC_PICK_FREQS = [880, 988, 1109, 1175, 1319, 1480, 1568, 1760];
    var TC_PICK_COUNT = TC_PICK_FREQS.length;
    function _makePickup(f) {
        return function () {
            return _concat([_tri(f, 0.028, 0.15), _tri(f * 1.5, 0.05, 0.16)]);
        };
    }
    for (var pi = 0; pi < TC_PICK_COUNT; pi++) {
        _defs['pickup' + pi] = _makePickup(TC_PICK_FREQS[pi]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'twocars_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'tc_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    jsb.fileUtils.writeDataToFile(_toWAV(_defs[name]()), path);
                } catch (e) {
                    cc.log('TwoCarsSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('TwoCarsSound: native audio ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch (e) {}
    }

    // ── WEB AUDIO FALLBACK ───────────────────────────────────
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
            var g = ctx.createGain();
            g.gain.value = 0.7;
            src.buffer = buf;
            src.connect(g); g.connect(ctx.destination);
            src.start(0);
        } catch (e) {}
    }

    function _play(name) { if (isNative) _playNative(name); else _playWeb(name); }

    if (isNative) {
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /** chain = số vòng tròn ăn liên tiếp, bắt đầu từ 0. */
        playPickup: function (chain) {
            var i = Math.min(chain, TC_PICK_COUNT - 1);
            _play('pickup' + i);
        },

        playSwap:     function () { _play('swap');     },
        playLevelUp:  function () { _play('levelUp');  },
        playCrash:    function () { _play('crash');    },
        playMiss:     function () { _play('miss');     },
        playGameOver: function () { _play('gameOver'); },
        playStart:    function () { _play('start');    },
        playBest:     function () { _play('best');     },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
