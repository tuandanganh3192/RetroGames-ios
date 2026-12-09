/**
 * FlappyBirdHDSoundEngine.js — tiếng 8-bit cho Flappy Bird, sinh bằng code.
 *
 * Cùng khung với TwoCarsSoundEngine / SkyShooterSoundEngine: IIFE, 22050 Hz
 * mono, bộ mã WAV viết tay, đường native ghi .wav ra thư mục ghi được rồi cho
 * cc.audioEngine phát, đường trình duyệt dựng AudioBuffer.
 *
 * Repo KHÔNG có file .wav nào và cũng không định có: mỗi phần CDN là một hộp
 * kín tự chứa, thêm năm file âm thanh vào res/ là thêm năm lượt tải cho mỗi
 * người chơi, đổi lấy vài trăm mili giây tiếng bíp.
 *
 * Năm tiếng, đặt tên theo đúng năm tiếng của bản gốc (wing / point / hit / die
 * / swoosh) để ai từng đọc bộ art gốc thì đọc file này ra ngay. Thêm hai tiếng
 * riêng của bản này:
 *
 *   act2  — mốc điểm FBH_ACT2_AT, lúc trời đổi và ống chuyển sang đỏ. Bốn thay
 *           đổi hình ảnh cùng lúc mà không có tiếng nào đi kèm thì người chơi
 *           đang dán mắt vào khe ống sẽ không nhận ra vừa có chuyện gì.
 *   best  — vừa vượt kỷ lục cũ, phát ngay trên bảng thua.
 *
 * hit và die là HAI tiếng nối nhau chứ không phải một: bản gốc phát hit lúc
 * chạm và die sau đó một nhịp, lúc chim rơi xuống đất. Gộp làm một là mất cái
 * khoảng lặng nửa giây giữa "chạm" và "hết" — quãng lặng đó chính là chỗ người
 * chơi kịp hiểu mình vừa chết vì cái gì.
 */
var FlappyBirdHDSoundEngine = (function () {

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

    // ── NGUYÊN HÀM SÓNG ──────────────────────────────────────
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

    /** Nhiễu lọc thông thấp một cực — nghe ra "phù" chứ không phải "xoẹt". */
    function _air(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        var last = 0;
        for (var i = 0; i < n; i++) {
            last = last * 0.86 + (Math.random() * 2 - 1) * 0.14;
            var t = i / n;
            s[i] = last * vol * Math.sin(Math.PI * t);   // vào êm, ra êm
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

    // ── BẢNG TIẾNG ───────────────────────────────────────────
    var _defs = {
        // Vỗ cánh. Rất ngắn và khẽ — mỗi ván bấm hàng trăm cái. Nhiễu lọc
        // (tiếng gió qua lông) trộn với một nốt trầm cực nhanh (cú đập cánh).
        wing: function () {
            return _mix(_air(0.075, 0.30), _sine(520, 190, 0.055, 0.10));
        },

        // Qua một ống. Hai nốt đi lên, quãng năm — nghe ra "được điểm" chứ
        // không phải "vừa chạm vào cái gì".
        point: function () {
            return _concat([_tri(1046, 0.035, 0.16), _tri(1568, 0.075, 0.17)]);
        },

        // Đập vào ống hoặc mặt đất: va chạm cứng, nhiều nhiễu.
        hit: function () {
            return _mix(_noise(0.15, 0.34), _sweep(420, 90, 0.14, 0.30));
        },

        // Rơi xuống. Đi sau hit một nhịp, nên phải là tiếng TRƯỢT DÀI đi xuống
        // chứ không phải một cú đập nữa.
        die: function () {
            return _concat([
                _sine(600, 150, 0.28, 0.22),
                _silence(0.02),
                _sine(300,  80, 0.24, 0.16)
            ]);
        },

        // Chuyển màn hình (vào Get Ready, mở bảng thua).
        swoosh: function () { return _air(0.20, 0.26); },

        // Mốc FBH_ACT2_AT: trời đổi, ống chuyển đỏ, khe hẹp lại.
        // Ba nốt ĐI XUỐNG — báo "khó hơn", ngược chiều với tiếng point đi lên.
        act2: function () {
            return _concat([
                _square(784, 0.06, 0.16, true), _silence(0.02),
                _square(659, 0.06, 0.17, true), _silence(0.02),
                _square(523, 0.16, 0.18, true)
            ]);
        },

        // Kỷ lục mới.
        best: function () {
            return _concat([
                _tri(784,  0.06, 0.17), _silence(0.01),
                _tri(988,  0.06, 0.18), _silence(0.01),
                _tri(1175, 0.06, 0.19), _silence(0.01),
                _tri(1568, 0.24, 0.21)
            ]);
        }
    };

    // ── ĐƯỜNG NATIVE (JSB) ───────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'fbhd_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'fbh_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    jsb.fileUtils.writeDataToFile(_toWAV(_defs[name]()), path);
                } catch (e) {
                    cc.log('FlappyBirdHDSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('FlappyBirdHDSound: native audio ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch (e) {}
    }

    // ── ĐƯỜNG TRÌNH DUYỆT ────────────────────────────────────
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

        playWing:   function () { _play('wing');   },
        playPoint:  function () { _play('point');  },
        playHit:    function () { _play('hit');    },
        playDie:    function () { _play('die');    },
        playSwoosh: function () { _play('swoosh'); },
        playAct2:   function () { _play('act2');   },
        playBest:   function () { _play('best');   },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
