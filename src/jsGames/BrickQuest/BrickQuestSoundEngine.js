/**
 * BrickQuestSoundEngine.js
 * Tiếng 8-bit cho Brick Quest — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám theo GalaxyWingSoundEngine: IIFE, 22050 Hz mono, bộ mã WAV viết tay,
 * primitive _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, đường native
 * ghi .wav ra thư mục ghi được rồi preloadEffect, đường web dựng AudioBuffer.
 *
 * Cái khác hẳn mọi game khác trong app: ở đây MẬT ĐỘ TIẾNG mới là vấn đề, không
 * phải chất tiếng. Một lượt khá có 30 quả bóng nảy trong 10 giây; tiếng chạm gạch
 * phát vài trăm lần mỗi lượt. Nên hai quyết định xuyên suốt file:
 *
 *  • Mọi tiếng chạm đều RẤT ngắn (dưới 40 ms) và RẤT khẽ. Kéo dài hoặc to lên
 *    một chút thôi là chúng chồng lên nhau thành tiếng ồn trắng liên tục, và
 *    lúc đó người chơi không nghe được gì nữa, kể cả tiếng gạch vỡ.
 *
 *  • Cao độ tiếng chạm đi theo MÁU CÒN LẠI của viên gạch. Tường dày kêu trầm,
 *    tường mỏng kêu cao. Đây là kênh thông tin duy nhất báo tiến độ mà không bắt
 *    mắt rời khỏi đàn bóng đang bay — mắt đang bận, tai thì rảnh.
 */
var BrickQuestSoundEngine = (function () {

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

        // Chạm vách trái/phải/trần. Khẽ hơn cả tiếng chạm gạch, vì nó không mang
        // thông tin gì: nảy vách không làm tường mỏng đi. Chỉ để sân có xúc giác.
        wall: function () {
            return _tri(240, 0.022, 0.045);
        },

        // Gạch vỡ. Đây là phần thưởng, phải nghe rõ trên nền tiếng chạm dày đặc,
        // nên dùng nhiễu — dải tần rộng nên cắt qua được đám tiếng thuần âm.
        'break': function () {
            return _mix(_noise(0.075, 0.16), _sweep(680, 220, 0.075, 0.10));
        },

        // Ăn viên +1 bóng. Hai nốt đi lên, quãng tám: cùng một tên nốt nên nghe
        // là "được thêm", không lẫn với tiếng gạch vỡ vốn tụt xuống.
        pickup: function () {
            return _concat([
                _tri(880, 0.045, 0.16), _silence(0.008),
                _tri(1760, 0.09, 0.17)
            ]);
        },

        // Thả đàn bóng. Tiếng rít đi LÊN, ngược chiều mọi tiếng còn lại trong game.
        launch: function () {
            return _mix(_sweep(300, 1000, 0.11, 0.14), _noise(0.04, 0.05));
        },

        // Quả cuối cùng về đáy — dấu chấm hết lượt. Đi xuống rồi dừng gọn.
        collect: function () {
            return _concat([
                _tri(660, 0.05, 0.14), _silence(0.01),
                _tri(440, 0.10, 0.15)
            ]);
        },

        // Tường tụt xuống một hàng. Tiếng nặng, trầm, hơi doạ — đây là nhịp duy
        // nhất trong ván mà người chơi bị mất đất, phải cảm được điều đó.
        descend: function () {
            return _mix(_sweep(180, 90, 0.17, 0.20), _noise(0.06, 0.09));
        },

        // Bom nổ, xoá 8 ô lân cận
        bomb: function () {
            return _mix(_noise(0.24, 0.30), _sine(260, 50, 0.26, 0.26));
        },

        // Laser quét sạch một hàng hoặc một cột
        laser: function () {
            return _mix(_sweep(1700, 400, 0.20, 0.17), _noise(0.09, 0.08));
        },

        // Tường chạm vạch chết
        gameOver: function () {
            return _concat([
                _square(392, 0.16, 0.22, true), _silence(0.04),
                _square(311, 0.16, 0.22, true), _silence(0.04),
                _square(262, 0.16, 0.22, true), _silence(0.04),
                _square(196, 0.42, 0.24, true)
            ]);
        },

        // Vào ván mới
        start: function () {
            return _concat([
                _tri(523, 0.07, 0.17), _silence(0.015),
                _tri(784, 0.13, 0.19)
            ]);
        },

        // Phá kỷ lục
        best: function () {
            return _concat([
                _tri(659, 0.08, 0.19), _silence(0.02),
                _tri(880, 0.08, 0.19), _silence(0.02),
                _tri(1319, 0.24, 0.22)
            ]);
        },

        // Ăn bolt (x2 sát thương) hoặc gem (đẩy tường lên). To và dày hơn tiếng
        // pickup thường vì hai thứ này hiếm hơn nhiều và đổi hẳn cục diện lượt
        // sau; nghe giống hệt viên +1 bóng thì người chơi không nhận ra mình vừa
        // vớ được cái gì.
        power: function () {
            return _concat([
                _mix(_tri(523, 0.05, 0.16), _tri(784, 0.05, 0.10)), _silence(0.01),
                _mix(_tri(784, 0.06, 0.17), _tri(1175, 0.06, 0.11)), _silence(0.01),
                _mix(_tri(1047, 0.16, 0.19), _tri(1568, 0.16, 0.12))
            ]);
        },

        // Cả bức tường bị đẩy LÊN một hàng. Cố ý là tiếng rít đi lên, tức đúng
        // ngược chiều tiếng 'descend' — hai sự kiện này đối nghịch nhau về nghĩa
        // nên phải đối nghịch nhau cả về âm, người chơi không cần nhìn cũng biết
        // lượt này tường không tụt.
        push: function () {
            return _mix(_sweep(120, 520, 0.26, 0.20), _noise(0.08, 0.07));
        }
    };

    /**
     * Tám cao độ tiếng chạm gạch.
     *
     * Sóng tam giác chứ không vuông: vuông giàu hài bậc lẻ, nghe đanh và chói,
     * mà tiếng này phát hàng trăm lần mỗi lượt. Tam giác mềm hơn nhiều, chịu
     * được mật độ đó.
     *
     * 22 ms và vol 0.055 nghe qua thì như quá khẽ, nhưng đó là đo trên MỘT tiếng
     * đơn lẻ. Lúc chơi thật chúng nối nhau gần như liên tục và tổng năng lượng
     * mới là thứ tai nghe được.
     */
    var BQ_HIT_FREQS = [196, 262, 330, 392, 494, 587, 784, 988];
    var BQ_HIT_COUNT = BQ_HIT_FREQS.length;

    function _makeHit(freq) {
        return function () { return _tri(freq, 0.022, 0.055); };
    }
    for (var hi = 0; hi < BQ_HIT_COUNT; hi++) {
        _defs['hit' + hi] = _makeHit(BQ_HIT_FREQS[hi]);
    }

    /**
     * Thang cao độ của chuỗi combo.
     *
     * Sáu bậc theo ngũ cung trưởng (C-D-E-G-A-C): bậc nào ghép với bậc nào cũng
     * không ra quãng nghịch, nên chuỗi phá dồn dập vẫn nghe ra giai điệu chứ
     * không thành tiếng động. Đi LÊN dần là phần thưởng — càng phá dài càng
     * sáng, và tự nó thúc người chơi cố kéo chuỗi thêm.
     *
     * 0.05 s và vol 0.13: to hơn tiếng chạm gạch (0.055) để nổi lên trên nền,
     * nhưng vẫn dưới tiếng gạch vỡ, vì combo là lời bình chứ không phải sự kiện.
     */
    var BQ_COMBO_FREQS = [523, 587, 659, 784, 880, 1047];
    var BQ_COMBO_COUNT = BQ_COMBO_FREQS.length;

    function _makeCombo(freq) {
        return function () { return _tri(freq, 0.05, 0.13); };
    }
    for (var ci = 0; ci < BQ_COMBO_COUNT; ci++) {
        _defs['combo' + ci] = _makeCombo(BQ_COMBO_FREQS[ci]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'brickquest_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'bq_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('BrickQuestSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('BrickQuestSound: native audio ready, dir=' + dir);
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

    /**
     * Cửa sổ chặn cho hai tiếng phát dày nhất.
     *
     * Với 30 quả bóng bay cùng lúc, chuyện 4-5 quả chạm gạch trong CÙNG một frame
     * là bình thường. Phát hết thì: (1) audio engine của cocos có số kênh hữu hạn,
     * tràn kênh là nó bắt đầu cắt ngang những tiếng đang phát, kể cả tiếng gạch vỡ;
     * (2) năm tiếng cùng cao độ chồng khít nhau chỉ to gấp mấy lần chứ không thành
     * năm tiếng — tai không tách được. Nên trong một cửa sổ chỉ cho đúng một tiếng
     * đi qua. 28 ms ≈ hai frame ở 60 fps, đủ để nhịp nảy vẫn nghe dồn dập.
     */
    var _lastHit  = 0;
    var _lastWall = 0;
    function _now() { return Date.now(); }

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /**
         * hpLeft = máu CÒN LẠI của viên gạch vừa chạm.
         *
         * Thang log2 chứ không tuyến tính, cùng lý do với bqHpColor(): máu chạy
         * từ 1 tới vài trăm trong một ván, chia đều 8 cao độ thì hai phần ba ván
         * chỉ nghe đúng một nốt. Máu ít → chỉ số cao → nốt cao, nên khi tường
         * sắp thủng tiếng tự nhiên sáng lên.
         */
        playHit: function (hpLeft) {
            var t = _now();
            if (t - _lastHit < 28) return;
            _lastHit = t;

            var hp = (hpLeft > 1) ? hpLeft : 1;
            var lv = Math.floor(Math.log(hp) / Math.LN2);
            if (lv > BQ_HIT_COUNT - 1) lv = BQ_HIT_COUNT - 1;
            _play('hit' + (BQ_HIT_COUNT - 1 - lv));
        },

        playWall: function () {
            var t = _now();
            if (t - _lastWall < 45) return;
            _lastWall = t;
            _play('wall');
        },

        /**
         * n = số gạch đã phá trong chuỗi combo hiện tại.
         *
         * Không chặn theo cửa sổ thời gian như playHit: hàm này chỉ được gọi ở
         * các mốc bội số 5 nên tự nó đã thưa sẵn. Chia 5 để mỗi mốc lên một bậc,
         * kẹp ở bậc cao nhất — combo 60 và combo 100 nghe giống nhau là chấp
         * nhận được, cả hai đều đã là "rất giỏi".
         */
        playCombo: function (n) {
            var lv = Math.floor((n || 0) / 5) - 1;
            if (lv < 0) lv = 0;
            if (lv > BQ_COMBO_COUNT - 1) lv = BQ_COMBO_COUNT - 1;
            _play('combo' + lv);
        },

        playBreak:    function () { _play('break');    },
        playPower:    function () { _play('power');    },
        playPush:     function () { _play('push');     },
        playPickup:   function () { _play('pickup');   },
        playLaunch:   function () { _play('launch');   },
        playCollect:  function () { _play('collect');  },
        playDescend:  function () { _play('descend');  },
        playBomb:     function () { _play('bomb');     },
        playLaser:    function () { _play('laser');    },
        playGameOver: function () { _play('gameOver'); },
        playStart:    function () { _play('start');    },
        playBest:     function () { _play('best');     },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
