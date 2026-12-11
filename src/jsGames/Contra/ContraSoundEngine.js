/**
 * ContraSoundEngine.js
 * 8-bit retro audio cho Contra — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 * Khuôn mẫu từ FlappyBirdSoundEngine.js.
 *
 * Contra là game bắn nhiều nhất trong bộ — tiếng súng kêu vài lần mỗi giây.
 * Vì vậy mọi tiếng bắn đều phải: rất ngắn (<80ms), rất khẽ (vol<=0.12), và xoay
 * vòng qua 5 biến thể lệch tần số — ba mươi giây tiếng giống hệt nhau là chối tai.
 */
var ContraSoundEngine = (function () {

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
        v.setUint32(16,  16,         true);
        v.setUint16(20,  1,          true); // PCM
        v.setUint16(22,  1,          true); // mono
        v.setUint32(24,  SR,         true);
        v.setUint32(28,  SR * 2,     true);
        v.setUint16(32,  2,          true);
        v.setUint16(34,  16,         true);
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

        // Tiếng laser: sóng vuông 440Hz thuần, tone cao để phân biệt với GUN
        shootLaser: function () {
            return _square(440, 0.07, 0.10, true);
        },

        // Fireball: tiếng nổ trầm thấp, báo hiệu đây là đạn nặng
        shootFireball: function () {
            return _mix(_sine(300, 80, 0.13, 0.14), _noise(0.06, 0.09));
        },

        // Spread: ba tiếng "cắc" nhanh liên tiếp, nghe như nòng phun
        shootSpread: function () {
            return _concat([
                _sweep(520, 260, 0.025, 0.11), _silence(0.008),
                _sweep(540, 250, 0.025, 0.11), _silence(0.008),
                _sweep(500, 270, 0.025, 0.11)
            ]);
        },

        // Rapid: cực ngắn — nếu kéo dài sẽ chồng chéo và chói tai
        shootRapid: function () {
            return _sweep(700, 380, 0.035, 0.10);
        },

        jump: function () {
            // Lướt lên — cảm giác bật lên không khí
            return _sweep(200, 500, 0.075, 0.13);
        },

        // Snap nhỏ — báo trúng mà không lấn át tiếng súng bên dưới
        hitEnemy: function () {
            return _noise(0.045, 0.22);
        },

        enemyDie: function () {
            return _mix(_noise(0.14, 0.26), _sine(180, 55, 0.14, 0.18));
        },

        playerDie: function () {
            return _concat([
                _sweep(480, 100, 0.22, 0.28),
                _silence(0.03),
                _mix(_noise(0.10, 0.22), _sine(140, 45, 0.10, 0.22))
            ]);
        },

        // Cú đánh boss nặng hơn tiếng đánh lính thường
        bossHit: function () {
            return _mix(_noise(0.10, 0.30), _sine(120, 50, 0.12, 0.24));
        },

        // Chuyển phase: âm vực thấp đe dọa, báo hiệu boss tức giận
        bossPhase: function () {
            return _concat([
                _sine(180, 180, 0.12, 0.22),
                _silence(0.04),
                _sine(140, 140, 0.18, 0.26)
            ]);
        },

        // Chuỗi nổ liên tiếp — boss chết là sự kiện lớn cần nhiều tiếng
        bossDie: function () {
            return _concat([
                _mix(_noise(0.12, 0.32), _sine(200, 60, 0.12, 0.26)),
                _silence(0.06),
                _mix(_noise(0.14, 0.34), _sine(180, 50, 0.14, 0.28)),
                _silence(0.08),
                _sweep(600, 40, 0.36, 0.30)
            ]);
        },

        stageClear: function () {
            // Thang arpeggio đi lên — cảm giác thắng lợi rõ ràng
            var notes = [523, 659, 784, 1047, 1319];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.09, 0.22, true));
                parts.push(_silence(0.018));
            }
            parts.push(_square(1568, 0.30, 0.22, true));
            return _concat(parts);
        },

        // Hai nốt chime ngắn — checkpoint không nên ồn như stage clear
        checkpoint: function () {
            return _concat([
                _square(784,  0.07, 0.18, true),
                _silence(0.02),
                _square(1047, 0.12, 0.18, true)
            ]);
        },

        // Ba nốt đi lên — pickup rõ ràng hơn checkpoint
        pickup: function () {
            return _concat([
                _square(659,  0.06, 0.20, true), _silence(0.015),
                _square(880,  0.08, 0.20, true), _silence(0.015),
                _square(1047, 0.10, 0.20, true)
            ]);
        },

        // Kill streak: ba nốt nhanh, tưng thưởng chuỗi giết
        killStreak: function () {
            return _concat([
                _square(880,  0.06, 0.22, true), _silence(0.012),
                _square(1047, 0.06, 0.22, true), _silence(0.012),
                _square(1319, 0.08, 0.22, true)
            ]);
        }
    };

    // Năm biến thể tiếng súng GUN lệch tần số nhau. Sinh bằng hàm tạo riêng chứ
    // không đóng vòng lặp trực tiếp — var không có block scope nên nếu dùng vòng
    // for với var i, cả năm hàm sẽ cùng đọc giá trị i cuối (=5) và phát tiếng
    // giống hệt nhau. _makeShoot đóng gói f0, f1, dur vào closure riêng biệt.
    function _makeShoot(f0, f1, dur) {
        return function () { return _sweep(f0, f1, dur, 0.11); };
    }
    // Năm tần số lệch nhau khoảng ±30Hz — đủ để tai nhận ra khác nhau nhưng
    // vẫn nghe như cùng một khẩu súng
    var CT_SHOOT_FREQS = [
        [650, 270, 0.060],
        [670, 260, 0.058],
        [630, 280, 0.062],
        [690, 250, 0.055],
        [610, 290, 0.065]
    ];
    for (var si = 0; si < CT_SHOOT_FREQS.length; si++) {
        var sf = CT_SHOOT_FREQS[si];
        _defs['shoot' + si] = _makeShoot(sf[0], sf[1], sf[2]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'contra_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'ct_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('ContraSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('ContraSound: native audio ready, dir=' + dir);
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

    // Tự khởi động: poll đến khi cc.audioEngine xuất hiện
    if (isNative) {
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────
    var _shootTurn = 0;   // xoay vòng 5 biến thể GUN

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /** Xoay vòng 5 biến thể để không chán tai. */
        playShoot: function () {
            _play('shoot' + _shootTurn);
            _shootTurn = (_shootTurn + 1) % 5;
        },

        playLaser:      function () { _play('shootLaser');    },
        playSpread:     function () { _play('shootSpread');   },
        playFireball:   function () { _play('shootFireball'); },
        playRapid:      function () { _play('shootRapid');    },
        playJump:       function () { _play('jump');          },
        playHitEnemy:   function () { _play('hitEnemy');      },
        playEnemyDie:   function () { _play('enemyDie');      },
        playPlayerDie:  function () { _play('playerDie');     },
        playBossHit:    function () { _play('bossHit');       },
        playBossPhase:  function () { _play('bossPhase');     },
        playBossDie:    function () { _play('bossDie');       },
        playStageClear: function () { _play('stageClear');    },
        playCheckpoint: function () { _play('checkpoint');    },
        playPickup:     function () { _play('pickup');        },
        playKillStreak: function () { _play('killStreak');    },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
