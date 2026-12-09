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
 *
 * TIẾNG THẬT + NHẠC NỀN (BRICK QUEST SPACE, anh 02/11)
 * ----------------------------------------------------
 * 12 tiếng ElevenLabs (ZPS Media, mỗi tiếng một take) + một bài synthwave không gian 96 BPM, cắt / nén bằng
 * tools/bq_sound.py -> res/BrickQuest/snd/. Hai quyết định trên vẫn giữ: tiếng chạm là 60 ms đầu MỘT cú va năng
 * lượng, rất khẽ, nâng / hạ cao độ thành 8 bậc theo máu (s_hit0..7); combo là cùng cú va đó dài + to hơn, 6 bậc ngũ
 * cung (s_combo0..5). Tiếng vách (wall) và đẩy tường (push) vẫn sóng tự sinh. Nhạc lặp liền bằng hai bản hoà nhau ở
 * chỗ nối — xem mục NHẠC NỀN dưới (chép bộ lặp RoyalMatchSound của Farm Match).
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

    // ── tiếng thật (res/BrickQuest/snd, tools/bq_sound.py) ──
    var SND_DIR = 'res/BrickQuest/snd/';
    // số bản của mỗi tiếng: hit = 8 bậc (cùng BQ_HIT_FREQS), combo = 6 bậc (cùng BQ_COMBO_FREQS)
    var FILES = { hit: BQ_HIT_COUNT, combo: BQ_COMBO_COUNT, 'break': 1, pickup: 1, launch: 1, collect: 1,
                  descend: 1, bomb: 1, laser: 1, power: 1, start: 1, gameOver: 1, best: 1 };
    // trên máy chỉ hai tiếng này còn phát .wav tự sinh -> chỉ nạp trước hai cái
    var SYNTH_ONLY = { wall: 1, push: 1 };

    function _file(name, i) { return SND_DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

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
            if (SYNTH_ONLY[name]) { try { cc.audioEngine.preloadEffect(path); } catch (e) {} }
        }
        // file < 128 KB: AudioEngine giải mã sẵn ra PCM -> phát không trễ (tiếng chạm hàng trăm lần mỗi lượt)
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) {
                try { cc.audioEngine.preloadEffect(_file(fn, fi)); } catch (e) {}
            }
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

    /** Tiếng có file thì phát file (bản i; thiếu i thì ngẫu nhiên), web / chưa sẵn thì sóng tự sinh `synth`. */
    function _playFile(name, i, synth) {
        if (!isNative || !_ready) { _play(synth || name); return; }
        var n = FILES[name] || 1;
        if (i === undefined) i = Math.floor(Math.random() * n);
        try { cc.audioEngine.playEffect(_file(name, Math.min(n - 1, Math.max(0, i))), false); } catch (e) {}
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Anh 02/11: "80s và phải loop mượt mà, không khựng ở đoạn loop". Chép nguyên bộ lặp RoyalMatchSound (Farm Match).
     *
     * m_space.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM, điểm A / B tìm bằng phổ + sóng) + 1,5 s nhạc thật nối sau
     * B. Không dùng play2d(.., loop = true): trên Android đó là OpenSL URI player -> MediaPlayer.setLooping, hết
     * file mới tua về 0 và giải mã lại, chỗ nối hở một quãng. Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc M_LOOP: mở bản `nxt` âm lượng 0, cho chạy tới vị trí M_WARM
     *     trong nhạc (bộ giải mã đã ấm) rồi dừng, nhớ vị trí p của nó;
     *  2. cur tới M_LOOP + p - lat: resume nxt — từ đây hai bản phát cùng một chỗ trong nhạc (đuôi sau B giống
     *     đầu vòng A); trong M_XF giây hạ cur, nâng nxt (cùng pha nên hoà tuyến tính), xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy: lệch = (t_cur - M_LOOP) - t_nxt, trung vị các khung 60-180 ms
     *     sau resume, mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần).
     * ĐÃ THỬ canh lại (pause nxt rồi resume lần nữa khi lệch > 12 ms): lần resume thứ hai trễ thêm 40-60 ms mỗi
     * lần (-23 -> +38 -> +65 ms, Pie64 02/11) — đừng làm lại.
     * Không có jsb.AudioEngine (web / test): cc.audioEngine.playMusic(.., true).
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PATH = SND_DIR + 'm_space.ogg';
    var M_LOOP = 2560135 / 32000;         // bq_sound.py in "vòng ... (mẫu 2560135)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào đuôi tiếng trống 0,44 s +
    // quãng lặng 0,52-0,60 s (thấp hơn ~15 dB) — lệch resume vài chục ms giữa hai nốt khó nghe hơn hẳn trên phách
    var M_PREP = 3.0, M_WARM = 0.48, M_XF = 0.12;
    var _m = { want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0,
               ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, held: false, scenes: 0 };

    // độ bù đã học lưu theo máy (chung mọi game casual: cùng đường âm thanh) -> lần mở sau vòng nối đầu đã chuẩn
    var LAT_KEY = 'casual_music_lat2';
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) {}

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) {} } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) {} } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        if (_m.held) return;
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        // âm lượng: lv tiến về want (vào / ra ~0,4 s), dk = hạ nhạc lúc tiếng thua / kỷ lục kêu
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) { _mStop(); return; }

        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('BrickQuestSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
                   ', ban sau ' + (_mAlive(_m.nxt) ? 'con' : 'khong'));
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.cur = _m.nxt;
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(M_PATH, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        _m.tc = tc;
        if (_m.st === 0) {
            _mSetVol(_m.cur, v);
            if (tc >= M_LOOP - M_PREP) {
                // hết chỗ (24 bản AudioEngine, lúc bom + laser + vỡ gạch dồn) thì play2d trả -1: thử lại khung sau
                var id = AE.play2d(M_PATH, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            _mSetVol(_m.cur, v);
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM trong nhạc, không đếm bằng đồng hồ: Pie64 02/11 mở bản mới lúc
            // nhanh lúc chậm (0,28 s đồng hồ mới chạy được 130 ms; có lần 0,5 s vẫn ở 0 -> dừng ở 0 thì vào trễ 182 ms).
            // Quá M_PREP - 0,5 s vẫn chưa tới (máy kẹt) thì dừng luôn cho kịp mốc.
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= M_WARM || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            _mSetVol(_m.cur, v);
            // đọc lại vị trí bản chờ mỗi khung: ngay sau pause() số đọc còn cũ (Pie64 02/11: bản sau vào sớm ~30 ms)
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
            // mốc rơi vào nửa khung tới thì resume ngay khung này (lệch tối đa nửa khung)
            if (tc + _m.dt * 0.5 >= M_LOOP + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.st = 3; _m.rt = now; _m.ds = []; _m.meas = false;
            }
        } else {
            var el = now - _m.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(_m.nxt, v * f);
            _mSetVol(_m.cur, v * (1 - f));
            if (!_m.meas && el >= 60) _m.ds.push((tc - M_LOOP) - AE.getCurrentTime(_m.nxt));
            if (!_m.meas && el >= 180 && _m.ds.length) {
                _m.ds.sort(function (x, y) { return x - y; });
                var d = _m.ds[_m.ds.length >> 1];
                // lat âm = resume muộn hơn; mỗi vòng học tối đa 30 ms (Pie64 có một vòng +126 ms giữa các vòng ±30 ms)
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('BrickQuestSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
            }
            if (f >= 1 && _m.meas) {
                _mKill(_m.cur);
                _m.cur = _m.nxt; _m.nxt = -1; _m.st = 0;
            }
        }
    }

    function _mStop() {
        if (_m.iv !== null) { clearInterval(_m.iv); _m.iv = null; }
        _mKill(_m.cur); _mKill(_m.nxt);
        _m.cur = _m.nxt = -1; _m.st = 0; _m.lv = 0; _m.last = 0; _m.tc = 0; _m.held = false;
        if (_m.fb) { try { cc.audioEngine.stopMusic(true); cc.audioEngine.setMusicVolume(1); } catch (e) {} _m.fb = false; }
    }

    /** Phát / chỉnh âm lượng nhạc (vol 0 = tắt dần). Cùng bài nên đổi màn không phát lại từ đầu. */
    function _music(vol) {
        _m.want = vol;
        if (!isNative) return;
        if (!AE) {
            try {
                cc.audioEngine.setMusicVolume(vol);
                if (vol > 0 && !_m.fb) { cc.audioEngine.playMusic(M_PATH, true); _m.fb = true; }
                else if (vol <= 0 && _m.fb) { cc.audioEngine.stopMusic(true); _m.fb = false; }
            } catch (e) {}
            return;
        }
        if (vol > 0 && _m.cur < 0) {
            _m.cur = AE.play2d(M_PATH, false, 0);
            _m.st = 0; _m.lv = 0; _m.last = 0;
        }
        if (_m.cur >= 0 && _m.iv === null) _m.iv = setInterval(_mTick, 0);
    }

    /**
     * cc.director.pause() (hộp "QUIT THIS RUN?") dừng luôn scheduler, tức _mTick đứng mà nhạc vẫn chạy — để lâu thì
     * bản đang phát chạy hết file mà không ai nối. Dừng hẳn cả hai bản theo, mở lại thì phát tiếp đúng chỗ.
     */
    function _mHold(on) {
        if (!AE || _m.cur < 0 || _m.held === !!on) return;
        _m.held = !!on;
        var ids = [_m.cur];
        if (_m.st === 1 || _m.st === 3) ids.push(_m.nxt);   // st 2: nxt đang dừng sẵn, để nguyên
        for (var i = 0; i < ids.length; i++) {
            if (ids[i] < 0) continue;
            try { if (on) AE.pause(ids[i]); else AE.resume(ids[i]); } catch (e) {}
        }
        _m.last = 0;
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
    // 02/11: tiếng vỡ giờ là file 0,3 s (sóng cũ 75 ms) — laser / bom phá cả dải trong một khung thì năm sáu bản
    // chồng khít nhau chỉ thành một tiếng to gấp mấy lần, nên cũng chặn cửa sổ như tiếng chạm
    var _lastBreak = 0;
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
            var hi = BQ_HIT_COUNT - 1 - lv;
            _playFile('hit', hi, 'hit' + hi);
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
            _playFile('combo', lv, 'combo' + lv);
        },

        playBreak: function () {
            var t = _now();
            if (t - _lastBreak < 40) return;
            _lastBreak = t;
            _playFile('break');
        },
        playPower:    function () { _playFile('power');    },
        playPush:     function () { _play('push');         },
        playPickup:   function () { _playFile('pickup');   },
        playLaunch:   function () { _playFile('launch');   },
        playCollect:  function () { _playFile('collect');  },
        playDescend:  function () { _playFile('descend');  },
        playBomb:     function () { _playFile('bomb');     },
        playLaser:    function () { _playFile('laser');    },
        // thua / kỷ lục: hạ nhạc ~3 s cho tiếng kết nổi lên
        playGameOver: function () { _m.duckTo = _now() + 3000; _playFile('gameOver'); },
        playStart:    function () { _playFile('start');    },
        playBest:     function () { _m.duckTo = _now() + 3000; _playFile('best'); },

        /** Nhạc nền: sảnh 0,38, trong ván 0,5 (BrickQuestLobby / BrickQuestGameLayer onEnter). Cùng bài, không phát lại. */
        music: function (vol) { _music(vol); },

        /**
         * BrickQuestGameScene onEnter / onExit. Bỏ ván về sảnh / RETRY là runScene cảnh mới cùng lớp (onExit cũ rồi
         * onEnter mới); hết một nhịp mà không còn cảnh Brick Quest nào thì đã ra portal -> tắt nhạc ngay.
         */
        sceneEnter: function () { _m.scenes++; },
        sceneExit: function () {
            _m.scenes--;
            setTimeout(function () { if (_m.scenes <= 0) { _m.scenes = 0; _m.want = 0; _mStop(); } }, 0);
        },

        /** Dừng / mở lại nhạc cùng cc.director.pause() / resume() (hộp QUIT THIS RUN?). */
        musicHold: function (on) { _mHold(on); },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
