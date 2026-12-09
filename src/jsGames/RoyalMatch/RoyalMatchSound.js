/**
 * RoyalMatchSound.js — tiếng cho Royal Match.
 *
 * Khung bám đúng Lines7SoundEngine / BrickQuestSoundEngine: IIFE, 22050 Hz mono,
 * bộ mã WAV viết tay, primitive _sine/_tri/_noise/_sweep, đường native ghi .wav
 * ra thư mục ghi được rồi preloadEffect, đường web dựng AudioBuffer.
 *
 * BÀI TOÁN Ở ĐÂY: MỘT NƯỚC ĐI SINH RA CẢ CHUỖI
 * --------------------------------------------
 * 7x7 Lines mỗi nước nhiều nhất bốn tiếng. Match-3 thì một nước đi có thể nổ dây
 * chuyền bảy tám nhịp, mỗi nhịp một tiếng ăn, cộng tiếng rơi của vài chục viên.
 * Nên ngược hẳn Lines7:
 *
 *  • Tiếng ngắn (60-220 ms) và khẽ. Dài như Lines7 là chồng lên nhau thành cháo.
 *
 *  • Tiếng RƠI có cửa sổ chặn 45 ms. Một nhịp rơi có tới 40 viên chạm đáy gần
 *    như cùng lúc; không chặn thì 40 bản sao cùng phát, biên độ cộng dồn vượt
 *    ngưỡng và loa kêu rẹt. Đây là lỗi kinh điển của match-3 tự làm tiếng.
 *
 *  • Tiếng ĂN đi lên theo BẬC DÂY CHUYỀN (nhịp thứ mấy trong chuỗi), y hệt cách
 *    Lines7 gắn cao độ vào combo. Đây là thứ duy nhất cho người chơi CẢM được
 *    chuỗi đang dài ra — trên màn hình dây chuyền không hiện số nào cả.
 *
 * Ngũ cung trưởng cho thang ăn: bậc nào ghép bậc nào cũng không ra quãng nghịch,
 * nên chuỗi bảy nhịp nghe thành giai điệu đi lên chứ không thành tiếng động.
 */
var RMSound = (function () {

    var SR = 22050;
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV ─────────────────────────────────────────────────
    function _writeStr(view, offset, str) {
        for (var i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    function _toWAV(samples) {
        var n = samples.length;
        var buf = new ArrayBuffer(44 + n * 2);
        var v = new DataView(buf);
        _writeStr(v, 0, 'RIFF');
        v.setUint32(4, 36 + n * 2, true);
        _writeStr(v, 8, 'WAVE');
        _writeStr(v, 12, 'fmt ');
        v.setUint32(16, 16, true);
        v.setUint16(20, 1, true);
        v.setUint16(22, 1, true);
        v.setUint32(24, SR, true);
        v.setUint32(28, SR * 2, true);
        v.setUint16(32, 2, true);
        v.setUint16(34, 16, true);
        _writeStr(v, 36, 'data');
        v.setUint32(40, n * 2, true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── primitive ───────────────────────────────────────────
    function _sine(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur), s = new Float32Array(n), phi = 0;
        for (var i = 0; i < n; i++) {
            var t = i / n;
            phi += (2 * Math.PI * (f0 + (f1 - f0) * t)) / SR;
            s[i] = Math.sin(phi) * vol * (1 - t);
        }
        return s;
    }

    function _tri(freq, dur, vol) {
        var n = Math.floor(SR * dur), s = new Float32Array(n), period = SR / freq;
        for (var i = 0; i < n; i++) {
            var ph = (i % period) / period;
            s[i] = vol * (ph < 0.5 ? (4 * ph - 1) : (3 - 4 * ph)) * Math.max(0, 1 - i / n);
        }
        return s;
    }

    function _sweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur), s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t = i / n, period = SR / (f0 + (f1 - f0) * t);
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t);
        }
        return s;
    }

    function _noise(dur, vol, tilt) {
        var n = Math.floor(SR * dur), s = new Float32Array(n), last = 0;
        for (var i = 0; i < n; i++) {
            var r = Math.random() * 2 - 1;
            // Lọc thông thấp một cực: tiếng nổ phải ĐỤC. Nhiễu trắng thuần nghe
            // như xì hơi chứ không như vụ nổ.
            last = last + (r - last) * (tilt || 0.35);
            s[i] = last * vol * (1 - i / n);
        }
        return s;
    }

    function _concat(list) {
        var total = 0, k;
        for (k = 0; k < list.length; k++) total += list[k].length;
        var out = new Float32Array(total), off = 0;
        for (k = 0; k < list.length; k++) { out.set(list[k], off); off += list[k].length; }
        return out;
    }

    function _mix(a, b) {
        var n = Math.max(a.length, b.length), out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        return out;
    }

    // ── định nghĩa tiếng ────────────────────────────────────
    var _defs = {

        // Nhấc một viên lên. Rất khẽ — nó chỉ xác nhận "máy nghe thấy rồi".
        tap: function () { return _tri(880, 0.055, 0.13); },

        // Đổi chỗ hai viên: hai nốt liền nhau, quãng hai.
        swap: function () {
            return _concat([_tri(660, 0.05, 0.12), _tri(740, 0.05, 0.12)]);
        },

        // Nước đi không ăn được — viên bật về chỗ cũ. Đi XUỐNG, và đục.
        bad: function () { return _sweep(400, 190, 0.11, 0.10); },

        // Một viên chạm đáy sau khi rơi. Ngắn nhất trong cả bộ vì nó phát nhiều
        // nhất; xem cửa sổ chặn ở playDrop.
        drop: function () { return _tri(300, 0.045, 0.085); },

        // Hoả tiễn bay: tiếng rít đi lên.
        rocket: function () { return _mix(_sweep(300, 1400, 0.22, 0.10), _noise(0.22, 0.07)); },

        // TNT nổ: nhiễu đục + một cú thịch trầm.
        tnt: function () { return _mix(_noise(0.30, 0.24, 0.22), _sine(150, 44, 0.30, 0.20)); },

        // Quả cầu sáng quét sạch một màu — dài nhất, và là phần thưởng to nhất.
        ball: function () {
            return _mix(_sine(500, 1700, 0.42, 0.13), _sine(760, 2300, 0.42, 0.08));
        },

        // Chong chóng bay đi tìm mục tiêu.
        prop: function () { return _sweep(700, 480, 0.20, 0.09); },

        // Vật cản nứt thêm một nấc.
        crack: function () { return _mix(_noise(0.10, 0.16, 0.5), _tri(240, 0.09, 0.10)); },

        // Thu được một vật mục tiêu — nốt sáng, đi lên.
        collect: function () {
            return _concat([_tri(1046, 0.06, 0.13), _tri(1318, 0.08, 0.11)]);
        },

        // Nhặt xu.
        coin: function () {
            return _concat([_tri(1568, 0.05, 0.12), _tri(2093, 0.09, 0.09)]);
        },

        // Bấm nút giao diện.
        click: function () { return _tri(560, 0.045, 0.12); },

        // Bấm vào thứ không dùng được (hết tim, hết xu, booster rỗng).
        denied: function () {
            return _concat([_tri(300, 0.07, 0.12), _tri(220, 0.10, 0.12)]);
        },

        // Xáo bàn khi hết nước đi.
        shuffle: function () { return _mix(_sweep(260, 820, 0.34, 0.09), _noise(0.34, 0.05)); },

        // Thắng màn: hợp âm trưởng rải lên.
        win: function () {
            return _concat([
                _tri(523, 0.11, 0.16), _tri(659, 0.11, 0.16),
                _tri(784, 0.11, 0.16), _mix(_tri(1046, 0.30, 0.17), _tri(1568, 0.30, 0.09))
            ]);
        },

        // Thua màn: hai nốt đi xuống, không bi kịch hoá.
        lose: function () {
            return _concat([_tri(392, 0.16, 0.14), _tri(294, 0.26, 0.14)]);
        },

        // Cảnh báo sắp hết nước đi.
        warn: function () {
            return _concat([_tri(740, 0.07, 0.13), _silence(0.05), _tri(740, 0.07, 0.13)]);
        }
    };

    function _silence(dur) { return new Float32Array(Math.floor(SR * dur)); }

    /**
     * Sáu bậc cao độ cho tiếng ĂN, theo bậc dây chuyền.
     *
     * Ngũ cung trưởng C-D-E-G-A-C (quãng tám 5-6), y hệt Lines7 và cùng lý do.
     * Sáu bậc là đủ: chuỗi dài hơn 6 nhịp rất hiếm, và kẹp ở bậc cuối thì nhịp
     * thứ 7 với thứ 9 nghe giống nhau — cả hai đều đã là chuỗi rất dài rồi.
     */
    var MATCH_FREQS = [523, 587, 659, 784, 880, 1047];

    function _makeMatch(f) {
        return function () { return _mix(_tri(f, 0.10, 0.15), _tri(f * 1.5, 0.10, 0.08)); };
    }
    for (var mi = 0; mi < MATCH_FREQS.length; mi++) {
        _defs['match' + mi] = _makeMatch(MATCH_FREQS[mi]);
    }

    // ── native ──────────────────────────────────────────────
    var _paths = {}, _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'royalmatch_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'rm_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    jsb.fileUtils.writeDataToFile(_toWAV(_defs[name]()), path);
                } catch (e) {
                    cc.log('RMSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('RMSound: native audio ready, dir=' + dir);
    }

    function _playNative(name) {
        if (!_ready || !_paths[name]) return;
        try { cc.audioEngine.playEffect(_paths[name], false); } catch (e) {}
    }

    // ── web ─────────────────────────────────────────────────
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
            var src = ctx.createBufferSource(), g = ctx.createGain();
            g.gain.value = 0.7;
            src.buffer = buf;
            src.connect(g); g.connect(ctx.destination);
            src.start(0);
        } catch (e) {}
    }

    function _play(name) {
        if (isNative) _playNative(name); else _playWeb(name);
    }

    if (isNative) {
        var _timer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_timer);
                _initNative();
            }
        }, 100);
    }

    // Cửa sổ chặn. Chỉ hai tiếng cần: 'drop' (xem đầu file) và 'tap' (người chơi
    // rê ngón qua nhiều ô khi đang phân vân).
    var _lastDrop = 0, _lastTap = 0;

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        playTap: function () {
            var t = Date.now();
            if (t - _lastTap < 60) return;
            _lastTap = t;
            _play('tap');
        },

        /**
         * `chain` là bậc dây chuyền: 0 cho nhịp đầu (do người chơi đánh), 1 trở
         * lên cho các nhịp nổ tiếp theo. Kẹp ở bậc cao nhất.
         */
        playMatch: function (chain) {
            var lv = chain || 0;
            if (lv < 0) lv = 0;
            if (lv > MATCH_FREQS.length - 1) lv = MATCH_FREQS.length - 1;
            _play('match' + lv);
        },

        playDrop: function () {
            var t = Date.now();
            if (t - _lastDrop < 45) return;
            _lastDrop = t;
            _play('drop');
        },

        playSwap:    function () { _play('swap');    },
        playBad:     function () { _play('bad');     },
        playRocket:  function () { _play('rocket');  },
        playTnt:     function () { _play('tnt');     },
        playBall:    function () { _play('ball');    },
        playProp:    function () { _play('prop');    },
        playCrack:   function () { _play('crack');   },
        playCollect: function () { _play('collect'); },
        playCoin:    function () { _play('coin');    },
        playClick:   function () { _play('click');   },
        playDenied:  function () { _play('denied');  },
        playShuffle: function () { _play('shuffle'); },
        playWin:     function () { _play('win');     },
        playLose:    function () { _play('lose');    },
        playWarn:    function () { _play('warn');    },

        /**
         * Tiếng cho một hiệu ứng `fx` của mô hình. Một cửa cho tất cả.
         *
         * Cung tên và pháo mượn tiếng hoả tiễn, búa mượn tiếng TNT: cùng một
         * hành động (quét một dải / đập vỡ một ô) nên nghe hợp, và bộ tiếng của
         * game này là sóng tự sinh chứ không phải file, thêm tiếng mới là thêm cả
         * một bảng tần số cho một thứ nghe gần y hệt.
         */
        playFx: function (t) {
            if (t === 'rocket' || t === 'arrow' || t === 'cannon') this.playRocket();
            else if (t === 'tnt' || t === 'hammer') this.playTnt();
            else if (t === 'ball') this.playBall();
            else if (t === 'prop') this.playProp();
        },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
