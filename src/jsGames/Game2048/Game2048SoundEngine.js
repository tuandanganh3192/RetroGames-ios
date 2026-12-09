/**
 * Game2048SoundEngine.js
 * 8-bit retro sounds for 2048 — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 * Pattern mirrors TetrisSoundEngine.js exactly.
 *
 * Điểm khác các engine kia: tiếng ghép ô KHÔNG phải một tiếng duy nhất. Mỗi bậc giá
 * trị một nốt, đi lên theo thang ngũ cung — ghép 4 kêu trầm, ghép 1024 kêu vang cao.
 * Người chơi nghe được mình đang leo tới đâu mà không phải nhìn số, và một nước đi
 * ghép dây chuyền phát ra một câu nhạc đi lên thay vì bốn tiếng "bụp" giống hệt nhau.
 */
var G2048Sound = (function () {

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
        v.setUint32(16,  16,         true); // chunk size
        v.setUint16(20,  1,          true); // PCM
        v.setUint16(22,  1,          true); // mono
        v.setUint32(24,  SR,         true); // sample rate
        v.setUint32(28,  SR * 2,     true); // byte rate
        v.setUint16(32,  2,          true); // block align
        v.setUint16(34,  16,         true); // bits per sample
        _writeStr(v, 36, 'data');
        v.setUint32(40,  n * 2,      true);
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
            var t  = i / n;
            s[i]   = v2 * (env ? Math.max(0, 1 - t) : 1);
        }
        return s;
    }

    /** Sóng tam giác — tròn tiếng hơn sóng vuông, hợp cho tiếng ghép ô nghe nhiều lần. */
    function _tri(freq, dur, vol) {
        var n      = Math.floor(SR * dur);
        var s      = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var p = (i % period) / period;
            var w = p < 0.5 ? (p * 4 - 1) : (3 - p * 4);
            s[i]  = w * vol * (1 - i / n);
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

    // ── SOUND DEFINITIONS ────────────────────────────────────

    // Thang ngũ cung đi lên, một bậc cho một cấp ô. merge0 là ghép ra số 4,
    // merge1 ra 8, ... merge9 ra 2048. Ngũ cung nên mọi tổ hợp nốt đều thuận tai,
    // kể cả khi một nước đi kích hoạt bốn tiếng liền nhau.
    var MERGE_NOTES = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319];

    var _defs = {
        // Trượt ô mà không ghép — tiếng phải rất khẽ, nó kêu ở gần như mọi nước đi
        move: function () {
            return _square(150, 0.035, 0.10, true);
        },

        // Ô mới xuất hiện — khẽ hơn nữa, chỉ đủ để biết có gì đó vừa hiện ra
        spawn: function () {
            return _tri(660, 0.04, 0.09);
        },

        // Bấm hoàn tác — quét ngược xuống, nghe như "tua lại"
        undo: function () {
            return _sweep(700, 260, 0.16, 0.20);
        },

        // Chạm mốc số lớn nhất từ trước tới nay
        milestone: function () {
            return _concat([
                _square(523, 0.07, 0.26, true), _silence(0.015),
                _square(659, 0.07, 0.26, true), _silence(0.015),
                _square(880, 0.16, 0.28, true)
            ]);
        },

        win: function () {
            var notes = [523, 659, 784, 1047, 1319, 1568];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.10, 0.28, true));
                parts.push(_silence(0.02));
            }
            parts.push(_square(2093, 0.30, 0.26, true));
            return _concat(parts);
        },

        newbest: function () {
            var notes = [392, 523, 659, 784];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.08, 0.26, true));
                parts.push(_silence(0.015));
            }
            parts.push(_square(1047, 0.22, 0.26, true));
            return _concat(parts);
        },

        gameover: function () {
            var notes = [440, 392, 330, 262, 196];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.14, 0.26, true));
                parts.push(_silence(0.03));
            }
            return _concat(parts);
        }
    };

    // Sinh merge0..merge12 từ MERGE_NOTES. Dùng closure qua hàm tạo riêng, KHÔNG viết
    // thẳng vòng lặp gán _defs['merge'+i] = function(){ ... MERGE_NOTES[i] ... }: var
    // không có block scope nên mọi hàm sẽ cùng đọc giá trị i cuối cùng và cả 13 tiếng
    // ghép ra y hệt nhau.
    function _makeMerge(freq) {
        return function () {
            return _concat([
                _tri(freq, 0.07, 0.24),
                _tri(freq * 2, 0.05, 0.14)
            ]);
        };
    }
    for (var mi = 0; mi < MERGE_NOTES.length; mi++) {
        _defs['merge' + mi] = _makeMerge(MERGE_NOTES[mi]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    // Nạp trước bao nhiêu tiếng mỗi nhịp. Xem vì sao phải rải ở _initNative.
    var PRELOAD_PER_TICK = 3;

    function _initNative() {
        // Chốt chống chạy hai lần. Có HAI cửa gọi vào đây: đồng hồ dò cc.audioEngine ở
        // cuối file, và init() do lớp chơi gọi. Lớp chơi có thể chạy trước nhịp dò đầu
        // tiên (100ms), thế là cả hai cùng vào — và mỗi lượt lại thả một chuỗi nạp
        // trước 21 tiếng. 42 lượt preloadEffect chồng nhau đúng khoảng máy đang xoay
        // màn là cái bẫy mà chú thích ở _initNative bên dưới nói tới.
        if (_ready) return;
        var dir = jsb.fileUtils.getWritablePath() + 'g2048_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'g2_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('G2048Sound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
        }

        // Sẵn sàng NGAY, không chờ nạp trước xong: playEffect tự nạp file nếu
        // chưa có sẵn, nạp trước chỉ để lần bấm đầu khỏi khựng.
        _ready = true;

        // RẢI việc nạp trước ra nhiều nhịp thay vì gọi liền 21 lần trong một
        // vòng lặp. Bảng tiếng của 2048 dài nhất repo (13 tiếng ghép + tiếng
        // trượt/thắng/thua), mà mỗi preloadEffect trên Android dựng một
        // MediaPlayer, tức 21 luồng OMX bật lên trong vài mili giây — đúng lúc
        // GUIs.runJSGameScene xoay máy sang dọc và surface EGL đang dựng lại.
        // Rải ra thì khung hình xoay không bị giật.
        //
        // ĐÍNH CHÍNH: chỗ này TỪNG bị đổ oan là thủ phạm của màn đen 2048. Đã thử
        // tắt hẳn engine tiếng trên máy thật, màn vẫn đen y nguyên. Thủ phạm thật
        // nằm ở Game2048GameController._swap — xem chú thích ở đó.
        var qi = 0;
        var pump = function () {
            for (var k = 0; k < PRELOAD_PER_TICK && qi < names.length; k++, qi++) {
                try { cc.audioEngine.preloadEffect(_paths[names[qi]]); } catch (e) {}
            }
            if (qi < names.length) setTimeout(pump, 120);
            else cc.log('G2048Sound: nap truoc xong ' + names.length + ' tieng');
        };
        // Nhịp đầu cũng phải hoãn: gọi thẳng ở đây là lại đúng khung hình xoay máy.
        setTimeout(pump, 600);

        cc.log('G2048Sound: native audio ready, dir=' + dir);
    }

    // ĐÃ LOẠI TRỪ: engine tiếng KHÔNG phải thủ phạm vụ app chết SIGSEGV trên GLThread
    // khi chơi 2048 lâu. Log cho thấy mỗi playEffect đẻ một AudioTrack ngay trên
    // GLThread rồi lát sau chính luồng ấy ăn null-deref, nhìn rất giống nhân quả —
    // nhưng chạy lại với engine câm hoàn toàn thì vẫn chết y hệt (cùng địa chỉ lỗi,
    // cùng khoảng 80-140 nước đi, không một dòng AudioTrack nào trong log).
    //
    // Thủ phạm thật nằm ở CHỖ HẸN GIỜ chứ không phải chỗ phát: Game2048GameLayer đã
    // gọi scheduleOnce với một hàm ẩn danh mới cho từng nốt ghép, và scheduler của
    // JSB không dọn được đống wrapper ấy. Xem chú thích dài ở _scheduleMergeSound.
    // Vì thế thí nghiệm "câm tiếng" mới không cứu được: nó tắt cái loa mà vẫn để
    // nguyên cái hẹn giờ. Đừng mất công tiết lưu tiếng ở đây nữa.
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

    // Auto-init: poll until cc.audioEngine is available
    var _initTimer = null;
    if (isNative) {
        _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initTimer = null;
                _initNative();
            }
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────
    return {
        // Dựng xong ở đây thì tắt luôn đồng hồ dò, không để nó nổ thêm một nhịp nữa.
        init: function () {
            if (!isNative || _ready) return;
            if (_initTimer) { clearInterval(_initTimer); _initTimer = null; }
            _initNative();
        },

        playMove:  function () { _play('move');  },
        playSpawn: function () { _play('spawn'); },
        playUndo:  function () { _play('undo');  },

        /**
         * Ghép hai ô lại. value là giá trị Ô MỚI (4, 8, 16...). Không truyền gì thì
         * dùng nốt trầm nhất, để chỗ gọi cũ không vỡ.
         */
        playMerge: function (value) {
            var tier = 0;
            if (value && value >= 4) {
                tier = Math.round(Math.log(value) / Math.LN2) - 2;
            }
            if (tier < 0) tier = 0;
            if (tier >= MERGE_NOTES.length) tier = MERGE_NOTES.length - 1;
            _play('merge' + tier);
        },

        playMilestone: function () { _play('milestone'); },
        playNewBest:   function () { _play('newbest');   },
        playWin:       function () { _play('win');       },
        playGameOver:  function () { _play('gameover');  }
    };
})();
