/**
 * StackSoundEngine.js
 * Tiếng 8-bit cho Stack Tower — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám nguyên BlockBlastSoundEngine/BrickQuestSoundEngine: IIFE, 22050 Hz
 * mono, bộ mã WAV viết tay, primitive _square/_sine/_sweep/_noise/_tri/_silence/
 * _concat/_mix, đường native ghi .wav ra thư mục ghi được rồi preloadEffect,
 * đường web dựng AudioBuffer.
 *
 * Cái riêng của game NÀY, và nó quyết định gần như cả file:
 *
 *  • Bản gốc dùng ĐÚNG MỘT tiếng cho mọi cú đặt, và cao độ của tiếng ấy đi lên
 *    theo chuỗi đặt khít rồi rơi về đáy khi trượt. Đó không phải trang trí:
 *    người chơi nhìn khối đang bay chứ không nhìn con số combo trên HUD, nên
 *    TAI là kênh duy nhất báo "chuỗi đang dài ra". Vì thế ở đây tiếng đặt khít
 *    có 8 bậc — đúng bằng GameController.ComboMaxCount = 8 của bản gốc.
 *
 *  • Đặt TRƯỢT (bị xén) và đặt KHÍT phải nghe khác hẳn nhau ngay từ 30 ms đầu.
 *    Trượt là tiếng gỗ cụp đục, khít là tiếng chuông trong. Nếu hai tiếng gần
 *    nhau thì cả cơ chế combo mất kênh phản hồi.
 */
var StackSoundEngine = (function () {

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
        v.setUint32(16,  16,     true); // chunk size
        v.setUint16(20,  1,      true); // PCM
        v.setUint16(22,  1,      true); // mono
        v.setUint32(24,  SR,     true); // sample rate
        v.setUint32(28,  SR * 2, true); // byte rate
        v.setUint16(32,  2,      true); // block align
        v.setUint16(34,  16,     true); // bits per sample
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
        var n   = Math.max(a.length, b.length);
        var out = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        }
        return out;
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────
    var _defs = {

        // Đặt trúng nhưng bị xén. Tiếng gỗ cụp: sóng vuông trầm rất ngắn trộn
        // một nhúm nhiễu. Đây là tiếng phát nhiều nhất của game nên phải chắc
        // mà không vang — vang thì tới tầng 30 là màn hình ù tiếng.
        cut: function () {
            return _mix(_square(140, 0.05, 0.15, true), _noise(0.035, 0.08));
        },

        // Mảnh bị xén rơi xuống vực. Quét xuống dài, khẽ — nó là hậu cảnh của
        // tiếng cut chứ không được át tiếng cut.
        drop: function () {
            return _mix(_sweep(420, 90, 0.28, 0.09), _noise(0.10, 0.04));
        },

        // Trượt hẳn, cả khối rơi: cùng chất với drop nhưng dày và dài gấp đôi,
        // để tai biết ngay đây là "hỏng" chứ không phải "xén".
        miss: function () {
            return _mix(_sweep(300, 60, 0.45, 0.17), _noise(0.22, 0.09));
        },

        // Bốn nốt tụt dần — cùng khuôn với Brick Quest / Block Rush / Galaxy
        // Wing. Bốn game trong cùng một app thì tiếng thua nên nhận ra được là
        // cùng một nhà.
        gameOver: function () {
            return _concat([
                _square(392, 0.16, 0.22, true), _silence(0.04),
                _square(311, 0.16, 0.22, true), _silence(0.04),
                _square(262, 0.16, 0.22, true), _silence(0.04),
                _square(196, 0.42, 0.24, true)
            ]);
        },

        start: function () {
            return _concat([
                _tri(523, 0.07, 0.17), _silence(0.015),
                _tri(784, 0.13, 0.19)
            ]);
        },

        best: function () {
            return _concat([
                _tri(659, 0.08, 0.19), _silence(0.02),
                _tri(880, 0.08, 0.19), _silence(0.02),
                _tri(1319, 0.24, 0.22)
            ]);
        },

        // Coin vào ví (mua skin, nhận nhiệm vụ, điểm danh).
        coin: function () {
            return _concat([
                _tri(1047, 0.04, 0.15), _silence(0.008),
                _tri(1568, 0.09, 0.16)
            ]);
        },

        // Khối nở to trở lại sau chuỗi khít dài. Quét NGƯỢC LÊN — mọi tiếng
        // khác trong game đi xuống, nên đi lên đọc ra ngay là "được thêm".
        grow: function () {
            return _mix(_sweep(260, 820, 0.18, 0.14), _noise(0.04, 0.04));
        }
    };

    /**
     * Tám bậc cao độ cho tiếng ĐẶT KHÍT, đi theo độ dài chuỗi.
     *
     * Tám đúng bằng GameController.ComboMaxCount = 8 của bản gốc, không phải
     * con số chọn cho vừa mắt.
     *
     * Ngũ cung trưởng nối hai quãng tám (C-D-E-G-A-C-D-E): bậc nào ghép bậc nào
     * cũng không ra quãng nghịch, nên một chuỗi 8 lượt liên tiếp nghe ra giai
     * điệu đi lên chứ không thành tiếng động. Đây là chỗ tai biết trước mắt.
     *
     * Trộn thêm bội âm bậc hai ở âm lượng 0,06 để tiếng "trong" hẳn, tách bạch
     * với tiếng gỗ cụp của nhánh bị xén.
     */
    var STK_PERFECT_FREQS = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    var STK_PERFECT_COUNT = STK_PERFECT_FREQS.length;

    function _makePerfect(freq) {
        return function () {
            return _mix(_tri(freq, 0.14, 0.18), _tri(freq * 2, 0.09, 0.06));
        };
    }
    for (var ci = 0; ci < STK_PERFECT_COUNT; ci++) {
        _defs['perfect' + ci] = _makePerfect(STK_PERFECT_FREQS[ci]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'stacktower_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}
        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'stk_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('StackSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('StackSound: native audio ready, dir=' + dir);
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

    // Auto-init: đợi cc.audioEngine dựng xong rồi mới ghi file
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

        /**
         * combo = số lần đặt khít liên tiếp, ĐÃ tính cả lần này (1 = lần đầu).
         * Kẹp ở bậc cao nhất: bản gốc cũng kẹp ở 8 (ComboMaxCount).
         */
        playPerfect: function (combo) {
            var lv = (combo || 1) - 1;
            if (lv < 0) lv = 0;
            if (lv > STK_PERFECT_COUNT - 1) lv = STK_PERFECT_COUNT - 1;
            _play('perfect' + lv);
        },

        playCut:      function () { _play('cut');      },
        playDrop:     function () { _play('drop');     },
        playMiss:     function () { _play('miss');     },
        playGameOver: function () { _play('gameOver'); },
        playStart:    function () { _play('start');    },
        playBest:     function () { _play('best');     },
        playCoin:     function () { _play('coin');     },
        playGrow:     function () { _play('grow');     },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
