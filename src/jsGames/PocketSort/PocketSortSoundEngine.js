/**
 * PocketSortSoundEngine.js
 * Tiếng 8-bit cho Coin Sort — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám BrickQuestSoundEngine: IIFE, 22050 Hz mono, bộ mã WAV viết tay, primitive
 * _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, đường native ghi .wav ra thư
 * mục ghi được rồi preloadEffect, đường web dựng AudioBuffer.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * BÀI TOÁN ÂM THANH CỦA GAME NÀY KHÁC HẲN BRICK QUEST
 *
 * Brick Quest phải chống MẬT ĐỘ (vài trăm tiếng chạm mỗi lượt). Coin Sort thì ngược
 * lại: cả ván chỉ 40-90 nước đi, mỗi nước cách nhau một hai giây. Vấn đề ở đây là
 * SỰ TRỐNG RỖNG — người chơi ngồi suy nghĩ trong im lặng, mỗi tiếng phát ra đều nghe
 * rõ mồn một và bị soi kỹ.
 *
 * Nên hai quyết định ngược hẳn Brick Quest:
 *
 *  • Tiếng thả coin đi theo BẬC coin (14 cao độ). Mỗi nước đi là một nốt khác nhau
 *    tuỳ màu coin vừa chuyển, nên chuỗi nước đi tự thành một giai điệu ngẫu nhiên.
 *    Thang ngũ cung trải ba quãng tám: bậc nào ghép bậc nào cũng không ra quãng
 *    nghịch, chơi cả tiếng đồng hồ vẫn không chói.
 *
 *  • Tiếng "ô hoàn thành" phải TO và DÀI hẳn ra. Nó là phần thưởng duy nhất trong
 *    một ván 60 nước; làm nó khẽ như tiếng thả coin là vứt mất khoảnh khắc duy nhất
 *    người chơi thấy mình thắng.
 *
 * Có một tiếng cần nói riêng: 'tick'. Màn tính giờ mà không có tiếng đếm thì người
 * chơi phải liếc đồng hồ, mà mắt đang bận nhìn bàn. 10 giây cuối kêu tick mỗi giây —
 * tai rảnh, để tai làm việc đó.
 */
var PocketSortSoundEngine = (function () {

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

        // Nhấc dải coin lên khỏi ngón tay. Rất khẽ và rất ngắn: nó chỉ xác nhận
        // "máy đã nhận cú chạm", không phải một sự kiện.
        pick: function () {
            return _tri(660, 0.035, 0.075);
        },

        // Thả vào ô KHÔNG hợp lệ. Quãng hai thứ chồng nhau — quãng nghịch duy nhất
        // trong cả file, cố ý: tai nghe ra "sai" mà không cần học.
        deny: function () {
            return _mix(_square(180, 0.10, 0.09, true), _square(190, 0.10, 0.09, true));
        },

        // Nhả coin về chỗ cũ vì người chơi kéo ra ngoài rồi thả. Khác 'deny': đây
        // không phải lỗi, chỉ là đổi ý. Tiếng đi xuống, nhẹ, không có gai.
        cancel: function () {
            return _tri(392, 0.06, 0.07);
        },

        // Lật một coin úp mặt. Tiếng rít ngắn đi lên = "vừa biết thêm một thứ".
        reveal: function () {
            return _mix(_sweep(500, 1200, 0.07, 0.10), _noise(0.025, 0.035));
        },

        // Ô đủ 10 coin cùng bậc, cả chồng bay đi. Phần thưởng chính của ván, phải
        // nổi hẳn: ba nốt đi lên trong hợp âm trưởng, cộng nhiễu cho có sức nặng.
        sorted: function () {
            return _concat([
                _mix(_tri(523, 0.07, 0.17), _tri(659, 0.07, 0.10)), _silence(0.012),
                _mix(_tri(659, 0.07, 0.18), _tri(784, 0.07, 0.11)), _silence(0.012),
                _mix(_tri(1047, 0.26, 0.22), _tri(1319, 0.26, 0.12))
            ]);
        },

        // Dùng booster. Tiếng "máy móc": quét xuống rồi lên, khác hẳn mọi tiếng coin.
        booster: function () {
            return _concat([
                _sweep(900, 300, 0.09, 0.13), _silence(0.01),
                _sweep(400, 1100, 0.13, 0.15)
            ]);
        },

        // Rewind. Cố ý là 'booster' phát ngược ý: quét LÊN rồi XUỐNG, vì nó là hành
        // động lùi lại — hai booster kia đẩy ván đi tới.
        rewind: function () {
            return _concat([
                _sweep(400, 1000, 0.08, 0.13), _silence(0.01),
                _sweep(900, 260, 0.14, 0.15)
            ]);
        },

        // Thắng màn. Dài nhất trong file, và là chuỗi duy nhất kết trên chủ âm cao.
        win: function () {
            return _concat([
                _tri(523, 0.09, 0.19), _silence(0.02),
                _tri(659, 0.09, 0.19), _silence(0.02),
                _tri(784, 0.09, 0.20), _silence(0.02),
                _mix(_tri(1047, 0.36, 0.22), _tri(1319, 0.36, 0.13))
            ]);
        },

        // Thua. Bốn nốt tụt dần, sóng vuông cho nó khô và dứt khoát.
        lose: function () {
            return _concat([
                _square(440, 0.15, 0.20, true), _silence(0.04),
                _square(349, 0.15, 0.20, true), _silence(0.04),
                _square(294, 0.15, 0.20, true), _silence(0.04),
                _square(196, 0.42, 0.22, true)
            ]);
        },

        // Hồi sinh: mở lại ván. Đi lên mạnh, ngược hẳn tiếng thua vừa nghe trước đó.
        revive: function () {
            return _mix(_sweep(200, 900, 0.30, 0.20), _noise(0.09, 0.07));
        },

        // Tick 10 giây cuối. Khô, ngắn, KHÔNG có đuôi vang — tiếng vang trong nhịp
        // một giây nghe thành tiếng ong ong.
        tick: function () {
            return _square(1400, 0.026, 0.10, true);
        },

        // Vào màn.
        start: function () {
            return _concat([
                _tri(392, 0.07, 0.16), _silence(0.015),
                _tri(587, 0.13, 0.18)
            ]);
        },

        // Bấm nút trong sảnh / hộp thoại.
        tap: function () {
            return _tri(880, 0.028, 0.09);
        },

        // Nhận coin (điểm danh, nhiệm vụ, thưởng thắng màn).
        coin: function () {
            return _concat([
                _tri(1047, 0.04, 0.14), _silence(0.008),
                _tri(1568, 0.09, 0.16)
            ]);
        },

        // Mua hàng trong cửa hàng booster.
        buy: function () {
            return _concat([
                _mix(_tri(659, 0.05, 0.15), _tri(988, 0.05, 0.09)), _silence(0.012),
                _mix(_tri(880, 0.16, 0.18), _tri(1319, 0.16, 0.10))
            ]);
        }
    };

    /**
     * Mười bốn cao độ tiếng thả coin, một cho mỗi bậc.
     *
     * Ngũ cung trưởng (C D E G A) trải ba quãng tám từ C4 tới E6. Bậc thấp = nốt trầm,
     * bậc cao = nốt cao, nên tai tự học được "coin nào đang đi" mà không ai phải dạy.
     * Sóng tam giác chứ không vuông: cả ván nghe cùng một họ tiếng, tam giác mềm hơn.
     *
     * 0.055 s và vol 0.11: to hơn tiếng nhấc (0.075) vì thả mới là nước đi thật sự,
     * nhấc chỉ là chạm tay.
     */
    var PS_DROP_FREQS = [
        262, 294, 330, 392, 440,
        523, 587, 659, 784, 880,
        1047, 1175, 1319, 1568
    ];
    var PS_DROP_COUNT = PS_DROP_FREQS.length;

    function _makeDrop(freq) {
        return function () { return _tri(freq, 0.055, 0.11); };
    }
    for (var di = 0; di < PS_DROP_COUNT; di++) {
        _defs['drop' + di] = _makeDrop(PS_DROP_FREQS[di]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'pocketsort_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'ps_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('PocketSortSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('PocketSortSound: native audio ready, dir=' + dir);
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
        // Tôn trọng công tắc SOUND bên bảng cài đặt. Thiếu chỗ này thì nút gạt kia chỉ là
        // hình vẽ: tắt tiếng xong vẫn nghe kêu — đúng kiểu "bấm không ăn" mà chủ dự án đã
        // bắt được ở mấy game trước.
        if (typeof PSProfile !== 'undefined' && PSProfile.setting &&
            !PSProfile.setting('sound')) return;
        if (isNative) _playNative(name);
        else          _playWeb(name);
    }

    if (isNative) {
        // Vòng chờ phải CÓ ĐIỂM DỪNG.
        //
        // Bản cũ hỏi mãi 10 lần/giây cho tới khi thấy cc.audioEngine. Thấy được thì
        // không sao — thực tế nó có sẵn ngay nhịp đầu. Nhưng máy nào không có
        // audioEngine (bản engine cắt gọn, hoặc âm thanh bị tắt ở tầng dưới) thì vòng
        // này quay suốt phiên, không ai dừng và cũng không ai biết, vì nó nằm trong
        // IIFE chứ không thuộc layer nào để onExit dọn.
        //
        // 5 giây là quá đủ: init() ở public API vẫn còn đó làm cửa thứ hai, và
        // PocketSortGameLayer.onEnter gọi đúng cửa ấy.
        var _tries = 0;
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
                return;
            }
            if (++_tries >= 50) clearInterval(_initTimer);
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────
    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /**
         * coin = MÃ COIN vừa được thả. Cao độ theo bậc; coin úp không bao giờ đi
         * qua đây (đỉnh luôn được lật trước khi kéo được).
         */
        playDrop: function (coin) {
            var t = psTier(coin) - 1;
            if (t < 0) t = 0;
            if (t > PS_DROP_COUNT - 1) t = PS_DROP_COUNT - 1;
            _play('drop' + t);
        },

        playPick:    function () { _play('pick');    },
        playDeny:    function () { _play('deny');    },
        playCancel:  function () { _play('cancel');  },
        playReveal:  function () { _play('reveal');  },
        playSorted:  function () { _play('sorted');  },
        playBooster: function () { _play('booster'); },
        playRewind:  function () { _play('rewind');  },
        playWin:     function () { _play('win');     },
        playLose:    function () { _play('lose');    },
        playRevive:  function () { _play('revive');  },
        playTick:    function () { _play('tick');    },
        playStart:   function () { _play('start');   },
        playTap:     function () { _play('tap');     },
        playCoin:    function () { _play('coin');    },
        playBuy:     function () { _play('buy');     },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
