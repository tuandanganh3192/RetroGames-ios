/**
 * OnetSoundEngine.js
 * Tiếng 8-bit cho Animal Connect — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * ═══ VÌ SAO TỰ TỔNG HỢP CHỨ KHÔNG LẤY ÂM THANH BẢN GỐC ═══
 *
 * Bản gốc CÓ file âm thanh thật: res/raw/ có 6 file (bao gồm một bản nhạc nền
 * ~785 KB). Không lấy về, vì hai lý do đứng độc lập với nhau:
 *  1. Game này giao qua CDN (cloud:true). Ba game casual hiện có đều không ship
 *     một byte audio nào — toàn bộ đều tổng hợp lúc chạy. Thêm 800 KB nhạc vào
 *     gói tải là đổi hẳn hạng mục chi phí của một game mà người chơi có thể chỉ
 *     mở một lần.
 *  2. Nhạc nền có bản quyền riêng, tách khỏi bản quyền của game.
 * Đây là chỗ LỆCH có khai báo, không phải bỏ sót.
 *
 * Khung bám nguyên BlockBlastSoundEngine/BrickQuestSoundEngine: IIFE, 22050 Hz
 * mono, bộ mã WAV viết tay, primitive _square/_sine/_sweep/_noise/_tri/_silence/
 * _concat/_mix, đường native ghi .wav ra thư mục ghi được rồi preloadEffect,
 * đường web dựng AudioBuffer.
 *
 * Bài toán âm thanh của game NÀY:
 *
 *  • Nhịp bấm nhanh và ĐỀU: một cặp cứ 1-3 giây suốt 10 phút, 72 cặp một màn.
 *    Tiếng ăn cặp vì thế phải RẤT ngắn và khẽ, ngược hẳn Block Rush (nơi mỗi
 *    lượt chỉ một tiếng nên được phép dày). Tiếng ăn cặp ở đây dài 0,07 s.
 *
 *  • Kênh thông tin quan trọng nhất là CHUỖI (ăn liên tiếp không bấm trượt).
 *    Mắt người chơi đang quét bàn tìm cặp tiếp theo, không nhìn HUD. Nên cao độ
 *    tiếng ăn đi lên theo chuỗi — tai biết trước mắt.
 *
 *  • Game này có thứ ba game kia KHÔNG có: ĐỒNG HỒ. Sắp hết giờ là thông tin
 *    sống còn mà lại nằm ở một thanh mảnh trên đỉnh màn, xa chỗ mắt đang nhìn.
 *    Nên có tiếng tick riêng cho 10 giây cuối (xem playTick).
 */
var OnetSoundEngine = (function () {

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

        // Chạm vào quân thứ nhất (chọn). Rất khẽ, rất ngắn: tiếng này phát
        // nhiều gấp đôi tiếng ăn cặp, nghe rõ là thành tiếng gõ liên hồi.
        select: function () {
            return _tri(880, 0.025, 0.07);
        },

        // Chạm quân thứ hai mà KHÔNG có đường nối. Quãng hai nghịch đi xuống —
        // tai đọc ra "sai" mà không cần học. Vẫn khẽ, vì bấm trượt trong game
        // này là chuyện thường xuyên chứ không phải lỗi nặng.
        deny: function () {
            return _mix(_square(196, 0.07, 0.09, true), _square(185, 0.07, 0.07, true));
        },

        // Bỏ chọn (chạm lại đúng quân đang chọn). Đi xuống một quãng năm.
        unselect: function () {
            return _tri(587, 0.03, 0.06);
        },

        // Xáo bài. Tiếng xào — nhiễu ngắn lặp ba lần, nghe ra "trộn lại".
        shuffle: function () {
            return _concat([
                _noise(0.035, 0.11), _silence(0.02),
                _noise(0.035, 0.12), _silence(0.02),
                _noise(0.05, 0.13)
            ]);
        },

        // Gợi ý. Hai nốt đi lên rất nhẹ, như tiếng "này, nhìn đây".
        hint: function () {
            return _concat([
                _tri(1047, 0.035, 0.11), _silence(0.01),
                _tri(1319, 0.06, 0.12)
            ]);
        },

        // Cộng 30 giây. Quét NGƯỢC LÊN — mọi tiếng "xấu" trong game đi xuống,
        // nên đi lên đọc ra ngay là "được thêm", không cần nhìn đồng hồ.
        addTime: function () {
            return _mix(_sweep(300, 900, 0.20, 0.15), _tri(1568, 0.10, 0.10));
        },

        // Đồng hồ dưới 10 giây. Cực ngắn, cực khô, KHÔNG có đuôi vang: nó phát
        // mỗi giây, hễ có đuôi là 10 tiếng cuối dính vào nhau thành tiếng ù.
        tick: function () {
            return _square(1400, 0.018, 0.09, true);
        },

        // Xong màn. Ba nốt đi lên rồi một cú quét — món thưởng lớn nhất của
        // game, và người chơi phải nhận ra nó ngay cả khi đang không nhìn.
        levelClear: function () {
            return _concat([
                _tri(659, 0.07, 0.20), _silence(0.015),
                _tri(880, 0.07, 0.20), _silence(0.015),
                _mix(_tri(1319, 0.30, 0.22), _sweep(400, 1600, 0.30, 0.10))
            ]);
        },

        // Hết giờ. Bốn nốt tụt dần — giữ nguyên khuôn của Block Rush / Brick
        // Quest / Galaxy Wing: bốn game trong cùng một app thì tiếng thua nên
        // nhận ra được là cùng một nhà.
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

        // Coin vào ví (nhận nhiệm vụ, điểm danh, xong màn).
        coin: function () {
            return _concat([
                _tri(1047, 0.04, 0.15), _silence(0.008),
                _tri(1568, 0.09, 0.16)
            ]);
        }
    };

    /**
     * Tám bậc cao độ cho tiếng ĂN CẶP, đi theo độ dài chuỗi.
     *
     * Ngũ cung trưởng trải hai quãng tám (C-D-E-G-A-C-D-E): bậc nào ghép bậc nào
     * cũng không ra quãng nghịch, nên một chuỗi 8 cặp liên tiếp nghe ra giai
     * điệu đi lên chứ không thành tiếng động.
     *
     * Tám bậc chứ không sáu như Block Rush vì chuỗi ở đây dài hơn hẳn: một màn
     * có 72 cặp và người chơi khá có thể ăn liền chục cặp. Sáu bậc là chạm trần
     * quá sớm, mất luôn thông tin.
     *
     * Chỉ 0,07 s và vol 0,13 — bằng nửa tiếng nổ của Block Rush. Ở đây tiếng
     * phát dày đặc suốt 10 phút, to là thành tra tấn.
     */
    var ON_MATCH_FREQS = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    var ON_MATCH_COUNT = ON_MATCH_FREQS.length;

    function _makeMatch(freq) {
        return function () {
            return _mix(_tri(freq, 0.07, 0.13), _tri(freq * 2, 0.045, 0.05));
        };
    }
    for (var ci = 0; ci < ON_MATCH_COUNT; ci++) {
        _defs['match' + ci] = _makeMatch(ON_MATCH_FREQS[ci]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'onet_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}
        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'on_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('OnetSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('OnetSound: native audio ready, dir=' + dir);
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

    // Tắt tiếng: bản gốc có hai nút riêng cho nhạc nền và hiệu ứng
    // (imageViewSound / imageViewMedia trong layout/game_view.xml). Ở đây không
    // có nhạc nền nên chỉ còn một công tắc, nhưng vẫn giữ cả hai ảnh nút để sảnh
    // hiển thị đúng bộ art gốc.
    var _muted = false;

    function _play(name) {
        if (_muted) return;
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

        setMuted: function (v) { _muted = !!v; },
        muted: function () { return _muted; },

        /**
         * chain = số cặp ăn liên tiếp, ĐÃ tính cả cặp này (1 = cặp đầu).
         * Kẹp ở bậc cao nhất: chuỗi 9 và chuỗi 30 nghe giống nhau là chấp nhận
         * được, cả hai đều đã là "rất giỏi" — mà thang cao độ thì hết bậc.
         */
        playMatch: function (chain) {
            var lv = (chain || 1) - 1;
            if (lv < 0) lv = 0;
            if (lv > ON_MATCH_COUNT - 1) lv = ON_MATCH_COUNT - 1;
            _play('match' + lv);
        },

        playSelect:     function () { _play('select');     },
        playUnselect:   function () { _play('unselect');   },
        playDeny:       function () { _play('deny');       },
        playShuffle:    function () { _play('shuffle');    },
        playHint:       function () { _play('hint');       },
        playAddTime:    function () { _play('addTime');    },
        playTick:       function () { _play('tick');       },
        playLevelClear: function () { _play('levelClear'); },
        playGameOver:   function () { _play('gameOver');   },
        playStart:      function () { _play('start');      },
        playCoin:       function () { _play('coin');       },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
