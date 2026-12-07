/**
 * SkyShooterSoundEngine.js
 * 8-bit retro sounds for Sky Shooter — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 *
 * Tiếng bắn kêu liên tục mỗi giây vài lần — phải rất ngắn, rất khẽ, và cần nhiều
 * biến thể xoay vòng. Nghe y hệt nhau 30 giây liền sẽ chối tai, đặc biệt trong
 * game bắn tự động liên tục như Sky Shooter.
 *
 * Cấu trúc theo FlappyBirdSoundEngine.js: IIFE, 22050 Hz mono, bộ mã WAV viết tay,
 * primitive _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, map _defs,
 * đường native ghi file, đường browser Web Audio.
 */
var SkyShooterSoundEngine = (function () {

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

    // Sóng tam giác: mềm hơn square, dùng cho arpeggio combo/victory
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
        var n = Math.max(a.length, b.length);
        var out = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        }
        return out;
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────
    var _defs = {
        // Địch nổ khi chết — nhiễu mạnh + sine tụt xuống thấp, trọng lượng rõ
        explode: function () {
            return _mix(_noise(0.14, 0.30), _sine(300, 60, 0.18, 0.28));
        },

        // Va chạm nhẹ (địch bị thương chưa chết) — ngắn, không át tiếng bắn
        hit: function () {
            return _mix(_noise(0.05, 0.16), _sine(500, 180, 0.06, 0.16));
        },

        // Player bị bắn — thấp và nặng, người chơi nhận ra ngay
        playerHit: function () {
            return _concat([
                _sweep(200, 90, 0.11, 0.28),
                _silence(0.02),
                _noise(0.08, 0.22)
            ]);
        },

        // Thu thập power-up thông thường (HP, secondary weapon)
        powerup: function () {
            return _concat([
                _square(523, 0.06, 0.20, true), _silence(0.01),
                _square(659, 0.06, 0.20, true), _silence(0.01),
                _square(784, 0.10, 0.22, true)
            ]);
        },

        // Tăng cấp vũ khí chính — khác với powerup thường để người chơi phân biệt được
        weaponUp: function () {
            return _concat([
                _square(440, 0.04, 0.20, true), _silence(0.008),
                _square(554, 0.04, 0.20, true), _silence(0.008),
                _square(659, 0.04, 0.20, true), _silence(0.008),
                _square(880, 0.13, 0.24, true)
            ]);
        },

        // Bom màn hình — tiếng nổ dữ dội nhất game, cảm giác "làm sạch màn" rõ ràng
        bomb: function () {
            return _mix(
                _noise(0.28, 0.38),
                _sine(180, 40, 0.25, 0.32)
            );
        },

        // Mốc combo (x3, x5...) — ngắn, hào hứng, không át tiếng bắn
        combo: function () {
            return _concat([
                _tri(784, 0.04, 0.18),  _silence(0.007),
                _tri(1047, 0.04, 0.18), _silence(0.007),
                _tri(1319, 0.07, 0.20)
            ]);
        },

        // Boss xuất hiện — ba tiếng giật cấp tăng dần
        bossAlarm: function () {
            return _concat([
                _square(220, 0.10, 0.22, false), _silence(0.05),
                _square(220, 0.10, 0.22, false), _silence(0.05),
                _square(293, 0.20, 0.26, true)
            ]);
        },

        // Boss bị hạ, chuyển stage — arpeggio nhẹ nhõm
        stageCleared: function () {
            var notes = [523, 659, 784, 1047, 1319];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.07, 0.22, true));
                parts.push(_silence(0.015));
            }
            parts.push(_square(1568, 0.22, 0.24, true));
            return _concat(parts);
        },

        // Game over — nốt rơi dần, buồn nhưng không bi thảm
        gameOver: function () {
            var notes = [392, 349, 330, 294, 220];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_square(notes[i], 0.13, 0.22, true));
                parts.push(_silence(0.03));
            }
            return _concat(parts);
        },

        // Victory — arpeggio tăng lên đỉnh, mãn nguyện
        victory: function () {
            var notes = [523, 659, 784, 1047, 784, 1047, 1319, 1568];
            var parts = [];
            for (var i = 0; i < notes.length; i++) {
                parts.push(_tri(notes[i], 0.09, 0.24));
                parts.push(_silence(0.012));
            }
            parts.push(_square(2093, 0.28, 0.26, true));
            return _concat(parts);
        }
    };

    // Năm biến thể tiếng bắn, mỗi biến thể lệch cao độ một ít.
    // Phải dùng hàm tạo riêng (_makeShoot) chứ không đóng vòng lặp trực tiếp:
    // var không có block scope trong JS — mọi closure trong vòng lặp đều đọc
    // giá trị i cuối cùng, nên nếu không dùng IIFE / hàm tạo, tất cả năm tiếng
    // sẽ dùng cùng tần số và nghe y hệt nhau.
    function _makeShoot(baseFreq) {
        return function () {
            // sweep giảm tần số = tiếng "pew" chắc tay + một ít nhiễu để có độ sắc
            return _mix(
                _sweep(baseFreq, baseFreq * 0.28, 0.045, 0.10),
                _noise(0.025, 0.07)
            );
        };
    }
    var SS_SHOOT_FREQS = [1400, 1520, 1280, 1600, 1360];
    var SS_SHOOT_COUNT = 5;
    for (var si = 0; si < SS_SHOOT_COUNT; si++) {
        _defs['shoot' + si] = _makeShoot(SS_SHOOT_FREQS[si]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'sky_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'ss_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('SkyShooterSound: failed to write ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('SkyShooterSound: native audio ready, dir=' + dir);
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

    // Auto-init: poll đến khi cc.audioEngine sẵn sàng
    if (isNative) {
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
            }
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────
    var _shootTurn = 0;

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /** Xoay vòng 5 biến thể tiếng bắn để tai không bị chán. */
        playShoot: function () {
            _play('shoot' + _shootTurn);
            _shootTurn = (_shootTurn + 1) % SS_SHOOT_COUNT;
        },

        playExplode:      function () { _play('explode');      },
        playHit:          function () { _play('hit');          },
        playPlayerHit:    function () { _play('playerHit');    },
        playPowerup:      function () { _play('powerup');      },
        playWeaponUp:     function () { _play('weaponUp');     },
        playBomb:         function () { _play('bomb');         },
        playCombo:        function () { _play('combo');        },
        playBossAlarm:    function () { _play('bossAlarm');    },
        playStageCleared: function () { _play('stageCleared'); },
        playGameOver:     function () { _play('gameOver');     },
        playVictory:      function () { _play('victory');      },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
