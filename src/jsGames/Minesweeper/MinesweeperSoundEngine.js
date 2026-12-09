/**
 * MinesweeperSoundEngine.js
 * Âm thanh tổng hợp cho Minesweeper — JSB (cc.audioEngine + WAV) + Web Audio fallback.
 *
 * Bổ sung so với phiên bản gốc:
 *  - chord     : tiếng "click đôi" khi mở chord, khác biệt với reveal thường
 *  - newbest   : fanfare kỷ lục mới, to hơn win thường
 *  - reveal0/1/2 : 3 biến thể reveal ở cao độ khác nhau xoay vòng.
 *    LÝ DO: reveal kêu vài lần mỗi giây trong suốt ván chơi. Nếu mọi lần
 *    đều y hệt nhau thì sau 30 giây tai bắt đầu khó chịu. Biến thể xoay
 *    vòng phá vỡ sự đơn điệu mà không làm mất nhận diện âm thanh.
 *    BẪY VAR SCOPE: sinh biến thể trong vòng lặp bằng var thì tất cả hàm
 *    sẽ đọc giá trị i cuối cùng → dùng hàm tạo _makeReveal(freq).
 */
var MinesweeperSound = (function () {

    // ── CONFIG ────────────────────────────────────────────────
    var SR       = 22050;
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV BUILDER ───────────────────────────────────────────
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
        v.setUint32(16, 16,    true);
        v.setUint16(20,  1,    true);   // PCM
        v.setUint16(22,  1,    true);   // mono
        v.setUint32(24, SR,    true);
        v.setUint32(28, SR*2,  true);
        v.setUint16(32,  2,    true);
        v.setUint16(34, 16,    true);
        _writeStr(v, 36, 'data');
        v.setUint32(40, n * 2, true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── SAMPLE PRIMITIVES ─────────────────────────────────────
    function _sine(freq, dur, vol, env) {
        var n  = Math.floor(SR * dur);
        var s  = new Float32Array(n);
        var dt = (2 * Math.PI * freq) / SR;
        for (var i = 0; i < n; i++) {
            s[i] = Math.sin(dt * i) * vol * (env ? (1 - i / n) : 1);
        }
        return s;
    }

    function _square(freq, dur, vol, env) {
        var n      = Math.floor(SR * dur);
        var s      = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var wave = (i % period < period * 0.5) ? vol : -vol;
            s[i]     = wave * (env ? (1 - i / n) : 1);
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
            s[i]       = ((i % period < period * 0.5) ? vol : -vol) * (1 - t * 0.5);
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

    function _mix(a, b) {
        var len = Math.max(a.length, b.length);
        var out = new Float32Array(len);
        for (var i = 0; i < len; i++) {
            var va = (i < a.length) ? a[i] : 0;
            var vb = (i < b.length) ? b[i] : 0;
            out[i] = Math.max(-1, Math.min(1, va + vb));
        }
        return out;
    }

    function _concat(arrays) {
        var total = 0;
        for (var i = 0; i < arrays.length; i++) total += arrays[i].length;
        var out = new Float32Array(total);
        var off = 0;
        for (var i = 0; i < arrays.length; i++) {
            out.set(arrays[i], off);
            off += arrays[i].length;
        }
        return out;
    }

    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    // ── SOUND DEFINITIONS ─────────────────────────────────────
    var _defs = {

        // Cascade reveal: sweep 300→600 Hz
        reveal_multi: function () {
            return _sweep(300, 600, 0.20, 0.30);
        },

        // Cắm cờ: square 200 Hz thunk
        flag: function () {
            return _square(200, 0.10, 0.32, true);
        },

        // Bỏ cờ: square 150 Hz thấp hơn
        unflag: function () {
            return _square(150, 0.08, 0.28, true);
        },

        // Nổ mìn: noise burst + sine giảm
        explode: function () {
            return _mix(_noise(0.30, 0.55), _sweep(260, 60, 0.30, 0.30));
        },

        // Chord: click đôi nhanh, hai tone khác nhau để phân biệt với reveal đơn.
        // Không dùng sweep vì sweep gợi ý "nhiều ô"; chord chỉ mở vài ô kề.
        chord: function () {
            return _concat([
                _sine(600, 0.045, 0.26, true),
                _silence(0.012),
                _sine(760, 0.055, 0.26, true)
            ]);
        },

        // Win thường: arpeggio 6 nốt lên
        win: function () {
            var notes = [523, 659, 784, 1047, 784, 1047];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.09, 0.28, true));
                parts.push(_silence(0.015));
            }
            parts.push(_square(1047, 0.20, 0.25, true));
            return _concat(parts);
        },

        // Kỷ lục mới: fanfare 8 nốt, to hơn win thường để người chơi nhận ra
        newbest: function () {
            var notes = [523, 659, 784, 988, 1047, 1175, 1319, 1568];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.07, 0.28, true));
                parts.push(_silence(0.012));
            }
            parts.push(_square(1568, 0.28, 0.28, true));
            return _concat(parts);
        },

        // Game over: nốt giảm
        gameover: function () {
            var notes = [494, 466, 440, 392, 370, 330];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.07, 0.28, true));
                parts.push(_silence(0.015));
            }
            parts.push(_square(294, 0.25, 0.28, true));
            return _concat(parts);
        }
    };

    // 3 biến thể reveal ở tần số khác nhau (400/440/480 Hz).
    // Dùng hàm tạo vì var không có block scope: nếu dùng vòng lặp trực tiếp
    // thì tất cả ba hàm đóng bao sẽ đọc giá trị i cuối cùng (= 3) → ra tiếng y hệt.
    function _makeReveal(freq) {
        return function () {
            return _sine(freq, 0.08, 0.28, true);
        };
    }
    var REVEAL_FREQS = [400, 440, 480];
    for (var ri = 0; ri < REVEAL_FREQS.length; ri++) {
        _defs['reveal' + ri] = _makeReveal(REVEAL_FREQS[ri]);
    }

    // ── NATIVE (JSB) PATH ─────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'minesweeper_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'ms_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wavData = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wavData, path);
                } catch (e) {
                    cc.log('MinesweeperSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('MinesweeperSound: native ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch (e) {}
    }

    // ── BROWSER (Web Audio) FALLBACK ──────────────────────────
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

    // Auto-init: poll sampai cc.audioEngine tersedia
    if (isNative) {
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    // Bộ đếm lượt của tiếng mở ô, xoay vòng qua 3 biến thể
    var _revTurn = 0;

    return {
        init:         function () { if (isNative && !_ready) _initNative(); },

        // Xoay vòng 3 biến thể để tránh tiếng lặp lại 30 giây
        reveal:       function () {
            _play('reveal' + _revTurn);
            _revTurn = (_revTurn + 1) % REVEAL_FREQS.length;
        },

        reveal_multi: function () { _play('reveal_multi'); },
        chord:        function () { _play('chord');        },
        flag:         function () { _play('flag');         },
        unflag:       function () { _play('unflag');       },
        explode:      function () { _play('explode');      },
        win:          function () { _play('win');          },
        newbest:      function () { _play('newbest');      },
        gameover:     function () { _play('gameover');     }
    };
})();
