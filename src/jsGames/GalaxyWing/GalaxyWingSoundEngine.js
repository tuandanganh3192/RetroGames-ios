/**
 * GalaxyWingSoundEngine.js
 * Tiếng 8-bit cho Galaxy Wing — cc.audioEngine (JSB/native) + Web Audio (fallback trình duyệt)
 *
 * Cấu trúc bám theo SkyShooterSoundEngine.js: IIFE, 22050 Hz mono, bộ mã WAV viết
 * tay, primitive _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, map _defs,
 * đường native ghi file ra thư mục ghi được, đường browser dựng AudioBuffer.
 *
 * Khác Sky Shooter ở chỗ game này có tiếng đặc thù của lối chơi đội hình:
 *  • dive — địch rời đội hình lao xuống, phải nghe thấy TRƯỚC khi nhìn thấy, vì
 *    ở 800x500 quãng đường lao xuống rất ngắn, chờ mắt phát hiện thì đã trúng.
 *  • formIn — cả tốp vào chỗ, đánh dấu hết pha bay vào.
 *  • tierUp/droneGet — hai loại nâng cấp khác nhau nên hai tiếng khác nhau, người
 *    chơi biết mình vừa nhặt gì mà không cần rời mắt khỏi màn.
 */
var GalaxyWingSoundEngine = (function () {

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

    /**
     * Còi hụ: sóng vuông chạy lên f1 rồi tụt về f0, biên độ KHÔNG tắt dần.
     *
     * Khác _sweep ở hai chỗ, và cả hai đều bắt buộc với một tiếng báo động:
     *  • _sweep nhân sẵn (1-t) nên nó tắt ngay khi vừa cất tiếng — hợp với tiếng
     *    va chạm, nhưng còi mà tắt dần thì nghe như hỏng máy.
     *  • _sweep tính chu kỳ theo `i % period` với period đổi mỗi mẫu, tức pha bị
     *    giật mỗi lần tần số nhích; ở quãng dài nghe ra tiếng rè. Ở đây cộng dồn
     *    pha nên tần số trượt liền mạch.
     */
    function _wail(f0, f1, dur, vol) {
        var n   = Math.floor(SR * dur);
        var s   = new Float32Array(n);
        var phi = 0;
        for (var i = 0; i < n; i++) {
            var t    = i / n;
            // Lên rồi xuống trong đúng một quãng: tam giác theo thời gian.
            var k    = t < 0.5 ? (t * 2) : (2 - t * 2);
            var freq = f0 + (f1 - f0) * k;
            phi += freq / SR;
            if (phi >= 1) phi -= 1;
            // Vào/ra 12 ms cho khỏi "cạch" ở hai đầu, giữa giữ nguyên biên độ.
            var edge = Math.min(1, Math.min(i, n - 1 - i) / (SR * 0.012));
            s[i] = (phi < 0.5 ? vol : -vol) * edge;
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
        // Địch bắn — cao và mỏng hơn tiếng bắn của player để hai bên không lẫn.
        // Trong pha đội hình bắn rải, tiếng này chồng nhau liên tục nên vol rất thấp.
        enemyShoot: function () {
            return _sweep(700, 320, 0.05, 0.075);
        },

        // Địch trúng đạn nhưng chưa chết
        hit: function () {
            return _mix(_noise(0.045, 0.15), _sine(520, 200, 0.05, 0.14));
        },

        // Địch thường nổ
        explode: function () {
            return _mix(_noise(0.13, 0.28), _sine(320, 70, 0.16, 0.26));
        },

        // Nổ lớn: boss, hoặc cả tốp đội hình bị quét sạch
        explodeBig: function () {
            return _mix(_noise(0.30, 0.38), _sine(200, 40, 0.30, 0.34));
        },

        // Địch RỜI ĐỘI HÌNH LAO XUỐNG. Tiếng rít tụt tần số nhanh — báo trước, vì
        // ở 800x500 quãng lao xuống chỉ ~300 px, chờ nhìn thấy là quá muộn.
        dive: function () {
            return _mix(
                _sweep(1500, 240, 0.20, 0.13),
                _noise(0.10, 0.06)
            );
        },

        // Cả tốp vừa vào đúng chỗ trong lưới — hai nốt gọn, dứt khoát
        formIn: function () {
            return _concat([
                _tri(392, 0.05, 0.15), _silence(0.01),
                _tri(523, 0.08, 0.17)
            ]);
        },

        // Nhặt vật phẩm nâng bậc máy bay X -> XX -> ... -> SSS. Arpeggio đi lên,
        // dài hơn droneGet để phân biệt được khi hai thứ rơi cùng lúc.
        tierUp: function () {
            return _concat([
                _square(440, 0.045, 0.19, true), _silence(0.008),
                _square(554, 0.045, 0.19, true), _silence(0.008),
                _square(659, 0.045, 0.19, true), _silence(0.008),
                _square(880, 0.14,  0.23, true)
            ]);
        },

        // Nhặt drone bay kèm — hai nốt quãng năm, ngắn và ấm
        droneGet: function () {
            return _concat([
                _tri(587, 0.05, 0.18), _silence(0.008),
                _tri(880, 0.11, 0.20)
            ]);
        },

        // Nhặt vàng — leng keng rất ngắn, rơi nhiều nên phải khẽ
        coin: function () {
            return _concat([
                _tri(1319, 0.03, 0.12), _silence(0.005),
                _tri(1760, 0.05, 0.13)
            ]);
        },

        // Player trúng đạn (còn máu)
        playerHit: function () {
            return _concat([
                _sweep(210, 95, 0.10, 0.27),
                _silence(0.02),
                _noise(0.07, 0.20)
            ]);
        },

        // Player hết máu, mất một mạng
        playerDie: function () {
            return _concat([
                _sweep(440, 60, 0.34, 0.30),
                _noise(0.16, 0.24)
            ]);
        },

        /**
         * Boss sắp ra — CÒI HỤ ba hồi, dài đúng bằng quãng nháy đỏ.
         *
         * Bản cũ (`bossAlarm`) là ba nốt vuông tổng cộng 0,56 giây: nó tắt ngóm
         * khi màn hình mới chớp đỏ được nhịp đầu, nên phần cảnh báo còn lại diễn
         * ra trong im lặng — nhìn thì nguy hiểm mà nghe thì không.
         *
         * Đổi TÊN KHOÁ chứ không sửa tại chỗ là cố ý: _initNative chỉ ghi file
         * WAV khi file chưa tồn tại, nên máy nào đã chạy bản cũ thì sửa ruột
         * `bossAlarm` cũng không đổi được tiếng — nó vẫn đọc file cũ trong thư
         * mục ghi được. Tên mới ép sinh file mới. (File gw_bossAlarm.wav cũ nằm
         * lại làm rác ~25 KB; không đáng đi dọn.)
         *
         * 3 hồi × 0,46 s = 1,38 s, khớp GW_BOSS_WARN_TIME = 1,5 s bên GameLayer.
         */
        bossSiren: function () {
            return _concat([
                _wail(300, 720, 0.46, 0.20),
                _wail(300, 720, 0.46, 0.22),
                _wail(300, 760, 0.46, 0.24)
            ]);
        },

        // Boss sang pha mới (mất một mốc máu) — giật ngắn, đanh
        bossPhase: function () {
            return _concat([
                _square(330, 0.06, 0.24, false), _silence(0.02),
                _square(392, 0.06, 0.24, false), _silence(0.02),
                _square(494, 0.16, 0.26, true)
            ]);
        },

        // Vào màn mới
        stageStart: function () {
            return _concat([
                _tri(523, 0.07, 0.17), _silence(0.015),
                _tri(659, 0.07, 0.17), _silence(0.015),
                _tri(784, 0.13, 0.19)
            ]);
        },

        // Hạ xong boss, qua màn
        stageClear: function () {
            return _concat([
                _tri(523, 0.08, 0.18), _silence(0.02),
                _tri(659, 0.08, 0.18), _silence(0.02),
                _tri(784, 0.08, 0.18), _silence(0.02),
                _tri(1047, 0.22, 0.22)
            ]);
        },

        // Hết mạng
        gameOver: function () {
            return _concat([
                _square(392, 0.16, 0.22, true), _silence(0.04),
                _square(311, 0.16, 0.22, true), _silence(0.04),
                _square(262, 0.16, 0.22, true), _silence(0.04),
                _square(196, 0.42, 0.24, true)
            ]);
        },

        // Phá đảo
        victory: function () {
            return _concat([
                _tri(523, 0.10, 0.20), _silence(0.02),
                _tri(659, 0.10, 0.20), _silence(0.02),
                _tri(784, 0.10, 0.20), _silence(0.02),
                _tri(1047, 0.14, 0.22), _silence(0.03),
                _tri(784, 0.10, 0.20), _silence(0.02),
                _tri(1047, 0.34, 0.24)
            ]);
        }
    };

    // Tiếng bắn của player: nhiều biến thể xoay vòng. Ở bậc SSS súng nhả ~7 phát/
    // giây suốt cả màn — nghe y hệt nhau chừng đó lần thì thành tiếng ồn.
    function _makeShoot(baseFreq) {
        return function () {
            return _mix(
                _sweep(baseFreq, baseFreq * 0.3, 0.042, 0.095),
                _noise(0.022, 0.06)
            );
        };
    }
    var GW_SHOOT_FREQS = [1350, 1480, 1240, 1560, 1420, 1300];
    var GW_SHOOT_COUNT = GW_SHOOT_FREQS.length;
    for (var si = 0; si < GW_SHOOT_COUNT; si++) {
        _defs['shoot' + si] = _makeShoot(GW_SHOOT_FREQS[si]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'galaxywing_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'gw_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('GalaxyWingSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _ready = true;
        cc.log('GalaxyWingSound: native audio ready, dir=' + dir);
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
    var _shootTurn = 0;

    // Tiếng địch bắn và tiếng lao xuống bị chặn tần suất: trong pha đội hình đông
    // có lúc 5-6 con nhả đạn trong cùng một frame. Phát hết thì vừa vỡ tiếng vừa
    // ngốn kênh audio, mà tai người cũng không phân biệt được.
    var _lastEnemyShoot = 0;
    var _lastDive       = 0;
    function _now() { return Date.now(); }

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        playShoot: function () {
            _play('shoot' + _shootTurn);
            _shootTurn = (_shootTurn + 1) % GW_SHOOT_COUNT;
        },

        playEnemyShoot: function () {
            var t = _now();
            if (t - _lastEnemyShoot < 70) return;
            _lastEnemyShoot = t;
            _play('enemyShoot');
        },

        playDive: function () {
            var t = _now();
            if (t - _lastDive < 120) return;
            _lastDive = t;
            _play('dive');
        },

        playHit:        function () { _play('hit');        },
        playExplode:    function () { _play('explode');    },
        playExplodeBig: function () { _play('explodeBig'); },
        playFormIn:     function () { _play('formIn');     },
        playTierUp:     function () { _play('tierUp');     },
        playDroneGet:   function () { _play('droneGet');   },
        playCoin:       function () { _play('coin');       },
        playPlayerHit:  function () { _play('playerHit');  },
        playPlayerDie:  function () { _play('playerDie');  },
        playBossAlarm:  function () { _play('bossSiren');  },
        playBossPhase:  function () { _play('bossPhase');  },
        playStageStart: function () { _play('stageStart'); },
        playStageClear: function () { _play('stageClear'); },
        playGameOver:   function () { _play('gameOver');   },
        playVictory:    function () { _play('victory');    },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
