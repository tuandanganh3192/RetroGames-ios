/**
 * Lines7SoundEngine.js
 * Tiếng cho 7x7 Lines — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám theo BrickQuestSoundEngine: IIFE, 22050 Hz mono, bộ mã WAV viết tay,
 * primitive _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, đường native
 * ghi .wav ra thư mục ghi được rồi preloadEffect, đường web dựng AudioBuffer.
 *
 * NHƯNG bài toán ở đây NGƯỢC HẲN Brick Quest, nên đừng bê nguyên các con số của
 * file kia sang. Brick Quest có 30 quả bóng nảy cùng lúc, vài trăm tiếng mỗi lượt,
 * nên mọi thứ phải cực ngắn, cực khẽ và phải có cửa sổ chặn. 7x7 Lines là game
 * lượt: một nước đi sinh nhiều nhất BỐN tiếng (chọn, trượt, ăn, thả bóng mới), và
 * giữa hai nước luôn có ít nhất một giây người chơi ngồi nghĩ. Hệ quả:
 *
 *  • Tiếng được dài và dày hơn hẳn (80-400 ms thay vì dưới 40 ms). Không có gì
 *    chồng lên nó cả, ngắn quá thì nghe cụt và rẻ tiền.
 *
 *  • Không cần cửa sổ chặn cho tiếng nào, trừ 'select' — chỉ mình nó là thứ người
 *    chơi có thể bấm liên tiếp thật nhanh khi đang phân vân chọn viên nào.
 *
 *  • Tiếng ĂN đi theo bậc combo. Combo là cơ chế sâu nhất của game (điểm nhân
 *    (combo+1)) nhưng trên màn hình nó chỉ là một con số nhỏ; đưa nó vào cao độ
 *    là cách duy nhất người chơi CẢM được chuỗi đang dài ra mà không phải đọc số.
 *    Mô phỏng cho combo cao nhất là 5, nên thang sáu bậc phủ trọn mọi ván.
 */
var Lines7SoundEngine = (function () {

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

        // Nhấc một viên lên. Rất gọn, hơi khô — nó chỉ xác nhận "máy nghe thấy
        // rồi", không phải một sự kiện. Là tiếng duy nhất người chơi bấm được
        // liên tiếp nên cũng là tiếng duy nhất bị chặn theo cửa sổ.
        select: function () {
            return _tri(880, 0.035, 0.11);
        },

        // Bỏ chọn / chọn sang viên khác. Cùng chất với 'select' nhưng thấp hơn một
        // quãng năm, để hai thao tác ngược nghĩa nghe ra là ngược nhau.
        deselect: function () {
            return _tri(587, 0.035, 0.09);
        },

        // Viên bóng trượt tới đích. Tiếng lướt ngắn đi lên rồi tắt — nghe như vật
        // gì đó vừa đặt xuống đúng chỗ. Đây là tiếng phát nhiều nhất trong ván
        // (mô phỏng: trung vị 254 nước/ván ở người giỏi) nên phải khẽ.
        move: function () {
            return _mix(_sweep(420, 700, 0.075, 0.09), _noise(0.03, 0.03));
        },

        // Bấm vào ô không tới được. Nốt tắt dần rất nhanh, trầm và đục: quy ước
        // "không được" quen tai tới mức không cần dạy.
        blocked: function () {
            return _square(150, 0.075, 0.10, true);
        },

        // Bóng mới rơi xuống bàn. Ba hạt nhỏ nối nhau, đi XUỐNG. Bản gốc thả 3-6
        // viên một lượt; ba hạt là đủ gợi ra "một nhúm", thả sáu hạt thì thành
        // tiếng lạo xạo. Đi xuống vì đây là tin xấu: bàn vừa chật thêm.
        spawn: function () {
            return _concat([
                _tri(700, 0.035, 0.075), _silence(0.022),
                _tri(560, 0.035, 0.075), _silence(0.022),
                _tri(450, 0.055, 0.080)
            ]);
        },

        // Hoàn tác một nước. Tiếng rít ĐI LÙI: quét xuống rồi có một hạt cuối bật
        // lên, nghe như cuốn băng tua ngược.
        undo: function () {
            return _concat([
                _sweep(760, 300, 0.13, 0.13),
                _tri(520, 0.06, 0.10)
            ]);
        },

        // Mua và dùng một booster. Dày, có hai bè quãng năm để nghe "đắt tiền" —
        // người chơi vừa tiêu coin thật, tiếng phải xứng với số tiền đó.
        booster: function () {
            return _concat([
                _mix(_tri(659, 0.055, 0.15), _tri(988, 0.055, 0.09)), _silence(0.012),
                _mix(_tri(880, 0.14, 0.17), _tri(1319, 0.14, 0.10))
            ]);
        },

        // Bấm booster mà không đủ coin. Cố ý dùng lại đúng chất tiếng 'blocked'
        // nhưng thấp hơn nữa: cả hai đều có nghĩa "thao tác này không xảy ra".
        denied: function () {
            return _concat([
                _square(160, 0.055, 0.11, true), _silence(0.015),
                _square(120, 0.085, 0.11, true)
            ]);
        },

        // Vào ván mới
        start: function () {
            return _concat([
                _tri(523, 0.07, 0.16), _silence(0.015),
                _tri(784, 0.13, 0.18)
            ]);
        },

        // Thua
        gameOver: function () {
            return _concat([
                _square(392, 0.16, 0.20, true), _silence(0.04),
                _square(311, 0.16, 0.20, true), _silence(0.04),
                _square(262, 0.16, 0.20, true), _silence(0.04),
                _square(196, 0.42, 0.22, true)
            ]);
        },

        // Phá kỷ lục
        best: function () {
            return _concat([
                _tri(659, 0.08, 0.18), _silence(0.02),
                _tri(880, 0.08, 0.18), _silence(0.02),
                _tri(1319, 0.26, 0.21)
            ]);
        },

        // Nhận coin (điểm danh, hoặc tổng kết cuối ván)
        coin: function () {
            return _concat([
                _tri(1047, 0.045, 0.13), _silence(0.01),
                _tri(1568, 0.10, 0.15)
            ]);
        },

        // Quét sạch bàn cờ. Bản gốc có nhánh riêng cho trường hợp này (j9.i.k():
        // bàn trống thì thả bóng NGAY thay vì chờ lượt sau) nên nó xứng đáng có
        // tiếng riêng. Cực hiếm, nên cho phép dài và hoành tráng.
        sweep: function () {
            return _concat([
                _mix(_tri(784, 0.09, 0.17), _tri(1175, 0.09, 0.10)), _silence(0.015),
                _mix(_tri(1047, 0.09, 0.18), _tri(1568, 0.09, 0.11)), _silence(0.015),
                _mix(_tri(1319, 0.34, 0.20), _tri(1976, 0.34, 0.12))
            ]);
        }
    };

    /**
     * Sáu bậc cao độ cho tiếng ĂN HÀNG, theo combo.
     *
     * Ngũ cung trưởng (C-D-E-G-A-C ở quãng tám 5-6): bậc nào ghép bậc nào cũng
     * không ra quãng nghịch, nên chuỗi ăn liên tiếp nghe thành giai điệu đi lên
     * chứ không thành tiếng động. Cùng lý do với thang combo của Brick Quest.
     *
     * Sáu bậc là đủ và không thừa: mô phỏng 80 ván cho combo cao nhất đúng bằng 5
     * (tức chỉ số bậc 0..5). Làm mười bậc thì bốn bậc trên không ai nghe thấy.
     *
     * Mỗi bậc là hai bè cách nhau quãng năm đúng — tiếng ăn là phần thưởng chính
     * của game, nó phải dày hơn hẳn tiếng trượt bóng (0.09) và tiếng thả (0.08).
     */
    var L7_CLEAR_FREQS = [523, 587, 659, 784, 880, 1047];
    var L7_CLEAR_COUNT = L7_CLEAR_FREQS.length;

    function _makeClear(freq) {
        return function () {
            return _mix(_tri(freq, 0.16, 0.17), _tri(freq * 1.5, 0.16, 0.10));
        };
    }
    for (var ci = 0; ci < L7_CLEAR_COUNT; ci++) {
        _defs['clear' + ci] = _makeClear(L7_CLEAR_FREQS[ci]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'lines7_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'l7_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('Lines7Sound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('Lines7Sound: native audio ready, dir=' + dir);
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

    // ── PUBLIC API ───────────────────────────────────────────

    // Cửa sổ chặn DUY NHẤT của file. Người chơi đang phân vân hay rê ngón qua
    // nhiều viên liền; 70 ms cho phép bấm nhanh vẫn kêu mà không thành tiếng rè.
    var _lastSelect = 0;

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        playSelect: function () {
            var t = Date.now();
            if (t - _lastSelect < 70) return;
            _lastSelect = t;
            _play('select');
        },

        /**
         * combo = giá trị combo TRƯỚC khi ăn (đúng biến nhân điểm của j9.i.s()).
         * Kẹp ở bậc cao nhất: combo 5 và combo 8 nghe giống nhau là chấp nhận
         * được, cả hai đều đã vượt xa mọi ván mô phỏng.
         */
        playClear: function (combo) {
            var lv = combo || 0;
            if (lv < 0) lv = 0;
            if (lv > L7_CLEAR_COUNT - 1) lv = L7_CLEAR_COUNT - 1;
            _play('clear' + lv);
        },

        playDeselect: function () { _play('deselect'); },
        playMove:     function () { _play('move');     },
        playBlocked:  function () { _play('blocked');  },
        playSpawn:    function () { _play('spawn');    },
        playUndo:     function () { _play('undo');     },
        playBooster:  function () { _play('booster');  },
        playDenied:   function () { _play('denied');   },
        playStart:    function () { _play('start');    },
        playGameOver: function () { _play('gameOver'); },
        playBest:     function () { _play('best');     },
        playCoin:     function () { _play('coin');     },
        playSweep:    function () { _play('sweep');    },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
