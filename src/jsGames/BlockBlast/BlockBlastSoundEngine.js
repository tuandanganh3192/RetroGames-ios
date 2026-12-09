/**
 * BlockBlastSoundEngine.js
 * Tiếng 8-bit cho Block Rush — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám nguyên BrickQuestSoundEngine/GalaxyWingSoundEngine: IIFE, 22050 Hz
 * mono, bộ mã WAV viết tay, primitive _square/_sine/_sweep/_noise/_tri/_silence/
 * _concat/_mix, đường native ghi .wav ra thư mục ghi được rồi preloadEffect,
 * đường web dựng AudioBuffer.
 *
 * Vấn đề âm thanh của game NÀY khác hẳn Brick Quest, và nó quyết định cả file:
 *
 *  • Brick Quest phát vài trăm tiếng mỗi lượt nên phải chống ồn. Block Rush thì
 *    ngược lại — mỗi lượt chỉ có ĐÚNG MỘT hành động (đặt một mảnh). Tiếng thưa
 *    tới mức nếu tiếng nào cũng khẽ và ngắn thì game nghe như bị tắt loa. Nên ở
 *    đây tiếng được phép dài hơn, dày hơn, và mỗi loại sự kiện có một tiếng
 *    riêng biệt hẳn.
 *
 *  • Kênh thông tin quan trọng nhất là CHUỖI. Người chơi nhìn bàn cờ, không
 *    nhìn con số chuỗi ở HUD. Nên tiếng nổ đi lên theo bậc ngũ cung: chuỗi càng
 *    dài tiếng càng sáng, tai biết trước mắt.
 */
var BlockBlastSoundEngine = (function () {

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

        // Nhấc mảnh khỏi khay. Rất ngắn, hơi đi lên — chỉ để ngón tay biết là
        // hệ thống đã "bắt" được mảnh, không phải để nghe hay.
        pick: function () {
            return _tri(660, 0.03, 0.10);
        },

        // Đặt mảnh xuống bàn. Tiếng gỗ cụp: sóng vuông trầm rất ngắn trộn với
        // một nhúm nhiễu. Đây là tiếng phát nhiều nhất, mỗi lượt một lần, nên
        // phải chắc mà không vang.
        place: function () {
            return _mix(_square(150, 0.045, 0.14, true), _noise(0.03, 0.07));
        },

        // Thả mảnh vào chỗ không đặt được. Quãng hai nghịch, đi xuống: tai
        // người đọc ngay ra "sai" mà không cần học.
        deny: function () {
            return _mix(_square(196, 0.09, 0.11, true), _square(185, 0.09, 0.09, true));
        },

        // Nổ >= 2 hàng cùng lúc. Dày và rộng dải tần (nhiễu + quét xuống) để
        // tách hẳn khỏi tiếng nổ một hàng vốn là thuần âm.
        multi: function () {
            return _mix(_noise(0.16, 0.20), _sweep(900, 260, 0.18, 0.16));
        },

        // Dọn sạch bàn. Món hiếm nhất của game, nên cho hẳn ba nốt đi lên rồi
        // một cú quét — người chơi phải nhận ra mình vừa làm được cái gì đó lạ.
        boardClear: function () {
            return _concat([
                _tri(659, 0.07, 0.20), _silence(0.015),
                _tri(880, 0.07, 0.20), _silence(0.015),
                _mix(_tri(1319, 0.30, 0.22), _sweep(400, 1600, 0.30, 0.10))
            ]);
        },

        // Hết cửa đặt. Bốn nốt tụt dần — cùng khuôn với Brick Quest và Galaxy
        // Wing, ba game trong cùng một app thì tiếng thua nên nhận ra được là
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

        // Đổi bộ ba mảnh. Tiếng xào — nhiễu ngắn lặp ba lần, nghe ra "trộn lại".
        swap: function () {
            return _concat([
                _noise(0.035, 0.11), _silence(0.02),
                _noise(0.035, 0.12), _silence(0.02),
                _noise(0.05, 0.13)
            ]);
        },

        // Búa đập một ô. Cú gõ nặng rồi vỡ vụn.
        hammer: function () {
            return _concat([
                _mix(_square(110, 0.05, 0.20, true), _noise(0.05, 0.14)),
                _noise(0.10, 0.10)
            ]);
        },

        // Hoàn lượt. Quét NGƯỢC LÊN — mọi tiếng khác trong game đi xuống, nên
        // đi lên đọc ra ngay là "quay lại", không cần nhìn màn hình.
        undo: function () {
            return _mix(_sweep(240, 700, 0.16, 0.15), _noise(0.04, 0.05));
        }
    };

    /**
     * Sáu bậc cao độ cho tiếng NỔ HÀNG, đi theo độ dài chuỗi.
     *
     * Ngũ cung trưởng (C-D-E-G-A-C): bậc nào ghép bậc nào cũng không ra quãng
     * nghịch, nên một chuỗi 6 lượt liên tiếp nghe ra giai điệu đi lên chứ không
     * thành tiếng động. Đây là chỗ tai biết trước mắt: chuỗi đang dài ra thì
     * tiếng tự sáng lên, người chơi không phải liếc lên HUD giữa lúc đang kéo
     * mảnh.
     *
     * Dài 0,13 s và vol 0,17 — gấp đôi tiếng đặt mảnh, vì nổ là phần thưởng và
     * trong game này tiếng thưa nên không sợ chồng lấn.
     */
    var BB_CLEAR_FREQS = [523, 587, 659, 784, 880, 1047];
    var BB_CLEAR_COUNT = BB_CLEAR_FREQS.length;

    function _makeClear(freq) {
        return function () {
            return _mix(_tri(freq, 0.13, 0.17), _tri(freq * 2, 0.09, 0.07));
        };
    }
    for (var ci = 0; ci < BB_CLEAR_COUNT; ci++) {
        _defs['clear' + ci] = _makeClear(BB_CLEAR_FREQS[ci]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'blockrush_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}
        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'bb_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('BlockBlastSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('BlockBlastSound: native audio ready, dir=' + dir);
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
         * streak = số lượt liên tiếp có nổ, ĐÃ tính cả lượt này (1 = lượt đầu).
         * Kẹp ở bậc cao nhất: chuỗi 7 và chuỗi 20 nghe giống nhau là chấp nhận
         * được, cả hai đều đã là "rất giỏi" — mà thang cao độ thì hết bậc.
         */
        playClear: function (streak) {
            var lv = (streak || 1) - 1;
            if (lv < 0) lv = 0;
            if (lv > BB_CLEAR_COUNT - 1) lv = BB_CLEAR_COUNT - 1;
            _play('clear' + lv);
        },

        playPick:       function () { _play('pick');       },
        playPlace:      function () { _play('place');      },
        playDeny:       function () { _play('deny');       },
        playMulti:      function () { _play('multi');      },
        playBoardClear: function () { _play('boardClear'); },
        playGameOver:   function () { _play('gameOver');   },
        playStart:      function () { _play('start');      },
        playBest:       function () { _play('best');       },
        playCoin:       function () { _play('coin');       },
        playSwap:       function () { _play('swap');       },
        playHammer:     function () { _play('hammer');     },
        playUndo:       function () { _play('undo');       },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
